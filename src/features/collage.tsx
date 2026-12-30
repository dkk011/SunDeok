import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from '../store'
import { useName } from '../ui'

/** 누를 때마다 차례로 나오는 반응: 서로 바라보기, 폴짝 뛰기, 깜짝 놀라기 */
const POSES = ['love', 'jump', 'wow'] as const
type Scrap = { id: number; kind: string; x: number; y: number; dx: number; dy: number; turn: number; wait: number }
const Face = () => <><i className="eye l"><b /></i><i className="eye r"><b /></i><i className="cheek l" /><i className="cheek r" /><i className="mouth" /></>

/** 홈 맨 위에서 두 사람 대신 놀고 있는 종이 친구들. 그림은 scripts/collage.mjs로 만든다. */
export default function Friends() {
  const [pose, setPose] = useState<(typeof POSES)[number]>()
  const [scraps, setScraps] = useState<Scrap[]>([])
  const n = useRef(0), id = useRef(0), timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  function poke() {
    const next = POSES[n.current++ % POSES.length]
    setPose(next)
    setScraps(Array.from({ length: next === 'wow' ? 6 : 12 }, (_, i) => ({
      id: id.current++, kind: next === 'jump' ? `scrap-${i % 3 + 1}` : 'heart', x: 34 + Math.random() * 34, y: 18 + Math.random() * 14,
      dx: (Math.random() - .5) * 220, dy: next === 'jump' ? 60 + Math.random() * 120 : -50 - Math.random() * 90, turn: (Math.random() - .5) * 260, wait: Math.random() * .35,
    })))
    clearTimeout(timer.current); timer.current = window.setTimeout(() => { setPose(undefined); setScraps([]) }, 2000)
  }
  return <><div className="friends" data-pose={pose} aria-hidden="true"><div className="cat"><Face /></div><div className="bear"><Face /></div><i className="rays" /><i className="love" />
    {scraps.map(s => <i key={s.id} className={`scrap ${s.kind}`} style={{ left: `${s.x}%`, top: `${s.y}%`, '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--turn': `${s.turn}deg`, animationDelay: `${s.wait}s` } as CSSProperties} />)}</div>
    <button className="poke" aria-label="종이 친구들 톡 건드리기" onClick={poke} /></>
}

/** 맨 아래 크라프트지. 두 사람 이름을 도장처럼 찍는다. */
export function Kraft() {
  const { pair } = useStore(); const nameOf = useName()
  return <footer className="kraft"><p><span>{nameOf(pair[0])}</span><i aria-hidden="true" /><span>{nameOf(pair[1])}</span></p></footer>
}
