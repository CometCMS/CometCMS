<template>
  <div class="flex items-center gap-2">
    <input
      type="range"
      class="min-w-0 flex-1 accent-theme-600"
      :min="bounds.min"
      :max="bounds.slider_max ?? bounds.max"
      :step="sliderStep"
      :value="number"
      :aria-label="label"
      @input="update($event.target.value)"
    />
    <span class="flex w-28 shrink-0 items-center rounded-lg border border-slate-300 bg-white shadow-xs focus-within:border-theme-500 focus-within:ring-1 focus-within:ring-theme-500">
      <input
        :id="id"
        type="number"
        :min="bounds.min"
        :max="bounds.max"
        :step="unit === 'px' ? 1 : 'any'"
        :value="number || ''"
        :placeholder="def.default === 0 ? t('site.builder.spanAuto') : '0'"
        class="w-full min-w-0 flex-1 border-0 bg-transparent py-1.5 pl-2.5 pr-0 text-xs focus:ring-0"
        @change="update($event.target.value || 0)"
      />
      <select
        class="w-14 shrink-0 cursor-pointer rounded-r-lg border-0 bg-transparent bg-[position:right_0.125rem_center] bg-[length:1rem_1rem] py-1.5 pl-1.5 pr-4 text-[11px] leading-4 text-slate-500 focus:ring-0"
        :aria-label="`${label}: ${t('site.builder.unit')}`"
        :value="unit"
        @change="changeUnit($event.target.value)"
      >
        <option v-for="(_, option) in def.units" :key="option" :value="option" :title="t(`site.unit.${option}`)">{{ option }}</option>
      </select>
    </span>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { convertLength, formatLength, parseLength } from "../../../composables/lengths.js";
import { useI18n } from "../../../i18n/index.js";

/** A size in one of its prop's units: slider, exact value and unit; 0 (empty) is automatic where that is the default. */
const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  def: { type: Object, required: true },
  modelValue: { type: [Number, String], default: 0 },
  /** Slider step in pixels; the number field takes any value. */
  pixelStep: { type: Number, default: 1 },
});
const emit = defineEmits(["update:modelValue"]);
const { t } = useI18n();

/** 0 is stored without a unit, so the one picked for it is remembered here. */
const pickedUnit = ref("px");
const number = computed(() => parseLength(props.modelValue).number);
const unit = computed(() => (number.value ? parseLength(props.modelValue).unit : pickedUnit.value));
const bounds = computed(() => props.def.units[unit.value] ?? props.def.units.px);
const sliderStep = computed(() => (unit.value === "px" ? props.pixelStep : ["rem", "em"].includes(unit.value) ? 0.05 : 1));

function update(raw) {
  const value = Number(raw);
  if (raw === "" || !Number.isFinite(value)) return;
  pickedUnit.value = unit.value;
  emit("update:modelValue", formatLength(value, unit.value, bounds.value));
}

function changeUnit(next) {
  pickedUnit.value = next;
  if (number.value) emit("update:modelValue", convertLength(props.modelValue, next, props.def.units[next]));
}
</script>
