<template>
  <BaseField :name="name" :config="field" :locale="languages.activeLocale.value" :error="error" class="pointer-events-none min-w-0 [overflow-wrap:anywhere]" inert>
    <ToggleSwitch v-if="field.type === 'boolean'" disabled :model-value="field.default === true" />
    <input disabled v-else-if="field.type === 'range'" type="range" class="w-full accent-theme-600" :min="field.min" :max="field.max" :step="field.step" :value="field.default" />
    <select disabled v-else-if="field.type === 'select'" class="form-select w-full rounded-lg border-slate-300 text-sm">
      <option>{{ selected || t("fieldValue.select") }}</option>
    </select>
    <MediaDropPrompt v-else-if="field.type === 'media'" :multiple="!!field.multiple" />
    <div v-else-if="['relation','repeater'].includes(field.type)" class="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
      <Icon icon="mdi:plus" />{{ fieldTypeLabel(field.type) }}
      <span v-if="field.multiple">· {{ t('fieldBuilder.multiple') }}</span>
    </div>
    <div v-else-if="field.type === 'color'" class="flex items-center gap-2 text-sm text-slate-600">
      <span class="h-8 w-8 rounded border border-slate-300" :style="{ backgroundColor: field.default }"></span>{{ field.default }}
    </div>
    <textarea disabled v-else-if="['textarea','html','markdown','json'].includes(field.type)" rows="3" class="form-textarea block w-full resize-none rounded-lg border-slate-300 text-sm"
      :value="field.type === 'json' ? field._defaultJsonText : field.default" :placeholder="field.type === 'textarea' ? '' : fieldTypeLabel(field.type)" />
    <input disabled v-else class="form-input w-full min-w-0 rounded-lg border-slate-300 text-sm"
      :type="inputTypes[field.type] || 'text'" :value="field.default" />
  </BaseField>
</template>

<script setup>
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import MediaDropPrompt from "./MediaDropPrompt.vue";
import ToggleSwitch from "./ToggleSwitch.vue";
import BaseField from "./BaseField.vue";
import { useFieldTypeMeta } from "../composables/useFieldTypeMeta.js";
import { useLanguages } from "../composables/useLanguages.js";
import { resolveLocalized } from "../composables/localizedValues.js";
import { useI18n } from "../i18n/index.js";

const props = defineProps({ field: { type: Object, required: true }, name: { type: String, required: true }, error: String });
const languages = useLanguages();
const { fieldTypeLabel } = useFieldTypeMeta();
const { t } = useI18n();
const inputTypes = { date: "date", datetime: "datetime-local", number: "number" };
const selected = computed(() => {
  const { options, default: value } = props.field;
  return [value].flat().filter(key => key != null).map(key =>
    Array.isArray(options) ? key : resolveLocalized(options?.[key], languages.activeLocale.value, languages.defaultLocale.value) ?? key
  ).join(", ");
});
</script>

<style scoped>
:deep(.form-label) { padding-right: 1.25rem; }
</style>
