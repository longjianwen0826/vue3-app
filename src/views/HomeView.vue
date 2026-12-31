
<template>
  <div class="page">
    <h1 class="title">号码生肖表</h1>
    <p class="meta">
      {{ colorStats }} · 单 {{ odevityCount['单'] || 0 }} / 双 {{ odevityCount['双'] || 0 }}
    </p>

    <!-- 横向表格：生肖表头在顶上一行 -->
    <div class="table-wrap">
      <table class="zodiac-table">
        <thead>
          <tr>
            <th v-for="g in tableData" :key="g.zodiac" class="col-zodiac">{{ g.zodiac }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in maxRows" :key="'r' + r">
            <td v-for="g in tableData" :key="g.zodiac" class="col-values">
              <span
                v-if="g.items[r - 1]"
                class="num"
                :style="{ background: colorMap[g.items[r - 1].color] }"
              >{{ g.items[r - 1].value }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 筛选区域 -->
    <div class="filter-panel">
      <div class="filter-group">
        <!-- <span class="filter-label">生肖</span> -->
        <div class="checkbox-row">
          <VanCheckbox
            v-for="z in zodiacList"
            :key="z"
            :model-value="selZodiacs.includes(z)"
            shape="square"
            @click="toggleZodiac(z)"
          >{{ z }}</VanCheckbox>
        </div>
      </div>
      <div class="filter-group sub">
        <span class="filter-label">颜色</span>
        <div class="checkbox-row">
          <VanCheckbox
            v-for="c in colorList"
            :key="c"
            :model-value="selColors.includes(c)"
            shape="square"
            @click="toggleColor(c)"
          >{{ c }}</VanCheckbox>
        </div>
      </div>
      <div class="filter-group sub">
        <span class="filter-label">单双</span>
        <div class="checkbox-row">
          <VanCheckbox
            v-for="o in odevityList"
            :key="o"
            :model-value="selOdevity.includes(o)"
            shape="square"
            @click="toggleOdevity(o)"
          >{{ o }}</VanCheckbox>
        </div>
      </div>

      <!-- 复制 / 复制肖 / 重置：结果随三组多选自动更新，不需要再点确定 -->
      <div class="btn-row">
        <button class="btn-copy" :class="{ copied }" :disabled="!filterResult.length" @click="onCopy">
          {{ copied ? '已复制' : '复制数' }}
        </button>
        <button
          class="btn-copy"
          :class="{ copied: zodiacCopied }"
          :disabled="!selZodiacs.length"
          @click="copyZodiacs"
        >
          {{ zodiacCopied ? '已复制' : '复制肖' }}
        </button>
        <button class="btn-reset" @click="resetFilters">重置</button>
      </div>
    </div>

    <!-- 筛选结果 -->
    <div v-if="touched" ref="resultPanel" class="result-panel">
      <div class="result-head">筛选结果（{{ filterResult.length }} 个）</div>
      <div class="result-values">
        <span
          v-for="item in filterResult"
          :key="item.value"
          class="num"
          :style="{ background: colorMap[item.color] }"
        >{{ item.value }}</span>
      </div>
    </div>

    <!-- 随机抽取 -->
    <div class="random-panel">
      <div class="random-input-row">
        <input
          v-model="randomInput"
          class="random-input"
          type="text"
          placeholder="输入逗号分隔的数据，如：1,13,25"
          @keyup.enter="applyRandom"
        />
        <button class="btn-confirm random-btn" @click="applyRandom">确定</button>
      </div>
      <div v-if="randomError" class="random-error">{{ randomError }}</div>
      <div v-if="randomResult" class="random-result">
        <div class="result-head">随机排列（{{ randomResult.length }} 个）</div>
        <div class="result-values">
          <span
            v-for="(v, idx) in randomResult"
            :key="idx"
            class="num"
            :style="{ background: numColor(v) }"
          >{{ v }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
  import { ref, computed, nextTick, watch } from 'vue'
  import { Checkbox as VanCheckbox } from 'vant'
  import 'vant/lib/index.css'
  import { allInfo, colorKeys } from '../utils/data.js'

  // 简单统计
  const countBy = (key) => {
    const map = {}
    allInfo.forEach((item) => {
      map[item[key]] = (map[item[key]] || 0) + 1
    })
    return map
  }
  // ===== 筛选 =====
  // 生肖选项：取 data.js 前 12 条数据的 zodiac（顺序与表格列一致）
  const zodiacList = allInfo.slice(0, 12).map((item) => item.zodiac)
  const odevityList = ['单', '双']
  const colorCount = countBy('color') // { red: n, blue: n, green: n }

  // 单双：数据里没有 odevity 字段，按号码奇偶推导（奇 = 单，偶 = 双）
  const odevityOf = (value) => (value % 2 === 1 ? '单' : '双')
  const odevityCount = allInfo.reduce((acc, item) => {
    const key = odevityOf(item.value)
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  // 颜色色值（键与 data.js 的 colorKeys 保持一致：red / blue / green）
  const colorMap = { red: '#e74c3c', blue: '#3498db', green: '#2ecc71' }

  // 中文颜色名 → 英文键 反向映射，同样来源于 data.js 的 colorKeys
  const colorKeyByZh = Object.fromEntries(
    Object.entries(colorKeys).map(([key, zh]) => [zh, key])
  )

  // 颜色标签与统计顺序固定为 红 / 蓝 / 绿
  const colorList = [colorKeys.red, colorKeys.blue, colorKeys.green].filter(Boolean)
  const colorStats = computed(() =>
    colorList.map((zh) => `${zh} ${colorCount[colorKeyByZh[zh]] || 0}`).join(' / ')
  )

  // 按生肖分组（横向表格）
  const tableData = computed(() => {
    const map = {}
    allInfo.forEach((item) => {
      if (!map[item.zodiac]) map[item.zodiac] = []
      map[item.zodiac].push({ value: item.value, color: item.color })
    })
    return Object.keys(map).map((zodiac) => ({
      zodiac,
      items: map[zodiac].sort((a, b) => a.value - b.value),
    }))
  })
  const maxRows = computed(() =>
    Math.max(...tableData.value.map((g) => g.items.length))
  )


  const selZodiacs = ref([]) // 生肖多选：存生肖名
  const selColors = ref([]) // 颜色多选：存中文颜色名
  const selOdevity = ref([]) // 单双多选：存“单”/“双”

  // 数组增删某项：整体替换数组，保证 Checkbox 的 model-value 重新计算
  const toggleInArray = (listRef, value) => {
    listRef.value = listRef.value.includes(value)
      ? listRef.value.filter((item) => item !== value)
      : [...listRef.value, value]
  }
  const toggleColor = (name) => toggleInArray(selColors, name)
  const toggleOdevity = (name) => toggleInArray(selOdevity, name)

  const toggleZodiac = (name) => toggleInArray(selZodiacs, name)

  // 筛选结果：三个多选任一变化即自动重算，不再需要点“确定”
  const filterResult = computed(() =>
    allInfo.filter((item) => {
      const zOk = selZodiacs.value.length === 0 || selZodiacs.value.includes(item.zodiac)
      // 复选框里选的是中文颜色名，数据里存的是英文 color 键，用 colorKeys 换回中文再比较
      const cOk = selColors.value.length === 0 || selColors.value.includes(colorKeys[item.color])
      const oOk = selOdevity.value.length === 0 || selOdevity.value.includes(odevityOf(item.value))
      return zOk && cOk && oOk
    })
  )

  // 还没做过任何选择时不展示结果面板；首次勾选时滚到结果区，之后不再打扰
  const touched = ref(false)
  const resultPanel = ref(null)
  watch([selZodiacs, selColors, selOdevity], () => {
    const hasSelection =
      selZodiacs.value.length || selColors.value.length || selOdevity.value.length
    // 清空选择（点重置）时不碰面板状态，否则会把刚收起的面板又打开
    if (!hasSelection || touched.value) return
    touched.value = true
    nextTick(() => {
      resultPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  })

  // 复制
  const copied = ref(false)
  const copyText = computed(() => filterResult.value.map((i) => i.value).join(','))
  const onCopy = async () => {
    // 同时填充到下方随机数输入框
    randomInput.value = copyText.value
    try {
      await navigator.clipboard.writeText(copyText.value)
      copied.value = true
      setTimeout(() => (copied.value = false), 1500)
    } catch (e) {
      copied.value = false
      alert('复制失败，请手动选择复制')
    }
  }

  // 复制选中的生肖（逗号分隔）
  const zodiacCopied = ref(false)
  const copyZodiacs = async () => {
    if (!selZodiacs.value.length) return
    try {
      await navigator.clipboard.writeText(selZodiacs.value.join(','))
      zodiacCopied.value = true
      setTimeout(() => (zodiacCopied.value = false), 1500)
    } catch (e) {
      zodiacCopied.value = false
      alert('复制失败，请手动选择复制')
    }
  }

  // 重置：清空三组多选，回到未筛选的初始状态
  const resetFilters = () => {
    selZodiacs.value = []
    selColors.value = []
    selOdevity.value = []
    touched.value = false
  }

  // ===== 随机抽取 =====
  const randomInput = ref('')
  const randomResult = ref(null)
  const randomError = ref('')
  const colorByValue = Object.fromEntries(allInfo.map((i) => [i.value, i.color]))
  const numColor = (v) => colorMap[colorByValue[Number(v)]] || '#9e9e9e'
  const applyRandom = () => {
    const parts = randomInput.value
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) {
      randomError.value = '请输入逗号分隔的数据'
      randomResult.value = null
      return
    }
    randomError.value = ''
    // Fisher-Yates 洗牌：随机打乱排列
    const arr = [...parts]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    randomResult.value = arr
  }
</script>

<style scoped>
.page {
  padding: 12px;
  font-family: Arial, sans-serif;
}
.title {
  color: #35495e;
  font-size: 18px;
  margin: 0 0 2px;
}
.meta {
  color: #666;
  font-size: 12px;
  margin: 0 0 12px;
}

/* 横向滚动容器 */
.table-wrap {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
}
.zodiac-table {
  border-collapse: collapse;
  white-space: nowrap;
}
.zodiac-table th,
.zodiac-table td {
  width: 34px;
  min-width: 34px;
  height: 34px;
  padding: 0;
  text-align: center;
  border: 1px solid #e0e0e0;
}
.col-zodiac {
  background: #9e9e9e;
  color: #fff;
  font-size: 14px;
  font-weight: bold;
  line-height: 34px;
}
.num {
  display: inline-block;
  width: 28px;
  height: 28px;
  line-height: 28px;
  text-align: center;
  color: #fff;
  font-size: 13px;
  font-weight: bold;
  border-radius: 4px;
}
/* 表格内号码：占满整个 td，灰色边框由单元格分隔 */
.zodiac-table .num {
  display: block;
  width: 100%;
  height: 100%;
  line-height: 34px;
  border-radius: 0;
}

/* 筛选区域 */
.filter-panel {
  margin-top: 16px;
  padding: 12px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  /* 生肖 / 颜色 / 单双 三个多选统一用最小号复选框 */
  --van-checkbox-size: 14px;
  --van-checkbox-label-color: #333;
}
/* 勾选态统一成主色：Vant 在 :root 已把 primary 核算为默认蓝，只能直接覆盖 */
.filter-panel :deep(.van-checkbox__icon--checked .van-icon) {
  background-color: #42b883;
  border-color: #42b883;
}
.filter-panel :deep(.van-checkbox__label) {
  font-size: 13px;
}
/* 颜色 / 单双 复选框排成一行 */
.checkbox-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
}
.filter-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.filter-group.sub {
  flex: 1;
  margin-bottom: 10px;
}
.filter-label {
  font-size: 13px;
  color: #fff;
  background: #9e9e9e;
  padding: 2px 8px;
  border-radius: 4px;
  margin-right: 6px;
  white-space: nowrap;
}
/* 确定 + 复制 一行 */
.btn-row {
  display: flex;
  gap: 8px;
}
.btn-confirm {
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 6px;
  background: #42b883;
  color: #fff;
  font-size: 15px;
  cursor: pointer;
}
.btn-copy {
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 6px;
  background: #42b883;
  color: #fff;
  font-size: 15px;
  cursor: pointer;
}
.btn-copy.copied {
  background: #9e9e9e;
}
.btn-copy:disabled {
  background: #c8c8c8;
  cursor: not-allowed;
}
.btn-reset {
  flex: 1;
  padding: 8px 0;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fff;
  color: #333;
  font-size: 15px;
  cursor: pointer;
}
.btn-reset:active {
  background: #f0f0f0;
}

/* 筛选结果 */
.result-panel {
  margin-top: 12px;
  padding: 12px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}
.result-head {
  font-size: 14px;
  color: #333;
  margin-bottom: 10px;
}
.result-values {
  margin-bottom: 8px;
}
.result-values .num {
  margin-right: 4px;
}
.copy-text {
  font-size: 12px;
  color: #999;
  word-break: break-all;
}

/* 随机抽取 */
.random-panel {
  margin-top: 12px;
  padding: 12px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}
.random-input-row {
  display: flex;
  gap: 8px;
}
.random-input {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 14px;
  outline: none;
}
.random-input:focus {
  border-color: #42b883;
}
.random-btn {
  flex: 0 0 auto;
  padding: 8px 18px;
}
.random-error {
  margin-top: 8px;
  font-size: 12px;
  color: #e74c3c;
}
.random-result {
  margin-top: 10px;
}
</style>
