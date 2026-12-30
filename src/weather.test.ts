import { expect, test } from 'vitest'
import { blur, parse, sky, tip } from './weather'
import { TOWNS } from './towns'

test('좌표를 약 1km 단위로 뭉뚱그린다', () => { expect(blur(37.566535)).toBe(37.57); expect(blur(126.9779692)).toBe(126.98) })
test('날씨 코드를 우리말로 바꾼다', () => {
  expect([0, 3, 48, 53, 65, 75, 81, 86, 95].map(c => sky(c).text)).toEqual(['맑음', '흐림', '안개', '이슬비', '비', '눈', '소나기', '눈', '천둥번개'])
})
test('응답을 앱에서 쓰는 모양으로 바꾸고 빈 강수 확률을 견딘다', () => {
  const w = parse({ current: { temperature_2m: 1.2, apparent_temperature: -1.9, weather_code: 1, is_day: 0 }, daily: { time: ['2026-12-30'], weather_code: [3], temperature_2m_max: [4.4], temperature_2m_min: [-5.7], precipitation_probability_max: [null] } })
  expect(w).toEqual({ temp: 1, feels: -2, code: 1, night: true, days: [{ date: '2026-12-30', code: 3, max: 4, min: -6, rain: 0 }] })
})
test('비나 눈이 올 때만 챙길 것을 알린다', () => {
  const d = { date: '', code: 61, max: 10, min: 3, rain: 80 }
  expect(tip(d)).toContain('우산'); expect(tip({ ...d, code: 73 })).toContain('눈'); expect(tip({ ...d, rain: 10 })).toBe(''); expect(tip()).toBe('')
})
test('동네 좌표는 모두 우리나라 안이고 이름이 겹치지 않는다', () => {
  const all = Object.values(TOWNS).flat(); expect(new Set(all.map(t => t[0])).size).toBe(all.length)
  for (const [n, lat, lon] of all) { expect(lat, n).toBeGreaterThan(33); expect(lat, n).toBeLessThan(38.7); expect(lon, n).toBeGreaterThan(125.9); expect(lon, n).toBeLessThan(129.7) }
})
