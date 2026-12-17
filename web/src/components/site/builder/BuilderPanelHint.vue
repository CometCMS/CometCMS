<template>
  <div class="flex items-start gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] leading-snug text-slate-500">
    <Icon icon="mdi:information-outline" class="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
    <p class="min-w-0 flex-1">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup>
import { Icon } from "@iconify/vue";

/** The note at the top of a builder panel; the slot takes actions for the whole panel. */
defineProps({ text: { type: String, required: true } });
</script>
