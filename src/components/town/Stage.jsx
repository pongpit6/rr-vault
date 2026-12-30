/**
 * The look of every Town page (owner, 26 Dec 2026: "ข้อความมันเยอะ … ควรทำให้เห็นไอคอนของ และให้ความรู้สึกเหมือนเล่นเกม"):
 * a living scene with the person who runs the place, goods as pictures with a price tag, one large card for the chosen thing, one button.
 * Only the look lives here. Prices, odds and limits stay with the rules (services.js, equip.js, cards.js, town.js, farm.js).
 */
import './town.css'
import { useEffect, useRef, useState } from 'react'
import { SHEETS } from '../../lib/spriteSheets'
import { motionOn } from '../../lib/juice'
import { itemName } from '../../lib/farm'
import { Emo } from '../px'
import ItemIcon from '../ItemIcon'
import { openItem } from '../FarmKit'
import { sfx } from '../../lib/sfx'
import { wornOf } from '../../lib/costumes'
import { todOf, phaseArt } from '../../lib/timeOfDay'

export const spr = (n) => `./sprites/${n}.png`
/** the same backdrop at this hour (Bangkok) */
export const nowArt = (base) => phaseArt(base, todOf().id)
/** the page itself. split = scene left, goods right on a PC; 'tri' = scene, goods, chosen thing (on a PC the chosen thing stands under the scene) */
export function Tn({ split, children, testid, className = '' }) {
  return <div className={`tn ${split ? 'split' : ''} ${split === 'tri' ? 'tri' : ''} ${className}`} data-motion={motionOn().on ? undefined : 'off'} data-testid={testid}>{children}</div>
}
export const Side = ({ children, className = '' }) => <div className={`tn-side ${className}`}>{children}</div>
/** what the person in the scene says: the first line, or what just happened */
export const useSay = (first) => { const [m, set] = useState(null); return [m ?? first, set] }
/** the hero in the clothes he wears now: strip name without _idle/_atk */
export const heroName = (rpg, skin = undefined) => { if (skin === undefined) { const c = wornOf(rpg.farm).knight; if (c) return `cos/${c}_hero`; skin = rpg.skin } const n = skin ? skin.sheet || skin.id : `hero${rpg.outfit?.stage ?? 1}`; return SHEETS[`${n}_idle`] ? n : 'hero' }
/** one animated strip (npc_smith_idle, hero_atk …); a still when there is no strip or motion is off */
export function Sprite({ n, w = 96, className = '', style, ms = 1100 }) {
  const s = SHEETS[n], f = s?.n || 1, still = !motionOn().on || f < 2
  return <i aria-hidden className={`tn-sp ${className}`} style={{ width: w, height: s ? (w * s.h) / s.w : w, backgroundImage: `url(${spr(n)})`, backgroundSize: `${w * f}px 100%`, '--w': `${-w * f}px`, animation: still ? 'none' : `tn-sp ${ms}ms steps(${f}) infinite`, ...style }} />
}
/** the picture on top. counter = a wooden counter in front of the person */
export function Scene({ bg, npc, say, h = 176, counter = false, pos = '50% 62%', className = '', children, testid, sayId }) {
  return <div className={`tn-scene ${counter ? 'has-counter' : ''} ${bg === 'pg_market' ? 'street' : ''} ${className}`} style={{ '--h': `${h}px`, backgroundImage: `url(${spr(bg)})`, ...(bg === 'pg_market' ? {} : { backgroundPosition: pos }) }} data-testid={testid}>
    {npc && <Sprite n={`${npc}_idle`} w={104} className="tn-npc" />}{children}{counter && <i className="tn-counter" />}
    {say && <p className="tn-say" key={say} role="status" data-testid={sayId}>{say}</p>}
  </div>
}
/** a description in lines, split at " · " but never inside brackets */
export const lines = (t = '') => t.split(/ · (?![^(]*\))/)
export const Fiat = ({ v }) => <span className="tn-money"><Emo k="em_fiat" size={18} />{Number(v).toLocaleString()}</span>
export const Gold = ({ v }) => <span className="tn-money"><Emo k="em_gold" size={18} />{Number(v).toLocaleString()}</span>
/** the one button. why = the reason it cannot be pressed, shown on the button itself */
export function Go({ ok = true, why, children, onClick, testid, className = '' }) {
  return <button type="button" className={`tn-go ${ok ? '' : 'off'} ${className}`} disabled={!ok} onClick={onClick} data-testid={testid}>{!ok && why ? why : children}</button>
}
export const Cost = ({ p }) => <>{p.fiat > 0 && <Fiat v={p.fiat} />}{p.gold > 0 && <Gold v={p.gold} />}{!p.fiat && !p.gold && 'ฟรี'}</>
/** "ขาด 120 FIAT" when the wallet does not reach the price */
export const lack = (rpg, p) => [p.fiat > rpg.fiat && `${(p.fiat - rpg.fiat).toLocaleString()} FIAT`, p.gold > rpg.gold && `${p.gold - rpg.gold} GOLD`].filter(Boolean).join(' · ')
/** goods in a row (phone: swipe, PC: they wrap). items: { id, art, tag, done, mark, dim, label } */
export function Rail({ items, on, onPick, big = false, testid, label }) {
  const ref = useRef(null)
  useEffect(() => { const el = ref.current, b = el?.querySelector('[aria-pressed=true]'); if (b && b.offsetLeft + b.offsetWidth > el.clientWidth) el.scrollLeft = b.offsetLeft - el.clientWidth / 2 }, [items.length])
  return <div className={`tn-rail ${big ? 'big' : ''}`} ref={ref} data-testid={testid} role="group" aria-label={label}>{items.map((x) => <button key={x.id} type="button" aria-pressed={on === x.id} aria-label={x.label} title={x.label} onClick={() => { sfx('tap'); onPick(x.id) }} data-testid={x.testid} data-state={x.state}>
    <span className={x.dim ? 'dim' : ''}>{x.art}</span>{x.tag != null && <em className={x.done ? 'got' : x.state === 'ready' ? 'can' : ''}>{x.tag}</em>}{x.mark && <i className="tn-dot" />}</button>)}</div>
}
/** the chosen thing, large. c = its colour */
export function Pick({ c = '#fbbf24', art, name, sub, subColor, children, action, info, testid, k }) {
  return <div className="tn-pick" style={{ '--c': c }} key={k} data-testid={testid}><div className="tn-pick-art">{art}</div><div className="tn-pick-txt"><b>{name}</b>{sub && <i style={{ color: subColor }}>{sub}</i>}{children}</div>{info && <span className="tn-pick-info">{info}</span>}{action}</div>
}
export const Pips = ({ n, max, label }) => <span className="tn-pips" role="img" aria-label={label}>{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
export const shortOf = (need, bag) => Object.entries(need).filter(([k, v]) => (bag[k] || 0) < v).map(([k, v]) => [k, v - (bag[k] || 0)])
/** materials in slots ▶ what comes out. Green = enough, red = short; a tap on a slot shows where it drops */
export function Needs({ need, bag, out, pop }) {
  return <div className="tn-needs">{Object.entries(need).map(([k, v]) => { const have = bag[k] || 0; return <button key={k} type="button" className={have >= v ? 'y' : 'x'} onClick={() => openItem(k)} data-testid={`need-${k}`} aria-label={`${itemName(k)} มี ${have} ใช้ ${v} แตะเพื่อดูว่าหาได้จากไหน`} title={`${itemName(k)} · แตะเพื่อดูว่าหาได้จากไหน`}><ItemIcon k={k} size={36} /><small>{have > 999 ? '999+' : have}/{v}</small></button> })}
    <span className="tn-arrow" aria-hidden>▶</span><span className="tn-out" key={pop || 0} data-pop={!!pop}>{out}</span></div>
}
/** "ขาดผ้า 3" for the button of a recipe */
export const missTxt = (need, bag) => { const m = shortOf(need, bag); return m.length ? `ขาด${itemName(m[0][0])} ${m[0][1]}${m.length > 1 ? ` +อีก ${m.length - 1} อย่าง` : ''}` : '' }
/** people or places to choose from */
export function Tabs({ items, on, onPick, testid, label, className = '' }) {
  return <div className={`tn-tabs ${className}`} style={{ '--n': items.length }} role="tablist" aria-label={label} data-testid={testid}>{items.map((x) => <button key={x.id} type="button" role="tab" aria-selected={on === x.id} onClick={() => { sfx('tap'); onPick(x.id) }} data-testid={x.testid} title={x.th}>{x.art}<span>{x.t}{x.th && <small>{x.th}</small>}</span>{x.n > 0 && <i className="tn-n">{x.n}</i>}{x.dot && <i className="tn-dot" />}</button>)}</div>
}
