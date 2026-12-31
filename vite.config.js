import fs from 'node:fs'
import path from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const RECORD_FILE = path.resolve('src/utils/record.js')

const RECORD_HEADER = `// 期数记录：id 唯一值，periods 期数（不可重复），value 号码（1-49）
// 本文件由页面「添加 / 删除」自动改写，也可以手动编辑
const recordList = `

const RECORD_FOOTER = `
// 对象格式参考（test）：{ id: 0, periods: 1, value: 1 }

export default recordList
`

function readRecords() {
  try {
    const src = fs.readFileSync(RECORD_FILE, 'utf8')
    const match = src.match(/const\s+recordList\s*=\s*(\[\s*\S[\s\S]*?\])/)
    if (!match) return []
    const body = match[1]
    try {
      const parsed = JSON.parse(body)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      // 兼容手写的不带引号的普通 JS 对象字面量
      const parsed = new Function(`return (${body})`)()
      return Array.isArray(parsed) ? parsed : []
    }
  } catch {
    return []
  }
}

function writeRecords(list) {
  const body = JSON.stringify(list, null, 2)
  fs.writeFileSync(RECORD_FILE, `${RECORD_HEADER}${body}\n${RECORD_FOOTER}`, 'utf8')
}

function send(res, code, data) {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

function validate(list, periods, value, skipId) {
  if (!Number.isInteger(periods) || periods <= 0) return '期数必须是大于 0 的整数'
  if (list.some((item) => item.periods === periods && item.id !== skipId)) {
    return `期数 ${periods} 已存在，不能重复`
  }
  if (!Number.isInteger(value) || value < 1 || value > 49) return '号码必须是不小于 1 且不大于 49 的整数'
  return ''
}

function recordsMiddleware(req, res, next) {
  if (!req.url.startsWith('/__records')) return next()

  const url = new URL(req.url, 'http://localhost')
  const idRaw = url.pathname.replace('/__records', '').replace(/^\/+/, '')
  const list = readRecords()

  if (req.method === 'GET') {
    return send(res, 200, { list })
  }

  if (req.method === 'POST') {
    return readBody(req).then((body) => {
      const periods = Number(body.periods)
      const value = Number(body.value)
      const error = validate(list, periods, value)
      if (error) return send(res, 400, { message: error, list })
      const nextId = list.length ? Math.max(...list.map((item) => item.id)) + 1 : 0
      const nextList = [...list, { id: nextId, periods, value }]
      writeRecords(nextList)
      return send(res, 200, { list: nextList, message: '已添加' })
    })
  }

  if (req.method === 'DELETE') {
    const id = Number(idRaw)
    if (!idRaw || Number.isNaN(id)) return send(res, 400, { message: '缺少要删除的 id', list })
    const nextList = list.filter((item) => item.id !== id)
    if (nextList.length === list.length) return send(res, 404, { message: '记录不存在', list })
    writeRecords(nextList)
    return send(res, 200, { list: nextList, message: '已删除' })
  }

  return send(res, 405, { message: '不支持的请求方法', list })
}

function recordsApiPlugin() {
  return {
    name: 'records-api',
    configureServer(server) {
      // 让 watcher 忽略这个数据文件，否则写入会触发 HMR／整页刷新
      server.watcher.unwatch(RECORD_FILE)
      server.middlewares.use(recordsMiddleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(recordsMiddleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './', // 使用相对路径，打包后 index.html 可直接访问
  plugins: [vue(), recordsApiPlugin()],
})
