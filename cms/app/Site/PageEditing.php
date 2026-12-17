<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Auth\PermissionService;
use CometCMS\Core\ValidationException;
use CometCMS\Workspaces\WorkspaceContext;

/** Constrain page edits against the saved page, or its starter sections on first edit. */
final class PageEditing
{
    /** What a user may change on pages: everything, elements within fixed containers, or only texts, links and media. */
    public const FULL = 'full';
    public const ELEMENTS = 'elements';
    public const CONTENT = 'content';

    public const ELEMENTS_MESSAGE = 'You can edit the elements and styling of this page, but not its containers or layout.';
    public const CONTENT_MESSAGE = 'You can edit the content of this page, but not its elements, styling or layout.';

    /**
     * How much of a page $user may change: site.structure or site.elements
     * is denied. Without such a rule nothing is locked, so principals with
     * plain content rights keep what they could do before.
     */
    public static function access(array $user, WorkspaceContext $workspace): string
    {
        $permissions = new PermissionService();
        $context = ['type' => 'site', 'workspace' => $workspace->slug(), 'principal' => $user];

        return match (true) {
            $permissions->denies($user, 'site.elements', $context) => self::CONTENT,
            $permissions->denies($user, 'site.structure', $context) => self::ELEMENTS,
            default => self::FULL,
        };
    }

    /** Whether $user may not change a page's containers or switch its layout. */
    public static function locked(array $user, WorkspaceContext $workspace): bool
    {
        return self::access($user, $workspace) !== self::FULL;
    }

    /** What may change in $place: the stricter of what its layout and the user's access allow. */
    public static function mode(?array $place, string $access = self::FULL): string
    {
        $mode = $place['props']['editing'] ?? 'freeform';

        return match (true) {
            $access === self::CONTENT => 'structured',
            $access === self::ELEMENTS && $mode === 'freeform' => 'elements',
            default => $mode,
        };
    }

    /** @param ?array $place the area in the page's layout, or null when the layout does not show it */
    public static function validate(SiteRepository $site, string $field, ?array $place, mixed $existing, array $nodes, string $access = self::FULL): void
    {
        $mode = self::mode($place, $access);
        if ($mode === 'freeform') return;
        $before = LayoutSchema::hasPageContent($existing) ? LayoutSchema::pageNodes($existing) : $place['children'] ?? [];
        if ($mode === 'elements') {
            if (self::containers($nodes) === self::containers($before)) return;
            throw new ValidationException([$field => self::ELEMENTS_MESSAGE]);
        }
        $expected = array_map(self::structure(...), $before);
        $actual = array_map(self::structure(...), $nodes);
        if ($mode === 'structured' && $actual === $expected) return;
        if ($mode === 'flexible' && self::validFlexible($site, $actual, $expected)) return;
        throw new ValidationException([$field => $access === self::CONTENT ? self::CONTENT_MESSAGE : 'The layout limits changes to the structure or styling of this page.']);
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
        $node = self::withoutContent($node);
        $node['children'] = array_map(self::structure(...), array_values(array_filter($node['children'],
            static fn(array $child): bool => $child['kind'] !== LayoutSchema::AREA_CONTENT || $child['children'] !== [])));
        return $node;
    }

    private static function withoutContent(array $node): array
    {
        unset($node['id'], $node['overrides']);
        $node['props'] = array_diff_key($node['props'], array_flip(LayoutSchema::localizedProps($node['kind'])));
        return $node;
    }

    /**
     * The containers and component instances in $nodes, without content and
     * styling. Elements leave only the containers inside them (as in tabs);
     * a list's card belongs to the list.
     */
    private static function containers(array $nodes): array
    {
        $found = [];
        foreach ($nodes as $node) {
            if ($node['kind'] === 'collection') continue;
            $inside = self::containers($node['children'] ?? []);
            if (in_array($node['kind'], [...LayoutSchema::STRUCTURE, LayoutSchema::COMPONENT], true)) {
                $found[] = ['children' => $inside] + self::withoutStyling(self::withoutContent($node));
            } else {
                array_push($found, ...$inside);
            }
        }
        return $found;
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
