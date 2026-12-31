/**
 * What a won fight, a chest or a plant leaves on the ground (owner 30 Dec 2026: "ให้ไอเทมตกพื้นและเราเดินไปเก็บเอง … เดินชนมันก็เด้งเข้ากระเป๋า").
 * Only the show: everything was paid into the bag at the moment of the win (lib/walk/field.js), so a closed page loses nothing. A piece: { k: 'item' | 'thing' | 'card' | 'eq', id, n, rare }.
 */
import { still } from '../BattleScene'
import { drawPxIcon, hasPx } from '../px'
import { itemIcon } from '../../lib/farm'
import { CRAFTS } from '../../lib/walk/craft'
import { walkable, findPath } from '../../lib/walk/grid'
import { sfx } from '../../lib/sfx'
import { rowOf } from '../land/art'
export const REACH = 40
const SIZE = 25
export function drawPiece(g, p, x, y, z) {
  if (p.k === 'thing') { const c = CRAFTS[p.id]; if (!c) return drawPxIcon(g, 'rl_flask', x, y, z); const two = c.e2 != null, im = still(two ? 'walk_items2' : 'walk_items'), cols = two ? 4 : 5, rows = two ? 3 : 4, i = two ? c.e2 : c.e; if (im) g.drawImage(im, (i % cols) * im.width / cols, Math.floor(i / cols) * im.height / rows, im.width / cols, im.height / rows, x, y, z, z); return }
  if (p.k === 'seed') { const im = still('land_crops'); if (im) g.drawImage(im, 163, rowOf(p.id) * 44 + 5, 34, 34, x, y, z, z); return }
  const key = p.k === 'card' ? (p.glow ? 'em_cardglow' : 'em_card') : p.k === 'eq' ? 'it_hammer' : itemIcon(p.id); if (hasPx(key)) drawPxIcon(g, key, x, y, z); else { const im = still(p.id?.startsWith?.('t:') ? `mon_${p.id.slice(2)}` : 'em_card'); if (im) g.drawImage(im, 0, 0, Math.min(im.width, im.height), im.height, x, y, z, z) }
}
export class Loot {
  constructor() { this.l = [] }
  /** up to three pieces for many of one kind, each lands on ground one can walk to */
  spill(S, list, x, y, wide = 1) {
    const good = (X, Y) => walkable(S.m, X, Y, S.shut) && Math.hypot(X - S.me.x, (Y - S.me.y) * 1.1) > REACH + 6 && !!findPath(S.m, [S.me.x, S.me.y], [X, Y], S.shut)
    let i = 0; for (const it of list) { const parts = it.k === 'item' ? Math.min(3, it.n) : 1; for (let q = 0; q < parts; q++) {
      const n = Math.floor(it.n / parts) + (q < it.n % parts ? 1 : 0); let at = null
      for (let t = 0; t < 12 && !at; t++) { const an = i * 2.4 + t * 1.7, d = (16 + (i % 5) * 9 + t * 3) * wide, X = x + Math.cos(an) * d, Y = y + Math.sin(an) * d * 0.72; if (good(X, Y)) at = [X, Y] }
      // no room where it stood: rings around him, always out of reach of his hand and where he can walk to
      for (let d = REACH + 12; d <= 200 && !at; d += 14) for (let a = 0; a < 12 && !at; a++) { const an = i * 0.7 + a * 0.5236, X = S.me.x + Math.cos(an) * d, Y = S.me.y + Math.sin(an) * d * 0.9; if (good(X, Y)) at = [X, Y] }
      at ??= [S.me.x, S.me.y]; this.l.push({ ...it, n, x0: x, y0: y - 18, x: at[0], y: at[1], t: -i * 0.055, st: 'air', up: 34 + (it.rare ? 26 : 0) + (i % 3) * 7, s: Math.random() * 9 }); i++
    } }
  }
  /** straight into the bag: a plant he picked */
  toss(S, it, x, y) { this.l.push({ ...it, x, y, fx: x, fy: y, t: 0, st: 'fly', up: 0, s: 0 }) }
  step(dt, S, pick) {
    for (const p of this.l) {
      p.t += dt; if (p.st === 'air') { if (p.t > 0 && !p.out) { p.out = 1; sfx(p.rare ? 'drop_rare' : 'drop') } if (p.t > 0.62) { p.st = 'lie'; p.t = 0; if (p.rare) S.chips(p.x, p.y - 4, 8, ['#fde047', '#fff7ad', '#f0abfc'], 60) } }
      else if (p.st === 'lie') { if (!S.fight && p.t > 0.12 && (Math.hypot(p.x - S.me.x, (p.y - S.me.y) * 1.1) < REACH || (S.me.v > 14 && S.mates.some((id) => { const q = S.ms?.[id]; return q && Math.hypot(p.x - q.x, p.y - q.y) < 20 })))) { p.st = 'fly'; p.t = 0; p.fx = p.x; p.fy = p.y } }
      else if (p.t > 0.3) { p.st = 'off'; pick(p) }
    }
    if (this.l.length) this.l = this.l.filter((p) => p.st !== 'off')
  }
  /** over the colour of the hour, so a small thing in the evening grass is still seen */
  draw(g, S) {
    for (const p of [...this.l].sort((a, b) => a.y - b.y)) { if (p.t < 0) continue
      let x = p.x, y = p.y, h = 0, z = SIZE; const t = S.t
      if (p.st === 'air') { const u = Math.min(1, p.t / 0.46); x = p.x0 + (p.x - p.x0) * u; y = p.y0 + 18 + (p.y - p.y0 - 18) * u; h = Math.sin(u * Math.PI) * p.up + (1 - u) * 18; if (p.t > 0.46) h = Math.sin((p.t - 0.46) / 0.16 * Math.PI) * 7 } else if (p.st === 'fly') { const u = p.t / 0.3, e = u * u; x = p.fx + (S.me.x - p.fx) * e; y = p.fy + (S.me.y - p.fy) * e; h = Math.sin(u * Math.PI) * 26 + e * 26; z = SIZE * (1 - e * 0.45) } else h = p.rare ? Math.abs(Math.sin(t * 3.4 + p.s)) * 8 : Math.max(0, Math.sin(t * 2 + p.s)) * 2
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), 8 - Math.min(4, h * 0.1), 3, 0, 0, 7); g.fill(); drawPiece(g, p, Math.round(x - z / 2), Math.round(y - h - z + 2), Math.round(z))
      if (p.st === 'lie' && Math.sin(t * 2.6 + p.s * 3) > 0.86) { g.fillStyle = '#fff'; const X = Math.round(x + 5), Y = Math.round(y - h - 15); g.fillRect(X, Y - 2, 1, 5); g.fillRect(X - 2, Y, 5, 1) }
    }
  }
  /** he leaves: what still lies there comes along */
  rest() { const l = this.l; this.l = []; return l }
}
