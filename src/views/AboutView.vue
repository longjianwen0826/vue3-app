<template>
  <div class="page">
    <div class="form">
      <input
        v-model="form.periods"
        class="inp"
        type="text"
        inputmode="numeric"
        maxlength="4"
        placeholder="期数"
        @input="onlyDigits('periods')"
      />
      <input
        v-model="form.value"
        class="inp"
        type="text"
        inputmode="numeric"
        maxlength="2"
        placeholder="号码 1-49"
        @input="onlyDigits('value')"
      />
      <button class="btn-add" :disabled="saving" @click="addRecord">
        {{ saving ? '添加中…' : '添加' }}
      </button>
    </div>

    <p class="tip" :class="msgType">{{ msg }}</p>

    <ul class="record-list">
      <li v-for="row in rows" :key="row.id" class="record-row">
        <span class="rm-id">#{{ row.id }}</span>
        <span class="rm-periods">{{ row.periods }}</span>
        <span class="rm-value" :class="'c-' + row.color">{{ row.value }}</span>
        <span class="rm-zodiac">{{ row.zodiac }}</span>
        <button
          class="btn-del"
          :class="{ confirm: pendingId === row.id }"
          @click="removeRecord(row)"
        >
          {{ pendingId === row.id ? '确认删除' : '删除' }}
        </button>
      </li>
      <li v-if="!rows.length" class="empty">还没有记录，先在上面添加一条</li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { allInfo, colorKeys } from '../utils/data.js'

const API = '/__records'

const items = ref([])
const form = reactive({ periods: '', value: '' })
const msg = ref('')
const msgType = ref('info')
const saving = ref(false)
const pendingId = ref(null)
let pendingTimer = null

// 按 value 对应 allInfo 的同 value 项，取颜色与生肖
const rows = computed(() =>
  items.value.map((item) => {
    const info = allInfo.find((row) => row.value === item.value)
    return {
      ...item,
      color: info ? info.color : 'none',
      colorName: info ? colorKeys[info.color] : '未知',
      zodiac: info ? info.zodiac : '-',
    }
  })
)

const show = (text, type = 'info') => {
  msg.value = text
  msgType.value = type
}

// 输入框只允许数字，非数字字符直接过滤掉
const onlyDigits = (key) => {
  const cleaned = String(form[key] ?? '').replace(/\D/g, '')
  if (cleaned !== form[key]) form[key] = cleaned
}

const request = async (url, options) => {
  const res = await fetch(url, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || `请求失败（${res.status}）`)
  return data
}

// 期数默认取 recordList 里最大的期数 +1，没有记录就填 1
const nextPeriods = () => {
  if (!items.value.length) return '1'
  const latest = items.value.reduce((max, item) => (item.periods > max ? item.periods : max), 0)
  return String(latest + 1)
}

const load = async () => {
  try {
    const data = await request(API)
    items.value = data.list || []
    form.periods = nextPeriods()
  } catch {
    show('读取失败：这些改动需要跑在 npm run dev 下（静态部署没有写文件的服务）', 'error')
  }
}

const validateLocal = (periods, value) => {
  if (form.periods === '' || form.value === '') return '请把期数和号码都填好'
  if (!Number.isInteger(periods) || periods <= 0) return '期数必须是大于 0 的整数'
  if (items.value.some((item) => item.periods === periods)) return `期数 ${periods} 已存在，不能重复`
  if (!Number.isInteger(value) || value < 1 || value > 49) return '号码必须是不小于 1 且不大于 49 的整数'
  return ''
}

const addRecord = async () => {
  const periods = Number(form.periods)
  const value = Number(form.value)
  const error = validateLocal(periods, value)
  if (error) return show(error, 'error')

  saving.value = true
  try {
    const data = await request(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periods, value }),
    })
    items.value = data.list
    form.periods = nextPeriods()
    form.value = ''
    show(`已添加：期数 ${periods} → 号码 ${value}`, 'ok')
  } catch (e) {
    show(e.message, 'error')
  } finally {
    saving.value = false
  }
}

const removeRecord = async (row) => {
  // 两步确认：第一次点变“确认删除”，3 秒内再点才真删，避免误操作
  if (pendingId.value !== row.id) {
    pendingId.value = row.id
    clearTimeout(pendingTimer)
    pendingTimer = setTimeout(() => {
      pendingId.value = null
    }, 3000)
    return
  }

  clearTimeout(pendingTimer)
  pendingId.value = null
  try {
    const data = await request(`${API}/${row.id}`, { method: 'DELETE' })
    items.value = data.list
    show(`已删除期数 ${row.periods}`, 'ok')
  } catch (e) {
    show(e.message, 'error')
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  padding: 4px;
  font-family: Arial, sans-serif;
  color: #213547;
}
.form {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: #fff;
  border: 1px solid #e6e8eb;
  border-radius: 8px;
}
.inp {
  width: 92px;
  padding: 7px 8px;
  border: 1px solid #d0d4da;
  border-radius: 6px;
  font-size: 14px;
  color: #333;
  outline: none;
}
.inp::placeholder {
  color: #b7bcc4;
  font-size: 13px;
}
.inp:focus {
  border-color: #42b883;
}
.btn-add {
  padding: 7px 18px;
  border: none;
  border-radius: 6px;
  background: #42b883;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}
.btn-add:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.tip {
  margin: 10px 0 6px;
  font-size: 13px;
  min-height: 18px;
  color: #888;
}
.tip.ok {
  color: #42b883;
}
.tip.error {
  color: #e5484d;
}
.record-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.record-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  margin-bottom: 6px;
  border: 1px solid #eef0f2;
  border-radius: 8px;
  background: #fff;
  font-size: 14px;
  line-height: 1.2;
  white-space: nowrap;
}
.rm-id {
  min-width: 34px;
  color: #c0c4cc;
  font-size: 12px;
}
.rm-periods {
  min-width: 56px;
  color: #35495e;
  font-weight: 600;
}
.rm-value {
  min-width: 30px;
  padding: 3px 7px;
  border-radius: 4px;
  color: #fff;
  text-align: center;
  font-weight: 600;
  background: #b0b4ba;
}
.rm-value.c-red {
  background: #e53935;
}
.rm-value.c-blue {
  background: #1e88e5;
}
.rm-value.c-green {
  background: #43a047;
}
.rm-zodiac {
  min-width: 28px;
  color: #666;
}
.btn-del {
  margin-left: auto;
  padding: 4px 12px;
  border: 1px solid #f0c2c3;
  border-radius: 6px;
  background: #fff;
  color: #e5484d;
  font-size: 13px;
  cursor: pointer;
}
.btn-del:active {
  background: #fdf0f0;
}
.btn-del.confirm {
  background: #e5484d;
  border-color: #e5484d;
  color: #fff;
}
.empty {
  padding: 16px 2px;
  color: #aaa;
  font-size: 13px;
}
</style>
