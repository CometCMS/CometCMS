<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Storage\JsonStore;
use CometCMS\Workspaces\WorkspaceContext;

/** Workspace-wide rolling reputation. Only keyed digests and counters survive the request. */
final class FormSpamAnalyzer
{
    public function __construct(private readonly WorkspaceContext $workspace, private readonly FormToken $tokens) {}

    public function assess(array $settings, array $fields, string $visitor, ?int $age, ?string $token = null): array
    {
        $signals = [];
        if ($settings['timing'] && $age !== null && $age < 4) $signals['fast'] = $age < 2 ? 25 : 10;
        $messages = $emails = [];
        foreach ($fields as $value) {
            if (!is_string($value)) continue;
            $value = mb_strtolower(trim($value));
            if (filter_var($value, FILTER_VALIDATE_EMAIL)) {
                $emails[] = $value;
            } else {
                $messages[] = preg_replace('/\s+/u', ' ', $value) ?? '';
            }
        }
        $text = implode("\n", $messages);
        preg_match_all('~(?:https?://|www\.)([a-z0-9.-]+)~i', $text, $matches);
        $domains = array_unique(array_map(static fn($host) => preg_replace('/^www\./', '', rtrim($host, '.')), $matches[1]));
        if ($settings['analysis']) {
            $count = count($matches[0]);
            if ($count > $settings['links']) $signals['links'] = $count > max(8, $settings['links'] * 2) ? 35 : 20;
            if (preg_match('~<a\s|\[url[=\]]~i', $text)) $signals['markup'] = 20;
            if (preg_match('/(.)\1{10}/u', $text)) $signals['repetition'] = 10;
            foreach ($emails as $email) {
                if (preg_match('/@(mailinator\.com|yopmail\.com|10minutemail\.com)$/', $email)) $signals['disposable'] = 15;
            }
        }
        foreach (explode("\n", $settings['keywords']) as $word) {
            if (trim($word) !== '' && str_contains($text, trim($word))) $signals['keyword'] = 20;
        }
        $hosts = array_merge($domains, array_map(static fn($email) => explode('@', $email)[1], $emails));
        foreach (explode("\n", $settings['domains']) as $domain) {
            $domain = trim($domain);
            if ($domain === '') continue;
            foreach ($hosts as $host) {
                if ($host === $domain || str_ends_with($host, '.' . $domain)) $signals['domain'] = 100;
            }
        }

        $keys = [];
        if ($settings['duplicates']) {
            foreach ($messages as $message) {
                if (mb_strlen($message) >= 40) $keys[$this->tokens->hash('message:' . $message)] = 'duplicate';
            }
            foreach (array_slice($domains, 0, 8) as $domain) $keys[$this->tokens->hash('host:' . $domain)] = 'campaign';
            foreach ($emails as $email) $keys[$this->tokens->hash('email:' . $email)] = 'email';
        }
        if ($keys) {
            $store = new JsonStore($this->workspace->path('cache'));
            $ip = $this->tokens->hash('visitor:' . $visitor);
            // A challenged form may post twice with the same signed token.
            $attempt = $token === null ? null : $this->tokens->hash('attempt:' . $token);
            $store->synchronized(function () use ($store, $keys, $ip, $attempt, &$signals) {
                $now = time();
                $history = array_filter($store->read('form-history') ?? [], static fn($row) => $row['until'] > $now);
                foreach ($keys as $key => $kind) {
                    $row = $history[$key] ?? ['until' => $now + 600, 'first' => $ip, 'count' => 0];
                    if ($attempt === null || ($row['last'] ?? null) !== $attempt) $row['count']++;
                    $row['last'] = $attempt;
                    $count = $row['count'];
                    if ($kind === 'duplicate' && $count > 1) $signals[$kind] = max($signals[$kind] ?? 0, $ip === $row['first'] ? 30 : 50);
                    if ($kind === 'campaign' && $count >= 4) $signals[$kind] = 30;
                    if ($kind === 'email' && $count > 5) $signals[$kind] = 30;
                    $history[$key] = $row;
                }
                $store->write(array_slice($history, -2000, null, true), 'form-history');
            }, 'form-history');
        }
        return ['score' => array_sum($signals), 'signals' => $signals];
    }
}
