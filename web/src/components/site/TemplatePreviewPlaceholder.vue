<template>
  <span class="flex shrink-0 items-center gap-3 border-slate-200 bg-white px-4" :class="part === 'header' ? 'h-8 border-b' : 'h-6 border-t'" aria-hidden="true">
    <span v-if="part === 'header'" class="h-3 w-3 rounded-full bg-slate-300"></span>
    <span v-else class="dots"></span>
    <span class="flex flex-1 gap-2">
      <span v-for="link in 3" :key="link" class="h-1 w-1/6 max-w-8 rounded bg-slate-300"></span>
    </span>
    <span v-if="part === 'header'" class="h-2.5 w-1/6 rounded-sm bg-slate-200"></span>
    <span v-else class="dots"></span>
  </span>
</template>

<script setup>
defineProps({ part: { type: String, required: true } });
</script>

<style scoped>
.dots {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  margin-inline: 8px;
  background: currentColor;
  box-shadow: -8px 0, 8px 0;
}
</style>
