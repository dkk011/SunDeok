import { expect, test, vi } from 'vitest'
// @ts-expect-error 서버 코드는 JS로 쓴다
import { createHandler, messageFor } from '../api/_notify.js'

const env = { VITE_VAPID_PUBLIC_KEY: 'x', VAPID_PRIVATE_KEY: 'y' }
const NOW = Date.parse('2026-12-30T12:00:00Z')
const diary = { id: 'd1', kind: 'diary', author: 'a', updated_at: '2026-12-30T11:59:00Z', data: { title: '첫눈', body: '비밀 내용' } }
function setup(over: { user?: string | null; send?: () => Promise<void>; items?: object[] } = {}) {
  const tables: Record<string, any[]> = {
    members: [{ user_id: 'ua', slot: 'a' }, { user_id: 'ub', slot: 'b' }],
    items: [{ id: 'settings', kind: 'settings', author: 'a', data: { nameA: '하루', nameB: '이든' } }, ...(over.items ?? [diary])],
    push_subs: [{ endpoint: 'https://p/a', slot: 'a', p256dh: '1', auth: '1' }, { endpoint: 'https://p/b', slot: 'b', p256dh: '2', auth: '2' }],
  }
  const db = {
    auth: { getUser: async () => ({ data: { user: over.user === null ? null : { id: over.user ?? 'ua' } }, error: null }) },
    from: (t: string) => ({
      select: () => ({ eq: (k: string, v: string) => { const data = tables[t].filter(r => r[k] === v); return Object.assign(Promise.resolve({ data, error: null }), { maybeSingle: async () => ({ data: data[0] ?? null }) }) } }),
      delete: () => ({ eq: async (k: string, v: string) => { tables[t] = tables[t].filter(r => r[k] !== v) } }),
    }),
  }
  const send = vi.fn(over.send ?? (async () => {}))
  const call = (body: unknown, token: string | null = 't', e = env) => createHandler({ env: e, connect: () => db, send, now: () => NOW })(new Request('https://x/api/notify', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) })) as Promise<Response>
  return { call, send, tables }
}

test('상대방 폰에만 보내고 본문은 넣지 않는다', async () => {
  const { call, send } = setup()
  expect(await (await call({ id: 'd1' })).json()).toEqual({ sent: 1 })
  const [sub, payload] = send.mock.calls[0] as unknown as [{ endpoint: string }, string]
  expect(sub.endpoint).toBe('https://p/b')
  expect(JSON.parse(payload)).toEqual({ title: '하루님이 일기를 남겼어요', body: '첫눈', path: '/diary', tag: 'diary' })
  expect(payload).not.toContain('비밀 내용')
})
test('시험 알림은 내 폰으로만 온다', async () => {
  const { call, send } = setup(); await call({ test: true })
  expect(send.mock.calls.map(c => (c as any)[0].endpoint)).toEqual(['https://p/a'])
})
test('로그인하지 않았거나 두 사람이 아니면 거절한다', async () => {
  expect((await setup().call({ id: 'd1' }, null)).status).toBe(401)
  expect((await setup({ user: null }).call({ id: 'd1' })).status).toBe(401)
  const x = setup({ user: 'stranger' }); expect((await x.call({ id: 'd1' })).status).toBe(403); expect(x.send).not.toHaveBeenCalled()
})
test('상대방의 기록, 오래된 기록, 설정으로는 보낼 수 없다', async () => {
  const items = [{ ...diary, author: 'b' }, { ...diary, id: 'old', updated_at: '2026-12-29T00:00:00Z' }]
  const { call, send } = setup({ items })
  for (const id of ['d1', 'old', 'settings', 'none']) expect((await call({ id })).status).toBe(404)
  expect((await call({})).status).toBe(400); expect(send).not.toHaveBeenCalled()
})
test('사라진 폰은 지우고, 잠깐의 오류로는 지우지 않는다', async () => {
  const gone = setup({ send: async () => { throw Object.assign(new Error(), { statusCode: 410 }) } })
  expect(await (await gone.call({ id: 'd1' })).json()).toEqual({ sent: 0 }); expect(gone.tables.push_subs).toHaveLength(1)
  const err = vi.spyOn(console, 'error').mockImplementation(() => {})
  const busy = setup({ send: async () => { throw Object.assign(new Error(), { statusCode: 500 }) } })
  await busy.call({ id: 'd1' }); expect(busy.tables.push_subs).toHaveLength(2); err.mockRestore()
})
test('열쇠가 없으면 조용히 꺼져 있다', async () => { expect((await setup().call({ id: 'd1' }, 't', {} as typeof env)).status).toBe(503) })
test('기록 종류에 맞는 화면으로 연결한다', () => {
  expect(messageFor({ kind: 'stop', data: { title: '서점', date: '2026-12-31' } }, '하루').path).toBe('/course/2026-12-31')
  expect(messageFor({ kind: 'place', data: { title: '교토', region: 'world:JP', wish: true } }, '하루').path).toBe('/world/wish')
  expect(messageFor({ kind: 'photo', data: {} }, '하루').body).toBe('')
})
