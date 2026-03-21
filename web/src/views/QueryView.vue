<template>
  <div>
    <v-row>
      <v-col cols="12" md="9">
        <v-card class="section-card pa-5">
          <div class="d-flex align-center mb-3">
            <v-icon icon="mdi-text-search" color="primary" class="mr-2" />
            <span class="text-subtitle-1 font-weight-bold">域名列表</span>
            <span class="text-caption text-grey ml-2">（一行一个）</span>
          </div>
          <v-textarea
            v-model="queryText"
            rows="4"
            placeholder="example1.com&#10;example2.com"
            class="mono"
            hide-details
          />
        </v-card>
      </v-col>
      <v-col cols="12" md="3">
        <v-card class="section-card pa-5 d-flex flex-column ga-3">
          <v-btn color="primary" block size="large" :loading="querying" @click="startQuery"
                 :disabled="!domainCount" prepend-icon="mdi-magnify">
            查询
          </v-btn>
          <v-btn color="primary" variant="outlined" block @click="exportCsv"
                 :disabled="!results.length" prepend-icon="mdi-file-export-outline">
            导出 CSV
          </v-btn>
          <div class="text-caption text-grey text-center" v-if="domainCount">
            {{ domainCount }} 个域名待查
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-progress-linear v-if="querying" :model-value="total ? (progress / total) * 100 : 0"
                       color="primary" rounded class="my-4" height="6" />

    <!-- 结果表格 -->
    <v-card v-if="results.length" class="section-card mt-4">
      <v-data-table
        :headers="headers"
        :items="results"
        :items-per-page="-1"
        density="comfortable"
        hover
        class="mono"
      >
        <template #item.status="{ value }">
          <v-chip :color="statusColor(value)" variant="tonal" size="small" label>
            {{ value }}
          </v-chip>
        </template>
        <template #item.emailRouting="{ value }">
          <v-chip :color="value === 'ON' ? 'success' : 'grey'" variant="tonal" size="x-small" label>
            {{ value }}
          </v-chip>
        </template>
        <template #bottom />
      </v-data-table>
    </v-card>

    <v-snackbar v-model="snack" :timeout="2000" color="success" location="top">
      {{ snackMsg }}
    </v-snackbar>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useCloudflare } from '../composables/useCloudflare'

const { isConfigured, log, queryDomain } = useCloudflare()

const queryText = ref('')
const results = ref([])
const querying = ref(false)
const progress = ref(0)
const total = ref(0)
const snack = ref(false)
const snackMsg = ref('')

const domainCount = computed(() =>
  queryText.value.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).length
)

const headers = [
  { title: '域名', key: 'domain', width: 200 },
  { title: '状态', key: 'status', width: 100 },
  { title: 'NS 服务器', key: 'ns', width: 280 },
  { title: '邮件路由', key: 'emailRouting', width: 90, align: 'center' },
  { title: 'Catch-All', key: 'catchAll', width: 200 },
]

function statusColor(s) {
  if (s === 'active') return 'success'
  if (s === 'pending') return 'warning'
  return 'error'
}

async function startQuery() {
  if (!isConfigured.value) return
  const domains = queryText.value.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  if (!domains.length) return

  querying.value = true
  progress.value = 0
  total.value = domains.length
  results.value = []

  for (let i = 0; i < domains.length; i++) {
    const row = await queryDomain(domains[i])
    results.value.push(row)
    progress.value = i + 1

    const tag = row.status === 'active' ? 'ok' : (row.status === 'pending' ? 'skip' : 'fail')
    log(`[${i + 1}/${domains.length}] ${domains[i]} → ${row.status}`, tag)
  }

  log(`\n───── 查询完成：${domains.length} 个域名 ─────\n`, 'bold')
  querying.value = false
}

function exportCsv() {
  if (!results.value.length) return
  const csvHeaders = ['域名', '状态', 'NS 服务器', '邮件路由', 'Catch-All']
  const rows = results.value.map(r => [r.domain, r.status, r.ns, r.emailRouting, r.catchAll])
  const bom = '\uFEFF'
  const csv = bom + [csvHeaders.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'cf-result.csv'
  a.click()
  URL.revokeObjectURL(url)

  snackMsg.value = `已导出 ${results.value.length} 条数据`
  snack.value = true
  log(`[导出] CSV 已下载`, 'ok')
}
</script>
