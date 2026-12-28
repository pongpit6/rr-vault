/**
 * Big pictures drawn by GPT after our own small ones (owner 28 Dec 2026, DECISION_LOG #121), under public/sprites/big. Fetched when a game asks for them.
 * A boss is 5 frames of 128 px: 0 stands, 1 winds up, 2 strikes, 3 staggers, 4 beaten. It looks the same way as its small picture.
 */
import { SHEETS } from './spriteSheets'
export const BIG_BOSS = ['king_slime', 'ent', 'crystal_wyrm', 'bog_lord', 'sphinx', 'ice_dragon', 'red_dragon', 'shadow_lord']
for (const id of BIG_BOSS) SHEETS[`big/${id}`] = { w: 128, h: 128, n: 5, seq: [0] }
export const BIG_FROM = 84 // from this height on a boss is drawn from its big picture
export const bigOf = (id) => (BIG_BOSS.includes(id) ? `big/${id}` : null)
/** which of the five frames: p 0..1 is the progress of a one-shot pose */
export const bigFrame = (act, p) => (act === 'wind' ? 1 : act === 'hurt' || act === 'daze' ? 3 : act === 'faint' ? 4 : act === 'atk' ? ((p ?? 1) < 0.4 ? 1 : 2) : 0)
/** the towers of Tower Defense (public/sprites/big/tw_*.png): three steps of every kind, one of its own for each of the ten branches. All at one scale: PX of the road's width a pixel */
export const TW = 0.205
export const towerArt = (k, l = 1, br = null) => `big/tw_${br || `${k}${Math.max(1, Math.min(3, l))}`}`
