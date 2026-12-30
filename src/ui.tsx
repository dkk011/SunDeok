import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Camera, Check, ChevronLeft, Star, X } from 'lucide-react'
import { photosIn, useStore } from './store'
import { Photo, shrink } from './photos'
import { useSort } from './sort'
import { FORMS, type Field, type FormKind } from './schema'
import { COUNTRIES, KOREA, SEOUL } from './regions'
import { today } from './dates'
import type { DataMap, Item, Slot, Who } from './types'

export const go = (path: string) => { location.hash = path }

/** 작은 i 단추. 누르면 설명이 말풍선으로 뜨고, 다른 곳을 누르면 닫힌다. 꼭 필요한 설명에만 쓴다. */
export function Info({ about, children }: { about: string; children: ReactNode }) {
  const id = useId(), dot = useRef<HTMLButtonElement>(null), tip = useRef<HTMLDivElement>(null), top = useRef(0)
  const place = () => {
    const b = dot.current!.getBoundingClientRect(), t = tip.current!, w = t.offsetWidth, h = t.offsetHeight
    top.current = b.top
    t.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, b.left + b.width / 2 - w / 2))}px`
    t.style.top = `${b.bottom + h + 12 > innerHeight ? b.top - h - 4 : b.bottom + 4}px`
  }
  useEffect(() => { // 화면을 넘기면 말풍선이 단추에서 떨어지므로 닫는다. 누를 때의 작은 흔들림은 따라가기만 한다
    const close = () => {
      if (!tip.current?.matches(':popover-open')) return
      if (Math.abs(dot.current!.getBoundingClientRect().top - top.current) > 24) tip.current.hidePopover()
      else { const from = top.current; place(); top.current = from }
    }
    // 말풍선을 닫으려고 바깥을 누른 것이 그 자리의 버튼까지 누르지 않게 한다.
    let closing = false
    const down = (e: Event) => { const t = e.target as Node; closing = !!tip.current?.matches(':popover-open') && !tip.current.contains(t) && !dot.current!.contains(t) }
    const click = (e: Event) => { if (closing) { e.preventDefault(); e.stopPropagation() } closing = false }
    addEventListener('scroll', close, true); addEventListener('pointerdown', down, true); addEventListener('click', click, true)
    return () => { removeEventListener('scroll', close, true); removeEventListener('pointerdown', down, true); removeEventListener('click', click, true) }
  }, [])
  return <><button ref={dot} type="button" className="info" aria-label={`${about} 설명`} popoverTarget={id}><i aria-hidden="true">i</i></button>
    <div ref={tip} id={id} popover="auto" className="info-tip" role="note" onToggle={e => { if (e.newState === 'open') place() }}>{children}</div></>
}

export function Page({ title, info, action, children, back = true }: { title: string; info?: ReactNode; action?: ReactNode; children: ReactNode; back?: boolean }) {
  return <main className="page">
    <header className="bar">
      {back && <button className="icon" aria-label="뒤로" onClick={() => (history.length > 1 ? history.back() : go('/'))}><ChevronLeft /></button>}
      <h1>{title}</h1>{info && <Info about={title}>{info}</Info>}<span className="gap" />{action}
    </header>
    {children}
  </main>
}

export function Sheet({ title, info, action, onClose, children }: { title: string; info?: ReactNode; action?: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    document.body.classList.add('locked')
    return () => { document.body.classList.remove('locked'); d.close() }
  }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => { if (e.target === ref.current) onClose() }}>
    <div className="sheet-in">
      <header><h2>{title}</h2>{info && <Info about={title}>{info}</Info>}<span className="gap" /><div className="acts">{action}<button className="icon" aria-label="닫기" onClick={onClose}><X /></button></div></header>
      {children}
    </div>
  </dialog>
}

export const Empty = ({ children, onAdd, label }: { children: ReactNode; onAdd?: () => void; label?: string }) =>
  <div className="empty"><p>{children}</p>{onAdd && <button className="btn" onClick={onAdd}>{label}</button>}</div>

export function useName() {
  const { settings } = useStore()
  return (w: Who) => (w === 'a' ? settings.nameA : w === 'b' ? settings.nameB : '둘 다')
}
export const Dot = ({ who }: { who: Who }) => <i className={`dot ${who}`} />
export const Stars = ({ n = 0 }: { n?: number }) => n > 0
  ? <span className="stars" aria-label={`별점 ${n}점`}>{Array.from({ length: n }, (_, i) => <Star key={i} />)}</span> : null

export const safeLink = (s?: string) => { try { const u = new URL(s ?? ''); return /^https?:$/.test(u.protocol) ? u.href : undefined } catch { return undefined } }

/** 지도에 남긴 곳을 다녀온 곳과 가보고 싶은 곳으로 나눈다. */
type Visited = Item<'place'> & { data: { date: string } }
export function usePlaces() {
  const all = useStore().list('place')
  return { been: all.filter((i): i is Visited => !i.data.wish), wish: all.filter(i => i.data.wish) }
}
/** 둘이 정한 순서대로 늘어놓은 습관 */
export function useHabits() {
  const { list, settings } = useStore(), at = (id: string) => { const i = settings.habits?.indexOf(id) ?? -1; return i < 0 ? Infinity : i }
  return [...list('habit')].sort((a, b) => { const x = at(a.id), y = at(b.id); return x === y ? a.createdAt.localeCompare(b.createdAt) : x < y ? -1 : 1 })
}
/** 습관 한 칸. 누를 때마다 했어요, 못 했어요, 빈칸 순서로 바뀐다. 상대방 칸은 보기만 한다. */
export function HabitCheck({ habit, date, who, label }: { habit: string; date: string; who: Slot; label: string }) {
  const { list, me, save, remove } = useStore()
  const log = list('habitlog').find(l => l.data.habit === habit && l.data.date === date && l.author === who), failed = !!log?.data.failed
  const next = () => log && failed ? remove(log) : save('habitlog', { habit, date, ...(log && { failed: true }) }, log?.id ?? `log:${habit}:${date}:${me}`)
  return <button className={`check ${who}`} disabled={who !== me} aria-label={`${label}, ${failed ? '못 했어요' : log ? '했어요' : '아직'}`} aria-pressed={!!log && !failed} data-failed={failed || undefined} onClick={() => void next()}>{failed ? <X /> : <Check />}</button>
}

type Draft = Record<string, unknown>
/** item만 있으면 읽기 화면이, write까지 있으면 수정 화면이 열린다. */
export interface Editing { kind: FormKind; item?: Item; preset?: Draft; write?: boolean }

/** 삭제 단추. 실수로 지우지 않게 두 번 눌러야 지워진다. */
export function Erase({ item, disabled, onDone }: { item: Item; disabled?: boolean; onDone: () => void }) {
  const { remove, toast, list } = useStore(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false)
  return <button type="button" className="btn wide ghost" disabled={disabled || busy} onClick={async () => {
    if (!sure) return setSure(true)
    setBusy(true)
    if (await remove(item)) {
      // 습관을 지우면 그 체크 기록도 함께 정리한다.
      if (item.kind === 'habit') await Promise.all(list('habitlog').filter(l => l.data.habit === item.id).map(remove))
      toast('삭제했어요.'); onDone()
    } else { setBusy(false); setSure(false) }
  }}>{sure ? '한 번 더 누르면 완전히 삭제돼요' : '삭제'}</button>
}

export function EntrySheet({ edit, onClose }: { edit: Editing; onClose: () => void }) {
  const { save, me, backend } = useStore()
  const { name: kindName, fields: all } = FORMS[edit.kind]
  const [d, setD] = useState<Draft>(() => {
    const base: Draft = {}
    // 날짜 없이 저장된 가보고 싶은 곳을 다녀온 곳으로 바꿀 때는 오늘을 채워 둔다.
    if (edit.item) return { ...(all.some(f => f.key === 'date' && f.required) && { date: today() }), ...edit.item.data, ...(edit.item.kind === 'diary' && { photos: photosIn(edit.item.data) }) }
    for (const f of all) {
      if (f.type === 'date' && f.required) base[f.key] = today()
      if (f.type === 'who') base[f.key] = 'both'
      if (f.type === 'slot') base[f.key] = me
      if (f.type === 'choice') base[f.key] = f.options![0]
      if (f.type === 'rating') base[f.key] = 0
      if (f.key === 'yearly') base[f.key] = true
    }
    return { ...base, ...edit.preset }
  })
  const fields = all.filter(f => !(f.unless && d[f.unless])), name = d.wish ? '가보고 싶은 곳' : kindName
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const put = (k: string, v: unknown) => setD(x => ({ ...x, [k]: v }))

  async function submit() {
    const out: Draft = {}
    for (const f of fields) {
      if (f.type === 'photos') continue
      let v = d[f.key]
      if (typeof v === 'string') v = v.trim()
      const blank = v === undefined || v === '' || (f.type === 'money' && !(Number(v) > 0))
      if (f.required && blank && !(f.type === 'photo' && file)) return setErr(`${f.label} 칸을 채워 주세요.`)
      if (f.type === 'url' && !blank && !safeLink(v as string)) return setErr('링크는 https://로 시작하는 주소로 넣어 주세요.')
      if (!blank) out[f.key] = v
    }
    if (out.end && (out.end as string) < (out.date as string)) return setErr('끝나는 날이 시작하는 날보다 빨라요.')
    setBusy(true); setErr('')
    const uploaded: string[] = []
    const put1 = async (f: File) => { const path = await backend.putPhoto(await shrink(f)); uploaded.push(path); return path }
    const many = fields.some(f => f.type === 'photos') ? (d.photos as (string | File)[] | undefined) ?? [] : []
    if (file || many.length) {
      try {
        if (file) out.photo = await put1(file)
        const paths: string[] = []
        for (const p of many) paths.push(typeof p === 'string' ? p : await put1(p))
        if (paths.length) { out.photos = paths; out.photo = paths[0] }
      } catch (e) { console.error(e); uploaded.forEach(p => backend.dropPhoto(p).catch(console.error)); setBusy(false); return setErr('사진을 올리지 못했어요. 다른 사진을 고르거나 다시 시도해 주세요.') }
    }
    const kept = { ...(edit.item?.data ?? {}), ...edit.preset } as Draft
    for (const f of all) { delete kept[f.key]; if (f.type === 'photos') delete kept.photo }
    const ok = await save(edit.kind, { ...kept, ...out } as unknown as DataMap[FormKind], edit.item?.id)
    setBusy(false)
    if (ok) onClose()
    else uploaded.forEach(p => backend.dropPhoto(p).catch(console.error))
  }
  return <Sheet title={edit.item ? `${name} 고치기` : `${name} 남기기`} onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); void submit() }} noValidate>
      {fields.map(f => <FieldRow key={f.key} f={f} v={d[f.key]} put={v => put(f.key, v)} file={file} setFile={setFile} />)}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn wide" disabled={busy}>{busy ? '저장하는 중' : '저장'}</button>
      {edit.item && <Erase item={edit.item} disabled={busy} onDone={onClose} />}
    </form>
  </Sheet>
}

function FieldRow({ f, v, put, file, setFile }: { f: Field; v: unknown; put: (v: unknown) => void; file?: File; setFile: (f?: File) => void }) {
  const nameOf = useName(); const { pair } = useStore()
  const id = `f-${f.key}`
  const s = (v as string | undefined) ?? ''
  const chips = (opts: { value: string; label: string }[]) => <div className="chips" role="group" aria-label={f.label}>
    {opts.map(o => <button type="button" key={o.value} aria-pressed={v === o.value} onClick={() => put(o.value)}>{o.label}</button>)}
  </div>
  if (f.type === 'toggle') return <label className="field toggle"><span>{f.label}</span><input type="checkbox" role="switch" checked={!!v} onChange={e => put(e.target.checked || undefined)} /></label>
  if (f.type === 'photo') return <PhotoField f={f} path={s} file={file} setFile={setFile} clear={() => { setFile(undefined); put(undefined) }} />
  if (f.type === 'photos') return <PhotosField f={f} list={(v as (string | File)[] | undefined) ?? []} put={put} />
  const body = (() => {
    switch (f.type) {
      case 'textarea': return <textarea id={id} rows={4} value={s} onChange={e => put(e.target.value)} />
      case 'who': return chips((['both', ...pair] as const).map(w => ({ value: w, label: nameOf(w) })))
      case 'slot': return chips(pair.map(w => ({ value: w, label: nameOf(w) })))
      case 'choice': return chips(f.options!.map(o => ({ value: o, label: o })))
      case 'rating': return <div className="rate" role="group" aria-label="별점">{[1, 2, 3, 4, 5].map(n =>
        <button type="button" key={n} aria-label={`${n}점`} aria-pressed={Number(v) >= n} onClick={() => put(v === n ? 0 : n)}><Star /></button>)}</div>
      case 'money': return <input id={id} inputMode="numeric" value={v ? Number(v).toLocaleString('ko-KR') : ''} placeholder="0"
        onChange={e => put(Number(e.target.value.replace(/\D/g, '').slice(0, 10)) || undefined)} />
      case 'region': return <select id={id} value={s} onChange={e => put(e.target.value)}>
        <option value="">고르기</option>
        <optgroup label="전국">{KOREA.map(([n]) => <option key={n} value={`kr:${n}`}>{n}</option>)}</optgroup>
        <optgroup label="서울">{SEOUL.map(([n]) => <option key={n} value={`seoul:${n}`}>서울 {n}</option>)}</optgroup>
        <optgroup label="해외">{COUNTRIES.map(c => <option key={c.code} value={`world:${c.code}`}>{c.name}</option>)}</optgroup>
      </select>
      default: return <input id={id} type={f.type} value={s} onChange={e => put(e.target.value)} />
    }
  })()
  return <div className="field"><div className="label-row"><label htmlFor={id}>{f.label}</label>{f.hint && <Info about={f.label}>{f.hint}</Info>}</div>{body}</div>
}

/** 고른 파일의 미리보기 */
function Picked({ file, alt }: { file: File; alt: string }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => { const u = URL.createObjectURL(file); setSrc(u); return () => URL.revokeObjectURL(u) }, [file])
  return <img className="photo" src={src} alt={alt} />
}
const MAX_PHOTOS = 10
/** 새로 고른 파일의 이름표. 순서를 바꿔도 같은 사진으로 알아본다. */
const tags = new WeakMap<File, string>()
const tagOf = (p: string | File) => { if (typeof p === 'string') return p; if (!tags.has(p)) tags.set(p, crypto.randomUUID()); return tags.get(p)! }
/** 사진 여러 장. 저장된 사진은 경로로, 새로 고른 사진은 파일로 들고 있다가 저장할 때 올린다. */
function PhotosField({ f, list, put }: { f: Field; list: (string | File)[]; put: (v: unknown) => void }) {
  const { toast } = useStore(), sort = useSort(list.map(tagOf), ids => put(ids.map(id => list.find(p => tagOf(p) === id)!)))
  const add = (files: File[]) => { if (list.length + files.length > MAX_PHOTOS) toast(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요.`); put([...list, ...files].slice(0, MAX_PHOTOS)) }
  return <div className="field"><span className="label">{f.label}</span>
    <ul className="photos">{list.map((p, i) => <li key={tagOf(p)} ref={sort.item(tagOf(p))}>
      {typeof p === 'string' ? <Photo path={p} alt={`${i + 1}번째 사진`} /> : <Picked file={p} alt={`${i + 1}번째 사진`} />}
      {i === 0 && <b>대표</b>}{list.length > 1 && sort.grip(tagOf(p), `${i + 1}번째 사진`)}
      <button type="button" className="drop" aria-label={`${i + 1}번째 사진 빼기`} onClick={() => put(list.filter((_, k) => k !== i))}><X /></button></li>)}
      {list.length < MAX_PHOTOS && <li className="more"><label><Camera />{list.length ? '더 넣기' : '사진 고르기'}<input type="file" accept="image/*" multiple aria-label="사진 고르기" onChange={e => { add([...e.target.files ?? []]); e.target.value = '' }} /></label></li>}</ul></div>
}

function PhotoField({ f, path, file, setFile, clear }: { f: Field; path: string; file?: File; setFile: (f?: File) => void; clear: () => void }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    if (!file) return setSrc(undefined)
    const u = URL.createObjectURL(file); setSrc(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return <div className="field"><span className="label">{f.label}</span>
    <div className="pick">
      <label>{src ? <img src={src} alt="고른 사진" /> : path ? <Photo path={path} alt="저장된 사진" /> : <><Camera />사진 고르기</>}
        <input type="file" accept="image/*" aria-label="사진 고르기" onChange={e => setFile(e.target.files?.[0])} /></label>
      {(src || path) && <button type="button" className="link" onClick={clear}>사진 빼기</button>}
    </div></div>
}
