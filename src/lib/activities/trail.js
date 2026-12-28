/**
 * Treasure Expedition V3 (spec §6 + appendix §4). Pure: no React, no store, no Math.random.
 * 12 map families with their own graph (8–12 nodes) × 6 objective families = 72 pairs. Each pair has solver-checked
 * variants: a logical player with no upgrades and no pet can win inside 5 days × 2 AP (10 AP). Variants that fail are
 * never offered. The answer is fixed when the run starts; the UI never reveals it before the end.
 * One action model for every objective: move (1 AP) · inspect (1) · consult (1, once) · pet (1, by bag rank) ·
 * final action at the site (dig / open / submit / accuse = 2 AP; seals 1 AP each, a wrong seal costs its AP only).
 */
import { hash, U, shuffle } from './core'

/** a ruin explored well (lib/play/delve.js) gives 1 spare step back, at most twice an expedition */
export const LAMP_Q = 0.8, LAMP_MAX = 2
export const DAYS = 5, AP_DAY = 2, SPARE_MAX = 2
const P = (x, y) => [x, y]
/* ---------------- 12 maps: different topologies, node 0 = camp ---------------- */
export const MAPS = [
  { id: 'forest', th: 'ป่าโบราณ', bg: 'map_forest', names: ['ค่าย', 'ป่าหิน', 'หมู่บ้าน', 'สะพานเก่า', 'ซากวิหาร', 'ถ้ำ', 'บ่อน้ำ', 'หอคอย'],
    xy: [P(0.1, 0.5), P(0.3, 0.18), P(0.3, 0.75), P(0.5, 0.5), P(0.7, 0.15), P(0.7, 0.43), P(0.7, 0.8), P(0.9, 0.5)],
    e: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 5], [2, 6], [4, 7], [5, 7], [6, 7]], cut: [0, 3] },
  { id: 'ghost', th: 'เมืองร้าง', bg: 'map_desert_evening', names: ['ประตูเมือง', 'ตลาดร้าง', 'บ่อกลาง', 'โรงเตี๊ยม', 'ลานกลาง', 'โบสถ์', 'โรงตีเหล็ก', 'บ้านขุนนาง', 'หอระฆัง'],
    xy: [P(0.12, 0.15), P(0.5, 0.15), P(0.88, 0.15), P(0.12, 0.5), P(0.5, 0.5), P(0.88, 0.5), P(0.12, 0.85), P(0.5, 0.85), P(0.88, 0.85)],
    e: [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]], cut: [0, 4] },
  { id: 'ice', th: 'ถ้ำน้ำแข็ง', bg: 'map_snow', names: ['ปากถ้ำ', 'โถงน้ำแข็ง', 'ทางแคบ', 'ธารเยือกแข็ง', 'ห้องผลึก', 'โพรงลึก', 'หินย้อย', 'รังค้างคาว', 'บ่อน้ำแข็ง', 'ซอกเงียบ'],
    xy: [P(0.08, 0.5), P(0.25, 0.5), P(0.42, 0.5), P(0.58, 0.5), P(0.75, 0.5), P(0.92, 0.5), P(0.25, 0.15), P(0.58, 0.15), P(0.92, 0.85), P(0.42, 0.85)],
    e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [3, 7], [5, 8], [2, 9], [6, 7]], cut: [0, 2] },
  { id: 'desert', th: 'ทะเลทราย', bg: 'map_desert', names: ['กองคาราวาน', 'โอเอซิส', 'เนินทราย', 'กระดูกยักษ์', 'บ่อแห้ง', 'เสาหิน', 'ซากเรือ', 'ทุ่งหนาม', 'หลุมทราย', 'หอสังเกต'],
    xy: [P(0.08, 0.5), P(0.4, 0.5), P(0.4, 0.12), P(0.7, 0.2), P(0.75, 0.5), P(0.7, 0.8), P(0.4, 0.88), P(0.18, 0.82), P(0.95, 0.2), P(0.95, 0.8)],
    e: [[0, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [0, 7], [7, 6], [3, 8], [5, 9], [4, 8], [4, 9]], cut: [0, 4] },
  { id: 'island', th: 'เกาะ', bg: 'map_meadow_morning', names: ['ท่าเรือ', 'ป่าชายหาด', 'แนวปะการัง', 'ประภาคาร', 'หน้าผา', 'ถ้ำทะเล', 'ลากูน', 'หมู่บ้านชาวประมง', 'ซากเรืออับปาง', 'เนินมะพร้าว', 'ปากแม่น้ำ'],
    xy: Array.from({ length: 11 }, (_, i) => P(0.5 + 0.42 * Math.cos(Math.PI + (2 * Math.PI * i) / 11), 0.5 + 0.4 * Math.sin(Math.PI + (2 * Math.PI * i) / 11))).map(([x, y]) => P(+x.toFixed(3), +y.toFixed(3))),
    e: [...Array.from({ length: 11 }, (_, i) => [i, (i + 1) % 11]), [0, 5], [3, 8]], cut: [2, 7] },
  { id: 'ruins', th: 'ซากอารยธรรม', bg: 'map_core', names: ['ทางเข้า', 'เสาหินแรก', 'ลานพิธี', 'ซุ้มประตู', 'หอดาว', 'ปลายถนน', 'ศาลาร้าง', 'บ่อพิธี', 'คลังหิน', 'รูปปั้น', 'ห้องจารึก', 'แท่นบูชา'],
    xy: [P(0.08, 0.3), P(0.25, 0.3), P(0.42, 0.3), P(0.58, 0.3), P(0.75, 0.3), P(0.92, 0.3), P(0.08, 0.72), P(0.25, 0.72), P(0.42, 0.72), P(0.58, 0.72), P(0.75, 0.72), P(0.92, 0.72)],
    e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [0, 6], [2, 8], [4, 10], [5, 11]], cut: [1, 7] },
  { id: 'swamp', th: 'หนองน้ำ', bg: 'map_swamp', names: ['ขอบหนอง', 'สะพานไม้', 'ต้นไม้ใหญ่', 'กอกก', 'เกาะโคลน', 'กระท่อมแม่มด', 'ดงบัว', 'ทางน้ำวน', 'ซากต้นไม้'],
    xy: [P(0.08, 0.5), P(0.3, 0.5), P(0.5, 0.25), P(0.5, 0.75), P(0.72, 0.1), P(0.72, 0.4), P(0.72, 0.62), P(0.72, 0.9), P(0.93, 0.9)],
    e: [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5], [3, 6], [3, 7], [7, 8]], cut: [5, 6] },
  { id: 'valley', th: 'หุบเขา', bg: 'map_meadow', names: ['ปากหุบ', 'ทุ่งแกะ', 'ลำธาร', 'สะพานเชือก', 'ฝั่งไกล', 'ถ้ำหมี', 'น้ำตก', 'ศาลเจ้า', 'ยอดเนิน', 'ป่าสน'],
    xy: [P(0.08, 0.5), P(0.25, 0.2), P(0.25, 0.8), P(0.45, 0.5), P(0.62, 0.5), P(0.78, 0.18), P(0.78, 0.82), P(0.92, 0.5), P(0.6, 0.1), P(0.6, 0.9)],
    e: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [3, 4], [4, 5], [4, 6], [5, 7], [6, 7], [4, 8], [5, 8], [4, 9], [6, 9]], cut: [1, 8] },
  { id: 'mine', th: 'เหมือง', bg: 'map_mine', names: ['ปากเหมือง', 'ลิฟต์ไม้', 'อุโมงค์ 1', 'อุโมงค์ 2', 'สายแร่', 'ปล่องลม', 'ชั้นล่าง', 'ห้องเครื่อง', 'โพรงน้ำ', 'รางแร่', 'ห้องถล่ม'],
    xy: [P(0.5, 0.08), P(0.5, 0.28), P(0.25, 0.28), P(0.75, 0.28), P(0.25, 0.52), P(0.75, 0.52), P(0.5, 0.62), P(0.15, 0.82), P(0.5, 0.88), P(0.85, 0.82), P(0.9, 0.28)],
    e: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [4, 7], [6, 8], [5, 9], [3, 10], [7, 8], [8, 9]], cut: [1, 6] },
  { id: 'fort', th: 'ป้อม', bg: 'stage_siege', names: ['ประตูป้อม', 'หอมุมเหนือ', 'กำแพงเหนือ', 'หอมุมตะวันออก', 'กำแพงตะวันออก', 'หอมุมใต้', 'กำแพงใต้', 'หอมุมตะวันตก', 'ลานฝึก', 'คลังอาวุธ', 'บ่อน้ำ', 'ห้องแม่ทัพ'],
    xy: [P(0.1, 0.5), P(0.1, 0.1), P(0.5, 0.1), P(0.9, 0.1), P(0.9, 0.5), P(0.9, 0.9), P(0.5, 0.9), P(0.1, 0.9), P(0.35, 0.5), P(0.5, 0.32), P(0.5, 0.68), P(0.65, 0.5)],
    e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 8], [8, 9], [8, 10], [9, 11], [10, 11], [11, 4], [2, 9], [6, 10]], cut: [8, 11] },
  { id: 'arcane', th: 'ป่าเวท', bg: 'map_forest_night', names: ['วงหิน', 'ต้นไม้แสง', 'บ่อเวท', 'เห็ดยักษ์', 'แท่นจันทร์', 'ศิลาร้อง', 'ทางหมอก', 'รังภูต', 'ลานหิ่งห้อย', 'ใจกลางป่า'],
    xy: [P(0.08, 0.5), ...Array.from({ length: 8 }, (_, i) => P(+(0.55 + 0.36 * Math.cos(Math.PI + (2 * Math.PI * i) / 8)).toFixed(3), +(0.5 + 0.4 * Math.sin(Math.PI + (2 * Math.PI * i) / 8)).toFixed(3))), P(0.55, 0.5)],
    e: [[0, 1], ...Array.from({ length: 8 }, (_, i) => [1 + i, 1 + ((i + 1) % 8)]), [9, 1], [9, 3], [9, 5], [9, 7]], cut: [0, 9] },
  { id: 'temple', th: 'วิหารใต้ดิน', bg: 'map_shadow', names: ['บันไดลง', 'โถงแรก', 'ทางซ้าย', 'ทางขวา', 'ห้องคบเพลิง', 'สระศักดิ์สิทธิ์', 'ห้องเสา', 'ห้องรูปสลัก', 'ระเบียงลับ', 'ประตูหิน', 'ห้องบูชา'],
    xy: [P(0.08, 0.5), P(0.25, 0.5), P(0.4, 0.22), P(0.4, 0.78), P(0.58, 0.1), P(0.58, 0.4), P(0.58, 0.62), P(0.58, 0.9), P(0.76, 0.28), P(0.76, 0.72), P(0.92, 0.5)],
    e: [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5], [3, 6], [3, 7], [4, 8], [5, 8], [6, 9], [7, 9], [8, 10], [9, 10], [5, 6]], cut: [1, 5] },
]
export const MAP_BY = Object.fromEntries(MAPS.map((m) => [m.id, m]))
export const OBJECTIVES = {
  treasure: { th: 'สมบัติซ่อน', icon: '💎', what: 'เก็บเบาะแส 3 อย่าง ตัดจุดที่ไม่ใช่จนเหลือหนึ่งเดียว แล้วขุด' },
  relic: { th: 'โบราณวัตถุที่หายไป', icon: '🏺', what: 'เก็บชิ้นส่วน 3 ชิ้น แล้วไปเปิดแท่นปลายทาง' },
  cipher: { th: 'รหัสโบราณ', icon: '🔣', what: 'รวมเบาะแส 3 ข้อ เรียงสัญลักษณ์ 3 ตัวให้ถูก แล้วใส่ที่แท่นศิลา' },
  mystery: { th: 'ปริศนาชาวบ้าน', icon: '🕵️', what: 'ฟังพยาน 3 คน (มีคนโกหก 1 คน) แล้วชี้ตัวผู้ต้องสงสัย' },
  tracking: { th: 'ตามรอยมอนสเตอร์', icon: '🐾', what: 'ตามร่องรอย 3 จุดไปจนเจอรัง แล้วขุดล้อม' },
  temple: { th: 'วิหารร้าง', icon: '🛕', what: 'อ่านเบาะแสลำดับ แล้วเปิดผนึก 3 ดวงให้ถูกลำดับ' },
}
export const OBJ_IDS = Object.keys(OBJECTIVES)
export const SYMS = ['☀️', '🌙', '⭐']
export const SYM_TH = ['อาทิตย์', 'จันทร์', 'ดาว']
export const BIT_TH = [['พื้นที่สูง', 'พื้นที่ต่ำ'], ['มีศิลาแกะ', 'ไม่มีศิลาแกะ'], ['ผนึกอาทิตย์', 'ผนึกจันทร์']]
export const SUSPECTS = [['baker', 'คนอบขนม'], ['merchant', 'พ่อค้า'], ['guard', 'ทหารยาม'], ['bard', 'กวีพเนจร']]

/* ---------------- graph helpers ---------------- */
export function adjOf(map, shortcuts = 0) {
  const a = map.xy.map(() => [])
  const es = [...map.e, ...(shortcuts >= 1 && map.cut ? [map.cut] : [])]
  for (const [x, y] of es) { if (!a[x].includes(y)) a[x].push(y); if (!a[y].includes(x)) a[y].push(x) }
  return a
}
/** V2 "ไปที่นี่": shortest path (BFS, ties by lower node id) from a node to another; [] if unreachable or already there */
export function pathTo(run, from, to) {
  const map = MAP_BY[run.map], adj = adjOf(map, paramsOf(run).shortcuts), prev = { [from]: -1 }, q = [from]
  while (q.length) { const x = q.shift(); if (x === to) break; for (const y of [...adj[x]].sort((a, b) => a - b)) if (!(y in prev)) { prev[y] = x; q.push(y) } }
  if (!(to in prev) || from === to) return []
  const path = []; for (let x = to; x !== from; x = prev[x]) path.unshift(x)
  return path
}
export const connected = (map) => { const a = adjOf(map), seen = new Set([0]), q = [0]; while (q.length) { const x = q.shift(); for (const y of a[x]) if (!seen.has(y)) { seen.add(y); q.push(y) } } return seen.size === map.xy.length }
const perms = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])))
const PERM3 = perms([0, 1, 2])

/* ---------------- objective content (facts at nodes + a uniqueness test) ---------------- */
/** facts: [{ id, node, text, data }]; consult picks any unknown fact from `consultable` (all by default) */
function buildContent(map, obj, seed) {
  const n = map.xy.length, others = shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1), `${seed}:nodes`)
  if (obj === 'treasure') {
    const cands = others.slice(0, Math.min(8, n - 1)), sigs = shuffle([0, 1, 2, 3, 4, 5, 6, 7], `${seed}:sig`).slice(0, cands.length)
    const sig = Object.fromEntries(cands.map((c, i) => [c, sigs[i]]))
    const target = cands[Math.floor(U(seed, 'target') * cands.length)], ts = sig[target]
    const src = shuffle(others, `${seed}:src`), facts = []
    for (let b = 0; b < 3; b++) for (const node of src.slice(b * 2, b * 2 + 2)) facts.push({ id: `b${b}@${node}`, node, bit: b, val: (ts >> (2 - b)) & 1, text: `ขุมทรัพย์อยู่ที่${BIT_TH[b][(ts >> (2 - b)) & 1]}` })
    return { obj, cands, sig, target, site: null, facts, answer: target }
  }
  if (obj === 'relic') {
    const pieces = others.slice(0, 3), end = others[3]
    return { obj, pieces, site: end, facts: pieces.map((node, i) => ({ id: `p${i}`, node, piece: i, text: `ได้ชิ้นส่วนที่ ${i + 1}` })), answer: 'open' }
  }
  if (obj === 'cipher') {
    const target = PERM3[Math.floor(U(seed, 'perm') * 6)], altar = others[3], nodes = others.slice(0, 3)
    const pool = []
    for (let s = 0; s < 3; s++) for (let i = 0; i < 3; i++) { pool.push({ k: 'pos', s, i, ok: (p) => p[i] === s, text: `${SYM_TH[s]}อยู่ช่องที่ ${i + 1}` }); pool.push({ k: 'not', s, i, ok: (p) => p[i] !== s, text: `${SYM_TH[s]}ไม่อยู่ช่องที่ ${i + 1}` }) }
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) pool.push({ k: 'bef', a, b, ok: (p) => p.indexOf(a) < p.indexOf(b), text: `${SYM_TH[a]}มาก่อน${SYM_TH[b]}` })
    const truth = shuffle(pool.filter((c) => c.ok(target) && c.k !== 'pos'), `${seed}:pool`, (c) => c.text)
    // pick 3 true clues that together leave one permutation, while any single clue leaves ≥2
    let pickd = null
    for (let i = 0; i < truth.length && !pickd; i++) for (let j = i + 1; j < truth.length && !pickd; j++) for (let k = j + 1; k < truth.length && !pickd; k++) {
      const cs = [truth[i], truth[j], truth[k]]; const left = PERM3.filter((p) => cs.every((c) => c.ok(p)))
      if (left.length === 1 && cs.every((c) => PERM3.filter((p) => c.ok(p)).length >= 2)) pickd = cs
    }
    if (!pickd) return null
    return { obj, target, site: altar, facts: pickd.map((c, i) => ({ id: `c${i}`, node: nodes[i], clue: c, text: c.text })), answer: target.join('') }
  }
  if (obj === 'mystery') {
    const hall = others[3], nodes = others.slice(0, 3), culprit = Math.floor(U(seed, 'culprit') * 4), liar = Math.floor(U(seed, 'liar') * 3)
    const kinds = []
    for (let x = 0; x < 4; x++) { kinds.push({ f: (c) => c !== x, text: `${SUSPECTS[x][1]}ไม่ใช่คนร้าย` }); kinds.push({ f: (c) => c === x, text: `${SUSPECTS[x][1]}คือคนร้าย` }) }
    for (let x = 0; x < 4; x++) for (let y = x + 1; y < 4; y++) kinds.push({ f: (c) => c === x || c === y, text: `คนร้ายคือ${SUSPECTS[x][1]}หรือ${SUSPECTS[y][1]}` })
    const pool = shuffle(kinds, `${seed}:stm`, (k) => k.text)
    let pickd = null
    for (let i = 0; i < pool.length && !pickd; i++) for (let j = 0; j < pool.length && !pickd; j++) for (let k = 0; k < pool.length && !pickd; k++) {
      if (i === j || j === k || i === k) continue
      const ss = [pool[i], pool[j], pool[k]]
      if (!ss.every((s, w) => s.f(culprit) === (w !== liar))) continue
      const sols = [0, 1, 2, 3].filter((c) => ss.filter((s) => !s.f(c)).length === 1)
      if (sols.length === 1) pickd = ss
    }
    if (!pickd) return null
    return { obj, culprit, liar, site: hall, facts: pickd.map((s, i) => ({ id: `w${i}`, node: nodes[i], stmt: s, text: `พยาน ${i + 1}: “${s.text}”` })), answer: culprit }
  }
  if (obj === 'tracking') {
    const chain = others.slice(0, 4) // t1, t2, t3, lair
    return { obj, chain, site: chain[3], facts: chain.slice(0, 3).map((node, i) => ({ id: `t${i}`, node, next: chain[i + 1], text: i < 2 ? `ร่องรอยมุ่งไปทาง${map.names[chain[i + 1]]}` : `รังอยู่ที่${map.names[chain[3]]}` })), answer: chain[3] }
  }
  if (obj === 'temple') {
    // roles come from nodes within 3 steps of camp; the second clue is carved on one of the seals
    const adj = adjOf(map), dist = { 0: 0 }, q = [0]; while (q.length) { const x = q.shift(); for (const y of adj[x]) if (!(y in dist)) { dist[y] = dist[x] + 1; q.push(y) } }
    const near = others.filter((x) => dist[x] <= 3), pool2 = near.length >= 4 ? near : others
    const seals = pool2.slice(0, 3), nodes = [pool2[3], seals[Math.floor(U(seed, 'carve') * 3)]], order = PERM3[Math.floor(U(seed, 'order') * 6)]
    const [a, b, c] = order
    const clues = [{ a, b, text: `ผนึก${SYM_TH[a]}ต้องเปิดก่อน${SYM_TH[b]}` }, { a: b, b: c, text: `ผนึก${SYM_TH[b]}ต้องเปิดก่อน${SYM_TH[c]}` }]
    return { obj, seals, order, site: null, facts: clues.map((cl, i) => ({ id: `o${i}`, node: nodes[i], rel: cl, text: cl.text })), answer: order.join('') }
  }
  return null
}

/** what is still possible given the facts known (+ compass cuts); the UI and the logical solver share this */
export function candidates(C, known, cut = []) {
  const k = C.facts.filter((f) => known.includes(f.id))
  if (C.obj === 'treasure') return C.cands.filter((x) => !cut.includes(x) && k.every((f) => ((C.sig[x] >> (2 - f.bit)) & 1) === f.val))
  if (C.obj === 'cipher') return PERM3.filter((p) => !cut.includes(p.join('')) && k.every((f) => f.clue.ok(p))).map((p) => p.join(''))
  if (C.obj === 'mystery') { if (k.length < 3) return [0, 1, 2, 3].filter((c) => !cut.includes(c) && k.filter((f) => !f.stmt.f(c)).length <= 1); return [0, 1, 2, 3].filter((c) => !cut.includes(c) && k.filter((f) => !f.stmt.f(c)).length === 1) }
  if (C.obj === 'temple') return PERM3.filter((p) => k.every((f) => p.indexOf(f.rel.a) < p.indexOf(f.rel.b))).map((p) => p.join(''))
  if (C.obj === 'tracking') return known.includes('t2') ? [C.chain[3]] : []
  return []
}
/** nodes worth inspecting (marked on the map): known clue spots; tracking marks only traces already pointed to */
export function marked(C, known) {
  if (C.obj === 'tracking') { const out = [C.chain[0]]; for (let i = 0; i < 2; i++) if (known.includes(`t${i}`)) out.push(C.chain[i + 1]); return out }
  return C.facts.map((f) => f.node)
}

/* ---------------- variants: only solver-passing content is ever offered ---------------- */
const VARIANT_TRY = 40, VARIANT_KEEP = 6
const cache = new Map()
export function variantsOf(mapId, obj) {
  const key = `${mapId}:${obj}`; if (cache.has(key)) return cache.get(key)
  const map = MAP_BY[mapId], out = []
  for (let v = 0; v < VARIANT_TRY && out.length < VARIANT_KEEP; v++) {
    const C = buildContent(map, obj, `trail:${key}:${v}`); if (!C) continue
    const sol = solve(map, C); if (sol) out.push({ v, best: sol.day, ap: sol.ap })
  }
  cache.set(key, out); return out
}
export function contentOf(run) { return buildContent(MAP_BY[run.map], run.obj, `trail:${run.map}:${run.obj}:${run.variant}`) }

/* ---------------- run + state ---------------- */
export const weekOrdinal = (week) => Math.floor(Date.parse(`${week}T00:00:00Z`) / (7 * 86400000))
/** map rotation: 12 maps in a seeded order per cycle; objective rotation: 6 per cycle, offset per map cycle */
export function pairOf(week) {
  const o = weekOrdinal(week), maps = shuffle(MAPS.map((m) => m.id), `trail:mapcycle:${Math.floor(o / 12)}`), objs = shuffle(OBJ_IDS, `trail:objcycle:${Math.floor(o / 6)}`)
  return { map: maps[((o % 12) + 12) % 12], obj: objs[((o % 6) + 6) % 6] }
}
export function newExpedition({ week, tr = {}, pets = 0, mastery = 0, pair = null }) {
  const pr = pair || pairOf(week), vs = variantsOf(pr.map, pr.obj)
  const variant = vs.length ? vs[hash(`trail:v:${week}`) % vs.length].v : 0
  return { v: 3, rv: 3, seed: `trail:v3:${week}`, week, map: pr.map, obj: pr.obj, variant, tr: { ...tr }, pets, mastery }
}
export function paramsOf(run) {
  const r = (k) => run.tr?.[k] || 0
  return {
    ap: AP_DAY + (r('map') >= 5 ? 1 : 0) + (r('magnifier') >= 5 ? 1 : 0),
    shortcuts: r('map') >= 3 ? 1 : 0,
    freeInspect: r('magnifier') >= 3 ? 1 : 0,
    finalCost: r('shovel') >= 3 ? 1 : 2,
    pet: run.pets ? (r('bag') >= 5 ? 3 : r('bag') >= 2 ? 2 : 1) : 0,
    hints: r('cipher') >= 5 ? 2 : r('cipher') >= 2 ? 1 : 0,
    compass: r('compass') >= 5 ? 2 : r('compass') >= 2 ? 1 : 0,
  }
}
/** wrong answers the compass removes at the start (never below 2 left) */
export function compassCut(run, C) {
  const n = paramsOf(run).compass; if (!n) return []
  const all = C.obj === 'treasure' ? C.cands : C.obj === 'cipher' ? PERM3.map((p) => p.join('')) : C.obj === 'mystery' ? [0, 1, 2, 3] : []
  const wrong = shuffle(all.filter((x) => String(x) !== String(C.answer)), `${run.seed}:compass`, String)
  return wrong.slice(0, Math.max(0, Math.min(n, all.length - 2)))
}
export function startState(run, C = contentOf(run)) {
  return { node: 0, day: 0, ap: paramsOf(run).ap, known: [], consult: false, pet: 0, hints: 0, free: 0, wrong: [], seals: [], done: false, failed: false, log: [], cut: compassCut(run, C) }
}
/** legal actions now: [{ a, to?, fact?, cost, why? }] */
export function legal(run, st, C = contentOf(run)) {
  const map = MAP_BY[run.map], Pm = paramsOf(run), adj = adjOf(map, Pm.shortcuts), out = []
  if (st.done || st.failed) return out
  for (const to of adj[st.node]) out.push({ a: 'move', to, cost: 1 })
  const here = C.facts.filter((f) => f.node === st.node && !st.known.includes(f.id))
  const markedHere = marked(C, st.known).includes(st.node)
  if (here.length && markedHere) out.push({ a: 'inspect', cost: st.free < Pm.freeInspect ? 0 : 1 })
  const unknown = C.facts.filter((f) => !st.known.includes(f.id) && (C.obj !== 'tracking' || marked(C, st.known).includes(f.node) || f.id === nextTrace(C, st.known)))
  if (!st.consult && unknown.length && st.node !== 0) out.push({ a: 'consult', cost: 1 })
  if (st.pet < Pm.pet && unknown.length) out.push({ a: 'pet', cost: 1 })
  if (st.hints < Pm.hints && unknown.length) out.push({ a: 'hint', cost: 0 })
  if (C.obj === 'temple') { if (C.seals.includes(st.node) && !st.seals.includes(C.seals.indexOf(st.node))) out.push({ a: 'seal', cost: 1 }) }
  else if (finalSite(C, st) === st.node || (C.obj === 'treasure' && C.cands.includes(st.node) && !st.wrong.includes(st.node))) out.push({ a: 'final', cost: Pm.finalCost })
  return out
}
const nextTrace = (C, known) => (C.obj === 'tracking' ? ['t0', 't1', 't2'].find((t) => !known.includes(t)) : null)
const finalSite = (C, st) => (C.obj === 'relic' ? (st.known.length === 3 ? C.site : -1) : C.obj === 'tracking' ? (st.known.includes('t2') ? C.site : -1) : C.site)
/** apply one action: x = { a, to?, fact?, answer? }. Returns a new state or null (illegal / not enough AP) */
export function apply(run, st, x, C = contentOf(run)) {
  const L = legal(run, st, C).find((l) => l.a === x.a && (x.a !== 'move' || l.to === x.to)); if (!L) return null
  if (st.ap + (st.spare || 0) < L.cost) return null
  // V2: yesterday's spare steps are spent first, then today's (one confirm covers a 2-AP action across both)
  const fromSpare = Math.min(st.spare || 0, L.cost)
  const n = { ...st, spare: (st.spare || 0) - fromSpare, ap: st.ap - (L.cost - fromSpare), known: [...st.known], log: [...st.log, { day: st.day, ...x }] }
  const reveal = (f) => { if (f && !n.known.includes(f.id)) n.known.push(f.id) }
  const pickUnknown = () => { const order = C.obj === 'tracking' ? [C.facts.find((f) => f.id === nextTrace(C, n.known))] : C.facts.filter((f) => !n.known.includes(f.id)); return (x.fact && order.find((f) => f?.id === x.fact)) || order.find(Boolean) }
  if (x.a === 'move') n.node = x.to
  if (x.a === 'inspect') { for (const f of C.facts.filter((f2) => f2.node === st.node)) reveal(f); if (L.cost === 0) n.free = st.free + 1; if ((x.q || 0) >= LAMP_Q && (st.lamp || 0) < LAMP_MAX) { n.lamp = (st.lamp || 0) + 1; n.spare = Math.min(SPARE_MAX, n.spare + 1) } }
  if (x.a === 'consult') { reveal(pickUnknown()); n.consult = true }
  if (x.a === 'pet') { reveal(pickUnknown()); n.pet = st.pet + 1 }
  if (x.a === 'hint') { reveal(pickUnknown()); n.hints = st.hints + 1 }
  if (x.a === 'seal') {
    const s = C.seals.indexOf(st.node), want = C.order[st.seals.length]
    if (s === want) { n.seals = [...st.seals, s]; if (n.seals.length === 3) n.done = true } else n.wrong = [...st.wrong, `seal${s}@${st.seals.length}`]
  }
  if (x.a === 'final') {
    let ok = false
    if (C.obj === 'treasure') ok = st.node === C.target
    else if (C.obj === 'relic') ok = st.known.length === 3
    else if (C.obj === 'tracking') ok = st.node === C.site
    else if (C.obj === 'cipher') ok = String(x.answer) === C.answer
    else if (C.obj === 'mystery') ok = Number(x.answer) === C.answer
    if (ok) n.done = true
    else n.wrong = [...st.wrong, C.obj === 'treasure' ? st.node : String(x.answer)]
  }
  return n
}
/** end the current day (unused AP is lost) */
export function endDay(run, st) {
  if (st.done || st.failed) return st
  if (st.day >= DAYS - 1) return { ...st, failed: true, ap: 0, spare: 0 }
  // V2 (rv 2): up to 2 unused steps of today carry to tomorrow only (the old spare expires, never stacks)
  return { ...st, used: false, found: 0, wrongDoor: null, day: st.day + 1, ap: paramsOf(run).ap, spare: (run.rv || 0) >= 2 ? Math.min(SPARE_MAX, st.ap) : 0 }
}
/* ---------- a dive a day in Deep Dungeon (28 Dec 2026, ONE_GAME_PLAN.md) ----------
 * Four doors, one of them right. A dive he comes back from finds a clue, a very good one (A or better) two; every clue shuts a wrong door.
 * After the first clue he may go for a door instead: behind the right one waits its keeper, a wrong one costs the day. The team without him finds
 * one clue a day, and opens a door only when it is the last one left. */
export const DOORS = 4, FIND_A = 0.78
/** which doors there are (places of the map) and which is right: fixed with the run */
export function doorsOf(run) { const M = MAP_BY[run.map], l = shuffle(M.names.map((_, i) => i).slice(1), `${run.seed}:doors`, String).slice(0, DOORS); return { l, right: l[Math.floor(U(run.seed, 'right') * DOORS)] } }
const wrongOf = (run) => { const D = doorsOf(run); return shuffle(D.l.filter((x) => x !== D.right), `${run.seed}:shut`, String) }
/** what the clues say, in the order they are found: never a door he has already tried himself */
const told = (run, st, n) => wrongOf(run).filter((x) => !(st.tried || []).includes(x)).slice(0, Math.min(3, n))
/** the doors still open: as many wrong ones shut as clues are found, and those he has tried */
export function openDoors(run, st) { const D = doorsOf(run), n = (st.clues || 0) + ((run.tr?.magnifier || 0) >= 5 ? 1 : 0); const shut = [...(st.tried || []), ...told(run, st, n)]; return D.l.filter((x) => !shut.includes(x)) }
const HINT = { treasure: 'รอยขุดเก่าไม่ได้อยู่แถว', relic: 'เศษภาชนะไม่เคยผ่าน', cipher: 'อักขระบนผนังไม่พูดถึง', mystery: 'พยานยืนยันว่าไม่ใช่', tracking: 'รอยเท้าเลี้ยวออกจาก', temple: 'ผนึกไม่ได้หันไปทาง' }
/** the clues in words, in the order they are found */
export const cluesOf = (run, st) => told(run, st, (st.clues || 0) + ((run.tr?.magnifier || 0) >= 5 ? 1 : 0)).map((x) => `${HINT[run.obj] || HINT.treasure}${MAP_BY[run.map].names[x]}`)
export const mayOpen = (st) => (st.clues || 0) >= 1
export function applyDive(run, st, x) {
  if (st.done || st.failed) return null
  const D = doorsOf(run), n = { ...st, ap: 0, spare: 0, used: true, tried: [...(st.tried || [])], log: [...st.log, { day: st.day, a: x.a, won: !!x.won, team: !!x.team, ...(x.door != null ? { door: x.door } : {}) }] }
  if (x.a === 'dive') { const k = x.team || x.won ? (x.team || (x.q || 0) < FIND_A ? 1 : 2) : (run.tr?.magnifier || 0) >= 3 && !st.pity ? 1 : 0; if (!x.team && !x.won && k) n.pity = true; n.clues = Math.min(3, (st.clues || 0) + k); n.found = k; return n }
  if (!mayOpen(st) || !openDoors(run, st).includes(x.door) || (x.team && openDoors(run, st).length > 1)) return null
  if (x.door !== D.right) { n.tried.push(x.door); n.wrongDoor = x.door } else if (x.won || x.team) n.done = true // a lost fight tells him nothing: the door stays as it was
  return n
}
/** the game behind a day: { opt, tx }. A dive goes three floors down, behind a door waits the keeper of the land */
const LAND_OF = { forest: 'forest', ghost: 'desert', ice: 'snow', desert: 'desert', island: 'meadow', ruins: 'mine', swamp: 'swamp', valley: 'meadow' }
export const landOfMap = (id) => LAND_OF[id] || (MAP_BY[id]?.bg || '').replace('map_', '').replace(/_(morning|evening|night)$/, '').replace('core', 'mine')
export function packOf(run) { const r = (k) => run.tr?.[k] || 0; return { sleep: r('compass') >= 5 ? 2 : r('compass') >= 2 ? 1 : 0, life: r('map') >= 5 ? 2 : r('map') >= 3 ? 1 : 0, pow: 0.04 * r('shovel'), first: r('bag') >= 5 ? 2 : r('bag') >= 2 ? 1 : 0, power: r('cipher') >= 5 ? 4 : r('cipher') >= 2 ? 2 : 0 } }
export const diveOpt = (run, st, door = null) => ({ floors: door == null ? 3 : 2, hard: door == null ? Math.min(2, st.day >> 1) : 1, pack: packOf(run), ...(door == null ? { land: landOfMap(run.map) } : { map: landOfMap(run.map) }) })
/** replay: actions [{ d, a, to?, fact?, answer? }]; today = Bangkok days since start */
export function state(run, actions = [], today = 0) {
  const C = contentOf(run)
  let st = startState(run, C); const dives = actions.some((x) => x.a === 'dive' || x.a === 'door'); if ((run.rv || 0) >= 3 || dives) st.clues = 0
  for (let d = 0; d < DAYS && !st.done && !st.failed; d++) {
    if (d > today) break
    for (const x of actions.filter((y) => y.d === d)) { const nx = x.a === 'dive' || x.a === 'door' ? (st.used ? null : applyDive(run, { ...st, clues: Math.min(3, Math.max(st.clues || 0, st.known.length)) }, x)) : apply(run, st, x, C); if (nx) st = nx; if (st.done) break }
    if (d < today && !st.done) st = endDay(run, st)
  }
  if (!st.done && (today >= DAYS || (st.used && st.day === DAYS - 1))) st = { ...st, failed: true } // the last day is played: nothing is left to wait for
  return { ...st, clues: Math.min(3, Math.max(st.clues || 0, st.known.length)), C }
}
export const TICKETS = [7, 6, 5, 4, 3], DOOR_TICKETS = [7, 7, 5, 4, 3]
export function rewardOf(st) {
  if (!st.done) return (st.log || []).length ? { medal: null, tickets: 1, mats: 2 } : { medal: null, tickets: 0, mats: 0 } // V2: the fail ticket needs at least one action
  if (st.log?.some((x) => x.a === 'door')) return { medal: st.day <= 1 ? 'gold' : st.day <= 3 ? 'silver' : 'bronze', tickets: DOOR_TICKETS[st.day], mats: 6 } // the door can be opened on the second day at the earliest
  return { medal: st.day <= 1 ? 'gold' : st.day <= 3 ? 'silver' : 'bronze', tickets: TICKETS[st.day], mats: 6 }
}
/** is the final action logically justified now (what a careful player can prove)? used by the solver and the UI hint */
export function provable(C, st) {
  if (C.obj === 'treasure') { const c = candidates(C, st.known, st.cut); return c.length === 1 && c[0] === st.node }
  if (C.obj === 'cipher' || C.obj === 'mystery') return candidates(C, st.known, st.cut).length === 1
  if (C.obj === 'relic') return st.known.length === 3 && st.node === C.site
  if (C.obj === 'tracking') return st.known.includes('t2') && st.node === C.site
  if (C.obj === 'temple') { const c = candidates(C, st.known); return c.length > 0 && c.every((p) => Number(p[st.seals.length]) === C.seals.indexOf(st.node)) }
  return false
}

/* ---------------- solver: BFS over (node, day, AP, known, consult, seals) with the logical policy, no upgrades, no pet ---------------- */
export function solve(map, C, opts = {}) {
  const run = { map: map.id, obj: C.obj, tr: opts.tr || {}, pets: 0, seed: 'solver' }
  const Pm = paramsOf(run), adj = adjOf(map, Pm.shortcuts)
  const st0 = { node: 0, day: 0, ap: Pm.ap, known: [], consult: false, pet: 0, hints: 0, free: 0, wrong: [], seals: [], done: false, failed: false, log: [], cut: [] }
  const key = (s) => `${s.node}|${s.day}|${s.ap}|${s.known.slice().sort().join(',')}|${s.consult ? 1 : 0}|${s.seals.join('')}`
  let frontier = [st0]; const seen = new Set([key(st0)])
  while (frontier.length) {
    const next = []
    for (const s of frontier) {
      const acts = []
      for (const to of adj[s.node]) acts.push({ a: 'move', to })
      if (C.facts.some((f) => f.node === s.node && !s.known.includes(f.id)) && marked(C, s.known).includes(s.node)) acts.push({ a: 'inspect' })
      if (!s.consult && s.node !== 0) acts.push(...C.facts.filter((f) => !s.known.includes(f.id) && (C.obj !== 'tracking' || f.id === nextTrace(C, s.known))).map((f) => ({ a: 'consult', fact: f.id })))
      if (provable(C, s)) acts.push(C.obj === 'temple' ? { a: 'seal' } : { a: 'final', answer: C.obj === 'cipher' || C.obj === 'mystery' ? candidates(C, s.known, s.cut)[0] : undefined })
      for (const x of acts) {
        const n = apply(run, s, x, C); if (!n) continue
        if (n.done) return { day: n.day, ap: (n.day * Pm.ap) + (Pm.ap - n.ap) }
        const k = key(n); if (!seen.has(k)) { seen.add(k); next.push(n) }
      }
      const e = endDay(run, s); if (!e.failed) { const k = key(e); if (!seen.has(k)) { seen.add(k); next.push(e) } }
    }
    frontier = next
  }
  return null
}
