// 레트로 웹 테마의 도트 그림을 src/retro에 만든다. 실행: npm run retro
import { mkdirSync, writeFileSync } from 'node:fs'
const out = 'src/retro'
mkdirSync(out, { recursive: true })

const COLORS = {
  k: '#17122F', w: '#FBEFD2', o: '#F26B2A', O: '#C24A14', y: '#F7B53A', Y: '#FFE08A', t: '#25A89E', T: '#14716F', p: '#7A56C8', P: '#4B2E95',
  g: '#D8C9A3', G: '#A39573', d: '#6E6350', r: '#E2483D', n: '#2B1F73', i: '#F6A7A0',
}

/** 도트판. 좌표를 벗어난 점은 버린다. */
function board(w, h) {
  const px = Array.from({ length: h }, () => Array(w).fill('.'))
  const b = {
    w, h, px,
    dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (y >= 0 && y < h && x >= 0 && x < w) px[y][x] = c; return b },
    rect(x, y, rw, rh, c) { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) b.dot(i, j, c); return b },
    /** 모서리 한 점을 비운 검은 테두리 상자 */
    box(x, y, bw, bh, c) { b.rect(x + 1, y, bw - 2, bh, 'k'); b.rect(x, y + 1, bw, bh - 2, 'k'); return b.rect(x + 1, y + 1, bw - 2, bh - 2, c) },
    disc(cx, cy, r, c, line) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= r) px[y][x] = line && d > r - 1.05 ? 'k' : c }
      return b
    },
    stamp(x, y, rows, map = {}) { rows.forEach((s, j) => [...s].forEach((c, i) => { if (c !== '.') b.dot(x + i, y + j, map[c] ?? c) })); return b },
    /** 이미 칠한 점 안에서만 다시 칠한다. */
    tint(from, test, c) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (from.includes(px[y][x]) && test(x, y)) px[y][x] = c; return b },
  }
  return b
}
const art = (...rows) => { const w = Math.max(...rows.map(r => r.length)); return board(w, rows.length).stamp(0, 0, rows) }

function save(name, b) {
  const runs = {}
  b.px.forEach((row, y) => { for (let x = 0; x < b.w;) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (c !== '.') (runs[c] ??= []).push(`M${x} ${y}h${n}v1h-${n}z`); x += n } })
  const body = Object.entries(runs).map(([c, d]) => { if (!COLORS[c]) throw new Error(`${name}: 모르는 색 ${c}`); return `<path fill="${COLORS[c]}" d="${d.join('')}"/>` }).join('')
  writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" shape-rendering="crispEdges">${body}</svg>\n`)
}

/* 기능 아이콘 16x16 */
const tick = ['....x', '...xx', 'x.xx.', 'xxx..', '.x...']
save('calendar-days', board(16, 16).box(1, 2, 14, 13, 'w').rect(2, 3, 12, 3, 'o').rect(2, 6, 12, 1, 'k').rect(4, 0, 2, 4, 'k').rect(10, 0, 2, 4, 'k')
  .rect(3, 8, 2, 2, 'p').rect(7, 8, 2, 2, 'p').rect(11, 8, 2, 2, 't').rect(3, 11, 2, 2, 'p').rect(7, 11, 2, 2, 'o'))
save('book-open', board(16, 16).box(0, 3, 16, 12, 't').rect(1, 2, 6, 1, 'k').rect(9, 2, 6, 1, 'k').rect(1, 3, 6, 9, 'w').rect(9, 3, 6, 9, 'w').rect(7, 3, 2, 11, 'k')
  .rect(2, 5, 4, 1, 'G').rect(2, 7, 4, 1, 'G').rect(2, 9, 3, 1, 'G').rect(10, 5, 4, 1, 'G').rect(12, 1, 2, 7, 'r').dot(12, 7, 'w'))
save('list-checks', board(16, 16).box(1, 2, 14, 14, 'y').rect(3, 4, 10, 10, 'w').box(5, 0, 6, 4, 'g')
  .stamp(3, 5, ['..x', 'xx.'], { x: 't' }).rect(7, 6, 5, 1, 'k').stamp(3, 8, ['..x', 'xx.'], { x: 't' }).rect(7, 9, 5, 1, 'k').rect(4, 12, 2, 1, 'o').rect(7, 12, 4, 1, 'k'))
save('images', board(16, 16).box(3, 0, 13, 11, 'y').box(0, 3, 13, 13, 'w').rect(2, 5, 9, 7, 't').rect(3, 6, 2, 2, 'Y').stamp(4, 8, ['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx'], { x: 'P' }))
save('map', board(16, 16).box(0, 2, 6, 12, 'w').box(5, 3, 6, 12, 'g').box(10, 2, 6, 12, 'w').rect(1, 9, 4, 4, 't').rect(11, 3, 4, 3, 't')
  .dot(3, 6, 'o').dot(4, 7, 'o').dot(6, 8, 'o').dot(7, 9, 'o').dot(9, 9, 'o').stamp(11, 8, ['x.x', '.x.', 'x.x'], { x: 'r' }))
save('globe', board(16, 16).disc(7.5, 7.5, 7.6, 't', true).stamp(3, 2, ['...yyy....', '.yyyyy....', '.yyyy..yy.', '..yy...yyy', '...y..yyyy', '...yy..yyy', '..yyyy..y.', '..yyy.....', '...yy.....', '...y......'])
  .tint('t', (x, y) => x + y > 19, 'T').tint('y', (x, y) => x + y > 17, 'o'))
save('clapperboard', board(16, 16).box(0, 6, 16, 10, 'P').rect(0, 1, 16, 4, 'k').stamp(1, 2, ['ww..ww..ww..ww', '.ww..ww..ww..w']).rect(1, 5, 14, 1, 'k').rect(1, 7, 14, 1, 'w').rect(3, 10, 6, 1, 'Y').rect(3, 12, 4, 1, 'Y').stamp(11, 9, ['x..', 'xx.', 'xxx', 'xx.', 'x..'], { x: 'o' }))
save('utensils', art(
  '.k.k.k....kkk...', 'kwkwkwk..kwwwk..', 'kwkwkwk..kwwwk..', 'kwkwkwk..kwwwk..', 'kwwwwwk..kwwwk..', 'kwwwwgk..kwwgk..', '.kwwgk...kwwgk..', '..kgk....kkkkk..',
  '..kok.....kok...', '..kok.....kok...', '..kok.....kok...', '..kok.....kok...', '..kOk.....kOk...', '..kOk.....kOk...', '..kkk.....kkk...'))
save('check-check', board(16, 16).box(0, 1, 15, 15, 'w').rect(2, 3, 11, 11, 'g').stamp(3, 0, ['.........xx', '........xxx', '.......xxx.', '......xxx..', 'x....xxx...', 'xx..xxx....', 'xxxxxx.....', '.xxxx......', '..xx.......'], { x: 'k' })
  .stamp(4, 1, ['........x', '.......x.', '......x..', '.....x...', 'x...x....', '.x.x.....', '..x......'], { x: 't' }))
save('wallet', board(16, 16).box(3, 0, 11, 7, 't').rect(5, 2, 7, 1, 'w').box(0, 4, 15, 12, 'O').rect(1, 5, 13, 4, 'o').box(9, 8, 7, 5, 'y').dot(11, 10, 'k'))
save('milestone', board(16, 16).rect(7, 0, 2, 1, 'y').rect(7, 1, 2, 2, 'o').box(6, 3, 4, 4, 'w').rect(7, 4, 2, 1, 'p').box(1, 6, 14, 9, 'w').rect(2, 7, 12, 3, 'r')
  .stamp(2, 10, ['rr.rrr.rr.r.', '.r..r...r...']).rect(2, 13, 12, 1, 'y').rect(0, 15, 16, 1, 'k').dot(4, 8, 'i').dot(8, 7, 'i').dot(11, 8, 'i'))
save('notebook-pen', board(16, 16).box(0, 1, 13, 14, 'Y').rect(1, 2, 11, 2, 'y').rect(3, 6, 6, 1, 'k').rect(3, 8, 5, 1, 'k').rect(3, 10, 3, 1, 'k')
  .stamp(6, 4, ['.......kk.', '......kook', '.....koook', '....kyyok.', '...kyyyk..', '..kyyyk...', '.kyyyk....', '.kwyk.....', '.kwk......', '.kk.......']))

/* 한 색 기호 12x12. styles에서 글자색으로 칠한다. */
const sign = (name, ...rows) => save(name, board(12, 12).stamp(0, 0, rows, { x: 'k' }))
sign('plus', '', '.....xx', '.....xx', '.....xx', '.....xx', '.xxxxxxxxxx', '.xxxxxxxxxx', '.....xx', '.....xx', '.....xx', '.....xx')
sign('x', '', '.xx......xx', '.xxx....xxx', '..xxx..xxx', '...xxxxxx', '....xxxx', '....xxxx', '...xxxxxx', '..xxx..xxx', '.xxx....xxx', '.xx......xx')
sign('chevron-left', '', '.......xx', '......xxx', '.....xxx', '....xxx', '...xxx', '...xxx', '....xxx', '.....xxx', '......xxx', '.......xx')
sign('chevron-right', '', '...xx', '...xxx', '....xxx', '.....xxx', '......xxx', '......xxx', '.....xxx', '....xxx', '...xxx', '...xx')
sign('check', '', '', '..........xx', '.........xxx', '........xxx', 'xx.....xxx', 'xxx...xxx', '.xxx.xxx', '..xxxxx', '...xxx', '....x')
sign('arrow-up', '', '.....xx', '....xxxx', '...xxxxxx', '..xxxxxxxx', '.xxx.xx.xxx', '.....xx', '.....xx', '.....xx', '.....xx', '.....xx')
sign('arrow-down', '', '.....xx', '.....xx', '.....xx', '.....xx', '.....xx', '.xxx.xx.xxx', '..xxxxxxxx', '...xxxxxx', '....xxxx', '.....xx')
sign('bell', '.....xx', '...xxxxxx', '..xxxxxxxx', '..xx.xxxxx', '..xx.xxxxx', '..xx.xxxxx', '..xxxxxxxx', '.xxxxxxxxxx', 'xxxxxxxxxxxx', '', '....xxxx', '.....xx')
sign('settings-2', '', '..xxx', '..x.x', 'xxx.xxxxxxxx', '..x.x', '..xxx', '......xxx', '......x.x', 'xxxxxxx.xxxx', '......x.x', '......xxx')
sign('paintbrush', '.........xxx', '........xxxx', '.......xxxx', '......xxxx', '.....xxxx', '....x.xx', '...xxx.', '..xxxxx', '.xxxxxx', '.xxxxx', 'xxxxx', 'xxx')
sign('camera', '', '....xxxx', '...xxxxxx', 'xxxxxxxxxxxx', 'xxxxx..xxx.x', 'xxxx....xxxx', 'xxx..xx..xxx', 'xxx..xx..xxx', 'xxxx....xxxx', 'xxxxx..xxxxx', 'xxxxxxxxxxxx')
sign('star', '.....xx', '.....xx', '....xxxx', '....xxxx', 'xxxxxxxxxxxx', '.xxxxxxxxxx', '..xxxxxxxx', '...xxxxxx', '..xxxxxxxx', '..xxxxxxxx', '.xxxx..xxxx', '.xx......xx')
sign('sparkles', '....x', '....x', '...xxx....x', '...xxx...xxx', 'xxxxxxxxx.x', '...xxx', '...xxx', '....x...x', '....x...x', '......xxxxx', '........x', '........x')
sign('users-round', '', '..xx....xx', '.xxxx..xxxx', '.xxxx..xxxx', '..xx....xx', '', '.xxxx..xxxx', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx')
sign('palette', '...xxxxxx', '.xxxxxxxxxx', '.xx..xx..xx', 'xxx..xx..xxx', 'xxxxxxxxxxxx', 'xx..xxxxxxxx', 'xx..xxxxxxxx', 'xxxxxxx...x', '.xxxxxx', '.xxxxxxx', '...xxxxx')
sign('layout-grid', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx', '', '', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx', 'xxxxx..xxxxx')
sign('log-out', 'xxxxxxx', 'xx...xx', 'xx......x', 'xx......xx', 'xx..xxxxxxx', 'xx..xxxxxxxx', 'xx..xxxxxxx', 'xx......xx', 'xx......x', 'xx...xx', 'xxxxxxx')
sign('external-link', '......xxxxxx', '......xxxxxx', '........xxxx', 'xxxxx..xxxxx', 'xxxx..xxx.xx', 'xx...xxx', 'xx..xxx', 'xx...x..xx', 'xx......xx', 'xx......xx', 'xxxxxxxxxx', 'xxxxxxxxxx')
sign('heart', '', '.xxxx..xxxx', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', '.xxxxxxxxxx', '..xxxxxxxx', '...xxxxxx', '....xxxx', '.....xx')

/* 큰 그림 */
{ // 고리 행성
  const b = board(44, 30), cx = 21.5, cy = 14.5
  const ring = front => { for (let y = 0; y < 30; y++) for (let x = 0; x < 44; x++) { const u = (x - cx) * .966 - (y - cy) * -.259, v = (x - cx) * -.259 * -1 + (y - cy) * .966; const d = Math.hypot(u / 21, v / 5.4); if (d <= 1 && d > .74 && (v > 0) === front) b.dot(x, y, d > .93 || d < .79 ? 'k' : v > 0 ? 'o' : 'O') } }
  ring(false)
  b.disc(cx, cy, 11.2, 't', true).tint('t', (x, y) => [8, 9, 14, 19].includes(y + (x > 22 ? 1 : 0)), 'T').tint('tT', (x, y) => Math.hypot(x - 17, y - 10) > 13.2, 'P').tint('t', (x, y) => x > 13 && x < 18 && y > 5 && y < 8, 'w')
  ring(true); save('planet', b)
}
save('smiley', board(16, 16).disc(7.5, 7.5, 7.6, 'y', true).rect(5, 4, 2, 3, 'k').rect(9, 4, 2, 3, 'k').stamp(3, 9, ['x........x', '.x......x.', '..xxxxxx..'], { x: 'k' }).tint('y', (x, y) => x + y > 20, 'o'))
// 지도에서 고른 지역에 꽂는 핀
save('pin', art('...kkkkk...', '.kkrrrrrkk.', '.krirrrrrk.', 'krrwwrwwrrk', 'krrwwwwwrrk', 'krrwwwwwrrk', 'krrrwwwrOrk', '.krrrwrrOk.', '.kkrrrrOkk.', '..kkrrOkk..', '...krrOk...', '....krk....', '....krk....', '.....k.....'))
save('zigzag', board(24, 24).stamp(2, 4, ['.x...x...x..', 'x.x.x.x.x.x.', '...x...x...x'], { x: 'Y' }).stamp(18, 14, ['xx', 'xx'], { x: 'T' }).stamp(6, 18, ['x'], { x: 'T' }))
{ // 밤하늘 무늬
  const b = board(48, 48)
  for (const [x, y, c] of [[4, 6, 'p'], [19, 3, 'w'], [33, 11, 'p'], [43, 5, 't'], [11, 20, 't'], [27, 24, 'p'], [40, 28, 'w'], [6, 36, 'w'], [20, 40, 'p'], [34, 43, 't'], [45, 40, 'p']]) b.dot(x, y, c)
  save('sky', b)
}

/* 오리배: 두 색을 바둑판처럼 섞어 번지는 느낌을 낸다 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** v(0~1)가 클수록 이 자리에 도트가 찍힐 때가 많다. */
const mix = (x, y, v) => v * 16 > BAYER[(y & 3) * 4 + (x & 3)] + .5
Object.assign(COLORS, {
  l: '#FFD84A', L: '#FFF0A6', m: '#F5A623', M: '#C9740F', h: '#8B5A3C', H: '#B07C55', j: '#63402B', s: '#FFDFC8', S: '#F3B798', e: '#FF9DA8', c: '#FF5C7F',
})
const oval = (b, cx, cy, rx, ry, c) => { for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < .985) b.dot(x, y, c); return b }
const outline = b => { const add = []; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.px[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (b.px[y + j]?.[x + i] ?? '.') !== '.')) add.push([x, y]); add.forEach(([x, y]) => b.dot(x, y, 'k')); return b }
const over = (b, top) => b.stamp(0, 0, top.px.map(r => r.join('')))

const W = 62, H = 54
/** 표정: eyes, mouth는 여자, duck은 오리의 눈, quack은 부리를 벌린 모습, up은 손을 흔드는 모습 */
function boat({ eyes = 'open', mouth = 'smile', duck = 'open', quack = false, up = false }) {
  const all = board(W, H)
  // 배 안쪽과 꼬리
  const back = oval(board(W, H), 37, 33, 15, 4, 'M'); oval(back, 53, 31, 5, 6, 'l'); back.stamp(53, 22, ['...ll', '..lll', '.llll', 'lllll']).tint('l', (x, y) => mix(x, y, (y - 25) / 14), 'm')
  over(all, outline(back))
  // 여자
  const g = board(W, H)
  oval(g, 38, 16, 9.6, 10, 'h').rect(29, 16, 19, 11, 'h').rect(30, 27, 5, 4, 'h').rect(42, 27, 5, 4, 'h')
  g.tint('h', (x, y) => mix(x, y, (y - 17) / 16), 'j')
  g.rect(33, 25, 10, 10, 'w').rect(36, 23, 4, 3, 'S').rect(33, 32, 10, 3, 'g').rect(36, 26, 4, 1, 's').stamp(35, 28, ['c..c', '.cc.', 'c..c'].map(r => r.replaceAll('c', 'r')))
  if (!up) g.rect(31, 27, 3, 5, 'w').rect(42, 27, 3, 5, 'w').rect(30, 31, 3, 2, 's').rect(43, 31, 3, 2, 's')
  oval(g, 37.5, 18, 6.8, 6, 's').rect(33, 23, 9, 1, 'S')
  oval(g, 38, 11, 8.4, 4.4, 'h').rect(29, 13, 3, 11, 'h').rect(44, 13, 3, 11, 'h').rect(32, 14, 2, 2, 'h').rect(42, 14, 2, 2, 'h').dot(37, 15, 'h').dot(38, 15, 'h')
  g.tint('h', (x, y) => y > 7 && y < 12 && x > 31 && x < 45 && mix(x, y, 1 - Math.abs(y - 9.5) / 2.6), 'H')
  g.stamp(43, 8, ['.c.c.', 'ccYcc', '.ccc.', '.c.c.'])
  const eye = {
    open: ['kk', 'kk', 'jj'], shut: ['..', '..', 'kk'], up: ['.kk.', 'k..k'], wide: ['kkk', 'kwk', 'kkk'], heart: ['c.c', 'ccc', '.c.'],
  }
  const put = (kind, x) => g.stamp(kind === 'up' ? x - 1 : kind === 'open' || kind === 'shut' ? x : x - 1 + (x > 38 ? 1 : 0), kind === 'up' ? 18 : 17, eye[kind])
  put(eyes === 'wink' ? 'open' : eyes, 34); put(eyes === 'wink' ? 'up' : eyes, 40)
  g.rect(32, 21, 2, 1, 'e').rect(42, 21, 2, 1, 'e')
  g.stamp(36, 21, { smile: ['....', 'r..r', '.rr.'], laugh: ['rrrr', 'rccr', '.rr.'], oh: ['.rr.', '.rr.'] }[mouth])
  if (up) g.rect(31, 27, 3, 5, 'w').rect(30, 31, 3, 2, 's').stamp(45, 17, ['....ss.', '....sss', '...sss.', '..www..', '.wwww..', 'wwww...', 'www....', 'ww.....', 'w......'])
  over(all, outline(g))
  // 오리 앞쪽
  const d = oval(board(W, H), 31, 41, 25, 11, 'l'); for (let y = 0; y < 34; y++) for (let x = 24; x < W; x++) d.px[y][x] = '.'
  oval(d, 18, 31, 9, 9, 'l'); oval(d, 18, 26, 10.6, 10, 'l') // 머리를 몸통에 바로 얹어 목이 짧은 러버덕 모양으로
  d.tint('l', (x, y) => mix(x, y, y > 36 || Math.hypot((x - 18) / 10.6, (y - 26) / 10) > 1 ? (y - 37) / 13 + (x - 30) / 90 : (y - 26) / 14 + (x - 18) / 30), 'm')
  d.tint('l', (x, y) => mix(x, y, 1.25 - Math.hypot(x - 15, y - 20) / 5), 'L').tint('l', (x, y) => mix(x, y, 1.1 - Math.hypot((x - 20) / 2.6, y - 39) / 3), 'L')
  oval(d, 38, 41, 9, 5, 'm').tint('m', (x, y) => ((x - 37) / 9) ** 2 + ((y - 39.6) / 4.6) ** 2 <= 1 && x > 28 && y < 45, 'l').stamp(44, 37, ['..mm', '.mm.', 'mm..'])
  outline(d)
  // 부리와 눈
  const beak = quack ? ['...kkkkkk', '.kkoooook', 'kooooooOk', 'kkkkkkOOk', '..krrrrrk', '.kkkkkrrk', 'kooooookk', '.kOOOOOk.', '..kkkkk..'] : ['...kkkkkk', '.kkoooook', 'kooooooOk', 'koooooOOk', 'kkkkkkkOk', '.kOOOOOk.', '..kkkkk..']
  d.stamp(2, quack ? 24 : 25, beak)
  d.stamp(13, 21, { open: ['.kk.', 'kwkk', 'kkkk', '.kk.'], shut: ['....', '....', 'kkkk'], up: ['.kk.', 'k..k', 'k..k'], heart: ['cc.cc', 'ccccc', '.ccc.', '..c..'] }[duck]).rect(16, 29, 3, 2, 'e')
  return over(all, d).px.map(r => r.join(''))
}
const tiny = { heart: ['.cc.cc.', 'cwccccc', 'ccccccc', '.ccccc.', '..ccc..', '...c...'], small: ['c.c', 'ccc', '.c.'], drop: ['.w', 'wt', 'tt'], spark: ['..Y..', '..Y..', 'YYwYY', '..Y..', '..Y..'],
  moon: ['....YYYY..', '..YYYY....', '.YYYY.....', '.YYY......', 'YYYY......', 'YYYY......', 'YYYYY.....', '.YYYYY...Y', '.YYYYYYYYY', '..YYYYYYY.', '....YYY...'] }
{ const b = board(W, H); b.stamp(0, 0, boat({ eyes: 'up', duck: 'up' })); save('boat', b) } // 로딩 화면
writeFileSync(`${out}/boat.json`, JSON.stringify({ colors: COLORS, moods: {
  idle: boat({}), blink: boat({ eyes: 'shut', duck: 'shut' }), happy: boat({ eyes: 'up', mouth: 'laugh', duck: 'up', up: true }), quack: boat({ eyes: 'wide', mouth: 'oh', quack: true }),
  love: boat({ eyes: 'heart', mouth: 'laugh', duck: 'heart' }), wink: boat({ eyes: 'wink', duck: 'up' }),
}, tiny }) + '\n')
