<template>
  <div class="border-b border-slate-100 last:border-0">
    <div class="flex flex-wrap items-center gap-2 py-3">
      <div class="min-w-0 flex-1">
        <h4 class="break-words font-medium">{{ title }}</h4>
        <p
          v-if="resource !== '*'"
          :title="resource"
          class="break-words text-xs text-slate-500"
        >
          {{ scopeLabel(resource) }}
        </p>
        <p v-if="domain === 'builder'" class="text-xs text-slate-500">
          {{ label("builderHint") }}
        </p>
        <span v-if="nested && !cell.local" class="text-xs text-slate-500">{{
          label("inherited")
        }}</span>
      </div>
      <button
        v-if="nested && cell.local && !cell.complex"
        type="button"
        class="text-xs text-theme-700"
        @click="choose('inherit')"
      >
        {{ label("reset") }}
      </button>
      <select
        :value="cell.level"
        :aria-label="title"
        class="form-select max-w-full rounded-lg border-slate-300 text-sm"
        :disabled="cell.complex"
        @change="
          choose($event.target.value);
          $event.target.value = cell.level;
        "
      >
        <option
          v-for="(list, key) in levels(domain)"
          :key="key"
          :value="key"
          :disabled="
            list.some((a) => cell.state[a].blocked) ||
            (key === 'contribute' && cell.state['content.update'].inherited)
          "
        >
          {{ label(key) }}
        </option>
        <option value="custom">{{ label("custom") }}</option>
      </select>
      <button
        type="button"
        class="btn-secondary btn-sm"
        :aria-label="label('details') + ' ' + title"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <Icon
          :icon="expanded ? 'mdi:chevron-up' : 'mdi:tune-variant'"
          class="h-4 w-4"
        />
      </button>
    </div>
    <div
      v-if="expanded || search"
      class="mb-3 space-y-3 rounded-lg bg-slate-50 p-4"
    >
      <p v-if="cell.complex" class="text-xs text-amber-800">
        {{ label("advancedHint") }}
      </p>
      <p v-if="domain === 'site'" class="text-xs text-slate-600">
        {{ t("perm.siteHint") }}
      </p>
      <p v-if="domain === 'builder'" class="text-xs text-slate-600">
        {{ t("perm.builderHint") }}
      </p>
      <div class="grid gap-3 md:grid-cols-2">
        <label v-for="a in visible" :key="a" class="flex items-center gap-2">
          <input
            type="checkbox"
            class="rounded border-slate-300 text-theme-600"
            :checked="cell.state[a].allowed"
            :disabled="cell.state[a].complex || cell.state[a].blocked"
            @change="toggle(a, $event.target.checked)"
          />
          {{ permissionActionLabel(a) }}
          <Icon
            v-if="sensitive(a)"
            icon="mdi:alert-outline"
            class="h-4 w-4 text-amber-600"
            :title="label('sensitive')"
          />
          <small
            v-if="
              cell.state[a].blocked || cell.state[a].direct?.effect === 'deny'
            "
            class="text-red-700"
            >{{ label("deny") }}</small
          >
          <small
            v-else-if="
              cell.state[a].implied ||
              (!cell.state[a].direct && cell.state[a].inherited)
            "
            class="text-slate-500"
            >{{ label("inherited") }}</small
          >
        </label>
      </div>
      <p v-for="a in missing" :key="a" class="text-xs text-amber-800">
        {{ label(a === "content.publish" ? "publishHint" : "restoreHint") }}
      </p>
      <template v-if="domain === 'content'">
        <div
          v-for="a in restrictedActions"
          :key="a"
          class="space-y-2 border-t border-slate-200 pt-2 text-xs"
        >
          <strong>{{ permissionActionLabel(a) }}</strong>
          <p v-if="cell.state[a].inherited" class="text-slate-600">
            {{ label("restrictParent") }}
          </p>
          <template v-else>
            <label
              v-if="a !== 'content.create'"
              class="flex items-center gap-2"
            >
              <input
                type="checkbox"
                class="rounded text-theme-600"
                :checked="cell.state[a].direct?.conditions?.own"
                @change="restrict(a, 'own', $event.target.checked)"
              />{{ t("perm.ownOnly") }}
            </label>
            <details v-if="['content.update', 'content.create'].includes(a)">
              <summary class="cursor-pointer">
                {{ t("perm.fields") }} ·
                {{
                  cell.state[a].direct?.fields?.join(", ") ?? label("allFields")
                }}
              </summary>
              <p class="my-2">{{ label("fieldHint") }}</p>
              <div class="flex flex-wrap items-center gap-3">
                <label
                  v-for="field in fieldOptions(a)"
                  :key="field"
                  class="flex items-center gap-1"
                >
                  <input
                    type="checkbox"
                    class="rounded text-theme-600"
                    :checked="cell.state[a].direct?.fields?.includes(field)"
                    @change="restrict(a, 'field', field)"
                  />{{ field }}
                </label>
                <button
                  type="button"
                  class="text-theme-700"
                  @click="restrict(a, 'clear')"
                >
                  {{ label("allFields") }}
                </button>
              </div>
            </details>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>
<script setup>
import { computed, ref } from "vue";
import { Icon } from "@iconify/vue";
import { t } from "../i18n/index.js";
import { permissionActionLabel } from "../composables/permissionLabels.js";
import {
  access,
  actions,
  dependencies,
  label,
  levels,
  resourceFor,
  sensitive,
  scopeLabel,
  setAction,
  setLevel,
} from "../composables/roleAccess.js";
const props = defineProps({
  domain: String,
  resource: String,
  title: String,
  fields: Array,
  search: String,
});
const grants = defineModel({ type: Array, required: true });
const expanded = ref(false);
const cell = computed(() => access(grants.value, props.domain, props.resource));
const nested = computed(() => props.resource !== resourceFor(props.domain));
const visible = computed(() =>
  actions[props.domain].filter(
    (a) =>
      !props.search ||
      [
        props.title,
        label(props.domain),
        a,
        permissionActionLabel(a),
        props.resource,
      ]
        .join(" ")
        .toLowerCase()
        .includes(props.search),
  ),
);
const missing = computed(() =>
  visible.value.filter(
    (a) =>
      cell.value.state[a].allowed &&
      dependencies[a]?.every((dep) => !cell.value.state[dep].allowed),
  ),
);
const restrictedActions = computed(() =>
  visible.value.filter(
    (a) =>
      cell.value.state[a].allowed &&
      !cell.value.state[a].complex &&
      a !== "content.read",
  ),
);
function choose(level) {
  if (level === "custom") {
    expanded.value = true;
    return;
  }
  grants.value = setLevel(grants.value, props.domain, props.resource, level);
}
function toggle(a, enabled, extra) {
  grants.value = setAction(
    grants.value,
    props.domain,
    props.resource,
    a,
    enabled,
    extra,
  );
}
function fieldOptions(a) {
  return [
    ...new Set([
      "title",
      "slug",
      "status",
      ...(props.fields ?? []),
      ...(cell.value.state[a].direct?.fields ?? []),
    ]),
  ];
}
function restrict(a, key, value) {
  const grant = cell.value.state[a].direct;
  const extra = {};
  if (key === "own" ? value : grant?.conditions?.own)
    extra.conditions = { own: true };
  if (key === "field") {
    const fields = new Set(grant?.fields);
    if (fields.has(value)) fields.delete(value);
    else fields.add(value);
    extra.fields = [...fields];
  } else if (key !== "clear" && grant?.fields) extra.fields = grant.fields;
  toggle(a, true, extra);
}
</script>
