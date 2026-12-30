import { addDays, weekday } from './dates'

/** 음력이라 해마다 바뀌는 날: 설날, 부처님오신날, 추석. 표에 없는 해는 양력 공휴일만 보여 준다. */
const LUNAR: Record<number, string> = {
  2020: '01-25 04-30 10-01', 2021: '02-12 05-19 09-21', 2022: '02-01 05-08 09-10', 2023: '01-22 05-27 09-29',
  2024: '02-10 05-15 09-17', 2025: '01-29 05-05 10-06', 2026: '02-17 05-24 09-25', 2027: '02-07 05-13 09-15',
  2028: '01-27 05-02 10-03', 2029: '02-13 05-20 09-22', 2030: '02-03 05-09 09-12', 2031: '01-23 05-28 10-01',
  2032: '02-11 05-16 09-19', 2033: '01-31 05-06 09-08', 2034: '02-19 05-25 09-27', 2035: '02-08 05-15 09-16',
  2036: '01-28 05-03 10-04', 2037: '02-15 05-22 09-24', 2038: '02-04 05-11 09-13', 2039: '01-24 04-30 10-02',
  2040: '02-12 05-18 09-21', 2041: '02-01 05-07 09-10', 2042: '01-22 05-26 09-28', 2043: '02-10 05-16 09-17',
  2044: '01-30 05-05 10-05', 2045: '02-17 05-24 09-25', 2046: '02-06 05-13 09-15', 2047: '01-26 05-02 10-04',
  2048: '02-14 05-20 09-22', 2049: '02-02 05-09 09-11', 2050: '01-23 05-28 09-30',
}
/** 규칙으로 정해지지 않는 선거일과 임시공휴일. 새로 정해지면 여기에 더한다. */
const EXTRA: Record<string, string> = {
  '2020-04-15': '선거일', '2020-08-17': '임시공휴일', '2022-03-09': '선거일', '2022-06-01': '선거일', '2023-10-02': '임시공휴일', '2024-04-10': '선거일',
  '2024-10-01': '임시공휴일', '2025-01-27': '임시공휴일', '2025-06-03': '선거일', '2026-06-03': '선거일', '2028-04-12': '선거일',
}

const NEVER = 9999
/** 이름, 날짜, 대체공휴일이 생긴 해, 토요일과 겹쳐도 대체하는지 */
type Day = [name: string, date: string, since: number, sat: boolean]
function base(y: number): Day[] {
  const on = (md: string) => `${y}-${md}`
  const days: Day[] = [
    ['신정', on('01-01'), NEVER, false], ['삼일절', on('03-01'), 2022, true], ['어린이날', on('05-05'), 2014, true], ['현충일', on('06-06'), NEVER, false],
    ['광복절', on('08-15'), 2021, true], ['개천절', on('10-03'), 2021, true], ['한글날', on('10-09'), 2021, true], ['크리스마스', on('12-25'), 2023, true],
  ]
  if (y >= 2026) days.push(['노동절', on('05-01'), 2026, true], ['제헌절', on('07-17'), 2026, true])
  if (LUNAR[y]) {
    const [seol, buddha, chuseok] = LUNAR[y].split(' ').map(on)
    days.push(['부처님오신날', buddha, 2023, true])
    for (const [name, d] of [['설날', seol], ['추석', chuseok]]) days.push([`${name} 연휴`, addDays(d, -1), 2014, false], [name, d, 2014, false], [`${name} 연휴`, addDays(d, 1), 2014, false])
  }
  return days.sort((a, b) => a[1].localeCompare(b[1]))
}

const cache = new Map<number, Map<string, string[]>>()
function year(y: number) {
  const hit = cache.get(y)
  if (hit) return hit
  const days = base(y), map = new Map<string, string[]>()
  const put = (d: string, name: string) => map.set(d, [...(map.get(d) ?? []), name])
  for (const [name, d] of days) put(d, name)
  for (const [d, name] of Object.entries(EXTRA)) if (d.startsWith(`${y}-`)) put(d, name)
  // 주말이나 다른 공휴일과 겹치면 그 뒤 첫 평일을 쉰다. 명절 연휴는 토요일과 겹쳐도 대체하지 않는다.
  for (const d of new Set(days.map(x => x[1]))) {
    const here = days.filter(x => x[1] === d && y >= x[2]), w = weekday(d)
    if (!here.length || !(w === 0 || (w === 6 && here.some(x => x[3])) || map.get(d)!.length > 1)) continue
    let s = addDays(d, 1)
    while (map.has(s) || weekday(s) % 6 === 0) s = addDays(s, 1)
    put(s, '대체공휴일')
  }
  cache.set(y, map)
  return map
}
/** 그날의 대한민국 공휴일 이름. 없으면 빈 배열 */
export const holidays = (d: string) => year(Number(d.slice(0, 4))).get(d) ?? []
