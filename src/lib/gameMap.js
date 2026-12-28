/**
 * One game, one card (owner 25 Dec 2026), and one door (28 Dec 2026: "I still see games inside games"). modes = the jobs of the week or month that
 * ARE this game (activities/modes.js): they stand on its page and start it at once. full = the card opens this board directly (the pond, the
 * monster arena). What is no part of a game lives where it belongs: PLACE_ACTS. Nothing here pays or counts anything.
 */
import { POND_CASTS } from './herbFish'
import { ACT_NAME } from './gameNames'

export const GAME_CARDS = [
  { g: 'fort', modes: ['siege'] }, { g: 'brawl', modes: ['boss', 'tourney'] }, { g: 'delve', modes: ['trail'] }, { g: 'fling', full: 'ring', th: ACT_NAME.ring, line: 'เลี้ยงมอน จัดทีม แล้วดีดใส่ศัตรู' },
  { g: 'blade', modes: ['craft'] }, { g: 'ride' }, { g: 'pot' }, { g: 'angler', full: 'fish', th: ACT_NAME.fish, line: '5 แหล่งน้ำ ตู้ปลา และปลายักษ์' }, { g: 'sky' }, { g: 'pinball' },
]
/** activity → the game it is played with */
export const GAME_OF = Object.fromEntries(GAME_CARDS.flatMap((c) => [...(c.modes || []), ...(c.full ? [c.full] : [])].map((a) => [a, c.g])))
/** the activities that live somewhere else than on the game page: tab and sub-tab */
export const PLACE_ACTS = { garden: ['market', 'town'], board: ['adv', 'camp'], merchant: ['market', 'stall'], shop: ['market', 'stall'] }
export const isMode = (id) => GAME_CARDS.some((c) => c.modes?.includes(id))
/** name, how long and how often, what it gives */
export const ACT_INFO = {
  siege: { th: ACT_NAME.siege, e: 'em_tower', when: 'สัปดาห์ละครั้ง 3 คืน', give: 'ตั๋ว วัสดุ EXP' }, boss: { th: ACT_NAME.boss, e: '👑', when: 'วันละครั้งทั้งเดือน', give: 'ตั๋ว วัสดุ EXP' }, tourney: { th: ACT_NAME.tourney, e: '🏆', when: 'สัปดาห์ละครั้ง 4 แมตช์', give: 'ตั๋ว วัสดุ EXP' },
  trail: { th: ACT_NAME.trail, e: '🗺️', when: 'สัปดาห์ละครั้ง 5 วัน', give: 'ตั๋ว วัสดุ EXP' }, craft: { th: ACT_NAME.craft, e: 'it_hammer', when: 'สัปดาห์ละครั้ง 4 วัน', give: 'ตั๋ว วัสดุ EXP' }, board: { th: ACT_NAME.board, e: 'em_sign', when: 'ส่งไป 1–5 วัน', give: 'ของ FIAT ตั๋ว EXP' },
  garden: { th: ACT_NAME.garden, e: '🌿', when: 'ปลูก 1–7 วัน', give: 'สมุนไพร EXP' }, fish: { th: ACT_NAME.fish, e: '🎣', when: `วันละ ${POND_CASTS} ครั้ง`, give: 'ปลา EXP' }, ring: { th: ACT_NAME.ring, e: '🐾', when: 'เล่นไม่จำกัด', give: 'EXP มอน ตั๋ว' },
  merchant: { th: ACT_NAME.merchant, e: '🪙', when: 'ต่อรองได้วันละครั้ง', give: 'FIAT และ EXP พ่อค้า' }, shop: { th: ACT_NAME.shop, e: '🎟️', when: 'แลกได้ตามตั๋วที่มี', give: 'ของ หีบสุ่ม GOLD' },
}
/** the phases that ask for him today, the most urgent first */
export const HOT = { event: 0, claim: 1, play: 2 }
/** what a link, a tile or an old saved name opens: { act } | { game } | { bench } | null */
export function openOf(id) {
  if (!id) return null; if (id === 'hall') return null; if (id === 'bench') return { bench: 'items' }
  if (isMode(id)) return { game: GAME_OF[id], mode: id }
  if (ACT_INFO[id] || id === 'duel' || id === 'cp' || id === 'gate') return { act: id }
  if (id === 'sneak') return { heist: true }
  return GAME_CARDS.some((c) => c.g === id) ? { game: id } : null
}
