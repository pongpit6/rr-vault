/**
 * Costumes for the whole party (owner 30 Dec 2026: "ทำชุดคอสตูมเพิ่ม … ไม่มี Status อะไร … ให้ทุกคนในตี้เป็นธีมเดียวกัน ใช้ขยะหรือของที่ดรอปจากมอน … พร้อม Fiat", "ทำให้ครบ 24 เซ็ท").
 * 24 sets for four people, own designs. They change looks only: nothing here may ever reach a number of a fight or of the economy.
 * Every land has three sets, so every kind of trash is wanted. The tailor always succeeds; what is paid is one receipt per piece ('cos:<set>:<who>'), so two devices never pay twice.
 * Saved in farm.cos = { own: { '<set>_<who>': 1 }, worn: { knight: set | null, … } }. Pictures: public/sprites/cos/<set>_<sprite>_<pose>.png, same frames as the usual strips.
 */
import { SHEETS } from './spriteSheets'
import { canGive, isTrophy, kindsOf } from './walk/need'
import { settle } from './walk/receipts'

export const WHO = ['knight', 'healer', 'mage', 'ranger'], SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
/** what one piece asks for: everyday, elite and boss trophies of the land, so many of two materials, FIAT */
export const PRICE = { meadow: [21, 2, 1, 6, 120], forest: [28, 2, 1, 8, 150], mine: [30, 2, 1, 9, 180], swamp: [30, 2, 1, 9, 200], desert: [34, 3, 1, 10, 240], snow: [36, 3, 2, 10, 280], volcano: [40, 3, 2, 11, 340], shadow: [42, 4, 2, 12, 420] }
/** id: land, name, two materials, what the four call at a won fight, colours of their show */
export const SETS = {
  anime: { land: 'meadow', tune: 'toy', th: 'อนิเมะโรงเรียน', en: 'After School', mats: ['herb', 'fiber'], cry: 'เลิกเรียนแล้ว ลุย!', c: ['#fda4af', '#fecdd3', '#fff1f2'], txt: 'ชุดนักเรียนของโรงเรียนที่สอนวิชาปราบมอนหลังเลิกเรียน' },
  thai: { land: 'meadow', tune: 'thai', th: 'ชุดไทย', en: 'Siam Court', mats: ['wood', 'fiber'], cry: 'สง่างามอย่างไทย', c: ['#fde047', '#f59e0b', '#fff7ad'], txt: 'โจงกระเบน สไบ และลายกนกปักทอง ช่างใช้เวลาปักนานกว่าเย็บ' },
  idol: { land: 'meadow', tune: 'toy', th: 'วงไอดอล', en: 'Idol Stage', mats: ['herb', 'wood'], cry: 'ขอบคุณที่มาเชียร์!', c: ['#f9a8d4', '#7dd3fc', '#bef264'], txt: 'ชุดขึ้นเวทีสีขาว ไฟส่องตรงไหนก็สวยตรงนั้น' },
  knight: { land: 'forest', tune: 'brave', th: 'อัศวินผู้กล้า', en: 'Brave Knights', mats: ['wood', 'hide'], cry: 'เพื่อเพื่อนพ้อง!', c: ['#cbd5e1', '#fbbf24', '#f8fafc'], txt: 'เกราะเงาวับสี่แบบ หนักเอาเรื่อง แต่ใส่แล้วหลังตรงเอง' },
  samurai: { land: 'forest', tune: 'east', th: 'ซามูไร', en: 'Samurai', mats: ['hide', 'herb'], cry: 'ดาบกลับเข้าฝัก', c: ['#ef4444', '#fecaca', '#fbbf24'], txt: 'เกราะแดงเขาโค้ง มิโกะถือง้าว กุนซือถือพัด และนักเดินทางหมวกสาน' },
  demon: { land: 'forest', tune: 'east', th: 'นักล่าปีศาจ', en: 'Night Watch', mats: ['wood', 'fruit'], cry: 'รุ่งเช้ามาถึงแล้ว', c: ['#a78bfa', '#fdba74', '#fbcfe8'], txt: 'เสื้อคลุมลายประจำตัวของคนที่ออกเวรตอนกลางคืน' },
  nerd: { land: 'mine', tune: 'toy', th: 'ซูเปอร์เนิร์ด', en: 'Super Nerds', mats: ['iron', 'stone'], cry: 'คำนวณไว้แล้ว!', c: ['#86efac', '#fde68a', '#bae6fd'], txt: 'ไม้บรรทัด หลอดทดลอง และหนังสือกองโต อาวุธครบมือ' },
  mecha: { land: 'mine', tune: 'brave', th: 'นักบินหุ่นยักษ์', en: 'Mecha Pilots', mats: ['iron', 'crystal'], cry: 'ภารกิจสำเร็จ!', c: ['#f87171', '#60a5fa', '#f1f5f9'], txt: 'ชุดนักบินกันแรงกระแทก หุ่นยังสร้างไม่เสร็จ แต่ชุดพร้อมแล้ว' },
  magic: { land: 'mine', tune: 'dark', th: 'โรงเรียนเวทมนตร์', en: 'Magic Academy', mats: ['crystal', 'stone'], cry: 'สอบผ่านทุกวิชา!', c: ['#c4b5fd', '#fde047', '#5eead4'], txt: 'เสื้อคลุมสีลูกพลัมกับผ้าพันคอประจำชั้น หนังสือลอยตามเจ้าของเอง' },
  beach: { land: 'swamp', tune: 'toy', th: 'ชายทะเล', en: 'Summer Beach', mats: ['herb', 'hide'], cry: 'ลงน้ำกัน!', c: ['#7dd3fc', '#fef08a', '#fb7185'], txt: 'เสื้อลายดอก หมวกสาน และไอศกรีมที่ไม่ยอมละลาย' },
  pirate: { land: 'swamp', tune: 'west', th: 'โจรสลัด', en: 'Pirate Crew', mats: ['ink', 'hide'], cry: 'ขุมทรัพย์ของพวกเรา!', c: ['#fbbf24', '#ef4444', '#1e3a8a'], txt: 'กัปตัน ต้นหน พ่อมดประจำเรือ และคนเฝ้าเสากระโดง ขาดแค่เรือ' },
  story: { land: 'swamp', tune: 'toy', th: 'แอนิเมชันนิทาน', en: 'Fairy Tale', mats: ['herb', 'ink'], cry: 'แล้วทุกคนก็มีความสุข', c: ['#fde047', '#d8b4fe', '#86efac'], txt: 'หลุดออกมาจากหนังสือนิทานเล่มใหญ่ สีสดทั้งสี่คน' },
  squad: { land: 'desert', tune: 'brave', th: 'ทีมฮีโร่หลากสี', en: 'Colour Squad', mats: ['cloth', 'dye'], cry: 'รวมพลังสี่สี!', c: ['#ef4444', '#3b82f6', '#22c55e'], txt: 'หมวกหมูป่า กระเรียน นกฮูก และหมาป่า โพสท่าก่อนสู้ทุกครั้ง' },
  wuxia: { land: 'desert', tune: 'east', th: 'จอมยุทธจีน', en: 'Wandering Swords', mats: ['cloth', 'stone'], cry: 'ยุทธภพสงบแล้ว', c: ['#5eead4', '#fbcfe8', '#f8fafc'], txt: 'ชายเสื้อพลิ้วแม้ไม่มีลม กระบี่ พู่หยก และน้ำเต้าหนึ่งใบ' },
  cowboy: { land: 'desert', tune: 'west', th: 'คาวบอยตะวันตก', en: 'Wild West', mats: ['stone', 'dye'], cry: 'เมืองนี้ปลอดภัยแล้ว', c: ['#fdba74', '#fde68a', '#5eead4'], txt: 'หมวกปีกกว้างสี่ใบ ฝุ่นทะเลทรายแถมให้ฟรี' },
  titan: { land: 'snow', tune: 'brave', th: 'ยักษ์แสงจากดวงดาว', en: 'Star Giants', mats: ['crystal', 'feather'], cry: 'แสงจะกลับมาเสมอ', c: ['#fde047', '#67e8f9', '#f0abfc'], txt: 'ผู้มาจากดวงดาวไกล ตัวจริงสูงเท่าภูเขา ชุดนี้ย่อให้ใส่ได้พอดี' },
  space: { land: 'snow', tune: 'brave', th: 'อัศวินอวกาศ', en: 'Star Knights', mats: ['crystal', 'hide'], cry: 'กาแล็กซีเป็นอิสระ!', c: ['#fdba74', '#a78bfa', '#bef264'], txt: 'ดาบแสง แผนที่ดาวบนผ้าคลุม และหมวกแก้วกันลมหนาว' },
  gods: { land: 'snow', tune: 'brave', th: 'เทพปกรณัม', en: 'Old Myths', mats: ['feather', 'hide'], cry: 'ฟ้าดินเป็นพยาน', c: ['#fde047', '#e0f2fe', '#5eead4'], txt: 'ตะวัน จันทรา ทะเล และป่า ลงมาเดินเล่นด้วยกันสักวัน' },
  super: { land: 'volcano', tune: 'brave', th: 'ซูเปอร์ฮีโร่', en: 'Super Heroes', mats: ['iron', 'ink'], cry: 'เมืองปลอดภัยแล้ว!', c: ['#3b82f6', '#fbbf24', '#ef4444'], txt: 'ผ้าคลุมสี่ผืนที่สะบัดได้เองตอนยืนเท้าเอว' },
  cyber: { land: 'volcano', tune: 'dark', th: 'ไซเบอร์พังก์', en: 'Neon City', mats: ['crystal', 'iron'], cry: 'ระบบเป็นของเรา', c: ['#22d3ee', '#f472b6', '#a3e635'], txt: 'เส้นนีออนชาร์จจากลาวา ใส่กลางคืนแล้วไม่ต้องถือตะเกียง' },
  spooky: { land: 'volcano', tune: 'dark', th: 'ฮาโลวีน', en: 'Spooky Night', mats: ['ink', 'crystal'], cry: 'ขนมหรือหลอก!', c: ['#fb923c', '#a855f7', '#84cc16'], txt: 'แวมไพร์ แม่มด ราชาโครงกระดูก และหมาป่า น่ากลัวแค่นิดเดียว' },
  cool: { land: 'shadow', tune: 'dark', th: 'หล่อ สวย เท่', en: 'Midnight Gala', mats: ['cloth', 'dye'], cry: 'ค่ำคืนนี้เป็นของเรา', c: ['#fde68a', '#c4b5fd', '#f8fafc'], txt: 'ชุดออกงานตัดเข้ารูป มอนยังต้องหยุดมอง' },
  ninja: { land: 'shadow', tune: 'east', th: 'นินจา', en: 'Shadow Ninjas', mats: ['ink', 'cloth'], cry: 'ไม่มีใครเห็นเรา', c: ['#94a3b8', '#ef4444', '#d8b4fe'], txt: 'ผ้าพันคอแดงที่ไม่ค่อยช่วยพราง แต่เท่มาก' },
  detective: { land: 'shadow', tune: 'dark', th: 'ยอดนักสืบ', en: 'Mystery Club', mats: ['ink', 'dye'], cry: 'คดีนี้ปิดแล้ว', c: ['#fdba74', '#a16207', '#fef3c7'], txt: 'เสื้อโค้ตลายตาราง แว่นขยาย และนาฬิกาที่เดินช้าไปสองนาที' },
}
export const SET_IDS = Object.keys(SETS), key = (set, who) => `${set}_${who}`
export const needOf = (set) => { const s = SETS[set], [n, e, b, m] = PRICE[s.land]; return { [`${s.land}:N`]: n, [`${s.land}:E`]: e, [`${s.land}:B`]: b, [s.mats[0]]: m, [s.mats[1]]: m } }
export const fiatOf = (set) => PRICE[SETS[set].land][4]
export const owns = (f, set, who) => !!f?.cos?.own?.[key(set, who)]
export const countOf = (f, set) => WHO.filter((w) => owns(f, set, w)).length
/** what each of them wears now, only what he really has */
export const wornOf = (f) => Object.fromEntries(WHO.map((w) => { const s = f?.cos?.worn?.[w]; return [w, s && SETS[s] && owns(f, s, w) ? s : null] }))
/** the set all of those who are there wear together, or null */
export const teamSet = (f, there = WHO) => { const w = wornOf(f), s = w[there[0]]; return there.length > 1 && s && there.every((x) => w[x] === s) ? s : null }
/** what leaves the bag. Trophies one by one from the largest pile, so the last one of a kind goes only when nothing else is left */
export function takeEven(need, bag) {
  const left = { ...bag }, out = {}
  for (const [k, n] of Object.entries(need)) { const ids = isTrophy(k) ? kindsOf(k) : [k]; for (let i = 0; i < n; i++) { const t = ids.reduce((a, b) => ((left[b] || 0) > (left[a] || 0) ? b : a)); if (!(left[t] > 0)) return null; left[t]--; out[`bag.${t}`] = (out[`bag.${t}`] || 0) - 1 } }
  return out
}
/** what several pieces of a set ask for together */
export const needAll = (set, n) => Object.fromEntries(Object.entries(needOf(set)).map(([k, v]) => [k, v * n]))
/** cut one piece: → { farm, fiat } (fiat = to be paid) or null: not there, had already, not enough */
export function tailor(f, fiat, set, who, now = Date.now()) {
  if (!SETS[set] || !WHO.includes(who) || owns(f, set, who) || fiat < fiatOf(set) || !canGive(needOf(set), f.bag || {})) return null
  let id = `cos:${set}:${who}`; while (f.walk?.rc?.[id]?.no) id += 'x' // undone when two devices spent the same things: may be cut again
  const n = settle(f, id, { add: { ...takeEven(needOf(set), f.bag), [`cos.own.${key(set, who)}`]: 1 }, fiat: -fiatOf(set), t: now }); return n && { farm: wear(n, { [who]: set }), fiat: fiatOf(set) }
}
/** put on or take off (null); what he does not have is left out */
export const wear = (f, patch) => ({ ...f, cos: { ...(f.cos || {}), worn: { ...(f.cos?.worn || {}), ...Object.fromEntries(Object.entries(patch).filter(([w, s]) => WHO.includes(w) && (s == null || owns(f, s, w)))) } } })

/* ---------- pictures ---------- */
const S6 = [0, 1, 2, 3, 4, 5], strip = (n, seq = null) => ({ w: 64, h: 64, n, seq: seq || Array.from({ length: n }, (_, i) => i) })
export const POSES = ['idle', 'walk', 'atk', 'hurt', 'faint', 'win', 'sit']
for (const s of SET_IDS) for (const p of ['hero', 'healer', 'mage', 'ranger']) {
  const base = `cos/${s}_${p}_`, like = (k, n) => (SHEETS[`${p}_${k}`] ? { ...SHEETS[`${p}_${k}`] } : strip(n))
  SHEETS[`${base}idle`] = like('idle', 5); SHEETS[`${base}walk`] = strip(p === 'hero' ? 8 : 6); SHEETS[`${base}atk`] = like('atk', p === 'hero' ? 9 : 7); SHEETS[`${base}hurt`] = like('hurt', 4); SHEETS[`${base}faint`] = like('faint', 6); SHEETS[`${base}win`] = strip(6, S6); SHEETS[`${base}sit`] = strip(5)
}
