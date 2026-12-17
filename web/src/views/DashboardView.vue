<template>
  <div>
    <PageHeader :title="greeting" :description="t('dashboard.subtitle', { workspace: workspaceLabel })">
      <template v-if="websiteStatus?.enabled" #actions>
        <a :href="websiteStatus.site_url + '/'" target="_blank" rel="noopener" class="btn-secondary">
          {{ t("site.openWebsite") }} <Icon icon="mdi:open-in-new" class="h-4 w-4" />
        </a>
      </template>
    </PageHeader>

    <LoadingSpinner v-if="loading" />

    <template v-else>
      <!-- First-run guidance until the install has a content type and an entry -->
      <section v-if="showGettingStarted" class="card mb-6 p-5" aria-labelledby="getting-started-title">
        <h2 id="getting-started-title" class="card-title">
          {{ t("dashboard.start.title") }}
        </h2>
        <p class="card-description">{{ t("dashboard.start.body") }}</p>
        <ol class="mt-4 grid gap-3 md:grid-cols-3">
          <li v-for="(step, index) in gettingStartedSteps" :key="step.key">
            <component
              :is="step.to ? 'router-link' : 'div'"
              :to="step.to"
              class="flex h-full items-start gap-3 rounded-lg border p-4 transition"
              :class="step.done
                ? 'border-emerald-200 bg-emerald-50/60'
                : step.to
                  ? 'border-slate-200 hover:border-theme-300 hover:bg-theme-50/40'
                  : 'border-slate-200 opacity-70'"
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                :class="step.done ? 'bg-emerald-500 text-white' : 'bg-theme-600 text-white'"
                aria-hidden="true"
              >
                <Icon v-if="step.done" icon="mdi:check" class="h-4 w-4" />
                <template v-else>{{ index + 1 }}</template>
              </span>
              <span class="min-w-0">
                <span class="block text-sm font-medium text-slate-900">
                  {{ step.title }}
                  <span v-if="step.done" class="sr-only">({{ t("dashboard.start.done") }})</span>
                </span>
                <span class="mt-0.5 block text-xs text-slate-500">{{ step.body }}</span>
              </span>
            </component>
          </li>
        </ol>
      </section>

      <div v-if="quickActions.length" class="mb-5 flex flex-wrap gap-2" role="group" :aria-label="t('dashboard.quickActions')">
        <router-link v-for="(action, index) in quickActions" :key="action.key" :to="action.to"
          :class="index === 0 ? 'btn-primary' : 'btn-secondary'">
          <Icon :icon="action.icon" class="h-4 w-4" />
          {{ action.label }}
        </router-link>
      </div>

      <div class="mb-5 grid grid-cols-2 gap-3" :class="{ 'md:grid-cols-3': unreadTypes.length || (updateAvailable && auth.can('updates.check')) }">
        <router-link v-for="item in unreadTypes" :key="item.name" :to="`/content/${item.name}`" class="card p-4 hover:border-theme-400">
          <p class="text-sm font-medium text-slate-600">{{ collectionLabel(item, t) }}</p>
          <p class="mt-1 font-semibold text-theme-700">{{ t("app.nav.unread", { count: unread[item.name] }) }}</p>
        </router-link>
        <div class="card flex items-center gap-3 p-4">
          <Icon icon="mdi:file-edit-outline" class="h-6 w-6 shrink-0 text-theme-600" />
          <div><p class="text-sm text-slate-600">{{ t("dashboard.drafts") }}</p><strong class="text-xl">{{ stats.drafts ?? 0 }}</strong></div>
        </div>
        <router-link v-if="updateAvailable && auth.can('updates.check')" to="/update" class="card flex items-center gap-3 p-4 text-sm font-medium hover:border-theme-400">
          <Icon icon="mdi:update" class="h-6 w-6 shrink-0 text-theme-600" />{{ t("updates.newAvailable") }}
        </router-link>
        <div class="card flex items-center gap-3 p-4">
          <Icon icon="mdi:file-document-outline" class="h-6 w-6 shrink-0 text-theme-600" />
          <div><p class="text-sm text-slate-600">{{ t("dashboard.stats.totalEntries") }}</p><strong class="text-xl">{{ stats.entries }}</strong></div>
        </div>
      </div>

      <div class="mb-5 grid items-start gap-4 lg:grid-cols-2">
        <section v-if="stats.recent?.length" class="card min-w-0">
          <h2 class="card-title px-5 pt-5 pb-3">{{ t("dashboard.recent") }}</h2>
          <router-link v-for="entry in stats.recent" :key="entry.collection + '/' + entry.id"
            :to="`/content/${entry.collection}/${entry.id}`" class="flex items-center gap-3 border-t border-slate-100 px-5 py-3 hover:bg-slate-50">
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-slate-900">{{ entry.title || entry.id }}</p>
              <p class="truncate text-xs text-slate-500">{{ typeLabel(entry.collection) }} · {{ new Date(entry.updated_at).toLocaleString() }}</p>
            </div>
            <span class="text-xs text-slate-600">{{ t(`status.${entry.status}`) }}</span>
          </router-link>
        </section>

        <div v-if="websiteStatus && (websiteStatus.enabled || websiteStatus.can_manage || websiteStatus.can_edit_layouts)" class="min-w-0 space-y-3">
          <section class="card space-y-4 p-5">
            <div class="flex items-center justify-between gap-3">
              <h2 class="card-title">{{ t("app.nav.websiteGroup") }}</h2>
              <span class="badge bg-slate-100 text-slate-700">{{ t(!websiteStatus.enabled ? 'site.status.off' : websiteStatus.maintenance ? 'site.status.maintenance' : 'site.status.live') }}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              <router-link v-if="websiteStatus.homepage_content" :to="websiteStatus.homepage_content" class="btn-secondary">{{ t("dashboard.homepage") }}</router-link>
              <router-link v-if="websiteStatus.can_manage" to="/website/general" class="btn-secondary">{{ t("website.title") }}</router-link>
              <a v-if="websiteStatus.enabled && !websiteStatus.homepage_content && !websiteStatus.can_manage" :href="websiteStatus.site_url + '/'" class="btn-secondary" target="_blank" rel="noopener">{{ t("site.openWebsite") }}</a>
            </div>
          </section>
          <DashboardSiteWidget :status="websiteStatus" />
        </div>
      </div>
      <ActivityFeed v-if="auth.can('activity.read')" />
    </template>
  </div>
</template>

<script setup>
import LoadingSpinner from "../components/LoadingSpinner.vue";
import ActivityFeed from "../components/ActivityFeed.vue";
import DashboardSiteWidget from "../components/DashboardSiteWidget.vue";
import PageHeader from "../components/PageHeader.vue";
import { useAuthStore } from "../stores/auth.js";
import { computed, inject, onBeforeUnmount, onMounted, ref } from "vue";
import { Icon } from "@iconify/vue";
import { api, getActiveWorkspace } from "../api/index.js";
import { useI18n } from "../i18n/index.js";
import { usePermissions } from "../composables/usePermissions.js";
import { updateAvailable } from "../composables/navigationBadges.js";
import { collectionLabel, newEntryLabel } from "../composables/collectionLabel.js";
import { useNavigation } from "../composables/useNavigation.js";

const loading = ref(true);
const stats = ref({ collections: 0, entries: 0, content_types: 0 });
const unread = inject("unreadSubmissions", ref({}));
const websiteStatus = ref(null);
const { t } = useI18n();
const { canSchema, canAnyMedia } = usePermissions();
const { contentTypes } = useNavigation();
const unreadTypes = computed(() => contentTypes.value.filter(type => unread.value[type.name] > 0));
function typeLabel(name) {
  const type = contentTypes.value.find(item => item.name === name);
  return type ? collectionLabel(type, t) : name;
}
const auth = useAuthStore();
const workspaceLabel = ref(getActiveWorkspace());

const greeting = computed(() => {
  const hour = new Date().getHours();
  const key = hour < 12 ? "dashboard.greetingMorning" : hour < 18 ? "dashboard.greetingAfternoon" : "dashboard.greetingEvening";
  return t(key, { name: auth.user?.display_name || auth.user?.username || "" });
});

const quickActions = computed(() => {
  const actions = contentTypes.value
    .filter((type) => auth.can("content.create", `content:${type.name}:*`))
    .slice(0, 4)
    .map((type) => ({
      key: `type:${type.name}`,
      label: newEntryLabel(type, t),
      icon: "mdi:plus",
      to: `/content/${type.name}/new`,
    }));
  if (canAnyMedia("media.upload")) actions.push({ key: "media", label: t("dashboard.uploadMedia"), icon: "mdi:upload-outline", to: "/media" });
  if (!contentTypes.value.length && canSchema("schema.create")) {
    actions.push({ key: "type", label: t("app.search.newContentType"), icon: "mdi:shape-plus-outline", to: "/content-types/new" });
  }
  return actions;
});

const showGettingStarted = computed(
  () =>
    canSchema("schema.create") &&
    (stats.value.content_types === 0 || stats.value.entries === 0),
);
const gettingStartedSteps = computed(() => {
  const firstType = contentTypes.value[0];
  return [
    {
      key: "type",
      title: t("dashboard.start.typeTitle"),
      body: t("dashboard.start.typeBody"),
      done: stats.value.content_types > 0,
      to: stats.value.content_types > 0 ? "/content-types" : "/content-types/new",
    },
    {
      key: "entry",
      title: t("dashboard.start.entryTitle"),
      body: t("dashboard.start.entryBody"),
      done: stats.value.entries > 0,
      to: firstType ? `/content/${firstType.name}` : null,
    },
    {
      key: "design",
      title: t("dashboard.start.connectTitle"),
      body: t("dashboard.start.connectBody"),
      done: false,
      to: auth.can("site.manage") ? "/website/general" : null,
    },
  ];
});

let loadGeneration = 0;
async function loadDashboard() {
  const generation = ++loadGeneration;
  const workspace = getActiveWorkspace();
  const current = () => generation === loadGeneration && workspace === getActiveWorkspace();
  loading.value = true;
  stats.value = { entries: 0, content_types: 0 };
  websiteStatus.value = null;
  try {
    const [dashboard, website, workspaces] = await Promise.allSettled([
      api.dashboard(),
      api.site.status(),
      auth.can("workspaces.read") ? api.workspaces.list() : Promise.resolve({ data: [] }),
    ]);
    if (!current()) return;
    if (dashboard.status === "fulfilled") stats.value = dashboard.value.data;
    if (website.status === "fulfilled") websiteStatus.value = website.value.data;
    workspaceLabel.value =
      (workspaces.status === "fulfilled"
        ? (workspaces.value.data ?? []).find((w) => w.slug === workspace)?.label
        : null) ?? workspace;
  } finally {
    if (current()) loading.value = false;
  }
}

onMounted(() => {
  loadDashboard();
  window.addEventListener("cometcms:workspace-changed", loadDashboard);
});

onBeforeUnmount(() => {
  loadGeneration += 1;
  window.removeEventListener("cometcms:workspace-changed", loadDashboard);
});
</script>
