// 날짜는 시간대 문제를 피하려고 모두 'YYYY-MM-DD' 문자열로 다룬다.
const DAY = 86400000
const p2 = (n: number) => String(n).padStart(2, '0')
const toUtc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) }
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10)

const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const today = () => ymd(new Date())
export const addDays = (s: string, n: number) => fromUtc(toUtc(s) + n * DAY)
export const diffDays = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY)
export const weekday = (s: string) => new Date(toUtc(s)).getUTCDay()
export const WEEK = ['일', '월', '화', '수', '목', '금', '토']
export const pretty = (s: string) => { const [y, m, d] = s.split('-').map(Number); return `${y === Number(today().slice(0, 4)) ? '' : `${y}년 `}${m}월 ${d}일` }

/** 저장된 시각을 이 폰의 시간대로 보여 준다. 예: 12월 30일 오후 5:24. '오후'와 시각은 줄이 갈라지지 않게 붙인다. */
export const moment = (iso: string) => { const d = new Date(iso), h = d.getHours(); return `${pretty(ymd(d))} ${h < 12 ? '오전' : '오후'}\u00a0${h % 12 || 12}:${p2(d.getMinutes())}` }

/** 만난 날을 1일로 센다. */
export const dayCount = (start: string, now: string) => diffDays(start, now) + 1

/** 매년 돌아오는 날의 다음 날짜(오늘 포함). 2월 29일은 평년에 2월 28일로 본다. */
export function nextYearly(date: string, now: string) {
  const [, m, d] = date.split('-').map(Number)
  const at = (y: number) => `${y}-${p2(m)}-${p2(Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`
  const y = Number(now.slice(0, 4))
  const first = at(y) >= now ? at(y) : at(y + 1)
  return first < date ? date : first
}

export function nextHundred(start: string, now: string) {
  const n = Math.max(1, Math.ceil(dayCount(start, now) / 100)) * 100
  return { n, date: addDays(start, n - 1) }
}

/** from부터 to까지의 100일 단위와 주년. 만난 날만 있으면 저절로 정해진다. */
export function milestones(start: string, from: string, to: string) {
  const out: { key: string; title: string; date: string }[] = []
  for (let { n, date } = nextHundred(start, from); date <= to; n += 100, date = addDays(date, 100)) out.push({ key: `d${n}`, title: `${n}일`, date })
  const after = addDays(start, 1)
  for (let date = nextYearly(start, from > after ? from : after); date <= to; date = nextYearly(start, addDays(date, 1))) {
    const n = Number(date.slice(0, 4)) - Number(start.slice(0, 4)); out.push({ key: `y${n}`, title: `${n}주년`, date })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export function monthGrid(month: string) {
  const first = `${month}-01`
  const lead = weekday(first)
  const [y, m] = month.split('-').map(Number)
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((lead + len) / 7) * 7 }, (_, i) => addDays(first, i - lead))
}
export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}
