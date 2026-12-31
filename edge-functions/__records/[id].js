// EdgeOne Pages / Makers —— Edge Function：DELETE /__records/:id
// 按 id 删除一条记录，数据存在绑定的 KV（变量名 records_kv）

const KV_KEY = 'records'

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })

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

export async function onRequest({ request, params, env }) {
  if (request.method !== 'DELETE') {
    return json({ message: '不支持的请求方法' }, 405)
  }

  const kv = getKV(env)
  if (!kv) {
    return json({ message: 'KV 未绑定：请在 EdgeOne 项目里绑定 KV 命名空间，变量名设为 records_kv' }, 500)
  }

  const id = Number(params && params.id)
  if (!Number.isInteger(id)) {
    return json({ message: '缺少要删除的 id' }, 400)
  }

  const list = await readList(kv)
  const nextList = list.filter((item) => item.id !== id)
  if (nextList.length === list.length) {
    return json({ message: '记录不存在', list }, 404)
  }

  await writeList(kv, nextList)
  return json({ list: nextList, message: '已删除' })
}
