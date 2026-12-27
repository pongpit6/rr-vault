import { createServer } from 'vite'
const s = await createServer({ root: '/home/claude/rr-vault', server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
const N = await s.ssrLoadModule('/src/lib/nightmare.js'), D = await s.ssrLoadModule('/src/lib/farmData.js'), C = await s.ssrLoadModule('/src/lib/combatStats.js')
const P = { 'เดือน 3': [675, 25, 32], 'เดือน 9': [1569, 49, 45], 'ปีที่ 1': [2052, 57, 52] }, ids = ['knight', 'healer', 'mage', 'ranger'], pc = (x) => String(Math.round(x * 100)).padStart(3)
const maps = D.MAPS
for (const [k, [pw, g, lv]] of Object.entries(P)) {
  const n = C.ptsOf(lv), even = { str: Math.floor(n / 5), vit: Math.floor(n / 5), int: Math.floor(n / 5), dex: Math.floor(n / 5), wis: Math.floor(n / 5) }
  for (let st = 1; st <= 5; st++) {
    const laws = st < 5 ? [N.nmLaw(st, maps[0])] : Object.keys(N.NM_LAWS); const R = { old: [0, 0], none: [0, 0], wrong: [0, 0], stance: [0, 0], both: [0, 0] }
    for (const law of laws) { const L = N.NM_LAWS[law], pts = (f) => C.partyStats(ids.map((id) => ({ id, lv, pts: f }))), foc = { [L.stat]: Math.min(10, n), ...(n > 10 ? { luk: n - 10 } : {}) }
      const bad = ['burst', 'guard', 'conserve'].find((x) => x !== L.stance)
      const V = { old: [null, 'balanced', even], none: [law, L.stance === 'balanced' ? 'balanced' : 'balanced', even], wrong: [law, bad, even], stance: [law, L.stance, even], both: [law, L.stance, foc] }
      for (const [q, [lw, sc, f]] of Object.entries(V)) for (const m of maps) { const pwr = pw * (1 + (C.STANCE_BY_ID[sc].power) / 100 * 0.6), fx = { rl_shield: g, stance: sc, pstats: pts(f) }; R[q][0] += N.nmMapRate(m, pwr, fx, st, lw) / maps.length / laws.length; R[q][1] += N.nmChance(pwr, D.bossOf(m), fx, st, m.tier, lw) / maps.length / laws.length } }
    console.log(k, st + '★', laws.length > 1 ? 'เฉลี่ย 4 กฎ' : laws[0].padEnd(10), Object.entries(R).map(([q, v]) => `${q} ${pc(v[0])}/${pc(v[1])}`).join('  '))
  }
}
await s.close(); process.exit(0)
