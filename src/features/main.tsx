import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Bell, BookOpen, CalendarDays, Camera, Check, CheckCheck, Clapperboard, CloudSun, Globe, Images, ListChecks, Map as MapIcon, ChevronRight, LayoutGrid, LogOut, Milestone, NotebookPen, Paintbrush, Palette, Plus, Route, Settings2, Sparkles, UsersRound, Utensils, Wallet, type LucideIcon } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Empty, HabitCheck, Page, Sheet, Stars, useHabits, useName, usePlaces, type Editing } from '../ui'
import { Photo, shrink } from '../photos'
import { dayCount, diffDays, milestones, monthGrid, nextHundred, nextYearly, pretty, today, WEEK, weekday } from '../dates'
import { FORMS, type FormKind } from '../schema'
import { regionName } from '../regions'
import { holidays } from '../holidays'
import { StopCheck, useCourse } from './course'
import { WeatherTile } from './weather'
import type { Item } from '../types'

const KoreaShapes = lazy(() => import('./korea'))
const DuckBoat = lazy(() => import('./duckboat'))
const Sunset = lazy(() => import('./sunset'))
const Dolls = lazy(() => import('./collage'))
const Kraft = lazy(() => import('./collage').then(m => ({ default: m.Kraft })))
const WorldShapes = lazy(() => import('./maps').then(m => ({ default: m.WorldShapes })))

export const FEATURES: { id: string; path: string; name: string; icon: LucideIcon; /** 여기서 남기는 기록. 날씨처럼 보기만 하는 화면에는 없다 */ form?: FormKind }[] = [
  { id: 'calendar', path: '/calendar', name: '달력', icon: CalendarDays, form: 'event' },
  { id: 'weather', path: '/weather', name: '날씨', icon: CloudSun },
  { id: 'course', path: '/course', name: '데이트 경로', icon: Route, form: 'stop' },
  { id: 'diary', path: '/diary', name: '일기', icon: BookOpen, form: 'diary' },
  { id: 'bucket', path: '/bucket', name: '버킷리스트', icon: ListChecks, form: 'bucket' },
  { id: 'album', path: '/album', name: '앨범', icon: Images, form: 'photo' },
  { id: 'map', path: '/map', name: '데이트 지도', icon: MapIcon, form: 'place' },
  { id: 'world', path: '/world', name: '세계 지도', icon: Globe, form: 'place' },
  { id: 'culture', path: '/culture', name: '같이 본 것', icon: Clapperboard, form: 'culture' },
  { id: 'food', path: '/food', name: '맛집', icon: Utensils, form: 'food' },
  { id: 'habit', path: '/habit', name: '습관', icon: CheckCheck, form: 'habit' },
  { id: 'money', path: '/money', name: '가계부', icon: Wallet, form: 'money' },
  { id: 'anniv', path: '/anniv', name: '기념일', icon: Milestone, form: 'anniv' },
  { id: 'note', path: '/note', name: '메모', icon: NotebookPen, form: 'note' },
]

/** 다가오는 기념일: 100일 단위, 만난 날, 직접 추가한 날 */
export function useUpcoming() {
  const { settings, list } = useStore()
  const t = today()
  const h = nextHundred(settings.start, t)
  const y = nextYearly(settings.start, t)
  const years = Number(y.slice(0, 4)) - Number(settings.start.slice(0, 4))
  return [
    { key: 'h', title: `${h.n}일`, date: h.date },
    ...(years > 0 ? [{ key: 'y', title: `${years}주년`, date: y }] : []),
    ...list('anniv').map(i => ({ key: i.id, title: i.data.title, date: i.data.yearly ? nextYearly(i.data.date, t) : i.data.date })),
  ].filter(x => x.date >= t).sort((a, b) => a.date.localeCompare(b.date))
}
/** 그날에 해당하는 우리 기념일: 만난 날, 주년, 100일 단위, 직접 추가한 날 */
export function useAnnivOn() {
  const { settings: { start }, list } = useStore()
  return (d: string): { key: string; title: string; item?: Item<'anniv'> }[] => {
    return [
      ...(d === start ? [{ key: 's', title: '만난 날' }] : []),
      ...milestones(start, d, d),
      ...list('anniv').filter(i => i.data.yearly ? d >= i.data.date && nextYearly(i.data.date, d) === d : i.data.date === d).map(i => ({ key: i.id, title: i.data.title, item: i })),
    ]
  }
}
export const dLabel = (date: string) => { const n = diffDays(today(), date); return n === 0 ? '오늘' : n > 0 ? `D-${n}` : `D+${-n}` }

function Together({ onDecorate }: { onDecorate: () => void }) {
  const { settings } = useStore()
  const t = today(), n = dayCount(settings.start, t), next = nextHundred(settings.start, t)
  const k = Math.max(0, Math.min(1, (n - (next.n - 100)) / 100))
  return <section className="hero" data-cover={!!settings.photo || undefined}>
    {settings.photo && <Photo path={settings.photo} className="cover" alt="우리 표지 사진" />}
    {!settings.photo && settings.theme === 'retro' && <Suspense fallback={null}><DuckBoat /></Suspense>}
    {!settings.photo && settings.theme === 'collage' && <Suspense fallback={null}><Dolls /></Suspense>}
    <button className="icon decorate" aria-label="첫 화면 꾸미기" onClick={onDecorate}><Paintbrush /></button>
    <div className="card"><p className="count">{n > 0 ? <><small>함께한 지</small><strong>{n.toLocaleString('ko-KR')}<span>일째</span></strong></> : <><small>만나는 날까지</small><strong>{1 - n}<span>일</span></strong></>}</p>
    <div className="steps" role="img" aria-label={`다음 100일까지 ${Math.round(k * 100)}%`}>{Array.from({ length: 10 }, (_, i) => <i key={i}><b style={{ width: `${Math.max(0, Math.min(1, k * 10 - i)) * 100}%` }} /></i>)}</div>
    <p className="next">{next.date === t ? `오늘이 ${next.n}일이에요` : `${next.n}일까지 ${diffDays(t, next.date)}일 남았어요`}<span>{pretty(next.date)}</span></p></div>
  </section>
}

function Tile({ id, wide }: { id: string; wide: boolean }) {
  const { list, me, pair, save } = useStore()
  const nameOf = useName()
  const up = useUpcoming(), annivOn = useAnnivOn(), habits = useHabits(), places = usePlaces()
  const t = today(), course = useCourse(t)
  const latest = <T extends { data: { date: string }; createdAt: string }>(l: T[]) => [...l].sort((a, b) => (b.data.date + b.createdAt).localeCompare(a.data.date + a.createdAt))
  const lines = (l: { id: string; title: string; side?: ReactNode }[]) => <ul className="lines">{l.slice(0, 3).map(x => <li key={x.id}><span>{x.title}</span>{x.side}</li>)}</ul>
  switch (id) {
    case 'calendar': {
      const ev = list('event').filter(e => (e.data.end ?? e.data.date) >= t).sort((a, b) => a.data.date.localeCompare(b.data.date) || (a.data.time ?? '').localeCompare(b.data.time ?? ''))
      // 일정과 우리 기념일을 가까운 순서로 함께 보여 준다. 자리가 좁아 날짜에서 해는 뺀다.
      const when = (d: string) => d === t ? '오늘' : `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`
      const soon = [...ev.map(e => ({ id: e.id, title: e.data.title, date: e.data.date <= t ? t : e.data.date })), ...up.map(u => ({ id: u.key, title: u.title, date: u.date }))].sort((a, b) => a.date.localeCompare(b.date))
      const month = t.slice(0, 7), all = list('event'), pic = all.find(e => e.data.photo && e.data.date === t)?.data.photo
      const has = (d: string) => all.filter(e => e.data.date <= d && (e.data.end ?? e.data.date) >= d)
      if (!wide) return soon.length ? lines(soon.slice(0, 2).map(s => ({ id: s.id, title: s.title, side: <small>{when(s.date)}</small> }))) : <p>다가오는 일정이 없어요</p>
      return <div className="calmini"><div className="mini" aria-hidden="true">{WEEK.map(w => <small key={w}>{w}</small>)}{monthGrid(month).map(d => { const e = has(d); return <span key={d} data-out={!d.startsWith(month) || undefined} data-today={d === t || undefined} data-date={e.some(x => x.data.isDate) || undefined} data-red={holidays(d).length > 0 || undefined}>{Number(d.slice(8))}{e[0] ? <Dot who={e[0].data.who} /> : annivOn(d).length > 0 && <em />}</span> })}</div>
        <div className="now" data-pic={!!pic || undefined}>{pic && <Photo path={pic} />}<small>{Number(t.slice(5, 7))}월 {WEEK[weekday(t)]}요일</small><strong>{Number(t.slice(8))}</strong><p>{holidays(t).map(h => <span key={h}>{h}<br /></span>)}{soon[0] ? `${when(soon[0].date)} ${soon[0].title}` : '다가오는 일정이 없어요'}</p></div></div>
    }
    case 'weather': return <WeatherTile wide={wide} />
    case 'course': {
      const n = course.filter(s => s.data.done).length
      if (!course.length) return <p>오늘 갈 곳을 순서대로 적어봐요</p>
      if (!wide) return <><strong>{n}<small> / {course.length}</small></strong><p>{course.find(s => !s.data.done)?.data.title ?? '모두 다녀왔어요'}</p></>
      // 다 보이지 않을 때는 다음에 갈 곳이 보이도록 앞쪽을 접는다.
      const next = course.findIndex(s => !s.data.done), skip = Math.max(0, Math.min(course.length - 4, (next < 0 ? course.length : next) - 1))
      return <><ul className="lines">{course.slice(skip, skip + 4).map((s, i) => <li key={s.id} data-done={s.data.done || undefined}><StopCheck stop={s} n={skip + i + 1} /><span>{s.data.title}</span>{s.data.time && <small>{s.data.time}</small>}</li>)}</ul><p>{n === course.length ? '모두 다녀왔어요' : `${course.length}곳 중 ${n}곳 다녀왔어요`}</p></>
    }
    case 'diary': { const d = latest(list('diary'))[0]; return d ? <div className="peek">{wide && d.data.photo && <Photo path={d.data.photo} />}<div><b>{d.data.title}</b><p className="clip">{d.data.body}</p><small>{nameOf(d.author)}, {pretty(d.data.date)}</small></div></div> : <p>오늘 있었던 일을 한 줄만 적어도 좋아요</p> }
    case 'bucket': {
      const l = list('bucket'), n = l.filter(i => i.data.done).length
      const todo = l.filter(i => !i.data.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 3)
      return <>{wide && todo.length > 0 && <ul className="lines">{todo.map(i => <li key={i.id}><button className="check" aria-label={`${i.data.title} 완료`} onClick={() => void save('bucket', { ...i.data, done: true, doneDate: t }, i.id)}><Check /></button><span>{i.data.title}</span></li>)}</ul>}
        {(!wide || !todo.length) && <strong>{n}<small> / {l.length}</small></strong>}<div className="meter" role="img" aria-label={`${l.length}개 중 ${n}개 완료`}><i style={{ width: `${l.length ? n / l.length * 100 : 0}%` }} /></div></>
    }
    case 'album': {
      const p = latest(list('photo'))
      if (!wide) return p[0] ? <div className="strip"><Photo path={p[0].data.photo} alt={p[0].data.caption} /></div> : <p>첫 사진을 기다리는 중</p>
      return <div className="pair">{pair.map(w => { const x = p.find(i => i.author === w); return <figure key={w}>{x ? <Photo path={x.data.photo} alt={x.data.caption} /> : <span className="blank">아직 없어요</span>}<figcaption><Dot who={w} />{nameOf(w)}{x && <small>{pretty(x.data.date)}</small>}</figcaption></figure> })}</div>
    }
    case 'map': {
      const l = places.been.filter(i => !i.data.region.startsWith('world:')), want = places.wish.filter(i => !i.data.region.startsWith('world:')).length; const last = latest(l)[0]
      const on = new Set(l.map(i => i.data.region.startsWith('seoul:') ? 'kr:서울' : i.data.region))
      return <div className="mapmini"><div><strong>{on.size}<small>/ 17곳</small></strong><p>{want ? `가보고 싶은 곳 ${want}` : last ? `최근 ${regionName(last.data.region)}` : '어디부터 가볼까요'}</p></div>
        {wide && <Suspense fallback={<div className="korea" />}><KoreaShapes on={on} /></Suspense>}</div>
    }
    case 'world': { const l = latest(places.been.filter(i => i.data.region.startsWith('world:'))); const names = [...new Set(l.map(i => regionName(i.data.region)))]; return <>{wide && <Suspense fallback={<div className="world" />}><WorldShapes on={new Set(l.map(i => i.data.region))} /></Suspense>}<strong>{names.length}<small>개국</small></strong><p>{names.length ? names.join(', ') : '첫 여행지를 골라요'}</p></> }
    case 'culture': { const l = latest(list('culture')); return wide && l.length ? lines(l.map(i => ({ id: i.id, title: i.data.title, side: <Stars n={i.data.rating} /> }))) : <><strong>{l.length}<small>편</small></strong><p>{l[0]?.data.title ?? '아직 기록이 없어요'}</p></> }
    case 'food': { const l = list('food'), want = l.filter(i => !i.data.visited); return wide && want.length ? lines(want.map(i => ({ id: i.id, title: i.data.title, side: <small>{i.data.area}</small> }))) : <><strong>{l.length - want.length}<small>곳</small></strong><p>가보고 싶은 곳 {want.length}</p></> }
    case 'habit': {
      const h = habits, logs = list('habitlog').filter(l => !l.data.failed && l.data.date === t && h.some(x => x.id === l.data.habit)), mine = logs.filter(l => l.author === me)
      const other = <p>{nameOf(me === 'a' ? 'b' : 'a')} {logs.length - mine.length}개 완료</p>
      return wide && h.length ? <><ul className="lines">{h.slice(0, 4).map(x => <li key={x.id}><HabitCheck habit={x.id} date={t} who={me} label={`오늘 ${x.data.title}`} /><span>{x.data.title}</span></li>)}</ul>{other}</> : <><strong>{mine.length}<small> / {h.length}</small></strong>{other}</>
    }
    case 'money': { const l = list('money').filter(i => i.data.date.startsWith(t.slice(0, 7))), s = l.reduce((n, i) => n + i.data.amount, 0), a = l.filter(i => i.data.paidBy === 'a').reduce((n, i) => n + i.data.amount, 0); return <><b className="sum">{s.toLocaleString('ko-KR')}원</b>{wide && s > 0 && <div className="split">{pair.map(w => <i key={w} className={w} style={{ flexGrow: w === 'a' ? a : s - a }} />)}</div>}<p>{Number(t.slice(5, 7))}월에 쓴 돈</p></> }
    case 'anniv': return up[0] ? <><strong>{dLabel(up[0].date)}</strong><p>{up[0].title}</p></> : null
    case 'note': { const l = [...list('note')].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); return l[0] ? <><b>{l[0].data.title}</b><p className="clip">{l[0].data.body}</p></> : <p>잊으면 안 되는 것들을 적어요</p> }
    default: return null
  }
}

/** 블록 아래에 크게 두는 바로 쓰기 버튼. 없는 블록은 오른쪽 위 + 버튼을 쓴다. */
const ACTION: Record<string, string> = { course: '들를 곳 적기', diary: '일기 한 편 남기기', album: '사진 올리기', bucket: '해보고 싶은 것 적기', money: '쓴 돈 적기', food: '가볼 곳 담기' }
const TINT: Record<string, string> = {}
const TINTS = [['paper', '맑게'], ['sun', '햇빛'], ['leaf', '물빛'], ['peach', '살구'], ['deep', '짙게']]
export function useLook() {
  const { settings } = useStore()
  return (id: string) => { const l = settings.looks?.[id] ?? {}; return { name: l.name || FEATURES.find(f => f.id === id)!.name, wide: l.wide ?? true, tint: l.tint ?? TINT[id] ?? 'paper' } }
}

const SEEN = 'sundeok-seen'
/** 상대방이 남긴 기록. 습관 체크와 설정 변경은 너무 잦아서 뺀다. */
function useNews() {
  const { list, me } = useStore()
  return FEATURES.flatMap(({ form, ...f }) => !form || f.id === 'world' ? [] : list(form).map(i => ({
    id: i.id, cat: i.kind === 'place' && i.data.region.startsWith('world:') ? 'world' : f.id, at: i.createdAt, author: i.author, icon: f.icon, kind: i.kind === 'place' && i.data.wish ? '가보고 싶은 곳' : FORMS[form].name,
    path: i.kind === 'stop' ? `/course/${i.data.date}` : i.kind === 'place' ? `${i.data.region.startsWith('world:') ? '/world' : '/map'}${i.data.wish ? '/wish' : ''}` : f.path,
    title: i.kind === 'photo' ? i.data.caption || '새 사진' : i.data.title,
  }))).filter(i => i.author !== me).sort((x, y) => y.at.localeCompare(x.at))
}
function ago(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000))
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : m < 10080 ? `${Math.floor(m / 1440)}일 전` : new Date(iso).toLocaleDateString('ko-KR')
}

export function Home({ open }: { open: (e: Editing) => void }) {
  const { settings, local, pair } = useStore()
  const nameOf = useName()
  const look = useLook()
  const news = useNews()
  const [sheet, setSheet] = useState<'deco' | 'blocks'>()
  const fresh = !!news[0] && news[0].at > (localStorage.getItem(SEEN) ?? '')
  const shown = settings.tiles.filter(t => !settings.hidden.includes(t))
  return <main className="home">
    <header className="top"><h1><span>{nameOf(pair[0])}</span><i aria-hidden="true" /><span>{nameOf(pair[1])}</span></h1>
      <button className="icon" aria-label="블록 고르기" onClick={() => setSheet('blocks')}><Plus /></button>
      <a className="icon" href="#/news" aria-label={fresh ? '소식, 새 소식 있음' : '소식'} data-fresh={fresh || undefined}><Bell /></a>
      <a className="icon" href="#/settings" aria-label="설정"><Settings2 /></a></header>
    <Together onDecorate={() => setSheet('deco')} />
    {local && <a className="notice" href="#/settings/us">체험 모드예요. 기록이 이 기기에만 저장돼요.</a>}
    <div className="mosaic">{shown.map(id => { const f = FEATURES.find(x => x.id === id)!, l = look(id); return <section key={id} className={`tile c-${l.tint}`} data-wide={l.wide || undefined}><h2><a href={`#${f.path}`}><f.icon />{l.name}</a>{f.form && !(l.wide && ACTION[id]) && <button className="quickadd" aria-label={`${FORMS[f.form].name} 바로 남기기 (${l.name})`} onClick={() => open({ kind: f.form! })}><Plus /></button>}</h2><Tile id={id} wide={l.wide} />{l.wide && f.form && ACTION[id] && <button className="act" onClick={() => open({ kind: f.form! })}>{ACTION[id]}</button>}</section> })}</div>
    {!shown.length && <Empty onAdd={() => setSheet('blocks')} label="블록 고르기">첫 화면이 비어 있어요. 자주 보는 것부터 놓아보세요.</Empty>}
    {settings.theme === 'retro' && <Suspense fallback={<div className="sunset" />}><Sunset /></Suspense>}
    {settings.theme === 'collage' && <Suspense fallback={null}><Kraft /></Suspense>}
    {sheet === 'deco' && <Decorate onClose={() => setSheet(undefined)} />}
    {sheet === 'blocks' && <Gallery onClose={() => setSheet(undefined)} />}
  </main>
}

function Gallery({ onClose }: { onClose: () => void }) {
  const { settings, save } = useStore()
  const look = useLook()
  // 여는 순간의 순서를 유지해서, 누를 때마다 목록이 움직이지 않게 한다.
  const [ids] = useState(() => [...settings.tiles].sort((a, b) => Number(settings.hidden.includes(b)) - Number(settings.hidden.includes(a))))
  return <Sheet title="첫 화면에 놓을 블록" onClose={onClose}><p className="hint">지금 기록으로 미리 보여드려요. 빼도 기록은 지워지지 않아요.</p>
    <ul className="gallery">{ids.map(id => { const F = FEATURES.find(f => f.id === id)!, l = look(id), off = settings.hidden.includes(id); return <li key={id}>
      <div className="glabel"><b><F.icon />{l.name}</b><button className="btn" data-off={off || undefined} aria-label={`${l.name} ${off ? '놓기' : '빼기'}`} onClick={() => void save('settings', { ...settings, hidden: off ? settings.hidden.filter(h => h !== id) : [...settings.hidden, id] }, 'settings')}>{off ? '놓기' : '빼기'}</button></div>
      <div className={`tile c-${l.tint}`} inert><Tile id={id} wide /></div></li> })}</ul></Sheet>
}

export function News() {
  const all = useNews(); const nameOf = useName()
  const soonList = useUpcoming().filter(u => diffDays(today(), u.date) <= 7)
  const [cat, setCat] = useState(''), [more, setMore] = useState(50)
  const [seen] = useState(() => localStorage.getItem(SEEN) ?? '')
  useEffect(() => { localStorage.setItem(SEEN, new Date().toISOString()) }, [all.length])
  // 기록이 있는 종류만, 홈에 놓은 순서와 상관없이 늘 같은 순서로 보여 준다.
  const cats = FEATURES.filter(f => all.some(n => n.cat === f.id)), cur = cats.some(f => f.id === cat) ? cat : ''
  const look = useLook(), news = cur ? all.filter(n => n.cat === cur) : all
  const soon = !cur || cur === 'anniv' ? soonList : []
  const chip = (id: string, name: string, l: typeof all) => { const fresh = l.filter(n => n.at > seen).length; return <button key={id} aria-pressed={cur === id} onClick={() => { setCat(id); setMore(50) }} aria-label={`${name} ${l.length}개${fresh ? `, 새 소식 ${fresh}개` : ''}`}>{name}<small>{l.length}</small>{fresh > 0 && <i className="new" />}</button> }
  return <Page title="소식">
    {cats.length > 1 && <div className="chips cats-row" role="group" aria-label="종류">{chip('', '전체', all)}{cats.map(f => chip(f.id, look(f.id).name, all.filter(n => n.cat === f.id)))}</div>}
    {soon.length > 0 && <section className="soon"><h2>곧 다가와요</h2>{soon.map(u => <a key={u.key} href="#/anniv"><span>{u.title}</span><b>{dLabel(u.date)}</b></a>)}</section>}
    {news.slice(0, more).map(n => <a className="row" key={n.id} href={`#${n.path}`}><span className="badge"><n.icon /></span><span className="grow"><b>{n.title}</b><small>{nameOf(n.author)}, {n.kind}, {ago(n.at)}</small></span>{n.at > seen && <i className="new" role="img" aria-label="새 소식" />}</a>)}
    {news.length > more && <button className="btn soft wide" onClick={() => setMore(more + 50)}>더 보기</button>}
    {!news.length && <Empty>상대방이 기록을 남기면 여기에 모여요.</Empty>}</Page>
}

function Decorate({ onClose }: { onClose: () => void }) {
  const { settings, save, backend, toast } = useStore()
  const look = useLook()
  const [sel, setSel] = useState<string>()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const put = (x: Partial<typeof settings>) => save('settings', { ...settings, ...x }, 'settings')
  const style = (id: string, x: { name?: string; wide?: boolean; tint?: string }) => put({ looks: { ...settings.looks, [id]: { ...settings.looks?.[id], ...x } } })
  async function cover(file?: File) {
    if (!file) return
    setBusy(true)
    try {
      const photo = await backend.putPhoto(await shrink(file))
      if (!(await put({ photo }))) backend.dropPhoto(photo).catch(console.error)
    } catch (e) { console.error(e); toast('사진을 올리지 못했어요. 다른 사진으로 다시 시도해 주세요.') }
    setBusy(false)
  }
  if (sel) {
    const l = look(sel), base = FEATURES.find(f => f.id === sel)!.name, i = settings.tiles.indexOf(sel), hid = settings.hidden.includes(sel)
    const move = (by: number) => { const t = [...settings.tiles]; [t[i], t[i + by]] = [t[i + by], t[i]]; void put({ tiles: t }) }
    return <Sheet title={l.name} onClose={onClose}>
      <form className="field" onSubmit={async e => { e.preventDefault(); if (await style(sel, { name: name.trim() })) toast('이름을 바꿨어요.') }}>
        <label htmlFor="tn">우리끼리 부르는 이름</label><div className="inline"><input id="tn" maxLength={14} placeholder={base} value={name} onChange={e => setName(e.target.value)} /><button className="btn">적용</button></div></form>
      <div className="field"><span className="label">크기</span><div className="chips" role="group" aria-label="크기"><button aria-pressed={!l.wide} onClick={() => void style(sel, { wide: false })}>작게</button><button aria-pressed={l.wide} onClick={() => void style(sel, { wide: true })}>넓게</button></div></div>
      <div className="field"><span className="label">색</span><div className="tints" role="group" aria-label="색">{TINTS.map(([t, n]) => <button key={t} className={`c-${t}`} aria-pressed={l.tint === t} onClick={() => void style(sel, { tint: t })}>{n}</button>)}</div></div>
      <div className="inline"><button className="btn soft" disabled={i === 0} onClick={() => move(-1)}>앞으로</button><button className="btn soft" disabled={i === settings.tiles.length - 1} onClick={() => move(1)}>뒤로</button><button className="btn soft" onClick={() => void put({ hidden: hid ? settings.hidden.filter(h => h !== sel) : [...settings.hidden, sel] })}>{hid ? '보이기' : '숨기기'}</button></div>
      <button className="btn wide ghost" onClick={() => setSel(undefined)}>다른 조각 고르기</button>
    </Sheet>
  }
  return <Sheet title="첫 화면 꾸미기" onClose={onClose}>
    <div className="field"><span className="label">표지 사진</span><div className="pick"><label>{settings.photo ? <Photo path={settings.photo} alt="지금 표지 사진" /> : <><Camera />{busy ? '올리는 중' : '둘이 나온 사진 고르기'}</>}<input type="file" accept="image/*" aria-label="표지 사진 고르기" disabled={busy} onChange={e => void cover(e.target.files?.[0])} /></label>
      {settings.photo && <button className="link" onClick={() => void put({ photo: undefined })}>사진 빼기</button>}</div></div>
    <div className="field"><span className="label">조각을 골라 이름, 크기, 색을 바꿔요</span><div className="pieces">{settings.tiles.map(id => { const F = FEATURES.find(f => f.id === id)!, l = look(id); return <button key={id} className={`c-${l.tint}`} data-off={settings.hidden.includes(id) || undefined} onClick={() => { setSel(id); setName(settings.looks?.[id]?.name ?? '') }}><F.icon />{l.name}</button> })}</div></div>
    <p className="hint">바꾸면 상대방 화면에도 바로 보여요.</p>
  </Sheet>
}

export function More() {
  const y = today().slice(0, 4)
  const look = useLook()
  return <Page title="모든 기록">
    <a className="recap-link" href="#/recap"><Sparkles /><span><b>{y}년 돌아보기</b><small>올해 쌓인 기록을 한눈에</small></span></a>
    <div className="index">{FEATURES.map(f => <a key={f.id} href={`#${f.path}`}><f.icon />{look(f.id).name}</a>)}</div>
  </Page>
}

const THEMES = [['sea', '맑은 날'], ['meadow', '풀밭'], ['plum', '복숭아'], ['paper', '흰 종이'], ['night', '밤'], ['retro', '레트로 웹'], ['collage', '색종이']]

const usePut = () => { const { settings, save } = useStore(); return (x: Partial<typeof settings>) => save('settings', { ...settings, ...x }, 'settings') }

export function Settings() {
  const { settings, signOut, pair } = useStore()
  const nameOf = useName()
  const row = (to: string, Icon: LucideIcon, name: string, value?: string) => <a className="set" href={`#${to}`}><span className="badge"><Icon /></span><b>{name}</b>{value && <small>{value}</small>}<ChevronRight /></a>
  return <Page title="설정">
    <nav className="sets" aria-label="우리">{row('/settings/us', UsersRound, '이름과 만난 날', pair.map(nameOf).join(', '))}{row('/settings/push', Bell, '알림')}</nav>
    <nav className="sets" aria-label="화면">{row('/settings/theme', Palette, '색', THEMES.find(t => t[0] === settings.theme)?.[1])}{row('/settings/blocks', LayoutGrid, '블록 순서', `${settings.tiles.length - settings.hidden.length}개 보임`)}</nav>
    <nav className="sets" aria-label="기록">{row('/more', BookOpen, '모든 기록')}{row('/recap', Sparkles, '올해 돌아보기')}</nav>
    {signOut && <div className="sets"><button className="set" onClick={signOut}><span className="badge"><LogOut /></span><b>로그아웃</b></button></div>}
    <p className="credit">글꼴 IBM Plex Sans KR, Galmuri, Jua (OFL), 세계 지도 Natural Earth, 한국 지도 <a href="https://mapsvg.com/maps/south-korea" target="_blank" rel="noopener noreferrer">MapSVG</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, 색 변경)</p>
  </Page>
}

export function SettingsUs() {
  const { settings, me, pair, setMe, local, toast } = useStore(); const put = usePut()
  const [d, setD] = useState({ nameA: settings.nameA, nameB: settings.nameB, start: settings.start })
  return <Page title="이름과 만난 날">
    <form className="group" onSubmit={async e => {
      e.preventDefault()
      if (!d.nameA.trim() || !d.nameB.trim() || !d.start) return toast('이름과 만난 날을 모두 채워 주세요.')
      if (await put({ nameA: d.nameA.trim(), nameB: d.nameB.trim(), start: d.start })) toast('저장했어요.')
    }}>
      <div className="two">
        {pair.map(w => { const k = w === 'a' ? 'nameA' : 'nameB', id = `n${w}`; return <div className="field" key={w}><label htmlFor={id}><Dot who={w} />{w === me ? '내 이름' : '상대방 이름'}</label><input id={id} maxLength={10} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} /></div> })}
      </div>
      <div className="field"><label htmlFor="st">만난 날</label><input id="st" type="date" value={d.start} onChange={e => setD({ ...d, start: e.target.value })} /></div>
      <button className="btn wide">저장</button>
    </form>
    {local && <section className="group"><h2>체험 모드</h2><p className="hint">지금은 누구로 기록할지 직접 고를 수 있어요. Supabase를 연결하면 로그인한 사람으로 정해져요.</p>
      <div className="chips">{(['a', 'b'] as const).map(s => <button key={s} aria-pressed={me === s} onClick={() => setMe?.(s)}>{s === 'a' ? settings.nameA : settings.nameB}</button>)}</div></section>}
  </Page>
}

export function SettingsTheme() {
  const { settings } = useStore(); const put = usePut()
  return <Page title="색"><p className="lead">두 사람 화면에 똑같이 적용돼요.</p>
    <div className="themes">{THEMES.map(([id, n]) => <button key={id} data-theme={id} aria-pressed={settings.theme === id} onClick={() => void put({ theme: id })}><span><i /><i /><i /></span>{n}</button>)}</div></Page>
}

export function SettingsBlocks() {
  const { settings } = useStore(); const put = usePut(); const look = useLook()
  const move = (i: number, by: number) => { const t = [...settings.tiles]; [t[i], t[i + by]] = [t[i + by], t[i]]; void put({ tiles: t }) }
  return <Page title="블록 순서"><p className="lead">꺼도 기록은 지워지지 않아요.</p>
    <ul className="order">{settings.tiles.map((id, i) => { const n = look(id).name; const hid = settings.hidden.includes(id); return <li key={id}>
      <label><input type="checkbox" role="switch" checked={!hid} onChange={() => void put({ hidden: hid ? settings.hidden.filter(h => h !== id) : [...settings.hidden, id] })} />{n}</label>
      <button className="icon" aria-label={`${n} 위로`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
      <button className="icon" aria-label={`${n} 아래로`} disabled={i === settings.tiles.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button></li> })}</ul></Page>
}
