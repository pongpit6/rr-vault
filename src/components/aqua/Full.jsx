/** A full-screen page over the activity board (aquarium, book, greenhouse): title, tabs, close. Esc closes it, not the board. */
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { EmoText } from '../px'

export default function Full({ title, right, tabs, tab, onTab, onClose, children, testid }) {
  useEffect(() => {
    const h = (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); onClose() } }
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true)
  }, [onClose])
  return createPortal(
    <div className="aq-full" data-board data-testid={testid} role="dialog" aria-label={title}>
      <div className="aq-head"><b>{title}</b><span className="aq-right">{right}</span><button type="button" onClick={onClose} aria-label="ปิด" data-testid={`${testid}-close`}>✕</button></div>
      {tabs && <div className="aq-tabs" role="tablist">{tabs.map(([k, l, off]) => <button key={k} type="button" role="tab" aria-selected={tab === k} disabled={!!off} className={`px-tab ${tab === k ? 'on' : ''}`} onClick={() => onTab(k)} data-testid={`${testid}-tab-${k}`}><EmoText text={l} size={15} /></button>)}</div>}
      <div className="aq-body">{children}</div>
    </div>, document.body)
}
