import { memo, useCallback, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Empty, Page, useName, type Editing } from '../ui'
import { Photo } from '../photos'
import { monthGrid, pretty, shiftMonth, today, WEEK, weekday } from '../dates'
import { holidays } from '../holidays'
import { useAnnivOn } from './main'
import { useCourse } from './course'

/** 달력 칸은 좁아서 긴 공휴일 이름은 줄여 쓴다. */
const SHORT: Record<string, string> = { '부처님오신날': '부처님', '설날 연휴': '연휴', '추석 연휴': '연휴' }

/** 한 달 치 날짜 칸. 양옆 달도 미리 그려 두므로 날짜를 골라도 바뀐 달만 다시 그린다. */
const Month = memo(function Month({ month, day, pick }: { month: string; day?: string; pick?: (d: string) => void }) {
  const events = useStore().list('event'), annivs = useAnnivOn(), t = today()
  return <div className="grid" inert={!pick} aria-hidden={!pick || undefined}>{monthGrid(month).map(d => {
    const e = events.filter(x => x.data.date <= d && (x.data.end ?? x.data.date) >= d).sort((a, b) => (a.data.time ?? '').localeCompare(b.data.time ?? ''))
    const pic = e.find(x => x.data.photo)?.data.photo, date = e.some(x => x.data.isDate), h = holidays(d), a = annivs(d)
    return <button key={d} aria-label={`${[pretty(d), ...h, ...a.map(x => x.title), date && '데이트'].filter(Boolean).join(', ')}, 일정 ${e.length}개`} aria-pressed={d === day} data-out={!d.startsWith(month) || undefined} data-today={d === t || undefined} data-date={date || undefined} data-sun={weekday(d) === 0 || h.length > 0 || undefined} data-pic={!!pic || undefined}
      onClick={() => pick?.(d)}>{pic && <Photo path={pic} />}<b>{Number(d.slice(8))}</b>{h.map(x => <small key={x} className="off">{SHORT[x] ?? x}</small>)}{a.map(x => <small key={x.key}>{x.title}</small>)}<i>{e.slice(0, 3).map(x => <Dot key={x.id} who={x.data.who} />)}</i></button>
  })}</div>
})

/** 달 세 개를 옆으로 늘어놓고 손가락을 따라 움직인다. 움직이는 동안에는 화면을 다시 그리지 않고 위치만 바꾼다. */
function useSwipe(month: string, step: (n: number) => void) {
  const view = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; from: number; on: boolean; trail: [number, number][] }>(undefined)
  const last = useRef(month), left = useRef(0), moved = useRef(false)

  const tall = (i: number) => (track.current!.children[i] as HTMLElement).offsetHeight
  /** 가운데 달에서 x만큼 옆으로. 달마다 줄 수가 달라 높이도 함께 이어 준다. */
  const put = (x: number, slide = false) => {
    const w = view.current!.clientWidth, k = Math.min(1, Math.abs(x) / w), ease = slide ? '.32s cubic-bezier(.2,.75,.25,1)' : ''
    track.current!.style.transition = ease && `transform ${ease}`; view.current!.style.transition = ease && `height ${ease}`
    track.current!.style.transform = `translate3d(calc(-33.3333% + ${x}px),0,0)`
    view.current!.style.height = `${tall(1) + (tall(x < 0 ? 2 : 0) - tall(1)) * k}px`
  }
  const now = () => new DOMMatrix(getComputedStyle(track.current!).transform).m41 + view.current!.clientWidth

  // 달이 바뀌면 보이던 자리에서 그대로 이어 가운데로 미끄러진다.
  useLayoutEffect(() => {
    if (last.current === month) return put(0)
    const n = month > last.current ? 1 : -1
    last.current = month; put(left.current + n * view.current!.clientWidth); left.current = 0
    void track.current!.offsetWidth; put(0, true)
  }, [month])
  // 글꼴이나 기록이 늦게 와서 칸 높이가 달라지면 맞춘다.
  useLayoutEffect(() => {
    const size = new ResizeObserver(() => { if (!drag.current && Math.abs(now()) < 1) put(0) })
    for (const c of track.current!.children) size.observe(c)
    return () => size.disconnect()
  }, [month])

  const end = (e: PointerEvent, cancel = false) => {
    const d = drag.current; drag.current = undefined
    if (!d) return
    if (!d.on) { if (d.from) put(0, true); return }
    const w = view.current!.clientWidth, dx = e.clientX - d.x, x = d.from + dx, [px, pt] = d.trail[0], speed = (e.clientX - px) / Math.max(1, e.timeStamp - pt)
    // 휙 밀면 민 방향으로, 천천히 끌면 30% 넘게 갔을 때 넘긴다. 되돌리듯 밀면 제자리로 온다.
    const quick = Math.abs(speed) > .3, n = (quick ? speed : x) < 0 ? 1 : -1
    const go = !cancel && (quick ? dx * speed > 0 && (x * speed > 0 || Math.abs(d.from) > 1) : Math.abs(x) > w * .3)
    if (go) { left.current = n > 0 ? Math.min(0, x) : Math.max(0, x); step(n) } else put(0, true)
  }
  return {
    view, track,
    area: {
      onPointerDown(e: PointerEvent) {
        moved.current = false
        if (!e.isPrimary || e.button) return
        const from = now(); if (Math.abs(from) > 1) put(from) // 미끄러지는 중에 다시 잡으면 그 자리에서 이어 간다
        drag.current = { x: e.clientX, y: e.clientY, from: Math.abs(from) > 1 ? from : 0, on: false, trail: [[e.clientX, e.timeStamp]] }
      },
      onPointerMove(e: PointerEvent) {
        const d = drag.current; if (!d) return
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (!d.on) {
          if (Math.hypot(dx, dy) < 6) return
          if (Math.abs(dx) < Math.abs(dy) * 1.2) return end(e, true) // 위아래 스크롤
          d.on = moved.current = true; d.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); return
        }
        d.trail = [...d.trail, [e.clientX, e.timeStamp] as [number, number]].filter(([, at]) => e.timeStamp - at < 90)
        const w = view.current!.clientWidth; put(Math.max(-w, Math.min(w, d.from + dx)))
      },
      onPointerUp: (e: PointerEvent) => end(e),
      onPointerCancel: (e: PointerEvent) => end(e, true),
      // 밀다가 손을 뗀 자리의 날짜가 눌리지 않게 한다.
      onClickCapture(e: { stopPropagation(): void; preventDefault(): void }) { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false } },
    },
  }
}

export function Calendar({ open }: { open: (e: Editing) => void }) {
  const { list, pair } = useStore()
  const nameOf = useName()
  const t = today()
  const [month, setMonth] = useState(t.slice(0, 7))
  const [day, setDay] = useState(t)
  const annivs = useAnnivOn()
  const sel = list('event').filter(e => e.data.date <= day && (e.data.end ?? e.data.date) >= day).sort((a, b) => (a.data.time ?? '').localeCompare(b.data.time ?? ''))
  const course = useCourse(day), an = annivs(day), red = holidays(day), di = list('diary').filter(i => i.data.date === day)
  const step = (n: number) => { const m = shiftMonth(month, n); setMonth(m); setDay(m === t.slice(0, 7) ? t : `${m}-01`) }
  const pick = useCallback((d: string) => { setDay(d); setMonth(d.slice(0, 7)) }, [])
  const { view, track, area } = useSwipe(month, step)
  return <Page title={`${Number(month.slice(5))}월`} action={<div className="acts"><span className="year">{month.slice(0, 4)}</span>
    <button className="icon" aria-label="이전 달" onClick={() => step(-1)}><ChevronLeft /></button><button className="icon" aria-label="다음 달" onClick={() => step(1)}><ChevronRight /></button></div>}>
    <div className="swipe" {...area}>
    <div className="cal"><div className="wk">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
      <div className="months" ref={view}><div className="track" ref={track}>{[-1, 0, 1].map(n => { const m = shiftMonth(month, n); return <Month key={m} month={m} day={n ? undefined : day} pick={n ? undefined : pick} /> })}</div></div></div>
    <p className="legend">{pair.map(w => <span key={w}><Dot who={w} />{nameOf(w)}</span>)}<span><Dot who="both" />둘 다</span><span><i className="ringkey" />데이트</span></p>
    <section className="group"><h2>{pretty(day)} {WEEK[weekday(day)]}요일<button className="icon fill" aria-label="이 날 일정 추가" onClick={() => open({ kind: 'event', preset: { date: day } })}><Plus /></button></h2>
      {red.map(h => <div className="row" key={h}><span className="grow"><b className="off">{h}</b><small>공휴일</small></span></div>)}
      {an.map(({ key, title, item }) => { const inner = <span className="grow"><b>{title}</b><small>기념일</small></span>; return item ? <button className="row" key={key} onClick={() => open({ kind: 'anniv', item })}>{inner}</button> : <div className="row" key={key}>{inner}</div> })}
      {sel.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'event', item: i })}><Dot who={i.data.who} /><span className="grow"><b>{i.data.title}</b><small>{[i.data.time, nameOf(i.data.who), i.data.end && `${pretty(i.data.end)}까지`, i.data.memo].filter(Boolean).join(', ')}</small></span>{i.data.photo && <Photo path={i.data.photo} className="thumb" />}</button>)}
      {course.length > 0 && <a className="row" href={`#/course/${day}`}><span className="grow"><b>데이트 경로</b><small>{course.map(s => s.data.title).join(' → ')}</small></span><b className="num">{course.filter(s => s.data.done).length} / {course.length}</b></a>}
      {di.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'diary', item: i })}><Dot who={i.author} /><span className="grow"><b>{i.data.title}</b><small>{nameOf(i.author)}의 일기</small></span></button>)}
      {!sel.length && !red.length && !an.length && !di.length && !course.length && <Empty>이 날은 비어 있어요.</Empty>}</section></div>
  </Page>
}
