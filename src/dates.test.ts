import { expect, test } from 'vitest'
import { dayCount, milestones, moment, monthGrid, nextHundred, nextYearly, shiftMonth } from './dates'

test('만난 날이 1일이다', () => {
  expect(dayCount('2026-09-22', '2026-09-22')).toBe(1)
  expect(dayCount('2026-09-22', '2026-12-30')).toBe(100)
})
test('100일 단위: 당일은 오늘, 다음 날은 200일을 가리킨다', () => {
  expect(nextHundred('2026-09-22', '2026-12-30')).toEqual({ n: 100, date: '2026-12-30' })
  expect(nextHundred('2026-09-22', '2026-12-31').n).toBe(200)
})
test('매년 기념일은 해를 넘기고 윤일을 처리한다', () => {
  expect(nextYearly('2020-03-05', '2026-12-30')).toBe('2027-03-05')
  expect(nextYearly('2024-02-29', '2026-01-01')).toBe('2026-02-28')
  expect(nextYearly('2028-02-01', '2026-12-30')).toBe('2028-02-01')
})
test('100일 단위와 주년이 저절로 생긴다', () => {
  const titles = (from: string, to: string) => milestones('2026-06-20', from, to).map(m => `${m.title} ${m.date}`)
  expect(titles('2026-06-20', '2027-06-30')).toEqual(['100일 2026-09-27', '200일 2027-01-05', '300일 2027-04-15', '1주년 2027-06-20'])
  expect(titles('2028-06-20', '2028-06-20')).toEqual(['2주년 2028-06-20'])
  expect(titles('2030-07-28', '2030-07-28')).toEqual(['1500일 2030-07-28'])
  expect(milestones('2024-02-29', '2025-01-01', '2025-12-31').map(m => m.date)).toContain('2025-02-28')
  expect(titles('2026-06-01', '2026-06-20')).toEqual([])
})
test('시각은 오전, 오후 12시간제로 보여 준다', () => {
  const at = (h: number, m: number) => moment(new Date(2020, 0, 2, h, m).toISOString())
  expect(at(0, 5)).toBe('2020년 1월 2일 오전\u00a012:05')
  expect(at(12, 30)).toBe('2020년 1월 2일 오후\u00a012:30')
  expect(at(17, 24)).toBe('2020년 1월 2일 오후\u00a05:24')
})
test('달력은 주 단위로 채운다', () => {
  const g = monthGrid('2026-12')
  expect(g.length % 7).toBe(0)
  expect(g).toContain('2026-12-31')
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
})
