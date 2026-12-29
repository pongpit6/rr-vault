/** An old photograph: a piece of the village as it was, painted from the map itself, so what is on it can be found there. */
import { useEffect, useRef } from 'react'
import { paint } from './WorldMap'
import { build, PROP } from '../../lib/dg/maps'

const W = 8, H = 6
export default function Photo({ at }) {
  const cv = useRef(null), [id, x, y] = at
  useEffect(() => {
    let on = true; const m = build(id, 0), c = document.createElement('canvas'); c.width = m.px; c.height = m.py
    const pic = (k) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `./sprites/dw_${k}.png` })
    ;(async () => {
      await paint(c, m, 0); const g = c.getContext('2d'); g.imageSmoothingEnabled = false
      const near = m.things.filter((t) => Math.abs(t.x - x * 32) < W * 24 && Math.abs(t.y - y * 32) < H * 32).sort((a, b) => a.y - b.y), im = await Promise.all(near.map((t) => pic(t.k)))
      if (!on || !cv.current) return
      near.forEach((t, i) => { const [w, h] = PROP[t.k]; if (im[i]) g.drawImage(im[i], Math.round(t.x - w / 2), Math.round(t.y - h + 4), w, h) })
      const o = cv.current.getContext('2d'); o.imageSmoothingEnabled = false; const px = Math.max(0, Math.min(m.px - W * 32, x * 32 - W * 16)), py = Math.max(0, Math.min(m.py - H * 32, y * 32 - H * 16 - 20)); o.drawImage(c, px, py, W * 32, H * 32, 0, 0, W * 32, H * 32)
    })()
    return () => { on = false }
  }, [id, x, y])
  return <div className="dw-photo" data-testid="dw-photo"><canvas ref={cv} width={W * 32} height={H * 32} /></div>
}
