<template>
  <div>
    <LoadingSpinner v-if="loading" />
    <p v-else-if="loadError" class="text-red-700">{{ loadError }}</p>
    <template v-else-if="!mode">
      <PageHeader
        :title="t('app.nav.usersRoles')"
        :description="t('roles.description')"
      >
        <template #actions>
          <button
            type="button"
            class="btn-secondary"
            :disabled="selected.length !== 2"
            @click="compare = !compare"
          >
            {{ label("compare") }} ({{ selected.length }}/2)
          </button>
          <router-link
            v-if="auth.can('roles.create')"
            to="/roles/new"
            class="btn-primary"
            ><Icon icon="mdi:plus" class="h-4 w-4" />{{
              t("roles.new")
            }}</router-link
          >
        </template>
      </PageHeader>
      <UsersRolesTabs active="roles" />
      <div v-if="compare && pair.length === 2" class="card mb-4 p-5">
        <PermissionDiff
          :before="pair[0].permissions"
          :after="pair[1].permissions"
          :left="label('only') + ' ' + pair[0].label"
          :right="label('only') + ' ' + pair[1].label"
        />
      </div>
      <div class="card">
        <div class="flex flex-wrap gap-3 p-4">
          <input
            v-model="query"
            type="search"
            class="form-input min-w-0 flex-1 rounded-lg border-slate-300 text-sm"
            :placeholder="label('find')"
            :aria-label="label('find')"
          />
          <select
            v-model="filter"
            class="form-select rounded-lg border-slate-300 text-sm"
            :aria-label="t('perm.areaLabel')"
          >
            <option value="">{{ t("perm.everything") }}</option>
            <option v-for="(_, key) in areas" :key="key" :value="key">
              {{ label(key) }}
            </option>
          </select>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead
              class="border-y border-slate-200 bg-slate-50 text-xs text-slate-500"
            >
              <tr>
                <th class="p-3">{{ t("app.nav.roles") }}</th>
                <th v-for="key in columns" :key="key" class="p-3">
                  {{ label(key) }}
                </th>
                <th class="p-3">{{ t("app.nav.users") }}</th>
                <th class="p-3 text-right">{{ t("perm.actions") }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <template v-for="role in filtered" :key="role.id">
                <tr class="hover:bg-slate-50">
                  <td class="p-3">
                    <div class="flex items-center gap-3">
                      <input
                        v-model="selected"
                        type="checkbox"
                        :value="role.id"
                        :aria-label="label('compare') + ' ' + role.label"
                        :disabled="
                          selected.length === 2 && !selected.includes(role.id)
                        "
                        class="rounded border-slate-300 text-theme-600"
                        @change="compare = false"
                      />
                      <div>
                        <button
                          type="button"
                          class="flex items-center gap-1 font-semibold text-theme-700"
                          @click="open(role)"
                        >
                          {{ role.label
                          }}<Icon
                            v-if="role.locked"
                            icon="mdi:lock-outline"
                            :title="t('roles.lockedHint')"
                          />
                        </button>
                        <p class="max-w-xs text-xs text-slate-500">
                          {{ role.description || role.id }}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td v-for="key in columns" :key="key" class="p-3">
                    <button
                      class="whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium"
                      :class="tone(role, key)"
                      @click="toggle(role.id)"
                    >
                      {{ label(cells.get(role)[key].level) }}
                      <span
                        v-if="cells.get(role)[key].workspace"
                        class="block font-normal"
                        >{{ cells.get(role)[key].workspace }}</span
                      >
                    </button>
                  </td>
                  <td class="p-3">{{ users ? members(role).length : "—" }}</td>
                  <td class="p-3">
                    <div class="flex justify-end gap-1">
                      <button
                        v-for="item in options(role)"
                        :key="item.title"
                        type="button"
                        class="btn-secondary btn-sm"
                        :aria-label="item.title + ' ' + role.label"
                        :title="item.title"
                        @click="item.run"
                      >
                        <Icon :icon="item.icon" class="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                <tr v-if="expanded === role.id">
                  <td :colspan="columns.length + 3" class="p-4">
                    <p v-if="role.locked" class="mb-3 text-xs text-slate-600">
                      {{ t("roles.lockedHint") }}
                    </p>
                    <div class="mb-4 grid gap-1 text-xs md:grid-cols-2">
                      <p
                        v-for="(item, i) in lines(role.permissions)"
                        :key="i"
                        class="break-words"
                        :class="item.effect === 'deny' ? 'text-red-700' : ''"
                      >
                        {{ describe(item) }}
                      </p>
                    </div>
                    <PermissionInspector
                      :permissions="role.permissions"
                      :users="members(role)"
                    />
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
          <p v-if="!filtered.length" class="p-5 text-sm text-slate-500">
            {{ label("noResults") }}
          </p>
        </div>
      </div>
      <ConfirmModal
        v-model="deleteOpen"
        :title="t('roles.deleteConfirm', { name: target?.label })"
        :confirm-label="t('roles.delete')"
        :loading="busy"
        @confirm="remove"
      />
    </template>
    <template v-else>
      <PageHeader
        :title="editing ? source.label : t('roles.createTitle')"
        :back="{ to: '/roles', label: t('app.nav.roles') }"
      >
        <template #actions>
          <button
            v-if="review"
            class="btn-secondary"
            :disabled="busy"
            @click="review = false"
          >
            {{ t("roles.edit") }}
          </button>
          <router-link v-else to="/roles" class="btn-secondary">{{
            t("common.cancel")
          }}</router-link>
          <button
            class="btn-primary"
            :disabled="busy || !draft.label.trim()"
            @click="review ? save() : startReview()"
          >
            {{
              review
                ? t(editing ? "roles.saveChanges" : "roles.create")
                : label("review")
            }}
          </button>
        </template>
      </PageHeader>
      <p v-if="error" class="mb-3 text-red-700">{{ error }}</p>
      <div v-if="review" class="card space-y-4 p-5">
        <h2 class="card-title">
          {{ draft.label }}<span v-if="draft.id"> · {{ draft.id }}</span>
        </h2>
        <p class="text-sm">{{ draft.description }}</p>
        <p v-if="editing && users" class="text-sm">
          {{ t("access.impact", { count: members(source).length }) }}
        </p>
        <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {{ label("reviewHint") }}
        </p>
        <PermissionDiff
          :before="editing ? source.permissions : []"
          :after="draft.permissions"
        />
      </div>
      <div v-show="!review" class="space-y-4">
        <div class="card grid gap-4 p-5 md:grid-cols-2">
          <label v-if="mode === 'new'" class="md:col-span-2"
            >{{ label("template") }}
            <select
              :value="preset"
              class="form-select mt-1 w-full rounded-lg border-slate-300 text-sm"
              @change="changeTemplate"
            >
              <option v-for="name in templates" :key="name" :value="name">
                {{ label(name) }}
              </option>
            </select>
            <span class="mt-2 block text-xs text-slate-600">{{
              t("access.templateHint", {
                scope: workspace || t("perm.allWorkspaces"),
              })
            }}</span>
          </label>
          <label
            >{{ t("roles.name")
            }}<input
              v-model="draft.label"
              class="form-input mt-1 w-full rounded-lg border-slate-300 text-sm"
              :placeholder="t('roles.namePlaceholder')"
          /></label>
          <label
            >{{ t("roles.roleId")
            }}<input
              v-model="draft.id"
              :disabled="editing"
              class="form-input mt-1 w-full rounded-lg border-slate-300 text-sm disabled:bg-slate-50"
          /></label>
          <label class="md:col-span-2"
            >{{ label("description")
            }}<input
              v-model="draft.description"
              class="form-input mt-1 w-full rounded-lg border-slate-300 text-sm"
          /></label>
        </div>
        <PermissionGrantsEditor
          v-model="draft.permissions"
          v-model:workspace="workspace"
        />
        <PermissionInspector
          :workspace="workspace"
          :permissions="draft.permissions"
          :users="editing ? members(source) : []"
        />
        <div class="flex justify-end">
          <button
            class="btn-primary"
            :disabled="!draft.label.trim()"
            @click="startReview"
          >
            {{ label("review") }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  useRoute,
  useRouter,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
} from "vue-router";
import { Icon } from "@iconify/vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import PageHeader from "../components/PageHeader.vue";
import UsersRolesTabs from "../components/UsersRolesTabs.vue";
import PermissionGrantsEditor from "../components/PermissionGrantsEditor.vue";
import PermissionDiff from "../components/PermissionDiff.vue";
import PermissionInspector from "../components/PermissionInspector.vue";
import ConfirmModal from "../components/ConfirmModal.vue";
import { api, getActiveWorkspace } from "../api/index.js";
import { useAuthStore } from "../stores/auth.js";
import { useToastStore } from "../stores/toast.js";
import { t } from "../i18n/index.js";
import {
  areas,
  describe,
  label,
  lines,
  relevant,
  summary,
  workspaceSummary,
  template,
} from "../composables/roleAccess.js";
const auth = useAuthStore(),
  toast = useToastStore(),
  route = useRoute(),
  router = useRouter();
const loading = ref(true),
  busy = ref(false),
  error = ref(""),
  loadError = ref("");
const roles = ref([]),
  users = ref(null),
  query = ref(""),
  filter = ref(""),
  expanded = ref("");
const selected = ref([]),
  compare = ref(false),
  deleteOpen = ref(false),
  target = ref(null);
const mode = route.params.mode,
  editing = mode === "edit",
  source = ref(null),
  draft = ref(null),
  review = ref(false);
const workspace = ref(getActiveWorkspace());
const preset = ref("blank"),
  templates = [
    "blank",
    "viewer",
    "author",
    "editor",
    "publisher",
    "librarian",
    "designer",
    "admin",
  ];
const columns = ["content", "builder", "media", "site", "administration"];
const members = (role) => users.value?.filter((u) => u.role === role.id) ?? [];
const pair = computed(() =>
  roles.value.filter((r) => selected.value.includes(r.id)),
);
const filtered = computed(() =>
  roles.value.filter(
    (r) =>
      [r.label, r.id, r.description]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()) &&
      (!filter.value ||
        areas[filter.value].some((d) =>
          r.permissions.some((g) => relevant(g, d)),
        )),
  ),
);
function level(role, key) {
  if (key !== "administration") return summary(role.permissions, key);
  const levels = [
    "schema",
    "users",
    "roles",
    "tokens",
    "workspaces",
    "webhooks",
    "backups",
    "updates",
  ].map((d) => summary(role.permissions, d));
  return levels.every((l) => l === "full")
    ? "full"
    : levels.every((l) => l === "none")
      ? "none"
      : "limited";
}
const cells = computed(
  () =>
    new Map(
      roles.value.map((role) => [
        role,
        Object.fromEntries(
          columns.map((key) => [
            key,
            workspaceSummary(role.permissions, key) ?? {
              level: level(role, key),
            },
          ]),
        ),
      ]),
    ),
);
function tone(role, key) {
  const value = cells.value.get(role)[key].level;
  return value === "none"
    ? "text-slate-400"
    : value === "full"
      ? "bg-theme-50 text-theme-800"
      : value === "custom"
        ? "bg-amber-50 text-amber-800"
        : "bg-slate-100 text-slate-700";
}
function toggle(id) {
  expanded.value = expanded.value === id ? "" : id;
}
function open(role) {
  if (role.locked || !auth.can("roles.update")) toggle(role.id);
  else router.push("/roles/edit/" + role.id);
}
function options(role) {
  return [
    {
      title: label("details"),
      icon: "mdi:shield-search",
      run: () => toggle(role.id),
    },
    !role.locked &&
      auth.can("roles.update") && {
        title: t("roles.edit"),
        icon: "mdi:pencil-outline",
        run: () => open(role),
      },
    auth.can("roles.create") && {
      title: t("roles.duplicate"),
      icon: "mdi:content-copy",
      run: () => router.push("/roles/copy/" + role.id),
    },
    !role.locked &&
      auth.can("roles.delete") && {
        title: t("roles.delete"),
        icon: "mdi:trash-can-outline",
        run: () => {
          target.value = role;
          deleteOpen.value = true;
        },
      },
  ].filter(Boolean);
}
let initial = "";
function isDirty() {
  return !!initial && JSON.stringify(draft.value) !== initial;
}
function leave() {
  return !busy.value && (!isDirty() || window.confirm(label("discard")));
}
// Links that leave the admin, such as the website preview, bypass the router.
function onBeforeUnload(event) {
  if (!busy.value && !isDirty()) return;
  event.preventDefault();
  event.returnValue = "";
}
onBeforeRouteLeave(leave);
onBeforeRouteUpdate(leave);
onMounted(() => window.addEventListener("beforeunload", onBeforeUnload));
onBeforeUnmount(() => window.removeEventListener("beforeunload", onBeforeUnload));
onMounted(async () => {
  try {
    roles.value = (await api.roles.list()).data;
    if (auth.can("users.read"))
      users.value = await api.users
        .list()
        .then((r) => r.data)
        .catch(() => null);
    if (mode) {
      const role = roles.value.find((r) => r.id === route.params.id);
      if (
        (mode !== "new" && !role) ||
        (editing
          ? role.locked || !auth.can("roles.update")
          : !auth.can("roles.create"))
      ) {
        await router.replace("/roles");
        return;
      }
      source.value = role;
      draft.value = {
        id: role ? role.id + (editing ? "" : "-copy") : "",
        label: role
          ? role.label + (editing ? "" : " (" + t("roles.duplicate") + ")")
          : "",
        description: role?.description ?? "",
        permissions: JSON.parse(JSON.stringify(role?.permissions ?? [])),
      };
      initial = JSON.stringify(draft.value);
    }
  } catch (e) {
    loadError.value = e.message;
  } finally {
    loading.value = false;
  }
});
function changeTemplate(event) {
  const name = event.target.value;
  if (draft.value.permissions.length && !window.confirm(label("replace"))) {
    event.target.value = preset.value;
    return;
  }
  preset.value = name;
  draft.value.permissions = template(name, workspace.value);
  if (
    !draft.value.label ||
    templates.some((k) => label(k) === draft.value.label)
  )
    draft.value.label = name === "blank" ? "" : label(name);
}
function startReview() {
  review.value = true;
  window.scrollTo(0, 0);
}
async function save() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    if (editing) await api.roles.update(source.value.id, draft.value);
    else await api.roles.create(draft.value);
    initial = "";
    toast.success(t(editing ? "roles.updated" : "roles.created"));
    if (editing && auth.user?.role === source.value.id)
      await auth.refresh().catch((e) => toast.error(e.message));
    busy.value = false;
    await router.replace("/roles");
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function remove() {
  busy.value = true;
  try {
    await api.roles.delete(target.value.id);
    roles.value = roles.value.filter((r) => r.id !== target.value.id);
    selected.value = selected.value.filter((id) => id !== target.value.id);
    deleteOpen.value = false;
    toast.success(t("roles.deleted"));
  } catch (e) {
    toast.error(e.message);
  } finally {
    busy.value = false;
  }
}
</script>
