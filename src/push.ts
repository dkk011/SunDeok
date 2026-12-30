import { supabase } from './backend'
import type { Slot } from './types'

const KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
export type PushState = 'trial' | 'setup' | 'install' | 'unsupported' | 'denied' | 'off' | 'on'

const registration = async () => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined)
const current = async () => (await registration())?.pushManager?.getSubscription() ?? null

export async function pushState(): Promise<PushState> {
  if (!supabase) return 'trial'
  if (!KEY) return 'setup'
  if (!('PushManager' in window) || !('Notification' in window)) {
    // 아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있다.
    return /iPhone|iPad|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && await current() ? 'on' : 'off'
}

async function store(sub: PushSubscription, slot: Slot) {
  const { endpoint, keys } = sub.toJSON()
  const { error } = await supabase!.from('push_subs').upsert({ endpoint, slot, p256dh: keys!.p256dh, auth: keys!.auth })
  if (error) throw error
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
export async function pushOn(slot: Slot): Promise<PushState> {
  if (await Notification.requestPermission() !== 'granted') return pushState()
  const reg = await registration()
  if (!reg) throw new Error('서비스 워커가 없습니다')
  await navigator.serviceWorker.ready
  await (await reg.pushManager.getSubscription())?.unsubscribe() // 열쇠가 바뀌었을 수 있어 새로 받는다
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY!) })
  try { await store(sub, slot) } catch (e) { await sub.unsubscribe(); throw e }
  return 'on'
}
export async function pushOff() {
  const sub = await current()
  if (!sub) return
  const { error } = await supabase!.from('push_subs').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
  if (error) console.error(error)
}
/** 앱을 열 때마다 이 폰의 주소를 다시 적어 둔다. 브라우저가 주소를 바꿔도 알림이 끊기지 않는다. */
export async function pushKeep(slot: Slot) {
  if (await pushState() !== 'on') return
  const sub = await current()
  if (sub) await store(sub, slot)
}

/** 알림 받을 폰을 등록한 사람. 불러오지 못하면 undefined */
export async function pushReady(): Promise<Slot[] | undefined> {
  if (!supabase || !KEY) return undefined
  const { data, error } = await supabase.from('push_subs').select('slot')
  if (error) { console.error(error); return undefined }
  return [...new Set(data.map(r => r.slot as Slot))]
}

async function call(body: { id: string } | { test: true }) {
  const token = (await supabase!.auth.getSession()).data.session?.access_token
  const r = await fetch('/api/notify', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`알림 서버 ${r.status}`)
  return await r.json() as { sent: number }
}
/** 새 기록을 상대방에게 알린다. 실패해도 기록 저장에는 영향이 없다. */
export const notifyPartner = (id: string) => { if (supabase && KEY) call({ id }).catch(console.error) }
export const pushTest = () => call({ test: true })
