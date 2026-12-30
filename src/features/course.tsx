import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, ExternalLink, Plus } from 'lucide-react'
import { useStore } from '../store'
import { Empty, Page, safeLink, type Editing } from '../ui'
import { addDays, pretty, today, WEEK, weekday } from '../dates'
import type { Item } from '../types'

type Stop = Item<'stop'>
/** 그날 들를 곳을 정한 순서대로. 순서가 없는 새 곳은 적은 순서로 뒤에 붙는다. */
export function useCourse(date: string) {
  const at = (s: Stop) => s.data.order ?? Infinity
  return useStore().list('stop').filter(s => s.data.date === date).sort((a, b) => at(a) === at(b) ? a.createdAt.localeCompare(b.createdAt) : at(a) < at(b) ? -1 : 1)
}
/** 다녀온 곳 체크. 한 곳이 기록 하나라서 둘이 동시에 다른 곳을 눌러도 서로 덮어쓰지 않는다. */
export function StopCheck({ stop, n }: { stop: Stop; n: number }) {
  const { save } = useStore(), { done, ...rest } = stop.data
  return <button className="check stop" aria-label={`${stop.data.title} 다녀왔어요`} aria-pressed={!!done} onClick={() => void save('stop', done ? rest : { ...rest, done: true }, stop.id)}>{done ? <Check /> : n}</button>
}

export function Course({ date: from, open }: { date?: string; open: (e: Editing) => void }) {
  const { save } = useStore()
  const [date, setDate] = useState(from ?? today())
  const [sorting, setSorting] = useState(false)
  const l = useCourse(date), done = l.filter(s => s.data.done).length
  const add = () => open({ kind: 'stop', preset: { date } })
  const move = async (i: number, by: number) => {
    const next = [...l]; [next[i], next[i + by]] = [next[i + by], next[i]]
    await Promise.all(next.map((s, order) => s.data.order === order ? true : save('stop', { ...s.data, order }, s.id)))
  }
  return <Page title="데이트 경로" action={<button className="icon fill" aria-label="들를 곳 추가" onClick={add}><Plus /></button>}>
    <div className="daynav"><button className="icon" aria-label="전날" onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
      <label><b>{date === today() ? '오늘, ' : ''}{pretty(date)} {WEEK[weekday(date)]}요일</b><input type="date" aria-label="날짜 고르기" value={date} onChange={e => e.target.value && setDate(e.target.value)} /></label>
      <button className="icon" aria-label="다음 날" onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button></div>
    {l.length > 0 && <><p className="lead">{done === l.length ? `${date === today() ? '오늘' : '이날'} 가기로 한 곳을 모두 다녀왔어요` : `${l.length}곳 중 ${done}곳 다녀왔어요`}</p>
      <div className="meter" aria-hidden="true"><i style={{ width: `${done / l.length * 100}%` }} /></div></>}
    {l.length > 1 && <button className="link reorder course-sort" aria-pressed={sorting} onClick={() => setSorting(!sorting)}>{sorting ? '다 바꿨어요' : '순서 바꾸기'}</button>}
    <ol className="course">{l.map((s, i) => <li key={s.id} data-done={s.data.done || undefined}><StopCheck stop={s} n={i + 1} />
      <button className="grow" onClick={() => open({ kind: 'stop', item: s })}><b>{s.data.title}</b><small>{[s.data.time, s.data.memo].filter(Boolean).join(', ')}</small></button>
      {sorting ? <><button className="icon" aria-label={`${s.data.title} 위로`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp /></button><button className="icon" aria-label={`${s.data.title} 아래로`} disabled={i === l.length - 1} onClick={() => void move(i, 1)}><ArrowDown /></button></>
        : safeLink(s.data.link) && <a className="icon" href={safeLink(s.data.link)} target="_blank" rel="noopener noreferrer" aria-label={`${s.data.title} 지도 열기`}><ExternalLink /></a>}</li>)}</ol>
    {!l.length && <Empty onAdd={add} label="들를 곳 추가">갈 곳을 순서대로 적고, 다녀올 때마다 체크해요.</Empty>}</Page>
}
