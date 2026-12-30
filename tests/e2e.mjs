// 반드시 체험 모드 빌드로 실행한다(.env.local이 있으면 실제 기록에 연결되므로). README의 테스트 항목 참고
import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
mkdirSync('tests/shots', { recursive: true })
const base = process.env.BASE ?? 'http://localhost:4173'
const pic = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#7fa58f' } }).png().toBuffer()
const file = process.env.PHOTO ?? { name: 'test.png', mimeType: 'image/png', buffer: pic }
const phones0 = [
  ['s23ultra', chromium, { viewport: { width: 384, height: 824 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
  ['iphone17', webkit, { viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
]
const phones = phones0.filter(x => !process.env.ONLY || x[0] === process.env.ONLY)
for (const [name, engine, opts] of phones) {
  const b = await engine.launch(); const ctx = await b.newContext({ ...opts, locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block' }) // WebKit은 서비스 워커가 켜지면 가짜 날씨 응답을 건너뛴다
  const p = await ctx.newPage(); const errors = []
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !m.text().includes('Service Worker registration blocked') && errors.push(m.text()))
  // 날씨는 정해 둔 응답으로 바꿔 결과가 늘 같게 한다. 서울은 비, 부산은 맑음.
  const asked = []; let down = false
  await ctx.route('https://api.open-meteo.com/**', r => {
    const q = new URL(r.request().url()).searchParams, lat = q.get('latitude'); asked.push(`${lat},${q.get('longitude')}`)
    if (down) return r.fulfill({ status: 503, body: '' })
    const wet = Number(lat) > 36, time = Array.from({ length: 5 }, (_, i) => new Date(Date.now() + 9 * 3600e3 + i * 864e5).toISOString().slice(0, 10))
    return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { current: { temperature_2m: wet ? 3.4 : 9.1, apparent_temperature: wet ? -1 : 8, weather_code: wet ? 61 : 0, is_day: 1 }, daily: { time, weather_code: [wet ? 61 : 0, 3, 71, 2, 45], temperature_2m_max: [6, 5, 1, 4, 7], temperature_2m_min: [-1, -2, -6, -3, 0], precipitation_probability_max: [wet ? 80 : 0, 20, 70, 10, null] } } })
  })
  const visit = async h => { await p.goto(`${base}/#${h}`); await p.waitForTimeout(250) }
  const shot = async n => {
    await p.waitForTimeout(250); await p.screenshot({ path: `tests/shots/${name}-${n}.png` })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} ${n}: 가로로 넘침`)
  }
  /** 손잡이를 잡고 다른 손잡이 자리까지 끈다. mid는 끄는 도중에 확인할 일 */
  const dragTo = async (from, to, mid) => {
    const h = n => p.getByRole('button', { name: `${n} 끌어서 옮기기`, exact: true }); await h(from).scrollIntoViewIfNeeded(); await p.waitForTimeout(350)
    const a = await h(from).boundingBox(), b = await h(to).boundingBox(), c = r => [r.x + r.width / 2, r.y + r.height / 2]
    await p.mouse.move(...c(a)); await p.mouse.down(); await p.mouse.move(...c(b), { steps: 8 }); await p.waitForTimeout(200); await mid?.(); await p.mouse.up(); await p.waitForTimeout(120)
    assert.equal(await p.locator('[data-held], [data-sorting]').count(), 0); assert.equal(await p.locator('.order li, .course li, .photos li').evaluateAll(l => l.filter(e => e.style.transform).length), 0, '끌기가 끝났는데 자리가 어긋남')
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
  // 예전 기본색(forest)이 저장된 사람에게도 새 기본색이 보여야 한다.
  await visit('/'); await p.locator('.home').waitFor()
  await p.evaluate(() => new Promise((ok, no) => { const q = indexedDB.open('sundeok-items'); q.onsuccess = () => { const t = q.result.transaction('items', 'readwrite'); t.objectStore('items').put({ id: 'settings', kind: 'settings', author: 'a', createdAt: '', updatedAt: '', data: { nameA: '가', nameB: '나', start: '2026-01-01', theme: 'forest', tiles: [], hidden: [] } }, 'settings'); t.oncomplete = () => { q.result.close(); ok() }; t.onerror = no } }))
  await p.reload(); await p.locator('.top h1', { hasText: '가' }).waitFor(); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'sea')
  await visit('/settings/us')
  await p.fill('#na', '하루'); await p.fill('#nb', '이든'); await p.fill('#st', '2026-06-20'); await p.getByRole('button', { name: '저장', exact: true }).click()
  await (await add('/diary', '일기', { title: '첫눈 온 날', body: '우산 하나로 역까지 걸었다.\n신발은 다 젖었지만 좋았다.' }))()
  let done = await add('/album', '사진', { caption: '공원에서' }); await p.setInputFiles('.pick input', file); await done()
  await p.locator('.album img').waitFor()
  await (await add('/bucket', '버킷리스트', { title: '새벽 기차 타기' }))(); await p.getByRole('button', { name: '새벽 기차 타기 완료' }).click(); await p.waitForTimeout(300) // 저장이 끝나기 전에 새로고침되지 않게 한다
  await (await add('/bucket', '버킷리스트', { title: '도자기 만들기' }))()
  done = await add('/map', '다녀온 곳', { region: 'kr:부산', title: '광안리' }); await p.setInputFiles('.pick input', file); await done()
  await (await add('/map', '다녀온 곳', { region: 'seoul:마포', title: '망원시장' }))(); await shot('map')
  await p.locator('.korea path', { hasText: '제주' }).click(); assert.equal(await p.locator('.regions [aria-pressed=true]').innerText(), '제주'); await p.locator('.korea path', { hasText: '제주' }).click()
  await p.getByRole('button', { name: '서울', exact: true }).first().click(); await shot('seoul')
  await (await add('/world', '다녀온 곳', { region: 'world:JP', title: '교토' }))(); await shot('world')
  // 가보고 싶은 곳은 날짜 없이 따로 모으고, 다녀왔어요를 누르면 다녀온 곳으로 옮겨 간다.
  await visit('/map/wish'); await p.getByRole('button', { name: '가보고 싶은 곳 추가' }).first().click(); await p.getByRole('heading', { name: '가보고 싶은 곳 남기기' }).waitFor(); assert.equal(await p.locator('#f-date').count(), 0)
  await p.locator('#f-region').selectOption('kr:제주'); await p.fill('#f-title', '우도'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' }); assert.equal(await p.locator('.korea [data-on]').count(), 1); await shot('wish')
  const went = () => p.locator('.lead').innerText(); await visit('/map'); const beenBefore = await went(); assert.equal(await p.getByText('우도').count(), 0)
  await visit('/map/wish'); await p.getByText('우도').click(); await p.getByRole('button', { name: '다녀왔어요', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' }); assert.equal(await p.locator('.korea [data-on]').count(), 0); await visit('/map'); await p.getByText('우도').waitFor(); assert.notEqual(await went(), beenBefore)
  await (await add('/money', '지출', { amount: '32000', title: '저녁' }))()
  await (await add('/money', '지출', { amount: '9000', title: '커피', chip: '카페' }))(); await shot('money')
  assert.match(await p.locator('.ledger strong').innerText(), /41,000원/)
  await (await add('/culture', '본 것', { title: '봄 전시', chip: '전시' }))()
  await (await add('/food', '맛집', { title: '골목 국수', link: 'https://example.com' }))()
  done = await add('/food', '맛집', { title: '나쁜 링크', link: 'javascript:alert(1)' }); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.getByRole('alert').waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  await (await add('/habit', '습관', { title: '물 마시기' }))(); // 습관은 했어요, 못 했어요, 빈칸 순서로 바뀐다. 오늘은 해낸 것으로, 어제는 못 한 것으로 남긴다.
  const mark = async (at, times) => { const c = p.locator('.check.a:not(:disabled)').nth(at); for (const want of ['했어요', '못 했어요', '아직', '했어요'].slice(0, times)) { await c.click(); assert.ok((await c.getAttribute('aria-label')).endsWith(`, ${want}`)) } }
  await mark(6, 4); await mark(5, 2); assert.equal(await p.locator('.check[data-failed]').count(), 1); await shot('habit')
  // 순서를 바꾸면 습관 화면과 홈에 함께 적용되고 다시 열어도 남는다.
  await (await add('/habit', '습관', { title: '스트레칭' }))(); const topHabit = () => p.locator('.habit b').first().innerText(); assert.equal(await topHabit(), '물 마시기')
  await p.getByRole('button', { name: '순서 바꾸기' }).click(); await dragTo('스트레칭', '물 마시기'); await shot('habit-order'); await p.getByRole('button', { name: '닫기' }).click(); assert.equal(await topHabit(), '스트레칭')
  await p.reload(); await p.locator('.habit').first().waitFor(); assert.equal(await topHabit(), '스트레칭')
  await (await add('/anniv', '기념일', { title: '생일', date: '1999-03-05' }))()
  // 100일 단위와 주년은 등록하지 않아도 채워진다. 만난 날은 2026-06-20이다.
  for (const name of ['100일', '1주년', '생일']) await p.locator('.row b', { hasText: new RegExp(`^${name}$`) }).waitFor()
  const rows = await p.locator('.row').count(); await p.getByRole('button', { name: '1년치 더 보기' }).click(); assert.ok(await p.locator('.row').count() >= rows + 4); await shot('anniv')
  await (await add('/note', '메모', { title: '약속', body: '늦으면 먼저 연락하기' }))()
  // 메모는 누르면 읽기 화면이 먼저 나오고, 수정 버튼을 눌러야 고칠 수 있다.
  const memo = p.locator('.notes button'), sheet = p.locator('.sheet'); assert.match(await memo.innerText(), /하루, \d+월 \d+일 오[전후]\s\d+:\d\d/); await shot('notes')
  await memo.click(); await sheet.getByText(/하루, .*에 남겼어요/).waitFor(); assert.equal(await sheet.locator('form').count(), 0); assert.equal(await sheet.getByText('고쳤어요').count(), 0); await shot('note')
  await sheet.getByRole('button', { name: '수정', exact: true }).click(); await p.getByRole('heading', { name: '메모 고치기' }).waitFor(); assert.equal(await sheet.count(), 1)
  await p.fill('#f-body', '늦으면 10분 전에 연락하기'); await p.getByRole('button', { name: '저장', exact: true }).click(); await sheet.waitFor({ state: 'detached' })
  await memo.click(); await sheet.getByText('늦으면 10분 전에 연락하기').waitFor(); await p.getByRole('button', { name: '닫기' }).click(); await sheet.waitFor({ state: 'detached' })
  // 일기 사진 여러 장: 첫 장이 대표이고, 순서를 바꾸거나 뺄 수 있다. 읽을 때는 옆으로 넘긴다.
  const color = async (name, background) => ({ name, mimeType: 'image/png', buffer: await sharp({ create: { width: 900, height: 700, channels: 3, background } }).png().toBuffer() })
  done = await add('/diary', '일기', { title: '사진 많은 날', body: '세 장을 남겼다.' })
  await p.setInputFiles('.photos input', [await color('r.png', '#d04040'), await color('g.png', '#40a060'), await color('b.png', '#4060d0')]); assert.equal(await p.locator('.photos li:not(.more)').count(), 3)
  await dragTo('2번째 사진', '1번째 사진', () => shot('drag-photo')); await shot('photos-form'); await done()
  const many = p.locator('.entry', { hasText: '사진 많은 날' }); await many.getByText('사진 3장').waitFor()
  const tone = loc => loc.evaluate(async i => { for (let n = 0; n < 100 && !(i.complete && i.naturalWidth); n++) await new Promise(ok => setTimeout(ok, 50)); const c = document.createElement('canvas').getContext('2d'); c.drawImage(i, 0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return r > g && r > b ? 'red' : g > b ? 'green' : 'blue' })
  assert.equal(await tone(many.locator('img')), 'green', '대표 사진이 첫 장이 아님')
  await many.click(); const nth = p.locator('.slides > .nth'); await p.locator('.slides img').first().waitFor(); assert.equal(await nth.innerText(), '1 / 3'); await shot('slides')
  await p.locator('.slide-row').evaluate(r => r.scrollTo({ left: r.clientWidth, behavior: 'instant' })); await p.locator('.slides > .nth', { hasText: '2 / 3' }).waitFor()
  await p.getByRole('button', { name: '2번째 사진 크게 보기' }).click(); const big = p.locator('.lightbox'); await big.locator('.nth', { hasText: '2 / 3' }).waitFor()
  const flick = async dx => { await p.mouse.move(200, 400); await p.mouse.down(); await p.mouse.move(200 + dx, 404, { steps: 4 }); await p.mouse.up() }
  await flick(-120); await big.locator('.nth', { hasText: '3 / 3' }).waitFor(); await flick(-120); assert.equal(await big.locator('.nth').innerText(), '3 / 3'); assert.equal(await tone(big.locator('img')), 'blue')
  await p.getByRole('button', { name: '사진 닫기' }).click(); await p.locator('.slides > .nth', { hasText: '3 / 3' }).waitFor()
  await sheet.getByRole('button', { name: '수정', exact: true }).click(); await p.getByRole('button', { name: '1번째 사진 빼기' }).click(); await p.getByRole('button', { name: '저장', exact: true }).click(); await sheet.waitFor({ state: 'detached' }); await many.getByText('사진 2장').waitFor(); assert.equal(await tone(many.locator('img')), 'red')
  // 뺀 사진은 저장소에서도 지워진다. 앨범, 지도, 일기에 남은 사진만 있어야 한다.
  await p.waitForTimeout(300); assert.equal(await p.evaluate(() => new Promise(ok => { const q = indexedDB.open('sundeok-photos'); q.onsuccess = () => { const g = q.result.transaction('photos').objectStore('photos').count(); g.onsuccess = () => { q.result.close(); ok(g.result) } } })), 4)
  // 예전 일기의 사진 한 장도 그대로 보이고, 고쳐도 남는다.
  await p.evaluate(() => new Promise(ok => { const q = indexedDB.open('sundeok-items'); q.onsuccess = () => { const s = q.result.transaction('items', 'readwrite').objectStore('items'), g = s.getAll(); g.onsuccess = () => { const d = g.result.find(i => i.data.title === '사진 많은 날'); d.data = { ...d.data }; delete d.data.photos; const w = s.put(d, d.id); w.onsuccess = () => { q.result.close(); ok() } } } }))
  await p.waitForTimeout(200); await p.reload(); await many.click(); await p.getByRole('button', { name: '사진 크게 보기', exact: true }).waitFor(); assert.equal(await nth.count(), 0); await sheet.getByRole('button', { name: '수정', exact: true }).click(); assert.equal(await p.locator('.photos li:not(.more)').count(), 1); await p.getByRole('button', { name: '저장', exact: true }).click(); await sheet.waitFor({ state: 'detached' }); assert.equal(await tone(many.locator('img')), 'red')
  await many.click(); await sheet.getByRole('button', { name: '수정', exact: true }).click(); await p.getByRole('button', { name: '삭제', exact: true }).click(); await p.getByRole('button', { name: /한 번 더/ }).click(); await many.waitFor({ state: 'detached' }); await p.waitForTimeout(300)
  // 데이트 경로: 순서대로 적고, 바꾸고, 다녀온 곳을 체크한다.
  for (const [title, time] of [['서점', '13:00'], ['전시', '15:00'], ['저녁', '18:30']]) await (await add('/course', '들를 곳', { title, time }))()
  const stops = () => p.locator('.course b').allInnerTexts(); assert.deepEqual(await stops(), ['서점', '전시', '저녁'])
  await dragTo('저녁', '서점', () => shot('drag-course')); assert.deepEqual(await stops(), ['저녁', '서점', '전시']); await dragTo('저녁', '전시'); assert.deepEqual(await stops(), ['서점', '전시', '저녁'])
  // 방향키로도 옮긴다. 제자리에 놓으면 그대로고, 손잡이가 아닌 곳을 끌면 순서가 바뀌지 않는다.
  await p.getByRole('button', { name: '저녁 끌어서 옮기기' }).focus(); await p.keyboard.press('ArrowUp'); assert.deepEqual(await stops(), ['서점', '저녁', '전시']); await dragTo('저녁', '저녁'); assert.deepEqual(await stops(), ['서점', '저녁', '전시'])
  await (await add('/course', '들를 곳', { title: '산책' }))(); assert.deepEqual(await stops(), ['서점', '저녁', '전시', '산책'])
  await p.getByRole('button', { name: '서점 다녀왔어요' }).click(); await p.getByText('4곳 중 1곳 다녀왔어요').waitFor(); await shot('course')
  await p.waitForTimeout(300); await p.reload(); await p.getByText('4곳 중 1곳 다녀왔어요').waitFor(); assert.deepEqual(await stops(), ['서점', '저녁', '전시', '산책'])
  await p.getByRole('button', { name: '다음 날' }).click(); await p.getByText('아직 정한 곳이 없어요').waitFor()
  await visit('/calendar'); await p.locator('a.row', { hasText: '데이트 경로' }).getByText('1 / 4').waitFor()
  // 홈 카드의 한가운데를 눌러도 그 화면으로 간다. 안쪽 체크 버튼은 그대로 동작한다.
  await visit('/'); await p.locator('.tile .korea path').first().waitFor(); const cards = await p.locator('.tile h2 a').evaluateAll(l => l.map(a => a.getAttribute('href'))); assert.equal(cards.length, 14)
  for (const href of cards) {
    await visit('/'); const card = p.locator('.tile', { has: p.locator(`h2 a[href="${href}"]`) }); await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(120)
    // 카드 안에서 버튼이 아닌 자리를 고르게 눌러 본다.
    const miss = await card.evaluate((c, href) => { const r = c.getBoundingClientRect(), bad = []; for (const fx of [.12, .3, .5, .7, .88]) for (const fy of [.1, .3, .5, .7, .92]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (y < 0 || y > innerHeight) continue; const e = document.elementFromPoint(x, y); if (e && c.contains(e) && !e.closest('button, .src') && e.closest('a')?.getAttribute('href') !== href) bad.push(e.className || e.tagName) } return bad }, href)
    assert.deepEqual(miss, [], `${href} 카드에 눌리지 않는 자리가 있음`)
  }
  for (const [sel, to] of [['.now', '#/calendar'], ['.pair figure', '#/album'], ['.peek', '#/diary']]) { await visit('/'); const b = await p.locator(`.tile ${sel}`).first().boundingBox(); await p.locator(`.tile ${sel}`).first().scrollIntoViewIfNeeded(); const at = await p.locator(`.tile ${sel}`).first().boundingBox(); assert.ok(b); await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => location.hash), to) }
  await visit('/'); await p.locator('.tile').getByRole('button', { name: '저녁 다녀왔어요' }).click(); await p.getByText('4곳 중 2곳 다녀왔어요').waitFor(); assert.equal(await p.evaluate(() => location.hash), '#/'); await shot('home-course')
  // 홈 블록 순서: 목록이 화면보다 길면 끝으로 끌 때 따라 움직이고, 바꾼 순서가 저장된다.
  const names = () => p.locator('.order label').allInnerTexts(); await visit('/settings/blocks'); const was = await names(), full = p.viewportSize(); await dragTo(was[2], was[0]); assert.deepEqual(await names(), [was[2], was[0], was[1], ...was.slice(3)]); await dragTo(was[2], was[1]); assert.deepEqual(await names(), was)
  await p.setViewportSize({ width: full.width, height: 460 }); await p.evaluate(() => scrollTo(0, 0)); const tall = await p.evaluate(() => document.documentElement.scrollHeight); const top = await p.getByRole('button', { name: `${was[0]} 끌어서 옮기기` }).boundingBox(); await p.mouse.move(top.x + 20, top.y + 20); await p.mouse.down(); await p.mouse.move(top.x + 20, 300, { steps: 4 }); await p.mouse.move(top.x + 20, 452, { steps: 4 })
  await p.waitForFunction(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2, null, { timeout: 8000 }); await p.waitForTimeout(900); assert.ok(await p.evaluate(() => document.documentElement.scrollHeight) <= tall + 2, '끄는 동안 페이지가 길어짐'); await p.mouse.up(); await p.waitForTimeout(150); const moved = await names(); assert.ok(moved.indexOf(was[0]) >= was.length - 3, '끝까지 끌리지 않음'); assert.deepEqual([...moved].sort(), [...was].sort())
  await p.setViewportSize(full); await p.waitForTimeout(300); await p.reload(); await p.locator('.order label').first().waitFor(); assert.deepEqual(await names(), moved); await p.getByRole('button', { name: `${was[0]} 끌어서 옮기기` }).focus(); for (let i = moved.indexOf(was[0]); i > 0; i--) await p.keyboard.press('ArrowUp'); assert.deepEqual(await names(), was)
  // 정보 아이콘: 누르기 전에는 숨어 있고, 말풍선이 화면 안에 뜨며, 다른 곳을 누르면 닫힌다. 시트 위에서도 보인다.
  for (const [route, before, about, text] of [['/habit', null, '습관', '칸을 누를 때마다'], ['/settings/blocks', null, '블록 순서', '꺼도 기록은'], ['/settings', null, '글꼴과 지도 출처', 'Natural Earth'], ['/', '블록 고르기', '첫 화면에 놓을 블록', '블록을 빼도']]) {
    await visit(route); if (before) await p.getByRole('button', { name: before, exact: true }).click()
    const say = p.locator('.info-tip', { hasText: text }); assert.equal(await say.isVisible(), false); await p.getByRole('button', { name: `${about} 설명`, exact: true }).click(); await say.waitFor()
    const at = await say.boundingBox(), view = p.viewportSize(); assert.ok(at.x >= 0 && at.y >= 0 && at.x + at.width <= view.width && at.y + at.height <= view.height, `${about} 말풍선이 화면 밖`); if (route !== '/settings/blocks') await shot(`info-${route.replaceAll('/', '') || 'sheet'}`)
    await p.mouse.click(at.x + 4, at.y > 200 ? at.y - 90 : at.y + at.height + 60); await say.waitFor({ state: 'hidden' })
  }
  // 말풍선을 닫는 터치는 닫기만 한다. 그 자리에 있던 빼기 버튼은 한 번 더 눌러야 눌린다.
  await visit('/settings'); await visit('/'); await p.getByRole('button', { name: '블록 고르기' }).click(); const away = p.getByRole('button', { name: '날씨 빼기' }); await away.scrollIntoViewIfNeeded(); await p.waitForTimeout(500) // 시트가 다 올라온 뒤에 위치를 잰다
  const spot = await away.boundingBox(); assert.equal(await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'), [spot.x + spot.width / 2, spot.y + spot.height / 2]), '날씨 빼기')
  await p.getByRole('button', { name: '첫 화면에 놓을 블록 설명' }).click(); await p.locator('.sheet .info-tip').waitFor(); await p.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2); await p.locator('.sheet .info-tip').waitFor({ state: 'hidden' }); await p.waitForTimeout(200); assert.equal(await away.count(), 1, '말풍선을 닫다가 블록이 빠짐')
  await p.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2); await p.getByRole('button', { name: '날씨 놓기' }).click(); await away.waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  // 날씨: 각자 자기 동네만 정하고, 두 사람 날씨가 함께 보인다.
  await visit('/weather'); assert.equal(await p.getByRole('button', { name: '내 동네 정하기' }).count(), 1); await p.getByRole('button', { name: '내 동네 정하기' }).click()
  await p.getByRole('button', { name: '저장', exact: true }).click(); await p.getByRole('alert').waitFor()
  await ctx.grantPermissions(['geolocation']); await ctx.setGeolocation({ latitude: 37.5665351, longitude: 126.9779692 }); await p.getByRole('button', { name: '지금 위치로 잡기' }).click(); await p.getByText('위치를 정했어요').waitFor()
  await p.fill('#hname', '하루네'); await shot('town'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' })
  const rainy = p.getByRole('region', { name: '하루의 동네' }); await rainy.getByText('체감 -1°').waitFor(); await rainy.getByText('우산을 챙기면 좋아요').waitFor(); assert.deepEqual([...new Set(asked)], ['37.57,126.98'], '좌표가 뭉뚱그려지지 않음')
  const asB = async who => { await visit('/settings/us'); await p.getByRole('button', { name: who, exact: true }).click() }
  await asB('이든'); await visit('/weather'); await p.getByRole('button', { name: '내 동네 정하기' }).click(); await p.locator('#town').selectOption('부산'); assert.equal(await p.inputValue('#hname'), '부산'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' })
  await p.getByText('이든님 동네가 6° 더 높아요').waitFor(); assert.equal(await p.getByRole('button', { name: '내 동네 바꾸기' }).count(), 1); await shot('weather')
  await asB('하루'); await visit('/'); const wx = p.locator('.tile', { has: p.locator('h2 a[href="#/weather"]') }); await wx.getByText('하루네').waitFor({ timeout: 8000 }).catch(async e => {
    // 실패하면 원인을 알 수 있게 그 순간의 상태를 남긴다.
    const homes = await p.evaluate(() => new Promise(ok => { const q = indexedDB.open('sundeok-items'); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').get('settings'); g.onsuccess = () => { q.result.close(); ok(JSON.stringify(g.result?.data.homes)) } } }))
    await p.screenshot({ path: `tests/shots/${name}-fail.png` }); console.log('주소', await p.evaluate(() => location.hash), '저장값', homes, '카드', JSON.stringify(await wx.allInnerTexts()), '오류', errors.join(' | ')); throw e
  }); await wx.getByText('부산').waitFor(); await wx.getByText('비, -1° / 6°').waitFor(); assert.equal(await wx.locator('.src').getAttribute('href'), 'https://open-meteo.com/'); await shot('home-weather')
  // 날씨 서버가 멈춰도 나머지 화면은 그대로고, 다시 불러올 수 있다.
  const calm = [...errors]; down = true; await p.waitForTimeout(300); await p.reload(); await wx.getByText('날씨를 불러오지 못했어요').first().waitFor(); assert.ok(await p.locator('.tile').count() > 10); await visit('/weather'); const again = rainy.getByRole('button', { name: '다시 불러오기' }); await again.waitFor(); down = false; await again.click(); await rainy.getByText('체감 -1°').waitFor(); errors.splice(0, errors.length, ...calm)
  await visit('/settings/push'); await p.getByText('체험 모드에서는 알림을 쓸 수 없어요').waitFor(); assert.ok(await p.getByRole('switch').isDisabled()); await shot('push')
  // 글을 열면 바로 삭제할 수 있다. 한 번 눌러서는 지워지지 않고, 지운 글은 다시 열어도 없다. 상대방에게는 삭제가 보이지 않는다.
  await (await add('/note', '메모', { title: '지울 메모' }))(); const doomed = p.locator('.notes button', { hasText: '지울 메모' }), erase = sheet.getByRole('button', { name: '삭제', exact: true })
  await asB('이든'); await visit('/note'); await doomed.click(); await sheet.getByText('에 남겼어요').waitFor(); assert.equal(await erase.count(), 0); await p.getByRole('button', { name: '닫기' }).click()
  await asB('하루'); await visit('/note'); await doomed.click(); await erase.click(); await shot('erase'); assert.equal(await doomed.count(), 1); await sheet.getByRole('button', { name: /한 번 더/ }).click(); await doomed.waitFor({ state: 'detached' }); await sheet.waitFor({ state: 'detached' })
  await p.waitForTimeout(300); await p.reload(); await p.locator('.notes button').first().waitFor(); assert.equal(await doomed.count(), 0); assert.equal(await p.locator('.notes button').count(), 1)
  await visit('/calendar'); await p.getByRole('button', { name: '이 날 일정 추가' }).click(); await p.fill('#f-title', '저녁 약속'); await p.getByRole('switch', { name: '데이트하는 날' }).check(); await shot('form'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.locator('.sheet').waitFor({ state: 'detached' }); await shot('calendar')
  // 공휴일과 우리 기념일은 따로 적지 않아도 달력에 뜬다.
  const toMonth = async m => { for (let i = 0; i < 12 && await p.locator('.bar h1').innerText() !== m; i++) await p.getByRole('button', { name: '다음 달' }).click(); assert.equal(await p.locator('.bar h1').innerText(), m) }
  await toMonth('1월'); await p.getByRole('button', { name: /1월 1일, 신정/ }).click(); await p.locator('.row', { hasText: '신정' }).getByText('공휴일').waitFor(); await shot('holiday')
  await toMonth('3월'); await p.getByRole('button', { name: /3월 5일, 생일/ }).click(); await p.locator('button.row', { hasText: '생일' }).getByText('기념일').waitFor()
  await toMonth('6월'); await p.getByRole('button', { name: /6월 20일, \d+주년/ }).waitFor()
  // 옆으로 밀면 달이 넘어가고, 위아래로 움직이면 그대로다.
  const drag = async (dx, dy) => { const b = await p.locator('.cal').boundingBox(), x = b.x + b.width / 2, y = b.y + 100; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await p.mouse.up() }
  for (const [dx, dy, m] of [[-110, 8, '7월'], [110, -8, '6월'], [20, 120, '6월']]) { await drag(dx, dy); await p.locator('.bar h1', { hasText: m }).waitFor() }
  // 미는 동안 달력이 손가락을 따라오고, 살짝 끌었다 놓으면 제자리로 돌아온다.
  const shift = () => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.track')).transform).m41 + document.querySelector('.months').clientWidth)
  await p.waitForTimeout(500); const cal = await p.locator('.cal').boundingBox(), sx = cal.x + 200; await p.mouse.move(sx, cal.y + 100); await p.mouse.down(); await p.mouse.move(sx - 10, cal.y + 100); await p.mouse.move(sx - 70, cal.y + 100, { steps: 5 })
  assert.ok(Math.abs(await shift() + 60) < 12, '달력이 손가락을 따라오지 않음'); await p.waitForTimeout(150); await p.mouse.move(sx - 71, cal.y + 100); await p.mouse.up(); await p.waitForTimeout(500); assert.equal(Math.round(await shift()), 0); assert.equal(await p.locator('.bar h1').innerText(), '6월')
  await visit('/'); await p.getByRole('button', { name: '첫 화면 꾸미기' }).click(); await p.getByLabel('표지 사진 고르기').setInputFiles(file); await p.locator('.hero .cover[src]').waitFor(); await shot('decorate')
  await p.locator('.pieces').getByRole('button', { name: '버킷리스트' }).click(); await p.fill('#tn', '언젠가 꼭'); await p.getByRole('button', { name: '적용' }).click(); await p.getByRole('button', { name: '짙게' }).click(); await shot('piece'); await p.getByRole('button', { name: '닫기' }).click()
  assert.ok(await p.locator('.tile.c-deep', { hasText: '언젠가 꼭' }).isVisible())
  await p.getByRole('button', { name: '오늘 물 마시기' }).click(); assert.equal(await p.getByRole('button', { name: '오늘 물 마시기' }).getAttribute('aria-pressed'), 'false')
  await visit('/'); assert.deepEqual(await p.locator('.top h1 span').allInnerTexts(), ['하루', '이든'])
  await visit('/recap'); await shot('recap'); await visit('/more'); await shot('more'); await visit('/settings'); await shot('settings')
  await visit('/'); await p.reload(); await p.getByText('첫눈 온 날').waitFor(); assert.equal(await p.locator('.tile', { hasText: '언젠가 꼭' }).getByText('새벽 기차 타기').count(), 0); await p.locator('.tile .korea [data-on]').first().waitFor(); await p.locator('.tile .world [data-on]').first().waitFor()
  assert.equal(await p.locator('.tile .korea path').count(), 17)
  await p.locator('.tile .korea').scrollIntoViewIfNeeded(); await shot('home-map'); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `tests/shots/${name}-home-full.png`, fullPage: true }); await shot('home')
  await p.getByRole('button', { name: '일기 한 편 남기기' }).click(); await p.getByRole('heading', { name: '일기 남기기' }).waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  await p.getByRole('button', { name: '블록 고르기' }).click(); await shot('gallery'); await p.getByRole('button', { name: '가계부 빼기' }).click(); await p.getByRole('button', { name: '가계부 놓기' }).waitFor(); await p.getByRole('button', { name: '닫기' }).click()
  assert.equal(await p.locator('.mosaic h2', { hasText: '가계부' }).count(), 0)
  // 상대방으로 바꾸면 내가 남긴 기록이 소식에 보이고, 읽으면 표시가 사라진다.
  await p.getByRole('button', { name: '첫 화면 꾸미기' }).click(); await p.getByRole('button', { name: '사진 빼기' }).click(); await p.getByRole('button', { name: '닫기' }).click()
  await visit('/settings/us'); await p.getByRole('button', { name: '이든', exact: true }).click(); await visit('/'); assert.deepEqual(await p.locator('.top h1 span').allInnerTexts(), ['이든', '하루']); await p.getByRole('link', { name: '소식, 새 소식 있음' }).click(); await p.getByText('광안리').waitFor(); await shot('news')
  // 종류를 고르면 그 기록만 남고, 개수가 맞는다.
  const kinds = p.getByRole('group', { name: '종류' }), total = Number(await kinds.getByRole('button', { name: /^전체/ }).locator('small').innerText()); let sum = 0
  for (const b of await kinds.getByRole('button').all()) { const n = Number(await b.locator('small').innerText()); await b.click(); assert.equal(await p.locator('.page .row').count(), n); assert.equal(await b.getAttribute('aria-pressed'), 'true'); if (!(await b.innerText()).startsWith('전체')) sum += n }
  assert.equal(sum, total); await kinds.getByRole('button', { name: /^데이트 경로/ }).click(); await shot('news-kind'); assert.equal(await p.getByText('광안리').count(), 0); await kinds.getByRole('button', { name: /^세계 지도/ }).click(); await p.getByText('교토').waitFor(); await kinds.getByRole('button', { name: /^전체/ }).click()
  await visit('/'); await p.getByRole('link', { name: '소식', exact: true }).waitFor()
  await visit('/settings/theme'); await shot('theme')
  for (const [n, f] of [['풀밭', 'meadow'], ['맑은 날', 'sea'], ['복숭아', 'plum'], ['흰 종이', 'paper'], ['색종이', 'collage'], ['레트로 웹', 'retro']]) { await visit('/settings/theme'); await p.getByRole('button', { name: n, exact: true }).click(); await visit('/'); assert.equal(await p.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Galmuri')), f === 'retro'); await shot(`mood-${f}`); if (f === 'retro') await p.locator('.duckboat').waitFor(); else assert.equal(await p.locator('.duckboat').count(), 0)
    if (f === 'collage') { await p.getByRole('button', { name: '종이 인형 톡 건드리기' }).click(); await p.locator('.friends[data-pose=love] .scrap').first().waitFor(); await shot('friends'); await p.locator('.friends:not([data-pose])').waitFor() } }
  // 레트로 웹 홈의 오리배는 누를 때마다 다른 반응을 보이고 잠시 뒤 잠잠해진다.
  const duck = p.getByRole('button', { name: '오리배 톡 건드리기' }), bubble = p.locator('.say'); await duck.click(); await bubble.waitFor(); const first = await bubble.innerText(); await duck.click(); await p.waitForTimeout(150); assert.notEqual(await bubble.innerText(), first); await shot('duck'); await bubble.waitFor({ state: 'detached' })
  await p.getByRole('button', { name: '노을 그림 톡 건드리기' }).click(); await shot('sunset')
  await visit('/map'); await p.locator('.korea path', { hasText: '강원' }).click(); await p.locator('.picked image').waitFor(); assert.equal(await p.locator('.korea [data-sel]').evaluate(e => getComputedStyle(e).fill), 'rgb(255, 216, 74)'); await shot('pick')
  // 다음에 열 때는 기록을 불러오기 전부터 고른 테마가 보인다.
  const before = [...errors]; await p.route('**/assets/index-*.js', r => r.abort()); await p.goto(`${base}/?boot`, { waitUntil: 'domcontentloaded' }); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'retro'); await p.unroute('**/assets/index-*.js'); errors.splice(0, errors.length, ...before); // 일부러 막은 파일의 오류만 뺀다
  await p.goto(`${base}/`)
  await visit('/settings/theme'); await p.getByRole('button', { name: '밤' }).click(); await visit('/'); await shot('night'); await visit('/settings/blocks'); await shot('blocks')
  // 글을 누르면 내용이 먼저 나온다. 지금은 상대방이라 수정 버튼이 없고, 쓴 사람으로 바꾸면 보인다.
  const edit = sheet.getByRole('button', { name: '수정', exact: true })
  for (const [route, target] of [['/diary', '.entry'], ['/album', '.album button'], ['/food', '.row .grow'], ['/bucket', '.row .grow'], ['/money', 'button.row'], ['/note', '.notes button'], ['/culture', 'button.row']]) {
    await visit(route); await p.locator(target).first().click(); await sheet.getByText(/에 남겼어요/).waitFor(); assert.equal(await sheet.locator('form').count(), 0, route); assert.equal(await edit.count(), 0, `${route}: 남의 글에 수정 버튼`); await p.getByRole('button', { name: '닫기' }).click(); await sheet.waitFor({ state: 'detached' })
  }
  await visit('/settings/us'); await p.getByRole('button', { name: '하루', exact: true }).click(); await visit('/album'); await p.locator('.album button').first().click(); await sheet.locator('img.photo').waitFor(); await edit.waitFor(); await shot('view-photo')
  // 사진을 누르면 사진만 크게 보이고, 사진을 누르면 그대로, 바깥을 누르면 읽기 화면으로 돌아온다.
  const light = p.locator('.lightbox'), scale = () => light.locator('.zoomed').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a)
  await p.getByRole('button', { name: '사진 크게 보기' }).click(); await light.locator('img').waitFor(); await p.waitForTimeout(300); const area = await light.locator('.zoomed').boundingBox(); assert.ok(area.width >= opts.viewport.width - 1, '사진이 화면 너비를 채우지 않음'); await shot('lightbox')
  const mid = [area.x + area.width / 2, area.y + area.height / 2]; await p.mouse.click(...mid); await p.waitForTimeout(400); assert.equal(await light.count(), 1); await p.mouse.dblclick(...mid); await p.waitForTimeout(350); assert.equal(await scale(), 2.5); await p.mouse.dblclick(...mid); await p.waitForTimeout(350); assert.equal(await scale(), 1)
  await p.mouse.click(40, area.y - 60); await light.waitFor({ state: 'detached' }); assert.equal(await edit.count(), 1)
  await visit('/diary'); await p.getByText('첫눈 온 날').click(); await sheet.getByText('우산 하나로').waitFor(); await shot('view-diary'); await edit.click(); await p.getByRole('heading', { name: '일기 고치기' }).waitFor(); await p.getByRole('button', { name: '삭제', exact: true }).click(); await p.getByRole('button', { name: /한 번 더/ }).click(); await p.locator('.entry').waitFor({ state: 'detached' })
  assert.deepEqual(errors, [], `${name} 콘솔 오류`)
  console.log(`${name}: 통과`); await b.close()
}
