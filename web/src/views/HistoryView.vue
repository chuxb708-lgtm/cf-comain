<template>
  <div>
    <!-- 今日概览 -->
    <v-card class="section-card pa-5 mb-4">
      <div class="d-flex align-center mb-4">
        <v-icon icon="mdi-chart-timeline-variant" color="primary" class="mr-2" />
        <span class="text-subtitle-1 font-weight-bold">今日概览</span>
        <v-chip size="x-small" color="primary" variant="tonal" class="ml-2">{{ todayStr }}</v-chip>
      </div>
      <v-row dense>
        <v-col v-for="s in todayCards" :key="s.label" cols="6" sm="3">
          <v-card :color="s.color" variant="tonal" class="pa-4 text-center" rounded="lg">
            <div class="text-h5 font-weight-bold">{{ s.value }}</div>
            <div class="text-caption mt-1">{{ s.label }}</div>
          </v-card>
        </v-col>
      </v-row>
    </v-card>

    <!-- 每日汇总表 -->
    <v-card class="section-card pa-5 mb-4">
      <div class="d-flex align-center mb-4">
        <v-icon icon="mdi-calendar-text" color="primary" class="mr-2" />
        <span class="text-subtitle-1 font-weight-bold">每日汇总</span>
        <v-spacer />
        <v-btn variant="text" size="small" color="error" @click="confirmClear = true"
               prepend-icon="mdi-delete-outline" v-if="dailyStats.length">
          清空记录
        </v-btn>
      </div>

      <v-table v-if="dailyStats.length" density="comfortable" hover>
        <thead>
          <tr>
            <th>日期</th>
            <th class="text-center">批次</th>
            <th class="text-center">总计</th>
            <th class="text-center">新增</th>
            <th class="text-center">跳过</th>
            <th class="text-center">失败</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in dailyStats" :key="row.date" @click="expandDate = expandDate === row.date ? '' : row.date"
              style="cursor: pointer">
            <td class="font-weight-medium">
              <v-icon :icon="expandDate === row.date ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                      size="18" class="mr-1" />
              {{ row.date }}
              <v-chip v-if="row.date === todayStr" size="x-small" color="primary" variant="tonal" class="ml-1">今天</v-chip>
            </td>
            <td class="text-center">{{ row.batches }}</td>
            <td class="text-center font-weight-bold">{{ row.total }}</td>
            <td class="text-center text-success">{{ row.ok }}</td>
            <td class="text-center text-warning">{{ row.skip }}</td>
            <td class="text-center text-error">{{ row.fail }}</td>
          </tr>
        </tbody>
      </v-table>

      <div v-else class="text-center py-10 text-grey">
        <v-icon icon="mdi-inbox-outline" size="48" color="grey-lighten-2" />
        <div class="mt-2">暂无记录，添加域名后会自动记录</div>
      </div>
    </v-card>

    <!-- 展开的批次明细 -->
    <v-card v-if="expandDate && expandedRecords.length" class="section-card pa-5 mb-4">
      <div class="d-flex align-center mb-4">
        <v-icon icon="mdi-format-list-numbered" color="primary" class="mr-2" />
        <span class="text-subtitle-1 font-weight-bold">{{ expandDate }} 批次明细</span>
        <v-chip size="x-small" color="primary" variant="tonal" class="ml-2">
          {{ expandedRecords.length }} 批
        </v-chip>
      </div>

      <v-card v-for="rec in expandedRecords" :key="rec.id" variant="outlined" class="pa-4 mb-3" rounded="lg">
        <div class="d-flex align-center flex-wrap ga-2 mb-2">
          <v-chip size="x-small" variant="tonal" prepend-icon="mdi-clock-outline">{{ rec.time }}</v-chip>
          <v-chip size="x-small" color="success" variant="tonal">新增 {{ rec.ok }}</v-chip>
          <v-chip size="x-small" color="warning" variant="tonal">跳过 {{ rec.skip }}</v-chip>
          <v-chip size="x-small" color="error" variant="tonal">失败 {{ rec.fail }}</v-chip>
          <v-chip size="x-small" variant="tonal">共 {{ rec.total }}</v-chip>
          <v-spacer />
          <v-btn variant="text" size="x-small" @click="toggleDomains(rec.id)"
                 :prepend-icon="showDomains === rec.id ? 'mdi-eye-off' : 'mdi-eye'">
            {{ showDomains === rec.id ? '收起' : '查看域名' }}
          </v-btn>
        </div>

        <div v-if="showDomains === rec.id" class="mono text-caption pa-3 rounded-lg"
             style="background: #F7F8FA; max-height: 200px; overflow-y: auto; line-height: 1.8">
          {{ rec.domains.join('\n') }}
        </div>
      </v-card>
    </v-card>

    <!-- 确认清空 -->
    <v-dialog v-model="confirmClear" max-width="360">
      <v-card class="pa-5" rounded="xl">
        <div class="text-center">
          <v-icon icon="mdi-alert-circle" color="error" size="48" />
          <div class="text-h6 font-weight-bold mt-3">确认清空所有记录？</div>
          <div class="text-body-2 text-grey mt-1">此操作不可撤销</div>
        </div>
        <div class="d-flex ga-3 mt-5">
          <v-btn variant="outlined" block @click="confirmClear = false">取消</v-btn>
          <v-btn color="error" block @click="handleClear">确认清空</v-btn>
        </div>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useCloudflare } from '../composables/useCloudflare'

const { history, dailyStats, clearHistory } = useCloudflare()

const expandDate = ref('')
const showDomains = ref('')
const confirmClear = ref(false)

const todayStr = computed(() => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

const todayStat = computed(() => dailyStats.value.find(s => s.date === todayStr.value))

const todayCards = computed(() => [
  { label: '今日总添加', value: todayStat.value?.total || 0, color: 'primary' },
  { label: '新增成功', value: todayStat.value?.ok || 0, color: 'success' },
  { label: '跳过', value: todayStat.value?.skip || 0, color: 'warning' },
  { label: '失败', value: todayStat.value?.fail || 0, color: 'error' },
])

const expandedRecords = computed(() =>
  history.value.filter(r => r.date === expandDate.value)
)

function toggleDomains(id) {
  showDomains.value = showDomains.value === id ? '' : id
}

function handleClear() {
  clearHistory()
  expandDate.value = ''
  confirmClear.value = false
}
</script>
