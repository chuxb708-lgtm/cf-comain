<template>
  <div>
    <!-- Step 1: API Key -->
    <v-card class="section-card mb-4 pa-5">
      <div class="d-flex align-center mb-4">
        <span class="step-badge mr-3">1</span>
        <div>
          <div class="text-subtitle-1 font-weight-bold">Global API Key</div>
          <div class="text-caption text-grey">Cloudflare 全局 API 密钥</div>
        </div>
      </div>

      <v-text-field
        v-model="config.apiKey"
        label="API Key"
        :type="showKey ? 'text' : 'password'"
        prepend-inner-icon="mdi-key-variant"
        :append-inner-icon="showKey ? 'mdi-eye-off' : 'mdi-eye'"
        @click:append-inner="showKey = !showKey"
        placeholder="请输入 Global API Key"
        class="mono"
        hide-details="auto"
      />

      <div class="d-flex align-center mt-3 text-caption text-grey">
        <v-icon icon="mdi-information-outline" size="14" class="mr-1" />
        获取地址：
        <a href="https://dash.cloudflare.com/profile/api-tokens" target="_blank"
           class="ml-1 text-primary text-decoration-none">
          dash.cloudflare.com/profile/api-tokens
          <v-icon icon="mdi-open-in-new" size="12" />
        </a>
      </div>
      <div class="text-caption text-grey-lighten-1 mt-1">
        页面下拉 → API 密钥 → Global API Key → 查看 → 输入密码 → 复制
      </div>
    </v-card>

    <!-- Step 2: Verify -->
    <v-card class="section-card mb-4 pa-5">
      <div class="d-flex align-center mb-4">
        <span class="step-badge mr-3">2</span>
        <div>
          <div class="text-subtitle-1 font-weight-bold">验证连接</div>
          <div class="text-caption text-grey">自动获取邮箱和 Account ID</div>
        </div>
      </div>

      <v-row dense>
        <v-col cols="12" md="6">
          <v-text-field
            v-model="config.email"
            label="邮箱"
            prepend-inner-icon="mdi-email-outline"
            placeholder="验证自动获取，或手动输入"
            class="mono"
            hide-details
          />
        </v-col>
        <v-col cols="12" md="6">
          <v-text-field
            v-model="config.accountId"
            label="Account ID"
            prepend-inner-icon="mdi-identifier"
            placeholder="验证自动获取，或手动输入"
            class="mono"
            hide-details
          />
        </v-col>
      </v-row>

      <div class="text-caption text-grey mt-3 mb-4">
        <v-icon icon="mdi-lightbulb-outline" size="14" class="mr-1" />
        填好 API Key 后点击验证，邮箱和 Account ID 会自动填入
      </div>

      <div class="d-flex ga-3">
        <v-btn color="primary" :loading="verifying" @click="handleVerify"
               prepend-icon="mdi-connection" :disabled="!config.apiKey">
          验证连接
        </v-btn>
        <v-btn color="success" variant="tonal" @click="handleSave"
               prepend-icon="mdi-content-save-outline">
          保存设置
        </v-btn>
      </div>

      <v-alert v-if="statusMsg" :type="statusType" variant="tonal" density="compact"
               class="mt-4" closable @click:close="statusMsg = ''">
        {{ statusMsg }}
      </v-alert>
    </v-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useCloudflare } from '../composables/useCloudflare'

const { config, saveConfig, verifyApiKey } = useCloudflare()

const showKey = ref(false)
const verifying = ref(false)
const statusMsg = ref('')
const statusType = ref('info')

async function handleVerify() {
  if (!config.apiKey) return
  verifying.value = true
  statusMsg.value = ''
  try {
    const res = await verifyApiKey()
    statusMsg.value = `连接成功！${res.email} | ${res.accountId}`
    statusType.value = 'success'
  } catch (e) {
    statusMsg.value = `验证失败：${e.message}`
    statusType.value = 'error'
  } finally {
    verifying.value = false
  }
}

function handleSave() {
  saveConfig()
  statusMsg.value = '设置已保存！'
  statusType.value = 'success'
}
</script>
