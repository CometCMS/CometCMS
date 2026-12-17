<template>
  <div class="view-switch flex shrink-0 rounded-lg p-0.5" role="group" :aria-label="t('site.view.switch')">
    <button
      v-for="view in views"
      :key="view.key"
      type="button"
      class="view-switch-option flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
      :aria-pressed="modelValue === view.key"
      :aria-disabled="view.unavailable ? 'true' : undefined"
      :disabled="disabled"
      v-tooltip="{ text: view.unavailable || view.hint, placement: 'bottom' }"
      @click="view.unavailable ? $emit('unavailable') : modelValue !== view.key && $emit('update:modelValue', view.key)"
    >
      <Icon :icon="view.icon" class="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
      {{ t(`site.view.${view.key}`) }}
      <span v-if="view.unavailable" class="sr-only">{{ view.unavailable }}</span>
    </button>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { vTooltip } from "../../../directives/tooltip.js";
import { useI18n } from "../../../i18n/index.js";

/** What the canvas edits: one page's content, or the layout it shares with others. */
const props = defineProps({
  /** "content" or "layout". */
  modelValue: { type: String, required: true },
  title: { type: String, default: "" },
  /** Why the shown page has no content to edit; its button stays visible and says so. */
  contentUnavailable: { type: String, default: "" },
  disabled: { type: Boolean, default: false },
});
defineEmits(["update:modelValue", "unavailable"]);
const { t } = useI18n();
const views = computed(() => [
  { key: "content", icon: "mdi:file-document-edit-outline", hint: t("site.view.contentHint", { title: props.title }), unavailable: props.modelValue === "content" ? "" : props.contentUnavailable },
  { key: "layout", icon: "mdi:page-layout-header-footer", hint: t("site.view.layoutHint") },
]);
</script>

<style scoped>
.view-switch {
  background: rgb(0 0 0 / 0.18);
}
.view-switch-option {
  color: rgb(var(--builder-toolbar-text) / 0.9);
}
.view-switch-option:hover:not(:disabled, [aria-disabled="true"], [aria-pressed="true"]) {
  background: var(--builder-toolbar-hover);
}
.view-switch-option[aria-pressed="true"] {
  background: var(--builder-toolbar-selected);
  color: var(--builder-toolbar-selected-text);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.1);
}
.view-switch-option[aria-disabled="true"] {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
