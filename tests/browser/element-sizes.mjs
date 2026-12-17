// Run after npm run web:build: node tests/browser/element-sizes.mjs (requires PHP and Chrome/Chromium).
// Checks sizes in other units than px, in the page builder and in the real stylesheet.
// Uses a temporary installation; ADMIN_DIST may name another admin build, SCREENSHOT a file for the inspector.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'cometcms-element-sizes-'));
let php, browser;
try {
  for (const path of ['app', 'config', 'index.php']) cpSync(join(root, 'cms', path), join(directory, path), { recursive: true });
  cpSync(process.env.ADMIN_DIST || join(root, 'dist/admin'), join(directory, 'admin'), { recursive: true });
  writeFileSync(join(directory, 'router.php'), `<?php
if (str_starts_with($_SERVER['REQUEST_URI'], '/admin/assets/') && is_file(__DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH))) return false;
$_SERVER['SCRIPT_NAME'] = '/index.php';
require __DIR__ . '/index.php';`);
  writeFileSync(join(directory, 'seed.php'), `<?php
require __DIR__ . '/app/bootstrap.php';
(new \\CometCMS\\Auth\\UserRepository())->create('sizes-admin', 'secret-password', 'admin');
(new \\CometCMS\\Workspaces\\WorkspaceRepository())->all();
(new \\CometCMS\\Content\\ContentTypeRepository())->save(['name' => 'posts']);
\\CometCMS\\Content\\ContentRepository::make()->save('posts', ['title' => 'Sizes', 'slug' => 'sizes'], ['id' => 'sizes-admin']);
$site = new \\CometCMS\\Site\\SiteRepository();
$media = $site->workspace()->path('media');
if (!is_dir($media)) mkdir($media, 0775, true);
file_put_contents($media . '/photo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="800"><rect width="1600" height="800" fill="teal"/></svg>');
file_put_contents($media . '/small.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><rect width="100" height="50" fill="teal"/></svg>');
$site->saveSettings(['enabled' => true, 'routes' => ['posts' => ['enabled' => true, 'pattern' => '/posts/{slug}']]]);
$node = \\CometCMS\\Site\\LayoutSchema::node(...);
$caption = str_repeat('A caption much longer than the image. ', 12);
$elements = [
  'px' => ['image', ['media' => 'photo.svg', 'max_width' => 390]],
  'share' => ['image', ['media' => 'photo.svg', 'max_width' => '50%']],
  'share-crop' => ['image', ['media' => 'photo.svg', 'max_width' => '50%', 'ratio' => '1:1']],
  'share-caption' => ['image', ['media' => 'photo.svg', 'max_width' => '50%', 'caption' => $caption]],
  'min-share' => ['image', ['media' => 'small.svg', 'min_width' => '40%']],
  'min-share-caption' => ['image', ['media' => 'small.svg', 'min_width' => '40%', 'caption' => $caption]],
  'both-share' => ['image', ['media' => 'small.svg', 'min_width' => '40%', 'max_width' => '60%']],
  'crossed' => ['image', ['media' => 'small.svg', 'min_width' => '90%', 'max_width' => '10rem']],
  'mixed' => ['image', ['media' => 'small.svg', 'min_width' => 200, 'max_width' => '50%']],
  'vw' => ['image', ['media' => 'photo.svg', 'max_width' => '25vw']],
  'svh' => ['image', ['media' => 'photo.svg', 'max_width' => '50svh']],
  'icon' => ['icon', ['size' => '3rem', 'shape' => 'circle', 'shape_padding' => '1rem']],
  'icon-px' => ['icon', ['size' => 48, 'shape' => 'circle', 'shape_padding' => 16]],
  'toggle' => ['theme_toggle', ['size' => '2rem']],
];
$children = [];
foreach ($elements as $id => [$kind, $props]) $children[] = ['id' => $id] + $node($kind, $props);
$column = ['id' => 'column'] + $node('column', [], [], $children);
$section = ['id' => 'section'] + $node('section', ['divider_top' => 'wave', 'divider_top_height' => '20vh', 'divider_bottom' => 'wave', 'divider_bottom_height' => 90], [], [$node('row', [], [], [$column])]);
$section['responsive'] = ['mobile' => ['props' => ['divider_top_height' => '5rem']]];
$site->saveLayout('posts', 'detail', [$section]);
session_id('sizes-session'); session_start(); $_SESSION['user_id'] = 'sizes-admin'; session_write_close();`);
  execFileSync('php', [join(directory, 'seed.php')], { stdio: 'inherit' });
  const port = await new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
  const origin = `http://127.0.0.1:${port}`;
  php = spawn('php', ['-S', `127.0.0.1:${port}`, join(directory, 'router.php')], { cwd: directory, stdio: 'ignore' });
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.context().addCookies([{ name: 'cometcms_admin', value: 'sizes-session', url: origin }]);
  await page.addInitScript(() => localStorage.setItem('cometcms-builder-guide-seen', '1'));
  await page.goto(origin + '/admin/page-builder/builder/layout/posts/detail');

  const canvas = page.frameLocator('.builder-stage iframe');
  const node = (id) => canvas.locator(`[data-node="${id}"]`);
  const near = (actual, expected, message) => assert(Math.abs(actual - expected) < 1.5, `${message}: expected ${expected}, got ${actual}`);
  await node('share').waitFor();
  const measure = () => canvas.locator('body').evaluate((body) => {
    const width = (el) => el?.getBoundingClientRect().width ?? 0;
    const find = (id) => body.querySelector(`[data-node="${id}"]`);
    const view = body.ownerDocument.defaultView;
    return {
      // Any block without a width of its own spans the column's content box.
      column: width(find('toggle')), vw: view.innerWidth, vh: view.innerHeight,
      rem: parseFloat(getComputedStyle(body.ownerDocument.documentElement).fontSize),
      images: Object.fromEntries([...body.querySelectorAll('.c-el-image')].map((el) => [el.dataset.node, { element: width(el), image: width(el.querySelector('.c-ratio') ?? el.querySelector('img')) }])),
      icon: [width(find('icon').querySelector('svg')), width(find('icon').querySelector('.c-icon-shape'))],
      iconPixels: [width(find('icon-px').querySelector('svg')), width(find('icon-px').querySelector('.c-icon-shape'))],
      toggle: Math.max(...[...find('toggle').querySelectorAll('svg')].map(width)),
      dividers: [...body.querySelectorAll('.c-shape')].map((el) => el.getBoundingClientRect().height),
    };
  });
  await page.waitForFunction(() => [...document.querySelector('.builder-stage iframe').contentDocument.images].every((image) => image.loading = 'eager'));
  await page.waitForFunction(() => [...document.querySelector('.builder-stage iframe').contentDocument.images].every((image) => image.complete && image.naturalWidth));
  const m = await measure();
  const expected = {
    px: 390, share: m.column * 0.5, 'share-crop': m.column * 0.5, 'share-caption': m.column * 0.5,
    'min-share': m.column * 0.4, 'min-share-caption': m.column * 0.4, 'both-share': m.column * 0.4,
    crossed: 10 * m.rem, mixed: 200, vw: m.vw * 0.25, svh: m.vh * 0.5,
  };
  for (const [id, width] of Object.entries(expected)) near(m.images[id].image, width, `${id} image width`);
  near(m.icon[0], 3 * m.rem, 'rem icon'); near(m.icon[1], 5 * m.rem, 'rem icon shape');
  near(m.iconPixels[0], 48, 'px icon'); near(m.iconPixels[1], 80, 'px icon shape');
  near(m.toggle, 2 * m.rem, 'rem theme toggle');
  near(m.dividers[0], m.vh * 0.2, 'vh divider'); near(m.dividers[1], 90, 'px divider');

  // Changing the unit keeps about the same size; the number then counts in the new unit.
  await node('px').click();
  const number = page.locator('#builder-px-props-max_width');
  const unit = page.getByRole('combobox', { name: 'Maximum width: Unit', exact: true });
  await number.waitFor();
  assert.equal(await number.inputValue(), '390');
  assert.deepEqual(await unit.locator('option').allTextContents(), ['px', '%', 'rem', 'vw', 'vh', 'svh', 'dvh']);
  const styled = (id, text) => page.waitForFunction(([id, text]) => document.querySelector('.builder-stage iframe')?.contentDocument?.querySelector(`[data-node="${id}"]`)?.getAttribute('style')?.includes(text), [id, text]);
  await unit.selectOption('%');
  await styled('px', '--c-img-max:33%');
  assert.equal(await number.inputValue(), '33');
  await number.fill('62.5'); await number.press('Tab');
  await styled('px', '--c-img-max:62.5%');
  // An unset size remembers the unit picked for it.
  const minimum = page.locator('#builder-px-props-min_width');
  const minimumUnit = page.getByRole('combobox', { name: 'Minimum width: Unit', exact: true });
  await minimumUnit.selectOption('svh');
  assert.equal(await minimum.inputValue(), '');
  await minimum.fill('20'); await minimum.press('Tab');
  await styled('px', '--c-img-min:20svh');
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT });
  if (process.env.SCREENSHOT) {
    await page.evaluate(() => { document.documentElement.dataset.mode = 'dark'; });
    await page.screenshot({ path: process.env.SCREENSHOT.replace('.png', '-dark.png') });
  }
  await minimum.fill(''); await minimum.press('Tab');
  await page.waitForFunction(() => !document.querySelector('.builder-stage iframe').contentDocument.querySelector('[data-node="px"]').getAttribute('style').includes('--c-img-min'));
  assert.equal(await minimumUnit.inputValue(), 'svh');

  // Units survive saving and loading.
  const saved = page.waitForResponse((response) => response.request().method() === 'PUT' && response.url().includes('/site/'));
  await page.keyboard.press('Control+s');
  assert.equal((await saved).status(), 200);
  await page.reload();
  await styled('px', '--c-img-max:62.5%');
  assert.deepEqual(errors, []);
  console.log('Element sizes passed: units in images, captions, crops, icons, toggles and dividers, and changing units in the builder.');
} finally {
  await browser?.close();
  php?.kill();
  rmSync(directory, { recursive: true, force: true });
}
