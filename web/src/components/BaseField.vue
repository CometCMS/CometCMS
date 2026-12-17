<template>
  <div class="group/field min-w-0" :class="{ 'inline-toggle': inlineToggle }">
    <div
      :id="labelId"
      class="form-label flex items-center"
      :class="[compact ? 'mb-1 gap-1.5 text-xs' : 'gap-1.5', draggableLabel && 'cursor-grab select-none active:cursor-grabbing']"
      :title="draggableLabel ? dragHint : name"
      :draggable="draggableLabel || undefined"
      @dragstart="draggableLabel && $emit('label-dragstart', $event)"
      @dragend="draggableLabel && $emit('label-dragend', $event)"
    >
      <span>{{ config.label || name }}</span>
      <span v-if="config.required" class="text-red-500 ml-0.5">*</span>
      <span
        v-if="config.localized === false && languages.locales.value.length > 1"
        class="inline-flex shrink-0 items-center text-slate-400"
        :class="compact ? 'h-4 w-4' : 'h-5 w-5'"
        :title="t('field.universalHint')"
        :aria-label="t('field.universalHint')"
      >
        <Icon icon="mdi:web" :class="compact ? 'h-3 w-3' : 'h-3.5 w-3.5'" />
      </span>
      <svg v-if="draggableLabel" viewBox="0 0 24 24" fill="currentColor" class="ml-auto h-4 w-4 shrink-0 text-slate-400" aria-hidden="true">
        <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
        <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
        <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
      </svg>
    </div>
    <fieldset class="min-w-0"
      :disabled="readonly"
      :aria-labelledby="labelId"
      :class="readonly ? 'pointer-events-none opacity-60' : ''"
    >
      <slot />
    </fieldset>
    <p v-if="error" role="alert" class="mt-1 text-xs text-red-600">{{ error }}</p>
    <p v-if="config.description" class="mt-1.5 text-slate-500" :class="compact ? 'text-[11px] leading-snug' : 'text-xs'">
      {{ config.description }}
    </p>
    <div v-if="$slots.after" class="col-span-full"><slot name="after" /></div>
  </div>
</template>

<script setup>
import { computed, useId } from "vue";
import { Icon } from "@iconify/vue";
import { resolveLocalizedTree } from "../composables/localizedValues.js";
import { useLanguages } from "../composables/useLanguages.js";
import { useI18n } from "../i18n/index.js";

const { t } = useI18n();

const props = defineProps({
  name: { type: String, required: true },
  config: { type: Object, required: true },
  locale: { type: String, default: "" },
  error: { type: String, default: "" },
  readonly: { type: Boolean, default: false },
  /** Smaller label for narrow side panels. */
  compact: { type: Boolean, default: false },
  /** Allow dragging the label without affecting the value's editing controls. */
  draggableLabel: { type: Boolean, default: false },
  dragHint: { type: String, default: "" },
});
defineEmits(["label-dragstart", "label-dragend"]);

const languages = useLanguages();
const config = computed(() => resolveLocalizedTree(props.config, props.locale || languages.defaultLocale.value, languages.defaultLocale.value));

const inlineToggle = computed(() => config.value.type === "boolean" && !props.readonly);
const labelId = `${useId()}-label`;
</script>

<style scoped>
.inline-toggle {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  align-self: center;
  column-gap: 0.625rem;
}
.inline-toggle > .form-label { grid-area: 1 / 2; margin-bottom: 0; }
.inline-toggle > fieldset { grid-area: 1 / 1; display: flex; align-items: center; }
.inline-toggle > p { grid-column: 1 / -1; }
</style>
