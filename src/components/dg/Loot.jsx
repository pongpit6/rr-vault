/**
 * What a win leaves (owner 29 Dec 2026): it was his the moment he won; here it only falls, bounces, lies there for a
 * breath and rolls into the bag, piece by piece. Gear lands heavier and is held up at the end: a rare piece turns as a
 * solid on its own card, next to what is worn now.
 */
import { useEffect, useRef } from 'react'
import Turn3D from '../Turn3D'
import { Ico } from './Hero'
import { Thing } from './Panels'
import * as W from '../../lib/dg/world'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { fly, motionOn } from '../../lib/juice'

/** at: the place on the map · z: size of a map pixel · to(): where the bag is · onGear(id): a piece has been taken up */
export default function Loot({ at, z, got = {}, gear = [], bag, to, onGear }) {
  const els = useRef([]), cb = useRef(onGear); cb.current = onGear
  const list = useRef(null); list.current ??= [...Object.entries(got).filter(([k, n]) => n && !['gear', 'head'].includes(k)).flatMap(([k, n]) => Array.from({ length: Math.min(3, n) }, () => ({ k }))).slice(0, 12), ...gear.filter((id) => bag[id]).map((id) => ({ k: bag[id].b, gear: id, r: bag[id].r }))].map((p, i, all) => ({ ...p, vx: ((i + 0.5) / all.length - 0.5) * 120 + (Math.random() - 0.5) * 18, vy: -(190 + Math.random() * 70 + (p.gear ? 60 : 0)), d: (Math.random() - 0.3) * 26, wait: i * 45 }))
  useEffect(() => {
    const L = list.current.map((p) => ({ ...p, x: 0, y: -24, n: 0, on: false, up: false })); let raf, last = performance.now(); const t0 = last, full = motionOn().full
    const take = (p, el) => {
      p.up = true; const goal = to(); if (goal && el) fly(el, goal, '✦', { node: p.gear || W.ICONS.includes(p.k) ? <Ico id={p.k} size={30} /> : <Thing id={p.k} size={26} />, size: 30, ms: 520, onArrive: () => { sfx('coin'); goal.animate?.([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 170 }) } }); if (el) el.style.visibility = 'hidden'; if (p.gear) setTimeout(() => cb.current?.(p.gear), full ? 460 : 0)
    }
    if (!full) { L.forEach((p, i) => take(p, els.current[i])); return }
    const go = (t) => {
      const dt = Math.min(0.04, (t - last) / 1000); last = t; let left = 0
      L.forEach((p, i) => {
        const el = els.current[i]; if (!el || p.up) return; left++; const age = t - t0 - p.wait; if (age < 0) return; if (!p.on) { p.on = true; el.style.opacity = 1 }
        if (!p.rest) { p.vy += 760 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > p.d && p.vy > 0) { p.y = p.d; p.n++; if (p.n === 1) { sfx(p.gear ? 'place' : 'tick'); if (p.gear) fx.smoke(el, { n: 5, r: 5, life: 380, spread: 46, alpha: 0.5, rise: 6, color: '#d8cfa8' }) } if (p.n > 2 || p.vy < 70) { p.rest = age } else { p.vy *= -0.42; p.vx *= 0.55 } } el.style.transform = `translate(${(p.x * z).toFixed(1)}px, ${(p.y * z).toFixed(1)}px) rotate(${p.rest ? 0 : Math.round((p.x * 5) / 30) * 30}deg)` }
        else if (age - p.rest > (p.gear ? 620 : 260)) take(p, el)
      })
      if (left) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="dw-loot" style={{ left: at.x * z, top: at.y * z }} data-testid="dw-lootfall" aria-hidden="true">{list.current.map((p, i) => <span key={i} ref={(e) => { els.current[i] = e }} className={p.gear ? 'gear' : ''} style={p.gear ? { '--c': W.RARE[p.r][1] } : undefined}>{p.gear || W.ICONS.includes(p.k) ? <Ico id={p.k} size={(p.gear ? 24 : 18) * z} /> : <Thing id={p.k} size={15 * z} />}</span>)}</span>
}

const NAMES = ['hp', 'atk', 'def', 'spd']
/** a new piece against the one worn in its place: what goes up, what goes down */
export const against = (g, who, id) => { const p = g.w.gear[id], old = p && g.w.gear[g.w.eq[who]?.[W.slotOf(p.b)]], a = p ? W.statOf(p) : {}, b = old ? W.statOf(old) : {}; return { p, old, rows: NAMES.map((k) => [k, ((a[k] || 0) - (b[k] || 0)) * 100]).filter(([k, d]) => (a[k] || b[k]) && Math.abs(d) >= 0.05), up: NAMES.reduce((s, k) => s + ((a[k] || 0) - (b[k] || 0)) * (k === 'spd' ? 2 : 1), 0) > 0 } }
export const Compare = ({ g, who, id }) => { const { old, rows } = against(g, who, id); return <span className="dw-cmp" data-testid="dw-compare"><small>{old ? `เทียบกับ ${W.GEAR[old.b].th}${old.u ? ` +${old.u}` : ''} ที่ใส่อยู่` : 'ช่องนี้ยังว่าง'}</small><span>{rows.map(([k, d]) => <b key={k} className={d > 0 ? 'up' : 'down'}>{W.STAT_TH[k]} {d > 0 ? '▲' : '▼'}{Math.abs(d).toFixed(1).replace(/\.0$/, '')}%</b>)}{!rows.length && <b>เท่ากัน</b>}</span></span> }
/** a rare piece, held up: turns in his hand */
export function GearShow({ g, who, id, onWear, onKeep }) {
  const p = g.w.gear[id]; if (!p) return null; const i = W.ICONS.indexOf(p.b), worn = W.wornBy(g, id) === who, [rare, c] = W.RARE[p.r]
  return <div className="dw-show" style={{ '--c': c }} data-testid="dw-gearshow" data-r={p.r}>
    <Turn3D src="./sprites/dw_icons.png" box={{ x: (i % 8) * 32, y: Math.floor(i / 8) * 32, w: 32, h: 32 }} kind={p.b[0] === 'w' ? 'thin' : 'soft'} size={150} color={c} name={W.GEAR[p.b].th} back={<Ico id={p.b} size={112} />} testid="dw-turn" />
    <b className="nm">{W.GEAR[p.b].th}</b><span className="ra">{rare}</span><small>{W.statText(W.statOf(p))}</small><small className="set">ชุด{W.SETS[W.GEAR[p.b].set].th} · 2 ชิ้น {W.SETS[W.GEAR[p.b].set].two[0]}</small>
    {worn ? <b className="dg-ok">ใส่อยู่แล้ว</b> : <Compare g={g} who={who} id={id} />}
    <div className="dg-actions">{!worn && <button type="button" className="dg-btn gold" onClick={onWear} data-testid="dw-wearnow">ใส่เลย</button>}<button type="button" className="dg-btn" onClick={onKeep} data-testid="dw-keep">{worn ? 'ไปต่อ' : 'เก็บเข้ากระเป๋า'}</button></div></div>
}
