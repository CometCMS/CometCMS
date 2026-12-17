import { beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { messages, setLocale } from '../i18n/index.js'
import { useSiteSearch } from './useSiteSearch.js'

const { api, auth, site, workspace } = vi.hoisted(() => ({
  api: { site: { get: vi.fn(), components: vi.fn() } },
  auth: { allowed: [] },
  site: { pageBuilderActive: true },
  workspace: { slug: 'one' },
}))
vi.mock('../api/index.js', () => ({ api, getActiveWorkspace: () => workspace.slug }))
vi.mock('../stores/auth.js', () => ({ useAuthStore: () => ({ can: (action) => auth.allowed.includes(action) }) }))
vi.mock('../stores/site.js', () => ({ useSiteStore: () => site }))

const ids = (items) => items.value.map((item) => item.id)

beforeEach(() => {
  vi.clearAllMocks()
  setLocale('de', { persist: false })
  auth.allowed = ['site.manage', 'site.design', 'site.layouts']
  site.pageBuilderActive = true
  workspace.slug = 'one'
  api.site.get.mockResolvedValue({ data: {
    types: [{ name: 'pages', label: 'Pages' }, { name: 'messages', label: 'Messages', allow_submissions: true }],
    layouts: { pages: { detail: true } },
    templates: { pages: { detail: [{ id: 'landing', name: 'Landing' }, { id: 'default', name: 'Default' }] } },
    menus: [{ name: 'main', label: 'Hauptmenü' }],
  } })
  api.site.components.mockResolvedValue({ data: [{ id: 'cta', name: 'Call to action' }] })
})

it('finds the maintenance mode and the maintenance page in both admin languages', () => {
  const { settingItems, siteItems } = useSiteSearch()
  const mode = settingItems.value.find((item) => item.id === 'setting:/website/general#maintenance')
  expect(mode.label).toBe('Wartungsmodus')
  expect(mode.keywords).toContain('Maintenance mode')
  const page = siteItems.value.find((item) => item.id === 'region:maintenance')
  expect(page).toMatchObject({ label: 'Wartungsseite', to: '/page-builder/builder/region/maintenance' })
  expect(page.keywords).toContain('Maintenance page')
})

it('names layouts, components and menus once loaded, and again for another workspace', async () => {
  const { settingItems, siteItems, load } = useSiteSearch()
  await load()
  await load()
  expect(api.site.get).toHaveBeenCalledOnce()
  expect(siteItems.value.find((item) => item.id === 'layout:pages:landing').to).toEqual({ path: '/page-builder/builder/layout/pages/detail', query: { template: 'landing' } })
  expect(ids(siteItems)).toEqual(expect.arrayContaining(['layout:pages:default', 'component:cta', 'menu:main']))
  expect(ids(siteItems).some((id) => id.startsWith('layout:messages'))).toBe(false)
  expect(ids(settingItems)).toContain('setting:captcha')

  workspace.slug = 'two'
  api.site.get.mockRejectedValue(new Error('offline'))
  api.site.components.mockResolvedValue({ data: [] })
  await load()
  expect(ids(siteItems)).not.toContain('menu:main')
  expect(ids(siteItems)).toContain('region:maintenance')
})

it('offers only what the user may open', async () => {
  auth.allowed = []
  const { settingItems, siteItems, load } = useSiteSearch()
  await load()
  expect(api.site.get).not.toHaveBeenCalled()
  expect(siteItems.value).toEqual([])
  expect(ids(settingItems).every((id) => id.startsWith('setting:/profile'))).toBe(true)
})

it('uses labels that exist and links to sections that exist', async () => {
  const { settingItems, siteItems, load } = useSiteSearch()
  await load()
  for (const item of [...settingItems.value, ...siteItems.value]) {
    expect(Object.keys(messages.en)).not.toContain(item.label)
    expect(item.label).not.toMatch(/^(site|profile|media|website)\./)
  }
  const sources = [
    '../views/ProfileView.vue', '../views/PageBuilderView.vue', '../components/site/builder/SiteDesignPanel.vue',
    '../components/site/SiteGeneralPanel.vue', '../components/site/SiteLanguagesPanel.vue', '../components/site/SiteSeoPanel.vue',
  ].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n')
  const hashes = settingItems.value.map((item) => item.to.hash?.slice(1)).filter((hash) => hash && hash !== 'image-sizes')
  for (const hash of hashes) expect(sources).toContain(`id="${hash}"`)
})
