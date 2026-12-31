// EdgeOne Pages / Makers —— Edge Function：/__records
// GET 读取全部记录；POST 新增一条
// 数据存在绑定的 KV 命名空间里，变量名请设为 records_kv

const KV_KEY = 'records'

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })

// 绑定的命名空间：控制台绑定时变量名叫 records_kv
const getKV = (env) =>
  (env && (env.records_kv || env.RECORDS_KV)) ||
  (typeof records_kv !== 'undefined' ? records_kv : null)

async function readList(kv) {
  const raw = await kv.get(KV_KEY)
  if (!raw) return []
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeList = (kv, list) => kv.put(KV_KEY, JSON.stringify(list))

function validate(list, periods, value) {
  if (!Number.isInteger(periods) || periods <= 0) return '期数必须是大于 0 的整数'
  if (list.some((item) => item.periods === periods)) return `期数 ${periods} 已存在，不能重复`
  if (!Number.isInteger(value) || value < 1 || value > 49) return '号码必须是不小于 1 且不大于 49 的整数'
  return ''
}

export async function onRequest({ request, env }) {
  const kv = getKV(env)
  if (!kv) {
    return json({ message: 'KV 未绑定：请在 EdgeOne 项目里绑定 KV 命名空间，变量名设为 records_kv' }, 500)
  }

  const list = await readList(kv)

  if (request.method === 'GET') {
    return json({ list })
  }

  if (request.method === 'POST') {
    let body = {}
    try {
      body = await request.json()
    } catch {
      body = {}
    }
    const periods = Number(body.periods)
    const value = Number(body.value)
    const error = validate(list, periods, value)
    if (error) return json({ message: error, list }, 400)

    const nextId = list.length ? Math.max(...list.map((item) => item.id)) + 1 : 0
    const nextList = [...list, { id: nextId, periods, value }]
    await writeList(kv, nextList)
    return json({ list: nextList, message: '已添加' })
  }

  return json({ message: '不支持的请求方法', list }, 405)
}
