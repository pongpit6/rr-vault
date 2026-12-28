/** Canvas helpers of the arcade games: pixel sprites, particles, bars and text. Game rules live in lib/arcade/*. */
import { SHEETS } from '../../lib/spriteSheets'
import { drawMaiden } from '../riseFx'
import { heroSheet, petSprite } from '../../lib/heroStage'
import { mirrorMon } from '../../lib/farmData'
import { drawPxIcon, emoKey } from '../px'
import { GV } from '../../lib/gvSheets'
import '../../lib/pxSheets'
import { BIG_FROM, bigFrame, bigOf } from '../../lib/bigSheets'

const IM = {}, WHITE = {}
export function img(name) { let i = IM[name]; if (!i) { i = IM[name] = new Image(); i.src = `./sprites/${name}.png` } return i.complete && i.naturalWidth ? i : null }
/** a one-colour copy of a sheet, for the hit flash and the silhouettes */
function tinted(name, colour) { const k = `${name}|${colour}`; if (WHITE[k]) return WHITE[k]; const im = img(name); if (!im) return null; const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); return (WHITE[k] = c) }
/** a still picture with a thick coloured edge, so it stands out from any backdrop */
const EDGED = {}
export function outlined(name, colour, w = 2) { const k = `${name}|${colour}|${w}`; if (EDGED[k]) return EDGED[k]; const im = img(name), W = tinted(name, colour), D = tinted(name, '#0b1220'); if (!im || !W || !D) return null; const p = w + 2, c = document.createElement('canvas'); c.width = im.naturalWidth + p * 2; c.height = im.naturalHeight + p * 2; const g = c.getContext('2d'); for (const [T, r] of [[D, w + 1], [W, w]]) for (let i = 0; i < 16; i++) g.drawImage(T, p + Math.round(Math.cos(i * 0.3927) * r), p + Math.round(Math.sin(i * 0.3927) * r)); g.drawImage(im, p, p); return (EDGED[k] = c) }
/** name, frames and natural facing of an actor ('hero' | 'mage' | 'mon:<id>' | any still) */
export function sheetOf(who, act = 'idle') {
  if (who.startsWith('mon:')) { const id = who.slice(4), pose = act !== 'idle' && SHEETS[`mon_${id}_${act}`] ? `mon_${id}_${act}` : null, an = pose || (SHEETS[`mon_${id}_anim`] ? `mon_${id}_anim` : null); return { name: an || `mon_${id}`, sp: an ? SHEETS[an] : null, left: !mirrorMon(id) } }
  const nm = heroSheet(`${who}_${act}`), idle = heroSheet(`${who}_idle`), k = SHEETS[nm] ? nm : SHEETS[idle] ? idle : null
  return k ? { name: k, sp: SHEETS[k], left: false } : { name: petSprite(who), sp: null, left: false }
}
/** the small effect strips are fetched when a game opens, so the first blow already has its picture */
export const warmFx = () => { for (const k in GV) img(k) }
/** the monsters drawn last, so a dying one can be drawn once more (fx.die) without the views keeping anything */
const SEEN = []
const lastSeen = (x, y, far) => { let best = null, d = far; for (let i = SEEN.length - 1; i >= 0; i--) { const q = SEEN[i], a = Math.hypot(q.x - x, q.y - q.h * 0.4 - y); if (a < d - 0.5) { d = a; best = q } } return best }
/** how a kind of monster goes: soft ones melt, hard ones crumble, spirits leave, the rest is thrown away */
export const deathOf = (id) => (/slime|ooze|leech|eel|frog|toad|lizard|jelly|snail|worm|magma/.test(id) ? 'melt' : /golem|rock|mole|turtle|armor|skeleton|gargoyle|mimic|crab|beetle|treant|drill|snowman|scarab|knight|mammoth|statue/.test(id) ? 'crumble' : /ghost|wraith|wisp|banshee|shadow|candle|bat|imp|skull|reaper|spirit|mummy|hag|core/.test(id) ? 'soul' : 'fling')
/** a looping sign over a foe: burnsparks, poisondrips, stunbolts, confuseorbit, icecrystaltrap, sleepbubbles; (x, y) = its feet, h = its height */
export function aura(g, name, x, y, h, t, { alpha = 0.9, up = 0 } = {}) { const im = img(`gv/${name}`), sp = SHEETS[`gv/${name}`]; if (!im || !sp) return; const f = Math.floor(t * 9) % sp.n; g.save(); g.globalAlpha *= alpha; g.drawImage(im, f * sp.w, 0, sp.w, sp.h, x - h / 2, y - h - up, h, h); g.restore() }
/** draw an actor standing on (x, y); p 0..1 = progress of a one-shot pose, else it loops */
export function actor(g, who, x, y, h, { act = 'idle', t = 0, p = null, face = 1, flash = 0, alpha = 1, rot = 0, sx = 1, sy = 1, shadow = true, tint = null } = {}) {
  let S = sheetOf(who, act), im = img(S.name), big = h >= BIG_FROM && who.startsWith('mon:') ? bigOf(who.slice(4)) : null; if (big) { const b = img(big); if (b) { S = { name: big, sp: SHEETS[big], left: S.left }; im = b; h *= 1.12 } else big = null } if (!im) return
  const n = S.sp?.n || 1, fw = S.sp ? im.naturalWidth / n : im.naturalWidth, fh = im.naturalHeight, w = (h * fw) / fh, seq = S.sp?.seq || [0]
  const f = big ? bigFrame(act, p) : p != null ? Math.min(n - 1, Math.floor(p * n)) : seq[Math.floor(t * 7) % seq.length]
  if (who.startsWith('mon:') && h > 16) { if (SEEN.length > 120) SEEN.splice(0, 60); SEEN.push({ x, y, h, w, name: S.name, id: who.slice(4), im, f, fw, fh, dir: S.left ? -face : face }) }
  if (shadow) { g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x, y, w * 0.32, h * 0.07, 0, 0, 7); g.fill() }
  g.save(); g.globalAlpha *= alpha; g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot)
  g.scale((S.left ? -face : face) * sx, sy * (big ? (act === 'idle' ? 1 + Math.sin(t * 3) * 0.018 : 1) : n > 1 ? 1 : 1 + Math.sin(t * 4) * 0.02))
  g.drawImage(im, f * fw, 0, fw, fh, -w / 2, -h, w, h)
  const c = flash > 0 ? '#ffffff' : tint; if (c) { const W = tinted(S.name, c); if (W) { g.globalAlpha *= flash > 0 ? 0.85 : 0.5; g.drawImage(W, f * fw, 0, fw, fh, -w / 2, -h, w, h) } }
  g.restore()
}
export function pic(g, name, x, y, h, { alpha = 1, flip = false, rot = 0 } = {}) { const im = img(name); if (!im) return; const w = (h * im.naturalWidth) / im.naturalHeight; g.save(); g.globalAlpha *= alpha; g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -h, w, h); g.restore() }
/** fill a box with a backdrop, cropped like object-fit: cover; ay 0..1 = which part of the height stays */
export function cover(g, name, x, y, w, h, { ay = 1, dark = 0, ox = 0 } = {}) { const im = img(name); if (!im) { g.fillStyle = '#1e293b'; g.fillRect(x, y, w, h) } else { const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k; g.drawImage(im, (im.naturalWidth - sw) * (0.5 + ox), (im.naturalHeight - sh) * ay, sw, sh, x, y, w, h) } if (dark) { g.fillStyle = `rgba(8,12,28,${dark})`; g.fillRect(x, y, w, h) } }
export const icon = (g, e, x, y, s) => { const k = emoKey(e) || e; if (String(k).startsWith('gv/')) { const im = img(k); if (im) { const m = s / Math.max(im.naturalWidth, im.naturalHeight), a = im.naturalWidth * m, b = im.naturalHeight * m; g.drawImage(im, x - a / 2, y - b / 2, a, b) } return } if (!drawPxIcon(g, k, x - s / 2, y - s / 2, s)) { if (/^[a-z]\w+$/.test(k)) { pic(g, k, x, y + s / 2, s); return } g.font = `${s * 0.8}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, x, y) } }
/** what he plays with: with a mouse nobody is told to tap */
export const words = { pc: false }
/** how wide a line of text() is, to put the next thing beside it */
export const wideOf = (g, str, size) => { g.save(); g.font = `900 ${size}px Sarabun, "Noto Sans Thai", system-ui, sans-serif`; const w = g.measureText(str).width; g.restore(); return w }
export function text(g, str, x, y, size, color = '#fff', { align = 'center', outline = true, alpha = 1 } = {}) { if (words.pc && typeof str === 'string' && str.includes('แตะ')) str = str.replaceAll('แตะ', 'คลิก'); g.save(); g.globalAlpha *= alpha; g.font = `900 ${size}px Sarabun, "Noto Sans Thai", system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; if (outline) { g.lineWidth = Math.max(2, size * 0.2); g.lineJoin = 'round'; g.strokeStyle = '#0b1220'; g.strokeText(str, x, y) } g.fillStyle = color; g.fillText(str, x, y); g.restore() }
export function bar(g, x, y, w, h, p, color, { back = '#0f172acc', label = null, seg = 0 } = {}) { g.fillStyle = '#0b1220'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = back; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, Math.max(0, Math.min(1, p)) * w, h); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, Math.max(0, Math.min(1, p)) * w, Math.max(1, h * 0.3)); if (seg) { g.fillStyle = '#0b1220'; for (let i = 1; i < seg; i++) g.fillRect(x + (w * i) / seg - 1, y, 2, h) } if (label) text(g, label, x + w / 2, y + h / 2 + 0.5, Math.max(10, h * 0.85)) }

/** a pointing hand that shows the move of a lesson: tap, hold, drag, up, side */
export function hand(g, x, y, k, t) {
  const c = (t * 0.8) % 1, e = c < 0.5 ? 2 * c * c : 1 - (-2 * c + 2) ** 2 / 2; let dx = 0, dy = 0, press = 0
  if (k === 'tap') press = c < 0.35 ? c / 0.35 : c < 0.55 ? 1 : 0; if (k === 'hold') press = Math.min(1, c * 4); if (k === 'drag') { dx = Math.sin(t * 2.4) * 80; press = 1 } if (k === 'up') { dy = 30 - e * 100; press = 1 } if (k === 'side') { dx = (Math.floor(t * 0.8) % 2 ? 1 : -1) * (e * 110 - 40); press = 1 }
  g.save(); g.translate(x, y)
  if (k === 'hold' || k === 'tap') { g.strokeStyle = `rgba(253,224,71,${1 - (k === 'hold' ? 0 : c)})`; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 30 + (k === 'hold' ? 0 : c * 34), -1.57, -1.57 + (k === 'hold' ? c * 6.28 : 6.28)); g.stroke() }
  if (k === 'up' || k === 'side') { g.strokeStyle = 'rgba(253,224,71,.75)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, k === 'up' ? 30 : 0); g.lineTo(dx, dy); g.stroke() }
  if (k === 'drag') { g.strokeStyle = 'rgba(253,224,71,.5)'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(-80, 0); g.lineTo(80, 0); g.stroke() }
  g.translate(dx, dy); const z = press ? 0.9 : 1.06; g.scale(z, z); g.fillStyle = '#fff'; g.strokeStyle = '#0b1220'; g.lineWidth = 4; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(-9, 4); g.arc(0, 0, 10, Math.PI, 0); g.lineTo(10, 24); g.lineTo(28, 28); g.quadraticCurveTo(36, 31, 34, 42); g.lineTo(28, 64); g.lineTo(-4, 64); g.lineTo(-20, 42); g.quadraticCurveTo(-22, 33, -10, 37); g.closePath(); g.fill(); g.stroke(); g.restore()
}

/** one frame of a death; q = 0..1 */
function dying(g, p, q) {
  const { im, f, fw, fh, w, h, dir, name } = p.q, W = tinted(name, '#ffffff'), whole = (src) => g.drawImage(src, f * fw, 0, fw, fh, -w / 2, -h, w, h); g.globalAlpha = 1; g.translate(p.x, p.y)
  const tiles = (u, n = 5) => { for (let i = 0; i < n * n; i++) { const c = i % n, r = Math.floor(i / n), [a, b, d] = p.bits[i % 25], v = Math.max(0, u - (n - 1 - r) * 0.05), ox = (a - 0.5) * w * 1.3 * v, oy = Math.min(h - (r + 1) * (h / n), -b * h * 0.7 * v + h * 2.4 * v * v), s = 1 - v * 0.35 * d; g.save(); g.globalAlpha *= Math.min(1, (1 - u) * 2.6); g.translate(-w / 2 + (c + 0.5) * (w / n) + ox, -h + (r + 0.5) * (h / n) + oy); g.scale(s, s); g.drawImage(im, f * fw + (c * fw) / n, (r * fh) / n, fw / n, fh / n, -w / n / 2, -h / n / 2, w / n + 0.6, h / n + 0.6); g.restore() } }
  if (p.st === 'fade') { g.globalAlpha = 1 - q; g.scale(dir, 1); whole(im); return }
  if (p.st === 'fling') { g.translate(p.dir * w * 0.95 * q, -Math.sin(q * 2.2) * h * 0.55); g.translate(0, -h / 2); g.rotate(p.dir * q * 5.2); g.scale(dir * (1 - q * 0.45), 1 - q * 0.45); g.translate(0, h / 2); g.globalAlpha = q > 0.8 ? (1 - q) * 5 : 1; whole(im); if (q < 0.22 && W) whole(W); return }
  if (p.st === 'melt') { const e = q * q; g.scale(dir * (1 + e * 1.1), Math.max(0.05, 1 - e * 0.96 + Math.sin(q * 26) * 0.05 * (1 - q))); g.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; whole(im); if (q < 0.15 && W) whole(W); return }
  if (p.st === 'soul') { g.scale(dir, 1); g.save(); g.globalAlpha = Math.max(0, 0.8 - q * 2); whole(im); g.restore(); if (W) { g.globalAlpha = 0.75 * (1 - q); g.translate(Math.sin(q * 9) * w * 0.12, -h * 0.95 * q); g.scale(1 - q * 0.35, 1 + q * 0.3); whole(W) } return }
  if (p.st === 'crumble') { g.scale(dir, 1); tiles(q); if (q < 0.12 && W) whole(W); return }
  // a boss: it shakes and flashes, then breaks
  if (q < 0.54) { const s = (q / 0.54) * w * 0.05; g.translate(Math.sin(p.t * 70) * s, 0); g.scale(dir, 1); whole(im); if (W && Math.sin(p.t * (18 + q * 40)) > 0.1) { g.globalAlpha = 0.35 + q; whole(W) } } else { g.scale(dir, 1); tiles((q - 0.54) / 0.46) }
}

/** particles, floating numbers, screen shake and hit-stop */
export function makeFx(calm = false) {
  const F = { l: [], shake: 0, stop: 0, flash: 0, fc: '#fff', calm }, R = Math.random
  const add = (o) => { if (F.l.length < 420) F.l.push({ t: 0, life: 0.5, x: 0, y: 0, vx: 0, vy: 0, g: 0, ...o }) }
  F.spark = (x, y, { n = 10, colors = ['#fde047', '#f59e0b', '#fff'], sp = 220, life = 0.45, size = 3, grav = 420, up = 60 } = {}) => { for (let i = 0; i < (calm ? n / 3 : n); i++) { const a = R() * 6.28, v = sp * (0.3 + R() * 0.7); add({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: grav, life: life * (0.6 + R() * 0.6), size: size * (0.6 + R() * 0.8), c: colors[Math.floor(R() * colors.length)] }) } }
  F.ring = (x, y, { r = 60, c = '#fde68a', w = 6, life = 0.4, flat = 1 } = {}) => add({ k: 'ring', x, y, r, c, w, life, flat })
  F.slash = (x, y, { r = 40, c = '#e0f2fe', dir = 1, life = 0.2, tilt = 0, w = 10 } = {}) => add({ k: 'slash', x, y, r, c, dir, life, tilt, w })
  F.text = (x, y, s, { c = '#fff', size = 18, life = 0.8, up = 60 } = {}) => add({ k: 'text', x, y, s, c, size, life, vy: -up })
  F.smoke = (x, y, { n = 6, c = '#e2e8f0', r = 10, spread = 40 } = {}) => { for (let i = 0; i < (calm ? 2 : n); i++) add({ k: 'smoke', x: x + (R() - 0.5) * spread, y, vx: (R() - 0.5) * 40, vy: -20 - R() * 30, r: r * (0.6 + R()), c, life: 0.5 + R() * 0.4 }) }
  F.sheet = (name, x, y, h, { life = 0.45, delay = 0, foot = false, alpha = 1 } = {}) => add({ k: 'sheet', name, x, y: foot ? y - h / 2 : y, h, life, t: -delay, a0: alpha })
  /** a picture that pops up and stays for a moment */
  F.still = (name, x, y, h, { life = 0.9 } = {}) => add({ k: 'still', name, x, y, h, life })
  /** turning rays of light */
  F.rays = (x, y, { c = '#fde68a', r = 60, n = 10, life = 0.8 } = {}) => add({ k: 'rays', x, y, c, r, n, life })
  /** a strip of the Pixel Grove set */
  F.gv = (name, x, y, h, o) => F.sheet(`gv/${name}`, x, y, h, o)
  /** a level gained, or back on his feet: the maiden rises over him. (x, y) = his feet, h = his height, at() = where he stands now */
  F.maiden = (x, y, h, { life = 1.3, at = null } = {}) => add({ k: 'maiden', x, y, h, at, life: calm ? 0.8 : life })
  /** something he now has: it rises from where it lay, turns once and stays over his head for a moment */
  F.gain = (name, x, y, h, { life = 1 } = {}) => add({ k: 'gain', name, x, y, h, life })
  /** light falls out of an open door onto the floor before it */
  F.door = (x, y, h, { life = 1.4, c = '#fef3c7' } = {}) => add({ k: 'door', x, y, h, c, life })
  /** petals or leaves, blown up and sinking */
  F.petals = (x, y, { n = 18, colors = ['#fbcfe8', '#fda4af', '#fff'], w = 160, life = 1.2 } = {}) => { for (let i = 0; i < (calm ? n / 3 : n); i++) add({ k: 'petal', x: x + (R() - 0.5) * w, y, vx: (R() - 0.5) * 70, vy: -120 - R() * 130, g: 190, c: colors[i % colors.length], size: 4 + R() * 4, w: R() * 6, life: life * (0.7 + R() * 0.5) }) }
  /** the foe that stood at (x, y) dies in the way of its kind; big = a boss: it cracks, bursts and falls apart. dir = where the blow threw it */
  F.die = (x, y, { big = false, dir = 0, far = 90, style = null, air = false } = {}) => {
    const q = lastSeen(x, y, big ? far * 2 : far); if (!q) return null; const st = style || (big ? 'boss' : deathOf(q.id)); if (calm) { add({ k: 'die', q, st: 'fade', x: q.x, y: q.y, life: 0.35 }); return st }
    add({ k: 'die', q, st, x: q.x, y: q.y, dir: dir || (R() < 0.5 ? -1 : 1), life: { boss: 1.5, crumble: 0.85, soul: 0.95, melt: 0.7, fling: 0.55 }[st] || 0.6, bits: Array.from({ length: 25 }, () => [R(), R(), R()]) }); const m = q.y - q.h * 0.45
    if (st === 'boss') { for (let i = 0; i < 6; i++) F.gv(i % 2 ? 'impact' : 'critflash', q.x + (R() - 0.5) * q.w * 0.8, m + (R() - 0.5) * q.h * 0.7, q.h * (0.4 + R() * 0.35), { life: 0.4, delay: i * 0.13 }); if (!air) { F.gv('groundcrack', q.x, q.y, q.h * 1.2, { life: 0.9, delay: 0.15 }); F.l.unshift(F.l.pop()) } F.gv('blastwave', q.x, m, q.h * 1.6, { life: 0.5, delay: 0.8 }); F.gv('shockring', q.x, q.y, q.h * 1.8, { life: 0.6, delay: 0.82 }) }
    else if (st === 'fling') F.gv('vanishpoof', q.x + (F.l[F.l.length - 1]?.dir || 1) * q.w * 0.95, m - q.h * 0.1, q.h * 0.95, { life: 0.4, delay: 0.42 }); else if (st === 'soul') F.gv('soulwisp', q.x, m, q.h, { life: 0.6 }); else if (st === 'crumble') F.smoke(q.x, q.y, { n: 5, r: q.h * 0.12, spread: q.w * 0.7, c: '#a8a29e' })
    return st
  }
  /** coins jump out and fly to the purse; land() is called for each one */
  F.coins = (x, y, n, to, land) => { const m = calm ? 1 : Math.min(8, Math.max(1, n)); for (let i = 0; i < m; i++) add({ k: 'coin', x, y, sx: x, sy: y, jx: (R() - 0.5) * 90, jy: -30 - R() * 50, to, land, i, life: 0.62 + i * 0.055 }) }
  F.beam = (x1, y1, x2, y2, { c = '#fde68a', w = 5, life = 0.2 } = {}) => add({ k: 'beam', x: x1, y: y1, x2, y2, c, w, life })
  F.fall = (name, x, y, h, { from = 160, life = 0.25 } = {}) => add({ k: 'fall', name, x, y, h, from, life })
  F.pow = (n, stop = 0) => { if (!calm) { F.shake = Math.max(F.shake, n); F.stop = Math.max(F.stop, stop) } }
  F.light = (c = '#fff', a = 0.6) => { F.flash = calm ? a * 0.3 : a; F.fc = c }
  F.update = (dt) => { F.shake = Math.max(0, F.shake - dt * 34); F.flash = Math.max(0, F.flash - dt * 3.2); for (const p of F.l) { p.t += dt; if (p.t < 0) continue; if (p.k === 'coin' && p.t >= p.life) p.land?.(p.i); p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt } F.l = F.l.filter((p) => p.t < p.life) }
  F.draw = (g) => {
    for (const p of F.l) {
      if (p.t < 0) continue; const q = p.t / p.life; g.save(); g.globalAlpha = Math.max(0, 1 - q * q)
      if (p.k === 'dot') { g.fillStyle = p.c; const z = Math.max(1, p.size * (1 - q * 0.5)); g.fillRect(p.x - z / 2, p.y - z / 2, z, z) }
      else if (p.k === 'ring') { g.strokeStyle = p.c; g.lineWidth = p.w * (1 - q); g.beginPath(); g.ellipse(p.x, p.y, p.r * (0.2 + 0.8 * Math.sqrt(q)), p.r * p.flat * (0.2 + 0.8 * Math.sqrt(q)), 0, 0, 7); g.stroke() }
      else if (p.k === 'slash') { g.translate(p.x, p.y); g.scale(p.dir, 1); g.rotate(p.tilt); g.strokeStyle = p.c; g.lineCap = 'round'; g.lineWidth = p.w * (1 - q); g.beginPath(); g.arc(0, 0, p.r, -1.5 + q * 0.6, 0.2 + q * 1.6); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = p.w * 0.4 * (1 - q); g.beginPath(); g.arc(0, 0, p.r * 0.94, -1.2 + q * 0.6, 0.1 + q * 1.5); g.stroke() }
      else if (p.k === 'text') text(g, p.s, p.x, p.y, p.size * (q < 0.15 ? 0.6 + q * 4 : 1.2 - q * 0.2), p.c)
      else if (p.k === 'smoke') { g.globalAlpha *= 0.55; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + q), 0, 7); g.fill() }
      else if (p.k === 'sheet') { const im = img(p.name), sp = SHEETS[p.name]; if (im && sp) { const f = Math.min(sp.n - 1, Math.floor(q * sp.n)); g.globalAlpha = p.a0 ?? 1; const pw = (p.h * sp.w) / sp.h; g.drawImage(im, f * sp.w, 0, sp.w, sp.h, p.x - pw / 2, p.y - p.h / 2, pw, p.h) } }
      else if (p.k === 'still') { const z = q < 0.18 ? 0.6 + (q / 0.18) * 0.55 : q < 0.3 ? 1.15 - ((q - 0.18) / 0.12) * 0.15 : 1; g.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; pic(g, p.name, p.x, p.y, p.h * z) }
      else if (p.k === 'rays') { g.globalAlpha = 0.5 * Math.min(1, q * 6) * (1 - q); g.translate(p.x, p.y); g.rotate(calm ? 0 : p.t * 0.9); g.fillStyle = p.c; const r = p.r * Math.min(1, 0.4 + q * 2.4); for (let i = 0; i < p.n; i++) { const a = (i * 6.2832) / p.n; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + 3 / p.n) * r, Math.sin(a + 3 / p.n) * r); g.fill() } }
      else if (p.k === 'die') dying(g, p, q)
      else if (p.k === 'maiden') { const [x, y] = p.at?.() || [p.x, p.y]; g.globalAlpha = 1; drawMaiden(g, img('big/maiden'), q, x, y, p.h, calm) }
      else if (p.k === 'gain') { const u = Math.min(1, q / 0.35), e = 1 - (1 - u) ** 3, turn = calm ? 1 : Math.cos(u * 6.283); g.globalAlpha = Math.min(1, (1 - q) * 5); g.translate(p.x, p.y - e * p.h * 0.9); g.scale(Math.abs(turn) < 0.12 ? 0.12 : turn, 1); icon(g, p.name, 0, 0, p.h) }
      else if (p.k === 'door') { const a = Math.min(1, q * 7) * Math.min(1, (1 - q) * 2.5), l = p.h * (calm ? 1 : Math.min(1, q * 4)); g.fillStyle = p.c; for (const [z, o] of [[1, 0.16], [0.62, 0.22], [0.3, 0.3]]) { g.globalAlpha = a * o; g.beginPath(); g.moveTo(p.x - p.h * 0.18, p.y); g.lineTo(p.x + p.h * 0.18, p.y); g.lineTo(p.x + p.h * (0.18 + 0.5 * z), p.y + l * 1.6); g.lineTo(p.x - p.h * (0.18 + 0.5 * z), p.y + l * 1.6); g.fill() } }
      else if (p.k === 'petal') { g.globalAlpha = Math.min(1, (1 - q) * 3); g.fillStyle = p.c; g.translate(p.x + Math.sin(p.t * 6 + p.w) * 9, p.y); g.rotate(p.t * 3 + p.w); g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2) }
      else if (p.k === 'coin') { const u = Math.max(0, (p.t - 0.24) / (p.life - 0.24)), e = u * u, a = Math.min(1, p.t / 0.24), bx = p.sx + p.jx * a, by = p.sy + p.jy * Math.sin(a * 1.57); g.globalAlpha = 1; icon(g, '🪙', bx + (p.to.x - bx) * e, by + (p.to.y - by) * e, 20 - 5 * u) }
      else if (p.k === 'beam') { g.strokeStyle = p.c; g.lineWidth = p.w * (1 - q); g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x2, p.y2); g.stroke() }
      else if (p.k === 'fall') { g.globalAlpha = 1; pic(g, p.name, p.x, p.y - p.from * (1 - q), p.h) }
      g.restore()
    }
  }
  return F
}
