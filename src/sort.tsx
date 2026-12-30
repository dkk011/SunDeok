import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { GripVertical } from 'lucide-react'

interface Drag { id: string; ids: string[]; from: number; to: number; x: number; y: number; px: number; py: number; scroll: number; /** 끌기 시작할 때 내려갈 수 있던 끝. 끄는 항목 때문에 페이지가 늘어나도 더 내려가지 않는다 */ max: number; box: HTMLElement; els: HTMLElement[]; rects: { x: number; y: number; w: number; h: number }[]; frame: number }

/**
 * 손잡이를 끌어 순서를 바꾼다. 세로 목록과 격자(사진)에 함께 쓴다.
 * 끄는 동안에는 화면을 다시 그리지 않고 위치만 옮기며, 손을 뗄 때 한 번만 onSort를 부른다.
 */
export function useSort(ids: string[], onSort: (ids: string[]) => void) {
  const items = useRef(new Map<string, HTMLElement>()), drag = useRef<Drag>(undefined), latest = useRef(ids)
  latest.current = ids

  const clear = (d: Drag) => {
    cancelAnimationFrame(d.frame)
    for (const e of d.els) { e.style.transform = e.style.transition = ''; e.removeAttribute('data-held') }
    d.els[0].parentElement?.removeAttribute('data-sorting')
    drag.current = undefined
  }
  useEffect(() => () => { if (drag.current) cancelAnimationFrame(drag.current.frame) }, [])

  const order = (d: Drag) => { const n = d.ids.map((_, i) => i); n.splice(d.to, 0, ...n.splice(d.from, 1)); return n }
  /** 손가락을 따라 옮기고, 나머지는 비켜 줄 자리로 보낸다. */
  const paint = (d: Drag) => {
    const held = d.rects[d.from], end = d.rects[d.rects.length - 1], room = 12
    // 목록 밖으로는 조금만 나간다.
    const dx = d.px - d.x, dy = Math.max(d.rects[0].y - held.y - room, Math.min(end.y + end.h - held.y - held.h + room, d.py - d.y + d.box.scrollTop - d.scroll))
    const grid = d.rects.some(r => Math.abs(r.x - held.x) > 1), cx = held.x + held.w / 2 + (grid ? dx : 0), cy = held.y + held.h / 2 + dy
    let near = Infinity
    d.rects.forEach((r, i) => { const far = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy); if (far < near) { near = far; d.to = i } })
    const gap = !grid && d.rects[1] ? d.rects[1].y - d.rects[0].y - d.rects[0].h : 0
    let y = d.rects[0].y
    order(d).forEach((i, at) => {
      const r = d.rects[i], to = grid ? d.rects[at] : { x: r.x, y } // 줄마다 높이가 달라도 겹치지 않게 차례로 쌓는다
      if (!grid) y += r.h + gap
      d.els[i].style.transform = i === d.from ? `translate(${grid ? dx : 0}px,${dy}px) scale(1.03)` : `translate(${to.x - r.x}px,${to.y - r.y}px)`
    })
  }
  /** 화면 끝에 가까이 가면 목록이 따라 움직인다. */
  const roll = () => {
    const d = drag.current; if (!d) return
    const edge = 90, up = edge - d.py, down = d.py - (innerHeight - edge), by = up > 0 ? -Math.min(12, up / 5) : down > 0 ? Math.min(12, down / 5) : 0
    if (by) { const was = d.box.scrollTop; d.box.scrollTop = Math.min(d.max, was + by); if (d.box.scrollTop !== was) paint(d) }
    d.frame = requestAnimationFrame(roll)
  }
  const end = (keep: boolean) => {
    const d = drag.current; if (!d) return
    const next = order(d).map(i => d.ids[i]), same = d.ids.join() === latest.current.join() // 끄는 사이 상대방이 목록을 바꿨으면 그만둔다
    clear(d)
    if (keep && same && d.to !== d.from) onSort(next)
  }

  const handle = (id: string) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button || drag.current) return
      const els = ids.map(i => items.current.get(i)!), from = ids.indexOf(id), box = (e.currentTarget.closest('.sheet') ?? document.scrollingElement!) as HTMLElement
      if (from < 0 || els.some(x => !x)) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id, ids: [...ids], from, to: from, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, scroll: box.scrollTop, max: box.scrollHeight - box.clientHeight, box, els, frame: 0, rects: els.map(x => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }) }
      els.forEach((x, i) => { if (i !== from) x.style.transition = 'transform .16s ease-out' })
      els[from].setAttribute('data-held', ''); els[0].parentElement?.setAttribute('data-sorting', '')
      navigator.vibrate?.(8); roll()
    },
    onPointerMove(e: PointerEvent) { const d = drag.current; if (d?.id === id) { d.px = e.clientX; d.py = e.clientY; paint(d) } },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    /** 손가락으로 끌기 어려울 때는 방향키로도 옮긴다. */
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const by = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0, at = ids.indexOf(id)
      if (!by || at + by < 0 || at + by >= ids.length) return
      e.preventDefault(); const n = [...ids]; n.splice(at + by, 0, ...n.splice(at, 1)); onSort(n)
      const me = e.currentTarget; requestAnimationFrame(() => me.focus())
    },
  })
  return {
    /** 줄마다 ref로 단다 */
    item: (id: string) => (e: HTMLElement | null) => { if (e) items.current.set(id, e); else items.current.delete(id) },
    grip: (id: string, name: string) => <button type="button" className="grip" aria-label={`${name} 끌어서 옮기기`} {...handle(id)}><GripVertical /></button>,
  }
}
