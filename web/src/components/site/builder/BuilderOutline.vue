<template>
  <!-- Stays in view above long trees. -->
  <BuilderPanelHint class="sticky top-0 z-10" :text="t('site.builder.panelHint.outline')">
    <div v-if="foldable" class="-my-1 -mr-1.5 flex shrink-0">
      <button type="button" class="outline-fold" :title="t('site.builder.expandAll')" :aria-label="t('site.builder.expandAll')" @click="foldAll(true)">
        <Icon icon="mdi:unfold-more-horizontal" class="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" class="outline-fold" :title="t('site.builder.collapseAll')" :aria-label="t('site.builder.collapseAll')" @click="foldAll(false)">
        <Icon icon="mdi:unfold-less-horizontal" class="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  </BuilderPanelHint>
  <div class="builder-outline p-2">
    <ul v-if="builder.nodes.value.length" role="tree" :aria-label="t('site.builder.outline')">
      <BuilderOutlineNode
        v-for="(node, index) in builder.nodes.value"
        :key="node.id"
        :node="node"
        :depth="0"
        :first="index === 0"
        :last="index === builder.nodes.value.length - 1"
      />
    </ul>
    <p v-else class="px-2 py-6 text-center text-xs text-slate-500">{{ t("site.builder.emptyOutline") }}</p>

    <div
      v-if="builder.drag.value"
      class="mt-2 rounded-lg border-2 border-dashed px-3 py-3 text-center text-xs transition-colors"
      :class="overEnd ? 'border-theme-500 bg-theme-50 text-theme-700' : 'border-slate-300 text-slate-400'"
      @dragover.prevent="overEnd = true"
      @dragleave="overEnd = false"
      @drop.prevent="dropAtEnd"
    >
      {{ t("site.builder.dropAtEnd") }}
    </div>
  </div>
</template>

<script setup>
import { computed, provide, ref, shallowRef } from "vue";
import { Icon } from "@iconify/vue";
import BuilderPanelHint from "./BuilderPanelHint.vue";
import BuilderOutlineNode from "./BuilderOutlineNode.vue";
import { useSiteBuilder } from "../../../composables/useSiteBuilder.js";
import { useI18n } from "../../../i18n/index.js";

const builder = useSiteBuilder();
const { t } = useI18n();
const overEnd = ref(false);
const foldable = computed(() => builder.nodes.value.some((node) => node.children?.length));
/** The last "expand all" or "collapse all"; a new object each time, so nodes follow a repeated one too. */
const fold = shallowRef({ expanded: true });
provide("outlineFold", fold);

function foldAll(expanded) {
  fold.value = { expanded };
}

function dropAtEnd() {
  overEnd.value = false;
  builder.dropAt(null, "inside");
}
</script>

<style scoped>
.outline-fold {
  display: inline-flex;
  height: 1.5rem;
  width: 1.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.25rem;
  color: rgb(var(--color-slate-500));
}
.outline-fold:hover {
  background: rgb(var(--color-slate-100));
  color: rgb(var(--color-slate-800));
}
.builder-outline {
  --outline-guide-opacity: 0;
}
.builder-outline:hover {
  --outline-guide-opacity: 1;
}
</style>
