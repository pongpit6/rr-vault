/**
 * Digital Gate game rules (owner 22 Dec 2026). Pure functions over the saved game; no Digimon names in this file.
 *  - Only Digimon from the owner's book can play. The one plugged into the Gate last is the partner; the one before it
 *    goes to live in the town (and can be called back or join the team).
 *  - Play any time: no energy, no daily login. Fighting gives EXP; items drop once per enemy per Bangkok day (V42).
 *  - Content opens step by step: area by area, chapter by chapter; bosses and secrets stay hidden until reached.
 *  - Requests ask for a certain device, attribute or stage, so there is always a reason to raise another device.
 *  - Closed economy: nothing here touches FIAT, GOLD or the main game.
 * Battle formulas are V42's (engine.js). Story, enemies, drops and items are private data (dg_game.packs).
 */
import { timeline } from './book.js'

export const V = 1
export const MAX_L = 40
export const areaLevel = (ch) => 1 + 3 * (ch - 1) // V42: the engine lifts a lower partner to this level in story fights
export const chapterOf = (i) => Math.floor(i / 5) + 1
export const day = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10)
/** Monday (Bangkok) of the week */
export const weekOf = (now = Date.now()) => { const d = new Date(now + 7 * 3600e3); return day(now - ((d.getUTCDay() + 6) % 7) * 864e5) }

export const needXp = (L) => 20 + 8 * (L - 1)
export function levelOf(xp = 0) {
  let L = 1, x = xp
  while (L < MAX_L && x >= needXp(L)) { x -= needXp(L); L++ }
  return { L, into: L >= MAX_L ? 0 : x, need: L >= MAX_L ? 0 : needXp(L) }
}
export const BOND = [5, 15, 30, 60, 100] // V42 bond steps, +1% stats each
export const bondLevel = (n = 0) => BOND.filter((v) => v <= n).length

export const fresh = () => ({
  v: V, partner: null, partnerAt: 0, squad: [], gated: {}, xp: {}, bond: {}, bondDay: {}, train: {}, gear: {},
  area: 0, at: 0, clear: 0, cycle: 0, cycleMax: 0, quests: [], secret: [], seen: [], bag: {}, coins: 0, miss: 0, claims: {},
  shop: [], medals: [], line: {}, week: null, wins: 0,
  focus: {}, chips: {}, worn: {}, inherit: {}, hard: 1, timing: true,
})
export const norm = (g) => ({ ...fresh(), ...(g || {}) })
const copy = (g) => structuredClone(g)
const add = (o, k, n) => { o[k] = (o[k] || 0) + n }

/** two devices saved: keep the further progress of both; the newest plug-in decides the partner */
export function merge(a, b) {
  if (!a) return norm(b)
  if (!b) return norm(a)
  a = norm(a); b = norm(b)
  const maxMap = (x, y) => { const o = { ...x }; for (const k in y) o[k] = Math.max(o[k] || 0, y[k]); return o }
  const lateMap = (x, y) => { const o = { ...x }; for (const k in y) if (!o[k] || y[k] > o[k]) o[k] = y[k]; return o }
  const uni = (x, y) => [...new Set([...x, ...y])]
  const last = (b.partnerAt || 0) >= (a.partnerAt || 0) ? b : a
  const out = { ...a, ...b, partner: last.partner, partnerAt: last.partnerAt, squad: last.squad, at: last.at }
  for (const k of ['focus', 'worn', 'inherit']) out[k] = { ...a[k], ...b[k] }
  for (const k of ['xp', 'bond', 'bag', 'train', 'gear', 'chips']) out[k] = maxMap(a[k], b[k])
  for (const k of ['claims', 'bondDay']) out[k] = lateMap(a[k], b[k])
  for (const k of ['quests', 'secret', 'seen', 'shop', 'medals']) out[k] = uni(a[k], b[k])
  for (const k of ['area', 'clear', 'coins', 'cycle', 'cycleMax', 'wins']) out[k] = Math.max(a[k], b[k])
  out.gated = { ...a.gated, ...b.gated }
  out.line = { ...a.line }
  for (const m in b.line) { const x = a.line[m], y = b.line[m]; out.line[m] = !x || y.step > x.step || (y.step === x.step && y.n >= x.n) ? y : x }
  if (a.week && b.week) out.week = a.week.id === b.week.id ? { ...b.week, list: b.week.list.map((r, i) => { const o = a.week.list[i]; return o ? { ...r, n: Math.max(r.n, o.n), done: r.done || o.done } : r }), bonus: a.week.bonus || b.week.bonus } : a.week.id > b.week.id ? a.week : b.week
  return out
}

/* ---------- who can fight ---------- */
/** the newest form in a life that has a field form (V42 mode "battle"), or null (still a baby, or not in the book) */
export function fieldForm(life, prof) {
  const t = timeline(life)
  for (let i = t.length - 1; i >= 0; i--) if (prof[t[i].data.key]?.mode === 'battle') return t[i].data.key
  return null
}
const DIGIVICE = ['d3c', 'dac', 'dvr', 'dvc']
/** every recorded form of the life that the engine knows for the same device model */
export function confirmed(life, key, prof) {
  const m = prof[key]?.model
  return [...new Set(timeline(life).map((e) => e.data.key).filter((k) => prof[k]?.model === m))]
}
/** team member for the engine. `inherit`: the trait of an earlier recorded form lives on (a fuller record = a stronger partner) */
export function unitOf(g, life, prof) {
  const key = fieldForm(life, prof); if (!key) return null
  const forms = confirmed(life, key, prof), p = prof[key]
  const old = forms.filter((k) => k !== key && prof[k].mode !== 'archive' && prof[k].inherit && (!DIGIVICE.includes(p.model) || prof[k].version === p.version))
  return {
    key, L: levelOf(g.xp[life.id]).L, bond: bondLevel(g.bond[life.id]), training: Math.min(5, g.train[life.id] || 0), gear: Math.min(5, g.gear[life.id] || 0),
    life: { id: life.id, model: p.model, confirmed: forms }, ...(old.length ? { inherit: old.includes(g.inherit[life.id]) ? g.inherit[life.id] : old[old.length - 1], heirs: old } : {}),
    focus: g.focus[life.id] || {}, chips: Object.fromEntries((g.worn[life.id] || []).filter((c) => g.chips[c]).map((c) => [CHIPS.find((x) => x.id === c).eff, g.chips[c] > 1 ? 1.5 : 1])),
  }
}
/** forms the partner can take for three turns inside a battle (digivice lines, recorded in this life only) */
export const morphs = (unit, prof) => { const p = prof[unit.key]; return unit.life.confirmed.filter((k) => k !== unit.key && prof[k].mode === 'temporary3' && prof[k].cost && (!DIGIVICE.includes(p.model) || prof[k].version === p.version)) }

/** two fight beside the partner (after chapters 2 and 5), two more wait on the bench (after 7 and 9) and can be swapped in */
/** in the new world (24 Dec): a first helper once the road to the forest is safe, a second after part 1, two reserves as the town fills */
export const squadMax = (g) => Math.max([2, 5, 7, 9].filter((c) => g.clear >= c).length, g.w ? [g.w.step >= 9, g.w.step >= 13, Object.keys(g.w.res).length >= 6, Object.keys(g.w.res).length >= 8].filter(Boolean).length : 0)
export const CAP = 25 // V42 team cost
/** engine team: partner first, then helpers from the town that can fight and still fit the V42 cost */
export function teamOf(g, lives, prof) {
  const by = Object.fromEntries(lives.map((l) => [l.id, l])), out = []
  let cost = 0
  for (const id of [g.partner, ...g.squad.slice(0, squadMax(g))]) {
    const u = by[id] && g.gated[id] ? unitOf(g, by[id], prof) : null
    if (!u) { if (id === g.partner) return []; continue }
    const c = Math.max(prof[u.key].cost, ...morphs(u, prof).map((k) => prof[k].cost))
    if (cost + c <= CAP) { cost += c; out.push(u) }
  }
  return out
}

/* ---------- power system grown from V42 (owner 22 Dec 2026) ---------- */
/** one training point per level, spent freely among four stats (+0.6% each, SPD +0.3%), max 20 in one; can be reset any time */
export const FOCUS = [['hp', 'HP'], ['atk', 'ATK'], ['def', 'DEF'], ['spd', 'SPD']]
export const focusLeft = (g, id) => levelOf(g.xp[id]).L - 1 - Object.values(g.focus[id] || {}).reduce((a, b) => a + b, 0)
export function addFocus(g0, id, k, n = 1) { const have = g0.focus[id]?.[k] || 0; n = Math.min(n, focusLeft(g0, id), 20 - have); if (n < 1) return null; const g = copy(g0); g.focus[id] = { ...g.focus[id], [k]: have + n }; return g }
export function resetFocus(g0, id) { const g = copy(g0); g.focus[id] = {}; return g }
/** twelve chips, one from each chapter's material: 6 pieces make it, 10 more raise it to rank II (effect ×1.5) */
export const CHIPS = [
  ['crit', '🎯', 'ชิปเล็งจุด', 'โอกาสคริติคอล +6%'], ['ward', '🛡️', 'ชิปม่านแสง', 'เริ่มสู้พร้อมโล่ 10% ของ HP'], ['heal', '💚', 'ชิปน้ำใส', 'รับการฟื้น HP +15%'], ['link', '🔗', 'ชิปสายสัมพันธ์', 'เริ่มสู้ Link +1 (II: +2)'],
  ['resist', '🧿', 'ชิปใจนิ่ง', 'ติดสถานะสั้นลงครึ่งหนึ่ง'], ['speed', '💨', 'ชิปเฟืองลม', 'SPD +4%'], ['status', '🔥', 'ชิปคลื่นร้อน', 'โอกาสทำให้ติดไฟหรือพิษ +15%'], ['brk', '🔨', 'ชิปค้อนหลอม', 'ทุกท่าตีเกจเกราะ +1 (II: +2)'],
  ['guard', '🚪', 'ชิปบานประตู', 'ตั้งรับลดดาเมจเพิ่มจาก 50% เป็น 62%'], ['energy', '⚡', 'ชิปสัญญาณ', 'เริ่มสู้พลังงาน +1 (II: +2)'], ['execute', '🗡️', 'ชิปปิดฉาก', 'ดาเมจ +10% เมื่อเป้าเหลือ HP ต่ำกว่า 40%'], ['last', '🌅', 'ชิปรุ่งอรุณ', 'รอดจากการล้ม 1 ครั้งต่อศึก'],
].map(([eff, e, th, d], i) => ({ id: `CH${String(i + 1).padStart(2, '0')}`, ch: i + 1, eff, e, th, d }))
export const chipCost = (g, id) => [6, 10, 0][Math.min(2, g.chips[id] || 0)]
export function makeChip(g0, id) { const c = CHIPS.find((x) => x.id === id), n = chipCost(g0, id), m = matOf(c.ch); if (!n || (g0.bag[m] || 0) < n) return null; const g = copy(g0); g.bag[m] -= n; g.chips[id] = (g.chips[id] || 0) + 1; return g }
/** chips sit in the gear that is worn: one slot always, one more for each piece after the first */
export const chipSlots = (g, life) => Math.max(1 + [3, 7].filter((c) => g.clear >= c).length, Math.min(3, Object.keys(g.w?.eq?.[life] || {}).length))
export function wearChip(g0, life, id) { const g = copy(g0), w = g.worn[life] || []; if (w.includes(id)) g.worn[life] = w.filter((x) => x !== id); else if (g.chips[id] && w.length < chipSlots(g, life)) g.worn[life] = [...w, id]; else return null; return g }
export function setInherit(g0, life, key) { const g = copy(g0); g.inherit[life] = key; return g }
/** three fighters side by side: what they share gives a bonus; the same device line is what rotating devices builds up */
export function teamBond(team, prof) {
  const a = team.slice(0, 3).map((u) => prof[u.key]), out = { list: [] }
  if (a.length < 2) return out
  const el = new Set(a.map((p) => p.element)), add2 = (k, v, th) => { out[k] = (out[k] || 0) + v; out.list.push(th) }
  if (new Set(a.map((p) => p.model)).size === 1) add2('energy', 1, 'เครื่องรุ่นเดียวกัน: เริ่มพลังงาน +1')
  if (['Vaccine', 'Data', 'Virus'].every((x) => el.has(x))) add2('def', 0.08, 'ครบสามสาย: DEF +8%')
  else if (el.size === 1) add2('atk', 0.06, 'สายเดียวกัน: ATK +6%')
  if (a.length > 2 && new Set(a.map((p) => p.role)).size === 3) add2('hp', 0.06, 'สามบทบาท: HP +6%')
  return out
}
export const HARD = [['ง่าย', 1.2, 1.25], ['ปกติ', 1.45, 1.65], ['ยาก', 1.6, 2]]
/** a high form should feel strong, not end the fight at once: foes gain up to 25% HP and 12% attack against it (less for low forms) */
export const layerOf = (g, team, prof) => { const [, hp, atk] = HARD[g.hard] || HARD[1], a = team.slice(0, 3), P = a.reduce((s, u) => s + prof[u.key].P, 0) / a.length, k = Math.max(-0.12, Math.min(0.25, (P - 100) / 400)); return { hp: hp * (1 + k), atk: atk * (1 + k / 2), team: teamBond(team, prof) } }
/** final numbers of a unit as the fight will use them */
export function statsOf(gate, u, bond = {}) {
  const b = gate.stats(u.key, u.L, u), f = u.focus || {}, c = u.chips || {}, q = u.wear || {}
  return { ...b, max: Math.round(b.max * (1 + 0.006 * (f.hp || 0)) * (1 + (bond.hp || 0)) * (1 + (q.hp || 0))), atk: Math.round(b.atk * (1 + 0.006 * (f.atk || 0)) * (1 + (bond.atk || 0)) * (1 + (q.atk || 0))), def: Math.round(b.def * (1 + 0.006 * (f.def || 0)) * (1 + (bond.def || 0)) * (1 + (q.def || 0))), spd: Math.round(b.spd * (1 + 0.003 * (f.spd || 0)) * (1 + 0.04 * (c.speed || 0)) * (1 + (q.spd || 0))) }
}
export const powerOf = (s) => Math.round(s.max * 0.35 + s.atk * 2.2 + s.def * 2 + s.spd * 0.6)
/** play the fight n times with the V42 auto plans: read the warnings / alternate / rush */
export function tryOut(gate, opt, n = 40) {
  return ['read', 'alternate', 'rush'].map((policy) => { let w = 0; for (let i = 0; i < n; i++) if (gate.fight({ ...opt, seed: 1000 + i * 77, policy }).won) w++; return Math.round((100 * w) / n) })
}
export const beats = { Vaccine: 'Virus', Virus: 'Data', Data: 'Vaccine' }
/** what a move will do to a foe (before crits and timing), and which V42 combo it lights up. a, f = engine `x` views */
export function forecast(a, f, p, kind) {
  const m = p[kind], fx = m.effect, st = f.st, lit = []
  let k = m.pct / 100
  const on = (c, v, th) => { if (c) { k *= v; lit.push(th) } }
  on(fx === 'ignite' && st.burn, 1.25, 'ติดไฟ ×1.25'); on(fx === 'venom' && st.poison, 1.25, 'ติดพิษ ×1.25'); on(fx === 'execute' && f.hp / f.max < 0.4, 1.2, 'ปิดฉาก ×1.2'); on(fx === 'hunt' && f.mark, 1.12, 'ล่าเป้า ×1.12')
  on(fx === 'punish' && Object.keys(st).length > 0, 1.2, 'ซ้ำสถานะ ×1.2'); on(f.mark, 1.2, 'มีเครื่องหมาย ×1.2'); on(f.broken > 0, 1.3, 'เกราะแตก ×1.3'); on(f.cover, 0.6, 'มีเพื่อนบัง ×0.6')
  on(p.passive === 'slayer' && f.dragon, 1.12, 'ปราบมังกร ×1.12'); on(p.passive === 'focus' && f.hp <= f.max / 2, 1.1, 'จดจ่อ ×1.1'); on(!!a.st.weaken, 0.88, 'เราอ่อนแรง ×0.88')
  const af = beats[a.element] === f.element ? 1.15 : beats[f.element] === a.element ? 0.87 : 1
  const pen = fx === 'pierce' ? 0.2 : fx === 'breach' ? 0.35 : 0, def = f.def * (1 - (st.crack ? 0.15 : 0) - pen)
  return { dmg: Math.max(1, Math.round((a.atk * 100) / (100 + def) * k * af)), lit, af, poise: ((kind === 'ultimate' ? 3 : kind === 'special' ? 2 : 1) + (a.chips?.brk ? (a.chips.brk > 1.2 ? 2 : 1) : 0)) * (af > 1 ? 2 : 1) }
}
/** who acts next, from the clocks (the tamer included) */
export function queue(x, n = 7) {
  const all = [{ who: 'T', c: x.tc, s: 91 }, ...x.team.map((u, i) => ({ who: 'ally', i, c: u.clock, s: 10000 / u.spd, dead: u.hp <= 0 })), ...x.foes.map((u, i) => ({ who: 'foe', i, c: u.clock, s: Math.max(u.boss ? 92 : 1, 10000 / u.spd), dead: u.hp <= 0 }))].filter((u) => !u.dead), out = []
  while (out.length < n && all.length) { const a = all.reduce((m, u) => (u.c < m.c || (u.c === m.c && u.who === 'T') ? u : m)); out.push({ who: a.who, i: a.i }); a.c += a.s }
  return out
}

/** plug a life into the Gate: it becomes the partner; the one before stays in the town */
export function plugIn(g0, lifeId, now = Date.now()) {
  const g = copy(g0)
  if (!g.gated[lifeId]) g.gated[lifeId] = now
  g.squad = g.squad.filter((x) => x !== lifeId)
  g.partner = lifeId; g.partnerAt = now
  return g
}
/** drop references to lives that were removed from the book */
export function prune(g0, lives) {
  const ok = new Set(lives.map((l) => l.id)), g = copy(g0)
  for (const id of Object.keys(g.gated)) if (!ok.has(id)) delete g.gated[id]
  if (g.partner && !g.gated[g.partner]) g.partner = Object.entries(g.gated).sort((a, b) => b[1] - a[1])[0]?.[0] || null
  g.squad = g.squad.filter((x) => g.gated[x] && x !== g.partner)
  return g
}
export function toggleSquad(g0, id) {
  const g = copy(g0)
  if (g.squad.includes(id)) g.squad = g.squad.filter((x) => x !== id)
  else if (id !== g.partner && g.gated[id] && squadMax(g) > 0) g.squad = [...g.squad, id].slice(-squadMax(g))
  return g
}
export const teamIds = (g) => [g.partner, ...g.squad]
export const residents = (g) => Object.keys(g.gated).filter((x) => x !== g.partner)

/* ---------- lineage: plugged in at a later form ---------- */
/**
 * The device only tells its current form. Every way the book's tree can lead to it (shortest first, max `cap`),
 * from `from` (the last form recorded in the running life) or from any first form of the group.
 */
export function lineages(group, to, from = null, cap = 8) {
  const inn = {}; for (const [a, b] of group.edges || []) (inn[b] ??= []).push(a)
  const out = [], q = [[to]]
  let guard = 0
  while (q.length && out.length < cap && guard++ < 6000) {
    const p = q.shift(), h = p[0], prev = (inn[h] || []).filter((k) => !p.includes(k) && group.keys.includes(k))
    if (from ? h === from : !prev.length) { out.push(p); continue }
    if (p.length < 12) for (const k of prev) q.push([k, ...p])
  }
  return out
}

/* ---------- the road ---------- */
export const canEnter = (g, i) => i >= 0 && i <= Math.min(59, g.area)
export function arrive(g0, i) { const g = copy(g0); if (canEnter(g, i)) g.at = i; return g }
/** the way out of area i is open: move the frontier (a boss area opens only by beating the boss) */
export function passArea(g0, i) { const g = copy(g0); if (i === g.area && i % 5 !== 4) g.area = i + 1; return g }
/** walking without a partner (owner 22 Dec 2026): chapter 1's five areas are open to anyone; fights, bosses and the road beyond need a partner */
export const SOLO_AREAS = 5
export const canWalk = (g, i, hasPartner) => (hasPartner ? canEnter(g, i) : i >= 0 && i < SOLO_AREAS)
/** three crystals gathered alone: one of the chapter's material, once a day per area */
export function forage(g0, i, now = Date.now()) {
  const id = `F${i}`, d = day(now); if (i >= SOLO_AREAS || g0.claims[id] === d) return { g: g0, got: null }
  const g = copy(g0), m = matOf(chapterOf(i)); g.claims[id] = d; add(g.bag, m, 1); return { g, got: m }
}
export const mark = (g0, id) => { if (g0.seen.includes(id)) return g0; const g = copy(g0); g.seen.push(id); return g }
/** side quest of an area: once, 8 light shards (V42) */
export function questDone(g0, id) { const g = copy(g0); if (g.quests.includes(id)) return { g, first: false }; g.quests.push(id); g.coins += 8; return { g, first: true } }

/** V42 secret bosses: chapter cleared + the named side quests */
export function secretOpen(g, b) {
  const ch = +b.area.slice(1, 3)
  return g.clear >= ch && String(b.requires).split('+').every((k) => (k === 'credits' ? g.clear === 12 : g.quests.includes(k)))
}

/* ---------- winning ---------- */
export function xpFor(kind, ch, L, first) {
  const base = kind === 'Monster' ? 8 + 3 * ch : kind === 'Secret' ? 80 + 10 * ch : (40 + 10 * ch) * (first ? 3 : 1)
  const d = L - areaLevel(ch)
  return Math.max(1, Math.round(base * (d < 0 ? 2 : d > 8 ? 0.4 : 1))) // a new partner catches up fast; old roads teach little
}
/** V42 drop: material always, care item by chance, light core by chance with pity (the 10th try is sure); once per enemy per day */
export function rollDrop(g, d, now = Date.now(), rnd = Math.random) {
  if (!d || g.claims[d.id] === day(now)) return null
  const loot = { [d.material]: d.count }
  if (d.utility && rnd() * 100 < d.chance) add(loot, d.utility, 1)
  let miss = g.miss
  if (d.rare) { if (miss >= 9 || rnd() * 100 < d.rareChance) { add(loot, d.rare, 1); miss = 0 } else miss++ }
  if (d.first && !g.bag[d.first]) add(loot, d.first, 1)
  return { loot, miss }
}
/**
 * Apply a won battle. c: { enemy, ch, team, lives, prof, drop, now, rnd }.
 * Returns { g, xp, ups: [{ id, from, to }], loot, coins, first, requests: [text] }
 */
export function win(g0, c) {
  const g = copy(g0), now = c.now ?? Date.now(), out = { ups: [], loot: {}, coins: 0, first: false, requests: [], xp: 0 }
  const e = c.enemy, boss = e.kind === 'Boss', secret = e.kind === 'Secret'
  out.first = boss ? g.clear < c.ch : secret ? !g.secret.includes(e.id) : false
  const r = rollDrop(g, c.drop, now, c.rnd)
  if (r) { g.miss = r.miss; g.claims[c.drop.id] = day(now); out.loot = r.loot; for (const k in r.loot) add(g.bag, k, r.loot[k]) }
  c.team.forEach((u, i) => {
    const id = u.life.id, a = levelOf(g.xp[id]).L, xp = Math.round(xpFor(e.kind, c.ch, a, out.first) * (i ? 0.6 : 1))
    add(g.xp, id, xp); if (!i) out.xp = xp
    const b = levelOf(g.xp[id]).L; if (b > a) out.ups.push({ id, from: a, to: b })
    if (!i) g.bond[id] = Math.min(100, (g.bond[id] || 0) + (boss || secret ? 3 : 1))
  })
  if (boss || secret) { out.coins = out.first ? 24 : 12; g.coins += out.coins }
  if (boss && out.first) { g.clear = c.ch; g.area = Math.max(g.area, Math.min(59, c.ch * 5)) }
  if (boss && c.ch === 12 && !out.first && g.cycle === g.cycleMax && g.cycleMax < 3) g.cycleMax++
  if (boss && c.ch === 12 && out.first) g.cycleMax = Math.max(1, g.cycleMax)
  if (secret && out.first) g.secret.push(e.id)
  g.wins++
  out.requests = countRequests(g, c)
  return { g, ...out }
}

/* ---------- requests: a reason to bring another device ---------- */
export const STAGES = ['III', 'IV', 'V', 'VI', 'VI+']
export const stageRank = (s) => Math.max(0, STAGES.indexOf(s))
/** the line of a device model: five steps, each asks for a partner raised on that model; stages never above what it can reach */
export function lineSteps(model, prof) {
  let top = 0; for (const k in prof) if (prof[k].model === model && prof[k].mode === 'battle') top = Math.max(top, stageRank(prof[k].stage))
  const s = (n) => STAGES[Math.min(n, top)]
  return [
    { stage: 'III', kind: 'any', goal: 3, coins: 10 }, { stage: s(1), kind: 'any', goal: 6, coins: 15 }, { stage: s(2), kind: 'boss', goal: 1, coins: 20, rx: 1 },
    { stage: s(3), kind: 'any', goal: 10, coins: 30 }, { stage: s(3), kind: 'boss', goal: 3, coins: 40, rx: 2 },
  ]
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
/**
 * Five requests a week (Bangkok Monday). Two or three ask for devices the owner has registered, the ones played
 * least recently first and never the partner's own model; the rest ask for an attribute, a stage or simply the road.
 */
export function makeWeek(g, { devices, lives, prof, models }, now = Date.now()) {
  const id = weekOf(now), pick = (list, salt) => list[hash(`${id}:${salt}`) % list.length]
  const lastOf = (m) => Math.max(0, ...lives.filter((l) => l.model === m && g.gated[l.id]).map((l) => g.gated[l.id]))
  const mine = [...new Set(devices.filter((d) => !d.archived && models.includes(d.model)).map((d) => d.model))].sort((a, b) => lastOf(a) - lastOf(b) || hash(id + a) - hash(id + b))
  const cur = lives.find((l) => l.id === g.partner)?.model
  const others = mine.filter((m) => m !== cur), list = []
  for (const m of others.slice(0, 3)) list.push({ t: 'model', v: m, goal: 5, kind: 'any', coins: 16, item: 'U3' })
  const attrs = [...new Set(Object.values(prof).filter((p) => p.mode === 'battle').map((p) => p.element))].filter((x) => ['Vaccine', 'Data', 'Virus', 'Free'].includes(x)).sort()
  list.push({ t: 'attr', v: pick(attrs, 'attr'), goal: 6, kind: 'any', coins: 12, item: 'U1' })
  list.push({ t: 'stage', v: pick(['III', 'IV', 'V'], 'stage'), goal: 5, kind: 'any', coins: 14, item: 'U4' })
  if (list.length < 5) list.push({ t: 'boss', v: null, goal: 2, kind: 'boss', coins: 16, item: 'U2' })
  if (list.length < 4) { const rest = attrs.filter((a) => a !== list.find((r) => r.t === 'attr').v); if (rest.length) list.push({ t: 'attr', v: pick(rest, 'attr2'), goal: 4, kind: 'any', coins: 12, item: 'U4' }) }
  if (list.length < 5) list.push({ t: 'any', v: null, goal: 12, kind: 'any', coins: 10, item: 'U1' })
  return { id, bonus: false, list: list.slice(0, 5).map((r) => ({ ...r, n: 0, done: false })) }
}
export function fits(r, p) {
  if (r.t === 'model') return p.model === r.v
  if (r.t === 'attr') return p.element === r.v
  if (r.t === 'stage') return p.stage === r.v
  return true
}
export function countRequests(g, c) {
  const p = c.prof[c.team[0].key], big = c.enemy.kind !== 'Monster', done = []
  for (const r of g.week?.list || []) if (!r.done && fits(r, p) && (r.kind !== 'boss' || big)) { r.n = Math.min(r.goal, r.n + 1); if (r.n >= r.goal) done.push('week') }
  const st = (g.line[p.model] ??= { step: 0, n: 0 }), steps = lineSteps(p.model, c.prof), s = steps[st.step]
  if (s && st.n < s.goal && stageRank(p.stage) >= stageRank(s.stage) && (s.kind !== 'boss' || big)) { st.n++; if (st.n >= s.goal) done.push('line') }
  return done
}
export function claimWeek(g0, i) {
  const g = copy(g0), r = g.week?.list[i]
  if (!r || r.done || r.n < r.goal) return null
  r.done = true; g.coins += r.coins; add(g.bag, r.item, 1)
  const got = { coins: r.coins, [r.item]: 1 }
  if (!g.week.bonus && g.week.list.every((x) => x.done)) { g.week.bonus = true; add(g.bag, 'RX', 1); got.RX = 1 }
  return { g, got }
}
export function claimLine(g0, model, prof) {
  const g = copy(g0), st = g.line[model], s = st && lineSteps(model, prof)[st.step]
  if (!s || st.n < s.goal) return null
  g.coins += s.coins; if (s.rx) add(g.bag, 'RX', s.rx)
  g.line[model] = { step: st.step + 1, n: 0 }
  return { g, got: { coins: s.coins, ...(s.rx ? { RX: s.rx } : {}) }, finished: st.step + 1 >= 5 }
}

/* ---------- bag, workshop, shop ---------- */
export const medalOf = (ch) => `MD${String(ch).padStart(2, '0')}`
export const matOf = (ch) => `M${String(ch).padStart(2, '0')}`
/** V42 recipes: 3 of a chapter's material = its medal (once), 4 = a care item, 5 = 2 shards, 12 = a light core */
export const RECIPES = [{ id: 'medal', n: 3 }, { id: 'U1', n: 4 }, { id: 'U2', n: 4 }, { id: 'U3', n: 4 }, { id: 'U4', n: 4 }, { id: 'coins', n: 5 }, { id: 'RX', n: 12 }]
export function craft(g0, ch, id) {
  const r = RECIPES.find((x) => x.id === id), m = matOf(ch), g = copy(g0)
  if (!r || (g.bag[m] || 0) < r.n) return null
  if (id === 'medal') { if (g.medals.includes(medalOf(ch))) return null; g.medals.push(medalOf(ch)) } else if (id === 'coins') g.coins += 2
  else add(g.bag, id, 1)
  g.bag[m] -= r.n
  return g
}
/**
 * Care items had only V42's simulated raising to serve (removed by the owner), so here they serve the partner:
 * rice ball = bond +3, herb = 40 EXP, pillow = 80 EXP, training ball = training (+1% each, V42 cap 5), core = gear (same).
 */
export function useItem(g0, id, lifeId) {
  const g = copy(g0)
  if (!g.gated[lifeId]) return null
  const cost = itemCost(g, id, lifeId); if (!cost || (g.bag[id] || 0) < cost) return null
  if (id === 'U1') g.bond[lifeId] = Math.min(100, (g.bond[lifeId] || 0) + 3)
  else if (id === 'U2') add(g.xp, lifeId, 40)
  else if (id === 'U4') add(g.xp, lifeId, 80)
  else if (id === 'U3') add(g.train, lifeId, 1)
  else if (id === 'RX') add(g.gear, lifeId, 1)
  g.bag[id] -= cost
  return g
}
/** pieces needed now, 0 = no effect left */
export function itemCost(g, id, lifeId) {
  if (id === 'U1') return (g.bond[lifeId] || 0) >= 100 ? 0 : 1
  if (id === 'U2' || id === 'U4') return levelOf(g.xp[lifeId]).L >= MAX_L ? 0 : 1
  if (id === 'U3') { const n = g.train[lifeId] || 0; return n >= 5 ? 0 : n + 1 }
  if (id === 'RX') { const n = g.gear[lifeId] || 0; return n >= 5 ? 0 : n + 1 }
  return 0
}
/** a talk in the town: bond +1 once a day for each Digimon */
export function talk(g0, id, now = Date.now()) {
  if (g0.bondDay[id] === day(now)) return { g: g0, up: false }
  const g = copy(g0); g.bondDay[id] = day(now); g.bond[id] = Math.min(100, (g.bond[id] || 0) + 1)
  return { g, up: true }
}
/** V42 station shop: looks only, they stand in the town */
export const GOODS = [
  { id: 'cup', e: '☕', th: 'ถ้วยเคลือบ', c: 12 }, { id: 'quilt', e: '🧵', th: 'ผ้าคลุมเตียง', c: 24 }, { id: 'lamp', e: '🏮', th: 'โคมท่าเรือ', c: 48 },
  { id: 'disc', e: '💿', th: 'แผ่นเสียงสถานี', c: 72 }, { id: 'path', e: '✨', th: 'ทางเดินฝนดาว', c: 120 }, { id: 'van', e: '🚐', th: 'รถบ้านจำลอง', c: 240 }, { id: 'album', e: '📔', th: 'อัลบั้มปกทองแดง', c: 360 },
]
export function buy(g0, id) { const x = GOODS.find((y) => y.id === id), g = copy(g0); if (!x || g.shop.includes(id) || g.coins < x.c) return null; g.coins -= x.c; g.shop.push(id); return g }

/* ---------- battle, one decision at a time ---------- */
/**
 * V42's engine runs a whole fight in one call; to let the player decide, the fight is replayed from the start with the
 * choices made so far and stops at the next decision (same seed = same fight). Returns { frames, choice, result }.
 */
export function step(gate, opt, picks, shown = 0) {
  const STOP = {}, frames = []
  let i = 0, at = 0, n = 0, prev = null, choice = null, result = null
  try {
    result = gate.fight({
      ...opt, trace: true,
      command(s) { if (!prev) prev = s; if (i === picks.length) { choice = s; throw STOP } return picks[i++] },
      observe(s, l) { if (s.who === 'init') { prev = s; return } if (n++ >= shown) frames.push({ state: s, before: prev, events: l.slice(at) }); at = l.length; prev = s },
    })
  } catch (e) { if (e !== STOP) throw e }
  return { frames, choice, result, shown: n }
}
/** three answers to a boss's warning: the right one and two that belong to other bosses, in a seeded order */
export function answers(boss, bosses, seed) {
  const others = bosses.filter((b) => b.id !== boss.id && b.solve !== boss.solve), h = hash(`${boss.id}:${seed}`)
  const a = others[h % others.length], b = others.filter((x) => x !== a)[(h >>> 8) % (others.length - 1)]
  return [{ t: boss.solve, ok: true }, { t: a.solve, ok: false }, { t: b.solve, ok: false }].sort((x, y) => hash(seed + x.t) - hash(seed + y.t))
}
