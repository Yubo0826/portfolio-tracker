<template>
  <!-- 整頁主分頁（資產明細、配置與再平衡共用）；樣式基底同儀表板的時間範圍小字分頁（main.css .range-tabs） -->
  <nav ref="navEl" class="range-tabs page-tabs" :class="{ 'is-animated': animated }" :aria-label="label">
    <RouterLink
      v-for="o in tabs"
      :key="o.key"
      :to="o.to"
      replace
      class="range-tabs__btn"
      :class="{ 'is-active': o.active }"
      :aria-current="o.active ? 'page' : undefined"
    ><span>{{ o.label }}</span></RouterLink>
    <!-- 底線是一條獨立指示條：切分頁時滑到目前分頁文字下方，寬度跟著文字長短伸縮 -->
    <span
      v-if="indicator"
      class="page-tabs__indicator"
      :style="{ transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px`, top: `${indicator.top}px` }"
      aria-hidden="true"
    ></span>
  </nav>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

// tabs: [{ key, label, to, active }]
const props = defineProps({ tabs: { type: Array, required: true }, label: String })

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
watch(computed(() => props.tabs.findIndex((o) => o.active)), placeIndicator, { flush: 'post' })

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
.page-tabs .range-tabs__btn {
  padding: 0.375rem 0.75rem;
  font-size: 1rem;
}
.page-tabs {
  position: relative;
  margin-left: -0.75rem; /* 抵銷第一個分頁的左內距，文字與下方內容對齊 */
}

/* 改用下方的指示條當底線，關掉 main.css 的文字底線 */
.page-tabs .range-tabs__btn.is-active {
  text-decoration: none;
}

.page-tabs__indicator {
  position: absolute;
  left: 0;
  height: 2px;
  margin-top: 0.15em; /* 跟原本 text-underline-offset 的位置差不多 */
  border-radius: 1px;
  background-color: var(--p-text-color);
  pointer-events: none;
}

.page-tabs.is-animated .page-tabs__indicator {
  transition: transform 0.28s cubic-bezier(0.2, 0, 0, 1), width 0.28s cubic-bezier(0.2, 0, 0, 1);
}

@media (prefers-reduced-motion: reduce) {
  .page-tabs.is-animated .page-tabs__indicator {
    transition: none;
  }
}
</style>
