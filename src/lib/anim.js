/**
 * Character choreography for DOM sprites (juice round 5). Moves the element with the individual `translate`, `scale`
 * and `rotate` properties so it never fights the sprite's own transform (mirroring) or its frame animation.
 * Presentation only; every helper resolves a promise, and calls onHit at the moment of contact, also when motion is off.
 *
 *   lunge(el, target, { onHit })   lean back, dash at the target, strike, return
 *   hurt(el, { dir, power })       knocked back, squashed, red flash
 *   faint(el, { dir })             topples and breaks into pixels
 *   hop(el, { h, n })              a happy jump (win, deal, harvest)
 *   cast(el, { color })            a glowing charge-up with rising lights
 *   spawn(el)                      drops in with a puff of dust
 *   windup(el)                     a short anticipation crouch
 */
import { motionOn } from './juice'
import * as fx from './fx'
import { SHEETS } from './spriteSheets'
import { heroSheet } from './heroStage'

/**
 * Pose sheets drop in by name (backlog §5, PixelLab): when `<hero|mage|ranger|healer|npc…>_hurt` / `_faint` or
 * `mon_<id>_hurt` / `_faint` exists in SHEETS, the sprite plays it once instead of only the coded motion.
 */
export function poseSwap(el, pose, ms = 420) {
  const box = el?.matches?.('[data-actor]') ? el : el?.querySelector?.('[data-actor]'), spr = box?.matches('[data-sprite]') ? box : box?.querySelector('[data-sprite]')
  if (!box || !spr) return false
  const who = box.dataset.actor, name = who.startsWith('mon:') ? `mon_${who.slice(4)}_${pose}` : heroSheet(`${who}_${pose}`), sp = SHEETS[name]
  if (!sp) return false
  const h = spr.offsetHeight || sp.h, k = h / sp.h, old = { bi: spr.style.backgroundImage, bs: spr.style.backgroundSize, an: spr.style.animation, sx: spr.style.getPropertyValue('--sx') }
  spr.style.backgroundImage = `url(./sprites/${name}.png)`; spr.style.backgroundSize = `${sp.w * sp.n * k}px ${h}px`; spr.style.setProperty('--sx', `-${sp.w * sp.n * k}px`)
  spr.style.animation = `sheetRun ${ms}ms steps(${sp.n}) 1 forwards`
  if (pose !== 'faint') setTimeout(() => { spr.style.backgroundImage = old.bi; spr.style.backgroundSize = old.bs; spr.style.animation = old.an; spr.style.setProperty('--sx', old.sx) }, ms)
  return true
}

const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, bottom: r.bottom } }
const play = (el, kf, ms, easing = 'ease-out') => el?.animate ? el.animate(kf, { duration: ms, easing }).finished.catch(() => {}) : Promise.resolve()
const M = () => motionOn()

export function lunge(el, target, { onHit, reach = 0.75, ms = 460, trail = null } = {}) {
  const m = M()
  if (!el || !m.full) { onHit?.(); return Promise.resolve() }
  const a = center(el), b = target ? center(target) : { x: a.x + 120, y: a.y }
  const dx = (b.x - a.x) * reach, dy = (b.y - a.y) * reach * 0.5, dir = Math.sign(dx) || 1, T = ms / m.speed
  poseSwap(el, 'atk', T)
  setTimeout(() => {
    onHit?.()
    if (trail) fx.slash(target || { x: a.x + dx, y: a.y + dy }, { color: trail, ang: dir > 0 ? 0 : Math.PI, r: Math.max(30, (b.w || 60) * 0.55) })
  }, T * 0.46)
  // dust kicked up where it pushed off
  setTimeout(() => fx.smoke({ x: a.x - dir * 6, y: a.bottom - 4 }, { n: 4, r: 5, spread: 40, rise: 10, life: 420, color: '#d6d3d1', alpha: 0.45 }), T * 0.22)
  return play(el, [
    { translate: '0 0', scale: '1 1', offset: 0 },
    { translate: `${-dir * 10}px 2px`, scale: '1.08 0.9', offset: 0.2 },
    { translate: `${dx}px ${dy - 6}px`, scale: '1.12 0.94', offset: 0.42 },
    { translate: `${dx * 0.96}px ${dy}px`, scale: '0.96 1.06', offset: 0.55 },
    { translate: `${dx * 0.9}px ${dy}px`, scale: '1 1', offset: 0.66 },
    { translate: '0 0', scale: '1 1', offset: 1 },
  ], T, 'cubic-bezier(.3,.1,.3,1)')
}
export function hurt(el, { dir = 1, power = 1 } = {}) {
  const m = M()
  if (!el || !m.on) return Promise.resolve()
  poseSwap(el, 'hurt', 420 / m.speed)
  if (!m.full) return play(el, [{ filter: 'brightness(1.8) sepia(1) saturate(5) hue-rotate(-50deg)' }, { filter: 'none' }], 200)
  const p = Math.max(0.4, Math.min(2.2, power)), k = 12 * p * dir
  return play(el, [
    { translate: '0 0', scale: '1 1', filter: 'none' },
    { translate: `${k}px -${3 * p}px`, scale: '0.86 1.1', filter: 'brightness(2.4) sepia(1) saturate(6) hue-rotate(-50deg)', offset: 0.12 },
    { translate: `${k * 1.2}px 0`, scale: '1.1 0.9', filter: 'brightness(1.4) sepia(.8) saturate(4) hue-rotate(-50deg)', offset: 0.3 },
    { translate: `${k * 0.4}px 0`, scale: '1 1', filter: 'none', offset: 0.6 },
    { translate: '0 0', scale: '1 1', filter: 'none' },
  ], 420 / m.speed)
}
export async function faint(el, { dir = 1, dissolve = true } = {}) {
  const m = M()
  if (!el) return
  if (!m.full) { el.style.opacity = '0.25'; return }
  if (poseSwap(el, 'faint', 620 / m.speed)) { // the pose lies down by itself: only a small knock back
    await play(el, [{ translate: '0 0' }, { translate: `${dir * 14}px -6px`, offset: 0.3 }, { translate: `${dir * 18}px 0` }], 900 / m.speed)
    if (dissolve) await fx.dissolve(el, { dir })
    return
  }
  await play(el, [
    { translate: '0 0', rotate: '0deg', opacity: 1 },
    { translate: `${dir * 8}px -10px`, rotate: `${dir * 12}deg`, opacity: 1, offset: 0.35 },
    { translate: `${dir * 18}px 4px`, rotate: `${dir * 80}deg`, opacity: 1 },
  ], 380 / m.speed, 'cubic-bezier(.5,0,.8,.6)')
  el.style.rotate = `${dir * 80}deg`; el.style.translate = `${dir * 18}px 4px`
  if (dissolve) await fx.dissolve(el, { dir })
}
/** undo faint() when the same element is shown again */
export const revive = (el) => { if (el) { el.getAnimations?.().forEach((a) => a.cancel()); el.style.rotate = ''; el.style.translate = ''; el.style.opacity = '' } }
export function hop(el, { h = 18, n = 1 } = {}) {
  const m = M()
  if (!el || !m.full) return Promise.resolve()
  const kf = []
  for (let i = 0; i < n; i++) {
    const o = i / n, s = 1 / n
    kf.push({ translate: '0 0', scale: '1 1', offset: o }, { translate: '0 2px', scale: '1.12 0.86', offset: o + s * 0.15 }, { translate: `0 ${-h}px`, scale: '0.92 1.1', offset: o + s * 0.5 }, { translate: '0 0', scale: '1.08 0.92', offset: o + s * 0.85 })
  }
  kf.push({ translate: '0 0', scale: '1 1', offset: 1 })
  return play(el, kf, (420 * n) / m.speed, 'ease-in-out')
}
export function cast(el, { color = '#a78bfa', ms = 520 } = {}) {
  const m = M()
  if (!el || !m.full) return Promise.resolve()
  const c = center(el)
  fx.ring({ x: c.x, y: c.bottom - 4 }, { color, r: c.w * 0.9, flat: 0.32, life: ms, width: 4 })
  fx.sparkle({ x: c.x, y: c.y }, { color, n: 10, spread: c.w * 0.5 })
  return play(el, [
    { filter: 'none', scale: '1 1' },
    { filter: `drop-shadow(0 0 6px ${color}) brightness(1.3)`, scale: '1.04 1.04', offset: 0.5 },
    { filter: 'none', scale: '1 1' },
  ], ms / m.speed)
}
export function spawn(el, { from = -40 } = {}) {
  const m = M()
  if (!el || !m.full) return Promise.resolve()
  const p = play(el, [
    { translate: `0 ${from}px`, opacity: 0, scale: '0.9 1.1' },
    { translate: '0 0', opacity: 1, scale: '1.15 0.85', offset: 0.7 },
    { translate: '0 0', opacity: 1, scale: '1 1' },
  ], 360 / m.speed, 'cubic-bezier(.5,0,.7,1)')
  setTimeout(() => { const c = center(el); fx.smoke({ x: c.x, y: c.bottom - 2 }, { n: 6, r: 6, spread: 50, rise: 8, life: 500, color: '#e7e5e4', alpha: 0.5 }) }, 250 / m.speed)
  return p
}
export function windup(el, { dir = 1 } = {}) {
  const m = M()
  if (!el || !m.full) return Promise.resolve()
  return play(el, [{ translate: '0 0', scale: '1 1' }, { translate: `${-dir * 6}px 2px`, scale: '1.06 0.92' }, { translate: '0 0', scale: '1 1' }], 240 / m.speed)
}

/** the right attack for who is attacking: the hero dashes and slashes, the mage throws a spell, the ranger shoots, the healer sends light */
export function strike(el, target, { who, power = 1, crit = false, color, onHit } = {}) {
  const w = who || el?.dataset?.actor || el?.querySelector?.('[data-actor]')?.dataset.actor || 'hero'
  const hit = () => { fx.impact(target, { power, crit, color: color || (w.includes('mage') ? '#c084fc' : w.includes('healer') ? '#fef08a' : w.includes('ranger') ? '#86efac' : '#fde047') }); onHit?.() }
  if (w.includes('mage')) { cast(el, { color: '#a78bfa', ms: 360 }); setTimeout(() => fx.projectile(el, target, { kind: 'bolt', color: '#a78bfa', ms: 360, arc: 30, size: 10, onHit: hit }), 200); return }
  if (w.includes('healer')) { cast(el, { color: '#fde047', ms: 320 }); setTimeout(() => fx.projectile(el, target, { kind: 'orb', color: '#fef08a', ms: 380, arc: 50, size: 8, onHit: hit }), 180); return }
  if (w.includes('ranger')) { windup(el); setTimeout(() => fx.projectile(el, target, { kind: 'arrow', color: '#86efac', ms: 260, arc: 18, onHit: hit }), 160); return }
  lunge(el, target, { onHit: hit, trail: crit ? '#fde047' : '#e0f2fe' })
}
