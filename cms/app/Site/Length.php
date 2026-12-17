<?php

declare(strict_types=1);

namespace CometCMS\Site;

/**
 * Sizes of elements in one of several CSS units. Whole pixels are stored as
 * integers, other units as strings such as "50%" or "12.5rem". Only known units
 * and bounded numbers are kept, so no size can inject CSS.
 */
final class Length
{
    public const UNITS = ['px', '%', 'rem', 'em', 'vw', 'vh', 'svh', 'dvh'];

    /** Pixels of 1rem and 1em that bounds in these units are worked out with. */
    private const FONT_PIXELS = 16;

    /**
     * The schema of a size between $min and $max pixels. Font units cover the
     * same range; shares of the parent or screen go up to 100.
     *
     * @param list<string> $units units besides px
     */
    public static function spec(int $min, int $max, int $default, array $units, ?int $sliderMax = null): array
    {
        $bounds = [];
        foreach (['px', ...$units] as $unit) {
            $bounds[$unit] = match ($unit) {
                'px' => ['min' => $min, 'max' => $max] + ($sliderMax !== null ? ['slider_max' => $sliderMax] : []),
                'rem', 'em' => ['min' => round($min / self::FONT_PIXELS, 2), 'max' => round($max / self::FONT_PIXELS, 2)]
                    + ($sliderMax !== null ? ['slider_max' => round($sliderMax / self::FONT_PIXELS, 2)] : []),
                default => ['min' => $min > 0 ? 1 : 0, 'max' => 100],
            };
        }

        return ['type' => 'length', 'units' => $bounds, 'default' => $default];
    }

    /** $value within the bounds of its unit, or the default when it is no size in one of the prop's units. */
    public static function normalize(array $spec, mixed $value): int|string
    {
        [$number, $unit] = is_numeric($value) ? [(float) $value, 'px'] : self::parse($value) ?? [0.0, ''];
        $bounds = $spec['units'][$unit] ?? null;
        if ($bounds === null) return $spec['default'];

        $number = max($bounds['min'], min($bounds['max'], $number));
        if ($unit === 'px') return (int) $number;
        $number = rtrim(rtrim(number_format($number, 2, '.', ''), '0'), '.');

        // Nothing is nothing in every unit.
        return $number === '0' ? 0 : $number . $unit;
    }

    /** @return array{0: float, 1: string}|null number and unit of a stored size */
    public static function parse(mixed $value): ?array
    {
        if (is_int($value)) return [(float) $value, 'px'];

        return is_string($value) && preg_match('/^(\d{1,6}(?:\.\d{1,6})?)(' . implode('|', self::UNITS) . ')$/D', $value, $match) === 1
            ? [(float) $match[1], $match[2]] : null;
    }

    /** CSS of a stored size, or '' when it is none. */
    public static function css(mixed $value): string
    {
        return is_int($value) ? $value . 'px' : (self::parse($value) !== null ? $value : '');
    }
}
