/** โหมดถ่ายรูป: turns the tank or the flower shelf into a framed picture to keep or share. Everything happens on the device. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { todayBkk } from '../../lib/bkkDate'
import { flowerCanvas } from './art'
import { text } from '../arcade/paint'
import { sfx } from '../../lib/sfx'

const W = 1080, H = 1350, FRAMES = [['ไม้', '#6b4423', '#c9a24a'], ['ทะเล', '#134e63', '#7fd8e6'], ['ราตรี', '#2a1045', '#d946ef'], ['กระดาษ', '#f5ead0', '#b08d57']]
const TONES = [['ปกติ', 'none'], ['อุ่น', 'sepia(.35) saturate(1.25)'], ['ฟิล์มเก่า', 'sepia(.75) contrast(.95)'], ['กลางคืน', 'brightness(.72) saturate(1.2) hue-rotate(-14deg)']]
/** draw the flower shelf (3 × 4) for the picture */
export function shelfCanvas(keys) {
  const c = document.createElement('canvas'); c.width = 960; c.height = 960; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const s = g.createLinearGradient(0, 0, 0, 960); s.addColorStop(0, '#d9f2e4'); s.addColorStop(1, '#8cc3a4'); g.fillStyle = s; g.fillRect(0, 0, 960, 960)
  for (let r = 0; r < 3; r++) { g.fillStyle = '#7a5230'; g.fillRect(30, 296 + r * 310, 900, 26); g.fillStyle = '#a87547'; g.fillRect(30, 296 + r * 310, 900, 8); for (let i = 0; i < 4; i++) { const k = keys[r * 4 + i]; if (k) { const im = flowerCanvas(k), h = 230, w = (h * im.width) / im.height; g.drawImage(im, 142 + i * 226 - w / 2, 298 + r * 310 - h, w, h) } } }
  return c
}
export default function Photo({ source, title, onClose }) {
  const cv = useRef(null), [f, setF] = useState(0), [t, setT] = useState(0), [msg, setMsg] = useState(''), snap = useRef(null)
  if (!snap.current) { const s = source(), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); snap.current = c }
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), s = snap.current, [, base, edge] = FRAMES[f], m = 60, w = W - m * 2, h = 1010; g.imageSmoothingEnabled = false; g.fillStyle = base; g.fillRect(0, 0, W, H); g.fillStyle = edge; g.fillRect(m - 14, m - 14, w + 28, h + 28)
    const k = Math.max(w / s.width, h / s.height), sw = w / k, sh = h / k; g.filter = TONES[t][1]; g.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, m, m, w, h); g.filter = 'none'
    text(g, title, W / 2, 1168, 62, '#fff7dc'); text(g, todayBkk(), W / 2, 1258, 38, '#fde68a')
  }, [f, t, title])
  const blob = () => new Promise((ok) => cv.current.toBlob(ok, 'image/png'))
  const save = async () => { const u = URL.createObjectURL(await blob()), a = document.createElement('a'); a.href = u; a.download = `lifequest-${todayBkk()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); setMsg('บันทึกรูปแล้ว'); sfx('perfect') }
  const share = async () => { const file = new File([await blob()], `lifequest-${todayBkk()}.png`, { type: 'image/png' }); try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else await save() } catch { /* closed by the person */ } }
  return createPortal(<div className="photo lq" role="dialog" aria-modal="true" aria-label="ถ่ายรูป" data-testid="photo">
    <canvas ref={cv} width={W} height={H} data-testid="photo-canvas" />
    <div className="photo-row" role="radiogroup" aria-label="กรอบ">{FRAMES.map(([n, a, b], i) => <button key={n} type="button" role="radio" aria-checked={f === i} onClick={() => setF(i)} data-testid={`photo-f${i}`}><i style={{ background: a, borderColor: b }} />{n}</button>)}</div>
    <div className="photo-row" role="radiogroup" aria-label="โทนสี">{TONES.map(([n], i) => <button key={n} type="button" role="radio" aria-checked={t === i} onClick={() => setT(i)} data-testid={`photo-t${i}`}>{n}</button>)}</div>
    <div className="photo-act"><button type="button" className="px-btn" onClick={onClose} data-testid="photo-close">ปิด</button><button type="button" className="px-btn" onClick={share}>แชร์</button><button type="button" className="px-btn ready" onClick={save} data-testid="photo-save">{msg || 'บันทึกรูป'}</button></div>
  </div>, document.body)
}
