<template>
  <v-app>
    <v-app-bar flat color="white" border="b" density="comfortable">
      <v-container class="d-flex align-center py-0" style="max-width: 920px">
        <div class="d-flex align-center">
          <v-icon icon="mdi-cloud" color="primary" size="28" class="mr-2" />
          <span class="text-h6 font-weight-bold" style="color: #F38020">Cloudflare</span>
          <span class="text-h6 font-weight-regular ml-1">域名管理</span>
          <v-chip size="x-small" color="primary" variant="tonal" class="ml-2">v2</v-chip>
        </div>
        <v-spacer />
        <v-chip v-if="isConfigured" color="success" variant="tonal" size="small" prepend-icon="mdi-check-circle">
          已连接
        </v-chip>
        <v-chip v-else color="warning" variant="tonal" size="small" prepend-icon="mdi-alert-circle-outline">
          未配置
        </v-chip>
      </v-container>
    </v-app-bar>

    <v-main class="bg-background">
      <v-container class="page-container py-6">
        <v-tabs v-model="tab" color="primary" class="mb-6" grow>
          <v-tab value="generator" prepend-icon="mdi-creation">域名生成器</v-tab>
          <v-tab value="batch" prepend-icon="mdi-playlist-plus">批量添加</v-tab>
          <v-tab value="query" prepend-icon="mdi-magnify">查询状态</v-tab>
          <v-tab value="history" prepend-icon="mdi-chart-bar">
            添加记录
            <v-badge v-if="todayCount" :content="todayCount" color="primary" inline class="ml-1" />
          </v-tab>
          <v-tab value="settings" prepend-icon="mdi-cog-outline">设置</v-tab>
        </v-tabs>

        <v-tabs-window v-model="tab">
          <v-tabs-window-item value="generator">
            <GeneratorView @send-to-batch="handleSendToBatch" />
          </v-tabs-window-item>
          <v-tabs-window-item value="batch">
            <BatchAddView ref="batchRef" />
          </v-tabs-window-item>
          <v-tabs-window-item value="query">
            <QueryView />
          </v-tabs-window-item>
          <v-tabs-window-item value="history">
            <HistoryView />
          </v-tabs-window-item>
          <v-tabs-window-item value="settings">
            <SettingsView />
          </v-tabs-window-item>
        </v-tabs-window>

        <!-- 日志终端 -->
        <v-card class="section-card mt-6" v-if="logs.length">
          <v-card-title class="d-flex align-center pb-0">
            <v-icon icon="mdi-console" size="20" class="mr-2" color="grey" />
            <span class="text-body-1 font-weight-bold">运行日志</span>
            <v-spacer />
            <v-btn variant="text" size="small" color="grey" @click="clearLogs"
                   prepend-icon="mdi-delete-outline">清空</v-btn>
          </v-card-title>
          <v-card-text>
            <div class="log-terminal" ref="logEl">
              <div v-for="(l, i) in logs" :key="i">
                <span :class="'log-' + l.type">{{ l.msg }}</span>
              </div>
            </div>
          </v-card-text>
        </v-card>
      </v-container>
    </v-main>
  </v-app>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useCloudflare } from './composables/useCloudflare'
import GeneratorView from './views/GeneratorView.vue'
import BatchAddView from './views/BatchAddView.vue'
import QueryView from './views/QueryView.vue'
import HistoryView from './views/HistoryView.vue'
import SettingsView from './views/SettingsView.vue'

const { logs, isConfigured, clearLogs, dailyStats } = useCloudflare()

const todayCount = computed(() => {
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return dailyStats.value.find(s => s.date === today)?.total || 0
})

const tab = ref('generator')
const batchRef = ref(null)
const logEl = ref(null)

function handleSendToBatch(domains) {
  tab.value = 'batch'
  nextTick(() => {
    batchRef.value?.setDomains(domains)
  })
}

watch(logs, () => {
  nextTick(() => {
    if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight
  })
}, { deep: true })

// 心跳：每 5 秒告知服务端页面还活着，关闭网页后服务端自动退出
let heartbeatTimer = null
onMounted(() => {
  const sendHeartbeat = () => fetch('/local-api/heartbeat').catch(() => {})
  sendHeartbeat()
  heartbeatTimer = setInterval(sendHeartbeat, 5000)
})
onUnmounted(() => {
  if (heartbeatTimer) clearInterval(heartbeatTimer)
})
</script>
