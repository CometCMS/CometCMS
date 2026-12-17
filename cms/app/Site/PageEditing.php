<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Auth\PermissionService;
use CometCMS\Core\ValidationException;
use CometCMS\Workspaces\WorkspaceContext;

/** Constrain page edits against the saved page, or its starter sections on first edit. */
final class PageEditing
{
    public const LOCKED_MESSAGE = 'You can edit the content of this page, but not its layout, structure or styling.';

    /**
     * Whether $user may only change what a page says, not how it is built:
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

    /** @param ?array $place the area in the page's layout, or null when the layout does not show it */
    public static function validate(SiteRepository $site, string $field, ?array $place, mixed $existing, array $nodes, bool $locked = false): void
    {
        $mode = self::mode($place, $locked);
        if ($mode === 'freeform') return;
        $before = LayoutSchema::hasPageContent($existing) ? LayoutSchema::pageNodes($existing) : $place['children'] ?? [];
        $expected = array_map(self::structure(...), $before);
        $actual = array_map(self::structure(...), $nodes);
        if ($mode === 'structured' && $actual === $expected) return;
        if ($mode === 'flexible' && self::validFlexible($site, $actual, $expected)) return;
        throw new ValidationException([$field => $locked ? self::LOCKED_MESSAGE : 'The layout limits changes to the structure or styling of this page.']);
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
