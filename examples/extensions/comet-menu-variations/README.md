# CometCMS - Menu Variations

Eleven navigation elements that use your existing site menus. They appear in their own **Navigation** group of the elements palette:

- **Dropdown Navigation** — a header bar with compact dropdowns and nested links that expand in place. Choose plain, underlined or highlighted links, align the bar and dropdowns, and optionally add dividers or highlight the last link. The mobile button is on by default.
- **Utility Navigation** — compact account, contact or secondary links with optional icons, lines or dots. Links wrap by default. Enable the mobile button to save space or highlight the last link as an action.
- **Footer Columns** — each top-level item starts a group. Add children in the site menu to list links below that heading. Every level is visible. Choose auto-fit or two to five columns, bold, accented or underlined headings, and optional dividers. Fixed columns reduce to two on tablets and one on phones.
- **Footer Accordion** — groups open independently. Choose plus/minus or chevron indicators, plain or bordered rows, and optional dividers. Standalone links remain visible.
- **Mega Menu** — a horizontal bar whose items open a wide panel with their submenu in columns. Second-level items become column headings and deeper links are listed below them, without further clicks. The panel opens below the whole section (for headers) or as a floating box as wide as the menu. Automatic, two, three or four columns; soft, underlined or plain bar links; optional lines under the headings.
- **Pill Navigation** — chips that wrap across lines. Styles: soft, outline, solid (current page filled with the accent) and ghost. Align start, center, end or stretch across the row.
- **Segmented Navigation** — a *track* with a raised thumb on the current page, underlined *tabs*, or a *divided* button group. Fill the width with equal segments or fit the content and align it.
- **Numbered Navigation** — an editorial index with large links on the numbers' baseline. Numbering as 01, 1., I, A or none; medium, large or display link sizes; slide or fill hover effects; optional arrows and divider lines.
- **Navigation Cards** — clickable tiles in outline, filled, elevated or stripe styles. Two, three or four desktop columns, or auto-fit; regular or tall cards; start or centered text; optional corner arrows and numbers. Menu icons appear large at the top of a card.
- **Sidebar Navigation** — a vertical list for sidebars and docs. The current page is marked with a rail indicator, a filled pill or plain accent text.
- **Inline Links** — a row of text links for footers and legal links, separated by dots, slashes, pipes, dashes or nothing. Hover underlines, colors, or fades the other links. Align start, center, end or spread across the row.

Every element offers an accent color from the theme, including custom colors, and compact, comfortable or spacious spacing. The dropdown, utility bar, accordion, mega menu, pills, segments, cards and sidebar also take a corner radius from the theme's scale (none, S, M, L, full or the theme's own radius), and the mega menu, pills, segments and cards a surface color; the mega menu uses it for its panel, with black or white text for contrast. Version 1.1 replaced the earlier corner shapes with these theme values; saved choices carry over as round → full, rounded → M, large → L and square → none, so **rounded** and **large** now follow the theme's M and L sizes. The four new layouts, mega menu, pills, segments and inline links can show uppercase labels. Solid and filled current-page states pick black or white text for contrast with the accent. Cards become two columns on tablets and one on small phones unless set to auto. Use the builder's normal Style controls for typography, text color, backgrounds and outer spacing.

Menu labels, translations, icons, destinations, new-tab choices and current-page indicators use the same renderer as built-in navigation. In collapsible groups, parent links and submenu toggles remain separate. Groups without a destination use their label as the toggle. From 768 px up, Dropdown Navigation and Mega Menu open floating panels that close with Escape or a click elsewhere. Browsers without `::details-content` keep toggles on mega menu column headings. Below 768 px, Dropdown Navigation and Utility Navigation can use the CMS menu button. Native disclosure controls support keyboard interaction without extension JavaScript. Theme motion preferences and forced colors are respected.

Missing, empty or unselected menus render no navigation on the published page. The builder shows a placeholder. Decorative index numbers do not replace link labels. Editor texts are available in German. The extension includes no scripts, dependencies, theme preset or starter content.

Version 1.3 adds `block:cometcms/menu-dropdown`, `block:cometcms/menu-utility`, `block:cometcms/menu-footer-columns` and `block:cometcms/menu-footer-accordion`. Install the accompanying CMS renderer and compiler update before upgrading the extension. Existing layouts keep their saved settings and block kinds, including `block:cometcms/menu-mega`, `block:cometcms/menu-pills`, `block:cometcms/menu-segmented`, `block:cometcms/menu-index`, `block:cometcms/menu-cards`, `block:cometcms/menu-sidebar` and `block:cometcms/menu-inline`.

## Developing and packaging

```sh
npm run extensions -- validate examples/extensions/comet-menu-variations
npm run extensions -- pack examples/extensions/comet-menu-variations examples/extensions/comet-menu-variations.zip
node tests/browser/menu-variations.mjs
```

The browser check renders the real extension and theme in isolated temporary storage. It checks desktop and mobile layouts, long labels, nested disclosures, repeated menu instances, keyboard interaction, accent colors and reduced motion. It requires PHP, Playwright and Chrome/Chromium; set `CHROME_BIN` to override the browser executable.

## Shared props

The menu, accent, surface, corners, spacing, uppercase, alignment, final action and mobile button controls are declared once under `shared_props` in `comet-extension.json` and used by each block with `{"use": "corners"}`. Their German texts live once under `shared_props` in `i18n/de.json`.

## Menu properties in other extensions

The extension API now supports a `menu` property:

```json
"navigation": { "type": "menu", "label": "Menu", "default": "main" }
```

Render it inside a block container using `<div>{{{navigation}}}</div>`. CometCMS supplies an accessible, localized `<nav>` with the shared `.c-menu`, `.c-menu-list`, `.c-submenu` and disclosure classes. Scope custom styles to your block's wrapper. The saved value is a menu name, so menus stay site-owned and translated independently from the layout. A missing or empty menu is falsy on published pages. Menu properties also work in list item fields.

Two optional fields control how a menu property renders. The saved menu selection remains a string.

- `menu_mode` defaults to `grouped` for one open sibling per level. Use `independent` for multiple open groups or `expanded` for ordinary nested lists without controls.
- `collapse_mobile_prop` names a boolean property in the same block or list item. When true, the CMS adds its localized mobile button. Omit the field for always-visible navigation.

```json
{
  "navigation": { "type": "menu", "label": "Menu", "default": "main", "collapse_mobile_prop": "collapse_mobile" },
  "collapse_mobile": { "type": "bool", "label": "Mobile menu button", "default": true }
}
```
