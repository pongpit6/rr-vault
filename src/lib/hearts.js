/**
 * หัวใจชาวเมือง (owner 27 Dec 2026: "ลุยให้ครบ"). Every quest handed in warms the heart of the villager who asked; the quests of the past count as well, so
 * nothing has to be stored for them. Bringing stolen goods back (heist.js) and a guild contract warm it too (farm.hearts[npc]).
 * Five full hearts = one piece for the town from that villager. For the eye only: no happiness, no FIAT, no GOLD.
 */
import { GIVER_BY_MAP, QUEST_GIVERS } from './npcQuest'
import { GIFTS } from './expedition'

export const GIVERS = Object.keys(QUEST_GIVERS), HEART_AT = [1, 3, 6, 10, 15], HEARTS = HEART_AT.length
/** who asked for a quest, from its record: sq_<map>_e|b, or wq_<week>_<slot> with the land it was handed in for */
export const askerOf = (id, rec) => GIVER_BY_MAP[id.startsWith('sq_') ? id.slice(3, id.lastIndexOf('_')) : rec?.map] || null
export function heartPts(data, npc) { let n = Math.max(0, Math.floor(data?.farm?.hearts?.[npc] || 0)); for (const [id, rec] of Object.entries(data?.npcQuests || {})) if (rec && askerOf(id, rec) === npc) n++; return n }
export const heartsAt = (pts) => HEART_AT.filter((x) => pts >= x).length
/** how many more good turns until the next heart; 0 = full */
export const toNext = (pts) => { const x = HEART_AT.find((q) => pts < q); return x ? x - pts : 0 }
export const giftOwned = (data, npc) => !!data?.town?.decor?.[GIFTS[npc]?.id]
export const heartRow = (data, npc) => { const pts = heartPts(data, npc), n = heartsAt(pts); return { npc, name: QUEST_GIVERS[npc], pts, n, next: toNext(pts), gift: GIFTS[npc], own: giftOwned(data, npc), ready: n >= HEARTS && !giftOwned(data, npc) } }
export const heartRows = (data) => GIVERS.map((g) => heartRow(data, g))
export const warm = (f, npc, n = 1) => ({ ...f, hearts: { ...(f.hearts || {}), [npc]: (f.hearts?.[npc] || 0) + n } })

/** what they say when the things arrive, and when a heart fills */
export const THANKS = {
  npc_farmer: ['ได้มาครบเลย! วันนี้ข้าเดินดูแปลงได้สบายใจแล้ว', 'ขอบใจนะ เดี๋ยวเก็บผักกรอบ ๆ ไว้ให้', 'ฝีมือเจ้านี่ไว้ใจได้จริง ๆ'],
  npc_smith: ['ของดีทั้งนั้น! เตาข้าลุกขึ้นเลยเห็นไหม', 'เยี่ยม เหล็กชุดนี้มีเรื่องเล่าแล้ว', 'ส่งของตรงแบบนี้ ข้าชอบ'],
  npc_guild: ['บันทึกลงสมุดกิลด์แล้ว ชื่อเจ้าอยู่หน้าแรก', 'งานเรียบร้อย คนทั้งกิลด์ปรบมือให้', 'ข้าเลือกคนไม่ผิดจริง ๆ'],
  npc_alchemist: ['อุ๊ย ของแท้! ขอดมก่อนนะ', 'ใส่ลงหม้อแล้วสีสวยมาก ดูสิ', 'ขอบคุณนะ คราวนี้ไม่ระเบิดแน่นอน'],
  npc_shopgirl: ['ว้าว ลายสวยมาก ขอบคุณนะ!', 'เดี๋ยวเย็บเสร็จแล้วให้เจ้าเห็นเป็นคนแรกเลย', 'มีเจ้าช่วยแล้วร้านคึกคักขึ้นเยอะ'],
  npc_teacher: ['ขอบใจมาก หน้าว่างในสมุดเต็มไปอีกหน้าแล้ว', 'เด็ก ๆ ต้องตื่นเต้นแน่เลย', 'เรื่องนี้ครูจะเล่าให้ทั้งห้องฟัง'],
}
export const HEART_SAY = ['ยินดีที่ได้รู้จักนะ', 'แวะมาคุยกันบ่อย ๆ นะ', 'เจ้าเป็นเพื่อนข้าแล้วล่ะ', 'มีอะไรให้ช่วยบอกได้เสมอ', 'เพื่อนแท้ของข้า! ข้ามีของจะให้']
