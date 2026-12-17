<?php

declare(strict_types=1);

namespace CometCMS\Core;

use CometCMS\Workspaces\WorkspaceContext;

final class Mailer
{
    private MailSettings $settings;

    public function __construct(private readonly ?\Closure $transport = null, ?WorkspaceContext $workspace = null)
    {
        $this->settings = new MailSettings($workspace ?? WorkspaceContext::active());
    }

    public static function supportsSmtp(): bool
    {
        return function_exists('curl_init') && function_exists('curl_version')
            && !array_diff(['smtp', 'smtps'], curl_version()['protocols']);
    }

    public static function available(array $config): bool
    {
        return filter_var($config['from'] ?? '', FILTER_VALIDATE_EMAIL) !== false && match ($config['mode']) {
            'php' => function_exists('mail'),
            'smtp' => self::supportsSmtp(),
            default => false,
        };
    }

    public function configured(): bool
    {
        return self::available($this->settings->effective());
    }

    public function send(string $to, string $subject, string $body): bool
    {
        $config = $this->settings->effective();
        if (!self::available($config) || !filter_var($to, FILTER_VALIDATE_EMAIL) || strpbrk($subject, "\r\n") !== false) {
            return false;
        }
        $from = $config['from'];
        if (($config['name'] ?? '') !== '') {
            // Keep each encoded word below 75 bytes without splitting UTF-8 characters.
            $words = [];
            $name = $config['name'];
            while ($name !== '') {
                $part = mb_strcut($name, 0, 45, 'UTF-8');
                $words[] = '=?UTF-8?B?' . base64_encode($part) . '?=';
                $name = substr($name, strlen($part));
            }
            $from = implode(' ', $words) . " <$from>";
        }
        $headers = [
            'From' => $from,
            'MIME-Version' => '1.0',
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Content-Transfer-Encoding' => 'base64',
        ];
        $message = chunk_split(base64_encode($body));
        if ($this->transport !== null) {
            return ($this->transport)($to, $subject, $message, $headers);
        }
        if ($config['mode'] === 'php') {
            return @mail($to, $subject, $message, $headers);
        }

        $headers += ['To' => $to, 'Date' => gmdate(DATE_RFC2822), 'Subject' => $subject];
        $data = '';
        foreach ($headers as $key => $value) {
            $data .= "$key: $value\r\n";
        }
        return $this->smtp($config, $to, $data . "\r\n" . $message);
    }

    private function smtp(array $config, string $to, string $message): bool
    {
        $scheme = $config['port'] === 465 ? 'smtps' : 'smtp';
        $handle = curl_init("{$scheme}://{$config['host']}:{$config['port']}");
        $offset = 0;
        // USESSL_ALL requires STARTTLS on submission ports, with no plaintext fallback.
        return curl_setopt_array($handle, [
            CURLOPT_USE_SSL => CURLUSESSL_ALL,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_USERNAME => $config['username'],
            CURLOPT_PASSWORD => $config['password'],
            CURLOPT_MAIL_FROM => '<' . $config['from'] . '>',
            CURLOPT_MAIL_RCPT => ["<$to>"],
            CURLOPT_UPLOAD => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_READFUNCTION => static function ($handle, $stream, int $length) use ($message, &$offset): string {
                $chunk = substr($message, $offset, $length);
                $offset += strlen($chunk);
                return $chunk;
            },
        ]) && curl_exec($handle) !== false;
    }
}
