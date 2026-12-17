<template>
  <li class="template-card flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white">
    <router-link :to="to" tabindex="-1" aria-hidden="true" class="flex aspect-[4/3] w-full shrink-0 flex-col bg-slate-50 text-slate-400 overflow-hidden rounded-t-xl border-b border-slate-200 transition hover:opacity-80">
      <TemplatePreviewPlaceholder v-if="template.header !== FRAME_NONE" part="header" />
      <span class="preview-body flex min-h-0 flex-1 flex-col overflow-hidden">
        <TemplatePreviewNodes v-if="preview?.length" class="preview-root my-auto shrink-0" :nodes="preview" />
        <span v-else-if="preview" class="m-auto text-xs text-slate-500">{{ t("site.templates.noPreview") }}</span>
      </span>
      <TemplatePreviewPlaceholder v-if="template.footer !== FRAME_NONE" part="footer" />
    </router-link>
    <div class="flex flex-1 flex-col gap-3 p-4">
      <div class="min-w-0 flex-1">
        <h3 class="break-words text-sm font-semibold text-slate-900">{{ templateName(t, template) }}</h3>
        <p class="mt-0.5 break-words text-xs text-slate-500">{{ assignment }}</p>
        <p v-if="usage" class="mt-2 line-clamp-2 break-words text-xs text-slate-700">{{ usageSummary(t, usage) }}</p>
        <p v-if="usage && !usage.content_area" class="mt-1 flex items-start gap-1 text-xs text-amber-800">
          <Icon icon="mdi:information-outline" class="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{{ t("site.templates.noArea") }}
        </p>
      </div>
      <SplitButton variant="secondary" :items="items" :menu-label="`${t('common.moreActions')}: ${templateName(t, template)}`" @click="router.push(to)" @select="$emit($event.key)">
        {{ t("site.page.editLayout") }}<span class="sr-only">: {{ templateName(t, template) }}</span>
      </SplitButton>
    </div>
  </li>
</template>

<script setup>
import { computed, shallowRef, watch } from "vue";
import { useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import SplitButton from "../SplitButton.vue";
import TemplatePreviewNodes from "./TemplatePreviewNodes.vue";
import TemplatePreviewPlaceholder from "./TemplatePreviewPlaceholder.vue";
import { DEFAULT_TEMPLATE, FRAME_NONE, assignmentMode, conditionLabel, templateName, usageSummary } from "../../composables/templates.js";
import { useI18n } from "../../i18n/index.js";

/** One layout in the overview: a sketch, who uses it, and the way to its editor. */
const props = defineProps({
  template: { type: Object, required: true },
  schema: { type: Object, default: null },
  /** `{ count, entries, content_area }` as saved, or null when not known. */
  usage: { type: Object, default: null },
  /** Loads the sketch's nodes. */
  loadPreview: { type: Function, required: true },
  to: { type: Object, required: true },
  /** List pages have one layout: it cannot be copied. */
  multiple: { type: Boolean, default: true },
  full: { type: Boolean, default: false },
});
defineEmits(["rename", "duplicate", "delete"]);
const router = useRouter();
const { t } = useI18n();

const isDefault = computed(() => props.template.id === DEFAULT_TEMPLATE);
const assignment = computed(() => {
  if (isDefault.value) return t(props.multiple ? "site.templates.defaultSummary" : "site.variant.index");
  const mode = assignmentMode(props.template);
  if (mode !== "rules") return t(`site.templates.mode.${mode}`);
  if (!props.template.conditions.length) return t("site.templates.always");
  return props.template.conditions.map((condition) => conditionLabel(t, condition, props.schema)).join(", ");
});
const items = computed(() => [
  ...(isDefault.value ? [] : [{ key: "rename", label: t("site.templates.rename"), icon: "mdi:form-textbox" }]),
  ...(props.multiple ? [{ key: "duplicate", label: t("site.templates.duplicate"), icon: "mdi:content-copy", disabled: props.full }] : []),
  ...(isDefault.value ? [] : [{ key: "delete", label: t("common.delete"), icon: "mdi:trash-can-outline", separatorBefore: true }]),
]);

const preview = shallowRef(null);
watch(() => props.template.id, async (id, _, onCleanup) => {
  let stale = false;
  onCleanup(() => { stale = true; });
  preview.value = null;
  const nodes = await props.loadPreview(id).catch(() => []);
  if (!stale) preview.value = nodes;
}, { immediate: true });
</script>

<style scoped>
.preview-body {
  container-type: size;
  margin: 10px 14px;
}
</style>
