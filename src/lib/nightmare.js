/**
 * แผนที่ฝันร้าย (owner 22 Dec 2026): after a map's boss has fallen, the map can be hunted again as a nightmare of 1–5 stars.
 * The balance audit showed every map at 97% after about nine months, so nightmares are as strong as the end of the game on
 * every map, whatever its tier. What they give: progress on milestone cards, stars, titles, hero lights and pages of the
 * nightmare book. What they never touch: drop tables, FIAT, GOLD and EXP are exactly those of the normal map.
 *
 * farm.nm = { on: { map: star hunted now (0 = normal) }, best: { map: stars cleared }, k: { map: wins since the last nightmare boss },
 *             card: { mon: extra milestone wins }, aura: chosen hero light }
 */
import { MAPS, monPower } from './farmData'
import { winParts, mapWinRate, WIN_MIN, WIN_MAX } from './power'
import { todayBkk } from './bkkDate'

export const NM_STARS = 5, NM_LEVEL = 30, NM_BOSS_AFTER = 15
const BASE = 500, KIND = { normal: 1, elite: 1.5, boss: 2.2 }
/** power of a monster in a nightmare: set by the stars, only slightly by the map */
export const nmPower = (mon, star, tier) => Math.round(BASE * (1 + 0.28 * star) * (1 + 0.05 * (tier || 1)) * (KIND[mon.kind] || 1))
/** how much of the party's power counts against a nightmare monster (the win formula itself is untouched) */
export const nmRatio = (mon, star, tier) => monPower(mon) / nmPower(mon, star, tier)
/**
 * The law of a star (owner 27 Dec 2026): one to four stars have one law each, five stars change it every day. A law asks for one stance and one stat of
 * the party. Whoever brings both wins more often than before, whoever ignores it a little less; a party that does neither right nor wrong is where it was.
 */
export const NM_LAWS = {
  hide: { th: 'หนังหนา', en: 'Thick Hide', e: '🛡️', stat: 'int', stance: 'conserve', pts: 9, fx: 'guardspark', d: 'ดาบฟันไม่ค่อยเข้า ต้องถนอมแรงแล้วใช้เวท' },
  swift: { th: 'ฝูงไว', en: 'Swift Pack', e: '💨', stat: 'dex', stance: 'burst', pts: 4, fx: 'windblades', d: 'มอนวิ่งไม่หยุด ต้องคล่องและบุกให้จบเร็ว' },
  dark: { th: 'เวทมืด', en: 'Dark Magic', e: '🔮', stat: 'wis', stance: 'balanced', pts: 3, fx: 'darkvortex', d: 'มอนร่ายเวทใส่ใจ ต้องใจนิ่ง ไม่เอนไปทางไหน' },
  heavy: { th: 'หมัดหนัก', en: 'Heavy Blows', e: '🔥', stat: 'vit', stance: 'guard', pts: 4, fx: 'flamepillar', d: 'โดนทีเดียวแทบล้ม ต้องอึดและตั้งรับ' },
}
const LAW_IDS = Object.keys(NM_LAWS), LAW_K = [0, 0.7, 0.8, 0.9, 1, 1.25]
/** pts = for the right stance, more for the one that costs power (ถนอมแรง −10%), less for those that already help by themselves */
export const LAW_AGAINST = -3, LAW_STAT = 16, LAW_MAX = 6, LAW_LOW = -4
/** the law of a star on a map; five stars: another one every day, not the same on two neighbouring maps */
export const nmLaw = (star, map, day = todayBkk()) => (star < 1 ? null : star < NM_STARS ? LAW_IDS[star - 1] : LAW_IDS[(Math.floor(Date.parse(day) / 864e5) + Math.max(0, MAPS.findIndex((m) => m.id === (map?.id || map)))) % LAW_IDS.length])
/** win points of a law: { stance, stat, all } */
export function lawPts(law, star, fx = {}) {
  const L = NM_LAWS[law]; if (!L) return { stance: 0, stat: 0, all: 0 }; const k = LAW_K[star] || 1, r = (x) => Math.round(x * 10) / 10, st = fx.stance || 'balanced', p = fx.pstats, mean = p ? (p.str + p.vit + p.int + p.dex + p.wis) / 5 : 0
  const stance = r((st === L.stance ? L.pts : st === 'balanced' ? 0 : LAW_AGAINST) * k), stat = mean > 0 ? r(Math.max(LAW_LOW, Math.min(LAW_MAX, (p[L.stat] / mean - 1) * LAW_STAT)) * k) : 0; return { stance, stat, all: r(stance + stat) }
}
export const nmChance = (power, mon, fx, star, tier, law = null) => { const w = winParts(power * nmRatio(mon, star, tier), mon, fx); return law ? Math.max(WIN_MIN, Math.min(WIN_MAX, w.raw + lawPts(law, star, fx).all / 100)) : w.chance }
export const nmMapRate = (map, power, fx, star, law = null) => (star ? map.mons.filter((m) => m.kind === 'normal').reduce((a, m, _, l) => a + nmChance(power, m, fx, star, map.tier, law) / l.length, 0) : mapWinRate(map, power, fx))

export const nmOf = (f) => ({ on: {}, best: {}, k: {}, card: {}, aura: null, ...(f?.nm || {}) })
/** a map's nightmare opens at level 30, once its boss has fallen */
export const nmOpen = (f, map, level) => level >= NM_LEVEL && (f.bossKills?.[map.id] || 0) > 0
/** the highest star that can be chosen: one above the best cleared */
export const nmTop = (f, map) => Math.min(NM_STARS, (nmOf(f).best[map.id] || 0) + 1)
/** the star hunted now; only a map the player pinned himself can be a nightmare */
export function nmStar(f, map, level = NM_LEVEL) {
  if (!map || (f.mapMode || 'pick') !== 'pick' || f.map !== map.id || !nmOpen(f, map, level)) return 0
  return Math.max(0, Math.min(nmTop(f, map), nmOf(f).on[map.id] || 0))
}
/** extra wins toward the milestone card of the monster just beaten */
export const nmCardBonus = (star) => [0, 1, 1, 2, 2, 3][star] || 0
/** a nightmare win (mutates f). returns the star cleared for the first time, or 0 */
export function nmWin(f, map, mon, star) {
  const n = nmOf(f); f.nm = n
  n.card = { ...n.card, [mon.id]: (n.card[mon.id] || 0) + nmCardBonus(star) }
  n.k = { ...n.k, [map.id]: mon.kind === 'boss' ? 0 : (n.k[map.id] || 0) + 1 }
  if (mon.kind !== 'boss' || (n.best[map.id] || 0) >= star) return 0
  n.best = { ...n.best, [map.id]: star }; return star
}
export const nmBossReady = (f, map) => (nmOf(f).k[map.id] || 0) >= NM_BOSS_AFTER
export const nmTotal = (f) => MAPS.reduce((a, m) => a + (nmOf(f).best[m.id] || 0), 0)

/** hero lights: a glow under the hero in the hunt scene (looks only) */
export const AURAS = [
  { id: 'moss', name: 'แสงมรกต', need: 5, c: '#4ade80' }, { id: 'frost', name: 'แสงเหมันต์', need: 12, c: '#38bdf8' }, { id: 'dusk', name: 'แสงราตรี', need: 24, c: '#a78bfa' }, { id: 'ember', name: 'เพลิงฝันสุดท้าย', need: 40, c: '#fb7185' },
]
export const auraOf = (f) => { const n = nmOf(f); return AURAS.find((a) => a.id === n.aura && nmTotal(f) >= a.need) || null }
/** a title for each map cleared at five stars, and one for all of them */
export const NM_TITLE = { meadow: 'ผู้กล่อมลม', forest: 'ผู้ไม่หลงเงา', mine: 'ผู้ถือไฟดวงสุดท้าย', swamp: 'ผู้เดินบนหมอก', desert: 'ผู้นับเม็ดทราย', snow: 'ผู้ตื่นก่อนหิมะ', volcano: 'ผู้คุมเถ้าไฟ', shadow: 'ผู้ปลดมงกุฎเงา' }
export const nmTitles = (f) => [...MAPS.filter((m) => (nmOf(f).best[m.id] || 0) >= NM_STARS).map((m) => NM_TITLE[m.id]), ...(nmTotal(f) >= MAPS.length * NM_STARS ? ['ผู้ตื่นจากฝันร้ายทั้งแปด'] : [])]

/** the nightmare book: one page a star */
export const NM_PAGES = {
  meadow: ['คืนแรกในทุ่ง หญ้าไม่ไหวแม้มีลม ฮีโร่จึงรู้ว่ากำลังฝัน และเลือกเดินต่อแทนที่จะรีบตื่น', 'ราชาสไลม์ในฝันสูงกว่าโรงสี มันโตจากทุกครั้งที่มีคนพูดว่า “ไว้พรุ่งนี้ค่อยจด”', 'กระต่ายฝันร้ายวิ่งวนรอบเดิม ลูน่าชี้ว่ารอบนั้นคือรายจ่ายเล็ก ๆ ที่ไม่มีใครนับ', 'หุ่นไล่กายืนเฝ้านาที่ว่างเปล่า มันถามว่าเก็บเกี่ยวอะไรไว้บ้าง ฮีโร่เปิดสมุดให้มันดู', 'รุ่งเช้ามาถึงเมื่อหญ้าไหวอีกครั้ง ราชาสไลม์หดเหลือหยดน้ำค้างบนหน้าสมุด'],
  forest: ['ต้นไม้ในฝันไม่มีรากให้จับ ทางที่เดินมาหายไปทุกครั้งที่หันกลับ', 'เสียงเรียกชื่อดังจากทุกทิศ ฟินบอกให้เชื่อเข็มทิศ ไม่ใช่เสียงที่ดังที่สุด', 'หัวหน้าโจรป่าขายทางลัดในราคาถูก ทุกทางลัดพากลับมาที่แผงของเขา', 'พฤกษาโบราณงอกใบเป็นตัวเลข มันโตปีละวง และไม่เคยเร่งวงไหน', 'เมื่อเลิกหาทางลัด ป่าก็เปิดทางเดิมที่มีอยู่ตลอด'],
  mine: ['ตะเกียงดับตั้งแต่ก้าวแรก แสงที่เหลืออยู่คือไฟที่พกมาเอง', 'โครงกระดูกคนงานยังขุดอยู่ ไม่มีใครบอกมันว่าเจอของที่หาแล้วหรือยัง', 'ไพร์เคาะผนังฟังเสียง ที่กลวงคือคำสัญญา ที่แน่นคือเงินสำรอง', 'โกเลมเหล็กขวางทางออก มันหนักเท่าหนี้ที่ไม่เคยเปิดดู พอเปิดดูมันเบาลงครึ่งหนึ่ง', 'งูคริสตัลเลื้อยหายไปในผนัง ทิ้งแสงไว้พอให้เห็นบันไดขึ้น'],
  swamp: ['หมอกม่วงหนาจนมองไม่เห็นเท้า ก้าวสั้น ๆ จึงปลอดภัยกว่าก้าวไกล', 'กบในฝันร้องเป็นเสียงโฆษณา ยิ่งฟังยิ่งจม', 'แม่มดหนองต้มยาให้ลืมบิล ลูน่าคว่ำหม้อ แล้วจ่ายบิลแทน', 'ไฮดราน้อยงอกหัวใหม่ทุกครั้งที่ตัดผิดหัว หัวจริงคือหัวที่กินทุกเดือน', 'เจ้าแห่งหนองจมลงช้า ๆ หนองแห้งเป็นทางเดินที่แข็งพอให้คนข้างหลังตาม'],
  desert: ['ทรายในฝันไหลย้อนขึ้นฟ้า ทุกเม็ดคือชั่วโมงที่หายไปโดยไม่รู้ตัว', 'ภาพลวงตาเป็นเมืองทองที่จ่ายล่วงหน้าได้ ฟินยิงธนูใส่ ธนูทะลุผ่าน', 'มัมมี่พันผ้าด้วยใบเสร็จเก่า มันแกะไม่ออกเพราะไม่เคยอ่าน', 'ฟาโรห์สั่งให้สร้างพีระมิดในคืนเดียว ฮีโร่วางหินวันละก้อนแล้วบอกว่าเสร็จก่อนแน่', 'สฟิงซ์ถามว่าอะไรเพิ่มขึ้นเมื่อแบ่งไว้ทุกเดือน แล้วหลีกทางก่อนได้ยินคำตอบ'],
  snow: ['หิมะในฝันกลบรอยเท้าทันที สมุดบันทึกจึงเป็นรอยเท้าเดียวที่เหลือ', 'เยติน้อยขอผ้าห่มผืนสุดท้าย ทีมมีผืนสำรองอยู่แล้ว ไม่มีใครต้องหนาว', 'อัศวินน้ำแข็งไม่ขยับมานับปี เขารอวันที่พร้อมที่สุด ซึ่งไม่เคยมา', 'พายุแรงขึ้นทุกครั้งที่ดูราคารายนาที ไพร์จึงปิดหน้าต่าง', 'มังกรน้ำแข็งละลายเป็นลำธาร น้ำไหลลงหุบเขาตามทางที่ขุดไว้ล่วงหน้า'],
  volcano: ['พื้นร้อนจนยืนนานไม่ได้ ความฝันนี้ชอบคนตัดสินใจตอนโกรธ', 'ค้างคาวไฟบินมาพร้อมคำว่า “รีบ” ทุกตัวหายไปเมื่อรอครบหนึ่งคืน', 'โกเลมแมกมาเดินช้าแต่ไม่หยุด เหมือนดอกเบี้ย ทีมจึงวิ่งไปดักข้างหน้า', 'เอฟรีทให้พรสามข้อ ทุกข้อมีค่างวด ฮีโร่ขอแค่ให้มันอ่านสัญญาให้จบ', 'มังกรเพลิงก้มหัวให้คนที่ไม่ถอยและไม่พุ่ง เถ้าไฟกลายเป็นดินดีสำหรับต้นไม้ต้นแรก'],
  shadow: ['ปราสาทในฝันมีประตูทุกบานยกเว้นบานที่ออกได้', 'ชุดเกราะผีสิงสวมหน้าของทุกคนที่เคยเอาไปเทียบ ลูน่าถอดหมวกมันออก ข้างในว่างเปล่า', 'หนังสือมิมิคเขียนอดีตซ้ำหน้าเดิม ฮีโร่พลิกไปหน้าถัดไปแล้วเขียนเอง', 'อัศวินมรณะถามว่าสู้ไปถึงเมื่อไร ทีมตอบว่าถึงพรุ่งนี้ แล้วค่อยตอบใหม่', 'เจ้าแห่งเงาวางมงกุฎลง มันบอกว่าฝันร้ายกลัวคนที่ตื่นมาทำเรื่องเดิมได้ทุกเช้า'],
}
