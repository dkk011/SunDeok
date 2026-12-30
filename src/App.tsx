import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, CircleDot, LayoutGrid, Plus, Settings2 } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { localBackend, remoteBackend, supabase } from './backend'
import { StoreProvider } from './store'
import { EntrySheet, Sheet, go, type Editing } from './ui'
import { FORMS, type FormKind } from './schema'
import type { Slot } from './types'
import { Home, More, Settings, FEATURES } from './features/main'
import { Calendar } from './features/calendar'
import { Album, Anniv, Bucket, Culture, Diary, Food, Habit, Money, Note, Recap } from './features/lists'
const Maps = lazy(() => import('./features/maps'))

export function App() {
  return supabase ? <Remote /> : <Local />
}

function Local() {
  const [me, set] = useState<Slot>(localStorage.getItem('sundeok-me') === 'b' ? 'b' : 'a')
  const backend = useMemo(localBackend, [])
  return <StoreProvider backend={backend} me={me} local setMe={s => { localStorage.setItem('sundeok-me', s); set(s) }}><Shell /></StoreProvider>
}

function Remote() {
  const db = supabase!
  const [session, setSession] = useState<Session | null>()
  const [me, setMe] = useState<Slot | 'none' | 'error'>()
  const [attempt, setAttempt] = useState(0)
  const backend = useMemo(() => remoteBackend(db), [db])
  const uid = session?.user.id
  useEffect(() => {
    void db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [db])
  useEffect(() => {
    setMe(undefined)
    if (!uid) return
    let live = true
    void db.from('members').select('slot').eq('user_id', uid).maybeSingle().then(({ data, error }) => {
      if (live) setMe(error ? 'error' : (data?.slot as Slot | undefined) ?? 'none')
    })
    return () => { live = false }
  }, [db, uid, attempt])
  const signOut = () => void db.auth.signOut({ scope: 'local' })

  if (session === undefined) return <div className="splash"><p>불러오는 중</p></div>
  if (!session) return <Login />
  if (!me) return <div className="splash"><p>불러오는 중</p></div>
  if (me === 'error') return <div className="splash"><p>연결하지 못했어요.</p><button className="btn" onClick={() => setAttempt(n => n + 1)}>다시 연결하기</button></div>
  if (me === 'none') return <div className="splash"><p>이 계정은 SunDeok에 등록되어 있지 않아요.<br />supabase/members.sql을 실행했는지 확인해 주세요.</p><button className="btn" onClick={signOut}>다른 계정으로 로그인</button></div>
  return <StoreProvider key={uid} backend={backend} me={me} local={false} signOut={signOut}><Shell /></StoreProvider>
}

function Login() {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setErr('')
    const { error } = await supabase!.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) })
    setBusy(false)
    if (error) setErr(error.code === 'invalid_credentials' ? '이메일이나 비밀번호가 맞지 않아요.' : '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.')
  }
  return <main className="login"><img src="/icon.svg" alt="" width="84" height="84" /><h1>SunDeok</h1><p>등록된 두 사람만 들어올 수 있어요.</p>
    <form onSubmit={e => void submit(e)}>
      <div className="field"><label htmlFor="email">이메일</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="password">비밀번호</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn wide" disabled={busy}>{busy ? '들어가는 중' : '들어가기'}</button>
    </form></main>
}

const read = () => location.hash.replace(/^#/, '') || '/'

function Shell() {
  const [path, setPath] = useState(read)
  const [edit, setEdit] = useState<Editing>()
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const on = () => { setPath(read()); setEdit(undefined); setAdding(false); scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const p = { open: setEdit }
  const screen = (() => {
    switch (path) {
      case '/': return <Home />
      case '/calendar': return <Calendar {...p} />
      case '/more': return <More />
      case '/settings': return <Settings />
      case '/diary': return <Diary {...p} />
      case '/bucket': return <Bucket {...p} />
      case '/album': return <Album {...p} />
      case '/map': return <Maps key="map" {...p} />
      case '/world': return <Maps key="world" world {...p} />
      case '/culture': return <Culture {...p} />
      case '/food': return <Food {...p} />
      case '/habit': return <Habit {...p} />
      case '/money': return <Money {...p} />
      case '/anniv': return <Anniv {...p} />
      case '/note': return <Note {...p} />
      case '/recap': return <Recap />
      default: return <Home />
    }
  })()
  const tab = (to: string, label: string, icon: React.ReactNode, on = path === to) =>
    <a href={`#${to}`} aria-current={on ? 'page' : undefined}>{icon}<span>{label}</span></a>
  return <>
    <Suspense fallback={<main className="page" />}>{screen}</Suspense>
    <nav className="tabs" aria-label="주요 메뉴">
      {tab('/', '오늘', <CircleDot />)}
      {tab('/calendar', '달력', <CalendarDays />)}
      <button className="add" aria-label="새로 남기기" onClick={() => setAdding(true)}><Plus /></button>
      {tab('/more', '모음', <LayoutGrid />, !['/', '/calendar', '/settings'].includes(path))}
      {tab('/settings', '우리', <Settings2 />)}
    </nav>
    {adding && <Sheet title="무엇을 남길까요" onClose={() => setAdding(false)}>
      <div className="quick">{(Object.keys(FORMS) as FormKind[]).map(k => {
        const F = FEATURES.find(x => x.form === k)!
        return <button key={k} onClick={() => { setAdding(false); go(F.path); setTimeout(() => setEdit({ kind: k }), 60) }}><F.icon />{FORMS[k].name}</button>
      })}</div></Sheet>}
    {edit && <EntrySheet key={edit.item?.id ?? edit.kind} edit={edit} onClose={() => setEdit(undefined)} />}
  </>
}
