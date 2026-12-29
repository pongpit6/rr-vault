import { tierInfo } from '../lib/rarity'
import { useEffect, useRef, useState } from 'react'
import { frame, still, drawStill } from './BattleScene'
import { drawPxIcon } from './px'
import { itemIcon } from '../lib/farm'
import { MON_BY_ID, MAP_BY_ID, mirrorMon } from '../lib/farmData'
import { itemName, TREE_BY_ID } from '../lib/farm'
import { LEGEND_BY_ID } from '../lib/legend'
import { popDmg, drawDmg, fmtDmg } from './dmgFx'
import { flowerOf } from '../lib/mapLife'
import { NM_LAWS, nmLaw } from '../lib/nightmare'
import { MAP_GROUND, camAt, drawPanned, drawFront } from '../lib/depth'
import { todOf, drawPhased } from '../lib/timeOfDay'
import { drawAmbientList } from './ambient'
import { sfx } from '../lib/sfx'
import { motionOn } from '../lib/juice'
import { blow, blowColour, drawPx, nick, started, warmBlow } from './pixBlow'
import { BAR, WIND, comeIn, dieFx, drawDie, drawGem, drawProp, expBar, foeTurn, gems, glowNow, gvFx, lastBlow, levelUp, maidenOver, markOf, marks, newLand, offOf, skyFx, strip, wade, walkOn, warn } from './huntShow'
import { BOSS_H, bigOf, brace, drawBig, drawShow, drawSpecial, drawWay, duoName, duoPose, duoTurn, faceIn, follow, placeOf, poseOf, resting, roadShow, showOver, shower, signpost, SP, spOff, special, stalk } from './huntRoad'
import { foeSign, lead, meHud, mePose } from './huntPlay'
import { heroSheet, heroPic } from '../lib/heroStage'

const W = 400, H = 180, GY = 168
const shadowCache = {}
/** dark purple aura around a sprite */
function shadowOf(im, key) {
  if (shadowCache[key]) return shadowCache[key]
  const c = document.createElement('canvas'); c.width = im.width + 6; c.height = im.height + 6
  const x = c.getContext('2d')
  x.filter = 'drop-shadow(0 0 3px rgba(124,58,237,1)) drop-shadow(0 0 2px rgba(30,0,60,1))'; x.drawImage(im, 3, 3); x.filter = 'none'
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(46,16,101,.35)'; x.fillRect(0, 0, c.width, c.height)
  return (shadowCache[key] = c)
}
const glowDots = {}
/** soft light dot (juice round 5): drawn with 'lighter' so sparks glow */
function glowDot(color) {
  if (glowDots[color]) return glowDots[color]
  const c = document.createElement('canvas'); c.width = c.height = 32
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16)
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, color); gr.addColorStop(1, color + '00'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32)
  return (glowDots[color] = c)
}
/** break a sprite into its own pixels (juice round 5): returns particles that fly off and land */
function pixelsOf(im, h, x0, y0, flip) {
  try {
    const c = document.createElement('canvas'); c.width = h; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, h, h)
    const d = g.getImageData(0, 0, h, h).data, out = [], step = h > 70 ? 4 : 3
    for (let y = 0; y < h; y += step) for (let x = 0; x < h; x += step) {
      const i = (y * h + x) * 4; if (d[i + 3] < 120) continue
      out.push({ kind: 'pix', x: x0 + (flip ? h - x : x), y: y0 + y, vx: (Math.random() * 0.16 + 0.02) * (Math.random() < 0.8 ? 1 : -1), vy: -Math.random() * 0.22 - 0.03, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, sz: step, life: 700 + Math.random() * 500, floor: y0 + h - 2 + Math.random() * 4 })
    }
    return out.length > 220 ? out.filter((_, i) => i % Math.ceil(out.length / 220) === 0) : out
  } catch { return [] }
}
const flashCache = {}
function flashOf(im, key) {
  if (flashCache[key]) return flashCache[key]
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 0, c.width, c.height)
  return (flashCache[key] = c)
}
/** row of each map backdrop (200×120) where feet stand: the sand, grass, cave floor… */
/* ambient life on each map (PixelLab sprites am_*): [sprite, count, size, motion, layer, phases] — drawn from time, no state.
   phases: letters of the times of day it appears in (m morning, d day, e evening, n night); default all day */
const AMBIENT = {
  meadow: [['am_cloud', 2, 58, 'drift', 'back', 'mde'], ['am_mist', 3, 40, 'low', 'front', 'm'], ['am_bird', 2, 23, 'fly', 'back', 'md'], ['am_butterfly', 3, 19, 'flutter', 'back', 'md'], ['am_bee', 2, 14, 'flutter', 'back', 'd'], ['am_bunny', 1, 23, 'hop', 'back', 'mde'],
    ['am_crow', 2, 22, 'fly', 'back', 'e'], ['am_dragonfly', 1, 20, 'fly', 'back', 'e'], ['am_firefly', 8, 13, 'flutter', 'back', 'n'], ['am_moth', 2, 16, 'flutter', 'back', 'n'], ['am_owl', 1, 26, 'fly', 'back', 'n'], ['am_shoot', 1, 30, 'shoot', 'back', 'n']],
  forest: [['am_leaf', 7, 14, 'fall', 'front'], ['am_mist', 3, 44, 'low', 'front', 'm'], ['am_bird', 1, 20, 'fly', 'back', 'md'], ['am_squirrel', 1, 22, 'hop', 'back', 'md'], ['am_butterfly', 2, 17, 'flutter', 'back', 'd'],
    ['am_crow', 2, 22, 'fly', 'back', 'e'], ['am_firefly', 5, 13, 'flutter', 'back', 'en'], ['am_firefly', 4, 13, 'flutter', 'back', 'n'], ['am_mushglow', 4, 16, 'ground', 'back', 'n'], ['am_eyes', 2, 18, 'blink', 'back', 'n'], ['am_owl', 1, 26, 'fly', 'back', 'n']],
  mine: [['am_glint', 6, 14, 'twinkle', 'back'], ['am_drop', 4, 12, 'drip', 'front'], ['am_bat', 2, 23, 'fly', 'back', 'md'], ['am_bat', 5, 23, 'fly', 'back', 'en'], ['am_mushglow', 3, 15, 'ground', 'back', 'n']],
  swamp: [['am_mist', 4, 46, 'low', 'front', 'me'], ['am_heron', 1, 28, 'fly', 'back', 'm'], ['am_dragonfly', 2, 23, 'fly', 'back', 'md'], ['am_bubble', 4, 14, 'rise', 'front'], ['am_frog', 1, 20, 'hop', 'back', 'den'],
    ['am_firefly', 4, 13, 'flutter', 'back', 'e'], ['am_firefly', 9, 13, 'flutter', 'back', 'n'], ['am_moth', 2, 16, 'flutter', 'back', 'n'], ['am_eyes', 1, 18, 'blink', 'back', 'n']],
  desert: [['am_cloud', 1, 49, 'drift', 'back', 'md'], ['am_vulture', 2, 32, 'soar', 'back', 'md'], ['am_lizard', 1, 20, 'crawl', 'back', 'md'], ['am_tumble', 1, 32, 'roll', 'back', 'mde'],
    ['am_crow', 1, 22, 'fly', 'back', 'e'], ['am_scorpion', 1, 20, 'crawl', 'back', 'en'], ['am_moth', 1, 15, 'flutter', 'back', 'n'], ['am_shoot', 1, 30, 'shoot', 'back', 'n']],
  snow: [['am_snow', 14, 12, 'fall', 'front'], ['am_bird', 1, 20, 'fly', 'back', 'md'], ['am_snowfox', 1, 24, 'hop', 'back', 'den'], ['am_owl', 1, 26, 'fly', 'back', 'n'], ['am_shoot', 1, 30, 'shoot', 'back', 'n']],
  volcano: [['am_ember', 10, 14, 'rise', 'front'], ['am_ember', 6, 14, 'rise', 'front', 'en'], ['am_bat', 1, 23, 'fly', 'back', 'md'], ['am_crow', 2, 22, 'fly', 'back', 'e'], ['am_bat', 3, 23, 'fly', 'back', 'n']],
  shadow: [['am_wisp', 4, 23, 'flutter', 'back'], ['am_wisp', 3, 23, 'flutter', 'back', 'n'], ['am_bat', 3, 23, 'fly', 'back'], ['am_glint', 3, 12, 'twinkle', 'back'], ['am_eyes', 2, 18, 'blink', 'back', 'en']],
}
/** ambient creatures (shared with the boss scene in ./ambient.js) */
const drawAmbient = (g, mapId, layer, now, phase) => drawAmbientList(g, AMBIENT[mapId], layer, now, phase, { W, GY, still })
const MON_H = { normal: 64, elite: 80, boss: 100 }
/** a boss with its five big poses stands taller than the small picture of it */
const hOf = (id) => (bigOf(id) ? BOSS_H : MON_H[MON_BY_ID[id]?.kind] || 64)
/** which chance skill gets the cast animation when several fired in one fight */
const CAST_ORDER = ['lg_dawn', 'lg_quake', 'meteor', 'revive', 'storm', 'hawk', 'bless']
const skillOf = (id) => TREE_BY_ID[id] || LEGEND_BY_ID[id]
/** a looping effect sheet frame (fx_*_anim) or a still */
const fxFrame = (name, i) => frame(`${name}_anim`, i) || still(name)
;['fx_slash', 'fx_hit', 'fx_arrow', 'fx_orb', 'fx_meteor', 'fx_aura', 'fx_star', 'fx_dawn', 'fx_unison', 'fx_tome', 'fx_trail'].forEach(still)
/** steady skill per member (drawn as a faint aura when ranked) */
const STEADY = { knight: 'blade', mage: 'arcane', ranger: 'eye', healer: 'bless' }
/** RO-style skill banner over the caster: pops in, holds, fades */
function banner(g, text, x, y, a) {
  const sc = a < 0.15 ? 0.6 + (a / 0.15) * 0.5 : a < 0.25 ? 1.1 - ((a - 0.15) / 0.1) * 0.1 : 1
  g.save(); g.globalAlpha = a > 0.85 ? (1 - a) / 0.15 : 1; g.translate(Math.round(Math.max(60, Math.min(W - 60, x))), Math.round(y)); g.scale(sc, sc)
  g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'
  g.lineWidth = 4; g.strokeStyle = '#1e1b4b'; g.strokeText(text, 0, 0)
  const gr = g.createLinearGradient(0, -11, 0, 2); gr.addColorStop(0, '#fef9c3'); gr.addColorStop(1, '#f59e0b'); g.fillStyle = gr; g.fillText(text, 0, 0)
  g.restore()
}
/** a skill cut-in: a slanted band with the caster large on it */
function cutIn(g, a, who, name, now) {
  if (!who || a > 1) return; const e = a < 0.2 ? a / 0.2 : a > 0.8 ? (1 - a) / 0.2 : 1, y = 56, h = 60 * e, C = { knight: ['#b45309', '#fde047'], healer: ['#15803d', '#bbf7d0'], mage: ['#6d28d9', '#ddd6fe'], ranger: ['#0369a1', '#bae6fd'] }[who.id] || ['#334155', '#fff']
  g.save(); g.beginPath(); g.moveTo(0, y + 30 - h / 2 + 10); g.lineTo(W, y + 30 - h / 2 - 10); g.lineTo(W, y + 30 + h / 2 - 10); g.lineTo(0, y + 30 + h / 2 + 10); g.closePath(); g.fillStyle = C[0]; g.fill(); g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i++) g.fillRect(((i * 71 - now * 0.9) % (W + 90) + W + 90) % (W + 90) - 60, y - 20 + ((i * 37) % 100), 60, 2)
  // the big picture of the caster leans out over the band; without one the small sprite is drawn larger
  const key = who.id === 'knight' ? heroPic() : `big/mate_${who.id}`, big = key && still(key), x0 = Math.round(18 + (1 - e) * -70 + a * 16), im = !big && frame(`${who.sprite}_idle`, Math.floor(now / 140) % 6, 'normal', 0)
  if (big) { g.restore(); g.save(); g.beginPath(); g.rect(0, 0, W, y + 30 + h / 2 + 4); g.clip(); g.globalAlpha = Math.min(1, e * 1.4); g.drawImage(big, x0 - 6, y - 40, 160, 160); g.globalAlpha = 1 } else if (im) g.drawImage(im, x0 + 8, y - 34, 128, 128)
  g.font = 'bold 25px sans-serif'; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#0b1220'; const x = 168 + (1 - e) * 120 - a * 12; g.strokeText(name, x, y + 38); g.fillStyle = C[1]; g.fillText(name, x, y + 38); g.restore()
}
/** an elite or a boss walks in: black bars, its name, a rumble */
function entrance(g, a, mon, now, c, s) {
  if (!c.roared) { c.roared = true; sfx('roar'); kick(s, now, 5, 420) }
  const e = a < 0.18 ? a / 0.18 : a > 0.78 ? (1 - a) / 0.22 : 1, boss = mon.kind === 'boss'; g.save(); g.fillStyle = 'rgba(2,6,23,.92)'; g.fillRect(0, 0, W, 24 * e); g.fillRect(0, H - 24 * e, W, 24 * e); g.globalAlpha = Math.max(0, e); g.fillStyle = boss ? 'rgba(127,29,29,.88)' : 'rgba(76,29,149,.85)'; g.fillRect(0, 70, W, 46)
  const face = boss && bigOf(mon.id), tx = face ? 128 : W / 2; if (face) { g.fillRect(0, 58, W, 70); faceIn(g, mon.id, a, e, now) }
  g.textAlign = 'center'; g.font = 'bold 12px sans-serif'; g.fillStyle = '#fecaca'; g.fillText(boss ? 'บอสประจำแผนที่' : 'หัวหน้าฝูง', tx + (1 - e) * 80, 86); g.font = 'bold 23px sans-serif'; g.lineWidth = 5; g.strokeStyle = '#0b1220'; g.strokeText(mon.name, tx - (1 - e) * 80, 108); g.fillStyle = '#fff'; g.fillText(mon.name, tx - (1 - e) * 80, 108); g.restore()
}
let JM = { on: true, full: true, speed: 1 } // juice: the player's motion setting (read each frame)
const kick = (s, now, amp, ms) => { if (!(s.shakeUntil > now) || amp >= (s.shakeAmp || 0) * ((s.shakeUntil - now) / s.shakeMs)) { s.shakeAmp = amp; s.shakeMs = ms; s.shakeUntil = now + ms } }
const SLOT = { ranger: 0, mage: 1, healer: 2, knight: 3 } // the hero stands at the front, facing the monster

/**
 * Animated hunt: the party idles; each fight result plays out — one member steps in and attacks
 * (sword, staff light, fireball, arrow), the monster flashes and shakes, damage pops up,
 * then it falls and its drops float up (or it strikes back when the party loses).
 */
/** the beat of the skirmish: one every BEAT ms; −1..1 around it (0 = the ring meets the circle) */
const BEAT = 950
const beatOf = (c) => { const x = ((((c.pre || 0) % BEAT) + BEAT) % BEAT) / BEAT; return x > 0.5 ? (1 - x) * 2 : -x * 2 }
const beatNo = (c) => Math.round((c.pre || 0) / BEAT)
/** the party and the monster trading blows before the decided one: numbers, sparks, no result */
function skirmish(s, c, now, members, power, wpn, led) {
  if (!members.length) return
  const text = (q) => s.fx.push(q), sp = special(s, c, now, MON_BY_ID[c.mon], (a, ms) => JM.full && kick(s, now, a, ms), c.replay, text); if (sp) return
  if (duoTurn(s, c, now, members, power, (fx, much, big) => { const x = W - hOf(c.mon) / 2 - 14, y = GY - hOf(c.mon) / 2; s.fx.push(gvFx(fx, x, y, big ? 120 : 84, big ? 520 : 460)); popDmg(s.dmg, fmtDmg(power * much * (0.85 + Math.random() * 0.3)), x, y - 30, big ? 'crit' : 'hit'); c.flinch = now; c.hp = Math.max(c.spar ? 0.6 : 0.3, c.hp - (big ? 0.12 : 0.04)); if (big) { kick(s, now, 6, 260); s.stopUntil = now + 70 } }, c.replay)) return
  if (!c.nextJab) c.nextJab = now + 260
  const mx = W - 20 - hOf(c.mon) / 2, my = GY - 34 - (hOf(c.mon) > 100 ? 18 : 0)
  if (led && members.length < 2) return
  if (now >= c.nextJab) { c.nj = (c.nj || 0) + 1; const l = led ? members.filter((id) => id !== 'knight') : members; c.jab = { who: l[c.nj % l.length], at: now }; c.nextJab = now + (led ? 1100 : 520) + Math.random() * 160 }
  if (c.jab && !c.jab.hit && now - c.jab.at > (c.jab.who === 'knight' ? 170 : 300)) {
    c.jab.hit = true; c.flinch = now; c.hp = Math.max(c.spar ? 0.6 : 0.3, c.hp - (led ? 0.012 : c.spar ? 0.03 : 0.07)); popDmg(s.dmg, fmtDmg(Math.max(3, power * (0.1 + Math.random() * 0.08))), mx + (Math.random() - 0.5) * 30, my - 26, 'hit'); const mk = markOf(c.jab.who, wpn); if (mk && (c.nj % 2 || c.jab.who !== 'knight')) { c.mark = { k: mk, until: now + 1900, next: now + 400 } } if (c.pack && mk === 'bolt') s.chainAt = now
    if (JM.full) s.fx.push(nick(blowColour(c.jab.who, wpn), mx + (Math.random() - 0.5) * 14, my + (Math.random() - 0.5) * 12, 1.1)); else { const im = still(c.jab.who === 'knight' ? 'fx_slash' : 'fx_hit'); if (im) s.fx.push({ kind: 'img', im, x: mx, y: my, life: 220 }) } if (!c.replay) sfx('hit')
  }
  if (!led) foeTurn(s, c, now, members, s.pos || {}, (p) => popDmg(s.dmg, fmtDmg(Math.max(2, power * 0.06)), p.x, p.top, 'hurt', 30), c.replay)
}
/** the scene goes dark for the army; under the light of the blows, over everybody who only watches */
function armyDark(g, s) {
  const A = s.army, t = A.t, end = 700 + A.who.length * 190, dark = Math.min(1, t / 260) * (t > end ? Math.max(0, 1 - (t - end) / 500) : 1)
  g.save(); g.fillStyle = A.sh ? `rgba(24,4,54,${0.68 * dark})` : `rgba(15,23,42,${0.55 * dark})`; g.fillRect(0, 0, W, H); g.restore()
}
/** the shadow army storms in: the scene goes dark, each one flies through the monster in turn, then one last blow together */
function armyRush(g, s, now, power, party) {
  const A = s.army, t = A.t, n = A.who.length, end = 700 + n * 190, mx = W - 52, my = GY - 40
  g.save()
  if (t < 760) { const a = Math.min(1, t / 160), z = 1 + (1 - a) * 1.4; g.globalAlpha = t > 560 ? (760 - t) / 200 : a; g.translate(W / 2, 74); g.scale(z, z); g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = A.sh ? '#2e1065' : '#1e3a8a'; g.fillStyle = A.sh ? '#e9d5ff' : '#fef9c3'; const w = A.sh ? 'กองทัพเงา' : 'บุกพร้อมกัน'; g.strokeText(w, 0, 0); g.fillText(w, 0, 0) }
  g.restore()
  A.who.forEach((id, i) => {
    const a = (t - 520 - i * 190) / 520; if (a < 0 || a > 1) return
    const SZ = 74, x = -SZ + (W + SZ) * a * a * (3 - 2 * a), y = GY - SZ - 6 - (i % 3) * 16 - Math.sin(a * Math.PI) * 18
    for (let j = 2; j >= 0; j--) { const im = frame(`${id}_atk`, Math.min(8, Math.floor(a * 9)), 'normal', 0); if (!im) return; g.save(); g.globalAlpha = j ? 0.26 / j : 1; g.drawImage(A.sh ? shadowOf(im, `${id}:a:${Math.min(8, Math.floor(a * 9))}`) : im, Math.round(x - j * 20), Math.round(y), SZ, SZ); g.restore() }
    if (a > 0.72 && !A.hit[i]) {
      A.hit[i] = 1; const col = A.sh ? '#c084fc' : '#fde047', sl = still('fx_slash'); if (JM.full) s.fx.push(nick(A.sh ? 'void' : 'gold', mx + ((i * 37) % 30) - 15, my + ((i * 23) % 24) - 12, 1.7)); else if (sl) s.fx.push({ kind: 'img', im: sl, x: mx, y: my, life: 260 })
      if (!JM.full) s.fx.push({ kind: 'ring', x: mx, y: my, r: 46, color: col, life: 300, max: 300 }); if (!JM.full) for (let q = 0; q < 12; q++) { const r = Math.random() * 6.28, v = 0.12 + Math.random() * 0.24; s.fx.push({ kind: 'gl', x: mx, y: my, vx: Math.cos(r) * v, vy: Math.sin(r) * v, size: 3 + Math.random() * 4, color: col, life: 380, max: 380, streak: 1 }) }
      popDmg(s.dmg, fmtDmg(power * (0.6 + Math.random() * 0.4)), mx + (Math.random() - 0.5) * 40, my - 34 - i * 9, 'crit'); if (JM.full) kick(s, now, 6, 200); sfx('slash')
    }
  })
  if (t > end && !A.last) { A.last = 1; if (JM.full) kick(s, now, 11, 420); sfx('crit'); popDmg(s.dmg, fmtDmg(power * (2 + n * 0.4)), mx - 6, my - 58, 'gold'); if (JM.full) s.fx.push(...blow(A.sh ? 'void' : 'gold', mx, my, GY, 96, { crit: true })); else s.flashUntil = now + 110, s.fx.push({ kind: 'bloom', x: mx, y: my, r: 90, color: A.sh ? '#a855f7' : '#fde047', life: 480, max: 480 }, { kind: 'ring', x: mx, y: my, r: 110, color: '#ffffff', life: 460, max: 460 }) }
}
/** a land whose colour is still coming back: pale behind the fighters, and a flower for every step; a new one springs up while he watches */
function lifeBack(g, s, L, id, now, dt, cam) {
  if (!L) return; const M = (s.life ??= {}), q = (M[id] ??= { p: L.p, n: L.n, at: {} }), full = motionOn().full; q.p += (L.p - q.p) * Math.min(1, dt / 900); if (L.n < q.n) q.n = L.n
  if (q.p < 0.995) { const a = 1 - q.p; g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = a * 0.88; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.restore(); g.fillStyle = `rgba(51,65,85,${(a * 0.2).toFixed(3)})`; g.fillRect(0, 0, W, H) }
  while (q.n < L.n) { q.at[q.n] = now; const b = flowerOf(id, q.n); s.fx.push({ kind: 'num', text: '✿', x: b.x * W, y: GY - 26, life: 1100, color: '#fbcfe8' }); q.n++ }
  for (let i = 0; i < q.n; i++) { const b = flowerOf(id, i), im = still(b.s); if (!im) continue; const u = q.at[i] ? Math.min(1, (now - q.at[i]) / 700) : 1, pop = u < 1 ? 1 + Math.sin(u * 3.14) * 0.35 : 1, z = Math.round(17 * b.z * Math.min(1, u * 2) * pop); if (z < 2) continue; const x = b.x * W + cam * 0.6, y = GY - 12 + b.y * 12, sw = full ? Math.sin(now / 900 + i * 1.7) * 0.07 : 0; g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(sw); g.drawImage(im, -z / 2, -z, z, z); g.restore() }
}
/** where the hero stands, for words over his head */
const sitName = (sprite) => `camp_sit_${heroSheet(`${sprite}_idle`).slice(0, -5)}`
/** one of the five frames of the sit-down strip (64 a frame) */
const sitFrame = (g, sprite, f, x, y, h) => { const im = still(sitName(sprite)); if (!im) return false; g.drawImage(im, (f % 5) * 64, 0, 64, 64, Math.round(x), y, h, h); return true }
/** the hunt page and the whole screen show ONE hunt: the state is handed over, so a fight that is running goes on where it was */
const SHARE = {}
const pos0 = (s) => s.pos?.knight?.x || 188
export default function FarmScene({ mapId, party = [], shadows = [], parallel = [], recent = [], live = false, hue = 0, idleMon, onMon, power = 50, skills = {}, pet = null, petStage = 1, nm = 0, aura = null, wpn = null, play = false, lives = null, way = null, folk = null, pad = null, reel = null, onReel, stats = null, share = null }) {
  const cv = useRef(null), [full, setFull] = useState(0) // the call gauge, 0..100
  // fights already on record when the scene opens are not replayed as new; they feed the replay loop
  const S = useRef(null); S.current ??= (share && SHARE[share]) || ({ dmg: [], queue: [], cur: null, seen: recent.length ? recent[recent.length - 1].seq : -1, fx: [], monId: idleMon, idleSince: 0, rp: 0, bg: null })
  useEffect(() => { if (!share) return undefined; const s = S.current; SHARE[share] = s; if (s.gauge) setFull(s.gauge); s.users = (s.users || 0) + 1; return () => { s.users--; if (!s.users && SHARE[share] === s) delete SHARE[share] } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const P = useRef({}); P.current = { mapId, idleMon, party, hue, shadows, parallel, recent, live, onMon, power, skills, pet, petStage, nm, aura, wpn, play, lives, way, folk, pad, reel, onReel, stats }
  // new fight results join the queue (newest last)
  useEffect(() => {
    const s = S.current
    const fresh = recent.filter((e) => e.seq > s.seen)
    if (recent.length) s.seen = Math.max(s.seen, ...recent.map((e) => e.seq))
    if (fresh.length) s.queue.push(...fresh.slice(-6))
  }, [recent])
  const warm = [...new Set(['gold', ...(shadows.length ? ['void'] : []), ...party.filter((p) => p.joined).map((p) => blowColour(p.id, wpn))])].join()
  useEffect(() => { warm.split(',').forEach(warmBlow) }, [warm]) // before the first blow lands
  useEffect(() => { const s = S.current; if (!s.cur && !s.queue.length) { s.monId = idleMon; s.monGlow = false } }, [idleMon])

  useEffect(() => {
    const g = cv.current.getContext('2d'); g.imageSmoothingEnabled = false
    let raf, last = performance.now(), alive = true
    const loop = (now) => {
      if (!alive) return
      const dt = Math.min(60, now - last); last = now
      draw(g, now, dt)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { alive = false; cancelAnimationFrame(raf) }
  }, [])

  /** ฝูงเงา: tapping along fills the gauge; full, the whole shadow army (or the party) storms in. Feel only, like the taps */
  const fill = (n) => { const s = S.current; if (s.army) return; const v = Math.min(100, (s.gauge || 0) + n); if (v >= 100 && s.gauge < 100) sfx('shield'); s.gauge = v; setFull(v) }
  const call = (e) => { e.stopPropagation(); const s = S.current; if ((s.gauge || 0) < 100) return; s.gauge = 0; setFull(0); s.armyWant = true; sfx('march') }
  /** a tap on the scene strikes along with the party: numbers, sparks and a combo. For the feel only: the result is already decided */
  const strike = (e) => {
    const s = S.current, c = s.cur, r = cv.current.getBoundingClientRect(), now = performance.now(); if (play && pad?.current) { pad.current.ev.push('hit'); return } if (!play || !c || c.ent > 0 || c.t / c.dur > 0.74) return
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H, sweet = c.pre > 0 ? Math.abs(beatOf(c)) < 0.17 && c.beatHit !== beatNo(c) : Math.abs(c.t / c.dur - 0.5) < 0.07, m = hOf(s.monId)
    s.combo = now - (s.comboAt || 0) < 900 ? (s.combo || 0) + (sweet ? 2 : 1) : 1; s.comboAt = now; s.tapped = true
    const cx = W - m / 2 - 14 + (x - (W - m / 2)) * 0.12, cy = GY - m / 2 + (y - GY + m / 2) * 0.12, im = still('fx_slash'), px = JM.full; if (px) s.fx.push(nick(sweet ? 'gold' : blowColour('knight', wpn), cx, cy, sweet ? 1.6 : 1.1)); else if (im) s.fx.push({ kind: 'img', im, x: cx, y: cy, life: 260 })
    popDmg(s.dmg, fmtDmg((P.current.power || 50) * (sweet ? 0.5 : 0.12) * (0.8 + Math.random() * 0.4)), cx + (Math.random() - 0.5) * 30, cy - m * 0.4, sweet ? 'crit' : 'hit')
    if (!px) for (let i = 0; i < (sweet ? 12 : 5); i++) { const a = Math.random() * 6.28, v = 0.1 + Math.random() * 0.2; s.fx.push({ kind: 'gl', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 3 + Math.random() * 3, color: sweet ? '#fde047' : '#e0f2fe', life: 300, max: 300 }) }
    if (sweet) { s.fx.push({ kind: 'num', text: 'จังหวะดี!', x: cx, y: cy - m * 0.55, life: 800, color: '#fde047' }); kick(s, now, 5, 200); sfx('crit') } else sfx('slash')
    fill(sweet ? 12 : 4); c.hp = Math.max(0.3, (c.hp ?? 1) - (sweet ? 0.05 : 0.015)); if (c.pre > 0) { c.flinch = now; if (sweet) { c.beatHit = beatNo(c); c.pre -= 160 } }
  }
  function draw(g, now, dt) {
    JM = motionOn()
    const s = S.current, { mapId, idleMon, party, hue, shadows, parallel = [], recent, live } = P.current // the loop outlives a render: always the newest props
    newLand(s, mapId, idleMon)
    // nothing new and no stamina: replay the last fights (or train on a dummy) so the party never just stands there
    if (P.current.reel && !s.reelOn) { s.reelOn = { t: now, n: 0 }; s.queue = P.current.reel.map((e, i) => ({ ...e, reel: i + 1, replay: false })) }
    if (s.reelOn) { if (!s.cur && !s.queue.length && !s.reelEnd) { s.reelEnd = now; P.current.onReel?.(-1) } }
    else if (!s.cur && !s.queue.length) {
      if (!s.idleSince) s.idleSince = now
      else if (!live && now - s.idleSince > 1800) {
        s.queue.push(recent.length ? { ...recent[s.rp++ % recent.length], replay: true } : { mon: 'scarecrow', map: 'meadow', win: true, drops: {}, note: '', train: true })
        s.idleSince = 0
      }
    } else s.idleSince = 0
    // the next real fight is still to come: they keep trading blows with the one in front of them, without a result
    if (s.cur?.spar && (s.queue.length || !live || !JM.full)) { s.cur = null; s.monId = s.queue.length ? null : s.monId }
    // a long exchange without a result ends: it draws back, so the road and what happens on it get their turn
    if (s.cur?.spar && !s.me?.on && !s.queue.length && s.cur.pre < 1e9 - 26000) { s.cur = null; s.monId = null; s.goneAt = now; s.propped = false }
    showOver(s, now, !!s.me?.on || !!s.cur)
    const pause = !s.cur && !s.queue.length && live && JM.full && !s.reelOn && s.monId == null && now - (s.goneAt || 0) > 1700
    if (s.trip || (pause && !s.me?.on && roadShow(s, now, s.bg || mapId, { folk: P.current.folk || [], pet: P.current.pet }))) { /* walking on, or something happens on the road */ }
    else if (!s.reelOn && !s.cur && !s.queue.length && live && JM.full && party.some((p) => p.joined)) { if (s.monId == null && now - (s.goneAt || 0) > 1700) { s.monId = s.nextMon || idleMon; s.monGlow = false; s.spawn = now } if (s.monId != null && MON_BY_ID[s.monId] && now - (s.spawn || 0) > 640) s.cur = { spar: true, replay: true, mon: s.monId, win: false, drops: {}, t: 0, dur: 1e9, pre: 1e9, hp: 1, who: 'none', shadow: -1 } }
    // next fight from the queue; faster when several are waiting
    if (!s.cur && s.queue.length) {
      const e = s.queue.shift(); s.show = null
      const members = party.filter((p) => p.joined).map((p) => p.id)
      const cast = CAST_ORDER.find((id) => (e.skills || []).includes(id) && members.includes(skillOf(id).member))
      s.nf = (s.nf || 0) + 1; s.fx = s.fx.filter(started) // a picture that came too late does not play on the next one
      s.cur = { ...e, par: parallel.length ? parallel[s.nf % parallel.length] : null, unison: (e.skills || []).includes('unison') && parallel.length > 1, shadow: shadows.length && Math.random() < 0.35 ? Math.floor(Math.random() * shadows.length) : -1, t: 0, dur: cast ? 2200 : s.queue.length > 2 ? 650 : 1100, who: cast ? skillOf(cast).member : members[Math.floor(Math.random() * members.length)] || 'knight', cast, dmg: 0, hitDone: false }
      // a fight worth watching: the party and the monster trade blows first, then the decided blow lands (only when no other fight waits)
      const boss = MON_BY_ID[e.mon]?.kind === 'boss'
      if (e.reel) { P.current.onReel?.(e.reel - 1); s.cur.pre = boss ? 4300 : 1500; s.cur.hp = 1; if (MON_BY_ID[e.mon]?.kind !== 'normal') s.cur.ent = 1000 }
      else if (!e.train && !e.pack && !s.queue.length && (JM.full || s.me?.on)) { s.cur.pre = s.me?.on && !e.replay ? 14000 : boss ? 7600 : e.replay ? 2600 : 5400; s.cur.hp = 1; if (MON_BY_ID[e.mon]?.kind !== 'normal' && !e.replay) s.cur.ent = 1100 }
      if (!e.replay && !e.train) setTimeout(() => sfx(cast ? 'magic' : 'whoosh'), cast ? 0 : 180)
      if (s.monId === null) s.spawn = now // the board was empty after a kill: the next monster walks in
      if (!e.replay && !e.train) s.nextMon = e.mon
      s.monId = e.mon; s.monGlow = !!e.glow; s.bg = e.map || s.bg; if (e.map === mapId) s.land = mapId
      P.current.onMon?.(e.mon)
    }
    const c = s.cur
    const big = c && !c.replay && !c.train && MON_BY_ID[c.mon]?.kind !== 'normal' && MON_BY_ID[c.mon] // an elite or a boss: an entrance, and the last blow in slow motion
    if (big && JM.full && !c.ext && c.hp == null) { c.ext = true; c.dur += 1000 } // time for the entrance before the first blow
    const slow = big && c.win && JM.full && c.t / c.dur > 0.48 && c.t / c.dur < 0.6
    if (s.armyWant && c && c.t / c.dur < 0.42 && JM.on) { const joined = party.filter((p) => p.joined).map((p) => p.sprite); s.armyWant = false; s.army = { t: 0, who: (shadows.length ? shadows : joined).slice(0, 5), sh: shadows.length > 0, hit: {} }; sfx('roar'); sfx('rumble') }
    if (s.army) { s.army.t += dt; if (s.army.t > 700 + s.army.who.length * 190 + 520) s.army = null }
    const hold = !!c && (c.ent > 0 || c.pre > 0), mid = W - 14 - hOf(c?.mon ?? s.monId) / 2
    const led = lead(s, hold ? c : null, now, dt, P.current.pad, mid, {
      kick: (a, ms) => JM.full && kick(s, now, a, ms), fill, say: (t, col) => s.fx.push({ kind: 'num', text: t, x: W / 2, y: 128, life: 1500, color: col }), hurt: (x, y) => popDmg(s.dmg, fmtDmg(Math.max(2, (P.current.power || 50) * 0.08)), x, y, 'hurt'),
      hit: (much, big, open) => { const x = mid - 12 + (Math.random() - 0.5) * 22, y = GY - hOf(c.mon) / 2 + (Math.random() - 0.5) * 26; c.hp = Math.max(c.spar ? 0 : 0.3, c.hp - much); c.flinch = now; popDmg(s.dmg, fmtDmg((P.current.power || 50) * much * 9 * (0.85 + Math.random() * 0.3)), x, y - 26, big || open ? 'crit' : 'hit'); if (JM.full) s.fx.push(nick(blowColour('knight', P.current.wpn), x, y, big ? 1.8 : 1.2)); if (big) { s.stopUntil = now + 60; if (JM.full) kick(s, now, 6, 200) } sfx(big ? 'crit' : 'hit') },
    })
    if (led && c && hold && !(c.ent > 0) && c.hp <= (c.spar ? 0 : 0.31)) { if (c.spar) { s.me.foes++; s.fx.push({ kind: 'num', text: 'มันหนีไปแล้ว!', x: mid, y: GY - 80, life: 1300, color: '#86efac' }, gvFx('vanishpoof', mid, GY - 34, 84, 420)); sfx('win'); s.cur = null; s.monId = null; s.goneAt = now - 900; return } c.pre = 0; if (!c.cast) c.who = 'knight'; if (c.win) s.me.foes++ }
    if (P.current.stats && s.me) P.current.stats.current = { best: s.me.best, foes: s.me.foes, hits: s.me.hits, parry: s.me.parry, on: s.me.on, hp: s.me.hp, combo: s.me.combo }
    if (c && !s.army && now >= (s.stopUntil || 0)) { if (c.ent > 0) c.ent -= dt; else if (c.pre > 0) { c.pre -= dt; skirmish(s, c, now, party.filter((p) => p.joined).map((p) => p.id), P.current.power || 50, P.current.wpn, led) } else c.t += dt * (slow ? 0.32 : JM.full && c.win && c.t / c.dur > 0.72 && bigOf(c.mon) ? 0.26 : 1) } // a boss lies there for a moment before it is gone // juice: hit-stop freezes the fight for a few frames on impact
    const k0 = c ? c.t / c.dur : 0 // 0..1 progress of this fight
    // a fight with a chance skill opens with a cast (circle + banner); the attack timeline then runs on k
    const CP = 0.3, k = c && c.cast ? Math.max(0, (k0 - CP) / (1 - CP)) : k0, casting = c && !hold && c.cast && k0 < CP
    const { power: pw, skills: sk } = P.current

    // background (map art, bottom-aligned), dimmed slightly at the edges
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H)
    // juice: camera shake that fades out (off with reduced motion / instant speed)
    if (s.shakeUntil > now && JM.full) { const a = s.shakeAmp * ((s.shakeUntil - now) / s.shakeMs); g.setTransform(1, 0, 0, 1, Math.round((Math.random() - 0.5) * 2 * a), Math.round((Math.random() - 0.5) * a)) }
    if (slow) { const a = Math.sin(((c.t / c.dur - 0.48) / 0.12) * Math.PI) * 0.32, zx = W - 70, zy = GY - 40; g.transform(1 + a, 0, 0, 1 + a, -zx * a, -zy * a) }
    const bgId = s.bg || mapId, tod = todOf()
    // backdrop for this time of day (morning / day / evening / night), cross-fading near the change
    const top = GY - 2 * (MAP_GROUND[bgId] || 114), cam = camAt(now, c && !hold && k > 0.3 && k < 0.8 ? Math.sin(((k - 0.3) / 0.5) * Math.PI) : 0)
    if (JM.full) walkOn(s, dt, now, s.heroAt?.x || 180, !c && s.monId === null && now - (s.goneAt || now) < 2600); const road = JM.full ? Math.asin(Math.sin((s.road || 0) / 60)) * 9 : 0
    const wayNow = !s.reelOn && bgId === mapId ? P.current.way : null, bossNow = c && MON_BY_ID[c.mon]?.kind === 'boss', trip = follow(s, bgId, placeOf(bgId, wayNow, bossNow), now, !c && !s.queue.length && !s.show && live, JM.full)
    const back = (i, dx) => { if (drawWay(g, bgId, i, dx + cam + road, tod)) { if (cam + road + dx > 0 && !trip.from && trip.u == null) drawWay(g, bgId, i, dx + cam + road - W, tod); if (cam + road + dx < 0 && trip.u == null) drawWay(g, bgId, i, dx + cam + road + W, tod); return true } return drawPhased(g, `map_${bgId}`, still, (im) => { if (top > 0) g.drawImage(im, 0, 0, 200, 1, dx, 0, 400, top + 2); if (dx) g.drawImage(im, Math.round(dx), top, 400, 240); else drawPanned(g, im, 0, top, 400, 240, cam + road) }, tod) }
    if (trip.u != null) { s.pace = 1; back(trip.from, -W * trip.u); back(trip.to, W * (1 - trip.u)) } else if (trip.to) back(trip.to, 0)
    else if (!drawPhased(g, `map_${bgId}`, still, (im) => { if (top > 0) g.drawImage(im, 0, 0, 200, 1, 0, 0, 400, top + 2); drawPanned(g, im, 0, top, 400, 240, cam + road) }, tod)) { g.fillStyle = '#bae6fd'; g.fillRect(0, 0, W, H) }

    lifeBack(g, s, P.current.lives?.[bgId], bgId, now, dt, cam)
    if (!(trip.to === 2 && (bgId === 'meadow' || bgId === 'snow'))) drawAmbient(g, bgId, 'back', now, tod.id) // no clouds inside a cave
    // shadow soldiers: a back row on the far ground between the party members (smaller, purple aura); one lunges in now and then
    shadows.forEach((id, i) => {
      const lunge = c && c.shadow === i && k > 0.2 && k < 0.6, SZ = 46
      const x0 = 40 + i * 46, mx0 = W - 120
      const a = lunge ? (k - 0.2) / 0.4 : 0
      const x = x0 + (lunge ? Math.sin(a * Math.PI) * (mx0 - x0) : 0), y = GY - 8 - SZ
      // the blow that gets through shakes one of them; a boss's great blow shakes them all
      const hit = lunge || !c ? null : c.sp?.hit && now - c.sp.t - SP * 0.46 < 420 ? (now - c.sp.t - SP * 0.46) / 420 : c.hurt && now - c.hurt.at < 320 && Math.floor(c.hurt.at / 97) % shadows.length === i ? (now - c.hurt.at) / 320 : !c.win && k > 0.56 + i * 0.03 && k < 0.8 + i * 0.03 ? (k - 0.56 - i * 0.03) / 0.24 : null
      const fi = lunge ? Math.floor(a * 8.99) : hit != null ? Math.floor(Math.max(0, Math.min(0.99, hit)) * 4) : Math.floor(now / 200 + i) % 6, kd = lunge ? 'atk' : hit != null ? 'hurt' : 'idle'
      g.fillStyle = 'rgba(46,16,101,.35)'; g.beginPath(); g.ellipse(x + SZ / 2, GY - 9, SZ * 0.32, 3, 0, 0, 7); g.fill() // a dark pool under its feet
      const im = frame(`${id}_${kd}`, fi, 'normal', 0) || frame(`${id}_idle`, 0, 'normal', 0)
      if (im) { g.globalAlpha = lunge ? 0.9 : 0.72; g.drawImage(shadowOf(im, `${id}:${kd}:${fi}`), Math.round(x - 2), y - 2, SZ + 4, SZ + 4); g.globalAlpha = 1 }
      if (lunge && !c.shadowHit && a > 0.45) {
        c.shadowHit = true
        const sl = still('fx_slash'); if (JM.full) s.fx.push(nick('void', mx0 + 40, GY - 40, 1.5)); else if (sl) s.fx.push({ kind: 'img', im: sl, x: mx0 + 40, y: GY - 40, life: 260 })
        popDmg(s.dmg, fmtDmg((P.current.power || 50) * (0.3 + Math.random() * 0.2)), mx0 + 46, GY - 70, 'sky', 60)
      }
    })
    // parallel selves (language degrees): one steps out of a portal per fight and strikes; all four at once for the four-world strike
    {
      const show = c?.unison ? parallel : c?.par ? [c.par] : parallel.length ? [parallel[(s.nf || 0) % parallel.length]] : []
      show.forEach((id, i) => {
        const SZ = 50, x0 = c?.unison ? 150 + i * 34 : 226, y = GY - 6 - SZ
        const fade = !c ? 0.85 : k0 < 0.12 ? k0 / 0.12 : k0 > 0.9 ? (1 - k0) / 0.1 : 1
        const lunge = c && k > 0.28 && k < 0.62, a = lunge ? (k - 0.28) / 0.34 : 0
        const x = x0 + (lunge ? Math.sin(a * Math.PI) * (W - 120 - x0) : 0)
        if (c && (k0 < 0.18 || k0 > 0.86)) { const po = fxFrame('fx_portal', Math.floor(now / 70) + i); if (po) { g.globalAlpha = 0.9; g.drawImage(po, Math.round(x0 - 4), y - 4, SZ + 8, SZ + 8); g.globalAlpha = 1 } }
        const fi = lunge ? Math.floor(a * 8.99) : Math.floor(now / 180 + i) % 6
        const im = frame(lunge ? `${id}_atk` : `${id}_idle`, fi, 'normal', 0)
        if (im) { g.globalAlpha = Math.max(0, fade); g.drawImage(im, Math.round(x), y, SZ, SZ); g.globalAlpha = 1 }
        if (lunge && a > 0.45 && !(c.parHit || {})[i]) {
          c.parHit = { ...(c.parHit || {}), [i]: true }
          const sl = still('fx_slash'); if (sl) s.fx.push({ kind: 'img', im: sl, x: W - 80, y: GY - 44, life: 260 })
          popDmg(s.dmg, fmtDmg((P.current.power || 50) * (c.unison ? 0.6 : 0.35) * (0.8 + Math.random() * 0.4)), W - 74, GY - 74 - i * 8, 'gold', 40 + i * 70)
        }
      })
      if (c?.unison) {
        if (k0 < 0.3) banner(g, 'ท่าร่วมสี่โลก!!', 200, GY - 70, k0 / 0.3)
        if (k > 0.3 && k < 0.75) { const im = still('fx_unison'); if (im) { const z = 60 + Math.sin(k * 20) * 6; g.globalAlpha = 0.95; g.drawImage(im, Math.round(W - 74 - z / 2), Math.round(GY - 50 - z / 2), z, z); g.globalAlpha = 1 } }
      }
    }
    if (wayNow && live && JM.full && !bossNow && !c?.replay) stalk(g, s, bgId, wayNow.next - wayNow.kills, now, (a, ms) => kick(s, now, a, ms), !P.current.play && !live)
    if (JM.full) drawProp(g, s, GY)
    drawShow(g, s, now, false, (t, x, col) => s.fx.push({ kind: 'num', text: t, x, y: GY - 78, life: 1700, color: col }), pos0(s), P.current.pet)
    // party
    const members = party.filter((p) => p.joined).sort((a, b) => (SLOT[a.id] ?? 0) - (SLOT[b.id] ?? 0)) // back row first, the hero drawn last (in front)
    const pos = {}
    members.forEach((p, i) => {
      const slot = SLOT[p.id] ?? i
      let x = 18 + slot * 46, sheet = `${p.sprite}_idle`, f = Math.floor(now / 160 + i)
      const h = p.id === 'knight' ? 64 : 56
      pos[p.id] = { x: x + h / 2, top: GY - h }
      // steady skills: a faint aura under whoever has one ranked
      const steady = STEADY[p.id]
      if (steady && (sk || {})[steady] > 0) { const au = still('fx_aura'); if (au) { g.globalAlpha = 0.28 + 0.12 * Math.sin(now / 300 + i); g.drawImage(au, Math.round(x + h / 2 - 26), GY - 22, 52, 26); g.globalAlpha = 1 } }
      if (casting && c.who === p.id) {
        const ci = fxFrame('fx_circle', Math.floor(now / 70)); if (ci) { g.globalAlpha = Math.min(1, k0 / 0.08); g.drawImage(ci, Math.round(x + h / 2 - 32), GY - 22, 64, 32); g.globalAlpha = 1 }
        sheet = `${p.sprite}_atk`; f = Math.min(2, Math.floor(k0 / CP * 3)) // raises the weapon while casting
      } else if (hold && c.jab?.who === p.id && now - c.jab.at < 340) {
        const a = (now - c.jab.at) / 340; sheet = `${p.sprite}_atk`; f = Math.floor(a * 8.99); x += Math.sin(a * Math.PI) * (p.id === 'knight' ? 130 : 16)
      } else if (c && !hold && c.who === p.id && k < 0.55) {
        const a = Math.min(1, k / 0.55)
        sheet = `${p.sprite}_atk`; f = Math.floor(a * 8.99)
        if (p.id === 'knight') x += Math.sin(a * Math.PI) * 150 // the hero dashes in
        else x += Math.sin(a * Math.PI) * 18
      }
      let lift = 0; const off = JM.full && offOf(c, p.id, now); if (off) { x += off[0]; lift = off[1] } if (s.pace > 0 && !c) lift -= Math.abs(Math.sin(now / 95 + i * 1.3)) * 4 * s.pace; if (p.id === 'knight' && !c && s.swing && now - s.swing < 340) { const a = (now - s.swing) / 340; sheet = `${p.sprite}_atk`; f = Math.floor(a * 8.99); x += Math.sin(a * Math.PI) * 14 }
      const D = JM.full && hold ? duoPose(c, p.id, now, 18 + slot * 46, mid) : null; if (D) { x = 18 + slot * 46 + D.dx; lift = D.lift; sheet = `${p.sprite}_atk`; f = Math.floor(D.act * 8.99) } const Br = JM.full && hold ? brace(c, p.id, now) : null; if (Br) { x += Br[0]; lift += Br[1] }
      const Mx = p.id === 'knight' ? mePose(s, p.sprite, now, i) : null; if (Mx && (!c || hold)) { x = Mx.x; lift = Mx.lift; if (Mx.sheet) { sheet = Mx.sheet; f = Mx.f } if (Mx.sit && sitFrame(g, p.sprite, 0, x, GY - h + 6, h)) { pos[p.id] = { x: x + h / 2, top: GY - h }; return } pos[p.id] = { x: x + h / 2, top: GY - h + lift } }
      if (resting(s) && sitFrame(g, p.sprite, Math.floor(now / 330 + i), x, GY - h + 6, h)) return
      // a hurt pose sheet (PixelLab, backlog §5) replaces the white flash as soon as it exists
      const meHurt = Mx?.hurt, hitNow = meHurt != null || (c?.hurt?.who === p.id && now - c.hurt.at < 300), hurtNow = hitNow || (c && !c.win && k > 0.55 && k < 0.8), hurtIm = hurtNow && frame(`${p.sprite}_hurt`, Math.floor((meHurt != null ? meHurt : hitNow ? (now - c.hurt.at) / 300 : (k - 0.55) / 0.25) * 3.99), 'normal', p.id === 'knight' ? hue : 0)
      const im = hurtIm || frame(sheet, f, hurtNow ? 'flash' : 'normal', p.id === 'knight' ? hue : 0)
      // juice round 5: the dash leaves afterimages and kicks up dust
      if (im && JM.full && c && c.who === p.id && p.id === 'knight' && k > 0.05 && k < 0.45) {
        const a = Math.min(1, k / 0.55); for (let j = 1; j <= 3; j++) { const xb = 18 + slot * 46 + Math.sin(Math.max(0, a - j * 0.06) * Math.PI) * 150; g.globalAlpha = 0.22 / j; g.drawImage(im, Math.round(xb), GY - h, h, h) } g.globalAlpha = 1
        if (!c.dust) { c.dust = true; for (let j = 0; j < 6; j++) s.fx.push({ kind: 'puff', x: x + h / 2, y: GY - 6, vx: -Math.random() * 0.06, vy: -Math.random() * 0.02, r: 2 + Math.random() * 3, life: 420 }) }
      }
      if (p.id === 'knight' && P.current.aura) { const r = 46 + Math.sin(now / 420) * 5; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; g.drawImage(glowDot(P.current.aura), x + h / 2 - r, GY - h * 0.55 - r, r * 2, r * 2); g.globalAlpha = 0.8; g.drawImage(glowDot(P.current.aura), x + h / 2 - r, GY - 13, r * 2, 24); g.restore() } // hero light from the nightmares (looks only)
      if (off && im) { g.globalAlpha = 0.3; g.drawImage(im, Math.round(x + 14), GY - h, h, h); g.globalAlpha = 1 }
      if (im) g.drawImage(im, Math.round(x), Math.round(GY - h + lift), h, h)
    })
    s.pos = pos

    // the walking pet trots at the hero's feet and hops when the party wins
    if (P.current.pet && pos.knight) {
      const ps = [18, 22, 27][(P.current.petStage || 1) - 1], cheer = c && c.win && k > 0.7 ? Math.abs(Math.sin(now / 90)) * 6 : 0
      // after a win the pet runs to where the drops land and comes back with them
      const ru = c && c.win && !c.train && k > 0.72 && JM.full ? Math.min(1, (k - 0.72) / 0.28) : 0, out = Math.sin(ru * Math.PI) * (W - 150 - pos.knight.x)
      drawStill(g, P.current.pet, pos.knight.x - 40 + Math.max(0, out), GY - (Math.floor(now / 380) % 2) - (ru ? Math.abs(Math.sin(now / 60)) * 5 : cheer), ps, ru > 0.5)
    }
    s.heroAt = pos.knight ? { x: pos.knight.x, y: pos.knight.top + 30 } : { x: 160, y: GY - 30 }
    // the skill name over the caster while the circle glows
    if (casting && pos[c.who]) banner(g, `${skillOf(c.cast).name}!!`, pos[c.who].x, pos[c.who].top - 6, k0 / CP)
    const mon0 = MON_BY_ID[s.monId] || MON_BY_ID[idleMon], mh = hOf(mon0?.id)
    const mx = W - mh / 2 - 14, my = GY - mh / 2 // monster centre
    // normal attacks: PixelLab projectiles for ranged members
    if (hold && c.jab && c.jab.who !== 'knight' && now - c.jab.at < 340) {
      const a = (now - c.jab.at) / 340, x0 = 40 + (SLOT[c.jab.who] ?? 1) * 46, x = x0 + (W - 70 - x0) * a, im = c.jab.who === 'mage' ? fxFrame('fx_fireball', Math.floor(now / 70)) : c.jab.who === 'ranger' ? still('fx_arrow') : still('fx_orb')
      if (im) g.drawImage(im, Math.round(x - 12), Math.round(GY - 48 - Math.sin(a * Math.PI) * 18), 24, 24)
    }
    if (c && !c.cast && c.who !== 'knight' && k > 0.25 && k < 0.55) {
      const a = (k - 0.25) / 0.3, x0 = 40 + (SLOT[c.who] ?? 1) * 46, x1 = W - 70
      const x = x0 + (x1 - x0) * a, y = GY - 36 - Math.sin(a * Math.PI) * 18
      const im = c.who === 'mage' ? fxFrame('fx_fireball', Math.floor(now / 70)) : c.who === 'ranger' ? still('fx_arrow') : still('fx_orb')
      if (im) g.drawImage(im, Math.round(x - 12), Math.round(y - 12), 24, 24)
      if (JM.full && Math.random() < 0.8) s.fx.push({ kind: 'gl', x: x + (Math.random() - 0.5) * 4, y: y + (Math.random() - 0.5) * 4, vx: -0.02, vy: (Math.random() - 0.5) * 0.03, size: 5 + Math.random() * 4, color: c.who === 'mage' ? '#fb923c' : c.who === 'ranger' ? '#86efac' : '#fde68a', life: 260, max: 260 })
    }
    if (c && !JM.full && !c.cast && c.who === 'knight' && k > 0.42 && k < 0.62) { const im = still('fx_slash'); if (im) { g.globalAlpha = 1 - (k - 0.42) / 0.2; g.drawImage(im, Math.round(mx - 30), Math.round(my - 30), 60, 60); g.globalAlpha = 1 } }
    // chance-skill effects
    if (c && c.cast && !casting) {
      const fi = (a, n = 7) => Math.min(n - 1, Math.floor(a * n))
      if (c.cast === 'storm' && k > 0.3 && k < 0.85) { const im = fxFrame('fx_whirl', Math.floor(now / 60)); if (im) g.drawImage(im, Math.round(mx - 40), Math.round(GY - 84), 80, 84) }
      if (c.cast === 'meteor') {
        if (k < 0.5) { const a = k / 0.5, im = still('fx_meteor'); if (im) g.drawImage(im, Math.round(mx + 90 * (1 - a) - 24), Math.round(-40 + (my + 40) * a - 24), 48, 48) }
        else if (k < 0.85) { const im = frame('fx_boom_anim', fi((k - 0.5) / 0.35)); if (im) g.drawImage(im, Math.round(mx - 48), Math.round(GY - 96), 96, 96) }
      }
      if (c.cast === 'hawk' && k < 0.75) { const a = k / 0.75, im = fxFrame('fx_hawk', Math.floor(now / 60)); const x = a < 0.6 ? -30 + (mx + 30) * (a / 0.6) : mx - (a - 0.6) / 0.4 * 200, y = a < 0.6 ? 30 + (my - 30) * (a / 0.6) : my - (a - 0.6) / 0.4 * 90; if (im) { g.save(); if (a >= 0.6) { g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0) } g.drawImage(im, Math.round(x - 20), Math.round(y - 20), 40, 40); g.restore() } }
      if (c.cast === 'revive' && k < 0.8) Object.values(pos).forEach((q) => { const im = frame('fx_pillar_anim', fi(k / 0.8)); if (im) { g.globalAlpha = 0.85; g.drawImage(im, Math.round(q.x - 20), GY - 110, 40, 110); g.globalAlpha = 1 } })
      if (c.cast === 'bless' && k < 0.9) Object.values(pos).forEach((q, i) => { const im = fxFrame('fx_halo', Math.floor(now / 80) + i); if (im) g.drawImage(im, Math.round(q.x - 18), Math.round(q.top - 14), 36, 36) })
      if (c.cast === 'lg_quake' && k > 0.35 && k < 0.9) { const im = frame('fx_quake_anim', fi((k - 0.35) / 0.55)); if (im) g.drawImage(im, Math.round(mx - 44), Math.round(GY - 80), 88, 88) }
      if (c.cast === 'lg_dawn' && k < 0.9) Object.values(pos).forEach((q, i) => { const im = still('fx_dawn'); if (im) { g.globalAlpha = 0.9 * Math.min(1, (0.9 - k) / 0.2); g.drawImage(im, Math.round(q.x - 20), Math.round(q.top - 26 - Math.sin(k * 3 + i) * 3), 40, 40); g.globalAlpha = 1 } })
      if ((c.cast === 'revive' || c.cast === 'bless' || c.cast === 'lg_dawn') && !c.healDone && k > 0.2) { c.healDone = true; Object.values(pos).forEach((q, i) => popDmg(s.dmg, `+${fmtDmg(pw * 0.2 * (0.8 + Math.random() * 0.4))}`, q.x, q.top, 'heal', i * 80)) }
    }

    // เขตแกนผลึกเวท: the rest of the pack waits in a back row, smaller, glowing (up to 4 behind the one fighting)
    if (c && c.pack) s.pk = { ids: c.pack.ids, i: c.pack.i, over: !c.win || c.pack.i >= c.pack.ids.length - 1 }
    else if (c) s.pk = null
    const pk = c && c.pack ? { ids: c.pack.ids, from: c.pack.i + 1 } : !c && s.pk && !s.pk.over ? { ids: s.pk.ids, from: s.pk.i + 2 } : null
    if (pk) {
      const rest = pk.ids.slice(pk.from), g8w = Math.floor(now / 140) % 8
      rest.forEach((id, j) => {
        const m2 = MON_BY_ID[id]; if (!m2) return
        const im2 = frame(`mon_${id}_glow_anim`, (g8w + j * 3) % 8) || still(`mon_${id}_glow`) // never the plain one: it walks in when its picture is here
        const h2 = Math.round(Math.min(56, (MON_H[m2.kind] || 64) * 0.75)), x2 = W - h2 + 4 - j * 28, y2 = GY - h2 - 34 - (j % 2) * 8
        if (!im2) return
        g.save(); g.globalAlpha = 0.8; g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(103,232,249,.16)'; g.beginPath(); g.ellipse(x2 + h2 / 2, y2 + h2 / 2, h2 * 0.6, h2 * 0.55, 0, 0, 7); g.fill(); g.restore()
        g.save(); g.globalAlpha = 0.92
        if (mirrorMon(id, true)) { g.translate(x2 + h2, y2); g.scale(-1, 1); g.drawImage(im2, 0, 0, h2, h2) } else g.drawImage(im2, x2, y2, h2, h2)
        g.restore()
      })
      if (c && c.pack.i === 0 && !c.packSaid) { c.packSaid = true; c.glowSaid = true; s.fx.push({ kind: 'num', text: `💎 ฝูง ${c.pack.ids.length} ตัว!`, x: W - 120, y: GY - 92, life: 1600, color: '#67e8f9' }) }
      if (c && c.pack.i > 0) c.glowSaid = true
    }

    // monster
    // after a kill the spot stays empty until the next fight (s.monId === null); before any fight show the idle monster
    const mon = s.monId === null ? null : MON_BY_ID[s.monId] || MON_BY_ID[idleMon]
    if (mon) {
      // PixelLab idle animation (8-frame strip) when it exists, else the still; a glowing night monster has its own art
      const g8 = Math.floor(now / 140) % 8, gl = glowNow(s, c, mapId), pose = `mon_${mon.id}${gl ? '_glow' : ''}`
      const im = frame(`${pose}_anim`, g8) || still(pose) // the asked form or nothing yet: a glowing one never flashes up plain
      if (c && gl && c.warm !== mon.id) { c.warm = mon.id; frame(`${pose}_atk`, 0); frame(`${pose}_hurt`, 0) } // its poses are fetched as the fight begins
      for (const p of s.fx) if (p.under) drawPx(g, p) // ring and cracks lie on the ground, behind the fighters' feet
      const h = hOf(mon.id), BIG = bigOf(mon.id), so = JM.full ? spOff(c, now) : [0, 0]
      let x = W - h - 14, y = GY - h + (Math.floor(now / 400) % 2), alpha = 1, mode = false; x += so[0]; y += so[1]
      const inU = s.spawn && JM.full && now - s.spawn < 620 ? (now - s.spawn) / 620 : 1; if (inU === 1 && s.spawn && now - s.spawn < 450) { const a = (now - s.spawn) / 450; x += (1 - a) * 140; alpha = a }
      if (c) {
        if (k > 0.5 && k < 0.7) { const kb = 1 - (k - 0.5) / 0.2; x += Math.round((JM.full ? kb * 14 : 0) + Math.sin(now / 25) * 3); mode = true } // knocked back + flash
        if (c.win && k > 0.75) alpha = BIG ? (k > 0.92 ? (1 - k) / 0.08 : 1) : JM.full && !c.train ? 0 : Math.max(0, 1 - (k - 0.75) / 0.2) // breaks into pixels (or fades)
        if (!c.win && k > 0.55 && k < 0.8) x -= Math.sin(((k - 0.55) / 0.25) * Math.PI) * 120 // strikes back
        if (hold && c.flinch && now - c.flinch < 130) { x += (1 - (now - c.flinch) / 130) * 9; mode = true }
        if (hold && c.wind && now - c.wind < WIND) x += ((now - c.wind) / WIND) * 13 + Math.sin(now / 22) * 1.5; if (hold && c.stun > now) x += 12 + Math.sin(now / 45) * 2
        if (hold && c.lunge && now >= c.lunge && now - c.lunge < 420) x -= Math.sin(((now - c.lunge) / 420) * Math.PI) * Math.max(60, W - h - 24 - ((pos[c.tgt]?.x || 150) + 20))
      }
      // a glowing night monster (✨ตัวเรืองแสง): golden aura and sparkles around it
      if (c && c.glow && alpha > 0.05) {
        const au = still('fx_aura'); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.55 + 0.25 * Math.sin(now / 160))
        if (au) g.drawImage(au, Math.round(x - 10), Math.round(y + h * 0.55), h + 20, h * 0.5)
        g.fillStyle = 'rgba(253,224,71,.18)'; g.beginPath(); g.ellipse(x + h / 2, y + h / 2, h * 0.62, h * 0.58, 0, 0, 7); g.fill(); g.restore()
        if (Math.random() < dt / 90) s.fx.push({ kind: 'spark', x: x + Math.random() * h, y: y + Math.random() * h, vx: 0, vy: -0.03, life: 600 })
        if (!c.glowSaid) { c.glowSaid = true; s.fx.push({ kind: 'num', text: '✨ตัวเรืองแสง!', x: x + h / 2, y: y - 10, life: 1500, color: '#fde047' }) }
      }
      if (c && BIG && c.win && k > 0.72 && !c.shattered) { c.shattered = true; kick(s, now, 10, 420); if (!c.replay) sfx('rumble'); if (JM.full) s.fx.push(...gems(x + h / 2, y + h / 2, 14)) }
      if (c && c.win && !c.train && k > 0.75 && !c.shattered && JM.full && im) { c.shattered = true; const fl = mirrorMon(mon.id, !!gl), die = dieFx(mon.id, im, x, y, h, fl); if (die) { s.fx.push(die); if (die.st === 'fling') s.fx.push(gvFx('vanishpoof', x + h * 1.4, y + h * 0.2, h * 0.8, 380, 420)) } else s.fx.push(...pixelsOf(im, h, x, y, fl)); s.fx.push(...gems(x + h / 2, y + h / 2, mon.kind === 'normal' ? 5 : 11)) }
      // the armour of a big one bursts half way through
      if (c && c.hp != null && mon.kind !== 'normal' && !c.broken && c.hpv < 0.62 && hold && JM.full) { c.broken = true; s.fx.push(gvFx('shieldshatter', x + h / 2, y + h / 2, h * 1.3, 560), { kind: 'num', text: 'ARMOR BREAK!', x: x + h / 2 - 20, y: y - 16, life: 1100, color: '#fca5a5' }); kick(s, now, 7, 260); if (!c.replay) { sfx('snap'); sfx('roar') } }
      if (im) {
        const lk = !c ? null : !c.win && k > 0.5 && k < 0.85 && !(k < 0.6 && mode) ? (k - 0.5) / 0.35 : hold && c.lunge && now - c.lunge < 560 ? (now - c.lunge) / 560 : null
        const hk = !c ? null : hold && c.flinch && now - c.flinch < 260 ? (now - c.flinch) / 260 : mode ? Math.min(0.99, Math.max(0, (k - 0.5) / 0.2)) : null
        const hurtM = lk != null ? frame(`${pose}_atk`, Math.floor(lk * 6.99)) : hk != null ? frame(`${pose}_hurt`, Math.floor(hk * 3.99)) : null
        const show = () => {
        const pic = hurtM || (mode && Math.floor(now / 60) % 2 ? flashOf(im, `${mon.id}${gl ? '_g' : ''}:${g8}`) : im)
        g.globalAlpha = Math.max(0, alpha)
        if (BIG) drawBig(g, BIG, poseOf(c, now, k, hold), x, y, h)
        else if (mirrorMon(mon.id, !!gl)) { g.save(); g.translate(x + h, y); g.scale(-1, 1); g.drawImage(pic, 0, 0, h, h); g.restore() } // face the party
        else g.drawImage(pic, x, y, h, h)
        g.globalAlpha = 1 }
        if (inU < 1) comeIn(g, mon.id, inU, now, x + h / 2, y + h, h, show); else show()
        if (c && alpha > 0.05 && k < 0.75) { if (c.broken) strip(g, 'burnsparks', (now / 900) % 1, x + h / 2, y + h * 0.5, BIG ? 76 : h, 0.55); if (c.stun > now) strip(g, 'stunbolts', (now / 800) % 1, x + h / 2, y + h * 0.3, h * 0.9); marks(g, c, now, x + h / 2, BIG ? y + h * 0.74 : y + h / 2, BIG ? 62 : h, (col) => s.fx.push({ kind: 'num', text: fmtDmg(Math.max(1, pw * 0.03 * (0.8 + Math.random() * 0.4))), x: x + h * (0.3 + Math.random() * 0.4), y: y + 8, life: 480, color: col })); if (!led) warn(g, c, now, x + h / 2, y) }
      }
      // hit: damage number + sparks + sound once
      if (c && !c.hitDone && k > 0.5) {
        c.hitDone = true
        // RO-style numbers: skills crit, the finishing blow on an elite or boss crits too
        const base = Math.max(8, (c.train ? 30 : pw) * (0.7 + Math.random() * 0.6)), big = c.cast === 'storm' || c.cast === 'meteor' || c.cast === 'hawk'
        const crit = !c.train && (big || (c.win && mon.kind !== 'normal' && Math.random() < 0.5))
        const cx = x + h / 2, cy = y + 4
        if (c.win || c.train) {
          popDmg(s.dmg, fmtDmg(base * (crit ? 2 : 1)), cx, cy, crit ? 'crit' : 'hit')
          if (c.cast === 'storm') popDmg(s.dmg, fmtDmg(base * 1.6), cx - 26, cy + 26, 'crit', 220) // the second slash
        } else {
          popDmg(s.dmg, fmtDmg(base * 0.4), cx, cy, 'hit')
          if (pos.knight) popDmg(s.dmg, fmtDmg(base * 0.6), pos.knight.x, pos.knight.top + 4, 'hurt', 260)
        }
        if (c.note && !c.cast) s.fx.push({ kind: 'num', text: `${c.note}!`, x: cx, y: y - 18, life: 1000, color: '#fde047' })
        // the pixel blow: cut, burst, ring and cracks in the ground, dust. A lost fight only leaves a nick; calm mode keeps the small light of before
        const pic = lastBlow(c.who, P.current.wpn), own = !!c.cast || (c.win && !c.train && pic !== 'crossslash') // a dummy is hit with the plain cut
        if (JM.full) s.fx.push(...(c.win || c.train ? blow(c.cast ? 'gold' : blowColour(c.who, P.current.wpn), cx, y + h / 2, GY, h, { crit, own }) : [nick(blowColour(c.who, P.current.wpn), cx, y + h / 2, 1.3)]))
        else { const im = still('fx_hit'); if (im) s.fx.push({ kind: 'img', im, x: cx, y: y + h / 2, life: 260 }) }
        // the blow of the weapon itself
        if (c.win && !c.train && JM.full && !c.cast && own) s.fx.push(gvFx(pic, cx, y + h / 2, h * (crit ? 1.7 : 1.35), 480))
        if (!JM.full) { s.fx.push({ kind: 'bloom', x: x + h / 2, y: y + h / 2, r: crit ? 46 : 30, color: crit ? '#fde047' : '#fed7aa', life: 220, max: 220 })
        s.fx.push({ kind: 'ring', x: x + h / 2, y: y + h / 2, r: crit ? 52 : 34, color: crit ? '#fde68a' : '#ffffff', life: 320, max: 320 })
        for (let i = 0; i < (crit ? 22 : 14); i++) { const a = Math.random() * Math.PI * 2, v = 0.12 + Math.random() * (crit ? 0.3 : 0.2); s.fx.push({ kind: 'gl', x: x + h / 2, y: y + h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.08, grav: 0.0006, size: 3 + Math.random() * 3, color: crit ? '#fde047' : ['#fde047', '#fb923c', '#ffffff'][i % 3], life: 380 + Math.random() * 220, max: 600, streak: true }) } }
        if (!c.replay && !c.train) sfx(crit ? 'crit' : c.win ? 'hit' : 'hurt')
        // juice: freeze a few frames, shake harder on a crit, white flash on a crit
        s.stopUntil = now + (crit ? 120 : 60) / JM.speed
        kick(s, now, crit ? 7 : c.replay || c.train ? 2 : 4, crit ? 320 : 220)
        if (crit && !JM.full) s.flashUntil = now + 110 // the star of the blow is the flash
      }
      // the finishing blow: a puff of smoke and pixel debris, a thud
      if (c && c.win && !c.train && k > 0.76 && !c.poofDone) {
        c.poofDone = true; s.goneAt = now + 400; s.propped = false
        if (!JM.full) for (let i = 0; i < 16; i++) { // the dust of the blow is still in the air in full motion
          const a = (i / 16) * Math.PI * 2; s.fx.push({ kind: 'puff', x: x + h / 2, y: y + h * 0.65, vx: Math.cos(a) * 0.06, vy: Math.sin(a) * 0.04 - 0.03, r: 4 + Math.random() * 6, life: 520 }) }
        kick(s, now, 3, 200)
        if (!c.replay) sfx('kill')
      }
      if (c && k >= 0.78 && !c.dropDone) {
        c.dropDone = true
        if (c.train) s.fx.push({ kind: 'num', text: 'ซ้อมดี!', x: W - 80, y: GY - 40, life: 1000, color: '#93c5fd' })
        if (c.win && !c.train) Object.keys(c.drops || {}).slice(0, 6).forEach((key, i) => s.fx.push({ kind: 'loot', key, age: -i * 110, life: 1500 + i * 110, x0: mx - 6 + (i - 1) * 6, y0: my, gx: mx - 24 - i * 13, rare: (tierInfo(key)?.rank || 1) >= 3 }))
        if (c.win) Object.entries(c.drops || {}).forEach(([key, v], i) => s.fx.push({ kind: 'num', text: `+${itemName(key)}${v > 1 ? ` ×${v}` : ''}`, x: W - 80, y: GY - 40 - i * 14, life: 1300, color: tierInfo(key).light }))
        else s.fx.push({ kind: 'num', text: 'DEFEATED…', x: 120, y: GY - 70, life: 900, color: '#fca5a5' })
      }
    }

    // the monster's health and the beat ring: tap when the ring meets the circle
    if (c && c.hp != null && mon0 && s.monId !== null && k < 0.8) {
      const goal = c.hitDone ? (c.win ? 0 : Math.max(0.22, c.hp - 0.05)) : c.hp; c.hpv = (c.hpv ?? 1) + (goal - (c.hpv ?? 1)) * Math.min(1, dt / 90)
      const bw = mon0.kind === 'normal' ? 74 : 104, bx = Math.min(W - bw - 8, mx - bw / 2), by = Math.max(56, GY - mh - 14)
      g.fillStyle = '#0f172a'; g.fillRect(bx - 2, by - 2, bw + 4, 10); g.fillStyle = '#450a0a'; g.fillRect(bx, by, bw, 6); g.fillStyle = c.hpv > 0.5 ? '#22c55e' : c.hpv > 0.25 ? '#f59e0b' : '#ef4444'; g.fillRect(bx, by, Math.round(bw * c.hpv), 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(bx, by, Math.round(bw * c.hpv), 2)
      if (P.current.play && !P.current.pad && c.pre > 0 && !(c.ent > 0) && !s.army) {
        const b = beatOf(c), hot = Math.abs(b) < 0.17, r = 22 + Math.max(0, -b) * 52
        g.save(); g.globalAlpha = 0.85; g.lineWidth = hot ? 4 : 2; g.strokeStyle = c.beatHit === beatNo(c) ? '#86efac' : hot ? '#fde047' : '#ffffff'; g.beginPath(); g.arc(mx, my, 22, 0, 7); g.stroke()
        if (b < 0.17 && c.beatHit !== beatNo(c)) { g.globalAlpha = 0.9; g.lineWidth = 3; g.beginPath(); g.arc(mx, my, r, 0, 7); g.stroke() } g.restore()
      }
    }
    if (bgId === 'swamp') wade(g, now, [...Object.values(pos).map((q) => q.x), ...(mon0 && s.monId !== null ? [mx] : [])], GY, W)
    drawFront(g, bgId, cam - (JM.full ? (s.road || 0) / 2.4 : 0), { W, base: H + 7, still })
    // night: a soft moonlight tint over the fighters so they sit in the scene
    if (tod.id === 'night') { g.fillStyle = 'rgba(30,41,90,.16)'; g.fillRect(0, 0, W, H) } else if (tod.id === 'evening') { g.fillStyle = 'rgba(251,146,60,.07)'; g.fillRect(0, 0, W, H) }
    if (P.current.nm && mon0) { const L = NM_LAWS[nmLaw(P.current.nm, P.current.mapId)], im = L && still(`gv/${L.fx}`), n = im ? Math.max(1, Math.round(im.width / im.height)) : 0; if (n) { const z = 74, f0 = Math.floor(now / 95) % (n + 5); if (f0 < n) { g.globalAlpha = 0.75; g.drawImage(im, f0 * im.height, 0, im.height, im.height, mx - z / 2, GY - z + 6, z, z); g.globalAlpha = 1 } } } // the law of the star plays round the monster
    if (P.current.nm) { const v = g.createRadialGradient(W / 2, GY - 50, 60, W / 2, GY - 50, W * 0.62); v.addColorStop(0, 'rgba(88,28,135,.10)'); v.addColorStop(1, `rgba(46,8,84,${0.55 + 0.06 * P.current.nm})`); g.fillStyle = v; g.fillRect(0, 0, W, H) }
    drawAmbient(g, bgId, 'front', now, tod.id)
    if (JM.full && live) shower(g, s, bgId, now)
    if (JM.full) skyFx(g, bgId, dt, W, H, bgId === 'meadow' || bgId === 'forest' ? 0.35 : 0.7); const hero = party.find((p) => p.id === 'knight'); expBar(g, s, hero, now, dt)
    // effects
    if (s.army) armyDark(g, s)
    const held = now < (s.stopUntil || 0) // the picture of the blow stands still with the fighters
    s.fx = s.fx.filter((p) => (held && p.kind === 'px' ? p.life : p.life -= dt) > 0)
    for (const p of s.fx) {
      if (p.kind === 'px') { if (!p.under) drawPx(g, p); continue }
      if (p.kind === 'img') { const a = p.life / 260; g.globalAlpha = a; g.drawImage(p.im, Math.round(p.x - 22 - (1 - a) * 6), Math.round(p.y - 22 - (1 - a) * 6), 44 + (1 - a) * 12, 44 + (1 - a) * 12); g.globalAlpha = 1 }
      else if (p.kind === 'loot') {
        // the drop pops out of the monster, bounces on the ground, then flies in an arc to the hero
        p.age += dt; if (p.age < 0) continue
        const T1 = 520, T2 = 1300, to = s.heroAt || { x: 160, y: GY - 30 }
        let x, y, sz = 20
        if (p.age < T1) { const a = p.age / T1; x = p.x0 + (p.gx - p.x0) * a; y = p.y0 + (GY - 8 - p.y0) * a - Math.sin(a * Math.PI) * 34 - (a > 0.8 ? Math.sin((a - 0.8) / 0.2 * Math.PI) * 6 : 0) }
        else { const a = Math.min(1, (p.age - T1) / (T2 - T1)), e = a * a * (3 - 2 * a); x = p.gx + (to.x - p.gx) * e; y = GY - 8 + (to.y - GY + 8) * e - Math.sin(e * Math.PI) * 40; sz = 20 - e * 8 }
        if (p.age > T2) { if (!p.got) { p.got = 1; if (!c?.replay) sfx(p.rare ? 'magic' : 'pickup'); for (let i = 0; i < 5; i++) s.fx.push({ kind: 'spark', x: to.x, y: to.y, vx: (Math.random() - 0.5) * 0.2, vy: -Math.random() * 0.2, life: 300 }) } continue }
        if (p.rare) { g.globalAlpha = 0.35 + 0.25 * Math.sin(now / 80); g.fillStyle = '#fde047'; g.beginPath(); g.arc(x, y, sz * 0.8, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1 }
        if (!drawPxIcon(g, itemIcon(p.key), x - sz / 2, y - sz / 2, sz) && p.key.startsWith('t:')) { const im = still(`mon_${p.key.slice(2)}`); if (im) g.drawImage(im, Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz) }
      }
      else if (p.kind === 'gv') { if (p.life <= p.max) strip(g, p.name, 1 - p.life / p.max, p.x, p.y, p.z) } else if (p.kind === 'die') drawDie(g, p); else if (p.kind === 'gem') drawGem(g, p, dt, { x: BAR.x + 32 + (BAR.w - 34) * (s.xp || 0), y: BAR.y }, GY, () => { s.xpPop = 120; if (!c?.replay) sfx('point') })
      else if (p.kind === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 0.012; g.globalAlpha = Math.max(0, p.life / 520) * 0.8; g.fillStyle = '#e2e8f0'; g.fillRect(Math.round(p.x - p.r), Math.round(p.y - p.r), Math.round(p.r * 2), Math.round(p.r * 2)); g.globalAlpha = 1 }
      else if (p.kind === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, p.life / 250); g.drawImage(glowDot('#fde047'), p.x - 5, p.y - 5, 10, 10); g.restore() }
      else if (p.kind === 'gl') {
        const ox = p.x, oy = p.y; p.vy += (p.grav || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt
        const a = Math.max(0, p.life / p.max); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a
        if (p.streak) { g.strokeStyle = p.color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ox - p.vx * 30, oy - p.vy * 30); g.lineTo(p.x, p.y); g.stroke() }
        g.drawImage(glowDot(p.color), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); g.restore()
      }
      else if (p.kind === 'bloom') { const a = p.life / p.max; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; const r = p.r * (1.4 - a * 0.4); g.drawImage(glowDot(p.color), p.x - r, p.y - r, r * 2, r * 2); g.restore() }
      else if (p.kind === 'ring') { const a = p.life / p.max, e = 1 - a * a; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.strokeStyle = p.color; g.lineWidth = 1 + 3 * a; g.beginPath(); g.ellipse(p.x, p.y, Math.max(0.1, p.r * e), Math.max(0.1, p.r * e * 0.8), 0, 0, 7); g.stroke(); g.restore() }
      else if (p.kind === 'pix') { p.vy += 0.0009 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6 } g.globalAlpha = Math.min(1, p.life / 300); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz); g.globalAlpha = 1 }
      else { p.y -= dt * 0.025; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#0f172a'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); g.textAlign = 'left' }
    }
    { const u = levelUp(s, now); if (u != null) { const q = pos.knight || { x: 180, top: 100 }; maidenOver(g, u, q.x, GY, GY - q.top, !JM.full); const z = 1 + Math.max(0, 1 - u * 6) * 1.2; g.save(); g.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1; g.translate(q.x - 86, 92); g.scale(z, z); g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#0b1220'; g.strokeText('LEVEL UP!', 0, 0); g.fillStyle = '#fde047'; g.fillText('LEVEL UP!', 0, 0); g.restore(); if (!s.lvSaid) { s.lvSaid = true; sfx('levelup') } } else s.lvSaid = false }
    if (c && hold && JM.full) { const sp = c.sp && now - c.sp.t < 1700 ? special(s, c, now, MON_BY_ID[c.mon], () => {}, true, () => {}) : null; if (sp) drawSpecial(g, sp, now, mid); duoName(g, c, now) }
    signpost(g, s, bgId, now); meHud(g, s); if (led && c && hold) foeSign(g, c, now, mid, s.me)
    if (s.army) armyRush(g, s, now, P.current.power || 50, party)
    drawDmg(g, s.dmg, dt)
    if (JM.full && casting) cutIn(g, k0 / CP, members.find((p) => p.id === c.who), skillOf(c.cast).name, now) // the caster's face crosses the screen
    if (JM.full && big && (c.hp != null ? c.ent > 0 : c.t < 1100)) entrance(g, c.hp != null ? 1 - c.ent / 1100 : c.t / 1100, big, now, c, s)
    if (s.me?.on && s.me.combo > 1) { const m = s.me, z = 1 + Math.max(0, 1 - (now - m.comboAt) / 160) * 0.5; g.save(); g.translate(W / 2 - 30, c?.duo ? 82 : 60); g.scale(z, z); g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#0f172a'; g.strokeText(`${m.combo} COMBO`, 0, 0); g.fillStyle = m.combo > 19 ? '#fb923c' : '#fde047'; g.fillText(`${m.combo} COMBO`, 0, 0); g.restore() }
    if (c && s.tapped && now - (s.comboAt || 0) < 900 && s.combo > 1) { const z = 1 + Math.max(0, 1 - (now - s.comboAt) / 160) * 0.4; g.save(); g.translate(W / 2 + 34, 58); g.scale(z, z); g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#0f172a'; g.strokeText(`${s.combo} คอมโบ`, 0, 0); g.fillStyle = s.combo > 14 ? '#fb923c' : '#fde047'; g.fillText(`${s.combo} คอมโบ`, 0, 0); g.restore() }
    if (s.flashUntil > now && JM.on) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = Math.min(0.55, (s.flashUntil - now) / 110 * 0.55); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
    g.setTransform(1, 0, 0, 1, 0, 0)
    if (c && c.t >= c.dur) { s.cur = null; if (c.win) { s.monId = null; s.spawn = 0 } } // the beaten monster is gone; the next one walks in when its fight starts
  }

  const map = MAP_BY_ID[mapId]
  return (
    <div className="relative">
      <canvas ref={cv} width={W} height={H} className="w-full block" style={{ imageRendering: 'pixelated', aspectRatio: `${W} / ${H}` }} aria-label={map?.name} title={play ? 'แตะฉากเพื่อฟันไปด้วยกัน' : undefined} onPointerDown={play ? strike : undefined} data-testid="farm-scene" />
{play && <button type="button" className="arm" data-full={full >= 100 ? 1 : 0} disabled={full < 100} onClick={call} data-testid="army-call" aria-label={full >= 100 ? 'เรียกกองทัพ' : `เกจเรียกกองทัพ ${Math.round(full)} จาก 100`}><i style={{ width: `${full}%` }} /><span>{full >= 100 ? (shadows.length ? 'เรียกกองทัพเงา!' : 'บุกพร้อมกัน!') : 'ฟันหรือแก้ทางให้โดน เติมเกจกองทัพ'}</span></button>}
    </div>
  )
}
