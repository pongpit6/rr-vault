/**
 * Card Puzzle V3 (spec §7 + appendix §5). Pure: no React, no store, no Math.random. Not Crystal Duel.
 * 12 chapters × 5 = 60 stages: the 24 original IDs (`cp_<map>_<k>`, k 0–2, chapters 1–8) keep their paid medals;
 * 36 new stages (k 3–4 in chapters 1–8, and chapters 9–12) use the `cpv3_` namespace. 10 objective types.
 * Play: 3 basic cards (once per turn) + 3 loaners (once per fight), energy 3 a turn, ordered queue per turn, the enemy's
 * intent for this turn is shown before you choose. Every stage has a solver-proven gold path in Classic.
 */
import { MAPS } from '../farmData'
import { hash } from './core'
import { value } from './progress'

export const CARDS = {
  S: { th: 'ฟัน', cost: 1, t: 'atk', v: 3, basic: true },
  G: { th: 'ตั้งรับ', cost: 1, t: 'block', v: 3, basic: true },
  H: { th: 'ตั้งสติ', cost: 1, t: 'heal', v: 2, basic: true },
  A: { th: 'ดาบหนัก', cost: 2, t: 'atk', v: 6 },
  B: { th: 'โล่พิทักษ์', cost: 1, t: 'block', v: 5 },
  C: { th: 'ยาฟื้นพลัง', cost: 1, t: 'heal', v: 4 },
  M: { th: 'เล็งจุดอ่อน', cost: 1, t: 'mark', v: 3 },
  X: { th: 'ทำลายเกราะ', cost: 1, t: 'break' },
  D: { th: 'ฟันคู่', cost: 1, t: 'atk', v: 4 },
  R: { th: 'คุ้มกัน', cost: 1, t: 'ally', v: 5 },
  P: { th: 'เก็บพลัง', cost: 1, t: 'energy', v: 1 },
  V: { th: 'เวททะลวง', cost: 2, t: 'atk', v: 4, pierce: true },
  // library (Adventure only, once per fight)
  cpv3_double: { th: 'ฟันสองจังหวะ', cost: 2, t: 'atk', v: 3, twice: true, lib: true },
  cpv3_flame: { th: 'เปลวระเบิด', cost: 2, t: 'atk', v: 3, all: true, lib: true },
  cpv3_barrier: { th: 'ม่านกำบัง', cost: 2, t: 'block', v: 4, next: 2, lib: true },
  cpv3_cleanse: { th: 'ชำระคำสาป', cost: 1, t: 'cleanse', v: 1, lib: true },
  cpv3_overcharge: { th: 'อัดพลัง', cost: 1, t: 'energy', v: 2, lib: true },
  cpv3_regen: { th: 'ฟื้นฟูต่อเนื่อง', cost: 1, t: 'regen', v: 2, lib: true },
  cpv3_weak: { th: 'ชี้จุดตาย', cost: 1, t: 'mark', v: 3, lib: true },
  cpv3_echo: { th: 'เสียงสะท้อน', cost: 1, t: 'echo', lib: true },
  cpv3_shatter: { th: 'ทุบเกราะ', cost: 1, t: 'shatter', v: 3, lib: true },
}
export const BASIC = ['S', 'G', 'H']
export const LIBRARY = ['cpv3_double', 'cpv3_flame', 'cpv3_barrier', 'cpv3_cleanse', 'cpv3_overcharge', 'cpv3_regen', 'cpv3_weak', 'cpv3_echo', 'cpv3_shatter']
export const cardText = (id) => { const c = CARDS[id]; return { atk: `โจมตี ${c.v}${c.twice ? '×2' : ''}${c.all ? ' ทุกตัว' : ''}${c.pierce ? ' ทะลุเกราะ ใช้เครื่องหมาย' : ''}`, block: `ป้องกัน ${c.v}${c.next ? ` (+${c.next} เทิร์นหน้า)` : ''}`, heal: `ฟื้น ${c.v}`, mark: `เครื่องหมาย +${c.v} (สูงสุด 6)`, break: 'เกราะเป็น 0', ally: `คุ้มกันพันธมิตร ${c.v}`, energy: `พลังเทิร์นหน้า +${c.v}`, cleanse: 'ลบคำสาป 1', regen: 'ฟื้น 2 ตอนต้น 2 เทิร์นถัดไป', echo: 'ทำซ้ำการ์ดโจมตีราคา 1 ใบก่อนหน้า', shatter: 'ลดเกราะ 3' }[c.t] }
export const OBJ = {
  kill: { th: 'ล้มศัตรู', icon: '⚔️' }, seal: { th: 'ผนึก: ทำลายเกราะ + คอมโบเครื่องหมาย ก่อนล้ม', icon: '🔒' }, perfect: { th: 'ไร้รอยขีดข่วน: ล้มโดยไม่เสีย HP', icon: '✨' },
  resource: { th: 'ประหยัดพลัง: ล้มโดยเหลือพลังอย่างน้อย 1', icon: '🔋' }, survive: { th: 'เอาตัวรอดจนครบเทิร์น', icon: '🛡️' }, rescue: { th: 'ปกป้องพันธมิตรให้รอด', icon: '🤝' },
  multi: { th: 'ล้มศัตรูทุกตัว', icon: '👥' }, curse: { th: 'ล้มศัตรูทั้งที่ถูกสาป (คำสาปลดพลัง)', icon: '🕯️' }, ordered: { th: 'ลำดับรูน: เทิร์นที่ล้มต้องเล่น เครื่องหมาย→ทำลายเกราะ→โจมตี ตามลำดับ', icon: '🔢' },
  evolving: { th: 'บอสวิวัฒน์: ต่ำกว่าครึ่งจะได้เกราะและตีแรงขึ้น', icon: '🐉' },
}
const KILLS = new Set(['kill', 'seal', 'perfect', 'resource', 'multi', 'curse', 'ordered', 'evolving'])

/* ---------------- 60 stages ---------------- */
// fields: o objective · hp · arm · ph · lim · hits · ally (rescue) · L loaners · g gold (T≤ for kills, HP≥ survive, Ally≥ rescue)
// multi: foes [[hp, arm, hits]]; curse: c0 start curse, cAdd [per turn]; evolving: evo { at, arm, hits }
const T24 = [
  ['kill', 7, 0, 10, 3, [2, 2, 3], null, ['A', 'B', 'C'], 1], ['kill', 10, 2, 10, 4, [2, 3, 3, 4], null, ['M', 'A', 'D'], 2], ['seal', 12, 4, 10, 4, [3, 3, 4, 4], null, ['X', 'M', 'A'], 2],
  ['survive', null, 0, 5, 3, [5, 6, 5], null, ['B', 'C', 'P'], 5], ['perfect', 10, 0, 10, 3, [3, 5, 5], null, ['A', 'D', 'B'], 2], ['kill', 14, 3, 8, 4, [4, 5, 5, 6], null, ['X', 'A', 'C'], 3],
  ['resource', 7, 0, 10, 3, [3, 3, 4], null, ['D', 'M', 'B'], 2], ['rescue', null, 0, 8, 3, [3, 4, 3], [1, 5, 2], ['R', 'B', 'C'], 3], ['seal', 13, 6, 10, 4, [4, 4, 5, 6], null, ['X', 'M', 'V'], 3],
  ['perfect', 12, 2, 10, 4, [3, 3, 4, 5], null, ['X', 'A', 'B'], 3], ['survive', null, 0, 4, 4, [4, 6, 6, 5], null, ['B', 'C', 'P'], 4], ['kill', 16, 4, 9, 4, [3, 5, 6, 6], null, ['X', 'M', 'A'], 3],
  ['resource', 11, 2, 10, 4, [3, 4, 4, 5], null, ['D', 'M', 'X'], 3], ['seal', 15, 5, 8, 4, [3, 4, 5, 6], null, ['X', 'M', 'D'], 3], ['rescue', null, 0, 7, 4, [3, 5, 4, 5], [1, 2, 5, 1], ['R', 'B', 'C'], 2],
  ['kill', 17, 0, 6, 4, [4, 4, 5, 6], null, ['M', 'A', 'C'], 3], ['perfect', 14, 0, 10, 4, [3, 5, 3, 6], null, ['A', 'D', 'B'], 3], ['seal', 16, 7, 10, 4, [4, 5, 5, 6], null, ['X', 'M', 'A'], 3],
  ['survive', null, 0, 3, 4, [5, 5, 6, 6], null, ['B', 'C', 'P'], 3], ['resource', 12, 4, 8, 4, [4, 4, 5, 6], null, ['X', 'D', 'A'], 3], ['perfect', 15, 3, 10, 4, [3, 3, 5, 6], null, ['X', 'A', 'B'], 4],
  ['rescue', null, 0, 6, 4, [4, 5, 5, 6], [1, 1, 5, 1], ['R', 'B', 'C'], 3], ['seal', 17, 6, 8, 4, [4, 5, 5, 6], null, ['X', 'M', 'A'], 4], ['resource', 18, 4, 10, 4, [4, 5, 5, 6], null, ['X', 'A', 'M'], 4],
]
// 36 new stages: k 3–4 for chapters 1–8, then chapters 9–12 × 5 (gold thresholds = the solver's proven best, see tests/check-act-cp.mjs)
const NEW = [
  // ch1
  { o: 'multi', foes: [[5, 0, [1, 1, 2]], [6, 0, [1, 2, 2]]], ph: 10, lim: 3, L: ['A', 'D', 'B'], g: 2 },
  { o: 'evolving', hp: 12, arm: 0, ph: 10, lim: 4, hits: [2, 2, 3, 3], evo: { at: 6, arm: 3, hits: [4, 4, 5, 5] }, L: ['X', 'A', 'D'], g: 2 },
  // ch2
  { o: 'curse', hp: 10, arm: 0, ph: 10, lim: 4, hits: [2, 3, 3, 4], c0: 0, cAdd: [1, 0, 0, 0], L: ['A', 'D', 'M'], g: 2 },
  { o: 'ordered', hp: 12, arm: 3, ph: 10, lim: 4, hits: [3, 3, 4, 4], L: ['M', 'X', 'A'], g: 2 },
  // ch3
  { o: 'multi', foes: [[7, 2, [2, 2, 2, 3]], [6, 0, [1, 2, 3, 3]]], ph: 10, lim: 4, L: ['X', 'A', 'D'], g: 3 },
  { o: 'perfect', hp: 11, arm: 2, ph: 10, lim: 3, hits: [3, 4, 5], L: ['X', 'A', 'B'], g: 3 },
  // ch4
  { o: 'evolving', hp: 15, arm: 2, ph: 9, lim: 4, hits: [3, 3, 4, 4], evo: { at: 8, arm: 4, hits: [5, 5, 6, 6] }, L: ['X', 'M', 'A'], g: 3 },
  { o: 'curse', hp: 13, arm: 2, ph: 10, lim: 4, hits: [3, 3, 4, 5], c0: 1, cAdd: [0, 1, 0, 0], L: ['X', 'A', 'D'], g: 3 },
  // ch5
  { o: 'ordered', hp: 15, arm: 5, ph: 9, lim: 4, hits: [3, 4, 4, 5], L: ['M', 'X', 'V'], g: 3 },
  { o: 'survive', ph: 5, lim: 4, hits: [5, 4, 6, 5], L: ['B', 'C', 'P'], g: 4 },
  // ch6
  { o: 'multi', foes: [[8, 3, [2, 3, 3, 3]], [8, 0, [2, 2, 3, 4]]], ph: 9, lim: 4, L: ['X', 'A', 'M'], g: 3 },
  { o: 'rescue', ph: 7, lim: 4, hits: [3, 4, 4, 5], ally: [2, 3, 1, 4], L: ['R', 'B', 'C'], g: 3 },
  // ch7
  { o: 'evolving', hp: 17, arm: 3, ph: 9, lim: 4, hits: [3, 4, 4, 5], evo: { at: 8, arm: 5, hits: [5, 6, 6, 6] }, L: ['X', 'M', 'A'], g: 3 },
  { o: 'curse', hp: 15, arm: 3, ph: 9, lim: 4, hits: [3, 4, 5, 5], c0: 1, cAdd: [1, 0, 0, 0], L: ['X', 'A', 'D'], g: 4 },
  // ch8
  { o: 'ordered', hp: 17, arm: 6, ph: 9, lim: 4, hits: [4, 4, 5, 6], L: ['M', 'X', 'A'], g: 3 },
  { o: 'multi', foes: [[9, 4, [3, 3, 3, 4]], [9, 2, [2, 3, 4, 4]]], ph: 9, lim: 4, L: ['X', 'A', 'V'], g: 4 },
  // ch9 ป้อมผลึก
  { o: 'seal', hp: 14, arm: 5, ph: 9, lim: 4, hits: [3, 4, 5, 5], L: ['X', 'M', 'D'], g: 3 },
  { o: 'curse', hp: 12, arm: 0, ph: 8, lim: 4, hits: [3, 4, 4, 5], c0: 2, cAdd: [0, 0, 0, 0], L: ['A', 'D', 'P'], g: 3 },
  { o: 'multi', foes: [[10, 2, [3, 3, 4, 4]], [7, 0, [2, 3, 3, 4]]], ph: 10, lim: 4, L: ['X', 'A', 'D'], g: 4 },
  { o: 'rescue', ph: 6, lim: 4, hits: [4, 4, 5, 5], ally: [1, 4, 2, 3], L: ['R', 'B', 'C'], g: 3 },
  { o: 'evolving', hp: 18, arm: 4, ph: 10, lim: 4, hits: [3, 4, 5, 5], evo: { at: 9, arm: 5, hits: [6, 6, 6, 7] }, L: ['X', 'M', 'A'], g: 4 },
  // ch10 หอคอยลม
  { o: 'ordered', hp: 14, arm: 4, ph: 10, lim: 4, hits: [3, 4, 4, 5], L: ['M', 'X', 'D'], g: 3 },
  { o: 'perfect', hp: 15, arm: 2, ph: 10, lim: 4, hits: [4, 4, 5, 5], L: ['X', 'A', 'B'], g: 4 },
  { o: 'resource', hp: 14, arm: 3, ph: 9, lim: 4, hits: [3, 4, 5, 5], L: ['X', 'A', 'M'], g: 3 },
  { o: 'survive', ph: 4, lim: 4, hits: [5, 6, 5, 6], L: ['B', 'C', 'P'], g: 3 },
  { o: 'curse', hp: 16, arm: 3, ph: 10, lim: 4, hits: [3, 4, 5, 6], c0: 1, cAdd: [0, 1, 0, 0], L: ['X', 'A', 'M'], g: 4 },
  // ch11 ทะเลเงา
  { o: 'multi', foes: [[11, 3, [3, 3, 4, 4]], [9, 3, [2, 3, 4, 5]]], ph: 10, lim: 4, L: ['X', 'A', 'V'], g: 4 },
  { o: 'seal', hp: 18, arm: 7, ph: 9, lim: 4, hits: [4, 5, 5, 6], L: ['X', 'M', 'A'], g: 4 },
  { o: 'rescue', ph: 6, lim: 4, hits: [4, 5, 5, 6], ally: [2, 2, 4, 2], L: ['R', 'B', 'C'], g: 3 },
  { o: 'evolving', hp: 19, arm: 4, ph: 9, lim: 4, hits: [4, 4, 5, 6], evo: { at: 10, arm: 6, hits: [6, 6, 7, 7] }, L: ['X', 'M', 'A'], g: 4 },
  { o: 'ordered', hp: 18, arm: 6, ph: 10, lim: 4, hits: [4, 5, 5, 6], L: ['M', 'X', 'V'], g: 4 },
  // ch12 บัลลังก์สุดท้าย
  { o: 'curse', hp: 18, arm: 4, ph: 10, lim: 4, hits: [4, 4, 5, 6], c0: 1, cAdd: [1, 0, 0, 0], L: ['X', 'A', 'D'], g: 4 },
  { o: 'multi', foes: [[12, 4, [3, 4, 4, 5]], [10, 2, [3, 3, 4, 5]]], ph: 10, lim: 4, L: ['X', 'A', 'M'], g: 4 },
  { o: 'perfect', hp: 18, arm: 4, ph: 10, lim: 4, hits: [4, 5, 5, 6], L: ['X', 'A', 'B'], g: 4 },
  { o: 'survive', ph: 3, lim: 4, hits: [6, 6, 6, 6], L: ['B', 'C', 'P'], g: 3 },
  { o: 'evolving', hp: 20, arm: 5, ph: 10, lim: 4, hits: [4, 5, 5, 6], evo: { at: 10, arm: 6, hits: [6, 7, 7, 7] }, L: ['X', 'M', 'A'], g: 4 },
]
/** solver tuning of the 36 new stages: foe HP / hazard hits lowered until solvable, gold = the proven best (DECISION_LOG #35) */
const TUNED = {"cpv3_meadow_3":{"g":2},"cpv3_meadow_4":{"g":2},"cpv3_forest_3":{"g":1},"cpv3_forest_4":{"g":2},"cpv3_mine_3":{"g":2},"cpv3_mine_4":{"g":2},"cpv3_swamp_3":{"g":3},"cpv3_swamp_4":{"g":3},"cpv3_desert_3":{"g":4,"hp":14},"cpv3_desert_4":{"g":9},"cpv3_snow_3":{"g":3},"cpv3_snow_4":{"g":1,"hits":[3,3,4,4],"ally":[2,2,1,3]},"cpv3_volcano_3":{"g":4},"cpv3_volcano_4":{"g":3,"hp":10},"cpv3_shadow_3":{"g":4,"hp":15},"cpv3_shadow_4":{"g":4},"cpv3_crystal_0":{"g":3},"cpv3_crystal_1":{"g":3,"hp":10},"cpv3_crystal_2":{"g":3},"cpv3_crystal_3":{"g":1,"hits":[4,4,4,4],"ally":[1,2,2,3]},"cpv3_crystal_4":{"g":4,"hp":17},"cpv3_wind_0":{"g":4},"cpv3_wind_1":{"g":2,"hp":12},"cpv3_wind_2":{"g":3},"cpv3_wind_3":{"g":9},"cpv3_wind_4":{"g":3,"hp":12},"cpv3_shadowsea_0":{"g":4,"foes":[10,8]},"cpv3_shadowsea_1":{"g":3},"cpv3_shadowsea_2":{"g":1,"hits":[4,4,4,5],"ally":[1,2,2,2]},"cpv3_shadowsea_3":{"g":4,"hp":17},"cpv3_shadowsea_4":{"g":4,"hp":13},"cpv3_throne_0":{"g":3,"hp":10},"cpv3_throne_1":{"g":3,"foes":[9,7]},"cpv3_throne_2":{"g":2,"hp":12},"cpv3_throne_3":{"g":6},"cpv3_throne_4":{"g":4,"hp":16}}
export const NEW_CHAPTERS = [{ id: 'crystal', th: 'ป้อมผลึก', map: 5 }, { id: 'wind', th: 'หอคอยลม', map: 6 }, { id: 'shadowsea', th: 'ทะเลเงา', map: 7 }, { id: 'throne', th: 'บัลลังก์สุดท้าย', map: 7 }]
const foeOf = (map, k) => { const ms = map.mons, normals = ms.filter((x) => x.kind === 'normal'); return k === 2 || k === 4 ? (ms.find((x) => x.kind === 'boss') || ms[0]).id : k === 1 ? (ms.find((x) => x.kind === 'elite') || ms[0]).id : (normals[k === 3 ? 1 : 0] || ms[0]).id }
export const STAGES = (() => {
  const out = []
  MAPS.slice(0, 8).forEach((m, ci) => {
    for (let k = 0; k < 3; k++) { const [o, hp, arm, ph, lim, hits, ally, L, g] = T24[ci * 3 + k]; out.push({ id: `cp_${m.id}_${k}`, ch: ci + 1, k, map: m.id, foe: foeOf(m, k), o, hp, arm, ph, lim, hits, ally, L, g, legacy: true }) }
    for (let j = 0; j < 2; j++) { const s = NEW[ci * 2 + j]; out.push({ id: `cpv3_${m.id}_${3 + j}`, ch: ci + 1, k: 3 + j, map: m.id, foe: foeOf(m, 3 + j), arm: 0, ally: null, hits: null, ...s, hp: s.hp ?? null }) }
  })
  NEW_CHAPTERS.forEach((c, i) => { const m = MAPS[c.map]; for (let k = 0; k < 5; k++) { const s = NEW[16 + i * 5 + k]; out.push({ id: `cpv3_${c.id}_${k}`, ch: 9 + i, k, map: m.id, chTh: c.th, foe: foeOf(m, k === 4 ? 2 : k % 3), arm: 0, ally: null, hits: null, ...s, hp: s.hp ?? null }) } })
  return out.map((s0) => { const tu = TUNED[s0.id] || {}; const s = { ...s0, ...('hp' in tu ? { hp: tu.hp } : {}), ...(tu.hits ? { hits: tu.hits } : {}), ...(tu.ally ? { ally: tu.ally } : {}), g: tu.g ?? s0.g, ...(tu.foes ? { foes: s0.foes.map((f, i) => [tu.foes[i], f[1], f[2]]) } : {}) }; return s }).map((s) => ({ ...s, foes: s.foes ? s.foes.map(([hp, arm, hits], i) => ({ hp, arm, hits, foe: i ? (MAPS[(MAPS.findIndex((m) => m.id === s.map))].mons.find((x) => x.kind === 'normal') || {}).id : s.foe })) : null }))
})()
export const STAGE_BY = Object.fromEntries(STAGES.map((s) => [s.id, s]))
export const CHAPTERS = 12

/* ---------------- engine ---------------- */
/** config for a fight: mode classic (fixed) | adventure (tracks) | master (classic +1 hit a turn, tracks allowed) | practice */
export function setupOf(st, mode = 'classic', tr = {}, lib = []) {
  const r = (k) => tr[k] || 0, prog = mode === 'adventure' || mode === 'master'
  const hp = prog ? Math.min(st.ph + 5, st.ph + Math.floor(value(10, 15, r('vitality'))) - 10) : st.ph
  const libN = prog ? [0, 2, 4, 6, 8, 9][r('library')] : 0
  return {
    mode, hp, energy: 3 + (prog && r('energy') >= 5 ? 1 : 0), lib: lib.filter((x) => LIBRARY.includes(x)).slice(0, libN),
    rewind: prog ? (r('rewind') >= 5 ? 2 : r('rewind') >= 3 ? 1 : 0) : 0, hints: 1 + (prog ? (r('hint') >= 5 ? 2 : r('hint') >= 2 ? 1 : 0) : 0),
    hitPlus: mode === 'master' ? 1 : 0,
  }
}
export function startState(st, setup) {
  return {
    t: 0, hp: setup.hp, maxHp: Math.max(10, setup.hp), foes: st.foes ? st.foes.map((f) => ({ hp: f.hp, arm: f.arm })) : st.hp != null ? [{ hp: st.hp, arm: st.arm || 0 }] : [],
    evolved: false, mark: 0, ally: st.o === 'rescue' ? 6 : null, curse: st.c0 || 0, nextE: 0, nextBlock: 0, regen: [], used: [], dmgTaken: 0, broken: false, combo: false,
    over: false, win: false, log: [],
  }
}
export const hitOf = (st, s, setup, fi = 0) => { const base = st.foes ? st.foes[fi].hits : s.evolved && st.evo ? st.evo.hits : st.hits; return base[s.t] + (setup?.hitPlus || 0) }
/** this turn's intent (shown before choosing) */
export const intentOf = (st, s, setup) => (s.over ? null : { hits: s.foes.length ? s.foes.map((f, i) => (f.hp > 0 ? hitOf(st, s, setup, i) : 0)) : [hitOf(st, s, setup)], ally: st.ally ? st.ally[s.t] : null, curse: st.cAdd ? st.cAdd[s.t] || 0 : 0 })
const atkTypes = new Set(['atk'])
/**
 * play one turn: q = [{ c: cardId, to?: foeIndex }] in order. Returns the new state or { bad } with a Thai reason.
 * Order matters (mark before attack, break before attack…); the queue is never sorted.
 */
export function playTurn(st, setup, s0, q) {
  if (s0.over) return { bad: 'จบแล้ว' }
  const s = { ...s0, foes: s0.foes.map((f) => ({ ...f })), used: [...s0.used], log: [...s0.log], regen: [...s0.regen] }
  let energy = Math.max(1, setup.energy + s.nextE - s.curse), block = s.nextBlock, allyBlock = 0
  s.nextE = 0; s.nextBlock = 0
  if (s.regen.length) { s.hp = Math.min(s.maxHp, s.hp + s.regen[0]); s.regen = s.regen.slice(1) }
  const seen = new Set(), hand = [...BASIC, ...st.L, ...setup.lib]
  const hazard = !s.foes.length
  const steps = []
  let lastCost1Atk = null, ordered = 0 // ordered: 1 after mark, 2 after break (in this turn)
  for (const { c, to = 0 } of q) {
    const C = CARDS[c]; if (!C || !hand.includes(c)) return { bad: 'ไม่มีการ์ดนี้' }
    if (seen.has(c)) return { bad: `${C.th} ใช้ได้ครั้งเดียวต่อเทิร์น` }
    if (!C.basic && s.used.includes(c)) return { bad: `${C.th} ใช้ไปแล้วในศึกนี้` }
    if (C.cost > energy) return { bad: `พลังไม่พอสำหรับ${C.th}` }
    if (hazard && (C.t === 'atk' || C.t === 'break' || C.t === 'shatter' || C.t === 'echo')) return { bad: 'ด่านนี้โจมตีไม่ได้ (ต้องเอาตัวรอด)' }
    if (C.t === 'ally' && s.ally == null) return { bad: 'ใช้ได้เฉพาะด่านคุ้มกัน' }
    if (C.t === 'energy' && c === 'P' && s.used.includes('P')) return { bad: 'เก็บพลังใช้ได้ครั้งเดียว' }
    const target = s.foes[to]; if ((C.t === 'atk' && !C.all) || C.t === 'break' || C.t === 'shatter') { if (!target || target.hp <= 0) return { bad: 'เลือกเป้าหมายที่ยังไม่ล้ม' } }
    energy -= C.cost; seen.add(c); if (!C.basic) s.used.push(c)
    const hit = (f, v, pierce) => { let d = v + s.mark; const hadMark = s.mark; s.mark = 0
      if (pierce) { f.hp -= d } else { const ab = Math.min(f.arm, d); f.arm -= ab; d -= ab; f.hp -= d }
      if (hadMark >= 3 && d > 0) s.combo = true; return d }
    if (C.t === 'atk') {
      const targets = C.all ? s.foes.filter((f) => f.hp > 0) : [target]
      for (const f of targets) { hit(f, C.v, C.pierce); if (C.twice && f.hp > 0) hit(f, C.v, false) }
      if (C.cost === 1 && !C.twice) lastCost1Atk = c
      if (ordered === 2) ordered = 3
    } else if (C.t === 'echo') { if (!lastCost1Atk) return { bad: 'ต้องมีการ์ดโจมตีราคา 1 ก่อนหน้าในเทิร์นนี้' }; hit(target, CARDS[lastCost1Atk].v, false); if (ordered === 2) ordered = 3 }
    else if (C.t === 'block') { block += C.v; if (C.next) s.nextBlock += C.next }
    else if (C.t === 'heal') s.hp = Math.min(s.maxHp, s.hp + C.v)
    else if (C.t === 'mark') { s.mark = Math.min(6, s.mark + C.v); if (ordered === 0) ordered = 1 }
    else if (C.t === 'break') { if (target.arm > 0) s.broken = true; target.arm = 0; if (ordered === 1) ordered = 2 }
    else if (C.t === 'shatter') { if (target.arm > 0) s.broken = true; target.arm = Math.max(0, target.arm - C.v); if (ordered === 1) ordered = 2 }
    else if (C.t === 'ally') allyBlock += C.v
    else if (C.t === 'energy') s.nextE = Math.min(c === 'P' ? 1 : 2, s.nextE + C.v)
    else if (C.t === 'cleanse') s.curse = Math.max(0, s.curse - 1)
    else if (C.t === 'regen') s.regen = [2, 2]
    // evolving boss: crossing half HP gives armor once (applies to later cards)
    if (st.o === 'evolving' && !s.evolved && s.foes[0].hp > 0 && s.foes[0].hp <= st.evo.at) { s.evolved = true; s.foes[0].arm += st.evo.arm }
    steps.push({ c, to })
    // lethal: stop at once
    if (s.foes.length && s.foes.every((f) => f.hp <= 0)) {
      const ok = st.o === 'seal' ? s.broken && s.combo : st.o === 'perfect' ? s.dmgTaken === 0 : st.o === 'resource' ? energy >= 1 : st.o === 'ordered' ? ordered === 3 : true
      s.log.push({ t: s.t, q: steps, lethal: true }); s.t += 1
      return { ...s, over: true, win: ok, why: ok ? null : st.o === 'seal' ? 'ต้องทำลายเกราะและคอมโบเครื่องหมายก่อนล้ม' : st.o === 'perfect' ? 'เสีย HP ไปแล้ว' : st.o === 'resource' ? 'ไม่มีพลังเหลือตอนล้ม' : 'เทิร์นที่ล้มไม่ได้เล่นตามลำดับรูน', energyLeft: energy }
    }
  }
  // enemy action
  let lost = 0, allyLost = 0
  if (hazard) { const h = hitOf(st, s, setup); lost = Math.max(0, h - block) }
  else s.foes.forEach((f, i) => { if (f.hp > 0) { const h = hitOf(st, s, setup, i); const d = Math.max(0, h - block); block = Math.max(0, block - h); lost += d } })
  s.hp -= lost; s.dmgTaken += lost
  if (s.ally != null) { allyLost = Math.max(0, st.ally[s.t] - allyBlock); s.ally -= allyLost }
  if (st.cAdd) s.curse += st.cAdd[s.t] || 0
  s.log.push({ t: s.t, q: steps, lost, allyLost })
  s.t += 1
  if (s.hp <= 0 || (s.ally != null && s.ally <= 0)) return { ...s, over: true, win: false, why: s.hp <= 0 ? 'HP หมด' : 'พันธมิตรล้ม' }
  if (s.t >= st.lim) { const ok = !KILLS.has(st.o); return { ...s, over: true, win: ok, why: ok ? null : 'หมดเทิร์นก่อนล้มศัตรู' } }
  return s
}
export function medalOf(st, s) {
  if (!s.win) return null
  if (KILLS.has(st.o)) return s.t <= st.g ? 'gold' : s.t <= st.lim - 1 ? 'silver' : 'bronze'
  if (st.o === 'survive') return s.hp >= st.g ? 'gold' : s.hp >= 3 ? 'silver' : 'bronze'
  return s.ally >= st.g ? 'gold' : s.ally >= Math.max(1, st.g - 1) ? 'silver' : 'bronze'
}
/** replay a fight from its turns (each turn = an ordered queue) */
export function replay(st, setup, turns) { let s = startState(st, setup); for (const q of turns) { const n = playTurn(st, setup, s, q); if (n.bad) return { ...s, bad: n.bad }; s = n; if (s.over) break } return s }

/* ---------------- solver: every ordered queue per turn, DFS with state memo ---------------- */
function queuesOf(st, setup, s) {
  const hand = [...BASIC, ...st.L, ...setup.lib].filter((c) => CARDS[c].basic || !s.used.includes(c))
  const energy = Math.max(1, setup.energy + s.nextE - s.curse), alive = s.foes.map((f, i) => (f.hp > 0 ? i : -1)).filter((i) => i >= 0)
  const out = [[]]
  const rec = (q, e, left) => { for (const c of left) { const C = CARDS[c]; if (C.cost > e) continue
    const tgts = (C.t === 'atk' && !C.all) || C.t === 'break' || C.t === 'shatter' || C.t === 'echo' ? (alive.length ? alive : [0]) : [0]
    for (const to of tgts) { const nq = [...q, { c, to }]; out.push(nq); rec(nq, e - C.cost, left.filter((x) => x !== c)) } } }
  rec([], energy, hand)
  return out
}
const keyOf = (s) => `${s.t}|${s.hp}|${s.foes.map((f) => `${f.hp},${f.arm}`).join(';')}|${s.mark}|${s.ally}|${s.curse}|${s.nextE}|${s.nextBlock}|${s.regen.join(',')}|${s.used.slice().sort().join(',')}|${s.dmgTaken > 0 ? 1 : 0}|${s.broken ? 1 : 0}|${s.combo ? 1 : 0}|${s.evolved ? 1 : 0}`
/** best medal reachable and one witness (list of turn queues). rank: gold 3 silver 2 bronze 1 */
export function solve(st, setup = setupOf(st), from = null, budget = Infinity) {
  const memo = new Map(), R = { gold: 3, silver: 2, bronze: 1 }; let spent = 0
  const score = (s) => { const m = medalOf(st, s); if (!m) return -1; return R[m] * 100 + (KILLS.has(st.o) ? 10 - s.t : st.o === 'survive' ? s.hp : s.ally) }
  const dfs = (s) => {
    const k = keyOf(s); if (memo.has(k)) return memo.get(k)
    if (++spent > budget) return { v: -1, plan: null, cut: true }
    let best = { v: -1, plan: null }
    for (const q of queuesOf(st, setup, s)) {
      const n = playTurn(st, setup, s, q); if (n.bad) continue
      if (n.over) { const v = score(n); if (v > best.v) best = { v, plan: [q], end: n } }
      else { const r = dfs(n); if (r.v > best.v) best = { v: r.v, plan: [q, ...r.plan], end: r.end } }
      if (best.v >= 300 + 9) break
    }
    memo.set(k, best); return best
  }
  const r = dfs(from || startState(st, setup))
  return { medal: r.v >= 300 ? 'gold' : r.v >= 200 ? 'silver' : r.v >= 100 ? 'bronze' : null, plan: r.plan, end: r.end, cut: spent > budget }
}
export const CP_TK = { gold: 3, silver: 2, bronze: 1 }, CP_TRIES = 3
/** V2 hint budget: at most 50,000 states searched per press */
export const HINT_BUDGET = 50000
/** what is still missing to win, in words (hint 1 is free of any card): from the stage objective and the live state */
export function missingOf(st, s) {
  if (KILLS.has(st.o)) { const hp = s.foes.reduce((a, f) => a + Math.max(0, f.hp), 0); return `ต้องลด HP ศัตรูอีก ${hp}${st.lim ? ` ภายในเทิร์น ${st.lim}` : ''}` }
  if (st.o === 'survive') return `ต้องรอดถึงจบเทิร์น ${st.lim} · HP ตอนนี้ ${s.hp} (ทองต้องเหลือ ≥ ${st.g})`
  return `ต้องให้พวกพ้องรอด · ตอนนี้ ${s.ally} (ทองต้องรอด ≥ ${st.g})`
}
/** chapter unlock: chapters 1–8 follow their map; 9–12 open after chapter 8 stage 3 (any medal); within a chapter in order */
export function unlocked(sid, medals = {}, openMaps = []) {
  const st = STAGE_BY[sid]; if (!st) return false
  if (st.ch <= 8 && !openMaps.includes(st.map)) return false
  if (st.ch > 8 && !medals[STAGES.find((x) => x.ch === 8 && x.k === 2).id]) return false
  if (st.k === 0) return st.ch <= 8 || st.ch === 9 || !!medals[STAGES.find((x) => x.ch === st.ch - 1 && x.k === 4).id]
  const prev = STAGES.find((x) => x.ch === st.ch && x.k === st.k - 1)
  return !!medals[prev.id]
}
/** weekly puzzle: a template from opened chapters with a seeded ±1 tweak, solver-checked (gold reachable, ≥2 turns) */
export function weeklyOf(week, medals = {}, openMaps = []) {
  const pool = STAGES.filter((s) => unlocked(s.id, medals, openMaps))
  for (let i = 0; i < 20 && pool.length; i++) {
    const base = pool[hash(`cp:weekly:${week}:${i}`) % pool.length], d = (hash(`cp:wk:d:${week}:${i}`) % 3) - 1
    const st = { ...base, id: `cpw_${week}`, weekly: true, ...(KILLS.has(base.o) && base.hp != null ? { hp: Math.max(3, base.hp + d) } : {}), ...(!KILLS.has(base.o) ? { ph: Math.min(10, Math.max(3, base.ph + d)) } : {}) }
    const r = solve(st); if (r.medal === 'gold' && r.plan.length >= 2) return st
  }
  return pool.length ? { ...STAGES[2], id: `cpw_${week}`, weekly: true } : null
}
