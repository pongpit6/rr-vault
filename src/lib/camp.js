/* ตั้งแคมป์ (camp): the party stops hunting. Leftover daily stamina is kept as camp supplies (up to CAMP_SUP_DAYS days'
 * worth) and spent later when hunting again (today's stamina → supplies → the hourly bank). Members can instead be sent to
 * daily routines: each action costs 1 stamina, yields a little of something and life-skill XP (doubled on days the real
 * habit behind it was done). Life skills 1–10 give small permanent perks. No GOLD or gold shards anywhere here.
 * Stored in farm.camp = { on, since, work: { member: routineId }, sup, rec: { date, stam, runs }, turn, log: [] } and farm.life = { routineId: xp } */

export const CAMP_SUP_DAYS = 3
export const LS_XP = 10 // life-skill XP per action (×2 with the real habit that day)
export const LS_MAX = 10
export const lsNeed = (lv) => 300 * lv // XP from level lv to lv+1
export const LS_TOTAL = Array.from({ length: LS_MAX - 1 }, (_, i) => lsNeed(i + 1)).reduce((a, b) => a + b, 0)
export function lsLevel(xp = 0) {
  let lv = 1, left = xp
  while (lv < LS_MAX && left >= lsNeed(lv)) { left -= lsNeed(lv); lv++ }
  return { lv, into: left, need: lv < LS_MAX ? lsNeed(lv) : 0 }
}

/** routines: what an action yields (item → chance), the real habit that doubles its XP, its perk per level, where it is shown */
export const ROUTINES = [
  { id: 'smith', name: 'ฝึกตีดาบ / ตีเหล็ก', prop: 'anvil', scene: 'ws_smith', habit: 'exercise', habitName: 'ออกกำลังกาย', out: [['eqshard', 0.15]], per: 5 / 9, perk: (v) => `ตีบวกและตีขึ้นขั้นอุปกรณ์สำเร็จ +${v}%` },
  { id: 'farm', name: 'ทำไร่นา', prop: 'crop', scene: 'ws_farm', habit: 'nocarb', habitName: 'ไม่กินแป้ง', out: [['herb', 0.45], ['fruit', 0.35]], per: 5 / 9, perk: (v) => `วัสดุดรอป +${v}%` },
  { id: 'garden', name: 'ทำสวน', prop: 'sapling', scene: 'ws_garden', habit: 'nospend', habitName: 'วันไม่ใช้เงิน', out: [['wood', 0.45], ['fiber', 0.35]], per: 3 / 9, perk: (v) => `รายได้เมือง +${v}%` },
  { id: 'mine', name: 'ขุดเหมือง', prop: 'ore', scene: 'ws_mine', habit: 'exercise', habitName: 'ออกกำลังกาย', out: [['stone', 0.5], ['iron', 0.25], ['crystal', 0.05], ['mcrystal', 0.02]], per: 5 / 9, perk: (v) => `คริสตัลเวทดรอป +${v}%` },
  { id: 'cook', name: 'ทำอาหาร', prop: 'pot', scene: 'ws_cook', habit: 'nocarb', habitName: 'ไม่กินแป้ง', out: [['meal', 1]], per: 4 / 9, base: 2, perk: (v) => `อาหาร 1 จาน = พลัง +${v}% ใน 1 การล่า` },
  { id: 'train', name: 'ฝึกยิงธนู / ฝึกเวท', prop: 'target', scene: 'ws_train', habit: 'read', habitName: 'อ่านหนังสือ', out: [], per: 3 / 9, perk: (v) => `สกิลทำงาน +${v}%` },
  { id: 'pray', name: 'สวดมนต์ / สมาธิ', prop: 'altar', scene: 'ws_pray', habit: 'meditate', habitName: 'นั่งสมาธิ', out: [], per: 2 / 9, floor: true, perk: (v) => `มานา +${v}` },
  { id: 'study', name: 'อ่านคัมภีร์', prop: 'lectern', scene: 'ws_study', habit: 'vocab', habitName: 'ท่องศัพท์', out: [['ink', 0.04]], per: 5 / 9, perk: (v) => `EXP การล่า +${v}%` },
]
export const ROUTINE_BY_ID = Object.fromEntries(ROUTINES.map((r) => [r.id, r]))
/** the perk value of a routine at a level: nothing at level 1, the full value at level 10 (cook: power of one meal, 2% to start) */
export const perkAt = (r, lv) => { const v = (r.base || 0) + r.per * (lv - 1); return r.floor ? Math.floor(v + 1e-9) : +v.toFixed(1) }

/** hunting effects of the life skills, in the same keys the equipment uses (summed into the fight fx) */
export function lifeFx(life = {}) {
  const lv = (id) => lsLevel(life[id] || 0).lv
  return { eqMat: perkAt(ROUTINE_BY_ID.farm, lv('farm')), eqCrystal: perkAt(ROUTINE_BY_ID.mine, lv('mine')), eqProc: perkAt(ROUTINE_BY_ID.train, lv('train')), eqMana: perkAt(ROUTINE_BY_ID.pray, lv('pray')), eqXp: perkAt(ROUTINE_BY_ID.study, lv('study')) }
}
export const smithBonus = (life = {}) => perkAt(ROUTINE_BY_ID.smith, lsLevel(life.smith || 0).lv) / 100 // added to enhance / rarity-up chances
export const townBonus = (life = {}) => perkAt(ROUTINE_BY_ID.garden, lsLevel(life.garden || 0).lv) // % town income
export const mealPct = (life = {}) => perkAt(ROUTINE_BY_ID.cook, lsLevel(life.cook || 0).lv)

const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5)
/** at a new day while camping, yesterday's (and any missed days') unused daily stamina becomes supplies */
export function rollSupplies(camp, today, stamina, runs) {
  const c = { ...camp }, cap = CAMP_SUP_DAYS * stamina
  if (c.rec && c.rec.date < today) {
    const gap = Math.max(1, daysBetween(c.rec.date, today))
    const left = Math.max(0, c.rec.stam - c.rec.runs) + (gap - 1) * c.rec.stam
    c.sup = Math.min(cap, (c.sup || 0) + left)
  }
  c.rec = { date: today, stam: stamina, runs }
  return c
}

/** one routine action (mutates f.bag / f.life / f.eq / f.meals); returns what it gave */
export function doRoutine(f, member, rid, habits = {}, rnd = Math.random) {
  const r = ROUTINE_BY_ID[rid]; if (!r) return null
  const got = {}
  if (rid === 'cook') {
    const ing = (f.bag.herb || 0) > 0 ? 'herb' : (f.bag.fruit || 0) > 0 ? 'fruit' : null
    if (!ing) return { member, rid, got, xp: 0, idle: true } // nothing to cook with: no stamina, no XP
    f.bag[ing] -= 1; f.meals = (f.meals || 0) + 1; got.meal = 1
  } else for (const [k, p] of r.out) if (rnd() < p) got[k] = (got[k] || 0) + 1
  for (const [k, v] of Object.entries(got)) {
    if (k === 'meal') continue
    if (k === 'eqshard') f.eq = { bag: [], worn: {}, museum: {}, auto: {}, pend: 0, ...(f.eq || {}), shards: (f.eq?.shards || 0) + v }
    else f.bag[k] = (f.bag[k] || 0) + v
  }
  const xp = LS_XP * (habits[r.habit] ? 2 : 1)
  f.life = { ...(f.life || {}), [rid]: (f.life?.[rid] || 0) + xp }
  return { member, rid, got, xp }
}
