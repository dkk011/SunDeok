import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from '../store'
import { useName } from '../ui'

/** 누를 때마다 차례로 나오는 반응: 서로 바라보며 기대기, 신나서 뛰기, 깜짝 놀라기. 저마다 다른 조각이 흩날린다. */
const POSES = [['love', ['heart']], ['jump', ['scrap-1', 'scrap-2', 'scrap-3', 'star']], ['wow', ['star', 'star', 'heart']]] as const
type Scrap = { id: number; kind: string; x: number; y: number; dx: number; dy: number; turn: number; wait: number }

/** 홈 맨 위의 종이 인형 두 사람. 그림은 scripts/collage.mjs로 만들고, 표정은 faces.webp에서 골라 얼굴에 겹친다. */
export default function Dolls() {
  const [pose, setPose] = useState<(typeof POSES)[number][0]>()
  const [scraps, setScraps] = useState<Scrap[]>([])
  const n = useRef(0), id = useRef(0), timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  function poke() {
    const [next, kinds] = POSES[n.current++ % POSES.length]
    setPose(next)
    setScraps(Array.from({ length: 16 }, (_, i) => ({ // 머리 위로 솟았다가 떨어진다
      id: id.current++, kind: kinds[i % kinds.length], x: 22 + Math.random() * 56, y: 6 + Math.random() * 10,
      dx: (Math.random() - .5) * 170, dy: 120 + Math.random() * 130, turn: (Math.random() - .5) * 300, wait: Math.random() * .5,
    })))
    clearTimeout(timer.current); timer.current = window.setTimeout(() => { setPose(undefined); setScraps([]) }, 2400)
  }
  return <><div className="friends" data-pose={pose} aria-hidden="true"><div className="doll him"><i className="face" /></div><div className="doll her"><i className="face" /></div><i className="rays" /><i className="love" />
    {scraps.map(s => <i key={s.id} className={`scrap ${s.kind}`} style={{ left: `${s.x}%`, top: `${s.y}%`, '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--turn': `${s.turn}deg`, animationDelay: `${s.wait}s` } as CSSProperties} />)}</div>
    <button className="poke" aria-label="종이 인형 톡 건드리기" onClick={poke} /></>
}

/** 맨 아래 크라프트지. 두 사람 이름을 도장처럼 찍는다. */
export function Kraft() {
  const { pair } = useStore(); const nameOf = useName()
  return <footer className="kraft"><p><span>{nameOf(pair[0])}</span><i aria-hidden="true" /><span>{nameOf(pair[1])}</span></p></footer>
}
