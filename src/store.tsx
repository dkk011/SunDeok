import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Backend } from './backend'
import type { DataMap, Item, Kind, Slot } from './types'
import { today } from './dates'
import { Splash } from './splash'
import { notifyPartner, pushKeep } from './push'

export const TILES = ['calendar', 'weather', 'course', 'diary', 'bucket', 'album', 'map', 'world', 'culture', 'food', 'habit', 'money', 'anniv', 'note']
export const DEFAULTS: DataMap['settings'] = { nameA: '나', nameB: '너', start: '', theme: 'sea', tiles: TILES, hidden: [] }

interface Store {
  me: Slot; /** 이름을 늘어놓는 순서. 항상 자기 자신이 먼저다. */ pair: [Slot, Slot]; setMe?: (s: Slot) => void
  settings: DataMap['settings']; ready: boolean; local: boolean
  list<K extends Kind>(kind: K): Item<K>[]
  save<K extends Kind>(kind: K, data: DataMap[K], id?: string): Promise<boolean>
  remove(item: Item): Promise<boolean>
  toast(msg: string): void
  backend: Backend
  signOut?: () => void
}
const Ctx = createContext<Store | null>(null)
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('Store가 없습니다'); return s }

/** 일기에 넣은 사진 전체. photos가 없는 예전 일기는 사진 한 장으로 본다. */
export const photosIn = (d: { photo?: string; photos?: string[] }) => d.photos ?? (d.photo ? [d.photo] : [])
const photosOf = (i?: Item) => (i && 'photo' in i.data ? photosIn(i.data) : [])
/** 새로 생긴 블록은 목록 끝이 아니라 원래 앞에 오는 블록 바로 뒤에 끼워 넣는다. */
const withNew = (tiles: string[]) => TILES.reduce((l, t, i) => l.includes(t) ? l : l.toSpliced(l.indexOf(TILES[i - 1]) + 1, 0, t), tiles.filter(t => TILES.includes(t)))

export function StoreProvider({ backend, me, setMe, local, signOut, children }: {
  backend: Backend; me: Slot; setMe?: (s: Slot) => void; local: boolean; signOut?: () => void; children: ReactNode
}) {
  const [items, setItems] = useState<Map<string, Item>>(new Map())
  const ref = useRef(items)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [msg, setMsg] = useState('')
  const timer = useRef(0)

  const apply = useCallback((fn: (m: Map<string, Item>) => void) => {
    const next = new Map(ref.current); fn(next); ref.current = next; setItems(next)
  }, [])
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(''), 3200) }, [])

  const reload = useCallback(async () => {
    try {
      const all = await backend.load()
      apply(m => { m.clear(); all.forEach(i => m.set(i.id, i)) })
      setReady(true); setFailed(false)
    } catch (e) { console.error(e); setFailed(true) }
  }, [backend, apply])

  useEffect(() => {
    const off = backend.subscribe({ save: i => apply(m => m.set(i.id, i)), remove: id => apply(m => m.delete(id)), reconnect: () => void reload() })
    void reload()
    // 휴대폰이 잠든 동안 놓친 변경을 다시 받아 온다.
    const wake = () => { if (document.visibilityState === 'visible') void reload() }
    document.addEventListener('visibilitychange', wake)
    return () => { off(); document.removeEventListener('visibilitychange', wake) }
  }, [backend, apply, reload])

  useEffect(() => { pushKeep(me).catch(console.error) }, [me])

  const save = useCallback(async <K extends Kind>(kind: K, data: DataMap[K], id: string = crypto.randomUUID()) => {
    const old = ref.current.get(id)
    const now = new Date().toISOString()
    const item = { id, kind, data, author: old?.author ?? me, createdAt: old?.createdAt ?? now, updatedAt: now } as Item
    apply(m => m.set(id, item))
    try {
      await backend.save(item)
      const keep = photosOf(item)
      for (const p of photosOf(old)) if (!keep.includes(p)) backend.dropPhoto(p).catch(console.error)
      if (!old && kind !== 'settings' && kind !== 'habitlog') notifyPartner(id)
      return true
    } catch (e) {
      console.error(e)
      apply(m => { if (old) m.set(id, old); else m.delete(id) })
      toast('저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')
      return false
    }
  }, [backend, me, apply, toast])

  const remove = useCallback(async (item: Item) => {
    apply(m => m.delete(item.id))
    try {
      await backend.remove(item.id)
      for (const p of photosOf(item)) backend.dropPhoto(p).catch(console.error)
      return true
    } catch (e) {
      console.error(e)
      apply(m => m.set(item.id, item))
      toast('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.')
      return false
    }
  }, [backend, apply, toast])

  const value = useMemo<Store>(() => {
    const by = new Map<Kind, Item[]>()
    for (const i of items.values()) { const l = by.get(i.kind); if (l) l.push(i); else by.set(i.kind, [i]) }
    const saved = (by.get('settings')?.[0] as Item<'settings'> | undefined)?.data
    const settings = { ...DEFAULTS, start: today(), ...saved }
    if (settings.theme === 'forest') settings.theme = DEFAULTS.theme // 예전 디자인의 기본색. 저장된 값도 새 기본색으로 잇는다.
    settings.tiles = withNew(settings.tiles)
    return {
      me, pair: me === 'a' ? ['a', 'b'] : ['b', 'a'], setMe, local, signOut, ready, settings, save, remove, toast, backend,
      list: <K extends Kind>(k: K) => (by.get(k) ?? []) as unknown as Item<K>[],
    }
  }, [items, me, setMe, local, signOut, ready, save, remove, toast, backend])

  // 기록을 불러오기 전에는 index.html이 지난번 테마를 입혀 두므로 건드리지 않는다.
  useEffect(() => {
    if (!ready) return
    const root = document.documentElement, css = getComputedStyle(root)
    root.dataset.theme = value.settings.theme
    const paint = () => {
      const bar = (css.getPropertyValue('--bar') || css.getPropertyValue('--bg')).trim()
      if (!bar) return false // 스타일 파일이 아직 안 왔다
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar)
      try { localStorage.setItem('sundeok-theme', `${value.settings.theme} ${bar}`) } catch { /* 저장이 막힌 브라우저에서는 기본 로딩 화면이 나온다 */ }
      return true
    }
    if (paint()) return
    addEventListener('load', paint)
    return () => removeEventListener('load', paint)
  }, [ready, value.settings.theme])

  return <Ctx.Provider value={value}>
    {ready ? children : failed
      ? <div className="splash"><p>기록을 불러오지 못했어요.</p><button className="btn" onClick={() => void reload()}>다시 불러오기</button></div>
      : <Splash />}
    <div className="toast" role="status" data-on={!!msg}>{msg}</div>
  </Ctx.Provider>
}
