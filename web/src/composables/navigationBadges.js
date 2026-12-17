import { computed, onScopeDispose, ref, watch } from 'vue'
import { ADMIN_BASE } from '../basePath.js'
import { api, getActiveWorkspace } from '../api/index.js'

// A status fetch only reports staged packages. Preserve the last explicit check
// for this session until another check or a successful installation.
export const updateAvailable = ref(false)

const readVersion = ref(0)
function readKey(user, collection) {
  return JSON.stringify(['cometcms-read', ADMIN_BASE, getActiveWorkspace(), user, collection])
}

function readIds(key) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'))
  } catch {
    return new Set()
  }
}

export function markSubmissionRead(user, collection, uid) {
  if (!uid || !user) return
  const key = readKey(user, collection)
  const ids = readIds(key)
  if (ids.has(uid)) return
  ids.add(uid)
  try {
    localStorage.setItem(key, JSON.stringify([...ids]))
    readVersion.value++
  } catch {
    // Editing still works when storage is disabled.
  }
}

export function useUnreadSubmissions(auth, workspace, types) {
  const submissions = ref({})
  const refresh = ref(0)
  function onFocus() { refresh.value++ }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', onFocus)
    onScopeDispose(() => window.removeEventListener('focus', onFocus))
  }
  // The initial user and schema responses often contain the same collections.
  const names = computed(() => JSON.stringify(types.value.filter(type => type.allow_submissions).map(type => type.name)))
  watch([() => auth.user?.id, workspace, names, refresh], ([user, , collections], previous, onCleanup) => {
    let stale = false
    onCleanup(() => { stale = true })
    if (previous[0] !== user || previous[1] !== workspace.value || previous[2] !== collections) submissions.value = {}
    if (!user) return
    for (const name of JSON.parse(collections)) {
      api.content.list(name, { submission_ids: 1 }).then(({ data }) => {
        if (!stale && Array.isArray(data)) submissions.value[name] = data
      }).catch(() => {}) // Optional indicators must not block navigation.
    }
  }, { immediate: true })
  return computed(() => {
    // Recount immediately when the editor opens an entry in this tab.
    readVersion.value
    if (!auth.user) return {}
    return Object.fromEntries(Object.entries(submissions.value).map(([name, ids]) => {
      const read = readIds(readKey(auth.user.id, name))
      return [name, ids.filter(id => !read.has(id)).length]
    }))
  })
}
