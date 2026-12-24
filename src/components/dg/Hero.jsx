/**
 * The Tamer in his costume. Every suit is a whole set of strips (hero*_idle / _walk / _atk / _hurt, 64 px cells); what he
 * wears on the head is one icon that follows the head from frame to frame (lib/dg/heads.js); the colour of the cloth is
 * turned here, skin, hair and glasses stay. One clock drives frame and hat together.
 */
import { useEffect, useRef, useState } from 'react'
import { HEAD } from '../../lib/dg/heads'
import { suitSprite, ICONS } from '../../lib/dg/world'

const HAT = { h_lamp: [22, 3], h_leaf: [22, 4], h_cap: [22, 4], h_phones: [23, 9], h_straw: [27, 5], h_bear: [21, 4], h_sail: [21, 4], h_gog: [22, 9], h_star: [13, 3] } // size and how far it sits down on the hair
const cell = (i, s) => ({ width: s, height: s, backgroundImage: 'url(./sprites/dw_icons.png)', backgroundSize: `${s * 8}px ${s * 6}px`, backgroundPosition: `${-(i % 8) * s}px ${-Math.floor(i / 8) * s}px` })
const FPS = { idle: 5, walk: 11, atk: 10, hurt: 9 }
const dyed = new Map()
const wait = new Map()
/** the strip with its cloth turned by `hue` degrees, as a data URL (made once) */
function dye(file, hue) {
  const id = `${file}:${hue}`
  if (!hue) return Promise.resolve(`./sprites/${file}.png`)
  if (dyed.has(id)) return Promise.resolve(dyed.get(id))
  if (!wait.has(id)) wait.set(id, (async () => {
    const im = new Image(); im.src = `./sprites/${file}.png`; await im.decode()
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0)
    const p = x.getImageData(0, 0, c.width, c.height), d = p.data
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, M = Math.max(r, g, b), m = Math.min(r, g, b), s = M ? (M - m) / M : 0
      let h = M === m ? 0 : M === r ? ((g - b) / (M - m) + 6) % 6 : M === g ? (b - r) / (M - m) + 2 : (r - g) / (M - m) + 4; h *= 60
      if (s < 0.2 || M < 0.18 || (h > 12 && h < 34 && M > 0.35)) continue // hair, metal, white cloth and skin
      h = (h + hue) % 360; const k = (n) => (n + h / 60) % 6, f = (n) => Math.round(255 * (M - M * s * Math.max(0, Math.min(k(n), 4 - k(n), 1)))); d[i] = f(5); d[i + 1] = f(3); d[i + 2] = f(1)
    }
    x.putImageData(p, 0, 0); const u = c.toDataURL(); dyed.set(id, u); return u
  })())
  return wait.get(id)
}
export default function Hero({ look = {}, stage = 1, size = 64, act = 'idle', face = 'right', still = false, innerRef, className = '' }) {
  const base = suitSprite(look, stage), file = HEAD[`${base}_${act}`] ? `${base}_${act}` : `${base}_idle`, hue = look.hue || 0, k = size / 64
  const [src, setSrc] = useState(hue ? null : `./sprites/${file}.png`), body = useRef(null), hat = useRef(null), head = look.head, H = HAT[head]
  useEffect(() => { let on = true; dye(file, hue).then((u) => on && setSrc(u)); return () => { on = false } }, [file, hue])
  useEffect(() => {
    const F = HEAD[file], n = F.length, seq = /hero[789]_idle/.test(file) ? [0, 0, 0, n - 1] : null; let raf, was = -1; const t0 = performance.now()
    const go = (t) => {
      const q = Math.floor((Math.max(0, t - t0) / 1000) * (FPS[act] || 6)), i = still ? 0 : seq ? seq[Math.floor(q / 2) % seq.length] : act === 'atk' || act === 'hurt' ? Math.min(n - 1, q) : q % n
      if (i !== was) { was = i; if (body.current) body.current.style.backgroundPosition = `${-i * size}px 0`; if (hat.current && H) hat.current.style.transform = `translate(${((F[i][0] - H[0] / 2) * k).toFixed(1)}px, ${((F[i][1] - H[0] * 0.62 + H[1]) * k).toFixed(1)}px)` }
      if (!still) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [file, size, still, act, H, k])
  const n = HEAD[file].length, ic = ICONS.indexOf(head)
  return <span ref={innerRef} className={`dw-hero ${className}`} style={{ width: size, height: size }}><i className="dw-shadow" /><span className="in" style={{ transform: face === 'left' ? 'scaleX(-1)' : undefined }}>
    <span ref={body} className="b" style={{ backgroundImage: src ? `url(${src})` : undefined, backgroundSize: `${n * size}px ${size}px` }} />
    {H && <i ref={hat} className="dw-ic hat" style={cell(ic, H[0] * k)} />}</span></span>
}
/** one icon of the new things */
export const Ico = ({ id, size = 32, className = '' }) => <i className={`dw-ic ${className}`} style={cell(Math.max(0, ICONS.indexOf(id)), size)} aria-hidden="true" />
