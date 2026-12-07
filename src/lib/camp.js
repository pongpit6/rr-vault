/* ตั้งแคมป์ (camp): the party stops hunting and rests. Leftover daily stamina is kept as camp supplies (up to CAMP_SUP_DAYS days'
 * worth) and spent later when hunting again (today's stamina → supplies → the hourly bank). Resting also recovers stamina into the
 * hourly bank: +1 per REST_H hours, +1 per hour while you are really asleep (the habit tab's เข้านอน), shared by how many members rest,
 * up to REST_DAY_MAX a day. Members can instead be sent to daily routines: no stamina, one action every WORK_MS, up to WORK_DAY a day each,
 * a little of something and life-skill XP (doubled on days the real habit behind it was done). Life skills 1–10 give small permanent
 * perks (6–9 months to max one). No GOLD or gold shards anywhere here.
 * Stored in farm.camp = { on, since, work: { member: routineId }, wt: { member: { next, day, n } }, sup, rec: { date, stam, runs },
 * restAt, restAcc, restDay: { date, got }, wses, log: [] } and farm.life = { routineId: xp } */

export const CAMP_SUP_DAYS = 3
export const WORK_MS = 90 * 60e3 // one routine action every 1.5 hours
export const WORK_DAY = 5 // actions per member per day
export const REST_H = 2 // resting: +1 stamina per 2 hours …
export const REST_SLEEP_H = 1 // … or per hour while really asleep
export const REST_DAY_MAX = 10 // rest stamina per day
export const REST_FULL = 8 // a day with this much rest counts as a full night's rest (achievement)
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
    c.sup = Math.max(c.sup || 0, Math.min(cap, (c.sup || 0) + left)) // new supplies stop at the cap; supplies already above it are kept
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

const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** ms of [a, b) spent inside any of the sleep intervals [[from, to], …] */
const overlap = (a, b, sleeps) => sleeps.reduce((t, [x, y]) => t + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0)
/** the routine a member is working at right now, or null when resting (not sent, or done WORK_DAY actions today) */
export function workingNow(camp = {}, m, nowMs = Date.now()) {
  const rid = camp.work?.[m]
  if (!rid || !ROUTINE_BY_ID[rid]) return null
  const w = camp.wt?.[m]
  return w && w.rid === rid && w.day === dayKey(nowMs) && w.n >= WORK_DAY ? null : rid
}
/** the share of the party that rests: members not sent to work, plus workers who finished today's actions */
export const restShare = (members, camp = {}, nowMs = Date.now()) => (members.length ? members.filter((m) => !workingNow(camp, m, nowMs)).length / members.length : 1)

/**
 * time passing in camp, from what was last counted up to nowMs (mutates f.camp, f.bag, f.life, f.eq, f.meals):
 * rest stamina (returned as rest, to go into the hourly bank) and each worker's actions on their own clock.
 * sleeps: [[fromMs, toMs]] when the owner was really asleep. Returns { rest, done: [work results with at], changed }.
 */
export function campTick(f, nowMs, { members = [], habits = {}, sleeps = [], rnd = Math.random } = {}) {
  const c = f.camp, done = []
  let changed = false, rest = 0
  // working: each member on their own 1.5-hour clock, up to WORK_DAY actions a calendar day
  const wt = { ...(c.wt || {}) }, acts = {} // acts[m] = [{ at, day }] of actions counted this tick
  const seed = {} // actions already done before this tick: { m: { day, n } }
  for (const [m, rid] of Object.entries(c.work || {})) {
    if (!rid || !ROUTINE_BY_ID[rid] || !members.includes(m)) continue
    let w = wt[m] && wt[m].rid === rid ? { ...wt[m] } : { rid, next: nowMs + WORK_MS, day: dayKey(nowMs), n: 0 }
    if (typeof w.next === 'string') w.next = new Date(w.next).getTime()
    if (!wt[m] || wt[m].rid !== rid) changed = true
    seed[m] = { day: w.day, n: w.n }; acts[m] = []
    for (let guard = 0; w.next <= nowMs && guard < 200; guard++) {
      const at = w.next, key = dayKey(at)
      if (w.day !== key) { w.day = key; w.n = 0 }
      w.next += WORK_MS
      if (w.n >= WORK_DAY) continue
      const r = doRoutine(f, m, rid, habits, rnd)
      changed = true
      if (!r || r.idle) continue // nothing to cook with: the turn passes
      w.n++
      acts[m].push({ at, day: key })
      done.push({ ...r, at: new Date(at).toISOString() })
    }
    wt[m] = { ...w, next: new Date(w.next).toISOString() }
  }
  c.wt = wt
  // a worker who has done WORK_DAY actions on a day rests for the rest of that day
  const finishedAt = (m, t) => {
    if (!c.work?.[m] || !seed[m]) return !c.work?.[m]
    const day = dayKey(t)
    const n = (seed[m].day === day ? seed[m].n : 0) + acts[m].filter((a) => a.day === day && a.at <= t).length
    return n >= WORK_DAY
  }
  const shareAt = (t) => (members.length ? members.filter((m) => !c.work?.[m] || !ROUTINE_BY_ID[c.work[m]] || finishedAt(m, t)).length / members.length : 1)
  // resting: counted hour by hour (the day cap is per calendar day); fractions carry over
  let t = c.restAt ? new Date(c.restAt).getTime() : new Date(c.since || nowMs).getTime()
  t = Math.max(t, nowMs - 8 * 864e5)
  let acc = c.restAcc || 0, rd = { ...(c.restDay || {}) }
  while (t < nowMs) {
    const next = Math.min(nowMs, t + 36e5), key = dayKey(t), share = shareAt(t)
    if (rd.date !== key) rd = { date: key, got: 0 }
    const slept = overlap(t, next, sleeps), awake = next - t - slept
    acc += share * (awake / (REST_H * 36e5) + slept / (REST_SLEEP_H * 36e5))
    const whole = Math.min(Math.floor(acc), REST_DAY_MAX - rd.got)
    if (whole > 0) { const was = rd.got; rd.got += whole; rest += whole; if (was < REST_FULL && rd.got >= REST_FULL) c.restFull = (c.restFull || 0) + 1 }
    if (rd.got >= REST_DAY_MAX) acc = 0; else acc -= Math.floor(acc)
    t = next
  }
  if (rest > 0 || rd.date !== c.restDay?.date) { c.restAt = new Date(nowMs).toISOString(); c.restAcc = acc; c.restDay = rd; changed = true }
  return { rest, done, changed }
}
