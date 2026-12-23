<template>
  <Toast position="bottom-left" group="standard" success-icon="pi pi-check-circle" info-icon="pi pi-info-circle" warn-icon="pi pi-exclamation-circle" error-icon="pi pi-times-circle" />
  <!-- ponytail: PrimeVue 浮層 z-index 會往上疊（選單 1001 → Dialog 2102），固定值給到 9999 壓過；若真疊超過再改用 ZIndex.set -->
  <div v-if="globalLoadingVisible" class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
    <ProgressSpinner />
  </div>
  <ConfirmDialog />

  <!-- ponytail: 寫死 home 路由不套 app shell；之後若有第二個獨立頁面再改用 route.meta.bare -->
  <RouterView v-if="route.name === 'home'" />
  <div v-else class="app-shell h-screen overflow-hidden">
    <Sidebar
      v-if="!isHeaderNav"
      persistent
      :menuItems="menuItems"
      :isDemoUser="auth.user?.uid === 'demo-user'"
      :userDisplayName="displayUserName"
      :userEmail="auth.user?.email || ''"
      :userPhotoUrl="auth.user?.photoURL || ''"
    />

    <div class="flex h-screen flex-col app-shell__main">
      <AppHeader
        :currentPageLabel="currentPageLabel"
        :showAddTradeButtonBar="showAddTradeButtonBar"
        :isDemoUser="auth.user?.uid === 'demo-user'"
        :hasPortfolios="portfolioStore.portfolios.length > 0"
        :tradeActionItems="tradeActionItems"
        :menuItems="menuItems"
        :userDisplayName="displayUserName"
        :userPhotoUrl="auth.user?.photoURL || ''"
        :userEmail="auth.user?.email || ''"
        @open-sidebar="sidebarVisible = true"
        @open-search="openSearchBox"
        @create-portfolio="dialogVisible = true"
        @open-transaction="openTransaction"
        @login="auth.login"
      />

      <div class="app-shell__scroll app-shell__content flex flex-1 flex-col overflow-y-auto">
        <main class="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-8 pt-6 sm:px-6 lg:px-8 xl:px-10">
          <!-- 投資組合切換：送進 AppHeader（#header-portfolio）。側邊欄模式在頂欄左側，header 導覽模式在主導覽右邊 -->
          <!-- key：Teleport 只在掛載時解析 target，切換導覽版面後 #header-portfolio 是新節點，要重新掛載才找得到 -->
          <Teleport :key="isHeaderNav" defer to="#header-portfolio">
            <button
              type="button"
              class="page-portfolio page-portfolio--header"
              :class="{ 'is-open': portfolioPickerVisible }"
              :aria-label="t('openPortfolioMenu')"
              aria-haspopup="true"
              :aria-expanded="portfolioPickerVisible"
              @click="portfolioPicker.toggle($event)"
            >
              <i class="pi pi-briefcase page-portfolio__icon"></i>
              <span class="page-portfolio__name">{{ currentPortfolioName }}</span>
              <i class="pi pi-chevron-down page-portfolio__chevron"></i>
            </button>
          </Teleport>
          <!-- 資產明細頁不顯示標題：分頁（持有資產／交易…）本身就是標題；h1 留給螢幕閱讀器 -->
          <h1 v-if="route.name === 'portfolio'" class="sr-only">{{ currentPageLabel }}</h1>
          <div v-if="!['not-found', 'user-guide', 'portfolio'].includes(route.name)" class="flex items-center justify-between gap-4" :class="{ 'mb-6': route.name !== 'asset' }">
            <div class="flex items-center gap-1">
              <h1 class="text-[1.75rem] font-light leading-tight tracking-tight">{{ currentPageLabel }}</h1>
              <div id="page-title-actions" class="flex items-center"></div>
            </div>
            <div id="page-title-aside" class="text-xs text-muted-color"></div>
          </div>
          <RouterView />
        </main>

        <!-- 路由還沒載入時內容是空的，頁尾先畫會停在畫面中間、再被內容推走（版面位移） -->
        <div v-if="route.name" class="mx-auto w-full max-w-[1280px] px-4 pb-6 sm:px-6 lg:px-8 xl:px-10">
          <Footer />
        </div>
      </div>
    </div>
  </div>

  <!-- Search Overlay -->
  <Dialog
    v-model:visible="searchBoxVisible"
    modal
    dismissableMask
    blockScroll
    position="top"
    :showHeader="false"
    :draggable="false"
    class="w-[min(44rem,calc(100vw-2rem))] !rounded-3xl shadow-2xl dark:!bg-surface-800"
    :pt="{ content: { class: '!p-0' }, transition: { name: 'search-fade' } }"
  >
    <SearchBox @close="searchBoxVisible = false" />
  </Dialog>

  <Dialog
    v-model:visible="preferencesVisible"
    :header="t('preferences.title')"
    modal
    dismissableMask
    blockScroll
    :draggable="false"
    class="w-[min(52rem,calc(100vw-2rem))]"
  >
    <PreferencesPanel />
  </Dialog>

  <ImportDataDialog v-model="importDialogVisible" :mode="importDialogMode" />

  <PortfolioPicker
    ref="portfolioPicker"
    :recentIds="recentPortfolioIds"
    @show="portfolioPickerVisible = true"
    @hide="portfolioPickerVisible = false"
    @create="openCreatePortfolioDialog"
    @import="openImportPortfolioDialog"
  />

  <TransactionDialog v-model="transctionDialogVisible" :formData="transactionPrefill" />

  <PortfolioFormDialog
    :visible="dialogVisible"
    :editPortfolio="editPortfolio"
    @update:visible="dialogVisible = $event"
    @clear:editPortfolio="resetEditPortfolio()"
  />

  <!-- Sidebar -->
  <Sidebar
    v-model:visible="sidebarVisible"
    :menuItems="menuItems"
    :isDemoUser="auth.user?.uid === 'demo-user'"
    :userDisplayName="displayUserName"
    :userEmail="auth.user?.email || ''"
    :userPhotoUrl="auth.user?.photoURL || ''"
  />
</template>

<script setup>
// 同原始邏輯，無變動
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { RouterView, useRouter, useRoute } from 'vue-router'
import { usePortfolioStore } from '@/stores/portfolio'
const portfolioStore = usePortfolioStore()
import { useAuthStore } from '@/stores/auth'
import 'primeicons/primeicons.css'
import '@/assets/lucide-icons.css' // 把 pi-xxx 換成 Lucide 圖形（npm run icons 產生）
import SearchBox from './components/SearchBox.vue'
import TransactionDialog from '@/components/TransactionDialog.vue'
import PortfolioFormDialog from './components/PortfolioFormDialog.vue'
import AppHeader from './layouts/AppHeader.vue'
import Sidebar from './layouts/Sidebar.vue'
import Footer from './layouts/Footer.vue'
import ProgressSpinner from 'primevue/progressspinner'
import ImportDataDialog from './components/ImportDataDialog.vue'
import PortfolioPicker from './components/PortfolioPicker.vue'
import PreferencesPanel from './components/PreferencesPanel.vue'
import { useI18n } from 'vue-i18n'
import { useHoldingsStore } from '@/stores/holdings'
import { useTransactionsStore } from '@/stores/transactions'
import { useWatchlistStore } from '@/stores/watchlist'
import { showLoading, hideLoading, globalLoadingVisible } from "@/composables/loading.js"
import * as toast from '@/composables/toast'
import { buildSidebarSections } from './layouts/navigation.js'
import { useNavLayout } from '@/composables/useNavLayout.js'
import { useLocale } from '@/composables/useLocale.js'

const { locale, t } = useI18n()
const dialogVisible = ref(false)
const importDialogVisible = ref(false)
const importDialogMode = ref('transactions')
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const transctionDialogVisible = ref(false)
const transactionPrefill = ref(null)
// 在個股頁開啟時帶入該標的；每次給新物件，TransactionDialog 的 formData watcher 才會觸發
const openTransaction = () => {
  if (route.name === 'asset') {
    transactionPrefill.value = { symbol: String(route.params.symbol).toUpperCase(), date: new Date(), transactionType: 'buy' }
  }
  transctionDialogVisible.value = true
}
const holdingsStore = useHoldingsStore()
const transactionsStore = useTransactionsStore()
const watchlistStore = useWatchlistStore()
const sidebarSections = computed(() => buildSidebarSections(t))
const { isHeaderNav } = useNavLayout()
const { setLocale } = useLocale()


// Currency settings
import { useSettingsStore, CURRENCY_OPTIONS } from '@/stores/settings'
import { useTheme } from '@/composables/useTheme'
const settingsStore = useSettingsStore()

// Fetch exchange rate on mount
onMounted(() => {
  settingsStore.fetchExchangeRate()
})

watch(() => auth.user, async (newUser) => {
  if (newUser) {
    showLoading(t('loadingUserData'))
    watchlistStore.fetchWatchlist() // 不阻塞載入畫面
    try {
      await getPortfolios()
      await transactionsStore.fetchTransactions() // 內含 holdings
    } catch (error) {
      console.error('Error fetching transactions:', error)
    } finally {
      hideLoading()
    }
  }
})

const RECENT_PORTFOLIOS_STORAGE_KEY = 'recentPortfolios'

const createEmptyPortfolio = () => ({
  id: null,
  name: '',
  description: '',
  drift_threshold: 5,
  enable_email_alert: true,
})

const safeParseRecentPortfolioIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_PORTFOLIOS_STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const editPortfolio = ref(createEmptyPortfolio())
const recentPortfolioIds = ref(safeParseRecentPortfolioIds())

const persistRecentPortfolioIds = () => {
  localStorage.setItem(RECENT_PORTFOLIOS_STORAGE_KEY, JSON.stringify(recentPortfolioIds.value))
}

const resetEditPortfolio = () => {
  editPortfolio.value = createEmptyPortfolio()
}

const currentPortfolioName = computed(() => portfolioStore.currentPortfolio?.name || t('portfolio'))
const displayUserName = computed(() => auth.user.displayName || auth.user.email || 'StockBar')

const isNavItemActive = (item) => {
  return item.activePaths.some((path) => route.path === path || route.path.startsWith(`${path}/`))
}

const currentPageLabel = computed(() => {
  if (route.name === 'asset') return String(route.params.symbol || t('currentAsset'))
  if (route.name === 'user-settings') return t('userSettings')
  if (route.name === 'user-guide') return t('userGuide')
  if (route.name === 'privacy') return t('privacyPolicy')
  if (route.name === 'about') return t('about')

  const activeItem = sidebarSections.value
    .flatMap((section) => section.items)
    .find(isNavItemActive)
  if (activeItem) return activeItem.label

  return currentPortfolioName.value
})

const rememberRecentPortfolio = (portfolio) => {
  if (!portfolio?.id) return
  recentPortfolioIds.value = [portfolio.id, ...recentPortfolioIds.value.filter((id) => id !== portfolio.id)].slice(0, 6)
  persistRecentPortfolioIds()
}

const pruneRecentPortfolios = () => {
  const validIds = new Set(portfolioStore.portfolios.map((portfolio) => portfolio.id))
  recentPortfolioIds.value = recentPortfolioIds.value.filter((id) => validIds.has(id))
  persistRecentPortfolioIds()
}

const openCreatePortfolioDialog = () => {
  resetEditPortfolio()
  dialogVisible.value = true
}

const openImportTransactionsDialog = () => {
  importDialogMode.value = 'transactions'
  importDialogVisible.value = true
}

const openImportPortfolioDialog = () => {
  importDialogMode.value = 'portfolio'
  importDialogVisible.value = true
}

const portfolioPicker = ref(null)
const portfolioPickerVisible = ref(false)
const preferencesVisible = ref(false)

async function getPortfolios() {
  try {
    await portfolioStore.fetchPortfolios()
    pruneRecentPortfolios()
  } catch (error) {
    console.error('Error fetching portfolios:', error)
  }
}

const searchBoxVisible = ref(false)
const openSearchBox = () => {
  searchBoxVisible.value = true
}

const isEditableTarget = (target) => {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const onGlobalSearchShortcut = (event) => {
  if (event.isComposing || event.repeat) return

  const isCommandShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
  const isSlashShortcut = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.key === '/'
  if (!isCommandShortcut && !isSlashShortcut) return
  if (isSlashShortcut && isEditableTarget(event.target)) return

  event.preventDefault()
  openSearchBox()
}

// 顯示新增交易按鈕列的條件: 在 portfolios, backtesting, rebalancing 頁面不顯示
const showAddTradeButtonBar = computed(() => !['portfolios', 'backtesting', 'rebalancing'].includes(route.name))

// Mobile sidebar state
const sidebarVisible = ref(false)

onMounted(() => {
  // 語言的還原由 main.js 建立 i18n 時處理（見 composables/useLocale.js）
  window.addEventListener('keydown', onGlobalSearchShortcut)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalSearchShortcut)
})

watch(
  () => portfolioStore.currentPortfolio,
  (portfolio) => {
    if (portfolio) rememberRecentPortfolio(portfolio)
  },
  { immediate: true }
)

watch(
  () => portfolioStore.portfolios.map((portfolio) => portfolio.id),
  () => {
    pruneRecentPortfolios()
  }
)

watch(dialogVisible, (visible) => {
  if (!visible) resetEditPortfolio()
})

const tradeActionItems = computed(() => [
  {
    label: t('importTransactions'),
    icon: 'pi pi-upload',
    command: openImportTransactionsDialog,
  },
])

const { theme, setTheme } = useTheme()
// 子選單項目：目前選中的打勾，其餘用 pi-fw 佔位讓文字對齊
const choice = (label, selected, command) => ({ label, icon: selected ? 'pi pi-check' : 'pi pi-fw', command })

const menuItems = computed(() => {
  const list = [
    { label: t('userGuide'), icon: 'pi pi-book', command: () => router.push('/user-guide') },
    { label: t('about'), icon: 'pi pi-info-circle', command: () => router.push('/about') },
    { separator: true },
    { label: t('preferences.title'), icon: 'pi pi-sliders-h', command: () => { preferencesVisible.value = true } },
    { label: t('language'), icon: 'pi pi-language', items: [
      choice('繁體中文', locale.value === 'zh', () => setLocale('zh')),
      choice('English', locale.value === 'en', () => setLocale('en')),
    ] },
    { label: t('currency.label'), icon: 'pi pi-dollar', items: CURRENCY_OPTIONS.map((option) =>
      choice(`${option.code} (${option.symbol.trim()})`, settingsStore.displayCurrency === option.code, () => settingsStore.setDisplayCurrency(option.code))
    ) },
    { label: t('appearance'), icon: 'pi pi-palette', items: [
      choice(t('lightMode'), theme.value === 'light', () => setTheme('light')),
      choice(t('darkMode'), theme.value === 'dark', () => setTheme('dark')),
      choice(t('systemMode'), theme.value === 'system', () => setTheme('system')),
    ] },
  ]
  if (auth.user.uid !== 'demo-user') {
    list.unshift({ label: t('userSettings'), icon: 'pi pi-cog', command: () => router.push('/user-settings') })
    list.push({ separator: true })
    list.push({ label: t('logout'), icon: 'pi pi-sign-out', command: async () => {
      await auth.logout()
      // 登出一律回 landing：停在原頁會直接換成展示帳號的資料，容易誤以為自己的資料被改了
      router.replace({ name: 'home' })
    } })
  } else {
    list.push({ separator: true })
    list.push({ label: t('login'), icon: 'pi pi-sign-in', command: () => auth.login() })
  }
  return list
})
</script>

<style scoped>
.start-btn:hover{cursor: pointer}
.start-btn {
  /* background: transparent; outline: none; */
  /* color: var(--p-primary-color); */
  position: relative;
  /* border: 2px solid var(--p-primary-color); */
  /* padding: 15px 50px; */
  overflow: hidden;
}

/*button:before (attr data-hover)*/
.start-btn:hover:before{opacity: 1; transform: translate(0,0);}
.start-btn:before{
  content: attr(data-hover);
  position: absolute;
  /* top: 1.1em; left: 0; */
  width: 100%;
  /* text-transform: uppercase; */
  /* letter-spacing: 3px; */
  font-weight: 500;
  /* font-size: .8em; */
  opacity: 0;
  transform: translate(-100%,0);
  transition: all .3s ease-in-out;
}

/*button div (button text before hover)*/
.start-btn:hover div{opacity: 0; transform: translate(100%,0)}
.start-btn div{
  /* text-transform: uppercase; */
  /* letter-spacing: 3px; */
  font-weight: 500;
  /* font-size: .8em; */
  transition: all .3s ease-in-out;
}


/* 用區塊層級的 flex：inline-flex 會被行框基線對齊抵銷負 margin */
.page-portfolio {
  display: flex;
  width: fit-content;
  align-items: center;
  gap: 0.6rem;
  max-width: 100%;
  height: 2.5rem;
  padding: 0 0.85rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 0.8rem;
  background: var(--p-content-background);
  font-family: inherit;
  font-size: 1.125rem;
  font-weight: 500;
  color: var(--p-text-color);
  cursor: pointer;
  transition: border-color 0.16s ease;
}

/* 頂欄版：與搜尋框同高的 pill，字級縮小 */
.page-portfolio--header {
  height: 2.25rem;
  border-radius: 9999px;
  font-size: 1rem;
}

.page-portfolio:hover,
.page-portfolio.is-open {
  border-color: var(--p-primary-color);
}

.page-portfolio__icon {
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
  flex-shrink: 0;
}

.page-portfolio__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-portfolio__chevron {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  flex-shrink: 0;
  transition: transform 0.16s ease;
}

.page-portfolio.is-open .page-portfolio__chevron {
  transform: rotate(180deg);
}

.page-main-transition {
  width: 100%;
}

.page-main-enter-active,
.page-main-leave-active {
  transition: opacity 0.32s ease, transform 0.32s ease;
  will-change: opacity, transform;
}

.page-main-enter-from,
.page-main-leave-to {
  opacity: 0;
  transform: translateY(18px);
}

.page-main-enter-to,
.page-main-leave-from {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .page-main-enter-active,
  .page-main-leave-active {
    transition: none;
  }
}

</style>

<style>
.app-shell,
.app-shell__main,
.app-shell__topbar {
  background-color: var(--p-surface-background);
  color: var(--p-text-color);
}

.app-shell__topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  padding: 10px 16px 10px 0;
}

/* 搜尋列：與投資組合選單同高（2.25rem）的全圓膠囊、填色無框，hover 疊 8% 前景色 state layer */
.app-shell__search {
  align-items: center;
  gap: 0.75rem;
  width: min(28rem, 100%);
  height: 2.25rem;
  padding: 0 0.5rem 0 1rem;
  border: 0;
  border-radius: 9999px;
  /* 淺色：與卡片同為白底，浮在 #f0f4f9 底色上 */
  background: var(--p-content-background);
  color: var(--p-text-muted-color);
  font-size: 0.875rem;
  text-align: left;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.app-shell__search:hover {
  background: color-mix(in srgb, var(--p-text-color) 6%, var(--p-content-background));
  color: var(--p-text-color);
  cursor: text;
}

.app-shell__search:focus-visible {
  outline: 2px solid var(--p-primary-color);
  outline-offset: 2px;
}

/* 深色：與搜尋 Dialog 同底色 */
.dark .app-shell__search {
  background: var(--p-surface-800);
}

.dark .app-shell__search:hover {
  background: color-mix(in srgb, var(--p-text-color) 8%, var(--p-surface-800));
}

/* 淺色（GCP 風格）：主內容區是白色大面板，浮在淡藍灰底色上，裡面的卡片靠細框區隔（main.css）
   深色：主內容區與底色一致，卡片比底色亮一階浮在上面 */
.app-shell__content {
  background-color: var(--p-content-background);
}

.dark .app-shell__content {
  background-color: var(--p-surface-background);
}

@media (min-width: 1024px) {
  .app-shell__main {
    padding-left: var(--sidebar-width, 260px);
    transition: padding-left 0.18s ease;
  }

  /* 收合時與側欄同步：等側欄文字淡出後才縮 */
  html[data-sidebar-collapsed='true'] .app-shell__main {
    transition-delay: 0.1s;
  }
}

.app-shell__content {
  min-height: 0;
  scrollbar-gutter: stable; /* 先留捲軸寬度，內容變長時置中的主欄才不會橫移 */
  margin: 0 16px 16px 0;
  border-radius: 16px;
}

@media (max-width: 1023px) {
  .app-shell__content {
    margin: 12px;
  }
}

/* 導覽列改放頂部時，主內容不需要為側邊欄留位 */
html[data-nav-layout='header'] .app-shell__main {
  padding-left: 0;
}

@media (min-width: 1024px) {
  html[data-nav-layout='header'] .app-shell__content {
    margin-left: 16px;
  }
}

.trade-actions-split {
  position: relative;
}
.trade-actions-split .p-tieredmenu {
  top: calc(100% + 0.35rem) !important;
  right: 0 !important;
  left: auto !important;
  max-width: calc(100vw - 1rem);
}

/* 表頭一律帶淡底色（文字色 4% 疊在內容底色上，深淺色自動適配），hover 再深一階；
   已排序的表頭不變色，只靠排序圖示表示狀態 */
.p-datatable {
  --p-datatable-header-cell-background: color-mix(in srgb, var(--p-text-color) 4%, var(--p-content-background));
  --p-datatable-header-cell-hover-background: color-mix(in srgb, var(--p-text-color) 8%, var(--p-content-background));
  --p-datatable-header-cell-selected-background: var(--p-datatable-header-cell-background);
  --p-datatable-header-cell-selected-color: var(--p-datatable-header-cell-color);
  /* 表頭不用粗體（PrimeVue 預設 600），靠淡底色區分 */
  --p-datatable-column-title-font-weight: 500;
}

/* 表格內的數字等寬，上下列位數對齊 */
.p-datatable-tbody > tr > td {
  font-variant-numeric: tabular-nums;
}

/* PrimeVue 只對未排序的可排序欄 hover 變色，已排序欄也補上，讓所有可排序欄 hover 一致 */
.p-datatable .p-datatable-column-sorted:hover {
  background: var(--p-datatable-header-cell-hover-background);
  color: var(--p-datatable-header-cell-hover-color);
}

/* 自訂 Primevue DataTable 排序圖示 */

/* 1. 把原本的 SVG icon 藏起來 */
.p-datatable .p-datatable-sort-icon {
  display: none;
}

/* 2. 基本樣式：讓 sort 的 span 有空間顯示新 icon */
.p-datatable th [data-pc-section="sort"]::before {
  content: '';
  display: inline-block;
  font-size: 0.75rem;
  width: 1em;
  height: 1em;
  vertical-align: -0.125em;
  transition: transform 0.2s ease;
}

/* 3. 未排序：不顯示 icon，但保留 1em 寬度，避免排序切換時欄寬跳動 */
.p-datatable th[aria-sort="none"] [data-pc-section="sort"]::before,
.p-datatable th:not([aria-sort]) [data-pc-section="sort"]::before {
  content: '';
}

/* 4. 升降冪共用 Lucide chevron-down（lucide-icons.css 的變數），升冪旋轉 180° 讓切換時有翻轉動畫 */
.p-datatable th[aria-sort="ascending"] [data-pc-section="sort"]::before,
.p-datatable th[aria-sort="descending"] [data-pc-section="sort"]::before {
  background-color: currentColor;
  -webkit-mask: var(--lucide-chevron-down) center / contain no-repeat;
  mask: var(--lucide-chevron-down) center / contain no-repeat;
}

.p-datatable th[aria-sort="ascending"] [data-pc-section="sort"]::before {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .p-datatable th [data-pc-section="sort"]::before {
    transition: none;
  }
}

/* 搜尋 Dialog（含 WatchlistView 新增代號）改淡入淡出，取代 position="top" 預設的由上滑入 */
.search-fade-enter-active,
.search-fade-leave-active {
  transition: opacity 0.15s ease;
}

.search-fade-enter-from,
.search-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .search-fade-enter-active,
  .search-fade-leave-active {
    transition: none;
  }
}

</style>
