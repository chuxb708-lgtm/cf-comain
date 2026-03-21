import { reactive, ref, computed } from 'vue'

const BASE = '/cf-api'

// ─── 本地文件持久化（通过服务端 /local-api/*） ──────────────────────────

async function loadFromServer(name) {
  try {
    const resp = await fetch(`/local-api/${name}`)
    if (resp.ok) return await resp.json()
  } catch { /* ignore */ }
  return null
}

async function saveToServer(name, data) {
  try {
    await fetch(`/local-api/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  } catch { /* ignore */ }
}

// ─── Config ─────────────────────────────────────────────────────────────

const config = reactive({
  apiKey: '',
  email: '',
  accountId: '',
  forwardTo: '18967663322@163.com',
})

const configLoaded = ref(false)

async function initConfig() {
  if (configLoaded.value) return
  const saved = await loadFromServer('config')
  if (saved) {
    if (saved.apiKey) config.apiKey = saved.apiKey
    if (saved.email) config.email = saved.email
    if (saved.accountId) config.accountId = saved.accountId
    if (saved.forwardTo) config.forwardTo = saved.forwardTo
  }
  configLoaded.value = true
}

function saveConfig() {
  const data = {
    apiKey: config.apiKey,
    email: config.email,
    accountId: config.accountId,
    forwardTo: config.forwardTo,
  }
  saveToServer('config', data)
}

// ─── History ────────────────────────────────────────────────────────────

const history = ref([])

async function initHistory() {
  const saved = await loadFromServer('history')
  if (Array.isArray(saved) && saved.length) {
    history.value = saved
  }
}

function saveHistory() {
  saveToServer('history', history.value)
}

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function recordBatch({ total, ok, skip, fail, domains }) {
  history.value.unshift({
    id: Date.now(),
    date: todayStr(),
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    total,
    ok,
    skip,
    fail,
    domains,
  })
  if (history.value.length > 500) history.value.splice(500)
  saveHistory()
}

function clearHistory() {
  history.value = []
  saveHistory()
}

const dailyStats = computed(() => {
  const map = {}
  for (const r of history.value) {
    if (!map[r.date]) map[r.date] = { date: r.date, total: 0, ok: 0, skip: 0, fail: 0, batches: 0 }
    map[r.date].total += r.total
    map[r.date].ok += r.ok
    map[r.date].skip += r.skip
    map[r.date].fail += r.fail
    map[r.date].batches += 1
  }
  return Object.values(map).sort((a, b) => b.date.localeCompare(a.date))
})

// ─── Logs ───────────────────────────────────────────────────────────────

const logs = ref([])
const isConfigured = computed(() => config.apiKey && config.email && config.accountId)

function log(msg, type = 'info') {
  logs.value.push({ msg, type, ts: Date.now() })
  if (logs.value.length > 500) logs.value.splice(0, 100)
}

function clearLogs() {
  logs.value = []
}

// ─── CF API ─────────────────────────────────────────────────────────────

async function cfRequest(method, path, data = null) {
  const headers = {
    'X-Auth-Email': config.email,
    'X-Auth-Key': config.apiKey,
    'Content-Type': 'application/json',
  }
  const opts = { method, headers }
  if (data) opts.body = JSON.stringify(data)

  try {
    const resp = await fetch(`${BASE}${path}`, opts)
    return await resp.json()
  } catch (e) {
    return { success: false, errors: [{ code: 0, message: e.message }] }
  }
}

async function verifyApiKey() {
  log('[验证] 正在验证 API Key ...')
  const resp = await cfRequest('GET', '/user')
  if (!resp.success) {
    const msg = resp.errors?.[0]?.message || 'Unknown'
    log(`[验证] 失败: ${msg}`, 'fail')
    throw new Error(msg)
  }

  const email = resp.result?.email || ''
  config.email = email
  log(`[验证] API Key 有效！邮箱: ${email}`, 'ok')

  log('[验证] 获取 Account ID ...')
  const accResp = await cfRequest('GET', '/accounts?page=1&per_page=5')
  if (accResp.success && accResp.result?.length) {
    const a = accResp.result[0]
    config.accountId = a.id
    log(`[验证] Account: ${a.name} (${a.id})`, 'ok')
  } else {
    log('[验证] Account ID 获取失败，请手动填写', 'fail')
  }

  saveConfig()
  log('[验证] 完成！配置已保存', 'bold')
  return { email, accountId: config.accountId }
}

async function createZone(domain) {
  return cfRequest('POST', '/zones', {
    name: domain,
    account: { id: config.accountId },
    type: 'full',
  })
}

async function getZone(domain) {
  return cfRequest('GET', `/zones?name=${domain}&account.id=${config.accountId}`)
}

async function enableEmailRouting(zoneId) {
  return cfRequest('POST', `/zones/${zoneId}/email/routing/enable`)
}

async function setCatchAll(zoneId, forwardTo) {
  return cfRequest('PUT', `/zones/${zoneId}/email/routing/rules/catch_all`, {
    enabled: true,
    name: 'Catch-All Forward',
    matchers: [{ type: 'all' }],
    actions: [{ type: 'forward', value: [forwardTo] }],
  })
}

async function getEmailRouting(zoneId) {
  return cfRequest('GET', `/zones/${zoneId}/email/routing`)
}

async function getCatchAll(zoneId) {
  return cfRequest('GET', `/zones/${zoneId}/email/routing/rules/catch_all`)
}

async function addDomainFull(domain, forwardTo) {
  const result = { domain, steps: [], success: false }

  const r1 = await createZone(domain)
  let zoneId = null, nsPair = [], isNew = false

  if (r1.success) {
    zoneId = r1.result.id
    nsPair = r1.result.name_servers || []
    isNew = true
    result.steps.push({ step: '添加站点', status: 'ok', msg: '新增成功' })
    log(`  [1/3] 添加站点 ... 成功`, 'ok')
  } else if (r1.errors?.[0]?.code === 1061) {
    const lr = await getZone(domain)
    if (lr.success && lr.result?.length) {
      zoneId = lr.result[0].id
      nsPair = lr.result[0].name_servers || []
      result.steps.push({ step: '添加站点', status: 'skip', msg: '已存在' })
      log(`  [1/3] 添加站点 ... 已存在，跳过`, 'skip')
    } else {
      result.steps.push({ step: '添加站点', status: 'fail', msg: '获取失败' })
      log(`  [1/3] 添加站点 ... 失败`, 'fail')
    }
  } else {
    const msg = r1.errors?.[0]?.message || 'Unknown'
    result.steps.push({ step: '添加站点', status: 'fail', msg })
    log(`  [1/3] 添加站点 ... 失败: ${msg}`, 'fail')
  }

  result.ns = nsPair

  if (!zoneId) {
    log(`  [2/3] 邮件路由 ... 跳过`, 'skip')
    log(`  [3/3] Catch-All ... 跳过`, 'skip')
    return result
  }

  const r2 = await enableEmailRouting(zoneId)
  if (r2.success) {
    result.steps.push({ step: '邮件路由', status: 'ok', msg: '已启用' })
    log(`  [2/3] 邮件路由 ... 已启用`, 'ok')
  } else {
    const e2 = r2.errors?.[0]?.message || ''
    const status = e2.toLowerCase().includes('already') ? 'skip' : 'fail'
    result.steps.push({ step: '邮件路由', status, msg: e2 })
    log(`  [2/3] 邮件路由 ... ${status === 'skip' ? '已启用（之前配置过）' : '失败: ' + e2}`, status)
  }

  const r3 = await setCatchAll(zoneId, forwardTo)
  if (r3.success) {
    result.success = true
    const st = isNew ? 'ok' : 'skip'
    result.steps.push({ step: 'Catch-All', status: st, msg: isNew ? '设置成功' : '已更新' })
    log(`  [3/3] Catch-All -> ${forwardTo} ... ${isNew ? '成功' : '已更新'}`, st)
  } else {
    const e3 = r3.errors?.[0]?.message || ''
    result.steps.push({ step: 'Catch-All', status: 'fail', msg: e3 })
    log(`  [3/3] Catch-All ... 失败: ${e3}`, 'fail')
  }

  result.isNew = isNew
  return result
}

async function queryDomain(domain) {
  const row = { domain, status: '', ns: '', emailRouting: '', catchAll: '' }
  const zr = await getZone(domain)

  if (zr.success && zr.result?.length) {
    const z = zr.result[0]
    row.status = z.status || ''
    row.ns = (z.name_servers || []).join(', ')

    const er = await getEmailRouting(z.id)
    row.emailRouting = (er.success && er.result?.enabled) ? 'ON' : 'OFF'

    const ca = await getCatchAll(z.id)
    if (ca.success && ca.result) {
      const acts = ca.result.actions || []
      if (acts[0]?.value) {
        const v = acts[0].value
        row.catchAll = (Array.isArray(v) ? v.join(', ') : String(v))
        row.catchAll += ca.result.enabled ? ' (ON)' : ' (OFF)'
      } else {
        row.catchAll = '未设置'
      }
    } else {
      row.catchAll = 'N/A'
    }
  } else {
    row.status = 'NOT FOUND'
  }

  return row
}

// ─── 初始化（页面加载时自动执行一次） ────────────────────────────────────

let _inited = false
async function init() {
  if (_inited) return
  _inited = true
  await Promise.all([initConfig(), initHistory()])
}
init()

// ─── Export ─────────────────────────────────────────────────────────────

export function useCloudflare() {
  return {
    config,
    configLoaded,
    logs,
    isConfigured,
    saveConfig,
    log,
    clearLogs,
    verifyApiKey,
    addDomainFull,
    queryDomain,
    history,
    dailyStats,
    recordBatch,
    clearHistory,
  }
}
