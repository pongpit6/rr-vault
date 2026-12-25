/** A small picture drawn in the same large pixels as the fortune room. draw(g, now) paints w×h art pixels; the box decides how big it is shown. */
import { useEffect, useRef } from 'react'
import { motionOn } from '../../lib/juice'

export const blob = (g, c, cx, cy, r) => { g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y + r * 0.6))); g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1) } }
export default function Pix({ w, h, draw, className = '' }) {
  const cv = useRef(null), D = useRef(draw); D.current = draw
  useEffect(() => {
    const g = cv.current.getContext('2d'), calm = !motionOn().full; g.imageSmoothingEnabled = false; let raf = 0, last = -999, n = 0
    const loop = (now) => { raf = requestAnimationFrame(loop); if (document.hidden || now - last < 80 || (calm && n > 40)) return; last = now; n++; g.clearRect(0, 0, w, h); D.current(g, calm ? 4000 : now) }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [w, h])
  return <canvas ref={cv} width={w} height={h} className={`pix ${className}`} aria-hidden="true" />
}
