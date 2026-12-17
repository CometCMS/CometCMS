<template>
  <div class="grid gap-4 text-sm md:grid-cols-2">
    <div v-for="group in groups" :key="group.sign">
      <h3 class="mb-2 font-semibold">
        {{ group.title }} · {{ group.items.length }}
      </h3>
      <p
        v-for="(item, i) in group.items"
        :key="i"
        class="mb-1 break-words rounded-md px-3 py-2 text-xs"
        :class="
          (group.sign === '+') !== (item.effect === 'deny')
            ? 'bg-emerald-50 text-emerald-900'
            : 'bg-red-50 text-red-900'
        "
      >
        {{ group.sign }} {{ describe(item) }}
        <strong
          v-if="
            (group.sign === '+') !== (item.effect === 'deny') &&
            (sensitive(item.action) ||
              item.effect === 'deny' ||
              item.action.includes('*'))
          "
          class="text-amber-800"
        >
          · ⚠ {{ label("risk") }}</strong
        >
      </p>
    </div>
  </div>
</template>
<script setup>
import { computed } from "vue";
import {
  describe,
  difference,
  label,
  sensitive,
} from "../composables/roleAccess.js";
const props = defineProps({
  before: Array,
  after: Array,
  left: String,
  right: String,
});
const groups = computed(() => [
  {
    sign: "−",
    title: props.left || label("removed"),
    items: difference(props.before, props.after),
  },
  {
    sign: "+",
    title: props.right || label("added"),
    items: difference(props.after, props.before),
  },
]);
</script>
