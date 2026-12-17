<template>
  <div>
    <PageHeader
      :title="t('spam.folderFor', { name: label })"
      icon="mdi:alert-octagon-outline"
      :back="{ to: `/content/${collection}`, label }"
    />
    <FormSpamFolder :collection="collection" />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/PageHeader.vue';
import FormSpamFolder from '../components/site/FormSpamFolder.vue';
import { collectionLabel } from '../composables/collectionLabel.js';
import { useContentTypesStore } from '../stores/contentTypes.js';
import { useI18n } from '../i18n/index.js';

const { t } = useI18n();
const route = useRoute();
const types = useContentTypesStore();
const collection = computed(() => route.params.collection);
const label = computed(() => {
  const type = types.list.find(type => type.name === collection.value);
  return type ? collectionLabel(type, t) : collection.value;
});
</script>
