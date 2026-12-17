<template>
  <button type="button" class="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 py-3 text-sm font-medium text-theme-600 hover:border-theme-500 hover:bg-theme-50" @click="open">
    <Icon icon="mdi:plus" class="h-4 w-4" />{{ t("fieldBuilder.addField") }}
  </button>
  <Teleport to="body">
    <dialog ref="dialog" class="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-xl bg-white p-5 text-slate-800 shadow-xl backdrop:bg-black/40" :aria-label="t('fieldBuilder.addField')">
      <div class="mb-4 flex items-center justify-between">
        <h3 class="card-title">{{ t("fieldBuilder.addField") }}</h3>
        <button type="button" class="icon-btn" :aria-label="t('common.close')" @click="dialog.close()"><Icon icon="mdi:close" /></button>
      </div>
      <input ref="search" v-model="query" type="search" class="form-input w-full rounded-lg border-slate-300 text-sm"
        :placeholder="t('fieldBuilder.search')" :aria-label="t('fieldBuilder.search')" @keydown.enter.prevent="choose(filtered[0])" />
      <div class="mt-4 grid gap-1 sm:grid-cols-2">
        <button v-for="type in filtered" :key="type" type="button"
          class="flex items-center gap-3 rounded-lg p-2 text-left hover:bg-theme-50 focus-visible:bg-theme-50" @click="choose(type)">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-theme-100 text-theme-700">
            <Icon :icon="fieldTypeIcon(type)" class="h-5 w-5" />
          </span>
          <span class="min-w-0 break-words text-sm font-medium">{{ fieldTypeLabel(type) }}
            <span class="block text-xs font-normal text-slate-500">{{ hint(type) }}</span>
          </span>
        </button>
      </div>
      <p v-if="!filtered.length" class="text-sm text-slate-500">{{ t("fieldBuilder.noMatch") }}</p>
    </dialog>
  </Teleport>
</template>

<script setup>
import { computed, ref } from "vue";
import { Icon } from "@iconify/vue";
import { useFieldTypeMeta } from "../composables/useFieldTypeMeta.js";
import { useI18n } from "../i18n/index.js";

const props = defineProps({ types: { type: Array, required: true } });
const emit = defineEmits(["choose"]);
const { t } = useI18n();
const { fieldTypeIcon, fieldTypeLabel } = useFieldTypeMeta();
const dialog = ref(null);
const search = ref(null);
const query = ref("");
const common = ["text", "textarea", "media", "select", "number", "boolean"];
const filtered = computed(() => {
  const ordered = [...new Set([...common, ...props.types])];
  return ordered.filter(type => props.types.includes(type) &&
    [type, fieldTypeLabel(type), hint(type)].some(value => value.toLowerCase().includes(query.value.trim().toLowerCase())));
});

function hint(type) {
  const key = `fieldBuilder.hint.${type}`;
  return t(key) === key ? "" : t(key);
}

function open() {
  query.value = "";
  dialog.value.showModal();
  search.value.focus();
}

function choose(type) {
  if (!type) return;
  dialog.value.close();
  emit("choose", type);
}
</script>
