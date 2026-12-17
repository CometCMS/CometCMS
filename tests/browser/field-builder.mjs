// Run after npm --workspace web run build: node tests/browser/field-builder.mjs.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'cometcms-field-builder-'));
let php, browser;
try {
  for (const path of ['app', 'config', 'index.php']) cpSync(join(root, 'cms', path), join(directory, path), { recursive: true });
  cpSync(process.env.COMET_ADMIN_OUT_DIR || join(root, 'dist/admin'), join(directory, 'admin'), { recursive: true });
  writeFileSync(join(directory, 'router.php'), `<?php
if (str_starts_with($_SERVER['REQUEST_URI'], '/admin/assets/') && is_file(__DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH))) return false;
$_SERVER['SCRIPT_NAME'] = '/index.php';
require __DIR__ . '/index.php';`);
  writeFileSync(join(directory, 'seed.php'), `<?php
require __DIR__ . '/app/bootstrap.php';
(new \\CometCMS\\Auth\\UserRepository())->create('form-admin', 'secret-password', 'admin');
(new \\CometCMS\\Workspaces\\WorkspaceRepository())->all();
(new \\CometCMS\\Content\\ContentTypeRepository())->save(['name' => 'inquiries', 'label' => 'Inquiries', 'fields' => ['name' => ['type' => 'text','label' => 'Name','layout' => ['width' => '1/2']], 'email' => ['type' => 'text', 'label' => 'Email','layout' => ['width' => '1/2']]]]);
(new \\CometCMS\\Content\\ContentTypeRepository())->save(['name' => 'projects', 'label' => 'Projects', 'fields' => [
  'category' => ['type' => 'select', 'multiple' => true, 'options' => ['Design','Web'], 'label' => 'Category', 'layout' => ['width' => '1/2']],
  'featured' => ['type' => 'boolean', 'label' => 'Featured', 'layout' => ['width' => '1/2']],
  'cover' => ['type' => 'media', 'label' => 'Cover image', 'layout' => ['width' => '1/2','heading' => 'Media']],
  'gallery' => ['type' => 'media','multiple' => true,'label' => 'Gallery','description' => 'All other images', 'layout' => ['width' => '1/2']],
  'website' => ['type' => 'text','label' => 'Live URL'],
  'description' => ['type' => 'markdown','label' => 'Description'],
]]);
session_id('field-builder-browser'); session_start(); $_SESSION['user_id'] = 'form-admin'; session_write_close();`);
  execFileSync('php', [join(directory, 'seed.php')]);
  const port = await new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
  const origin = `http://127.0.0.1:${port}`;
  php = spawn('php', ['-S', `127.0.0.1:${port}`, join(directory, 'router.php')], { cwd: directory, stdio: 'ignore' });
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  await page.context().addCookies([{ name: 'cometcms_admin', value: 'field-builder-browser', url: origin }]);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/admin/content-types/inquiries/edit');
  await page.getByRole('tab', { name: 'Fields', exact: true }).click();
  const builder = page.locator('.field-builder');
  const button = name => builder.getByRole('button', { name, exact: true });
  const add = async query => {
    await button('Add field').click();
    const search = page.getByRole('searchbox');
    await search.fill(query);
    await search.press('Enter');
  };
  await button('Name').waitFor();
  assert.equal(await builder.locator('input[aria-label]:disabled').count(), 2);
  assert.equal((await button('Name').boundingBox()).y, (await button('Email').boundingBox()).y);
  await add('textarea');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'field-2-label');
  await button('Name').click();
  await page.locator('button[form="type-form"]').click();
  await page.locator('#field-2-key').waitFor();
  await page.locator('#field-2-label').fill('Message');
  assert(await page.locator('#field-2-key').isVisible());
  await button('1/2').click();
  assert.equal((await button('Message').boundingBox()).width, (await button('Name').boundingBox()).width);
  await button('Full').click();
  await builder.getByRole('switch', { name: 'Required' }).click();
  await page.locator('#field-2-description').fill('How can we help?');
  await button('Move up').click();
  assert.equal(await button('Message').getAttribute('aria-pressed'), 'true');
  await button('Message').dragTo(button('Email'));
  await page.locator('#field-2-label').waitFor();
  assert.equal(await page.locator('#field-2-key').inputValue(), 'message');
  await button('Email').click();
  await builder.getByText('Advanced', { exact: true }).click();
  assert.equal(await page.locator('#field-1-key').isEditable(), false);
  await button('Message').click();
  await builder.locator('summary[aria-label="Field actions"]').click();
  await button('Duplicate field').click();
  await page.locator('#field-3-label').waitFor();
  await builder.locator('summary[aria-label="Field actions"]').click();
  await button('Remove field').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove field' }).click();
  await page.locator('#field-2-label').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await builder.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.setViewportSize({ width: 1280, height: 800 });
  await button('Group heading').click();
  await builder.getByPlaceholder('Group heading').fill('Contact details');
  await button('Move heading up').click();
  await button('Move heading up').click();
  const saved = page.waitForResponse(response => response.url().endsWith('/admin/api/content-types/inquiries') && response.request().method() === 'PUT');
  await page.locator('button[form="type-form"]').click();
  const response = await saved;
  assert.equal(response.status(), 200);
  const fields = response.request().postDataJSON().fields;
  assert.deepEqual(Object.keys(fields), ['name', 'email', 'message']);
  assert.equal(fields.message.type, 'textarea');
  assert.equal(fields.message.required, true);
  assert.equal(fields.name.layout.width, '1/2');
  assert.equal(fields.name.layout.heading.values.en, 'Contact details');
  await page.goto(origin + '/admin/content/inquiries/new');
  await page.getByRole('heading', { name: 'Contact details' }).waitFor();
  await page.goto(origin + '/admin/content/projects/new');
  const cover = page.getByRole('button', { name: /Choose media or drop/ });
  const gallery = page.getByRole('button', { name: /Choose media files or drop/ });
  await gallery.waitFor();
  assert.equal((await cover.boundingBox()).y, (await gallery.boundingBox()).y);
  const featured = page.getByRole('switch', { name: 'Featured' });
  await featured.click();
  assert.equal(await featured.getAttribute('aria-checked'), 'true');
  await page.locator('input[name="website"]').fill('https://example.org/');
  assert.equal(await page.getByRole('link', { name: 'Open link in new tab' }).getAttribute('href'), 'https://example.org/');
  await page.locator('input[name="website"]').fill('javascript:alert(1)');
  assert.equal(await page.getByRole('link', { name: 'Open link in new tab' }).count(), 0);
  await page.locator('input[name="website"]').fill('https://example.org/');
  await page.locator('.ProseMirror').fill('Project description');
  await page.getByRole('button', { name: 'Source', exact: true }).click();
  assert.match(await page.locator('.rich-root textarea').inputValue(), /Project description/);
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  await page.getByRole('button', { name: 'Enter full screen' }).click();
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await page.waitForFunction(() => !document.fullscreenElement);
  const dropFile = async (target, filename) => {
    await target.evaluate((el, name) => {
      const dt = new DataTransfer();
      const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), c => c.charCodeAt(0));
      dt.items.add(new File([bytes], name, { type: 'image/png' }));
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, filename);
  };
  await dropFile(gallery, 'first.png');
  const previews = page.locator('button[aria-label^="Preview "]');
  await previews.first().waitFor();
  await dropFile(page.getByRole('button', { name: 'Choose media files', exact: true }), 'second.png');
  await previews.nth(1).waitFor();
  const first = await previews.first().getAttribute('aria-label');
  await page.getByRole('button', { name: 'Move down', exact: true }).first().click();
  assert.equal(await previews.nth(1).getAttribute('aria-label'), first);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'More formatting options' }).click();
  assert(await page.locator('.rich-root').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  assert.deepEqual(errors, []);
  console.log('Field builder browser checks passed.');
} finally {
  await browser?.close();
  php?.kill();
  rmSync(directory, { recursive: true, force: true });
}
