import { useEffect, useRef, useState } from 'react'
import art from '../retro/boat.json' // scripts/retro.mjs로 만든다
import { blend, mix, play, rgb, sheet, sprites } from './pixels'

type Mood = keyof typeof art.moods
type Bit = { kind: keyof typeof art.tiny; x: number; y: number; vx: number; vy: number; life: number }
/** 누를 때마다 차례로 나오는 반응 */
const PLAY: { mood: Mood; say: string; bit: Bit['kind']; n: number }[] = [
  { mood: 'happy', say: '꺄, 신난다!', bit: 'heart', n: 5 },
  { mood: 'quack', say: '꽥!', bit: 'drop', n: 10 },
  { mood: 'love', say: '너무 좋아!', bit: 'heart', n: 9 },
  { mood: 'wink', say: '같이 탈래?', bit: 'spark', n: 6 },
]
const DIZZY = { mood: 'love' as Mood, say: '어질어질~', bit: 'heart' as const, n: 16 }

const SEA = ['#7FE3D2', '#38B8AE', '#1F8FA6', '#2566A8', '#2B3F94', '#261F66', '#1C1650'].map(rgb)
const FOAM = rgb('#FBEFD2')
const STARS = [[8, 5], [31, 9], [47, 4], [62, 15], [66, 27], [71, 6], [90, 10], [112, 4], [126, 14], [4, 38], [58, 32], [101, 20], [140, 8], [155, 22], [170, 5], [182, 16]]

export default function DuckBoat() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const poke = useRef<() => void>(() => {})
  const [say, setSay] = useState('')

  useEffect(() => {
    const el = canvas.current!, g = el.getContext('2d')!, front = sheet(1, 1)
    const moods = sprites(art.moods, art.colors), tiny = sprites(art.tiny, art.colors), size = moods.idle
    const still = matchMedia('(prefers-reduced-motion:reduce)')
    let t = 0, rock = 0, mood: Mood = 'idle', until = 0, turn = 0, taps: number[] = [], bits: Bit[] = []

    /** 물결 높이를 위로 하고 그 아래를 깊이에 따라 도트로 섞어 칠한다. */
    function sea(to: CanvasRenderingContext2D, top: number, phase: number) {
      const { width: w, height: h } = el, img = to.createImageData(w, h)
      for (let x = 0; x < w; x++) {
        const y0 = top + Math.round(1.5 * Math.sin(x * .17 + t * .11 + phase) + Math.sin(x * .075 - t * .06 + phase * 2))
        for (let y = Math.max(0, y0); y < h; y++) {
          const d = y - y0, v = (y - top + 2) / (h - top)
          let c = blend(x, y, v, SEA)
          if (d === 0) c = (x + Math.floor(t / 3) + (phase ? 5 : 0)) % 11 < 7 ? FOAM : SEA[0]
          // 옆으로 흘러가는 잔물결. 글자가 놓이는 아래쪽에는 그리지 않는다.
          else if (d > 3 && y < h - 30 && y % 4 === 0 && (x + Math.floor(t / (y % 8 ? 2 : 3)) * (y % 8 ? 1 : -1) + y * 7 + 9000) % 23 < 5) c = SEA[Math.max(0, Math.floor(v * (SEA.length - 1)) - 1)]
          const k = (y * w + x) * 4; img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255
        }
      }
      to.putImageData(img, 0, 0)
    }
    function draw() {
      const { width: w, height: h } = el, water = h - 45
      if (front.c.width !== w || front.c.height !== h) { front.c.width = w; front.c.height = h }
      if (Date.now() > until && mood !== 'idle' && mood !== 'blink') { mood = 'idle'; setSay('') }
      if (mood === 'idle' || mood === 'blink') mood = t % 46 < 2 ? 'blink' : 'idle'
      sea(g, water, 0)
      STARS.forEach(([x, y], i) => { const k = (t + i * 13) % 40; if (x < w && k > 3) { g.fillStyle = i % 3 ? '#FBEFD2' : '#7A56C8'; g.fillRect(x, y, 1, 1); if (i % 4 === 0 && k > 32) { g.fillStyle = '#FFE08A'; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3) } } })
      // 달무리: 밝은 보라와 짙은 보라를 도트로 겹치고 숨 쉬듯 커졌다 작아진다.
      const mx = w - 16, my = 12, glow = 1 + .1 * Math.sin(t * .1)
      for (let y = 0; y < 28; y++) for (let x = mx - 15; x < w; x++) {
        const d = Math.hypot(x - mx, y - my) / glow
        if (d < 8.5) g.fillStyle = mix(x, y, .75 - d / 12) ? '#8A5FB8' : '#5B3AA8'
        else if (d < 13 && mix(x, y, 1.15 - (d - 8.5) / 4.2)) g.fillStyle = '#3F2A85'
        else continue
        g.fillRect(x, y, 1, 1)
      }
      g.drawImage(tiny.moon, mx - 5, my - 5)
      const ray = t % 26; if (ray < 9) { const [rx, ry] = [[-8, -4], [5, -7], [-6, 7]][Math.floor(t / 26) % 3], n = ray < 3 || ray > 5 ? 1 : 2; g.fillStyle = '#FFF6D0'; g.fillRect(mx + rx - n, my + ry, n * 2 + 1, 1); g.fillRect(mx + rx, my + ry - n, 1, n * 2 + 1) }
      // 배: 세로줄마다 높이를 한 칸씩 어긋나게 그려 기울인다.
      const tilt = still.matches ? 0 : .045 * Math.sin(t * .13) + rock * Math.sin(t * .85), bob = still.matches ? 0 : Math.round(1.4 * Math.sin(t * .11 + 1) - rock * 9 * Math.abs(Math.sin(t * .85)))
      const bx = w - size.width - 1, by = water + 13 - size.height + bob
      for (let x = 0; x < size.width; x++) g.drawImage(moods[mood], x, 0, 1, size.height, bx + x, by + Math.round((x - size.width / 2) * tilt), 1, size.height)
      sea(front.g, water + 7, 2)
      g.drawImage(front.c, 0, 0)
      for (const b of bits) g.drawImage(tiny[b.kind], Math.round(b.x), Math.round(b.y))
    }
    function step() {
      if (!still.matches) t++
      rock = rock < .01 ? 0 : rock * .945
      for (const b of bits) { b.life--; if (still.matches) continue; b.x += b.vx + (b.kind === 'heart' || b.kind === 'small' ? .5 * Math.sin(b.life * .5) : 0); b.y += b.vy; if (b.kind === 'drop') b.vy += .35 }
      bits = bits.filter(b => b.life > 0)
    }
    poke.current = () => {
      const now = Date.now(); taps = [...taps.filter(x => now - x < 2500), now]
      const many = taps.length >= 6, p = many ? DIZZY : PLAY[turn++ % PLAY.length]
      if (many) taps = []
      mood = p.mood; until = now + 2200; rock = Math.min(.3, rock + (many ? .3 : .14)); setSay(p.say)
      const cx = el.width - size.width / 2, y = el.height - 45
      for (let i = 0; i < p.n; i++) {
        const side = i % 2 ? 1 : -1, r = Math.random()
        bits.push(p.bit === 'drop' ? { kind: 'drop', x: cx + side * (16 + r * 10), y: y + 2, vx: side * (.4 + r), vy: -2.4 - r * 1.6, life: 18 }
          : { kind: p.bit === 'heart' && i % 3 === 2 ? 'small' : p.bit, x: cx - 24 + r * 44, y: y - 40 - Math.random() * 8, vx: side * r * .5, vy: -.6 - Math.random() * .9, life: 16 + Math.floor(r * 14) })
      }
      bits = bits.slice(-40); draw()
    }
    return play(el, draw, step)
  }, [])

  return <><canvas ref={canvas} className="scene" aria-hidden="true" />
    <button className="duckboat" aria-label="오리배 톡 건드리기" onClick={() => poke.current()} />
    {say && <span className="say" role="status">{say}</span>}</>
}
