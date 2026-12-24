/** 30, 90 and 180 days of the game hall: what he holds, what he has built, how much the hunt gains. node tests/play/bench-sim.mjs */
import { createServer } from 'vite'
const S = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' }), B = await S.ssrLoadModule('/src/lib/bench.js'), V = await S.ssrLoadModule('/src/lib/services.js')
const WHO = { 'เล่นน้อย': { habits: 1, runs: 2, g: { fail: .3, B: .5, A: .17, S: .03 }, lands: 3 }, 'เล่นกลาง': { habits: 3, runs: 5, g: { fail: .15, B: .4, A: .33, S: .12 }, lands: 5 }, 'เล่นเต็ม': { habits: 6, runs: 8, g: { fail: .05, B: .2, A: .45, S: .3 }, lands: 8 } }
const roll = (o) => { let x = Math.random(); for (const [k, v] of Object.entries(o)) if ((x -= v) < 0) return k; return 'B' }
const out = {}
for (const [name, w] of Object.entries(WHO)) for (const N of [30, 90, 180]) {
  let f = { bench: {}, shards: 0, eq: { bag: [] } }, shards = 0, gear = 0, epic = 0, drinks = 0, fiat = 0, k = 0; const R = 30; let first = { ench5: [], awake: [] }, sum = {}
  const acc = { shards: 0, gear: 0, epic: 0, stars: 0, drinks: 0, fiat: 0, up: 0, lv: 0, moves: 0, raw: {}, left: {} }
  for (let rep = 0; rep < R; rep++) {
    f = { bench: {}, eq: { bag: [] } }; let aw = [0, 0, 0, 0], sh0 = 0; gear = epic = drinks = fiat = 0; const map = () => B.LANDS[Math.min(w.lands - 1, Math.floor(Math.random() * w.lands))]
    for (let d = 1; d <= N; d++) {
      const day = `d${d}`
      for (let i = 0; i < w.runs; i++) { const game = B.GAMES[k++ % B.GAMES.length], opens = B.LANDS.slice(0, w.lands).filter((m) => !B.stageWhy(f, game, m, B.LANDS.slice(0, w.lands))), m = opens[opens.length - 1] || 'meadow', gr = roll(w.g), x = B.settle(f, { game, map: Math.random() < .5 ? m : map() && opens[Math.floor(Math.random() * opens.length)], stage: true, q: { fail: .2, B: .6, A: .82, S: .95 }[gr], won: gr !== 'fail', grade: gr === 'fail' ? 'D' : gr, mission: Math.random() < (gr === 'S' ? .6 : gr === 'A' ? .35 : .1), brew: Object.keys(B.POTIONS)[d % 6] }, { day, habits: w.habits }); if (x) f = x.f }
      // uses, the way a sensible player would
      const go = (fn, ...a) => { const r = B[fn](f, ...a); if (r) f = r.f; return r }
      const b = () => B.benchOf(f); const pk = Object.keys(b().pot).find((p) => b().pot[p] > 0); if (pk && go('drink', pk, day, `d${d + 1}`)) drinks++
      f = { ...f, bench: { ...f.bench, drink: null } }
      if (!Object.keys(b().wp).length) go('forgeWeapon', { k: 'sword', el: 'fire', grade: 'A' }); const u = Object.keys(b().wp)[0]; if (u) { go('enchant', u); go('polish', u); go('secondRune', u, 'ice') }
      for (const mv of Object.keys(B.MOVES)) go('buyTool', 'move', mv); for (const id of Object.keys(B.UPS)) go('buyUp', id)
      for (const [g, l] of Object.entries(B.TOOLS)) for (const t of l) if (b().it && Object.entries(t.cost || {}).every(([k2, n]) => (b().it[k2] || 0) >= n + 4)) go('buyTool', g, t.id)
      for (let i = 0; i < 4; i++) { const c = B.awakeCost(aw[i]); if (c && (b().it.core || 0) >= c) { go('useItem', 'core', c); aw[i]++ } }
      if (d % 7 === 0) for (const k2 of Object.keys(B.ITEMS)) while ((b().it[k2] || 0) > 40) go('heap', k2, B.LANDS[w.lands - 1])
      for (const mm of B.LANDS) if ((b().part[mm] || 0) >= B.GEAR_PARTS) { const r = B.makeGear(f, { map: mm, kind: 'sword', grade: roll({ C: .4, A: .4, S: .2 }) }, { bagMax: 9999 }); if (r) { f = r.f; gear++; fiat += B.gearFiat(mm); if (r.it.r >= 2) epic++ } }
    }
    const b = B.benchOf(f); acc.shards += f.eq?.shards || 0; acc.gear += gear; acc.epic += epic; acc.drinks += drinks; acc.fiat += fiat; acc.stars += B.GAMES.reduce((t, g) => t + B.starsIn(f, g), 0); acc.up += Object.values(b.up).reduce((a, x) => a + x, 0); acc.lv += Math.max(0, ...Object.values(b.wp).map((x) => x.lv)); acc.moves += Object.keys(b.own).length; acc.aw = (acc.aw || 0) + aw.reduce((a, x) => a + x, 0)
    for (const [a, v] of Object.entries(B.benchRaw(f, 'zz'))) acc.raw[a] = (acc.raw[a] || 0) + v; for (const [a, v] of Object.entries(b.it)) acc.left[a] = (acc.left[a] || 0) + v
  }
  const m = (x) => Math.round((x / R) * 10) / 10
  console.log(`${name} ${N} วัน: เศษ ${m(acc.shards)} (${Math.round(acc.shards / R / N * 10) / 10}/วัน) · ชุด ${m(acc.gear)} (Epic+ ${m(acc.epic)}) ค่าประกอบ ${m(acc.fiat)} · ดาว ${m(acc.stars)}/240 · อาคม ${m(acc.lv)} · อัปเกรด ${m(acc.up)}/${Object.values(B.UPS).reduce((a, u) => a + u.cost.length, 0)} · ของพก+ท่า ${m(acc.moves)} · ปลุกพลัง ${m(acc.aw)}/20 · ยา ${m(acc.drinks)}`)
  console.log('   ตอนล่า (ไม่รวมยา):', Object.entries(acc.raw).map(([a, v]) => `${a} ${m(v)}/${V.V2_CAP[a] ?? V.V2_CAP.kind}`).join(' · '), '\n   เหลือ:', Object.entries(acc.left).map(([a, v]) => `${a} ${m(v)}`).join(' '))
}
await S.close()
