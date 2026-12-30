import { expect, test } from 'vitest'
import { dayCount, monthGrid, nextHundred, nextYearly, shiftMonth } from './dates'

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
test('달력은 주 단위로 채운다', () => {
  const g = monthGrid('2026-12')
  expect(g.length % 7).toBe(0)
  expect(g).toContain('2026-12-31')
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
})
