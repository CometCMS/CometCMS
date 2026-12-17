<template>
  <div>
    <PageHeader :title="t('connect.title')" :description="t('connect.description')" />

    <TabNavigation
      class="mb-6"
      :items="tabs"
      :model-value="activeTab"
      :aria-label="t('connect.navigation')"
    />

    <template v-if="activeTab === 'access-tokens'">
      <ApiTokensView v-if="auth.can('tokens.read')" embedded />
      <div v-else class="card p-6 text-sm text-slate-500">
        {{ t("connect.tokensUnavailable") }}
      </div>
    </template>

    <ApiQueryBuilder
      v-else-if="activeTab === 'api'"
      :api-base="apiBase"
      :collections="collections"
    />

    <section v-else-if="activeTab === 'mcp'" class="card overflow-hidden">
      <div
        class="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
      >
        <div>
          <div class="flex items-center gap-2">
            <Icon icon="mdi:server-network" class="h-5 w-5 text-theme-600" />
            <h2 class="card-title">
              {{ t("connect.mcpEndpoint") }}
            </h2>
          </div>
          <p class="mt-1 text-sm text-slate-500">{{ t("connect.mcpDescription") }}</p>
          <p class="mt-2 text-xs text-slate-500">{{ t("connect.mcpBuilderPermissions") }}</p>
        </div>
        <button type="button" class="btn-secondary shrink-0" @click="copy(mcpUrl)">
          <Icon icon="mdi:content-copy" class="h-4 w-4" />
          {{ t("connect.copyUrl") }}
        </button>
      </div>

      <div class="bg-slate-50/60 p-5">
        <div class="flex min-h-12 items-center gap-3 rounded-lg bg-ink-950 px-3 py-2 text-ink-100">
          <span class="shrink-0 font-mono text-xs font-semibold text-theme-300">POST</span>
          <code class="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs leading-6">
            {{ mcpUrl }}
          </code>
        </div>
        <div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex flex-wrap gap-2 text-xs text-slate-500">
            <span class="rounded-full bg-white px-2 py-1 ring-1 ring-slate-200">HTTP</span>
            <span class="rounded-full bg-white px-2 py-1 ring-1 ring-slate-200">{{ t("apiBuilder.authBearer") }}</span>
            <span class="rounded-full bg-white px-2 py-1 ring-1 ring-slate-200">{{ activeWorkspace }}</span>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-theme-700 hover:text-theme-800"
            @click="copy(mcpCurlCommand)"
          >
            <Icon icon="mdi:console-line" class="h-4 w-4" />
            {{ t("connect.copyCurl") }}
          </button>
        </div>
      </div>
    </section>

    <template v-else>
      <WebhooksView v-if="auth.can('webhooks.manage')" embedded />
      <div v-else class="card p-6 text-sm text-slate-500">
        {{ t("connect.webhooksUnavailable") }}
      </div>
    </template>
  </div>
</template>

<script setup>
import PageHeader from "../components/PageHeader.vue";
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useRoute } from "vue-router";
import ApiQueryBuilder from "../components/ApiQueryBuilder.vue";
import ApiTokensView from "./ApiTokensView.vue";
import WebhooksView from "./WebhooksView.vue";
import TabNavigation from "../components/TabNavigation.vue";
import { api, getActiveWorkspace } from "../api/index.js";
import { workspacedApiBase, workspacedMcpEndpoint } from "../composables/apiEndpoint.js";
import { useAuthStore } from "../stores/auth.js";
import { useToastStore } from "../stores/toast.js";
import { useI18n } from "../i18n/index.js";

const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const { t } = useI18n();
const activeWorkspace = getActiveWorkspace();
const apiBase = workspacedApiBase();
const mcpUrl = workspacedMcpEndpoint();
const collections = ref([]);
const tabs = computed(() => [
  { value: "api", label: t("connect.api"), icon: "mdi:api", to: "/connect/api" },
  auth.can("tokens.read") && { value: "access-tokens", label: t("connect.accessTokens"), icon: "mdi:key-variant", to: "/connect/access-tokens" },
  auth.can("webhooks.manage") && { value: "webhooks", label: t("connect.webhooks"), icon: "mdi:webhook", to: "/connect/webhooks" },
  { value: "mcp", label: t("connect.mcp"), icon: "mdi:server-network", to: "/connect/mcp" },
].filter(Boolean));
const activeTab = computed(() => tabs.value.find((tab) => tab.value === route.params.tab)?.value ?? "api");
const mcpCurlCommand = computed(
  () =>
    `curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer YOUR_TOKEN_HERE" \\\n+  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \\\n+  "${mcpUrl}"`,
);

watch(activeTab, async (tab) => {
  if (tab !== "api" || collections.value.length > 0) return;

  try {
    const res = await api.contentTypes.list();
    collections.value = (res.data ?? []).filter((type) => type.api_enabled);
  } catch {
    // The API explorer remains useful for manually entered endpoints.
  }
}, { immediate: true });

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(t("connect.copied"));
  } catch {
    toast.error(t("connect.copyFailed"));
  }
}
</script>
