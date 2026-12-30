import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ImageOff, X } from 'lucide-react'
import { useStore } from './store'
import type { Backend } from './backend'

const cache = new Map<string, { at: number; url: Promise<string> }>()
function resolve(b: Backend, path: string) {
  const hit = cache.get(path)
  if (hit && Date.now() - hit.at < 20 * 3600_000) return hit.url
  const url = b.photoUrl(path)
  url.catch(() => cache.delete(path))
  cache.set(path, { at: Date.now(), url })
  return url
}

export function Photo({ path, alt = '', className, onRatio }: { path: string; alt?: string; className?: string; onRatio?: (r: number) => void }) {
  const { backend } = useStore()
  const [src, setSrc] = useState<string>()
  const [bad, setBad] = useState(false)
  useEffect(() => {
    let live = true
    setSrc(undefined); setBad(false)
    resolve(backend, path).then(u => live && setSrc(u), () => live && setBad(true))
    return () => { live = false }
  }, [backend, path])
  if (bad) return <span className={`photo missing ${className ?? ''}`}><ImageOff aria-label="사진을 불러오지 못했어요" /></span>
  return src ? <img className={`photo ${className ?? ''}`} src={src} alt={alt} loading="lazy" draggable={false} onLoad={e => onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} onError={() => setBad(true)} /> : <span className={`photo ${className ?? ''}`} />
}

/** 사진 여러 장을 옆으로 넘겨 본다. 누르면 크게 보고, 닫으면 보던 사진으로 돌아온다. */
export function Slides({ paths, alt }: { paths: string[]; alt: string }) {
  const row = useRef<HTMLDivElement>(null), [n, setN] = useState(0), [big, setBig] = useState(false)
  const show = (i: number, smooth = true) => row.current!.scrollTo({ left: i * row.current!.clientWidth, behavior: smooth ? 'smooth' : 'instant' })
  const many = paths.length > 1
  return <div className="slides" role="group" aria-label={many ? `사진 ${paths.length}장` : undefined}>
    <div className="slide-row" ref={row} onScroll={e => { const r = e.currentTarget; setN(Math.max(0, Math.min(paths.length - 1, Math.round(r.scrollLeft / r.clientWidth)))) }}>
      {paths.map((p, i) => <button key={p} className="enlarge" aria-label={many ? `${i + 1}번째 사진 크게 보기` : '사진 크게 보기'} onClick={() => { setN(i); setBig(true) }}><Photo path={p} alt={many ? `${alt} ${i + 1}` : alt} /></button>)}</div>
    {many && <><p className="nth" aria-live="polite">{n + 1} / {paths.length}</p><div className="pips">{paths.map((p, i) => <button key={p} aria-label={`${i + 1}번째 사진으로`} aria-current={i === n || undefined} onClick={() => show(i)}><i /></button>)}</div></>}
    {big && <Lightbox paths={paths} start={n} alt={alt} onClose={at => { setBig(false); show(at, false) }} />}
  </div>
}

/** 사진만 화면 가득 보기. 두 손가락이나 두 번 누르기로 더 키우고, 사진 바깥을 누르면 닫힌다. 세로로 긴 사진도 누를 바깥이 남도록 높이는 82%까지만 쓴다. */
export function Lightbox({ paths, start = 0, alt, onClose }: { paths: string[]; start?: number; alt?: string; onClose: (at: number) => void }) {
  const [n, setN] = useState(start), path = paths[n] ?? paths[0]
  const box = useRef<HTMLDialogElement>(null), pic = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(1)
  const at = useRef({ s: 1, x: 0, y: 0 }), fingers = useRef(new Map<number, { x: number; y: number }>()), touch = useRef({ far: 0, last: 0, x: 0, y: 0, many: false })
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return () => d.close() }, [])

  /** 사진이 화면 밖으로 달아나지 않는 범위에서 옮긴다. */
  const put = (s: number, x: number, y: number, slide = false) => {
    const el = pic.current!, edge = (v: number, size: number, view: number) => { const m = Math.max(0, (size * s - view) / 2); return Math.max(-m, Math.min(m, v)) }
    s = Math.max(1, Math.min(4, s)); at.current = { s, x: edge(x, el.offsetWidth, innerWidth), y: edge(y, el.offsetHeight, innerHeight) }
    el.style.transition = slide ? 'transform .22s ease-out' : 'none'; el.style.transform = `translate(${at.current.x}px,${at.current.y}px) scale(${s})`
  }
  /** (px, py) 자리를 그대로 둔 채 배율만 바꾼다. */
  const zoom = (next: number, px: number, py: number, slide = false) => {
    const { s, x, y } = at.current, k = Math.max(1, Math.min(4, next)) / s, cx = px - innerWidth / 2, cy = py - innerHeight / 2
    put(s * k, cx - (cx - x) * k, cy - (cy - y) * k, slide)
  }
  const move = (e: PointerEvent) => {
    const all = fingers.current, was = all.get(e.pointerId); if (!was) return
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1], now = { x: e.clientX, y: e.clientY }
    touch.current.far += Math.hypot(now.x - was.x, now.y - was.y); all.set(e.pointerId, now)
    if (other) zoom(at.current.s * Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)), (now.x + other.x) / 2, (now.y + other.y) / 2)
    else if (at.current.s > 1) put(at.current.s, at.current.x + now.x - was.x, at.current.y + now.y - was.y)
  }
  /** 다음 사진으로 넘기면서 확대를 푼다. */
  const turn = (by: number) => { if (!paths[n + by]) return; put(1, 0, 0); setN(n + by) }
  const lift = (e: PointerEvent, cancel = false) => {
    fingers.current.delete(e.pointerId)
    const t = touch.current, dx = e.clientX - t.x, dy = e.clientY - t.y
    // 확대하지 않았을 때 한 손가락으로 옆으로 밀면 사진을 넘긴다.
    if (!cancel && !t.many && at.current.s === 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1)
  }
  return <dialog ref={box} className="lightbox" aria-label="사진 크게 보기" onCancel={e => { e.preventDefault(); e.stopPropagation(); onClose(n) }} onKeyDown={e => { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1) }}
    onPointerDown={e => { const t = touch.current; if (fingers.current.size) t.many = true; else { t.far = 0; t.many = false; t.x = e.clientX; t.y = e.clientY } fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }} onPointerMove={move} onPointerUp={e => lift(e)} onPointerCancel={e => lift(e, true)}
    onClick={e => {
      e.stopPropagation()
      if (touch.current.far > 10) return // 옮기거나 벌린 것은 누른 것이 아니다
      if (!pic.current!.contains(e.target as Node)) return onClose(n)
      const twice = e.timeStamp - touch.current.last < 320; touch.current.last = twice ? 0 : e.timeStamp
      if (twice) zoom(at.current.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true)
    }}>
    <div ref={pic} className="zoomed" style={{ aspectRatio: ratio, width: `min(100vw, ${ratio * 82}dvh)` }}><Photo path={path} alt={alt || '사진'} onRatio={setRatio} /></div>
    <button className="icon" aria-label="사진 닫기" onClick={() => onClose(n)}><X /></button>
    {paths.length > 1 && <p className="nth" role="status">{n + 1} / {paths.length}</p>}
  </dialog>
}

/** 긴 변 1600px JPEG로 줄인다. 다시 그리면서 위치 정보(EXIF)도 사라진다. */
export async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('변환 실패'))), 'image/jpeg', 0.84))
  } finally { URL.revokeObjectURL(url) }
}
