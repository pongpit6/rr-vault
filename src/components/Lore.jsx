import { useState } from 'react'
import { Sheet } from './ui'
import { loreOf } from '../lib/worldLore'
import PixelSummary from './PixelSummary'
import { PxIcon } from './px'

/** Compact optional reading inside existing details. */
export function LoreBlock({ category, id, title = 'เรื่องราว', defaultOpen = false }) {
  const text = loreOf(category, id)
  if (!text) return null
  return (
    <details key={category + ':' + id} open={defaultOpen || undefined} className="px-inner mt-2 p-3 text-left min-w-0" data-testid={'lore-' + category + '-' + id}>
      <PixelSummary className="text-xs font-semibold text-teal-700 py-1">{title}</PixelSummary>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 break-words whitespace-pre-line">{text}</p>
    </details>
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
