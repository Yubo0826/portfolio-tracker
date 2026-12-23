<template>
  <div>
    <Teleport defer to="#page-title-aside">
      <span v-if="info.regularMarketTime && !quoteLoading">{{ t('lastUpdated', { time: formatUpdatedAt(info.regularMarketTime) }) }}</span>
    </Teleport>
    <div>
      <Teleport defer to="#page-title-actions">
        <Button
          :icon="isWatched ? 'pi pi-star-fill' : 'pi pi-star'"
          text
          rounded
          size="large"
          :severity="isWatched ? 'warn' : 'secondary'"
          :aria-label="watchLabel"
          :aria-pressed="isWatched"
          v-tooltip.top="{ value: watchLabel, showDelay: 500 }"
          @click="toggleWatch()"
        />
      </Teleport>
      <div class="flex items-center">
        <Skeleton v-if="quoteLoading" width="12rem" height="0.875rem" class="my-[3px]" />
        <p v-else class="text-muted-color">{{ info.fullName }}</p>
      </div>
      <div class="chart-container">
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-8">
          <div class="min-w-0 lg:col-span-2 flex flex-col gap-4">
            <Card class="app-panel w-full">
              <template #content>
                <div>
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="flex flex-col">
                      <!-- 載入中：價格、漲跌、交易時間各一條 skeleton，高度貼近實際文字，載入完不跳動 -->
                      <div v-if="quoteLoading" class="flex flex-col gap-2" aria-hidden="true">
                        <div class="flex items-end gap-3">
                          <Skeleton width="9rem" height="2.5rem" />
                          <Skeleton width="7rem" height="1.25rem" class="mb-1" />
                        </div>
                        <Skeleton width="11rem" height="0.75rem" />
                      </div>
                      <div v-else class="flex flex-wrap items-end gap-2">
                        <div class="text-4xl font-light tracking-tight tabular-nums inline-flex items-baseline">
                          <span>{{ splitPriceForEmphasis(info.regularMarketPrice).main }}</span>
                          <span>{{ splitPriceForEmphasis(info.regularMarketPrice).fraction }}</span>
                          <span class="ml-1.5 text-sm font-normal tracking-normal text-muted-color">{{ splitPriceForEmphasis(info.regularMarketPrice).code }}</span>
                        </div>

                        <div
                          v-if="growthRateNumber !== null"
                          class="inline-flex items-center gap-2 pb-1"
                        >
                          <span class="asset-growth-change" :class="growthRateNumber >= 0 ? 'text-up' : 'text-down'">
                            {{ formatSignedNumber(growthRateNumber) }}%
                            ({{ change >= 0 ? '+' : '-' }}{{ formatAxisPrice(Math.abs(change)) }})
                          </span>
                        </div>

                        <div v-else class="inline-flex items-center gap-2 pb-1 text-lg text-muted-color">
                          <span>--</span>
                          <span>(--)</span>
                        </div>
                      </div>
                      <p v-if="marketTimeText && !quoteLoading" class="mt-1 text-xs text-muted-color">{{ marketTimeText }}</p>
                    </div>

                  <div class="chart-toolbar">
                      <!-- 我的交易：圖上的買賣點與平均成本線 -->
                      <Button
                        v-if="symbolTrades.length && !(chartType === 'area' && isComparing)"
                        size="small"
                        text
                        :severity="showTrades ? undefined : 'secondary'"
                        :aria-pressed="showTrades"
                        @click="showTrades = !showTrades"
                      >
                        <i class="pi pi-flag" aria-hidden="true"></i>
                        <span class="font-medium">{{ t('myTrades') }}</span>
                      </Button>

                  </div>
                  </div>

                  <p
                    v-if="comparisonNoticeText && !isComparisonDisabled"
                    class="mt-2 text-xs text-orange-600 dark:text-orange-300"
                  >
                    {{ comparisonNoticeText }}
                  </p>

                  <div v-if="compareSymbols.length && !isComparisonDisabled" class="mt-3 flex flex-wrap gap-2">
                    <span class="compare-chip compare-chip--static">
                      <span class="compare-chip-dot" :style="{ background: getSeriesColor(0) }"></span>
                      <span class="font-medium">{{ String(symbol || '').toUpperCase() }}</span>
                    </span>
                    <button
                      v-for="(item, index) in compareSymbols"
                      :key="item"
                      type="button"
                      class="compare-chip"
                      :aria-label="`${t('removeFromComparison')} ${item}`"
                      @click="removeComparisonSymbol(item)"
                    >
                      <span class="compare-chip-dot" :style="{ background: getSeriesColor(index + 1) }"></span>
                      <span class="font-medium">{{ item }}</span>
                      <span
                        v-if="compareNameMap[item] && compareNameMap[item] !== item"
                        class="ml-1 max-w-28 truncate text-xs text-muted-color"
                      >
                        {{ compareNameMap[item] }}
                      </span>
                      <i class="pi pi-times ml-2 text-xs" />
                    </button>
                  </div>

                  <!-- 走勢圖上方一列：左邊圖表控制（圖表類型、K 線週期與指標、對比標的），右邊時間範圍（同儀表板）；
                       「我的交易」留在卡片右上角 -->
                  <div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div class="chart-toolbar chart-toolbar--left">
                        <Button
                          size="small"
                          text
                          severity="secondary"
                          aria-haspopup="menu"
                          :aria-expanded="chartTypeMenuOpen"
                          @click="chartTypeMenu.toggle($event)"
                        >
                          <i :class="activeChartType.icon" aria-hidden="true"></i>
                          <span class="font-medium">{{ activeChartType.label }}</span>
                          <i class="pi text-xs" :class="chartTypeMenuOpen ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                        </Button>
                        <Menu
                          ref="chartTypeMenu"
                          :model="chartTypeMenuItems"
                          popup
                          @show="chartTypeMenuOpen = true"
                          @hide="chartTypeMenuOpen = false"
                        />

                        <template v-if="chartType === 'candlestick'">
                          <span class="toolbar-divider hidden sm:block" aria-hidden="true"></span>
                          <div v-if="currentRange !== '1d'" class="seg candle-period" role="group" :aria-label="t('candlePeriod')">
                            <button
                              v-for="option in candlePeriodOptions"
                              :key="option.value"
                              type="button"
                              class="seg__btn"
                              :class="{ 'is-active': candlePeriod === option.value }"
                              :aria-pressed="candlePeriod === option.value"
                              @click="candlePeriod = option.value"
                            >
                              {{ option.label }}
                            </button>
                          </div>
                          <MultiSelect
                            v-model="selectedIndicators"
                            :options="indicatorGroups"
                            optionLabel="label"
                            optionValue="id"
                            optionGroupLabel="label"
                            optionGroupChildren="items"
                            :optionDisabled="option => option.needsVolume && !hasVolume"
                            :placeholder="t('indicators')"
                            :maxSelectedLabels="0"
                            :selectedItemsLabel="`${t('indicators')} ({0})`"
                            :showToggleAll="false"
                            size="small"
                            class="indicator-select"
                            :aria-label="t('indicators')"
                          >
                            <!-- 外觀比照左邊的圖表類型按鈕（文字按鈕＋圖示＋箭頭），不用輸入框樣式 -->
                            <template #value>
                              <span class="inline-flex items-center gap-2">
                                <i class="pi pi-wave-pulse" aria-hidden="true"></i>
                                <span class="font-medium">{{ t('indicators') }}</span>
                                <span v-if="selectedIndicators.length" class="indicator-count">{{ selectedIndicators.length }}</span>
                              </span>
                            </template>
                            <template #dropdownicon>
                              <i class="pi pi-chevron-down" aria-hidden="true"></i>
                            </template>
                          </MultiSelect>
                        </template>


                        <Button
                          v-if="chartType === 'area'"
                          size="small"
                          text
                          severity="secondary"
                          aria-haspopup="dialog"
                          :aria-expanded="comparePopoverOpen"
                          @click="comparePopover.toggle($event)"
                        >
                          <i class="pi pi-chart-line" aria-hidden="true"></i>
                          <span class="font-medium">{{ t('compareAssets') }}</span>
                          <i class="pi text-xs" :class="comparePopoverOpen ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
                        </Button>
                        <!-- 樣式同「切換投資組合」下拉選單（PortfolioPicker）：標題＋小搜尋框、勾勾在左、選中不加底色、底部動作列 -->
                        <Popover
                          ref="comparePopover"
                          :pt="{ root: { class: '!rounded-xl' }, content: { class: '!p-0' } }"
                          @show="onComparePopoverShow"
                          @hide="comparePopoverOpen = false"
                        >
                          <div class="compare-popover">
                            <div class="px-4 pt-4 pb-2.5">
                            <div class="mb-2.5 text-base font-semibold">{{ t('compareAssets') }}</div>
                            <div class="flex items-center gap-1">
                              <IconField class="flex-1">
                                <InputIcon class="pi pi-search" />
                                <InputText
                                  ref="compareSearchInput"
                                  v-model="compareQuery"
                                  size="small"
                                  :placeholder="t('inputSymbol')"
                                  :aria-label="t('inputSymbol')"
                                  fluid
                                />
                              </IconField>
                              <Button
                                v-if="compareQuery"
                                icon="pi pi-times"
                                text
                                rounded
                                severity="secondary"
                                size="small"
                                :aria-label="t('clear')"
                                v-tooltip.top="{ value: t('clear'), showDelay: 500 }"
                                @click="compareQuery = ''; compareSearchInput?.$el?.focus()"
                              />
                            </div>
                            </div>

                            <div class="compare-popover-heading">
                              <span>{{ t(compareQuery.trim() ? 'compareAssets' : 'relatedStocks') }}</span>
                              <span>{{ t('comparisonLimitHint', { max: MAX_COMPARE_SYMBOLS }) }}</span>
                            </div>

                            <Listbox
                              :modelValue="compareSymbols"
                              :options="compareOptions"
                              optionLabel="symbol"
                              optionValue="symbol"
                              multiple
                              :metaKeySelection="false"
                              :optionDisabled="item => !isCardCompared(item.symbol) && !canAddRecommendationSymbol(item.symbol)"
                              :emptyMessage="t(compareQuery.trim() ? 'noResults' : (recommendationErrorKey || 'recommendationEmpty'))"
                              :ariaLabel="t('compareAssets')"
                              scrollHeight="20rem"
                              class="compare-listbox w-full !border-0 !bg-transparent !shadow-none"
                              @update:modelValue="onCompareListChange"
                            >
                              <template #option="{ option }">
                                <div class="flex w-full min-w-0 items-center gap-2.5">
                                  <i class="pi pi-check w-4 shrink-0 text-sm" :class="{ invisible: !isCardCompared(option.symbol) }" aria-hidden="true"></i>
                                  <div class="min-w-0 flex-1">
                                    <div class="font-medium">{{ option.symbol }}</div>
                                    <div class="truncate text-xs text-muted-color">{{ option.name }}</div>
                                  </div>
                                  <div v-if="Number.isFinite(option.regularMarketPrice)" class="shrink-0 text-right">
                                    <div class="font-medium">{{ Number(option.regularMarketPrice).toFixed(2) }}</div>
                                    <div class="text-xs font-medium" :class="recommendationGrowthClass(option.regularMarketChangePercent)">
                                      {{ formatSignedNumber(option.regularMarketChangePercent) }}%
                                    </div>
                                  </div>
                                </div>
                              </template>
                            </Listbox>

                            <div v-if="compareSymbols.length" class="mx-3 flex flex-col border-t border-surface py-2">
                              <button
                                type="button"
                                class="-mx-1 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[0.9375rem] font-normal text-muted-color cursor-pointer outline-none hover:bg-emphasis hover:text-color focus-visible:bg-emphasis"
                                @click="clearComparisonSymbols"
                              >
                                <i class="pi pi-times w-4 shrink-0 text-sm" aria-hidden="true"></i>{{ t('clearComparisons') }}
                              </button>
                            </div>
                          </div>
                        </Popover>
                  </div>
                  <div class="range-tabs justify-end" role="group" :aria-label="t('timeRange')">
                    <button
                      v-for="option in rangeOptionsWithGrowth"
                      :key="option.value"
                      type="button"
                      class="range-tabs__btn"
                      :class="{ 'is-active': currentRange === option.value }"
                      :aria-pressed="currentRange === option.value"
                      v-tooltip.top="{ value: option.growth === null ? '--' : `${formatSignedNumber(option.growth)}%`, showDelay: 300 }"
                      @click="currentRange = option.value"
                    >
                      {{ option.label }}
                    </button>
                  </div>
                  </div>

                  <div class="mt-2">
                    <!-- 載入中：同圖表高度的 skeleton（1D 另外等當日 5 分線） -->
                    <Skeleton
                      v-if="chartLoading"
                      width="100%"
                      :height="chartType === 'candlestick' ? `${candleHeight}px` : '300px'"
                    />
                    <highcharts
                      v-else-if="chartType === 'area'"
                      :options="highAreaOptions"
                      style="width: 100%; height: 300px;"
                    />

                    <div v-else-if="chartType === 'candlestick'" class="relative">
                      <highcharts
                        :key="paneKey"
                        constructorType="stockChart"
                        :options="candleOptions"
                        :style="{ width: '100%', height: `${candleHeight}px` }"
                      />
                      <Transition name="fade">
                        <div v-if="wheelHint" class="wheel-hint" aria-hidden="true">{{ t('chartZoomHint') }}</div>
                      </Transition>
                    </div>
                  </div>

                  <dl class="mt-5 grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2">
                    <div v-for="row in quoteStatsRows" :key="row.label" class="flex items-baseline justify-between gap-4 border-b border-surface py-2">
                      <dt class="whitespace-nowrap text-muted-color">{{ t(row.label) }}</dt>
                      <dd class="whitespace-nowrap font-medium text-right">
                        <Skeleton v-if="quoteLoading" width="5rem" height="0.875rem" />
                        <template v-else>{{ row.value }}</template>
                      </dd>
                    </div>
                  </dl>
                </div>
              </template>
            </Card>

            <Card v-if="isFundQuote" class="app-panel w-full">
              <template #content>
                <div>
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-sm font-medium">{{ t(fundHoldingsTab === 'sector' ? 'sectorWeightingsTitle' : 'topHoldingsTitle') }}</span>

                    <div class="seg candle-period" role="group">
                      <button
                        v-for="option in fundHoldingsTabOptions"
                        :key="option.value"
                        type="button"
                        class="seg__btn"
                        :class="{ 'is-active': fundHoldingsTab === option.value }"
                        :aria-pressed="fundHoldingsTab === option.value"
                        @click="fundHoldingsTab = option.value"
                      >
                        {{ option.label }}
                      </button>
                    </div>
                  </div>

                  <p
                    v-if="fundHoldingsError"
                    class="mt-2 text-xs text-red-600 dark:text-red-300"
                  >
                    {{ t(fundHoldingsTab === 'sector' ? 'sectorWeightingsLoadFailed' : 'topHoldingsLoadFailed') }}
                  </p>

                  <Skeleton v-if="fundHoldingsLoading" height="18rem" class="mt-3" />

                  <highcharts
                    v-else-if="fundHoldingsTab === 'sector' && sectorWeightingsData.length"
                    :options="sectorTreemapOptions"
                    style="width: 100%; height: 300px;"
                    class="mt-2"
                  />

                  <highcharts
                    v-else-if="fundHoldingsTab === 'holdings' && topHoldingsData.length"
                    :options="topHoldingsTreemapOptions"
                    style="width: 100%; height: 300px;"
                    class="mt-2"
                  />

                  <p
                    v-else-if="!fundHoldingsError"
                    class="mt-3 text-xs text-muted-color"
                  >
                    {{ t(fundHoldingsTab === 'sector' ? 'sectorWeightingsEmpty' : 'topHoldingsEmpty') }}
                  </p>
                </div>
              </template>
            </Card>

          </div>

          <div class="min-w-0 flex flex-col gap-4">
            <Card class="app-panel w-full">
              <template #content>
                <div>
                  <span class="text-sm font-medium">{{ t('relatedStocks') }}</span>

                  <div v-if="recommendLoading" class="trending-list mt-2">
                    <div v-for="n in 5" :key="n" class="trending-row cursor-default">
                      <div class="min-w-0">
                        <Skeleton width="3rem" height="0.8rem" />
                        <Skeleton width="7rem" height="0.8rem" class="mt-1" />
                      </div>
                      <Skeleton width="4.5rem" height="1.75rem" />
                      <Skeleton width="4.5rem" height="1.75rem" />
                    </div>
                  </div>

                  <p v-else-if="!recommendedCards.length" class="mt-3 text-xs text-muted-color">
                    {{ t(recommendationErrorKey || 'recommendationEmpty') }}
                  </p>

                  <div v-else class="trending-list mt-2">
                    <div
                      v-for="item in recommendedCards"
                      :key="item.symbol"
                      class="trending-row"
                      role="link"
                      tabindex="0"
                      @click="openAssetProfile(item.symbol)"
                      @keydown.enter.self="openAssetProfile(item.symbol)"
                    >
                      <div class="min-w-0">
                        <div class="font-medium">{{ item.symbol }}</div>
                        <div class="truncate text-xs text-muted-color">{{ item.name }}</div>
                      </div>

                      <svg
                        v-if="item.sparkPath"
                        class="trending-spark"
                        viewBox="0 0 72 28"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        :class="item.regularMarketChange >= 0 ? 'text-up' : 'text-down'"
                      >
                        <path :d="`${item.sparkPath} L72,28 L0,28 Z`" fill="currentColor" fill-opacity="0.2" />
                        <path :d="item.sparkPath" fill="none" stroke="currentColor" stroke-width="1.25" vector-effect="non-scaling-stroke" />
                      </svg>
                      <span v-else></span>

                      <div class="text-right">
                        <div class="font-medium">{{ Number(item.regularMarketPrice).toFixed(2) }}</div>
                        <div class="whitespace-nowrap text-xs font-medium" :class="recommendationGrowthClass(item.regularMarketChange)">
                          {{ formatSignedNumber(item.regularMarketChange) }} ({{ formatSignedNumber(item.regularMarketChangePercent) }}%)
                        </div>
                      </div>

                      <button
                        type="button"
                        class="trending-watch"
                        :class="{ 'trending-watch--active': watchlistStore.symbolSet.has(item.symbol) }"
                        v-tooltip.top="{ value: t(watchlistStore.symbolSet.has(item.symbol) ? 'removeFromWatchlist' : 'addToWatchlist'), showDelay: 500 }"
                        :aria-label="`${t(watchlistStore.symbolSet.has(item.symbol) ? 'removeFromWatchlist' : 'addToWatchlist')} ${item.symbol}`"
                        :aria-pressed="watchlistStore.symbolSet.has(item.symbol)"
                        @click.stop="toggleWatch(item.symbol, item.name, item.quoteType)"
                      >
                        <i :class="watchlistStore.symbolSet.has(item.symbol) ? 'pi pi-star-fill' : 'pi pi-star'"></i>
                      </button>
                    </div>
                  </div>
                </div>
              </template>
            </Card>

            <Card class="app-panel w-full">
              <template #content>
                <div class="flex flex-col gap-3 text-sm">
                  <p
                    v-if="companyInfoError"
                    class="text-xs text-red-600 dark:text-red-300"
                  >
                    {{ t('companyInfoLoadFailed') }}
                  </p>

                  <div>
                    <p class="text-sm font-medium pb-3">{{ t('companyKeyStats') }}</p>

                    <div
                      v-for="(row, index) in companyKeyStatsRows"
                      :key="row.label"
                      class="flex justify-between py-3 px-0"
                      :class="index === companyKeyStatsRows.length - 1 ? '' : 'border-b border-surface'"
                    >
                      <span>{{ t(row.label) }}</span>
                      <Skeleton v-if="companyInfoLoading" width="4rem" height="0.875rem" />
                      <span v-else class="font-medium text-right">{{ row.value }}</span>
                    </div>

                    <p
                      v-if="!companyKeyStatsRows.length"
                      class="mt-2 text-xs text-muted-color"
                    >
                      {{ t('companyKeyStatsEmpty') }}
                    </p>
                  </div>

                  <!-- 公司簡介 -->
                  <div v-if="companyInfoLoading" class="flex flex-col gap-2 pt-3" aria-hidden="true">
                    <Skeleton width="5rem" height="0.75rem" class="mb-1" />
                    <Skeleton width="100%" height="0.75rem" />
                    <Skeleton width="100%" height="0.75rem" />
                    <Skeleton width="100%" height="0.75rem" />
                    <Skeleton width="70%" height="0.75rem" />
                  </div>
                  <div
                    v-else-if="companyInfo.longBusinessSummary"
                    class="pt-3"
                  >
                    <p class="text-xs font-medium text-muted-color">{{ t('companySummary') }}</p>
                    <p class="company-summary mt-2 text-xs">{{ companyInfo.longBusinessSummary }}</p>
                  </div>

                  <p
                    v-else-if="!companyInfoLoading && !hasCompanyInfo"
                    class="text-xs text-muted-color"
                  >
                    {{ t('companyInfoEmpty') }}
                  </p>
                </div>
              </template>
            </Card>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Skeleton from 'primevue/skeleton'
import Popover from 'primevue/popover'
import Menu from 'primevue/menu'
import Listbox from 'primevue/listbox'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import debounce from 'lodash/debounce'
// 掛到 main.js 註冊的同一個 Highcharts 實例上
import 'highcharts/modules/stock'
import 'highcharts/modules/treemap'
// 資產頁 K 線圖的技術指標（indicators 為核心，含 SMA／EMA；stochastic 需在 slow-stochastic 之前）
import 'highcharts/indicators/indicators'
import 'highcharts/indicators/bollinger-bands'
import 'highcharts/indicators/rsi'
import 'highcharts/indicators/macd'
import 'highcharts/indicators/stochastic'
import 'highcharts/indicators/slow-stochastic'
import api from '@/utils/api'
import { toSparkPath } from '@/utils/sparkline'
import { SECTOR_META } from '@/utils/sectors'
import { percentChange, periodRange, filterByPeriod, toIsoDate, yAxisBounds } from '@/utils/portfolioMetrics'
import { useRoute, useRouter } from 'vue-router'
import { useCurrency } from '@/composables/useCurrency'
import { useTheme } from '@/composables/useTheme.js'
import * as toast from '@/composables/toast'
import { useWatchlistStore } from '@/stores/watchlist'
import { aggregateCandles } from '@/utils/candles'
import { INDICATORS, useCandleChart, tradeFlagSeries, avgCostPlotLine } from '@/composables/useCandleChart'
import { tradeMarkers, adjustedAvgCost, snapIndex } from '@/utils/tradeMarkers'
import { useTransactionsStore } from '@/stores/transactions'

const { t, locale } = useI18n()
const { isDark, chartPalette } = useTheme()
const { formatAmount, formatPriceWithCode: formatNativePriceWithCode, splitDisplayAmount, displayCurrency } = useCurrency()
// Yahoo 回傳的是標的原幣價格（0050.TW 是 TWD），個股頁直接以原幣顯示，不換成偏好設定的顯示幣別
// 圖表座標軸只顯示數字，幣別已標在現價旁
const formatAxisPrice = value => value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatPrice = (value) =>formatAmount(value, { minimumFractionDigits: 2, maximumFractionDigits: 3, currency: info.currency || 'USD' })
const formatPriceWithCode = (value) => formatNativePriceWithCode(value, info.currency || 'USD')

const route = useRoute()
const router = useRouter()
const symbol = computed(() => route.params.symbol)

// 關注清單星號；demo 帳號不能改，點了只提示登入
const watchlistStore = useWatchlistStore()
const isWatched = computed(() => watchlistStore.symbolSet.has(String(symbol.value).toUpperCase()))
const watchLabel = computed(() => watchlistStore.isReadOnly
  ? t('watchlistSignInHint')
  : t(isWatched.value ? 'removeFromWatchlist' : 'addToWatchlist'))
// 預設是本頁標的；熱門清單的星號會帶入該列的代號
const toggleWatch = async (s = String(symbol.value).toUpperCase(), name = info.fullName, quoteType = info.quoteType) => {
  if (watchlistStore.isReadOnly) return toast.info(t('watchlistSignInHint'))
  try {
    if (watchlistStore.symbolSet.has(s)) {
      await watchlistStore.removeSymbol(s)
      toast.success(t('removedFromWatchlist', { symbol: s }))
    } else {
      await watchlistStore.addSymbol(s, name || null, quoteType || null)
      toast.success(t('addedToWatchlist', { symbol: s }))
    }
  } catch (error) {
    toast.error(t('saveFailed'), error.message)
  }
}

const chartType = ref('area')
const currentRange = ref('6mo')

const MAX_COMPARE_SYMBOLS = 5
const MAX_RECOMMENDATION_CARDS = 5
// 第一個是本檔（主題色，同儀表板走勢圖），其餘給對比標的；原本的琥珀色和主題黃太像，換成藍色
const comparisonColorPalette = ['var(--p-primary-color)', '#60a5fa', '#22c55e', '#ef4444', '#a855f7', '#14b8a6']

let mainRequestId = 0
let intradayRequestId = 0
let compareRequestId = 0
let recommendRequestId = 0
let companyRequestId = 0
let fundHoldingsRequestId = 0

const comparePopover = ref(null)
const comparePopoverOpen = ref(false)
const compareSearchInput = ref(null)
const compareQuery = ref('')
const compareSearchResults = ref([])
const compareSymbols = ref([])
const compareRawSeries = ref([])
const compareNameMap = reactive({})
const comparisonNotice = ref({ key: '', params: {} })
const recommendedCards = ref([])
const recommendLoading = ref(false)
const recommendationErrorKey = ref('')
const companyInfoLoading = ref(false)
const companyInfoError = ref(false)

const sectorWeightings = ref([])
const topHoldings = ref([])
const fundHoldingsLoading = ref(false)
const fundHoldingsError = ref(false)
const fundHoldingsTab = ref('sector')
const fundHoldingsTabOptions = computed(() => [
  { label: t('sectorWeightingsTitle'), value: 'sector' },
  { label: t('topHoldingsTitle'), value: 'holdings' },
])


const rawQuotes = ref([])
const rawIntradayQuotes = ref([])
// 報價＋5 年日線、當日 5 分線各自的載入狀態；換股票時一開始就是載入中，畫面不會先閃上一檔的數字
const quoteLoading = ref(true)
const intradayLoading = ref(false)
const chartLoading = computed(() => quoteLoading.value || (currentRange.value === '1d' && intradayLoading.value))

const info = reactive({
  fullName: '',
  regularMarketPrice: 0,
  regularMarketTime: '',
  chartPreviousClose: 0,
  regularMarketDayHigh: 0,
  regularMarketDayLow: 0,
  fiftyTwoWeekHigh: 0,
  fiftyTwoWeekLow: 0,
  fullExchangeName: '',
  regularMarketVolume: 0,
  currency: '',
  timezone: '',
  exchangeTimezoneName: '',
  tradingStart: '',
  tradingEnd: '',
})

// 仿 Yahoo：盤中顯示「As of 時間. Market Open.」，盤後顯示收盤日期時間；一律用交易所當地時區
// ponytail: 只看當日正規盤起訖，港股午休等盤中休市不另外判斷
const marketTimeText = computed(() => {
  if (!info.regularMarketTime) return ''
  const now = Date.now()
  const isOpen = now >= new Date(info.tradingStart).getTime() && now < new Date(info.tradingEnd).getTime()
  const time = new Intl.DateTimeFormat(locale.value.startsWith('zh') ? 'zh-TW' : 'en-US', {
    timeZone: info.exchangeTimezoneName || undefined,
    ...(!isOpen && { month: 'long', day: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(info.regularMarketTime))
  return t(isOpen ? 'marketOpenAsOf' : 'marketClosedAt', { time: `${time} ${info.timezone}`.trim() })
})

const companyInfo = reactive({
  sector: '',
  industry: '',
  website: '',
  fullTimeEmployees: null,
  marketCap: null,
  beta: null,
  beta3Year: null,
  forwardPE: null,
  priceToBook: null,
  dividendYield: null,
  earningsQuarterlyGrowth: null,
  shortPercentOfFloat: null,
  category: '',
  fundFamily: '',
  legalType: '',
  totalAssets: null,
  ytdReturn: null,
  threeYearAverageReturn: null,
  fiveYearAverageReturn: null,
  quoteType: '',
  currency: '',
  city: '',
  state: '',
  country: '',
  longBusinessSummary: '',
})

const chartTypeOptions = computed(() => [
  { label: t('areaChart'), value: 'area', icon: 'pi pi-chart-line' },
  { label: t('klineChart'), value: 'candlestick', icon: 'pi pi-chart-bar' },
])

const quoteStatsRows = computed(() => [
  { label: 'assetPreviousClose', value: formatPrice(info.chartPreviousClose) },
  { label: 'assetDayRange', value: `${formatPrice(info.regularMarketDayLow)} - ${formatPrice(info.regularMarketDayHigh)}` },
  { label: 'assetYearRange', value: `${formatPrice(info.fiftyTwoWeekLow)} - ${formatPrice(info.fiftyTwoWeekHigh)}` },
  { label: 'assetTodayVolume', value: Number.isFinite(info.regularMarketVolume) ? info.regularMarketVolume.toLocaleString() : '--' },
  { label: 'assetPrimaryExchange', value: info.fullExchangeName || '--' },
])

const chartTypeMenu = ref(null)
const chartTypeMenuOpen = ref(false)
const activeChartType = computed(() => chartTypeOptions.value.find(option => option.value === chartType.value))
const chartTypeMenuItems = computed(() => chartTypeOptions.value.map(option => ({
  label: option.label,
  icon: option.icon,
  class: option.value === chartType.value ? 'chart-type-item--active' : undefined,
  command: () => { chartType.value = option.value },
})))



const rangeOptions = computed(() => ([
  { label: t('period1d'), value: '1d' },
  { label: t('period7d'), value: '7d' },
  { label: t('period1mo'), value: '1mo' },
  { label: t('period6mo'), value: '6mo' },
  { label: t('periodYTD'), value: 'ytd' },
  { label: t('period1y'), value: '1y' },
  { label: t('period5y'), value: '5y' },
]))

function quotesForRange(range) {
  return range === '1d' ? rawIntradayQuotes.value : filterByPeriod(rawQuotes.value, range, item => item?.date)
}

const currentRangeQuotes = computed(() => quotesForRange(currentRange.value))

const chartSeries = computed(() => [{ name: t('closePrice'), data: toLineSeriesFromQuotes(currentRangeQuotes.value) }])
// K 線畫全部資料（均線在區間起點就有值），以 x 軸範圍顯示目前區間；1D 用 5 分 K、不合併週期
const candlePeriod = ref('day')
const candlePeriodOptions = computed(() => [
  { label: t('candleDay'), value: 'day' },
  { label: t('candleWeek'), value: 'week' },
  { label: t('candleMonth'), value: 'month' },
])
const indicatorGroups = computed(() => [
  { label: t('indicatorOverlay'), items: INDICATORS.filter(i => i.pane === 'main') },
  { label: t('indicatorPane'), items: INDICATORS.filter(i => i.pane === 'sub') },
])
// 我的交易：目前投資組合中這個代號、且幣別與圖表相同的交易（幣別不同時價格軸對不上，不畫）
const transactionsStore = useTransactionsStore()
const splits = ref([])
const showTrades = ref(true)
const symbolTrades = computed(() => {
  const sym = String(symbol.value || '').toUpperCase()
  return transactionsStore.list.filter(tr => tr.symbol?.toUpperCase() === sym && tr.currency === info.currency)
})
const tradesVisible = computed(() => showTrades.value && symbolTrades.value.length > 0)
const avgCost = computed(() => (tradesVisible.value ? adjustedAvgCost(symbolTrades.value, splits.value) : null))
const avgCostLabel = computed(() => avgCost.value && t('avgCostLine', { price: formatAxisPrice(avgCost.value) }))
const tradeNames = computed(() => ({ buy: t('buy'), sell: t('sell') }))

/** 交易旗標的點：對到 bars（[{ ts, day }]）中當天或之前最近的一根，1D 不畫（盤中 x 軸對不上交易日） */
function tradePoints(bars) {
  if (!tradesVisible.value || currentRange.value === '1d' || !bars.length) return []
  const days = bars.map(b => b.day)
  return tradeMarkers(symbolTrades.value, splits.value, { from: days[0] }).flatMap(m => {
    const index = snapIndex(m.day, days)
    if (index < 0) return []
    const lines = m.items.map(i => t(m.side === 'buy' ? 'tradeMarkerBuy' : 'tradeMarkerSell', { shares: i.shares, price: formatAxisPrice(i.price) })
      + (i.factor !== 1 ? t('tradeMarkerAdjusted', { price: formatAxisPrice(i.adjPrice) }) : ''))
    return [{ x: bars[index].ts, side: m.side, text: `${m.day}<br/>${lines.join('<br/>')}` }]
  })
}

const candles = computed(() => currentRange.value === '1d'
  ? aggregateCandles(rawIntradayQuotes.value, 'day')
  : aggregateCandles(rawQuotes.value, candlePeriod.value))

const { selectedIndicators, candleOptions, candleHeight, hasVolume, paneKey, wheelHint } = useCandleChart(() => {
  const isIntradayView = currentRange.value === '1d'
  const list = candles.value
  const ts = c => new Date(c.date).getTime()
  // 顯示區間起點落在哪根（週／月）K 線，就從那根開始顯示
  const rangeStart = isIntradayView ? null : new Date(currentRangeQuotes.value[0]?.date).getTime()
  const first = rangeStart ? list.findLast(c => ts(c) <= rangeStart) ?? list[0] : null
  const chartLocale = locale.value.startsWith('zh') ? 'zh-TW' : 'en-US'
  const dateFormatter = new Intl.DateTimeFormat(
    chartLocale,
    isIntradayView
      ? { hour: '2-digit', minute: '2-digit', hour12: false }
      : candlePeriod.value === 'month' || currentRange.value === '5y'
        ? { year: 'numeric', month: 'numeric' }
        : locale.value.startsWith('zh') ? { month: 'numeric', day: 'numeric' } : { month: 'short', day: 'numeric' }
  )
  return {
    candles: list,
    xMin: first ? ts(first) : undefined,
    xMax: list.length && !isIntradayView ? ts(list.at(-1)) : undefined,
    palette: chartPalette.value,
    formatPrice: formatAxisPrice,
    formatDate: value => dateFormatter.format(new Date(value)),
    xDateFormat: isIntradayView ? '%Y/%m/%d %H:%M' : '%Y/%m/%d',
    labels: { price: t('klineChart'), volume: t('volume'), vwap: isIntradayView ? 'VWAP' : t('vwapCumulative'), trades: tradeNames.value, avgCost: avgCostLabel.value },
    trades: tradePoints(list.map(c => ({ ts: ts(c), day: String(c.date).slice(0, 10) }))),
    avgCost: avgCost.value,
  }
})

const rangeOptionsWithGrowth = computed(() => rangeOptions.value.map(option => ({
  ...option,
  growth: percentChange(toLineSeriesFromQuotes(quotesForRange(option.value))),
})))

const growthRateNumber = computed(() => percentChange(chartSeries.value[0].data))

const change = computed(() => {
  const list = chartSeries.value[0].data
  if (!list || list.length < 2) return 0

  return list[list.length - 1].y - list[0].y
})

const comparisonNoticeText = computed(() => {
  if (!comparisonNotice.value.key) return ''
  return t(comparisonNotice.value.key, comparisonNotice.value.params)
})

const companyTotalAssetsText = computed(() => {
  const normalized = Number(companyInfo.totalAssets)
  if (!Number.isFinite(normalized)) return '--'

  const formatterLocale = locale.value.startsWith('zh') ? 'zh-TW' : 'en-US'
  const currencyCode = String(companyInfo.currency || '').toUpperCase()

  if (currencyCode) {
    try {
      return new Intl.NumberFormat(formatterLocale, {
        style: 'currency',
        currency: currencyCode,
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(normalized)
    } catch {
      // Ignore invalid currency code and fall back to numeric compact formatting.
    }
  }

  return new Intl.NumberFormat(formatterLocale, {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(normalized)
})

const companyBetaText = computed(() => formatMetricNumber(companyInfo.beta, 2))
const companyForwardPEText = computed(() => formatMetricNumber(companyInfo.forwardPE, 2))
const companyPriceToBookText = computed(() => formatMetricNumber(companyInfo.priceToBook, 2))
const companyDividendYieldText = computed(() => formatMetricPercent(companyInfo.dividendYield, 2))
const companyEarningsQuarterlyGrowthText = computed(() => formatMetricPercent(companyInfo.earningsQuarterlyGrowth, 2))
const companyShortPercentOfFloatText = computed(() => formatMetricPercent(companyInfo.shortPercentOfFloat, 2))
const companyYtdReturnText = computed(() => formatMetricPercent(companyInfo.ytdReturn, 2))
const companyThreeYearAverageReturnText = computed(() => formatMetricPercent(companyInfo.threeYearAverageReturn, 2))
const companyFiveYearAverageReturnText = computed(() => formatMetricPercent(companyInfo.fiveYearAverageReturn, 2))

const isFundQuote = computed(() => {
  const quoteType = String(companyInfo.quoteType || '').toUpperCase()
  return quoteType === 'ETF' || quoteType === 'MUTUALFUND'
})

const companyKeyStatsRows = computed(() => {
  const stockRows = [
    { label: 'companyBeta', value: companyBetaText.value },
    { label: 'companyForwardPE', value: companyForwardPEText.value },
    { label: 'companyPriceToBook', value: companyPriceToBookText.value },
    { label: 'companyDividendYield', value: companyDividendYieldText.value },
    { label: 'companyEarningsQuarterlyGrowth', value: companyEarningsQuarterlyGrowthText.value },
    { label: 'companyShortPercentOfFloat', value: companyShortPercentOfFloatText.value },
  ]

  const fundRows = [
    { label: 'companyCategory', value: companyInfo.category || '--' },
    { label: 'companyFundFamily', value: companyInfo.fundFamily || '--' },
    { label: 'companyLegalType', value: companyInfo.legalType || '--' },
    { label: 'companyTotalAssets', value: companyTotalAssetsText.value },
    { label: 'companyDividendYield', value: companyDividendYieldText.value },
    { label: 'companyYtdReturn', value: companyYtdReturnText.value },
    { label: 'companyThreeYearAverageReturn', value: companyThreeYearAverageReturnText.value },
    { label: 'companyFiveYearAverageReturn', value: companyFiveYearAverageReturnText.value },
    { label: 'companyBeta3Year', value: formatMetricNumber(companyInfo.beta3Year, 2) },
  ]

  const baseRows = isFundQuote.value ? fundRows : stockRows
  return baseRows.filter(row => row.value !== '--')
})

const hasCompanyInfo = computed(() => {
  const hasText = [
    companyInfo.sector,
    companyInfo.industry,
    companyInfo.website,
    companyInfo.city,
    companyInfo.state,
    companyInfo.country,
    companyInfo.category,
    companyInfo.fundFamily,
    companyInfo.legalType,
    companyInfo.longBusinessSummary,
  ].some(item => String(item || '').trim().length > 0)

  const hasNumeric = [
    companyInfo.fullTimeEmployees,
    companyInfo.marketCap,
    companyInfo.beta,
    companyInfo.beta3Year,
    companyInfo.forwardPE,
    companyInfo.priceToBook,
    companyInfo.dividendYield,
    companyInfo.earningsQuarterlyGrowth,
    companyInfo.shortPercentOfFloat,
    companyInfo.totalAssets,
    companyInfo.ytdReturn,
    companyInfo.threeYearAverageReturn,
    companyInfo.fiveYearAverageReturn,
  ].some(item => Number.isFinite(Number(item)))

  return hasText || hasNumeric
})

const isComparisonDisabled = computed(() => chartType.value === 'candlestick')

// 比較選單：沒輸入時列推薦標的（帶價格），輸入後列搜尋結果
const compareOptions = computed(() => compareQuery.value.trim() ? compareSearchResults.value : recommendedCards.value)

const searchCompareSymbols = debounce(async query => {
  if (!query.trim()) {
    compareSearchResults.value = []
    return
  }
  try {
    const data = await api.get(`/api/yahoo/symbol?query=${encodeURIComponent(query)}`)
    if (query !== compareQuery.value) return
    compareSearchResults.value = data.map(item => ({ symbol: item.symbol, name: item.longname || item.shortname || item.symbol }))
  } catch {
    compareSearchResults.value = []
  }
}, 250)

watch(compareQuery, searchCompareSymbols)

function onComparePopoverShow() {
  comparePopoverOpen.value = true
  compareSearchInput.value?.$el?.focus()
}

// Listbox 多選只回傳新陣列：多出來的代號走加入流程（帶名稱、檢查上限），少掉的移除
function onCompareListChange(next) {
  const added = next.find(item => !compareSymbols.value.includes(item))
  if (added) return addComparisonBySymbol(compareOptions.value.find(option => option.symbol === added))
  compareSymbols.value.filter(item => !next.includes(item)).forEach(removeComparisonSymbol)
}

function setComparisonNotice(key = '', params = {}) {
  comparisonNotice.value = { key, params }
}

function getSeriesColor(index) {
  return comparisonColorPalette[index % comparisonColorPalette.length]
}

function recommendationGrowthClass(value) {
  const normalized = Number(value)
  if (!Number.isFinite(normalized)) return 'recommend-growth-neutral'
  return normalized >= 0 ? 'text-up' : 'text-down'
}

function toNullableNumber(value) {
  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : null
}

function formatMetricNumber(value, digits = 2) {
  const normalized = Number(value)
  if (!Number.isFinite(normalized)) return '--'

  return normalized.toFixed(digits)
}

function formatMetricPercent(value, digits = 2) {
  const normalized = Number(value)
  if (!Number.isFinite(normalized)) return '--'

  return `${(normalized * 100).toFixed(digits)}%`
}

function resetCompanyInfo() {
  Object.assign(companyInfo, {
    sector: '',
    industry: '',
    website: '',
    fullTimeEmployees: null,
    marketCap: null,
    beta: null,
    beta3Year: null,
    forwardPE: null,
    priceToBook: null,
    dividendYield: null,
    earningsQuarterlyGrowth: null,
    shortPercentOfFloat: null,
    category: '',
    fundFamily: '',
    legalType: '',
    totalAssets: null,
    ytdReturn: null,
    threeYearAverageReturn: null,
    fiveYearAverageReturn: null,
    quoteType: '',
    currency: '',
    city: '',
    state: '',
    country: '',
    longBusinessSummary: '',
  })
}

function canAddRecommendationSymbol(targetSymbol) {
  const normalized = String(targetSymbol || '').trim().toUpperCase()
  if (!normalized) return false

  const primarySymbol = String(symbol.value || '').trim().toUpperCase()
  if (normalized === primarySymbol) return false
  if (compareSymbols.value.includes(normalized)) return false

  return compareSymbols.value.length < MAX_COMPARE_SYMBOLS
}

// 小數位與拆解規則由 useCurrency 統一處理（各自實作會把千分位逗號誤判成小數）
// 個股頁的價格一律以該標的的原幣顯示，不換算成顯示幣別
function splitPriceForEmphasis(value) {
  const split = splitDisplayAmount(value, 'price', info.currency || 'USD')
  return split.code ? split : { ...split, code: displayCurrency.value }
}

function formatSignedNumber(value, digits = 2) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  const sign = n >= 0 ? '+' : '-'
  return `${sign}${Math.abs(n).toFixed(digits)}`
}

function getIntradayPeriodRange() {
  // 往前抓 5 天緩衝，避免今天遇到假日/週末時 Yahoo 回傳空資料；實際顯示範圍由 extractLatestSessionQuotes 收斂到最近一個交易日
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const start = new Date(today)
  start.setDate(start.getDate() - 5)

  return {
    period1: toIsoDate(start),
    period2: toIsoDate(tomorrow),
  }
}

function extractLatestSessionQuotes(quotes) {
  const SESSION_GAP_MS = 60 * 60 * 1000
  const sorted = quotes
    .filter(item => item?.date)
    .map(item => ({ ...item, date: new Date(item.date) }))
    .filter(item => !Number.isNaN(item.date.getTime()))
    .sort((a, b) => a.date - b.date)

  let sessionStartIndex = 0
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].date - sorted[i - 1].date > SESSION_GAP_MS) sessionStartIndex = i
  }

  return sorted.slice(sessionStartIndex)
}

// call 推薦股票 api
async function fetchRecommendedSymbols(targetSymbol = symbol.value) {
  const requestId = ++recommendRequestId
  const activeSymbol = String(targetSymbol || '').trim().toUpperCase()

  if (!activeSymbol) {
    recommendedCards.value = []
    recommendationErrorKey.value = ''
    return
  }

  recommendationErrorKey.value = ''
  recommendLoading.value = true

  try {
    const data = await api.get(`/api/yahoo/recommend/cards?symbol=${encodeURIComponent(activeSymbol)}&limit=${MAX_RECOMMENDATION_CARDS}&spark=1`)
    if (requestId !== recommendRequestId) return

    const recommendations = Array.isArray(data?.recommendations) ? data.recommendations : []

    recommendedCards.value = recommendations
      .filter(item => item?.symbol)
      .map(item => ({
        symbol: String(item.symbol || '').toUpperCase(),
        name: item.name || item.longName || item.shortName || item.symbol,
        score: Number(item.score) || 0,
        regularMarketPrice: toNullableNumber(item.regularMarketPrice),
        regularMarketChange: toNullableNumber(item.regularMarketChange),
        regularMarketChangePercent: toNullableNumber(item.regularMarketChangePercent),
        currency: item.currency || '',
        quoteType: item.quoteType || null,
        sparkPath: toSparkPath(item.spark),
      }))

    recommendationErrorKey.value = ''
  } catch (error) {
    if (requestId !== recommendRequestId) return
    recommendedCards.value = []
    recommendationErrorKey.value = 'recommendationLoadFailed'
    console.error('推薦股票載入失敗:', error)
  } finally {
    if (requestId === recommendRequestId) recommendLoading.value = false
  }
}

async function fetchCompanyBasicInfo(targetSymbol = symbol.value) {
  const requestId = ++companyRequestId
  const activeSymbol = String(targetSymbol || '').trim().toUpperCase()

  if (!activeSymbol) {
    resetCompanyInfo()
    companyInfoError.value = false
    companyInfoLoading.value = false
    return
  }

  companyInfoLoading.value = true
  companyInfoError.value = false

  try {
    const data = await api.get(`/api/yahoo/summary?symbol=${encodeURIComponent(activeSymbol)}`)
    if (requestId !== companyRequestId) return

    const summaryProfile = data?.summaryProfile || {}
    const summaryDetail = data?.summaryDetail || {}
    const financialData = data?.financialData || {}
    const keyStatistics = data?.defaultKeyStatistics || {}
    const priceData = data?.price || {}
    const dividendYield = summaryDetail.dividendYield
      ?? summaryDetail.trailingAnnualDividendYield
      ?? keyStatistics.yield
    const beta3Year = toNullableNumber(keyStatistics.beta3Year)
    const beta = toNullableNumber(keyStatistics.beta ?? summaryDetail.beta ?? beta3Year)

    Object.assign(companyInfo, {
      sector: summaryProfile.sector || '',
      industry: summaryProfile.industry || '',
      website: summaryProfile.website || '',
      fullTimeEmployees: toNullableNumber(summaryProfile.fullTimeEmployees),
      marketCap: toNullableNumber(priceData.marketCap ?? financialData.marketCap),
      beta,
      beta3Year,
      forwardPE: toNullableNumber(keyStatistics.forwardPE ?? summaryDetail.forwardPE),
      priceToBook: toNullableNumber(keyStatistics.priceToBook),
      dividendYield: toNullableNumber(dividendYield),
      earningsQuarterlyGrowth: toNullableNumber(keyStatistics.earningsQuarterlyGrowth ?? financialData.earningsGrowth),
      shortPercentOfFloat: toNullableNumber(keyStatistics.shortPercentOfFloat),
      category: keyStatistics.category || '',
      fundFamily: keyStatistics.fundFamily || '',
      legalType: keyStatistics.legalType || '',
      totalAssets: toNullableNumber(keyStatistics.totalAssets),
      ytdReturn: toNullableNumber(keyStatistics.ytdReturn),
      threeYearAverageReturn: toNullableNumber(keyStatistics.threeYearAverageReturn),
      fiveYearAverageReturn: toNullableNumber(keyStatistics.fiveYearAverageReturn),
      quoteType: priceData.quoteType || '',
      currency: priceData.currency || financialData.financialCurrency || '',
      city: summaryProfile.city || '',
      state: summaryProfile.state || '',
      country: summaryProfile.country || '',
      longBusinessSummary: summaryProfile.longBusinessSummary || '',
    })
  } catch (error) {
    if (requestId !== companyRequestId) return
    resetCompanyInfo()
    companyInfoError.value = true
    console.error('公司基本資料載入失敗:', error)
  } finally {
    if (requestId !== companyRequestId) return
    companyInfoLoading.value = false
  }
}

async function fetchFundHoldings(targetSymbol = symbol.value) {
  const requestId = ++fundHoldingsRequestId
  const activeSymbol = String(targetSymbol || '').trim().toUpperCase()

  if (!activeSymbol) {
    sectorWeightings.value = []
    topHoldings.value = []
    fundHoldingsError.value = false
    fundHoldingsLoading.value = false
    return
  }

  fundHoldingsLoading.value = true
  fundHoldingsError.value = false

  try {
    const data = await api.get(`/api/yahoo/fund-holdings?symbol=${encodeURIComponent(activeSymbol)}`)
    if (requestId !== fundHoldingsRequestId) return
    sectorWeightings.value = Array.isArray(data?.sectorWeightings) ? data.sectorWeightings : []
    topHoldings.value = Array.isArray(data?.holdings) ? data.holdings : []
  } catch (error) {
    if (requestId !== fundHoldingsRequestId) return
    sectorWeightings.value = []
    topHoldings.value = []
    fundHoldingsError.value = true
    console.error('基金持股資料載入失敗:', error)
  } finally {
    if (requestId !== fundHoldingsRequestId) return
    fundHoldingsLoading.value = false
  }
}

function openAssetProfile(targetSymbol) {
  const nextSymbol = String(targetSymbol || '').trim().toUpperCase()
  if (!nextSymbol) return
  router.push({ name: 'asset', params: { symbol: nextSymbol } })
}

function addComparisonBySymbol(payload) {
  if (isComparisonDisabled.value) {
    setComparisonNotice('comparisonDisabledForCandlestick')
    return
  }

  const nextSymbol = String(payload?.symbol || '').trim().toUpperCase()
  if (!nextSymbol) return

  const primarySymbol = String(symbol.value || '').trim().toUpperCase()
  if (nextSymbol === primarySymbol) {
    setComparisonNotice('comparisonCannotMatchPrimary')
    return
  }

  if (compareSymbols.value.includes(nextSymbol)) {
    setComparisonNotice('comparisonDuplicate')
    return
  }

  if (compareSymbols.value.length >= MAX_COMPARE_SYMBOLS) {
    setComparisonNotice('comparisonMaxReached', { max: MAX_COMPARE_SYMBOLS })
    return
  }

  compareSymbols.value = [...compareSymbols.value, nextSymbol]
  compareNameMap[nextSymbol] = payload.name || nextSymbol
  compareQuery.value = ''
}

function isCardCompared(targetSymbol) {
  return compareSymbols.value.includes(String(targetSymbol || '').trim().toUpperCase())
}

function toggleRecommendationCompare(card) {
  const nextSymbol = String(card?.symbol || '').trim().toUpperCase()
  if (!nextSymbol) return

  if (compareSymbols.value.includes(nextSymbol)) {
    removeComparisonSymbol(nextSymbol)
    return
  }

  addComparisonBySymbol(card)
}

function toLineSeriesFromQuotes(quotes) {
  return quotes
    .filter(item => item?.close !== null && item?.date)
    .map(item => ({
      x: new Date(item.date),
      y: Number(Number(item.close).toFixed(2)),
    }))
    .filter(item => !Number.isNaN(item.x.getTime()) && Number.isFinite(item.y))
    .sort((a, b) => a.x - b.x)
}

function toPriceSeries(points) {
  return points
    .map(point => {
      const pointDate = point.x instanceof Date ? point.x : new Date(point.x)
      const price = Number(point.y)
      if (!Number.isFinite(price) || Number.isNaN(pointDate.getTime())) return null

      return {
        x: pointDate,
        y: Number(price.toFixed(2)),
      }
    })
    .filter(Boolean)
}

const isComparing = computed(() => compareRawSeries.value.some(item => item.data.length))

const areaSeries = computed(() => {
  const merged = []
  const primarySymbol = String(symbol.value || '').toUpperCase() || t('closePrice')
  const primarySeries = toPriceSeries(chartSeries.value[0].data)
  const primaryColor = getSeriesColor(0)
  // 日線各市場的時間戳不同（台股 01:00Z、美股 13:30Z），shared tooltip 只合併 x 完全相同的點，故對齊到 UTC 日界
  const DAY_MS = 86400000
  const toX = currentRange.value === '1d' ? date => date.getTime() : date => Math.floor(date.getTime() / DAY_MS) * DAY_MS
  // 有對比時各線改畫相對區間首日的漲跌 %，價差大的標的才能比較走勢；原價留在 point.price 給 tooltip
  const toPoints = series => isComparing.value
    ? series.map(point => ({ x: toX(point.x), y: (point.y / series[0].y - 1) * 100, price: point.y }))
    : series.map(point => [toX(point.x), point.y])

  if (primarySeries.length) {
    merged.push({
      type: 'area',
      id: 'primary',
      name: primarySymbol,
      data: toPoints(primarySeries),
      color: primaryColor,
      fillColor: {
        linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
        // 同儀表板走勢圖：線下 18% 主色，往下淡到透明
        stops: [[0, 'color-mix(in srgb, var(--p-primary-color) 18%, transparent)'], [1, 'color-mix(in srgb, var(--p-primary-color) 0%, transparent)']],
      },
      lineWidth: 1.5,
    })
  }

  compareRawSeries.value.forEach((item, index) => {
    const priceSeries = toPriceSeries(item.data)
    if (!priceSeries.length) return
    merged.push({
      type: 'line',
      name: item.symbol,
      data: toPoints(priceSeries),
      // 依 compareSymbols 的位置配色，與 chip 色點一致（某檔載入失敗時 compareRawSeries 會少一筆）
      color: getSeriesColor(compareSymbols.value.indexOf(item.symbol) + 1),
      lineWidth: 2,
    })
  })

  // 對比模式的 y 軸是報酬率 %，交易價格對不上，不畫旗標
  if (primarySeries.length && !isComparing.value) {
    const bars = primarySeries.map(point => { const x = toX(point.x); return { ts: x, day: new Date(x).toISOString().slice(0, 10) } })
    const points = tradePoints(bars)
    if (points.length) merged.push(...tradeFlagSeries(points, { onSeries: 'primary', candle: false, names: tradeNames.value }))
  }

  return merged
})

const highAreaOptions = computed(() => {
  const { axis: axisColor, grid: gridColor, tooltipBg, tooltipFg } = chartPalette.value

  const isIntradayView = currentRange.value === '1d'
  const chartLocale = locale.value.startsWith('zh') ? 'zh-TW' : 'en-US'
  const chartDateFormatter = new Intl.DateTimeFormat(
    chartLocale,
    isIntradayView
      ? { hour: '2-digit', minute: '2-digit', hour12: false }
      : locale.value.startsWith('zh')
        ? { month: 'numeric', day: 'numeric' }
        : { month: 'short', day: 'numeric' }
  )

  return {
    chart: { type: 'area', backgroundColor: 'transparent', animation: { duration: 400 } },
    title: { text: null },
    credits: { enabled: false },
    legend: { enabled: false }, // 對比 chip 已帶系列色點，等同圖例
    xAxis: {
      type: 'datetime',
      labels: {
        formatter: function () {
          return chartDateFormatter.format(new Date(this.value))
        },
        style: { fontSize: '12px', color: axisColor },
      },
      lineColor: gridColor,
      tickColor: gridColor,
    },
    yAxis: {
      title: { text: null },
      // 平均成本也算進範圍，成本價在區間外時仍看得到；旗標系列沒有 y 值，排除
      ...yAxisBounds([
        ...areaSeries.value.filter(series => series.type !== 'flags').flatMap(series => series.data.map(point => Number(point.y ?? point[1]))),
        ...(avgCost.value && !isComparing.value ? [avgCost.value] : []),
      ]),
      startOnTick: false,
      endOnTick: false,
      plotLines: isComparing.value
        ? [{ value: 0, color: axisColor, dashStyle: 'Dot', width: 1 }]
        : avgCost.value ? [avgCostPlotLine(avgCost.value, avgCostLabel.value)] : [],
      labels: {
        formatter: function () {
          return isComparing.value ? `${Number(this.value.toFixed(2))}%` : formatAxisPrice(this.value)
        },
        style: { fontSize: '12px', color: axisColor },
      },
      gridLineDashStyle: 'Dash',
      gridLineColor: gridColor,
    },
    tooltip: {
      xDateFormat: isIntradayView ? '%Y/%m/%d %H:%M' : '%Y/%m/%d',
      valueDecimals: 2,
      shared: true,
      ...(isComparing.value && {
        pointFormatter: function () {
          const pct = `${this.y >= 0 ? '+' : ''}${this.y.toFixed(2)}%`
          return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${pct}</b> (${this.price.toFixed(2)})<br/>`
        },
      }),
      backgroundColor: tooltipBg,
      style: { color: tooltipFg },
    },
    plotOptions: {
      series: {
        marker: { enabled: false },
        states: { inactive: { enabled: false } },
      },
      area: {
        threshold: null,
        softThreshold: false,
        states: { hover: { enabled: true } },
      },
    },
    series: areaSeries.value,
  }
})

const sectorWeightingsData = computed(() => sectorWeightings.value
  .map(item => {
    const meta = SECTOR_META[item.sector]
    const weight = Number(item.weight)
    if (!meta || !Number.isFinite(weight) || weight <= 0) return null
    return {
      name: t(meta.labelKey),
      value: Number((weight * 100).toFixed(2)),
      color: isDark.value ? meta.dark : meta.light,
    }
  })
  .filter(Boolean)
  .sort((a, b) => b.value - a.value))

const sectorTreemapOptions = computed(() => {
  const labelColor = '#ffffff'
  const { tooltipBg, tooltipFg, border: borderColor } = chartPalette.value

  return {
    chart: { type: 'treemap', backgroundColor: 'transparent', animation: { duration: 400 } },
    title: { text: null },
    credits: { enabled: false },
    legend: { enabled: false },
    tooltip: {
      backgroundColor: tooltipBg,
      style: { color: tooltipFg },
      formatter: function () {
        return `<b>${this.point.name}</b><br/>${this.point.value.toFixed(2)}%`
      },
    },
    series: [{
      type: 'treemap',
      layoutAlgorithm: 'squarified',
      alternateStartingDirection: true,
      borderColor,
      borderWidth: 2,
      dataLabels: {
        enabled: true,
        style: {
          color: labelColor,
          textOutline: '1px rgba(0,0,0,0.45)',
          fontSize: '12px',
          fontWeight: '500',
        },
        formatter: function () {
          return `${this.point.name}<br/>${this.point.value.toFixed(1)}%`
        },
      },
      data: sectorWeightingsData.value,
    }],
  }
})

// 前十大持股用單一藍色系依權重深淺呈現（權重也已經用方塊大小表達，顏色只是加強視覺對比）
const HOLDING_COLOR_STOPS = {
  light: ['#cde2fb', '#0d366b'],
  dark: ['#173963', '#7fb2f5'],
}

function interpolateHoldingColor(ratio, mode) {
  const [fromHex, toHex] = HOLDING_COLOR_STOPS[mode]
  const from = [1, 3, 5].map(i => parseInt(fromHex.slice(i, i + 2), 16))
  const to = [1, 3, 5].map(i => parseInt(toHex.slice(i, i + 2), 16))
  const mixed = from.map((channel, i) => Math.round(channel + (to[i] - channel) * ratio))
  return `#${mixed.map(v => v.toString(16).padStart(2, '0')).join('')}`
}

const topHoldingsData = computed(() => {
  const rows = topHoldings.value
    .map(item => {
      const weight = Number(item.weight)
      if (!item.symbol || !Number.isFinite(weight) || weight <= 0) return null
      return { symbol: item.symbol, name: item.name || item.symbol, value: Number((weight * 100).toFixed(2)) }
    })
    .filter(Boolean)
    .sort((a, b) => b.value - a.value)

  const maxValue = rows.length ? rows[0].value : 0
  const mode = isDark.value ? 'dark' : 'light'

  return rows.map(row => ({
    ...row,
    color: interpolateHoldingColor(maxValue > 0 ? row.value / maxValue : 0, mode),
  }))
})

const topHoldingsTreemapOptions = computed(() => {
  const labelColor = '#ffffff'
  const { tooltipBg, tooltipFg, border: borderColor } = chartPalette.value

  return {
    chart: { type: 'treemap', backgroundColor: 'transparent', animation: { duration: 400 } },
    title: { text: null },
    credits: { enabled: false },
    legend: { enabled: false },
    tooltip: {
      backgroundColor: tooltipBg,
      style: { color: tooltipFg },
      formatter: function () {
        return `<b>${this.point.symbol}</b> ${this.point.name}<br/>${this.point.value.toFixed(2)}%`
      },
    },
    series: [{
      type: 'treemap',
      layoutAlgorithm: 'squarified',
      alternateStartingDirection: true,
      borderColor,
      borderWidth: 2,
      dataLabels: {
        enabled: true,
        style: {
          color: labelColor,
          textOutline: '1px rgba(0,0,0,0.45)',
          fontSize: '12px',
          fontWeight: '500',
        },
        formatter: function () {
          return `${this.point.symbol}<br/>${this.point.value.toFixed(1)}%`
        },
      },
      data: topHoldingsData.value.map(row => ({ name: row.name, symbol: row.symbol, value: row.value, color: row.color })),
    }],
  }
})

async function fetchComparisonData(period1, period2) {
  if (chartType.value !== 'area') return

  if (!compareSymbols.value.length) {
    compareRawSeries.value = []
    setComparisonNotice()
    return
  }

  const requestId = ++compareRequestId
  const targetSymbols = [...compareSymbols.value]

  try {
    const settled = await Promise.allSettled(
      targetSymbols.map(item => api.get(`/api/yahoo/chart?symbol=${encodeURIComponent(item)}&period1=${period1}&period2=${period2}`))
    )

    if (requestId !== compareRequestId) return

    let failedCount = 0
    const nextSeries = []

    settled.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        failedCount += 1
        return
      }

      const itemSymbol = targetSymbols[index]
      const quotes = result.value?.quotes || []
      const lineData = toLineSeriesFromQuotes(quotes)

      if (!lineData.length) {
        failedCount += 1
        return
      }

      nextSeries.push({
        symbol: itemSymbol,
        name: compareNameMap[itemSymbol] || itemSymbol,
        data: lineData,
      })
    })

    compareRawSeries.value = nextSeries

    if (failedCount > 0) {
      setComparisonNotice('comparisonPartialLoadFailed', { count: failedCount })
    } else if (!nextSeries.length) {
      setComparisonNotice('comparisonNoData')
    } else {
      setComparisonNotice()
    }
  } catch (error) {
    if (requestId !== compareRequestId) return
    compareRawSeries.value = []
    console.error('對比資料載入失敗:', error)
    setComparisonNotice('comparisonLoadFailed')
  }
}

function syncComparisonData() {
  if (chartType.value === 'candlestick') {
    if (compareSymbols.value.length) {
      setComparisonNotice('comparisonDisabledForCandlestick')
    }
    return
  }

  if (currentRange.value === '1d') {
    if (compareSymbols.value.length) {
      setComparisonNotice('comparisonDisabledFor1d')
    }
    return
  }

  const { period1, period2 } = periodRange(currentRange.value)
  fetchComparisonData(period1, period2)
}

async function fetchChartData(targetSymbol) {
  const requestId = ++mainRequestId
  // 一次抓取最大區間（5年）的原始資料，各時間範圍按鈕改為在前端切片計算，避免每次切換都重打 API
  const { period1, period2 } = periodRange('5y')
  const activeSymbol = String(targetSymbol || symbol.value || '').toUpperCase()
  quoteLoading.value = true

  try {
    const data = await api.get(`/api/yahoo/chart?symbol=${encodeURIComponent(activeSymbol)}&period1=${period1}&period2=${period2}`)
    if (requestId !== mainRequestId) return

    const quotes = data?.quotes || []
    const meta = data?.meta || {}

    Object.assign(info, {
      fullName: meta.longName || activeSymbol,
      regularMarketPrice: meta.regularMarketPrice || 0,
      regularMarketDayHigh: meta.regularMarketDayHigh || 0,
      regularMarketDayLow: meta.regularMarketDayLow || 0,
      regularMarketTime: meta.regularMarketTime || '',
      // meta.chartPreviousClose 是整段 5 年區間起點前的收盤價，不是昨收；改取倒數第二根日 K 的收盤
      chartPreviousClose: quotes.map(q => q?.close).filter(Number.isFinite).at(-2) || 0,
      fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh || 0,
      fiftyTwoWeekLow: meta.fiftyTwoWeekLow || 0,
      fullExchangeName: meta.fullExchangeName || '',
      regularMarketVolume: meta.regularMarketVolume || 0,
      currency: meta.currency || '',
      timezone: meta.timezone || '',
      exchangeTimezoneName: meta.exchangeTimezoneName || '',
      tradingStart: meta.currentTradingPeriod?.regular?.start || '',
      tradingEnd: meta.currentTradingPeriod?.regular?.end || '',
    })

    rawQuotes.value = quotes
    splits.value = data?.events?.splits || []
  } catch (error) {
    if (requestId !== mainRequestId) return
    rawQuotes.value = []
    splits.value = []
    compareRawSeries.value = []
    console.error('取得資料失敗:', error)
    if (compareSymbols.value.length) {
      setComparisonNotice('comparisonLoadFailed')
    }
  } finally {
    if (requestId === mainRequestId) quoteLoading.value = false
  }
}

// 1D 區間走勢圖使用當日 5 分鐘線圖，與其餘區間共用的 5 年日線資料分開抓取
async function fetchIntradayChartData(targetSymbol) {
  const requestId = ++intradayRequestId
  const { period1, period2 } = getIntradayPeriodRange()
  const activeSymbol = String(targetSymbol || symbol.value || '').toUpperCase()
  intradayLoading.value = true

  try {
    const data = await api.get(`/api/yahoo/chart?symbol=${encodeURIComponent(activeSymbol)}&period1=${period1}&period2=${period2}&interval=5m`)
    if (requestId !== intradayRequestId) return

    rawIntradayQuotes.value = extractLatestSessionQuotes(data?.quotes || [])
  } catch (error) {
    if (requestId !== intradayRequestId) return
    rawIntradayQuotes.value = []
    console.error('取得當日走勢資料失敗:', error)
  } finally {
    if (requestId === intradayRequestId) intradayLoading.value = false
  }
}

function removeComparisonSymbol(targetSymbol) {
  compareSymbols.value = compareSymbols.value.filter(item => item !== targetSymbol)
  delete compareNameMap[targetSymbol]
}

function clearComparisonSymbols() {
  compareSymbols.value = []
  compareRawSeries.value = []
  setComparisonNotice()
}

// ponytail: 與 DashboardView 同一行格式化，未抽共用 util
const formatUpdatedAt = iso => new Date(iso).toLocaleString(locale.value.startsWith('zh') ? 'zh-TW' : 'en-US', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

watch(symbol, nextSymbol => {
  const normalized = String(nextSymbol || '').toUpperCase()
  compareSymbols.value = compareSymbols.value.filter(item => item !== normalized)
  fetchRecommendedSymbols(normalized)
  fetchCompanyBasicInfo(normalized)
  fetchFundHoldings(normalized)
}, { immediate: true })

watch(symbol, nextSymbol => {
  fetchChartData(nextSymbol)
  if (currentRange.value === '1d') fetchIntradayChartData(nextSymbol)
}, { immediate: true })

watch(currentRange, nextRange => {
  if (nextRange === '1d') fetchIntradayChartData()
})

watch([currentRange, chartType], () => {
  syncComparisonData()
}, { immediate: true })

watch(compareSymbols, () => {
  syncComparisonData()
}, { deep: true })
</script>

<style scoped>
.chart-container {
  max-width: 100%;
  margin: 1rem auto;
}

.controls {
  margin-bottom: 1rem;
}

.compare-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  border: 1px solid var(--p-surface-300, #d1d5db);
  border-radius: 9999px;
  padding: 0.35rem 0.6rem;
  font-size: 0.75rem;
  line-height: 1;
  cursor: pointer;
  transition: all 0.2s ease;
}

.compare-chip:hover {
  background: var(--p-content-hover-background);
}

.compare-chip--static,
.compare-chip--static:hover {
  cursor: default;
  border-color: var(--p-surface-300, #d1d5db);
  color: inherit;
  background: transparent;
}

.compare-popover {
  width: min(22rem, calc(100vw - 2rem));
}

.compare-popover-heading {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.25rem 1.25rem 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--p-text-muted-color);
}

/* 清單項目同 PortfolioPicker：圓角、左右留白、文字略暗；hover／鍵盤焦點淡灰底，已選取不加底色（靠左邊的勾勾） */
/* 已選取（含已選取＋焦點）狀態 PrimeVue 用自己的元件變數上主色底與主色字，直接覆寫變數才蓋得掉 */
.compare-listbox {
  --p-listbox-option-selected-background: transparent;
  --p-listbox-option-selected-color: color-mix(in srgb, var(--p-text-color) 82%, transparent);
  --p-listbox-option-selected-focus-background: var(--p-content-hover-background);
  --p-listbox-option-selected-focus-color: var(--p-text-color);
}
.compare-listbox :deep(.p-listbox-list) {
  padding: 0 0.5rem 0.5rem;
}
.compare-listbox :deep(.p-listbox-option) {
  border-radius: 0.5rem;
  padding: 0.625rem 0.75rem;
  color: color-mix(in srgb, var(--p-text-color) 82%, transparent);
}
.compare-listbox :deep(.p-listbox-option.p-listbox-option-selected) {
  background: transparent;
  color: color-mix(in srgb, var(--p-text-color) 82%, transparent);
}
.compare-listbox :deep(.p-listbox-option:not(.p-disabled):hover),
.compare-listbox :deep(.p-listbox-option.p-focus) {
  background: var(--p-content-hover-background);
  color: var(--p-text-color);
}

.compare-chip-dot {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 2px;
  margin-right: 0.4rem;
  flex-shrink: 0;
}

.chart-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
  margin-right: -0.75rem;
}

.chart-toolbar--left {
  margin-right: 0;
  margin-left: -0.75rem;
}

.wheel-hint {
  position: absolute;
  top: 40%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 0.4rem 0.8rem;
  border-radius: 0.5rem;
  background: rgb(0 0 0 / 0.65);
  color: #fff;
  font-size: 0.8125rem;
  pointer-events: none;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.toolbar-divider {
  width: 1px;
  height: 1.25rem;
  margin: 0 0.25rem;
  background: var(--p-content-border-color);
}

/* K 線週期：緊湊 */
.candle-period .seg__btn {
  padding: 0.3rem 0.75rem;
  font-size: 0.8125rem;
  font-weight: 500;
}

/* 指標選單做成文字按鈕外觀 */
.indicator-select.p-multiselect,
.indicator-select.p-multiselect:not(.p-disabled):hover,
.indicator-select.p-multiselect:not(.p-disabled).p-focus {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.indicator-select.p-multiselect:not(.p-disabled):hover {
  background: var(--p-button-text-secondary-hover-background);
}

.indicator-select :deep(.p-multiselect-label) {
  padding-inline: 0.75rem 0.25rem;
  color: var(--p-button-text-secondary-color);
  font-size: 0.875rem;
}

.indicator-select :deep(.p-multiselect-dropdown) {
  width: auto;
  padding-right: 0.75rem;
  color: var(--p-button-text-secondary-color);
}

.indicator-count {
  min-width: 1.125rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.125rem;
  text-align: center;
}

.chart-toolbar .pi {
  font-size: 0.8rem;
}

.chart-toolbar .pi-chevron-down,
.chart-toolbar .pi-chevron-up {
  font-size: 0.625rem;
}

:global(.chart-type-item--active .p-menu-item-content) {
  color: var(--p-primary-color);
  font-weight: 500;
}

.trending-list {
  display: flex;
  flex-direction: column;
}

.trending-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 4.5rem auto 1.75rem;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.25rem;
  border-bottom: 1px dashed var(--p-content-border-color);
  cursor: pointer;
}

.trending-row:last-child {
  border-bottom: 0;
}

.trending-row:hover {
  background: color-mix(in srgb, var(--p-primary-color) 6%, transparent);
}

.trending-spark {
  width: 4.5rem;
  height: 1.75rem;
}

.trending-watch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  color: var(--p-text-muted-color);
  cursor: pointer;
}

.trending-watch:hover {
  background: var(--p-content-hover-background);
}

.trending-watch--active {
  color: #f59e0b;
}

/* 有滑鼠的裝置 hover 該列才顯示星號；觸控裝置沒有 hover，維持常駐 */
@media (hover: hover) {
  .trending-watch {
    opacity: 0;
  }

  .trending-row:hover .trending-watch,
  .trending-row:focus-within .trending-watch {
    opacity: 1;
  }
}

.recommend-growth-neutral {
  color: var(--p-text-muted-color, #64748b);
}

.company-link {
  color: var(--p-primary-color);
  text-decoration: underline;
  text-underline-offset: 2px;
  word-break: break-all;
}

.company-summary {
  color: var(--p-text-muted-color, #64748b);
  line-clamp: 4;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.45;
}
</style>