// Run after npm --workspace web run build: node tests/browser/entry-editor.mjs.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'cometcms-entry-editor-'));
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
(new \\CometCMS\\Content\\ContentTypeRepository())->save(['name' => 'inquiries', 'label' => 'Inquiries', 'api_enabled' => true, 'fields' => ['name' => ['type' => 'text','label' => 'Name','layout' => ['width' => '1/2']], 'email' => ['type' => 'text', 'label' => 'Email','layout' => ['width' => '1/2']]]]);
$entry = \\CometCMS\\Content\\ContentRepository::make()->save('inquiries', ['title' => 'Welcome', 'slug' => 'welcome', 'status' => 'published'], ['id' => 'form-admin']);
(new \\CometCMS\\Site\\SiteRepository())->saveSettings(['routes' => ['inquiries' => ['enabled' => true, 'pattern' => '/inquiries/{slug}']]]);
session_id('entry-editor-browser'); session_start(); $_SESSION['user_id'] = 'form-admin'; session_write_close(); echo $entry['uid'];`);
  const uid = execFileSync('php', [join(directory, 'seed.php')]).toString().trim();
  const port = await new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
  const origin = `http://127.0.0.1:${port}`;
  php = spawn('php', ['-S', `127.0.0.1:${port}`, join(directory, 'router.php')], { cwd: directory, stdio: 'ignore' });
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.context().addCookies([{ name: 'cometcms_admin', value: 'entry-editor-browser', url: origin }]);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1500, height: 980 });
  await page.goto(origin + '/admin/content/inquiries/' + uid);
  await page.locator('#content-title').waitFor();
  await page.getByText('Saved', { exact: true }).waitFor();
  const status = page.locator('#content-status');
  assert.equal(await status.inputValue(), 'published');
  const titleBox = await page.locator('#content-title').boundingBox();
  assert((await status.boundingBox()).x > titleBox.x + titleBox.width);
  const apiLink = page.locator('details a');
  assert.equal(await apiLink.isVisible(), false);
  await page.getByText('Developer options', { exact: true }).click();
  await apiLink.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.editor-sticky-header button[title="Settings"]').click();
  await status.selectOption('draft');
  await page.keyboard.press('Escape');
  await status.waitFor({state:'hidden'});
  assert(await page.locator('#entry-form').evaluate(form => form.scrollWidth <= form.clientWidth));
  await page.setViewportSize({ width: 1500, height: 980 });
  assert.equal(await status.inputValue(), 'draft');
  await apiLink.waitFor();
  await page.getByText('Unsaved changes', { exact: true }).waitFor();
  await status.selectOption('published');
  await page.getByText('Saved', { exact: true }).waitFor();
  await page.goto(origin + '/admin/content/inquiries/new');
  await page.locator('#content-locale').waitFor();
  assert.equal(await page.locator('#entry-form details').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Entry editor browser checks passed.');
} finally {
  await browser?.close();
  php?.kill();
  rmSync(directory, { recursive: true, force: true });
}
