// Crystal Duel weekly league: where players of different skill end up, and what the league pays. Run: node tests/duel-league-sim.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
const G = await sv.ssrLoadModule('/src/lib/duel/league.js'), C = await sv.ssrLoadModule('/src/lib/duel/collection.js')
const SKILL = { 'มือใหม่': { 1: 0.55, 2: 0.35, 3: 0.25, 4: 0.15 }, 'ทั่วไป': { 1: 0.7, 2: 0.5, 3: 0.4, 4: 0.3 }, 'เก่ง': { 1: 0.85, 2: 0.65, 3: 0.55, 4: 0.45 } }
const rnd = C.rngOf(777), WEEKS = 26, RUNS = 200
for (const [skill, p] of Object.entries(SKILL)) for (const perDay of [2, 5]) {
  const at = Array(5).fill(0), first = Array(5).fill(0); let coin = 0, packs = 0
  for (let run = 0; run < RUNS; run++) {
    let L = G.emptyLeague('w0'); const reached = Array(5).fill(null)
    for (let wk = 1; wk <= WEEKS; wk++) {
      for (let day = 0; day < 7; day++) for (let k = 0; k < perDay; k++) {
        const x = rnd(), lv = G.RANKS[L.rank].level, res = x < p[lv] ? 'win' : x < p[lv] + 0.07 ? 'draw' : 'loss'
        L = G.addResult(L, res, `d${wk}-${day}`)
      }
      const r = G.rollLeague(L, `w${wk}`); L = r.L; coin += r.settled.coin; packs += r.settled.packs
      if (reached[L.rank] == null) reached[L.rank] = wk
    }
    at[L.rank]++; reached.forEach((w, i) => { if (w != null) first[i] += w })
  }
  const pct = (n) => `${Math.round(n / RUNS * 100)}%`
  console.log(`${skill} ${perDay} ตา/วัน: หลัง ${WEEKS} สัปดาห์ อยู่ ${G.RANKS.map((r, i) => `${r.name} ${pct(at[i])}`).join(' · ')} · ลีกจ่ายเฉลี่ย ${(coin / RUNS / WEEKS).toFixed(0)} COIN + ${(packs / RUNS / WEEKS).toFixed(2)} ซอง/สัปดาห์`)
}
await sv.close()
