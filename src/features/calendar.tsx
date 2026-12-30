import { useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Empty, Page, useName, type Editing } from '../ui'
import { Photo } from '../photos'
import { monthGrid, pretty, shiftMonth, today, WEEK, weekday } from '../dates'
import { holidays } from '../holidays'
import { useAnnivOn } from './main'

/** 달력 칸은 좁아서 긴 공휴일 이름은 줄여 쓴다. */
const SHORT: Record<string, string> = { '부처님오신날': '부처님', '설날 연휴': '연휴', '추석 연휴': '연휴' }

export function Calendar({ open }: { open: (e: Editing) => void }) {
  const { list, pair } = useStore()
  const nameOf = useName()
  const t = today()
  const [month, setMonth] = useState(t.slice(0, 7))
  const [day, setDay] = useState(t)
  const events = list('event')
  const on = (d: string) => events.filter(e => e.data.date <= d && (e.data.end ?? e.data.date) >= d).sort((a, b) => (a.data.time ?? '').localeCompare(b.data.time ?? ''))
  const annivs = useAnnivOn()
  const sel = on(day), an = annivs(day), red = holidays(day), di = list('diary').filter(i => i.data.date === day)
  const [way, setWay] = useState<'next' | 'prev'>()
  const step = (n: number) => { const m = shiftMonth(month, n); setWay(n > 0 ? 'next' : 'prev'); setMonth(m); setDay(m === t.slice(0, 7) ? t : `${m}-01`) }
  // 옆으로 밀면 달을 넘긴다. 위아래로 더 많이 움직였으면 스크롤로 본다.
  const from = useRef<{ x: number; y: number }>(undefined)
  const drop = (e: PointerEvent) => {
    const a = from.current; from.current = undefined
    if (!a) return
    const dx = e.clientX - a.x, dy = e.clientY - a.y
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
  }
  return <Page title={`${Number(month.slice(5))}월`} action={<div className="acts"><span className="year">{month.slice(0, 4)}</span>
    <button className="icon" aria-label="이전 달" onClick={() => step(-1)}><ChevronLeft /></button><button className="icon" aria-label="다음 달" onClick={() => step(1)}><ChevronRight /></button></div>}>
    <div className="swipe" onPointerDown={e => { from.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : undefined }} onPointerUp={drop} onPointerCancel={() => { from.current = undefined }}>
    <div className="cal"><div className="wk">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
      <div className="grid" key={month} data-way={way}>{monthGrid(month).map(d => {
        const e = on(d), pic = e.find(x => x.data.photo)?.data.photo, date = e.some(x => x.data.isDate), h = holidays(d), a = annivs(d)
        return <button key={d} aria-label={`${[pretty(d), ...h, ...a.map(x => x.title), date && '데이트'].filter(Boolean).join(', ')}, 일정 ${e.length}개`} aria-pressed={d === day} data-out={!d.startsWith(month) || undefined} data-today={d === t || undefined} data-date={date || undefined} data-sun={weekday(d) === 0 || h.length > 0 || undefined} data-pic={!!pic || undefined}
          onClick={() => { const m = d.slice(0, 7); if (m !== month) setWay(m > month ? 'next' : 'prev'); setDay(d); setMonth(m) }}>{pic && <Photo path={pic} />}<b>{Number(d.slice(8))}</b>{h.map(x => <small key={x} className="off">{SHORT[x] ?? x}</small>)}{a.map(x => <small key={x.key}>{x.title}</small>)}<i>{e.slice(0, 3).map(x => <Dot key={x.id} who={x.data.who} />)}</i></button>
      })}</div></div>
    <p className="legend">{pair.map(w => <span key={w}><Dot who={w} />{nameOf(w)}</span>)}<span><Dot who="both" />둘 다</span><span><i className="ringkey" />데이트</span></p>
    <section className="group"><h2>{pretty(day)} {WEEK[weekday(day)]}요일<button className="icon fill" aria-label="이 날 일정 추가" onClick={() => open({ kind: 'event', preset: { date: day } })}><Plus /></button></h2>
      {red.map(h => <div className="row" key={h}><span className="grow"><b className="off">{h}</b><small>공휴일</small></span></div>)}
      {an.map(({ key, title, item }) => { const inner = <span className="grow"><b>{title}</b><small>기념일</small></span>; return item ? <button className="row" key={key} onClick={() => open({ kind: 'anniv', item })}>{inner}</button> : <div className="row" key={key}>{inner}</div> })}
      {sel.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'event', item: i })}><Dot who={i.data.who} /><span className="grow"><b>{i.data.title}</b><small>{[i.data.time, nameOf(i.data.who), i.data.end && `${pretty(i.data.end)}까지`, i.data.memo].filter(Boolean).join(', ')}</small></span>{i.data.photo && <Photo path={i.data.photo} className="thumb" />}</button>)}
      {di.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'diary', item: i })}><Dot who={i.author} /><span className="grow"><b>{i.data.title}</b><small>{nameOf(i.author)}의 일기</small></span></button>)}
      {!sel.length && !red.length && !an.length && !di.length && <Empty>이 날은 비어 있어요.</Empty>}</section></div>
  </Page>
}
