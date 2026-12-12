<!-- 關於：StockBar 是什麼、緣起，以及指南／隱私權／聯絡連結 -->
<template>
  <article class="about">
    <p class="about__lead">{{ L(doc.intro) }}</p>
    <p>{{ L(doc.origin) }}</p>

    <h2 class="about__h2">{{ L(doc.moreTitle) }}</h2>
    <p>
      <RouterLink to="/user-guide" class="about__a">{{ t('userGuide') }}</RouterLink> ·
      <RouterLink to="/privacy" class="about__a">{{ t('privacyPolicy') }}</RouterLink> ·
      <a :href="`mailto:${CONTACT}`" class="about__a">{{ CONTACT }}</a>
    </p>
  </article>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()
const L = (text) => text?.[locale.value] ?? text?.zh

const CONTACT = 'yubo0826@gmail.com'

// ponytail: 內容直接寫在這裡（同隱私權頁的 { zh, en } 寫法），只有這一頁用，不放進 lang.yaml
const doc = {
  intro: {
    zh: 'StockBar 是個人開發、維護的投資組合追蹤工具。你只要輸入交易紀錄，持股、成本、報酬、配置與配息都會自動算好；不放廣告、不追蹤、不出售資料。',
    en: 'StockBar is a portfolio tracker built and maintained by an individual developer. Just enter your trades and it works out your holdings, cost, returns, allocation and dividends for you. No ads, no tracking, and your data is never sold.',
  },
  origin: {
    zh: '此網站來源於某一朋友 Elvis Wu 的需求，一步步東加西加，做成現今的模樣 🌱',
    en: 'StockBar started from the needs of a friend, Elvis Wu, and, adding a bit here and a bit there, grew into what it is today 🌱',
  },
  moreTitle: { zh: '更多資訊與聯絡', en: 'More and contact' },
}
</script>

<style scoped>
.about {
  max-width: 46rem;
  font-size: 0.9375rem;
  line-height: 1.75;
  color: var(--p-text-color);
}

.about p {
  margin: 0 0 1rem;
}

.about__lead {
  font-size: 1.0625rem;
}

.about__h2 {
  margin: 2rem 0 0.75rem;
  font-size: 1.25rem;
  font-weight: 500;
}

.about__a {
  color: var(--p-primary-color);
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
