/**
 * งานเลี้ยงท้ายวัน (lib/feast.js): the town sits down in the evening street, what he did today is read out one after another, every deed brings a dish, two more
 * guests and a firework. A tap goes to the end; without motion it opens at the end and stands still. No money amounts, no reward.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Emo } from './px'
import { actor, icon, img, pic } from './arcade/paint'
import { LH, LW, STREET, drawLandBack } from './LandScene'
import { NPC_BY_ID, RESIDENTS, WORKSHOP } from '../lib/town'
import { deedsOf, feastDue, feastLevel, feastOpen, FEASTS } from '../lib/feast'
import { todayBkk } from '../lib/bkkDate'
import { busyNow } from '../lib/moments'
import { motionOn } from '../lib/juice'
import { sfx, rise, voice } from '../lib/sfx'

const DISH = ['🍲', 'pr_vegbasket', '🍎', '🎂', 'it_bowl', 'rl_snack', '🍵'], HUES = ['#fde047', '#f0abfc', '#67e8f9', '#86efac', '#fdba74', '#fca5a5']
/** everybody who really lives here, the hero's friends first */
const guests = (rpg) => [...new Set([...(rpg.party || []).filter((p) => p.joined && p.id !== 'knight').map((p) => p.id), ...RESIDENTS.map((r) => r.sprite), ...Object.values(WORKSHOP), ...(rpg.town?.npcs || []).map((id) => NPC_BY_ID[id]?.sprite)].filter(Boolean))]

/** the button under the town: from 18:00 */
export function FeastDoor({ rpg, auto = false }) {
  const [on, setOn] = useState(false), day = todayBkk(), deeds = deedsOf(rpg, day), due = feastDue(rpg.farm, deeds, day), seen = rpg.farm?.feastSeen === day, L = FEASTS[feastLevel(deeds)]
  useEffect(() => { if (!auto || !due) return; const id = setTimeout(() => { if (!busyNow() && !document.querySelector('.pl-app, .rite, .moment, [role=dialog]')) setOn(true) }, 1600); return () => clearTimeout(id) }, [auto, due])
  if (!on && (!feastOpen() || !deeds.length)) return null
  return <>
    <button type="button" className="feast-door" data-new={seen ? 0 : 1} onClick={() => { sfx('open'); setOn(true) }} data-testid="feast-door"><Emo e="🎆" size={34} /><span><b>Today&apos;s Feast</b><small>{L.th} · วันนี้ทำไป {deeds.length} เรื่อง</small></span><em>{seen ? 'AGAIN' : 'JOIN'}</em></button>
    {on && <Feast rpg={rpg} deeds={deeds} onDone={() => { setOn(false); rpg.feastSeen() }} />}
  </>
}
export function Feast({ rpg, deeds: d0, onDone }) {
  const mo = motionOn(), [deeds] = useState(d0), lv = feastLevel(deeds), F = FEASTS[lv], END = deeds.length + 1, [k, setK] = useState(() => (mo.full ? 0 : END)), cv = useRef(null), S = useRef({ k: 0, fw: [], next: 0 }), folk = useRef(guests(rpg)), t0 = useRef(performance.now()); S.current.k = k; S.current.lv = lv; S.current.n = deeds.length
  useEffect(() => { if (k >= END) return; const id = setTimeout(() => setK((x) => x + 1), (k === 0 ? 1500 : 1050) / (mo.speed || 1)); return () => clearTimeout(id) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!mo.full) return; if (k === 0) { sfx('open'); setTimeout(() => sfx('gong'), 250) } else if (k < END) { rise(k * 2 + 2, 0.12); sfx('point'); voice(folk.current[(k * 2) % folk.current.length], 3); S.current.fire = 1 } else { sfx('win'); S.current.fire = 2 + lv * 2 } }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), bd = document.createElement('canvas'), b = bd.getContext('2d'); bd.width = LW; bd.height = LH; let raf = 0, last = performance.now(), bt = -9, alive = true, ok = false
    const frame = (now) => {
      if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; const s = S.current, t = mo.full ? now / 1000 : 2, d = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight
      if (c.width !== Math.round(w * d)) c.width = Math.round(w * d); if (c.height !== Math.round(h * d)) c.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false
      if (t - bt > 0.12 || !ok) { b.imageSmoothingEnabled = false; ok = drawLandBack(b, rpg.town?.landLv || 1, now, { tod: 'night' }); bt = t }
      const z = Math.max(w / LW, (h * 0.62) / LH), gy = h * 0.66, top = gy - STREET * z; g.fillStyle = '#0a1030'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const u = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1, v = Math.abs(Math.sin(i * 311.7) * 43758.5) % 1; g.globalAlpha = 0.4 + Math.sin(t * 2 + i) * 0.3; g.fillStyle = '#fff'; g.fillRect(u * w, v * Math.max(20, top + 30), 2, 2) } g.globalAlpha = 1
      if (ok) { const n = Math.ceil(w / (LW * z)); for (let i = 0; i < n; i++) g.drawImage(bd, i * LW * z - (n * LW * z - w) / 2, top, LW * z, LH * z) } g.fillStyle = '#33291f'; g.fillRect(0, top + LH * z - 1, w, h); { const q = g.createLinearGradient(0, gy, 0, h); q.addColorStop(0, 'rgba(11,18,32,0)'); q.addColorStop(1, 'rgba(11,18,32,.8)'); g.fillStyle = q; g.fillRect(0, gy, w, h - gy) }
      // fireworks: one for every deed, more at the end
      if (mo.full) { if (s.fire > 0 && t > s.next) { s.fire--; s.next = t + 0.34; const x = w * (0.16 + Math.random() * 0.68), y = h * (0.07 + Math.random() * 0.2), cc = HUES[Math.floor(Math.random() * HUES.length)]; s.fw.push({ x, y, c: cc, t: 0, a: Array.from({ length: 26 }, (_, i) => [(i / 26) * 6.283, 60 + Math.random() * 70]) }); sfx('boom') } if (s.k >= END && s.lv >= 2 && !s.fire && t > s.next + 1.1) s.fire = 1 }
      for (const q of s.fw) { q.t += dt; const u = q.t / 1.3; g.globalAlpha = Math.max(0, 1 - u); for (const [a, v] of q.a) { const r = v * (1 - (1 - Math.min(1, u * 1.4)) ** 2), x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r + u * u * 34; g.fillStyle = u < 0.2 ? '#fff' : q.c; g.fillRect(x - 2.5, y - 2.5, 5, 5) } g.globalAlpha = Math.max(0, 0.35 - q.t); g.fillStyle = q.c; g.fillRect(0, 0, w, gy) } g.globalAlpha = 1; s.fw = s.fw.filter((q) => q.t < 1.3)
      const m = Math.max(0.8, Math.min(1.5, w / 430)), la = img('pr_lantern'); if (la) for (let i = 0; i < 9; i++) { const x = ((i + 0.5) / 9) * w, y = gy - 150 * m + Math.sin(i * 1.1) * 10 + Math.sin(t * 1.5 + i) * 2; if (i % 2 === 0 || s.lv > 0) { g.globalAlpha = 0.13; g.fillStyle = '#fde047'; g.beginPath(); g.arc(x, y + 13 * m, 22 * m, 0, 7); g.fill(); g.globalAlpha = 1; g.drawImage(la, x - 13 * m, y, 26 * m, 26 * m) } }
      // guests behind the table, the table, what stands on it, the hero and guests in front
      const L = folk.current, seat = Math.min(L.length, 2 + Math.min(s.k, s.n) * 2 + (s.k >= END ? s.lv * 2 : 0)), back = L.slice(0, seat).filter((_, i) => i % 2 === 0), front = L.slice(0, seat).filter((_, i) => i % 2), wide = Math.min(w * 0.94, (120 + seat * 38) * m), x0 = w / 2 - wide / 2, hop = (i) => (mo.full && (s.k >= END || Math.floor(t * 1.7) % 5 === i % 5) ? Math.abs(Math.sin(t * 7 + i)) * 9 : 0)
      back.forEach((id, i) => actor(g, id, x0 + ((i + 0.5) / back.length) * wide, gy + 6 * m - hop(i), 66 * m, { t: t + i * 0.3, face: i < back.length / 2 ? 1 : -1 }))
      const ty = gy + 14 * m, th = 26 * m; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0 + 6, ty + th + 18 * m, wide - 12, 8); g.fillStyle = '#451a03'; g.fillRect(x0 + 12 * m, ty + th, 9 * m, 22 * m); g.fillRect(x0 + wide - 21 * m, ty + th, 9 * m, 22 * m); g.fillStyle = '#7c2d12'; g.fillRect(x0, ty + 4, wide, th); g.fillStyle = s.lv >= 2 ? '#fff7ed' : '#b45309'; g.fillRect(x0, ty - 5 * m, wide, 15 * m); if (s.lv >= 2) { g.fillStyle = '#dc2626'; for (let i = 0; i < wide / (22 * m); i++) g.fillRect(x0 + i * 22 * m, ty + 6 * m, 11 * m, 5 * m) }
      const dishes = 1 + Math.min(s.k, s.n); for (let i = 0; i < dishes; i++) { const x = x0 + ((i + 0.5) / dishes) * wide, e = DISH[i % DISH.length]; if (e.startsWith('pr_')) pic(g, e, x, ty + 3, 34 * m); else icon(g, e, x, ty - 9 * m, 30 * m); if (mo.full) { g.fillStyle = 'rgba(255,255,255,.35)'; const u = (t * 0.7 + i * 0.3) % 1; g.globalAlpha = 1 - u; g.fillRect(x + Math.sin(u * 6) * 3, ty - 26 * m - u * 22, 3, 6); g.globalAlpha = 1 } }
      const fy = gy + 84 * m; front.forEach((id, i) => { const u = (i + 0.5) / front.length, x = x0 + u * wide * 0.4 + (u > 0.5 ? wide * 0.6 : 0); actor(g, id, x, fy - hop(i + 3) + (i % 2) * 10, 70 * m, { t: t + i * 0.4, face: x < w / 2 ? 1 : -1 }) }); actor(g, 'hero', w / 2, fy + 18 - (mo.full && s.k >= END ? Math.abs(Math.sin(t * 6)) * 14 : 0), 96 * m, { t, act: 'idle' })
      if (mo.full) raf = requestAnimationFrame(frame); else raf = setTimeout(() => frame(performance.now()), 500)
    }
    frame(performance.now()); return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(raf) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onDone() } }; window.addEventListener('keydown', key, true); return () => { document.body.style.overflow = o; window.removeEventListener('keydown', key, true) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className={`feast ${mo.full ? '' : 'calm'}`} role="dialog" aria-modal="true" onClick={(e) => { if (!e.target.closest('button') && performance.now() - t0.current > 350 && k < END) setK(END) }} data-testid="feast" data-k={k} data-lv={lv}>
    <canvas ref={cv} aria-hidden />
    <div className="feast-list"><h2>{k >= END ? F.en : 'TODAY'}<small>{k >= END ? F.th : 'วันนี้ท่านทำอะไรมาบ้าง'}</small></h2>
      <ul>{deeds.map((x, i) => <li key={x.id} data-on={k > i ? 1 : 0}><Emo e={x.e} size={26} /><span>{x.th}</span><b>{x.unit ? <>{x.n.toLocaleString()} <small>{x.unit}</small></> : '✓'}</b></li>)}</ul></div>
    <div className="feast-foot">{k >= END ? <><p>{F.d}</p><button type="button" onClick={() => { sfx('click'); onDone() }} data-testid="feast-ok">GOOD NIGHT</button></> : <small>แตะเพื่อข้าม</small>}</div>
  </div>, document.body)
}
