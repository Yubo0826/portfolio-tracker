import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior() {
    // ponytail: app shell 內容在 .app-shell__scroll 捲動，不是 window；不還原上一頁位置（瀏覽器返回也置頂），要還原需自行記錄各路由 scrollTop
    document.querySelector('.app-shell__scroll')?.scrollTo({ top: 0 })
    return { top: 0 }
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('../views/DashboardView.vue'),
    },
    {
      path: '/portfolios',
      name: 'portfolios',
      component: () => import('../views/PortfolioListView.vue'),
    },
    { path: '/portfolio', redirect: '/portfolio/holdings' },
    // 舊網址導到 PortfolioView 的對應分頁，保留書籤可用
    { path: '/:tab(holdings|transactions|dividends)', redirect: (to) => `/portfolio/${to.params.tab}` },

    // 用路由參數承載分頁值，只允許這四種
    {
      path: '/portfolio/:tab(holdings|transactions|dividends|fx|analysis)',
      name: 'portfolio',
      component: () => import('../views/PortfolioView.vue'),
    },
    // 設定目標配置與再平衡合併成一頁兩個分頁；沿用原本的路由名稱，既有連結不用改
    {
      path: '/allocation',
      component: () => import('../views/AllocationRebalanceView.vue'),
      children: [
        { path: '', name: 'allocation', component: () => import('../views/AllocationView.vue') },
        { path: 'rebalance', name: 'rebalancing', component: () => import('../views/RebalancingView.vue') },
      ],
    },
    { path: '/rebalancing', redirect: '/allocation/rebalance' }, // 舊網址
    {
      path: '/backtesting',
      name: 'backtesting',
      component: () => import('../views/BacktestingView.vue'),
    },
    {
      path: '/watchlist',
      name: 'watchlist',
      component: () => import('../views/WatchlistView.vue'),
    },
    { path: '/fx-exchanges', redirect: '/portfolio/fx' }, // 換匯已併進資產明細
    {
      path: '/asset/:symbol',
      name: 'asset',
      component: () => import('../views/AssetProfileView.vue'),
    },
    {
      path: '/user-settings',
      name: 'user-settings',
      component: () => import('../views/UserSettingView.vue'),
      meta: { requiresAuth: true },
    },
    { path: '/preferences', redirect: '/dashboard' }, // 偏好設定改為視窗（頂欄右上角開啟），保留舊網址
    {
      path: '/user-guide',
      name: 'user-guide',
      component: () => import('../views/UserGuideView.vue'),
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('../views/PrivacyView.vue'),
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    }
  ],
})

// 未登入以 demo-user 瀏覽（首頁「試用 Demo」），只擋需要真實帳號的頁面
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.whenReady()
  if (to.meta.requiresAuth && auth.user.uid === 'demo-user') return { name: 'home' }
})

export default router
