/**
 * V2 "less text" round (owner 16 Dec 2026): numbers and effects as icon chips, long help behind ⓘ.
 * A chip is an icon + a short value; its full meaning is in the tooltip and in the ⓘ panel, so no number is lost.
 */
import { useState } from 'react'
import { Emo, EmoText } from './px'
import ItemIcon from './ItemIcon'
import { itemName } from '../lib/farm'

const TONE = {
  gain: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  cost: 'border-rose-300 bg-rose-50 text-rose-800',
  warn: 'border-amber-300 bg-amber-50 text-amber-800',
  info: 'border-slate-300 bg-white text-slate-700',
}

/** one icon + value. e: emoji (pixel icon when the atlas has one) or item: an item key */
export function Chip({ e, item, v, tip, tone = 'info', size = 14, testid }) {
  const t = tip || (item ? itemName(item) : '')
  return (
    <span className={`inline-flex items-center gap-0.5 border rounded px-1 py-[1px] text-[11px] leading-tight num whitespace-nowrap ${TONE[tone] || TONE.info}`} title={t} aria-label={t ? `${t} ${v ?? ''}`.trim() : undefined} data-testid={testid || 'chip'} data-tip={t}>
      {item ? <ItemIcon k={item} size={size + 2} /> : e ? <Emo e={e} size={size} /> : null}{v != null && v !== '' && <span>{typeof v === 'string' ? <EmoText text={v} size={size - 2} /> : v}</span>}
    </span>
  )
}

/** a row of chips: [{ e | item, v, tip, tone }] */
export function Chips({ items = [], className = '', size, testid = 'chips' }) {
  const list = items.filter(Boolean)
  if (!list.length) return null
  return <span className={`inline-flex flex-wrap items-center gap-1 ${className}`} data-testid={testid}>{list.map((c, i) => <Chip key={i} size={size} {...c} />)}</span>
}

/** ⓘ: the long explanation, opened on tap (owner: help lines move out of the way) */
export function Info({ children, label = 'รายละเอียด', className = '', testid = 'info' }) {
  const [open, setOpen] = useState(false)
  return (
    <span className={`inline ${className}`}>
      <button type="button" onClick={(ev) => { ev.stopPropagation(); setOpen((o) => !o) }} aria-expanded={open} aria-label={label} title={label}
        className={`tap-big inline-grid place-items-center w-[18px] h-[18px] rounded-full border text-[11px] font-bold align-middle ${open ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-300 hover:text-slate-900'}`} data-testid={testid}>i</button>
      {open && <span className="block mt-1 px-inner px-2 py-1.5 text-[12px] text-slate-700 font-normal text-left whitespace-normal" data-testid={`${testid}-body`} onClick={(ev) => ev.stopPropagation()}>{typeof children === 'string' ? <EmoText text={children} size={13} /> : children}</span>}
    </span>
  )
}

const LEAD = /^\s*(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u
const NUM = /([+\-×x]?\s?\d[\d,.]*\s?%?)/u
/**
 * an old reward line ("🎟️ ตั๋ว +3 (เกินเพดาน 2)") → chips. The number becomes the chip; the words go to the tooltip;
 * a capped / held part becomes a ⚠ chip. Lines without a number stay as a chip with their words in the tooltip.
 */
export function lineChips(line) {
  if (line && typeof line === 'object') return [line]
  const s = String(line || ''), m = s.match(LEAD), e = m ? m[1] : null, rest = m ? s.slice(m[0].length) : s
  const main = rest.split(/\s*[(·]\s*/)[0], extra = rest.slice(main.length).replace(/^[\s(·]+|\)\s*$/g, '')
  const n = main.match(NUM)
  const box = e && e.startsWith('📦') // 📦 in reward lines means materials; the atlas 📦 is a card pack, so show a material
  const out = [n ? { ...(box ? { item: 'mat_wood' } : { e: e || '🎁' }), v: n[1].replace(/\s/g, ''), tip: s, tone: n[1].trim().startsWith('-') ? 'cost' : 'gain' } : { e: e || '📝', v: main, tip: s, tone: 'info' }]
  if (extra) { const w = extra.match(NUM); out.push({ e: '⚠️', v: w ? w[1].replace(/\s/g, '') : '', tip: extra, tone: 'warn' }) }
  return out
}

/** the practice badge (fishing, nursery, lessons): one chip instead of a sentence */
export const practiceChip = (tip) => ({ e: '🎯', v: 'ฝึก · ไม่มีรางวัล', tip, tone: 'warn' })

/** a help line folded to a small "ⓘ" row; the text opens full width */
export function Help({ children, label = 'วิธีใช้', className = '', testid = 'help' }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className} data-testid={testid}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="tap-big inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900" data-testid={`${testid}-btn`}>
        <span className={`inline-grid place-items-center w-[16px] h-[16px] rounded-full border text-[10px] font-bold ${open ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300'}`}>i</span>{label}
      </button>
      {open && <div className="mt-1 px-inner px-2 py-1.5 text-[12px] text-slate-700" data-testid={`${testid}-body`}>{typeof children === 'string' ? <EmoText text={children} size={13} /> : children}</div>}
    </div>
  )
}
/** "lore · effect" → the effect part (the short line shown on cards) */
export const effectPart = (desc) => { const p = String(desc || '').split(' · '); return p.length > 1 ? p.slice(1).join(' · ') : p[0] }
