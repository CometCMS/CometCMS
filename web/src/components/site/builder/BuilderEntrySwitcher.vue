<template>
  <div ref="rootRef" class="entry-switcher relative flex min-w-0 rounded-md" @focusout="onFocusout">
    <button
      ref="triggerRef"
      type="button"
      class="entry-primary flex min-w-0 max-w-[16rem] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
      :title="[label, title].filter(Boolean).join(' · ')"
      :disabled="disabled"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open ? close() : openMenu()"
      @keydown.down.prevent="openMenu()"
      @keydown.esc.stop.prevent="close(true)"
    >
      <Icon icon="mdi:eye-outline" class="crumb-icon h-4 w-4 shrink-0" aria-hidden="true" />
      <span class="crumb-label">
        <small v-if="caption">{{ caption }}</small>
        <strong>{{ label }}</strong>
      </span>
      <Icon icon="mdi:chevron-down" class="h-4 w-4 shrink-0 opacity-70 transition-transform" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>

    <div
      v-if="open"
      :id="menuId"
      tabindex="-1"
      class="builder-switcher-menu absolute left-0 top-full z-50 mt-1 w-72 overflow-hidden rounded-lg focus:outline-none border border-slate-200 bg-white text-sm text-slate-700 shadow-lg"
      @keydown="onMenuKeydown"
    >
      <div v-if="showFilter" class="border-b border-slate-100 p-2">
        <input
          ref="filterRef"
          v-model="filter"
          type="search"
          :placeholder="t('site.builder.filterEntries')"
          :aria-label="t('site.builder.filterEntries')"
          class="form-input w-full rounded-lg border-slate-300 py-1 text-xs"
        />
      </div>
      <div ref="menuRef" role="menu" tabindex="-1" :aria-label="t('site.builder.switchEntry')" class="max-h-[60vh] overflow-y-auto py-1">
        <!-- Entries of several types (a component's samples) sit under their type. -->
        <GroupedList :groups="groups" :item-key="(entry) => `${entry.type ?? ''}:${entry.id}`" list-class="">
          <template #default="{ item: entry }">
            <button
              type="button"
              role="menuitemradio"
              tabindex="-1"
              :aria-checked="entry.id === modelValue"
              class="entry-menu-item flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
              :class="entry.id === modelValue ? 'font-medium text-theme-700' : 'text-slate-700'"
              @click="select(entry)"
            >
              <span class="min-w-0 flex-1 truncate">{{ entry.title || entry.id }}</span>
              <span v-if="entry.status !== 'published'" class="shrink-0 text-[11px] text-slate-500">{{ t(`status.${entry.status}`) }}</span>
              <Icon v-if="entry.id === modelValue" icon="mdi:check" class="h-4 w-4 shrink-0 text-theme-600" aria-hidden="true" />
            </button>
          </template>
        </GroupedList>
        <p v-if="!filteredEntries.length" role="status" class="px-3 py-2 text-xs text-slate-500">{{ t("site.builder.noEntries") }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { Icon } from "@iconify/vue";
import GroupedList from "./GroupedList.vue";
import { useI18n } from "../../../i18n/index.js";

/** Picks the entry a component is previewed with. */
const props = defineProps({
  caption: { type: String, default: "" },
  label: { type: String, required: true },
  title: { type: String, default: "" },
  modelValue: { type: String, default: "" },
  entries: { type: Array, default: () => [] },
  /** Labels of the entries' types, by name, for entries of several types. */
  typeLabels: { type: Object, default: () => ({}) },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);
const { t } = useI18n();
const rootRef = ref(null);
const triggerRef = ref(null);
const menuRef = ref(null);
const filterRef = ref(null);
const open = ref(false);
const filter = ref("");
const menuId = `entry-switcher-${useId()}`;
const showFilter = computed(() => props.entries.length > 8);
const filteredEntries = computed(() => {
  const term = filter.value.trim().toLowerCase();
  return props.entries.filter((entry) => !term || `${entry.title} ${entry.id} ${props.typeLabels[entry.type] ?? ""}`.toLowerCase().includes(term));
});
const groups = computed(() => {
  const byType = new Map();
  for (const entry of filteredEntries.value) {
    const type = entry.type ?? "";
    if (!byType.has(type)) byType.set(type, { key: type || "entries", label: props.typeLabels[type] ?? type, items: [] });
    byType.get(type).items.push(entry);
  }
  return [...byType.values()];
});

function menuItems() {
  return [...(menuRef.value?.querySelectorAll('[role="menuitemradio"]') ?? [])];
}

async function openMenu() {
  if (props.disabled || !props.entries.length) return;
  filter.value = "";
  open.value = true;
  await nextTick();
  if (filterRef.value) {
    filterRef.value.focus();
    return;
  }
  const items = menuItems();
  (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0] ?? menuRef.value)?.focus();
}

function close(restoreFocus = false) {
  open.value = false;
  if (restoreFocus) triggerRef.value?.focus();
}

function select(entry) {
  close(true);
  if (entry.id !== props.modelValue) emit("update:modelValue", entry.id);
}

function onMenuKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const inFilter = event.target === filterRef.value;
  if (inFilter && ["Home", "End"].includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  const items = menuItems();
  if (!items.length) return;
  const current = items.indexOf(document.activeElement);
  if (inFilter || current === -1) {
    items[event.key === "ArrowUp" || event.key === "End" ? items.length - 1 : 0].focus();
    return;
  }
  if (event.key === "ArrowUp" && current === 0 && filterRef.value) {
    filterRef.value.focus();
    return;
  }
  const index = event.key === "Home" ? 0
    : event.key === "End" ? items.length - 1
    : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[index].focus();
}

function onOutsidePointerdown(event) {
  if (!rootRef.value?.contains(event.target)) close();
}

// Also catches clicks into the canvas, which the outside-pointerdown listener cannot see.
function onFocusout(event) {
  if (!rootRef.value?.contains(event.relatedTarget)) close();
}

onMounted(() => document.addEventListener("pointerdown", onOutsidePointerdown));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutsidePointerdown));

watch(() => props.disabled, (disabled) => { if (disabled) close(); });
</script>

<style scoped>
.entry-switcher {
  color: rgb(var(--builder-toolbar-text) / 0.95);
}
.entry-primary:hover:not(:disabled),
.entry-primary[aria-expanded="true"] {
  background: var(--builder-toolbar-hover);
}
.entry-primary:disabled {
  opacity: 0.5;
}
</style>
