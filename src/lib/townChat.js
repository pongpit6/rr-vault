/**
 * Town conversations: villagers, the party and you (the hero) greet each other and chat.
 * Every conversation is a few lines back and forth, picked from what really happened today
 * (habits, money, hunting, raids, festivals, weather, time of day). Friendly only, never a scolding.
 */
import { rainAt } from './walk/sky'
import { SETS as COSTUMES, teamSet } from './costumes'
import { nmTotal, NM_LEVEL } from './nightmare'
import * as BN from './bench'
import { MAPS } from './farmData'
import { todayBkk, bkNow } from './bkkDate'
import { dayState as campDay } from './campaigns'
import { merchantLv as merchantLvC } from './merchant'
import { CARD_BY_ID as TAROT } from './fortune/tarot'
import { useStore } from '../store'
import { NPC_BY_ID, RESIDENTS, WORKSHOP } from './town'
import { visitorFor } from './festivals'
import { MON_BY_ID, MAP_BY_ID } from './farmData'
import { SPECIALS } from './specials'
import { STATS, PT_MAX, ptsOf } from './combatStats'
import { shortDate } from './format'
import { mail, unread, keepsOn, KEEP_BY_ID, WAYS } from './expedition'
import { liveRaid } from './raidDay'
import { heistOf, heartOpen, ownerOf, nextDen } from './heist'
import { feastOpen, deedsOf } from './feast'
import { QUEST_GIVERS } from './npcQuest'
import { nmStar, nmLaw, NM_LAWS } from './nightmare'
import { TRAIN, trainActive, expeditionReady, eventHappy } from './services'
import { runeNext, shadowNext, petTier } from './drill'
import { legacyInfo, legacyTotal } from './legacy'
import { routeName } from './weekly'
import { SHADOW_BY_ID, NPC_INFO } from './farm'
import { APPRENTICE, storyOf } from './townTalk'
import { todOf, isFullMoon, NIGHT } from './timeOfDay'

const PARTY = { healer: { name: 'ลูน่า', sprite: 'healer' }, mage: { name: 'ไพร์', sprite: 'mage' }, ranger: { name: 'ฟิน', sprite: 'ranger' } }
const fmt = (n) => Math.round(n).toLocaleString('th-TH')
const privacyless = (n) => (useStore.getState().ui.privacy ? '฿•••' : `฿${fmt(n)}`)
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length]

/** who can talk right now: id → { name, sprite } */
export function speakers(rpg) {
  const prof = useStore.getState().items.profile?.data || {}
  const hero = { name: (prof.name || 'ฮีโร่').trim().split(/\s+/)[0] || 'ฮีโร่', sprite: 'hero', hero: true }
  const out = { hero }
  for (const r of RESIDENTS) out[r.id] = { name: r.name, sprite: r.sprite }
  for (const [id, sp] of Object.entries(WORKSHOP)) out[id] = { name: NPC_INFO[sp].name, sprite: sp }
  for (const id of rpg.town.npcs || []) if (NPC_BY_ID[id]) out[id] = { name: NPC_BY_ID[id].name, sprite: NPC_BY_ID[id].sprite }
  for (const p of rpg.party || []) if (p.joined && PARTY[p.id]) out[p.id] = PARTY[p.id]
  if (storyOf(rpg.habits).arrived) out.apprentice = { name: 'ปิ่น', sprite: APPRENTICE.sprite }
  const g = visitorFor(rpg.world)
  if (g) out.visitor = { name: g.name, sprite: g.sprite }
  return out
}

/** today's conversations, the ones built from your real day first */
export function townChats(rpg) {
  const S = speakers(rpg), h = rpg.habits, tr = rpg.traces || {}, f = rpg.farm || {}, w = rpg.world || {}
  const hr = bkNow().getHours(), day = bkNow().getDate(), tod = todOf().id // shared clock: morning 5-10, day 10-17, evening 17-19, night 19-5
  const me = S.hero.name
  const C = []
  const add = (w8, need, lines) => { if (need.every((id) => S[id])) C.push({ w: w8, lines }) }

  // ---------- the fortune room: today's tarot card ----------
  const pick = (...ids) => ids.find((id) => S[id])
  if (rpg.tarot) {
    const nm = TAROT[rpg.tarot.id]?.th || 'ไพ่', good = rpg.tarot.luck >= 4, sp = pick('bard', 'merchant', 'baker', 'farmer')
    if (sp) add(1.2, [sp], good
      ? [[sp, `ได้ข่าวว่าเช้านี้${me}จั่วได้ไพ่ “${nm}” โบนัสพื้นฐานในเกมมากเลยนี่!`], ['hero', 'ข้าใช้มันเป็นคำถามของวันนี้ เดี๋ยวลองเริ่มเรื่องที่ตั้งใจไว้'], [sp, 'งั้นไปล่าให้ได้ของดี ๆ มาฝากด้วยนะ']]
      : [[sp, `ไพ่วันนี้ของ${me}คือ “${nm}” ใช่ไหม`], ['hero', 'ใช่ วันนี้เลยอยากค่อย ๆ ดูสิ่งที่อยู่ตรงหน้า'], [sp, 'ไพ่ใบเดียวไม่รู้ทั้งวันของเราหรอก ค่อย ๆ ดูแล้วเลือกทางกัน']])
  } else {
    const sp = pick('bard', 'merchant')
    if (sp && tod === 'morning') add(0.6, [sp], [[sp, 'ห้องหมอดูเปิดแล้วนะ ไปจั่วไพ่ประจำวันหรือยัง'], ['hero', 'ยังเลย เดี๋ยวไปจั่ว'], [sp, 'ไพ่ให้โบนัสการล่าตามใบที่จั่ว บางใบมีโอกาสได้พลังกายฟรีด้วย!']])
  }

  // ---------- ระดับเมือง (Land L1–L5): the street itself changes ----------
  const lv = rpg.town?.landLv || 1
  if (lv === 1) add(0.8, ['farmer'], [['farmer', 'ทางดินหน้าบ้านข้าฝนตกทีเละทุกที'], ['hero', 'ถ้าเก็บ GOLD ได้พอ จะปูถนนหินให้ทั้งหมู่บ้านเลย'], ['farmer', 'ข้าจะรอดูนะ อย่าลืมเก็บ FIAT ไว้ด้วยล่ะ']])
  if (lv === 2) add(0.8, ['farmer'], [['farmer', 'กังหันลมกลางไร่หมุนทั้งวัน ข้าวสาลีปีนี้งามจริง'], ['hero', 'ถนนหินก็เดินสบายขึ้นเยอะเลย'], ['farmer', 'รายได้เมืองขึ้นนิดหน่อยด้วยนะ เห็นไหมว่าค่อย ๆ สร้างก็ถึง']])
  if (lv === 3) add(0.8, ['merchant'], [['merchant', 'มีกำแพงเมืองแล้ว คาราวานกล้าแวะมาขายของบ่อยขึ้น'], ['hero', 'ธงบนกำแพงสวยดีนะ'], ['merchant', 'ชาวเมืองนอนหลับสบายขึ้น ตื่นมามีแรงกันทุกคนเลย']])
  if (lv === 4) add(0.8, ['merchant'], [['merchant', 'น้ำในคลองใต้ประตูใสจนเห็นปลาเลย'], ['hero', 'หอนาฬิกาก็ตีบอกเวลาตรงทุกชั่วโมง'], ['merchant', 'เมืองใหญ่ขึ้นแต่ค่าใช้จ่ายก็ต้องคุมนะท่าน อย่าลืมกระเป๋าฉุกเฉิน']])
  if (lv === 5) add(0.8, ['merchant'], [['merchant', 'เห็นเรือเหาะลำนั้นไหม คาราวานจากเกาะลอยฟ้ามาแล้ว!'], ['hero', 'โคมคริสตัลตอนกลางคืนสวยมากเลย'], ['merchant', 'กว่าจะมาถึงนครนี้ได้ ท่านเก็บทีละนิดมาตลอดเลยนะ']])
  if (rpg.landReady && lv < 5) add(1.3, ['farmer'], [['farmer', 'ได้ยินว่าเงินพอขยายเมืองแล้วนี่นา'], ['hero', 'ใช่ ไปดูได้ที่ Town › Buildings'], ['farmer', 'คิดให้ดีก่อนนะ GOLD หายาก ใช้แล้วต้องคุ้ม']])

  // ---------- greetings by the time of day ----------
  if (tod === 'morning') {
    add(1, ['farmer'], [['farmer', `อรุณสวัสดิ์ท่าน${me}! ตื่นเช้าแบบนี้ วันนี้ต้องดีแน่`], ['hero', 'อรุณสวัสดิ์ลุง วันนี้ทุ่งดูเขียวกว่าเมื่อวานนะ'], ['farmer', "เมื่อคืนสไลม์ย้ายเมล็ดอีกแล้ว ข้าจำใบหญ้าประจำบ้านมันได้ แต่ยังไม่รู้ว่าหนีเสียงอะไรกัน"]])
    add(1, ['merchant'], [['merchant', 'เช้านี้มีของใหม่มาลงแผงนะท่าน!'], ['hero', 'ขอดูก่อนนะ ยังไม่ซื้อ ฮ่า ๆ'], ['merchant', "ดูฟรี! ผ้านี่มาจากคาราวานทะเลทราย ปมตรงชายอย่าเพิ่งแกะ มันเป็นแผนที่บ่อน้ำ"]])
  } else if (tod === 'day') {
    add(1, ['merchant', 'farmer'], [['merchant', 'เที่ยงแล้ว ข้าวกล่องข้าขายดีเชียว'], ['farmer', 'ข้าห่อข้าวมาเอง ประหยัดไปอีกวัน'], ['merchant', 'ลุงนี่ทำข้าขาดทุนทุกวันเลย…'], ['hero', 'ผมเข้าข้างลุงนะ ห่อข้าวไปทำงานก็ดีเหมือนกัน']])
    add(1, ['farmer'], [['hero', 'ลุงไม่พักบ้างเหรอ แดดแรงนะ'], ['farmer', "พักสิ ข้าเพิ่งแขวนตะกร้าให้พ้นเป็ดโจรแล้ว บ่ายนี้จะไปดูระฆังในยุ้งอีกหน่อย"]])
  } else if (tod === 'evening') {
    add(1, ['merchant'], [['merchant', 'เย็นแล้ว ข้าจะเก็บแผงละ'], ['hero', 'วันนี้ขายดีไหม'], ['merchant', "พอได้ ๆ แต่เหรียญหายไปสอง ข้าสงสัยอีกาบนยุ้งกำลังจัดงานแต่งอีกแล้ว"]])
    add(1, ['farmer'], [['farmer', 'พระอาทิตย์ตกสวยนะคืนนี้'], ['hero', 'ใช่ ลุงกลับบ้านดี ๆ นะ'], ['farmer', 'ท่านก็เข้านอนให้ตรงเวลาล่ะ พรุ่งนี้จะได้สดชื่น']])
  } else {
    add(1, ['farmer'], [['hero', 'ดึกแล้ว ลุงยังไม่นอนอีกเหรอ'], ['farmer', 'เพิ่งตื่นมาดื่มน้ำ ท่านเองก็รีบนอนนะ'], ['hero', 'ครับ ขอปิดไฟอีกดวงก่อน']])
    if (S.guard) add(1, ['guard'], [['guard', 'เวรยามกลางคืน ทุกอย่างเรียบร้อยครับ'], ['hero', 'ขอบคุณที่เฝ้าเมืองนะ'], ['guard', 'หน้าที่ข้า! ท่านไปพักเถอะ']])
  }

  // ---------- the hunt by the time of day: night bonus, glowing monsters, full moon ----------
  {
    const by0 = (...ids) => ids.find((id) => S[id])
    const rare = NIGHT.rare, glowP = Math.round(NIGHT.glow * 100), moon = tod === 'night' && isFullMoon()
    const recentGlow = (f.recent || []).filter((l) => l.glow).slice(-1)[0], glowMon = recentGlow && MON_BY_ID[recentGlow.mon]
    if (tod === 'morning') {
      add(1, ['farmer'], [['farmer', 'ได้ยินไก่ขันไหมท่าน เช้าแล้ว ทีมล่ากลับมาพักกันหรือยัง'], ['hero', 'กลับมาแล้วครับ เมื่อคืนได้ของมาเพียบ'], ['farmer', 'งั้นกินข้าวเช้าก่อน แล้วค่อยไปทำงานจริงนะ']])
      const sp = by0('baker', 'merchant'); if (sp) add(1, [sp], [[sp, "ชิ้นที่เบี้ยวนั่นหยิบได้เลย เพิ่งออกจากเตา ฝากปิดประตูด้วยนะ เมื่อวานเป็ดตัวหนึ่งได้กลิ่น วันนี้มันพาเพื่อนมาแล้ว"], ['hero', 'กลิ่นหอมมาถึงหน้าบ้านเลย']])
    }
    if (tod === 'evening') {
      const sp = by0('guard', 'farmer'); if (sp) add(1, [sp], [[sp, `ฝูงกากลับรังแล้ว อีกไม่นานก็มืด`], ['hero', 'พอตกกลางคืน มอนสเตอร์จะแกร่งขึ้นใช่ไหม'], [sp, `ใช่ แต่ของหายากก็ดรอปง่ายขึ้น ×${rare} เลยนะ`]])
    }
    if (tod === 'night') {
      const sp = by0('guard', 'smith', 'farmer'); if (sp) add(2, [sp], [[sp, `คืนนี้มอนสเตอร์แกร่งขึ้น ${Math.round((NIGHT.monPow - 1) * 100)}% ระวังตัวด้วยนะ`], ['hero', 'ทีมล่าให้อยู่แล้ว ข้าไปนอนก่อนนะ'], [sp, 'ดีแล้ว พักผ่อนให้พอ พรุ่งนี้ค่อยดูของที่ได้']])
      const s2 = by0('bard', 'merchant', 'farmer'); if (s2) add(1, [s2], [[s2, `กลางคืนมีโอกาสเจอร่างเรืองแสงราว ${glowP}% บางตัวรับมานาจากผลึกจนแสงออกมาจากในตัว`], ['hero', 'ต้องระวังต่างจากร่างปกติยังไงบ้าง'], [s2, 'ตัวที่เคยหนีอาจหันมาไล่ อย่าเดินเข้าใกล้เพียงเพราะอยากเห็นแสงชัด ๆ']])
      if (moon) { const s3 = by0('fisher', 'farmer', 'guard'); if (s3) add(3, [s3], [[s3, 'คืนนี้พระจันทร์เต็มดวง! มอนสเตอร์เรืองแสงออกมาเยอะเป็นสองเท่า'], ['hero', 'ของแรร์ก็ดรอปง่ายขึ้นอีกใช่ไหม'], [s3, 'ใช่ ดูแสงได้แล้วไปพักเถอะ พรุ่งนี้ค่อยเปิดบันทึกของที่ทีมล่าได้']]) }
    }
    // collector cards and the Sunday card merchant
    const nCards = Object.keys(f.cards || {}).length, maxed = Object.values(f.cards || {}).filter((v) => v >= 10).length
    if (bkNow().getDay() === 0) { const sp = by0('merchant', 'banker', 'farmer'); if (sp) add(3, [sp], [[sp, 'วันอาทิตย์แล้ว! ข้าเอาการ์ดมอนสเตอร์มาขาย 5 ใบ ไปดูที่ตลาดนัดในเมืองนะ'], ['hero', 'มีใบหายาก ๆ ไหม'], [sp, 'บางสัปดาห์ก็มีบอส หรือแม้แต่ใบเรืองแสงนะ ลุ้นเอา']]) }
    else { const sp = by0('merchant', 'farmer'); if (sp) add(1, [sp], [['hero', 'พ่อค้าการ์ดมาวันไหนนะ'], [sp, 'ทุกวันอาทิตย์ มาทีละ 5 ใบ เก็บ FIAT ไว้ให้พอนะ']]) }
    if (nCards > 0) { const sp = by0('bard', 'apprentice', 'farmer'); if (sp) add(2, [sp], [[sp, `สมุดการ์ดของท่านมี ${nCards} ใบแล้วนะ!`], ['hero', "รอยจากมอนสเตอร์ติดอยู่ในแผ่นผลึกเหมือนภาพเลย ปิ่นบอกว่าจะช่วยเรียงตามถิ่น"], [sp, 'ใส่ใบซ้ำทับ ความสามารถก็แรงขึ้นเรื่อย ๆ']]) }
    else { const sp = by0('bard', 'farmer'); if (sp) add(1, [sp], [[sp, "ผลึกจากมอนสเตอร์บางตัวเก็บภาพไว้เป็นการ์ด กิลด์ใส่กรอบให้สะสม หายากพอ ๆ กับเศษทองเลย"], ['hero', 'ถ้าได้มาจะเอาใส่สมุดสะสมไว้']]) }
    // milestone cards (cards.js CARD_PITY): 200 wins (elite 100, boss 50) of one monster give its card once
    { const nP = Object.keys(f.cardPity || {}).length + Object.keys(f.glowPity || {}).length
      if (nP > 0) { const sp = by0('apprentice', 'bard', 'guard'); if (sp) add(2, [sp], [[sp, `ได้ยินว่าท่านรับการ์ดหลักชัยไปแล้ว ${nP} ใบ ล่าตัวเดิมจนครบก็ได้แน่นอนจริง ๆ ด้วย`], ['hero', 'ใช่ แต่จะขึ้นขั้นสิบยังต้องพึ่งดวงจากดรอปอยู่ดี'], [sp, 'ค่อย ๆ ล่าไปทุกวัน เดี๋ยวสมุดก็เต็มเอง']]) }
      else { const sp = by0('guard', 'farmer'); if (sp) add(1, [sp], [[sp, 'กิลด์ประกาศแล้วนะ ใครล่ามอนตัวเดิมครบ 200 ตัว หัวหน้า 100 บอส 50 จะได้การ์ดของมันแน่นอนหนึ่งใบ'], ['hero', 'ร่างเรืองแสงก็นับแยกด้วยใช่ไหม'], [sp, 'ใช่ ครบเท่ากันก็ได้การ์ดเรืองแสง']]) } }
    if (maxed > 0) { const sp = by0('banker', 'merchant'); if (sp) add(2, [sp], [[sp, 'การ์ดที่เต็มสิบขั้นแล้ว ใบซ้ำเอามาขายให้ข้าได้นะ'], ['hero', 'ดีเลย จะได้เก็บ FIAT ไว้ซื้อใบใหม่']]) }
    // NPC wages: paid when the town income is collected; skipped (never a penalty) when FIAT runs short
    { const hired = (rpg.town?.npcs || []).filter((id) => S[id]); if (hired.length) { const sp = hired[0]; add(1, [sp], [[sp, 'ขอบคุณค่าจ้างนะ ข้าเอาส่วนหนึ่งไปซ่อมของที่บ้านแล้ว'], ['hero', 'ถ้าเดือนไหนเงินตึง ค้างไว้ก่อนได้ไหม'], [sp, 'ได้สิ ข้าก็ยังทำงานให้เหมือนเดิม ไม่ต้องห่วง']]) } }
    // new town decorations
    const dec = rpg.town?.decor || []
    if (dec.includes('dc_koi')) { const sp = by0('fisher', 'farmer'); if (sp) add(2, [sp], [[sp, 'ปลาคาร์ปในบ่อตัวโตขึ้นทุกวันเลยนะ'], ['hero', "ชาวประมงบอกว่าตัวลายแดงจำเวลาให้อาหารได้ แต่ตัวทองจำได้ทุกเวลา"]]) }
    if (dec.includes('dc_gymbar')) { const sp = by0('guard', 'smith'); if (sp) add(2, [sp], [[sp, 'บาร์ออกกำลังกายที่ท่านตั้งไว้ ข้าใช้ทุกเช้าเลย'], ['hero', 'ดีเลย ข้าก็จะไปโหนด้วย']]) }
    if (dec.includes('dc_bookstall')) { const sp = by0('apprentice', 'bard'); if (sp) add(2, [sp], [[sp, 'ซุ้มหนังสือหน้าบ้านมีเล่มใหม่มาอีกแล้ว'], ['hero', 'อ่านวันละนิด สะสมไปเรื่อย ๆ']]) }
    if (dec.includes('dc_piggy')) { const sp = by0('banker', 'merchant'); if (sp) add(2, [sp], [[sp, 'รูปปั้นกระปุกออมสินกลางเมือง เตือนใจทุกคนให้เก็บเงินเลยนะ'], ['hero', 'ตั้งใจไว้แบบนั้นแหละ']]) }
    if (dec.length >= 12) { const sp = by0('bard', 'farmer'); if (sp) add(1, [sp], [[sp, `เมืองเราสวยขึ้นมาก มีของแต่งตั้ง ${dec.length} ชิ้นแล้ว`], ['hero', 'ทุกคนช่วยกันดูแลนะ']]) }
    if (glowMon) { const sp = by0('merchant', 'banker', 'farmer'); if (sp) add(3, [sp], [[sp, `ได้ยินว่าท่านล่า${glowMon.name}ตัวเรืองแสงได้ด้วย!`], ['hero', 'เห็นแสงจากตัวมันก่อน แล้วมันก็เข้ามาไล่เร็วกว่าที่คิด'], [sp, `${glowMon.trophy}จากตัวเรืองแสง เอามาขายข้าได้เลยนะ`]]) }
  }

  // ---------- your real day ----------
  if (tr.exercise) {
    add(3, ['farmer'], [['farmer', 'เห็นท่านออกกำลังกายมาแล้ววันนี้ ตัวดูกระชับขึ้นนะ'], ['hero', 'เหนื่อยแต่สดชื่นดีลุง'], ['farmer', 'ร่างกายคือทุ่งนาผืนแรก ดูแลดีก็ออกรวงงาม']])
    if (S.smith) add(3, ['smith'], [['smith', 'ฮ่า! วันนี้ท่านซ้อมมาอีกแล้วสินะ'], ['hero', 'นิดหน่อยครับ วิดพื้นกับสควอต'], ['smith', 'ข้าก็ฝึกมือจากค้อนทีละวันเหมือนกัน นั่งพักก่อนสิ เดี๋ยวให้ดูงานที่เพิ่งซ่อม']])
  }
  if (tr.read) {
    const book = h?.reading?.[0]?.title
    add(3, S.apprentice ? ['apprentice'] : ['farmer'], [[S.apprentice ? 'apprentice' : 'farmer', `วันนี้อ่าน${book ? ` “${book}”` : 'หนังสือ'}ไปถึงไหนแล้ว`], ['hero', 'ได้อีกหลายหน้าเลย สนุกกว่าที่คิด'], [S.apprentice ? 'apprentice' : 'farmer', 'อ่านจบแล้วเล่าให้ฟังบ้างนะ!']])
  }
  if (tr.meditate) add(3, ['merchant'], [['merchant', 'ท่านดูใจเย็นผิดปกตินะวันนี้'], ['hero', 'นั่งสมาธิมาครับ หัวโล่งดี'], ['merchant', 'งั้นนั่งคุยก่อน ข้าเกือบรีบรับของจากคาราวานเมื่อเช้าเหมือนกัน โชคดีได้เปิดสมุดดูก่อน']])
  if (tr.vocab) add(3, S.banker ? ['banker'] : ['farmer'], [[S.banker ? 'banker' : 'farmer', 'ได้ยินว่าวันนี้ท่านเรียนภาษามา'], ['hero', 'ใช่ จำได้เพิ่มอีกหลายคำ'], [S.banker ? 'banker' : 'farmer', `รวมแล้ว ${fmt(h?.learnt || 0)} คำ คำใหม่ทำให้ฟังเรื่องจากคนต่างเมืองรู้เรื่องขึ้นอีกหน่อย`]])
  if (tr.nocarb) {
    if (S.baker) add(3, ['baker'], [['baker', 'วันนี้ท่านไม่แตะขนมปังข้าอีกแล้ว!'], ['hero', 'ขอโทษนะ ช่วงนี้งดแป้งอยู่'], ['baker', 'ไม่เป็นไร ข้าลองอบผักย่างแล้ว คนซื้อเยอะกว่าเดิมอีก']])
    else add(3, ['merchant'], [['merchant', 'ขนมปังร้อน ๆ ไหมท่าน'], ['hero', 'วันนี้ขอผ่าน งดแป้งอยู่'], ['merchant', 'วินัยดีจริง งั้นผักสดล่ะ ข้ามีมาด้วย']])
  }
  if (tr.nospend) add(3, ['merchant', 'farmer'], [['merchant', `ท่าน${me}เดินผ่านแผงข้าไปเฉย ๆ อีกแล้ว`], ['farmer', 'ก็วันนี้เขาไม่ใช้เงินเลยน่ะสิ'], ['hero', 'ขอเก็บไว้ก่อนนะ วันหลังจะแวะ'], ['merchant', 'แวะมาทักเฉย ๆ ก็ได้ ข้ายังมีเรื่องจากคาราวานจะเล่า']])
  if (tr.paid) add(3, S.guard ? ['guard'] : ['farmer'], [[S.guard ? 'guard' : 'farmer', S.guard ? 'วันนี้ท่านฟันบอสหนี้ไปอีกแผล ข้าเห็นจากบนกำแพง!' : 'ได้ข่าวว่าวันนี้ท่านจ่ายหนี้ไปอีกก้อน!'], ['hero', 'ค่อย ๆ ลดลงทีละก้อน'], [S.guard ? 'guard' : 'farmer', 'ทีละก้อนนี่แหละ เดี๋ยวก็หมด']])
  if (tr.saved) {
    add(3, S.fisher ? ['fisher'] : ['farmer'], [[S.fisher ? 'fisher' : 'farmer', S.fisher ? 'วันนี้ท่านโยนเหยื่อลงบ่อออมอีกแล้วนะ' : 'วันนี้ท่านเก็บเงินเข้าออมอีกแล้วนะ'], ['hero', 'ทีละนิดก็ยังดี'], [S.fisher ? 'fisher' : 'farmer', S.fisher ? 'ปลาใหญ่มาทีหลังเสมอ ใจเย็นไว้' : 'เหมือนปลูกข้าว หว่านทีละกำ เดี๋ยวก็เต็มนา']])
    if (S.mage) add(3, ['mage'], [['mage', 'เงินเข้าคลังลงทุนแล้ว พลังเวทข้าเพิ่มขึ้นเลย!'], ['hero', 'ใช้ให้คุ้มนะไพร์'], ['mage', "ข้าศึกษาผลึกส่งข่าวอยู่ เคยเร่งเวทจนรองเท้าไหม้มาแล้ว คราวนี้จะอ่านรอยต่อก่อนลอง"]])
  }
  if (tr.form === 'tired') add(3, ['farmer'], [['farmer', 'ท่านดูง่วง ๆ นะวันนี้'], ['hero', 'เมื่อคืนนอนน้อยไปหน่อย'], ['farmer', 'คืนนี้เข้านอนเร็วนะ ร่างกายต้องการพัก']])
  if (tr.form === 'sharp') add(2, ['merchant'], [['merchant', 'โอ้ ท่านดูสดชื่นเป็นพิเศษ'], ['hero', 'นอนครบแปดชั่วโมงเลย'], ['merchant', 'หน้าตาสดใสแบบนี้ ต่อราคาข้าได้อีกแน่ ๆ']])
  if ((rpg.streak || 0) >= 7) add(2, ['farmer', 'merchant'], [['farmer', `ท่านจดบัญชีติดกันมา ${rpg.streak} วันแล้วนะ`], ['merchant', 'จริงเหรอ ข้าจดได้สามวันก็ลืมแล้ว'], ['hero', 'จดก่อนนอนทุกคืน เดี๋ยวก็ชินเอง']])

  // ---------- the hunt, raids and the party ----------
  const rec = (f.recent || []).slice(-10), wins = rec.filter((l) => l.win)
  const best = wins.map((l) => MON_BY_ID[l.mon]).filter(Boolean).sort((a, b) => ({ boss: 3, elite: 2, normal: 1 }[b.kind] - { boss: 3, elite: 2, normal: 1 }[a.kind]))[0]
  if (best) {
    const map = MAP_BY_ID[best.map]
    add(2, ['merchant'], [['merchant', `ได้ข่าวว่าทีมท่านปราบ${best.name}ที่${map?.name || 'นอกเมือง'}มา`], ['hero', 'ใช่ ได้ของมาขายด้วยนะ'], ['merchant', 'เอามาเลย ข้ารับซื้อ ราคามิตรภาพ!']])
    if (S.ranger) add(2, ['ranger'], [['ranger', `${best.name}ตัวนั้นวิ่งเร็วมาก แต่ลูกธนูข้าเร็วกว่า`], ['hero', 'ยิงแม่นจริง ๆ ฟิน'], ['ranger', "ข้าโตแถวชายป่า เคยตามจิ้งจอกไฟจนไปโผล่หน้าเหมือง ตั้งแต่นั้นจึงจำทั้งรอยเท้ากับหลักทาง"]])
  }
  { const lr = liveRaid(f), hand = (f.raids || []).filter((r) => r.hand).at(-1), g = S.guard ? 'guard' : 'farmer'
    if (lr) add(4, [g], [[g, 'มอนยังป่วนอยู่ท้ายถนน ท่านจะลงไปกันเองไหม'], ['hero', 'ได้ เดี๋ยวจัดการให้ ตีระฆังไว้นะ'], [g, 'ถ้าไม่ว่างก็ไม่เป็นไร ข้ายันไว้ได้']])
    if (hand && Date.now() - new Date(hand.at).getTime() < 26 * 3600e3) add(3, [g], [[g, `ข้าเห็นท่านฟันซ้ายทีขวาทีจนมอนหนีหมด ได้เกรด ${hand.hand} เลยนะ`], ['hero', 'ฟันตอนมันง้างนี่แหละ ได้ผลที่สุด'], [g, 'ข้าจะจำไปฝึก แต่ขอโล่ก่อนนะ']]) }
  const raid = (f.raids || []).filter((r) => Date.now() - new Date(r.at).getTime() < 26 * 3600e3).slice(-1)[0]
  if (raid) {
    const who = S.guard ? 'guard' : 'farmer'
    add(3, [who], raid.won === raid.mons.length
      ? [[who, `เมื่อ${bkNow(raid.at).getHours() < 12 ? 'เช้า' : 'บ่าย'}มีมอนสเตอร์ ${raid.mons.length} ตัวบุกเข้าเมือง!`], ['hero', 'แล้วเป็นยังไงบ้าง'], [who, 'ไล่กลับไปหมดเลย ไม่มีใครบาดเจ็บ']]
      : [[who, `มอนสเตอร์บุกมา ${raid.mons.length} ตัว เราไล่ได้ ${raid.won} ตัว`], ['hero', 'ไม่เป็นไร คราวหน้าเราจะแข็งแรงกว่านี้'], [who, 'ข้าจะฝึกเพิ่ม! ท่านก็ทำวินัยต่อนะ ทีมจะได้เก่งขึ้น']])
  }
  if (f.away) add(3, ['farmer'], [['farmer', 'ตอนท่านไม่อยู่ ทีมออกล่าไม่หยุดเลยนะ'], ['hero', `จริงเหรอ ได้กี่ตัว`], ['farmer', `${f.away.wins} ตัว! ของเต็มกระเป๋าเลย`]])
  if (S.healer && S.mage) add(1, ['healer', 'mage'], [['mage', 'ลูน่า ทำไมเจ้าถึงชอบนั่งเงียบหลังกลับจากล่า'], ['healer', "ที่ค่ายภูเขาข้าต้องฟังทั้งคนเจ็บกับสัญญาณพายุ พอกลับเมืองก็ขอพักหูบ้าง ท่าน" + me + 'ก็ควรมีเวลาวางเรื่องในหัวเหมือนกันนะ'], ['hero', 'งั้นข้าขอนั่งเงียบข้าง ๆ สักพักแล้วกัน']])
  if (S.ranger && S.healer) add(1, ['ranger', 'healer'], [['ranger', 'วันนี้ข้าเห็นใบเสร็จร้านกาแฟปลิวมาสามใบ'], ['healer', 'กาแฟอร่อยก็จริง แต่เดือนนี้งบเหลือเท่าไหร่นะ'], ['hero', 'ยังอยู่ในงบ! สบายใจได้']])
  const sh = (f.shadowWorn || []).map((id) => SHADOW_BY_ID[id]).filter(Boolean)[0]
  if (sh) add(2, ['merchant'], [['merchant', `ข้าเห็นเงาของ${sh.name}เดินตามท่านอยู่ น่ากลัวชะมัด`], ['hero', "ไม่ต้องกลัว เป็นเงาบันทึกวิชาของผู้เดินทางที่กิลด์รักษาไว้ มาช่วยฝั่งเรา"], ['merchant', "ถ้างั้นข้าต้องถามเรื่องบ้านเกิดเขา ข้ายังมีแผนที่คาราวานอีกหลายหน้าว่างอยู่"]])
  const enhTop = Math.max(0, ...Object.values(f.enh || {}))
  if (enhTop >= 3 && S.smith) add(2, ['smith'], [['smith', `อุปกรณ์ +${enhTop} ของท่านส่องประกายแบบนี้ ใครตีให้เนี่ย`], ['hero', 'คริสตัลเวทจากการล่าน่ะ'], ['smith', 'ฝีมือเจ้าดีนี่ แต่ระวังนะ เกิน +5 ถ้าพลาดจะลดขั้น']])

  // ---------- festivals, weather and the market ----------
  if (w.event) {
    add(2, ['farmer', 'merchant'], [['farmer', `${w.event.name}มาถึงแล้ว เมืองครึกครื้นจัง`], ['merchant', 'ข้าขายของเทศกาลได้เยอะเลย!'], ['hero', 'สนุกได้ แต่ขอตามงบนะ'], ['farmer', 'นั่นแหละ มีทั้งความสนุกกับวันพรุ่งนี้ให้กลับมาดูแล']])
    if (S.visitor) add(3, ['visitor'], [['visitor', pick(visitorFor(w).lines, day)], ['hero', 'ยินดีต้อนรับสู่เมืองของเรา!'], ['visitor', 'เมืองน่าอยู่จริง ๆ ปีหน้าข้าจะมาอีก']])
    if (w.event.id === 'loy') add(3, ['farmer'], [['farmer', 'คืนนี้ไปลอยกระทงด้วยกันไหม'], ['hero', 'ไปสิ อยากนั่งดูแสงริมท่ากับทุกคนด้วย'], ['farmer', 'ข้าขอลอยหนี้ไปด้วยได้ไหมนะ ฮ่า ๆ'], ['hero', 'หนี้ลอยไม่ได้ลุง ต้องจ่ายเอา!']])
  }
  if (w.weather === 'rain' || w.weather === 'storm') add(2, ['farmer', 'merchant'], [['merchant', 'ฝนตกแบบนี้ ไม่มีคนเดินตลาดเลย'], ['farmer', 'ดีสำหรับนาข้า ดีสำหรับกระเป๋าท่านด้วย'], ['hero', 'อยู่บ้านอ่านหนังสือดีกว่า']])
  if (w.weather === 'sun') add(1, ['farmer'], [['farmer', 'แดดดีแบบนี้ ตากผ้าแห้งไวเชียว'], ['hero', 'ผมว่าจะออกไปเดินเล่นซักหน่อย'], ['farmer', 'เดินดี ไม่เสียเงินแถมได้สุขภาพ']])
  if (w.holiday) add(2, ['merchant'], [['merchant', 'วันหยุดแบบนี้ ห้างลดราคาทั่วเมือง'], ['hero', 'ผมจะพักผ่อนที่บ้านดีกว่า'], ['merchant', 'ท่านนี่ภูมิคุ้มกันโปรโมชั่นสูงจริง ๆ']])
  const cyc = useStore.getState().ui.btcCycle
  if (cyc?.zone === 'bottom' && S.mage) add(2, ['mage', 'merchant'], [['merchant', 'บิตคอยน์ลดราคาแล้ว! ซื้อเลยไหม'], ['mage', 'ใจเย็น ทยอยซื้อตามแผนดีกว่า'], ['hero', 'เห็นด้วยกับไพร์ ไม่ทุ่มหมดหน้าตัก']])
  if (cyc?.zone === 'top') add(2, ['merchant'], [['merchant', 'ตลาดร้อนมาก ใคร ๆ ก็พูดถึงแต่บิตคอยน์'], ['hero', 'ตอนคนตื่นเต้นที่สุด คือตอนที่ต้องระวังที่สุด'], ['merchant', 'คำพูดนี้ข้าขอจดไว้!']])

  // ---------- every other part of the game and your money ----------
  const by = (...ids) => ids.find((id) => S[id]) // first speaker who lives in town
  const f2 = rpg.farm || {}, bag = f2.bag || {}, v = rpg.vault || {}, sum = v.summary || {}
  const cur = rpg.chronicle?.cur, prevS = rpg.chronicle?.prevSame
  // level, skills, chests and quests
  if ((rpg.skillPts || 0) > 0) add(2, [by('banker', 'merchant')], [[by('banker', 'merchant'), `ท่านมีแต้มสกิลค้างอยู่ ${rpg.skillPts} แต้มนะ`], ['hero', 'ลืมไปเลย เดี๋ยวไปลงที่ปาร์ตี้ แท็บสกิล'], [by('banker', 'merchant'), 'เลือกตอนที่รู้ว่าทีมต้องการอะไรก็ได้ ช่างเองยังดูชิ้นงานก่อนยกค้อนเลย']])
  { // party stance (combatStats.js)
    const st = rpg.farm?.stance
    if (st === 'guard') add(2, [by('guard', 'smith')], [[by('guard', 'smith'), 'เห็นทีมท่านตั้งรับแน่นหนาดี ชนะง่ายขึ้นแต่ของที่เก็บได้จะน้อยลงหน่อยนะ'], ['hero', 'ไว้ใช้ตอนเจอบอสที่ตีแรง ๆ น่ะ']])
    if (st === 'burst') add(2, [by('smith', 'guard')], [[by('smith', 'guard'), 'บุกหนักแบบนี้ระวังมานาหมดเร็วนะ สกิลจะออกน้อยลง'], ['hero', 'รู้แล้ว รีบปิดเกมพวกที่ฟื้นตัวได้ก่อน']])
    if (st === 'conserve') add(2, [by('merchant', 'banker')], [[by('merchant', 'banker'), 'ถนอมแรงไว้ก็ดี มานาเหลือให้สกิลมากขึ้น'], ['hero', 'ใช่ อดทนกับพวกเกราะหนาไปทีละนิด']])
  }
  { // combat stat points not yet spent (combatStats.js): the hero talks it over with whoever is in town
    const left = (rpg.party || []).filter((p) => p.joined || p.id === 'knight').reduce((t, p) => t + Math.max(0, ptsOf(p.lv || 1) - STATS.reduce((u, k) => u + Math.min(PT_MAX, rpg.farm?.statPts?.[p.id]?.[k] || 0), 0)), 0)
    if (left > 0) add(2, [by('guard', 'merchant')], [[by('guard', 'merchant'), `ทีมท่านยังมีแต้มค่าสถานะต่อสู้ไม่ได้ลง ${left} แต้มนะ`], ['hero', 'อ๋อ ไว้ดูก่อนว่าแผนที่ข้างหน้ามอนแบบไหนเยอะ'], [by('guard', 'merchant'), 'ดีแล้ว เจอพวกเกราะหนาก็ลงปัญญา เจอพวกเกราะบางก็ลงพลังกาย']])
  }
  { // hearts of the villagers, the dens, the evening feast, a land that has just opened (27 Dec 2026)
    const ID = { npc_farmer: 'farmer', npc_smith: 'smith', npc_guild: 'guild', npc_alchemist: 'alchemist', npc_shopgirl: 'tailor', npc_teacher: 'teacher' }, H = (rpg.hearts || []).filter((x) => S[ID[x.npc]]), rdy = H.find((x) => x.ready), pal = H.filter((x) => x.n >= 3).sort((a, b) => b.pts - a.pts)[0], day0 = todayBkk(), open = rpg.openLands || ['meadow'], den = nextDen(f, open), ow = ownerOf(den), o = ID[ow]
    if (rdy) add(5, [ID[rdy.npc]], [[ID[rdy.npc], 'ข้ามีของจะให้เจ้า ขอบคุณที่ช่วยกันมาตลอดนะ'], ['hero', 'จริงเหรอ! ไปรับได้ที่ไหน'], [ID[rdy.npc], 'ที่กระดานเควสต์ กดรูปข้าได้เลย']])
    else if (pal) add(1.6, [ID[pal.npc]], [[ID[pal.npc], `พักนี้เจ้าช่วยข้าบ่อยจัง ดีใจที่มีเพื่อนอย่างเจ้า`], ['hero', 'เรื่องเล็กน้อย มีอะไรก็บอกได้'], [ID[pal.npc], 'งั้นวันนี้แวะมากินขนมด้วยกันนะ']])
    if (S[o] && heartOpen(f, day0)) add(1.8, [o], [[o, `มอนแอบขนหีบของข้าไปไว้ในรังที่${MAP_BY_ID[den]?.name || 'ทุ่งหญ้า'}อีกแล้ว`], ['hero', 'คืนนี้ข้าจะย่องเข้าไปเอาคืนให้'], [o, 'ระวังนะ อย่าให้พวกมันเห็น ซ่อนใต้ตะกร้าก็ได้ ฮ่า ๆ']])
    if (heistOf(f).day === day0) add(2, [by('farmer')], [['farmer', 'ได้ข่าวว่าเมื่อกี้เจ้าย่องเข้ารังมอนมา ไม่มีใครเห็นเลยเหรอ'], ['hero', 'ซ่อนใต้ตะกร้าอยู่ตั้งนาน ขาชาไปหมด'], ['farmer', 'ฮ่า ๆ งั้นตะกร้าใบนั้นข้ายกให้เลย']])
    if (feastOpen()) { const n = deedsOf(rpg, day0).length; if (n) add(f.feastSeen === day0 ? 1.2 : 3, [by('farmer')], f.feastSeen === day0 ? [['farmer', 'งานเลี้ยงเย็นนี้สนุกมากเลยนะ อิ่มจนลุกไม่ขึ้น'], ['hero', 'พรุ่งนี้มากินด้วยกันอีก']] : [['farmer', `ตั้งโต๊ะเสร็จแล้ว วันนี้มีเรื่องให้ฉลองตั้ง ${n} เรื่อง`], ['hero', 'กำลังไป เก็บที่ไว้ให้ข้าด้วย']]) }
  }
  { // Economy V2 town services (services.js): training, expedition back, celebration
    const tr = trainActive(rpg.farm || {})
    if (tr) add(2, [by('guard', 'smith')], [[by('guard', 'smith'), `เห็นทีมท่านเข้าโรงฝึก${TRAIN[tr.stat].name}อยู่ ฝึกถึง ${shortDate(tr.until)} ใช่ไหม`], ['hero', 'ใช่ ลองดูว่าช่วยกับแผนที่ข้างหน้าได้แค่ไหน'], [by('guard', 'smith'), 'ฝึกทีละวิชาก็พอ เลือกให้ตรงกับมอนที่เจอบ่อย']])
    if (rpg.farm?.expedition && expeditionReady(rpg.farm)) add(3, [by('farmer', 'merchant')], [[by('farmer', 'merchant'), 'คณะสำรวจกลับมาแล้ว ของรออยู่ที่บริการเมืองนะ'], ['hero', 'ดีเลย ได้ของที่ขาดพอดี']])
    { const e = rpg.farm?.expedition, k = by('merchant', 'farmer', 'bard'), n = unread(e).length, last = mail(e).filter((m) => m.ans != null).at(-1), kp = KEEP_BY_ID[keepsOn(rpg.town?.town)[0]]
      if (n) add(4, [k], [[k, `จดหมายจากคณะสำรวจมาถึงแล้ว ${n} ฉบับ เขาถามท่านว่าจะเอายังไงดี`], ['hero', 'เดี๋ยวไปอ่านที่บริการเมือง'], [k, 'ไม่ต้องรีบ เขาบอกว่าตอบแบบไหนก็ได้']])
      if (last) add(2, [k], [[k, `ท่านตอบคณะสำรวจไปว่า “${last.letter.opts[last.ans].th}” ใช่ไหม`], ['hero', `ใช่ ข้าชอบทางที่${WAYS[last.letter.opts[last.ans].way].th}`], [k, last.letter.opts[last.ans].re]])
      if (kp) add(2, [k], [[k, `${kp.name}ที่ตั้งบนถนนนั่นสวยดีนะ`], ['hero', kp.giver ? `${QUEST_GIVERS[kp.giver]}ให้มา` : 'คณะสำรวจเอากลับมาฝาก'], [k, kp.d]]) }
    if (rpg.farm?.expedition && !expeditionReady(rpg.farm)) add(1, [by('farmer')], [['farmer', 'คณะสำรวจยังเดินทางอยู่ เดี๋ยวกลับมาจะบอกนะ'], ['hero', 'ขอบใจ ไม่ต้องรีบก็ได้']])
    const ready5 = Object.entries(rpg.farm?.skills || {}).filter(([, r]) => r >= 5).map(([id]) => id).filter((id) => !rpg.farm?.mastery?.[id])
    if (ready5.length && (rpg.skillPts || 0) >= 5) add(2, [by('merchant', 'guard')], [[by('merchant', 'guard'), 'สกิลที่อัปถึงขั้นสุดแล้วยังเรียนต่อเป็นสกิลขั้นสูง (Mastery) ได้นะ ได้ใช้แต้มที่เหลือด้วย'], ['hero', 'จริงเหรอ ไว้ไปดูที่หน้าสกิล'], [by('merchant', 'guard'), 'มีสองสาย เลือกใช้ทีละสาย สลับได้ไม่เสียอะไร']])
    if ((rpg.freePts || 0) >= 25 && (rpg.level || 0) >= 20 && !Object.keys(rpg.farm?.academy?.learnt || {}).length) add(1, [by('banker', 'merchant')], [[by('banker', 'merchant'), 'ที่ Academy เปิดสอนวิชาขั้นสูงแล้ว แต้มอิสระของท่านพอเรียนสักวิชาแล้วนะ'], ['hero', 'ขอดูก่อนว่าวิชาไหนเข้ากับแผนที่ที่ไป']])
    // step 3b (drill.js): runes, shadow training, pet training
    const f3 = rpg.farm || {}, wornU = new Set(Object.values(f3.eq?.worn || {}).flatMap((x) => Object.values(x || {})))
    const runeFree = (f3.eq?.bag || []).find((it) => wornU.has(it.u) && runeNext(it))
    if (runeFree && (f3.eq?.shards || 0) >= runeNext(runeFree).shards) add(2, [by('smith')], [['smith', 'อุปกรณ์ชั้นดีที่ท่านใส่อยู่ยังมีช่องรูนว่าง ถ้าเศษพอ ข้าสลักให้ได้นะ'], ['hero', 'ขอคิดก่อนว่าจะสลักพลังหรือดวงดรอปดี'], ['smith', 'เลือกตามแผนที่ที่ไปบ่อยก็ได้ เปลี่ยนทีหลังได้อยู่แล้ว']])
    const shReady = (f3.shadowWorn || []).find((id) => { const nx = shadowNext(f3, id); return nx && nx.have >= nx.fights && (f3.shadows || {})[id] })
    if (shReady) add(2, [by('guard', 'smith')], [[by('guard', 'smith'), 'ทหารเงาของท่านรบมามากพอจะฝึกขั้นต่อไปแล้ว ไปดูที่ Party › Shadows ได้เลย'], ['hero', 'ขอบใจที่บอก จะดูว่าตัวไหนคุ้มที่สุด']])
    if (petTier(f3, rpg.petId) >= 2) add(1, [by('farmer')], [['farmer', 'สัตว์เลี้ยงของท่านว่องไวขึ้นเยอะเลย ฝึกมาดีจริง ๆ'], ['hero', 'มันขยันกว่าข้าอีก']])
    // step 4 (legacy.js): town projects, GOLD collectibles, legacy research
    const tw = rpg.town?.town || {}
    if (tw.projects?.cathedral) add(1, [by('bard', 'farmer')], [[by('bard', 'farmer'), 'แสงจากมหาวิหารแห่งผลึกสวยมากตอนเย็น คนในเมืองชอบไปนั่งดูกัน'], ['hero', 'ข้าก็ชอบ มันเตือนว่าเราสร้างมาไกลแค่ไหน']])
    else if (tw.projects?.archive) add(1, [by('banker', 'merchant')], [[by('banker', 'merchant'), 'หอจดหมายเหตุจดทุกการต่อสู้ของท่านไว้แล้ว อยากรู้สถิติไปดูได้ที่อาคารเลย'], ['hero', 'ขอบใจ จะไปดูว่าล่าอะไรบ่อยที่สุด']])
    const leg = legacyInfo(legacyTotal(rpg.farm || {}))
    if (leg.got.length) add(1, [by('banker', 'merchant')], [[by('banker', 'merchant'), `ได้ยินว่าท่านได้${leg.got[leg.got.length - 1].reward}จากงานวิจัยมรดกแล้ว ยินดีด้วยนะ`], ['hero', 'ค่อย ๆ สะสมไปทีละสัปดาห์น่ะ']])
    if (Object.keys(rpg.goldCollect || {}).length >= 4) add(1, [by('merchant')], [['merchant', 'ของสะสมทองคำของท่านมากขึ้นทุกที ทั้งเมืองพูดถึงกันเลย'], ['hero', 'เก็บเป็นที่ระลึกน่ะ ไม่ได้ใช้สู้หรอก']])
    // weekly features (weekly.js)
    if (!rpg.town?.policy) add(2, [by('banker', 'guard')], [[by('banker', 'guard'), 'สัปดาห์นี้ท่านยังไม่ได้ประกาศนโยบายเมืองเลยนะ จะเน้นค้าขาย งานรื่นเริง เวรยาม หรือทุนการศึกษาดี'], ['hero', 'ขอดูก่อนว่าสัปดาห์นี้เมืองต้องการอะไรที่สุด']])
    const rqReady = (rpg.weekly?.requests || []).find((r) => !rpg.farm?.requests?.[r.id] && (rpg.farm?.bag?.[r.k] || 0) >= r.qty)
    if (rqReady) add(2, [by('merchant')], [['merchant', 'ของที่ข้าขอไว้ ท่านมีครบแล้วนี่ ส่งมาได้เลย ข้าให้ราคาดีกว่าร้านนะ'], ['hero', 'ได้เลย เดี๋ยวไปที่ตลาด']])
    if (rpg.weekly?.route) add(1, [by('farmer', 'merchant')], [[by('farmer', 'merchant'), `คาราวานเล่าว่าสัปดาห์นี้เส้นทาง${routeName(rpg.weekly.week)}ลมส่งดี ใครไปล่าที่นั่นได้ประสบการณ์มากเป็นพิเศษ`], ['hero', 'น่าสนใจ ขอบใจที่บอก']])
    // map unlocks by level and the shadow rebalance (8 Dec 2026)
    const lvNow = rpg.level || 1, nextMap = MAPS.find((m) => m.unlock.level > lvNow)
    if (nextMap) add(1, [by('guard', 'farmer')], [[by('guard', 'farmer'), `ทางไป${nextMap.name}จะเปิดเมื่อปาร์ตี้ถึงเลเวล ${nextMap.unlock.level} นะ ไม่ต้องรอให้รวยก่อน`], ['hero', 'ดีเลย ค่อย ๆ สะสมวินัยไป เดี๋ยวก็ถึง']])
    if (Object.keys(rpg.farm?.shadows || {}).length) add(1, [by('smith', 'guard')], [[by('smith', 'guard'), 'ได้ยินว่าทหารเงาสายพลังแข็งแรงขึ้นแล้ว พลังของพวกเขาไม่ถูกเพดานบีบเหมือนก่อน'], ['hero', 'งั้นต้องเลือกว่าจะส่งตัวไหนออกรบ ระหว่างสายพลังกับสายกันแพ้']])
    // multi-day campaigns, fishing, merchant skill (campaigns.js / fishing.js / merchant.js, 8 Dec 2026)
    const cmp = rpg.farm?.camps || {}, todayC = todayBkk()
    const openToday = Object.entries(cmp).filter(([, r]) => { const d = campDay(r, todayC); return d.open })
    if (openToday.length) { const [k] = openToday[0]; const sp = by(k === 'siege' ? 'guard' : k === 'craft' ? 'smith' : k === 'tourney' ? 'guard' : 'farmer', 'merchant'); if (sp) add(3, [sp], [[sp, k === 'siege' ? 'คลื่นมอนสเตอร์ของวันนี้มาถึงชานเมืองแล้ว ช่วยจัดแนวป้องกันที' : k === 'craft' ? 'วัสดุของวันนี้มาส่งแล้ว มาดูเกรดก่อนตัดสินใจนะ' : k === 'tourney' ? 'แมตช์ของวันนี้ใกล้เริ่มแล้ว คู่แข่งรออยู่ที่ลาน' : k === 'boss' ? 'บอสประจำเดือนยังรออยู่ วันนี้ยังไม่ได้ลงมือเลยนะ' : 'วันนี้ยังไม่ได้ตามรอยขุมทรัพย์เลย เบาะแสใหม่รออยู่'], ['hero', 'ขอบใจที่เตือน วันละตาเท่านั้น ข้าจะคิดให้ดีก่อนลงมือ']]) }
    const doneC = Object.entries(cmp).find(([k, r]) => k !== 'boss' && campDay(r, todayC).over)
    if (doneC) add(3, [by('merchant', 'farmer')], [[by('merchant', 'farmer'), 'กิจกรรมของท่านจบแล้วนะ รางวัลรออยู่ที่หน้า Games'], ['hero', 'จริงด้วย เดี๋ยวไปรับตั๋ว']])
    if (!rpg.farm?.camps?.siege && rpg.farm?.campLast?.siege !== rpg.weekly?.week) add(1, [by('guard')], [['guard', 'สัปดาห์นี้มีข่าวว่ามอนสเตอร์จะมาล้อมเมืองสามวัน เราเห็นได้แค่คลื่นของแต่ละวันเท่านั้น'], ['hero', 'งั้นต้องอ่านทีละวัน แล้วค่อยสร้างกำแพงตรงที่น่าห่วง']])
    if (rpg.farm?.champ) add(1, [by('guard', 'bard')], [[by('guard', 'bard'), 'แชมป์ทัวร์นาเมนต์มาแล้ว! ท่านอ่านนิสัยคู่แข่งออกได้ยังไง'], ['hero', 'ดูว่าเขาชอบทำอะไรบ่อย ๆ แล้วเตรียมท่าที่ชนะทางนั้น เหมือนดูนิสัยการใช้เงินตัวเองแหละ']])
    // Crystal Duel: the teacher runs the card table; the other duelists each have their own deck
    add(1, [by('teacher', 'farmer')], [[by('teacher', 'farmer'), 'โต๊ะการ์ด Crystal Duel เปิดแล้วนะ สามเลน ใครยึดเลนได้ฝ่ายเดียวก็ได้แต้ม'], ['hero', 'เหมือนแบ่งเงินเป็นสามกอง ดูแลให้ครบทุกกองดีกว่าทุ่มกองเดียว'], [by('teacher', 'farmer'), 'ใช่เลย มาเล่นตาสอนกับครูได้ก่อน ครูเล่นช้า ๆ ให้ดู']])
    const duel = rpg.farm?.duel
    if (duel?.starter) add(1, [by('teacher', 'merchant')], [[by('teacher', 'merchant'), duel.coin >= 100 ? `ท่านมี COIN ${duel.coin} แล้ว พอเปิดซองการ์ดได้นะ ลองเลือกซองตามแผนที่ที่ชอบดู` : 'COIN ได้จากการดวลการ์ดอย่างเดียว ใช้ได้แค่ซื้อการ์ด ไม่ปนกับเงินในเมือง'], ['hero', 'แยกกระเป๋าไว้แบบนี้ดี เงินจริงไม่รั่วไปกับของสะสม']])
    // R5.1: full turns, mulligan, tarot cards (owner 9 Dec 2026)
    if (duel?.starter) add(1, [by('teacher', 'guild')], [[by('teacher', 'guild'), 'กติกาโต๊ะการ์ดใหม่แล้วนะ ตาของใครก็ลงได้หลายใบจนมานาหมด แล้วกดจบเทิร์น'], ['hero', 'เหมือนวางแผนงบทั้งเดือนในครั้งเดียว แล้วค่อยดูผลตอนสิ้นเดือน'], [by('teacher', 'guild'), 'ถูกต้อง แต่อย่าลืมเก็บมานาไว้ตอบโต้บ้างนะ']])
    if (duel?.starter) add(1, [by('merchant', 'tailor')], [[by('merchant', 'tailor'), 'ซองไพ่ยิปซีมาถึงร้านแล้ว 78 ใบ ทั้งยูนิตอาร์คานาและเวทดูอนาคต'], ['hero', 'ดูไพ่ห้าใบบนสุดได้ด้วยใช่ไหม คล้ายดูประมาณการรายจ่ายล่วงหน้าเลย']])
    if (duel?.starter) add(1, [by('guard', 'farmer')], [[by('guard', 'farmer'), 'วันนี้มีนักดวลจากเมืองอื่นมาขอท้าที่โต๊ะการ์ด จะรับหรือไม่รับก็ได้นะ เขาอยู่ถึงเที่ยงคืน'], ['hero', 'ถ้าเด็คยังไม่พร้อม ไม่รับก็ไม่เสียอะไร รู้จักปฏิเสธบ้างก็ดี']])
    if (duel?.starter) add(1, [by('guild', 'guard')], [[by('guild', 'guard'), duel.league?.pts ? `ลีกการ์ดสัปดาห์นี้ท่านมี ${duel.league.pts} แต้มแล้วนะ` : 'ลีกการ์ดรายสัปดาห์เปิดรับแล้ว เล่นวันละไม่กี่ตาก็สะสมแต้มได้'], ['hero', 'สม่ำเสมอทุกวันดีกว่าอัดทีเดียวตอนท้ายสัปดาห์ เหมือนออมเงินเลย']])
    if (S.smith && S.merchant) add(1, ['smith', 'merchant'], [['smith', 'เมื่อวานข้าแพ้เด็คคาราวานของเจ้าที่โต๊ะการ์ดอีกแล้ว'], ['merchant', 'ทรัพยากรสะสมไว้ก่อน แล้วค่อยใช้ตอนคุ้ม แค่นั้นเอง'], ['hero', 'งั้นรอบหน้าข้าขอท้าทั้งสองคนเลย']])
    // his own land (lib/land, 31 Dec 2026): garden, fishing, kitchen, orders
    const fishKinds = Object.keys(rpg.farm?.pond?.dex || {}).length, herbKinds = Object.values(rpg.farm?.herb?.found || {}).filter((x) => x.harvested > 0).length, LL = rpg.farm?.land, dishes = LL?.n?.dishes || 0
    if (S.fisher) add(1, ['fisher'], [['fisher', fishKinds ? `สมุดปลาท่านมี ${fishKinds} ชนิดแล้วนะ แม่น้ำข้างที่ดินท่านน่าอิจฉาจริง ๆ` : 'ท่าน้ำข้างที่ดินท่านยังไม่มีใครเคยตกเลยนะ'], ['hero', 'เห็นเงาแล้ว แต่พอเหวี่ยงลงไปมันหนีหมด'], ['fisher', 'อย่าลงใส่หัวมันสิ ลงข้างหน้าให้มันว่ายมาเจอเอง']])
    else add(1, ['farmer'], [['farmer', 'ตกปลาน่ะ ทุ่นกระตุกเบา ๆ อย่าเพิ่งกด รอให้จมทั้งลูก'], ['hero', 'แล้วตอนมันวิ่งล่ะ'], ['farmer', 'ปล่อยมือ เดี๋ยวมันก็เหนื่อย คนใจร้อนสายขาดทุกราย']])
    add(1, ['farmer'], [['farmer', !LL ? 'ศาลากลางยกที่รกข้างเมืองให้ท่านผืนหนึ่ง ไปดูหรือยัง' : herbKinds ? `ที่ดินท่านปลูกสมุนไพรได้ ${herbKinds} ชนิดแล้ว ยิ่งเก็บเยอะ เมล็ดใหม่ยิ่งเปิดเรื่อย ๆ นะ` : 'หัวไชเท้าแดงโตในสามนาที ลองปลูกเรียงกับผักกาดหอมดู มันชอบกัน'], ['hero', 'พืชก็มีเพื่อนเหมือนกันหรือ'], ['farmer', 'มีสิ อยู่ด้วยกันแล้วงามขึ้นทั้งคู่']])
    // who lives there and the warp stones (31 Dec 2026)
    const beasts = Object.values(LL?.a || {}), hen = beasts.find((a) => a.k === 'hen')?.nm, crewN = Object.values(LL?.s || {}).filter((x) => x.j).length, stones = Object.keys(rpg.farm?.walk?.wp || {}).length
    if (beasts.length) add(1, ['farmer'], [['farmer', hen ? `${hen}ออกไข่หรือยัง` : 'สัตว์ที่บ้านท่านเป็นอย่างไรบ้าง'], ['hero', 'พอลูบหัวบ่อย ๆ มันก็ให้ของเยอะขึ้นนะ'], ['farmer', 'แน่อยู่แล้ว ใครก็อยากทำงานให้คนที่ใจดีด้วย']])
    else if (LL) add(0.8, ['farmer'], [['farmer', 'ที่กว้างขนาดนั้น ลองเลี้ยงไก่สักตัวสิ ลืมให้อาหารมันก็แค่ยังไม่ออกไข่'], ['hero', 'ไม่มีใครเป็นอะไรใช่ไหม'], ['farmer', 'ไม่มี มันแค่มองหน้าท่านนานหน่อย']])
    if (crewN) add(1, ['guard'], [['guard', 'เมื่อเช้าข้าเดินผ่าน เห็นทหารเงาของท่านรดน้ำผักอยู่'], ['hero', 'ช่วงที่ไม่ได้ออกรบ พวกเขาขอทำสวนเอง'], ['guard', 'ถอดเกราะแล้วดูใจดีขึ้นเยอะเลยนะ']])
    if (Object.keys(LL?.d || {}).length) add(0.8, ['teacher'], [['teacher', 'มอนที่บ้านท่านโบกมือให้ข้าด้วย'], ['hero', 'มันจำคนได้แล้ว ดูแลทุกวันก็สู้เก่งขึ้นด้วย'], ['teacher', 'เรื่องนี้ข้าจะเอาไปสอนเด็ก ๆ']])
    if (stones > 1) add(1, ['guild'], [['guild', `แท่นวาร์ปตื่นแล้ว ${stones} แท่น เสียงมันดังก้องไปถึงกิลด์`], ['hero', 'แค่เดินไปถึงครั้งแรก มันก็จำเราได้เลย'], ['guild', 'หินเก่าพวกนั้นรอคนเดินทางมานานแล้ว']])
    else add(1, ['guild'], [['guild', 'เห็นแท่นหินข้างตลาดไหม ทุกแมพมีแบบนั้นหนึ่งแท่น'], ['hero', 'เอาไว้ทำอะไร'], ['guild', 'เดินไปถึงครั้งแรกมันจะตื่น แล้วท่านวาร์ปหากันได้หมด']])
    if (dishes) add(1, ['alchemist'], [['alchemist', `ได้ยินว่าครัวท่านทำอาหารไปแล้ว ${dishes} จาน แบ่งข้าชิมบ้างไหม`], ['hero', 'ถ้าลงชื่อที่กระดานสั่งของ ข้าทำให้'], ['alchemist', 'งั้นขอแบบไม่ระเบิดนะ']])
    else if (LL) add(0.8, ['smith'], [['smith', 'ไม้หกหินหกก็พอตั้งครัวกลางแจ้งได้แล้ว'], ['hero', 'ถางที่อยู่พอดี ของพวกนี้เหลือเยอะเลย'], ['smith', 'ตั้งให้ใกล้แปลงหน่อย จะได้ไม่ต้องแบกไกล']])
    // the town that grows, the fair, the workshop, the deeper hunt (31 Dec 2026)
    const landLv = rpg.town?.landLv || 1, medals = ['veg', 'fish', 'dish', 'beast'].reduce((a, k) => a + (LL?.n?.[`fair:${k}`] || 0), 0), names = Object.keys(rpg.farm?.walk?.qn || {}).length, pages = Object.values(rpg.farm?.walk?.rn || {}).reduce((a, n) => a + n, 0), nights = Object.values(rpg.farm?.walk?.bd || {}).reduce((a, n) => a + n, 0)
    add(1, ['guild'], [['guild', ['', 'ตอนนี้ถนนยังเป็นดิน แต่ข้าปักหมุดไว้แล้วว่าแปลงไหนจะเป็นอะไร', 'ถนนหินเดินสบายขึ้นเยอะ เกวียนก็ไม่ติดหล่มแล้ว', 'มีกำแพงแล้ว นอนหลับสนิทขึ้นทั้งเมือง', 'คลองใหม่สวยมาก เช้า ๆ มีคนมานั่งดูเรือเต็มสะพาน', 'โคมคริสตัลติดครบทุกเสาแล้ว มองจากบนเขาเหมือนดาวตกลงมา'][landLv]], ['hero', landLv > 4 ? 'เริ่มจากถนนดินเส้นเดียวจริง ๆ นะ' : 'ค่อย ๆ โตไปด้วยกัน'], ['guild', landLv > 4 ? 'ข้าจำได้ทุกหมุดที่ปัก' : 'ขยายเมื่อไร มายืนดูที่หน้าศาลากลางด้วยกันนะ']])
    if (LL) add(1, ['teacher'], [['teacher', medals ? `โบว์ทองจากลานประกวด ${medals} อันแล้ว เด็ก ๆ พูดถึงท่านกันใหญ่` : 'ลานประกวดเปลี่ยนหัวข้อทุกวันนะ วันนี้ท่านจะส่งอะไรดี'], ['hero', medals ? 'กรรมการใจดีน่ะ' : 'ยังไม่แน่ใจว่าของข้าดีพอไหม'], ['teacher', medals ? 'กรรมการบอกว่าท่านขยันต่างหาก' : 'ส่งไปก่อน ไม่ผ่านก็ส่งใหม่ได้ ไม่มีใครนับครั้ง']])
    if (LL?.a?.wcheese || LL?.a?.wflour) add(0.8, ['farmer'], [['farmer', 'กลิ่นจากโรงแปรรูปของท่านลอยมาถึงนี่เลย'], ['hero', 'กลิ่นชีสหรือกลิ่นปลา'], ['farmer', 'ทั้งคู่ ข้ายืนตัดสินใจไม่ได้มาครึ่งชั่วโมงแล้ว']])
    add(1, ['guild'], [['guild', names ? `บันทึกนักล่าของท่านมี ${names} ชื่อแล้ว แต่ละตัวข้าเคยส่งคนไปตามจนรองเท้าขาด` : 'ถ้าเจอรอยเท้าที่ใหญ่ผิดปกติ ก้มดูหน่อย มันอาจมีชื่อ'], ['hero', names ? 'ต้องดูรอยให้ครบก่อน แล้วมันจะเล่าเรื่องของมันเอง' : 'มอนมีชื่อด้วยเหรอ'], ['guild', names ? 'พูดเหมือนคนแกะรอยมาทั้งชีวิต' : 'ตัวที่คนจำได้ มีทุกตัว']])
    if (pages) add(0.9, ['teacher'], [['teacher', `เรื่องหลังประตูหินที่ท่านคัดมา ${pages} หน้า ข้าอ่านให้เด็กฟังก่อนนอน`], ['hero', 'พวกเขาชอบเรื่องไหน'], ['teacher', 'เรื่องที่จบด้วยคำว่ากลับบ้าน']])
    else add(0.7, ['teacher'], [['teacher', 'มีประตูหินเก่าอยู่ทุกดินแดน แผ่นหินข้าง ๆ บอกลำดับไว้'], ['hero', 'ถ้าแตะผิดล่ะ'], ['teacher', 'หินก็แค่ดับ แล้วรอให้ท่านอ่านใหม่ มันใจเย็นกว่าคนอีก']])
    if (nights) add(0.8, ['shopgirl'], [['shopgirl', 'เห็นทีมท่านเดินกลับมาหัวเราะกันตลอดทาง มีเรื่องอะไรดี ๆ เหรอ'], ['hero', 'เมื่อคืนนั่งคุยกันข้างกองไฟ'], ['shopgirl', 'ดีจัง ถ้าผ้าห่มไม่พอมาเอาที่ร้านได้นะ']])
    if (LL?.n?.saddle) add(0.8, ['smith'], [['smith', 'เมื่อกี้มีใครขี่มอนผ่านหน้าร้านข้าไป เร็วมาก'], ['hero', 'ข้าเอง ขอโทษเรื่องฝุ่นด้วย'], ['smith', 'ฝุ่นไม่เป็นไร คราวหน้าจอดให้ข้าลูบหน่อย']])
    // the walking hunt and the quest book (lib/walk, lib/questBook.js)
    const wk = rpg.farm?.walk, opened = wk?.open || {}
    if (!opened.g_bridge) add(1, ['smith'], [['smith', 'สะพานฝั่งขวาของชายป่าขาดอยู่ ถ้าได้ไม้กับหินมา ข้าจะไปวางให้เอง'], ['hero', 'เดี๋ยวข้าเดินไปดูทางก่อน'], ['smith', 'มอนแถวนั้นมองเห็นท่านนะ เข้าข้างหลังได้จะง่ายขึ้น']])
    else add(1, ['smith'], [['smith', 'สะพานชายป่าข้ามได้แล้ว คนเดินทางแวะมาขอบคุณกันหลายคน'], ['hero', 'ไม้กับหินที่เก็บมาได้ใช้คุ้มเลย']])
    add(1, ['guild'], [['guild', wk?.q?.entEver ? 'ท่านเอาชนะพฤกษาโบราณด้วยมือตัวเองแล้ว กิลด์จดไว้ในบันทึกเรียบร้อย' : 'ถ้าว่างลองออกล่าเองดู เดินเลือกทางเอง อ่านท่ามอนเอง'], ['hero', wk?.q?.entEver ? 'เพื่อนส่งไม้ต่อให้ถูกจังหวะพอดี' : 'ส่วนทีมก็ล่าให้เหมือนเดิมใช่ไหม'], ['guild', wk?.q?.entEver ? 'นั่นแหละที่เรียกว่าทีม' : 'ใช่ วันไหนไม่ว่างก็ไม่ต้องห่วง']])
    add(1, ['guild'], [['guild', 'มอนในป่าเริ่มฉลาดขึ้น ลิงจำท่าเราได้ด้วยนะ'], ['hero', 'งั้นต้องสลับแบบตี'], ['guild', 'ใช่ แล้วอย่าลืมยกโล่บ้าง ป้องกันถูกจังหวะก็ชนะได้']])
    add(0.8, ['alchemist'], [['alchemist', 'ซากมอนที่กองอยู่ในกระเป๋า เอามาทำของใช้ออกล่าได้นะ'], ['hero', 'ถ้าทำพลาดล่ะ'], ['alchemist', 'เสียวัสดุไปนิดหน่อย ครั้งต่อไปมือจะนิ่งขึ้น ลองไม่เกินสี่ครั้งต้องได้']])
    // the lands beyond the forest, walked by hand (30 Dec 2026)
    const been = wk?.camps || {}, far = (l) => ['1', '2', '3'].some((n) => Object.keys(been).some((c) => c.startsWith(l + n)))
    add(0.8, ['guild'], [['guild', 'ออกเมืองได้สามทางนะ ซ้ายไปทุ่งหญ้า บนไปป่าลึก ขวาไปเหมือง'], ['hero', 'ป้ายกับลูกศรเขียวที่ขอบทางเห็นชัดขึ้นมาก'], ['guild', 'หลงเมื่อไหร่ก็ดูวงกลมมุมขวาบน สามเหลี่ยมเขียวคือทางออก']])
    add(0.7, ['smith'], [['smith', 'ข้าตั้งเสาฝึกไว้กลางลาน มีระฆังด้วย'], ['hero', 'ไว้ซ้อมจังหวะใช่ไหม'], ['smith', 'ใช่ กดตอนขีดขาวเข้าแถบเหลือง พลาดก็ไม่เจ็บ']])
    // wounds, fires, the menu (31 Dec 2026)
    add(0.8, ['farmer'], [['farmer', 'แผลค้างน่ะ เวทรักษาไม่หายหรอก ต้องได้กินของอุ่น ๆ'], ['hero', 'งั้นขอขนมปังไว้ติดกระเป๋าสักก้อน'], ['farmer', 'เอาไปเลย หิวกับเจ็บมันมาด้วยกันเสมอ']])
    add(0.7, ['smith'], [['smith', 'กองไฟกลางป่าติดได้แค่สามนาที เก็บไม้ติดตัวไว้สองท่อนนะ'], ['hero', 'ถ้าไม่มีไม้ล่ะ'], ['smith', 'ซากมอนแถวนั้นก็ติดไฟได้ กลิ่นไม่ดีแต่อุ่นเท่ากัน']])
    if (far('n')) add(0.7, ['smith'], [['smith', 'ในเหมืองมีของที่ข้าทำหายไว้ตั้งแต่หนุ่ม'], ['hero', 'อะไรหรือ จะได้ช่วยมองหา'], ['smith', 'ความกล้าไง แต่ดูท่านแล้วไม่ต้องหาก็มี']])
    if (far('s')) add(0.7, ['alchemist'], [['alchemist', 'กลับจากหนองน้ำแล้วรองเท้าหนักขึ้นใช่ไหม'], ['hero', 'โคลนติดมาครึ่งกิโล'], ['alchemist', 'ดีเลย ฝากโคลนไว้ที่หน้าร้านนะ ข้าใช้ได้จริง']])
    if (far('d')) add(0.7, ['tailor'], [['tailor', 'ทะเลทรายลมแรงไหม ผ้าคลุมผืนนั้นเย็บสองชั้นเลยนะ'], ['hero', 'เดินทวนลมได้สบาย แต่ผมข้าไม่รอด']])
    if (far('w')) add(0.7, ['farmer'], [['farmer', 'บนภูเขาหิมะลื่นไหม'], ['hero', 'ลื่นจนไปถึงที่ก่อนตั้งใจจะไป'], ['farmer', 'กลับมากินซุปร้อนก่อนนะ หม้อใหญ่เลย']])
    if (far('v')) add(0.7, ['smith'], [['smith', 'ปล่องไฟมันเตือนก่อนพ่นทุกครั้ง ดูแสงที่พื้นให้ดี'], ['hero', 'เหมือนบิลปลายเดือนเลย มีวันบอกล่วงหน้าเสมอ']])
    if (far('h')) add(0.7, ['teacher'], [['teacher', 'ในปราสาทเงามีประตูที่พาไปโผล่อีกห้องจริงไหม'], ['hero', 'จริง ก้าวเดียวข้ามได้ครึ่งแมพ'], ['teacher', 'เดี๋ยวครูวาดลงแผนที่ให้ ขอสีม่วงเยอะ ๆ']])
    // the tailor's costumes for the whole party (costumes.js)
    const cosN = Object.keys(rpg.farm?.cos?.own || {}).length, cosT = teamSet(rpg.farm, (rpg.party || []).filter((p) => p.joined).map((p) => p.id))
    if (cosT) add(2, ['tailor'], [['tailor', `ใส่ชุด${COSTUMES[cosT].th}พร้อมกันทั้งทีมเลยหรือ น่ารักจัง`], ['hero', 'ชนะแล้วเรามีท่าฉลองประจำชุดด้วยนะ'], ['tailor', 'อย่าลืมมาเล่าให้ฟังล่ะ']])
    else if (cosN) add(1.2, ['tailor'], [['tailor', `ชุดที่ตัดให้ไปแล้ว ${cosN} ตัว ใส่สบายไหม`], ['hero', 'สบายมาก มอนยังหยุดมองเลย'], ['tailor', 'ถ้าครบทีมเมื่อไร ภาพจะสวยกว่านี้อีก']])
    else add(1.5, ['tailor'], [['tailor', 'ซากมอนที่เหลือใช้ เอามาตัดชุดให้ทั้งทีมได้นะ มีให้เลือกยี่สิบสี่แบบ'], ['hero', 'ใส่แล้วเก่งขึ้นไหม'], ['tailor', 'ไม่เลย แต่ถ่ายรูปออกมาแล้วดีมาก']])
    if (rpg.camp?.on) add(1.5, ['guild'], [['guild', 'ตั้งแคมป์อยู่ก็เดินออกล่าเองได้นะ ไม่ต้องเก็บเต็นท์'], ['hero', 'แล้วเวลาพักล่ะ'], ['guild', 'หยุดรอไว้ก่อน กลับมาแล้วพักต่อจากเดิม']])
    const hr = todOf().id, wet = rainAt('town') > 0.3
    if (wet) add(2, ['farmer'], [['farmer', 'ฝนมาแล้ว ผักไม่ต้องรดน้ำวันนี้'], ['hero', 'รองเท้าข้าเปียกหมดเลย'], ['farmer', 'ยืนใต้กันสาดก่อน เดี๋ยวก็ซา']])
    else if (hr === 'morning') add(0.9, ['farmer'], [['farmer', 'เช้านี้หมอกลงบาง ๆ แม่ไก่ออกมาเดินกันแล้ว'], ['hero', 'เดินเข้าไปใกล้ทีไร วิ่งหนีทุกที']])
    else if (hr === 'evening') add(0.9, ['guild'], [['guild', 'เย็นแล้วโคมในเมืองจะติดเอง เดินกลับบ้านไม่หลงแน่'], ['hero', 'แดดส้มแบบนี้ เดินช้าลงหน่อยก็ดี']])
    else if (hr === 'night') add(0.9, ['teacher'], [['teacher', 'คืนนี้หิ่งห้อยเต็มสนามเลย ลองปิดไฟแล้วมองดูสิ'], ['hero', 'ในป่ามีเยอะกว่านี้อีก']])
    add(0.9, ['alchemist'], [['alchemist', 'ของที่มอนทำตก เก็บให้หมดนะ ชิ้นเล็ก ๆ ก็มีค่า'], ['hero', 'แค่เดินผ่านก็เด้งเข้ากระเป๋าเอง'], ['alchemist', 'เหมือนเศษเหรียญในลิ้นชัก รวมกันแล้วไม่น้อยเลย']])
    if (wk?.q?.lordEver) add(1, ['guild'], [['guild', 'คนทั้งกิลด์พูดเรื่องที่ท่านล้มราชันเงาด้วยมือตัวเอง'], ['hero', 'ฟินกับไพร์กับลูน่าอยู่ตรงนั้นด้วยนะ'], ['guild', 'ข้าถึงเขียนชื่อครบทั้งสี่คนไง']])
    if (wk?.kit?.octo) add(0.8, ['teacher'], [['teacher', 'โคมแปดดินแดนสวยที่สุดตอนพลบค่ำ'], ['hero', 'แต่ละช่องคือดินแดนที่เราเดินผ่านมา']])
    const mlv = merchantLvC(rpg.farm?.merchant?.xp)
    if (mlv >= 1) add(1, [by('merchant')], [['merchant', mlv >= 10 ? 'ร้านของท่านเปิดได้แล้ว วันละครั้งขายถ้วยรางวัลได้ราคาดีกว่าตลาด' : `ฝีมือค้าขายของท่านขึ้นมาถึงขั้น ${mlv} แล้ว ราคาขายดีขึ้น ${mlv}%`], ['hero', 'ขายเท่าที่จำเป็น เก็บของดีไว้ใช้ด้วย']])
    else add(1, [by('merchant')], [['merchant', 'ทุกเหรียญที่ท่านขายได้ คือประสบการณ์พ่อค้า ยิ่งขายมาก ยิ่งต่อรองเก่ง'], ['hero', 'เหมือนรายได้เสริมในชีวิตจริงเลย ค่อย ๆ สะสมไป']])
    if (Object.values(rpg.farm?.missions || {}).some((m) => m.kind === 'trade')) add(2, [by('merchant', 'farmer')], [[by('merchant', 'farmer'), 'คาราวานค้าขายของท่านยังอยู่ระหว่างทาง ขอให้ถึงตลาดปลายทางโดยสวัสดิภาพ'], ['hero', 'เสี่ยงหน่อยแต่ราคาดีกว่า ขอให้ไม่เจอพายุทราย']])
    const ev = eventHappy(rpg.town?.town || {})
    if (ev) add(2, [by('bard', 'merchant')], [[by('bard', 'merchant'), `${ev.name}ครึกครื้นดีจริง ๆ คนในเมืองยิ้มกันทั้งวัน`], ['hero', 'ดีใจด้วย ทุกคนทำงานหนักมาทั้งปี']])
  }
  if (S.mage && (rpg.skillPts || 0) > 0) add(2, ['mage'], [['mage', 'ข้าอยากได้อุกกาบาตขั้นต่อไปจัง แต้มสกิลยังเหลือไหม'], ['hero', `เหลือ ${rpg.skillPts} แต้ม เดี๋ยวลงให้`]])
  if ((rpg.chests || []).length) add(3, ['farmer'], [['farmer', `มีหีบวินัยรอท่านอยู่ ${rpg.chests.length} ใบนะ อยู่ในเควสต์ แท็บหีบวินัย`], ['hero', 'เป็นร่องรอยของวันที่ได้ลงมือจริง ๆ เดี๋ยวไปเปิดดู'], ['farmer', 'หีบนี้เงินซื้อไม่ได้ ได้จากความอดทนเท่านั้น']])
  if (rpg.chestReady) add(2, ['merchant'], [['merchant', 'หีบรายวันของท่านยังไม่ได้เปิดเลยนะ'], ['hero', 'จริงด้วย เดี๋ยวไปเปิด'], ['merchant', 'เปิดฟรีทุกวัน พร้อมแล้วค่อยไปเปิดดูนะ']])
  if (rpg.collectReady) add(2, [by('farmer')], [['farmer', `รายได้เมืองสะสมไว้ ${rpg.collectDays} วันแล้ว (+${fmt(rpg.collectAmount || 0)} FIAT)`], ['hero', 'เก็บได้ที่ไหนนะ'], ['farmer', 'กดเก็บใต้ฉากเมืองเลย เก็บไว้ได้สูงสุด 7 วัน']])
  const claimable = (rpg.quests || []).filter((q) => q.done && !q.claimedAt)
  if (claimable.length) add(3, [by('guard', 'merchant')], [[by('guard', 'merchant'), `เควสต์ “${claimable[0].name}” ทำสำเร็จแล้ว รอรับรางวัลอยู่นะ`], ['hero', 'ไปรับที่แท็บ Quests ใช่ไหม'], [by('guard', 'merchant'), 'ใช่แล้ว ข้าจดไว้ให้ กลับจากพักแล้วค่อยไปรับก็ได้']])
  if (rpg.monthBoss && !rpg.monthBoss.chosen && (rpg.monthBoss.options || []).length) add(2, [by('guard', 'farmer')], [[by('guard', 'farmer'), 'เดือนนี้ท่านยังไม่ได้เลือกปีศาจนิสัยประจำเดือนเลย'], ['hero', 'มีให้เลือกอะไรบ้างนะ'], [by('guard', 'farmer'), 'ทุกตัวสูงกว่าเดือนก่อนแค่ก้าวเดียว เลือกตัวที่ท้าทายแต่ทำได้']])
  if (rpg.monthBoss?.chosen && !rpg.monthBoss.done) add(2, [by('guard', 'farmer')], [[by('guard', 'farmer'), `ปีศาจนิสัยประจำเดือน “${rpg.monthBoss.chosen.name}” ทำไปแล้ว ${fmt(rpg.monthBoss.progress)}/${fmt(rpg.monthBoss.chosen.target)}`], ['hero', 'เห็นระยะที่เดินมาแล้ว เดี๋ยวค่อยดูว่าจะเดินต่ออย่างไร']])
  if (rpg.monthBoss?.done) add(3, [by('bard', 'merchant')], [[by('bard', 'merchant'), `ท่านปราบปีศาจนิสัยประจำเดือน “${rpg.monthBoss.chosen.name}” แล้ว!`], ['hero', 'ขอบคุณที่อยู่ด้วยกัน เดือนหน้าค่อยดูว่าแรงพอรับเรื่องไหน']])
  // debt bosses, goals and the story act
  const debt = (rpg.bosses || []).filter((b) => b.active && !b.isGoal).sort((a, b) => b.hp - a.hp)[0]
  if (debt && debt.maxHp) {
    const pctLeft = Math.round((debt.hp / debt.maxHp) * 100)
    add(2, [by('guard', 'farmer')], [[by('guard', 'farmer'), `${debt.name} เหลือพลังอีก ${pctLeft}% แล้ว`], ['hero', pctLeft > 50 ? 'ยังอีกไกล แต่ทุกงวดที่จ่ายคือแผลใหม่' : 'เหลือไม่ถึงครึ่ง ใกล้ชนะแล้ว!'], [by('guard', 'farmer'), 'ข้าเห็นท่านไม่ยอมแพ้มาตลอด']])
  }
  if (rpg.act?.free) add(2, ['farmer'], [['farmer', 'ตั้งแต่สะสางภาระได้ ทางข้างหน้าก็ดูชัดขึ้นเยอะเลย'], ['hero', 'ภาคใหม่คือให้เงินลงทุนทำงานแทนบ้าง'], ['farmer', `ตอนนี้อิสรภาพทางการเงิน ${(rpg.act.freedom * 100).toFixed(1)}% แล้วนะ`]])
  const goal = (rpg.goalBosses || rpg.bosses || []).find((b) => b.isGoal && b.active)
  if (goal) add(2, [by('fisher', 'farmer')], [[by('fisher', 'farmer'), `เป้าหมาย “${goal.name}” เหลืออีก ${privacyless(goal.hp)}`], ['hero', 'ค่อย ๆ เติมทุกเดือน'], [by('fisher', 'farmer'), 'เป้าหมายที่มีตัวเลข ไปถึงง่ายกว่าความฝันลอย ๆ']])
  // realm and net worth
  if (rpg.nextRealm && rpg.realmNet != null) add(1, ['merchant'], [['merchant', `ได้ยินว่าอีกไม่ไกลท่านจะย้ายไป${rpg.nextRealm.name}`], ['hero', 'ยังต้องเพิ่มมูลค่าสุทธิอีกหน่อย'], ['merchant', 'ข้าจะย้ายแผงตามไปด้วย ฮ่า ๆ']])
  // money this month
  if (cur && prevS && cur.exp < prevS.exp && cur.exp > 0) add(3, ['merchant', 'farmer'], [['merchant', 'เดือนนี้ท่านใช้เงินน้อยกว่าเดือนก่อน ณ วันเดียวกันนะ'], ['farmer', 'ข้าบอกแล้วว่าเขาทำได้'], ['hero', 'ตัดของที่ไม่จำเป็นออกไปหลายอย่าง']])
  if (cur && cur.saveRate != null && cur.saveRate >= 0.2) add(3, [by('banker', 'fisher', 'farmer')], [[by('banker', 'fisher', 'farmer'), `เดือนนี้ท่านเก็บได้ ${Math.round(cur.saveRate * 100)}% ของรายรับแล้ว`], ['hero', 'แบ่งเก็บก่อนใช้ทุกครั้งที่เงินเข้า'], [by('banker', 'fisher', 'farmer'), 'มีส่วนที่เก็บไว้ดูแลวันข้างหน้าด้วย ข้าก็พยายามแบ่งเสบียงแบบนี้เหมือนกัน']])
  if (cur && cur.noSpendDays >= 3) add(2, ['merchant'], [['merchant', `เดือนนี้ท่านมีวันไม่ใช้เงินแล้ว ${cur.noSpendDays} วัน`], ['hero', 'ตั้งใจว่าจะให้ได้มากกว่าเดือนก่อน']])
  const dleft = (iso) => Math.round((Date.parse(iso) - Date.parse(todayBkk())) / 864e5)
  const due = Object.entries(v.cycles || {}).map(([id, c]) => ({ c: c && { ...c, daysLeft: dleft(c.dueDate) }, a: v.accById?.[id] })).find(({ c }) => c && !c.overdue && c.billDue > 0 && c.daysLeft >= 0 && c.daysLeft <= 3)
  if (due) add(3, [by('guard', 'merchant')], [[by('guard', 'merchant'), `บิล${due.a?.name || 'บัตรเครดิต'}ครบกำหนดในอีก ${due.c.daysLeft} วันนะ`], ['hero', 'กันเงินไว้แล้ว จ่ายเต็มจำนวนแน่นอน'], [by('guard', 'merchant'), 'ดี! จ่ายทันเวลา มังกรดอกเบี้ยก็ไม่ตื่น']])
  if ((rpg.portfolioValue || 0) > 0 && S.mage) add(1, ['mage'], [['mage', 'ข้าแวะดูคลังลงทุนมา รอบนี้พยายามดูตามแผนโดยไม่วิ่งตามทุกประกาย'], ['hero', 'ไม่ต้องดูทุกวันก็ได้ไพร์ ปล่อยให้มันทำงาน']])
  if (sum.coverage != null && sum.coverage >= 1 && S.healer) add(2, ['healer'], [['healer', 'เงินกันจ่ายหนี้ครบแล้ว ข้ากางบาเรียไว้ให้ตลอด'], ['hero', 'ขอบคุณลูน่า อุ่นใจขึ้นเยอะ']])
  if (w.sale) add(3, ['merchant'], [['merchant', `วันนี้วันเลขเบิ้ล ${w.sale.label || ''} ลดกระหน่ำ! สนใจอะไรไหม`], ['hero', 'ผ่านไปก่อน ของลดราคาที่ไม่ได้ใช้ก็ยังแพงอยู่ดี'], ['merchant', 'ถ้าวันนี้ท่านไม่ใช้เงินเลย ข้ายอมแพ้ให้ 1 GOLD!']])
  // your body and habits
  const hb = h?.by || {}
  if (rpg.condition?.id === 'fit') add(2, [by('smith', 'farmer')], [[by('smith', 'farmer'), 'เจ็ดวันมานี้ท่านนอนตรง ออกกำลัง ทำสมาธิครบ ร่างกายฟิตเต็มที่'], ['hero', 'พลังกายได้เพิ่มอีก 5 ด้วย']])
  if (rpg.condition?.id === 'worn') add(2, ['farmer'], [['farmer', 'ท่านดูล้า ๆ ช่วงนี้ อย่าหักโหมนะ'], ['hero', 'จะนอนให้ตรงเวลามากขึ้น'], ['farmer', 'ร่างกายพักดี ทุกอย่างก็ดีตาม']])
  if ((hb.exercise?.streak || 0) >= 3) add(2, [by('smith', 'guard', 'farmer')], [[by('smith', 'guard', 'farmer'), `ออกกำลังกายติดกัน ${hb.exercise.streak} วันแล้ว!`], ['hero', 'ถึง 14 วันจะสร้างโรงฝึกได้']])
  if ((hb.read?.streak || 0) >= 3) add(2, [by('apprentice', 'farmer')], [[by('apprentice', 'farmer'), `ท่านอ่านหนังสือติดกัน ${hb.read.streak} วันแล้วนะ`], ['hero', 'ก่อนนอนวันละนิด ติดเป็นนิสัยแล้ว']])
  if ((hb.meditate?.streak || 0) >= 3) add(2, [by('bard', 'merchant')], [[by('bard', 'merchant'), `สมาธิติดกัน ${hb.meditate.streak} วัน ท่านดูนิ่งขึ้นจริง ๆ`], ['hero', 'ใจนิ่ง ก็ไม่ซื้อของตามอารมณ์']])
  if ((hb.nocarb?.streak || 0) >= 3) add(2, [by('baker', 'merchant')], [[by('baker', 'merchant'), `${hb.nocarb.streak} วันแล้วที่ไม่แตะแป้งกับน้ำตาล`], ['hero', 'ร่างกายเบาขึ้นเยอะเลย']])
  if ((h?.finished?.length || 0) > 0) add(1, [by('apprentice', 'banker', 'farmer')], [[by('apprentice', 'banker', 'farmer'), `ท่านอ่านจบไปแล้ว ${h.finished.length} เล่ม`], ['hero', `เล่มล่าสุดคือ “${h.finished[0]?.title || 'หนังสือดี ๆ'}”`]])
  // ---------- the language curriculum (lessons, degrees) ----------
  const pth = h?.path
  if (pth?.lessons > 0) {
    const sp = by('banker', 'farmer')
    add(1, [sp], [[sp, `ได้ข่าวว่าเรียนภาษาผ่านไปแล้ว ${fmt(pth.lessons)} บท`], ['hero', 'ทีละบท ฟังก่อน ฝึกแล้วค่อยใช้เอง'], [sp, 'แบบนี้แหละ ค่อย ๆ ทบต้นเหมือนเงินออม']])
  }
  const degs = Object.entries(pth?.degree || {}).filter(([, k]) => k > 0)
  if (degs.length) {
    const sp = by('bard', 'merchant')
    if (sp) add(1.2, [sp], [[sp, `ท่าน${me}ใส่ชุดบัณฑิตมาด้วย! รับปริญญาแล้วเหรอ`], ['hero', 'ยังอีกไกล ปริญญาเอกต้องจบครบสี่ภาษา'], [sp, 'งั้นข้าจะแต่งเพลงรอไว้ตอนวันรับปริญญาเอกเลย']])
  }
  if ((h?.learnt || 0) >= 50 && S.visitor == null) add(1, [by('banker', 'farmer')], [[by('banker', 'farmer'), `จำศัพท์ได้ ${fmt(h.learnt)} คำแล้ว ไปเที่ยวต่างประเทศได้สบาย`], ['hero', 'ตอนนี้กำลังหัดเขียนตัวอักษรด้วย']])
  // hunting, gear, relics and shadows
  if ((bag.shard || 0) >= 7) add(2, [by('banker', 'merchant')], [[by('banker', 'merchant'), `ท่านมีเศษทองคำ ${bag.shard} เศษแล้ว อีกนิดก็หลอมเป็น GOLD ได้`], ['hero', 'ครบ 10 เศษเมื่อไหร่จะหลอมทันที']])
  if (f?.eq?.shards >= 8 && S.smith) add(2, ['smith'], [['smith', 'เตาข้าร้อนแล้ว ลงค้อนเองไหม ถ้าตรงจังหวะสามครั้ง เหล็กจะเชื่อฟังขึ้นอีกนิด'], ['hero', 'แล้วถ้าพลาดล่ะ'], ['smith', 'ของไม่หาย แถมชิ้นนั้นจะตีง่ายขึ้นรอบหน้า เหล็กจำแรงมือคนได้']])
  if ((bag.mcrystal || 0) >= 3 && S.smith) add(2, ['smith'], [['smith', `คริสตัลเวท ${bag.mcrystal} ก้อนนั่น เอามาตีบวกอุปกรณ์ได้นะ`], ['hero', 'ถ้าเกิน +5 แล้วพลาด จะลดขั้นใช่ไหม'], ['smith', 'ใช่ แต่ไม่มีวันแตก ข้ารับประกัน']])
  if ((rpg.staminaLeft || 0) === 0) add(1, ['farmer'], [['farmer', 'ทีมกลับมาพักแล้ว พลังกายหมดเกลี้ยง'], ['hero', 'ทุกชั่วโมงได้คืน 1 แต้ม หรือไปทำวินัยเพิ่มก็ได้'], ['farmer', 'งั้นข้าว่าไปออกกำลังกายดีกว่า ได้ทั้งสุขภาพทั้งพลัง']])
  if (f2.mapMode === 'safe' || f2.mapMode === 'all') add(1, [by('guard', 'farmer')], [[by('guard', 'farmer'), 'ทีมวนล่าหลายแผนที่เลยนะช่วงนี้'], ['hero', `ตั้งให้ล่า${f2.mapMode === 'safe' ? 'เฉพาะที่ชนะ 70% ขึ้นไป' : 'ทุกแผนที่ที่สู้ไหว'}ไว้`]])
  if (Object.keys(f2.relics || {}).length && S.smith) add(1, ['smith'], [['smith', 'ของติดตัวที่ชาวเมืองทำให้ ใช้ดีไหม'], ['hero', 'ดีมาก อัปขั้นต่อได้ถ้ามีวัสดุครบ']])
  if ((rpg.shadowSlots || 0) > (f2.shadowWorn || []).length && Object.keys(f2.shadows || {}).length) add(1, ['merchant'], [['merchant', 'ช่องทหารเงายังว่างอยู่นะ ไม่ส่งออกรบเหรอ'], ['hero', 'จริงด้วย ไปจัดทีมที่แท็บ Party ก่อน']])
  // the town itself
  const T = rpg.town || {}
  const empty = (T.plots || []).filter((b) => !b).length
  if (empty > 0) add(1, ['farmer'], [['farmer', `ที่ดินว่างอีก ${empty} แปลงนะ จะสร้างอะไรดี`], ['hero', 'ฟาร์มหรือบ้านพักน่าจะคุ้มก่อน'], ['farmer', 'ฟาร์มสร้างได้ถึง 3 แปลง ข้าช่วยดูแลให้']])
  if ((T.npcSlots || 0) > (T.npcs || []).length) add(1, ['merchant'], [['merchant', 'โรงเตี๊ยมยังมีห้องว่าง จ้างคนมาช่วยงานเมืองไหม'], ['hero', 'ขอดูก่อนว่าใครให้โบนัสอะไร']])
  if (T.happiness != null && T.happiness < 40) add(2, [by('bard', 'farmer')], [[by('bard', 'farmer'), 'ชาวเมืองดูเหงา ๆ นะช่วงนี้'], ['hero', 'เดี๋ยวหาของตกแต่งกับนักกวีมาเพิ่มความสุข']])
  if ((rpg.happyBonusToday || 0) > 0) add(2, [by('bard', 'farmer')], [[by('bard', 'farmer'), `เมืองเราครึกครื้น ทีมเลยได้พลังกายเพิ่มวันนี้ ${rpg.happyBonusToday} แต้ม`], ['hero', 'ความสุขของชาวเมืองช่วยทีมได้จริง ๆ'], [by('bard', 'farmer'), 'ของตกแต่งกับ NPC ที่จ้างมาช่วยเพิ่มความสุขนะ']])
  if (T.happiness >= 70) add(1, ['merchant', 'farmer'], [['merchant', 'ช่วงนี้ชาวเมืองยิ้มกันทั้งวันเลย'], ['farmer', 'เมืองสุข รายได้เมืองก็ดี ทีมก็มีแรงล่ามากขึ้น'], ['hero', 'งั้นต้องรักษาความสุขไว้ให้ดี']])
  // เขตแกนผลึกเวท, item rarity and special skills
  const core = f.core || {}
  if ((f.bossKills?.shadow || 0) > 0 && !core.packs) add(3, [by('mage', 'guard', 'bard')], [[by('mage', 'guard', 'bard'), 'แนวผลึกที่เห็นจากหอคอยปราสาทลอดออกไปทางเหนือ เลยขอบแผนที่กิลด์ไปอีก'], ['hero', 'ร่องผานั่นสินะ ข้าจะไปดูให้เห็นกับตา'], [by('mage', 'guard', 'bard'), 'ระวังด้วย ข่าวว่ามอนสเตอร์ที่นั่นเรืองแสงทุกตัว และไม่เคยเดินมาตัวเดียว']])
  const nmStars = nmTotal(f)
  if (!nmStars && rpg.level >= NM_LEVEL && Object.values(f.bossKills || {}).some((v) => v > 0)) add(3, [by('bard', 'mage', 'guard')], [[by('bard', 'mage', 'guard'), 'มีคนเล่าว่าบอสที่ท่านล้มไปแล้ว ยังตามมาในความฝันของแผนที่นั้น'], ['hero', 'แผนที่ฝันร้ายสินะ ตัวมันเก่งขึ้นตามจำนวนดาว'], [by('bard', 'mage', 'guard'), 'ของดรอปเหมือนเดิม แต่บันทึกกับแสงติดตัวหาที่อื่นไม่ได้']])
  if (nmStars > 0) add(2, [by('bard', 'mage')], [[by('bard', 'mage'), `ข้านับให้แล้ว ท่านเก็บดาวจากฝันร้ายได้ ${nmStars} ดวง`], ['hero', 'ตื่นมาทุกครั้งก็ยังจำทางได้ เพราะจดไว้'], [by('bard', 'mage'), 'หน้าใหม่ในบันทึกฝันร้าย ข้าขอยืมอ่านนะ']])
  { const s0 = nmStar(f, MAP_BY_ID[f.map], rpg.level), L = NM_LAWS[nmLaw(s0, f.map)], k = by('bard', 'mage', 'guard'); if (L) add(3, [k], [[k, `ฝันร้าย ${s0} ดาวคืนนี้มีกฎ “${L.th}” นะ`], ['hero', 'ต้องเปลี่ยนท่าทีให้ตรงก่อนใช่ไหม'], [k, L.d]]) }
  { // monsters living with the hero, the sky and the pinball table
    const rg = f.ring, own = Object.keys(rg?.own || {}), t0 = MON_BY_ID[rg?.team?.[0]]?.name, sky = f.act?.arcade?.sky?.best || 0, pin = f.act?.arcade?.pinball?.best || 0
    if (own.length) add(2, [by('farmer', 'guard')], [[by('farmer', 'guard'), `เห็น${t0 || 'มอน'}เดินตามท่านต้อย ๆ ตอนแรกข้าตกใจ เดี๋ยวนี้มันมาขอผลไม้ข้าทุกเช้า`], ['hero', 'มันโตขึ้นทุกวันที่ข้าทำสิ่งที่ตั้งใจไว้'], [by('farmer', 'guard'), 'เลี้ยงมอนก็เหมือนปลูกข้าวสินะ ดูแลนิดเดียวแต่ทุกวัน']])
    if ((rg?.ladder?.crowns || 0) > 0) add(1, [by('bard', 'guard')], [[by('bard', 'guard'), 'แชมป์สังเวียนเดินผ่านมา เด็ก ๆ วิ่งตามกันเป็นแถว'], ['hero', 'ทีมข้าเก่ง ข้าแค่คอยบอกจังหวะ'], [by('bard', 'guard'), 'คนที่รู้จังหวะนั่นแหละหายาก']])
    const best = (k) => f.act?.arcade?.[k]?.best || 0
    if (best('kart') > 0) add(1, [by('merchant', 'guard')], [[by('merchant', 'guard'), 'เมื่อวานเสียงล้อลั่นไปถึงหน้าประตูเมือง ท่านแข่งรถกับมอนอีกแล้วใช่ไหม'], ['hero', 'พวกมันเข้าโค้งเก่งขึ้นทุกวัน ข้าเลยต้องดริฟต์ให้นานกว่า'], [by('merchant', 'guard'), 'ดริฟต์อะไรข้าไม่รู้จัก แต่คราวหน้าอย่าดริฟต์ผ่านแผงไข่ก็พอ']])
    if (best('pot') > 0) add(1, [by('alchemist', 'farmer')], [[by('alchemist', 'farmer'), 'หม้อเดือดปุด ๆ ของท่านนี่ เกือบล้นมากี่รอบแล้ว'], ['hero', 'เกือบทุกรอบ แต่ยังรวมทันทุกครั้ง'], [by('alchemist', 'farmer'), 'ปรุงยาก็เหมือนเก็บเงิน ใจร้อนเมื่อไรก็ล้นเมื่อนั้น']])
    if (best('blade') > 0) add(1, [by('smith', 'guard')], [[by('smith', 'guard'), 'ดาบที่ท่านตีเมื่อวานคมดี แต่ข้าเห็นรอยร้าวนะ'], ['hero', 'ข้าขอตีอีกทีเดียว แล้วก็อีกทีเดียว'], [by('smith', 'guard'), 'รู้จักพอตอนยังไม่ร้าว นั่นแหละฝีมือ']])
    if (best('swarm') > 0) add(1, [by('guard', 'bard')], [[by('guard', 'bard'), 'ข้าเห็นท่านโดนมอนล้อมทั้งฝูงกลางทุ่ง แต่ท่านกลับยิ้ม'], ['hero', 'เดินไปเรื่อย ๆ ทีละก้าว วงล้อมก็เปิดเอง'], [by('guard', 'bard'), 'ฟังดูเหมือนวิธีผ่านวันที่งานท่วมหัวเลยนะ']])
    if (Object.keys(f.herb?.plots || {}).length > 0) add(1, [by('farmer', 'alchemist')], [[by('farmer', 'alchemist'), 'เดี๋ยวนี้ท่านจับจอบเองแล้วรึ แถวสมุนไพรดูเป็นระเบียบขึ้นเยอะ'], ['hero', 'ได้ลงมือเองแล้วรู้สึกว่ามันเป็นของเราจริง ๆ'], [by('farmer', 'alchemist'), 'ดินจำมือคนที่ดูแลมันได้เสมอ']])
    if (Object.values(f.bossKills || {}).some((n) => n >= 3)) add(1, [by('farmer', 'bard')], [[by('farmer', 'bard'), 'ทุ่งที่ท่านไปล่าบ่อย ๆ เมื่อก่อนซีดไปทั้งแถบ เดี๋ยวนี้ดอกไม้ขึ้นเต็มเลย'], ['hero', 'ข้าไม่ได้ปลูกสักต้น แค่กลับไปทุกวัน'], [by('farmer', 'bard'), 'ที่ไหนมีคนกลับไปหา ที่นั่นก็มีสีสันขึ้นมาเอง']])
    if ((f.act?.progress?.trail?.xp || 0) > 0) add(1, [by('guild', 'merchant', 'guard')], [[by('guild', 'merchant', 'guard'), 'พลั่วท่านบิ่นอีกแล้ว ขุดเจอหินหรือเจอหีบล่ะรอบนี้'], ['hero', 'เจอหินก่อนทุกที ถึงได้รู้ว่าขุดถูกที่'], [by('guild', 'merchant', 'guard'), 'คนส่วนใหญ่เลิกขุดตอนเจอหินนั่นแหละ']])
    if (sky > 0) add(1, [by('guard', 'bard')], [[by('guard', 'bard'), 'เมื่อคืนฝูงเงาบนฟ้าหายไปทั้งแถบ ฝีมือท่านกับมังกรใช่ไหม'], ['hero', 'ข้าแค่บินหลบให้ทัน ที่เหลือมันบินเข้ามาหาเอง']])
    if (pin > 0) add(1, [by('merchant', 'smith')], [[by('merchant', 'smith'), 'โต๊ะพินบอลผลึกเวทนั่นใครเล่นก็วางมือไม่ลง'], ['hero', 'ลูกจะหล่นก็ปล่อยให้หล่น รอบใหม่เริ่มได้เสมอ'], [by('merchant', 'smith'), 'พูดเหมือนคนที่เพิ่งหล่นไปสามลูก']])
  }
  { // คลังช่าง (bench.js): what the games gave and what he made of it
    const bn = BN.benchOf(f), w = bn.wp[bn.on], dk = BN.drinkOn(f, todayBkk()), full = BN.GAMES.filter((g) => BN.starsIn(f, g) >= 24).length, bits = Object.values(bn.it).reduce((s, n) => s + n, 0), near = Object.entries(bn.part).find(([, n]) => n >= BN.GEAR_PARTS)
    if (w) add(2, [by('smith', 'guard')], [[by('smith', 'guard'), `${w.name ? `“${w.name}” ` : ''}${BN.WEAPONS[w.k].th}ธาตุ${BN.ELEMENTS[w.el].th}เล่มนั้น เสียงตอนชักออกมายังก้องในหูข้าอยู่เลย`], ['hero', w.lv >= 5 ? 'ลงอาคมจนสุดทางแล้ว มันรู้ใจข้ามากกว่าข้าเอง' : 'ยังลงอาคมได้อีก ข้าเก็บฝุ่นดาวทีละนิด'], [by('smith', 'guard'), 'ของที่ทำเองกับมือ ใช้แล้วไม่เหมือนของที่เก็บได้หรอก']])
    if (dk) add(3, [by('alchemist', 'farmer')], [[by('alchemist', 'farmer'), `กลิ่น${BN.POTIONS[dk.k].th}ลอยมาแต่ไกล วันนี้ออกล่าเต็มที่สินะ`], ['hero', 'ขวดเดียวพอ เก็บที่เหลือไว้วันที่ต้องใช้จริง']])
    if (near) add(3, [by('smith')], [[by('smith'), `ชิ้นส่วนชุด${MAP_BY_ID[near[0]]?.name || ''}ของท่านครบแล้วนะ จะประกอบเป็นชิ้นไหนดี`], ['hero', 'ขอเลือกเองทีเดียว ไม่ต้องลุ้นจากมอนอย่างเดียวแล้ว'], [by('smith'), 'ถ้าท่านลงค้อนเองด้วย ข้าว่าได้ของดีกว่าให้ข้าทำ']])
    if (bn.made > 0) add(1, [by('smith', 'merchant')], [[by('smith', 'merchant'), `ชุดที่ท่านประกอบเองออกมา ${bn.made} ชิ้นแล้ว มีคนมาถามซื้อด้วย`], ['hero', 'ไม่ขายหรอก ทุกชิ้นข้ารู้ว่าได้มาจากวันไหน']])
    const laidOn = BN.GAMES.find((g) => BN.treeOf(f, g).some((l) => l >= 3))
    if (laidOn) add(1, [by('bard', 'teacher', 'guard')], [[by('bard', 'teacher', 'guard'), 'ข้าเห็นท่านนั่งย้ายดาวในผังไปมาอยู่นาน ตกลงเลือกสายไหน'], ['hero', 'เลือกสายที่ถนัดก่อน ไม่ชอบก็ย้ายได้ ดาวไม่หายไปไหน'], [by('bard', 'teacher', 'guard'), 'ครบทุกสายไม่ได้สินะ แบบนี้แหละถึงได้คิด']])
    if (full > 0) add(1, [by('bard', 'guard')], [[by('bard', 'guard'), `มีเกมที่ท่านเก็บดาวครบทุกด่านแล้ว ${full} เกม ข้าจดไว้ในเพลงแล้วนะ`], ['hero', 'ดวงสุดท้ายยากสุด แต่ก็จำได้แม่นสุด']])
    if (rpg.level >= 2) add(0.6, [by('merchant', 'farmer')], [[by('merchant', 'farmer'), 'เมื่อวานข้าเดินสวนกับทีมเจ้ากลางทาง โบกมือให้เห็นไหม'], ['hero', 'เห็นสิ พวกเรากำลังพักรอบกองไฟอยู่เลย'], [by('merchant', 'farmer'), 'ถ้าเห็นรอยเท้าใหญ่ ๆ บนพื้น แปลว่าบอสอยู่ไม่ไกลแล้วนะ']])
    if (f.act?.runs?.craft) add(1, [by('smith', 'merchant')], [[by('smith', 'merchant'), 'ลูกค้ามาถามถึงอาวุธ 3 เล่มที่สั่งไว้'], ['hero', 'ตีอยู่ วันละเล่ม ใน Blade Forge'], [by('smith', 'merchant'), 'อ่านให้ดีว่าเขาอยากได้แบบไหน แล้วค่อยยกค้อน']])
    if (!bits && rpg.level >= 3) add(1, [by('merchant', 'smith')], [[by('merchant', 'smith'), 'เกมในกิจกรรมมีของให้เก็บกลับมาทุกวัน วันละไม่กี่รอบ ทำสิ่งที่ตั้งใจไว้ครบก็ได้รอบเพิ่ม'], ['hero', 'เล่นแล้วได้ของมาใช้ต่อสินะ ค่อยน่าแวะหน่อย']])
  }
  if ((f.act?.chase?.stars || 0) > 0) add(1, [by('bard', 'guard')], [[by('bard', 'guard'), `ท่านชนะสถิติตัวเองครบสามเกมมาแล้ว ${f.act.chase.stars} สัปดาห์`], ['hero', 'คู่แข่งที่ตามทันยากที่สุดคือตัวเองเมื่อสัปดาห์ก่อน']])
  if ((f.souv || []).length > 0) add(1, [by('smith', 'farmer', 'guard')], [[by('smith', 'farmer', 'guard'), 'รูปปั้นหน้าเมืองนั่นสลักได้เหมือนตัวจริงจนเด็ก ๆ ไม่กล้าเดินผ่าน'], ['hero', 'เดินผ่านได้ ตัวจริงไม่อยู่ที่นั่นแล้ว']])
  if ((core.wins || 0) > 0) add(2, [by('guard', 'bard')], [[by('guard', 'bard'), `ได้ยินว่าทีมท่านล้มของเรืองแสงในเขตแกนไปแล้ว ${core.wins.toLocaleString()} ตัว`], ['hero', 'มันมากันเป็นฝูง ตัวหลังรอจังหวะให้เราเหนื่อยก่อน'], [by('guard', 'bard'), 'งั้นก็อย่าฝืนสู้ทั้งฝูงตอนพลังเหลือน้อยนะ ถอยแล้วกลับไปใหม่ได้เสมอ']])
  if ((core.warden || 0) > 0) add(3, [by('smith', 'guard')], [[by('smith', 'guard'), 'ตัวหนีบทองเหลืองบนหัวใจผลึกนั่น ช่างที่ทำต้องฝีมือสูงมาก'], ['hero', 'ในโรงช่างกลางผามีเครื่องมือวางเรียงไว้เหมือนเจ้าของยังใช้ทุกวัน'], [by('smith', 'guard'), 'ช่างที่ดีไม่ทิ้งเครื่องมือหรอก เขาคงยังอยู่ที่นั่น']])
  if ((core.aranWins || 0) > 0) add(3, [by('apprentice', 'bard')], [[by('apprentice', 'bard'), 'ปิ่นเขียนชื่อน้องสาวของอารันไว้ในสมุดแล้วนะ'], ['hero', 'ยังไม่มีใครรู้ว่าเสียงในแกนคือเธอจริงหรือเปล่า'], [by('apprentice', 'bard'), 'บางเรื่องก็ต้องให้เวลาค่อย ๆ หาคำตอบ เหมือนการจดบัญชีทีละวันนั่นแหละ']])
  if (Object.keys(f.bag || {}).some((k) => k === 'shard' || k === 'star')) add(1, [by('banker', 'guard')], [[by('banker', 'guard'), 'กรอบสีทองในกระเป๋าท่านคือของระดับ Legendary เก็บไว้ดี ๆ'], ['hero', 'กรอบเทาคือ Common เขียว Uncommon ฟ้า Rare ม่วง Epic ทอง Legendary ใช่ไหม'], [by('banker', 'guard'), 'ถูกต้อง ตัวเรืองแสงให้ของกรอบเทากับเขียวเยอะขึ้น แต่ของกรอบทองยังหายากเท่าเดิม']])
  // legendary skills from real habits: awake / asleep (never scolding)
  for (const L of (rpg.legends || []).filter((x) => x.tier > 0)) {
    if (L.awake) add(2, [by('guard', 'bard', 'farmer')], [[by('guard', 'bard', 'farmer'), `สกิลตำนาน “${L.name}” ตื่นเต็มที่เลยนะช่วงนี้`], ['hero', `ก็แค่${L.from}ต่อเนื่องทุกวัน มันเลยติดตัวมาถึงสนามล่า`], [by('guard', 'bard', 'farmer'), 'ทำต่อไปแบบนี้แหละ ไม่ต้องรีบ']])
    else add(1, [by('bard', 'farmer')], [[by('bard', 'farmer'), `ช่วงนี้ “${L.name}” ดูง่วง ๆ ไปนิดนะ`], ['hero', `ไม่เป็นไร ขอ${L.from}อีกสัก ${Math.max(1, 4 - L.week)} วันก็ตื่นแล้ว`], [by('bard', 'farmer'), 'พักบ้างก็ได้ วันไหนพร้อมค่อยกลับมาทำ']])
  }
  // parallel selves (language degrees)
  const par = rpg.parallel?.on || []
  if (par.length) add(2, [by('teacher', 'apprentice', 'bard')], [[by('teacher', 'apprentice', 'bard'), `เมื่อวานข้าเห็นคนหน้าเหมือนท่านเดินออกมาจากประตูแสง ใส่ชุดแบบ${par[par.length - 1].world.replace('โลกแห่ง', '')}`], ['hero', `นั่นคือข้าจาก${par[par.length - 1].world} ทุกภาษาที่เรียนจบเปิดทางให้อีกคนมาช่วย`], [by('teacher', 'apprentice', 'bard'), 'งั้นเรียนให้ครบสี่ภาษา ทั้งสี่คนคงมาพร้อมกันได้']])
  // prosperity (happiness above 100)
  const pt = rpg.town?.prosperTier || 0
  if (pt >= 1) add(1, [by('merchant', 'bard')], [[by('merchant', 'bard'), 'ธงสีพวกนี้ใครแขวนกันนะ เมืองคึกคักขึ้นเยอะเลย'], ['hero', 'ความสุขเต็มแล้วยังแต่งเมืองต่อ ทุกชิ้นกลายเป็นความรุ่งเรือง'], [by('merchant', 'bard'), 'พ่อค้าการ์ดวันอาทิตย์เลยยอมลดราคาให้ ฮ่า ๆ']])
  if (pt >= 2) add(2, [by('merchant', 'guard')], [[by('merchant', 'guard'), 'คาราวานนักเดินทางแวะเมืองเราทุกสัปดาห์แล้วนะ ของหายากทั้งนั้น'], ['hero', 'ชื่อเสียงเมืองไปไกลกว่าที่คิด'], [by('merchant', 'guard'), 'ของเปลี่ยนทุกวันจันทร์ อย่าลืมแวะดู']])
  if (pt >= 3) add(3, [by('bard', 'farmer')], [[by('bard', 'farmer'), 'โคมทองแขวนทั้งเมือง คนเดินทางเรียกที่นี่ว่านครตำนานแล้วนะ'], ['hero', 'เริ่มจากที่ดินว่าง ๆ แปลงเดียวเอง'], [by('bard', 'farmer'), 'ทุกเช้าข้ารู้สึกมีแรงขึ้นเลย']])
  const specials = (rpg.achievements || []).filter((a) => a.life && a.special && (a.unlockedAt || a.ready))
  if (specials.length) add(2, [by('guard', 'bard')], [[by('guard', 'bard'), `ได้ข่าวว่าท่านได้สกิลพิเศษ “${SPECIALS[specials[specials.length - 1].special]?.name || 'ใหม่'}” จากวินัยในชีวิตจริง`], ['hero', 'ทำสิ่งเดิมทุกวันจนครบ สุดท้ายมันก็ติดตัวมาถึงสนามล่า'], [by('guard', 'bard'), 'นั่นแหละที่ข้านับถือ']])
  if ((rpg.huntXpToday || 0) > 0) add(1, [by('guard', 'farmer')], [[by('guard', 'farmer'), `วันนี้ทีมได้ประสบการณ์จากการล่า ${rpg.huntXpToday.toLocaleString()} EXP แล้ว`], ['hero', 'ทุกคนที่ออกล่าด้วยกันได้เท่ากัน ใครเลเวลขึ้นก็ได้แต้มสกิลของสายตัวเอง'], [by('guard', 'farmer'), 'ส่วนวินัยในชีวิตจริงยังเป็นพลังกายให้ทีมออกล่าได้มากขึ้นนะ']])
  if (rpg.world?.birthday?.week) add(3, ['farmer', 'merchant'], [['farmer', `สัปดาห์นี้ทั้งเมืองฉลองวันเกิดท่าน${me}!`], ['merchant', 'ข้าลดราคาให้วันเดียว ฮ่า ๆ'], ['hero', 'ขอบคุณทุกคนมาก ปีนี้จะดีกว่าปีที่แล้ว']])
  if ((rpg.gold || 0) >= 1 && rpg.exchangeRate) add(1, [by('banker', 'merchant')], [[by('banker', 'merchant'), `ตอนนี้เรตแลก GOLD อยู่ที่ ${fmt(rpg.exchangeRate)} FIAT`], ['hero', 'ทองหายาก เก็บไว้ใช้กับของสำคัญ']])

  // ---------- Financial Waterfall: phase, emergency wallet, freedom, card burden (waterfall.js) ----------
  const F = rpg.fin
  if (F) {
    const sp = by('banker', 'merchant')
    if (F.phase === 1) add(2, [sp], [[sp, `ตอนนี้ยังอยู่ขั้นการเงิน 1 นะ เงินสำรองไม่ถึงเดือน เงินเข้าครั้งหน้าแบ่งครึ่งเข้ากระเป๋าสำรองก่อน`], ['hero', 'ไม่ลงทุนเลยเหรอ'], [sp, 'ยังก่อน ต้องมีเกราะสักเดือนก่อน แล้วระบบจะเริ่มแบ่งไปลงทุนเอง']])
    else add(2, [sp], [[sp, `ท่านอยู่ขั้นการเงิน ${F.phase} “${F.P.name}” แล้ว เงินสำรองพอใช้ ${F.unknown ? 'ยังบอกไม่ได้ (ยังไม่มีรายจ่ายให้คิด)' : F.months >= 99 ? 'อีกนาน' : F.months.toFixed(1) + ' เดือน'}`], ['hero', 'ทีมเลยมีแรงล่ามากขึ้นด้วย'], [sp, 'ใช่ เงินจริงมั่นคง ทีมก็ไม่ต้องกังวล']])
    if (!F.emergencyWallets.length) add(3, [by('guard', 'merchant')], [[by('guard', 'merchant'), 'ข้าเห็นว่าท่านยังไม่มีกระเป๋าเงินสำรองฉุกเฉินแยกไว้'], ['hero', 'สร้างได้ที่หน้ากระเป๋าใช่ไหม'], [by('guard', 'merchant'), 'ใช่ เงินกันชำระหนี้กับเงินสำรองต้องแยกกัน จะได้ไม่หยิบผิดตอนฉุกเฉิน']])
    if (F.highDebt.length) add(3, ['smith'], [['smith', `หนี้ ${F.highDebt[0].name} ดอก ${F.highDebt[0].apr}% ต่อปีนั่น ร้อนกว่าเตาข้าอีก`], ['hero', 'เลยควรโปะก่อนลงทุนสินะ'], ['smith', 'ดับไฟก่อน แล้วค่อยตีเหล็กชิ้นใหม่']])
    if (F.fiPct >= 0.01) add(1, ['teacher'], [['teacher', `ข้าคำนวณให้แล้ว ท่านเดินมาได้ ${Math.round(F.fiPct * 100)}% ของทางสู่อิสรภาพทางการเงิน`], ['hero', 'อีกไกลแต่เห็นปลายทางแล้ว'], ['teacher', 'ปลายทางที่เห็นได้ เดินง่ายกว่าเสมอ']])
  }
  const swiped = (rpg.bosses || []).find((b) => b.account?.type === 'credit' && b.active && !b.overdue)
  if (swiped) add(2, [by('guard', 'farmer')], [[by('guard', 'farmer'), `มังกรดอกเบี้ยตัวใหญ่ขึ้นทุกครั้งที่รูดบัตรนะ ตอนนี้ ${privacyless(swiped.hp)}`], ['hero', 'แต่เงินกันชำระหนี้ครบอยู่แล้ว'], [by('guard', 'farmer'), 'ดีแล้ว จ่ายตามรอบมันก็หายไป อย่าปล่อยให้เลยกำหนดก็พอ']])

  // ---------- quest board, NPC levels, hunting mastery (npcQuest.js) ----------
  const qReady = [...(rpg.npcQuests?.weekly || []), ...(rpg.npcQuests?.story || [])].find((q) => q.ready)
  if (qReady) add(3, ['guild'], [['guild', `ของสำหรับเควสต์ “${qReady.name}” ครบแล้วนะ ส่งได้ที่กระดานเควสต์`], ['hero', 'ไม่ต้องขายของพวกนี้ทิ้งสินะ'], ['guild', 'ใช่ ของจากหัวหน้ากับบอสมีค่ากว่าเหรียญไม่กี่เหรียญเยอะ']])
  // camp: resting or working
  if (rpg.camp?.on) {
    const wk = Object.values(rpg.camp.work || {}).filter(Boolean).length
    add(3, ['guard'], [['guard', wk ? 'ได้ยินว่าทีมเจ้าตั้งแคมป์ทำงานกันอยู่ ระวังมอนสเตอร์มาด้อมดูด้วยนะ' : 'ทีมเจ้าตั้งแคมป์พักอยู่ใช่ไหม พักให้เต็มที่ เดี๋ยวค่อยออกล่าใหม่'], ['hero', `วันนี้พักฟื้นได้ +${rpg.camp.restGot || 0} แล้ว เก็บแรงไว้ ${rpg.staminaLeft || 0} พร้อมเมื่อไรค่อยออกไป`]])
    if (rpg.camp.asleep && S.healer) add(3, ['healer'], [['healer', 'นอนหลับจริงระหว่างตั้งแคมป์ ร่างกายฟื้นเร็วกว่าปกติเท่าตัวเลยนะ'], ['hero', 'งั้นคืนนี้ขอนอนยาว ๆ พรุ่งนี้ค่อยลุย']])
  }
  if ((rpg.camp?.meals || 0) > 0) add(2, ['baker'], [['baker', 'เจ้าทำอาหารเก็บไว้ในแคมป์ด้วยเหรอ กินก่อนออกล่าจะมีแรงขึ้นนะ'], ['hero', `ยังเหลือ ${rpg.camp.meals} จาน ไว้กินตอนสู้`]])
  // equipment: drops, the museum
  const eqB = rpg.eq?.bag || [], eqBest = eqB.reduce((m, x) => (!m || x.r > m.r ? x : m), null)
  if (eqBest && eqBest.r >= 3) add(3, ['smith'], [['smith', 'ข้าได้ยินว่าเจ้าได้ของระดับ Legendary มา เอามาให้ข้าดูหน่อย'], ['hero', 'ถ้าวันหนึ่งได้ทำพิธี Immortal สำเร็จ ข้าจะเอาไปตั้งในพิพิธภัณฑ์'], ['smith', 'งั้นเก็บเศษอุปกรณ์ไว้เยอะ ๆ นะ พิธีนั้นกินเศษไม่น้อยเลย']])
  else if (eqB.length) add(1, ['smith'], [['smith', 'ของที่ไม่ได้ใช้อย่าทิ้งเฉย ๆ ย่อยเป็นเศษอุปกรณ์ไว้สุ่มออปชันได้'], ['hero', 'บรรทัดไหนดีแล้วข้าจะล็อกไว้ สุ่มแค่ที่เหลือ']])
  if (Object.keys(rpg.eq?.museum || {}).length) add(2, ['bard'], [['bard', 'พิพิธภัณฑ์ของเราเริ่มมีของ Immortal มาตั้งแล้ว ผู้คนมาต่อแถวดูกันเลย'], ['hero', 'ยังมีเงาดำอีกหลายช่องที่รอให้เติม']])
  // weekly board: pick your own map, and the guild's lucky wheel
  const hard = (rpg.npcQuests?.weekly || []).find((q) => !q.done && q.win != null && q.win < 0.5)
  if (hard) add(3, ['guild'], [['guild', `เควสต์ “${hard.name}” อยู่ที่${MAP_BY_ID[hard.map]?.name || 'แมพที่ยาก'}นะ ตอนนี้ทีมเจ้าชนะที่นั่นได้ไม่ถึงครึ่ง`], ['hero', 'งั้นข้าขอเปลี่ยนไปส่งที่แมพที่สู้ไหวก่อน'], ['guild', 'ได้เลย แตะเควสต์บนกระดานแล้วเลือกแมพเอง แมพยากกว่าค่อยให้รางวัลมากกว่า']])
  const spun = (rpg.npcQuests?.weekly || []).map((q) => q.done?.spin).find((x) => x && (x.k === 'gold' || x.k === 'shard'))
  if (spun) add(3, ['guild'], [['guild', spun.k === 'gold' ? 'เข็มหยุดช่อง GOLD จริงด้วย เจ้าช่วยตรวจตรารางวัลกับข้าหน่อย ข้าจะได้ลงสมุดถูกช่อง' : 'เข็มหยุดที่เศษทองคำ เก็บรวมกับเศษที่มีไว้ได้เลย'], ['hero', spun.k === 'gold' ? 'ได้ GOLD แล้ว ข้าจะเก็บไว้กับเหรียญที่กันไว้พัฒนาเมือง' : 'ข้าจะเก็บเศษนี้ไว้แลกตอนรวมครบ']])
  else add(1, ['guild'], [['guild', 'พอส่งเควสต์รายสัปดาห์ช่องไหนครบ ก็มาหมุนวงล้อของช่องนั้นได้หนึ่งครั้ง'], ['hero', 'ถ้าหา GOLD หรือเศษทอง ต้องดูวงไหนล่ะ'], ['guild', 'วงล้อภารกิจบอสวงเดียวเลย ส่วนใหญ่จะได้ของใช้กับ FIAT เหมือนเดิม']])
  const upNpc = (rpg.town.npcs || []).find((id) => (rpg.town.npcLv?.(id) || 1) >= 2 && S[id])
  if (upNpc) add(2, [upNpc], [[upNpc, `ขอบคุณที่ช่วยหาของมาให้ ตอนนี้ข้าทำงานได้ดีขึ้นแล้ว (ขั้น ${rpg.town.npcLv(upNpc)})`], ['hero', 'ของจากการล่าเอามาใช้แบบนี้ดีกว่าขายทิ้ง'], [upNpc, 'ข้าก็คิดอย่างนั้น']])
  const mast = Object.entries(f.dex || {}).map(([id, n]) => ({ m: MON_BY_ID[id], n })).filter((x) => x.m && x.m.map !== 'core' && x.n >= ({ normal: 100, elite: 25, boss: 10 }[x.m.kind] || 100)).sort((a, b) => b.n - a.n)[0]
  if (mast) add(2, ['guild'], [['guild', `ล่า${mast.m.name}ไปแล้ว ${fmt(mast.n)} ตัว ตอนนี้ทีมอ่านท่าทางมันออกหมดแล้ว`], ['hero', 'เลยสู้ตัวนี้ง่ายขึ้นใช่ไหม'], ['guild', 'ใช่ ดูขั้นความเชี่ยวชาญได้ในสมุดมอนสเตอร์']])

  // ---------- villagers among themselves ----------
  add(1, ['merchant', 'farmer'], [['merchant', 'ลุง ซื้อจอบใหม่ไหม รุ่นล่าสุดเลย'], ['farmer', "จอบนี่ช่างคนเดิมทำจากแร่เหมืองรุ่นก่อนปิดงาน ข้าจะเอาไปให้เขาซ่อมด้าม"], ['merchant', 'ลุงไม่เคยซื้ออะไรจากข้าเลย!'], ['farmer', "ข้ายังซื้อแป้งจากเจ้าอยู่นี่นา แต่ต้องเก็บให้พ้นเป็ดก่อนถึงจะได้กิน"]])
  if (S.bard) add(1, ['bard', 'guard'].filter((id) => S[id]).length === 2 ? ['bard', 'guard'] : ['bard'], S.guard
    ? [['bard', '♪ ทหารยามยืนตรง ไม่เคยง่วง ไม่เคยหลับ ♪'], ['guard', 'หยุดแต่งกลอนแซวข้าได้แล้ว!'], ['bard', '♪ แต่ตอนบ่ายแอบงีบ ข้าเห็นนะ ♪'], ['hero', 'ฮ่า ๆ ทั้งสองคนพักบ้างก็ได้']]
    : [['bard', `♪ ท่าน${me}ผู้กล้า เก็บเงินทีละน้อย ♪`], ['hero', 'เพลงนี้เพราะดีนะ'], ['bard', 'ข้าแต่งให้ท่านโดยเฉพาะ ฟรี ไม่คิดเงิน!']])
  if (S.fisher && S.baker) add(1, ['fisher', 'baker'], [['fisher', 'วันนี้ได้ปลามาหลายตัว แลกขนมปังไหม'], ['baker', 'ตกลง! ไม่ต้องใช้เงินสักบาท'], ['hero', 'แลกของกันแบบนี้ก็ประหยัดดีนะ']])
  if (S.banker) add(1, ['banker', 'merchant'], [['merchant', 'ท่านนายธนาคาร ฝากเงินได้ดอกเท่าไหร่'], ['banker', 'ตามเงื่อนไขธนาคารเมืองเรา ข้าจดไว้ให้ตรวจทุกครั้งที่เก็บรายได้'], ['merchant', 'ช้าไปสำหรับข้า'], ['banker', 'เร็วช้าอย่างเดียวบอกไม่ได้ ต้องดูด้วยว่ากำลังไปไหนและรับอะไรไหว']])
  if (S.apprentice) add(1, ['apprentice'], [['apprentice', `คุณ${me}คะ ดูเชือกที่วาดไว้เส้นนี้สิ คนขับเกวียนจดว่าเป็นกับดัก แต่ฟินบอกว่าเส้นที่แขวนหม้อมีไว้บอกว่ามีแขกมา`], ['hero', "งั้นต้องดูให้รู้ว่าเส้นไหนมีไว้ทำอะไร"], ['apprentice', "นั่นสิคะ ครูถามว่าปิ่นเคยเห็นกับตาหรือยัง ปิ่นเลยต้องลบตั้งสามหน้า"]])
  if ((rpg.gold || 0) >= 5) add(1, ['merchant'], [['merchant', `ท่านมีทอง ${rpg.gold} เหรียญเลยเหรอ`], ['hero', 'ค่อย ๆ เก็บมาจากวินัยทั้งนั้น'], ['merchant', 'ข้าขายของได้เป็นปียังไม่มีเท่านั้นเลย']])
  add(1, ['alchemist'], [['alchemist', 'สมุนไพรที่ท่านเก็บมาข้าตากไว้หลังร้านแล้ว กลิ่นแรงไปหน่อยนะ'], ['hero', 'ทำยาฟื้นพลังได้กี่ขวดล่ะ'], ['alchemist', 'ดูที่ตลาด แท็บชาวเมืองประดิษฐ์เลย ปุ่มเขียวคือทำได้ทันที']])
  add(1, ['guild', 'hero'], [['guild', 'นักล่าที่เก่งไม่ใช่คนที่ล่าเร็ว แต่คือคนที่กลับมาทุกวัน'], ['hero', 'เหมือนออมเงินเลยนะ'], ['guild', 'ใช่ ทีละน้อยแต่ไม่หยุด']])
  add(1, ['tailor'], [['tailor', 'ผ้าจากการล่าครั้งก่อนสีสวยมาก ข้าเก็บไว้ทำชุดให้ท่าน'], ['hero', 'ชุดใหม่ช่วยล่าไหม'], ['tailor', 'ชุดจากร้านข้าเพื่อความสวยงามเป็นหลัก แต่บางชุดมีความสามารถติดตัวนะ ดูในร้านได้']])
  add(1, ['teacher'], [['teacher', 'วันนี้เรียนภาษาหรือยัง ห้องสมุดเปิดรออยู่'], ['hero', 'วันนี้เหนื่อยหน่อย เอาแค่สามนาทีได้ไหม'], ['teacher', 'ได้สิ สามนาทีทุกวันไปไกลกว่าสามชั่วโมงเดือนละครั้ง']])
  add(1, ['teacher'], [['teacher', 'คำไหนที่ตอบผิด ไม่ต้องอายนะ ข้าจดไว้ให้แล้ว เดี๋ยวมันกลับมาให้ลองใหม่'], ['hero', 'แล้วต้องถูกกี่ครั้งถึงจะเลิกกลับมา'], ['teacher', 'สองครั้งคนละวัน แบบนั้นถึงจะเรียกว่าจำได้จริง']])
  add(1, ['teacher'], [['hero', 'ครู ข้าพร้อมสอบจบขั้นหรือยัง'], ['teacher', 'ข้อสอบเป็นเรื่องที่ไม่เคยเห็นทั้งนั้น ถ้าไม่ผ่านก็แค่รู้ว่าต้องซ่อมด้านไหน ไม่มีอะไรถูกเอาคืน'], ['hero', 'งั้นลองเลยดีกว่า']])
  add(1, ['farmer'], [['hero', 'ลุงว่าการเก็บเงินที่ยากที่สุดคืออะไร'], ['farmer', 'สำหรับข้าคือยอมกลับมาดูในวันที่ไม่เป็นตามแผน แล้วค่อยเริ่มจากสิ่งที่ทำไหว'], ['hero', 'งั้นวันไหนสะดุด ข้าก็กลับมาคุยกับลุงได้สินะ']])
  return C
}

/** villagers who walk into the battle scene to cheer you on: [{ sprite, name, lines: [[who, text]] }], from today's town chat
 *  (only conversations between one villager and the hero; party members are already on stage) plus a few plain cheers */
export function sceneCheers(rpg) {
  const S = speakers(rpg), out = []
  const stage = new Set(['hero', 'healer', 'mage', 'ranger'])
  for (const c of townChats(rpg).sort((a, b) => b.w - a.w)) {
    const npcs = [...new Set(c.lines.map(([w]) => w).filter((w) => !stage.has(w)))]
    if (npcs.length !== 1 || !S[npcs[0]]) continue
    out.push({ id: npcs[0], sprite: S[npcs[0]].sprite, name: S[npcs[0]].name, w: c.w, lines: c.lines.slice(0, 3) })
  }
  const me = S.hero.name, tr = rpg.traces || {}
  const plain = [
    ['farmer', [['farmer', `สู้ ๆ นะท่าน${me}! ทั้งหมู่บ้านเชียร์อยู่`], ['hero', 'ขอบคุณครับลุง!']]],
    ['merchant', [['merchant', 'กลับจากปราบบอสแล้วมาเล่าให้ฟังด้วยนะ ข้าจะเก็บที่ข้างแผงไว้ให้!'], ['hero', 'ได้เลย ข้ามีเรื่องจากระหว่างทางจะเล่า']]],
    ['guard', [['guard', 'ข้าคุมหลังให้ ท่านลุยหน้าได้เต็มที่!']]],
    ['bard', [['bard', '♪ ทีละก้าว ทีละบาท สักวันหนี้จะหมดไป ♪'], ['hero', 'เพลงนี้ให้กำลังใจดีนะ']]],
    ['fisher', [['fisher', 'ใจเย็นไว้ ดูทางก่อนออกแรง ข้ารอฟังเรื่องตอนท่านกลับมา']]],
    ['apprentice', [['apprentice', `ปิ่นเว้นหน้าหนึ่งไว้ให้คุณ${me}ค่ะ กลับมาแล้วแวะเล่าให้ฟังนะคะ`]]],
    ['visitor', [['visitor', 'ขอให้ผ่านทุกด่านไปได้ด้วยดี!'], ['hero', 'ขอบคุณที่แวะมานะ']]],
  ]
  if (tr.paid) plain.unshift(['guard', [['guard', 'วันนี้ท่านจ่ายหนี้แล้ว! บอสเจ็บหนักเลย'], ['hero', 'อีกนิดเดียว!']]])
  for (const [id, lines] of plain) if (S[id]) out.push({ id, sprite: S[id].sprite, name: S[id].name, w: 1, lines })
  return out
}
