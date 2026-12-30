import { expect, test } from 'vitest'
import { addDays } from './dates'
import { holidays } from './holidays'

const subs = (y: number) => { const l: string[] = []; for (let d = `${y}-01-01`; d.startsWith(String(y)); d = addDays(d, 1)) if (holidays(d).includes('대체공휴일')) l.push(d.slice(5)); return l }

test('양력과 음력 공휴일', () => {
  expect(holidays('2027-01-01')).toEqual(['신정'])
  expect(holidays('2026-12-25')).toEqual(['크리스마스'])
  expect(['2027-02-06', '2027-02-07', '2027-02-08'].map(d => holidays(d)[0])).toEqual(['설날 연휴', '설날', '설날 연휴'])
  expect(holidays('2027-05-13')).toEqual(['부처님오신날'])
  expect(holidays('2027-09-15')).toEqual(['추석'])
  expect(holidays('2026-12-30')).toEqual([])
})
test('노동절과 제헌절은 2026년부터 공휴일이다', () => {
  expect(holidays('2025-05-01')).toEqual([]); expect(holidays('2026-05-01')).toEqual(['노동절'])
  expect(holidays('2025-07-17')).toEqual([]); expect(holidays('2026-07-17')).toEqual(['제헌절'])
})
test('대체공휴일이 실제 달력과 같다', () => {
  expect(subs(2020)).toEqual(['01-27'])
  expect(subs(2021)).toEqual(['08-16', '10-04', '10-11'])
  expect(subs(2022)).toEqual(['09-12', '10-10'])
  expect(subs(2023)).toEqual(['01-24', '05-29'])
  expect(subs(2024)).toEqual(['02-12', '05-06'])
  expect(subs(2025)).toEqual(['03-03', '05-06', '10-08'])
  expect(subs(2026)).toEqual(['03-02', '05-25', '08-17', '10-05'])
  expect(subs(2027)).toEqual(['02-09', '05-03', '07-19', '08-16', '10-04', '10-11', '12-27'])
})
