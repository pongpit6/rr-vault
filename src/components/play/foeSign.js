/**
 * What kind of monster is that? (owner 26 Dec 2026: "in Tower Defense I cannot tell which kind each monster is".) One picture and one
 * colour for a kind, the same over its head, at the way in, on its card and in the list. Used by the stages (viewKeep) and the endless towers (viewFort).
 * use / no = the towers that beat it and the ones that waste their shots; tests/check-feel.mjs compares them with the rules of keep.js.
 */
import { icon, text, wideOf } from '../arcade/paint'
import { MON_BY_ID } from '../../lib/farmData'
import { el } from './side'

export const TYPE = {
  small: { th: 'ธรรมดา', e: '⚔️', c: '#e2e8f0', d: 'ไม่มีเกราะ มากันเป็นฝูง ยิงด้วยอะไรก็ได้', use: ['bow', 'fire'], no: [] },
  fast: { th: 'วิ่งไว', e: '💨', c: '#fde047', d: 'เดินเร็วเกือบ 2 เท่า ต้องหยุดหรือทำให้ช้าก่อน', use: ['ice', 'camp'], no: [] },
  tank: { th: 'เกราะหนา', e: '🛡️', c: '#93c5fd', d: 'เกราะกันธนู ปืนใหญ่ และทหาร 55% แต่กันเวทไม่ได้', use: ['bolt', 'ice'], no: ['bow'] },
  fly: { th: 'ตัวบิน', e: '🪶', c: '#a5f3fc', d: 'บินข้ามทหาร ปืนใหญ่ยิงไม่ถึง', use: ['bow', 'bolt'], no: ['camp', 'fire'] },
  mage: { th: 'กันเวท', e: '🔮', c: '#e879f9', d: 'กันหอเวทและหอน้ำแข็ง 70% ใช้อาวุธธรรมดาแทน', use: ['bow', 'fire'], no: ['bolt', 'ice'] },
  heal: { th: 'หมอผี', e: '💚', c: '#86efac', d: 'รักษาเพื่อนรอบตัวเรื่อย ๆ ล้มตัวนี้ก่อน', use: ['bow', 'fire'], no: [] },
  split: { th: 'แตกร่าง', e: '🫧', c: '#fdba74', d: 'ล้มแล้วแตกเป็นตัวเล็ก 2 ตัว', use: ['fire', 'bow'], no: [] },
  dig: { th: 'มุดดิน', e: '⛏️', c: '#d6b58a', d: 'มุดดินเป็นช่วง ๆ ตอนอยู่ใต้ดินยิงไม่โดน วางป้อมไว้ตรงที่มันโผล่', use: ['camp', 'fire'], no: [] },
  boss: { th: 'บอส', e: '👑', c: '#fca5a5', d: 'เกราะกันอาวุธ 25% และมีท่าพิเศษ', use: ['bolt', 'bow'], no: [] },
}
/** the picture of the kind in a coloured ring */
export function badge(g, t, x, y, r) { const T = TYPE[t]; if (!T) return; g.fillStyle = '#050a18'; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = '#1e293b'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = T.c; g.lineWidth = Math.max(1.5, r * 0.22); g.stroke(); icon(g, T.e, x, y, r * 1.45) }
/** the name of the kind on a dark strip; (x, y) = its middle */
export function tag(g, t, x, y, size = 12) { const T = TYPE[t], w = wideOf(g, T.th, size) + 10; g.globalAlpha = 0.88; g.fillStyle = '#050a18'; g.fillRect(x - w / 2, y - size * 0.75, w, size * 1.5); g.globalAlpha = 1; g.fillStyle = T.c; g.fillRect(x - w / 2, y + size * 0.75 - 2, w, 2); text(g, T.th, x, y, size, T.c, { outline: false }) }
/** which foes carry their name now: the first one of every kind on the road; plain ones only while they are alone */
export function named(foes, ahead) { const o = {}; for (const f of foes) if (f.hp > 0 && (!o[f.t] || ahead(f) > ahead(o[f.t]))) o[f.t] = f; if (Object.keys(o).length > 1) delete o.small; return new Set(Object.values(o).map((f) => f.id)) }
const row = (cls, th, l, art, name) => { const d = el('div', `kp-tw ${cls}`); d.append(el('span', '', th)); for (const k of l) { const i = el('img'); i.src = `./sprites/${art[k]}.png`; i.alt = ''; const q = el('b'); q.append(i, document.createTextNode(name(k))); d.append(q) } return d }
/** the card of a monster he taps: who, what kind, how much is left, what to use */
export function foeCard(f, mon, art, name, more = null) {
  const T = TYPE[f.t], c = el('div', 'kp kp-foe'), h = el('h4', '', MON_BY_ID[mon]?.name || T.th), t = el('em', '', T.th); t.style.background = T.c; t.style.color = '#0b1220'; h.append(t, el('small', '', `HP ${Math.max(0, Math.ceil(f.hp)).toLocaleString()} / ${f.max.toLocaleString()}`)); c.append(h, el('p', '', more || T.d))
  if (T.use.length) c.append(row('ok', 'ใช้', T.use, art, name)); if (T.no.length) c.append(row('no', 'ไม่ค่อยได้ผล', T.no, art, name)); return c
}
/** the kinds of a land as rows of the side panel and the bag */
export const foeRows = (cast, kinds) => kinds.map((t) => ({ art: `mon_${cast[t]}`, th: TYPE[t].th, d: `${MON_BY_ID[cast[t]]?.name || ''} · ${TYPE[t].d}` }))
