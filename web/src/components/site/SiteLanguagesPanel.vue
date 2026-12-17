<template>
    <!-- Languages -->
    <section id="languages" class="card scroll-mt-24 space-y-4 p-6">
      <div>
        <h2 class="card-title">{{ t("site.overview.languages") }}</h2>
        <p class="mt-1 text-sm text-slate-500">{{ t("site.overview.languagesHint") }}</p>
        <p class="mt-1 text-sm text-slate-500">{{ t("site.overview.deactivateLanguageHint") }}</p>
      </div>
      <div v-if="auth.can('workspaces.manage')" class="grid gap-4 sm:grid-cols-3">
        <div class="min-w-0 sm:col-span-2">
          <div class="form-label">{{ t("localization.languages") }}</div>
          <SearchableSelect
            v-model="languages.locales"
            :options="LOCALE_OPTIONS"
            :aria-label="t('localization.languages')"
            :class="site.fieldErrors.locales ? 'rounded-lg ring-1 ring-red-500' : ''"
            multiple
          />
          <p v-if="site.fieldErrors.locales" role="alert" class="mt-1 text-sm text-red-600">{{ site.fieldErrors.locales }}</p>
        </div>
        <div class="min-w-0">
          <div class="form-label">{{ t("localization.default") }}</div>
          <SearchableSelect
            v-model="languages.default_locale"
            :options="defaultLocaleOptions"
            :aria-label="t('localization.default')"
          />
        </div>
      </div>
      <template v-else>
        <p class="text-sm text-slate-700">{{ settings.locales.map(localeLabel).join(", ") }}</p>
        <p class="text-xs text-slate-500">{{ t("site.overview.defaultLanguage") }}: {{ localeLabel(settings.default_locale) }}</p>
      </template>
    </section>
</template>

<script setup>
import { computed, watch } from "vue";
import SearchableSelect from "../SearchableSelect.vue";
import { useAuthStore } from "../../stores/auth.js";
import { LOCALE_OPTIONS, localeLabel } from "../../composables/localeOptions.js";
import { useSiteStore } from "../../stores/site.js";
import { useI18n } from "../../i18n/index.js";

const site = useSiteStore();
const { t } = useI18n();
const auth = useAuthStore();
const settings = computed(() => site.draft.settings);
// Languages belong to the workspace; they are edited here and saved with the settings.
const languages = computed(() => site.draft.languages);
const defaultLocaleOptions = computed(() => LOCALE_OPTIONS.filter((option) => languages.value.locales.includes(option.value)));
watch(
  () => languages.value.locales,
  (locales) => {
    if (locales.length && !locales.includes(languages.value.default_locale)) languages.value.default_locale = locales[0];
  },
  { deep: true },
);
</script>
