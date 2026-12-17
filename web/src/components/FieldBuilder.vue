<template>
  <div class="field-builder">
    <div class="builder-layout grid items-start gap-6" :class="{ 'has-fields': field }">
      <div class="min-w-0 space-y-4">
        <div class="grid gap-3 sm:grid-cols-2">
          <div v-for="builtin in builtinFields" :key="builtin.key"
            class="rounded-lg border border-dashed border-slate-200 p-3" :title="t('fieldBuilder.builtinTooltip')">
            <div class="mb-2 flex items-center justify-between gap-2 text-sm font-medium text-slate-600">
              {{ t(builtin.labelKey) }}
              <span class="inline-flex items-center gap-1 text-xs font-normal text-slate-500">
                <Icon icon="mdi:lock-outline" />{{ t("fieldBuilder.builtin") }}
              </span>
            </div>
            <input disabled :aria-label="t(builtin.labelKey)" class="form-input w-full rounded-lg border-slate-200 bg-slate-50 text-sm" />
          </div>
        </div>
        <div v-if="fields.length" class="grid grid-cols-1 gap-3 md:grid-cols-12">
          <template v-for="(item, position) in fields" :key="item._id">
            <div v-if="item.layout?.heading != null" class="col-span-full flex items-center gap-2">
              <LocalizedInput :id="`heading-${item._id}`" v-model="item.layout.heading" class="min-w-0 flex-1"
                :placeholder="t('fieldBuilder.heading')" />
              <span class="hidden h-px flex-1 bg-slate-200 lg:block"></span>
              <button v-for="step in [-1, 1]" :key="step" type="button" class="icon-btn disabled:opacity-30"
                :disabled="!fields[position + step] || fields[position + step].layout?.heading != null"
                :aria-label="t(step < 0 ? 'fieldBuilder.headingUp' : 'fieldBuilder.headingDown')"
                @click="moveHeading(position, position + step)">
                <Icon :icon="step < 0 ? 'mdi:arrow-up' : 'mdi:arrow-down'" />
              </button>
              <button type="button" class="icon-btn hover:text-red-600" :aria-label="t('fieldBuilder.removeHeading')" @click="delete item.layout.heading">
                <Icon icon="mdi:close" />
              </button>
            </div>
            <div
              class="relative min-w-0 scroll-mt-24 rounded-lg border p-3 transition-colors"
              :class="[fieldLayoutClass(item), item === field ? 'border-theme-500 bg-theme-50 ring-1 ring-theme-500' : 'border-slate-200 hover:border-theme-400',
                { 'opacity-50': dragIndex === position, 'ring-2 ring-theme-400': dropIndex === position }]"
              @dragover.prevent="dropIndex = position" @drop.prevent="drop(position)">
              <FieldPreview :name="item.key || t('fieldBuilder.untitled')" :field="item" :error="fieldErrors[position]" />
              <button type="button" class="absolute inset-0 flex cursor-grab justify-end rounded-lg p-2 text-slate-400 active:cursor-grabbing"
                :aria-label="previewLabel(item)" :aria-pressed="item === field"
                draggable="true" @dragstart="startDrag(position, $event)" @dragend="endDrag"
                @click="selectField(position)">
                <Icon icon="mdi:drag-vertical" class="h-5 w-5" />
              </button>
            </div>
          </template>
        </div>
        <p v-else class="text-center text-sm text-slate-500">{{ t("fieldBuilder.empty") }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <div class="min-w-40 flex-1"><FieldTypePicker :types="fieldTypes" @choose="addField" /></div>
          <button v-if="field" type="button" class="btn-secondary" :title="t('fieldBuilder.headingHint')" @click="addHeading">
            <Icon icon="mdi:format-header-pound" class="h-4 w-4" />{{ t('fieldBuilder.heading') }}
          </button>
        </div>
      </div>

      <aside v-if="field" ref="inspector" class="inspector min-w-0 scroll-mt-24 space-y-4 border-slate-200">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-800">{{ t("fieldBuilder.settings") }}</h3>
          <div class="flex items-center gap-1">
            <button v-for="step in [-1, 1]" :key="step" type="button" class="icon-btn disabled:opacity-30"
              :disabled="!fields[index + step]" :aria-label="t(step < 0 ? 'fieldInput.moveUp' : 'fieldInput.moveDown')"
              :title="t(step < 0 ? 'fieldInput.moveUp' : 'fieldInput.moveDown')" @click="move(index, index + step)">
              <Icon :icon="step < 0 ? 'mdi:arrow-up' : 'mdi:arrow-down'" />
            </button>
            <details ref="actions" class="relative" @keydown.esc="closeActions" @focusout="leaveActions">
              <summary class="icon-btn list-none cursor-pointer" :aria-label="t('fieldBuilder.actions')"><Icon icon="mdi:dots-horizontal" /></summary>
              <div class="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg">
                <button type="button" class="flex w-full items-center gap-2 rounded p-2 text-slate-700 hover:bg-slate-100" @click="closeActions(); duplicateField(index)">
                  <Icon icon="mdi:content-copy" />{{ t("fieldBuilder.duplicate") }}
                </button>
                <button type="button" class="flex w-full items-center gap-2 rounded p-2 text-red-600 hover:bg-red-50" @click="closeActions(); confirming = true">
                  <Icon icon="mdi:trash-can-outline" />{{ t("fieldBuilder.remove") }}
                </button>
              </div>
            </details>
          </div>
        </div>
        <div :key="field._id" class="space-y-4">
          <div>
            <label :for="`field-${index}-label`" class="text-xs text-slate-500 block mb-1">{{ t("fieldBuilder.label") }}</label>
            <LocalizedInput
              :id="`field-${index}-label`"
              v-model="field.label"
              :placeholder="t('fieldBuilder.labelPlaceholder')"
              class="w-full"
              @update:model-value="onLabelInput(field)"
            />
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-1">{{ t("fieldBuilder.type") }}</label>
            <SearchableSelect
              :model-value="field.type"
              :aria-label="t('fieldBuilder.type')"
              :options="allowedTypeOptions(field)"
              :clearable="false"
              :searchable="true"
              @update:model-value="setFieldType(field, $event)"
            />
          </div>
          <section
            v-if="hasTypeOptions(field)"
            class="space-y-3"
          >
            <h3 class="text-xs font-medium text-slate-500">
              {{ t("fieldBuilder.typeOptions", { type: fieldTypeLabel(field.type) }) }}
            </h3>
            <FieldConfigSelect
              v-if="field.type === 'select'"
              :field="field"
            />
            <FieldConfigRelation
              v-if="field.type === 'relation'"
              :field="field"
              :content-types="contentTypes"
            />
            <FieldConfigRange
              v-if="field.type === 'range'"
              :field="field"
            />
            <FieldConfigMedia
              v-if="field.type === 'media'"
              :field="field"
            />
            <FieldConfigRepeater
              v-if="field.type === 'repeater'"
              :field="field"
              :content-types="contentTypes"
            />
          </section>
          <div class="flex items-start justify-between gap-4">
            <div>
              <p :id="`field-${index}-required`" class="text-sm font-medium text-slate-700">
                {{ t("fieldBuilder.required") }}
              </p>
            </div>
            <ToggleSwitch
              v-model="field.required"
              :aria-labelledby="`field-${index}-required`"
            />
          </div>
          <div>
            <p class="text-sm font-medium text-slate-700">{{ t("fieldBuilder.editorWidth") }}</p>
            <div
              class="mt-2 grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
            >
              <button
                v-for="option in layoutWidthOptions"
                :key="option.value"
                type="button"
                class="group/layout flex min-w-0 flex-col gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition"
                :class="
                  fieldLayoutWidth(field) === option.value
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'
                "
                :title="fieldLayoutOptionLabel(option)"
                :aria-pressed="fieldLayoutWidth(field) === option.value"
                @click="setFieldLayoutWidth(field, option.value)"
              >
                <span class="flex h-2 w-full overflow-hidden rounded bg-slate-200">
                  <span
                    class="h-full rounded bg-slate-400 transition-colors group-hover/layout:bg-slate-500"
                    :class="
                      fieldLayoutWidth(field) === option.value
                        ? 'bg-theme-500 group-hover/layout:bg-theme-500'
                        : ''
                    "
                    :style="{ width: option.percent }"
                  ></span>
                </span>
                <span>{{ fieldLayoutOptionShortLabel(option) }}</span>
              </button>
            </div>
          </div>
          <section class="space-y-2">
            <label
              :for="`field-${index}-description`"
              class="block text-xs font-medium text-slate-500"
            >
              {{ t("fieldBuilder.helpText") }}
            </label>
            <LocalizedInput multiline
              :id="`field-${index}-description`"
              v-model="field.description"
              rows="2"
              :placeholder="t('fieldBuilder.descriptionPlaceholder')"
              class="w-full"
            />
          </section>
          <details ref="advanced" class="space-y-4 border-t border-slate-200 pt-3">
            <summary class="cursor-pointer text-sm font-medium text-slate-600">{{ t("fieldBuilder.advanced") }}</summary>
            <div>
              <label :for="`field-${index}-key`" class="text-xs text-slate-500 block mb-1">
                {{ t("fieldBuilder.key") }}
                <span class="text-slate-400 font-normal">{{ t("fieldBuilder.keyHint") }}</span>
              </label>
              <div class="relative">
                <input
                  :id="`field-${index}-key`"
                  v-model="field.key"
                  type="text"
                  placeholder="field_name"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                  :class="{
                    'border-red-400':
                      !isValidKey(field.key) || fieldErrors[index],
                    'border-amber-400': isKeyRenamed(field),
                    'bg-slate-50 pr-24 text-slate-500': isKeyLocked(field),
                  }"
                  :readonly="isKeyLocked(field)"
                  :title="isKeyLocked(field) ? t('fieldBuilder.keyLocked') : undefined"
                  @blur="normalizeFieldKey(field, index)"
                  @input="onKeyInput(field)"
                />
                <button
                  v-if="isKeyLocked(field)"
                  type="button"
                  class="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-white hover:text-theme-600"
                  :title="t('fieldBuilder.keyLocked')"
                  @click="unlockKey(field, index)"
                >
                  <Icon icon="mdi:lock-outline" class="h-3.5 w-3.5" />
                  {{ t("fieldBuilder.keyUnlock") }}
                </button>
              </div>
              <p v-if="fieldErrors[index]" class="mt-1 text-xs text-red-600">
                {{ fieldErrors[index] }}
              </p>
              <p
                v-else-if="isKeyRenamed(field)"
                class="mt-1 text-xs text-amber-600"
              >
                <Icon
                  icon="mdi:alert-outline"
                  class="w-3 h-3 inline-block align-middle mr-0.5"
                />
                {{ t("fieldBuilder.renamedFrom") }}
                <code class="font-mono bg-amber-50 px-0.5 rounded">{{
                  field._originalKey
                }}</code>
                {{ t("fieldBuilder.renamedMigrate") }}
              </p>
            </div>
            <div class="flex items-start justify-between gap-4">
              <div>
                <p :id="`field-${index}-universal`" class="text-sm font-medium text-slate-700">
                  {{ t("field.universalHint") }}
                </p>
              </div>
              <ToggleSwitch
                :model-value="field.localized === false"
                :aria-labelledby="`field-${index}-universal`"
                @update:model-value="setFieldUniversal(field, $event)"
              />
            </div>
            <div v-if="supportsFieldDefault(field)">
              <div class="flex items-start justify-between gap-4">
                <div>
                  <p :id="`field-${index}-default`" class="text-sm font-medium text-slate-700">
                    {{ t("fieldBuilder.default") }}
                  </p>
                </div>
                <ToggleSwitch
                  v-if="field.type !== 'range'"
                  :model-value="hasFieldDefault(field)"
                  :aria-labelledby="`field-${index}-default`"
                  @update:model-value="toggleFieldDefault(field, $event)"
                />
              </div>

              <div v-if="hasFieldDefault(field)" class="mt-3">
                <textarea
                  v-if="['textarea', 'markdown', 'html'].includes(field.type)"
                  :value="field.default ?? ''"
                  rows="3"
                  class="form-textarea w-full rounded-lg border-slate-300 text-sm"
                  @input="setFieldDefault(field, $event.target.value)"
                />

                <input
                  v-else-if="['text', 'date', 'datetime'].includes(field.type)"
                  :type="
                    field.type === 'date'
                      ? 'date'
                      : field.type === 'datetime'
                        ? 'datetime-local'
                        : 'text'
                  "
                  :value="field.default ?? ''"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                  @input="setFieldDefault(field, $event.target.value)"
                />

                <input
                  v-else-if="field.type === 'number' || field.type === 'range'"
                  v-model.number="field.default"
                  type="number"
                  step="any"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                  @input="normalizeFieldDefault(field)"
                />

                <label
                  v-else-if="field.type === 'boolean'"
                  class="inline-flex items-center gap-2 h-[38px]"
                >
                  <input
                    type="checkbox"
                    :checked="field.default === true"
                    class="form-checkbox rounded border-slate-300 text-theme-600"
                    @change="setFieldDefault(field, $event.target.checked)"
                  />
                  <span class="text-sm text-slate-600">{{ t("fieldBuilder.enabled") }}</span>
                </label>

                <SearchableSelect
                  v-else-if="field.type === 'select' && field.multiple"
                  :model-value="selectDefaultValues(field)"
                  :options="selectDefaultOptions(field)"
                  :multiple="true"
                  :placeholder="t('fieldBuilder.selectDefaults')"
                  @update:model-value="setFieldDefault(field, $event)"
                />

                <select
                  v-else-if="field.type === 'select'"
                  :value="selectDefaultSingleValue(field)"
                  class="form-select w-full rounded-lg border-slate-300 text-sm"
                  @change="setFieldDefault(field, $event.target.value)"
                >
                  <option value="">{{ t("fieldValue.select") }}</option>
                  <option
                    v-for="opt in parseSelectOptions(field._optionsText)"
                    :key="opt.key"
                    :value="opt.key"
                  >
                    {{ opt.label }}
                  </option>
                </select>

                <textarea
                  v-else-if="field.type === 'json'"
                  :value="field._defaultJsonText"
                  rows="4"
                  class="form-textarea w-full rounded-lg border-slate-300 text-sm font-mono"
                  @input="setJsonFieldDefault(field, $event.target.value)"
                />

                <div
                  v-else-if="field.type === 'color'"
                  class="flex items-center gap-2"
                >
                  <input
                    type="color"
                    :value="validColorDefault(field.default)"
                    class="h-9 w-12 rounded-lg border border-slate-300 bg-white p-1"
                    @input="setFieldDefault(field, $event.target.value)"
                  />
                  <input
                    :value="field.default ?? ''"
                    type="text"
                    maxlength="7"
                    class="form-input w-32 rounded-lg border-slate-300 text-sm font-mono"
                    @input="setFieldDefault(field, $event.target.value)"
                  />
                </div>
              </div>
            </div>
          </details>
        </div>
        <ConfirmModal v-model="confirming" :title="t('fieldBuilder.remove')" :message="t('fieldBuilder.confirm', { name: previewLabel(field) })"
          :confirm-label="t('fieldBuilder.remove')" @confirm="removeField(index)" />
      </aside>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import SearchableSelect from "./SearchableSelect.vue";
import ToggleSwitch from "./ToggleSwitch.vue";
import FieldConfigSelect from "./FieldConfigSelect.vue";
import FieldConfigRelation from "./FieldConfigRelation.vue";
import FieldConfigRange from "./FieldConfigRange.vue";
import FieldConfigMedia from "./FieldConfigMedia.vue";
import FieldConfigRepeater from "./FieldConfigRepeater.vue";
import FieldPreview from "./FieldPreview.vue";
import FieldTypePicker from "./FieldTypePicker.vue";
import ConfirmModal from "./ConfirmModal.vue";
import { useFieldTypeMeta } from "../composables/useFieldTypeMeta.js";
import {
  normalizeKey,
  optionsToText,
  parseSelectOptions,
  serializeSelectOptions,
  uniqueKey,
  rangeDefaults,
} from "../composables/fieldBuilderUtils.js";
import {
  emptyConfiguredDefault,
  hasConfiguredDefault,
  supportsConfiguredDefault,
} from "../composables/fieldDefaults.js";
import {
  fieldLayoutClass,
  formatJsonDefaultText,
  layoutWidthOptions,
  normalizeExternalDefault,
  normalizeExternalLayout,
  normalizeFieldDefault,
  normalizeLayoutWidth,
  selectDefaultOptions,
  selectDefaultSingleValue,
  selectDefaultValues,
  setFieldLayoutWidth,
  setJsonFieldDefault,
  validColorDefault,
} from "../composables/fieldSchemaUtils.js";
import LocalizedInput from "./LocalizedInput.vue";
import { isLocalized, resolveLocalized } from "../composables/localizedValues.js";
import { useLanguages } from "../composables/useLanguages.js";
import { useI18n } from "../i18n/index.js";

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  fieldTypes: { type: Array, default: () => [] },
  contentTypes: { type: Array, default: () => [] },
  fieldErrors: { type: Object, default: () => ({}) },
});

const emit = defineEmits(["update:modelValue"]);
const { fieldTypeIcon, fieldTypeLabel } = useFieldTypeMeta();
const { t } = useI18n();
const languages = useLanguages();
const labelText = (value) => String(resolveLocalized(value, languages.defaultLocale.value, languages.defaultLocale.value) ?? '').trim();


const fieldTypeOptions = computed(() => props.fieldTypes.map(fieldTypeOption));

// Every content type has these; shown read-only above the custom fields.
const builtinFields = [
  { key: "title", labelKey: "fieldBuilder.builtinTitle" },
  { key: "slug", labelKey: "fieldBuilder.builtinSlug" },
];

const TYPES_WITH_OPTIONS = ["select", "relation", "range", "media", "repeater"];
let uid = 0;

// Work on an internal list that includes a stable _id for list rendering.
const fields = ref(toInternal(props.modelValue));
let lastExternalJson = JSON.stringify(toExternal(fields.value));

const selectedId = ref(fields.value[0]?._id);
const index = computed(() => fields.value.findIndex(item => item._id === selectedId.value));
const field = computed(() => fields.value[index.value]);
const inspector = ref(null);
const advanced = ref(null);
const actions = ref(null);
const confirming = ref(false);

function previewLabel(item) {
  return resolveLocalized(item.label, languages.activeLocale.value, languages.defaultLocale.value) || item.key || t("fieldBuilder.untitled");
}

function closeActions() {
  actions.value.open = false;
  actions.value.querySelector("summary").focus();
}

function leaveActions(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
}

async function selectField(position, focusLabel = false) {
  selectedId.value = fields.value[position]?._id;
  await nextTick();
  if (!inspector.value) return;
  inspector.value.scrollTop = 0;
  if (focusLabel) document.getElementById(`field-${position}-label`)?.focus({ preventScroll: true });
  if (getComputedStyle(inspector.value).position !== "sticky" || focusLabel) {
    inspector.value.scrollIntoView({ block: "start" });
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (JSON.stringify(toExternal(fields.value)) !== JSON.stringify(val)) {
      fields.value = toInternal(val);
      selectedId.value = fields.value[0]?._id;
    }
    lastExternalJson = JSON.stringify(toExternal(fields.value));
  },
);

// Keep the panel open while the user corrects a validation error.
watch(selectedId, () => {
  if (advanced.value && props.fieldErrors[index.value]) advanced.value.open = true;
  if (inspector.value) inspector.value.scrollTop = 0;
}, { flush: "post" });

watch(
  () => props.fieldErrors,
  async (errors) => {
    const first = Number(Object.keys(errors)[0]);
    if (!fields.value[first]) return;
    await selectField(first);
    if (!advanced.value) return;
    advanced.value.open = true;
    advanced.value.scrollIntoView({ block: "nearest" });
  },
);

watch(
  fields,
  () => {
    const external = toExternal(fields.value);
    const externalJson = JSON.stringify(external);

    if (externalJson === lastExternalJson) return;

    lastExternalJson = externalJson;
    emit("update:modelValue", external);
  },
  { deep: true },
);

function toInternal(arr) {
  return (arr ?? []).map((f) => {
    const originalKey = f._originalKey ?? f.key ?? "";

    return {
      ...f,
      ...(f.layout ? { layout: { ...f.layout } } : {}),
      label: f.label ?? "",
      target: f.target ?? f.collection ?? "",
      _optionsText: optionsToText(f.options, languages.defaultLocale.value),
      _defaultJsonText: formatJsonDefaultText(f),
      ...(f.type === "range" ? rangeDefaults(f) : {}),
      subfields: Array.isArray(f.subfields)
        ? f.subfields.map(toInternalNestedField)
        : [],
      _originalKey: originalKey,
      _originalType: f._originalType ?? f.type ?? "text",
      _id: uid++,
    };
  });
}

function toExternal(arr) {
  return arr.map(
    ({
      _id,
      _keyTouched,
      _keyUnlocked,
      collection,
      multiple,
      _optionsText,
      _defaultJsonText,
      subfields,
      ...rest
    }) => {
      const field = { ...rest };
      if (!isLocalized(field.label) && !labelText(field.label)) delete field.label;
      if (!isLocalized(field.description) && !labelText(field.description)) delete field.description;
      if (field.localized !== false) delete field.localized;
      normalizeExternalLayout(field);

      if (field.type !== "relation") {
        delete field.target;
      }

      if (!["media", "relation", "select"].includes(field.type)) {
        delete field.multiple;
      }

      if (multiple && ["media", "relation", "select"].includes(field.type)) {
        field.multiple = true;
      }

      if (field.type === "select") {
        field.options = serializeSelectOptions(
          parseSelectOptions(_optionsText), field.options, languages.defaultLocale.value,
        );
      } else {
        delete field.options;
      }

      if (field.type === "range") {
        Object.assign(field, rangeDefaults(field));
      } else {
        delete field.min;
        delete field.step;
        delete field.max;
        delete field.display_decimals;
      }

      normalizeExternalDefault(field, _defaultJsonText);

      if (field.type === "repeater") {
        field.subfields = (subfields ?? []).map(toExternalNestedField);
      } else {
        delete field.subfields;
      }

      return field;
    },
  );
}

function fieldTypeOption(type) {
  return {
    value: type,
    label: fieldTypeLabel(type),
    icon: fieldTypeIcon(type),
  };
}

function toInternalNestedField(field) {
  return {
    ...field,
    target: field.target ?? field.collection ?? "",
    _optionsText: optionsToText(field.options, languages.defaultLocale.value),
    _defaultJsonText: formatJsonDefaultText(field),
    ...(field.type === "range" ? rangeDefaults(field) : {}),
    _id: uid++,
  };
}

function toExternalNestedField({
  _id: _sid,
  collection,
  multiple,
  _optionsText,
  _defaultJsonText,
  subfields,
  ...rest
}) {
  const field = { ...rest };
  if (!isLocalized(field.label) && !labelText(field.label)) delete field.label;
  if (!isLocalized(field.description) && !labelText(field.description)) delete field.description;
  if (field.localized !== false) delete field.localized;
  normalizeExternalLayout(field);

  if (field.type !== "relation") {
    delete field.target;
  }

  if (!["media", "relation", "select"].includes(field.type)) {
    delete field.multiple;
  }

  if (multiple && ["media", "relation", "select"].includes(field.type)) {
    field.multiple = true;
  }

  if (field.type === "select") {
    field.options = serializeSelectOptions(parseSelectOptions(_optionsText), field.options, languages.defaultLocale.value);
  } else {
    delete field.options;
  }

  if (field.type === "range") {
    Object.assign(field, rangeDefaults(field));
  } else {
    delete field.min;
    delete field.step;
    delete field.max;
    delete field.display_decimals;
  }

  normalizeExternalDefault(field, _defaultJsonText);
  delete field.subfields;

  return field;
}

function supportsFieldDefault(field) {
  return supportsConfiguredDefault(field);
}

function hasFieldDefault(field) {
  return hasConfiguredDefault(field);
}

function toggleFieldDefault(field, enabled) {
  if (!enabled) {
    delete field.default;
    delete field._defaultJsonText;
    return;
  }

  field.default = emptyConfiguredDefault(field.type, field);
  field._defaultJsonText = formatJsonDefaultText(field);
}

function setFieldDefault(field, value) {
  field.default = value;
  normalizeFieldDefault(field);
}

function setFieldUniversal(field, enabled) {
  if (enabled) {
    field.localized = false;
  } else {
    delete field.localized;
  }
}

function fieldLayoutWidth(field) {
  return normalizeLayoutWidth(field?.layout?.width);
}

function fieldLayoutOptionLabel(option) {
  return t(option.labelKey);
}

function fieldLayoutOptionShortLabel(option) {
  return option.shortLabelKey ? t(option.shortLabelKey) : option.shortLabel;
}

// A divider occupies the gap before a field and never creates an entry value.
async function addHeading() {
  const item = field.value;
  item.layout ??= {};
  item.layout.heading ??= "";
  await nextTick();
  document.getElementById(`heading-${item._id}`)?.focus();
}

function moveHeading(from, to) {
  const source = fields.value[from];
  const target = fields.value[to];
  target.layout ??= {};
  target.layout.heading = source.layout.heading;
  delete source.layout.heading;
}

function addField(type) {
  const [item] = toInternal([{ key: "", label: "", type, required: false }]);
  fields.value.push(item);
  selectField(fields.value.length - 1, true);
}

function hasTypeOptions(field) {
  return TYPES_WITH_OPTIONS.includes(field.type);
}

function onLabelInput(field) {
  // For brand-new fields (never saved), auto-derive the key from the label,
  // but only while the user hasn't manually edited the key field yet.
  if (field._originalKey === "" && !field._keyTouched) {
    field.key = normalizeKey(labelText(field.label));
    normalizeFieldKey(field, index.value);
  }
}

function onKeyInput(field) {
  field._keyTouched = true;
}

function isKeyRenamed(field) {
  return field._originalKey !== "" && field.key !== field._originalKey;
}

// Saved keys hold existing entry data, so renaming takes an explicit unlock.
function isKeyLocked(field) {
  return field._originalKey !== "" && !field._keyUnlocked && !isKeyRenamed(field);
}

async function unlockKey(field, index) {
  field._keyUnlocked = true;
  await nextTick();
  document.getElementById(`field-${index}-key`)?.focus();
}

// Type groups whose members are interchangeable without data loss.
const losslessTypeGroups = [
  new Set(["text", "textarea", "markdown", "html"]),
  new Set(["number", "range"]),
];

function allowedTypeOptions(field) {
  if (field._originalKey === "") return fieldTypeOptions.value; // new field — show all
  const group = losslessTypeGroups.find((g) => g.has(field._originalType));
  // Return all options, disabling those outside the compatible group (or all others if locked)
  return fieldTypeOptions.value.map((opt) => ({
    ...opt,
    disabled: group ? !group.has(opt.value) : opt.value !== field._originalType,
  }));
}

function onFieldTypeChange(field) {
  if (field.type === "range") {
    normalizeRange(field);
  }

  if (!supportsFieldDefault(field)) {
    delete field.default;
    delete field._defaultJsonText;
  } else if (hasFieldDefault(field)) {
    normalizeFieldDefault(field);
    field._defaultJsonText = formatJsonDefaultText(field);
  }
}

function setFieldType(field, type) {
  field.type = type;
  onFieldTypeChange(field);
}

function removeField(index) {
  confirming.value = false;
  if (fields.value[index].layout?.heading != null && fields.value[index + 1] && fields.value[index + 1].layout?.heading == null) {
    moveHeading(index, index + 1);
  }
  fields.value.splice(index, 1);
  selectField(Math.min(index, fields.value.length - 1));
}

function duplicateField(index) {
  const source = fields.value[index];
  if (!source) return;

  const clone = JSON.parse(JSON.stringify(source));
  if (clone.layout) delete clone.layout.heading;
  clone._id = uid++;
  clone._originalKey = ""; // duplicate is a new field; no rename concern
  clone._originalType = clone.type; // type starts fresh from the cloned type
  clone._keyTouched = false; // key can still be auto-derived after duplication

  if (Array.isArray(clone.subfields)) {
    clone.subfields = clone.subfields.map((sub) => ({ ...sub, _id: uid++ }));
  }

  const baseKey = normalizeKey(clone.key || "field") || "field";
  const reserved = new Set(["title", "slug", "body"]);
  const used = new Set(
    fields.value.map((item) => String(item.key ?? "")).filter(Boolean),
  );
  clone.key = uniqueKey(baseKey, used, reserved);

  fields.value.splice(index + 1, 0, clone);
  selectField(index + 1, true);
}

function isValidKey(key) {
  return key === "" || /^[a-z0-9_]+$/.test(key);
}

function normalizeFieldKey(field, index) {
  const base = normalizeKey(field.key);

  if (base === "") {
    field.key = "";
    return;
  }

  const reserved = new Set(["title", "slug", "body"]);
  const used = new Set(
    fields.value
      .filter((_, i) => i !== index)
      .map((item) => String(item.key ?? ""))
      .filter(Boolean),
  );

  field.key = uniqueKey(base, used, reserved);
}

function normalizeRange(field) {
  Object.assign(field, rangeDefaults(field));
}

// ── Drag-and-drop ─────────────────────────────────────────────────────────────
const dragIndex = ref(null);
const dropIndex = ref(null);

function startDrag(position, event) {
  dragIndex.value = position;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", previewLabel(fields.value[position]));
}

function move(from, to) {
  const headings = fields.value.map(item => item.layout?.heading);
  const [item] = fields.value.splice(from, 1);
  fields.value.splice(to, 0, item);
  fields.value.forEach((current, position) => {
    if (headings[position] != null) {
      current.layout ??= {};
      current.layout.heading = headings[position];
    } else if (current.layout) delete current.layout.heading;
  });
  selectedId.value = item._id;
}

function drop(position) {
  if (dragIndex.value !== null) move(dragIndex.value, position);
  endDrag();
}

function endDrag() {
  dragIndex.value = null;
  dropIndex.value = null;
}
</script>

<style scoped>
.field-builder { container-type: inline-size; }
.inspector { border-top-width: 1px; padding-top: 1rem; }
@container (min-width: 48rem) {
  .builder-layout.has-fields { grid-template-columns: minmax(0, 1fr) clamp(20rem, 36%, 26rem); }
  .inspector {
    position: sticky;
    top: 6rem;
    max-height: calc(100dvh - 7rem);
    overflow-y: auto;
    border-width: 0 0 0 1px;
    padding: 0.25rem 0.75rem 1rem 1.5rem;
  }
}
</style>
