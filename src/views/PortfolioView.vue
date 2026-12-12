<template>
  <div>
      <!-- 分頁樣式同儀表板的時間範圍小字分頁（main.css .range-tabs） -->
      <nav ref="navEl" class="range-tabs portfolio-tabs" :class="{ 'is-animated': animated }" :aria-label="t('portfolio')">
        <RouterLink
          v-for="o in options"
          :key="o.value"
          :to="{ name: 'portfolio', params: { tab: o.value } }"
          replace
          class="range-tabs__btn"
          :class="{ 'is-active': tab === o.value }"
          :aria-current="tab === o.value ? 'page' : undefined"
        ><span>{{ o.label }}</span></RouterLink>
        <!-- 底線是一條獨立指示條：切分頁時滑到目前分頁文字下方，寬度跟著文字長短伸縮 -->
        <span
          v-if="indicator"
          class="portfolio-tabs__indicator"
          :style="{ transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px`, top: `${indicator.top}px` }"
          aria-hidden="true"
        ></span>
      </nav>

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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import HoldingsView from './HoldingsView.vue'
import TransactionsView from './TransactionsView.vue'
import DividendsView from './DividendsView.vue'
import PortfolioAnalysisView from './PortfolioAnalysisView.vue'

const views = { holdings: HoldingsView, transactions: TransactionsView, dividends: DividendsView, analysis: PortfolioAnalysisView }

import { useI18n } from 'vue-i18n'
const { t } = useI18n()

const VALID_TABS = ['holdings', 'transactions', 'dividends', 'analysis']
const normalize = (t) => (VALID_TABS.includes(t) ? t : 'holdings')

// 分頁選項
const options = computed(() => [
  { label: t('holding'), value: 'holdings' },
  { label: t('transactions'), value: 'transactions' },
  { label: t('dividends'), value: 'dividends' },
  { label: t('portfolioAnalysis'), value: 'analysis' },
])

const route = useRoute()

// 分頁直接由 URL 決定，切換靠 RouterLink
const tab = computed(() => normalize(route.params.tab))

// 量目前分頁文字的位置與寬度給底線指示條（nav 是 position: relative，offset* 以 nav 為基準）
const navEl = ref()
const indicator = ref(null)
const animated = ref(false)
const placeIndicator = () => {
  const label = navEl.value?.querySelector('.is-active > span')
  if (!label) return
  const first = !indicator.value
  indicator.value = { left: label.offsetLeft, width: label.offsetWidth, top: label.offsetTop + label.offsetHeight }
  // 第一次定位不要動畫（否則會從最左邊滑進來），畫完一幀後才開啟 transition
  if (first) requestAnimationFrame(() => { animated.value = true })
}
watch(tab, placeIndicator, { flush: 'post' })

// 文字寬度會因語系切換、字型載入而變：觀察每個分頁的尺寸，變了就重新定位（observe 當下也會觸發一次，順便完成初次定位）
let resizeObserver
onMounted(() => {
  resizeObserver = new ResizeObserver(placeIndicator)
  navEl.value.querySelectorAll('.range-tabs__btn').forEach((el) => resizeObserver.observe(el))
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<style scoped>
/* 整頁主分頁：比儀表板的小字分頁大一號 */
.portfolio-tabs .range-tabs__btn {
  padding: 0.375rem 0.75rem;
  font-size: 1rem;
}
.portfolio-tabs {
  position: relative;
  margin-left: -0.75rem; /* 抵銷第一個分頁的左內距，文字與下方內容對齊 */
}

/* 改用下方的指示條當底線，關掉 main.css 的文字底線 */
.portfolio-tabs .range-tabs__btn.is-active {
  text-decoration: none;
}

.portfolio-tabs__indicator {
  position: absolute;
  left: 0;
  height: 2px;
  margin-top: 0.15em; /* 跟原本 text-underline-offset 的位置差不多 */
  border-radius: 1px;
  background-color: var(--p-text-color);
  pointer-events: none;
}

.portfolio-tabs.is-animated .portfolio-tabs__indicator {
  transition: transform 0.28s cubic-bezier(0.2, 0, 0, 1), width 0.28s cubic-bezier(0.2, 0, 0, 1);
}

@media (prefers-reduced-motion: reduce) {
  .portfolio-tabs.is-animated .portfolio-tabs__indicator {
    transition: none;
  }
}

/* 資產明細／交易／配息三分頁共用：表頭文字用次要色、不換行 */
.card-table :deep(.p-datatable-header-cell) {
  color: var(--p-text-muted-color);
  white-space: nowrap;
}
</style>
