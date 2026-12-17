<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Content\ContentRepository;
use CometCMS\Core\Mailer;
use CometCMS\Core\RateLimiter;
use CometCMS\Core\ValidationException;
use CometCMS\Logging\Logger;

/**
 * Turns a posted website form into a new entry of the form's content type.
 *
 * Only the fields the form shows are read from the request; status, author
 * and everything else come from the form's settings. The result is one of
 * the outcomes the rendered form can show (see NodeRenderer::form()).
 */
final class FormSubmission
{
    public const SENT = 'sent';
    public const ERROR = 'error';

    /** Longest value accepted for one input, in characters. */
    private const MAX_VALUE_LENGTH = 20000;

    private const INVALID = "\0invalid";

    /** Name of the honeypot input: hidden from people, tempting for bots. */
    public const HONEYPOT = 'website_url';

    public function __construct(
        private readonly SiteRepository $site,
        private readonly FormRepository $forms,
        private readonly ContentRepository $content,
        private readonly ?RateLimiter $limiter = null,
        private readonly ?FormCaptcha $captcha = null,
        private readonly bool $publicRequest = false,
        private readonly ?Mailer $mailer = null,
    ) {}

    /** Walk from the nearest proxy, ignoring untrusted forwarding headers. */
    public static function visitor(array $server): string
    {
        $ip = (string) ($server['REMOTE_ADDR'] ?? 'unknown');
        $trusted = comet_config('site.forms.trusted_proxies', []);
        if (!is_array($trusted) || !in_array($ip, $trusted, true)) return $ip;
        foreach (array_reverse(explode(',', (string) ($server['HTTP_X_FORWARDED_FOR'] ?? ''))) as $hop) {
            $hop = trim($hop);
            if (!filter_var($hop, FILTER_VALIDATE_IP)) break;
            $ip = $hop;
            if (!in_array($ip, $trusted, true)) break;
        }
        return $ip;
    }

    public static function make(SiteRepository $site): self
    {
        $workspace = $site->workspace();

        return new self($site, new FormRepository($site), ContentRepository::make($workspace), new RateLimiter($workspace->path('cache') . '/form-limits'), publicRequest: true);
    }

    /**
     * @param array $input  the request body ($_POST)
     * @param array $files  uploaded files ($_FILES)
     * @return array{status: string, entry?: array, errors?: array}
     */
    public function submit(array $form, array $input, string $visitor, string $locale = '', array $files = []): array
    {
        $settings = FormSpamSettings::normalize($form['spam'] ?? []);
        $form['spam'] = $settings;
        $folder = new FormSpamFolder($this->site);
        $token = $input['_form_token'] ?? null;
        $honeypot = $input[self::HONEYPOT] ?? '';
        $dynamic = is_string($token) ? ($input[FormToken::trap($token)] ?? '') : '';
        if (!is_string($honeypot) || trim($honeypot) !== '' || !is_string($dynamic) || trim($dynamic) !== '') {
            $folder->count('blocked');
            return ['status' => self::SENT];
        }

        $limit = $settings['attempts'] ?? max(1, (int) comet_config('site.forms.rate_limit_attempts', 5));
        $window = max(60, (int) comet_config('site.forms.rate_limit_window_seconds', 600));
        if ($this->limiter && ($this->limiter->hit('form:' . $form['id'], $visitor, $limit, $window)
            || $this->limiter->hit('all-forms', $visitor, max($limit, (int) comet_config('site.forms.workspace_attempts', 20)), $window))) {
            $folder->count('limited');
            return ['status' => self::ERROR, 'errors' => ['form' => 'Too many submissions. Please try again later.']];
        }

        $tokens = new FormToken($this->site->workspace());
        $age = $tokens->age($form['id'], $token);
        $expired = ['status' => self::ERROR, 'errors' => ['form' => 'Please reload the form and try again.']];
        if ($settings['tokens'] && ($this->publicRequest || $token !== null) && $age === null) {
            $folder->count('blocked');
            return $expired;
        }

        $type = $this->site->types()[$form['type']] ?? null;
        $inputs = $this->forms->inputs($form);
        if ($type === null || empty($type['allow_submissions']) || $inputs === []) {
            return ['status' => self::ERROR, 'errors' => ['form' => 'This form is not available.']];
        }

        $captcha = $this->captcha ?? new FormCaptcha($this->site);
        $adaptive = $settings['adaptive'] && $form['captcha'] !== 'none';
        if (!$adaptive && !$captcha->verify($form, $input, $visitor)) {
            $folder->count('blocked');
            return ['status' => self::ERROR, 'errors' => ['captcha' => 'Spam verification failed. Please reload the form and try again.']];
        }

        $values = is_array($input['fields'] ?? null) ? $input['fields'] : [];
        $payload = [];
        $errors = [];
        foreach ($inputs as $field) {
            if (($field['config']['type'] ?? '') === 'media') {
                continue;
            }
            $value = $this->value($values[$field['key']] ?? null, $field['config']);
            if ($value === self::INVALID) {
                $errors[$field['key']] = 'Invalid value.';
                continue;
            }
            // A required checkbox (such as a privacy consent) has to be ticked.
            if ($value === false && ($field['config']['type'] ?? '') === 'boolean' && !empty($field['config']['required'])) {
                $errors[$field['key']] = 'This field is required.';
                continue;
            }
            $payload[$field['key']] = $value;
        }

        if ($errors !== []) {
            return ['status' => self::ERROR, 'errors' => $errors];
        }

        $text = [];
        foreach ($inputs as $field) {
            if (in_array($field['config']['type'] ?? 'text', ['text', 'textarea', 'markdown'], true)) $text[] = $payload[$field['key']];
        }
        if (trim((string) ($payload['title'] ?? '')) === '') {
            $payload['title'] = $form['name'] . ' – ' . gmdate('Y-m-d H:i:s');
        }
        $payload['status'] = $form['status'];
        // A submission is a new record; the form's display language is independent of stored values.
        $payload['locale'] = $type['default_locale'];

        $uploads = new FormUploads($this->site->workspace());
        $saved = false;
        try {
            $attachments = $uploads->store($inputs, $files);
            $payload = array_replace($payload, $attachments);
            $this->content->validateSubmission($form['type'], $payload);
            $assessment = (new FormSpamAnalyzer($this->site->workspace(), $tokens))->assess($settings, $text, $visitor, $age, $age !== null ? $token : null);
            $score = $assessment['score'];
            $hold = $score >= $settings['threshold'];
            if ($adaptive && $hold && $score < 90 && $captcha->configured($form['captcha'])) {
                if ($captcha->verify($form, $input, $visitor)) {
                    $hold = false;
                } elseif (isset($input['_adaptive'])) {
                    return ['status' => self::ERROR, 'errors' => ['captcha' => 'Complete spam verification.']];
                }
            }
            if ($settings['tokens'] && $age !== null && !$tokens->consume($token)) {
                $folder->count('blocked');
                return $expired;
            }
            if ($hold) {
                if ($score >= 90 && $settings['discard']) {
                    $folder->count('blocked');
                } else {
                    $folder->hold($form, $payload, $assessment, array_merge([], ...array_values($attachments)));
                    $folder->count('held');
                }
                return ['status' => self::SENT];
            }
            $entry = $this->content->save($form['type'], $payload, ['id' => null, 'username' => 'Website form: ' . $form['name']]);
            $saved = true;
        } catch (ValidationException $e) {
            return ['status' => self::ERROR, 'errors' => $e->fields()];
        } finally {
            if (!$saved) {
                $uploads->rollback();
            }
        }

        $folder->count('accepted');
        (new Logger())->info('site.form_submitted', ['form' => $form['id'], 'type' => $form['type'], 'slug' => (string) ($entry['id'] ?? '')]);

        try {
            (new FormNotification($this->mailer ?? new Mailer(workspace: $this->site->workspace())))->send($form, $entry, $this->site->workspace()->slug());
        } catch (\Throwable) {
            // The entry is already saved. A retry would create a duplicate.
            (new Logger())->warning('site.form_notification_failed', ['form' => $form['id']]);
        }

        return ['status' => self::SENT, 'entry' => $entry];
    }

    /** The posted value in the shape the field type expects; INVALID when it has the wrong shape. */
    private function value(mixed $value, array $config): mixed
    {
        $type = (string) ($config['type'] ?? 'text');

        if ($type === 'boolean') {
            return is_scalar($value) && in_array((string) $value, ['1', 'on', 'true', 'yes'], true);
        }

        if ($type === 'select' && !empty($config['multiple'])) {
            if ($value === null || $value === '') {
                return [];
            }
            if (!is_array($value) || count($value) > 100) {
                return self::INVALID;
            }
            foreach ($value as $item) {
                if (!is_scalar($item)) {
                    return self::INVALID;
                }
            }

            return array_values(array_map(static fn(mixed $item): string => trim((string) $item), $value));
        }

        if ($value === null) {
            return '';
        }
        if (!is_scalar($value) || mb_strlen((string) $value) > self::MAX_VALUE_LENGTH) {
            return self::INVALID;
        }

        return in_array($type, ['textarea', 'markdown'], true) ? str_replace("\r\n", "\n", (string) $value) : trim((string) $value);
    }
}
