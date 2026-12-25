/**
 * "📖 วิธีเล่น" box of Crystal Duel and the 📖 page of the ticket shop; every other activity explains itself on its own board.
 * Every number comes from the rule constants, so the text can't drift from the code.
 * Open by default until the player closes it once (remembered per activity on this device).
 */
import { useState } from 'react'
import { TICKET_WEEK, EXCHANGE, CHEST } from '../lib/missions'

const pct = (x) => `${Math.round(x * 100)}%`

/** sections: [heading, [lines]] */
export const HOWTO = {
  shop: () => [
    ['ตั๋วผจญภัย', [`ได้จากภารกิจและกิจกรรมหลายวันทั้งหมด รวมกันไม่เกิน ${TICKET_WEEK} ใบต่อสัปดาห์ (เริ่มนับใหม่วันจันทร์) · ใบที่เกินเพดานจะไม่ได้รับ`]],
    ['ของที่แลกได้', EXCHANGE.map((x) => `${x.name}: ${x.cost} ใบ${x.limit ? ` (${x.limit.per === 'week' ? `สัปดาห์ละ ${x.limit.n}` : x.limit.per === 'month' ? `เดือนละ ${x.limit.n}` : 'ครั้งเดียว'})` : ''}`)],
    ['หีบผจญภัย', [CHEST.map((c) => `${c.text} ${pct(c.p)}`).join(' · ') + ' · ไม่มี GOLD']],
    ['เคล็ดลับ', ['แลกเป็น FIAT ได้น้อยตั้งใจ (10 ใบ = 100) เพื่อให้ของจากมอนยังมีค่า · ของจำกัดต่อสัปดาห์/เดือนคุ้มกว่า ถ้ามีตั๋วพอ']],
  ],
}

/** closed: start folded (games that teach on the board itself) */
export function HowTo({ id, make: given, closed = false }) {
  const key = `howto_seen_${id}`
  const seen = (() => { try { return localStorage.getItem(key) === '1' } catch { return false } })()
  const [open, setOpen] = useState(!seen && !closed)
  const make = given || HOWTO[id]; if (!make) return null
  const toggle = (e) => { const o = e.currentTarget.open; setOpen(o); if (!o) try { localStorage.setItem(key, '1') } catch { /* ignore */ } }
  return (
    <details open={open} onToggle={toggle} className="px-inner p-2 text-[11px] mb-2 bg-amber-50/60" data-testid={`howto-${id}`}>
      <summary className="cursor-pointer font-bold text-[12px]">📖 How to Play {open ? '' : '(แตะเพื่ออ่าน)'}</summary>
      <div className="mt-1 space-y-1.5">{make().map(([h, lines]) => (
        <div key={h}><b className="text-amber-900">{h}</b><ul className="list-disc pl-4 space-y-0.5">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul></div>))}</div>
    </details>
  )
}

/** the same sections without the fold (used by the full-screen game stage's 📖 button) */
export function HowToBody({ id, make: given }) {
  const make = given || HOWTO[id]; if (!make) return null
  return (
    <div className="space-y-2 text-[13px]" data-testid={`howto-body-${id}`}>{make().map(([h, lines]) => (
      <div key={h}><b className="text-amber-900 text-[14px]">{h}</b><ul className="list-disc pl-4 space-y-0.5">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul></div>))}</div>
  )
}
export const hasHowTo = (id) => Boolean(HOWTO[id])
