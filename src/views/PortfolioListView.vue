
<template>
  <div>

      <div class="flex justify-end mb-8 mt-4">
          <Button
            v-if="!auth.isDemo"
            :label="$t('importPortfolio')"
            @click="importDialogVisible = true"
            class="mr-2"
            icon="pi pi-upload"
            severity="secondary"
            size="small"
          />
          <Button
            v-if="!auth.isDemo"
            :label="$t('addPortfolio')"
            @click="dialogVisible = true"
            class="mr-2"
            icon="pi pi-plus"
            severity="secondary"
            size="small"
          />
      </div>

      <ImportDataDialog v-model="importDialogVisible" mode="portfolio" />

      <PortfolioFormDialog
          :visible="dialogVisible"
          :editPortfolio="editPortfolio"
          @update:loading="isLoading = $event"
          @update:visible="dialogVisible = $event"
          @clear:editPortfolio="editPortfolio = { id: null, name: '', description: '' }"
          />

      <div class="card-table">
      <DataTable :value="rows" :loading="isLoading" dataKey="id" tableStyle="min-width: 60rem" rowHover scrollable>
          <Column field="name" :header="$t('name')"></Column>
          <Column field="description" :header="$t('description')"></Column>
          <Column headerClass="num-col" bodyClass="num-col" field="holdingsCount" sortable :header="$t('holdingsCount')"></Column>
          <Column headerClass="num-col" bodyClass="num-col" field="marketValueSort" sortable :header="$t('currentValue')">
            <template #body="{ data }">
              <span
                v-if="data.marketValue === null"
                class="text-muted-color cursor-help"
                v-tooltip.bottom="$t('mixedCurrencyHint')"
              >--</span>
              <span v-else>{{ formatAmountWithCode(data.marketValue) }}</span>
            </template>
          </Column>
          <Column headerClass="num-col" bodyClass="num-col" field="drift_threshold" :header="$t('driftThreshold') + ' (%)'">
            <template #body="slotProps">
              {{ (slotProps.data.drift_threshold) }}
            </template>
          </Column>
          <Column field="enable_email_alert">
            <template #header>
              {{ $t('emailAlert') }}
              <i class="pi pi-info-circle ml-1"  v-tooltip.bottom="$t('emailAlertHint')" />
            </template>
            <template #body="slotProps">
              {{ slotProps.data.enable_email_alert ? $t('enabled') : $t('disabled') }}
            </template>
          </Column>
          <Column v-if="!auth.isDemo" field="" headerStyle="width: 4rem" frozen alignFrozen="right">
              <template #body="slotProps">
                  <Button icon="pi pi-ellipsis-v" :aria-label="$t('action')" aria-haspopup="true" aria-controls="portfolio-row-menu" text rounded severity="secondary" @click="openRowMenu($event, slotProps.data.id)" />
              </template>
          </Column>

          <template #empty>
              <div class="p-4 text-center text-muted-color">
              <i class="pi pi-info-circle mr-2" />
                {{ $t('noData') }}
              </div>
          </template>

      </DataTable>
      </div>

      <Menu id="portfolio-row-menu" ref="rowMenu" :model="rowMenuItems" popup />

      <Dialog v-model:visible="deleteVisible" modal :header="$t('warn')" :style="{ width: '28rem' }" :breakpoints="{ '640px': '92vw' }">
        <div class="flex flex-col gap-3">
          <p class="text-sm">{{ $t('deletePortfolioConfirm', { name: deleteTarget?.name }) }}</p>
          <label for="delete-confirm-portfolio" class="text-sm text-muted-color">
            {{ $t('typePortfolioNameToConfirm', { name: deleteTarget?.name }) }}
          </label>
          <InputText
            id="delete-confirm-portfolio"
            v-model="deleteNameInput"
            autocomplete="off"
            fluid
            :placeholder="deleteTarget?.name"
            @keydown.enter="removePortfolio"
          />
        </div>
        <template #footer>
          <Button :label="$t('cancel')" severity="secondary" text @click="deleteVisible = false" />
          <Button :label="$t('delete')" severity="danger" :disabled="!deleteNameMatches" :loading="deleting" @click="removePortfolio" />
        </template>
      </Dialog>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useCurrency } from '@/composables/useCurrency'
import * as toast from '@/composables/toast'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { usePortfolioStore } from '@/stores/portfolio'
import { useAuthStore } from '@/stores/auth'

import PortfolioFormDialog from '@/components/PortfolioFormDialog.vue'
import ImportDataDialog from '@/components/ImportDataDialog.vue'
import Menu from 'primevue/menu'

const portfolioStore = usePortfolioStore()
const auth = useAuthStore()

const { convertAmountToUsd, formatAmountWithCode } = useCurrency()

// convertAmountToUsd 目前只認得 USD / TWD，其餘幣別會原封不動回傳（useCurrency.ts）。
// 含不支援幣別的組合寧可不顯示市值，也不要給出一個會參與排序的錯誤數字。
const SUPPORTED_CURRENCIES = new Set(['USD', 'TWD'])

// 市值以美金加總，顯示時才由 formatAmountWithCode 轉成使用者的顯示幣別
const rows = computed(() =>
  portfolioStore.portfolios.map((p) => {
    const hs = p.holdings || []
    const hasUnsupported = hs.some(
      (h) => !SUPPORTED_CURRENCIES.has(String(h.currency || 'USD').toUpperCase())
    )
    const marketValue = hasUnsupported
      ? null
      : hs.reduce(
          (sum, h) =>
            sum + convertAmountToUsd((Number(h.current_price) || 0) * (Number(h.total_shares) || 0), h.currency),
          0
        )

    return {
      ...p,
      holdingsCount: hs.length,
      marketValue,
      // 無法計算的組合固定排在最小端（市值不會是負數）
      marketValueSort: marketValue ?? -1,
    }
  })
)
const isLoading = ref(false)
const dialogVisible = ref(false)
const importDialogVisible = ref(false)

const editPortfolio = ref({
    id: null,
    name: '',
    description: '',
    drift_threshold: 5,
    enable_email_alert: true
})

const getPortfolios = async () => {
  if (!auth.user?.uid) {
    console.warn('No user ID found, cannot fetch portfolios')
    return
  }
  try {
    isLoading.value = true
    await portfolioStore.fetchPortfolios()
  } catch (error) {
    console.error('Error fetching portfolios:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  getPortfolios()
})


// 列操作：整張表共用一個 popup Menu，開啟時記下是哪一列
const rowMenu = ref()
const rowMenuId = ref(null)
const rowMenuItems = computed(() => [
  { label: t('updatePortfolio'), icon: 'pi pi-pencil', command: () => updateSelectedPortfolios(rowMenuId.value) },
  { label: t('duplicatePortfolio'), icon: 'pi pi-copy', command: () => duplicatePortfolio(rowMenuId.value) },
  { separator: true },
  { label: t('delete'), icon: 'pi pi-trash', command: () => showDeleteConfirm(rowMenuId.value) },
])
const openRowMenu = (event, id) => {
  rowMenuId.value = id
  rowMenu.value.toggle(event)
}

const updateSelectedPortfolios = (id) => {
  const p = portfolioStore.portfolios.find(p => p.id === id)
  if (!p) return
  editPortfolio.value = {
    id: p.id,
    name: p.name,
    description: p.description,
    drift_threshold: p.drift_threshold,
    enable_email_alert: p.enable_email_alert
  }
  dialogVisible.value = true
}

// 製作副本：複製投資組合設定與交易紀錄，不影響目前選取的投資組合
const duplicatePortfolio = async (id) => {
  const p = portfolioStore.portfolios.find(p => p.id === id)
  if (!p) return

  try {
    isLoading.value = true
    const created = await portfolioStore.addPortfolio({
      name: t('portfolioCopyName', { name: p.name }),
      description: p.description || '',
      drift_threshold: p.drift_threshold ?? 5,
      enable_email_alert: p.enable_email_alert ?? true,
      source_id: p.id,
    })
    toast.success(t('portfolioDuplicated', { name: created?.name || '' }))
  } catch (error) {
    console.error('Error duplicating portfolio:', error)
    toast.error(t('errorOccurred'), error.message || '')
  } finally {
    isLoading.value = false
  }
}

// 刪除確認：需輸入投資組合名稱（去頭尾空白後完全相符）才能按刪除
const deleteTarget = ref(null)
const deleteVisible = ref(false)
const deleteNameInput = ref('')
const deleting = ref(false)
const deleteNameMatches = computed(() =>
  !!deleteTarget.value && deleteNameInput.value.trim() === deleteTarget.value.name.trim()
)

const showDeleteConfirm = (id) => {
  const p = portfolioStore.portfolios.find(p => p.id === id)
  if (!p) return
  deleteTarget.value = p
  deleteNameInput.value = ''
  deleteVisible.value = true
}

const removePortfolio = async () => {
  if (!deleteNameMatches.value || deleting.value) return
  try {
    deleting.value = true
    await portfolioStore.removePortfolio([deleteTarget.value.id])
    toast.success(t('portfolioDeleted'))
    deleteVisible.value = false
  } catch (error) {
    console.error('Error deleting portfolio:', error)
    toast.error(t('errorOccurred'), error.message || '')
  } finally {
    deleting.value = false
  }
}

</script>

