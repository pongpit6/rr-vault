/* Opening a Crystal Duel pack (owner 23 Dec 2026): tear it, turn the five cards one by one. The cards are already in the
 * collection when this opens; closing or skipping loses nothing. Odds and contents: lib/duel/collection.js. */
import Turn3D from './Turn3D'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DuelCard, CardFacts, C, nm } from './DuelCard'
import { CardFocus } from './Card3D'
import { duelFace } from '../lib/duel/cardArt'
import * as CL from '../lib/duel/collection'
import { motionOn, shake, flashEl } from '../lib/juice'
import * as fx from '../lib/fx'
import { sfx } from '../lib/sfx'
import { Emo } from './px'
import { cssUrl, packArt } from './DuelRoom'

const TOP = { rare: 1, epic: 2, legendary: 3 }
const fit = (n) => { const W = innerWidth, H = innerHeight, tall = H > W; return tall ? Math.min(118, (W - 44) / 3) : Math.min(272, (W - 120) / n - 12, (H - 250) * 0.7) }

export default function PackOpen({ line, got, coin, busy, onAgain, onClose }) {
  const L = CL.LINE_BY_ID[line], calm = !motionOn().full
  const [ph, setPh] = useState(calm ? 'cards' : 'pack'), [up, setUp] = useState(() => (calm ? got.map(() => true) : got.map(() => false))), [hot, setHot] = useState(-1), [big, setBig] = useState(null), [w, setW] = useState(() => fit(got.length))
  const box = useRef(null), pack = useRef(null), refs = useRef([]), ts = useRef([]), y0 = useRef(null), upRef = useRef(up); upRef.current = up
  const later = (fn, ms) => ts.current.push(setTimeout(fn, ms / (motionOn().speed || 1)))
  useEffect(() => { const on = () => setW(fit(got.length)); addEventListener('resize', on); return () => { removeEventListener('resize', on); ts.current.forEach(clearTimeout) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const all = up.every(Boolean)
  const tear = () => {
    if (ph !== 'pack') return
    setPh('tear'); sfx('whoosh'); shake(pack.current, 0.6)
    later(() => { sfx('boom'); sfx('open'); if (pack.current) { fx.rays(pack.current, { color: '#fde68a', r: 320, n: 18, life: 900 }); fx.spark(pack.current, { n: 46, speed: 700 }) } flashEl(box.current, 'rgba(255,255,255,.85)') }, 330)
    later(() => setPh('cards'), 620)
  }
  const flip = (k, quick) => {
    if (upRef.current[k]) return
    const t = TOP[C[got[k].id].rarity] || 0, el = refs.current[k], hold = quick || t < 2 ? 0 : t === 3 ? 900 : 480, col = CL.RARITY_COLOR[C[got[k].id].rarity]
    if (hold) { setHot(k); sfx('rumble'); if (el) fx.sparkle(el, { color: col, n: 16, spread: 90 }) }
    later(() => {
      setUp((u) => u.map((x, i) => x || i === k)); sfx('whoosh')
      later(() => {
        if (!el) return
        sfx(['place', 'magic', 'levelup', 'win'][t]); if (t === 3) sfx('boom')
        if (t) { fx.ring(el, { color: col, r: 60 + t * 45, width: 4 + t * 2, life: 460 }); fx.spark(el, { n: 12 + t * 16, colors: [col, '#ffffff', '#fde047'], speed: 320 + t * 130 }) }
        if (t > 1) { fx.rays(el, { color: col, r: 150 + t * 60, n: 16, life: 1500 }); shake(box.current, t - 1) }
      }, 170)
      later(() => setHot((h) => (h === k ? -1 : h)), hold ? 900 : 0)
    }, hold)
  }
  const openAll = () => { let at = 0; got.forEach((x, k) => { if (upRef.current[k]) return; later(() => flip(k), at); at += TOP[C[x.id].rarity] === 3 ? 1900 : TOP[C[x.id].rarity] === 2 ? 1300 : 240 }) }
  useEffect(() => {
    const k = (e) => { if (big) return; if (e.key === 'Escape') { e.stopPropagation(); onClose() } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (ph === 'pack') tear(); else if (!all) openAll() } }
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true)
  })
  const dust = got.reduce((a, x) => a + (x.dust || 0), 0)
  return createPortal(
    <div ref={box} className={`pk ${hot >= 0 ? 'dark' : ''}`} role="dialog" aria-modal="true" aria-label={`เปิดซอง ${L.name}`} data-testid="pack-open" data-ph={ph} data-all={all ? 1 : 0}>
      <button type="button" className="pk-x px-btn" onClick={onClose} data-testid="pk-close">{all ? 'ปิด' : 'ข้าม'}</button>
      {ph !== 'cards' ? (
        <button type="button" ref={pack} className={`pk-pack ${ph}${packArt(line) ? ' art' : ''}`} style={packArt(line) ? { '--pk': cssUrl(packArt(line)) } : undefined} onClick={tear} data-testid="pk-tear" aria-label="ฉีกซอง"
          onPointerDown={(e) => { y0.current = e.clientX }} onPointerMove={(e) => { if (y0.current != null && Math.abs(e.clientX - y0.current) > 46) { y0.current = null; tear() } }} onPointerUp={() => { y0.current = null }}>
          {ph === 'pack' && packArt(line) && !calm && <span className="pk-3d"><Turn3D plain free={false} src={packArt(line)} kind="slab" size={Math.round(Math.min(innerWidth * 0.62, 270, innerHeight * 0.44) * (88 / 60) / 0.8)} name={L.name} testid="pk-turn" /></span>}
          <span className="pk-top" /><span className="pk-body"><img src="./sprites/card/cb_a.png" alt="" draggable="false" /><i><Emo e={L.icon} size={46} /></i><b>{L.name}</b><small>5 ใบ</small></span>
          <em>แตะหรือปาดเพื่อฉีกซอง</em>
        </button>
      ) : <>
        <h3>{all ? (dust ? `ได้ผงคริสตัล +${dust} จากใบซ้ำ` : 'เก็บเข้าคลังแล้ว') : 'แตะการ์ดเพื่อพลิก'}</h3>
        <div className="pk-row">{got.map((x, k) => { const r = C[x.id].rarity, t = TOP[r] || 0; return (
          <div key={k} ref={(el) => { refs.current[k] = el }} className={`pk-card ${up[k] ? 'up' : ''} ${hot === k ? 'hot' : ''}`} data-t={t} data-up={up[k] ? 1 : 0} style={{ '--c': CL.RARITY_COLOR[r], '--i': k, width: w, height: (w * 4) / 3 }} data-testid={`pk-slot-${k}`}>
            <div className="pk-in">
              <button type="button" className="pk-back" onClick={() => flip(k)} aria-label={`พลิกใบที่ ${k + 1}`} tabIndex={up[k] ? -1 : 0} data-testid={`pk-flip-${k}`}><img src="./sprites/card/cb_a.png" alt="" draggable="false" /></button>
              <div className="pk-face">{up[k] && <DuelCard id={x.id} size={w} onClick={() => setBig(x.id)} testid={`pack-card-${k}`} />}</div>
            </div>
            {up[k] && <div className="pk-tag"><span style={{ color: CL.RARITY_COLOR[r] }}>{CL.RARITY_TH[r]}</span>{x.isNew ? <b className="new">ใหม่!</b> : x.dust > 0 ? <b className="dust">ผง +{x.dust}</b> : null}</div>}
          </div>) })}</div>
        <div className="pk-foot">{!all ? <button type="button" className="px-btn ready" onClick={openAll} data-testid="pk-all">พลิกทั้งหมด</button> : <>
          <button type="button" className="px-btn" onClick={onClose} data-testid="pk-done">เสร็จแล้ว</button>
          <button type="button" className="px-btn ready" disabled={busy || coin < CL.PACK_PRICE} onClick={onAgain} data-testid="pk-again">{coin < CL.PACK_PRICE ? `COIN ไม่พอ (มี ${coin})` : `เปิดอีกซอง · ${CL.PACK_PRICE} COIN`}</button></>}</div>
      </>}
      {big && <CardFocus face={duelFace(C[big])} onClose={() => setBig(null)} testid="pack-focus"><CardFacts id={big} /></CardFocus>}
      <span className="sr-only" aria-live="polite">{all ? got.map((x) => nm(x.id)).join(', ') : ''}</span>
    </div>, document.body)
}
