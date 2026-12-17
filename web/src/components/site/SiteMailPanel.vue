<template>
  <div class="space-y-6">
    <section class="card space-y-4 p-6">
      <div>
        <h2 class="card-title">{{ t('mail.delivery') }}</h2>
        <p class="mt-1 text-sm text-slate-500">{{ t('mail.hint') }}</p>
      </div>
      <div class="max-w-sm">
        <label for="mail-mode" class="form-label">{{ t('mail.method') }}</label>
        <select id="mail-mode" v-model="mail.mode" class="form-select w-full rounded-lg border-slate-300 text-sm">
          <option v-for="mode in ['server', 'off', 'php', 'smtp']" :key="mode" :value="mode">{{ t('mail.' + mode) }}</option>
        </select>
      </div>
      <p v-if="mail.mode === 'server'" class="text-sm text-slate-500">{{ t(saved.mode === 'server' && saved.configured ? 'mail.serverReady' : 'mail.serverHint') }}</p>
      <p v-if="saved.password_saved && mail.mode !== 'smtp'" class="text-sm text-amber-700">{{ t('mail.remove') }}</p>
      <template v-if="['php', 'smtp'].includes(mail.mode)">
        <p v-if="!mail[mail.mode + '_available']" role="alert" class="text-sm text-amber-700">{{ t('mail.' + mail.mode + 'Missing') }}</p>
        <div class="grid gap-4 md:grid-cols-2">
          <div>
            <label for="mail-from" class="form-label">{{ t('mail.from') }}</label>
            <input id="mail-from" v-model.trim="mail.from" type="email" required maxlength="254" placeholder="forms@example.org" :class="inputClass" />
          </div>
          <div>
            <label for="mail-name" class="form-label">{{ t('mail.name') }}</label>
            <input id="mail-name" v-model="mail.name" maxlength="120" :class="inputClass" />
          </div>
        </div>
        <div v-if="mail.mode === 'smtp'" class="grid gap-4 md:grid-cols-2">
          <div>
            <label for="mail-host" class="form-label">{{ t('mail.host') }}</label>
            <input id="mail-host" v-model.trim="mail.host" placeholder="smtp.example.org" autocomplete="off" spellcheck="false" :class="inputClass" />
          </div>
          <div>
            <label for="mail-port" class="form-label">{{ t('mail.port') }}</label>
            <select id="mail-port" v-model.number="mail.port" class="form-select w-full rounded-lg border-slate-300 text-sm">
              <option :value="587">587 · STARTTLS</option>
              <option :value="465">465 · TLS</option>
              <option :value="2525">2525 · STARTTLS</option>
            </select>
          </div>
          <div>
            <label for="mail-username" class="form-label">{{ t('mail.username') }}</label>
            <input id="mail-username" v-model.trim="mail.username" autocomplete="off" spellcheck="false" :class="inputClass" />
          </div>
          <div>
            <label for="mail-password" class="form-label">{{ t('mail.password') }}</label>
            <input id="mail-password" v-model="mail.password" type="password" autocomplete="new-password" :placeholder="canKeep ? t('mail.saved') : ''" :class="inputClass" />
            <p v-if="saved.password_saved" class="mt-1 text-xs text-slate-500">{{ t(canKeep ? 'mail.keep' : 'mail.replace') }}</p>
          </div>
        </div>
      </template>
    </section>
    <section v-if="mail.mode !== 'off'" class="card space-y-4 p-6">
      <h2 class="card-title">{{ t('mail.test') }}</h2>
      <p v-if="dirty || !saved.configured" class="text-sm text-slate-500">{{ t('mail.saveFirst') }}</p>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="sendTest">
        <div class="w-full max-w-sm">
          <label for="mail-to" class="form-label">{{ t('mail.to') }}</label>
          <input id="mail-to" v-model.trim="recipient" type="email" required :class="inputClass" />
        </div>
        <button class="btn-secondary" :disabled="busy || dirty || site.saving || !saved.configured || !recipient">
          {{ t(busy ? 'mail.sending' : 'mail.send') }}
        </button>
      </form>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { api } from '../../api/index.js';
import { useSiteStore } from '../../stores/site.js';
import { useAuthStore } from '../../stores/auth.js';
import { useToastStore } from '../../stores/toast.js';
import { useI18n } from '../../i18n/index.js';

const site = useSiteStore();
const toast = useToastStore();
const { t } = useI18n();
const inputClass = 'form-input w-full rounded-lg border-slate-300 text-sm';
const mail = computed(() => site.draft.mail_settings);
const saved = computed(() => site.data.mail_settings);
const dirty = computed(() => site.dirtyParts.includes('mail_settings'));
const canKeep = computed(() => saved.value.password_saved &&
  ['host', 'port', 'username'].every(key => saved.value[key] === mail.value[key]));
const recipient = ref(useAuthStore().user?.email ?? '');
const busy = ref(false);

async function sendTest() {
  if (busy.value || dirty.value || !saved.value.configured) return;
  busy.value = true;
  try {
    await api.site.testMail(recipient.value);
    toast.success(t('mail.sent'));
  } catch (error) {
    toast.error(error.message);
  } finally {
    busy.value = false;
  }
}
</script>
