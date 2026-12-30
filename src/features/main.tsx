import { useState } from 'react'
import { ArrowDown, ArrowUp, BookOpen, CalendarDays, CheckCheck, Clapperboard, Globe, Images, ListChecks, Map as MapIcon, Milestone, NotebookPen, Sparkles, Utensils, Wallet, type LucideIcon } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Page, useName } from '../ui'
import { Photo } from '../photos'
import { addDays, dayCount, diffDays, nextHundred, nextYearly, pretty, today, WEEK, weekday } from '../dates'
import type { FormKind } from '../schema'
import { regionName } from '../regions'

export const FEATURES: { id: string; path: string; name: string; icon: LucideIcon; form: FormKind }[] = [
  { id: 'calendar', path: '/calendar', name: '달력', icon: CalendarDays, form: 'event' },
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
export const dLabel = (date: string) => { const n = diffDays(today(), date); return n === 0 ? '오늘' : n > 0 ? `D-${n}` : `D+${-n}` }

function Orbit() {
  const { settings } = useStore()
  const t = today()
  const n = dayCount(settings.start, t)
  const next = nextHundred(settings.start, t)
  const k = Math.max(0, Math.min(1, (n - (next.n - 100)) / 100))
  const R = 116, C = 2 * Math.PI * R
  const at = (turn: number) => { const a = turn * 2 * Math.PI - Math.PI / 2; return { cx: 140 + R * Math.cos(a), cy: 140 + R * Math.sin(a) } }
  return <section className="hero">
    <h1><span>{settings.nameA}</span><i aria-hidden="true" /><span>{settings.nameB}</span></h1>
    <div className="orbit">
      <svg viewBox="0 0 280 280" aria-hidden="true">
        <circle className="track" cx="140" cy="140" r={R} />
        {Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * Math.PI; return <line key={i} className="tick" x1={140 + 97 * Math.cos(a)} y1={140 + 97 * Math.sin(a)} x2={140 + 102 * Math.cos(a)} y2={140 + 102 * Math.sin(a)} /> })}
        <circle className="run" cx="140" cy="140" r={R} strokeDasharray={`${k * C} ${C}`} transform="rotate(-90 140 140)" />
        <circle className="pa" {...at(k)} r="12" /><circle className="pb" {...at(k + 0.045)} r="12" />
      </svg>
      <p>{n > 0 ? <><small>함께한 지</small><strong>{n.toLocaleString('ko-KR')}</strong><small>일째</small></> : <><small>만나는 날까지</small><strong>{1 - n}</strong><small>일</small></>}</p>
    </div>
    <p className="next">{next.date === t ? `오늘이 ${next.n}일이에요` : `${next.n}일까지 ${diffDays(t, next.date)}일 남았어요`}<span>{pretty(next.date)}</span></p>
  </section>
}

function Tile({ id }: { id: string }) {
  const { list, me } = useStore()
  const nameOf = useName()
  const up = useUpcoming()
  const t = today()
  const latest = <T extends { data: { date: string }; createdAt: string }>(l: T[]) => [...l].sort((a, b) => (b.data.date + b.createdAt).localeCompare(a.data.date + a.createdAt))
  switch (id) {
    case 'calendar': {
      const ev = list('event').filter(e => (e.data.end ?? e.data.date) >= t).sort((a, b) => a.data.date.localeCompare(b.data.date) || (a.data.time ?? '').localeCompare(b.data.time ?? ''))
      return <><div className="week">{Array.from({ length: 7 }, (_, i) => addDays(t, i)).map(d => <span key={d} data-today={d === t || undefined}><small>{WEEK[weekday(d)]}</small>{Number(d.slice(8))}<i>{ev.filter(e => e.data.date <= d && (e.data.end ?? e.data.date) >= d).slice(0, 3).map(e => <Dot key={e.id} who={e.data.who} />)}</i></span>)}</div>
        <p>{ev[0] ? `${pretty(ev[0].data.date)} ${ev[0].data.title}` : '다가오는 일정이 없어요'}</p></>
    }
    case 'diary': { const d = latest(list('diary'))[0]; return d ? <><b>{d.data.title}</b><p className="clip">{d.data.body}</p><small>{nameOf(d.author)}, {pretty(d.data.date)}</small></> : <p>오늘 있었던 일을 한 줄만 적어도 좋아요</p> }
    case 'bucket': { const l = list('bucket'), n = l.filter(i => i.data.done).length; return <><strong>{n}<small> / {l.length}</small></strong><div className="meter"><i style={{ width: `${l.length ? n / l.length * 100 : 0}%` }} /></div></> }
    case 'album': { const p = latest(list('photo')).slice(0, 3); return p.length ? <div className="strip">{p.map(i => <Photo key={i.id} path={i.data.photo} alt={i.data.caption} />)}</div> : <p>첫 사진을 기다리는 중</p> }
    case 'map': { const l = list('place').filter(i => !i.data.region.startsWith('world:')); const last = latest(l)[0]; return <><strong>{new Set(l.map(i => i.data.region)).size}<small>곳</small></strong><p>{last ? `최근 ${regionName(last.data.region)}` : '어디부터 가볼까요'}</p></> }
    case 'world': { const l = list('place').filter(i => i.data.region.startsWith('world:')); return <><strong>{new Set(l.map(i => i.data.region)).size}<small>개국</small></strong><p>{l.length ? '함께 다녀왔어요' : '첫 여행지를 골라요'}</p></> }
    case 'culture': { const l = latest(list('culture')); return <><strong>{l.length}<small>편</small></strong><p>{l[0]?.data.title ?? '아직 기록이 없어요'}</p></> }
    case 'food': { const l = list('food'); return <><strong>{l.filter(i => i.data.visited).length}<small>곳</small></strong><p>가보고 싶은 곳 {l.filter(i => !i.data.visited).length}</p></> }
    case 'habit': { const h = list('habit'), logs = list('habitlog').filter(l => l.data.date === t && h.some(x => x.id === l.data.habit)); return <><strong>{logs.filter(l => l.author === me).length}<small> / {h.length}</small></strong><p>{nameOf(me === 'a' ? 'b' : 'a')} {logs.filter(l => l.author !== me).length}개 완료</p></> }
    case 'money': { const s = list('money').filter(i => i.data.date.startsWith(t.slice(0, 7))).reduce((n, i) => n + i.data.amount, 0); return <><b className="sum">{s.toLocaleString('ko-KR')}원</b><p>{Number(t.slice(5, 7))}월에 쓴 돈</p></> }
    case 'anniv': return up[0] ? <><strong>{dLabel(up[0].date)}</strong><p>{up[0].title}</p></> : null
    case 'note': { const l = [...list('note')].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); return l[0] ? <><b>{l[0].data.title}</b><p className="clip">{l[0].data.body}</p></> : <p>잊으면 안 되는 것들을 적어요</p> }
    default: return null
  }
}

export function Home() {
  const { settings, local } = useStore()
  const shown = settings.tiles.filter(t => !settings.hidden.includes(t))
  return <main className="home">
    <Orbit />
    {local && <a className="notice" href="#/settings">체험 모드예요. 기록이 이 기기에만 저장돼요.</a>}
    <div className="mosaic">{shown.map(id => { const f = FEATURES.find(x => x.id === id)!; return <a key={id} href={`#${f.path}`} className={`tile t-${id}`}><h2><f.icon />{f.name}</h2><Tile id={id} /></a> })}</div>
  </main>
}

export function More() {
  const y = today().slice(0, 4)
  return <Page title="모음" back={false}>
    <a className="recap-link" href="#/recap"><Sparkles /><span><b>{y}년 돌아보기</b><small>올해 쌓인 기록을 한눈에</small></span></a>
    <div className="index">{FEATURES.map(f => <a key={f.id} href={`#${f.path}`}><f.icon />{f.name}</a>)}</div>
  </Page>
}

const THEMES = [['forest', '숲'], ['sea', '바다'], ['plum', '자두'], ['night', '밤']]

export function Settings() {
  const { settings, save, me, setMe, local, signOut, toast } = useStore()
  const [d, setD] = useState({ nameA: settings.nameA, nameB: settings.nameB, start: settings.start })
  const put = (x: Partial<typeof settings>) => save('settings', { ...settings, ...x }, 'settings')
  const move = (i: number, by: number) => { const t = [...settings.tiles]; [t[i], t[i + by]] = [t[i + by], t[i]]; void put({ tiles: t }) }
  return <Page title="우리" back={false}>
    <form className="group" onSubmit={async e => {
      e.preventDefault()
      if (!d.nameA.trim() || !d.nameB.trim() || !d.start) return toast('이름과 만난 날을 모두 채워 주세요.')
      if (await put({ nameA: d.nameA.trim(), nameB: d.nameB.trim(), start: d.start })) toast('저장했어요.')
    }}>
      <div className="two">
        <div className="field"><label htmlFor="na"><Dot who="a" />첫 번째 사람</label><input id="na" maxLength={10} value={d.nameA} onChange={e => setD({ ...d, nameA: e.target.value })} /></div>
        <div className="field"><label htmlFor="nb"><Dot who="b" />두 번째 사람</label><input id="nb" maxLength={10} value={d.nameB} onChange={e => setD({ ...d, nameB: e.target.value })} /></div>
      </div>
      <div className="field"><label htmlFor="st">만난 날</label><input id="st" type="date" value={d.start} onChange={e => setD({ ...d, start: e.target.value })} /></div>
      <button className="btn wide">저장</button>
    </form>
    <section className="group"><h2>색</h2><div className="themes">{THEMES.map(([id, n]) => <button key={id} data-theme={id} aria-pressed={settings.theme === id} onClick={() => void put({ theme: id })}><i /><i /><i />{n}</button>)}</div></section>
    <section className="group"><h2>첫 화면 조각</h2><p className="hint">순서를 바꾸거나 숨길 수 있어요. 두 사람 화면에 똑같이 적용돼요.</p>
      <ul className="order">{settings.tiles.map((id, i) => { const n = FEATURES.find(f => f.id === id)!.name; const hid = settings.hidden.includes(id); return <li key={id}>
        <label><input type="checkbox" role="switch" checked={!hid} onChange={() => void put({ hidden: hid ? settings.hidden.filter(h => h !== id) : [...settings.hidden, id] })} />{n}</label>
        <button className="icon" aria-label={`${n} 위로`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
        <button className="icon" aria-label={`${n} 아래로`} disabled={i === settings.tiles.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button></li> })}</ul></section>
    <section className="group">{local ? <><h2>체험 모드</h2><p className="hint">지금은 누구로 기록할지 직접 고를 수 있어요. Supabase를 연결하면 로그인한 사람으로 정해져요.</p>
      <div className="chips">{(['a', 'b'] as const).map(s => <button key={s} aria-pressed={me === s} onClick={() => setMe?.(s)}>{s === 'a' ? settings.nameA : settings.nameB}</button>)}</div></>
      : <button className="btn wide ghost" onClick={signOut}>로그아웃</button>}</section>
    <p className="credit">글꼴 IBM Plex Sans KR (OFL), 세계 지도 Natural Earth</p>
  </Page>
}
