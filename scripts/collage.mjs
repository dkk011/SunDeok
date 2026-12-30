// 색종이 테마의 종이 질감, 찢긴 가장자리, 오려 붙인 그림을 src/collage에 만든다. 실행: npm run collage
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
const out = 'src/collage'
mkdirSync(out, { recursive: true })

/* 무늬. 가로세로 P칸마다 이어지는 잡음이라 타일로 깔아도 이음매가 없다. */
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const ease = t => t * t * (3 - 2 * t), mod = (a, n) => ((a % n) + n) % n
function noise(x, y, s, P = 1 << 20) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), h = (a, b) => hash(mod(a, P), mod(b, P), s)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}
const fbm = (x, y, s, P, n = 4) => { let a = 0, k = .5, w = 0; for (let i = 0; i < n; i++) { a += k * noise(x, y, s + i, P); w += k; k *= .5; x *= 2; y *= 2; P *= 2 } return a / w }

/** 종이 밝기 512x512. 고운 알갱이, 섬유, 옅은 얼룩, 구김을 겹친다. 1이 원래 색 */
const T = 512, paper = new Float32Array(T * T)
for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
  const crease = 1 - Math.abs(2 * fbm(x / 128, y / 128, 40, 4, 3) - 1), fold = Math.max(0, crease - .93) / .07
  paper[y * T + x] = 1 + .055 * (hash(x, y, 1) - .5) + .07 * (noise(x / 3, y / 3, 2, 171) - .5) + .045 * (fbm(x / 64, y / 64, 7, 8) - .5) - .018 * fold
}
for (let i = 0; i < 900; i++) { // 섬유
  let x = hash(i, 1, 90) * T, y = hash(i, 2, 90) * T, a = hash(i, 3, 90) * 6.28; const n = 8 + hash(i, 4, 90) * 22, d = hash(i, 5, 90) > .4 ? .035 : -.045
  for (let k = 0; k < n; k++) { paper[mod(Math.round(y), T) * T + mod(Math.round(x), T)] += d; a += (hash(i, k, 91) - .5) * .5; x += Math.cos(a); y += Math.sin(a) }
}
const lum = (x, y) => paper[mod(Math.round(y), T) * T + mod(Math.round(x), T)]
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))

/* 도형: 안쪽이 양수인 거리 */
const ball = (cx, cy, rx, ry = rx) => (x, y) => (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry)
const poly = (...p) => (x, y) => {
  let d = 1e9, inside = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j], [bx, by] = p[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)))
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)))
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside
  }
  return inside ? d : -d
}
const any = (...f) => (x, y) => Math.max(...f.map(g => g(x, y)))
const both = (...f) => (x, y) => Math.min(...f.map(g => g(x, y)))
const cut = (f, g) => (x, y) => Math.min(f(x, y), -g(x, y))
const turn = (f, cx, cy, deg) => { const a = -deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return (x, y) => f(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) }
const box = (x, y, w, h) => poly([x, y], [x + w, y], [x + w, y + h], [x, y + h])
const heart = (cx, cy, r) => any(ball(cx - r * .48, cy - r * .3, r * .56), ball(cx + r * .48, cy - r * .3, r * .56), poly([cx - r * .97, cy - r * .12], [cx - r * .5, cy - r * .5], [cx, cy - r * .48], [cx + r * .5, cy - r * .5], [cx + r * .97, cy - r * .12], [cx, cy + r]))

/** 도화지. 조각을 붙일 때마다 아래에 그림자가 지고, 찢긴 자리에 하얀 속지가 드러난다. */
function sheet(w, h) {
  const px = new Float32Array(w * h * 4); let base
  const blend = (i, c, a) => { const A = px[i + 3], o = a + A * (1 - a); if (o <= 0) return; for (let k = 0; k < 3; k++) px[i + k] = (c[k] * a + px[i + k] * A * (1 - a)) / o; px[i + 3] = o }
  const api = {
    /** rough: 가장자리가 거친 정도, rim: 드러나는 속지 너비, lift: 그림자 크기, on: 바로 앞에 붙인 조각 위에만 덧붙인다 */
    stick(f, color, { seed = 1, rough = 3, rim = 3, lift = 5, dark = .3, crease = .5, on = false } = {}) {
      const c = rgb(color), edge = (x, y) => f(x, y) + rough * 2 * (fbm(x / 22, y / 22, seed, 1 << 20, 3) - .5) + rough * .4 * (noise(x / 3, y / 3, seed + 9) - .5)
      const map = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) map[y * w + x] = edge(x, y)
      if (lift) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const sx = x - Math.round(lift * .35), sy = y - Math.round(lift * .7), d = sx < 0 || sy < 0 ? -99 : map[sy * w + sx]
        if (d > -lift && (!on || base[y * w + x])) blend((y * w + x) * 4, [30, 26, 24], dark * Math.min(1, (d + lift) / (lift * 1.6)))
      }
      const inside = on ? base : new Uint8Array(w * h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const d = map[y * w + x]; if (d < -.5 || (on && !base[y * w + x])) continue
        const i = (y * w + x) * 4, tx = x + seed * 53, ty = y + seed * 97, inner = d - rim * (.35 + 1.3 * fbm(x / 9, y / 9, seed + 20, 1 << 20, 2)), g = lum(tx, ty)
        const wave = 1 + crease * .16 * (fbm(x / 70, y / 70, seed + 30, 1 << 20, 3) - .5), core = Math.max(0, Math.min(1, inner + .5))
        if (!on && core > .5) inside[y * w + x] = 1
        blend(i, [0, 1, 2].map(k => Math.min(255, (c[k] * core * wave + [250, 246, 238][k] * (1 - core)) * g)), Math.min(1, d + .5))
      }
      base = inside
      return api
    },
    /** 크레용으로 그은 선 */
    crayon(x0, y0, x1, y1, r, color = '#2E2E33', seed = 3) {
      const c = rgb(color), len = Math.hypot(x1 - x0, y1 - y0)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (len * len))), d = r - Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) + 1.6 * (noise(x / 3, y / 3, seed) - .5)
        if (d > 0 && noise(x / 1.7, y / 1.7, seed + 4) > .2) blend((y * w + x) * 4, c, Math.min(1, d) * .92)
      }
      return api
    },
    raw() { const b = Buffer.alloc(w * h * 4); for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) b[i + k] = Math.max(0, Math.min(255, px[i + k])); b[i + 3] = Math.round(Math.min(1, px[i + 3]) * 255) } return sharp(b, { raw: { width: w, height: h, channels: 4 } }) },
    save: (name, quality = 74) => api.raw().webp({ quality, alphaQuality: 90, effort: 6 }).toFile(`${out}/${name}.webp`),
  }
  return api
}

/* 바탕에 곱하기로 깔 질감 */
await sharp(Buffer.from(Uint8Array.from(paper, v => Math.max(0, Math.min(255, 243 * v)))), { raw: { width: T, height: T, channels: 1 } }).webp({ quality: 60 }).toFile(`${out}/paper.webp`)

/* 찢긴 종이 카드 가면. 아홉 칸으로 늘려 쓰도록 변의 가운데가 이어진다. 두 장을 겹쳐 하얀 속지를 보인다. */
for (const [name, seed] of [['torn-a', 11], ['torn-b', 47]]) {
  const n = 216, c = 48, mid = n - c * 2, b = Buffer.alloc(n * n * 4, 255)
  const bump = (t, side) => 9 * (fbm(t / mid * 5, side * 7.3, seed, 5, 3) - .5) + 3 * (noise(t / mid * 40, side * 3.1, seed + 5, 40) - .5)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x - 8 - bump(y, 1), n - 9 - x - bump(y, 2), y - 8 - bump(x, 3), n - 9 - y - bump(x, 4)), r = 12, qx = Math.min(x - 8, n - 9 - x), qy = Math.min(y - 8, n - 9 - y)
    const round = qx < r && qy < r ? r - Math.hypot(r - qx, r - qy) : 99
    b[(y * n + x) * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, Math.min(d, round) + .5)))
  }
  await sharp(b, { raw: { width: n, height: n, channels: 4 } }).png({ palette: true, colours: 16 }).toFile(`${out}/${name}.png`)
}
/* 가로로 이어지는 찢긴 띠: 홈 머리글과 안쪽 화면 제목의 아랫단, 바닥글의 윗단 */
for (const [name, color, up] of [['edge-top', '#F6F2EA', false], ['edge-bar', '#EED9BC', false], ['edge-foot', '#C79E72', true]]) {
  const w = 840, h = 44, b = Buffer.alloc(w * h * 4), c = rgb(color)
  for (let x = 0; x < w; x++) {
    const e = 17 + 15 * (fbm(x / w * 14, 1, 61 + up, 14, 4) - .5) + 3 * (noise(x / w * 280, 2, 66, 280) - .5), core = e - 3 - 4 * noise(x / w * 90, 5, 67, 90)
    for (let y = 0; y < h; y++) {
      const t = up ? h - 1 - y : y, base = up ? h - 1 - e : e, d = up ? y - (h - 1 - (h - 14)) + (e - 17) : e + 8 - y, i = (y * w + x) * 4, g = lum(x * T / w * 2, y) * .953 // 바탕 종이와 같은 밝기
      const inside = up ? y - (30 - e) : e + 6 - y, rim = up ? y - (34 - core) : core + 4 - y
      if (inside > 0) { const k = Math.max(0, Math.min(1, rim)); for (let q = 0; q < 3; q++) b[i + q] = Math.min(255, (c[q] * k + [252, 249, 243][q] * (1 - k)) * g); b[i + 3] = Math.round(255 * Math.min(1, inside)) }
      else if (inside > -9) { b[i] = 30; b[i + 1] = 26; b[i + 2] = 24; b[i + 3] = Math.round(70 * (1 + inside / 9)) }
    }
  }
  await sharp(b, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 80 }).toFile(`${out}/${name}.webp`)
}
/* 마스킹테이프 */
{
  const s = sheet(132, 56), f = turn(box(10, 12, 112, 32), 66, 28, -3); s.stick(f, '#DDBB8A', { seed: 5, rough: 1.2, rim: 0, lift: 2, dark: .16 })
  await s.raw().ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, 215]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).webp({ quality: 80 }).toFile(`${out}/tape.webp`)
}

/* 홈 배경: 색종이 언덕 */
{
  const w = 1120, h = 1120, s = sheet(w, h)
  const hill = (y, a, f, o) => (x, yy) => yy - (y + a * Math.sin(x * f + o))
  s.stick(() => 99, '#EDE3D3', { seed: 2, lift: 0 })
  s.stick(poly([-60, -60], [560, -60], [470, 70], [330, 210], [170, 300], [-60, 390]), '#E5A93A', { seed: 3, rough: 9, rim: 9, lift: 14 })
  s.stick(both((x, y) => 300 - y + x * .12, poly([-60, 330], [160, 330], [300, 420], [380, 560], [-60, 640])), '#CFC3B0', { seed: 4, rough: 8, rim: 7, lift: 12 })
  s.stick(ball(1080, 560, 330, 300), '#4C82BA', { seed: 5, rough: 9, rim: 9, lift: 14 })
  s.stick(ball(930, 860, 420, 260), '#8FB0C9', { seed: 6, rough: 9, rim: 8, lift: 14 })
  s.stick(hill(690, 34, .006, 1), '#D9C7A6', { seed: 7, rough: 9, rim: 8, lift: 16 })
  await s.save('back', 70)
}
/** 종이 친구: 둥근 몸을 두 겹으로 찢어 붙인다. */
async function friend(name, w, tall, h, color, shade, light, body, extra) { // tall: 홈 카드 뒤에서 끝나는 전체 키, h: 얼굴 비율의 기준
  const s = sheet(w, tall); s.stick(body, color, { seed: name.length + 21, rough: 8, rim: 8, lift: 14, crease: 1 })
  s.stick((x, y) => y - h * .56 - 26 * Math.sin(x * .013 + 1), shade, { seed: name.length + 33, rough: 8, rim: 6, lift: 8, dark: .2, on: true })
  s.stick((x, y) => h * .2 - y + x * .16, light, { seed: name.length + 41, rough: 8, rim: 6, lift: 7, dark: .18, on: true })
  extra?.(s); await s.save(name, 72)
}
await friend('cat', 560, 930, 760, '#5F9E8C', '#528F7E', '#74B09E', any(ball(280, 310, 226, 214), poly([58, 310], [502, 310], [548, 1160], [12, 1160]), poly([72, 250], [92, 34], [250, 140]), poly([488, 250], [468, 34], [310, 140])), s => {
  s.stick(poly([106, 186], [116, 86], [188, 134]), '#F0B7A4', { seed: 61, rough: 4, rim: 3, lift: 4, dark: .2 }).stick(poly([454, 186], [444, 86], [372, 134]), '#F0B7A4', { seed: 62, rough: 4, rim: 3, lift: 4, dark: .2 })
  for (const [x, a] of [[70, -1], [490, 1]]) s.crayon(x, 392, x + a * 52, 380, 4).crayon(x, 414, x + a * 50, 422, 4)
})
await friend('bear', 460, 840, 660, '#E28467', '#D67558', '#EB9579', any(ball(230, 250, 186, 196), poly([46, 260], [414, 260], [452, 1040], [8, 1040]), ball(110, 92, 52, 60), ball(350, 92, 52, 60)), s => {
  s.stick(ball(110, 100, 26, 32), '#F4B9A0', { seed: 71, rough: 3, rim: 2, lift: 4, dark: .2 }).stick(ball(350, 100, 26, 32), '#F4B9A0', { seed: 72, rough: 3, rim: 2, lift: 4, dark: .2 })
})
await sheet(70, 56).stick(ball(35, 27, 26, 20), '#F0A493', { seed: 86, rough: 3, rim: 0, lift: 0 }).save('cheek', 80)
/* 얼굴 조각과 흩날리는 조각 */
await sheet(150, 160).stick(ball(75, 78, 62, 68), '#F4EDE0', { seed: 80, rough: 4, rim: 3, lift: 8 }).save('eye', 82)
await sheet(80, 84).stick(ball(40, 41, 31, 34), '#2E2E33', { seed: 81, rough: 3, rim: 0, lift: 0 }).stick(ball(50, 29, 7), '#F4EDE0', { seed: 82, rough: 1, rim: 0, lift: 0 }).save('pupil', 82)
await sheet(150, 100).stick(both(ball(75, 14, 62, 74), (x, y) => y - 14 - x * .02), '#2E2E33', { seed: 83, rough: 3, rim: 0, lift: 0 }).stick(both(ball(75, 14, 58, 70), ball(80, 88, 36, 28)), '#E2705F', { seed: 84, rough: 2, rim: 0, lift: 0 }).save('mouth', 82)
await sheet(120, 116).stick(heart(60, 54, 46), '#D9503F', { seed: 85, rough: 1.8, rim: 4, lift: 7 }).save('heart', 82)
await sheet(200, 180).crayon(34, 122, 66, 40, 9).crayon(88, 136, 158, 72, 9).crayon(104, 164, 182, 146, 8).save('rays', 80)
for (const [i, c] of ['#E5A93A', '#4C82BA', '#7FA08C'].entries()) await sheet(52, 52).stick(poly([8, 14 + i * 3], [30, 7], [45, 24], [34, 44], [12, 38]), c, { seed: 90 + i, rough: 4, rim: 3, lift: 3 }).save(`scrap-${i + 1}`, 80)

/* 기능 아이콘 열두 개를 한 장에: 가로 4 세로 3, 한 칸 144 */
{
  const K = '#2E2E33', B = '#4C82BA', Y = '#E5A93A', G = '#566B47', C = '#E28467', W = '#F6F0E4', R = '#D9503F', S2 = '#CFC3B0', L = '#A9C3DD', o = (seed, more) => ({ seed, rough: 2.4, rim: 2.4, lift: 5, ...more })
  const icons = [
    s => { s.stick(turn(box(24, 30, 96, 92), 72, 76, -4), W, o(1)).stick(turn(box(24, 26, 96, 26), 72, 76, -4), K, o(2, { rim: 1, lift: 2 })); for (let i = 0; i < 6; i++) s.stick(box(37 + i % 3 * 25, 66 + Math.floor(i / 3) * 24, 15, 13), i === 4 ? R : [L, S2, Y][i % 3], o(3 + i, { rim: 0, lift: 2, rough: 1.4 })); s.crayon(46, 16, 45, 36, 4).crayon(96, 13, 97, 33, 4) },
    s => { s.stick(turn(box(18, 32, 108, 84), 72, 74, 2), B, o(11)).stick(poly([22, 36], [70, 28], [70, 106], [22, 108]), W, o(12)).stick(poly([74, 28], [122, 36], [122, 108], [74, 106]), W, o(13)).crayon(32, 54, 60, 50, 2.6).crayon(32, 70, 60, 66, 2.6).crayon(84, 52, 112, 56, 2.6).stick(poly([96, 24], [112, 26], [112, 78], [104, 68], [96, 78]), R, o(14, { rim: 1, lift: 3 })) },
    s => { s.stick(turn(box(28, 24, 88, 102), 72, 75, 3), Y, o(21)).stick(turn(box(36, 36, 72, 82), 72, 75, 3), W, o(22, { lift: 3 })).stick(box(52, 14, 40, 22), K, o(23, { rim: 0 })); for (let i = 0; i < 3; i++) s.crayon(46, 58 + i * 20, 52, 64 + i * 20, 3, G, 24 + i).crayon(52, 64 + i * 20, 61, 51 + i * 20, 3, G, 24 + i).crayon(70, 60 + i * 20, 96, 61 + i * 20, 2.6) },
    s => { s.stick(turn(box(34, 18, 88, 76), 78, 56, 9), Y, o(31)).stick(turn(box(20, 34, 94, 88), 67, 78, -5), W, o(32)).stick(turn(box(30, 44, 74, 56), 67, 78, -5), L, o(33, { rim: 0, lift: 1 })).stick(turn(both(poly([30, 100], [56, 62], [74, 84], [86, 72], [106, 100]), box(30, 44, 74, 55)), 67, 78, -5), G, o(34, { rim: 1, lift: 2 })).stick(ball(88, 58, 9), Y, o(35, { rim: 0, lift: 1 })) },
    s => { s.stick(poly([16, 38], [50, 26], [50, 108], [16, 120]), L, o(41)).stick(poly([50, 26], [92, 40], [92, 122], [50, 108]), W, o(42)).stick(poly([92, 40], [128, 28], [128, 110], [92, 122]), '#A9BE9B', o(43)).crayon(28, 98, 44, 84, 2.6, K, 44).crayon(56, 78, 72, 82, 2.6, K, 45).stick(any(ball(98, 52, 19), poly([82, 60], [114, 60], [98, 92])), R, o(46)).stick(ball(98, 52, 7), W, o(47, { rim: 0, lift: 0 })) },
    s => { s.stick(ball(72, 74, 52), B, o(51)).stick(both(ball(72, 74, 48), any(ball(54, 56, 25, 19), ball(66, 80, 14, 22))), '#8DAA7C', o(52, { lift: 3 })).stick(both(ball(72, 74, 48), ball(104, 84, 18, 25)), '#8DAA7C', o(53, { lift: 3 })) },
    s => { s.stick(box(18, 58, 108, 64), K, o(61, { rim: 2 })).stick(turn(box(18, 28, 108, 26), 18, 54, -7), W, o(62)); for (let i = 0; i < 4; i++) s.stick(turn(both(poly([26 + i * 28, 28], [40 + i * 28, 28], [30 + i * 28, 54], [16 + i * 28, 54]), box(20, 28, 104, 26)), 18, 54, -7), K, o(63 + i, { rim: 0, lift: 0 })); s.stick(poly([60, 74], [92, 90], [60, 107]), Y, o(68)) },
    s => { s.stick(ball(72, 78, 50), W, o(71)).stick(ball(72, 78, 32), L, o(72, { lift: 2 })).stick(any(box(20, 56, 9, 70), box(12, 24, 6, 36), box(21, 24, 6, 36), box(30, 24, 6, 36), box(12, 50, 24, 13)), K, o(73, { rim: 0 })).stick(any(box(114, 60, 10, 66), ball(119, 44, 10, 25)), K, o(74, { rim: 0 })) },
    s => { s.stick(turn(box(26, 26, 92, 92), 72, 72, -3), '#A9BE9B', o(81)).stick(turn(box(37, 37, 70, 70), 72, 72, -3), W, o(82, { lift: 3 })).crayon(48, 74, 66, 92, 7, C, 83).crayon(66, 92, 104, 42, 7, C, 84) },
    s => { s.stick(turn(box(40, 16, 62, 52), 72, 42, 7), '#A9BE9B', o(91)).stick(box(18, 44, 106, 76), '#A8713F', o(92)).stick(poly([18, 44], [124, 44], [124, 68], [18, 74]), '#BD8552', o(93, { lift: 3 })).stick(box(94, 72, 36, 26), Y, o(94)).stick(ball(107, 85, 5), K, o(95, { rim: 0, lift: 0 })) },
    s => { s.stick(box(26, 74, 92, 48), W, o(101)).stick(any(box(26, 66, 92, 20), ball(40, 88, 9, 12), ball(66, 88, 9, 15), ball(92, 88, 9, 11)), C, o(102, { lift: 3 })).stick(box(66, 38, 12, 30), L, o(103)).stick(any(ball(72, 28, 8, 11)), Y, o(104)).crayon(40, 108, 104, 107, 3, Y, 105) },
    s => { s.stick(turn(box(26, 24, 88, 98), 70, 74, -3), Y, o(111)).stick(poly([92, 122], [114, 98], [114, 122]), '#C98F2C', o(112, { rim: 1, lift: 1 })).crayon(42, 52, 92, 49, 3).crayon(42, 70, 88, 67, 3).crayon(43, 88, 74, 86, 3).stick(turn(any(box(96, 20, 14, 66), poly([96, 86], [110, 86], [103, 104])), 103, 60, 32), C, o(113)) },
  ]
  const parts = await Promise.all(icons.map(async (draw, i) => { const s = sheet(144, 144); draw(s); return { input: await s.raw().png().toBuffer(), left: i % 4 * 144, top: Math.floor(i / 4) * 144 } }))
  await sharp({ create: { width: 576, height: 432, channels: 4, background: '#0000' } }).composite(parts).webp({ quality: 78, alphaQuality: 90, effort: 6 }).toFile(`${out}/icons.webp`)
}
