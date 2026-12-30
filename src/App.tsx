import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { localBackend, remoteBackend, supabase } from './backend'
import { StoreProvider } from './store'
import { EntrySheet, type Editing } from './ui'
import type { Slot } from './types'
import { Home, More, News, Settings, SettingsBlocks, SettingsTheme, SettingsUs } from './features/main'
import { Calendar } from './features/calendar'
import { Splash } from './splash'
import { ViewSheet } from './features/view'
import { Album, Anniv, Bucket, Culture, Diary, Food, Habit, Money, Note, Recap } from './features/lists'
import { Course } from './features/course'
import { WeatherPage } from './features/weather'
import { SettingsPush } from './features/push'
import { pushOff } from './push'
const Maps = lazy(() => import('./features/maps'))

export function App() {
  return <><div className="backdrop" aria-hidden="true" />{supabase ? <Remote /> : <Local />}</>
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
  // 로그아웃한 폰으로는 알림이 가지 않게 먼저 끊는다.
  const signOut = () => void pushOff().catch(console.error).then(() => db.auth.signOut({ scope: 'local' }))

  if (session === undefined) return <Splash />
  if (!session) return <Login />
  if (!me) return <Splash />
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
  useEffect(() => {
    const on = () => { setPath(read()); setEdit(undefined); scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const p = { open: setEdit }
  const screen = (() => {
    const course = path.match(/^\/course(?:\/(\d{4}-\d{2}-\d{2}))?$/)
    if (course) return <Course key={path} date={course[1]} {...p} />
    switch (path) {
      case '/': return <Home {...p} />
      case '/calendar': return <Calendar {...p} />
      case '/weather': return <WeatherPage />
      case '/more': return <More />
      case '/news': return <News />
      case '/settings': return <Settings />
      case '/settings/us': return <SettingsUs />
      case '/settings/push': return <SettingsPush />
      case '/settings/theme': return <SettingsTheme />
      case '/settings/blocks': return <SettingsBlocks />
      case '/diary': return <Diary {...p} />
      case '/bucket': return <Bucket {...p} />
      case '/album': return <Album {...p} />
      case '/map': return <Maps key="map" {...p} />
      case '/world': return <Maps key="world" world {...p} />
      case '/map/wish': return <Maps key="map-wish" wish {...p} />
      case '/world/wish': return <Maps key="world-wish" world wish {...p} />
      case '/culture': return <Culture {...p} />
      case '/food': return <Food {...p} />
      case '/habit': return <Habit {...p} />
      case '/money': return <Money {...p} />
      case '/anniv': return <Anniv {...p} />
      case '/note': return <Note {...p} />
      case '/recap': return <Recap />
      default: return <Home {...p} />
    }
  })()
  return <>
    <Suspense fallback={<Splash />}>{screen}</Suspense>
    {edit?.item && !edit.write ? <ViewSheet key={`view:${edit.item.id}`} item={edit.item} onClose={() => setEdit(undefined)} onEdit={item => setEdit({ ...edit, item, write: true })} />
      : edit && <EntrySheet key={edit.item?.id ?? edit.kind} edit={edit} onClose={() => setEdit(undefined)} />}
  </>
}
