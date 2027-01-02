/**
 * What a won fight, a chest or a plant leaves on the ground (owner 30 Dec 2026: "ให้ไอเทมตกพื้นและเราเดินไปเก็บเอง … เดินชนมันก็เด้งเข้ากระเป๋า").
 * Only the show: everything was paid into the bag at the moment of the win (lib/walk/field.js), so a closed page loses nothing. A piece: { k: 'item' | 'thing' | 'card' | 'eq', id, n, rare }.
 */
import { still, frame, petSprite } from '../BattleScene'
import { motionOn } from '../../lib/juice'
import { Fetcher, send } from '../../lib/walk/pet'
import { drawPxIcon, hasPx } from '../px'
import { itemIcon } from '../../lib/farm'
import { tierInfo, TIERS } from '../../lib/rarity'
import { CRAFTS } from '../../lib/walk/craft'
import { walkable, findPath } from '../../lib/walk/grid'
import { sfx } from '../../lib/sfx'
import { rowOf } from '../land/art'
export const REACH = 40
export const bagDrop = (id, n) => ({ k: 'item', id, n, rare: tierInfo(id).rank >= TIERS.rare.rank })
// Equipment uses its own zero-based scale, starting with Common, Rare, Epic.
export const gearDrop = (id) => ({ k: 'eq', id, n: 1, rare: id.r > 0 })
// Several pieces of the same drop share one place in the queue, even behind other deliveries.
export function queuePickup(lines, line) {
  const old = lines.find((x) => x.key === line.key)
  if (!old) return [...lines, line]
  return lines.map((x) => x === old ? { ...line, n: x.n + line.n } : x)
}
const SIZE = 25, GRIP = 17
const flies = (id) => id === 'pet_owl' || id === 'pet_drake' || id === 'pet_phoenix'
export function drawPiece(g, p, x, y, z) {
  if (p.k === 'thing') { const c = CRAFTS[p.id]; if (!c) return drawPxIcon(g, 'rl_flask', x, y, z); const two = c.e2 != null, im = still(two ? 'walk_items2' : 'walk_items'), cols = two ? 4 : 5, rows = two ? 3 : 4, i = two ? c.e2 : c.e; if (im) g.drawImage(im, (i % cols) * im.width / cols, Math.floor(i / cols) * im.height / rows, im.width / cols, im.height / rows, x, y, z, z); return }
  if (p.k === 'seed') { const im = still('land_crops'); if (im) g.drawImage(im, 163, rowOf(p.id) * 44 + 5, 34, 34, x, y, z, z); return }
  const key = p.k === 'card' ? (p.glow ? 'em_cardglow' : 'em_card') : p.k === 'eq' ? 'it_hammer' : itemIcon(p.id); if (hasPx(key)) drawPxIcon(g, key, x, y, z); else { const im = still(p.id?.startsWith?.('t:') ? `mon_${p.id.slice(2)}` : 'em_card'); if (im) g.drawImage(im, 0, 0, Math.min(im.width, im.height), im.height, x, y, z, z) }
}
export class Loot {
  constructor() { this.l = []; this.pet = null; this.collecting = false }
  // Block a full-screen celebration only for the active pickup. Manual drops can wait on the road.
  activity(S) {
    const active = this.l.length > 0 && (!!this.pet?.enabled || this.l.some((p) => p.st === 'fly'))
    if (active === this.collecting) return
    this.collecting = active
    S.cb?.onCollect?.(active)
  }
  setPet(profile, enabled) {
    this.pet?.release()
    this.pet = profile ? new Fetcher(profile, enabled) : null
  }
  /** The pet has no hit box. Lower its draw order only where its picture would hide a walker. */
  companion(L, g, S) {
    const p = this.pet
    if (!p || p.x == null || S.rod) return
    let depth = p.y
    const behind = (o, width = 46, foot = 0) => {
      if (o && Math.abs(o.x - p.x) < width && Math.abs(o.y - p.y) < 54) depth = Math.min(depth, o.y - foot - 1)
    }
    behind(S.me)
    for (const id of S.mates) behind(S.ms?.[id])
    for (const pack of S.packs) for (const o of pack.mobs) behind(o, pack.kind === 'boss' ? 88 : 62)
    for (const e of S.ents) if (e.act || e.warp) behind(e, e.warp ? 64 : 48, e.warp ? 9 : 0)
    for (const q of S.folk) behind(q)
    L.push([depth, () => this.drawPet(g, S, p)])
  }
  drawPet(g, S, p) {
    const full = motionOn().full, fly = flies(p.id)
    const run = full && p.moving, take = p.phase === 'take', prize = take && p.cargo.at(-1)?.rare
    const name = petSprite(p.id), im = frame(name + '_run', run ? Math.floor(p.leg / 8) : full && fly ? Math.floor(S.t * 6) : 0) || still(name)
    if (!im) return
    const beat = full ? Math.abs(Math.sin(p.leg / 15)) : 0, hop = prize && full ? Math.sin(Math.PI * p.wait / 0.42) * 9 : 0
    const lift = hop + (fly ? (take ? 0 : 6) : run ? beat * (p.id === 'pet_bunny' ? 6 : 2) : 0)
    const size = name === p.id ? 52 : 44
    S.shadow(g, p.x, p.y, 10)
    g.save(); g.translate(Math.round(p.x), Math.round(p.y - lift + (take && !prize ? 3 : 0)))
    g.scale(p.d, 1); g.drawImage(im, -size / 2, 2 - size, size, size); g.restore()
    // The foremost piece sits in the mouth or under the feet, the rest ride behind it.
    for (let i = p.cargo.length - 1; i >= 0; i--) {
      const z = i ? 14 : 21, x = p.x + p.d * (i ? -6 - i * 4 : fly ? 3 : GRIP)
      // Show the newly taken piece in front, then hand them over in pickup order.
      const piece = take ? p.cargo[p.cargo.length - 1 - i] : p.cargo[i]
      drawPiece(g, piece, Math.round(x - z / 2), Math.round(p.y - lift - (i ? 23 + i * 5 : fly ? 14 : 19)), z)
    }
  }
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
    this.activity(S)
  }
  /** straight into the bag: a plant he picked */
  toss(S, it, x, y) { this.l.push({ ...it, x, y, fx: x, fy: y, t: 0, st: 'fly', up: 0, s: 0 }) }
  step(dt, S, pick, full = motionOn().full) {
    for (const p of this.l) {
      p.t += dt; if (p.st === 'air') { if (p.t > 0 && !p.out) { p.out = 1; sfx(p.rare ? 'drop_rare' : 'drop') } if (p.t > (full ? 0.62 : 0)) { p.st = 'lie'; p.t = 0; if (p.rare && full) S.chips(p.x, p.y - 4, 8, ['#fde047', '#fff7ad', '#f0abfc'], 60) } }
      else if (p.st === 'lie') { if (!S.fight && p.t > 0.12 && (Math.hypot(p.x - S.me.x, (p.y - S.me.y) * 1.1) < REACH || (S.me.v > 14 && S.mates.some((id) => { const q = S.ms?.[id]; return q && Math.hypot(p.x - q.x, p.y - q.y) < 20 })))) send(p, p, !!this.pet?.enabled) }
      else if (p.st === 'fly' && p.t > 0.3) { p.st = 'off'; pick(p) }
    }
    if (this.l.some((p) => p.st === 'off')) this.l = this.l.filter((p) => p.st !== 'off')
    if (this.pet && !S.fight && !S.rod && !S.out) this.pet.step(dt, S, this.l, full)
    this.activity(S)
  }
  /** over the colour of the hour, so a small thing in the evening grass is still seen */
  draw(g, S) {
    if (!this.l.length) return
    const full = motionOn().full
    for (const p of [...this.l].sort((a, b) => a.y - b.y)) { if (p.t < 0 || p.st === 'carry' || (!full && p.st !== 'lie')) continue
      let x = p.x, y = p.y, h = 0, z = SIZE; const t = full ? S.t : 0
      if (p.st === 'air') { const u = Math.min(1, p.t / 0.46); x = p.x0 + (p.x - p.x0) * u; y = p.y0 + 18 + (p.y - p.y0 - 18) * u; h = Math.sin(u * Math.PI) * p.up + (1 - u) * 18; if (p.t > 0.46) h = Math.sin((p.t - 0.46) / 0.16 * Math.PI) * 7 }
      else if (p.st === 'fly') {
        const u = p.t / 0.3, e = u * u
        const dest = p.bag && S.bag && S.toWorld(S.bag.x, S.bag.y)
        const start = p.fx + (p.grip || 0) * (flies(this.pet?.id) ? 3 : GRIP)
        x = start + ((dest ? dest[0] : S.me.x) - start) * e; y = p.fy + ((dest ? dest[1] : S.me.y) - p.fy) * e
        h = Math.sin(u * Math.PI) * 26 + (dest ? 0 : e * 26); z = (p.grip ? 21 : SIZE) * (1 - e * 0.45)
      } else h = p.rare ? Math.abs(Math.sin(t * 3.4 + p.s)) * 8 : Math.max(0, Math.sin(t * 2 + p.s)) * 2
      if (p.st !== 'fly') { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), 8 - Math.min(4, h * 0.1), 3, 0, 0, 7); g.fill() }
      drawPiece(g, p, Math.round(x - z / 2), Math.round(y - h - z + 2), Math.round(z))
      if (p.st === 'lie' && Math.sin(t * 2.6 + p.s * 3) > 0.86) { g.fillStyle = '#fff'; const X = Math.round(x + 5), Y = Math.round(y - h - 15); g.fillRect(X, Y - 2, 1, 5); g.fillRect(X - 2, Y, 5, 1) }
    }
  }
  /** he leaves: what still lies there comes along */
  rest() { this.pet?.reset(); const l = this.l; this.l = []; return l }
}
