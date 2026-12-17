<template>
  <div ref="rootRef" class="template-switcher relative flex min-w-0" @focusout="onFocusout">
    <button
      ref="triggerRef"
      type="button"
      class="template-primary flex min-w-0 max-w-[14rem] items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors"
      :title="shownTitle"
      :disabled="disabled || !hasActions"
      :aria-haspopup="hasActions ? 'menu' : undefined"
      :aria-expanded="hasActions ? open : undefined"
      :aria-controls="open ? menuId : undefined"
      @click="open ? close() : openMenu()"
      @keydown.down.prevent="openMenu()"
      @keydown.up.prevent="openMenu()"
      @keydown.esc.stop.prevent="close(true)"
    >
      <!-- Phones have no room for the name next to the switch; the menu and the title say it. -->
      <Icon icon="mdi:page-layout-header-footer" class="h-4 w-4 shrink-0 sm:hidden" aria-hidden="true" />
      <span class="crumb-label max-sm:sr-only">
        <small>{{ caption }}</small>
        <strong>{{ shownName }}</strong>
      </span>
      <Icon v-if="hasActions" icon="mdi:chevron-down" class="h-4 w-4 shrink-0 opacity-70 transition-transform" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>

    <div
      v-if="open"
      :id="menuId"
      class="builder-switcher-menu absolute left-0 top-full z-50 mt-1 flex max-h-[calc(100dvh-5rem)] w-80 flex-col overflow-y-auto rounded-lg border border-slate-200 bg-white text-sm text-slate-700 shadow-lg"
      @keydown="onMenuKeydown"
    >
      <div v-if="reason" class="border-b border-slate-100 px-4 py-3">
        <p class="break-words font-semibold text-slate-900">{{ shownName }}</p>
        <p class="mt-0.5 text-xs text-slate-500">{{ reason }}</p>
      </div>
      <div ref="menuRef" role="menu" :aria-label="t('contentEdit.template')" class="max-h-[55vh] overflow-y-auto p-1.5">
        <p class="px-2.5 pb-1 pt-2 text-[11px] font-semibold text-slate-500">{{ t(active ? 'site.templates.switch' : 'site.scope.layoutForPage') }}</p>
        <button
          v-for="item in choices"
          :key="item.id"
          type="button"
          role="menuitemradio"
          tabindex="-1"
          :aria-checked="selected === item.id"
          :class="{ 'bg-theme-50 font-semibold text-theme-700': selected === item.id }"
          class="menu-row"
          @click="select(item)"
        >
          <Icon :icon="item.id ? 'mdi:page-layout-header-footer' : 'mdi:auto-fix'" class="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
          <span class="min-w-0 flex-1 break-words">{{ item.label }}</span>
          <span v-if="active && usage?.[item.id]" class="shrink-0 text-[11px] font-normal text-slate-500">{{ usageCount(t, usage[item.id].count) }}</span>
          <Icon v-if="selected === item.id" icon="mdi:check" class="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
        <template v-if="active">
          <button type="button" role="menuitem" tabindex="-1" class="menu-row mt-1" @click="choose(() => emit('new'))">
            <Icon icon="mdi:plus" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span class="truncate">{{ t("site.templates.newFromShown", { name: shownName }) }}</span>
          </button>
          <router-link :to="{ path: '/page-builder/templates', query: { type } }" role="menuitem" tabindex="-1" class="menu-row">
            <Icon icon="mdi:view-grid-outline" class="h-4 w-4 shrink-0" aria-hidden="true" />
            {{ t("site.templates.editTemplates") }}
          </router-link>
        </template>
      </div>
      <div v-if="pending" class="border-t border-slate-200 bg-slate-50 p-3" @keydown.stop @keydown.esc.prevent="cancelChoice">
        <p :id="menuId + '-hint'" class="break-words text-xs leading-relaxed text-slate-600">{{ t('site.page.switchHint', { name: pending.label }) }}</p>
        <div class="mt-2 flex justify-end gap-2">
          <button type="button" class="btn-secondary btn-sm" @click="cancelChoice">{{ t('common.cancel') }}</button>
          <button ref="applyRef" type="button" class="btn-primary btn-sm" :aria-describedby="menuId + '-hint'" @click="applyChoice">{{ t('site.scope.saveAndContinue') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { Icon } from "@iconify/vue";
import { reasonLabel, templateName, usageCount } from "../../../composables/templates.js";
import { useI18n } from "../../../i18n/index.js";

// Layout mode opens a design. Page mode assigns a layout only after explicit confirmation.
const props = defineProps({
  /** The canvas edits this layout, rather than a page inside it. */
  active: { type: Boolean, default: false },
  assigned: { type: String, default: "" },
  disabled: { type: Boolean, default: false },
  /**
   * The template the preview showed: `{ id, name, header, footer,
   * conditions, reason, live }`; `live` is the id of the one the page uses on the website.
   */
  shown: { type: Object, default: null },
  /** The page kind's templates (draft), in order. */
  templates: { type: Array, default: () => [] },
  type: { type: String, required: true },
  /** Who uses each layout as saved, by layout id. */
  usage: { type: Object, default: null },
  /** The content type's schema, to name fields in conditions. */
  schema: { type: Object, default: null },
});
const emit = defineEmits(["open", "new", "assign"]);

const { t } = useI18n();
const rootRef = ref(null);
const triggerRef = ref(null);
const menuRef = ref(null);
const open = ref(false);
const menuId = `template-menu-${useId()}`;

const pending = ref(null);
const applyRef = ref(null);
const hasActions = computed(() => props.active || props.templates.length > 1);
/** While a layout is edited, how many pages that changes; on a page, whether its layout was picked. */
const caption = computed(() => {
  if (!props.active) return t(!props.assigned && props.templates.length > 1 ? "site.scope.autoLayout" : "contentEdit.template");
  const used = props.usage?.[props.shown?.id];
  return used ? usageCount(t, used.count) : t("contentEdit.template");
});
const choices = computed(() => [
  ...(props.active ? [] : [{ id: "", label: t("contentEdit.templateAutomatic") }]),
  ...props.templates.map(item => ({ id: item.id, label: templateName(t, item) })),
]);
const selected = computed(() => pending.value?.id ?? (props.active ? props.shown?.id : props.assigned));
const shownName = computed(() => props.shown ? templateName(t, props.shown) : t("site.templates.defaultName"));
const reason = computed(() => props.shown?.reason ? reasonLabel(t, props.shown.reason, props.shown, props.schema) : "");
const shownTitle = computed(() => [t("site.templates.shown", { name: shownName.value }), reason.value].filter(Boolean).join(" · "));

async function select(item) {
  if (props.active) return item.id === props.shown?.id ? close(true) : choose(() => emit("open", item.id));
  if (item.id === props.assigned) return close(true);
  pending.value = item;
  await nextTick();
  applyRef.value?.focus();
}

function applyChoice() {
  const id = pending.value.id;
  choose(() => emit("assign", id));
}

function cancelChoice() {
  pending.value = null;
  nextTick(() => menuRef.value?.querySelector('[aria-checked="true"]')?.focus());
}

function choose(action) {
  close(true);
  action();
}

function menuItems() {
  return [...(menuRef.value?.querySelectorAll('[role^="menuitem"]') ?? [])];
}

async function openMenu() {
  open.value = true;
  await nextTick();
  const items = menuItems();
  (items.find((item) => item.getAttribute("aria-checked") === "true") ?? items[0])?.focus();
}

function close(restoreFocus = false) {
  open.value = false;
  pending.value = null;
  if (restoreFocus) triggerRef.value?.focus();
}

function onMenuKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const items = menuItems();
  if (!items.length) return;
  const current = items.indexOf(document.activeElement);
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
</script>

<style scoped>
.template-primary {
  color: rgb(var(--builder-toolbar-text, var(--color-slate-900)));
}
.template-primary:hover:not(:disabled),
.template-primary[aria-expanded="true"] {
  background: var(--builder-toolbar-hover, rgb(var(--color-slate-100)));
}
.menu-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.5rem;
  text-align: left;
}
.menu-row:hover,
.menu-row:focus {
  background: rgb(var(--color-slate-50));
  outline: none;
}
</style>
