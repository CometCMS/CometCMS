<template>
  <section class="card overflow-hidden">
    <div
      class="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
    >
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="card-title">
            {{ t("apiBuilder.title") }}
          </h2>
        </div>
        <p class="mt-1 text-sm text-slate-500">
          {{ t("apiBuilder.subtitle") }}
        </p>
      </div>
      <button
        type="button"
        class="btn-secondary shrink-0 px-3 py-1.5 text-sm"
        @click="resetBuilder"
      >
        <Icon icon="mdi:refresh" class="h-4 w-4" />
        {{ t("apiBuilder.reset") }}
      </button>
    </div>

    <div class="border-t border-slate-100 bg-slate-50/60 p-5">
      <div class="mb-2 flex items-center justify-between gap-3">
        <h3 class="text-sm font-semibold text-slate-900">{{ t("apiBuilder.endpoint") }}</h3>
        <button
          type="button"
          class="btn-secondary px-3 py-1.5 text-sm"
          @click="copy(endpointUrl)"
        >
          <Icon icon="mdi:content-copy" class="h-4 w-4" />
          {{ t("apiBuilder.copyUrl") }}
        </button>
      </div>

      <div
        class="flex min-h-12 items-center gap-3 rounded-lg bg-ink-950 px-3 py-2 text-sm text-ink-100"
      >
        <span class="shrink-0 font-mono text-xs font-semibold text-theme-300"
          >GET</span
        >
        <code
          class="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs leading-6"
          >{{ endpointUrl }}</code
        >
      </div>

      <div
        class="mt-3 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"
      >
        <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span
            >Method:
            <span
              class="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200"
              >GET</span
            ></span
          >
          <span
            >Format:
            <span
              class="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200"
              >JSON</span
            ></span
          >
          <span v-if="authMode === 'bearer'"
            >Auth:
            <span
              class="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200"
              >Bearer</span
            ></span
          >
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-theme-700 hover:text-theme-800"
          @click="copy(curlCommand)"
        >
          <Icon icon="mdi:console-line" class="h-4 w-4" />
          {{ t("apiBuilder.copyCurl") }}
        </button>
      </div>
    </div>

    <div>
      <div class="grid gap-0 lg:grid-cols-3">
        <div class="border-b border-slate-100 p-5 lg:border-r">
          <div class="mb-4 flex items-start gap-3">
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-theme-600 text-xs font-bold text-white"
              >1</span
            >
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                {{ t("apiBuilder.step1") }}
              </h3>
              <p class="text-sm text-slate-500">
                {{ t("apiBuilder.step1Body") }}
              </p>
            </div>
          </div>

          <div class="grid gap-3">
            <div
              v-for="resource in resources"
              :key="resource.value"
              class="space-y-2"
            >
              <button
                type="button"
                class="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition"
                :class="
                  selectedResource === resource.value
                    ? 'border-theme-500 bg-theme-50/60 ring-1 ring-theme-500'
                    : 'border-slate-200 bg-white hover:border-theme-200 hover:bg-slate-50'
                "
                @click="selectResource(resource.value)"
              >
                <span class="flex min-w-0 items-start gap-3">
                  <Icon
                    :icon="resource.icon"
                    class="mt-0.5 h-5 w-5 shrink-0"
                    :class="
                      selectedResource === resource.value
                        ? 'text-theme-600'
                        : 'text-slate-500'
                    "
                  />
                  <span>
                    <span
                      class="block text-sm font-semibold"
                      :class="
                        selectedResource === resource.value
                          ? 'text-theme-800'
                          : 'text-slate-800'
                      "
                      >{{ t(`apiBuilder.resource.${resource.value}`) }}</span
                    >
                    <span class="mt-0.5 block text-sm text-slate-500">{{ t(`apiBuilder.resource.${resource.value}.description`) }}</span>
                    <span
                      v-if="
                        resource.value === 'content' && selectedCollectionLabel
                      "
                      class="mt-1 block text-xs font-semibold text-theme-700"
                    >
                      Selected: {{ selectedCollectionLabel }}
                    </span>
                  </span>
                </span>
                <Icon
                  v-if="resource.value === 'content'"
                  :icon="
                    isCollectionsExpanded && selectedResource === 'content'
                      ? 'mdi:chevron-up'
                      : 'mdi:chevron-down'
                  "
                  class="mt-0.5 h-5 w-5 shrink-0"
                  :class="
                    selectedResource === resource.value
                      ? 'text-theme-600'
                      : 'text-slate-500'
                  "
                />
              </button>

              <div
                v-if="
                  resource.value === 'content' &&
                  selectedResource === 'content' &&
                  isCollectionsExpanded
                "
                class="rounded-lg border border-slate-200 bg-white p-2"
              >
                <p
                  v-if="collections.length > 0"
                  class="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  {{ t("apiBuilder.collections") }}
                </p>
                <p
                  v-if="collections.length === 0"
                  class="px-2 pb-1 text-sm text-slate-500"
                >
                  {{ t("apiBuilder.noTypes") }}
                </p>
                <template v-else>
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="collection in collections"
                      :key="collection.name"
                      type="button"
                      class="rounded-md border px-3 py-1.5 text-sm transition"
                      :class="collectionButtonClass(collection)"
                      @click="selectCollection(collection.name)"
                    >
                      {{ collection.label || collection.name }}
                    </button>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>

        <div class="border-b border-slate-100 p-5 lg:col-span-2">
          <div class="mb-4 flex items-start gap-3">
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-theme-600 text-xs font-bold text-white"
              >2</span
            >
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                {{ t("apiBuilder.step2") }}
              </h3>
              <p class="text-sm text-slate-500">
                {{ t("apiBuilder.step2Body") }}
              </p>
            </div>
          </div>

          <div v-if="selectedResource === 'content'" class="space-y-4">
            <div>
              <div id="api-fetch-mode-label" class="form-label">{{ t("apiBuilder.fetchMode") }}</div>
              <div
                role="group"
                aria-labelledby="api-fetch-mode-label"
                class="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-1"
              >
                <button
                  type="button"
                  class="rounded-md px-3 py-2 text-sm font-medium transition"
                  :class="
                    contentMode === 'list'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  "
                  @click="contentMode = 'list'"
                >
                  {{ t("apiBuilder.modeList") }}
                </button>
                <button
                  type="button"
                  class="rounded-md px-3 py-2 text-sm font-medium transition"
                  :class="
                    contentMode === 'single'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  "
                  @click="contentMode = 'single'"
                >
                  {{ t("apiBuilder.modeEntry") }}
                </button>
              </div>
            </div>

            <div v-if="contentMode === 'single'">
              <label class="form-label">{{ t("apiBuilder.identifier") }}</label>
              <SearchableSelect
                v-model="identifier"
                :options="entryOptions"
                :loading="entriesLoading"
                :allow-free-input="true"
                :clearable="false"
                placeholder="my-entry-slug"
                :aria-label="t('apiBuilder.identifier')"
                @open="loadEntriesIfNeeded"
                @search="onEntrySearch"
              />
              <p v-if="entriesError" class="mt-1 text-xs text-red-600">
                {{ entriesError }}
              </p>
            </div>

            <template v-if="contentMode === 'list'">
              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label for="api-content-limit" class="form-label">{{ t("apiBuilder.limit") }}</label>
                  <input
                    id="api-content-limit"
                    v-model.trim="limit"
                    type="number"
                    min="1"
                    placeholder="20"
                    class="form-input w-full rounded-lg border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label for="api-content-offset" class="form-label">{{ t("apiBuilder.offset") }}</label>
                  <input
                    id="api-content-offset"
                    v-model.trim="offset"
                    type="number"
                    min="0"
                    placeholder="0"
                    class="form-input w-full rounded-lg border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label for="api-content-search" class="form-label">{{ t("apiBuilder.search") }}</label>
                  <input
                    id="api-content-search"
                    v-model.trim="search"
                    type="text"
                    placeholder="home page"
                    class="form-input w-full rounded-lg border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label for="api-content-sort" class="form-label">{{ t("apiBuilder.sort") }}</label>
                  <select
                    id="api-content-sort"
                    v-model="sort"
                    class="form-select w-full rounded-lg border-slate-300 text-sm"
                  >
                    <option value="-created_at">{{ t("apiBuilder.sortNewest") }}</option>
                    <option value="created_at">{{ t("apiBuilder.sortOldest") }}</option>
                    <option value="title">{{ t("apiBuilder.sortTitle") }}</option>
                    <option value="-updated_at">{{ t("apiBuilder.sortUpdated") }}</option>
                    <option value="-published_at">{{ t("apiBuilder.sortPublished") }}</option>
                  </select>
                </div>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <div>
                  <label for="api-filter-field" class="form-label">{{ t("apiBuilder.filterField") }}</label>
                  <select
                    id="api-filter-field"
                    v-model="filterField"
                    class="form-select w-full rounded-lg border-slate-300 text-sm"
                  >
                    <option value="">{{ t("apiBuilder.noFilter") }}</option>
                    <optgroup :label="t('apiBuilder.systemFields')">
                      <option
                        v-for="field in systemFilterFields"
                        :key="field.key"
                        :value="field.key"
                      >
                        {{ field.label }}
                      </option>
                    </optgroup>
                    <optgroup
                      v-if="contentFilterFields.length > 0"
                      :label="t('apiBuilder.customFields')"
                    >
                      <option
                        v-for="field in contentFilterFields"
                        :key="field.key"
                        :value="field.key"
                      >
                        {{ field.label }}
                      </option>
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label for="api-filter-operator" class="form-label">{{ t("apiBuilder.operator") }}</label>
                  <select
                    id="api-filter-operator"
                    v-model="filterOperator"
                    class="form-select w-full rounded-lg border-slate-300 text-sm"
                    :disabled="!filterField"
                  >
                    <option
                      v-for="operator in filterOperators"
                      :key="operator.value"
                      :value="operator.value"
                    >
                      {{ operator.label }}
                    </option>
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label">{{ t("apiBuilder.value") }}</label>
                  <FieldValueInput
                    v-if="selectedFilterField"
                    v-model="filterValue"
                    :field="selectedFilterValueField"
                    :multiple="filterUsesMultiple"
                    input-class="w-full"
                    :placeholder="filterPlaceholder"
                    :aria-label="t('apiBuilder.filterValue')"
                  />
                  <input
                    v-else
                    :aria-label="t('apiBuilder.filterValue')"
                    type="text"
                    disabled
                    :placeholder="t('apiBuilder.chooseFieldFirst')"
                    class="form-input w-full rounded-lg border-slate-300 text-sm"
                  />
                </div>
              </div>
            </template>

            <div
              v-if="relationFields.length > 0"
              class="grid gap-3 sm:grid-cols-2"
            >
              <div>
                <label for="api-include" class="form-label">{{ t("apiBuilder.include") }}</label>
                <select
                  id="api-include"
                  v-model="include"
                  class="form-select w-full rounded-lg border-slate-300 text-sm"
                >
                  <option value="">{{ t("apiBuilder.includeNone") }}</option>
                  <option
                    v-for="field in relationFields"
                    :key="field"
                    :value="field"
                  >
                    {{ field }}
                  </option>
                  <option value="__custom">{{ t("apiBuilder.includeCustom") }}</option>
                </select>
              </div>
              <div>
                <label for="api-custom-include" class="form-label">{{ t("apiBuilder.customInclude") }}</label>
                <input
                  id="api-custom-include"
                  v-model.trim="customInclude"
                  type="text"
                  placeholder="author,categories"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                  :disabled="include !== '__custom'"
                />
              </div>
            </div>

            <div v-if="collectionLocales.length > 0">
              <label for="api-locale" class="form-label">{{ t("apiBuilder.locale") }}</label>
              <select
                id="api-locale"
                v-model="locale"
                class="form-select w-full rounded-lg border-slate-300 text-sm"
              >
                <option value="">{{ t("apiBuilder.localeDefault") }}</option>
                <option
                  v-for="loc in collectionLocales"
                  :key="loc"
                  :value="loc"
                >
                  {{ loc }}
                </option>
              </select>
            </div>
          </div>

          <div
            v-else-if="selectedResource === 'content-types'"
            class="space-y-4"
          >
            <div>
              <label for="api-schema-mode" class="form-label">{{ t("apiBuilder.schema") }}</label>
              <select
                id="api-schema-mode"
                v-model="typeMode"
                class="form-select w-full rounded-lg border-slate-300 text-sm"
              >
                <option value="all">{{ t("apiBuilder.schemaAll") }}</option>
                <option value="single">{{ t("apiBuilder.schemaOne") }}</option>
              </select>
            </div>

            <div v-if="typeMode === 'single'">
              <label for="api-content-type" class="form-label">{{ t("apiBuilder.contentType") }}</label>
              <select
                id="api-content-type"
                v-model="selectedCollection"
                class="form-select w-full rounded-lg border-slate-300 text-sm"
                :disabled="collections.length === 0"
              >
                <option v-if="collections.length === 0" value="">
                  {{ t("apiBuilder.noTypes") }}
                </option>
                <option
                  v-for="collection in collections"
                  :key="collection.name"
                  :value="collection.name"
                >
                  {{ collection.label || collection.name }}
                </option>
              </select>
            </div>
          </div>

          <div v-else-if="selectedResource === 'media'" class="space-y-4">
            <div class="grid gap-3 sm:grid-cols-2">
              <div>
                <label for="api-media-limit" class="form-label">{{ t("apiBuilder.limit") }}</label>
                <input
                  id="api-media-limit"
                  v-model.trim="limit"
                  type="number"
                  min="1"
                  placeholder="20"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                />
              </div>
              <div>
                <label for="api-media-offset" class="form-label">{{ t("apiBuilder.offset") }}</label>
                <input
                  id="api-media-offset"
                  v-model.trim="offset"
                  type="number"
                  min="0"
                  placeholder="0"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                />
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div>
                <label for="api-media-search" class="form-label">{{ t("apiBuilder.searchFilename") }}</label>
                <input
                  id="api-media-search"
                  v-model.trim="search"
                  type="text"
                  placeholder="hero"
                  class="form-input w-full rounded-lg border-slate-300 text-sm"
                />
              </div>
              <div>
                <label for="api-media-category" class="form-label">{{ t("apiBuilder.category") }}</label>
                <select
                  id="api-media-category"
                  v-model="mediaCategory"
                  class="form-select w-full rounded-lg border-slate-300 text-sm"
                  :disabled="mediaCategoriesLoading"
                >
                  <option value="">{{ mediaCategoryDefaultLabel }}</option>
                  <option
                    v-for="category in mediaCategoryOptions"
                    :key="category.path"
                    :value="category.path"
                  >
                    {{ category.optionLabel }}
                  </option>
                </select>
                <p
                  v-if="mediaCategoriesError"
                  class="mt-1 text-xs text-red-600"
                >
                  {{ mediaCategoriesError }}
                </p>
              </div>
            </div>
          </div>

          <div
            v-else
            class="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500"
          >
            {{ t("apiBuilder.selectResourceFirst") }}
          </div>
        </div>

        <div class="border-b border-slate-100 p-5 lg:col-span-3">
          <div class="mb-4 flex items-start gap-3">
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-theme-600 text-xs font-bold text-white"
              >3</span
            >
            <div>
              <h3 class="text-sm font-semibold text-slate-900">
                {{ t("apiBuilder.step3") }}
              </h3>
              <p class="text-sm text-slate-500">
                {{ t("apiBuilder.step3Body") }}
              </p>
            </div>
          </div>

          <div class="grid gap-4 lg:grid-cols-3">
            <div>
              <label for="api-auth-mode" class="form-label">{{ t("apiBuilder.header") }}</label>
              <select
                id="api-auth-mode"
                v-model="authMode"
                class="form-select w-full rounded-lg border-slate-300 text-sm"
              >
                <option value="none">{{ t("apiBuilder.authNone") }}</option>
                <option value="bearer">{{ t("apiBuilder.authBearer") }}</option>
              </select>
            </div>

            <div v-if="authMode === 'bearer'">
              <label for="api-bearer-token" class="form-label">{{ t("apiBuilder.token") }}</label>
              <div class="relative">
                <input
                  id="api-bearer-token"
                  v-model.trim="token"
                  :type="showToken ? 'text' : 'password'"
                  placeholder="ctcms_..."
                  class="form-input w-full rounded-lg border-slate-300 pr-10 text-sm"
                />
                <button
                  type="button"
                  :aria-label="showToken ? 'Hide token' : 'Show token'"
                  class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-700"
                  @click="showToken = !showToken"
                >
                  <Icon
                    :icon="
                      showToken ? 'mdi:eye-off-outline' : 'mdi:eye-outline'
                    "
                    class="h-4 w-4"
                  />
                </button>
              </div>
            </div>

            <div
              class="rounded-lg border p-3 text-sm"
              :class="
                authMode === 'bearer'
                  ? 'border-green-200 bg-green-50 text-green-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              "
            >
              <div class="flex gap-2">
                <Icon
                  :icon="
                    authMode === 'bearer'
                      ? 'mdi:check'
                      : 'mdi:information-outline'
                  "
                  class="mt-0.5 h-4 w-4 shrink-0"
                />
                <p>{{ authStatus }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { api } from "../api/index.js";
import { useToastStore } from "../stores/toast.js";
import FieldValueInput from "./FieldValueInput.vue";
import SearchableSelect from "./SearchableSelect.vue";
import {
  apiQueryResources as resources,
  buildEndpointPath,
  buildQueryItems,
  encodeQueryKey,
  fieldKind,
  fieldLabel,
  operatorsForField,
} from "../composables/apiQueryBuilderUtils.js";
import { categoryTreeOptions } from "../composables/mediaUtils.js";
import { useI18n } from "../i18n/index.js";

const { t } = useI18n();

const props = defineProps({
  apiBase: {
    type: String,
    required: true,
  },
  collections: {
    type: Array,
    default: () => [],
  },
});

const toast = useToastStore();

const selectedResource = ref("");
const selectedCollection = ref("");
const isCollectionsExpanded = ref(false);
const contentMode = ref("list");
const typeMode = ref("all");
const identifier = ref("");
const limit = ref("20");
const offset = ref("0");
const search = ref("");
const sort = ref("-created_at");
const filterField = ref("");
const filterOperator = ref("eq");
const filterValue = ref("");
const include = ref("");
const customInclude = ref("");
const locale = ref("");
const mediaCategory = ref("");
const mediaCategories = ref([]);
const mediaCategoriesLoading = ref(false);
const mediaCategoriesLoaded = ref(false);
const mediaCategoriesError = ref("");
const authMode = ref("none");
const token = ref("");
const showToken = ref(false);

const entries = ref([]);
const entriesLoading = ref(false);
const entriesError = ref("");
let entriesLoaded = false;

const activeCollection = computed(
  () =>
    props.collections.find(
      (collection) => collection.name === selectedCollection.value,
    ) ?? null,
);
const collectionLocales = computed(() =>
  Array.isArray(activeCollection.value?.locales)
    ? activeCollection.value.locales
    : [],
);
const collectionName = computed(() => selectedCollection.value || "");
const selectedCollectionLabel = computed(
  () => activeCollection.value?.label || activeCollection.value?.name || "",
);
const relationFields = computed(() => {
  const fields = activeCollection.value?.fields ?? {};
  return Object.entries(fields)
    .filter(([, config]) => config?.type === "relation")
    .map(([name]) => name);
});
const systemFilterFields = computed(() => [
  { key: "id", label: t("apiBuilder.field.id"), kind: "text" },
  { key: "slug", label: "Slug", kind: "text" },
  { key: "status", label: t("apiBuilder.field.status"), kind: "status" },
  { key: "title", label: t("apiBuilder.field.title"), kind: "text" },
  { key: "published_at", label: t("apiBuilder.field.publishedAt"), kind: "datetime" },
  { key: "created_at", label: t("apiBuilder.field.createdAt"), kind: "datetime" },
  { key: "updated_at", label: t("apiBuilder.field.updatedAt"), kind: "datetime" },
  { key: "author_id", label: t("apiBuilder.field.authorId"), kind: "text" },
  { key: "updated_by", label: t("apiBuilder.field.updatedBy"), kind: "text" },
]);
const contentFilterFields = computed(() => {
  const fields = activeCollection.value?.fields ?? {};
  return Object.entries(fields).map(([key, config]) => ({
    key,
    label: fieldLabel(key, config),
    kind: fieldKind(config?.type),
    config: config ?? {},
  }));
});
const filterFields = computed(() => [
  ...systemFilterFields.value,
  ...contentFilterFields.value,
]);
const selectedFilterField = computed(
  () =>
    filterFields.value.find((field) => field.key === filterField.value) ?? null,
);
const filterOperators = computed(() =>
  operatorsForField(selectedFilterField.value),
);
const filterUsesMultiple = computed(() => filterOperator.value === "in");
const selectedFilterValueField = computed(() => {
  if (!selectedFilterField.value) return null;

  return {
    ...selectedFilterField.value,
    config: {
      ...(selectedFilterField.value.config ?? {}),
      multiple: filterUsesMultiple.value,
    },
  };
});
const filterPlaceholder = computed(() =>
  filterOperator.value === "in" ? "value-1,value-2" : t("apiBuilder.value"),
);
const entryOptions = computed(() =>
  entries.value.map((e) => ({
    value: e.slug || e.id,
    label: e.title ? `${e.title} (${e.slug || e.id})` : e.slug || e.id,
  })),
);

const mediaCategoryDefaultLabel = computed(() => {
  if (mediaCategoriesLoading.value) return t("apiBuilder.categoriesLoading");
  if (mediaCategoryOptions.value.length === 0) return t("media.allCategories");
  return t("media.allCategories");
});
const mediaCategoryOptions = computed(() => categoryTreeOptions(mediaCategories.value));

const endpointPath = computed(() =>
  buildEndpointPath({
    selectedResource: selectedResource.value,
    typeMode: typeMode.value,
    collectionName: collectionName.value,
    identifier: identifier.value,
    contentMode: contentMode.value,
  }),
);

const queryItems = computed(() =>
  buildQueryItems({
    selectedResource: selectedResource.value,
    contentMode: contentMode.value,
    limit: limit.value,
    offset: offset.value,
    sort: sort.value,
    search: search.value,
    filterField: filterField.value,
    filterOperator: filterOperator.value,
    filterValue: filterValue.value,
    include: include.value,
    customInclude: customInclude.value,
    locale: locale.value,
    mediaCategory: mediaCategory.value,
  }),
);

const queryString = computed(() =>
  queryItems.value
    .map(
      ([key, value]) => `${encodeQueryKey(key)}=${encodeURIComponent(value)}`,
    )
    .join("&"),
);
const endpointUrl = computed(
  () =>
    `${props.apiBase}${endpointPath.value}${queryString.value ? `?${queryString.value}` : ""}`,
);
const authHeader = computed(
  () => `Authorization: Bearer ${token.value || "YOUR_TOKEN_HERE"}`,
);
const authStatus = computed(() => {
  if (authMode.value === "bearer") {
    return t("apiBuilder.authBearerHint");
  }

  return t("apiBuilder.authNoneHint");
});
const curlCommand = computed(() => {
  if (authMode.value !== "bearer") {
    return `curl "${endpointUrl.value}"`;
  }

  return `curl -H "${authHeader.value}" \\\n  "${endpointUrl.value}"`;
});

watch(
  () => props.collections,
  (collections) => {
    if (
      selectedCollection.value &&
      !collections.some(
        (collection) => collection.name === selectedCollection.value,
      )
    ) {
      selectedCollection.value = "";
    }
  },
  { immediate: true },
);

watch(selectedCollection, () => {
  if (identifier.value === selectedCollection.value) {
    identifier.value = "";
  }

  if (
    !relationFields.value.includes(include.value) &&
    include.value !== "__custom"
  ) {
    include.value = "";
  }

  if (!filterFields.value.some((field) => field.key === filterField.value)) {
    filterField.value = "";
  }

  if (!collectionLocales.value.includes(locale.value)) {
    locale.value = "";
  }

  entries.value = [];
  entriesError.value = "";
  entriesLoaded = false;
});

watch(filterField, () => {
  filterValue.value = "";
  filterOperator.value = filterOperators.value[0]?.value ?? "eq";
});

watch(filterOperators, (operators) => {
  if (!operators.some((operator) => operator.value === filterOperator.value)) {
    filterOperator.value = operators[0]?.value ?? "eq";
  }
});

watch(filterOperator, () => {
  if (Array.isArray(filterValue.value) && !filterUsesMultiple.value) {
    filterValue.value = filterValue.value[0] ?? "";
  }
});

watch(mediaCategories, (categories) => {
  if (mediaCategory.value && !categories.includes(mediaCategory.value)) {
    mediaCategory.value = "";
  }
});

async function loadEntries() {
  if (!selectedCollection.value) return;
  entriesLoading.value = true;
  entriesError.value = "";

  try {
    const res = await api.content.list(selectedCollection.value, {
      limit: 200,
      sort: "title",
    });
    entries.value = (res.data ?? []).map((e) => ({
      id: e.id,
      slug: e.slug ?? "",
      title: e.title ?? "",
    }));
    entriesLoaded = true;
  } catch (err) {
    entriesError.value = err.message ?? t("perm.entriesLoadFailed");
  } finally {
    entriesLoading.value = false;
  }
}

function loadEntriesIfNeeded() {
  if (!entriesLoaded && !entriesLoading.value) loadEntries();
}

function onEntrySearch() {
  if (!entriesLoaded && !entriesLoading.value) loadEntries();
}

function selectResource(resource) {
  const changed = selectedResource.value !== resource;
  const wasExpanded = isCollectionsExpanded.value;

  selectedResource.value = resource;

  if (resource === "content") {
    isCollectionsExpanded.value = changed ? true : !wasExpanded;
  } else {
    isCollectionsExpanded.value = false;
  }

  if (!changed) {
    if (resource === "media") {
      loadMediaCategories();
    }
    return;
  }

  search.value = "";
  filterField.value = "";
  filterValue.value = "";
  filterOperator.value = "eq";
  mediaCategory.value = "";

  if (resource === "media") {
    loadMediaCategories();
  }
}

function selectCollection(collectionName) {
  selectedResource.value = "content";
  selectedCollection.value = collectionName;
  isCollectionsExpanded.value = true;
}

function collectionButtonClass(collection) {
  return selectedCollection.value === collection.name
    ? "border-theme-300 bg-theme-50 text-theme-800 ring-1 ring-theme-200"
    : "border-slate-200 text-slate-700 hover:bg-slate-50";
}

function resetBuilder() {
  selectedResource.value = "";
  selectedCollection.value = "";
  isCollectionsExpanded.value = false;
  contentMode.value = "list";
  typeMode.value = "all";
  identifier.value = "";
  limit.value = "20";
  offset.value = "0";
  search.value = "";
  sort.value = "-created_at";
  filterField.value = "";
  filterOperator.value = "eq";
  filterValue.value = "";
  include.value = "";
  customInclude.value = "";
  locale.value = "";
  mediaCategory.value = "";
  authMode.value = "none";
  token.value = "";
  showToken.value = false;
  entries.value = [];
  entriesError.value = "";
  entriesLoaded = false;
}

async function loadMediaCategories() {
  if (mediaCategoriesLoaded.value || mediaCategoriesLoading.value) return;

  mediaCategoriesLoading.value = true;
  mediaCategoriesError.value = "";

  try {
    const res = await api.media.list({ limit: 1 });
    mediaCategories.value = res.meta?.categories ?? res.categories ?? [];
    mediaCategoriesLoaded.value = true;
  } catch (err) {
    mediaCategoriesError.value =
      err.message ?? t("apiBuilder.categoriesFailed");
  } finally {
    mediaCategoriesLoading.value = false;
  }
}

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(t("apiQuery.copied"));
  } catch {
    toast.error(t("apiQuery.copyFailed"));
  }
}
</script>
