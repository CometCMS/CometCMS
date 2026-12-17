<template>
  <section class="card space-y-4 p-6">
    <div class="flex items-center justify-between gap-3">
      <h2 class="card-title">{{ t(collection ? 'spam.pending' : 'spam.folder') }} ({{ folder.total }})</h2>
      <button type="button" class="btn-secondary" :disabled="busy" @click="load(1)">{{ t('spam.refresh') }}</button>
    </div>
    <dl v-if="!collection" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="key in ['accepted','held','blocked','limited']" :key="key" class="rounded-lg bg-slate-50 p-3">
        <dt class="text-xs text-slate-600">{{ t('spam.' + key) }}</dt>
        <dd class="text-lg font-semibold">{{ folder.stats[key] || 0 }}</dd>
      </div>
    </dl>
    <p v-if="error" role="alert" class="text-sm text-red-600">{{ error }}</p>
    <p v-else-if="!busy && !folder.total" class="text-sm text-slate-500">{{ t('spam.empty') }}</p>
    <details v-for="item in folder.items" :key="item.id" class="space-y-3 border-t border-slate-200 pt-3 text-sm">
      <summary class="cursor-pointer font-medium"><template v-if="!collection">{{ item.type }} · </template>{{ new Date(item.created_at).toLocaleString() }} · {{ t('spam.score') }} {{ item.score }}</summary>
      <div class="flex flex-wrap gap-2">
        <span v-for="(points, key) in item.signals" :key="key" class="badge bg-amber-50 text-amber-800">{{ t('spam.' + key) }} +{{ points }}</span>
      </div>
      <dl class="max-h-80 space-y-2 overflow-auto rounded-lg bg-slate-50 p-3">
        <div v-for="(value, key) in item.payload" :key="key">
          <dt class="font-medium">{{ key }}</dt>
          <dd class="whitespace-pre-wrap break-words">{{ value }}</dd>
        </div>
      </dl>
      <p class="text-xs text-slate-500">{{ t('spam.expires') }} {{ new Date(item.expires * 1000).toLocaleDateString() }}</p>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-secondary" :disabled="busy" @click="moderate('restore', item.id)">{{ t('spam.restore') }}</button>
        <button type="button" class="btn-danger" :disabled="busy" @click="moderate('delete', item.id)">{{ t('spam.delete') }}</button>
      </div>
    </details>
    <div v-if="folder.total > 20" class="flex items-center justify-between">
      <button type="button" class="btn-secondary" :disabled="busy || page === 1" @click="load(page - 1)">←</button>
      {{ page }} / {{ Math.ceil(folder.total / 20) }}
      <button type="button" class="btn-secondary" :disabled="busy || page * 20 >= folder.total" @click="load(page + 1)">→</button>
    </div>
  </section>
</template>

<script setup>
import { ref, watch } from 'vue';
import { api, getActiveWorkspace } from '../../api/index.js';
import { useI18n } from '../../i18n/index.js';
import { useSiteStore } from '../../stores/site.js';

const props = defineProps({ collection: { type: String, default: '' } });
const { t } = useI18n();
const site = useSiteStore();
const empty = () => ({ items: [], total: 0, stats: {} });
const folder = ref(empty());
const busy = ref(false);
const error = ref('');
const page = ref(1);
let generation = 0;
async function load(next, action = null) {
  const request = ++generation;
  const workspace = getActiveWorkspace();
  busy.value = true;
  error.value = '';
  try {
    if (action) await api.site.moderateFormSpam(action);
    if (request !== generation || workspace !== getActiveWorkspace()) return;
    const result = await api.site.formSpam(next, props.collection);
    if (request !== generation || workspace !== getActiveWorkspace()) return;
    folder.value = result.data;
    page.value = next;
  } catch (e) {
    if (request === generation) error.value = e.message;
  } finally {
    if (request === generation) busy.value = false;
  }
}
function moderate(action, id) {
  if (action === 'delete' && !window.confirm(t('spam.confirm'))) return;
  load(folder.value.items.length === 1 ? Math.max(1, page.value - 1) : page.value, { action, id, type: props.collection });
}
watch([() => site.data, () => props.collection], () => {
  folder.value = empty();
  load(1);
}, { immediate: true });
</script>
