<template>
  <div class="layout-settings space-y-4 p-4">
    <!-- Without a content area every page using the layout looks the same, apart from its fields. -->
    <div v-if="missingArea" class="layout-missing rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
      <p>{{ missingText }}</p>
      <button v-if="canAddArea" type="button" class="btn-secondary btn-sm mt-2" @click="emit('add-area')">
        <Icon icon="mdi:plus" class="h-4 w-4" aria-hidden="true" />{{ t("site.templates.addArea") }}
      </button>
    </div>
    <div>
      <label v-if="!isDefault" :for="`${id}-name`" class="settings-label">{{ t("site.templates.name") }}</label>
      <input v-if="!isDefault" :id="`${id}-name`" class="settings-field form-input" :value="selected.name" maxlength="120" @change="rename" />
      <p v-else class="text-sm font-semibold text-slate-900">{{ multiple ? t("site.templates.defaultName") : t("site.variant.index") }}</p>
      <p v-if="scopeText" class="mt-1 text-xs leading-relaxed text-slate-500">{{ scopeText }}</p>
    </div>
    <div v-for="part in FRAME_REGIONS" :key="part">
      <label :for="`${id}-${part}`" class="settings-label">{{ t(`site.region.${part}`) }}</label>
      <select :id="`${id}-${part}`" class="settings-field form-select" :value="selected[part]" @change="change({ [part]: $event.target.value })">
        <option :value="FRAME_DEFAULT">{{ t(`site.frame.default.${part}`) }}</option>
        <option :value="FRAME_NONE">{{ t(`site.frame.none.${part}`) }}</option>
        <option v-for="item in frameComponents(components)" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
    </div>

    <!-- Which pages use the layout. List pages have one layout, which always applies. -->
    <section v-if="multiple" class="border-t border-slate-200 pt-4" :aria-labelledby="`${id}-used-by`">
      <h3 :id="`${id}-used-by`" class="text-sm font-semibold text-slate-900">{{ t("site.templates.usedBy") }}</h3>
      <p v-if="isDefault" class="mt-1 text-xs leading-relaxed text-slate-500">{{ t("site.templates.defaultHint") }}</p>
      <div v-else role="radiogroup" :aria-labelledby="`${id}-used-by`" class="mt-2 space-y-1">
        <template v-for="option in MODES" :key="option">
          <label class="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-800 hover:bg-slate-50" :class="{ 'bg-slate-50 font-medium': mode === option }">
            <input type="radio" :name="`${id}-mode`" :value="option" :checked="mode === option" class="mt-0.5 text-theme-600 focus:ring-theme-500" @change="setMode(option)" />
            {{ t(`site.templates.mode.${option}`) }}
          </label>

          <div v-if="mode === option" class="pb-2 pl-8 pr-1">
            <p v-if="option === 'picked'" class="text-xs leading-relaxed text-slate-500">{{ t("site.templates.pickedHint") }}</p>

            <template v-else-if="option === 'selected'">
              <ul v-if="selectedPages.length" class="space-y-1" :aria-label="t('site.templates.mode.selected')">
                <li v-for="page in selectedPages" :key="page.value" class="flex items-center gap-1 rounded-lg border border-slate-200 bg-white py-0.5 pl-2.5 pr-1 text-sm text-slate-800">
                  <span class="min-w-0 flex-1 break-words py-1">{{ page.label }}</span>
                  <button type="button" class="settings-remove" :title="t('site.templates.removePage', { name: page.label })" :aria-label="t('site.templates.removePage', { name: page.label })" @click="setPages(selectedPages.filter((item) => item !== page))">
                    <Icon icon="mdi:close" class="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              </ul>
              <p v-else class="text-xs leading-relaxed text-amber-800">{{ t("site.templates.noPagesSelected") }}</p>
              <SearchableSelect
                :key="`${selected.id}-${selectedPages.length}`"
                class="mt-2"
                :model-value="null"
                :options="entryOptions.filter((entry) => !selected.conditions[0].value.includes(entry.value))"
                :loading="entriesLoading"
                :placeholder="t('site.templates.addPage')"
                :aria-label="t('site.templates.addPage')"
                @update:model-value="(value) => value && setPages([...selectedPages, { value }])"
              />
            </template>

            <template v-else>
              <p class="text-xs leading-relaxed" :class="selected.conditions.length ? 'text-slate-500' : 'text-amber-800'">{{ selected.conditions.length ? t("site.templates.conditionsHint") : t("site.templates.noConditionsHint") }}</p>
              <ul class="mt-2 space-y-2" :aria-label="t('site.templates.mode.rules')">
                <li v-for="(condition, index) in selected.conditions" :key="index" class="layout-rule rounded-lg border border-slate-200 bg-white p-2">
                  <div class="flex items-start gap-1">
                    <!-- Side by side where both fit; stacked in a narrow panel rather than cut off. -->
                    <div class="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
                      <select class="settings-field form-select" :value="condition.field" :aria-label="t('site.templates.conditionField')" @change="changeCondition(index, { field: $event.target.value })">
                        <option v-for="field in fieldsFor(condition)" :key="field.key" :value="field.key">{{ field.label }}</option>
                      </select>
                      <select class="settings-field form-select" :value="condition.op" :aria-label="t('site.templates.conditionOp')" @change="changeCondition(index, { op: $event.target.value })">
                        <option v-for="op in conditionOps(fieldType(condition.field))" :key="op" :value="op">{{ t(condition.field === "uid" ? "site.templates.entryEquals" : `site.templates.opName.${op}`) }}</option>
                      </select>
                    </div>
                    <button type="button" class="settings-remove mt-1" :title="t('site.templates.removeCondition')" :aria-label="t('site.templates.removeCondition')" @click="removeCondition(index)">
                      <Icon icon="mdi:close" class="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div v-if="needsValue(condition.op)" class="mt-2">
                    <SearchableSelect
                      v-if="condition.field === 'uid'"
                      :model-value="condition.value"
                      :options="entryOptions"
                      multiple
                      :loading="entriesLoading"
                      :placeholder="t('site.templates.chooseEntries')"
                      :aria-label="t('site.templates.chooseEntries')"
                      @update:model-value="changeCondition(index, { value: $event })"
                    />
                    <select
                      v-else-if="valueOptions(condition.field)"
                      class="settings-field form-select"
                      :value="String(condition.value ?? '')"
                      :aria-label="t('site.templates.conditionValue')"
                      @change="changeCondition(index, { value: parseValue(condition.field, $event.target.value) })"
                    >
                      <option v-for="option in valueOptions(condition.field)" :key="option.value" :value="option.value">{{ option.label }}</option>
                    </select>
                    <input
                      v-else
                      :type="['number', 'range'].includes(fieldType(condition.field)) ? 'number' : 'text'"
                      class="settings-field form-input"
                      :value="condition.value ?? ''"
                      maxlength="500"
                      :placeholder="t('site.templates.conditionValue')"
                      :aria-label="t('site.templates.conditionValue')"
                      @change="changeCondition(index, { value: parseValue(condition.field, $event.target.value) })"
                    />
                  </div>
                </li>
              </ul>
              <button type="button" class="btn-secondary btn-sm mt-2" :disabled="selected.conditions.length >= MAX_CONDITIONS || !ruleFields.length" @click="addCondition">
                <Icon icon="mdi:plus" class="h-4 w-4" aria-hidden="true" />{{ t("site.templates.addCondition") }}
              </button>
            </template>

            <p v-if="entriesError" role="alert" class="mt-2 text-xs text-red-700">
              {{ entriesError }}
              <button type="button" class="underline" @click="entriesRetry++">{{ t("common.retry") }}</button>
            </p>
          </div>
        </template>
      </div>
      <p v-if="usageText" class="mt-2 text-xs leading-relaxed text-slate-500">{{ usageText }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, toRefs, useId, watch } from "vue";
import { Icon } from "@iconify/vue";
import SearchableSelect from "../SearchableSelect.vue";
import { useI18n } from "../../i18n/index.js";
import { api } from "../../api/index.js";
import {
  DEFAULT_TEMPLATE, FRAME_DEFAULT, FRAME_NONE, FRAME_REGIONS, MAX_CONDITIONS, allowsTemplates, assignmentMode,
  conditionFields, conditionOps, conditionValueOptions, frameComponents, initialConditionValue, needsValue, parseConditionValue, usageCount, usageSummary, withAssignment,
} from "../../composables/templates.js";

/** A layout's name, header, footer and the pages that use it. Changes go to the caller's draft. */
const props = defineProps({
  selected: { type: Object, required: true },
  /** The content type whose pages use the layout. */
  schema: { type: Object, required: true },
  components: { type: Array, default: () => [] },
  variant: { type: String, default: "detail" },
  /** Who uses the layout as saved: `{ count, entries, hidden_content }`, or null while unknown. */
  usage: { type: Object, default: null },
  /** The layout's settings have unsaved changes, so who uses it is only known after saving. */
  stale: { type: Boolean, default: false },
  /** The layout has no content area for its pages to fill. */
  missingArea: { type: Boolean, default: false },
  canAddArea: { type: Boolean, default: false },
});
const emit = defineEmits(["change", "add-area"]);
const { t } = useI18n();
const id = useId();
const { schema, selected, variant } = toRefs(props);

const MODES = ["picked", "selected", "rules"];
const multiple = computed(() => allowsTemplates(variant.value));
const isDefault = computed(() => selected.value.id === DEFAULT_TEMPLATE);
const mode = computed(() => (isDefault.value ? "" : assignmentMode(selected.value)));
const change = (changes) => emit("change", changes);

function rename(event) {
  const name = event.target.value.trim();
  // An empty name keeps the old one.
  if (name) change({ name });
  else event.target.value = selected.value.name;
}

/** The latest pages using the layout; the list of selected pages already names them. */
const usageText = computed(() => (props.usage?.count && !props.stale && mode.value !== "selected" ? usageSummary(t, props.usage) : ""));
/** What editing the layout changes. */
const scopeText = computed(() => {
  if (!multiple.value) return "";
  if (props.stale) return t("site.templates.usageStale");
  if (!props.usage) return "";
  return [usageCount(t, props.usage.count), props.usage.count > 1 ? t("site.templates.affectsAll") : ""].filter(Boolean).join(" · ");
});
/** Pages may still have content from a layout with an area; a new area shows it again. */
const missingText = computed(() => [t("site.templates.noAreaHint"), props.canAddArea && props.usage?.hidden_content ? t("site.templates.hiddenContent") : ""].filter(Boolean).join(" "));

const fields = computed(() => conditionFields(schema.value, t));
/** Pages are chosen in their own list; a rule only names them where one already does. */
const ruleFields = computed(() => fields.value.filter((field) => field.key !== "uid"));
const fieldsFor = (condition) => (condition.field === "uid" ? fields.value : ruleFields.value);
const fieldType = (key) => fields.value.find((field) => field.key === key)?.type ?? "";
const fieldConfig = (key) => ({ ...schema.value?.fields?.[key], type: fieldType(key) });
const valueOptions = (key) => conditionValueOptions(fieldConfig(key), t);
const parseValue = (key, value) => parseConditionValue(fieldConfig(key), value);
const initialValue = (key) => (fieldType(key) === "entry" ? [] : initialConditionValue(fieldConfig(key), t));

function newRule() {
  const field = ruleFields.value[0];
  if (!field) return null;
  const op = conditionOps(field.type)[0];
  return { field: field.key, op, value: needsValue(op) ? initialValue(field.key) : null };
}

/** What each way used before, per layout, while this panel is open. */
const remembered = {};
function setMode(next) {
  if (next === mode.value) return;
  const memory = (remembered[selected.value.id] ??= {});
  if (mode.value !== "picked") memory[mode.value] = selected.value.conditions;
  change(withAssignment(selected.value, next, { previous: memory[next], firstRule: newRule() }));
}

// ─── Selected pages ──────────────────────────────────────────────────────────

const entries = ref([]);
const entriesLoading = ref(false);
const entriesError = ref("");
const entriesRetry = ref(0);
const entryOptions = computed(() => entries.value.filter((entry) => entry.uid).map((entry) => ({ value: entry.uid, label: entry.title || entry.slug || entry.uid })));
const selectedPages = computed(() => (mode.value !== "selected" ? [] : (selected.value.conditions[0].value ?? []).map((uid) => ({
  value: uid,
  label: entryOptions.value.find((entry) => entry.value === uid)?.label
    ?? props.usage?.entries.find((entry) => entry.id === uid)?.title
    ?? (entriesLoading.value || entriesError.value ? "…" : t("site.templates.missingPage")),
}))));

function setPages(pages) {
  change({ conditions: [{ ...selected.value.conditions[0], value: pages.map((page) => page.value) }] });
}

// Read every page of results so older entries remain selectable. Ignore results after a type change.
const needsEntries = computed(() => multiple.value && !selected.value.manual && selected.value.conditions.some((condition) => condition.field === "uid"));
watch([() => schema.value.name, needsEntries, entriesRetry], async ([type, needed], _previous, onCleanup) => {
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  entries.value = [];
  entriesError.value = "";
  entriesLoading.value = false;
  if (!type || !needed) return;
  entriesLoading.value = true;
  try {
    let offset = 0;
    while (!cancelled) {
      const response = await api.content.list(type, { limit: 100, offset, sort: "title" });
      if (cancelled) return;
      const page = response.data ?? [];
      entries.value.push(...page);
      offset += page.length;
      if (!page.length || offset >= (response.meta?.total ?? offset)) break;
    }
  } catch (err) {
    if (!cancelled) entriesError.value = err.message;
  } finally {
    if (!cancelled) entriesLoading.value = false;
  }
}, { immediate: true });

// ─── Rules ───────────────────────────────────────────────────────────────────

function addCondition() {
  const rule = newRule();
  if (rule) change({ conditions: [...selected.value.conditions, rule] });
}

function changeCondition(index, changes) {
  const conditions = selected.value.conditions.map((condition, position) => {
    if (position !== index) return condition;
    const next = { ...condition, ...changes };
    // A new field may not allow the old comparison or value.
    if (changes.field) {
      const ops = conditionOps(fieldType(next.field));
      if (!ops.includes(next.op)) next.op = ops[0];
      next.value = initialValue(next.field);
    }
    if (!needsValue(next.op)) next.value = null;
    else if (next.value === null) next.value = initialValue(next.field);
    return { field: next.field, op: next.op, value: next.value };
  });
  change({ conditions });
}

function removeCondition(index) {
  change({ conditions: selected.value.conditions.filter((_, position) => position !== index) });
}
</script>

<style scoped>
.settings-label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgb(var(--color-slate-700));
}
.settings-field {
  width: 100%;
  min-width: 0;
  border-radius: 0.5rem;
  border-color: rgb(var(--color-slate-300));
  padding-block: 0.375rem;
  font-size: 0.875rem;
  text-overflow: ellipsis;
}
.settings-remove {
  display: inline-flex;
  flex-shrink: 0;
  border-radius: 0.375rem;
  padding: 0.25rem;
  color: rgb(var(--color-slate-500));
}
.settings-remove:hover {
  background: rgb(var(--color-slate-100));
  color: rgb(var(--color-slate-900));
}
</style>
