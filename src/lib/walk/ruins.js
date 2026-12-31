/**
 * The old stones: in every land one gate, four stones and a tablet. The tablet tells in what order the stones want to be touched, every day another one; then the gate opens for the
 * day: things of the field, seeds, and the next page of the oldest story of the land. Nothing is lost by a wrong touch. walk.ru = { land: day }, walk.rn = { land: pages }
 */
import { RUIN_AT } from './quarry'
export const SIGN = { sun: 'ดวงอาทิตย์', moon: 'พระจันทร์', leaf: 'ใบไม้', wave: 'คลื่น' }, SIGNS = Object.keys(SIGN)
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0 }
const PERMS = SIGNS.flatMap((a) => SIGNS.filter((b) => b !== a).flatMap((b) => SIGNS.filter((c) => c !== a && c !== b).map((c) => [a, b, c, SIGNS.find((d) => ![a, b, c].includes(d))])))
const at = (p, k) => p.indexOf(k)
/** everything a tablet can say about an order: [does it hold for p, the words] */
const SAY = [
  ...SIGNS.flatMap((a) => SIGNS.filter((b) => b !== a).flatMap((b) => [[(p) => at(p, a) < at(p, b), `${SIGN[a]}ตื่นก่อน${SIGN[b]}`], [(p) => at(p, a) + 1 === at(p, b), `${SIGN[b]}ตามหลัง${SIGN[a]}มาติด ๆ`]])),
  ...SIGNS.flatMap((a) => [[(p) => at(p, a) !== 0, `${SIGN[a]}ไม่ยอมเป็นคนแรก`], [(p) => at(p, a) !== 3, `${SIGN[a]}ไม่ใช่คนสุดท้าย`], [(p) => at(p, a) === 0 || at(p, a) === 3, `${SIGN[a]}ไม่ชอบอยู่ตรงกลาง`]]),
]
/** the order of a day and the lines that lead to it: never the order itself, and only one order fits */
export function riddle(land, day) {
  const s = `${land}:${day}`, order = PERMS[hash(`${s}:o`) % 24], pool = SAY.filter(([is]) => is(order)).map((q, i) => [q, hash(`${s}:${i}`)]).sort((a, b) => a[1] - b[1]).map(([q]) => q); let left = PERMS; const lines = []
  for (const [is, th] of pool) { const n = left.filter(is); if (n.length === left.length) continue; left = n; lines.push([is, th]); if (n.length === 1) break }
  for (let i = lines.length - 1; i >= 0; i--) { const less = lines.filter((_, j) => j !== i); if (PERMS.filter((p) => less.every(([is]) => is(p))).length === 1) lines.splice(i, 1) } // nothing said that is not needed
  return { order, lines: lines.map(([, th]) => th), fits: (p) => lines.every(([is]) => is(p)) }
}
export const RUINS = Object.fromEntries(Object.entries(RUIN_AT).map(([land, [map, x, y]]) => [map, { land, x, y, gate: [x, y - 0.6], tablet: [x + 2.75, y - 0.7], stones: SIGNS.map((k, i) => ({ k, x: x + [-3, -1.05, 1.05, 3][i], y: y + [0.9, 1.9, 1.9, 0.9][i] })) }]))
/** what the gate gives, once a day and land */
export const giftOf = (land, day) => { const l = [{ bandage: 1, tonic: 1 }, { mist: 1, notes: 1 }, { plate: 1, bread: 2 }, { smoke: 1, bait: 1 }, { antidote: 1, bread: 2 }, { trap: 1, bandage: 1 }]; return l[hash(`${land}:${day}:g`) % l.length] }
/** three pages of every land, told one after the other */
export const PAGES = {
  forest: ['คนแรกที่เข้ามาในป่าไม่ได้ถือขวาน เขาถือตะเกียงกับคำถามเดียว ว่าต้นไม้ต้นไหนอยู่มาก่อน', 'พฤกษาโบราณตอบว่า ต้นที่ไม่มีใครเห็นมันโต คนถือตะเกียงจึงนั่งลงเฝ้าดู นานจนผมขาว', 'ก่อนไป เขาฝังเมล็ดไว้หนึ่งเมล็ดใต้หินก้อนนี้ แล้วเขียนว่า ออมไว้ให้คนที่รอเป็น'],
  meadow: ['ทุ่งนี้เคยเป็นทะเลสาบ ลมพัดน้ำออกไปทีละแก้ว ใช้เวลาหนึ่งพันปี', 'ราชาสไลม์คือหยดสุดท้ายที่ไม่ยอมไป มันสวมมงกุฎเพราะคิดว่าตัวเองเป็นทะเลสาบทั้งผืน', 'ชาวนารุ่นแรกให้มันอยู่ต่อ แลกกับฝนปีละสิบครั้ง สัญญาฉบับนั้นยังไม่หมดอายุ'],
  mine: ['ช่างเหมืองรุ่นแรกขุดเจอแสงก่อนเจอแร่ พวกเขาเรียกมันว่าดอกเบี้ยของภูเขา', 'ยิ่งขุดลึก แสงยิ่งน้อยลง ไม่มีใครถามว่าทำไม มีแต่คนถามว่าลึกได้อีกไหม', 'งูคริสตัลตื่นวันที่ผลึกก้อนแรกถูกเอาไปโดยไม่ได้บอก มันยังรอคนเอามาคืน'],
  swamp: ['หมอกม่วงมาจากน้ำหมึก จดหมายที่ไม่เคยส่งทั้งหมดของเมืองเก่าอยู่ก้นหนอง', 'เจ้าแห่งหนองเคยเป็นบุรุษไปรษณีย์ เขาอ่านทุกฉบับ และตอบแทนคนที่ไม่กล้าตอบ', 'คืนไหนหมอกบาง ลองฟังดี ๆ เขากำลังอ่านออกเสียงฉบับที่เขาชอบที่สุด'],
  desert: ['สฟิงซ์ไม่ได้เฝ้าสมบัติ มันเฝ้าคำถามข้อสุดท้ายที่ฟาโรห์ตอบไม่ได้', 'คำถามคือ พอแล้วคือเท่าไร ฟาโรห์สร้างห้องเก็บทองเพิ่มอีกสามสิบห้องเพื่อหาคำตอบ', 'ห้องสุดท้ายว่างเปล่า บนผนังมีลายมือเขาเขียนว่า เท่านี้'],
  snow: ['หิมะบนยอดเขาไม่เคยละลาย เพราะมังกรน้ำแข็งนับมันทุกคืน ทีละเกล็ด', 'อัศวินคนหนึ่งอาสาช่วยนับ เขานับมาสามร้อยปี ยังไม่เคยนับซ้ำ', 'เขาบอกว่าไม่ได้หนาวหรอก แค่ไม่อยากให้มันนับคนเดียว'],
  volcano: ['ช่างตีเหล็กคนแรกขอไฟจากมังกรเพลิง มังกรให้ยืม พร้อมกำหนดวันคืน', 'เขาทำดาบได้ร้อยเล่ม ลืมวันคืนไปหนึ่งวัน ภูเขาจึงเริ่มมีควัน', 'หอหลอมดำสร้างทับลานที่เขาเอาไฟมาคืน มังกรรับไว้ แล้วบอกว่า ช้าดีกว่าไม่มา'],
  shadow: ['ปราสาทนี้มีเงามากกว่าคนหนึ่งเงาเสมอ พ่อบ้านจดไว้ทุกคืนจนสมุดเต็มห้องสมุด', 'เงาที่เกินมาไม่มีเจ้าของ มันลองเป็นเจ้านายดูบ้าง แล้วพบว่าไม่มีใครสั่งให้มันพัก', 'หน้าสุดท้ายเขียนว่า ถ้าเจอมัน บอกมันด้วยว่ากลับบ้านได้แล้ว'],
}
