<template>
  <div v-if="builder.flexible.value" class="space-y-2 p-3">
    <p class="text-xs text-slate-500">{{ t('site.page.flexibleHint') }}</p>
    <PaletteItem v-for="component in builder.components.value.filter(builder.canInsertComponent)" :key="component.id" wide :icon="componentIcon(component)" :label="component.name" @add="addComponent(component)" @drag="startComponent($event, component)" @dragend="end" />
    <p v-if="!builder.components.value.some(builder.canInsertComponent)" class="text-xs text-slate-500">{{ t('site.frame.noComponents') }}</p>
  </div>
  <div v-else class="space-y-5 p-3">
    <div class="sticky top-0 z-10 -mx-3 bg-white px-3 pb-2">
      <label class="sr-only" :for="searchId">{{ t("site.builder.searchPalette") }}</label>
      <input
        :id="searchId"
        v-model="search"
        type="search"
        :placeholder="t('site.builder.searchPalette')"
        class="form-input w-full rounded-lg border-slate-300 text-sm"
        @keydown.esc.stop.prevent="search = ''"
      />
    </div>
    <p v-if="builder.elementsOnly.value" class="text-xs text-slate-500">{{ t("site.page.elementsHint") }}</p>

    <BuilderGroup v-if="presets.length || layoutKinds.length" v-model:open="expanded.layout" :title="t('site.builder.layout')">
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="preset in presets"
          :key="preset.join('-')"
          type="button"
          draggable="true"
          class="group/preset flex flex-col items-stretch gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium text-slate-700 shadow-xs transition hover:border-theme-300 hover:bg-theme-50/40 hover:text-theme-700"
          style="cursor: grab"
          :title="t('site.builder.presetHint')"
          @click="builder.insert(sectionPreset(builder.spec.value, preset))"
          @dragstart="start($event, () => sectionPreset(builder.spec.value, preset))"
          @dragend="end"
        >
          <span class="flex h-6 w-full gap-1 rounded-md bg-slate-50 p-1 ring-1 ring-inset ring-slate-200 group-hover/preset:bg-white">
            <span v-for="(span, index) in preset" :key="index" class="rounded-[3px] bg-theme-200 group-hover/preset:bg-theme-300" :style="{ flex: span }"></span>
          </span>
          <span class="text-left">{{ t(`site.builder.preset.${preset.join("-")}`) }}</span>
        </button>
      </div>
      <div class="mt-1.5 grid grid-cols-2 gap-1.5">
        <PaletteItem v-for="kind in layoutKinds" :key="kind" stacked :icon="KIND_ICONS[kind]" :label="builder.kindLabel(kind)" :hint="kindHint(kind)" @add="builder.insert(create(kind))" @drag="start($event, () => create(kind))" @dragend="end" />
      </div>
    </BuilderGroup>

    <!-- Sections that start with an extension background behind them. -->
    <BuilderGroup v-if="effectItems.length" v-model:open="expanded.effects" :title="t('site.builder.effectSections')" content-class="mt-2 grid grid-cols-2 gap-1.5">
      <PaletteItem
        v-for="item in effectItems"
        :key="item.key"
        stacked
        :icon="item.icon"
        :label="item.label"
        :hint="item.hint"
        @add="builder.insert(item.create())"
        @drag="start($event, item.create)"
        @dragend="end"
      />
    </BuilderGroup>

    <BuilderGroup v-if="elementItems.length" v-model:open="expanded.elements" :title="t('site.builder.elements')" content-class="mt-2 grid grid-cols-2 gap-1.5">
      <PaletteItem
        v-for="item in elementItems"
        :key="item.key"
        stacked
        :icon="item.icon"
        :label="item.label"
        :hint="item.hint"
        @add="builder.insert(item.create())"
        @drag="start($event, item.create)"
        @dragend="end"
      />
    </BuilderGroup>

    <!-- Extension blocks with a category get a group of their own. -->
    <BuilderGroup
      v-for="category in categories"
      :key="category.key"
      :open="expanded[`category:${category.key}`] ?? true"
      :title="category.title"
      content-class="mt-2 grid grid-cols-2 gap-1.5"
      @update:open="(value) => (expanded[`category:${category.key}`] = value)"
    >
      <PaletteItem
        v-for="item in category.items"
        :key="item.key"
        stacked
        :icon="item.icon"
        :label="item.label"
        :hint="item.hint"
        @add="builder.insert(item.create())"
        @drag="start($event, item.create)"
        @dragend="end"
      />
    </BuilderGroup>

    <BuilderGroup
      v-if="showFields && (fields.length || !searchTerms.length)"
      v-model:open="expanded.fields"
      :title="templateOwner ? t('site.builder.itemFields', { field: templateOwnerLabel }) : context.collection ? t('site.builder.cardFields', { type: context.type?.label ?? context.type?.name ?? '' }) : t('site.builder.fields')"
      content-class="mt-2 space-y-1"
    >
      <!-- Below the sticky search box. -->
      <GroupedList :groups="fieldGroups(fields, context.type, t('site.builder.sharedField'))" heading-class="top-12 -mx-1 bg-white" list-class="space-y-1">
        <template #default="{ item: field }">
          <PaletteItem
            wide
            :icon="fieldTypeIcon(field.type)"
            :label="field.label"
            :meta="field.system ? t('site.builder.system') : field.type"
            @add="builder.insert(fieldNode(field))"
            @drag="start($event, () => fieldNode(field))"
            @dragend="end"
          />
        </template>
      </GroupedList>
      <p v-if="fields.length === 0" class="px-1 text-xs text-slate-400">{{ t("site.builder.noFields") }}</p>
    </BuilderGroup>
    <BuilderGroup v-if="!builder.elementsOnly.value && (components.length || !searchTerms.length)" v-model:open="expanded.components" :title="t('site.component.group')" content-class="mt-2 space-y-1.5">
      <PaletteItem
        v-for="component in components"
        :key="component.id"
        wide
        :icon="componentIcon(component)"
        :label="component.name"
        :meta="builder.kindLabel(component.root)"
        :disabled="!builder.canInsertComponent(component)"
        :hint="builder.canInsertComponent(component) ? component.name : t('site.component.unavailable')"
        @add="addComponent(component)"
        @drag="startComponent($event, component)"
        @dragend="end"
      />
      <p v-if="!builder.components.value.length" class="px-1 text-xs text-slate-400">{{ t('site.component.paletteEmpty') }}</p>
      <router-link to="/page-builder/components" class="inline-flex px-1 py-1 text-xs font-medium text-theme-700 hover:underline">{{ t('site.component.manage') }}</router-link>
    </BuilderGroup>
    <p v-if="searchTerms.length && !presets.length && !layoutKinds.length && !paletteItems.length && !fields.length && !components.length" role="status" class="px-1 text-sm text-slate-500">
      {{ t("site.builder.noSearchResults") }}
    </p>
  </div>
</template>

<script setup>
import { computed, ref, useId, watch } from "vue";
import BuilderGroup from "./BuilderGroup.vue";
import PaletteItem from "./PaletteItem.vue";
import GroupedList from "./GroupedList.vue";
import { componentIcon, KIND_ICONS, kindIcon } from "./kindIcons.js";
import { fieldGroups, fieldShortcut } from "../../../composables/smartValues.js";
import { MODAL, ancestors, clone, effectSection, instanceNode, sectionPreset } from "../../../composables/layoutTree.js";
import { extensionText, variationText } from "../../../composables/extensionText.js";
import { useFieldTypeMeta } from "../../../composables/useFieldTypeMeta.js";
import { useSiteBuilder } from "../../../composables/useSiteBuilder.js";
import { startPaletteDrag, endPaletteDrag } from "../../../composables/builderPaletteDrag.js";
import { useI18n } from "../../../i18n/index.js";

const PRESETS = [[12], [6, 6], [4, 4, 4], [3, 3, 3, 3], [4, 8], [8, 4]];

const props = defineProps({
  /** Layouts bind fields; header and footer do not. */
  withFields: { type: Boolean, default: true },
});

const builder = useSiteBuilder();
const { t, locale } = useI18n();
const { fieldTypeIcon } = useFieldTypeMeta();
const search = ref("");
const searchId = `builder-palette-search-${useId()}`;
const searchTerms = computed(() => search.value.trim().toLowerCase().split(/\s+/).filter(Boolean));
const expanded = ref({ layout: true, effects: true, elements: true, fields: true, components: true });

watch(searchTerms, (terms) => {
  if (terms.length) expanded.value = { layout: true, effects: true, elements: true, fields: true, components: true };
});

function matches(...values) {
  const text = values.filter(Boolean).join(" ").toLowerCase();
  return searchTerms.value.every((term) => text.includes(term));
}

// The modal panel holds rows and elements, never sections; some pages take only elements.
const presets = computed(() => builder.elementsOnly.value || builder.rootKind.value === MODAL ? [] : PRESETS.filter((preset) => matches(
  t("site.builder.layout"), builder.kindLabel("section"), "section",
  t("site.builder.columns", { count: preset.length }), t(`site.builder.preset.${preset.join("-")}`),
)));

function kindHint(kind) {
  const own = builder.spec.value?.kinds?.[kind];
  if (own?.description) return extensionText(own, "description", locale.value);
  const key = `site.kindHint.${kind}`;
  const text = t(key);
  return text === key ? "" : text;
}
const layoutKinds = computed(() => (builder.elementsOnly.value ? [] : ["row", "column"]).filter((kind) => matches(
  t("site.builder.layout"), builder.kindLabel(kind), kind,
)));

/**
 * Palette entries: each element, and after an extension block its variations, which
 * insert the block with their starting values. Deprecated blocks are not offered.
 */
const paletteItems = computed(() => (builder.spec.value?.elements ?? []).filter((kind) => !["field", "component"].includes(kind)).flatMap((kind) => {
  const own = builder.spec.value?.kinds?.[kind] ?? {};
  if (typeof own.deprecated === "string") return [];
  const category = own.extension ? extensionText(own, "category", locale.value) || "" : "";
  const keywords = own.extension ? extensionText(own, "keywords", locale.value) ?? [] : [];
  const block = { key: kind, kind, category, groupKey: own.category || "", icon: kindIcon(kind, builder.spec.value), label: builder.kindLabel(kind), hint: kindHint(kind), terms: [kind, ...keywords], create: () => create(kind) };
  const variations = (own.variations ?? []).map((variation) => ({
    ...block,
    key: `${kind}:${variation.name}`,
    icon: variation.icon || block.icon,
    label: variationText(own, variation, "title", locale.value),
    hint: variationText(own, variation, "description", locale.value) || block.hint,
    terms: [...block.terms, block.label, variation.name],
    create: () => builder.make(kind, clone(variation.props)),
  }));
  return [block, ...variations];
}).filter((item) => matches(item.label, item.hint, item.category, ...item.terms)));
const elementItems = computed(() => paletteItems.value.filter((item) => !item.groupKey));

/**
 * One entry per extension background and each of its variations: a section that
 * starts with the background behind it, ready for rows and columns. Panels of the
 * modal template hold no sections, and deprecated backgrounds are not offered.
 */
const effectItems = computed(() => (builder.elementsOnly.value || builder.rootKind.value === MODAL ? [] : builder.spec.value?.backgrounds ?? []).flatMap((kind) => {
  const own = builder.spec.value?.kinds?.[kind] ?? {};
  if (typeof own.deprecated === "string") return [];
  const keywords = extensionText(own, "keywords", locale.value) ?? [];
  const base = { key: kind, icon: kindIcon(kind, builder.spec.value), label: builder.kindLabel(kind), hint: kindHint(kind), terms: [kind, ...keywords, t("site.builder.effectSections"), builder.kindLabel("section")], create: () => effectSection(builder.spec.value, kind) };
  const variations = (own.variations ?? []).map((variation) => ({
    ...base,
    key: `${kind}:${variation.name}`,
    icon: variation.icon || base.icon,
    label: variationText(own, variation, "title", locale.value),
    hint: variationText(own, variation, "description", locale.value) || base.hint,
    terms: [...base.terms, base.label, variation.name],
    create: () => effectSection(builder.spec.value, kind, variation.props),
  }));
  return [base, ...variations];
}).filter((item) => matches(item.label, item.hint, ...item.terms)));
const categories = computed(() => {
  const groups = new Map();
  for (const item of paletteItems.value) {
    if (!item.groupKey) continue;
    if (!groups.has(item.groupKey)) groups.set(item.groupKey, { key: item.groupKey, title: item.category, items: [] });
    groups.get(item.groupKey).items.push(item);
  }
  return [...groups.values()];
});

const components = computed(() => (builder.elementsOnly.value ? [] : [...builder.components.value])
  .filter((component) => matches(t('site.component.group'), component.name, builder.kindLabel(component.root)))
  .sort((a, b) => a.name.localeCompare(b.name)));

function addComponent(component) {
  if (builder.canInsertComponent(component)) builder.insert(instanceNode(builder.spec.value, component));
}

function startComponent(event, component) {
  if (!builder.canInsertComponent(component)) {
    event.preventDefault();
    return;
  }
  start(event, () => instanceNode(builder.spec.value, component));
}

/** The repeater whose item template the selection is in (or is). */
const templateOwner = computed(() => {
  const node = builder.selected.value;
  if (!node) return null;
  if (builder.isTemplateField(node)) return node;
  return [...ancestors(builder.nodes.value, node.id)].reverse().find((item) => item.kind === "field") ?? null;
});
const templateOwnerLabel = computed(() => (templateOwner.value ? builder.nodeSummary(templateOwner.value) : ""));
/** What "current" means at the selection: inside a collection's card, the card's entry. */
const context = computed(() => builder.entryContext(builder.selectedId.value));
const showFields = computed(() => props.withFields || templateOwner.value !== null || context.value.collection !== null);
const availableFields = computed(() =>
  templateOwner.value
    ? builder.subfieldsOf(templateOwner.value)
    : props.withFields || context.value.collection
      ? builder.typeFields(builder.selectedId.value)
      : [],
);
const fields = computed(() => availableFields.value.filter((field) => matches(
  field.label, field.key, field.type, field.system ? t("site.builder.system") : "",
)));

function create(kind) {
  return kind === "row" ? sectionPreset(builder.spec.value, [12]) : builder.make(kind);
}

function fieldNode(field) {
  return fieldShortcut(field, builder.make, { source: templateOwner.value ? "item" : "current" });
}

function start(event, factory) {
  startPaletteDrag(builder, event, factory);
}

function end() {
  endPaletteDrag(builder);
}
</script>
