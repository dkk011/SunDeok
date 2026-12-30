import { useEffect, useState } from 'react'
import type { Home } from './types'

export interface Day { date: string; code: number; max: number; min: number; rain: number }
export interface Weather { temp: number; feels: number; code: number; night: boolean; days: Day[] }

/** 약 1km 단위로 뭉뚱그린다. 날씨에는 충분하고 집 위치는 드러나지 않는다. */
export const blur = (n: number) => Math.round(n * 100) / 100

/** WMO 날씨 코드를 우리말과 그림 종류로 */
export function sky(code: number): { text: string; icon: 'clear' | 'partly' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { text: '맑음', icon: 'clear' }
  if (code === 1) return { text: '대체로 맑음', icon: 'partly' }
  if (code === 2) return { text: '구름 조금', icon: 'partly' }
  if (code === 3) return { text: '흐림', icon: 'cloud' }
  if (code === 45 || code === 48) return { text: '안개', icon: 'fog' }
  if (code >= 51 && code <= 57) return { text: '이슬비', icon: 'drizzle' }
  if (code === 80 || code === 81 || code === 82) return { text: '소나기', icon: 'rain' }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: '눈', icon: 'snow' }
  if (code >= 61 && code <= 67) return { text: code >= 66 ? '어는 비' : '비', icon: 'rain' }
  if (code >= 95) return { text: '천둥번개', icon: 'storm' }
  return { text: '흐림', icon: 'cloud' }
}
/** 나가기 전에 알면 좋은 한마디 */
export function tip(d?: Day) {
  if (!d) return ''
  const { icon } = sky(d.code), wet = d.rain >= 50
  if (icon === 'snow' && wet) return '눈이 올 수 있어요'
  if (wet) return '우산을 챙기면 좋아요'
  if (d.max >= 33) return '많이 더워요'
  if (d.min <= -10) return '많이 추워요'
  return ''
}

interface Raw { current: { temperature_2m: number; apparent_temperature: number; weather_code: number; is_day: number }; daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[] } }
export const parse = (r: Raw): Weather => ({
  temp: Math.round(r.current.temperature_2m), feels: Math.round(r.current.apparent_temperature), code: r.current.weather_code, night: !r.current.is_day,
  days: r.daily.time.map((date, i) => ({ date, code: r.daily.weather_code[i], max: Math.round(r.daily.temperature_2m_max[i]), min: Math.round(r.daily.temperature_2m_min[i]), rain: r.daily.precipitation_probability_max[i] ?? 0 })),
})

const FRESH = 20 * 60_000
const cache = new Map<string, { at: number; got: Promise<Weather> }>()
/** Open-Meteo에는 뭉뚱그린 좌표만 보낸다. 누구의 동네인지는 보내지 않는다. */
function load({ lat, lon }: Home, force = false) {
  const key = `${blur(lat)},${blur(lon)}`, hit = cache.get(key)
  if (hit && !force && Date.now() - hit.at < FRESH) return hit.got
  const q = new URLSearchParams({ latitude: String(blur(lat)), longitude: String(blur(lon)), current: 'temperature_2m,apparent_temperature,weather_code,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'Asia/Seoul', forecast_days: '5' })
  const got = fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { referrerPolicy: 'no-referrer' }).then(async r => { if (!r.ok) throw new Error(`날씨 ${r.status}`); return parse(await r.json()) })
  got.catch(() => cache.delete(key))
  cache.set(key, { at: Date.now(), got })
  return got
}
/** undefined는 불러오는 중, null은 실패 */
export function useWeather(home?: Home) {
  const [w, setW] = useState<Weather | null>(), [turn, setTurn] = useState(0)
  const lat = home?.lat, lon = home?.lon
  useEffect(() => {
    if (lat === undefined || lon === undefined) return setW(undefined)
    let live = true
    load({ name: '', lat, lon }).then(x => live && setW(x), e => { console.warn(e); if (live) setW(null) })
    return () => { live = false }
  }, [lat, lon, turn])
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') setTurn(n => n + 1) }
    document.addEventListener('visibilitychange', wake); return () => document.removeEventListener('visibilitychange', wake)
  }, [])
  return { weather: w, retry: () => { setW(undefined); setTurn(n => n + 1) } }
}
