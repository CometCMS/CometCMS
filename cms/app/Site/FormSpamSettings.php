<?php

declare(strict_types=1);

namespace CometCMS\Site;

final class FormSpamSettings
{
    public static function normalize(mixed $raw): array
    {
        $raw = is_array($raw) ? $raw : [];
        $level = in_array($raw['level'] ?? '', ['basic', 'balanced', 'strict', 'custom'], true) ? $raw['level'] : 'balanced';
        $custom = $level === 'custom';
        $strict = $level === 'strict';
        $number = static fn(string $key, int $default, int $max): int =>
            is_numeric($raw[$key] ?? null) ? max(1, min($max, (int) $raw[$key])) : $default;
        $rules = static fn(string $key): string => is_string($raw[$key] ?? null) ? mb_strtolower(trim(mb_substr($raw[$key], 0, 2048))) : '';
        $settings = [
            'level' => $level,
            'adaptive' => ($raw['adaptive'] ?? false) === true,
            'discard' => ($raw['discard'] ?? false) === true,
            'days' => $number('days', 30, 365),
            'keywords' => $rules('keywords'),
            'domains' => $rules('domains'),
            'threshold' => $custom ? $number('threshold', 30, 90) : ($strict ? 20 : 30),
            'links' => $custom ? $number('links', 3, 100) : ($strict ? 1 : 3),
            'attempts' => $custom ? $number('attempts', 5, 1000) : null,
        ];
        foreach (['tokens', 'timing', 'duplicates', 'analysis'] as $key) {
            $settings[$key] = $custom ? ($raw[$key] ?? true) !== false : $level !== 'basic';
        }
        $settings['timing'] = $settings['tokens'] && $settings['timing'];
        return $settings;
    }
}
