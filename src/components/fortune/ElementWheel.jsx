/** ธาตุในตัวคุณ: the five elements as a circle (each feeds the next). Size = how much of it the birth chart holds; a green ring helps you, an orange one is to be used with care. */
import { useState } from 'react'
import { PxIcon, drawPxIcon } from '../px'
import Pix, { blob } from './Pix'
import { EL, EL_ICON, EL_COLOR } from '../../lib/fortune/bazi'
import { EL_ADVICE } from '../../lib/fortune/baziText'

const ROOM = typeof Image === 'undefined' ? {} : new Image()
export default function ElementWheel({ N }) {
  const first = N.fav[0] ?? N.dmEl, [sel, setSel] = useState(first), S = 300, C = S / 2, R = 104, max = Math.max(...N.count, 1), rad = (e) => Math.round(17 + (N.count[e] / max) * 5)
  const at = (e, r = R) => { const a = (e / 5) * 2 * Math.PI; return [C + Math.sin(a) * r, C - Math.cos(a) * r] }
  const role = (e) => (N.fav.includes(e) ? ['ช่วยคุณ', '#4ade80', '▲'] : N.unfav.includes(e) ? ['ใช้พอดี', '#fb923c', '!'] : ['กลาง ๆ', '#a596bd', '●'])
  const most = N.count.indexOf(Math.max(...N.count)), none = N.count.map((v, e) => (v ? null : e)).filter((e) => e != null), [word, color] = role(sel)
  // the round window of the room in the middle, the five elements around it; sparks run from an element to the one it feeds, more of it = more sparks
  const paint = (g, now) => {
    if (!ROOM.src) ROOM.src = './sprites/st_fortune.png'
    if (ROOM.complete && ROOM.naturalWidth) { g.save(); g.beginPath(); for (let y = -24; y <= 24; y++) { const w = Math.floor(Math.sqrt(24 * 24 - y * y + 12)); g.rect(75 - w, 75 + y, w * 2 + 1, 1) } g.clip(); g.drawImage(ROOM, 135, 8, 49, 49, 51, 51, 49, 49); g.restore() }
    drawPxIcon(g, EL_ICON[N.dmEl], 59, 59, 32)
    for (let e = 0; e < 5; e++) for (let k = 0; k < 9; k++) { const a = ((e + 0.36 + (k / 8) * 0.28) / 5) * 2 * Math.PI; g.fillStyle = '#5a4380'; g.fillRect(Math.round(75 + Math.sin(a) * 52), Math.round(75 - Math.cos(a) * 52), 2, 2) }
    for (let e = 0; e < 5; e++) for (let i = 0; i < Math.min(4, N.count[e]); i++) { const t = (now / 2800 + i / 4 + e * 0.13) % 1, a = ((e + 0.3 + t * 0.4) / 5) * 2 * Math.PI, x = Math.round(75 + Math.sin(a) * 52), y = Math.round(75 - Math.cos(a) * 52); g.fillStyle = EL_COLOR[e]; g.fillRect(x - 1, y - 1, 4, 4); g.fillStyle = '#fff'; g.fillRect(x, y, 2, 2) }
    for (let e = 0; e < 5; e++) { const [x, y] = at(e).map((v) => v / 2), r = rad(e), on = e === sel; blob(g, on ? '#ffffff' : '#140e2c', x, y, r + 1); blob(g, role(e)[1], x, y, r); blob(g, '#140e2c', x, y, r - 2); g.globalAlpha = N.count[e] ? 0.75 : 0.2; blob(g, EL_COLOR[e], x, y, r - 3); g.globalAlpha = 1; drawPxIcon(g, EL_ICON[e], Math.round(x) - 16, Math.round(y) - 16 - (on && Math.floor(now / 400) % 2 ? 1 : 0), 32) }
  }
  return <div className="ftn-el" data-testid="element-wheel">
    <div className="pixbox"><Pix w={150} h={150} draw={paint} />
      <svg viewBox={`0 0 ${S} ${S}`} role="group" aria-label="วงล้อธาตุห้า">{[0, 1, 2, 3, 4].map((e) => { const [x, y] = at(e), r = rad(e) * 2, q = role(e); return <g key={e} onClick={() => setSel(e)} role="button" tabIndex="0" onKeyDown={(k) => k.key === 'Enter' && setSel(e)} aria-label={`ธาตุ${EL[e]} ${q[0]}`} style={{ cursor: 'pointer' }} data-testid={`el-${e}`}><circle cx={x} cy={y} r={r + 6} fill="transparent" />
        <rect x={x + r * 0.5} y={y - r - 4} width="22" height="22" fill={q[1]} stroke="#140e2c" strokeWidth="2" /><text x={x + r * 0.5 + 11} y={y - r + 12} textAnchor="middle" fontSize="13" fontWeight="900" fill="#140e2c">{q[2]}</text></g> })}</svg></div>
    <div className="say">
      <p>คุณคือธาตุ<b>{EL[N.dmEl]}</b> {N.strength === 'strong' ? 'กำลังแข็ง' : N.strength === 'weak' ? 'กำลังอ่อน' : 'กำลังค่อนข้างกลาง'} ในผังมี<b>{EL[most]}</b>มากสุด{none.length ? <> และไม่มี<b>{none.map((e) => EL[e]).join(' ')}</b></> : ' และครบทั้งห้าธาตุ'}</p>
      <div className="tip" style={{ '--c': color }} data-testid="element-tip"><div className="flex items-center gap-2"><PxIcon name={EL_ICON[sel]} size={32} /><b>ธาตุ{EL[sel]}</b><span style={{ color }}>{word}</span></div>
        {N.fav.includes(sel) ? <ul><li><small>สี</small>{EL_ADVICE[sel].color}</li><li><small>ทิศ</small>{EL_ADVICE[sel].dir}</li><li><small>งาน</small>{EL_ADVICE[sel].work}</li><li><small>ลองทำ</small>{EL_ADVICE[sel].act}</li></ul> : <p>{N.unfav.includes(sel) ? 'มีมากไปจะเพิ่มแรงกดให้ผัง ใช้แต่พอดี' : 'ไม่ได้ช่วยหรือถ่วงดวงเป็นพิเศษ'}</p>}</div>
      <p className="ftn-src">วงใหญ่ = มีมากในผัง · ประกายที่วิ่ง = ธาตุหนึ่งหนุนธาตุถัดไป</p>
    </div>
  </div>
}
