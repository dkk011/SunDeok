// 상대방에게 알림을 보낸다. 요청한 사람의 로그인으로만 Supabase를 읽으므로 두 사람이 아니면 아무것도 볼 수 없다.
const KINDS = { event: '일정을', anniv: '기념일을', bucket: '버킷리스트를', place: '지도에 새 곳을', photo: '사진을', diary: '일기를', stop: '데이트 경로를', culture: '같이 본 것을', habit: '습관을', food: '맛집을', money: '지출을', note: '메모를' }
const PATHS = { event: '/calendar', anniv: '/anniv', bucket: '/bucket', photo: '/album', diary: '/diary', culture: '/culture', habit: '/habit', food: '/food', money: '/money', note: '/note' }

/** 잠금 화면에 보일 내용. 일기나 메모의 본문은 넣지 않는다. */
export function messageFor(item, name) {
  const d = item.data
  const path = item.kind === 'stop' ? `/course/${d.date}` : item.kind === 'place' ? `${String(d.region).startsWith('world:') ? '/world' : '/map'}${d.wish ? '/wish' : ''}` : PATHS[item.kind]
  return { title: `${name}님이 ${KINDS[item.kind]} 남겼어요`, body: String(d.title ?? d.caption ?? '').slice(0, 80), path, tag: item.kind }
}

const reply = (status, body) => Response.json(body, { status })

/** env, connect(token), send(sub, payload)를 밖에서 받아 테스트할 수 있게 한다. */
export const createHandler = ({ env, connect, send, now = Date.now }) => async request => {
  if (!env.VITE_VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return reply(503, { error: 'not_configured' })
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return reply(401, { error: 'login' })
  const input = await request.json().catch(() => null)
  if (!input || (input.test !== true && typeof input.id !== 'string')) return reply(400, { error: 'input' })

  const db = connect(token)
  const { data: auth, error: denied } = await db.auth.getUser(token)
  if (denied || !auth?.user) return reply(401, { error: 'login' })
  const { data: member } = await db.from('members').select('slot').eq('user_id', auth.user.id).maybeSingle()
  if (!member) return reply(403, { error: 'member' })

  let message, to
  if (input.test) { to = member.slot; message = { title: '알림이 잘 도착했어요', body: '상대방이 기록을 남기면 이렇게 알려드려요.', path: '/', tag: 'test' } }
  else {
    const { data: item } = await db.from('items').select('*').eq('id', input.id).maybeSingle()
    // 방금 내가 남긴 기록만 알린다. 예전 기록으로 알림을 되풀이해 보낼 수 없다.
    if (!item || item.author !== member.slot || !KINDS[item.kind] || now() - Date.parse(item.updated_at) > 10 * 60_000) return reply(404, { error: 'item' })
    const { data: settings } = await db.from('items').select('data').eq('id', 'settings').maybeSingle()
    to = member.slot === 'a' ? 'b' : 'a'
    message = messageFor(item, (member.slot === 'a' ? settings?.data.nameA : settings?.data.nameB) || '상대방')
  }
  const { data: subs, error } = await db.from('push_subs').select('*').eq('slot', to)
  if (error) return reply(500, { error: 'subs' })
  const sent = await Promise.all((subs ?? []).map(async s => {
    try { await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message)); return 1 }
    catch (e) {
      // 앱을 지웠거나 알림을 끈 폰은 목록에서 뺀다.
      if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint)
      else console.error('push failed', e.statusCode ?? e.message)
      return 0
    }
  }))
  return reply(200, { sent: sent.reduce((a, b) => a + b, 0) })
}
