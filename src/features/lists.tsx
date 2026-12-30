import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, ExternalLink, Plus, X } from 'lucide-react'
import { photosIn, useStore } from '../store'
import { Dot, Empty, HabitCheck, Page, Sheet, Stars, safeLink, useHabits, useName, usePlaces, type Editing } from '../ui'
import { Photo } from '../photos'
import { addDays, dayCount, diffDays, milestones, moment, nextYearly, pretty, shiftMonth, today, WEEK, weekday } from '../dates'
import { FORMS, type FormKind } from '../schema'
import { dLabel } from './main'
import { regionName } from '../regions'
import type { Slot } from '../types'

type P = { open: (e: Editing) => void }
const Add = ({ kind, open }: P & { kind: FormKind }) => <button className="icon fill" aria-label={`${FORMS[kind].name} 추가`} onClick={() => open({ kind })}><Plus /></button>
const newest = <T extends { data: { date: string }; createdAt: string }>(l: T[]) => [...l].sort((a, b) => (b.data.date + b.createdAt).localeCompare(a.data.date + a.createdAt))
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`

export function Diary({ open }: P) {
  const nameOf = useName(); const l = newest(useStore().list('diary'))
  return <Page title="일기" action={<Add kind="diary" open={open} />}>
    {l.map(i => <button className={`entry by-${i.author}`} key={i.id} onClick={() => open({ kind: 'diary', item: i })}><small><Dot who={i.author} />{nameOf(i.author)}, {pretty(i.data.date)} {WEEK[weekday(i.data.date)]}요일</small><h2>{i.data.title}</h2>{i.data.photo && <span className="lead-photo"><Photo path={i.data.photo} />{photosIn(i.data).length > 1 && <em className="nth">사진 {photosIn(i.data).length}장</em>}</span>}<p>{i.data.body}</p></button>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'diary' })} label="일기 쓰기">서로의 하루를 여기에 모아요.</Empty>}</Page>
}

export function Bucket({ open }: P) {
  const { list, save } = useStore()
  const l = [...list('bucket')].sort((a, b) => Number(!!a.data.done) - Number(!!b.data.done) || a.createdAt.localeCompare(b.createdAt))
  return <Page title="버킷리스트" action={<Add kind="bucket" open={open} />}>
    {l.length > 0 && <p className="lead">{l.length}개 중 {l.filter(i => i.data.done).length}개 해냈어요</p>}
    {l.map(i => <div className="row" key={i.id} data-done={i.data.done || undefined}><button className="check" aria-label={`${i.data.title} 완료`} aria-pressed={!!i.data.done} onClick={() => void save('bucket', { title: i.data.title, ...(i.data.done ? {} : { done: true, doneDate: today() }) }, i.id)}><Check /></button>
      <button className="grow" onClick={() => open({ kind: 'bucket', item: i })}><b>{i.data.title}</b>{i.data.doneDate && <small>{pretty(i.data.doneDate)}에 완료</small>}</button></div>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'bucket' })} label="첫 번째 적기">같이 해보고 싶은 것을 적어요.</Empty>}</Page>
}

export function Album({ open }: P) {
  const l = newest(useStore().list('photo'))
  const months = [...new Set(l.map(i => i.data.date.slice(0, 7)))]
  return <Page title="앨범" action={<Add kind="photo" open={open} />}>
    {months.map(m => <section key={m}><h2 className="month">{m.slice(0, 4)}년 {Number(m.slice(5))}월</h2><div className="album">{l.filter(i => i.data.date.startsWith(m)).map(i => <button key={i.id} aria-label={i.data.caption ?? pretty(i.data.date)} onClick={() => open({ kind: 'photo', item: i })}><Photo path={i.data.photo} alt={i.data.caption} />{i.data.caption && <span>{i.data.caption}</span>}</button>)}</div></section>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'photo' })} label="사진 올리기">둘만 보는 사진첩이에요.</Empty>}</Page>
}

export function Culture({ open }: P) {
  const l = newest(useStore().list('culture')); const [type, setType] = useState('전체')
  const types = ['전체', ...new Set(l.map(i => i.data.type))]; const cur = types.includes(type) ? type : '전체'
  return <Page title="같이 본 것" action={<Add kind="culture" open={open} />}>
    {l.length > 0 && <div className="chips">{types.map(t => <button key={t} aria-pressed={cur === t} onClick={() => setType(t)}>{t}</button>)}</div>}
    {l.filter(i => cur === '전체' || i.data.type === cur).map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'culture', item: i })}><span className="tag">{i.data.type}</span><span className="grow"><b>{i.data.title}</b><Stars n={i.data.rating} /><small>{[pretty(i.data.date), i.data.memo].filter(Boolean).join(', ')}</small></span></button>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'culture' })} label="기록하기">영화, 전시, 책까지 함께 본 것을 남겨요.</Empty>}</Page>
}

export function Food({ open }: P) {
  const l = [...useStore().list('food')].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const [done, setDone] = useState(false)
  const cur = l.filter(i => !!i.data.visited === done)
  return <Page title="맛집" action={<Add kind="food" open={open} />}>
    <div className="chips"><button aria-pressed={!done} onClick={() => setDone(false)}>가보고 싶은 곳</button><button aria-pressed={done} onClick={() => setDone(true)}>가본 곳</button></div>
    {cur.map(i => <div className="row" key={i.id}><button className="grow" onClick={() => open({ kind: 'food', item: i })}><b>{i.data.title}</b><Stars n={i.data.rating} /><small>{[i.data.area, i.data.memo].filter(Boolean).join(', ')}</small></button>{safeLink(i.data.link) && <a className="icon" href={safeLink(i.data.link)} target="_blank" rel="noopener noreferrer" aria-label={`${i.data.title} 지도 열기`}><ExternalLink /></a>}</div>)}
    {!cur.length && <Empty onAdd={() => open({ kind: 'food', preset: done ? { visited: true } : {} })} label="맛집 적기">{done ? '다녀온 가게를 기록해요.' : '다음 데이트에 갈 가게를 모아요.'}</Empty>}</Page>
}

export function Habit({ open }: P) {
  const { me } = useStore(); const nameOf = useName(); const t = today(); const l = useHabits(); const [sorting, setSorting] = useState(false)
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)); const other: Slot = me === 'a' ? 'b' : 'a'
  return <Page title="습관" action={<Add kind="habit" open={open} />}>
    {l.length > 0 && <p className="lead marks">누를 때마다 바뀌어요. <span><Check />했어요</span> <span><X />못 했어요</span> <span>빈칸</span></p>}
    {l.length > 1 && <button className="link reorder" onClick={() => setSorting(true)}>순서 바꾸기</button>}
    {l.map(h => <section className="habit" key={h.id}><button className="grow" onClick={() => open({ kind: 'habit', item: h })}><b>{h.data.title}</b></button>
      <div className="days"><span />{week.map(d => <small key={d}>{d === t ? '오늘' : WEEK[weekday(d)]}</small>)}
        {[me, other].map(s => [<small key={s} className="nm">{nameOf(s)}</small>, ...week.map(d => <HabitCheck key={s + d} habit={h.id} date={d} who={s} label={`${nameOf(s)} ${pretty(d)} ${h.data.title}`} />)])}</div></section>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'habit' })} label="습관 만들기">매일 같이 해볼 것을 정해요.</Empty>}
    {sorting && <HabitOrder onClose={() => setSorting(false)} />}</Page>
}

function HabitOrder({ onClose }: { onClose: () => void }) {
  const { settings, save } = useStore(); const l = useHabits()
  const move = (i: number, by: number) => { const ids = l.map(h => h.id); [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; void save('settings', { ...settings, habits: ids }, 'settings') }
  return <Sheet title="습관 순서" onClose={onClose}><p className="hint">두 사람 화면에 똑같이 적용돼요.</p>
    <ul className="order">{l.map((h, i) => <li key={h.id}><span className="grow">{h.data.title}</span>
      <button className="icon" aria-label={`${h.data.title} 위로`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
      <button className="icon" aria-label={`${h.data.title} 아래로`} disabled={i === l.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button></li>)}</ul></Sheet>
}

export function Money({ open }: P) {
  const { list, pair } = useStore(); const nameOf = useName(); const [m, setM] = useState(today().slice(0, 7))
  const l = newest(list('money').filter(i => i.data.date.startsWith(m))); const sum = (f: (i: typeof l[number]) => boolean) => l.filter(f).reduce((n, i) => n + i.data.amount, 0)
  const total = sum(() => true), a = sum(i => i.data.paidBy === 'a'), b = total - a, gap = Math.floor(Math.abs(a - b) / 2)
  const cats = [...new Set(l.map(i => i.data.category))].map(c => ({ c, n: sum(i => i.data.category === c) })).sort((x, y) => y.n - x.n)
  return <Page title="가계부" action={<Add kind="money" open={open} />}>
    <div className="ledger"><div className="mv"><button className="icon" aria-label="이전 달" onClick={() => setM(shiftMonth(m, -1))}><ChevronLeft /></button><span>{m.slice(0, 4)}년 {Number(m.slice(5))}월</span><button className="icon" aria-label="다음 달" onClick={() => setM(shiftMonth(m, 1))}><ChevronRight /></button></div>
      <strong>{won(total)}</strong>{total > 0 && <><div className="split">{pair.map(w => <i key={w} className={w} style={{ flexGrow: w === 'a' ? a : b }} />)}</div><p>{pair.map(w => <span key={w}><Dot who={w} />{nameOf(w)} {won(w === 'a' ? a : b)}</span>)}</p>
        {gap > 0 && <p className="hint">반씩 낸다면 {nameOf(a > b ? 'b' : 'a')} → {nameOf(a > b ? 'a' : 'b')} {won(gap)}</p>}</>}</div>
    {cats.length > 1 && <div className="cats">{cats.map(({ c, n }) => <div key={c}><span>{c}</span><div className="meter"><i style={{ width: `${n / cats[0].n * 100}%` }} /></div><span>{won(n)}</span></div>)}</div>}
    {l.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'money', item: i })}><Dot who={i.data.paidBy} /><span className="grow"><b>{i.data.title}</b><small>{pretty(i.data.date)}, {i.data.category}</small></span><b className="num">{won(i.data.amount)}</b></button>)}
    {!l.length && <Empty onAdd={() => open({ kind: 'money' })} label="지출 적기">이 달에는 아직 지출이 없어요.</Empty>}</Page>
}

export function Anniv({ open }: P) {
  const { list, settings: { start } } = useStore(); const t = today(); const items = list('anniv')
  const [years, setYears] = useState(1)
  // 100일 단위와 주년은 만난 날에서 저절로 생긴다. 앞으로 1년치를 먼저 보여 주고 원하면 더 펼친다.
  const mine = items.filter(i => i.data.yearly || i.data.date >= t).map(i => ({ key: i.id, title: i.data.title, date: i.data.yearly ? nextYearly(i.data.date, t) : i.data.date }))
  const soon = [...milestones(start, t, addDays(t, years * 365)), ...mine].sort((a, b) => a.date.localeCompare(b.date))
  const past = [...(start < t ? milestones(start, start, addDays(t, -1)) : []), ...items.filter(i => !i.data.yearly && i.data.date < t).map(i => ({ key: i.id, title: i.data.title, date: i.data.date }))].sort((a, b) => b.date.localeCompare(a.date))
  const row = ({ key, title, date }: { key: string; title: string; date: string }) => { const item = items.find(i => i.id === key); const inner = <><span className="grow"><b>{title}</b><small>{pretty(date)} {WEEK[weekday(date)]}요일</small></span><b className="num">{dLabel(date)}</b></>; return item ? <button className="row" key={key} onClick={() => open({ kind: 'anniv', item })}>{inner}</button> : <div className="row" key={key}>{inner}</div> }
  return <Page title="기념일" action={<Add kind="anniv" open={open} />}><p className="lead">{pretty(start)}부터 {dayCount(start, t)}일째. 100일 단위와 주년은 저절로 채워져요.</p>
    {soon.map(row)}<button className="link" onClick={() => setYears(y => y + 1)}>1년치 더 보기</button>{past.length > 0 && <h2 className="month">지나간 날</h2>}{past.map(row)}</Page>
}

export function Note({ open }: P) {
  const nameOf = useName()
  const l = [...useStore().list('note')].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return <Page title="메모" action={<Add kind="note" open={open} />}><div className="notes">{l.map(i => <button key={i.id} onClick={() => open({ kind: 'note', item: i })}><b>{i.data.title}</b><p>{i.data.body}</p><small><Dot who={i.author} />{nameOf(i.author)}, {moment(i.createdAt)}</small></button>)}</div>
    {!l.length && <Empty onAdd={() => open({ kind: 'note' })} label="메모 쓰기">약속, 선물 후보, 뭐든 자유롭게 적어요.</Empty>}</Page>
}

export function Recap() {
  const { list, settings, pair } = useStore(); const nameOf = useName(); const [y, setY] = useState(Number(today().slice(0, 4)))
  const inY = (d?: string) => !!d?.startsWith(String(y))
  const dates = new Set<string>(); for (const e of list('event')) if (e.data.isDate) { const n = diffDays(e.data.date, e.data.end ?? e.data.date); for (let i = 0; i <= Math.min(n, 366); i++) { const d = addDays(e.data.date, i); if (inY(d) && d <= today()) dates.add(d) } }
  const places = usePlaces().been.filter(i => inY(i.data.date)), diary = list('diary').filter(i => inY(i.data.date)), cul = list('culture').filter(i => inY(i.data.date)), photos = newest(list('photo').filter(i => inY(i.data.date)))
  const regions = [...new Set(places.map(i => regionName(i.data.region)))]; const best = [...cul].sort((a, b) => b.data.rating - a.data.rating)[0]
  const stats: [string, number, string, string][] = [
    ['만난 날', dates.size, '일', '달력에 데이트로 표시한 날'],
    ['다녀온 지역', regions.length, '곳', regions.slice(0, 5).join(', ')],
    ['쓴 일기', diary.length, '편', pair.map(w => `${nameOf(w)} ${diary.filter(i => i.author === w).length}`).join(', ')],
    ['같이 본 것', cul.length, '편', best ? `가장 좋았던 건 ${best.data.title}` : ''],
    ['이룬 버킷리스트', list('bucket').filter(i => inY(i.data.doneDate)).length, '개', ''],
    ['남긴 사진', photos.length, '장', ''],
  ]
  return <Page title={`${y}년 돌아보기`} action={<div className="acts"><button className="icon" aria-label="이전 해" disabled={y <= Number(settings.start.slice(0, 4))} onClick={() => setY(y - 1)}><ChevronLeft /></button><button className="icon" aria-label="다음 해" disabled={y >= Number(today().slice(0, 4))} onClick={() => setY(y + 1)}><ChevronRight /></button></div>}>
    {photos.length > 0 && <div className="strip big">{photos.slice(0, 3).map(i => <Photo key={i.id} path={i.data.photo} alt={i.data.caption} />)}</div>}
    <dl className="recap">{stats.map(([n, v, u, s]) => <div key={n}><dt>{n}{s && <small>{s}</small>}</dt><dd>{v}<small>{u}</small></dd></div>)}</dl></Page>
}
