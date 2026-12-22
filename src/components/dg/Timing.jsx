/** One tap in rhythm: a strike bar for our attack, a closing ring for the foe's. Calls done('perfect' | 'good' | 'miss' | null). */
import { useEffect, useRef } from 'react'
import { sfx } from '../../lib/sfx'

const MS = 950, AT = 0.68, P = 0.075, G = 0.18

export default function Timing({ kind, done, at }) {
  const el = useRef(null), t = useRef(0), over = useRef(false), cb = useRef(done)
  useEffect(() => { cb.current = done })
  useEffect(() => {
    const end = (q) => { if (over.current) return; over.current = true; cb.current(q) }
    const tap = (e) => {
      if (e.type === 'keydown' && !['Space', 'Enter'].includes(e.code)) return
      if (e.repeat || t.current < 0.12) return
      e.preventDefault()
      const d = Math.abs(t.current - AT), q = d < P ? 'perfect' : d < G ? 'good' : 'miss'
      sfx(q === 'perfect' ? 'perfect' : q === 'good' ? 'tap' : 'error'); end(q)
    }
    let raf; const t0 = performance.now()
    const go = (n) => { t.current = (n - t0) / MS; el.current?.style.setProperty('--t', Math.min(1, t.current)); if (el.current) el.current.dataset.t = t.current.toFixed(3); if (t.current >= 1) end(kind === 'parry' ? 'miss' : null); else raf = requestAnimationFrame(go) }
    raf = requestAnimationFrame(go)
    window.addEventListener('pointerdown', tap, { capture: true }); window.addEventListener('keydown', tap, { capture: true })
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerdown', tap, { capture: true }); window.removeEventListener('keydown', tap, { capture: true }) }
  }, [kind])
  return (
    <div className={`dg-timing ${kind}`} ref={el} data-testid="dg-timing" data-kind={kind}>
      {kind === 'parry' ? <><i className="core" style={at} /><i className="ring" style={at} /><b>ปัดป้อง!</b></> : <><b>ออกท่า!</b><span className="bar"><i className="good" /><i className="best" /><i className="dot" /></span></>}
    </div>
  )
}
