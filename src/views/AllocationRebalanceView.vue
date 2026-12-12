<template>
  <div>
    <RouteTabs :tabs="tabs" :label="t('allocationRebalance')" />
    <!-- 不用 KeepAlive：切到再平衡時重新抓配置，剛儲存的目標立即生效 -->
    <div class="mt-4">
      <RouterView />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import RouteTabs from '@/components/RouteTabs.vue'

const { t } = useI18n()
const route = useRoute()

const tabs = computed(() =>
  [
    { key: 'allocation', label: t('setTargets') },
    { key: 'rebalancing', label: t('rebalance') },
  ].map((o) => ({ ...o, to: { name: o.key }, active: route.name === o.key }))
)
</script>
