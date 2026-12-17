import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createRenderer, nextTick, ssrContextKey } from 'vue'
import CommandPalette from './CommandPalette.vue'

const { list, push, loadNames } = vi.hoisted(() => ({ list: vi.fn(), push: vi.fn(), loadNames: vi.fn() }))
vi.mock('../api/index.js', () => ({ api: { content: { list } } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('../stores/auth.js', () => ({ useAuthStore: () => ({ can: () => false }) }))
vi.mock('../composables/useSiteSearch.js', async () => {
  const { ref } = await import('vue')
  return {
    useSiteSearch: () => ({
      settingItems: ref([{ id: 'setting:maintenance', label: 'Wartungsmodus', hint: 'Website', keywords: 'Maintenance mode pages', to: { path: '/website/general', hash: '#maintenance' } }]),
      siteItems: ref([]), load: loadNames, reset: () => {},
    }),
  }
})
vi.mock('../composables/useDialogFocus.js', () => ({ useDialogFocus: () => {} }))
vi.mock('../composables/useNavigation.js', async () => {
  const { ref } = await import('vue')
  return {
    contentTypeIcon: () => 'mdi:file-document-outline',
    useNavigation: () => ({
      groups: ref([]), contentTypes: ref([{ name: 'pages', label: 'Pages' }]),
    }),
  }
})

const renderer = createRenderer({
  createComment: () => ({}), insert() {}, remove() {}, parentNode() {}, nextSibling() {},
})
let app
let state

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  app = renderer.createApp({
    setup(_, context) {
      state = CommandPalette.setup({ open: false }, context)
      return () => null
    },
  })
  app.provide(ssrContextKey, {})
  app.mount({})
})

afterEach(() => {
  app.unmount()
  vi.useRealTimers()
})

it.each([
  { id: 'old-storage-slug', uid: 'stable-page-id', title: 'About us', slug: 'about-us' },
  { id: 'legacy-page-id', title: 'About us', slug: 'about-us' },
])('opens search results using the stable entry identifier with an ID fallback: $id', async (entry) => {
  list.mockResolvedValue({ data: [entry] })
  state.query.value = 'About'
  await nextTick()
  await vi.advanceTimersByTimeAsync(200)

  expect(list).toHaveBeenCalledWith('pages', { q: 'About', limit: 4, offset: 0 })
  const result = state.results.value.find((item) => item.id.startsWith('entry:'))
  expect(result.label).toBe('About us')
  state.choose(result)
  expect(push).toHaveBeenCalledWith(`/content/pages/${entry.uid || entry.id}`)
})

it('finds settings by any of their words in any order, only once something is typed', async () => {
  expect(state.results.value.some((item) => item.id === 'setting:maintenance')).toBe(false)

  state.query.value = 'pages maintenance'
  await nextTick()
  const result = state.results.value.find((item) => item.id === 'setting:maintenance')
  expect(loadNames).toHaveBeenCalledOnce()
  state.choose(result)
  expect(push).toHaveBeenCalledWith({ path: '/website/general', hash: '#maintenance', force: true })

  state.query.value = 'pages unrelated'
  await nextTick()
  expect(state.results.value.some((item) => item.id === 'setting:maintenance')).toBe(false)
})

it('searches beyond the first eight collections', async () => {
  state.contentTypes.value = Array.from({ length: 10 }, (_, i) => ({ name: 'type-' + i, label: 'Type ' + i }))
  list.mockImplementation(async name => ({ data: name === 'type-9' ? [{ id: 'late', title: 'Find me' }] : [] }))
  state.query.value = 'Find me'
  await nextTick()
  await vi.advanceTimersByTimeAsync(200)
  expect(list).toHaveBeenCalledTimes(10)
  expect(state.results.value.find(item => item.id === 'entry:type-9:late')?.label).toBe('Find me')
})
