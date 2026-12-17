<?php

declare(strict_types=1);

namespace CometCMS\Core;

use CometCMS\Storage\JsonStore;
use CometCMS\Workspaces\WorkspaceContext;

/** Kept outside the website files, like workspace CAPTCHA credentials. */
final class MailSettings
{
    private JsonStore $store;

    public function __construct(WorkspaceContext $workspace)
    {
        $this->store = new JsonStore($workspace->root());
    }

    private function stored(): array
    {
        return $this->store->read('mail') ?? ['mode' => 'server'];
    }

    public function effective(): array
    {
        $settings = $this->stored();
        if ($settings['mode'] === 'server') {
            return ['mode' => 'php', 'from' => trim((string) comet_config('mail.from', getenv('COMET_MAIL_FROM') ?: ''))];
        }
        return $settings;
    }

    public function admin(): array
    {
        $saved = $this->stored();
        return [
            'mode' => $saved['mode'], 'from' => $saved['from'] ?? '', 'name' => $saved['name'] ?? '',
            'host' => $saved['host'] ?? '', 'port' => $saved['port'] ?? 587,
            'username' => $saved['username'] ?? '', 'password' => '',
            'password_saved' => isset($saved['password']), 'revision' => $saved['revision'] ?? '',
            'configured' => Mailer::available($this->effective()),
            'smtp_available' => Mailer::supportsSmtp(),
            'php_available' => function_exists('mail'),
        ];
    }

    public function save(array $input): array
    {
        return $this->store->synchronized(function () use ($input): array {
            $saved = $this->stored();
            if (($input['revision'] ?? '') !== ($saved['revision'] ?? '')) {
                throw new ConflictException();
            }
            $mode = $input['mode'] ?? null;
            if (!in_array($mode, ['off', 'server', 'php', 'smtp'], true)) {
                throw new ValidationException(['mode' => 'Choose a mail delivery method.']);
            }
            $next = ['mode' => $mode, 'revision' => bin2hex(random_bytes(12))];
            if ($mode === 'php' || $mode === 'smtp') {
                $next['from'] = self::field($input, 'from', 254);
                $next['name'] = self::field($input, 'name', 120);
                if (!filter_var($next['from'], FILTER_VALIDATE_EMAIL)) {
                    throw new ValidationException(['from' => 'Enter a valid sender address.']);
                }
            }
            if ($mode === 'smtp') {
                $next['host'] = strtolower(self::field($input, 'host', 253));
                if (!filter_var($next['host'], FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)) {
                    throw new ValidationException(['host' => 'Enter an SMTP hostname without a scheme or port.']);
                }
                $next['port'] = $input['port'] ?? null;
                if (!in_array($next['port'], [465, 587, 2525], true)) {
                    throw new ValidationException(['port' => 'Choose a supported SMTP port.']);
                }
                $next['username'] = self::field($input, 'username', 320);
                $next['password'] = self::field($input, 'password', 4096);
                // Never forward an existing password to a new endpoint or account.
                if ($next['password'] === '' && $next['host'] === ($saved['host'] ?? null)
                    && $next['port'] === ($saved['port'] ?? null) && $next['username'] === ($saved['username'] ?? null)) {
                    $next['password'] = $saved['password'] ?? '';
                }
                if ($next['username'] === '' || $next['password'] === '') {
                    throw new ValidationException(['password' => 'Enter the SMTP username and password for this server.']);
                }
            }
            // Restrict the temporary file as well as the final credentials file.
            $mask = umask(0077);
            try {
                $this->store->write($next, 'mail');
            } finally {
                umask($mask);
            }
            return $this->admin();
        }, 'mail');
    }

    private static function field(array $input, string $key, int $limit): string
    {
        $value = $input[$key] ?? '';
        if (!is_string($value) || strlen($value) > $limit || preg_match('/[\x00-\x1f\x7f]/', $value)) {
            throw new ValidationException([$key => "Enter a valid $key."]);
        }
        return $key === 'password' ? $value : trim($value);
    }
}
