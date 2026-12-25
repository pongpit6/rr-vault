// ตำราเกม: render every section to text and check that its numbers come from the game constants
// (no hand-typed numbers that drift after a rebalance), and that nothing renders "undefined" / "NaN".
// Run: node tests/check-guide.mjs
import { createServer } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom', ssr: { external: ['react', 'react-dom', 'zustand'] } })
const load = (p) => s.ssrLoadModule(p)
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const { GUIDE } = await load('/src/components/GameGuide.jsx')
  const farm = await load('/src/lib/farm.js'), town = await load('/src/lib/town.js'), pros = await load('/src/lib/prosperity.js')
  const npcQ = await load('/src/lib/npcQuest.js'), legend = await load('/src/lib/legend.js'), wf = await load('/src/lib/waterfall.js'), rpgM = await load('/src/lib/rpg.js')
  const { NIGHT } = await load('/src/lib/timeOfDay.js')

  const fakeRpg = { level: 23, fiat: 4567, gold: 7, inflation: 1.06, exchangeRate: 512, energy: { stamina: 31, mana: 9 },
    town: { happiness: 92, happyMult: 0.6 + 92 / 250, prosperity: 140, prosperPct: 7, landLv: 3, land: town.LAND[3] }, fin: { phase: 3, months: 4.2 } }
  const text = {}, html = (el) => renderToStaticMarkup(el).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
  for (const c of GUIDE) for (const sec of c.sections) {
    for (const [tag, rpg] of [['none', null], ['me', fakeRpg]]) {
      let t = ''
      try { t = html(React.createElement(React.Fragment, null, sec.body({ rpg }))) } catch (e) { ok(false, `${c.id}.${sec.id} (${tag}) throws: ${e.message}`) }
      ok(!/undefined|NaN|\[object/.test(t), `${c.id}.${sec.id} (${tag}) has undefined/NaN: ${t.match(/.{30}(undefined|NaN|\[object).{10}/)?.[0]}`)
      if (tag === 'me') text[`${c.id}.${sec.id}`] = t
    }
  }
  ok(GUIDE.length === 11, `11 chapters (got ${GUIDE.length})`)
  const ids = GUIDE.flatMap((c) => c.sections.map((x) => `${c.id}.${x.id}`)); ok(new Set(ids).size === ids.length, 'section ids are unique')
  const has = (id, ...needles) => { for (const x of needles) ok(text[id]?.includes(String(x)), `${id} shows "${x}"`) }

  // numbers that must match the code
  has('stats.stamina', `ฐาน ${farm.STAMINA_BASE}`, ...farm.ENERGY_PTS.map(([, name, pts]) => `${name} +${pts}`), 'พลังกายรายวัน 31')
  has('stats.money', `${farm.SHARDS_PER_GOLD} เศษ = 1 GOLD`, `สัปดาห์ละ ${town.EXCHANGE_WEEKLY}`, `${town.INFLATION * 100}% ทุกเดือน`)
  has('hunt.drops', `${+(farm.RARE_ODDS.boss * 100).toFixed(0)}%`, `${+(farm.LOOT.mcrystal.elite * 100).toFixed(1)}%`, `${+(farm.LOOT.trophy * 100).toFixed(0)}%`)
  has('hunt.night', `${Math.round((NIGHT.monPow - 1) * 100)}%`, `×${NIGHT.rare}`)
  has('hunt.mastery', ...[0, 1, 2].map((i) => `${npcQ.MASTERY.normal[i]} ตัว`), `พลัง +${npcQ.MASTERY_FX[3].power}%`)
  has('gear.enh', ...farm.ENH.slice(1).map((e) => `${Math.round(e.p * 100)}%`))
  has('town.happy', '×0.60', '×1.00', `${farm.happyBonusChance(100) * 100}%`, `×${fakeRpg.town.happyMult.toFixed(2)}`, `${Math.round(farm.happyBonusChance(92) * 100)}%`)
  has('town.prosper', ...pros.PROSPER_TIERS.map((t) => t.name), `+${pros.PROSPER_MAX_PCT}%`, `ทุก ${pros.PROSPER_STEP} แต้ม`)
  has('town.land', ...town.LAND.slice(2).map((l) => `${l.cost[0].toLocaleString()} FIAT + ${l.cost[1]} GOLD`))
  has('town.npc', ...town.NPCS.map((x) => x.perkText))
  has('party.legend', ...legend.LEGEND_TIERS)
  has('life.phase', ...wf.PHASES.slice(1).map((p) => `${p.living} / ${p.emergency} / ${p.invest}`))
  has('life.dca', `${wf.FIN_DEFAULTS.dcaPct}:${100 - wf.FIN_DEFAULTS.dcaPct}`, `${wf.FIN_DEFAULTS.ammoCapMonths} เท่า`)
  has('collect.ach', ...rpgM.LIFE_ACH.map((a) => a.name))
  const wq = await load('/src/lib/npcQuest.js')
  has('boss.weekly', ...[1, 2, 3].map((b) => `${wq.wheelOdds('c', b)[0].pct}%`), ...[1, 2, 3].map((b) => `${wq.wheelOdds('c', b).find((p) => p.k === 'shard').pct}%`), `${wq.WQ_FIAT.c} × ระดับแผนที่`, `${Math.round(wq.AUTO_WIN * 100)}%`)
  // the wheel: gold 1% and shards 7.5% at band 3, half of that at band 2…; no gold/shards outside the boss slot; every band sums to 100
  ok(wq.wheelOdds('c', 3).find((p) => p.k === 'gold').pct === 1 && wq.wheelOdds('c', 3).find((p) => p.k === 'shard').pct === 7.5, 'boss wheel band 3: GOLD 1%, shards 7.5%')
  for (const sl of wq.WQ_SLOTS) for (const b of [1, 2, 3]) { const o = wq.wheelOdds(sl, b); ok(Math.abs(o.reduce((t, p) => t + p.pct, 0) - 100) < 1e-6 && o.every((p) => p.pct >= 0), `wheel ${sl} band ${b} sums to 100`) }
  ok(['a', 'b'].every((sl) => wq.WHEEL[sl].every((p) => p.k !== 'gold' && p.k !== 'shard')), 'no GOLD or shards outside the boss wheel')
  const slices = (sl) => wq.WHEEL[sl].flatMap((p) => p.at).sort((x, y) => x - y).join(); ok(wq.WQ_SLOTS.every((sl) => slices(sl) === '0,1,2,3,4,5,6,7,8,9'), 'every wheel fills its 10 slices once')
  // spin distribution matches the odds (100k spins)
  { const q = wq.weeklyQuest('2026-11-30', 'c', farm.MAPS[7]); const n0 = 100000, c = {}; for (let i = 0; i < n0; i++) { const r = wq.spinWheel(q, i / n0 + 0.5 / n0, (i * 7919 % n0) / n0); c[r.k] = (c[r.k] || 0) + 1 }
    for (const p of wq.wheelOdds('c', 3)) ok(Math.abs(c[p.k] / n0 * 100 - p.pct) < 0.05, `spin ${p.k} ≈ ${p.pct}% (got ${(c[p.k] / n0 * 100).toFixed(2)})`)
    ok(q.band === 3 && q.reward.fiat === 800 && q.reward.potion === 2, 'boss quest at the shadow castle: band 3, 800 FIAT') }
  const eqm = await load('/src/lib/equip.js')
  has('gear.equip', `${eqm.EQ_ITEMS.length} ชิ้น`, ...eqm.RARITY.map((R) => `×${R.mult}`), `${eqm.IMMORTAL.shards} เศษ`, `${eqm.EQ_POWER_CAP}%`)
  ok(eqm.EQ_ITEMS.length === 96 && eqm.RARITY.slice(0, 4).reduce((t, R) => t + R.drop, 0) === 100, 'equipment: 96 items, drop rarity odds sum to 100')
  ok(eqm.EQ_DROP.normal === 0.01 && eqm.EQ_DROP.elite === 0.03 && eqm.EQ_DROP.boss === 0.05, 'equipment drop 1/3/5%')
  { const f = { eq: { bag: [], worn: {}, auto: { 0: 'salvage', 1: 'sell' } } }; let r = 0; const rng = () => (r = (r * 9301 + 49297) % 233280) / 233280; const boss = farm.MAPS[0].mons.find((m) => m.kind === 'boss')
    let n = 0; for (let i = 0; i < 20000; i++) if (eqm.dropEquip(f, boss, rng)) n++
    ok(Math.abs(n / 20000 - 0.05) < 0.01, `boss drops equipment ≈5% (got ${(n / 200).toFixed(2)}%)`)
    ok(f.eq.bag.every((x) => x.r >= 2) && f.eq.shards > 0 && f.eq.pend > 0, 'auto rules: common salvaged, rare sold, epic+ kept') }
  { const big = { eq: { bag: eqm.EQ_ITEMS.filter((x) => x.map === 'shadow').map((x, i) => ({ u: 'u' + i, b: x.id, r: 4, o: [{ k: 'win', v: 5 }] })), worn: {} } }
    big.eq.worn = { knight: Object.fromEntries(big.eq.bag.slice(0, 10).map((x, i) => [eqm.EQ_SLOTS[i], x.u])) }
    const fx = eqm.eqFx(big); ok(fx.eqPower <= eqm.EQ_POWER_CAP + 1e-9 && fx.eqWin === 5, `equipment caps hold (power ${fx.eqPower}%, win ${fx.eqWin})`) }
  const cmp = await load('/src/lib/camp.js')
  has('life.camp', `${cmp.CAMP_SUP_DAYS} เท่า`, cmp.LS_TOTAL.toLocaleString(), ...cmp.ROUTINES.map((r) => r.perk(cmp.perkAt(r, cmp.LS_MAX))))
  ok(cmp.LS_TOTAL === 13500 && cmp.lsLevel(13500).lv === 10 && cmp.lsLevel(13499).lv === 9 && cmp.lsLevel(0).lv === 1, 'life skills: 13,500 XP from 1 to 10')
  ok(cmp.ROUTINES.every((r) => cmp.perkAt(r, 1) === (r.base || 0)), 'life skills give nothing at level 1 (cook keeps its base meal)')
  { const c = cmp.rollSupplies({ on: true, sup: 0, rec: { date: '2026-12-01', stam: 30, runs: 10 } }, '2026-12-03', 30, 0)
    ok(c.sup === 50 && c.rec.date === '2026-12-03', `supplies: yesterday's 20 + a missed day's 30 (got ${c.sup})`)
    const c2 = cmp.rollSupplies({ on: true, sup: 80, rec: { date: '2026-12-01', stam: 30, runs: 0 } }, '2026-12-02', 30, 0); ok(c2.sup === 90, 'supplies capped at 3 days') }
  { const f = { bag: { herb: 1 }, life: {} }; const a = cmp.doRoutine(f, 'healer', 'cook', { nocarb: true }); const b = cmp.doRoutine(f, 'healer', 'cook', {})
    ok(a.got.meal === 1 && f.meals === 1 && f.life.cook === 20 && b.idle && f.life.cook === 20, 'cooking uses an ingredient, doubles XP with the habit, idles without food') }
  has('gear.market', `${eqm.STALL_SLOTS} ชิ้น`, `${eqm.STALL_FEE * 100}%`, `${eqm.saleHours(1)} ชม.`, `${Math.round(eqm.MERCHANT_WIN * 100)}%`)
  ok(eqm.saleHours(1) >= 24 && eqm.saleHours(1) <= 48 && eqm.saleHours(0.8) < eqm.saleHours(1) && eqm.saleHours(1.5) > 24 * 7, `stall pace: appraisal ~1.5 days (${eqm.saleHours(1)}h), cheap faster, 150% over a week`)
  { let ok5 = true, maxR = 0; for (let d = 1; d <= 28; d++) { const st = eqm.merchantStock(`2026-11-${String(d).padStart(2, '0')}`, farm.MAPS.slice(0, 3)); if (st.length < 2 || st.length > 5) ok5 = false; for (const x of st) maxR = Math.max(maxR, x.item.r); if (st.some((x) => x.price <= eqm.valueOf(x.item))) ok5 = false }
    ok(ok5 && maxR <= 2, 'merchant: 2–5 items, Epic at most, above the appraisal') }
  ok(eqm.merchantStock('2026-12-06', []).length === 0, 'merchant brings nothing without a 90% map')
  { const eq = { stall: [{ item: { u: 'x', b: 'eq_meadow_sword', r: 0, o: [] }, price: 1, at: '2026-12-01T00:00:00Z', checked: '2026-12-01T00:00:00Z' }] }; const sold = eqm.marketTick(eq, new Date('2026-12-08T00:00:00Z').getTime(), () => 0)
    ok(sold.length === 1 && eq.stall.length === 0 && eq.pend === Math.round(1 * (1 - eqm.STALL_FEE)), 'a stall sale pays price minus the fee') }
  has('collect.realm', ...rpgM.REALMS.map((r) => r.name))
} finally { await s.close() }
console.log(`check-guide: ${n - fails}/${n} ok`)
process.exit(fails ? 1 : 0)
