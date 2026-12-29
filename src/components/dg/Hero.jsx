/**
 * The Tamer in his costume. Every suit is a whole set of strips (hero*_idle / _walk / _atk / _hurt, 64 px cells); what he
 * wears on the head is drawn for this head and set on every frame of the strip, hair and all (lib/dg/heads.js knows where
 * the head is); the colour of the cloth is turned here, skin, hair and glasses stay.
 */
import { useEffect, useRef, useState } from 'react'
import { HEAD } from '../../lib/dg/heads'
import { suitSprite, ICONS } from '../../lib/dg/world'

/** worn hats: public/sprites/dw_hats.png, one 64 px cell each; the row below is the hair that goes under the hat. Drawn for the first idle frame, whose head is at BASE. */
const HATS = ['h_straw', 'h_lamp', 'h_leaf', 'h_cap', 'h_phones', 'h_bear', 'h_sail', 'h_gog', 'h_star', 'h_knit', 'h_ear', 'h_ice', 'h_post', 'h_aero', 'h_wing', 'h_helm', 'h_weld', 'h_boil', 'h_band', 'h_flower', 'h_fox', 'h_mono', 'h_mage', 'h_ring', 'h_cond', 'h_sleep', 'h_crown'], BASE = [33, 8]
const cell = (i, s) => ({ width: s, height: s, backgroundImage: 'url(./sprites/dw_icons.png)', backgroundSize: `${s * 8}px ${s * 18}px`, backgroundPosition: `${-(i % 8) * s}px ${-Math.floor(i / 8) * s}px` })
const FPS = { idle: 5, walk: 11, atk: 10, hurt: 9 }
const made = new Map(), wait = new Map()
const load = (src) => { const im = new Image(); im.src = src; return im.decode().then(() => im) }
const nameOf = (file, hue, head) => `${file}:${hue || 0}:${head || ''}`
/** a strip as he wears it: the cloth turned by `hue` degrees, the hat set on every frame. Made once, kept as a data URL. */
function strip(file, hue, head) {
  const id = nameOf(file, hue, head), h = HATS.indexOf(head)
  if (!hue && h < 0) { made.set(id, `./sprites/${file}.png`); return Promise.resolve(made.get(id)) }
  if (made.has(id)) return Promise.resolve(made.get(id))
  if (!wait.has(id)) wait.set(id, (async () => {
    const im = await load(`./sprites/${file}.png`), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0)
    if (hue) {
      const p = x.getImageData(0, 0, c.width, c.height), d = p.data
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, M = Math.max(r, g, b), m = Math.min(r, g, b), s = M ? (M - m) / M : 0
        let q = M === m ? 0 : M === r ? ((g - b) / (M - m) + 6) % 6 : M === g ? (b - r) / (M - m) + 2 : (r - g) / (M - m) + 4; q *= 60
        if (s < 0.2 || M < 0.18 || (q > 12 && q < 34 && M > 0.35)) continue // hair, metal, white cloth and skin
        q = (q + hue) % 360; const k = (n) => (n + q / 60) % 6, f = (n) => Math.round(255 * (M - M * s * Math.max(0, Math.min(k(n), 4 - k(n), 1)))); d[i] = f(5); d[i + 1] = f(3); d[i + 2] = f(1)
      }
      x.putImageData(p, 0, 0)
    }
    if (h >= 0) {
      const hats = await load('./sprites/dw_hats.png')
      HEAD[file].forEach(([hx, hy], i) => {
        const dx = hx - BASE[0], dy = hy - BASE[1]; x.save(); x.beginPath(); x.rect(i * 64, 0, 64, 64); x.clip()
        x.globalCompositeOperation = 'destination-out'; x.drawImage(hats, h * 64, 64, 64, 64, i * 64 + dx, dy, 64, 64)
        x.globalCompositeOperation = 'source-over'; x.drawImage(hats, h * 64, 0, 64, 64, i * 64 + dx, dy, 64, 64); x.restore()
      })
    }
    const u = c.toDataURL(); made.set(id, u); return u
  })())
  return wait.get(id)
}
export default function Hero({ look = {}, stage = 1, size = 64, act = 'idle', face = 'right', fast = false, still = false, innerRef, className = '' }) {
  const base = suitSprite(look, stage), file = HEAD[`${base}_${act}`] ? `${base}_${act}` : `${base}_idle`, hue = look.hue || 0, head = look.head || null
  const now = made.get(nameOf(file, hue, head)), [, again] = useState(0), body = useRef(null), shown = useRef(null)
  if (now) shown.current = { file, src: now } // until the new strip is ready the one before it stays
  const cur = shown.current
  useEffect(() => { let on = true; if (!now) strip(file, hue, head).then(() => on && again((n) => n + 1)).catch(() => {}); if (!still) for (const a of ['idle', 'walk', 'atk', 'hurt']) if (HEAD[`${base}_${a}`]) strip(`${base}_${a}`, hue, head).catch(() => {}); return () => { on = false } }, [file, hue, head, base, now, still])
  const f = cur?.file
  useEffect(() => {
    if (!f) return
    const n = HEAD[f].length, seq = /hero([789]|1[0-5])_idle/.test(f) ? [0, 0, 0, n - 1] : null, once = /_(atk|hurt)$/.test(f), fps = (FPS[act] || 6) * (fast ? 1.5 : 1); let raf, was = -1; const t0 = performance.now()
    const go = (t) => {
      const q = Math.floor((Math.max(0, t - t0) / 1000) * fps), i = still ? 0 : seq ? seq[Math.floor(q / 2) % seq.length] : once ? Math.min(n - 1, q) : q % n
      if (i !== was) { was = i; if (body.current) body.current.style.backgroundPosition = `${-i * size}px 0` }
      if (!still) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, [f, size, still, act, fast])
  return <span ref={innerRef} className={`dw-hero ${className}`} style={{ width: size, height: size }}><i className="dw-shadow" /><span className="in" style={{ transform: face === 'left' ? 'scaleX(-1)' : undefined }}>
    {cur && <span ref={body} className="b" style={{ backgroundImage: `url(${cur.src})`, backgroundSize: `${HEAD[cur.file].length * size}px ${size}px` }} />}</span></span>
}
/** one icon of the new things */
export const Ico = ({ id, size = 32, className = '' }) => <i className={`dw-ic ${className}`} style={cell(Math.max(0, ICONS.indexOf(id)), size)} aria-hidden="true" />
