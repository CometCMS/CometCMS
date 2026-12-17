<template>
  <section id="submissions" class="scroll-mt-24 space-y-6">
    <div class="card space-y-4 p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="card-title">{{ t("site.forms.submissionSettings") }}</h2>
        <router-link v-if="name && auth.can('content.read', `content:${name}:*`)" :to="`/content/${name}`" class="text-sm text-theme-600 hover:underline">{{ t("site.forms.viewSubmissions") }}</router-link>
      </div>
      <div>
        <label class="form-label" for="submission-status">{{ t("site.forms.status") }}</label>
        <select id="submission-status" :value="settings.status" class="form-select rounded-lg border-slate-300 text-sm" @change="update({ status: $event.target.value })">
          <option value="draft">{{ t("status.draft") }}</option>
          <option value="published">{{ t("status.published") }}</option>
        </select>
        <p class="mt-1 text-xs text-slate-500">{{ t("site.forms.statusHint") }}</p>
      </div>
      <p class="text-xs text-slate-500">{{ t("contentTypeEdit.submissionFieldsHint") }}</p>
      <button type="button" class="text-sm text-theme-600 hover:underline" @click="emit('edit-fields')">
        {{ t("site.forms.editFields") }}
      </button>
      <p v-if="!fillable.length" class="text-xs text-amber-700">{{ t("site.forms.noFields") }}</p>
      <p v-if="unsupported.length" class="text-xs text-amber-700">{{ t("site.forms.unsupported", { fields: unsupported.join(", ") }) }}</p>
    </div>
    <fieldset class="card space-y-3 p-6" aria-labelledby="notification-title">
      <h3 id="notification-title" class="card-title">{{ t("site.forms.notifications") }}</h3>
      <p class="text-sm text-slate-500">{{ t("site.forms.notificationHint") }}</p>
      <div class="flex flex-wrap gap-5">
        <label v-for="role in ['admin', 'editor']" :key="role" class="flex items-center gap-2 text-sm">
          <input v-model="notifyRoles" type="checkbox" :value="role" class="form-checkbox rounded border-slate-300 text-theme-600" />
          {{ t(`site.forms.notify.${role}`) }}
        </label>
      </div>
      <p v-if="!mailConfigured" class="text-sm text-amber-700">{{ t("site.forms.mailMissing") }}</p>
      <router-link v-if="auth.user?.role === 'admin'" to="/website/mail" class="inline-block text-sm text-theme-600 hover:underline">{{ t("mail.open") }}</router-link>
    </fieldset>

    <!-- Texts -->
    <section class="card space-y-4 p-6">
      <h2 class="card-title">{{ t("site.forms.texts") }}</h2>
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="form-label" for="form-submit">{{ t("site.forms.submitLabel") }}</label>
          <LocalizedInput id="form-submit" :model-value="settings.submit_label" @update:model-value="(value) => update({ submit_label: value })" maxlength="80" class="form-input w-full rounded-lg border-slate-300 text-sm" :placeholder="t('site.forms.submitDefault')"  />
        </div>
        <div class="md:col-span-2">
          <label class="form-label" for="form-success">{{ t("site.forms.successMessage") }}</label>
          <LocalizedInput id="form-success" :model-value="settings.success_message" @update:model-value="(value) => update({ success_message: value })" multiline rows="2" maxlength="1000" class="form-textarea w-full rounded-lg border-slate-300 text-sm" :placeholder="t('site.forms.successDefault')" />
        </div>
        <div class="md:col-span-2">
          <label class="form-label" for="form-error">{{ t("site.forms.errorMessage") }}</label>
          <LocalizedInput id="form-error" :model-value="settings.error_message" @update:model-value="(value) => update({ error_message: value })" multiline rows="2" maxlength="1000" class="form-textarea w-full rounded-lg border-slate-300 text-sm" :placeholder="t('site.forms.errorDefault')" />
        </div>
      </div>
      <p class="text-xs text-slate-500">{{ t("site.forms.textsHint") }}</p>
    </section>

    <!-- Spam protection -->
    <section class="card space-y-4 p-6">
      <h2 class="card-title">{{ t("site.forms.spam") }}</h2>
      <ul class="space-y-2 text-sm text-slate-600">
        <li class="flex items-start gap-2">
          <Icon icon="mdi:check-circle" class="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
          <span>{{ t("site.forms.honeypot") }}</span>
        </li>
        <li class="flex items-start gap-2">
          <Icon icon="mdi:check-circle" class="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
          <span>{{ t("site.forms.rateLimit") }}</span>
        </li>
      </ul>
      <label class="block max-w-sm">
        <span class="form-label">{{ t("spam.level") }}</span>
        <select class="form-select w-full rounded-lg border-slate-300 text-sm" :value="spam.level" @change="setSpam('level', $event.target.value)">
          <option v-for="level in ['basic','balanced','strict','custom']" :key="level" :value="level">{{ t('spam.' + level) }}</option>
        </select>
      </label>
      <p class="text-sm text-slate-600">{{ t('spam.' + spam.level + 'Hint') }}</p>
      <div v-if="spam.level === 'custom'" class="grid gap-3 md:grid-cols-2">
        <label v-for="key in ['tokens','timing','duplicates','analysis']" :key="key" class="flex items-center gap-2 text-sm">
          <input type="checkbox" :checked="spam[key]" :disabled="key === 'timing' && !spam.tokens" @change="setSpam(key, $event.target.checked)" />
          {{ t('spam.' + key) }}
        </label>
        <label v-for="key in ['attempts','links','threshold']" :key="key">
          <span class="form-label">{{ t('spam.' + key) }}</span>
          <input type="number" min="1" :max="{attempts:1000,links:100,threshold:90}[key]" :value="spam[key]" class="form-input w-full rounded-lg border-slate-300 text-sm" @input="setSpam(key, $event.target.valueAsNumber)" />
        </label>
      </div>
      <details class="space-y-3">
        <summary class="cursor-pointer text-sm font-medium">{{ t('spam.rules') }}</summary>
        <div class="grid gap-3 md:grid-cols-2">
          <label v-for="key in ['domains','keywords']" :key="key">
            <span class="form-label">{{ t('spam.' + key) }}</span>
            <textarea rows="3" maxlength="2048" :value="spam[key]" class="form-textarea w-full rounded-lg border-slate-300 text-sm" @input="setSpam(key, $event.target.value)" />
          </label>
        </div>
        <label class="block max-w-sm">
          <span class="form-label">{{ t('spam.days') }}</span>
          <input type="number" min="1" max="365" :value="spam.days" class="form-input w-full rounded-lg border-slate-300 text-sm" @input="setSpam('days', $event.target.valueAsNumber)" />
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" :checked="spam.discard" @change="setSpam('discard', $event.target.checked)" />
          {{ t('spam.discard') }}
        </label>
      </details>
      <div class="max-w-sm">
        <label class="form-label" for="form-captcha">{{ t("site.forms.captcha") }}</label>
        <select id="form-captcha" :value="settings.captcha" @change="update({ captcha: $event.target.value })" class="form-select w-full rounded-lg border-slate-300 text-sm">
          <option value="none">{{ t("site.forms.captchaNone") }}</option>
          <option value="turnstile">Cloudflare Turnstile</option>
          <option value="recaptcha">Google reCAPTCHA v2</option>
          <option value="recaptcha_v3">Google reCAPTCHA v3</option>
        </select>
      </div>
      <label v-if="settings.captcha !== 'none'" class="flex items-center gap-2 text-sm">
        <input type="checkbox" :checked="spam.adaptive" @change="setSpam('adaptive', $event.target.checked)" />
        {{ t('spam.adaptive') }}
      </label>
      <p v-if="settings.captcha !== 'none'" class="text-xs text-slate-500">{{ t("site.forms.captchaSetup") }}</p>
      <p v-if="settings.captcha === 'recaptcha_v3'" class="text-xs text-slate-500">{{ t("site.forms.captchaV3Hint") }}</p>
      <router-link v-if="auth.can('site.manage')" to="/website/forms" class="inline-block text-sm text-theme-600 hover:underline">{{ t('site.forms.openSetup') }}</router-link>
    </section>

  </section>
</template>

<script setup>
import LocalizedInput from "../LocalizedInput.vue";
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "../../i18n/index.js";
import { useAuthStore } from "../../stores/auth.js";

const props = defineProps({
  mailConfigured: Boolean,
  modelValue: { type: Object, default: () => ({}) },
  name: { type: String, default: "" },
  fields: { type: Array, default: () => [] },
});
const emit = defineEmits(["update:modelValue", "edit-fields"]);
const { t } = useI18n();
const auth = useAuthStore();
const settings = computed(() => ({ status: "draft", captcha: "none", ...props.modelValue }));
const notifyRoles = computed({
  get: () => settings.value.notify_roles ?? [],
  set: (notify_roles) => update({ notify_roles }),
});
const spam = computed(() => ({
  level: 'balanced', tokens: true, timing: true, duplicates: true, analysis: true,
  days: 30, links: 3, threshold: 30, ...settings.value.spam, attempts: settings.value.spam?.attempts ?? 5,
}));
function setSpam(key, value) {
  const next = { ...spam.value, [key]: value };
  if (key === 'tokens' && !value) next.timing = false;
  update({ spam: next });
}
const supported = new Set(["text", "textarea", "markdown", "number", "range", "boolean", "select", "date", "datetime", "color", "media"]);
const fillable = computed(() => props.fields.filter((field) => supported.has(field.type ?? "text")));
const unsupported = computed(() => props.fields.filter((field) => !supported.has(field.type ?? "text")).map((field) => field.label || field.key));
function update(patch) {
  emit("update:modelValue", { ...settings.value, ...patch });
}
</script>
