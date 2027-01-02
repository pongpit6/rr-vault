/** A travelling companion only moves pictures. The fight receipt already owns every drop.
 * Plants are different: only the existing gather action may make a piece for the walk. */
import { PET_PERK } from '../party'
import { petTier } from '../drill'
import { walkable, findPath } from './grid'

export const FETCH = [
  { speed: 224, load: 1, reach: 64 }, { speed: 272, load: 2, reach: 88 },
  { speed: 320, load: 3, reach: 112 }, { speed: 368, load: 4, reach: 136 },
]
export function companion(id, farm) {
  if (!Object.hasOwn(PET_PERK, id)) return null
  const tier = petTier(farm, id)
  return { id, tier, ...(FETCH[tier] || FETCH[0]) }
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
// Do not gather through a closed gate or from the other bank of a river.
function clear(S, a, b, stop = 0) {
  const d = distance(a, b), n = Math.ceil((d - stop) / 6)
  if (n <= 0) return true
  const scale = (d - stop) / (d * n)
  for (let i = 1; i <= n; i++) if (!walkable(S.m, a.x + (b.x - a.x) * i * scale, a.y + (b.y - a.y) * i * scale, S.shut)) return false
  return true
}
export const send = (p, from, bag = false) => {
  p.grip = p.st === 'carry' ? from.d : 0
  p.st = 'fly'; p.fx = from.x; p.fy = from.y; p.t = 0; p.bag = bag
}
export class Fetcher {
  constructor(profile, enabled) {
    Object.assign(this, profile)
    this.enabled = enabled; this.cargo = []; this.reset()
  }
  reset() {
    this.phase = 'follow'; this.target = null; this.path = null; this.wait = 0; this.scan = 0
    this.x = null; this.d = 1; this.leg = 0; this.moving = false; this.cargo.length = 0
  }
  // A change in the menu can happen mid-return. Finish the pieces already in hand.
  release() {
    for (const p of this.cargo) send(p, this, true)
    this.reset()
  }
  follow(dt, S, full) {
    const a = S.me, trail = S.trail?.[10]
    const dx = trail ? a.x - trail[0] : 0, dy = trail ? a.y - trail[1] : 0, lag = Math.hypot(dx, dy)
    const moving = a.v > 12 && lag > 10 && lag < 120
    // Stay beside the trail, including on vertical roads where the whole party walks in one column.
    const side = dx < 0 ? -36 : 36
    const ox = moving ? -dy * side / lag : -a.d * (S.mates.length ? 48 : 38)
    // The last rows at the south edge sit under the forest canopy and the exit sign.
    const oy = moving ? dx * side / lag : S.mates.length ? (a.y > S.m.py - 112 ? -46 : 42) : 7
    const tx = moving ? trail[0] : a.x, ty = moving ? trail[1] : a.y
    // Check the whole offset, not just the far bank of a stream.
    const base = { x: tx, y: ty }, dest = { x: tx + ox, y: ty + oy }
    const free = () => clear(S, base, dest) && (moving || !S.ents.some((e) =>
      e.warp && Math.abs(dest.x - e.x) < 48 && dest.y > e.y - 78 && dest.y < e.y + 28))
    if (!free()) {
      dest.x = tx - ox; dest.y = ty - oy
      if (!free()) { dest.x = tx; dest.y = ty }
    }
    if (this.x == null || !full || distance(this, dest) > 200) {
      this.x = dest.x; this.y = dest.y; this.d = a.d; this.moving = false; this.path = null
    } else {
      const arrived = this.approach(dt, S, dest, 2, Math.max(this.speed, a.v + 32))
      if (arrived === null) { this.x = tx; this.y = ty; this.moving = false }
      if (arrived) this.d = a.d
    }
  }
  // Reuse a detour until the destination comes back into sight. The hero can keep moving.
  approach(dt, S, goal, stop, speed) {
    const reach = goal.gather != null ? stop : 0
    if (clear(S, this, goal, reach)) {
      this.path = null
      return this.move(dt, goal.x, goal.y, stop, speed)
    }
    if (!this.path?.length) {
      this.path = findPath(S.m, [this.x, this.y], [goal.x, goal.y], S.shut)
      // A changed gate or a teleport can strand the pet on the old side.
      if (!this.path?.length) return null
    }
    const [x, y] = this.path[0], x0 = this.x, y0 = this.y
    if (this.move(dt, x, y, 0, speed)) this.path.shift()
    if (!walkable(S.m, this.x, this.y, S.shut)) {
      this.x = x0; this.y = y0; this.path = null
      return null
    }
    return false
  }
  move(dt, x, y, stop, speed = this.speed) {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), step = Math.min(d - stop, dt * speed)
    this.moving = step > 0
    if (this.moving) {
      if (Math.abs(dx) > 1) this.d = dx > 0 ? 1 : -1
      this.x += dx * step / d; this.y += dy * step / d; this.leg += step
    }
    return d <= stop + dt * speed
  }
  next(S, list) {
    let target = null, best = Infinity, common = false, pending = false
    for (const p of list) {
      if (p.st !== 'lie' && p.st !== 'air') continue
      pending = true
      if (!p.rare && !common) { target = null; best = Infinity; common = true }
      if (common && p.rare) continue
      const d = distance(this, p)
      if (d < best) { target = p; best = d }
    }
    // Later pieces may land closer than the first. Wait for the nearest one to settle.
    if (pending) return target?.st === 'lie' && target.t >= 0.12 ? target : null
    if (this.cargo.length || this.scan > 0) return null
    this.scan = 0.16
    for (const e of S.ents) if (e.gather != null && e.act) {
      const d = distance(S.me, e)
      if (d <= this.reach && d < best && clear(S, S.me, e, 10)) { target = e; best = d }
    }
    return target
  }
  step(dt, S, list, full) {
    this.scan -= dt; this.wait -= dt
    if (!this.enabled) { this.follow(dt, S, full); return }
    if (this.x == null || !full) this.follow(dt, S, full)
    if (!full && this.cargo.length) this.phase = 'give'
    if (this.phase === 'take') {
      if (this.wait > 0) return
      this.phase = this.cargo.length >= this.load || this.cargo.at(-1).rare ? 'back' : 'follow'
    }
    if (this.phase === 'back') {
      const arrived = this.approach(dt, S, S.me, 32, this.speed + S.me.v * 0.75)
      if (arrived === false) return
      if (arrived === null) this.follow(dt, S, false)
      this.phase = 'give'; this.moving = false
    }
    if (this.phase === 'give') {
      if (this.wait > 0) return
      send(this.cargo.shift(), this, true); this.wait = 0.16
      if (!this.cargo.length) this.phase = 'follow'
      return
    }
    if (this.phase === 'follow') {
      const p = this.wait <= 0 && this.next(S, list)
      if (!p) {
        if (this.cargo.length) this.phase = 'back'
        else if (full) this.follow(dt, S, full)
        return
      }
      this.target = p; this.phase = 'run'
      this.path = null
    }
    const p = this.target, plant = p.gather != null
    // The hero gets first pick, even on the frame the pet reaches it.
    if (plant ? !S.ents.includes(p) || distance(S.me, p) > this.reach || !clear(S, S.me, p, 10) : p.st !== 'lie') {
      this.target = null; this.phase = 'follow'; this.path = null; return
    }
    if (full) {
      const arrived = this.approach(dt, S, p, 10)
      if (arrived === false) return
      if (arrived === null) {
        if (!plant) send(p, p, true)
        this.target = null; this.phase = 'follow'; this.follow(dt, S, false)
        return
      }
      if (Math.abs(p.x - this.x) > 1) this.d = p.x > this.x ? 1 : -1
    }
    this.target = null; this.moving = false
    const piece = plant ? S.cb.onGather?.(p) : p
    if (!piece) { this.phase = 'follow'; return }
    if (plant) list.push(piece)
    if (!full) { send(piece, this, true); this.phase = 'follow'; this.wait = 0.36; return }
    piece.st = 'carry'; this.cargo.push(piece); this.phase = 'take'; this.wait = piece.rare ? 0.42 : 0.16
  }
}
