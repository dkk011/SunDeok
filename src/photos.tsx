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

/** 사진만 화면 가득 보기. 두 손가락이나 두 번 누르기로 더 키우고, 사진 바깥을 누르면 닫힌다. 세로로 긴 사진도 누를 바깥이 남도록 높이는 82%까지만 쓴다. */
export function Lightbox({ path, alt, onClose }: { path: string; alt?: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), pic = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(1)
  const at = useRef({ s: 1, x: 0, y: 0 }), fingers = useRef(new Map<number, { x: number; y: number }>()), touch = useRef({ far: 0, last: 0 })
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
  const lift = (e: PointerEvent) => { fingers.current.delete(e.pointerId) }
  return <dialog ref={box} className="lightbox" aria-label="사진 크게 보기" onCancel={e => { e.preventDefault(); e.stopPropagation(); onClose() }}
    onPointerDown={e => { if (!fingers.current.size) touch.current.far = 0; fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}
    onClick={e => {
      e.stopPropagation()
      if (touch.current.far > 10) return // 옮기거나 벌린 것은 누른 것이 아니다
      if (!pic.current!.contains(e.target as Node)) return onClose()
      const twice = e.timeStamp - touch.current.last < 320; touch.current.last = twice ? 0 : e.timeStamp
      if (twice) zoom(at.current.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true)
    }}>
    <div ref={pic} className="zoomed" style={{ aspectRatio: ratio, width: `min(100vw, ${ratio * 82}dvh)` }}><Photo path={path} alt={alt || '사진'} onRatio={setRatio} /></div>
    <button className="icon" aria-label="사진 닫기" onClick={onClose}><X /></button>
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
