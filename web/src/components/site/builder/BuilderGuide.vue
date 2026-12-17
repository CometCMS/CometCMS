<template>
  <Teleport to="body">
    <Transition name="guide">
      <div
        v-if="modelValue"
        class="fixed inset-0 z-[70] flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-[2px]"
        @mousedown.self="close"
      >
        <div
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
          class="guide-panel flex h-[44rem] max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        >
          <div class="flex shrink-0 items-start gap-3 border-b border-slate-200 px-6 py-4">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-600 ring-1 ring-inset ring-theme-600/10">
              <Icon icon="mdi:lightbulb-on-outline" class="h-5 w-5" />
            </span>
            <div class="min-w-0 flex-1">
              <h2 :id="titleId" data-dialog-initial-focus tabindex="-1" class="text-lg font-semibold tracking-tight text-slate-900 focus:outline-none">{{ t("site.builder.guide.title") }}</h2>
              <p class="mt-0.5 text-sm text-slate-500">{{ t("site.builder.guide.intro") }}</p>
            </div>
            <button type="button" class="btn-ghost btn-icon -mr-2" :aria-label="t('common.close')" @click="close">
              <Icon icon="mdi:close" class="h-5 w-5" />
            </button>
          </div>

          <div class="flex min-h-0 flex-1 flex-col sm:flex-row">
            <nav
              ref="navRef"
              :aria-label="t('site.builder.guide.topics')"
              class="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 p-2 sm:w-60 sm:flex-col sm:overflow-y-auto sm:overflow-x-hidden sm:border-b-0 sm:border-r sm:p-3"
            >
              <div v-for="group in GROUPS" :key="group.key" class="flex shrink-0 gap-1 sm:flex-col sm:gap-0.5 sm:[&+&]:mt-4">
                <p class="hidden px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 sm:block">{{ t(`site.builder.guide.${group.key}`) }}</p>
                <button
                  v-for="item in group.topics"
                  :key="item.key"
                  type="button"
                  class="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-sm transition-colors sm:whitespace-normal"
                  :class="item.key === topic.key ? 'bg-theme-50 font-semibold text-theme-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
                  :aria-current="item.key === topic.key ? 'true' : undefined"
                  @click="showTopic(item.key)"
                >
                  <Icon :icon="item.icon" class="h-4 w-4 shrink-0" :class="item.key === topic.key ? 'text-theme-600' : 'text-slate-400'" aria-hidden="true" />
                  {{ t(`site.builder.guide.${item.title}`) }}
                </button>
              </div>
            </nav>

            <section ref="contentRef" class="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-5" :aria-labelledby="topicTitleId">
              <h3 :id="topicTitleId" class="text-base font-semibold text-slate-900">{{ t(`site.builder.guide.${topic.title}`) }}</h3>
              <p v-if="topic.body" class="mt-1.5 text-sm leading-relaxed text-slate-600">{{ t(`site.builder.guide.${topic.body}`) }}</p>

              <template v-if="topic.video">
                <video
                  :key="topic.key"
                  class="mt-4 block aspect-[8/5] w-full rounded-lg border border-slate-200 bg-slate-100"
                  controls
                  playsinline
                  preload="none"
                  :poster="topic.poster"
                  :aria-label="t(`site.builder.guide.${topic.title}`)"
                  :aria-description="t(`site.builder.guide.${topic.body}`)"
                >
                  <source :src="topic.video" type="video/mp4" />
                  {{ t('site.builder.guide.videoFallback') }}
                  <a :href="topic.video">{{ t('site.builder.guide.watchVideo') }}</a>
                </video>
                <p class="mt-2 text-xs text-slate-500">{{ t('site.builder.guide.videoHint') }}</p>
              </template>

              <ul v-else-if="topic.key === 'structure'" class="mt-4 space-y-3">
                <li v-for="kind in STRUCTURE" :key="kind.kind" class="flex items-start gap-2.5" :style="{ paddingLeft: `${kind.depth * 14}px` }">
                  <span class="mt-0.5 h-4 w-4 shrink-0 rounded border-2" :style="{ borderColor: kind.color, borderStyle: kind.dashed ? 'dashed' : 'solid' }" aria-hidden="true"></span>
                  <span class="min-w-0 text-sm">
                    <span class="font-medium text-slate-800">{{ t(`site.kind.${kind.kind}`) }}</span>
                    <span class="block text-xs text-slate-500">{{ t(`site.kindHint.${kind.kind}`) }}</span>
                  </span>
                </li>
              </ul>

              <dl v-else-if="topic.key === 'shortcuts'" class="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                <div v-for="shortcut in shortcuts" :key="shortcut.label" class="flex items-center justify-between gap-3 px-3 py-2">
                  <dt class="text-sm text-slate-600">{{ shortcut.label }}</dt>
                  <dd class="flex shrink-0 items-center gap-1">
                    <template v-for="(combo, comboIndex) in shortcut.keys" :key="comboIndex">
                      <span v-if="comboIndex" class="px-0.5 text-xs text-slate-400">/</span>
                      <kbd v-for="key in combo" :key="key" class="kbd">{{ key }}</kbd>
                    </template>
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <div class="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
            <p class="mr-auto text-xs text-slate-500" role="status">
              <span class="sr-only">{{ t(`site.builder.guide.${topic.title}`) }}, </span>{{ topicIndex + 1 }} / {{ TOPICS.length }}
            </p>
            <button type="button" class="btn-secondary" :class="{ 'opacity-50': topicIndex === 0 }" :aria-disabled="topicIndex === 0" @click="step(-1)">
              {{ t("site.builder.guide.previous") }}
            </button>
            <!-- One button for both, so keyboard focus survives reaching the last topic. -->
            <button type="button" class="btn-primary" @click="isLast ? close() : step(1)">
              {{ isLast ? t("common.close") : t("site.builder.guide.next") }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, ref, useId, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useDialogFocus } from "../../../composables/useDialogFocus.js";
import { useI18n } from "../../../i18n/index.js";
import addVideo from "../../../assets/builder-guide/add-elements.mp4";
import addPoster from "../../../assets/builder-guide/add-elements.webp";
import editVideo from "../../../assets/builder-guide/edit-content.mp4";
import editPoster from "../../../assets/builder-guide/edit-content.webp";
import responsiveVideo from "../../../assets/builder-guide/responsive-preview.mp4";
import responsivePoster from "../../../assets/builder-guide/responsive-preview.webp";
import saveVideo from "../../../assets/builder-guide/save-history.mp4";
import savePoster from "../../../assets/builder-guide/save-history.webp";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);
const { t } = useI18n();
const titleId = `builder-guide-${useId()}`;
const dialogRef = ref(null);
const topicTitleId = `${titleId}-topic`;
const navRef = ref(null);
const contentRef = ref(null);

/** Mirrors the outline colors in BuilderCanvas. */
const STRUCTURE = [
  { kind: "section", color: "#4b5fc8", depth: 0 },
  { kind: "column", color: "#b7653e", depth: 1 },
  { kind: "element", color: "#2563eb", depth: 2 },
  { kind: "component", color: "#8650b1", dashed: true, depth: 0 },
];

/** Topics in reading order; `title` and `body` are keys below site.builder.guide. */
const GROUPS = [
  {
    key: "basics",
    topics: [
      { key: "add", title: "step1Title", body: "step1Body", icon: "mdi:plus-box-outline", video: addVideo, poster: addPoster },
      { key: "edit", title: "step2Title", body: "step2Body", icon: "mdi:cursor-default-click-outline", video: editVideo, poster: editPoster },
      { key: "devices", title: "step3Title", body: "step3Body", icon: "mdi:devices", video: responsiveVideo, poster: responsivePoster },
      { key: "save", title: "step4Title", body: "step4Body", icon: "mdi:content-save-outline", video: saveVideo, poster: savePoster },
    ],
  },
  {
    key: "reference",
    topics: [
      { key: "layout", title: "layoutTitle", body: "layoutBody", icon: "mdi:page-layout-header-footer" },
      { key: "structure", title: "structure", body: "structureBody", icon: "mdi:file-tree-outline" },
      { key: "panels", title: "panelsTitle", body: "panelsBody", icon: "mdi:view-dashboard-outline" },
      { key: "shortcuts", title: "shortcuts", icon: "mdi:keyboard-outline" },
    ],
  },
];
const TOPICS = GROUPS.flatMap((group) => group.topics);
// Kept while the editor is open, so reopening the guide returns to the same topic.
const topicIndex = ref(0);
const topic = computed(() => TOPICS[topicIndex.value]);
const isLast = computed(() => topicIndex.value === TOPICS.length - 1);

const mod = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl";

const shortcuts = computed(() => [
  { label: t("site.builder.save"), keys: [[mod, "S"]] },
  { label: t("site.builder.undo"), keys: [[mod, "Z"]] },
  { label: t("site.builder.redo"), keys: [[mod, "⇧", "Z"], [mod, "Y"]] },
  { label: t("site.builder.duplicate"), keys: [[mod, "D"]] },
  { label: t("site.builder.guide.copyPaste"), keys: [[mod, "C"], [mod, "V"]] },
  { label: t("common.delete"), keys: [["Del"]] },
  { label: t("site.builder.guide.moveElement"), keys: [["Alt", "↑"], ["Alt", "↓"]] },
  { label: t("site.builder.guide.contextMenu"), keys: [["⇧", "F10"]] },
  { label: t("site.builder.guide.deselect"), keys: [["Esc"]] },
  { label: t("site.builder.guide.openGuide"), keys: [["?"]] },
]);

function close() {
  emit("update:modelValue", false);
}

function revealTopic() {
  navRef.value?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

async function showTopic(key) {
  topicIndex.value = TOPICS.findIndex((item) => item.key === key);
  await nextTick();
  if (contentRef.value) contentRef.value.scrollTop = 0;
  revealTopic();
}

function step(offset) {
  const next = TOPICS[topicIndex.value + offset];
  if (next) showTopic(next.key);
}

watch(() => props.modelValue, (open) => { if (open) revealTopic(); }, { flush: "post" });
useDialogFocus({ open: computed(() => props.modelValue), container: dialogRef, close });
</script>

<style scoped>
.guide-enter-active,
.guide-leave-active {
  transition: opacity 0.15s ease;
}
.guide-enter-active .guide-panel,
.guide-leave-active .guide-panel {
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.guide-enter-from,
.guide-leave-to {
  opacity: 0;
}
.guide-enter-from .guide-panel,
.guide-leave-to .guide-panel {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}
</style>
