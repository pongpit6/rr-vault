/**
 * What makes the hunt look like a fight while nobody plays it (owner 26 Dec 2026: "it is idle, I only want it to look like something"):
 * the monster winds up before it strikes and the party steps aside or parries, its body shows what has hit it, the last blow is the blow
 * of the weapon, monsters come in and go by their kind, the party walks on between two fights, and the EXP flies into its bar.
 * Looks only. Fights are decided in lib/farm.js long before; nothing here is read back.
 */
import { SHEETS } from '../lib/spriteSheets'
import { still, frame } from './BattleScene'
import { deathOf } from './arcade/paint'
import { pose, weather, arriveOf } from './play/show'
import { sfx } from '../lib/sfx'
import { drawMaiden } from './riseFx'

export const HUNT_FX = ['impact', 'parryflash', 'critflash', 'crossslash', 'multislash', 'hammercrush', 'windblades', 'firenova', 'starfall', 'thunderstrike', 'iceshatter', 'shieldshatter', 'vanishpoof', 'soulwisp', 'rockeruption', 'burnsparks', 'poisondrips', 'icecrystaltrap', 'stunbolts', 'blastwave']
HUNT_FX.forEach((k) => still(`gv/${k}`))
/** the maiden over the hero who has gained a level; loaded when she is first needed */
export const maidenOver = (g, u, x, foot, h, calm) => drawMaiden(g, still('big/maiden'), u, x, foot, h, calm)
/** one frame of a strip, middle at (x, y) */
export function strip(g, name, u, x, y, z, alpha = 1) { const im = still(`gv/${name}`), sp = SHEETS[`gv/${name}`]; if (!im || !sp || u < 0 || u >= 1) return; g.save(); g.globalAlpha *= alpha; g.drawImage(im, Math.floor(u * sp.n) * sp.w, 0, sp.w, sp.h, Math.round(x - z / 2), Math.round(y - z / 2), z, z); g.restore() }
export const gvFx = (name, x, y, z, life = 420, wait = 0) => ({ kind: 'gv', name, x, y, z, life: life + wait, max: life })
const word = (text, x, y, color, life = 700) => ({ kind: 'num', text, x, y, life, color })

/** does the one in front glow? In a fight the fight says so; before and after it, the last one keeps its form; in the crystal core everything glows.
 * The ground under them counts, not the chosen land: a replay from the forest stays plain while the core is chosen */
export const glowNow = (s, c, mapId) => (c && !c.spar ? !!c.glow : (!!s.monGlow && s.monId != null) || (s.bg || mapId) === 'core')
/** another land is chosen: once no real fight is left, the one from the old land goes, with its glow and its backdrop. true = changed */
export function newLand(s, mapId, idleMon) {
  if (s.land === mapId || s.queue.length || (s.cur && !s.cur.spar)) return false
  const first = s.land == null; s.land = mapId; if (first) return false
  s.cur = null; s.monId = idleMon; s.monGlow = false; s.nextMon = null; s.bg = null; s.spawn = 0; return true
}
/** what a blow leaves on the monster */
const MARKS = { fire: ['burnsparks', '#fb923c'], ice: ['icecrystaltrap', '#a5f3fc'], bolt: ['stunbolts', '#fde047'], poison: ['poisondrips', '#86efac'], light: ['stunbolts', '#fef9c3'], wind: ['poisondrips', '#bbf7d0'] }
export const markOf = (who, wpn) => (who === 'knight' ? wpn?.el || null : who === 'mage' ? 'fire' : who === 'ranger' ? 'poison' : null)
/** the last blow, by the hand that gives it */
export const lastBlow = (who, wpn) => (who === 'mage' ? 'firenova' : who === 'ranger' ? 'windblades' : who === 'healer' ? 'starfall' : { hammer: 'hammercrush', spear: 'multislash', twin: 'multislash', staff: 'starfall' }[wpn?.k] || 'crossslash')

/** the monster's turn: it winds up, then somebody steps aside, parries or takes it. returns nothing; everything is kept in c */
export const WIND = 520, HIT = 190
export function foeTurn(s, c, now, members, pos, hurt, quiet) {
  if (!c.nextLunge) c.nextLunge = now + 1250
  if (!c.wind && now >= c.nextLunge && !(c.stun > now)) { c.wind = now; c.tgt = members[Math.floor(Math.random() * members.length)]; const r = Math.random(); c.out = r < 0.42 ? 'dodge' : c.tgt === 'knight' && r < 0.75 ? 'parry' : 'hit'; if (!quiet) sfx('blip') }
  if (c.wind && now - c.wind > WIND && c.lunge !== c.wind + WIND) { c.lunge = c.wind + WIND; c.landed = false; if (!quiet) sfx('whoosh') }
  if (c.wind && !c.landed && now - c.wind > WIND + HIT) {
    c.landed = true; c.wind = 0; c.nextLunge = now + 1700 + Math.random() * 500; const p = pos[c.tgt] || { x: 160, top: 110 }, y = p.top + 30
    if (c.out === 'dodge') { c.dodge = { who: c.tgt, at: now }; s.fx.push(word('DODGE!', p.x, p.top - 2, '#a5f3fc')); if (!quiet) sfx('dash') }
    else if (c.out === 'parry') { c.stun = now + 950; c.hp = Math.max(0.3, c.hp - 0.06); s.fx.push(gvFx('parryflash', p.x + 34, y, 62), word('PARRY!', p.x + 20, p.top - 4, '#fde047', 900)); s.stopUntil = now + 90; if (!quiet) sfx('clash') }
    else { c.hurt = { who: c.tgt, at: now }; s.fx.push(gvFx('impact', p.x, y, 44)); hurt(p); if (!quiet) sfx('hurt') }
  }
}
/** how far a member has moved out of the way: [x, y, pose] */
export function offOf(c, id, now) { const d = c?.dodge; if (!d || d.who !== id || now - d.at > 420) return null; const a = (now - d.at) / 420, u = Math.sin(a * Math.PI); return [-24 * u, -15 * u, a] }
/** burns, ice and sparks on the monster, with small numbers while they last */
export function marks(g, c, now, x, y, h, tick) { const m = c?.mark; if (!m || m.until < now) return; const M = MARKS[m.k]; strip(g, M[0], (now / 800) % 1, x, y + h * 0.12, h * (m.k === 'poison' || m.k === 'wind' ? 0.62 : 0.86), 0.7); if (now > m.next) { m.next = now + 430; tick(M[1]) } }
/** the sign over a monster that is about to strike */
export function warn(g, c, now, x, top) { if (!c?.wind || c.landed || now - c.wind > WIND) return; const u = (now - c.wind) / WIND, z = 1 + Math.sin(u * 20) * 0.12; g.save(); g.translate(x, top - 6); g.scale(z, z); g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#0b1220'; g.strokeText('!', 0, 0); g.fillStyle = '#ef4444'; g.fillText('!', 0, 0); g.restore() }

const VV = { calm: false, t: 0, w: 800, h: 360, fx: { gv() {}, smoke() {} } }
/** a monster on its way in, by its kind */
export function comeIn(g, id, u, now, x, y, h, draw) { VV.t = now / 1000; pose(g, VV, arriveOf(id), u, x, y, h, draw, 1) }
/** rain, snow, leaves and embers of the land, at half size */
export function skyFx(g, land, dt, W, H, much = 0.8) { if (land === 'core') return; g.save(); g.scale(0.5, 0.5); VV.w = W * 2; VV.h = H * 2; VV.t += 0; weather(g, VV, land, dt / 1000, much); g.restore() }

/** how a beaten monster goes: hard ones fall to pieces (pix, as before), the others melt, are thrown away or leave as a spirit */
export const dieFx = (id, im, x, y, h, flip) => { const st = deathOf(id); return st === 'crumble' ? null : { kind: 'die', st, im, x, y, h, flip, life: st === 'fling' ? 520 : 760, max: st === 'fling' ? 520 : 760 } }
export function drawDie(g, p) {
  const q = 1 - p.life / p.max, { h } = p, put = () => { if (p.flip) g.scale(-1, 1); g.drawImage(p.im, -h / 2, -h, h, h) }; g.save(); g.translate(p.x + h / 2, p.y + h)
  if (p.st === 'melt') { g.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; g.scale(1 + q * q * 1.1, Math.max(0.05, 1 - q * q * 0.95)); put() } else if (p.st === 'soul') { g.globalAlpha = (1 - q) * 0.8; g.globalCompositeOperation = 'lighter'; g.translate(Math.sin(q * 9) * 9, -h * 0.9 * q); g.scale(1 - q * 0.3, 1 + q * 0.25); put() } else { g.translate(q * h * 1.5, -Math.sin(q * 2.2) * h * 0.7); g.translate(0, -h / 2); g.rotate(q * 6); g.scale(1 - q * 0.5, 1 - q * 0.5); g.translate(0, h / 2); g.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; put() }
  g.restore()
}

/* ---------- between two fights ---------- */
export const PROPS = ['dw_crate', 'dw_jar', 'gv/b_powder', 'dw_bush']
/** the party walks on: the ground runs by and now and then something stands in the way and is broken. No drop comes from it */
export function walkOn(s, dt, now, heroX, on) {
  s.pace = Math.max(0, Math.min(1, (s.pace || 0) + (on ? dt / 260 : -dt / 200))); if (!s.pace) return; const v = dt * 0.085 * s.pace; s.road = (s.road || 0) + v
  if (!s.prop && on && s.pace > 0.6 && !s.propped) { s.propped = true; if (Math.random() < 0.6) s.prop = { art: PROPS[Math.floor(Math.random() * PROPS.length)], x: 330 } }
  if (s.prop) { s.prop.x -= v; if (!s.prop.hit && s.prop.x < heroX + 52) { s.prop.hit = now; s.swing = now; sfx('snap'); for (let i = 0; i < 12; i++) s.fx.push({ kind: 'pix', x: s.prop.x, y: 150, vx: (Math.random() - 0.2) * 0.2, vy: -Math.random() * 0.25, c: ['#b45309', '#fbbf77', '#78350f'][i % 3], sz: 3, life: 700, floor: 166 }); s.fx.push(gvFx('impact', s.prop.x, 148, 46)) } if (s.prop.hit || s.prop.x < -30) s.prop = null }
}
export function drawProp(g, s, GY) { const p = s.prop, im = p && still(p.art); if (!im) return; const h = 30, w = (h * im.width) / im.height; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(p.x, GY, w * 0.5, 3, 0, 0, 7); g.fill(); g.drawImage(im, Math.round(p.x - w / 2), GY - h, w, h) }
/** shallow water round the feet in the swamp */
export function wade(g, now, feet, GY, W) { g.save(); g.fillStyle = 'rgba(46,96,84,.42)'; g.fillRect(0, GY - 7, W, 20); g.fillStyle = 'rgba(190,230,214,.35)'; for (let i = 0; i < 9; i++) g.fillRect(((i * 97 + now * 0.012) % (W + 40)) - 40, GY - 5 + ((i * 5) % 9), 26, 1); g.strokeStyle = 'rgba(214,240,230,.7)'; g.lineWidth = 1; for (const [i, x] of feet.entries()) for (let q = 0; q < 2; q++) { const u = (now / 1500 + q * 0.5 + i * 0.23) % 1; g.globalAlpha = 0.8 * (1 - u); g.beginPath(); g.ellipse(x, GY - 3, 9 + u * 17, 2 + u * 3.5, 0, 0, 7); g.stroke() } g.restore() }

/* ---------- EXP ---------- */
/** gems jump out of a beaten monster and run into the bar at the foot of the scene */
export const gems = (x, y, n) => Array.from({ length: n }, (_, i) => ({ kind: 'gem', x0: x, y0: y, gx: x - 34 + Math.random() * 46, x, y, age: -i * 45, life: 1700 + i * 45, c: i % 3 }))
export function drawGem(g, p, dt, to, GY, got) {
  p.age += dt; if (p.age < 0) return; const T = 430; if (p.age < T) { const a = p.age / T; p.x = p.x0 + (p.gx - p.x0) * a; p.y = p.y0 + (GY - 5 - p.y0) * a - Math.sin(a * Math.PI) * 30 } else { const a = Math.min(1, (p.age - T) / 520), e = a * a * a; p.x = p.gx + (to.x - p.gx) * e; p.y = GY - 5 + (to.y - GY + 5) * e - Math.sin(e * Math.PI) * 26; if (a >= 1) { p.life = 0; got(); return } }
  const C = ['#67e8f9', '#86efac', '#c4b5fd'][p.c]; g.save(); g.translate(Math.round(p.x), Math.round(p.y)); g.rotate(Math.PI / 4); g.fillStyle = '#0b1220'; g.fillRect(-4, -4, 8, 8); g.fillStyle = C; g.fillRect(-3, -3, 6, 6); g.fillStyle = '#fff'; g.fillRect(-2, -2, 2, 2); g.restore()
}
/** the hero's own level; when it goes up the number turns over */
export const BAR = { x: 10, y: 172, w: 96 }
export function expBar(g, s, hero, now, dt) {
  if (!hero?.need) return; const p = Math.max(0, Math.min(1, hero.into / hero.need)); if (s.lv == null) { s.lv = hero.lv; s.xp = p } if (hero.lv > s.lv) { s.lvUp = now; s.lv = hero.lv; s.xp = 0 } else s.lv = hero.lv; s.xp += (p - s.xp) * Math.min(1, dt / 420); s.xpPop = Math.max(0, (s.xpPop || 0) - dt)
  const u = s.lvUp ? Math.min(1, (now - s.lvUp) / 700) : 1, { x, y, w } = BAR, pop = s.xpPop > 0 ? 1 : 0; g.save(); g.fillStyle = 'rgba(11,18,32,.82)'; g.fillRect(x - 4, y - 7 - pop, w + 8, 12 + pop * 2); g.fillStyle = '#1e293b'; g.fillRect(x + 32, y - 3, w - 34, 5); g.fillStyle = pop ? '#e0f2fe' : '#38bdf8'; g.fillRect(x + 32, y - 3, Math.round((w - 34) * s.xp), 5); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 32, y - 3, Math.round((w - 34) * s.xp), 1)
  g.translate(x + 14, y + 3); g.scale(1, Math.abs(Math.cos(u * Math.PI * 2)) || 0.05); g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillStyle = u < 1 ? '#fde047' : '#fff'; g.fillText(`Lv ${s.lv}`, 0, 0); g.restore()
}
export const levelUp = (s, now) => s.lvUp && now - s.lvUp < 1700 ? (now - s.lvUp) / 1700 : null
export { frame }
