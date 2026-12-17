import { afterEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive, ref } from 'vue'
import { api } from '../api/index.js'
import { markSubmissionRead, useUnreadSubmissions } from './navigationBadges.js'
import { collectionLabel } from './collectionLabel.js'

vi.mock('../api/index.js', () => ({
  api: { content: { list: vi.fn() } },
  getActiveWorkspace: () => 'example',
}))

afterEach(() => vi.unstubAllGlobals())

it('counts unopened submissions separately for each user and ignores ordinary collections', async () => {
  const values = new Map()
  vi.stubGlobal('localStorage', { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) })
  api.content.list.mockResolvedValue({ data: ['a', 'b'] })
  const scope = effectScope()
  const auth = reactive({ user: { id: 'alice' } })
  const types = ref([{ name: 'pages' }, { name: 'contact', allow_submissions: true }])
  const counts = scope.run(() => useUnreadSubmissions(auth, ref('example'), types))
  await nextTick()
  expect(api.content.list).toHaveBeenCalledTimes(1)
  expect(counts.value).toEqual({ contact: 2 })
  markSubmissionRead('alice', 'contact', 'b')
  expect(counts.value.contact).toBe(1)
  auth.user.id = 'bob'
  await nextTick()
  await nextTick()
  expect(counts.value.contact).toBe(2)
  scope.stop()
})

it('preserves custom collection labels', () => {
  const t = key => key
  expect(collectionLabel({ name: 'pages', label: 'Pages' }, t)).toBe('app.nav.pages')
  expect(collectionLabel({ name: 'pages', label: 'Landing pages' }, t)).toBe('Landing pages')
  expect(collectionLabel({ label: 'Kontaktformular', allow_submissions: true }, t)).toBe('app.nav.contactRequests')
  expect(collectionLabel({ label: 'Kontaktformular' }, t)).toBe('Kontaktformular')
})
