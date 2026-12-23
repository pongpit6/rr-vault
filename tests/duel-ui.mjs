// Crystal Duel board (FB-01) in a real browser: dice → mulligan → a whole match played through the screen
// (cards from the hand, attacks, every target / mode pick, reactions) on a phone portrait, a phone landscape
// and a desktop size. Fails on any page error, an overflowing page, or a match that does not finish.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { chromium } = await import(process.env.LORE_PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ headless: true, ...(process.env.LORE_CHROME ? { executablePath: process.env.LORE_CHROME } : {}) })
await mkdir('test-results', { recursive: true })
const sizes = [[390, 844, 'shadow', 'quests'], [844, 390, 'r64_tribal_pack', 'hybrid_swamp_burn'], [1280, 800, 'materials', 'grave']]
for (const [w, h, me, foe] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  await ctx.route('**/*', (route) => { const u = new URL(route.request().url()); return u.hostname === '127.0.0.1' || u.hostname === 'localhost' ? route.continue() : route.abort() })
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`http://127.0.0.1:4173/tests/duel-preview.html?me=${me}&foe=${foe}&level=4&seed=${w}`)
  await page.getByTestId('duel-dice').waitFor()
  await page.getByTestId('dice-even').click(); await page.getByTestId('dice-roll').click()
  await page.getByTestId('dice-result').waitFor()
  if (await page.getByTestId('dice-first').count()) await page.getByTestId('dice-first').click(); else await page.getByTestId('dice-go').click()
  // the opening hand is chosen on the board itself: a tap marks, a second tap unmarks, the cards never leave the screen
  await page.getByTestId('duel-mulligan').waitFor(); assert.equal(await page.getByTestId('duel-board').count(), 1, 'the hand is chosen on the board, not on a screen of its own')
  const goTxt = () => page.getByTestId('mull-go').innerText()
  assert.match(await goTxt(), /เก็บไว้ทั้งหมด/); await page.getByTestId('mull-0').click(); await page.getByTestId('mull-1').click(); assert.match(await goTxt(), /เปลี่ยน 2 ใบ/)
  await page.waitForTimeout(350); for (let i = 0; i < 5; i++) { const b = await page.getByTestId(`mull-${i}`).boundingBox(); assert.ok(b.x > -b.width * 0.12 && b.x + b.width < w + b.width * 0.12 && b.y < h, `opening card ${i} is on the screen at ${w}x${h}`) }
  await page.screenshot({ path: `test-results/duel-hand-${w}x${h}.png` })
  await page.getByTestId('mull-1').click(); assert.match(await goTxt(), /เปลี่ยน 1 ใบ/); await page.getByTestId('mull-go').click()
  assert.equal(await page.getByTestId('duel-mulligan').count(), 0); assert.match(await page.getByTestId('duel-cast').innerText(), /รอบแรกยังไม่นับแต้ม/)
  // every card on the table stays in the middle of its slot, whatever has been animated on it; nothing stray is printed beside it
  await page.evaluate(() => { window.__off = []; window.__seen = 0; window.__cast = new Set(); window.__win = 0; setInterval(() => {
    const c = document.querySelector('[data-testid=duel-cast]'); if (c) window.__cast.add(c.dataset.tone); if (document.querySelector('[data-testid=round-winner]')) window.__win++
    for (const s of document.querySelectorAll('[data-slot*="-u-"]')) { const q = s.querySelector('[data-duelcard]'); if (!q || s.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && !(a.effect?.getTiming().iterations > 1))) continue
      const a = s.getBoundingClientRect(), b = q.getBoundingClientRect(); window.__seen++; if (Math.abs(b.x + b.width / 2 - a.x - a.width / 2) > 5) window.__off.push([s.dataset.slot, Math.round(b.x + b.width / 2 - a.x - a.width / 2)])
      if ([...s.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) window.__off.push('stray text') } }, 120) })
  let plays = 0, attacks = 0, picks = 0
  // drag & drop: a playable unit card dropped on our middle lane lands there
  if (w === 1280) {
    for (let t = 0; t < 40 && (await page.getByTestId('duel-board').getAttribute('data-myturn')) !== '1'; t++) { if (await page.getByTestId('duel-skip').count()) await page.getByTestId('duel-skip').click(); await page.waitForTimeout(150) }
    const tgt = await page.getByTestId('unit-me-1').boundingBox()
    for (let i = 0; i < 8; i++) {
      const h = page.getByTestId(`hand-${i}`); if (!(await h.count())) break
      if (!(await h.locator('xpath=..').getByText('เล่นได้').count())) continue
      const b = await h.boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down()
      await page.mouse.move(b.x + 30, b.y - 60, { steps: 4 }); await page.mouse.move(tgt.x + tgt.width / 2, tgt.y + tgt.height / 2, { steps: 8 }); await page.mouse.up()
      if (await page.getByTestId('duel-skip').count()) await page.getByTestId('duel-skip').click()
      if ((await page.getByTestId('unit-me-1').innerText()).trim()) { plays++; break }
      if (await page.getByTestId('detail-close').count()) await page.getByTestId('detail-close').click()
    }
    assert.ok((await page.getByTestId('unit-me-1').innerText()).trim(), 'a dragged unit card lands on the lane')
  }
  for (let step = 0; step < 500; step++) {
    if (await page.getByTestId('duel-result').count()) break
    if (await page.getByTestId('duel-skip').count()) { await page.getByTestId('duel-skip').click(); continue }
    const choice = page.locator('[data-testid^=choice-]')
    if (await choice.count()) { picks++; await choice.locator('button').first().click(); continue }
    const hot = page.locator('.duel-hot')
    if (await hot.count()) { picks++; await hot.first().click(); continue }
    if (await page.getByTestId('duel-board').getAttribute('data-myturn') !== '1') { await page.waitForTimeout(150); continue }
    let did = false
    const n = await page.locator('[data-testid^=hand-]').count()
    for (let i = 0; i < n && !did; i++) {
      const card = page.getByTestId(`hand-${i}`)
      if (!(await card.locator('xpath=..').getByText('เล่นได้').count())) continue
      await card.click()
      if (w !== 844 && !plays) { // the big card: whole card in view, details beside it (or under it on a phone)
        await page.waitForTimeout(360) // it grows out of the touched card first
        const c = await page.getByTestId('card-big').boundingBox(), d = await page.getByTestId('detail-rules').boundingBox()
        assert.ok(c.y >= 0 && c.y + c.height <= h && c.height > h * 0.36, `the whole card is shown big at ${w}x${h}`); assert.ok(w > h ? d.x > c.x + c.width * 0.9 : d.y > c.y + c.height * 0.9, 'details stand beside the card, not on it')
      }
      if (await page.getByTestId('play-card').count()) { await page.getByTestId('play-card').click(); plays++; did = true } else await page.getByTestId('detail-close').click()
    }
    for (let l = 0; l < 3 && !did; l++) {
      const u = page.getByTestId(`unit-me-${l}`)
      if (!(await u.getByText('✦', { exact: true }).count())) continue
      await u.click()
      if (await page.getByTestId('do-attack').count()) { await page.getByTestId('do-attack').click(); attacks++; did = true } else if (await page.getByTestId('detail-close').count()) await page.getByTestId('detail-close').click()
    }
    if (!did) await page.getByTestId('duel-end').click()
    if (step === 6) await page.screenshot({ path: `test-results/duel-${w}x${h}.png` })
  }
  await page.getByTestId('duel-result').waitFor()
  const seen = await page.evaluate(() => ({ off: window.__off.slice(0, 5), n: window.__seen, cast: [...window.__cast], win: window.__win }))
  assert.deepEqual(seen.off, [], `cards sit in their slots at ${w}x${h}`); assert.ok(seen.n > 20, 'cards were watched'); assert.ok(seen.cast.length > 1, `the forecast follows the board (${seen.cast})`)
  const done = await page.evaluate(() => window.__done)
  assert.ok(done && ['win', 'loss', 'draw'].includes(done.res), `match finished at ${w}x${h}`)
  assert.ok(plays > 0 && picks >= 0, `cards were played at ${w}x${h}`)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no horizontal overflow at ${w}x${h}`)
  assert.deepEqual(errors, [], `page errors at ${w}x${h}`)
  console.log(`duel-ui ${w}x${h}: ${done.res} ${done.rep.score.join('-')} · ${plays} plays · ${attacks} attacks · ${picks} picks`)
  await ctx.close()
}
// mouse over a card in hand: a short note, gone when the mouse leaves; every leader has a scene with a picture, made for its kind of power
{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), miss = []
  page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/sprites/')) miss.push(r.url()) })
  await page.goto('http://127.0.0.1:4173/tests/duel-preview.html?me=rush&foe=fort&level=1&seed=7'); await page.getByTestId('dice-even').click(); await page.getByTestId('dice-roll').click(); await page.getByTestId('dice-result').waitFor()
  await (await page.getByTestId('dice-first').count() ? page.getByTestId('dice-first') : page.getByTestId('dice-go')).click()
  await page.getByTestId('mull-2').hover(); await page.getByTestId('card-tip').waitFor(); assert.match(await page.getByTestId('card-tip').innerText(), /มานา/); await page.mouse.move(640, 60); await page.waitForTimeout(150); assert.equal(await page.getByTestId('card-tip').count(), 0)
  await page.getByTestId('mull-go').click(); await page.waitForTimeout(3000)
  const r = await page.evaluate(async () => {
    const fx = await import('/src/components/duelFx.js'), L = await import('/src/components/duelLeader.js'), { default: C } = await import('/src/lib/duel/cards.json'), t = document.querySelector('[data-testid=duel-board]'), out = []
    for (const c of (Array.isArray(C) ? C : C.cards ?? Object.values(C)).filter((x) => x.kind === 'leader' || x.type === 'leader' || x.leader)) { fx.play({ type: 'leader', side: 0, card: c.id }, { H: 0, table: t }); const e = [...t.querySelectorAll('.duel-cine')].at(-1), art = e && getComputedStyle(e.querySelector('.duel-cine-art')).backgroundImage.match(/url\("([^"]+)/)?.[1]; const ok = art && await new Promise((q) => { const i = new Image(); i.onload = () => q(true); i.onerror = () => q(false); i.src = art }); out.push([c.id, e?.dataset.kind, !!ok, L.kindOf(c.id)]); t.querySelectorAll('.duel-cine').forEach((x) => x.remove()) }
    return out })
  assert.ok(r.length >= 31, `all leaders tried (${r.length})`); assert.deepEqual(r.filter((x) => !x[1] || !x[2]), [], 'every leader has a scene and a picture'); assert.ok(new Set(r.map((x) => x[1])).size >= 9, 'scenes differ by the kind of power'); assert.deepEqual(miss, [])
  console.log(`duel-ui leaders ${r.length} scenes · ${new Set(r.map((x) => x[1])).size} kinds`)
}
// the big card: drawn, comes to rest facing the reader, drags round, flips on a tap, and never shows a broken picture
{
  const page = await (await browser.newContext({ viewport: { width: 390, height: 900 } })).newPage(), errors = [], miss = []
  page.on('pageerror', (e) => errors.push(e.message)); page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/sprites/')) miss.push(r.url()) })
  await page.goto('http://127.0.0.1:4173/tests/card-preview.html?big=red_dragon&albig=wolf&w=300&ids=wolf_glow,map_forest,tarot_maj_02&al=wolf_glow')
  const cv = page.getByTestId('card-3d').first(), yaw = async () => +(await cv.getAttribute('data-yaw'))
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=card-3d]')].every((c) => c.dataset.on === '1'), null, { timeout: 30000 })
  const inked = () => cv.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n / (d.length / 4) })
  assert.ok(await inked() > 0.5, 'the card fills its canvas')
  await page.waitForTimeout(14000); assert.ok(Math.abs(await yaw()) < 0.02, `the card rests facing the reader (${await yaw()})`)
  const b = await cv.boundingBox()
  await page.mouse.move(b.x + 40, b.y + 150); await page.mouse.down(); await page.mouse.move(b.x + 215, b.y + 150, { steps: 8 }); await page.waitForTimeout(150)
  assert.ok(Math.abs(await yaw()) > 1, `a drag turns the card (${await yaw()})`); assert.ok(await inked() > 0.02, 'still drawn while turned')
  await page.mouse.up(); await page.waitForTimeout(6000)
  assert.deepEqual([errors, miss], [[], []], 'no errors, no missing pictures'); console.log('duel-ui big card ok')
}
await browser.close()
