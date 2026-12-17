<template>
  <span class="flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2 text-center text-theme-700 group-hover/drop:border-theme-500 group-hover/drop:bg-theme-50"
    :class="compact ? 'min-h-20 text-xs' : 'min-h-32 text-sm'">
    <Icon :icon="multiple ? 'mdi:image-multiple-outline' : 'mdi:image-plus-outline'" class="h-6 w-6 text-slate-400" />
    <span class="font-medium">{{ t(multiple ? 'fieldInput.chooseMediaFiles' : 'fieldInput.chooseMedia') }}</span>
    <span class="text-xs text-slate-500">{{ t('fieldInput.dropHint') }}</span>
  </span>
</template>

<script setup>
import { Icon } from "@iconify/vue";
import { useI18n } from "../i18n/index.js";
defineProps({ multiple: Boolean, compact: Boolean });
const { t } = useI18n();
</script>
