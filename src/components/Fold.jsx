import { useState } from 'react'
import { useStore } from '../store'
import { IconBadge } from './ui'
/** A titled group that folds; it remembers being open on this device. `force` keeps it open (search results). */
export default function Fold({ id, title, sub, icon = 'sparkles', color = '#10b981', open: first = false, force = false, children }) {
  const saved = useStore((s) => s.ui.folds?.[id]), [open, setOpen] = useState(saved ?? first), on = force || open
  const flip = () => { const v = !open; setOpen(v); const st = useStore.getState(); st.setUi({ folds: { ...(st.ui.folds || {}), [id]: v } }) }
  return <section className="fold" data-open={on ? 1 : 0} data-testid={`fold-${id}`}>
    <button type="button" onClick={flip} aria-expanded={on} disabled={force}><IconBadge name={icon} color={color} size={40} icon={19} /><span><b>{title}</b>{sub && <small>{sub}</small>}</span><i aria-hidden="true" /></button>
    {on && <div className="in">{children}</div>}
  </section>
}
