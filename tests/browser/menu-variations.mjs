// node tests/browser/menu-variations.mjs
// Render installed blocks with real site CSS; no running CMS or workspace changes.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const rendered = spawnSync('php', [], { encoding: 'utf8', input: `<?php
require ${JSON.stringify(root + 'tests/php/bootstrap.php')};
use CometCMS\\Extensions\\Extension;
use CometCMS\\Site\\LayoutSchema;
use CometCMS\\Site\\NodeRenderer;
use CometCMS\\Site\\SiteContext;
use CometCMS\\Site\\SiteRepository;
use CometCMS\\Site\\Theme;
comet_test_reset_storage();
try {
    $site = new SiteRepository();
    $installed = $site->blocks()->installFiles(Extension::readDirectory(${JSON.stringify(root + 'examples/extensions/comet-menu-variations')}));
    $item = static fn(string $id, string $label, array $children = [], bool $link = true): array => [
        'id' => $id, 'label' => $label, 'link' => $link ? ['type' => 'url', 'url' => '#' . $id] : ['type' => 'none'], 'children' => $children,
    ];
    $site->saveMenus([['name' => 'main', 'label' => 'Explore the site', 'items' => [
        $item('start', 'Start here') + ['icon' => 'mdi:star-outline'],
        $item('work', 'Selected work', [$item('websites', 'Websites', [$item('comet', 'CometCMS')])]),
        $item('studio', 'Inside the studio', [$item('team', 'Meet the team'), $item('process', 'Our process', [$item('steps', 'Steps')], false)], false),
        $item('contact', 'Let’s make something together — contact our studio'),
    ]]]);
    $renderer = new NodeRenderer(SiteContext::make($site));
    $html = '';
    // The mega menu comes last: its open panel covers what follows it.
    usort($installed['blocks'], static fn(string $a, string $b): int => str_ends_with($a, 'menu-mega') <=> str_ends_with($b, 'menu-mega'));
    foreach ($installed['blocks'] as $name) {
        $node = LayoutSchema::node('block:' . $name, ['accent' => 'accent']);
        $html .= '<section class="' . (str_ends_with($name, 'menu-mega') ? 'c-section' : '') . '"><h2>' . $site->blocks()->get('block:' . $name)['title'] . '</h2>' . $renderer->render([$node]) . '</section>';
    }
    $html .= '<template id="options">' . $renderer->render([
        LayoutSchema::node('block:cometcms/menu-dropdown', ['collapse_mobile' => false, 'action' => true, 'style' => 'highlight']),
        LayoutSchema::node('block:cometcms/menu-utility', ['collapse_mobile' => true, 'icons' => false, 'alignment' => 'end']),
        LayoutSchema::node('block:cometcms/menu-footer-columns', ['columns' => 'five', 'heading' => 'line', 'dividers' => true]),
        LayoutSchema::node('block:cometcms/menu-footer-accordion', ['indicator' => 'chevron', 'style' => 'bordered']),
    ]) . '</template>';
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>';
    echo file_get_contents(COMET_APP . '/Site/assets/site.css') . Theme::stylesheet($site->theme()) . $renderer->blockStylesheet();
    echo 'body{margin:0}main{max-width:1100px;padding:24px;margin:auto}section{margin-bottom:48px}h2{font-size:14px;margin-bottom:18px}</style><body class="c-site"><main>' . $html . '</main></body></html>';
} finally {
    comet_test_remove_directory(COMET_STORAGE);
}
` });
assert.equal(rendered.status, 0, rendered.stderr);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.setContent(rendered.stdout);
  assert.equal(await page.getByRole('navigation', { name: 'Explore the site' }).count(), 11);
  for (const width of [1280, 768, 767, 375, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.locator('.c-menu-toggle').evaluateAll((nodes) => nodes.forEach((node) => { node.checked = innerWidth < 768; }));
    // All parents and their grandchildren must remain in flow, including on narrow screens.
    await page.locator('details').evaluateAll((nodes) => nodes.forEach((node) => { node.open = true; }));
    const result = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      columns: getComputedStyle(document.querySelector('.cometcms-mv--cards .c-menu-list')).gridTemplateColumns.split(' ').length,
      linksVisible: [...document.querySelectorAll('nav a')].every((node) => node.getBoundingClientRect().width > 0),
      inlineSubmenus: [...document.querySelectorAll('.c-submenu')].every((node) => getComputedStyle(node).position !== 'absolute'
        || (innerWidth >= 768 && node.matches(':is(.cometcms-mv--mega, .cometcms-mv--dropdown) .c-menu-list > li > details > ul'))),
    }));
    assert.equal(result.overflow, false, `${width}px: long labels and open trees fit the viewport`);
    assert.equal(result.columns, width <= 480 ? 1 : width <= 760 ? 2 : 3);
    assert.equal(result.linksVisible, true);
    assert.equal(result.inlineSubmenus, true);
  }

  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.locator('details').evaluateAll((nodes) => nodes.forEach((node) => { node.open = false; }));
  const columns = page.locator('.cometcms-mv--footer-columns');
  assert.equal(await columns.locator('details').count(), 0);
  assert.equal(await columns.getByRole('link', { name: 'Steps' }).isVisible(), true);
  for (const nav of await page.locator('nav:has(details)').all()) {
    const workToggle = nav.locator(':scope > ul > li > details > summary[aria-label="Selected work"]');
    await workToggle.focus();
    await page.keyboard.press('Enter');
    assert.equal(await workToggle.evaluate((node) => node.parentElement.open), true, 'Keyboard opens a linked parent’s submenu');
    await nav.getByRole('link', { name: 'Websites', exact: true }).focus();
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Websites');
    await nav.getByText('Inside the studio', { exact: true }).click();
    assert.equal(await nav.getByRole('link', { name: 'Meet the team' }).isVisible(), true, 'A group without a destination opens its submenu');
  }
  const accordion = page.locator('.cometcms-mv--footer-accordion');
  assert.equal(await accordion.locator('.c-menu-list > li > details[open]').count(), 2);
  // The mega menu opens one panel at a time, as wide as its section, with every level in view.
  const mega = page.locator('.cometcms-mv--mega');
  await mega.locator('summary[aria-label="Selected work"]').click();
  assert.equal(await mega.locator('.c-menu-list > li > details[open]').count(), 1);
  assert.equal(await mega.getByRole('link', { name: 'CometCMS', exact: true }).isVisible(), true, 'Third level needs no further click');
  assert.equal(await mega.locator('.c-submenu summary').first().isVisible(), false, 'Nested toggles are gone');
  assert.equal(await mega.locator('.c-menu-list > li > details > ul > li > .c-menu-label').first().evaluate((node) => getComputedStyle(node).fontWeight), '600');
  const boxes = await mega.evaluate((node) => {
    const panel = node.querySelector('.c-menu-list > li > details[open] > ul').getBoundingClientRect();
    const section = node.closest('.c-section').getBoundingClientRect();
    return { widths: [panel.width, section.width], tops: [panel.top, section.bottom] };
  });
  assert.equal(Math.round(boxes.widths[0]), Math.round(boxes.widths[1]));
  assert.equal(Math.round(boxes.tops[0]), Math.round(boxes.tops[1]));
  const heading = mega.locator('summary', { hasText: 'Our process' });
  await mega.getByText('Inside the studio', { exact: true }).click();
  assert.equal(await heading.evaluate((node) => getComputedStyle(node).fontWeight), '600', 'A heading without a link looks like the others');
  assert.equal(await mega.getByText('Our process', { exact: true }).isVisible() && await mega.getByRole('link', { name: 'Steps' }).isVisible(), true);
  assert.equal(await heading.evaluate((node) => { node.focus(); return document.activeElement === node; }), false, 'It is not a focus stop');
  await mega.locator('summary[aria-label="Selected work"]').click();
  if (process.env.COMET_MEGA_SCREENSHOT) await page.screenshot({ path: process.env.COMET_MEGA_SCREENSHOT, fullPage: true });

  // Opening the same menu in another element must not close another element's disclosure.
  assert.equal(await page.locator('nav > ul > li > details[open]').count(), 11);
  const start = page.getByRole('link', { name: 'Start here', exact: true }).first();
  await start.click();
  assert.equal(await page.evaluate(() => location.hash), '#start');
  assert.equal(await page.locator('nav .c-menu-icon').count(), 11);
  await start.hover();
  await start.evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
  assert.equal(await start.evaluate((node) => {
    const reference = document.createElement('span');
    reference.style.color = 'var(--c-accent)';
    node.after(reference);
    const matches = getComputedStyle(node).color === getComputedStyle(reference).color;
    reference.remove();
    return matches;
  }), true, 'Accent properties follow the active theme');

  // Activate the same dismissal handlers as the public site after testing native controls alone.
  const menus = readFileSync(root + 'cms/app/Site/assets/menus.js', 'utf8');
  await page.evaluate(async (source) => {
    const module = await import('data:text/javascript,' + encodeURIComponent(source));
    module.initMenus(document);
  }, menus);
  const dropdown = page.locator('.cometcms-mv--dropdown');
  const work = dropdown.locator('summary[aria-label="Selected work"]');
  const panel = dropdown.locator('.c-menu-list > li > details[open] > ul');
  await page.locator('h2').first().click();
  await work.click();
  assert.equal(await panel.evaluate((node) => getComputedStyle(node).position), 'absolute');
  await dropdown.getByRole('link', { name: 'Websites', exact: true }).focus();
  await page.keyboard.press('Escape');
  assert.equal(await work.evaluate((node) => document.activeElement === node), true);
  assert.equal(await panel.count(), 0);
  await work.click();
  await page.locator('h2').first().click();
  assert.equal(await panel.count(), 0);
  assert.equal(await accordion.locator('.c-menu-list > li > details[open]').count(), 2);
  const button = dropdown.locator('.c-menu-button');
  const list = dropdown.locator('.c-menu-list');
  for (const width of [768, 767, 375, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await button.isVisible(), width < 768);
    assert.equal(await list.isVisible(), width >= 768);
    assert.equal(await page.locator('.cometcms-mv--utility .c-menu-list').isVisible(), true);
    if (width >= 768) continue;
    await button.click();
    assert.equal(await list.isVisible(), true);
    await work.click();
    assert.equal(await panel.evaluate((node) => getComputedStyle(node).position), 'static');
    await page.keyboard.press('Escape');
    assert.equal(await list.isVisible(), false);
    await page.keyboard.press('Space');
    assert.equal(await list.isVisible(), true);
    await page.locator('h2').first().click();
    assert.equal(await list.isVisible(), false);
    await work.evaluate((node) => { node.parentElement.open = false; });
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.cometcms-mv a').evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).transitionDuration === '0s')), true);
  if (process.env.COMET_MENU_SCREENSHOT) {
    await page.screenshot({ path: process.env.COMET_MENU_SCREENSHOT, fullPage: true });
  }
  await page.evaluate(() => document.querySelector('main').replaceChildren(document.querySelector('#options').content));
  assert.equal(await dropdown.locator('.c-menu-list > li:last-child a').evaluate((a) => getComputedStyle(a).backgroundColor !== 'rgba(0, 0, 0, 0)'), true);
  assert.equal(await accordion.locator('.c-menu-list > li').first().evaluate((li) => getComputedStyle(li).borderTopWidth), '1px');
  const utility = page.locator('.cometcms-mv--utility');
  for (const [width, count] of [[1280, 5], [768, 2], [320, 1]]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await columns.locator('.c-menu-list').evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(' ').length), count);
    assert.equal(await list.isVisible(), true);
    assert.equal(await utility.locator('.c-menu-button').isVisible(), width < 768);
  }
  await utility.evaluate((node) => { node.style.width = '5rem'; node.style.marginLeft = 'auto'; });
  await utility.locator('.c-menu-button').click();
  assert.equal(await utility.locator('.c-menu-icon').isVisible(), false);
  assert.equal(await utility.locator('.c-menu-list').evaluate((ul) => {
    const rect = ul.getBoundingClientRect();
    return rect.width >= 200 && rect.left >= 0 && rect.right <= innerWidth;
  }), true, 'The mobile panel fits a narrow right-aligned header slot');
  console.log('Menu Variations browser checks passed (desktop/mobile, long labels, nested menus, independent instances, keyboard, links, theme accents, reduced motion).');
} finally {
  await browser.close();
}
