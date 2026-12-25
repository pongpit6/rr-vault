/**
 * What he has in this run, what every thing does and how far it can still go (owner 25 Dec 2026: "tell me what is upgraded to which
 * step, with bars I can see"). Beside the field on a PC, behind the bag button on a phone, and always on the pause card.
 * A section = { t: title, rows: [{ e | art, th, d, lv, max, note }] }; plain data, so a view can add its own.
 */
import { partner } from '../../lib/play/outfit'

const el = (tag, cls, tx) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tx != null) e.textContent = tx; return e }
/** steps as blocks: ■■□ */
export function pips(lv, max) { const p = el('span', 'pl-pips'); p.setAttribute('aria-label', `ขั้น ${lv} จาก ${max}`); for (let i = 0; i < max; i++) { const q = el('i'); q.dataset.on = i < lv ? 1 : 0; p.append(q) } return p }
export const stepText = (lv, max) => (max === 1 ? 'มีแล้ว' : max && lv >= max ? 'เต็มแล้ว' : max ? `ขั้น ${lv}/${max}` : `×${lv}`)

/** the gifts of the run: fullest text, how many steps are left, and what one melts into */
export function giftRows(s, B) {
  return Object.entries(s.boons || {}).filter(([k, n]) => n > 0 && B[k]).map(([k, n]) => {
    const b = B[k], max = b.max || 0, pr = b.mix ? null : partner(s, B, k)
    return { e: b.e, th: b.th, d: b.d + (max > 1 || !max ? ' ต่อขั้น' : ''), lv: n, max, tone: b.mix ? 'mix' : b.curse ? 'curse' : '', note: pr ? (pr.ready ? `ครบคู่แล้ว รอรับ ${B[pr.mix].th}` : `มี ${B[pr.other].th} ด้วย จะผสมเป็น ${B[pr.mix].th}`) : '' }
  }).sort((a, b) => (b.tone === 'mix') - (a.tone === 'mix'))
}
export function sectionsOf(s, view, V, brought) {
  const l = [...(view.sheet?.(s, V) || [])]
  if (view.boons) l.push({ t: 'ของขวัญที่ได้', rows: giftRows(s, view.boons), empty: 'ยังไม่มี ผ่านแต่ละช่วงแล้วจะได้เลือก' })
  if (brought?.length) l.push({ t: 'เตรียมมาก่อนเล่น', rows: brought })
  return l
}
export function sheetEl(sections, pic) {
  const box = el('div', 'pl-sheet')
  for (const S of sections) {
    const sec = el('section'); sec.append(el('h4', '', S.t)); if (S.node) sec.append(S.node)
    if (!S.rows?.length) { if (S.empty) sec.append(el('p', 'none', S.empty)) } else for (const r of S.rows) {
      const row = el('div', `row ${r.tone || ''}`); let im; if (r.art) { im = el('img'); im.src = `./sprites/${r.art}.png`; im.alt = '' } else im = pic(r.e); im.classList.add('ic'); row.append(im)
      const b = el('div'), h = el('b', '', r.th); b.append(h); if (r.lv != null) { const m = el('span', 'lv'); if (r.max > 1 && r.max <= 6) m.append(pips(r.lv, r.max)); m.append(el('em', r.max && r.lv >= r.max ? 'full' : '', stepText(r.lv, r.max))); h.append(m) }
      if (r.d) b.append(el('span', '', r.d)); if (r.note) b.append(el('small', '', r.note)); row.append(b); sec.append(row)
    }
    box.append(sec)
  }
  return box
}
/** the keys of a game on a PC */
export function keysEl(keys) { const k = el('div', 'pl-keys'); for (const [a, t] of keys) { const r = el('span'); for (const q of a.split(' ')) r.append(el('kbd', '', q)); r.append(document.createTextNode(t)); k.append(r) } return k }
export { el }
