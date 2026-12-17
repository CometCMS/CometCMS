<template>
  <section class="card p-6">
    <div class="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0 flex-1">
        <h2 class="card-title">{{ t("site.templates.title") }}</h2>
        <p class="card-description">{{ t("site.templates.hint") }}</p>
      </div>
      <div v-if="types.length" class="flex w-full flex-wrap items-end gap-3 sm:w-auto">
        <div class="w-full sm:w-56">
          <label :for="typeSelectId" class="mb-1 block text-xs font-semibold text-slate-700">{{ t("site.templates.type") }}</label>
          <select :id="typeSelectId" v-model="selectedType" class="form-select w-full rounded-lg border-slate-300 text-sm">
            <option v-for="type in types" :key="type.name" :value="type.name">{{ type.label }}</option>
          </select>
        </div>
        <div v-if="variants.length > 1" class="w-full sm:w-56">
          <span class="mb-1 block text-xs font-semibold text-slate-700">{{ t("site.templates.page") }}</span>
          <SegmentedControl v-model="selectedVariant" :options="variants.map((variant) => ({ value: variant, label: t(`site.variant.${variant}`) }))" />
        </div>
      </div>
    </div>

    <p v-if="!types.length" class="py-6 text-sm text-slate-500">{{ t("site.templates.empty") }}</p>
    <template v-else>
      <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" :aria-label="t('site.templates.title')">
        <SiteTemplateCard
          v-for="template in list"
          :key="`${selectedType}:${selectedVariant}:${template.id}`"
          :template="template"
          :schema="schema"
          :usage="multiple && !dirty ? usage?.[template.id] ?? null : null"
          :load-preview="loadPreview"
          :to="editPath(template)"
          :multiple="multiple"
          :full="list.length >= MAX_TEMPLATES"
          @rename="nameDialog = { mode: 'rename', template }"
          @duplicate="nameDialog = { mode: 'duplicate', template }"
          @delete="deleting = template"
        />
        <li v-if="multiple && list.length < MAX_TEMPLATES" class="flex">
          <button type="button" class="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-sm font-medium text-slate-600 transition hover:border-theme-400 hover:text-theme-700" @click="nameDialog = { mode: 'new' }">
            <Icon icon="mdi:plus" class="h-6 w-6" aria-hidden="true" />{{ t("site.templates.newTitle") }}
          </button>
        </li>
      </ul>
      <p v-if="multiple && dirty" class="mt-3 text-xs text-slate-500">{{ t("site.templates.usageStale") }}</p>

      <!-- Order only matters between layouts that apply on their own. -->
      <div v-if="automatic.length > 1" class="mt-6 max-w-xl">
        <h3 class="text-sm font-semibold text-slate-900">{{ t("site.templates.order") }}</h3>
        <p class="mt-0.5 text-xs text-slate-500">{{ t("site.templates.orderHint") }}</p>
        <ol class="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
          <li v-for="(template, index) in automatic" :key="template.id" class="flex items-center gap-3 px-3 py-1.5 text-sm">
            <span class="w-4 shrink-0 text-right text-xs tabular-nums text-slate-500" aria-hidden="true">{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 truncate text-slate-900">{{ templateName(t, template) }}</span>
            <button type="button" class="order-button" :disabled="index === 0" :title="t('site.templates.moveUp')" @click="move(template, automatic[index - 1])">
              <Icon icon="mdi:chevron-up" class="h-5 w-5" aria-hidden="true" /><span class="sr-only">{{ t("site.templates.moveUp") }}: {{ templateName(t, template) }}</span>
            </button>
            <button type="button" class="order-button" :disabled="index === automatic.length - 1" :title="t('site.templates.moveDown')" @click="move(template, automatic[index + 1])">
              <Icon icon="mdi:chevron-down" class="h-5 w-5" aria-hidden="true" /><span class="sr-only">{{ t("site.templates.moveDown") }}: {{ templateName(t, template) }}</span>
            </button>
          </li>
        </ol>
      </div>
    </template>

    <ComponentNameModal
      :model-value="nameDialog !== null"
      :title="nameDialogText.title"
      :confirm-label="nameDialogText.confirm"
      :label="nameDialogText.label"
      :placeholder="nameDialogText.placeholder"
      :initial="nameDialogText.initial"
      icon="mdi:page-layout-header-footer"
      :loading="creating"
      @update:model-value="(open) => { if (!open) nameDialog = null }"
      @confirm="confirmName"
    />
    <ConfirmModal
      :model-value="deleting !== null"
      :title="t('site.templates.deleteTitle', { name: deleting ? templateName(t, deleting) : '' })"
      :message="t('site.templates.deleteMessage')"
      :confirm-label="t('common.delete')"
      @update:model-value="(open) => { if (!open) deleting = null }"
      @confirm="removeTemplate"
    />
  </section>
</template>

<script setup>
import { computed, ref, useId, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import ConfirmModal from "../ConfirmModal.vue";
import ComponentNameModal from "./ComponentNameModal.vue";
import SiteTemplateCard from "./SiteTemplateCard.vue";
import { previewCache, templatePreview } from "../../composables/templatePreview.js";
import { api } from "../../api/index.js";
import SegmentedControl from "./SegmentedControl.vue";
import {
  MAX_TEMPLATES, allowsTemplates, isAutomatic,
  templateList, templateName, withTemplate, withTemplateMoved, withoutTemplate,
} from "../../composables/templates.js";
import { useSiteStore } from "../../stores/site.js";
import { useToastStore } from "../../stores/toast.js";
import { useI18n } from "../../i18n/index.js";

const BACK = "/page-builder/templates";

const route = useRoute();
const router = useRouter();
const site = useSiteStore();
const toast = useToastStore();
const { t } = useI18n();
const typeSelectId = useId();
/** Types with website pages: the ones that have layouts. */
const types = computed(() => (site.data?.types ?? []).filter((type) => site.data?.layouts?.[type.name]));
const queryType = typeof route.query.type === "string" ? route.query.type : "";
const homepageType = site.data?.settings?.homepage?.type;
const selectedType = ref([queryType, homepageType].find((name) => types.value.some((type) => type.name === name)) ?? types.value[0]?.name ?? "");
const variants = computed(() => ["detail", "index"].filter((variant) => variant in (site.data?.layouts?.[selectedType.value] ?? {})));
const selectedVariant = ref(route.query.variant === "index" ? "index" : "detail");
watch(variants, (available) => {
  if (!available.includes(selectedVariant.value)) selectedVariant.value = available[0] ?? "detail";
}, { immediate: true });

const schema = computed(() => types.value.find((type) => type.name === selectedType.value) ?? null);
/** List pages have one layout; only entry pages choose between several. */
const multiple = computed(() => allowsTemplates(selectedVariant.value));
const list = computed(() => templateList(site.draft?.templates, selectedType.value, selectedVariant.value));
const automatic = computed(() => list.value.filter(isAutomatic));

// Read-only sketches. All design and assignment changes happen on the canvas.
const cached = previewCache();
async function loadPreview(id) {
  const [type, variant] = [selectedType.value, selectedVariant.value];
  const { data } = await cached(JSON.stringify([type, variant, id]), () => api.site.layout(type, variant, "", id));
  return templatePreview(data.nodes, {
    type, types: data.types, settings: data.settings,
    loadComponent: async key => (await cached(key, () => api.site.component(key))).data.component,
  });
}

/** Who uses each layout as saved; unsaved changes may have moved pages. */
const usage = ref(null);
const dirty = computed(() => site.dirtyParts.includes("templates"));
watch([selectedType, selectedVariant, dirty], async ([type, variant, unsaved], previous, onCleanup) => {
  let stale = false;
  onCleanup(() => { stale = true; });
  if (type !== previous?.[0]) usage.value = null;
  if (!type || unsaved || !allowsTemplates(variant)) return;
  // Only a help: without it the overview works the same.
  const data = await api.site.templateUsage(type, variant).then((response) => response.data, () => null);
  if (!stale) usage.value = data;
}, { immediate: true });

/** Change the draft templates of the selected page kind. */
function update(templates) {
  if (site.draft) site.draft.templates = templates;
}

/** Put a layout in the place of another automatic one. */
function move(template, other) {
  update(withTemplateMoved(site.draft?.templates, selectedType.value, selectedVariant.value, template.id, list.value.indexOf(other)));
}

function editPath(template) {
  return { path: `/page-builder/builder/layout/${encodeURIComponent(selectedType.value)}/${selectedVariant.value}`, query: { template: template.id, back: BACK } };
}

// ─── Names ───────────────────────────────────────────────────────────────────

/** The name dialog: a new or duplicated template, or a rename (`{ mode, template }`). */
const nameDialog = ref(null);
const nameDialogText = computed(() => {
  const mode = nameDialog.value?.mode;
  return {
    title: t(mode === "rename" ? "site.templates.renameTitle" : mode === "duplicate" ? "site.templates.duplicateTitle" : "site.templates.newTitle"),
    confirm: t(mode === "rename" ? "site.templates.rename" : "site.templates.create"),
    label: t("site.templates.name"),
    placeholder: t("site.templates.namePlaceholder"),
    initial: mode === "rename" ? nameDialog.value.template.name : mode === "duplicate" ? t("site.templates.copyOf", { name: templateName(t, nameDialog.value.template) }) : "",
  };
});

/**
 * A new template is saved right away with a copy of its source's content
 * (the default template, or the duplicated one); its header, footer and
 * conditions come from the draft, so unsaved changes carry over.
 */
const creating = ref(false);
async function confirmName(name) {
  const { mode, template } = nameDialog.value;
  if (mode === "rename") {
    update(withTemplate(site.draft?.templates, selectedType.value, selectedVariant.value, template.id, { name }));
    nameDialog.value = null;
    return;
  }
  if (creating.value) return;
  const source = mode === "duplicate" ? template : list.value[list.value.length - 1];
  creating.value = true;
  try {
    const parts = { manual: true, header: source.header, footer: source.footer, ...(mode === "duplicate" ? { conditions: source.conditions } : {}) };
    const created = await site.createTemplate(selectedType.value, selectedVariant.value, name, mode === "duplicate" ? source.id : "", parts);
    if (!site.isDirty) router.push(editPath(created));
    nameDialog.value = null;
  } catch (err) {
    toast.error(err.message);
  } finally {
    creating.value = false;
  }
}

const deleting = ref(null);
function removeTemplate() {
  update(withoutTemplate(site.draft?.templates, selectedType.value, selectedVariant.value, deleting.value.id));
  deleting.value = null;
}
</script>

<style scoped>
.order-button {
  border-radius: 0.375rem;
  padding: 0.125rem;
  color: rgb(var(--color-slate-500));
}
.order-button:hover:not(:disabled) {
  background: rgb(var(--color-slate-100));
  color: rgb(var(--color-slate-900));
}
.order-button:disabled {
  opacity: 0.35;
}
</style>
