import countries from 'i18n-iso-countries'
import ko from 'i18n-iso-countries/langs/ko.json'
countries.registerLocale(ko)

/** 실제 위치 관계를 살려 직접 배치한 타일 지도: [이름, 열, 행] */
export const KOREA: [string, number, number][] = [
  ['인천', 0, 0], ['서울', 1, 0], ['경기', 2, 0], ['강원', 3, 0],
  ['충남', 0, 1], ['세종', 1, 1], ['충북', 2, 1], ['경북', 3, 1],
  ['전북', 0, 2], ['대전', 1, 2], ['대구', 2, 2], ['울산', 3, 2],
  ['전남', 0, 3], ['광주', 1, 3], ['경남', 2, 3], ['부산', 3, 3], ['제주', 0, 4],
]
export const SEOUL: [string, number, number][] = [
  ['강북', 3, 0], ['도봉', 4, 0], ['노원', 5, 0],
  ['은평', 1, 1], ['종로', 2, 1], ['성북', 3, 1], ['동대문', 4, 1], ['중랑', 5, 1],
  ['서대문', 1, 2], ['중구', 2, 2], ['성동', 3, 2], ['광진', 4, 2], ['강동', 5, 2],
  ['강서', 0, 3], ['마포', 1, 3], ['용산', 2, 3],
  ['양천', 0, 4], ['영등포', 1, 4], ['동작', 2, 4], ['서초', 3, 4], ['강남', 4, 4], ['송파', 5, 4],
  ['구로', 0, 5], ['금천', 1, 5], ['관악', 2, 5],
]
export const COUNTRIES = Object.entries(countries.getNames('ko')).filter(([c]) => c !== 'KR')
  .map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, 'ko'))

/** 지역 키: 'kr:부산', 'seoul:마포', 'world:JP' */
export function regionName(key: string) {
  const [scope, id] = key.split(':')
  return scope === 'world' ? countries.getName(id, 'ko') ?? id : scope === 'seoul' ? `서울 ${id}` : id
}
export const numericToKey = (n: string) => `world:${countries.numericToAlpha2(n) ?? ''}`
