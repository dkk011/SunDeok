import { useState } from 'react'
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, MapPin, Moon, Sun } from 'lucide-react'
import { useStore } from '../store'
import { Dot, Page, Sheet, useName } from '../ui'
import { blur, sky, tip, useWeather } from '../weather'
import { TOWNS } from '../towns'
import { today, WEEK, weekday } from '../dates'
import type { Home, Slot } from '../types'

const ICONS = { clear: Sun, partly: CloudSun, cloud: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, snow: CloudSnow, storm: CloudLightning }
function Sky({ code, night }: { code: number; night?: boolean }) {
  const { icon } = sky(code), I = night && icon === 'clear' ? Moon : night && icon === 'partly' ? CloudMoon : ICONS[icon]
  return <I className={`sky ${night && (icon === 'clear' || icon === 'partly') ? 'night' : icon}`} aria-hidden="true" />
}
/** 이용 조건에 따라 날씨를 보여 주는 자리마다 출처를 붙인다. */
const Source = () => <a className="src" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">날씨 정보 Open-Meteo.com</a>

function Mini({ who }: { who: Slot }) {
  const { settings, me } = useStore(), nameOf = useName(), home = settings.homes?.[who], { weather: w } = useWeather(home)
  return <div className="wx-mini"><small><Dot who={who} />{home?.name ?? nameOf(who)}</small>
    {!home ? <p>{who === me ? '눌러서 내 동네를 정해요' : '아직 동네를 정하지 않았어요'}</p>
      : w ? <><div><Sky code={w.code} night={w.night} /><strong>{w.temp}°</strong></div><p>{sky(w.code).text}, {w.days[0].min}° / {w.days[0].max}°</p></>
        : <p>{w === null ? '날씨를 불러오지 못했어요' : '불러오는 중'}</p>}</div>
}
export function WeatherTile({ wide }: { wide: boolean }) {
  const { settings, pair } = useStore()
  return <><div className="wx-pair" data-one={!wide || undefined}>{(wide ? pair : pair.slice(0, 1)).map(w => <Mini key={w} who={w} />)}</div>{settings.homes && <Source />}</>
}

function Town({ who, onSet }: { who: Slot; onSet: () => void }) {
  const { settings, me } = useStore(), nameOf = useName(), home = settings.homes?.[who], { weather: w, retry } = useWeather(home)
  return <section className="sets wx" aria-label={`${nameOf(who)}의 동네`}>
    <header><span><Dot who={who} /><b>{nameOf(who)}</b>{home && <small>{home.name}</small>}</span>{who === me && <button className="link" onClick={onSet}>{home ? '내 동네 바꾸기' : '내 동네 정하기'}</button>}</header>
    {!home ? <p className="hint">{who === me ? '사는 동네를 정하면 두 폰에서 날씨를 볼 수 있어요.' : `${nameOf(who)}님이 자기 폰에서 동네를 정하면 여기에 보여요.`}</p>
      : w === null ? <p className="hint">날씨를 불러오지 못했어요. <button className="link" onClick={retry}>다시 불러오기</button></p>
        : !w ? <p className="hint">불러오는 중</p>
          : <><div className="wx-now"><Sky code={w.code} night={w.night} /><strong>{w.temp}°</strong><p>{sky(w.code).text}<br /><small>체감 {w.feels}°</small></p></div>
            {tip(w.days[0]) && <p className="wx-tip">{tip(w.days[0])}</p>}
            <ul className="wx-days">{w.days.map(d => <li key={d.date} aria-label={`${d.date === today() ? '오늘' : `${WEEK[weekday(d.date)]}요일`} ${sky(d.code).text}, 최저 ${d.min}도, 최고 ${d.max}도, 비나 눈 확률 ${d.rain}%`}><small>{d.date === today() ? '오늘' : WEEK[weekday(d.date)]}</small><Sky code={d.code} /><b>{d.max}°</b><span>{d.min}°</span><small>{d.rain}%</small></li>)}</ul></>}
  </section>
}

export function WeatherPage() {
  const { settings, pair } = useStore(), nameOf = useName(), [set, setSet] = useState(false)
  const [a, b] = pair, one = useWeather(settings.homes?.[a]).weather, two = useWeather(settings.homes?.[b]).weather
  const gap = one && two ? one.temp - two.temp : undefined
  return <Page title="우리 동네 날씨">
    {gap !== undefined && <p className="lead">{gap === 0 ? '지금 두 동네의 기온이 같아요' : `지금은 ${nameOf(gap > 0 ? a : b)}님 동네가 ${Math.abs(gap)}° 더 높아요`}</p>}
    {pair.map(w => <Town key={w} who={w} onSet={() => setSet(true)} />)}
    <p className="credit">아래쪽 %는 비나 눈이 올 확률이에요. <Source /> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>)</p>
    {set && <SetHome onClose={() => setSet(false)} />}</Page>
}

function SetHome({ onClose }: { onClose: () => void }) {
  const { settings, me, save, toast } = useStore(), old = settings.homes?.[me]
  const [name, setName] = useState(old?.name ?? ''), [spot, setSpot] = useState<{ lat: number; lon: number } | undefined>(old), [town, setTown] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const put = async (home?: Home) => {
    const { [me]: _, ...rest } = settings.homes ?? {}
    setBusy(true); const ok = await save('settings', { ...settings, homes: home ? { ...rest, [me]: home } : rest }, 'settings'); setBusy(false)
    if (ok) { toast(home ? '내 동네를 저장했어요.' : '내 동네를 지웠어요.'); onClose() }
  }
  const locate = () => {
    if (!navigator.geolocation) return setErr('이 브라우저에서는 위치를 쓸 수 없어요. 아래 목록에서 골라 주세요.')
    setBusy(true); setErr('')
    navigator.geolocation.getCurrentPosition(p => { setBusy(false); setTown(''); setSpot({ lat: blur(p.coords.latitude), lon: blur(p.coords.longitude) }) },
      e => { setBusy(false); setErr(e.code === e.PERMISSION_DENIED ? '위치 권한이 꺼져 있어요. 폰 설정에서 허용하거나 아래 목록에서 골라 주세요.' : '위치를 찾지 못했어요. 아래 목록에서 골라 주세요.') }, { timeout: 12000, maximumAge: 600000 })
  }
  return <Sheet title="내 동네" onClose={onClose}><form noValidate onSubmit={e => { e.preventDefault(); if (!spot) return setErr('지금 위치로 잡거나 목록에서 골라 주세요.'); if (!name.trim()) return setErr('동네 이름을 적어 주세요.'); void put({ name: name.trim(), lat: spot.lat, lon: spot.lon }) }}>
    <button type="button" className="btn soft wide locate" disabled={busy} onClick={locate}><MapPin />지금 위치로 잡기</button>
    <div className="field"><label htmlFor="town">목록에서 고르기</label><select id="town" value={town} onChange={e => { setTown(e.target.value); setErr(''); const t = Object.values(TOWNS).flat().find(x => x[0] === e.target.value); if (t) { setSpot({ lat: t[1], lon: t[2] }); setName(t[0]) } }}><option value="">고르기</option>{Object.entries(TOWNS).map(([g, l]) => <optgroup key={g} label={g}>{l.map(([n]) => <option key={n}>{n}</option>)}</optgroup>)}</select></div>
    <div className="field"><label htmlFor="hname">동네 이름<small>상대방에게도 이렇게 보여요</small></label><input id="hname" maxLength={12} placeholder="우리 집" value={name} onChange={e => setName(e.target.value)} /></div>
    <p className="hint" role="status">{spot ? '위치를 정했어요. ' : ''}위치는 약 1km 단위로만 저장하고, 날씨를 받을 때 Open-Meteo에 그 좌표를 보내요.</p>
    {err && <p className="error" role="alert">{err}</p>}
    <button className="btn wide" disabled={busy}>저장</button>
    {old && <button type="button" className="btn wide ghost" disabled={busy} onClick={() => void put()}>내 동네 지우기</button>}
  </form></Sheet>
}
