<template>
  <div>
      <RouteTabs :tabs="options" :label="t('portfolio')" />

      <div class="mt-4 card-table">
        <!-- KeepAlive：切分頁不重掛元件，避免每次重打 API、重建 DataTable。
             資料新鮮度靠 store：交易增刪會連帶 fetchHoldings/fetchDividends，切換投組由各分頁的 watch 處理 -->
        <KeepAlive>
          <component :is="views[tab]" />
        </KeepAlive>
      </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import RouteTabs from '@/components/RouteTabs.vue'

import HoldingsView from './HoldingsView.vue'
import TransactionsView from './TransactionsView.vue'
import DividendsView from './DividendsView.vue'
import FxExchangesView from './FxExchangesView.vue'
import PortfolioAnalysis from '@/components/PortfolioAnalysis.vue'

const views = { holdings: HoldingsView, transactions: TransactionsView, dividends: DividendsView, fx: FxExchangesView, analysis: PortfolioAnalysis }

import { useI18n } from 'vue-i18n'
const { t } = useI18n()

const VALID_TABS = ['holdings', 'transactions', 'dividends', 'fx', 'analysis']
const normalize = (t) => (VALID_TABS.includes(t) ? t : 'holdings')

const route = useRoute()

// 分頁直接由 URL 決定，切換靠 RouterLink
const tab = computed(() => normalize(route.params.tab))

// 分頁選項
const options = computed(() =>
  [
    { label: t('holding'), value: 'holdings' },
    { label: t('transactions'), value: 'transactions' },
    { label: t('dividends'), value: 'dividends' },
    { label: t('fxExchanges'), value: 'fx' },
    { label: t('portfolioAnalysis'), value: 'analysis' },
  ].map((o) => ({ ...o, key: o.value, to: { name: 'portfolio', params: { tab: o.value } }, active: tab.value === o.value }))
)
</script>

<style scoped>
/* 資產明細／交易／配息三分頁共用：表頭文字用次要色、不換行 */
.card-table :deep(.p-datatable-header-cell) {
  color: var(--p-text-muted-color);
  white-space: nowrap;
}
</style>
