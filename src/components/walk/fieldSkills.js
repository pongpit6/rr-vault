import { walkable } from '../../lib/walk/grid'
import { climate } from '../../lib/walk/expedition'
import { motionOn } from '../../lib/juice'
import { sfx } from '../../lib/sfx'

// A flick is committed only on release, so a pinch never fires a dash.
export function dash(s, dx, dy) {
  if (!s.m || s.fight || s.paused || s.rod || s.out || s.t < s.nextDash) return false
  const a = s.me,
    l = Math.hypot(dx, dy)
  if (!l) return false
  let steps = 0
  const x = a.x,
    y = a.y
  for (let i = 1; i <= 16; i++) {
    const X = x + (dx / l) * i * 4,
      Y = y + (dy / l) * i * 4
    if (!walkable(s.m, X, Y, s.shut)) break
    a.x = X
    a.y = Y
    steps = i
  }
  if (!steps) return false
  a.path = null
  a.go = null
  a.v = 0
  a.hold = null
  s.dashFrom = { x, y, at: s.t }
  s.nextDash = s.t + 2.4
  s.safe = Math.max(s.safe, 0.24)
  sfx('dash')
  return true
}
const packType = (id) => {
  if (/boar|golem|mammoth|armor|bull|rhino|camel|scorp|kobold|mole|jackal|salamander/.test(id)) return 'rush'
  if (/wolf|hound|bee|bat|crow|cat|imp|fox|raccoon|duck/.test(id)) return 'flank'
  if (/mushroom|spider|toad|slime|hag|mummy|sprout|snowman/.test(id)) return 'spore'
  if (/snake|cobra|ghost|wraith|worm|croc|mimic/.test(id)) return 'ambush'
  if (/rabbit|penguin|frog|ladybug|owl/.test(id)) return 'shy'
  return 'guard'
}
export function observe(s) {
  if (s.m.id !== s.skyMap || !(s.skyNext > s.t)) {
    s.skyMap = s.m.id
    s.skyNext = s.t + 1
    s.air = climate(s.m, Date.now(), s.sand)
  }
  if (!s.m.land) return
  const pet = s.loot?.pet?.enabled
  const e = s.ents.find((o) => o.route === 'find' && Math.hypot(o.x - s.me.x, o.y - s.me.y) < (pet ? 190 : 105))
  if (e && s.sniff !== e.key && (pet || s.mates.includes('healer'))) {
    s.sniff = e.key
    s.word(e.x, e.y - 35, pet ? 'เจอของลับ!' : 'ลูน่า · ลองดูตรงนี้', '#9ff9c9')
  }
}
// Only regular roaming packs have field techniques. Respect bait, sleep and safe arrival.
export function fieldAI(s, p, dt, far) {
  if (p.kind !== 'pack' || p.quarry || p.lure || p.sleeps) return
  const a = s.me,
    t = s.t
  p.style ??= packType(p.mons[0])
  if (p.stun > t) {
    p.vx = p.vy = 0
    p.seen = false
    return
  }
  if (p.rush) {
    const r = p.rush
    p.vx = p.vy = 0
    if (t < r.start) return
    if (t > r.start + 0.46) {
      p.rush = null
      p.calm = 0.8
      return
    }
    for (let i = 0; i < 4; i++) {
      const x = p.px + r.dx * dt * 70,
        y = p.py + r.dy * dt * 70
      if (!walkable(s.m, x, y, s.shut) || Math.hypot(x - p.hx, y - p.hy) > 248) {
        p.stun = t + 2.2
        p.calm = 2.2
        p.rush = null
        s.word(p.px, p.py - 50, 'มึน!', '#ffe580')
        break
      }
      p.px = x
      p.py = y
    }
    return
  }
  if (!p.seen || s.safe > 0) return
  const dx = (a.x - p.px) / (far || 1),
    dy = (a.y - p.py) / (far || 1)
  if (p.style === 'guard' && t - p.saw < 0.7) {
    p.vx = 0
    p.vy = 0
    return
  }
  if (p.style === 'rush' && far > 65 && far < 164 && !(p.next > t)) {
    p.rush = { dx, dy, start: t + 0.85 }
    p.next = t + 5
    p.vx = p.vy = 0
  } else if (p.style === 'flank' && far > 62 && p.t <= 0) {
    const side = p.hx > p.px ? 1 : -1
    p.vx -= dy * side * 40
    p.vy += dx * side * 40
  } else if (p.style === 'spore' && !(p.next > t)) {
    p.cloud = { x: a.x, y: a.y, at: t }
    p.next = t + 6
  } else if (p.style === 'shy') {
    const hole = s.ents.find((e) => e.route === 'find')
    if (hole && far > 36) {
      const d = Math.hypot(hole.x - p.px, hole.y - p.py) || 1
      p.vx = ((hole.x - p.px) / d) * 90
      p.vy = ((hole.y - p.py) / d) * 90
    }
  }
}
export function fieldTarget(s) {
  if (!s.m.land || s.safe > 0 || s.fight || s.rod || s.paused) return null
  const a = s.me
  let best = null,
    min = 82
  for (const p of s.packs) {
    const d = Math.hypot(a.x - p.px, a.y - p.py)
    if (p.kind !== 'pack' || p.quarry || d >= min) continue
    let clear = true
    for (let i = 1; i < 10; i++)
      if (!walkable(s.m, a.x + ((p.px - a.x) * i) / 10, a.y + ((p.py - a.y) * i) / 10, s.shut)) {
        clear = false
        break
      }
    if (clear) {
      best = p
      min = d
    }
  }
  return best
}
export const ambush = (s, p) => p.stun > s.t || (!p.seen && (s.me.hid || p.sleeps || p.lure || (s.me.x - p.px) * p.d < -10))
export function strike(s, id) {
  const p = fieldTarget(s)
  if (!p || p.id !== id) return false
  const perfect = ambush(s, p)
  s.let()
  s.safe = 99
  s.cb.onTouch(p, 'us', perfect ? 'perfect' : 'strike')
  return true
}
export function hazards(s) {
  const a = s.me
  for (const p of s.packs) {
    const z = p.cloud
    if (!z) continue
    if (s.t - z.at > 3) p.cloud = null
    else if (s.t - z.at > 0.9 && Math.hypot(z.x - a.x, z.y - a.y) < 39 && !(s.safe > 0) && !(s.slow > s.t)) {
      s.slow = s.t + 1.4
      s.word(a.x, a.y - 52, 'สปอร์ · เดินช้า', '#f0abfc')
    }
  }
}
export function paintField(g, s) {
  const a = s.me,
    t = s.t
  g.save()
  const line = (x, y, X, Y, c, w) => {
    g.beginPath()
    g.strokeStyle = c
    g.lineWidth = w
    g.moveTo(x, y)
    g.lineTo(X, Y)
    g.stroke()
  }
  const ring = (x, y, r, c) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = c + '38'
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = c
    g.stroke()
  }
  if (s.dashFrom && t - s.dashFrom.at < 0.18 && motionOn().full)
    line(s.dashFrom.x, s.dashFrom.y - 8, a.x, a.y - 8, '#b9f4f7aa', 9)
  if (t < s.nextDash) {
    g.beginPath()
    g.arc(a.x, a.y, 17, -Math.PI / 2, Math.PI * (1.5 - (s.nextDash - t) / 1.2))
    g.strokeStyle = '#98faff'
    g.lineWidth = 2
    g.stroke()
  }
  if (a.hid || s.sneak) ring(a.x, a.y, 13, a.hid ? '#87fca5' : '#d5e5fe')
  for (const p of s.packs) {
    if (p.cloud) ring(p.cloud.x, p.cloud.y, 39, t - p.cloud.at < 0.9 ? '#fde68a' : '#e879f9')
    if (p.stun > t) ring(p.px, p.py, 21, '#fde047')
    if (p.rush) {
      const x = p.px + p.rush.dx * 124,
        y = p.py + p.rush.dy * 124
      line(p.px, p.py, x, y, '#ff655967', 26)
      line(p.px, p.py, x, y, '#ffcc88', 2)
    }
    if (
      (p.style === 'ambush' || (s.loot.pet?.enabled && !p.seen && !p.sleeps)) &&
      Math.hypot(p.px - a.x, p.py - a.y) < (s.mates.includes('ranger') ? 158 : 94)
    )
      ring(p.px, p.py, 22, '#ffad61')
  }

  const clue = s.ents.find((e) => e.route === 'task') || s.ents.find((e) => e.route === 'find')
  if (clue && (s.air?.trace || s.hunt >= 3 || s.survey || s.loot.pet?.enabled || s.mates.includes('ranger'))) {
    const dx = clue.x - a.x,
      dy = clue.y - a.y,
      d = Math.hypot(dx, dy)
    if (d > 44 && d < (s.hunt >= 3 || s.air?.trace || s.survey ? Infinity : s.loot.pet?.enabled ? 240 : 155)) {
      g.fillStyle = '#ffe582'
      for (let i = 1; i <= 3; i++)
        g.fillRect(Math.round(a.x + (dx / d) * (22 + i * 11)), Math.round(a.y + (dy / d) * (22 + i * 11)), 4, 4)
    }
  }
  g.restore()
}
