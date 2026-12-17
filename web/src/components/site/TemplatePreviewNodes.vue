<template>
  <span class="wireframe-tree" aria-hidden="true">
    <span
      v-for="(node, index) in nodes"
      :key="index"
      class="wireframe-node"
      :class="[`wireframe-node--${node.kind}`, { 'is-horizontal': node.horizontal, 'is-vertical': node.vertical, 'has-background-image': node.backgroundImage }]"
      :style="{ '--preview-span': node.span || 12, '--preview-columns': node.columns || 1 }"
      :data-preview-kind="node.kind"
    >
      <template v-if="['image', 'video', 'gallery'].includes(node.kind) || node.backgroundImage">
        <span class="wireframe-media">
          <svg viewBox="0 0 160 90" fill="currentColor" focusable="false">
            <path v-if="node.kind === 'video'" d="m63 20 42 25-42 25Z" />
            <template v-else>
              <circle cx="111" cy="22" r="11" />
              <path d="M24 66 57 32a7 7 0 0 1 10 0l24 25 11-11a7 7 0 0 1 10 0l22 24H27a3 3 0 0 1-3-4Z" />
            </template>
          </svg>
        </span>
      </template>
      <span v-if="['heading', 'line', 'button', 'search', 'divider', 'accordion'].includes(node.kind)" class="wireframe-bar"></span>
      <span v-else-if="['text', 'html', 'table'].includes(node.kind)" class="wireframe-text"><span></span><span></span><span></span></span>
      <span v-else-if="['menu', 'language_switcher'].includes(node.kind)" class="wireframe-links"><span></span><span></span><span></span></span>
      <span v-else-if="['icon', 'theme_toggle'].includes(node.kind)" class="wireframe-icon"></span>
      <span v-else-if="node.kind === 'site_title'" class="wireframe-brand">
        <span v-if="node.logo" class="wireframe-icon"></span><span v-if="node.name" class="wireframe-bar"></span>
      </span>
      <span v-else-if="node.kind === 'form'" class="wireframe-form"><span></span><span></span><span></span></span>
      <span v-else-if="node.kind === 'page_content' && !node.children?.length" class="content-slot text-theme-700">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" focusable="false">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 9h6M7 12h10M7 15h8" />
        </svg>
        <span>{{ t("site.kind.page_content") }}</span>
      </span>
      <TemplatePreviewNodes v-if="node.children?.length" :nodes="node.children" />
    </span>
  </span>
</template>

<script setup>
import { useI18n } from "../../i18n/index.js";

const { t } = useI18n();
defineProps({ nodes: { type: Array, default: () => [] } });
</script>

<style scoped>
.wireframe-tree { display: flex; flex-direction: column; gap: 5px; width: 100%; min-width: 0; }
.wireframe-node { display: block; min-width: 0; overflow: hidden; }
.wireframe-node--row > .wireframe-tree,
.wireframe-node--collection > .wireframe-tree {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
}
.wireframe-node--row > .wireframe-tree > .wireframe-node { grid-column: span var(--preview-span); }
.wireframe-node--collection > .wireframe-tree { grid-template-columns: repeat(var(--preview-columns), minmax(0, 1fr)); }
.wireframe-node--column {
  padding: 6px;
  min-height: 22px;
  background: rgb(var(--color-slate-400) / 0.1);
  border-radius: 4px;
}
.wireframe-node--column > .wireframe-tree { height: 100%; justify-content: center; }
.is-horizontal > .wireframe-tree { flex-direction: row; align-items: center; }
.is-horizontal > .wireframe-tree > .wireframe-node { flex: 1; }
.wireframe-node--page_content {
  display: grid;
  align-items: center;
  padding: 6px;
  border: 1px dashed rgb(var(--color-theme-500) / 0.55);
  background: rgb(var(--color-theme-500) / 0.055);
  border-radius: 5px;
  container-type: inline-size;
}
.wireframe-node--page_content:only-child { flex: 1 0 auto; }
.preview-root > .wireframe-node--page_content:only-child { min-height: 100cqh; }
.content-slot { display: grid; place-items: center; gap: 4px; font-size: 11px; font-weight: 500; }
@container (width < 100px) {
  .content-slot span { display: none; }
}
.wireframe-media { display: flex; justify-content: center; height: 44px; border-radius: 4px; background: rgb(var(--color-slate-400) / 0.3); }
.wireframe-media svg { width: 54px; max-width: 100%; }
.wireframe-node--gallery .wireframe-media { background: repeating-linear-gradient(90deg, currentColor 0, currentColor 30%, transparent 30%, transparent 35%); color: rgb(var(--color-slate-400) / 0.5); }
.wireframe-bar, .wireframe-text > span, .wireframe-links > span, .wireframe-form > span { display: block; height: 4px; border-radius: 3px; background: currentColor; }
.wireframe-node--heading .wireframe-bar { height: 7px; width: 72%; background: rgb(var(--color-slate-500)); }
.wireframe-node--line .wireframe-bar { width: 66%; }
.wireframe-text { display: grid; gap: 4px; opacity: 0.65; }
.wireframe-text > span:nth-child(2) { width: 92%; }
.wireframe-text > span:nth-child(3) { width: 74%; }
.wireframe-node--button .wireframe-bar { width: 40px; max-width: 100%; height: 11px; background: rgb(var(--color-theme-500) / 0.65); }
.wireframe-node--search .wireframe-bar { height: 12px; border: 1px solid currentColor; background: transparent; }
.wireframe-node--divider .wireframe-bar { height: 1px; }
.wireframe-node--spacer { height: 8px; }
.wireframe-links { display: flex; gap: 5px; }
.wireframe-links > span { width: 20px; max-width: 28%; }
.is-vertical .wireframe-links { flex-direction: column; }
.wireframe-icon { display: block; flex-shrink: 0; width: 12px; height: 12px; border-radius: 50%; background: currentColor; }
.wireframe-brand { display: flex; align-items: center; gap: 5px; }
.wireframe-brand .wireframe-bar { width: 50px; max-width: 70%; height: 6px; }
.wireframe-form { display: grid; gap: 4px; }
.wireframe-form > span { height: 10px; border: 1px solid currentColor; background: transparent; }
.wireframe-form > span:last-child { width: 40%; background: currentColor; }
.has-background-image { padding: 4px; border-radius: 4px; background: rgb(var(--color-slate-400) / 0.1); }
.has-background-image > .wireframe-media { height: 22px; margin-bottom: 4px; }
</style>
