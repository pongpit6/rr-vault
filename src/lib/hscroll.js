/**
 * PC: sideways rows (chips, accounts, tabs) hide their scrollbar for phones, so a mouse could not move them
 * (owner 16 Dec 2026, TxnForm category / account rows). Installed once for the whole app:
 *  - the mouse wheel scrolls a sideways row when the row can move that way (page scroll continues at the ends);
 *  - drag with the mouse to slide the row (a drag never counts as a click);
 *  - on mouse/trackpad screens the hidden scrollbars come back as a thin bar (CSS, pointer: fine).
 * Touch is untouched: phones keep native swipe.
 */
const sideways = (el) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX
      if (ox === 'auto' || ox === 'scroll') return n
    }
  }
  return null
}
const vertical = (el, stop) => {
  for (let n = el; n && n !== stop; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 2) { const oy = getComputedStyle(n).overflowY; if (oy === 'auto' || oy === 'scroll') return true }
  }
  return false
}

export function installHScroll(doc = document) {
  if (doc.__hscroll) return
  doc.__hscroll = true
  doc.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return // pinch, or already sideways (trackpad / shift)
    const row = sideways(e.target); if (!row || vertical(e.target, row)) return
    const max = row.scrollWidth - row.clientWidth, d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    if ((d < 0 && row.scrollLeft <= 0) || (d > 0 && row.scrollLeft >= max - 1)) return // at the end: let the page scroll
    row.scrollLeft += d; e.preventDefault()
  }, { passive: false })

  let drag = null
  doc.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    if (e.target.closest('input, textarea, select, [contenteditable], [draggable="true"], [data-no-hdrag], .duel-hc, [data-slot]')) return
    const row = sideways(e.target); if (!row) return
    drag = { row, x: e.clientX, left: row.scrollLeft, moved: false }
  })
  doc.addEventListener('pointermove', (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x
    if (!drag.moved && Math.abs(dx) < 6) return
    drag.moved = true; drag.row.scrollLeft = drag.left - dx; drag.row.style.cursor = 'grabbing'
  })
  const end = () => {
    if (!drag) return
    const d = drag; drag = null; d.row.style.cursor = ''
    if (d.moved) { const stop = (ev) => { ev.stopPropagation(); ev.preventDefault() }; doc.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => doc.removeEventListener('click', stop, { capture: true }), 0) }
  }
  doc.addEventListener('pointerup', end)
  doc.addEventListener('pointercancel', end)
}
