/**
 * Four more activities (owner, 7 Dec 2026: "ทำได้เลย"). Owner choices: card puzzle uses the player's own album,
 * Kingdom Defense = place defenders on 3 lanes and watch, crafting = a weekly workshop order puzzle, rewards =
 * materials + a little FIAT. Same rules as minigames.js: seeded (refresh cannot re-roll), no GOLD or gold shards,
 * no drop-rate changes. Every stage/order/defence is checked solvable in tests/check-games2.mjs.
 */
import { MAPS, MON_BY_ID, MAP_BY_ID } from './farmData'
import { CARD_ABILITY } from './cards'

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
const rnd01 = (s) => hash(s) / 4294967296

/* =============== 1. card puzzle (ปริศนาการ์ด) =============== */
// 8 chapters (one per map) × 3 stages. The enemy has HP and hits every turn (harder below half HP). You have 10 HP,
// 3 energy a turn, up to 4 turns. Three basic cards can be played once each turn; up to 3 album cards join the hand and
// each can be played once per fight. Album cards: attack / guard / heal / mark by their ability, stronger with level,
// +1 on their own map. Medal by turns: 2 gold, 3 silver, 4 bronze. Rewards paid once per stage per medal.
export const CP_HP = 10, CP_ENERGY = 3, CP_TURNS = 4, CP_HAND = 3
export const CP_BASIC = [
  { id: 'b_slash', name: 'ฟัน', type: 'atk', v: 3, cost: 1, basic: true },
  { id: 'b_guard', name: 'ตั้งรับ', type: 'block', v: 3, cost: 1, basic: true },
  { id: 'b_mend', name: 'ตั้งสติ', type: 'heal', v: 2, cost: 1, basic: true },
]
const TYPE_OF = { power: 'atk', weaken: 'atk', crystal: 'atk', elite: 'atk', second: 'block', trophyDrop: 'block', trophy: 'block', mana: 'heal', proc: 'heal', glow: 'heal', rare: 'mark', night: 'mark', mat: 'mark', sell: 'mark' }
export const CP_TYPE_TH = { atk: 'โจมตี', block: 'ป้องกัน', heal: 'ฟื้นฟู', mark: 'เล็งจุดอ่อน' }
/** an album card as a puzzle card */
export function cpCard(id, lv = 1, glow = false, stageMap = null) {
  const m = MON_BY_ID[id], type = TYPE_OF[CARD_ABILITY[id]] || 'atk'
  const kind = m?.kind === 'boss' ? 2 : m?.kind === 'elite' ? 1 : 0
  const base = { atk: 3, block: 4, heal: 3, mark: 2 }[type]
  const v = base + kind + Math.floor((glow ? 10 : lv) / 4) + (stageMap && m?.map === stageMap ? 1 : 0)
  return { id: (glow ? 'g:' : 'c:') + id, mon: id, name: m?.name || id, type, v, cost: kind >= 1 || v >= 6 ? 2 : 1, glow }
}
export const CP_STAGES = MAPS.flatMap((m, mi) => [0, 1, 2].map((k) => {
  const boss = k === 2, t = mi + 1
  return { id: `cp_${m.id}_${k}`, map: m.id, n: k + 1, foe: boss ? m.mons.find((x) => x.kind === 'boss').id : k === 1 ? m.mons.find((x) => x.kind === 'elite').id : m.mons[0].id,
    hp: 7 + Math.round(t * 0.6) + k * 2, hit: 1 + Math.floor(t / 3) + (boss ? 1 : 0), rage: 2 }
}))
export const CP_BY_ID = Object.fromEntries(CP_STAGES.map((s) => [s.id, s]))
// owner 8 Dec 2026: played turn by turn (no plan preview), 3 tries a Bangkok day; a better medal pays tickets (the difference)
export const CP_TRIES = 3, CP_TK = { gold: 3, silver: 2, bronze: 1 }
export const CP_MEDAL = [{ turns: 2, id: 'gold', name: 'ทอง' }, { turns: 3, id: 'silver', name: 'เงิน' }, { turns: 4, id: 'bronze', name: 'ทองแดง' }]
export const cpReward = (st, medal) => { const t = MAP_BY_ID[st.map].tier; return medal === 'gold' ? { fiat: 20 * t, items: { mcrystal: 1, page: 1 } } : medal === 'silver' ? { fiat: 15 * t, items: { mcrystal: 1 } } : { fiat: 10 * t, items: {} } }
/** play a fight: turns = [[cardId, ...], ...]; hand = album cards chosen (objects from cpCard). Returns the log and result. */
export function cpPlay(st, hand = [], turns = []) {
  let hp = CP_HP, foe = st.hp, mark = 0
  const used = new Set(), log = []
  const all = [...CP_BASIC, ...hand.slice(0, CP_HAND)], by = Object.fromEntries(all.map((c) => [c.id, c]))
  for (let t = 0; t < Math.min(turns.length, CP_TURNS); t++) {
    let energy = CP_ENERGY, block = 0
    const seen = new Set(), acts = []
    for (const id of turns[t]) {
      const c = by[id]
      if (!c || seen.has(id) || (!c.basic && used.has(id)) || c.cost > energy) return { ok: false, bad: `เทิร์น ${t + 1}: ใช้ ${c?.name || id} ไม่ได้`, log, hp, foe }
      energy -= c.cost; seen.add(id); if (!c.basic) used.add(id)
      if (c.type === 'atk') { foe -= c.v + mark; mark = 0 } else if (c.type === 'block') { block += c.v } else if (c.type === 'heal') { hp = Math.min(CP_HP, hp + c.v) } else if (c.type === 'mark') { mark += c.v }
      acts.push(c.name)
    }
    if (foe <= 0) { log.push({ t: t + 1, acts, foe: 0, hp }); return { ok: true, win: true, turns: t + 1, medal: CP_MEDAL.find((m) => t + 1 <= m.turns).id, log, hp, foe: 0 } }
    const dmg = st.hit + (foe * 2 <= st.hp ? st.rage : 0)
    hp -= Math.max(0, dmg - block)
    log.push({ t: t + 1, acts, foe, hp, dmg: Math.max(0, dmg - block) })
    if (hp <= 0) return { ok: true, win: false, lost: true, log, hp, foe }
  }
  return { ok: true, win: false, log, hp, foe }
}
/** best medal a hand can reach (exhaustive, small): used by tests and the "possible?" hint */
export function cpBest(st, hand = []) {
  const all = [...CP_BASIC, ...hand.slice(0, CP_HAND)]
  const subsets = []
  for (let mask = 0; mask < 1 << all.length; mask++) { const s = all.filter((_, i) => mask & (1 << i)); if (s.reduce((t, c) => t + c.cost, 0) <= CP_ENERGY) subsets.push(s.map((c) => c.id)) }
  let best = 99
  const go = (turns) => {
    const r = cpPlay(st, hand, turns)
    if (!r.ok || r.lost) return
    if (r.win) { best = Math.min(best, r.turns); return }
    if (turns.length >= CP_TURNS || turns.length + 1 >= best) return
    for (const s of subsets) go([...turns, s])
  }
  go([])
  return best <= CP_TURNS ? CP_MEDAL.find((m) => best <= m.turns).id : null
}

/* =============== 2. workshop order (ใบสั่งงานโรงช่าง) =============== */
// One order a week. Reach the progress target within 8 steps; quality and durability decide the medal.
export const WS_STEPS = 8, WS_DUR = 6, WS_TOOLS = 2
export const WS_ACTS = {
  work: { name: 'ตีขึ้นรูป', p: 3, q: 0, d: -1 },
  polish: { name: 'ขัดเกลา', p: 0, q: 2, d: -1 },
  fine: { name: 'งานประณีต', p: 1, q: 2, d: -1, focus: -1 },
  focus: { name: 'รวมสมาธิ', p: 0, q: 0, d: 0, focus: 1 },
  repair: { name: 'ซ่อมเครื่องมือ', p: 0, q: 0, d: 2, tool: -1 },
}
const WS_ITEMS = ['ตะเกียงผลึก', 'โล่ไม้เนื้อแข็ง', 'สร้อยขนนก', 'กระบี่เหล็กกล้า', 'ผ้าคลุมย้อมคราม', 'คัมภีร์ปกหนัง', 'กำไลหินเวท', 'ธงกิลด์']
export function wsOrder(week) {
  const i = hash(week + 'ws')
  return { id: `ws_${week}`, name: WS_ITEMS[i % WS_ITEMS.length], p: 9 + (i % 3), q: 3 + ((i >>> 3) % 4) } // every p/q pair here has gold plans (tests)
}
export function wsRun(order, acts = []) {
  let p = 0, q = 0, d = WS_DUR, focus = 0, tool = WS_TOOLS
  for (const [i, k] of acts.slice(0, WS_STEPS).entries()) {
    const a = WS_ACTS[k]
    if (!a || (a.focus < 0 && focus < 1) || (a.tool < 0 && tool < 1) || (a.d < 0 && d < 1)) return { bad: `ขั้นที่ ${i + 1}: ทำ${a?.name || k}ไม่ได้`, p, q, d, focus, tool }
    p += a.p; q += a.q; d = Math.min(WS_DUR, d + a.d); focus += a.focus || 0; tool += a.tool || 0
  }
  const done = p >= order.p
  const medal = !done ? null : q >= order.q && d >= 1 ? 'gold' : q >= order.q - 2 ? 'silver' : 'bronze'
  return { p, q, d, focus, tool, done, medal, steps: acts.length }
}
export const WS_REWARD = { gold: { fiat: 120, items: { ink: 1, mcrystal: 1, page: 1 } }, silver: { fiat: 80, items: { ink: 1, mcrystal: 1 } }, bronze: { fiat: 50, items: { ink: 1 } } }

/* =============== 3. camp expedition (คณะสำรวจแคมป์) =============== */
// Once a week: 3 events on the way. For each, pick a member (each once) and a pace. Matching the member to the hazard
// helps. The roll for each event is seeded by week + event + choice, so trying again shows the same result.
export const CE_PACE = { safe: { name: 'ระวัง', p: 1, chance: 0.88, harm: 1 }, std: { name: 'ปกติ', p: 2, chance: 0.75, harm: 2 }, rush: { name: 'เร่ง', p: 3, chance: 0.58, harm: 3 } }
export const CE_HAZ = { cliff: { name: 'หน้าผาลื่น', fit: 'ranger' }, beast: { name: 'สัตว์ป่าดุร้าย', fit: 'knight' }, fog: { name: 'หมอกเวท', fit: 'mage' }, sick: { name: 'ไข้ป่า', fit: 'healer' } }
export const CE_FIT = 0.15, CE_INTEGRITY = 6
export function ceTrip(week) { const hz = Object.keys(CE_HAZ); return { id: `ce_${week}`, events: [0, 1, 2].map((i) => hz[hash(`${week}:ce${i}`) % hz.length]) } }
export function ceRun(trip, picks = []) {
  let prog = 0, integ = CE_INTEGRITY
  const res = picks.slice(0, 3).map(([who, pace], i) => {
    const P = CE_PACE[pace], fit = CE_HAZ[trip.events[i]].fit === who
    const chance = Math.min(0.97, P.chance + (fit ? CE_FIT : 0)), ok = rnd01(`${trip.id}:${i}:${who}:${pace}`) < chance
    if (ok) prog += P.p; else integ -= P.harm
    return { who, pace, fit, chance, ok }
  })
  const medal = res.length < 3 ? null : prog >= 7 && integ >= 4 ? 'gold' : prog >= 5 ? 'silver' : prog >= 3 ? 'bronze' : null
  return { res, prog, integ, medal }
}
export const CE_REWARD = { gold: { fiat: 100, mats: 12, items: { mcrystal: 1, ink: 1 } }, silver: { fiat: 60, mats: 8, items: { ink: 1 } }, bronze: { fiat: 30, mats: 5, items: {} } }

/* =============== 4. Kingdom Defense (ป้องกันอาณาจักร) =============== */
// One siege a week: 5 waves on 3 lanes (left / middle / right). Place the 4 members and your fielded shadows on lanes,
// then spend 6 supply between waves on walls (+2 defence on a lane for the rest of the siege). Each wave, a lane holds
// if its defence ≥ the wave's strength there; the overflow hurts the town (20 HP). Fully deterministic; retry freely,
// the first win of the week pays by medal (town HP left).
export const KD_LANES = ['ซ้าย', 'กลาง', 'ขวา'], KD_TOWN = 20, KD_SUPPLY = 6, KD_WALL = 2, KD_WAVES = 5
export const KD_MEMBER = { knight: 4, healer: 2, mage: 3, ranger: 3 } // base defence of each member on a lane
export const KD_MEMBER_ROLE = { knight: 'แนวหน้ารับหนัก', healer: 'รักษาแนว: ลดความเสียหายที่ทะลุ 1', mage: 'เวทกวาด: +1 เมื่อคลื่นมี 3 ตัวขึ้นไป', ranger: 'ยิงไกล: +1 กับเลนข้าง ๆ' }
export const KD_SHADOW = 2 // each fielded shadow on a lane
/** this week's siege: per wave, the strength on each lane and how many monsters (from open maps) */
export function kdSiege(week, openMaps = MAPS) {
  const maps = openMaps.length ? openMaps : [MAPS[0]], tier = Math.max(...maps.map((m) => m.tier))
  const waves = Array.from({ length: KD_WAVES }, (_, w) => KD_LANES.map((_, l) => {
    const r = hash(`${week}:kd${w}:${l}`), n = 1 + (r % 3) + (w >= 3 ? 1 : 0)
    const mons = Array.from({ length: n }, (_, j) => { const m = maps[(r >>> (j + 2)) % maps.length]; return m.mons[(r >>> (j * 3)) % 13].id })
    return { n, mons, str: 2 + n + Math.floor(tier / 4) + w + (r % 3) }
  }))
  return { id: `kd_${week}`, waves }
}
/** resolve a defence plan: place = { knight: 0..2, healer, mage, ranger, [shadowId]: lane }, walls = [[lane, ...] per wave before it] */
export function kdRun(siege, place = {}, walls = []) {
  let town = KD_TOWN, supply = KD_SUPPLY
  const wall = [0, 0, 0], log = []
  for (let w = 0; w < siege.waves.length; w++) {
    for (const l of walls[w] || []) { if (supply < 1 || l < 0 || l > 2) return { bad: `คลื่น ${w + 1}: เสบียงไม่พอสร้างกำแพง`, town, log }; supply--; wall[l] += KD_WALL }
    const lanes = siege.waves[w].map((wave, l) => {
      let def = wall[l]
      for (const [k, lane] of Object.entries(place)) {
        if (KD_MEMBER[k] != null) { if (lane === l) def += KD_MEMBER[k] + (k === 'mage' && wave.n >= 3 ? 1 : 0); if (k === 'ranger' && Math.abs(lane - l) === 1) def += 1 }
        else if (lane === l) def += KD_SHADOW
      }
      const through = Math.max(0, wave.str - def), heal = place.healer === l && through > 0 ? 1 : 0
      return { def, str: wave.str, hurt: Math.max(0, through - heal) }
    })
    const hurt = lanes.reduce((t, x) => t + x.hurt, 0)
    town -= hurt; log.push({ w: w + 1, lanes, hurt, town })
    if (town <= 0) return { win: false, town: 0, log, supply }
  }
  const medal = town >= 16 ? 'gold' : town >= 10 ? 'silver' : 'bronze'
  return { win: true, town, log, medal, supply }
}
export const KD_REWARD = { gold: { fiat: 150, items: { mcrystal: 2, page: 1 } }, silver: { fiat: 100, items: { mcrystal: 1 } }, bronze: { fiat: 60, items: {} } }
export const CE_MATS = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather']
export const ceMat = (week) => CE_MATS[hash(week + 'cem') % CE_MATS.length]
