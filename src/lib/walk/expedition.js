/** Permanent discoveries are a set. Temporary objectives and chain never mint items or spawn receipts. */
import { MAPS, WARP, arrive, build, shutOf, packOf } from './lands'
import { walkable, findPath, near } from './grid'
import { rainAt, skyAt, snowAt } from './sky'
import { todayBkk } from '../bkkDate'
import { MAP_BY_ID, bossOf, eliteOf } from '../farmData'

// passage, landmark, local find, partner
export const ROUTES = {
  f1: ['ตัดไม้ล้ม', 'ท่าแพเก่า', 'ขนนกเขียว', 'knight'],
  f2: ['เผาเถาวัลย์', 'วงแหวนสปอร์', 'หมวกเห็ดเงิน', 'mage'],
  f3: ['คลายรากไม้', 'ตาน้ำใต้ราก', 'เมล็ดหัวใจ', 'healer'],
  m1: ['งัดรั้วล้ม', 'ศาลาริมบึง', 'กระดิ่งวัว', 'knight'],
  m2: ['ซ่อมสะพาน', 'ยอดกังหัน', 'ใบพัดทองแดง', 'ranger'],
  m3: ['ละลายเมือก', 'แอ่งมรกต', 'หยดแก้วใส', 'mage'],
  n1: ['ทุบหินปิดอุโมงค์', 'คานไม้สลัก', 'ตะเกียงเก่า', 'knight'],
  n2: ['สับรางรถแร่', 'ชุมทางลึก', 'ตั๋วเที่ยวสุดท้าย', 'ranger'],
  n3: ['จุดผลึก', 'เสาคริสตัล', 'หินสะท้อนเสียง', 'mage'],
  s1: ['ถอนกอพิษ', 'ป่ากก', 'ดอกบัวม่วง', 'healer'],
  s2: ['ขึงเชือกข้ามเรือ', 'ห้องกัปตัน', 'เข็มทิศเปียก', 'ranger'],
  s3: ['ยกประตูระบายน้ำ', 'แท่นโคลน', 'ลูกปัดหยก', 'knight'],
  d1: ['ปักธงนำทาง', 'เสาหินกลางทราย', 'กระเบื้องลายดาว', 'ranger'],
  d2: ['ฟื้นตาน้ำ', 'บ่อจันทร์', 'กุหลาบทราย', 'healer'],
  d3: ['ปลดผนึกไฟ', 'ซุ้มสุริยัน', 'ชิ้นส่วนสุริยจักร', 'mage'],
  w1: ['กวาดหิมะ', 'กองหินขาว', 'ขนหมาป่าเงิน', 'knight'],
  w2: ['ผูกเชือกข้ามน้ำแข็ง', 'ลานกระจก', 'ดาวใต้ผิวน้ำ', 'ranger'],
  w3: ['ละลายน้ำแข็ง', 'โพรงหิมะ', 'เกล็ดน้ำแข็งนิรันดร์', 'mage'],
  v1: ['ดับเถ้าร้อน', 'เนินหินดำ', 'กลีบดอกเพลิง', 'healer'],
  v2: ['ดึงสะพานโซ่', 'ช่องลาวา', 'ลูกโซ่เหล็กแดง', 'knight'],
  v3: ['หมุนวาล์วไอน้ำ', 'ขอบปล่อง', 'แก้วภูเขาไฟ', 'ranger'],
  h1: ['จุดโคมปราสาท', 'ลานธงขาด', 'ตรายาม', 'mage'],
  h2: ['ผลักเกราะยาม', 'ห้องโล่', 'หัวเข็มขัดอัศวิน', 'knight'],
  h3: ['ถอนคำสาป', 'ม่านราตรี', 'ตราพระราชา', 'healer'],
  town: ['ซ่อมทางส่งของ', 'ลานช่าง', 'ตราผู้บุกเบิก', 'knight'],
  home: ['จัดทางเดินสวน', 'มุมชมสวน', 'ใบไม้รูปหัวใจ', 'healer'],
}
export const ROLES = { knight: 'ฮีโร่', mage: 'ไพร์', healer: 'ลูน่า', ranger: 'ฟิน' }
export const QUESTS = [
  ['พ่อค้าถูกล้อม', 'ชนะการต่อสู้กับฝูงมอนในแมพนี้ แล้วกลับมาหาพ่อค้า', 'fight'],
  ['กระต่ายหลงฝูง', 'เดินตามรอยไปถึงโพรง แล้วกลับมารับกระต่าย', 'follow'],
  ['คาราวานผ่านทาง', 'พาคนเดินทางไปยังจุดนัดพบโดยไม่เข้าต่อสู้', 'escort'],
  ['นักเดินทางบาดเจ็บ', 'เก็บใบยาจากจุดที่กำหนดแล้วนำกลับมาให้', 'herb'],
  ['หีบกลไก', 'ปลดกลอนตามลำดับสัญลักษณ์ ระวังชิ้นส่วนสลับตำแหน่ง', 'lock'],
  ['ศึกชิงถิ่น', 'ชนะการต่อสู้หนึ่งครั้ง หรืออ้อมไปสับคันโยกไล่ฝูงมอน', 'either'],
]
export const TIERS = { 3: 'รอยเท้านำทาง', 5: 'เหตุการณ์ที่สอง', 8: 'เงาสายพันธุ์หายาก', 10: 'เงาอีลิท', 15: 'เงาบอสลับ' }
export const STAMPS = ['view', 'gate', 'event', 'find']
export const has = (w, id, k) => !!w.atlas?.[id + ':' + k]
export const progress = (w, id) => STAMPS.filter((k) => has(w, id, k)).length * 25
export const chain = (w) => w.trailRun?.n || 0
export function chainPatch(w, won, now = Date.now()) {
  const n = won ? Math.min(15, chain(w) + 1) : 0
  return { trailRun: { n, t: now, best: Math.max(n, w.trailRun?.best || 0) } }
}
export function mark(w, id, key) {
  return { atlas: { ...w.atlas, [id + ':' + key]: 1 } }
}
export function climate(m, now = Date.now(), storm = 0) {
  const rain = rainAt(m.land, now),
    dark = skyAt(new Date(now)).id === 'night'
  const kind =
    storm > 0.4
      ? 'พายุทราย'
      : m.land === 'snow'
        ? 'หิมะ'
        : rain > 0.85
          ? 'ฝนฟ้าคะนอง'
          : rain > 0.15
            ? 'ฝนตก'
            : m.mist
              ? 'หมอก'
              : dark
                ? 'กลางคืน'
                : 'ฟ้าโปร่ง'
  const sight = m.mist ? 0.68 : rain > 0.15 ? 0.78 : dark ? 0.82 : 1
  const trace = rain > 0.15 || m.land === 'snow'
  return { kind, sight, trace, dark, delay: m.land === 'snow' ? snowAt(now) * 0.32 : 0 }
}
// Choose points in the component reachable from the entrance with ALL gates shut.
// Never tunnel past a lock. Recheck moving obstructions in the actual scene before transport.
export function locate(id, m, avoid = [], shut = shutOf(id), spacing = 68) {
  const at = arrive(id),
    origin = near(m, at.x * 32, at.y * 32, shut, 300)
  if (!origin) return []
  const clear = [...avoid, ...(m.packs || []).map((p) => ({ x: p[1] * 32, y: p[2] * 32 }))]
  if (WARP[id]) clear.push({ x: WARP[id][0] * 32, y: WARP[id][1] * 32 })
  const nodes = []
  for (let j = 2; j < m.h - 2; j++)
    for (let i = 2; i < m.w - 2; i++) {
      const x = i * 32 + 8,
        y = j * 32 + 12
      if (!walkable(m, x, y, shut) || clear.some((p) => Math.hypot(x - p.x, y - p.y) < spacing)) continue
      if (
        m.vents?.some(([a, b]) => Math.hypot(x - a * 32, y - b * 32) < 74) ||
        m.doors2?.some(
          ([a, b, c, d]) => Math.min(Math.hypot(x - a * 32, y - b * 32), Math.hypot(x - c * 32, y - d * 32)) < 72
        )
      )
        continue
      nodes.push({ x, y })
    }
  const points = []
  for (const [a, b] of [
    [0.25, 0.28],
    [0.76, 0.74],
    [0.72, 0.26],
    [0.25, 0.71],
    [0.5, 0.48],
  ]) {
    const score = (p) => Math.hypot(p.x - a * m.px, p.y - b * m.py) + (m.g[p.y >> 5][p.x >> 5] === ',' ? 0 : 34)
    nodes.sort((p, q) => score(p) - score(q))
    const hit = nodes.find(
      (p) =>
        points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > spacing + 30) && findPath(m, origin, [p.x, p.y], shut)?.length
    )
    if (hit) points.push(hit)
  }
  return points
}
export function sites(id, avoid = [], obstacles = [], level = 1) {
  const m = build(id, level)
  const closed = [...shutOf(id), ...obstacles]
  const points = locate(id, m, avoid, closed)
  // Dense homesteads may have only a few open lanes left.
  return points.length === 5 ? points : locate(id, m, avoid, closed, 46)
}
export function eventOf(id, w, day = todayBkk()) {
  const m = MAPS[id],
    phase = w.visits?.[id]?.day === day ? w.visits[id].done || 0 : 0
  const index = Math.floor(Date.parse(day) / 86400000) + Object.keys(ROUTES).indexOf(id)
  const i = m.land ? (index + phase * 5) % 6 : [1, 2, 3, 4][(index + phase) % 4]
  const [title, desc, kind] = QUESTS[i]
  return {
    day,
    phase,
    title,
    desc,
    kind,
    key: [id, day, phase].join(':'),
    available: phase === 0 || (phase === 1 && chain(w) >= 5),
  }
}
export function activeEvent(w, id, day) {
  if (!Object.hasOwn(ROUTES, id)) return null
  const q = eventOf(id, w, day)
  return w.questTrail?.key === q.key && q.available ? w.questTrail : null
}
export function finishEvent(w, id, q, day = todayBkk()) {
  const cur = eventOf(id, w, day)
  if (q.key !== cur.key || !cur.available) return null
  const task = activeEvent(w, id, day)
  if (cur.kind !== 'lock' && !(task?.ready || task?.kind === 'escort')) return null
  return {
    ...mark(w, id, 'event'),
    visits: { ...w.visits, [id]: { day, done: q.phase + 1 } },
    ...(w.questTrail?.key === q.key ? { questTrail: null } : {}),
  }
}
export function trailWin(w, id, now = Date.now()) {
  const task = activeEvent(w, id, todayBkk(new Date(now)))
  return {
    ...chainPatch(w, true, now),
    ...(task && ['fight', 'either'].includes(task.kind) ? { questTrail: { ...task, ready: true } } : {}),
  }
}
export function echo(id, tier) {
  const land = MAPS[id].land,
    area = MAP_BY_ID[land]
  if (!area || ![8, 10, 15].includes(tier)) return null
  const mon = tier === 15 ? bossOf(area).id : tier === 10 ? eliteOf(area).id : packOf(id, MAPS[id].packs[0][0], 0)[0]
  return { mon, tier, name: TIERS[tier] + 'แห่ง' + MAPS[id].th, hp: tier === 8 ? 1.5 : 1.12, atk: 1.05, sh: 1 }
}
