/**
 * Draws the juice kit's floating texts, bursts and flying icons above everything (lib/juice.js).
 * One fixed, click-through layer for the whole app; each effect removes itself when its animation ends.
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { onJuice } from '../lib/juice'
import { sfx } from '../lib/sfx'
import { refreshMusic } from '../lib/music'
import { useStore } from '../store'
import { Emo } from './px'
import ItemIcon from './ItemIcon'

function Fx({ e, done }) {
  useEffect(() => { const t = setTimeout(() => { e.onArrive?.(); done(e.id) }, e.ms + 30); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (e.kind === 'text') return (
    <span className="juice-text" style={{ left: e.x, top: e.y, color: e.color, fontSize: e.size, '--dy': `${-e.dy}px`, '--dx': `${e.dx || 0}px`, animationDuration: `${e.ms}ms`, animationName: e.reduced ? 'fadeIn' : e.crit ? 'juiceCrit' : 'juiceRise' }}>{e.text}</span>)
  if (e.kind === 'banner') return (
    <div className={`juice-banner tone-${e.tone} ${e.reduced ? 'reduced' : ''}`} style={{ left: e.x - e.w / 2, top: e.y, width: e.w, animationDuration: `${e.ms}ms` }} data-testid="juice-banner">
      <b style={{ animationDuration: `${e.ms}ms` }}>{e.text}</b>{e.sub && <small style={{ animationDuration: `${e.ms}ms` }}>{e.sub}</small>}
    </div>)
  if (e.kind === 'reward') return (
    <div className={`juice-reward tone-${e.tone} ${e.reduced ? 'reduced' : ''}`} data-rare={e.rare ?? undefined} style={{ left: e.x, top: e.y, animationDuration: `${e.ms}ms` }} data-testid="reward-pop">
      <b className="jr-title">{e.title}</b>
      {e.items.length > 0 && <div className="jr-items">{e.items.map((it, i) => (
        <span key={i} className="jr-item" style={{ animationDelay: `${e.reduced ? 0 : 160 + i * 140}ms` }}>
          {it.item ? <ItemIcon k={it.item} size={34} /> : <Emo k={it.k} e={it.e} size={34} />}<i className="num">{it.v}</i>
        </span>))}</div>}
    </div>)
  if (e.kind === 'burst') return (
    <span className="juice-burst" style={{ left: e.x, top: e.y }}>
      {e.parts.map((p, i) => <i key={i} style={{ background: p.c, width: p.s, height: p.s, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, animationDuration: `${e.ms}ms` }} />)}
    </span>)
  if (e.kind === 'fly') {
    const mx = (e.from.x + e.to.x) / 2, my = Math.min(e.from.y, e.to.y) - 80
    return (
      <span className="juice-fly" style={{ '--x0': `${e.from.x}px`, '--y0': `${e.from.y}px`, '--x1': `${mx}px`, '--y1': `${my}px`, '--x2': `${e.to.x}px`, '--y2': `${e.to.y}px`, animationDuration: `${e.ms}ms` }}>
        {e.node || (e.item ? <ItemIcon k={e.item} size={e.size} /> : <Emo e={e.icon} size={e.size} />)}
      </span>)
  }
  return null
}

export default function JuiceLayer() {
  const [list, setList] = useState([])
  useEffect(() => onJuice((e) => setList((l) => [...l.slice(-40), e])), [])
  // music follows its switch and volume at once
  useEffect(() => useStore.subscribe((st, prev) => { if (st.ui.music !== prev.ui.music || st.ui.musicVol !== prev.ui.musicVol) refreshMusic() }), [])
  // a soft tap sound on every game button (game screens and full-screen boards only, never the money screens)
  useEffect(() => {
    const on = (ev) => { const b = ev.target.closest?.('button'); if (b && !b.disabled && b.closest('.game-read, [data-board]') && !b.closest('[data-no-tap]')) sfx('tap') }
    document.addEventListener('pointerdown', on, true); return () => document.removeEventListener('pointerdown', on, true)
  }, [])
  const done = (id) => setList((l) => l.filter((x) => x.id !== id))
  return createPortal(<div className="juice-layer" aria-hidden data-testid="juice-layer">{list.map((e) => <Fx key={e.id} e={e} done={done} />)}</div>, document.body)
}
