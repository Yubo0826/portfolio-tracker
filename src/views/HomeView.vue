<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/composables/useTheme'

// 本頁不用 PrimeVue 元件與 --p-* 色票，全部走本頁自己的 --lp-* 變數（深淺色各一組，見 style）

const auth = useAuthStore()
// 跟 App 共用主題設定（預設跟隨系統）；landing 頂欄的日／月按鈕切換
const { isDark, setTheme } = useTheme()
const router = useRouter()
const { locale, t } = useI18n()
const year = new Date().getFullYear()

// 已登入（含從本頁登入）就直接進 dashboard
watch(
  () => [auth.authReady, auth.user.uid],
  ([ready, uid]) => {
    if (ready && uid !== 'demo-user') router.replace('/dashboard')
  },
  { immediate: true }
)

const toggleLanguage = () => {
  locale.value = locale.value === 'en' ? 'zh' : 'en'
  localStorage.setItem('locale', locale.value)
}
const openDemo = () => router.push('/dashboard')
// 頂欄錨點：自己平滑捲動（原生 #hash 跳轉是瞬間的，也會經過 router 的 scrollBehavior）。
// 停點由各 section 的 scroll-margin-top 決定，不會被浮動頂欄蓋住；「減少動態效果」時直接跳
// 導覽膠囊：在頁面頂端時透明，往下捲才出現毛玻璃
const scrolled = ref(false)
const onScroll = () => { scrolled.value = window.scrollY > 8 }
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))
const scrollToSection = (id) => {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
}

/* ── 產品畫面分頁（截圖為展示帳號資料，public/landing/*.webp） ── */
const tabs = ['overview', 'rebalance', 'dividends', 'backtest']
const shots = { overview: 'dashboard', rebalance: 'rebalancing', dividends: 'dividends', backtest: 'backtesting' }
const activeTab = ref('overview')
// 每個分頁兩張浮動卡片：a 在左下、b 在右上；文字在 lang.yaml 的 landing.product.floats，數字取自該分頁截圖
const floats = {
  overview: [
    { slot: 'a', icon: 'pi-percentage', tone: 'up' },
    { slot: 'b', icon: 'pi-wallet', tone: 'up', sub: true },
  ],
  rebalance: [
    { slot: 'a', icon: 'pi-envelope', tone: 'warn', sub: true },
    { slot: 'b', icon: 'pi-sync', tone: 'down', sub: true },
  ],
  dividends: [
    { slot: 'a', icon: 'pi-calendar', tone: 'plain' },
    { slot: 'b', icon: 'pi-dollar', tone: 'up', sub: true },
  ],
  backtest: [
    { slot: 'a', icon: 'pi-chart-line', tone: 'up', sub: true },
    { slot: 'b', icon: 'pi-arrow-down-right', tone: 'down', sub: true },
  ],
}
const tabEls = ref([])

// 方向鍵在分頁間移動（WAI-ARIA tabs 慣例）
function onTabKey(e, i) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const next = (i + step + tabs.length) % tabs.length
  activeTab.value = tabs[next]
  tabEls.value[next]?.focus()
}

/* ── 捲動進場：元素進入畫面才播放；不支援或「減少動態」時什麼都不做，內容維持原樣可見 ──
   v-reveal="{ delay: ms, kind: 'up' | 'zoom' | 'side' }"，預設 up */
const canReveal = typeof window !== 'undefined'
  && 'IntersectionObserver' in window
  && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
let revealObserver
const vReveal = {
  mounted(el, { value = {} }) {
    if (!canReveal) return
    revealObserver ??= new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) show(entry.target)
      // 從畫面下方直接跳到上方（錨點、快速捲動）不會觸發交會，順便把已捲過頭的一起顯示
      for (const pending of revealPending) if (pending.getBoundingClientRect().bottom < 0) show(pending)
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.05 })
    el.classList.add('lp-reveal', `lp-reveal--${value.kind || 'up'}`)
    el.style.setProperty('--lp-delay', `${value.delay || 0}ms`)
    revealPending.add(el)
    revealObserver.observe(el)
  },
  unmounted(el) {
    revealPending.delete(el)
    revealObserver?.unobserve(el)
  },
}
const revealPending = new Set()
function show(el) {
  el.classList.add('is-in')
  revealPending.delete(el)
  revealObserver.unobserve(el)
}

/* ── 功能區：兩欄清單（圖示＋標題＋說明），項目間細線分隔；圖示統一用主色 ── */
const features = [
  { key: 'alert', icon: 'pi-envelope' },
  { key: 'currency', icon: 'pi-arrow-right-arrow-left' },
  { key: 'import', icon: 'pi-upload' },
  { key: 'watchlist', icon: 'pi-star' },
  { key: 'fx', icon: 'pi-dollar' },
  { key: 'analysis', icon: 'pi-chart-pie' },
]
</script>

<template>
  <div class="lp" :class="{ 'lp--en': locale === 'en' }">
    <header class="lp-wrap lp-header">
      <!-- 已經在首頁，logo 不做成連結（點了不跳轉也不重新整理） -->
      <div class="lp-brand">
        <img src="/stockbar-logo.svg" alt="" width="28" height="28" />
        <span>Stock<span class="lp-accent">Bar</span></span>
      </div>
      <nav class="lp-nav" :class="{ 'is-scrolled': scrolled }" :aria-label="t('landing.nav.product')">
        <a href="#product" @click.prevent="scrollToSection('product')">{{ t('landing.nav.product') }}</a>
        <a href="#features" @click.prevent="scrollToSection('features')">{{ t('landing.nav.features') }}</a>
        <RouterLink to="/user-guide">{{ t('landing.nav.guide') }}</RouterLink>
      </nav>
      <div class="lp-header__end">
        <RouterLink to="/user-guide" class="lp-link lp-guide-mobile">{{ t('landing.nav.guide') }}</RouterLink>
        <button
          type="button"
          class="lp-link"
          :aria-label="t(isDark ? 'landing.toLight' : 'landing.toDark')"
          :title="t(isDark ? 'landing.toLight' : 'landing.toDark')"
          @click="setTheme(isDark ? 'light' : 'dark')"
        >
          <i class="pi" :class="isDark ? 'pi-sun' : 'pi-moon'" aria-hidden="true"></i>
        </button>
        <button type="button" class="lp-link" @click="toggleLanguage">
          <i class="pi pi-globe" aria-hidden="true"></i>{{ locale === 'en' ? '中文' : 'EN' }}
        </button>
        <button type="button" class="lp-btn lp-btn--light lp-btn--sm" @click="auth.login">{{ t('landing.login') }}</button>
      </div>
    </header>

    <main v-if="auth.authReady">
      <!-- Hero：兩色標題＋底部發光弧線 -->
      <section class="lp-hero">
        <div class="lp-wrap lp-hero__inner">
          <h1 v-reveal class="lp-hero__title">
            <span class="block">{{ t('landing.heroLine1') }}</span>
            <span class="lp-hero__grad">{{ t('landing.heroLine2') }}</span>
          </h1>
          <p v-reveal="{ delay: 120 }" class="lp-hero__sub">{{ t('landing.heroSubtitle') }}</p>
          <div v-reveal="{ delay: 240 }" class="lp-actions">
            <button type="button" class="lp-btn lp-btn--accent" @click="auth.login">
              <i class="pi pi-google" aria-hidden="true"></i>{{ t('landing.signIn') }}
            </button>
            <button type="button" class="lp-btn lp-btn--glow" @click="openDemo">
              <span class="lp-btn__inner">{{ t('landing.tryDemo') }}<i class="pi pi-arrow-right" aria-hidden="true"></i></span>
            </button>
          </div>
        </div>
        <div class="lp-horizon" aria-hidden="true"></div>
      </section>

      <!-- 產品畫面：分頁切換＋截圖 -->
      <section id="product" class="lp-wrap lp-section">
        <h2 v-reveal class="lp-h2">{{ t('landing.product.title1') }}<span class="lp-accent">{{ t('landing.product.title2') }}</span><svg class="lp-h2__icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg></h2>
        <p v-reveal="{ delay: 100 }" class="lp-lead">{{ t('landing.product.subtitle') }}</p>

        <div v-reveal="{ delay: 200 }" class="lp-tabs" role="tablist" :aria-label="t('landing.nav.product')">
          <button
            v-for="(tab, i) in tabs"
            :id="`lp-tab-${tab}`"
            :key="tab"
            :ref="(el) => (tabEls[i] = el)"
            type="button"
            role="tab"
            class="lp-tab"
            :class="{ 'is-active': activeTab === tab }"
            :aria-selected="activeTab === tab"
            aria-controls="lp-panel"
            :tabindex="activeTab === tab ? 0 : -1"
            @click="activeTab = tab"
            @keydown="onTabKey($event, i)"
          >{{ t(`landing.product.tabs.${tab}.label`) }}</button>
        </div>

        <div id="lp-panel" class="lp-showcase" role="tabpanel" :aria-labelledby="`lp-tab-${activeTab}`">
          <figure v-reveal="{ kind: 'zoom' }" class="lp-frame">
            <div class="lp-frame__screen">
              <Transition name="lp-swap" mode="out-in">
                <img
                  :key="activeTab"
                  :src="`/landing/${shots[activeTab]}${locale === 'en' ? '-en' : ''}.webp`"
                  :alt="t(`landing.product.tabs.${activeTab}.title`)"
                  width="2400"
                  height="1500"
                  decoding="async"
                />
              </Transition>
              <!-- 浮動卡片：把截圖裡的重點數字放大、疊在外框邊緣做出層次（參考 Plaid）。數字取自同一張截圖，內容與截圖重複所以對螢幕閱讀器隱藏 -->
              <Transition name="lp-swap" mode="out-in">
                <div :key="activeTab" class="lp-floats" aria-hidden="true">
                  <div v-for="f in floats[activeTab]" :key="f.slot" class="lp-float" :class="`lp-float--${f.slot}`">
                    <span class="lp-float__icon"><i class="pi" :class="f.icon"></i></span>
                    <div>
                      <div class="lp-float__label">{{ t(`landing.product.floats.${activeTab}.${f.slot}.label`) }}</div>
                      <div class="lp-float__value" :class="`is-${f.tone}`">{{ t(`landing.product.floats.${activeTab}.${f.slot}.value`) }}</div>
                      <div v-if="f.sub" class="lp-float__sub">{{ t(`landing.product.floats.${activeTab}.${f.slot}.sub`) }}</div>
                    </div>
                  </div>
                </div>
              </Transition>
            </div>
            <figcaption>{{ t('landing.product.demoNote') }}</figcaption>
          </figure>
          <!-- 進場動畫掛在外層：內層會隨分頁重掛，掛在內層會每切一次就重播 -->
          <div v-reveal="{ delay: 150, kind: 'side' }">
            <Transition name="lp-swap" mode="out-in">
              <div :key="activeTab" class="lp-showcase__copy">
                <h3>{{ t(`landing.product.tabs.${activeTab}.title`) }}</h3>
                <ul>
                  <li v-for="n in 3" :key="n">{{ t(`landing.product.tabs.${activeTab}.p${n}`) }}</li>
                </ul>
              </div>
            </Transition>
          </div>
        </div>
      </section>

      <!-- 其他功能 -->
      <section id="features" class="lp-wrap lp-section lp-band lp-feats">
        <h2 v-reveal class="lp-h2 lp-feats__title">{{ t('landing.features.title1') }}<span class="lp-accent">{{ t('landing.features.title2') }}</span><svg class="lp-h2__icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg></h2>
        <ul class="lp-feats__grid">
          <li v-for="(f, i) in features" :key="f.key" v-reveal="{ delay: (i % 2) * 90 + Math.floor(i / 2) * 60 }" class="lp-feats__item">
            <span class="lp-feats__icon" aria-hidden="true"><i class="pi" :class="f.icon"></i></span>
            <div>
              <h3>{{ t(`landing.features.items.${f.key}.title`) }}</h3>
              <p>{{ t(`landing.features.items.${f.key}.desc`) }}</p>
            </div>
          </li>
        </ul>
      </section>

      <!-- 收尾 CTA -->
      <section class="lp-wrap">
        <div v-reveal="{ kind: 'zoom' }" class="lp-cta">
          <h2 class="lp-h2">{{ t('landing.cta.title') }}</h2>
          <p class="lp-lead">{{ t('landing.cta.subtitle') }}</p>
          <div class="lp-actions">
            <button type="button" class="lp-btn lp-btn--accent" @click="auth.login">
              <i class="pi pi-google" aria-hidden="true"></i>{{ t('landing.signIn') }}
            </button>
            <button type="button" class="lp-btn lp-btn--glow" @click="openDemo">
              <span class="lp-btn__inner">{{ t('landing.tryDemo') }}<i class="pi pi-arrow-right" aria-hidden="true"></i></span>
            </button>
          </div>
        </div>
      </section>
    </main>
    <div v-else class="min-h-screen"></div>

    <footer class="lp-wrap lp-footer">
      &copy; {{ year }} StockBar ·
      <RouterLink to="/privacy" class="lp-footer__link">{{ t('privacyPolicy') }}</RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.lp {
  /* 區塊之間的統一間距（各區塊上方、CTA 卡片上方都用它） */
  --lp-gap: clamp(4rem, 8vw, 6rem);
  /* hero 弧線：寬度、頂點露出的高度（寬 ÷ 3 × 22%，見 .lp-horizon 的 aspect-ratio 與 translate），
     以及弧線上下各留的距離。按鈕→弧線、弧線→下一段標題都等於 --hz-gap，弧線永遠在正中間 */
  --hz-w: max(160vw, 1100px);
  --hz-top: calc(var(--hz-w) / 3 * 0.22);
  --hz-gap: clamp(4rem, 6vw, 6.5rem);
  --lp-bg: #08080a;
  --lp-raised: #111114;
  --lp-raised-2: #17171b;
  /* 疊加用的基底色（白/黑），線條、hover 底色都以它加透明度組出來 */
  --lp-ink: 255 255 255;
  --lp-line: rgb(var(--lp-ink) / 0.08);
  --lp-line-strong: rgb(var(--lp-ink) / 0.14);
  --lp-text: #f4f4f5;
  --lp-muted: #a1a1aa;
  /* accent 是填色（按鈕、亮線）；accent-text 是文字用的黃，淺色底要加深才讀得到 */
  --lp-accent: #ffb800;
  --lp-accent-text: #ffb800;
  --lp-on-accent: #1b1b21;
  --lp-up: #4ade80;
  --lp-down: #f87171;
  --lp-warn: #fb923c;
  --lp-float-bg: rgb(23 23 27 / 0.82);
  --lp-btn-light-hover: #fff;
  --lp-glass: rgb(17 17 20 / 0.6);
  --lp-hero-grad: linear-gradient(100deg, #ffe08a 0%, #ffb800 45%, #ff8a3d 100%);
  /* 標題字：英文 Inter（參考 Linear），中文 Noto Sans TC 粗體（參考 Slack）。
     landing 標題例外超過 500：中文 700、英文 510（見下方 .lp--en），app 內仍維持設計規範的 500 上限 */
  --lp-font-heading: 'Inter', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif;
  min-height: 100vh;
  /* 參考圖右上角落下的柔光，只在頁首 */
  background:
    radial-gradient(900px 640px at 100% 0%, rgb(255 244 224 / 0.3), rgb(255 200 90 / 0.08) 40%, transparent 70%) no-repeat,
    var(--lp-bg);
  color: var(--lp-text);
  color-scheme: dark;
  overflow-x: clip;
}
.lp ::selection {
  background: rgb(255 184 0 / 0.35);
  color: #fff;
}
.lp :focus-visible {
  outline: 2px solid var(--lp-accent-text);
  outline-offset: 3px;
}
.lp-accent {
  color: var(--lp-accent-text);
}
.lp-wrap {
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-inline: 1rem;
}
@media (min-width: 640px) {
  .lp-wrap {
    padding-inline: 1.5rem;
  }
}

/* ── Header ── */
.lp-header {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 1.25rem;
}
/* 導覽膠囊浮在上方，錨點跳轉時標題不要被它蓋住 */
.lp section[id] {
  scroll-margin-top: 5rem;
}
.lp-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.5rem;
  font-weight: 800; /* 品牌字例外，同 app 側欄 */
  letter-spacing: -0.04em;
  color: var(--lp-text);
}
/* 導覽膠囊：固定浮在畫面上方中央；logo 與右側按鈕留在一般頂欄、跟著頁面捲走。
   在頁面頂端時透明，往下捲（.is-scrolled）才淡入毛玻璃（參考 Plaid）。top 對齊頂欄那一列的垂直中心 */
.lp-nav {
  display: none;
  gap: 0.25rem;
  padding: 0.25rem;
  border: 1px solid transparent; /* 先佔好外框寬度，切換時不位移 */
  border-radius: 999px;
  transition: background-color 0.3s, border-color 0.3s, box-shadow 0.3s, backdrop-filter 0.3s;
}
.lp-nav.is-scrolled {
  border-color: var(--lp-line-strong);
  background: var(--lp-glass);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: 0 10px 30px -12px rgb(0 0 0 / 0.35);
}
@media (min-width: 768px) {
  .lp-nav {
    display: flex;
    position: fixed;
    top: 1.125rem;
    left: 50%;
    z-index: 30;
    transform: translateX(-50%);
  }
}
.lp-nav a {
  padding: 0.375rem 0.875rem;
  border-radius: 999px;
  font-size: 0.8125rem;
  color: var(--lp-muted);
  transition: color 0.2s, background-color 0.2s;
}
.lp-nav a:hover {
  color: var(--lp-text);
  background: rgb(var(--lp-ink) / 0.06);
}
.lp-header__end {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.lp-link {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.8125rem;
  color: var(--lp-muted);
  cursor: pointer;
  transition: color 0.2s;
}
/* 手機版導覽藏起來時才顯示（Tailwind 的 md:hidden 會被 .lp-link 的 display 蓋掉） */
@media (min-width: 768px) {
  .lp-guide-mobile {
    display: none;
  }
}
.lp-link:hover {
  color: var(--lp-text);
}

/* ── 按鈕：膠囊形 ── */
.lp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 2.75rem;
  padding-inline: 1.375rem;
  border-radius: 999px;
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s, transform 0.2s;
}
.lp-btn:active {
  transform: translateY(1px);
}
.lp-btn--sm {
  height: 2.25rem;
  padding-inline: 1rem;
  font-size: 0.8125rem;
}
.lp-btn--accent {
  background: var(--lp-accent);
  color: var(--lp-on-accent);
  box-shadow: 0 8px 24px -10px rgb(255 184 0 / 0.6);
}
.lp-btn--accent:hover {
  background: #ffc633;
  box-shadow: 0 10px 30px -10px rgb(255 184 0 / 0.75);
}
.lp-btn--light {
  background: var(--lp-text);
  color: var(--lp-bg);
}
.lp-btn--light:hover {
  background: var(--lp-btn-light-hover);
}
/* 旋轉光邊按鈕：外框是一圈多色漸層，沿外框繞圈（3 秒一圈）；::before 複製同一圈漸層並模糊成外光；
   內層 span 用實心底蓋住中間，只露出 2px 外框。hover 時轉快 */
@property --ang {
  syntax: '<angle>';
  inherits: true; /* ::before 要繼承旋轉中的角度，外光才會跟著轉 */
  initial-value: 0deg;
}
.lp-btn--glow {
  position: relative;
  isolation: isolate;
  padding: 2px;
  background: conic-gradient(from var(--ang), #ffb800, #ff8a3d, #ff4d8d, #8b5cf6, #22d3ee, #ffb800);
  animation: lp-spin 3s linear infinite;
}
.lp-btn--glow::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: inherit;
  filter: blur(10px);
  opacity: 0.55;
}
.lp-btn--glow:hover {
  animation-duration: 1.2s;
}
.lp-btn__inner {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 100%;
  padding-inline: 1.25rem;
  border-radius: inherit;
  background: var(--lp-bg);
  color: var(--lp-text);
}
@keyframes lp-spin {
  to {
    --ang: 360deg;
  }
}
@media (prefers-reduced-motion: reduce) {
  .lp-btn--glow {
    animation: none;
  }
}
.lp-btn .pi {
  font-size: 0.875rem;
}

/* ── 淺色模式：跟 App 的主題設定（html 上沒有 .dark） ──
   截圖外框與示意畫面維持深色（像一台裝置），其餘換成淺色 token */
:global(html:not(.dark) .lp) {
  --lp-bg: #f7f6f2;
  --lp-raised: #ffffff;
  --lp-raised-2: #fbfaf7;
  --lp-ink: 0 0 0;
  --lp-text: #17171b;
  --lp-muted: #5c5c66;
  --lp-accent-text: #a37600;
  --lp-up: #15803d;
  --lp-down: #dc2626;
  --lp-warn: #c2410c;
  --lp-float-bg: rgb(255 255 255 / 0.92);
  --lp-btn-light-hover: #2c2c33;
  --lp-glass: rgb(255 255 255 / 0.65);
  /* 淺色底：漸層整體加深，維持可讀對比 */
  --lp-hero-grad: linear-gradient(100deg, #c48a00 0%, #a37600 45%, #b4530a 100%);
  background:
    radial-gradient(900px 640px at 100% 0%, rgb(255 184 0 / 0.14), rgb(255 200 90 / 0.05) 40%, transparent 70%) no-repeat,
    var(--lp-bg);
  color-scheme: light;
}
/* 弧線的亮白邊在白底看不見，改金黃 */
:global(html:not(.dark) .lp-horizon) {
  border-top-color: #ffb800;
}
:global(html:not(.dark) .lp-cta::before) {
  border-bottom-color: #ffb800;
}
/* 陰影減輕，白底上不要一大片黑 */
:global(html:not(.dark) .lp-frame__screen) {
  border-color: rgb(0 0 0 / 0.12);
  box-shadow:
    0 30px 60px -30px rgb(0 0 0 / 0.35),
    0 30px 90px -50px rgb(255 184 0 / 0.35);
}
:global(html:not(.dark) .lp-float) {
  box-shadow: 0 16px 40px -16px rgb(0 0 0 / 0.25);
}

/* 標題共用：Inter 的 cv01（直腳 1）、ss03（圓角標點），同 Linear */
.lp-hero__title,
.lp-h2,
.lp-showcase__copy h3,
.lp-feats__item h3 {
  font-feature-settings: 'cv01', 'ss03';
}
/* 英文版標題照 Linear：中等字重、字距收緊。中文維持 700 粗體 */
.lp--en .lp-hero__title,
.lp--en .lp-h2 {
  font-weight: 510;
  letter-spacing: -0.022em;
}
.lp--en .lp-showcase__copy h3,
.lp--en .lp-feats__item h3 {
  font-weight: 510;
  letter-spacing: -0.012em;
}

/* ── Hero ── */
.lp-hero {
  position: relative;
  padding-top: clamp(3rem, 8vw, 6rem);
  padding-bottom: calc(var(--hz-top) + var(--hz-gap));
  overflow: hidden;
  text-align: center;
}
.lp-hero__inner {
  position: relative;
  z-index: 1;
}
.lp-hero__title {
  margin-inline: auto;
  max-width: 24ch;
  font-family: var(--lp-font-heading);
  font-size: clamp(2.25rem, 1.2rem + 4vw, 4rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
/* 主標第二行：黃→橘漸層字（參考 Plaid 的漸層主標） */
.lp-hero__grad {
  display: block;
  width: fit-content;
  margin-inline: auto;
  background: var(--lp-hero-grad);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.lp-hero__sub {
  margin: 1.25rem auto 0;
  max-width: 34rem;
  font-size: 1rem;
  line-height: 1.7;
  color: var(--lp-muted);
  text-wrap: balance;
  word-break: keep-all;
}
.lp-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 2rem;
}

/* 地平線：一個超大的橢圓，只露出上緣。亮邊＋向上暈開的光，背後是更暗的弧面 */
.lp-horizon {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: var(--hz-w);
  aspect-ratio: 3 / 1;
  transform: translate(-50%, 78%);
  border-radius: 50%;
  border-top: 2px solid rgb(255 244 214 / 0.95);
  /* 弧面與頁面同色；弧線靠亮邊與向上的光暈 */
  background: radial-gradient(ellipse 50% 12% at 50% 0%, rgb(255 184 0 / 0.12), transparent 80%), var(--lp-bg);
  box-shadow:
    0 -1px 6px 0 rgb(255 226 150 / 0.9),
    0 -6px 24px 0 rgb(255 184 0 / 0.45),
    0 -40px 100px -20px rgb(255 184 0 / 0.3);
}
/* hero 底邊被 overflow 裁切處用漸層收成頁面底色，不留色差接縫 */
.lp-hero::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 3rem;
  background: linear-gradient(to bottom, transparent, var(--lp-bg));
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .lp-horizon {
    animation: lp-rise 1.6s cubic-bezier(0.16, 1, 0.3, 1);
  }
}
@keyframes lp-rise {
  from {
    transform: translate(-50%, 88%);
    opacity: 0.4;
  }
}

/* ── 區塊共用 ── */
.lp-section {
  padding-top: var(--lp-gap);
  text-align: center;
}
/* hero 後的第一段往上拉進弧線下方的暗面：標題離弧線頂點剛好 --hz-gap（弧線越寬、暗面越高、拉越多） */
.lp-hero + .lp-section {
  position: relative;
  z-index: 1;
  padding-top: 0;
  margin-top: calc(var(--hz-gap) - var(--hz-top));
}
.lp-h2 {
  font-family: var(--lp-font-heading);
  font-size: clamp(1.75rem, 1.2rem + 2vw, 2.5rem);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
/* 區塊標題後的上漲走勢線＋箭頭（Lucide trending-up 造型，MIT；裝飾，主色） */
.lp-h2__icon {
  display: inline-block;
  width: 0.8em;
  height: 0.8em;
  margin-left: 0.25em;
  vertical-align: -0.05em;
  fill: none;
  stroke: var(--lp-accent-text);
  stroke-width: 2.25;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.lp-lead {
  margin: 0.875rem auto 0;
  max-width: 34rem;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--lp-muted);
  text-wrap: balance;
  word-break: keep-all;
}

/* ── 分頁 ── */
.lp-tabs {
  display: inline-flex;
  max-width: 100%;
  margin-top: 2rem;
  padding: 0.25rem;
  gap: 0.25rem;
  overflow-x: auto;
  border: 1px solid var(--lp-line);
  border-radius: 999px;
  background: var(--lp-raised);
  scrollbar-width: none;
}
.lp-tab {
  flex-shrink: 0;
  padding: 0.625rem 1.5rem;
  border-radius: 999px;
  font-size: 0.875rem;
  color: var(--lp-muted);
  cursor: pointer;
  transition: color 0.2s, background-color 0.2s;
}
.lp-tab:hover {
  color: var(--lp-text);
}
.lp-tab.is-active {
  background: var(--lp-accent);
  color: var(--lp-on-accent);
  font-weight: 500;
}

/* ── 產品畫面 ── */
.lp-showcase {
  display: grid;
  gap: 2rem;
  margin-top: 2.5rem;
  text-align: left;
  align-items: center;
}
@media (min-width: 1024px) {
  .lp-showcase {
    grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr);
    gap: 3.5rem;
  }
}
.lp-frame {
  margin: 0;
}
/* 厚邊框的「螢幕」：外框比內圖圓角大一圈，像參考圖的圓角機身 */
.lp-frame__screen {
  --bezel: 0.75rem;
  --frame-r: 1.5rem;
  padding: var(--bezel);
  border: 1px solid rgb(var(--lp-ink) / 0.16);
  border-radius: var(--frame-r);
  background: #1a1a1e;
  box-shadow:
    0 1px 0 rgb(var(--lp-ink) / 0.06) inset,
    0 40px 80px -40px rgb(0 0 0 / 0.9),
    0 30px 90px -50px rgb(255 184 0 / 0.25);
}
.lp-frame__screen img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  object-position: top left;
  border-radius: calc(var(--frame-r) - var(--bezel));
  border: 1px solid rgb(0 0 0 / 0.6);
}
@media (min-width: 640px) {
  .lp-frame__screen {
    --bezel: 1.5rem;
    --frame-r: 2.75rem;
  }
}
.lp-frame__screen {
  position: relative;
}
/* ── 浮動卡片：半透明毛玻璃＋深陰影，壓在截圖外框邊緣 ── */
.lp-floats {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.lp-float {
  position: absolute;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--lp-line-strong);
  border-radius: 1rem;
  background: var(--lp-float-bg);
  backdrop-filter: blur(14px);
  box-shadow:
    0 1px 0 rgb(var(--lp-ink) / 0.06) inset,
    0 24px 48px -16px rgb(0 0 0 / 0.85);
  text-align: left;
  white-space: nowrap;
}
/* 手機：收在截圖內側的角落 */
.lp-float--a {
  left: 0.5rem;
  bottom: 0.5rem;
}
.lp-float--b {
  right: 0.5rem;
  top: 0.5rem;
}
/* 桌機：超出外框，做出疊層 */
@media (min-width: 768px) {
  .lp-float--a {
    left: -2rem;
    bottom: 2.5rem;
  }
  .lp-float--b {
    right: -2rem;
    top: 2.5rem;
  }
}
.lp-float__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgb(255 184 0 / 0.12);
  color: var(--lp-accent-text);
}
.lp-float__icon .pi {
  font-size: 0.875rem;
}
.lp-float__label {
  font-size: 0.75rem;
  color: var(--lp-muted);
}
.lp-float__value {
  margin-top: 0.125rem;
  font-size: 1.5rem;
  font-weight: 300;
  line-height: 1.2;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}
.lp-float__value.is-up {
  color: var(--lp-up);
}
.lp-float__value.is-down {
  color: var(--lp-down);
}
.lp-float__value.is-warn {
  color: var(--lp-warn);
}
.lp-float__sub {
  margin-top: 0.125rem;
  font-size: 0.75rem;
  color: var(--lp-muted);
}
@media (max-width: 639px) {
  .lp-float {
    max-width: 60%;
    padding: 0.5rem 0.75rem;
    white-space: normal;
  }
  .lp-float__icon {
    display: none;
  }
  .lp-float__value {
    font-size: 1rem;
  }
}
/* 輕微上下漂浮，兩張錯開 */
@media (prefers-reduced-motion: no-preference) {
  .lp-float {
    animation: lp-bob 6s ease-in-out infinite alternate;
  }
  .lp-float--b {
    animation-delay: -3s;
  }
}
@keyframes lp-bob {
  to {
    transform: translateY(-6px);
  }
}
.lp-frame figcaption {
  margin-top: 0.75rem;
  font-size: 0.75rem;
  color: var(--lp-muted);
  text-align: center;
}
.lp-showcase__copy h3 {
  font-family: var(--lp-font-heading);
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.01em;
}
.lp-showcase__copy ul {
  margin-top: 1.25rem;
  display: grid;
  gap: 0.875rem;
}
.lp-showcase__copy li {
  position: relative;
  padding-left: 1.25rem;
  font-size: 0.875rem;
  line-height: 1.65;
  color: var(--lp-muted);
}
.lp-showcase__copy li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.55em;
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: var(--lp-accent);
}

/* 捲動進場（class 由 v-reveal 加上；沒加就是原樣可見）
   up：標題、文字、卡片往上浮現；zoom：截圖外框與收尾面板由略小放大；side：說明欄由右滑入 */
/* 起始狀態保留半透明、輕微模糊，不是全隱形 */
.lp-reveal {
  opacity: 0.25;
  filter: blur(4px);
  transition:
    opacity 0.9s cubic-bezier(0.16, 1, 0.3, 1) var(--lp-delay, 0ms),
    transform 0.9s cubic-bezier(0.16, 1, 0.3, 1) var(--lp-delay, 0ms),
    filter 0.9s cubic-bezier(0.16, 1, 0.3, 1) var(--lp-delay, 0ms);
}
.lp-reveal--up {
  transform: translateY(24px);
}
.lp-reveal--zoom {
  transform: translateY(32px) scale(0.96);
  filter: none; /* 截圖不模糊，只放大 */
  transition-duration: 1.2s;
}
.lp-reveal--side {
  transform: translateX(24px);
}
.lp-reveal.is-in {
  opacity: 1;
  filter: none;
  transform: none;
}

/* 分頁切換：淡出淡入＋輕微模糊 */
.lp-swap-enter-active,
.lp-swap-leave-active {
  transition: opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), filter 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}
.lp-swap-enter-from,
.lp-swap-leave-to {
  opacity: 0;
  filter: blur(6px);
  transform: translateY(6px);
}
@media (prefers-reduced-motion: reduce) {
  .lp-swap-enter-active,
  .lp-swap-leave-active {
    transition: opacity 0.15s linear;
  }
  .lp-swap-enter-from,
  .lp-swap-leave-to {
    filter: none;
    transform: none;
  }
}

/* ── 功能區：靠左大標題＋兩欄文字清單，每項上方一條細線 ── */
.lp-feats {
  text-align: left;
}
.lp-feats__title {
  font-size: clamp(2rem, 1.2rem + 3vw, 3.5rem);
  line-height: 1.15;
}
.lp-feats__grid {
  display: grid;
  margin-top: 2rem;
}
@media (min-width: 768px) {
  .lp-feats__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 3rem;
  }
}
.lp-feats__item {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.5rem 0;
  border-top: 1px solid var(--lp-line-strong);
}
.lp-feats__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 2.75rem;
  height: 2.75rem;
  color: var(--lp-accent-text);
}
.lp-feats__icon .pi {
  font-size: 1.125rem;
}
.lp-feats__item h3 {
  font-family: var(--lp-font-heading);
  font-size: 1.125rem;
  font-weight: 500;
  line-height: 1.4;
}
.lp-feats__item p {
  margin-top: 0.375rem;
  max-width: 34rem;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--lp-muted);
}

/* ── 收尾 ── */
.lp-cta {
  position: relative;
  overflow: hidden;
  margin-top: var(--lp-gap);
  /* 底部多留空間給地平線弧線 */
  padding: clamp(3.5rem, 7vw, 5rem) 1.5rem clamp(6rem, 11vw, 8rem);
  text-align: center;
  border: 1px solid var(--lp-line);
  border-radius: 2rem;
  background: radial-gradient(ellipse 70% 90% at 50% 120%, rgb(255 184 0 / 0.16), transparent 70%), var(--lp-raised);
}
.lp-cta > * {
  position: relative;
}
/* 收尾的弧線：與 hero 同一道發光弧線，但上下顛倒成碗狀（中間最低、兩側上翹）。
   大橢圓放在上方、只露出下緣；光暈用 inset 往內（朝內容）發散 */
.lp-cta::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 1.5rem;
  width: 160%;
  aspect-ratio: 3 / 1;
  transform: translateX(-50%);
  border-radius: 50%;
  border-bottom: 1px solid rgb(255 244 214 / 0.85);
  box-shadow:
    inset 0 -1px 6px 0 rgb(255 226 150 / 0.7),
    inset 0 -10px 28px 0 rgb(255 184 0 / 0.35);
  pointer-events: none;
}

/* ── 背景帶：功能區滿版的弧線紋理＋頂端一道淡弧光當分隔，讓整頁不是一片黑 ── */
.lp-band {
  position: relative;
  isolation: isolate;
}
/* 細密同心弧線（呼應 hero 地平線），上下漸隱 */
.lp-band::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0 auto -2rem 50%;
  width: 100vw;
  transform: translateX(-50%);
  background:
    radial-gradient(ellipse 50% 35% at 50% 0%, rgb(255 184 0 / 0.08), transparent 70%),
    repeating-radial-gradient(ellipse 130% 100% at 50% 140%, transparent 0 27px, rgb(255 226 150 / 0.045) 27px 28px);
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 20%, #000 55%, transparent);
  mask-image: linear-gradient(to bottom, transparent, #000 20%, #000 55%, transparent);
  pointer-events: none;
}
/* 頂端分隔弧光：兩端漸隱 */
.lp-band::after {
  content: '';
  position: absolute;
  z-index: -1;
  top: 0;
  left: 50%;
  width: min(100vw, 64rem);
  height: 3rem;
  transform: translateX(-50%);
  border-top: 1px solid rgb(255 226 150 / 0.4);
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
  box-shadow: 0 -6px 20px -6px rgb(255 184 0 / 0.35);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent);
  pointer-events: none;
}
.lp-footer {
  padding-block: 3rem 2.5rem;
  text-align: center;
  font-size: 0.75rem;
  color: var(--lp-muted);
}
.lp-footer__link {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.lp-footer__link:hover {
  color: var(--lp-text);
}
</style>
