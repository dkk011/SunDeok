import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Empty, Page, useName, type Editing } from '../ui'
import { Photo } from '../photos'
import { monthGrid, nextYearly, pretty, shiftMonth, today, WEEK, weekday } from '../dates'

export function Calendar({ open }: { open: (e: Editing) => void }) {
  const { list } = useStore()
  const nameOf = useName()
  const t = today()
  const [month, setMonth] = useState(t.slice(0, 7))
  const [day, setDay] = useState(t)
  const events = list('event')
  const on = (d: string) => events.filter(e => e.data.date <= d && (e.data.end ?? e.data.date) >= d).sort((a, b) => (a.data.time ?? '').localeCompare(b.data.time ?? ''))
  const annivs = (d: string) => list('anniv').filter(i => i.data.yearly ? d >= i.data.date && nextYearly(i.data.date, d) === d : i.data.date === d)
  const sel = on(day), an = annivs(day), di = list('diary').filter(i => i.data.date === day)
  const step = (n: number) => { const m = shiftMonth(month, n); setMonth(m); setDay(m === t.slice(0, 7) ? t : `${m}-01`) }
  return <Page title={`${Number(month.slice(5))}월`} back={false} action={<div className="acts"><span className="year">{month.slice(0, 4)}</span>
    <button className="icon" aria-label="이전 달" onClick={() => step(-1)}><ChevronLeft /></button><button className="icon" aria-label="다음 달" onClick={() => step(1)}><ChevronRight /></button></div>}>
    <div className="cal"><div className="wk">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
      <div className="grid">{monthGrid(month).map(d => {
        const e = on(d), pic = e.find(x => x.data.photo)?.data.photo, date = e.some(x => x.data.isDate)
        return <button key={d} aria-label={`${pretty(d)}${date ? ', 데이트' : ''}, 일정 ${e.length}개`} aria-pressed={d === day} data-out={!d.startsWith(month) || undefined} data-today={d === t || undefined} data-date={date || undefined} data-sun={weekday(d) === 0 || undefined} data-pic={!!pic || undefined}
          onClick={() => { setDay(d); setMonth(d.slice(0, 7)) }}>{pic && <Photo path={pic} />}<b>{Number(d.slice(8))}</b><i>{annivs(d).length > 0 && <em />}{e.slice(0, 3).map(x => <Dot key={x.id} who={x.data.who} />)}</i></button>
      })}</div></div>
    <p className="legend"><span><Dot who="a" />{nameOf('a')}</span><span><Dot who="b" />{nameOf('b')}</span><span><Dot who="both" />둘 다</span><span><i className="ringkey" />데이트</span></p>
    <section className="group"><h2>{pretty(day)} {WEEK[weekday(day)]}요일<button className="icon fill" aria-label="이 날 일정 추가" onClick={() => open({ kind: 'event', preset: { date: day } })}><Plus /></button></h2>
      {an.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'anniv', item: i })}><span className="grow"><b>{i.data.title}</b><small>기념일</small></span></button>)}
      {sel.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'event', item: i })}><Dot who={i.data.who} /><span className="grow"><b>{i.data.title}</b><small>{[i.data.time, nameOf(i.data.who), i.data.end && `${pretty(i.data.end)}까지`, i.data.memo].filter(Boolean).join(', ')}</small></span>{i.data.photo && <Photo path={i.data.photo} className="thumb" />}</button>)}
      {di.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'diary', item: i })}><Dot who={i.author} /><span className="grow"><b>{i.data.title}</b><small>{nameOf(i.author)}의 일기</small></span></button>)}
      {!sel.length && !an.length && !di.length && <Empty>이 날은 비어 있어요.</Empty>}</section>
  </Page>
}
