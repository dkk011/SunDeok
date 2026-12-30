import { useEffect, useRef } from 'react'
import { blend, mix, play, sheet, sprite } from './pixels'

/** 노을 지는 호숫가. 벚나무 아래 두 사람이 나란히 앉아 있다. 그림 전체 너비는 W칸이고 폰에서는 가운데만 보인다. */
const W = 192, H = 104, LAKE = 62, SUN = { x: 88, y: 50 }
type Paint = (x: number, y: number) => string | null | undefined | false
type Bit = { kind: 'heart' | 'small' | 'petal'; x: number; y: number; vx: number; vy: number; life: number; seed: number }

const hill = (x: number) => Math.round(88 - 11 * Math.exp(-(((x - 116) / 46) ** 2)) + 2 * Math.sin(x * .07))
const ridge = (base: number, a: number, f: number, o: number) => (x: number) => Math.round(base - a * Math.abs(Math.sin(x * f + o)) - a * .45 * Math.abs(Math.sin(x * f * 2.7 + o * 2)))
const TREE = { x: 134, y: hill(134) }, PAIR = { x: 98, y: hill(104) - 15 }
const STARS = [[36, 5], [52, 12], [70, 4], [84, 10], [103, 6], [121, 13], [139, 4], [150, 11], [20, 10], [170, 7], [62, 19], [112, 20], [8, 4], [184, 14], [95, 15], [132, 18]]
const BIG = [[60, 7], [128, 7], [156, 17]]
/** 구름마다 x, y, 크기, 한 칸 움직이는 데 걸리는 장면 수 */
const CLOUDS = [[44, 33, .9, 9], [136, 27, 1, 6], [172, 40, .7, 13], [10, 42, .8, 11]]
const PEOPLE = { k: '#17122F', h: '#8B5A3C', H: '#C08A5C', j: '#63402B', d: '#2B2440', D: '#5B4B78', s: '#F3B798', w: '#FBEFD2', b: '#25A89E', B: '#14716F', c: '#FF9DB8', n: '#2B1F73' }
const HER = ['..kkkk...', '.khHHhk..', 'khHhhhhk.', 'khhhhhhk.', 'khhhhhhk.', 'khhhhhhk.', 'khhjhhhk.', 'khhjhjhk.', 'kwhjhjhwk', 'kwwjjjwwk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwwk', 'kcwwwwwck', 'kcccccccck', '.kkkkkkkk']
const HIM = ['....kkkk...', '...kddDdk..', '..kddddddk.', '..kddddddk.', '..kddddddk.', '..kddddddk.', '...kssssk..', '..kkbbbbkk.', '.kbbbbbbbbk', '.kbbbbbBbbk', '.kbbbbbBbBk', '.kbbbbbBbBk', '.kbbbbbBbBk', '.kkbbbbbbkk', '..knnnnnnk.', '..kkkkkkkk.']
const HEART = ['.cc.cc.', 'cwccccc', 'ccccccc', '.ccccc.', '..ccc..', '...c...'], SMALL = ['.c.c.', 'ccccc', '.ccc.', '..c..']
const PINK = { c: '#FF5C7F', w: '#FFE4E6' }

function layer(fn: Paint, h = H, w = W) {
  const { c, g } = sheet(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = fn(x, y); if (k) { g.fillStyle = k; g.fillRect(x, y, 1, 1) } }
  return { c, g }
}
/** 움직이지 않는 것은 처음에 한 번만 그려 둔다. */
function scenery() {
  const sky = layer((x, y) => blend(x, y, y / LAKE, ['#231A5C', '#3B2590', '#6A35A0', '#A8459B', '#E0608A', '#F98E6B', '#FFBE72', '#FFE3A0']), LAKE).c
  const clouds = CLOUDS.map(([, , s]) => layer((x, y) => {
    const cx = 24, cy = 14
    return y <= cy + 2 * s && [[0, 0, 15, 3], [-6, -3, 6, 4], [3, -4, 7, 5], [10, -1, 6, 3]].some(([i, j, rx, ry]) => ((x - cx - i * s) / (rx * s)) ** 2 + ((y - cy - j * s) / (ry * s)) ** 2 < 1)
      && blend(x, y, (y - cy + 8 * s) / (11 * s), ['#FFE0D0', '#FFB3B0', '#E77A9E', '#B4539C'])
  }, 20, 48).c)
  const far = ridge(60, 9, .035, .9), near = ridge(62, 6, .055, 2.4)
  const land = layer((x, y) => y >= LAKE ? blend(x, y, (y - LAKE) / 30, ['#FFC98A', '#F58A7A', '#C2559A', '#6A35A0', '#33237A'])
    : y >= near(x) ? blend(x, y, (y - near(x)) / 9, ['#4B2E95', '#6A35A0', '#93449E']) : y >= far(x) && blend(x, y, (y - far(x)) / 13, ['#8A3F9E', '#B9529A', '#E77A8F'])).c

  const front = layer((x, y) => y >= hill(x) && blend(x, y, (y - hill(x)) / 20, ['#3E7A5E', '#275A5C', '#1E3558', '#17122F']))
  const dot = (x: number, y: number, c: string) => { front.g.fillStyle = c; front.g.fillRect(x, y, 1, 1) }
  for (let x = 0; x < W; x++) { dot(x, hill(x), x % 3 ? '#6FB07A' : '#A6D88C'); if ((x * 11) % 7 < 2) dot(x, hill(x) - 1, '#6FB07A') }
  for (let i = 0; i < 60; i++) { const x = (i * 37 + 11) % W; dot(x, hill(x) + 2 + (i * 7) % 12, ['#FF9DB8', '#FFE08A', '#FBEFD2'][i % 3]) }
  for (let y = 0; y < 26; y++) { const c = TREE.x + Math.round(3 * Math.sin(y * .11)), r = y < 4 ? 4 - y / 2 : 2; for (let x = Math.round(c - r); x <= c + r; x++) dot(x, TREE.y + 1 - y, x < c ? '#6B4034' : '#3E2433') }
  for (let i = 0; i < 9; i++) { dot(TREE.x - i, TREE.y - 17 - Math.round(i * .8), '#3E2433'); dot(TREE.x + 3 + i, TREE.y - 18 - Math.round(i * .7), '#3E2433') }
  // 벚꽃은 바람에 한 칸씩 흔들리도록 따로 둔다.
  const bloom = layer((x, y) => {
    let v = -1
    for (const [i, j, rx, ry] of [[-14, -27, 10, 7], [-3, -34, 13, 9], [12, -31, 12, 8], [20, -24, 8, 6], [4, -25, 13, 6]]) {
      const u = (x - TREE.x - i) / rx, q = (y - TREE.y - j) / ry
      if (u * u + q * q <= 1 + .1 * Math.sin(x * 1.7) * Math.cos(y * 1.9)) v = Math.max(v, .5 - q * .42 - u * .18)
    }
    return v >= 0 && blend(x, y, v, ['#8E3F86', '#C95A98', '#F487AE', '#FFB7C9', '#FFE4E6'])
  }).c
  return { sky, clouds, land, front: front.c, bloom }
}

export default function Sunset() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const poke = useRef<() => void>(() => {})

  useEffect(() => {
    const el = canvas.current!, g = el.getContext('2d')!, art = scenery()
    const her = sprite(HER, PEOPLE), him = sprite(HIM, PEOPLE), bit = { heart: sprite(HEART, PINK), small: sprite(SMALL, PINK) }
    const still = matchMedia('(prefers-reduced-motion:reduce)')
    let t = 0, wind = 0, close = 0, turn = 0, star = 0, hearts = 0, bits: Bit[] = []
    const dot = (x: number, y: number, c: string, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }
    const petal = (gust: boolean): Bit => ({ kind: 'petal', x: TREE.x - 22 + Math.random() * 46, y: TREE.y - 34 + Math.random() * 16, vx: -.25 - Math.random() * (gust ? 1.4 : .3), vy: .22 + Math.random() * .3, life: 130, seed: Math.random() * 9 })

    const heart = (i: number): Bit => ({ kind: i % 3 ? 'small' : 'heart', x: PAIR.x + 4 + Math.random() * 5, y: PAIR.y - 9, vx: (Math.random() - .5) * 2.2, vy: -.9 - Math.random() * .8, life: 26 + Math.floor(Math.random() * 20), seed: Math.random() * 6 })

    /** 숨을 들이쉬면 어깨 위가 한 칸 올라간다. */
    const breathe = (s: HTMLCanvasElement, x: number, y: number, phase: number) => {
      const up = Math.sin(t * .15 + phase) > .1 ? 1 : 0
      g.drawImage(s, 0, 12, s.width, 4, x, y + 12, s.width, 4)
      g.drawImage(s, 0, 0, s.width, 12 + up, x, y - up, s.width, 12 + up)
    }
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.translate(-Math.max(0, Math.min(W - el.width, Math.round(104 - el.width / 2))), 0)
      g.drawImage(art.sky, 0, 0)
      STARS.forEach(([x, y], i) => { const k = (t + i * 17) % 44; if (k > 7) dot(x, y, k > 30 && k < 36 ? '#FFFFFF' : i % 3 ? '#FBEFD2' : '#C9A7F0') })
      BIG.forEach(([x, y], i) => { const n = [0, 1, 2, 2, 1, 0][Math.floor((t / 4 + i * 2) % 6)]; dot(x - n, y, '#FFE08A', n * 2 + 1); dot(x, y - n, '#FFE08A', 1, n * 2 + 1); dot(x, y, '#FFFFFF') })
      if (star > 0) for (let i = 0; i < 12; i++) if (mix(i, star, 1 - i / 13)) dot(150 - (14 - star) * 7 + i, 4 + (14 - star) * 2.2 - i * .32, i < 3 ? '#FFFFFF' : '#FFE08A')
      // 해: 둘레의 빛이 커졌다 작아지고 햇살이 번갈아 뻗는다.
      const pulse = 1.8 * Math.sin(t * .12)
      for (let y = 14; y < LAKE; y++) for (let x = SUN.x - 36; x <= SUN.x + 36; x++) {
        const dx = x - SUN.x, dy = y - SUN.y, d = Math.hypot(dx, dy)
        if (d <= 17) dot(x, y, blend(x, y, (dy + 17 + pulse) / 32, ['#FFFBE0', '#FFE58A', '#FFB45E', '#FF7F62']))
        else if (mix(x, y, (27 + pulse - d) / 13) || (d < 34 + pulse && Math.cos(Math.atan2(dy, dx) * 14 + Math.floor(t / 7) * 1.57) > .82 && mix(x, y, (38 + pulse - d) / 22))) dot(x, y, '#FFE3A0')
      }
      CLOUDS.forEach(([x, y, , slow], i) => { const at = (x + 24 + Math.floor(t / slow)) % (W + 48); g.drawImage(art.clouds[i], at - 48, y - 14) })
      g.drawImage(art.land, 0, 0)
      for (let r = 0; r < 26; r++) {
        const y = LAKE + r, half = 15 - r * .25 + 3 * Math.sin(r * 1.9 + t * .18)
        if (r % 2 === 0) { for (let x = Math.round(SUN.x - half); x < SUN.x + half; x++) if (mix(x, y, 1.1 - r / 34)) dot(x - Math.round(2 * Math.sin(r + t * .14)), y, '#FFF0B0') }
        else if (r % 5 === 2 || r % 5 === 4) for (let x = 0; x < W; x++) if ((x * 7 + r * 13 + Math.floor(t / 5) * 7) % 31 < 4) dot(x, y, '#FFD9A8')
      }
      g.drawImage(art.front, 0, 0)
      const sway = Math.round(Math.sin(t * .07) * .7 + wind * Math.sin(t * .6))
      g.drawImage(art.bloom, sway, 0)
      breathe(him, PAIR.x + 8, PAIR.y, .9)
      breathe(her, PAIR.x + (close > 0 ? 1 : 0), PAIR.y, 0)
      // 둘 사이의 하트는 콩닥콩닥 뛴다.
      const beat = t % 14 < 3 || (t % 14 > 5 && t % 14 < 8), hy = PAIR.y - 10 + Math.round(Math.sin(t * .1))
      if (beat) g.drawImage(bit.heart, PAIR.x + 5, hy); else g.drawImage(bit.small, PAIR.x + 6, hy + 1)
      for (const b of bits) b.kind === 'petal' ? (dot(b.x, b.y, '#FFB7C9'), dot(b.x + (Math.floor(b.life / 5 + b.seed) % 2 ? 1 : 0), b.y + (Math.floor(b.life / 5 + b.seed) % 2 ? 0 : 1), '#FFE4E6')) : g.drawImage(bit[b.kind], Math.round(b.x), Math.round(b.y))
    }
    function step() {
      for (const b of bits) {
        b.life--
        if (still.matches) { if (b.kind === 'petal') b.life -= 4; continue }
        b.x += b.vx * (b.kind === 'petal' ? 1 + wind : 1) + (b.kind === 'petal' ? .35 : .5) * Math.sin(b.life * .25 + b.seed); b.y += b.vy
      }
      bits = bits.filter(b => b.life > 0 && b.y < H)
      // 하트는 뭉치지 않게 하나씩 뿅뿅 나온다.
      if (hearts > 0 && hearts-- % 2 === 0) bits.push(heart(hearts))
      if (close > 0) close--
      if (star > 0) star--
      if (still.matches) return
      t++; wind = wind < .02 ? 0 : wind * .96
      if (t % 24 === 0) bits.push(petal(false))
    }
    /** 누르면 하트가 솟고 꽃잎이 흩날린다. 세 번째마다 별똥별도 떨어진다. */
    poke.current = () => {
      const gust = turn % 3 === 1; turn++
      bits.push(heart(0)); hearts = Math.min(50, hearts + (gust ? 12 : 24))
      for (let i = 0; i < (gust ? 34 : 14); i++) bits.push(petal(true))
      bits = bits.slice(-110); wind = gust ? 1.6 : .9; close = 26
      if (turn % 3 === 0) star = 14
      draw()
    }
    return play(el, draw, step)
  }, [])

  return <div className="sunset"><canvas ref={canvas} aria-hidden="true" /><button aria-label="노을 그림 톡 건드리기" onClick={() => poke.current()} /></div>
}
