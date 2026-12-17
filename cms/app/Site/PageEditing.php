<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Core\ValidationException;

/** Constrain page edits against the saved page, or its starter sections on first edit. */
final class PageEditing
{
    public static function validate(SiteRepository $site, string $field, array $place, mixed $existing, array $nodes): void
    {
        $mode = $place['props']['editing'] ?? 'freeform';
        if ($mode === 'freeform') return;
        $before = LayoutSchema::hasPageContent($existing) ? LayoutSchema::pageNodes($existing) : $place['children'];
        $expected = array_map(self::structure(...), $before);
        $actual = array_map(self::structure(...), $nodes);
        if ($mode === 'structured' && $actual === $expected) return;
        if ($mode === 'flexible' && self::validFlexible($site, $actual, $expected)) return;
        throw new ValidationException([$field => 'The layout limits changes to the structure or styling of this page.']);
    }

    private static function validFlexible(SiteRepository $site, array $actual, array $expected): bool
    {
        foreach ($actual as $section) {
            $index = array_search($section, $expected, true);
            if ($index !== false) {
                unset($expected[$index]);
                continue;
            }
            // New sections must be instances of a saved section component.
            if ($section['kind'] !== LayoutSchema::COMPONENT) return false;
            $id = $section['props']['component'];
            if (($site->component($id)['root'] ?? null) !== 'section') return false;
            $instance = LayoutSchema::node(LayoutSchema::COMPONENT, ['component' => $id]);
            if ($section !== self::structure(LayoutSchema::normalize([$instance])[0])) return false;
        }
        return true;
    }

    /** Ignore placement IDs, editable component values and translatable content. */
    private static function structure(array $node): array
    {
        unset($node['id'], $node['overrides']);
        $node['props'] = array_diff_key($node['props'], array_flip(LayoutSchema::localizedProps($node['kind'])));
        $node['children'] = array_map(self::structure(...), array_values(array_filter($node['children'],
            static fn(array $child): bool => $child['kind'] !== LayoutSchema::AREA_CONTENT || $child['children'] !== [])));
        return $node;
    }
}
