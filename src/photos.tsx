import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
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

export function Photo({ path, alt = '', className }: { path: string; alt?: string; className?: string }) {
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
  return src ? <img className={`photo ${className ?? ''}`} src={src} alt={alt} loading="lazy" onError={() => setBad(true)} /> : <span className={`photo ${className ?? ''}`} />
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
