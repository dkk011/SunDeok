// 실행: npm run build && npx vite preview --port 4173, 그다음 node tests/e2e.mjs
import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
mkdirSync('tests/shots', { recursive: true })
const base = process.env.BASE ?? 'http://localhost:4173'
const pic = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#7fa58f' } }).png().toBuffer()
const file = { name: 'test.png', mimeType: 'image/png', buffer: pic }
const phones = [
  ['s23ultra', chromium, { viewport: { width: 384, height: 824 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
  ['iphone17', webkit, { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
]
for (const [name, engine, opts] of phones) {
  const b = await engine.launch(); const ctx = await b.newContext({ ...opts, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const p = await ctx.newPage(); const errors = []
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  const visit = async h => { await p.goto(`${base}/#${h}`); await p.waitForTimeout(250) }
  const shot = async n => {
    await p.waitForTimeout(250); await p.screenshot({ path: `tests/shots/${name}-${n}.png` })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} ${n}: 가로로 넘침`)
  }
  const add = async (route, btn, fill) => {
    await visit(route); await p.getByRole('button', { name: `${btn} 추가`, exact: true }).first().click()
    for (const [k, v] of Object.entries(fill)) {
      const el = p.locator(`#f-${k}`)
      if (k === 'chip') await p.locator('.sheet .chips').getByRole('button', { name: v, exact: true }).click()
      else if (k === 'region') await el.selectOption(v)
      else await el.fill(v)
    }
    return async () => { await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' }) }
  }
  await visit('/settings')
  await p.fill('#na', '하루'); await p.fill('#nb', '이든'); await p.fill('#st', '2026-06-20'); await p.getByRole('button', { name: '저장', exact: true }).click()
  await (await add('/diary', '일기', { title: '첫눈 온 날', body: '우산 하나로 역까지 걸었다.\n신발은 다 젖었지만 좋았다.' }))()
  let done = await add('/album', '사진', { caption: '공원에서' }); await p.setInputFiles('.pick input', file); await done()
  await p.locator('.album img').waitFor()
  await (await add('/bucket', '버킷리스트', { title: '새벽 기차 타기' }))(); await p.getByRole('button', { name: '새벽 기차 타기 완료' }).click()
  await (await add('/bucket', '버킷리스트', { title: '도자기 만들기' }))()
  done = await add('/map', '다녀온 곳', { region: 'kr:부산', title: '광안리' }); await p.setInputFiles('.pick input', file); await done()
  await (await add('/map', '다녀온 곳', { region: 'seoul:마포', title: '망원시장' }))(); await shot('map')
  await p.getByRole('button', { name: '서울', exact: true }).first().click(); await shot('seoul')
  await (await add('/world', '다녀온 곳', { region: 'world:JP', title: '교토' }))(); await shot('world')
  await (await add('/money', '지출', { amount: '32000', title: '저녁' }))()
  await (await add('/money', '지출', { amount: '9000', title: '커피', chip: '카페' }))(); await shot('money')
  assert.match(await p.locator('.ledger strong').innerText(), /41,000원/)
  await (await add('/culture', '본 것', { title: '봄 전시', chip: '전시' }))()
  await (await add('/food', '맛집', { title: '골목 국수', link: 'https://example.com' }))()
  done = await add('/food', '맛집', { title: '나쁜 링크', link: 'javascript:alert(1)' }); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.getByRole('alert').waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  await (await add('/habit', '습관', { title: '물 마시기' }))(); await p.locator('.check.a:not(:disabled)').last().click(); await shot('habit')
  await (await add('/anniv', '기념일', { title: '생일', date: '1999-03-05' }))()
  await (await add('/note', '메모', { title: '약속', body: '늦으면 먼저 연락하기' }))()
  await visit('/calendar'); await p.getByRole('button', { name: '이 날 일정 추가' }).click(); await p.fill('#f-title', '저녁 약속'); await p.getByRole('switch', { name: '데이트하는 날' }).check(); await shot('form'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' }); await shot('calendar')
  await visit('/recap'); await shot('recap'); await visit('/more'); await shot('more'); await visit('/settings'); await shot('settings')
  await visit('/'); await p.reload(); await p.getByText('첫눈 온 날').waitFor(); await p.screenshot({ path: `tests/shots/${name}-home-full.png`, fullPage: true }); await shot('home')
  await p.getByRole('button', { name: '새로 남기기' }).click(); await shot('quick'); await p.getByRole('button', { name: '일기', exact: true }).click(); await p.getByRole('heading', { name: '일기 남기기' }).waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  await visit('/diary'); await p.getByText('첫눈 온 날').click(); await p.getByRole('button', { name: '삭제', exact: true }).click(); await p.getByRole('button', { name: /한 번 더/ }).click(); await p.locator('.entry').waitFor({ state: 'detached' })
  assert.deepEqual(errors, [], `${name} 콘솔 오류`)
  console.log(`${name}: 통과`); await b.close()
}
