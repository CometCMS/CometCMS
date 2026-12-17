<template>
  <div class="rounded-lg border border-slate-200 bg-white text-sm">
    <div
      class="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4"
    >
      <input
        v-model="query"
        type="search"
        class="form-input min-w-0 flex-1 rounded-lg border-slate-300 text-sm"
        :placeholder="label('search')"
        :aria-label="label('search')"
      />
      <label
        v-if="scoped.includes(area) || search"
        class="flex max-w-full items-center gap-2"
        >{{ t("perm.workspace") }}
        <select
          v-model="workspace"
          class="form-select min-w-0 rounded-lg border-slate-300 text-sm"
        >
          <option value="">{{ t("perm.allWorkspaces") }}</option>
          <option v-for="ws in workspaces" :key="ws.slug" :value="ws.slug">
            {{ ws.label || ws.slug }}
          </option>
        </select>
      </label>
    </div>
    <div class="grid md:grid-cols-[13rem_minmax(0,1fr)]">
      <nav
        class="flex gap-1 overflow-x-auto bg-slate-50 p-2 md:flex-col"
        :aria-label="t('perm.areaAria')"
      >
        <button
          v-for="(domains, key) in areas"
          :key="key"
          type="button"
          class="flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-2 text-left"
          :class="
            area === key && !search
              ? 'bg-theme-100 font-medium text-theme-800'
              : 'text-slate-700 hover:bg-slate-100'
          "
          @click="
            area = key;
            query = '';
          "
        >
          {{ label(key) }} <span class="text-xs">{{ count(domains) }}</span>
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-2 text-left whitespace-nowrap"
          :class="
            area === 'rules' && !search ? 'bg-theme-100 text-theme-800' : ''
          "
          @click="
            area = 'rules';
            query = '';
          "
        >
          {{ label("rules") }} · {{ grants.length }}
        </button>
      </nav>
      <section class="min-w-0 p-4">
        <template v-if="area === 'rules' && !search">
          <p class="mb-3 text-xs text-slate-500">{{ label("rulesHint") }}</p>
          <div
            v-for="(g, i) in grants"
            :key="i"
            class="flex items-start gap-3 border-b py-3"
          >
            <div class="min-w-0 flex-1 break-words">
              <strong
                :class="
                  g.effect === 'deny' ? 'text-red-700' : 'text-emerald-700'
                "
                >#{{ i + 1 }} · {{ label(g.effect ?? "allow") }}</strong
              >
              <p class="font-mono text-xs text-slate-500">
                {{ g.resources.join(", ") }}
              </p>
              <p v-for="(line, j) in lines([g])" :key="j" class="text-xs">
                {{ describe(line) }}
              </p>
            </div>
            <button
              type="button"
              class="btn-danger-subtle btn-sm"
              @click="grants = grants.filter((_, index) => index !== i)"
            >
              {{ t("roles.delete") }}
            </button>
          </div>
        </template>
        <template v-else>
          <p
            v-if="(scoped.includes(area) || search) && !workspace"
            class="mb-3 rounded-md bg-amber-50 p-3 text-xs text-amber-900"
          >
            {{ label("broad") }}
          </p>
          <p
            v-if="loadError && (scoped.includes(area) || search)"
            class="text-xs text-amber-800"
          >
            {{ loadError }}
          </p>
          <p v-if="!rows.length && !matches.length">{{ label("noResults") }}</p>
          <PermissionRow
            v-for="row in rows"
            :key="row.domain + row.resource"
            v-model="grants"
            v-bind="row"
            :search="search"
          />
          <div
            v-if="!search && ['content', 'media'].includes(area)"
            class="mt-4 flex flex-wrap items-center gap-2"
          >
            <select
              v-if="area === 'content'"
              v-model="collection"
              class="form-select rounded-lg border-slate-300 text-sm"
              :aria-label="t('perm.contentType')"
            >
              <option value="">{{ t("perm.contentType") }}</option>
              <option v-for="type in types" :key="type.name" :value="type.name">
                {{ type.label || type.name }}
              </option>
            </select>
            <SearchableSelect
              v-if="area === 'content'"
              v-model="entry"
              class="min-w-0 flex-1"
              :options="entries"
              :allow-free-input="true"
              :disabled="!collection"
              :placeholder="t('perm.entry')"
              @open="loadEntries"
            />
            <input
              v-else
              v-model.trim="category"
              class="form-input min-w-0 flex-1 rounded-lg border-slate-300 text-sm"
              :placeholder="t('perm.mediaCategory')"
            />
            <button
              type="button"
              class="btn-secondary btn-sm"
              :disabled="!canAdd"
              @click="add"
            >
              {{ label("add") }}
            </button>
          </div>
          <p v-if="entryError" class="text-xs text-red-700">{{ entryError }}</p>
          <p
            v-if="
              rows.some((row) => ![...scoped, 'builder'].includes(row.domain))
            "
            class="mt-4 text-xs text-slate-600"
          >
            {{ label("global") }}
          </p>
          <p class="mt-4 text-xs text-slate-500">{{ label("sensitive") }}</p>
          <div
            v-if="search && matches.length"
            class="mt-4 space-y-1 border-t pt-3"
          >
            <strong
              >{{ label("rules") }} · {{ t("perm.allWorkspaces") }}</strong
            >
            <p
              v-for="(line, i) in matches"
              :key="i"
              class="break-words text-xs"
            >
              {{ describe(line) }}
            </p>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>
<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { api, getActiveWorkspace } from "../api/index.js";
import { t } from "../i18n/index.js";
import {
  actions,
  areas,
  describe,
  label,
  lines,
  relevant,
  resourceFor,
  scoped,
} from "../composables/roleAccess.js";
import { permissionActionLabel } from "../composables/permissionLabels.js";
import PermissionRow from "./PermissionRow.vue";
import SearchableSelect from "./SearchableSelect.vue";
const grants = defineModel({ type: Array, default: () => [] });
const area = ref("content"),
  query = ref("");
const workspace = defineModel("workspace", {
  type: String,
  default: getActiveWorkspace,
});
const search = computed(() => query.value.trim().toLowerCase());
const types = ref([]),
  spaces = ref([]),
  entries = ref([]),
  added = ref([]);
const category = ref(""),
  collection = ref(""),
  entry = ref(""),
  loadError = ref(""),
  entryError = ref("");
const resources = computed(() => [
  ...new Set([...grants.value.flatMap((g) => g.resources), ...added.value]),
]);
const workspaces = computed(() => {
  const map = new Map(spaces.value.map((w) => [w.slug, w]));
  for (const slug of [
    getActiveWorkspace(),
    ...resources.value.map((r) => r.match(/^workspace:([^:]+):/)?.[1]),
  ])
    if (slug && slug !== "*" && !map.has(slug)) map.set(slug, { slug });
  return [...map.values()];
});
const prefix = computed(() =>
  workspace.value ? "workspace:" + workspace.value + ":" : "",
);
function count(domains) {
  return new Set(
    grants.value.flatMap((g) =>
      domains.some((d) => relevant(g, d))
        ? g.actions.filter(
            (a) =>
              domains.some((d) => actions[d].includes(a)) || a.includes("*"),
          )
        : [],
    ),
  ).size;
}
const matches = computed(() =>
  lines(grants.value).filter((l) =>
    [l.action, describe(l)].join(" ").toLowerCase().includes(search.value),
  ),
);
const rows = computed(() => {
  const rows = [];
  for (const domain of search.value
    ? Object.keys(actions)
    : (areas[area.value] ?? [])) {
    const base = scoped.includes(domain) ? prefix.value : "";
    const result = new Map();
    function push(resource, title, fields = []) {
      if (!result.has(resource))
        result.set(resource, { domain, resource, title, fields });
    }
    push(
      base + resourceFor(domain),
      scoped.includes(domain)
        ? label(domain) + " · " + label("default")
        : label(domain),
    );
    if (["content", "schema"].includes(domain)) {
      for (const type of types.value)
        push(
          base + domain + ":" + type.name + (domain === "content" ? ":*" : ""),
          type.label || type.name,
          Object.keys(type.fields ?? {}),
        );
    }
    if (domain === "workspaces")
      for (const ws of workspaces.value)
        push("workspaces:" + ws.slug, ws.label || ws.slug);
    for (const r of resources.value) {
      if (
        !r.startsWith(base + domain + ":") ||
        ![...scoped, "workspaces"].includes(domain)
      )
        continue;
      const local = r.slice(base.length);
      if (local === domain + ":*" || local === "content:*:*") continue;
      const parts = local.split(":");
      if (parts.slice(1).some((v) => v.includes("*") && v !== "*")) continue;
      const key = domain === "content" && parts.length === 2 ? r + ":*" : r;
      push(
        key,
        parts
          .slice(1)
          .filter((v) => v !== "*")
          .join(" / "),
        Object.keys(types.value.find((t) => t.name === parts[1])?.fields ?? {}),
      );
    }
    for (const row of result.values())
      if (
        !search.value ||
        [
          row.title,
          row.resource,
          label(domain),
          ...actions[domain],
          ...actions[domain].map(permissionActionLabel),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.value)
      )
        rows.push(row);
  }
  // Keep the page builder in sight, above the list of content types.
  if (!search.value && area.value === "content") rows.splice(1, 0, rows.pop());
  return rows;
});
const canAdd = computed(
  () =>
    !!(area.value === "media"
      ? category.value
      : collection.value && entry.value.trim()) &&
    !/[:*]/.test(area.value === "media" ? category.value : entry.value),
);
function add() {
  added.value.push(
    prefix.value +
      (area.value === "media"
        ? "media:category:" + category.value
        : "content:" + collection.value + ":" + entry.value.trim()),
  );
  category.value = entry.value = "";
}
let generation = 0;
async function loadTypes() {
  const id = ++generation;
  types.value = [];
  collection.value = "";
  loadError.value = "";
  try {
    const res = await api.contentTypes.list(
      workspace.value || getActiveWorkspace(),
    );
    if (id === generation) types.value = res.data ?? [];
  } catch (e) {
    if (id === generation) loadError.value = e.message;
  }
}
async function loadEntries() {
  const key = collection.value,
    id = generation;
  if (!key) return;
  try {
    const res = await api.content.list(
      key,
      { limit: 200, sort: "title" },
      workspace.value || getActiveWorkspace(),
    );
    if (key === collection.value && id === generation)
      entries.value = res.data.map((e) => ({
        label: e.title || e.slug || e.id,
        value: e.slug || e.id,
      }));
  } catch (e) {
    entryError.value = e.message;
  }
}
watch(collection, () => {
  entry.value = "";
  entries.value = [];
  entryError.value = "";
});
watch(workspace, loadTypes);
onMounted(async () => {
  loadTypes();
  try {
    spaces.value = (await api.workspaces.list()).data ?? [];
  } catch {
    spaces.value = [];
  }
});
</script>
