/** Small shared pieces of the Digital Gate screens. Images are private data passed in as { sha256: base64 GIF }. */
import { Emo } from '../px'
import { useArt } from './art'

export function Sprite({ sha, img, size = 40, dim = false, title }) {
  const src = useArt(sha, img)
  return (
    <span className={`dg-sprite ${dim ? 'dim' : ''}`} style={{ width: size, height: size }} title={title}>
      {src ? <img src={src} alt="" draggable="false" /> : src === undefined && <i>?</i>}
    </span>
  )
}

/** a Digimon or person standing in a scene: the private art faces left, so `right` mirrors it */
export function Mon({ sha, img, size = 72, right = false, className = '', still = false, innerRef, ...rest }) {
  const src = useArt(sha, img)
  return (
    <span ref={innerRef} className={`dg-mon ${className}`} style={{ width: size, height: size }} {...rest}>
      <span className="dg-mon-shadow" aria-hidden="true" />
      <span className={`dg-mon-in ${still ? '' : 'live'}`}>{src ? <img src={src} alt="" draggable="false" style={right ? { transform: 'scaleX(-1)' } : undefined} /> : src === undefined && <i>?</i>}</span>
    </span>
  )
}

/** how big a Digimon stands on the map, in map pixels: the small device sprites (36 px) one and a half times, the 72 px ones as they are */
export function standSize(b64, k = 1) { let w = 72; try { const s = atob(b64.slice(0, 16)); w = s.charCodeAt(6) + s.charCodeAt(7) * 256 } catch { /* no picture yet */ } return Math.round((w <= 40 ? 54 : 70) * k) }

export const ICON = {
  M01: '🔩', M02: '🌸', M03: '💧', M04: '🪙', M05: '💎', M06: '⚙️', M07: '🫧', M08: '🪨', M09: '🔑', M10: '📡', M11: '🎀', M12: '⭐',
  U1: '🍙', U2: '🌿', U3: '⚾', U4: '🛏️', RX: '🔆', coins: '◆', xp: '✦',
}
export const itemIcon = (id) => ICON[id] || (/^T/.test(id) ? '🏆' : /^MD/.test(id) ? '🏅' : '📦')
export const USE_TH = { U1: 'ผูกพัน +3', U2: 'EXP +40', U4: 'EXP +80', U3: 'ฝึกฝน +1 ขั้น (พลัง +1%)', RX: 'เสริมเกราะ +1 ขั้น (พลัง +1%)' }

export function Loot({ got, items }) {
  const list = Object.entries(got || {}).filter(([, n]) => n > 0)
  if (!list.length) return null
  return <div className="dg-loot">{list.map(([k, n]) => <span key={k} className="dg-lootchip" data-testid="dg-loot"><Emo e={itemIcon(k)} size={20} /> {k === 'coins' ? 'เศษแสง' : items[k]?.name || k} <b>×{n}</b></span>)}</div>
}

export function Bar({ v, max, color = '#4ade80', h = 8 }) {
  return <span className="dg-meterbar" style={{ height: h }}><i style={{ width: `${Math.max(0, Math.min(100, (100 * v) / Math.max(1, max)))}%`, background: color }} /></span>
}
/** one frame of a sheet of our own pictures (dg_*.png), k = size of a map pixel */
const SHEET = { bits: [8, 44, 44], loads: [8, 36, 34], cart: [3, 116, 80], tracks: [6, 64, 52], fire: [6, 44, 56], marks: [9, 92, 48] }
export const Cel = ({ sheet, i, k = 1, className = '', style }) => { const [n, w, h] = SHEET[sheet]; return <i className={`dg-cel ${className}`} style={{ width: w * k, height: h * k, backgroundImage: `url(./sprites/dg_${sheet}.png)`, backgroundSize: `${n * w * k}px ${h * k}px`, backgroundPosition: `${-i * w * k}px 0`, ...style }} aria-hidden="true" /> }
