<template>
  <div>
    <v-card class="section-card pa-5 mb-4">
      <div class="d-flex align-center mb-4">
        <v-icon icon="mdi-creation" color="primary" class="mr-2" />
        <span class="text-subtitle-1 font-weight-bold">生成规则</span>
      </div>

      <v-row dense>
        <v-col cols="12" sm="4">
          <v-text-field v-model="prefix" label="前缀" prepend-inner-icon="mdi-tag-text-outline"
                        placeholder="cursorfg" class="mono" hide-details />
        </v-col>
        <v-col cols="6" sm="2.5">
          <v-text-field v-model="startSeq" label="起始序号" prepend-inner-icon="mdi-ray-start"
                        type="number" class="mono" hide-details />
        </v-col>
        <v-col cols="6" sm="2.5">
          <v-text-field v-model="endSeq" label="结束序号" prepend-inner-icon="mdi-ray-end"
                        type="number" class="mono" hide-details />
        </v-col>
        <v-col cols="12" sm="3">
          <v-text-field v-model="suffix" label="后缀" prepend-inner-icon="mdi-web"
                        placeholder=".asia" class="mono" hide-details />
        </v-col>
      </v-row>

      <div class="d-flex align-center flex-wrap ga-2 mt-5">
        <v-btn color="primary" @click="generate" prepend-icon="mdi-play">
          生成
        </v-btn>
        <v-btn color="primary" variant="outlined" @click="copyAll" prepend-icon="mdi-content-copy"
               :disabled="!domains.length">
          复制全部
        </v-btn>
        <v-btn color="success" variant="tonal" @click="sendToBatch" prepend-icon="mdi-send"
               :disabled="!domains.length">
          发送到批量添加
        </v-btn>
        <v-btn color="default" variant="text" @click="clearResult" prepend-icon="mdi-close"
               :disabled="!domains.length">
          清空
        </v-btn>
        <v-spacer />
        <v-chip v-if="domains.length" color="primary" variant="tonal" size="small">
          <v-icon icon="mdi-domain" start size="16" />
          {{ domains.length }} 个域名
        </v-chip>
      </div>
    </v-card>

    <!-- 结果 -->
    <v-card v-if="domains.length" class="section-card pa-5">
      <v-textarea
        v-model="resultText"
        label="生成结果"
        rows="12"
        readonly
        class="mono"
        hide-details
      />
    </v-card>

    <v-snackbar v-model="snack" :timeout="1500" color="success" location="top">
      {{ snackMsg }}
    </v-snackbar>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useCloudflare } from '../composables/useCloudflare'

const emit = defineEmits(['send-to-batch'])
const { log } = useCloudflare()

const prefix = ref('cursorfg')
const startSeq = ref('160221')
const endSeq = ref('160260')
const suffix = ref('.asia')
const domains = ref([])
const snack = ref(false)
const snackMsg = ref('')

const resultText = computed(() => domains.value.join('\n'))

function generate() {
  const s = parseInt(startSeq.value)
  const e = parseInt(endSeq.value)
  if (isNaN(s) || isNaN(e)) return
  if (s > e) return
  if (e - s > 10000) return

  domains.value = []
  for (let i = s; i <= e; i++) {
    domains.value.push(`${prefix.value}${i}${suffix.value}`)
  }
}

function copyAll() {
  navigator.clipboard.writeText(resultText.value)
  snackMsg.value = '已复制到剪贴板'
  snack.value = true
  log('[生成器] 已复制到剪贴板', 'ok')
}

function sendToBatch() {
  emit('send-to-batch', resultText.value)
  log('[生成器] 已发送到批量添加', 'info')
}

function clearResult() {
  domains.value = []
}
</script>
