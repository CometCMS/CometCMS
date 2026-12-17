import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import BuilderLayoutSettings from '../BuilderLayoutSettings.vue'
import BuilderTemplateMenu from './BuilderTemplateMenu.vue'
import BuilderViewSwitch from './BuilderViewSwitch.vue'
import { t } from '../../../i18n/index.js'

const landing = { id: 'landing', name: 'Landing', conditions: [], manual: true, header: 'default', footer: 'default' }
const render = (component, props) => {
  const app = createSSRApp(component, props)
  app.directive('tooltip', { getSSRProps: () => ({}) })
  return renderToString(app)
}

describe('Layout menu', () => {
  const menu = (props = {}) => render(BuilderTemplateMenu, { type: 'pages', shown: landing, templates: [landing, { id: 'default' }], ...props })

  it('names the layout of a page, and whether it was picked', async () => {
    const automatic = await menu()
    expect(automatic).toContain('Landing')
    expect(automatic).toContain(t('site.scope.autoLayout'))
    expect(await menu({ assigned: 'landing' })).not.toContain(t('site.scope.autoLayout'))
  })

  it('says how many pages the edited layout changes', async () => {
    expect(await menu({ active: true, usage: { landing: { count: 3 } } })).toContain(t('site.templates.usedByCount', { count: 3 }))
    expect(await menu({ active: true })).not.toContain(t('site.templates.usedByNone'))
  })

  it('offers no empty menu', async () => {
    expect(await menu({ templates: [landing] })).not.toContain('aria-haspopup')
  })
})

describe('Content and layout switch', () => {
  it('marks what is being edited', async () => {
    const html = await render(BuilderViewSwitch, { modelValue: 'layout', title: 'About' })
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).not.toContain('aria-disabled')
  })

  it('keeps content visible with the reason when there is none to edit', async () => {
    const html = await render(BuilderViewSwitch, { modelValue: 'layout', contentUnavailable: 'No content area' })
    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('No content area')
  })
})

describe('Layout settings', () => {
  const settings = (props = {}) => render(BuilderLayoutSettings, { selected: landing, schema: { name: 'pages', fields: {} }, ...props })
  const usage = (count, hidden = false) => ({ count, entries: [], hidden_content: hidden })

  it('warns when a change reaches several pages', async () => {
    expect(await settings({ usage: usage(3) })).toContain(t('site.templates.affectsAll'))
    expect(await settings({ usage: usage(1) })).not.toContain(t('site.templates.affectsAll'))
  })

  it('does not claim a count that unsaved settings may have changed', async () => {
    const html = await settings({ usage: usage(3), stale: true })
    expect(html).toContain(t('site.templates.usageStale'))
    expect(html).not.toContain(t('site.templates.usedByCount', { count: 3 }))
  })

  it('offers a content area where the layout has none', async () => {
    const html = await settings({ missingArea: true, canAddArea: true, usage: usage(2, true) })
    expect(html).toContain(t('site.templates.addArea'))
    expect(html).toContain(t('site.templates.hiddenContent'))
    expect(await settings({ missingArea: true, canAddArea: true, usage: usage(2) })).not.toContain(t('site.templates.hiddenContent'))
    expect(await settings({ missingArea: true })).not.toContain(t('site.templates.addArea'))
    expect(await settings({ canAddArea: true })).not.toContain(t('site.templates.addArea'))
  })
})
