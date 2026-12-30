import map from '@svg-maps/south-korea' // MapSVG 원본, CC BY 4.0. 출처는 설정 화면 아래에 표시한다.

const NAMES: Record<string, string> = {
  seoul: '서울', incheon: '인천', gyeonggi: '경기', gangwon: '강원', sejong: '세종', daejeon: '대전', 'south-chungcheong': '충남', 'north-chungcheong': '충북',
  gwangju: '광주', 'north-jeolla': '전북', 'south-jeolla': '전남', daegu: '대구', busan: '부산', ulsan: '울산', 'north-gyeongsang': '경북', 'south-gyeongsang': '경남', jeju: '제주',
}
// 광역시는 도 안에 있으므로 나중에 그려야 가려지지 않는다.
const CITY = ['서울', '인천', '세종', '대전', '광주', '대구', '부산', '울산']
const shapes = map.locations.map(l => ({ d: l.path, name: NAMES[l.id] })).sort((a, b) => Number(CITY.includes(a.name)) - Number(CITY.includes(b.name)))

/** on: 'kr:부산' 같은 지역 키 */
export default function KoreaShapes({ on, sel, onPick }: { on: Set<string>; sel?: string; onPick?: (key: string) => void }) {
  return <svg className="korea" viewBox={map.viewBox} role="img" aria-label="함께 다녀온 지역 지도">{shapes.map(s => {
    const key = `kr:${s.name}`
    return <path key={key} d={s.d} data-on={on.has(key) || undefined} data-sel={sel === key || undefined} onClick={() => onPick?.(key)}><title>{s.name}</title></path>
  })}</svg>
}
