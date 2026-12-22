// ดวงวันนี้: the one-page view must only repeat what the three systems say. Run: node tests/check-fortune.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
try {
  const D = await s.ssrLoadModule('/src/lib/fortune/daily.js'), B = await s.ssrLoadModule('/src/lib/fortune/bazi.js'), T = await s.ssrLoadModule('/src/lib/fortune/taksa.js'), X = await s.ssrLoadModule('/src/lib/fortune/taksaTopics.js')
  const topics = JSON.parse(src('lib/fortune/tarotTopics.json')), px = src('components/px.jsx')
  ok(D.WEATHER.length === B.RATE.length, 'one weather per level'); for (const w of D.WEATHER) ok(px.includes(`"${w.icon}":`), `icon ${w.icon}`)
  // same level everywhere a score is shown in words
  for (let v = -3; v <= 3; v += 0.1) { const x = Math.round(v * 10) / 10; ok(D.WEATHER[D.taksaLevel(x)].id === { ดีมาก: 'sun', ดี: 'fair', 'กลาง ๆ': 'cloud', ระวัง: 'rain', ควรใส่ใจมาก: 'storm' }[T.scoreText(x)], `star level at ${x}`) }
  // the 13 double hours cover the day once
  let at = 0; for (let h = 0; h < 13; h++) { const [a, b] = D.hourSpan(h); ok(a === at && b > a, `hour ${h}`); at = b } ok(at === 24, 'dial closes at midnight')
  for (const [date, time, unknownTime] of [['1990-01-01', '08:30'], ['1985-06-15', '23:40'], ['2000-12-31', '', true], ['1972-02-04', '03:10']]) for (const now of ['2026-12-22T14:20:00Z', '2026-12-22T17:30:00Z', '2027-02-04T16:59:00Z', '2026-07-01T05:00:00Z']) {
    const ms = Date.parse(now), birth = { date, time, unknownTime, sex: 'm' }, d = D.daily(birth, ms), N = B.natal(birth), c = B.dayIdx(d.p.y, d.p.m, d.p.d), tag = `${date} @ ${now}`
    ok(`${d.p.y}-${String(d.p.m).padStart(2, '0')}-${String(d.p.d).padStart(2, '0')}` === new Date(ms + 7 * 36e5).toISOString().slice(0, 10), `Bangkok day ${tag}`)
    ok(d.lvl === B.rate(N, c, { label: 'วัน' }).lvl && d.week[0].lvl === d.lvl && d.week.length === 7, `day level is the BaZi one ${tag}`)
    ok(d.rows.map((r) => r.id).join() === 'work,money,love,health', `four topics ${tag}`)
    const [a, b] = D.hourSpan(d.nowH); ok(d.p.h >= a && d.p.h < b, `the hand points into the current hour ${tag}`)
    ok(d.good.every((x) => d.hours.filter((h) => D.hourSpan(h.h)[0] >= x.from && D.hourSpan(h.h)[1] <= x.to).every((h) => h.lvl >= 3)) && d.care.every((x) => d.hours.filter((h) => D.hourSpan(h.h)[0] >= x.from && D.hourSpan(h.h)[1] <= x.to).every((h) => h.lvl <= 1)), `stretches hold only their own kind ${tag}`)
    ok(d.good.reduce((t, x) => t + x.to - x.from, 0) === d.hours.filter((h) => h.lvl >= 3).reduce((t, h) => t + D.hourSpan(h.h)[1] - D.hourSpan(h.h)[0], 0), `no good hour is lost ${tag}`)
    const st = d.star; ok(st && st.at.sub.start <= ms && ms < st.at.sub.end && JSON.stringify(st.rows) === JSON.stringify(X.taksaTopics(st.at.main.planet, st.at.sub.planet, st.bp)), `star rows are the full page's rows ${tag}`)
  }
  ok(D.nextStretch([{ from: 1, to: 3 }, { from: 9, to: 13 }], 5).from === 9 && D.nextStretch([{ from: 1, to: 3 }], 5) === null, 'next stretch')
  // a warning headline is never shown green
  for (const c of Object.values(topics)) for (const o of ['upright', 'reversed']) for (const [h] of c[o]) if (/ระวัง|อย่า/.test(h.slice(0, 6))) ok(D.signOf(h) === 'care', `warning shown as warning: ${h}`)
  ok(D.signOf('ดีสำหรับเสนอไอเดีย') === 'go' && D.signOf('ยังไม่มีประเด็นความรักเด่น') === 'calm' && D.signOf('ค่อย ๆ เพิ่มความหนัก') === 'slow', 'signs')
  const today = src('components/fortune/TodayTab.jsx'), tarot = src('components/fortune/TarotTab.jsx'), shell = src('screens/Fortune.jsx')
  ok(/แต่ละศาสตร์อาจบอกต่างกัน/.test(today) && !/average|รวมคะแนน/.test(today), 'the systems are shown side by side, not mixed'); ok(/drawCard\(\)/.test(tarot) && /if \(phase !== 'fan' \|\| tarot\[today\]\) return/.test(tarot), 'one fair card a day'); ok(!/ซื้อ|ขาย|หุ้น|พอร์ต/.test(today + shell), 'no buy or sell advice')
} finally { await s.close() }
console.log(`fortune: ${n - fails}/${n}`); process.exit(fails ? 1 : 0)
