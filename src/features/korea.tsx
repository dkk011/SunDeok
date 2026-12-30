import map from '@svg-maps/south-korea' // MapSVG 원본, CC BY 4.0. 출처는 설정 화면 아래에 표시한다.
import pin from '../retro/pin.svg'

const NAMES: Record<string, string> = {
  seoul: '서울', incheon: '인천', gyeonggi: '경기', gangwon: '강원', sejong: '세종', daejeon: '대전', 'south-chungcheong': '충남', 'north-chungcheong': '충북',
  gwangju: '광주', 'north-jeolla': '전북', 'south-jeolla': '전남', daegu: '대구', busan: '부산', ulsan: '울산', 'north-gyeongsang': '경북', 'south-gyeongsang': '경남', jeju: '제주',
}
// 고른 지역에 핀을 꽂을 자리. 테두리에서 가장 먼 안쪽 점이고, 도는 안에 든 광역시를 피했다. 전남은 핀이 광주를 가려서 옆으로 옮겼다.
const PIN: Record<string, [number, number]> = {
  서울: [153, 129], 인천: [125, 130], 경기: [192, 157], 강원: [282, 118], 세종: [178, 252], 대전: [192, 272], 충남: [138, 237], 충북: [230, 206], 광주: [144, 408],
  전북: [170, 341], 전남: [190, 436], 대구: [306, 328], 부산: [356, 399], 울산: [362, 366], 경북: [325, 259], 경남: [252, 383], 제주: [109, 609],
}
// 광역시는 도 안에 있으므로 나중에 그려야 가려지지 않는다.
const CITY = ['서울', '인천', '세종', '대전', '광주', '대구', '부산', '울산']
const shapes = map.locations.map(l => ({ d: l.path, name: NAMES[l.id] })).sort((a, b) => Number(CITY.includes(a.name)) - Number(CITY.includes(b.name)))

/** on: 'kr:부산' 같은 지역 키 */
export default function KoreaShapes({ on, sel, onPick }: { on: Set<string>; sel?: string; onPick?: (key: string) => void }) {
  const cur = shapes.find(s => sel === `kr:${s.name}`)
  return <svg className="korea" viewBox={map.viewBox} role="img" aria-label="함께 다녀온 지역 지도">{shapes.map(s => {
    const key = `kr:${s.name}`
    return <path key={key} d={s.d} data-on={on.has(key) || undefined} data-sel={sel === key || undefined} onClick={() => onPick?.(key)}><title>{s.name}</title></path>
  })}
    {/* 고른 지역에 꽂는 핀. 레트로 웹 테마에서만 보인다. */}
    {cur && <g className="picked" key={cur.name} transform={`translate(${PIN[cur.name][0] - 16.5} ${PIN[cur.name][1] - 42})`}><image href={pin} width="33" height="42" /></g>}</svg>
}
