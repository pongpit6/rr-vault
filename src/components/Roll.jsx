/* A number that runs from what it was to what it is when it changes (never on opening the page). For game figures, not money. */
import { useEffect, useRef, useState } from 'react'
import { motionOn } from '../lib/juice'
export default function Roll({ v, ms = 700 }) {
  const [n, setN] = useState(v), was = useRef(v), [up, setUp] = useState(0)
  useEffect(() => {
    const a = was.current; was.current = v; if (a === v) return
    if (!motionOn().full) { setN(v); return }
    setUp(v > a ? 1 : -1); let raf; const t0 = performance.now() + 420
    const f = (t) => { const p = Math.max(0, Math.min(1, (t - t0) / ms)); setN(Math.round(a + (v - a) * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(f); else setTimeout(() => setUp(0), 700) }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span style={up ? { color: up > 0 ? '#22c55e' : '#f43f5e', transition: 'color .3s' } : { transition: 'color .3s' }} data-testid="roll">{n.toLocaleString()}</span>
}
