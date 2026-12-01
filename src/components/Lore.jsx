import { useState } from 'react'
import { Sheet } from './ui'
import { loreOf } from '../lib/worldLore'
import PixelSummary from './PixelSummary'
import { PxIcon } from './px'

/** the full text of a story, as plain paragraphs (used inside sheets) */
export function LoreText({ category, id }) {
  const text = loreOf(category, id)
  if (!text) return null
  return <div className="px-inner p-3" data-testid={'lore-' + category + '-' + id}><div className="text-[10px] font-bold text-slate-500 mb-1">เรื่องราว</div><p className="text-sm leading-relaxed text-slate-700 break-words whitespace-pre-line">{text}</p></div>
}

/** One tap to read: the first two lines show at once, "อ่านต่อ" opens the whole story. Inside a sheet (defaultOpen) it is the full text. */
export function LoreBlock({ category, id, title = 'เรื่องราว', defaultOpen = false }) {
  const [open, setOpen] = useState(false)
  const text = loreOf(category, id)
  if (!text) return null
  if (defaultOpen) return <LoreText category={category} id={id} />
  return (
    <div className="px-inner mt-2 p-2.5 text-left min-w-0" data-testid={'lore-' + category + '-' + id}>
      <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1"><PxIcon name="BookOpen" size={11} /> {title}</div>
      <p className="text-xs leading-relaxed text-slate-600 break-words line-clamp-2">{text}</p>
      <button type="button" className="px-more mt-1" onClick={() => setOpen(true)} data-testid={'lore-more-' + category + '-' + id}>อ่านต่อ</button>
      {open && <Sheet open onClose={() => setOpen(false)} title={title}><div data-testid="lore-reader"><LoreText category={category} id={id} /></div></Sheet>}
    </div>
  )
}

/** A reading action never changes selection, purchases or skill ranks. */
export function LoreButton({ category, id, title, art, description, label = 'อ่านเรื่องราว', icon = false }) {
  const [open, setOpen] = useState(false)
  if (!loreOf(category, id)) return null
  return (
    <>
      {icon ? <button type="button" className="lore-ico w-8 h-8 grid place-items-center shrink-0" aria-label={'อ่านเรื่องราว: ' + title} title="อ่านเรื่องราว"
        onClick={(event) => { event.stopPropagation(); setOpen(true) }} data-testid={'lore-open-' + category + '-' + id}><PxIcon name="BookOpen" size={18} /></button>
      : <button type="button" className="lore-chip" aria-label={'อ่านเรื่องราว: ' + title}
        onClick={(event) => { event.stopPropagation(); setOpen(true) }} data-testid={'lore-open-' + category + '-' + id}><PxIcon name="BookOpen" size={12} />{label}</button>}
      {open && <Sheet open onClose={() => setOpen(false)} title={title}>
        <div data-testid="lore-reader">{art && <div className="mx-auto mb-3 w-fit px-inner p-3">{art}</div>}{description && <p className="text-xs leading-relaxed text-slate-600 mb-3">{description}</p>}<LoreBlock category={category} id={id} defaultOpen /></div>
      </Sheet>}
    </>
  )
}
