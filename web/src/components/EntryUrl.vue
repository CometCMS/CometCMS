<template>
  <div class="flex items-center gap-2">
    <a :href="url" target="_blank" rel="noopener" class="inline-flex min-w-0 items-center gap-1.5 text-theme-700 hover:underline">
      <span class="sr-only">{{ label }}</span>
      <span class="min-w-0 break-all">{{ url }}</span>
      <Icon icon="mdi:open-in-new" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </a>
    <button type="button" class="shrink-0 rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" :title="t('connect.copyUrl')" :aria-label="t('connect.copyUrl') + ' · ' + label" @click="copy">
      <Icon icon="mdi:content-copy" class="h-4 w-4" />
    </button>
  </div>
</template>

<script setup>
import { Icon } from "@iconify/vue";
import { useI18n } from "../i18n/index.js";
import { useToastStore } from "../stores/toast.js";

const props = defineProps({ url: { type: String, required: true }, label: { type: String, required: true } });
const { t } = useI18n();
const toast = useToastStore();

async function copy() {
  try {
    await navigator.clipboard.writeText(props.url);
    toast.success(t("connect.copied"));
  } catch {
    toast.error(t("connect.copyFailed"));
  }
}
</script>
