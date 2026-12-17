<template>
  <details class="card p-4 text-sm">
    <summary class="cursor-pointer font-semibold">
      {{ label("inspect") }}
    </summary>
    <p class="my-3 text-xs text-slate-500">{{ label("simulation") }}</p>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label v-if="users.length"
        >{{ t("app.nav.users") }}
        <select
          v-model="user"
          class="form-select mt-1 w-full rounded-lg border-slate-300 text-sm"
        >
          <option value="">{{ label("roleOnly") }}</option>
          <option v-for="u in users" :key="u.id" :value="u.id">
            {{ u.username }}
          </option>
        </select>
      </label>
      <label v-for="key in Object.keys(inputs)" :key="key"
        >{{ label(key) }}
        <input
          v-model.trim="inputs[key]"
          class="form-input mt-1 w-full rounded-lg border-slate-300 text-sm"
        />
      </label>
      <label class="flex items-center gap-2"
        ><input
          v-model="own"
          type="checkbox"
          class="rounded text-theme-600"
        />{{ label("own") }}</label
      >
    </div>
    <button
      class="btn-primary mt-3"
      type="button"
      :disabled="busy"
      @click="inspect"
    >
      {{ label("check") }}
    </button>
    <p v-if="error" class="text-red-700">{{ error }}</p>
    <div v-if="results" class="mt-4 grid gap-2 md:grid-cols-2">
      <div
        v-for="(result, a) in results"
        :key="a"
        class="border-b border-slate-100 py-1"
      >
        <span :class="result.allowed ? 'text-emerald-700' : 'text-slate-500'"
          >{{ result.allowed ? "✓" : "×" }} {{ label(domainOf(a)) }} ·
          {{ permissionActionLabel(a) }}</span
        >
        <p class="break-words text-xs text-slate-500">
          {{
            result.rule === null
              ? label("unassigned")
              : "#" +
                (result.rule + 1) +
                " · " +
                describe({
                  ...permissions[result.rule],
                  action: result.action,
                  resource: permissions[result.rule].resources.join(", "),
                })
          }}
        </p>
      </div>
    </div>
  </details>
</template>
<script setup>
import { ref, watch } from "vue";
import { useI18n } from "../i18n/index.js";
import { api, getActiveWorkspace } from "../api/index.js";
import { label, describe, domainOf } from "../composables/roleAccess.js";
import { permissionActionLabel } from "../composables/permissionLabels.js";
const { t } = useI18n();
const props = defineProps({
  permissions: Array,
  workspace: { type: String, default: getActiveWorkspace },
  users: { type: Array, default: () => [] },
});
const inputs = ref({
  workspace: props.workspace,
  collection: "",
  entry: "",
  fields: "",
  locale: "",
  status: "",
  category: "",
  file: "",
});
const user = ref(""),
  own = ref(false),
  results = ref(null),
  busy = ref(false),
  error = ref("");
watch(
  () => props.workspace,
  (value) => {
    inputs.value.workspace = value;
  },
);
let generation = 0;
watch(
  [inputs, user, own, () => props.permissions],
  () => {
    generation++;
    results.value = null;
    error.value = "";
  },
  { deep: true },
);
async function inspect() {
  const id = ++generation;
  busy.value = true;
  error.value = "";
  const v = inputs.value,
    principal = { id: user.value || "sample" };
  const context = {
    ...v,
    principal,
    slug: v.workspace,
    collection: v.collection || "*",
    name: v.collection || "*",
    file: v.file || "*",
    entry: {
      id: v.entry || "*",
      slug: v.entry,
      author_id: own.value ? principal.id : null,
      status: v.status,
    },
    fields: v.fields
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };
  try {
    const res = await api.roles.inspect({
      permissions: props.permissions,
      context,
    });
    if (id === generation) results.value = res.data;
  } catch (e) {
    if (id === generation) error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>
