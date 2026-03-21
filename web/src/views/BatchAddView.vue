<template>
  <div>
    <v-row>
      <!-- 左侧：域名输入 -->
      <v-col cols="12" md="8">
        <v-card class="section-card pa-5 h-100">
          <div class="d-flex align-center mb-3">
            <v-icon icon="mdi-format-list-bulleted" color="primary" class="mr-2" />
            <span class="text-subtitle-1 font-weight-bold">域名列表</span>
            <v-chip v-if="domainCount" size="x-small" color="primary" variant="tonal" class="ml-2">
              {{ domainCount }} 个
            </v-chip>
          </div>
          <div class="text-caption text-grey mb-3">一行一个域名，可从生成器发送</div>
          <v-textarea
            v-model="domainText"
            rows="14"
            placeholder="example1.com&#10;example2.com&#10;example3.com"
            class="mono"
            hide-details
          />
        </v-card>
      </v-col>

      <!-- 右侧：操作面板 -->
      <v-col cols="12" md="4">
        <v-card class="section-card pa-5">
          <div class="text-subtitle-1 font-weight-bold mb-4">操作面板</div>

          <v-text-field
            v-model="config.forwardTo"
            label="转发邮箱"
            prepend-inner-icon="mdi-email-fast-outline"
            class="mono mb-4"
            hide-details
          />

          <v-btn color="primary" block size="large" :loading="running" @click="startAdd"
                 :disabled="!domainCount || running"
                 prepend-icon="mdi-rocket-launch-outline">
            {{ running ? `进行中 ${progress}/${total}` : '开始添加' }}
          </v-btn>

          <v-progress-linear v-if="running || progress" :model-value="total ? (progress / total) * 100 : 0"
                             color="primary" rounded class="mt-4" height="6" />

          <div class="d-flex ga-3 mt-4 flex-wrap" v-if="summary">
            <v-chip color="success" variant="tonal" size="small" prepend-icon="mdi-plus">
              新增 {{ summary.ok }}
            </v-chip>
            <v-chip color="warning" variant="tonal" size="small" prepend-icon="mdi-skip-next">
              跳过 {{ summary.skip }}
            </v-chip>
            <v-chip color="error" variant="tonal" size="small" prepend-icon="mdi-close">
              失败 {{ summary.fail }}
            </v-chip>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- DNS 完成弹窗 -->
    <v-dialog v-model="showDns" max-width="540" persistent>
      <v-card class="pa-6" rounded="xl">
        <div class="text-center mb-4">
          <v-icon icon="mdi-check-circle" color="success" size="56" />
          <div class="text-h6 font-weight-bold mt-2">批量添加完成</div>
          <div class="text-body-2 text-grey mt-1">
            新增 {{ summary?.ok }} | 跳过 {{ summary?.skip }} | 失败 {{ summary?.fail }} | 共 {{ total }}
          </div>
        </div>

        <v-divider class="my-4" />

        <v-alert type="warning" variant="tonal" density="compact" class="mb-4"
                 icon="mdi-alert-outline">
          请到域名注册商修改 NS 服务器为以下地址
        </v-alert>

        <v-text-field
          :model-value="nsText"
          readonly
          prepend-inner-icon="mdi-dns"
          class="mono"
          hide-details
        >
          <template #append-inner>
            <v-btn icon="mdi-content-copy" variant="text" size="small" @click="copyNs"
                   :color="copied ? 'success' : 'grey'" />
          </template>
        </v-text-field>

        <div class="text-caption text-grey mt-3">
          修改后等待 DNS 生效（几分钟 ~ 24 小时），域名状态会自动变为 active
        </div>

        <v-btn block color="primary" variant="tonal" class="mt-5" @click="showDns = false">
          我知道了
        </v-btn>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useCloudflare } from '../composables/useCloudflare'

const { config, isConfigured, log, addDomainFull, recordBatch } = useCloudflare()

const domainText = ref('')
const running = ref(false)
const progress = ref(0)
const total = ref(0)
const summary = ref(null)
const nsSet = ref(new Set())
const showDns = ref(false)
const copied = ref(false)

const domainCount = computed(() => parseDomains().length)
const nsText = computed(() => [...nsSet.value].sort().join('  |  '))

function parseDomains() {
  return domainText.value.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
}

function setDomains(text) {
  domainText.value = text
}

async function startAdd() {
  if (!isConfigured.value) return
  const domains = parseDomains()
  if (!domains.length) return

  running.value = true
  progress.value = 0
  total.value = domains.length
  summary.value = null
  nsSet.value = new Set()

  let ok = 0, skip = 0, fail = 0

  for (let i = 0; i < domains.length; i++) {
    const domain = domains[i]
    log(`[${i + 1}/${domains.length}] ${domain}`, 'bold')

    const result = await addDomainFull(domain, config.forwardTo)
    if (result.ns) result.ns.forEach(ns => nsSet.value.add(ns))

    if (result.isNew && result.success) ok++
    else if (result.success) skip++
    else fail++

    progress.value = i + 1
  }

  summary.value = { ok, skip, fail }
  recordBatch({ total: domains.length, ok, skip, fail, domains })
  log(`\n${'─'.repeat(50)}`, 'bold')
  log(`  新增: ${ok}   跳过: ${skip}   失败: ${fail}   共: ${domains.length}`, 'bold')

  if (nsSet.value.size) {
    log(`\n[DNS] NS 服务器:`, 'info')
    ;[...nsSet.value].sort().forEach(ns => log(`  → ${ns}`, 'info'))
    log(`[重要] 请到注册商修改 DNS！`, 'fail')
    showDns.value = true
  }

  running.value = false
}

function copyNs() {
  navigator.clipboard.writeText([...nsSet.value].sort().join('\n'))
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

defineExpose({ setDomains })
</script>
