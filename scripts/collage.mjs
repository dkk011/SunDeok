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
    /** 점들을 부드럽게 잇는 크레용 선 */
    curve(pts, r, color = '#2E2E33', seed = 3) {
      const c = rgb(color), P = []
      for (let i = 0; i < pts.length - 1; i++) { const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]]; for (let t = 0; t < 1; t += .1) P.push([0, 1].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))) }
      P.push(pts.at(-1))
      const xs = P.map(q => q[0]), ys = P.map(q => q[1])
      for (let y = Math.max(0, Math.floor(Math.min(...ys) - r - 2)); y < Math.min(h, Math.max(...ys) + r + 2); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) - r - 2)); x < Math.min(w, Math.max(...xs) + r + 2); x++) {
        let m = 1e9
        for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); m = Math.min(m, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))) }
        const d = r - m + .9 * (noise(x / 3, y / 3, seed) - .5)
        if (d > 0) blend((y * w + x) * 4, c, Math.min(1, d) * .95)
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
/* 종이 인형 두 사람. 몸과 머리는 한 장, 표정은 따로 그려 얼굴 위에 겹친다. */
const SKIN = '#F6D3B8', SHADE = '#E9B799', PW = 520, PH = 940
const flat = (seed, more) => ({ seed, rough: 1.6, rim: 0, lift: 0, crease: .3, ...more })
/** 뿌리(x0,y0)에서 끝(x1,y1)으로 휘어지며 모이는 앞머리 한 가닥 */
const tuft = (x0, y0, x1, y1, w, bend) => (x, y) => { let m = -99; for (let i = 0; i <= 14; i++) { const t = i / 14, cx = x0 + (x1 - x0) * t + bend * Math.sin(t * Math.PI), cy = y0 + (y1 - y0) * t; m = Math.max(m, w * (1 - t ** 2.4 * .82) - Math.hypot(x - cx, y - cy)) } return m }
/** 점들을 부드럽게 이어 오린 모양 */
const blob = (...p) => poly(...p.flatMap((_, i) => { const [a, b, c, d] = [-1, 0, 1, 2].map(k => p[mod(i + k, p.length)]); return [0, .2, .4, .6, .8].map(t => [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))) }))
/** 어깨부터 밑단까지 한 선으로 이어지는 윗옷. 오른쪽 절반의 점만 받아 양쪽으로 오린다. */
const top = (...half) => blob(...half.map(([x, y]) => [260 + x, y]), ...half.toReversed().map(([x, y]) => [260 - x, y]))
{ // 왼쪽: 까만 머리, 갸름하고 턱이 살짝 긴 얼굴
  const s = sheet(PW, PH), HAIR = '#26262C'
  s.stick(top([40, 494], [92, 504], [150, 522], [196, 552], [220, 600], [227, 670], [228, 770], [228, 870], [228, 960], [226, 966]), '#33343C', { seed: 201, rough: 5, rim: 5, lift: 12 })
  s.stick(ball(260, 202, 130, 130), HAIR, { seed: 202, rough: 2, rim: 3, lift: 9 })
  for (const [i, d] of [-1, 1].entries()) s.curve([[260 + d * 158, 640], [260 + d * 164, 720], [260 + d * 162, 860]], 2.6, '#4A4B56', 220 + i) // 팔과 몸통을 나누는 주름
  s.stick(ball(260, 505, 78, 32), '#F8F3E8', { seed: 203, rough: 2, rim: 2, lift: 4 })
  s.stick(any(box(214, 420, 92, 74), ball(260, 494, 60, 18)), SHADE, { seed: 204, rough: 2, rim: 0, lift: 3 })
  s.stick(any(ball(140, 304, 21, 33), ball(380, 304, 21, 33)), SHADE, { seed: 205, rough: 2, rim: 2, lift: 4 })
  s.stick(any(ball(260, 262, 116, 128), ball(260, 410, 49, 51), poly([144, 262], [376, 262], [368, 334], [350, 384], [318, 428], [290, 453], [230, 453], [202, 428], [170, 384], [152, 334])), SKIN, { seed: 206, rough: 2.2, rim: 3, lift: 7 })
  // 머리는 두상에 붙여 한 장으로 오린다. 앞머리는 이마를 덮고 구레나룻은 얼굴선을 따라 귀 앞까지 내려온다.
  const burn = d => poly(...[[141, 196], [92, 190], [95, 262], [106, 304], [113, 310], [122, 284], [131, 258], [137, 236]].map(([x, y]) => [260 + d * x, y]))
  s.stick(any(both(ball(260, 203, 141, 143), (x, y) => 240 - y), burn(-1), burn(1), tuft(166, 200, 155, 262, 29, -4), tuft(200, 200, 185, 270, 30, -6), tuft(236, 200, 220, 274, 30, -8), tuft(272, 200, 257, 274, 30, -8), tuft(308, 200, 294, 270, 30, -6), tuft(341, 200, 331, 264, 29, -4), tuft(357, 200, 359, 250, 25, 0)), HAIR, { seed: 207, rough: 1.8, rim: 2.6, lift: 6 })
  for (const [i, c] of [[[216, 82], [174, 126], [154, 204]], [[256, 74], [214, 134], [198, 222]], [[298, 78], [260, 138], [243, 226]], [[338, 94], [306, 150], [292, 222]], [[370, 126], [350, 172], [338, 218]]].entries()) s.curve(c, 2.8, '#4B4C57', 210 + i)
  await s.save('him', 74)
}
{ // 오른쪽: 짙은 갈색 긴 머리에 앞머리, 동그란 얼굴
  const s = sheet(PW, PH), HAIR = '#573D32', DARK = '#3F2B23'
  // 목 뒤로 보이는 머리
  s.stick(blob([260, 130], [380, 200], [400, 360], [390, 470], [340, 510], [180, 510], [130, 470], [120, 360], [140, 200]), DARK, { seed: 301, rough: 2, rim: 0, lift: 0 })
  // 옷, 목둘레, 목 순서로 붙인다. 목이 목둘레 안에 꽉 차서 몸과 옷 사이가 뜨지 않는다.
  s.stick(top([40, 486], [78, 496], [114, 516], [140, 550], [152, 606], [155, 680], [156, 780], [156, 870], [156, 960], [154, 966]), '#E28467', { seed: 302, rough: 3, rim: 3, lift: 8 })
  s.stick(ball(260, 482, 68, 30), '#CF6C52', { seed: 303, rough: 1.4, rim: 0, lift: 3, dark: .2 })
  s.stick(any(box(222, 400, 76, 72), ball(260, 472, 52, 19)), SHADE, { seed: 305, rough: 1.4, rim: 0, lift: 2, dark: .2 })
  s.stick(ball(260, 306, 142, 136), SKIN, { seed: 304, rough: 2.2, rim: 0, lift: 6 })
  // 머리 전체를 한 장으로 오린다: 바깥 윤곽에서 얼굴과 목 자리를 도려내고, 앞머리에 길고 뾰족한 틈 두 개를 낸다.
  // 정수리에서 얼굴 중간까지는 곧게 내려오고, 거기서부터 가슴 길이 끝까지 S자로 굽이친다. 아래로 갈수록 컬이 커진다.
  const outline = blob([262, 76], [334, 94], [392, 144], [424, 218], [432, 290], [430, 340], [391, 366], [340, 350], [180, 350], [129, 366], [90, 340], [88, 290], [98, 218], [130, 144], [188, 94])
  // 컬 한 가닥. d: 왼쪽 -1 오른쪽 1, flick: 끝이 말리는 방향과 크기
  const swing = (d, cx, end, flick, y) => { const k = Math.max(0, Math.min(1, (y - 316) / 190)), t = Math.max(0, (y - end + 60) / 60); return 260 + d * (cx + (7 + 17 * k) * Math.min(1, Math.max(0, y - 316) / 30) * Math.sin((y - 316) / 25) + flick * t * t) }
  const curl = (d, cx, half, end, flick) => (x, y) => { const t = Math.max(0, Math.min(1, (y - end + 70) / 70)); return Math.min(half * (1 - t ** 1.7 * .94) - Math.abs(x - swing(d, cx, end, flick, y)), y - 300, end - y) }
  const CURLS = [[152, 22, 632, 17], [130, 24, 652, 4], [109, 20, 634, -18]], tails = [-1, 1].flatMap(d => CURLS.map(([cx, half, end, flick]) => curl(d, cx, half, end + d * 3, flick)))
  const face = blob([140, 336], [146, 304], [168, 282], [206, 272], [260, 269], [314, 272], [352, 282], [374, 304], [380, 336], [374, 376], [356, 408], [334, 430], [344, 456], [340, 500], [260, 520], [180, 500], [176, 456], [188, 432], [166, 408], [146, 376])
  const gap = (x, w, top, lean) => blob([x - w, 290], [x - w * .8 + lean * .3, 252], [x - w * .3 + lean * .8, 206], [x + lean, top], [x + w * .5 + lean * .8, 206], [x + w * .9 + lean * .3, 252], [x + w, 290])
  s.stick(cut(cut(cut(any(outline, ...tails), face), gap(288, 12, 174, 5)), gap(334, 9, 180, -9)), HAIR, { seed: 306, rough: 1.5, rim: 2.4, lift: 7 })
  // 정수리에서 끝까지 흐르는 머릿결
  for (const [i, [col, ...c]] of [
    ['#7B5B4B', [236, 92], [190, 140], [168, 200], [160, 262]], ['#7B5B4B', [250, 90], [222, 150], [212, 210], [210, 258]], ['#7B5B4B', [264, 90], [256, 150], [254, 210], [254, 256]], ['#7B5B4B', [280, 92], [306, 140], [314, 200], [312, 254]], ['#7B5B4B', [292, 94], [340, 144], [358, 204], [364, 266]],
    ...[-1, 1].flatMap(d => [['#7B5B4B', 154, 632, 17, [54, 98], [118, 156], [148, 240]], ['#3F2B23', 138, 650, 4, [70, 112], [122, 190], [136, 260]], ['#7B5B4B', 118, 640, -14, [112, 440]]].map(([col, cx, end, flick, ...top]) =>
      [col, ...top.map(([x, y]) => [260 + d * x, y]), ...Array.from({ length: 16 }, (_, n) => { const from = top.length > 1 ? 316 : 456, y = from + n * (end - 12 - from) / 15; return [swing(d, cx, end, flick, y), y] })])),
  ].entries()) s.curve(c, 2.2, col, 350 + i)
  await s.save('her', 74)
}
{ // 표정표: 가로로 평소, 눈 감기, 사랑, 신남, 놀람. 윗줄은 왼쪽 사람, 아랫줄은 오른쪽 사람
  const FW = 280, FH = 250, K = '#2B2A30', parts = [], moods = ['idle', 'blink', 'love', 'jump', 'wow']
  const dot = (s, x, y, rx, ry, seed) => s.stick(ball(x, y, rx, ry), K, flat(seed)).stick(ball(x + rx * .3, y - ry * .4, rx * .32, ry * .28), '#FBF8F1', flat(seed + 1, { rough: .5 }))
  const smile = (s, x, y, w, seed) => s.curve([[x - w / 2, y], [x, y + w * .26], [x + w / 2, y]], 3.4, K, seed)
  const blush = (s, x, y, seed, big = 1) => s.stick(ball(x, y, 21 * big, 11 * big), '#F2A08F', flat(seed, { rough: 2.4 }))
  for (const [col, m] of moods.entries()) {
    { // 왼쪽 사람: 가는 동그란 안경. 입의 너비(N)는 언제나 코와 같다.
      const s = sheet(FW, FH), L = 88, R = 192, E = 96, N = 40, cx = 140
      if (m === 'love') { blush(s, L - 22, E + 58, 401); blush(s, R + 22, E + 58, 402) }
      if (m === 'wow') { s.curve([[L - 26, E - 62], [L, E - 72], [L + 26, E - 64]], 4, K, 403).curve([[R - 26, E - 64], [R, E - 72], [R + 26, E - 62]], 4, K, 404) }
      if (m === 'idle') { dot(s, L + 4, E, 11, 15, 405); dot(s, R + 4, E, 11, 15, 407) }
      if (m === 'blink') s.curve([[L - 16, E + 2], [L, E + 7], [L + 16, E + 2]], 4, K, 409).curve([[R - 16, E + 2], [R, E + 7], [R + 16, E + 2]], 4, K, 410)
      if (m === 'love' || m === 'jump') s.curve([[L - 18, E + 7], [L, E - 9], [L + 18, E + 7]], 4.6, K, 411).curve([[R - 18, E + 7], [R, E - 9], [R + 18, E + 7]], 4.6, K, 412)
      if (m === 'wow') { dot(s, L, E, 16, 20, 413); dot(s, R, E, 16, 20, 415) }
      const ring = x => Array.from({ length: 25 }, (_, i) => [x + 42 * Math.cos(i / 24 * 6.283), E + 4 + 40 * Math.sin(i / 24 * 6.283)])
      s.curve(ring(L), 2.5, '#A9793F', 417).curve(ring(R), 2.5, '#A9793F', 418).curve([[L + 41, E - 2], [cx, E - 9], [R - 41, E - 2]], 2.5, '#A9793F', 419).curve([[L - 42, E], [L - 66, E - 6]], 2.5, '#A9793F', 420).curve([[R + 42, E], [R + 66, E - 6]], 2.5, '#A9793F', 421)
      s.stick(any(ball(cx, 146, N / 2, 13), poly([cx - 9, 108], [cx + 9, 108], [cx + 15, 146], [cx - 15, 146])), SHADE, flat(422))
      if (m === 'jump') s.stick(both(ball(cx, 180, N / 2, 26), (x, y) => y - 180), K, flat(423, { rough: 1 })).stick(both(ball(cx, 180, N / 2 - 4, 22), (x, y) => y - 181, (x, y) => 188 - y), '#FBF8F1', flat(424, { rough: .5 }))
      else if (m === 'wow') s.stick(ball(cx, 194, N / 2, 17), K, flat(425, { rough: 1 }))
      else smile(s, cx, 184, N, 426)
      parts.push({ input: await s.raw().png().toBuffer(), left: col * FW, top: 0 })
    }
    { // 오른쪽 사람: 평소에 반쯤 감은 눈으로 옆을 보며 한쪽 입꼬리만 올린다.
      const s = sheet(FW, FH), L = 78, R = 202, E = 104, cx = 140
      blush(s, L - 18, E + 50, 501, m === 'love' ? 1.25 : 1); blush(s, R + 18, E + 50, 502, m === 'love' ? 1.25 : 1)
      const sly = (x, seed) => { const lid = (px, py) => py - (E - 7); s.stick(both(ball(x, E, 28, 21), lid), '#FBF8F1', flat(seed, { rough: 1 })).stick(both(ball(x - 11, E + 2, 13, 17), lid), '#3A2A22', flat(seed + 1, { rough: .8 })).stick(ball(x - 7, E, 3.6), '#FBF8F1', flat(seed + 2, { rough: .3 })).curve([[x - 31, E - 6], [x, E - 9], [x + 31, E - 5]], 4.6, K, seed + 3) }
      const arch = (x, seed) => s.curve([[x - 23, E + 7], [x, E - 11], [x + 23, E + 7]], 4.8, K, seed)
      if (m === 'idle') { sly(L, 503); sly(R, 508) }
      if (m === 'blink') s.curve([[L - 28, E], [L, E + 8], [L + 28, E]], 4.6, K, 513).curve([[R - 28, E], [R, E + 8], [R + 28, E]], 4.6, K, 514)
      if (m === 'love') { sly(L, 515); s.curve([[R - 26, E + 2], [R, E - 6], [R + 26, E + 4]], 4.8, K, 520).curve([[R + 20, E], [R + 33, E - 7]], 3.4, K, 521) }
      if (m === 'jump') { arch(L, 522); arch(R, 523) }
      if (m === 'wow') { for (const [i, x] of [L, R].entries()) { s.stick(ball(x, E - 2, 27, 29), '#FBF8F1', flat(524 + i * 4, { rough: 1 })); dot(s, x, E, 16, 19, 525 + i * 4) } }
      s.stick(ball(cx, 142, 13, 8), SHADE, flat(532))
      if (m === 'idle' || m === 'blink') s.curve([[cx - 32, 178], [cx - 6, 186], [cx + 22, 178], [cx + 42, 160]], 4.4, '#A8433F', 533).curve([[cx + 38, 154], [cx + 50, 164]], 3, '#A8433F', 534)
      if (m === 'love') s.stick(both(ball(cx + 4, 174, 38, 28), (x, y) => y - 172 + (x - cx) * .22), '#A8433F', flat(535, { rough: 1 })).stick(both(ball(cx + 4, 174, 33, 24), (x, y) => y - 175 + (x - cx) * .22, (x, y) => 184 - y - (x - cx) * .22), '#FBF8F1', flat(536, { rough: .5 }))
      if (m === 'jump') s.stick(both(ball(cx, 168, 40, 42), (x, y) => y - 168), '#8E3532', flat(537, { rough: 1 })).stick(both(ball(cx, 168, 36, 38), ball(cx, 212, 24, 18)), '#E9897B', flat(538, { rough: 1 })).stick(both(ball(cx, 168, 35, 37), (x, y) => y - 169, (x, y) => 179 - y), '#FBF8F1', flat(539, { rough: .5 }))
      if (m === 'wow') s.stick(ball(cx, 186, 15, 19), '#8E3532', flat(540, { rough: 1 }))
      parts.push({ input: await s.raw().png().toBuffer(), left: col * FW, top: FH })
    }
  }
  await sharp({ create: { width: FW * moods.length, height: FH * 2, channels: 4, background: '#0000' } }).composite(parts).webp({ quality: 82, alphaQuality: 92, effort: 6 }).toFile(`${out}/faces.webp`)
}
/* 흩날리는 조각 */
const star = (cx, cy, r) => poly(...Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .48 : r; return [cx + q * Math.cos(a), cy + q * Math.sin(a)] }))
await sheet(72, 72).stick(star(36, 37, 31), '#F2BE4B', { seed: 97, rough: 2, rim: 3, lift: 4 }).save('star', 82)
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
