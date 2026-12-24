// Weekly own-best chase and boss souvenirs (owner 22 Dec 2026): both are honour and looks only. Run: node tests/check-chase.mjs
import { createServer } from 'vite'
import { readFileSync, existsSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const C = await s.ssrLoadModule('/src/lib/chase.js'), S = await s.ssrLoadModule('/src/lib/souvenir.js'), N = await s.ssrLoadModule('/src/lib/nightmare.js')
  const seen = {}
  for (let w = 1; w <= 52; w++) { const wk = `2027-W${String(w).padStart(2, '0')}`, g = C.gamesOfWeek(wk); ok(g.length === 3 && new Set(g).size === 3 && g.every((x) => C.GAME_TH[x]), `three different games in ${wk}`); ok(JSON.stringify(g) === JSON.stringify(C.gamesOfWeek(wk)), 'the same all week'); g.forEach((x) => (seen[x] = (seen[x] || 0) + 1)) }
  ok(Object.keys(seen).length === 10 && Math.min(...Object.values(seen)) >= 6, `every game comes round ${JSON.stringify(seen)}`)
  ok(C.gamesOfWeek('2026-12-21').every((x) => C.CHASE_GAMES.includes(x)) && !C.gamesOfWeek('2026-12-21').some((x) => x === 'sky' || x === 'pinball'), 'the running week keeps its three picks, played as the new games')
  let rec = {}; rec.wk = C.chaseScore(rec, 'A', 100); ok(rec.wk.mark === 0 && C.beaten(rec.wk), 'the first week sets the mark')
  rec.wk = C.chaseScore(rec, 'A', 60); ok(rec.wk.best === 100, 'a worse round keeps the best')
  rec.wk = C.chaseScore(rec, 'B', 90); ok(rec.wk.mark === 100 && !C.beaten(rec.wk), 'next week must beat last week')
  rec.wk = C.chaseScore(rec, 'B', 101); ok(C.beaten(rec.wk), 'one point more is enough')
  ok(C.weekRow(rec, 'D').mark === 101, 'a skipped week keeps the last mark')
  const src = readFileSync('src/lib/rpg.js', 'utf8'), i = src.indexOf('const arcadeRecord'), body = src.slice(i, src.indexOf('/* ---- คลังช่าง', i))
  ok(!/fiat|gold|pay\(|tickets|bag/i.test(body), 'a record never pays money or tickets (one shard a day at most, bench.js)')
  ok(!/fiat|gold(?!en)|happy/i.test(readFileSync('src/lib/chase.js', 'utf8')), 'no money in the chase')
  const f = { bossKills: { [S.SOUVENIRS[0].map]: 1, [S.SOUVENIRS[1].map]: 3, [S.SOUVENIRS[2].map]: 1, [S.SOUVENIRS[3].map]: 1 } }
  for (const x of S.SOUVENIRS) ok(existsSync(`public/sprites/mon_${x.id}.png`), `${x.id} has art`)
  ok(S.souvToggle({}, S.SOUVENIRS[0].id).length === 0, 'an unbeaten boss gives no statue')
  for (let k = 0; k < 4; k++) f.souv = S.souvToggle(f, S.SOUVENIRS[k].id)
  ok(f.souv.length === 3 && !f.souv.includes(S.SOUVENIRS[0].id), 'at most three; the oldest steps aside')
  f.souv = S.souvToggle(f, S.SOUVENIRS[1].id); ok(f.souv.length === 2, 'a tap takes it down')
  ok(!S.souvGold(f, S.SOUVENIRS[1]) && S.souvGold({ ...f, nm: { best: { [S.SOUVENIRS[1].map]: N.NM_STARS } } }, S.SOUVENIRS[1]), 'gold only with all nightmare stars')
} catch (e) { fails++; console.log('FAIL', e.stack) }
await s.close(); console.log(`${n - fails}/${n} chase and souvenir checks passed`); process.exit(fails ? 1 : 0)
