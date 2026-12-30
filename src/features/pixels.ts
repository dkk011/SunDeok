/** 레트로 웹의 움직이는 그림에 쓰는 도구. 화면 3px이 도트 한 칸이고, 모든 움직임을 칸 단위로 맞춘다. */
export const PX = 3
const FRAME = 90
export type Rgb = number[]
export const rgb = (c: string): Rgb => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** 두 색을 바둑판처럼 섞는다. v(0~1)가 클수록 이 칸에 도트가 찍힐 때가 많다. */
export const mix = (x: number, y: number, v: number) => v * 16 > BAYER[(y & 3) * 4 + (x & 3)] + .5
/** 색 여러 개를 v(0~1)를 따라 도트로 이어 붙인다. */
export const blend = <T>(x: number, y: number, v: number, colors: T[]) => {
  const p = Math.max(0, Math.min(.9999, v)) * (colors.length - 1), i = Math.floor(p)
  return colors[mix(x, y, p - i) ? i + 1 : i]
}

export function sheet(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  return { c, g: c.getContext('2d')! }
}
/** 글자 하나가 도트 하나인 그림을 캔버스로 바꾼다. 점(.)은 비운다. */
export function sprite(rows: string[], colors: Record<string, string>) {
  const { c, g } = sheet(Math.max(...rows.map(r => r.length)), rows.length)
  rows.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { g.fillStyle = colors[k]; g.fillRect(x, y, 1, 1) } }))
  return c
}
export const sprites = <K extends string>(o: Record<K, string[]>, colors: Record<string, string>) =>
  Object.fromEntries(Object.entries<string[]>(o).map(([k, r]) => [k, sprite(r, colors)])) as Record<K, HTMLCanvasElement>

/** 캔버스를 부모 크기에 맞추고 한 장면씩 넘긴다. 화면 밖이거나 앱을 내리면 멈춰서 배터리를 아낀다. */
export function play(el: HTMLCanvasElement, draw: () => void, step: () => void) {
  let timer = 0, seen = true
  const run = () => { clearInterval(timer); if (seen && document.visibilityState === 'visible') timer = window.setInterval(() => { step(); draw() }, FRAME) }
  const size = new ResizeObserver(() => {
    const box = el.parentElement
    if (!box?.clientWidth) return // 다른 화면을 불러오는 동안 홈이 잠시 숨겨지면 크기가 0이 된다
    el.width = Math.ceil(box.clientWidth / PX); el.height = Math.ceil(box.clientHeight / PX)
    el.style.width = `${el.width * PX}px`; el.style.height = `${el.height * PX}px`; draw()
  })
  size.observe(el.parentElement!)
  const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run() }); view.observe(el)
  document.addEventListener('visibilitychange', run); run()
  return () => { clearInterval(timer); size.disconnect(); view.disconnect(); document.removeEventListener('visibilitychange', run) }
}
