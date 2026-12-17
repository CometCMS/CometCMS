// Run with: node tests/browser/template-conditions.mjs (requires Chrome/Chromium).
// Exercises the layout settings in the builder's side panel with in-memory API data only.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createServer } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from 'tailwindcss';
import loadConfig from 'tailwindcss/loadConfig.js';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const entry = `
import { createApp, h, ref } from 'vue';
import { createPinia } from 'pinia';
import Panel from '${root}web/src/components/site/BuilderLayoutSettings.vue';
import { useSiteStore } from '${root}web/src/stores/site.js';
import { api } from '${root}web/src/api/index.js';
import { defaultTemplate, templateById, withTemplate } from '${root}web/src/composables/templates.js';
import { setLocale } from '${root}web/src/i18n/index.js';
import '${root}web/src/style.css';
window.setLocale = setLocale;
window.entryReads = [];
window.failEntries = false;
api.content.list = async (type, { offset, limit }) => {
  window.entryReads.push({ type, offset });
  if (window.failEntries) throw new Error('Entries failed to load');
  return { data: Array.from({ length: Math.min(limit, 205 - offset) }, (_, index) => ({
    uid: type + '-' + (offset + index), title: 'Entry ' + (offset + index), slug: 'slug-' + (offset + index),
  })), meta: { total: 205 } };
};
const pinia = createPinia();
const site = useSiteStore(pinia);
window.site = site;
const chosen = { id: 'chosen', name: 'Chosen entries', header: 'default', footer: 'default', conditions: [{ field: 'uid', op: 'equals', value: [] }] };
const types = ['posts', 'pages'].map(name => ({ name, label: name, fields: { title: { type: 'text', label: 'Title' } } }));
site.draft = { templates: Object.fromEntries(types.map(({ name }) => [name, { detail: [structuredClone(chosen), defaultTemplate()] }])) };
const type = ref('posts');
const template = ref('chosen');
Object.assign(window, { showType: value => { type.value = value; }, showTemplate: value => { template.value = value; } });
// As narrow as the inspector can get.
createApp({ render: () => h('main', { style: 'width: 260px' }, [h(Panel, {
  key: type.value + template.value,
  selected: templateById(site.draft.templates, type.value, 'detail', template.value),
  schema: types.find(item => item.name === type.value),
  components: [], variant: 'detail', usage: { count: 1, entries: [{ id: 'posts-1', title: 'Entry 1' }] },
  onChange: changes => { site.draft.templates = withTemplate(site.draft.templates, type.value, 'detail', template.value, changes); },
})]) }).use(pinia).mount('#app');
`;

let server, browser;
try {
  server = await createServer({
    configFile: false, root: join(root, 'web'), base: '/admin/', logLevel: 'error',
    css: { postcss: { plugins: [tailwindcss({ ...loadConfig(join(root, 'web/tailwind.config.js')), content: [join(root, 'web/src/**/*.{vue,js}')] })] } },
    plugins: [vue(), {
      name: 'template-conditions-fixture',
      resolveId(id) { if (id === 'virtual:template-conditions') return '\0virtual:template-conditions'; },
      load(id) { if (id === '\0virtual:template-conditions') return entry; },
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url?.endsWith('/template-conditions')) return next();
          const html = await server.transformIndexHtml('/admin/template-conditions', '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="app"></div><script type="module" src="/@id/__x00__virtual:template-conditions"></script></body></html>');
          res.setHeader('Content-Type', 'text/html'); res.end(html);
        });
      },
    }], server: { host: '127.0.0.1', port: 0 },
  });
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('cometcms-admin-locale', 'en'));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin/template-conditions`);
  const layout = (type = 'posts') => page.evaluate(type => JSON.parse(JSON.stringify(window.site.draft.templates[type].detail[0])), type);
  const search = page.getByRole('textbox', { name: 'Search options' });
  const pick = async (picker, name) => {
    await picker.click();
    await search.fill(name);
    await page.getByRole('option', { name, exact: true }).click();
    await page.keyboard.press('Escape');
  };

  // Selected pages are a plain list, with entries beyond the first two result pages.
  await page.getByRole('radio', { name: 'Selected pages', exact: true }).waitFor();
  assert.equal(await page.getByRole('radio', { name: 'Selected pages', exact: true }).isChecked(), true);
  const addPage = page.getByRole('combobox', { name: 'Add page…', exact: true });
  await page.waitForFunction(() => window.entryReads.length === 3);
  assert.deepEqual(await page.evaluate(() => window.entryReads.map(read => read.offset)), [0, 100, 200]);
  await pick(addPage, 'Entry 204');
  await pick(addPage, 'Entry 1');
  assert.deepEqual((await layout()).conditions, [{ field: 'uid', op: 'equals', value: ['posts-204', 'posts-1'] }]);
  await page.getByRole('button', { name: 'Remove “Entry 204”', exact: true }).click();
  assert.deepEqual((await layout()).conditions[0].value, ['posts-1']);

  // Other ways to find pages come and go without losing what was set.
  await page.getByRole('radio', { name: 'Pages that pick it', exact: true }).check();
  assert.equal((await layout()).manual, true);
  await page.getByRole('radio', { name: 'Pages matching rules', exact: true }).check();
  const rules = page.getByRole('list', { name: 'Pages matching rules' }).getByRole('listitem');
  assert.equal(await rules.count(), 1);
  const field = page.getByRole('combobox', { name: 'Field', exact: true });
  const comparison = page.getByRole('combobox', { name: 'Comparison', exact: true });
  await field.selectOption('title');
  await page.getByRole('textbox', { name: 'Value', exact: true }).fill('Something');
  await page.getByRole('textbox', { name: 'Value', exact: true }).press('Tab');
  assert.deepEqual((await layout()).conditions, [{ field: 'title', op: 'equals', value: 'Something' }]);
  assert.equal('manual' in await layout(), false);
  await page.getByRole('radio', { name: 'Selected pages', exact: true }).check();
  assert.deepEqual((await layout()).conditions, [{ field: 'uid', op: 'equals', value: ['posts-1'] }]);
  await page.getByRole('radio', { name: 'Pages matching rules', exact: true }).check();
  assert.equal((await layout()).conditions[0].value, 'Something');

  // Every choice of a rule stays readable at the panel's smallest width.
  const readable = async () => {
    for (const select of await page.locator('main select').all()) {
      const { shown, needed } = await select.evaluate((element) => {
        const style = getComputedStyle(element);
        const context = document.createElement('canvas').getContext('2d');
        context.font = style.font;
        return { shown: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), needed: context.measureText(element.selectedOptions[0].textContent).width };
      });
      assert(shown >= needed, `A select shows ${shown}px of ${needed}px`);
    }
    assert(await page.evaluate(() => { const main = document.querySelector('main'); return main.scrollWidth <= main.clientWidth; }), 'No overflow in the panel');
  };
  await readable();

  // Saved rules may combine pages with fields: both stay editable as rules.
  await page.evaluate(() => { window.site.draft.templates.posts.detail[0].conditions.unshift({ field: 'uid', op: 'equals', value: ['posts-1'] }); });
  assert.equal(await page.getByRole('radio', { name: 'Pages matching rules', exact: true }).isChecked(), true);
  assert.equal(await comparison.first().textContent(), 'is equal to');
  await pick(page.getByRole('combobox', { name: 'Select entries…', exact: true }), 'Entry 204');
  assert.deepEqual((await layout()).conditions[0].value, ['posts-1', 'posts-204']);
  await readable();
  await page.evaluate(() => window.setLocale('de'));
  assert.equal(await page.getByRole('combobox', { name: 'Feld', exact: true }).first().locator('option:checked').textContent(), 'Eintrag');
  assert.equal(await page.getByRole('combobox', { name: 'Vergleich', exact: true }).first().textContent(), 'ist gleich');
  await readable();
  await page.evaluate(() => window.setLocale('en'));

  // Switching fields clears a value that no longer fits.
  await field.first().selectOption('title');
  assert.equal((await layout()).conditions[0].value, '');

  // Without rules the layout applies everywhere, and says so.
  for (let rule = 0; rule < 2; rule++) await page.getByRole('button', { name: 'Remove rule', exact: true }).first().click();
  await page.getByText('Without rules, this layout applies to every page.').waitFor();

  // A different content type offers only its own entries and preserves the posts draft.
  const posts = await layout();
  await page.evaluate(() => window.showType('pages'));
  await pick(addPage, 'Entry 204');
  assert.deepEqual((await layout('pages')).conditions[0].value, ['pages-204']);
  assert.deepEqual(await layout(), posts);

  // The default layout has nothing to assign.
  await page.evaluate(() => window.showTemplate('default'));
  await page.getByText('Used by all pages without another layout.').waitFor();
  assert.equal(await page.getByRole('radio').count(), 0);

  await page.evaluate(() => { window.failEntries = true; window.showTemplate('chosen'); window.showType('pages'); });
  await page.getByRole('alert').filter({ hasText: 'Entries failed to load' }).waitFor();
  await page.evaluate(() => { window.failEntries = false; });
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await page.getByRole('button', { name: 'Remove “Entry 204”', exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Layout settings passed: selected pages, pagination, assignment modes, rules, readable fields, type isolation, localization, default layout, and retry.');
} finally {
  await browser?.close();
  await server?.close();
}
