<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Auth\PermissionService;
use CometCMS\Core\ValidationException;
use CometCMS\Workspaces\WorkspaceContext;

/** Constrain page edits against the saved page, or its starter sections on first edit. */
final class PageEditing
{
    public const LOCKED_MESSAGE = 'You can edit the content and styling of this page, but not its layout or structure.';

    /**
     * Whether $user may only change what a page says and how it looks, not how it is built:
     * site.structure is denied. Without such a rule nothing is locked, so
     * principals with plain content rights keep what they could do before.
     */
    public static function locked(array $user, WorkspaceContext $workspace): bool
    {
        return (new PermissionService())->denies($user, 'site.structure', [
            'type' => 'site', 'workspace' => $workspace->slug(), 'principal' => $user,
        ]);
    }

    /** What may change in $place: for locked users a freeform area is structured, a flexible one stays as its layout set it up. */
    public static function mode(?array $place, bool $locked): string
    {
        $mode = $place['props']['editing'] ?? 'freeform';

        return $locked && $mode === 'freeform' ? 'structured' : $mode;
    }

    /** Whether locked users may style $place: only where its layout does not fix the styling for everyone. */
    public static function styling(?array $place, bool $locked): bool
    {
        return $locked && self::mode($place, false) === 'freeform';
    }

    /** @param ?array $place the area in the page's layout, or null when the layout does not show it */
    public static function validate(SiteRepository $site, string $field, ?array $place, mixed $existing, array $nodes, bool $locked = false): void
    {
        $mode = self::mode($place, $locked);
        if ($mode === 'freeform') return;
        $before = LayoutSchema::hasPageContent($existing) ? LayoutSchema::pageNodes($existing) : $place['children'] ?? [];
        $styling = self::styling($place, $locked);
        $structure = static fn(array $node): array => self::structure($node, $styling);
        $expected = array_map($structure, $before);
        $actual = array_map($structure, $nodes);
        if ($mode === 'structured' && $actual === $expected) return;
        if ($mode === 'flexible' && self::validFlexible($site, $actual, $expected)) return;
        throw new ValidationException([$field => $styling ? self::LOCKED_MESSAGE : 'The layout limits changes to the structure or styling of this page.']);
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

    /** Ignore placement IDs, editable component values, translatable content and, with $styling, how elements look. */
    private static function structure(array $node, bool $styling = false): array
    {
        unset($node['id'], $node['overrides']);
        $node['props'] = array_diff_key($node['props'], array_flip(LayoutSchema::localizedProps($node['kind'])));
        if ($styling) $node = self::withoutStyling($node);
        $node['children'] = array_map(static fn(array $child): array => self::structure($child, $styling), array_values(array_filter($node['children'],
            static fn(array $child): bool => $child['kind'] !== LayoutSchema::AREA_CONTENT || $child['children'] !== [])));
        return $node;
    }

    /** Drop what the builder's style tab edits, also per device and state. */
    private static function withoutStyling(array $node): array
    {
        $looks = array_flip(LayoutSchema::stylingProps($node['kind']));
        $node['props'] = array_diff_key($node['props'], $looks);
        unset($node['style']);
        foreach (['responsive', 'states'] as $group) {
            $variants = array_map(static fn(array $variant): array => array_diff_key($variant['props'] ?? [], $looks), $node[$group] ?? []);
            $node[$group] = array_filter($variants);
        }
        return $node;
    }
}
