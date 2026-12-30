/**
 * One quest book for the whole game (owner 30 Dec 2026: "เควสต์ทุกเควสต์ ทั้งเกมเชื่อมกัน"). The old quests (story, weekly with the wheel, merchant requests, the guild
 * contract) keep their own rules and buttons; the quests of the walking hunt live here. Both show on the ordinary page and with the people of the walking town,
 * from the same list, and are handed in by the same function, once. Walking gives talk and a scene, never more reward.
 * kind: give = things from the bag · count = something done out there · find = places and finds · gift = a stone for the square of the town
 * rep: S once · W once a week · R as often as he likes
 */
import { canGive, haveOf, takeOf } from './walk/need'
import { settle } from './walk/receipts'
import { MAPS, MON_BY_ID } from './farmData'

const POISON = ['spider', 'mushroom_p']
export const QUESTS = [
  { id: 'sm1', npc: 'npc_smith', kind: 'give', rep: 'S', name: 'ซ่อมสะพานชายป่า', why: 'สะพานฝั่งขวาขาดมานาน คนเดินทางต้องอ้อมไปไกล ถ้าได้ไม้กับหินมา ข้าจะไปวางไม้ให้เดี๋ยวนี้เลย', need: { wood: 12, stone: 15 }, get: { shards: 3, kit: { trap: 2 } }, opens: 'g_bridge', after: 'สะพานฝั่งขวาของชายป่าข้ามได้แล้ว' },
  { id: 'sm2', npc: 'npc_smith', kind: 'give', rep: 'R', name: 'ฟืนกับแก่นไม้เข้าเตา', why: 'แก่นไม้จากป่าไหม้ช้าและร้อนนิ่ง ตีเหล็กได้เนื้อดีกว่าถ่านทั่วไป', need: { wood: 10, 'forest:N': 8 }, get: { shards: 1 } },
  { id: 'al1', npc: 'npc_alchemist', kind: 'give', rep: 'R', name: 'ตัวอย่างจากป่าลึก', why: 'ข้าเทียบสีของตัวอย่างใหม่กับที่เก็บไว้ปีก่อน ดูว่าน้ำใต้รากไม้เปลี่ยนไปหรือยัง', need: { herb: 8, 'forest:N': 8 }, get: { shards: 1 } },
  { id: 'al2', npc: 'npc_alchemist', kind: 'count', rep: 'W', key: 'poison', goal: 8, name: 'พิษเต็มขวด', why: 'ต้องใช้พิษสดจากแมงมุมป่ากับเห็ดพิษ ล่าด้วยมือเองนะ พิษจะได้ไม่เสีย', tip: 'ล้มแมงมุมป่าหรือเห็ดพิษตอนออกล่าเอง', get: { shards: 3, kit: { antidote: 2 } } },
  { id: 'gu1', npc: 'npc_guild', kind: 'count', rep: 'W', key: 'patrol', goal: 12, name: 'ลาดตระเวนป่า', why: 'กิลด์อยากได้คนที่เดินดูทางด้วยตัวเอง รายงานจากปากคนเดินไว้ใจได้กว่ากระดาษ', tip: 'ชนะไฟต์ตอนออกล่าเอง', get: { shards: 3, kit: { bait: 1, whistle: 1 } } },
  { id: 'gu2', npc: 'npc_guild', kind: 'give', rep: 'R', name: 'ของยืนยันการล่า', why: 'เอาของจากตัวลูกน้องกับหัวหน้ามาให้ดู ข้าจะลงแผนที่ว่าตรงไหนผ่านได้', need: { 'forest:N': 12, 'forest:E': 4 }, get: { shards: 2 } },
  { id: 'gu3', npc: 'npc_guild', kind: 'count', rep: 'S', key: 'escort', goal: 1, name: 'พาหน่วยสอดแนมเข้าป่า', why: 'น้องใหม่ของกิลด์ต้องไปให้ถึงกองไฟใต้ต้นไม้หัวใจป่า เดินไปกับเขาที ถ้าทีมล้มก็กลับมาตั้งต้นกันใหม่', tip: 'กดออกเดินทาง แล้วพาไปถึงกองไฟในแมพต้นไม้หัวใจป่า', start: 'ออกเดินทางด้วยกัน', get: { shards: 4, kit: { frame: 2, smoke: 1 } }, need1: 'sm1' },
  { id: 'gu4', npc: 'npc_guild', kind: 'count', rep: 'W', key: 'bandit', goal: 2, name: 'ตามล่าหัวหน้าโจรป่า', why: 'มันเดินวนอยู่แถววงเห็ดแดง ถ้าเข้าหาจากข้างหลังได้จะง่ายขึ้นมาก', tip: 'ชนะหัวหน้าโจรป่าตอนออกล่าเอง', get: { shards: 4 } },
  { id: 'gu5', npc: 'npc_guild', kind: 'count', rep: 'W', key: 'ent', goal: 1, name: 'พฤกษาโบราณตื่นแล้ว', why: 'พอป่าถูกรบกวนมากเข้า มันจะลุกจากโพรงราก ไปกล่อมให้มันหลับอีกทีเถอะ', tip: 'ชนะพฤกษาโบราณตอนออกล่าเอง', get: { shards: 6, kit: { plate: 1, tonic: 1 } } },
  { id: 'ta1', npc: 'npc_shopgirl', kind: 'give', rep: 'R', name: 'หนังกับใยพืชเข้าร้าน', why: 'มีคนสั่งกระเป๋าเดินป่าเข้ามาเยอะเลย ข้าเย็บได้ทันทีที่ของมาถึง', need: { hide: 6, fiber: 6 }, get: { shards: 1 } },
  { id: 'ta2', npc: 'npc_shopgirl', kind: 'find', rep: 'S', keys: ['v_ring', 'v_pots', 'v_heart'], name: 'ลายผ้าจากป่า', why: 'ข้าอยากปักลายจากของจริงสามที่ วงเห็ดแดง ต้นไม้แขวนหม้อ และต้นไม้หัวใจป่า ไปดูแล้วกลับมาเล่าสีให้ฟังหน่อย', tip: 'ไปหยุดดูให้ครบ 3 แห่ง', get: { shards: 3, kit: { bandage: 3 } } },
  { id: 'fa1', npc: 'npc_farmer', kind: 'give', rep: 'R', name: 'สมุนไพรกับผลไม้ป่า', why: 'ข้าทำขนมกับน้ำต้มให้คนที่ออกไปเดินป่า ใช้เท่าไรก็ไม่พอ', need: { herb: 8, fruit: 6 }, get: { shards: 1 } },
  { id: 'fa2', npc: 'npc_farmer', kind: 'find', rep: 'S', keys: ['s1', 's2', 's3', 's4', 's5'], name: 'ต้นกล้าห้าต้นที่หายไป', why: 'รถเกวียนคว่ำแล้วกระถางกระจายไปทั่วป่า มันเรืองแสงอ่อน ๆ ตอนมืดจะเห็นง่ายหน่อย', tip: 'หากระถางต้นกล้าเรืองแสง 5 ต้นในป่า', get: { shards: 4, kit: { bread: 3, stew: 2 } }, after: 'แปลงดอกไม้ข้างบ้านชาวนาเต็มแล้ว' },
  { id: 'fa3', npc: 'npc_farmer', kind: 'count', rep: 'W', key: 'gather', goal: 6, name: 'เก็บของป่า', why: 'เก็บจากต้นด้วยมือ ของจะไม่ช้ำ', tip: 'เก็บสมุนไพร ผลไม้ หรือกิ่งไม้ในป่า 6 จุด', get: { shards: 2, kit: { bread: 1 } } },
  { id: 'te1', npc: 'npc_teacher', kind: 'give', rep: 'R', name: 'กระดาษกับหมึก', why: 'เด็ก ๆ กำลังทำสมุดภาพสัตว์ป่า หมึกหมดเร็วกว่าที่คิด', need: { ink: 3, fiber: 6 }, get: { shards: 1 } },
  { id: 'te2', npc: 'npc_teacher', kind: 'count', rep: 'S', key: 'kinds', goal: 8, name: 'บันทึกท่าของมอน', why: 'หนังสือบอกแค่รูปร่าง ไม่ได้บอกว่ามันขยับยังไง เล่าให้ครูฟังแปดชนิดนะ', tip: 'ชนะมอนต่างชนิดกันในไฟต์ที่เล่นเอง', get: { shards: 3, kit: { notes: 3 } } },
  { id: 'te3', npc: 'npc_teacher', kind: 'count', rep: 'S', key: 'chron', goal: 1, name: 'บทสุดท้ายของทางเก่า', why: 'สะพานกลับมาแล้ว มีคนเดินถึงกองไฟใต้ต้นไม้ใหญ่แล้ว เหลือแค่เรื่องของพฤกษาโบราณ มาเล่าให้ครูจดเถอะ', tip: 'ซ่อมสะพาน พาหน่วยสอดแนมถึงที่ และชนะพฤกษาโบราณ', get: { shards: 8, kit: { recall: 2, tonic: 2 } } },
  // the lands beyond the forest (30 Dec 2026); land = shown once that land is open
  { id: 'sm3', npc: 'npc_smith', land: 'mine', kind: 'give', rep: 'R', name: 'แร่จากเหมืองร้าง', why: 'แร่ที่มอนในเหมืองคาบไว้เนื้อแน่นกว่าที่ขุดเอง เอามาหลอมรวมกับเหล็กแล้วตีได้คมมาก', need: { iron: 6, 'mine:N': 10 }, get: { shards: 2 } },
  { id: 'sm4', npc: 'npc_smith', land: 'mine', kind: 'count', rep: 'W', key: 'golem', goal: 2, name: 'โกเลมที่เดินไม่หยุด', why: 'ข้าได้ยินเสียงมันเดินทั้งคืน อยากรู้ว่าข้อต่อมันทำจากอะไร ไปทุบเกราะมันดูให้หน่อย', tip: 'ชนะโกเลมเหล็กตอนออกล่าเอง', get: { shards: 5 } },
  { id: 'sm5', npc: 'npc_smith', land: 'volcano', kind: 'give', rep: 'S', name: 'จุดเตาหลอมใหม่', why: 'ไฟจากมังกรไม่ดับง่าย ถ้าได้มาจุดเตา ข้าจะลับของให้เจ้าได้ดีกว่าเดิมอีกขั้น', need: { stone: 20, 'volcano:B': 2 }, get: { shards: 8, kit: { whet: 2 } }, after: 'เตาของช่างตีเหล็กติดไฟมังกรแล้ว' },
  { id: 'al3', npc: 'npc_alchemist', land: 'swamp', kind: 'give', rep: 'R', name: 'ตัวอย่างจากหนองน้ำ', why: 'หมอกม่วงมาจากอะไรกันแน่ ข้ามีสามคำตอบ ขอตัวอย่างอีกชุดจะได้ตัดทิ้งสักข้อ', need: { herb: 8, 'swamp:N': 12 }, get: { shards: 2 } },
  { id: 'al4', npc: 'npc_alchemist', land: 'snow', kind: 'give', rep: 'R', name: 'ผลึกที่ไม่ยอมละลาย', why: 'วางข้างเตาทั้งวันก็ยังเย็น ข้าจะลองบดผสมน้ำมันดู', need: { crystal: 8, 'snow:N': 8 }, get: { shards: 2 } },
  { id: 'gu6', npc: 'npc_guild', kind: 'count', rep: 'W', key: 'bosses', goal: 3, name: 'บอสสามตัวในสัปดาห์', why: 'ถ้าบอสหลับพร้อมกันสามที่ พ่อค้าจะกล้าเดินทางไกลขึ้น', tip: 'ชนะบอสของดินแดนไหนก็ได้ตอนออกล่าเอง', get: { shards: 8, kit: { plate: 2, tonic: 1 } } },
  { id: 'gu7', npc: 'npc_guild', kind: 'count', rep: 'W', key: 'glow', goal: 3, name: 'แสงกลางคืน', why: 'คนเฝ้ายามเห็นแสงเดินอยู่ตามแมพตอนดึก ตัวพวกนั้นแรงกว่าปกติ ไปด้วยความระวังนะ', tip: 'ชนะตัวเรืองแสง 3 ตัวตอนออกล่าเองกลางคืน จุดสีฟ้าบนมินิแมพคือตัวเรืองแสง', get: { shards: 6, kit: { lure: 1, tonic: 1 } } },
  { id: 'gu8', npc: 'npc_guild', land: 'mine', kind: 'count', rep: 'W', key: 'elites', goal: 4, name: 'หัวหน้าสี่ตัว', why: 'ลูกน้องจะแตกฝูงถ้าหัวหน้าไม่อยู่ เลือกดินแดนไหนก่อนก็ได้', tip: 'ชนะหัวหน้ามอนตอนออกล่าเอง', get: { shards: 5, kit: { trap: 1 } } },
  { id: 'ta3', npc: 'npc_shopgirl', land: 'snow', kind: 'give', rep: 'R', name: 'ขนนกจากภูเขาหิมะ', why: 'เสื้อกันหนาวของเด็ก ๆ ต้องใช้ขนที่เบาและอุ่น ข้ารับไม่อั้นเลย', need: { feather: 6, 'snow:N': 10 }, get: { shards: 2 } },
  { id: 'ta4', npc: 'npc_shopgirl', land: 'desert', kind: 'find', rep: 'S', keys: ['v_oasis', 'v_temple'], name: 'ลายจากทะเลทราย', why: 'ข้าอยากเห็นเงาน้ำในโอเอซิสกับลายบนประตูสิงห์ ไปหยุดดูแล้วกลับมาเล่าให้ฟังนะ', tip: 'ไปหยุดดูโอเอซิสกับประตูวิหารสิงห์คู่', get: { shards: 3, kit: { veil: 2, ration: 1 } } },
  { id: 'ta5', npc: 'npc_shopgirl', land: 'desert', kind: 'give', rep: 'R', name: 'ผ้าทนแดด', why: 'ผ้าจากทางใต้ซักกี่ทีสีก็ไม่ตก ข้าเอามาทำผ้าใบให้ตลาด', need: { cloth: 6, 'desert:N': 10 }, get: { shards: 2 } },
  { id: 'fa4', npc: 'npc_farmer', kind: 'count', rep: 'W', key: 'meadow', goal: 20, name: 'คืนทุ่งให้ฝูงแกะ', why: 'มอนลงมาถึงรั้วแล้ว ช่วยไล่ให้หน่อย แกะจะได้กลับไปกินหญ้า', tip: 'ล้มมอนในทุ่งหญ้า 20 ตัวตอนออกล่าเอง', get: { shards: 3, kit: { bread: 2 } } },
  { id: 'te4', npc: 'npc_teacher', kind: 'find', rep: 'S', keys: ['v_mill', 'v_heart', 'v_lift', 'v_hall', 'v_ship', 'v_oasis', 'v_temple', 'v_ice', 'v_forge', 'v_moon'], name: 'สมุดเดินทางแปดดินแดน', why: 'ครูสอนเรื่องแปดดินแดนมานาน แต่ไม่เคยได้ไป ช่วยไปยืนดูแทนครูที เล่ามาทีละแห่งก็ได้', tip: 'หยุดดูสถานที่สำคัญ 10 แห่งใน 8 ดินแดน', get: { shards: 8, kit: { recall: 2, survey: 2 } } },
  { id: 'te5', npc: 'npc_teacher', kind: 'count', rep: 'S', key: 'kinds', goal: 40, need1: 'te2', name: 'สมุดภาพสี่สิบหน้า', why: 'แปดหน้าแรกเด็ก ๆ อ่านจนขอบเปื่อยแล้ว อยากได้อีก', tip: 'ชนะมอนต่างชนิดกัน 40 ชนิดในไฟต์ที่เล่นเอง', get: { shards: 8, kit: { notes: 4 } } },
  { id: 'te6', npc: 'npc_teacher', land: 'shadow', kind: 'count', rep: 'S', key: 'lordEver', goal: 1, need1: 'te3', name: 'คนที่กลับมาจากปราสาท', why: 'ไม่มีหนังสือเล่มไหนเขียนถึงห้องบัลลังก์ เพราะยังไม่มีใครกลับมาเล่า', tip: 'ชนะราชันเงาตอนออกล่าเอง', get: { shards: 8, kit: { mantle: 2, tonic: 2 } } },
]
export const Q_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]))
/** gifts for the square: what every stage needs in all, and what stands there then */
export const WORKS = [{ at: 6, th: 'สวนดอกไม้', prop: 'garden' }, { at: 16, th: 'น้ำพุหิน', prop: 'fountain' }, { at: 30, th: 'หอระฆัง', prop: 'bell' }, { at: 50, th: 'เสาโคมมังกร', prop: 'pillar' }]
export const giftNeed = (land) => { const m = MAPS.find((x) => x.id === land); return { [m.mats[0]]: 3, [m.mats[1]]: 3, [`${land}:N`]: 6, [`${land}:E`]: 3, [`${land}:B`]: 2 } }
export const GIFT_GET = { shards: 2 }
export const giftsOf = (f) => f.walk?.q?.gifts || 0
export const worksStage = (f) => WORKS.filter((w) => giftsOf(f) >= w.at).length

const key = (q, week) => (q.rep === 'W' ? `${q.key || q.id}@${week}` : q.key || q.id)
const nth = (q, f, week) => (q.rep === 'S' ? 0 : q.rep === 'W' ? week : f.walk?.q?.[`n:${q.id}`] || 0)
/** the number of a hand-in. One that was undone when two devices came together (receipts.js) stays undone; the next try has a number of its own */
const free = (f, id) => { while (f.walk?.rc?.[id]?.no) id += 'x'; return id }
const rid = (q, f, week) => free(f, `q:${q.id}:${nth(q, f, week)}`)
const doneAt = (q, f, week) => (q.rep === 'S' ? !!f.walk?.q?.[`d:${q.id}`] : q.rep === 'W' ? !!f.walk?.q?.[`d:${q.id}@${week}`] : false)
/** where a quest stands: { p, goal, done, ready, locked } */
export function stateOf(q, f, week) {
  const w = f.walk || {}, bag = f.bag || {}, done = doneAt(q, f, week), locked = !!q.need1 && !w.q?.[`d:${q.need1}`]
  if (q.kind === 'give') { const l = Object.entries(q.need), p = l.reduce((a, [k, v]) => a + Math.min(v, haveOf(k, bag)), 0), goal = l.reduce((a, [, v]) => a + v, 0); return { p, goal, done, locked, ready: !done && !locked && canGive(q.need, bag) } }
  const goal = q.goal || q.keys.length, p = q.keys ? q.keys.filter((k) => w.open?.[k]).length : q.key === 'kinds' ? Object.keys(w.seen || {}).length : q.key === 'chron' ? (w.q?.['d:sm1'] && w.q?.['d:gu3'] && w.q?.entEver ? 1 : 0) : w.q?.[key(q, week)] || 0
  return { p: Math.min(goal, p), goal, done, locked, ready: !done && !locked && p >= goal }
}
/** what a won fight, a gathered plant … counts for (lines of a receipt) */
export function marksOf(week, { won = null, gathered = 0, escort = 0 }) {
  const out = {}, up = (k, n = 1) => { out[`walk.q.${k}`] = (out[`walk.q.${k}`] || 0) + n }
  if (won) { up(`patrol@${week}`); const n = won.filter((l) => POISON.includes(l.mon)).length; if (n) up(`poison@${week}`, n); if (won.some((l) => l.mon === 'bandit')) up(`bandit@${week}`); if (won.some((l) => l.mon === 'ent')) { up(`ent@${week}`); up('entEver') }
    const M = won.map((l) => ({ ...MON_BY_ID[l.mon], glow: l.glow })), c = (k, fn) => { const n = M.filter(fn).length; if (n) up(k, n) }
    c(`golem@${week}`, (m) => m.id === 'iron_golem'); c(`bosses@${week}`, (m) => m.kind === 'boss'); c(`elites@${week}`, (m) => m.kind === 'elite'); c(`glow@${week}`, (m) => m.glow); c(`meadow@${week}`, (m) => m.map === 'meadow'); c('lordEver', (m) => m.id === 'shadow_lord') }
  if (gathered) up(`gather@${week}`, gathered); if (escort) up('escort'); return out
}
/** hand in: → new farm or null. The heart of the giver warms (lib/hearts.js), things and shards arrive, a way opens */
export function hand(f, id, week, now = Date.now()) {
  const q = Q_BY_ID[id]; if (!q || !stateOf(q, f, week).ready) return null
  const add = { ...(q.need ? takeOf(q.need, f.bag || {}) : {}), [`hearts.${q.npc}`]: 1, [`walk.q.${q.rep === 'R' ? `n:${q.id}` : q.rep === 'W' ? `d:${q.id}@${week}` : `d:${q.id}`}`]: 1 }
  if (q.get.shards) add['eq.shards'] = q.get.shards; for (const [k, n] of Object.entries(q.get.kit || {})) add[`walk.kit.${k}`] = n; if (q.opens) add[`walk.open.${q.opens}`] = 1
  return settle(f, rid(q, f, week), { add, t: now })
}
export function gift(f, land, now = Date.now()) {
  const need = giftNeed(land), n = giftsOf(f); if (n >= WORKS.at(-1).at || !canGive(need, f.bag || {})) return null
  return settle(f, free(f, `gift:${n}`), { add: { ...takeOf(need, f.bag), 'walk.q.gifts': 1, 'eq.shards': GIFT_GET.shards }, t: now })
}
/** counters of weeks long gone are dropped; that a weekly quest was handed in is remembered for ten weeks longer, for a device that was away */
export const tidy = (q = {}, week) => { const old = [...new Set(Object.keys(q).filter((k) => /^d:.*@/.test(k)).map((k) => k.split('@')[1]))].filter((w) => w < week).sort().slice(0, -10); return Object.fromEntries(Object.entries(q).filter(([k]) => !k.includes('@') || k.endsWith(`@${week}`) || (k.startsWith('d:') && !old.includes(k.split('@')[1])))) }
