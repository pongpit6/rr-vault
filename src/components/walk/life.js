/**
 * What lives and moves on the walked maps besides him and the monsters: light on the water, wind, rays of the hour, clouds, mist, rain, snow, embers, and small creatures that go about
 * their day and flee when he comes near. Looks only (rules: lib/walk; the hour and the weather: lib/walk/sky.js). Everything is drawn in px of the art inside Stage.draw().
 * Creatures are awake only near the picture, so a map full of them costs little. Reduced motion: only the light of the hour stays.
 */
import { still } from '../BattleScene'
import { SHEETS } from '../../lib/spriteSheets'
import { motionOn } from '../../lib/juice'
import { walkable } from '../../lib/walk/grid'
import { HOURS, rainAt, skyAt, snowAt } from '../../lib/walk/sky'
import { sfx } from '../../lib/sfx'
const { document } = globalThis
const TAU = Math.PI * 2, R = Math.random, mod = (a, n) => ((a % n) + n) % n, PH = { morning: 'm', day: 'd', evening: 'e', night: 'n' }, rgb = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`
const rng = (seed) => { let s = seed * 48271 % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

/* ---------- soft shapes made once: clouds and mist in blocks as large as the art ---------- */
const texs = {}
function blot(key, w, h, cut, col, steps) {
  if (texs[key]) return texs[key]; const c = (texs[key] = Object.assign(document.createElement('canvas'), { width: w, height: h })), g = c.getContext('2d'), r = rng(w * 7 + h), N = [[4, 0.6], [9, 0.28], [18, 0.12]].map(([n, a]) => ({ n, a, v: Array.from({ length: n * n }, r) })), im = g.createImageData(w, h)
  const at = (o, x, y) => { const X = x * o.n, Y = y * o.n, a = Math.floor(X), b = Math.floor(Y), u = X - a, v = Y - b, s = (q) => q * q * (3 - 2 * q), V = (i, j) => o.v[mod(j, o.n) * o.n + mod(i, o.n)]; return (V(a, b) * (1 - s(u)) + V(a + 1, b) * s(u)) * (1 - s(v)) + (V(a, b + 1) * (1 - s(u)) + V(a + 1, b + 1) * s(u)) * s(v) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (const o of N) v += at(o, x / w, y / h) * o.a; const q = Math.max(0, Math.min(1, (v - cut) / (1 - cut) * 2.6)), i = (y * w + x) * 4; im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = Math.round((Math.floor(q * steps) / steps) * 255) }
  g.putImageData(im, 0, 0); return c
}
/** the parts of a picture that shine by themselves: flames, lit windows, crystals. Drawn over the dark */
const lits = {}
export function shineOf(img, k) {
  if (lits[k] !== undefined) return lits[k]; if (!img?.width) return null; const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data; let n = 0
  for (let i = 0; i < p.length; i += 4) { const a = Math.max(p[i], p[i + 1], p[i + 2]), b = Math.min(p[i], p[i + 1], p[i + 2]); if (p[i + 3] > 200 && a > 214 && a - b > 78 && !(p[i] > 190 && p[i + 1] < 120)) n++; else p[i + 3] = 0 } g.putImageData(d, 0, 0); return (lits[k] = n > 6 ? c : null)
}

/* ---------- who lives where: [picture, how many on a map, how it lives, hours, height] ---------- */
export const WHO = {
  town: [['chicken', 4, 'hop', 'mde', 19], ['chick', 5, 'hop', 'mde', 11], ['rooster', 1, 'hop', 'md', 21], ['cat', 2, 'cat', 'mden', 21], ['pigeon', 6, 'peck', 'mde', 17], ['dove', 3, 'peck', 'md', 17], ['duck', 3, 'swim', 'mde', 19], ['butterfly', 7, 'flit', 'md', 15], ['bee', 5, 'flit', 'd', 10], ['bird', 4, 'peck', 'md', 16], ['firefly', 14, 'glow', 'n', 10], ['firefly', 6, 'glow', 'e', 10], ['moth', 6, 'flit', 'n', 13], ['owl', 1, 'pass', 'n', 22], ['bird', 2, 'pass', 'md', 18], ['crow', 2, 'pass', 'e', 22]],
  meadow: [['bunny', 7, 'hop', 'mde', 20], ['sheep', 6, 'graze', 'mden', 32], ['butterfly', 16, 'flit', 'md', 15], ['bee', 9, 'flit', 'd', 10], ['bird', 9, 'peck', 'md', 16], ['dandelion', 8, 'float', 'mde', 12], ['dragonfly', 5, 'flit', 'e', 17], ['duck', 3, 'swim', 'mde', 19], ['crow', 5, 'peck', 'e', 21], ['firefly', 24, 'glow', 'n', 10], ['moth', 7, 'flit', 'n', 13], ['owl', 2, 'pass', 'n', 22], ['bird', 2, 'pass', 'md', 18], ['eagle', 1, 'soar', 'd', 30]],
  forest: [['squirrel', 7, 'hop', 'md', 18], ['bunny', 4, 'hop', 'me', 20], ['bird', 9, 'peck', 'md', 16], ['butterfly', 9, 'flit', 'd', 15], ['duck', 3, 'swim', 'mde', 19], ['dragonfly', 5, 'flit', 'mde', 17], ['crow', 5, 'peck', 'e', 21], ['firefly', 12, 'glow', 'e', 10], ['firefly', 24, 'glow', 'n', 10], ['mushglow', 8, 'root', 'n', 16], ['eyes', 7, 'eyes', 'n', 17], ['owl', 2, 'pass', 'n', 22], ['bird', 2, 'pass', 'md', 18], ['frog', 4, 'hop', 'men', 14]],
  mine: [['bat', 9, 'bat', 'mden', 19], ['rat', 7, 'hop', 'mden', 15], ['glint', 16, 'twinkle', 'mden', 11], ['mushglow', 7, 'root', 'mden', 15], ['eyes', 4, 'eyes', 'en', 16]],
  swamp: [['frog', 10, 'hop', 'mden', 15], ['heron', 3, 'peck', 'md', 30], ['dragonfly', 11, 'flit', 'mde', 17], ['bubble', 14, 'bubble', 'mden', 11], ['firefly', 10, 'glow', 'e', 10], ['firefly', 26, 'glow', 'n', 10], ['moth', 7, 'flit', 'n', 13], ['eyes', 6, 'eyes', 'n', 17], ['duck', 3, 'swim', 'md', 19], ['crow', 2, 'pass', 'e', 22]],
  desert: [['lizard', 9, 'hop', 'md', 17], ['scorpion', 8, 'hop', 'en', 17], ['vulture', 2, 'soar', 'md', 32], ['tumble', 4, 'roll', 'mde', 21], ['duck', 2, 'swim', 'mde', 19], ['butterfly', 3, 'flit', 'm', 14], ['crow', 4, 'peck', 'e', 21], ['moth', 5, 'flit', 'n', 13], ['goldspark', 8, 'twinkle', 'mde', 11]],
  snow: [['snowfox', 4, 'hop', 'mden', 24], ['bunny', 6, 'hop', 'mde', 19], ['bird', 6, 'peck', 'md', 16], ['owl', 2, 'pass', 'en', 22], ['glint', 14, 'twinkle', 'mden', 9], ['eagle', 1, 'soar', 'md', 30]],
  volcano: [['lizard', 8, 'hop', 'mden', 17], ['bat', 7, 'bat', 'en', 19], ['crow', 5, 'peck', 'mde', 21], ['ember', 10, 'twinkle', 'mden', 10], ['vulture', 1, 'soar', 'md', 32]],
  shadow: [['wisp', 12, 'glow', 'mden', 17], ['bat', 9, 'bat', 'mden', 19], ['rat', 7, 'hop', 'mden', 15], ['ghost', 3, 'ghost', 'en', 24], ['eyes', 6, 'eyes', 'mden', 17], ['candle', 5, 'root', 'mden', 15]],
}
export const CRIES = () => Object.values(CRY)
const LEFT = new Set(['bunny', 'frog', 'lizard', 'scorpion', 'squirrel', 'heron', 'vulture']), SHY = { bunny: 78, squirrel: 74, frog: 46, chicken: 40, chick: 34, rooster: 40, rat: 60, lizard: 58, scorpion: 34, snowfox: 92, pigeon: 58, dove: 62, bird: 70, crow: 66, heron: 96, duck: 0, sheep: 0 }
/** strips of 4: standing, two steps (or wings up, level, down for those that fly), and pecking, nibbling, sitting */
const FLIES = new Set(['pigeon', 'dove', 'bird', 'crow', 'heron', 'owl', 'bat']), MOVES = ['bunny', 'squirrel', 'frog', 'snowfox', 'chicken', 'chick', 'rooster', 'cat', 'sheep', 'rat', 'lizard', 'scorpion', 'pigeon', 'dove', 'bird', 'crow', 'heron', 'duck', 'bat', 'owl']
for (const k of MOVES) SHEETS[`wl_${k}`] ??= { w: 40, h: 40, n: 4, seq: [0, 1, 2, 3] }
export const STRIPS = MOVES
const CRY = { chicken: 'cluck', chick: 'cheep', rooster: 'cluck', frog: 'ribbit', sheep: 'baa', duck: 'quack', cat: 'meow', pigeon: 'flap', dove: 'flap', bird: 'flap', crow: 'flap', heron: 'flap' }
const SHINE = new Set(['glow', 'eyes', 'root', 'twinkle'])
/** smoke rises from here: [x from the middle, height] of the chimney */
const SMOKE = { smith: [37, 104, 1.5], alch: [-21, 102, 1], bake: [-6, 102, 1.2], guild: [28, 109, 0.9], tailor: [28, 104, 0.8], lib: [-29, 104, 0.8], farm: [-29, 96, 0.9], cabin: [28, 100, 1.2] }
const OPEN = { town: 1, meadow: 1, forest: 0.45, swamp: 0.7, desert: 0.8, snow: 0.8, volcano: 0.35 }, MIST = { town: 0.45, meadow: 0.8, forest: 1, swamp: 1.35, snow: 0.7, desert: 0, volcano: 0, mine: 0.4, shadow: 0.8 }, SUN = { town: 0.8, meadow: 0.8, forest: 1.25, swamp: 0.8, desert: 0.55, snow: 0.7, volcano: 0.3, mine: 0.55, shadow: 0.55 }

export class Life {
  load(m) {
    this.m = m; this.land = m.land || 'town'; this.solid = !!m.solid; const r = rng(m.seed * 101 + 7), G = m.g, cells = { '.': [], ',': [], '#': [], '~': [] }; for (let y = 2; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) cells[G[y][x]]?.push([x, y])
    const pick = (l) => l[Math.floor(r() * l.length)], wetAt = (x, y) => G[Math.floor(y / 32)]?.[Math.floor(x / 32)] === '~'
    /* light on the water */
    this.glints = []; for (const [x, y] of cells['~']) for (let i = 0; i < 7; i++) { const X = x * 32 + r() * 32, Y = y * 32 + r() * 32, w = 5 + Math.floor(r() * 9); if (wetAt(X - 9, Y - 9) && wetAt(X + w + 9, Y - 9) && wetAt(X - 9, Y + 9) && wetAt(X + w + 9, Y + 9)) this.glints.push({ x: X, y: Y, w, p: r() * TAU, s: 0.7 + r() * 0.9 }) }
    this.lava = m.set === 'volcano' ? cells['~'].map(([x, y]) => [x * 32, y * 32]) : []
    /* who lives here */
    const ground = this.solid ? [...cells[','], ...cells['#']] : [...cells['.'], ...cells[','], ...cells['#']], shore = cells['~'].filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => '.,'.includes(G[y + b]?.[x + a]))), inner = cells['~'].filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => G[y + b]?.[x + a] === '~'))
    this.all = []; for (const [k, n, how, ph, z] of (WHO[this.land] || []).filter(([x]) => !m.own || !['chicken', 'chick', 'rooster', 'duck'].includes(x))) for (let i = 0; i < n; i++) {
      const swim = how === 'swim' || how === 'bubble'; if (swim && (inner.length < 3 || m.ice || this.land === 'volcano')) break
      for (let q = 0; q < 14; q++) { const c = pick(swim ? inner : k === 'frog' && shore.length ? shore : ['.', 'hop', 'graze', 'peck', 'root'].includes(how) && cells['.'].length && !this.solid && r() < 0.8 ? cells['.'] : ground), x = c[0] * 32 + 4 + r() * 24, y = c[1] * 32 + 6 + r() * 24, foot = !['flit', 'glow', 'pass', 'soar', 'bat', 'float', 'ghost'].includes(how); if (foot && !swim && !walkable(m, x, y, [])) continue; this.all.push({ k, how, ph, z: Math.round(z * (z < 12 ? 1.15 : 1.3)), x, y, hx: x, hy: y, a: 0, d: r() < 0.5 ? 1 : -1, t: r() * 5, st: 'idle', h: 0, s: r(), c: r() * TAU }); break }
    }
    this.stacks = m.things.filter((o) => SMOKE[o.k]); this.clouds = blot('cloud', 256, 192, 0.5, [12, 18, 48], 3); this.mist = blot('mist', 256, 128, 0.44, [226, 236, 246], 4); this.next = 3; this.breath = 0
  }
  /** wind that comes in waves over the grass: 0 to 1 at a place */
  breeze(t, x) { const g = Math.sin(t * 0.42 - x * 0.0042 + (this.m?.seed || 0)), q = Math.max(0, g); return this.solid ? 0 : q * q * q }
  step(dt, S) {
    const t = S.t, at = S.hour || new Date(); if (!this.sky || t - (this.skyT ?? -9) > 1 || S.hour !== this.hour0) { this.sky = skyAt(at); this.skyT = t; this.hour0 = S.hour; const now = S.when || Date.now(); this.rain = S.rainy ?? rainAt(this.land, now); this.snow = this.land === 'snow' ? snowAt(now) : 0 }
    const full = (this.full = motionOn().full); if (!full || !S.cam) return; const c = S.cam, a = S.me, x0 = -c.x / c.k - 90, y0 = -c.y / c.k - 90, x1 = x0 + S.W / c.k + 180, y1 = y0 + S.H / c.k + 180, L = PH[this.sky.id], f = S.fight, near = (o, r) => !f && Math.hypot(o.x - a.x, (o.y - a.y) * 1.15) < r * (a.run ? 1.35 : a.v > 14 ? 1 : 0.6)
    const cry = (o) => { const k = CRY[o.k]; if (k && t - (this.cried ?? -9) > 0.7) { this.cried = t; sfx(k) } }
    for (const o of this.all) {
      const on = o.ph.includes(L) && !(this.rain > 0.3 && (o.how === 'flit' || o.how === 'glow' || o.how === 'float')) && !(f && o.how !== 'glow' && Math.hypot(o.x - f.cx, o.y - f.cy) < 170); o.a += ((on && o.st !== 'gone' ? 1 : 0) - o.a) * Math.min(1, dt * (o.st === 'gone' ? 6 : 2)); if (o.a < 0.02 && !on) continue
      if (o.how === 'pass' || o.how === 'soar') continue; const seen = o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1; if (!seen) { if (o.st === 'gone' && (o.t -= dt) < 0) { o.st = 'idle'; o.x = o.hx; o.y = o.hy; o.h = 0; o.t = 1 } continue } o.t -= dt; o.see = seen
      const go = (v, mx = 1) => { const nx = o.x + o.vx * v * dt * mx, ny = o.y + o.vy * v * dt * 0.85 * mx; if (walkable(this.m, nx, ny, S.shut)) { o.x = nx; o.y = ny; return true } return false }
      if (o.how === 'hop' || o.how === 'graze' || o.how === 'cat') {
        const shy = SHY[o.k] || 0; if (o.st !== 'run' && o.st !== 'gone' && shy && near(o, shy)) { o.st = 'run'; o.t = 1.5 + R(); const an = Math.atan2(o.y - a.y, o.x - a.x) + (R() - 0.5); o.vx = Math.cos(an); o.vy = Math.sin(an); o.d = o.vx < 0 ? -1 : 1; cry(o) }
        if (o.st === 'run') { o.leg = (o.leg || 0) + dt * 13; if (!go({ chicken: 70, chick: 62, rooster: 74, scorpion: 52 }[o.k] || 164)) { const an = R() * TAU; o.vx = Math.cos(an); o.vy = Math.sin(an) } o.h = Math.abs(Math.sin(o.leg)) * (['chicken', 'chick', 'rooster', 'rat', 'lizard', 'scorpion'].includes(o.k) ? 2 : 7); if (o.t < 0) { o.h = 0; const home = ['chicken', 'chick', 'rooster', 'scorpion', 'lizard'].includes(o.k); o.st = home ? 'idle' : 'gone'; o.t = home ? 1 + R() * 2 : 16 + R() * 14 } }
        else if (o.st === 'gone') { if (o.t < 0) { if (Math.hypot(o.hx - a.x, o.hy - a.y) < 190) o.t = 5; else { o.st = 'idle'; o.x = o.hx; o.y = o.hy; o.t = 1 } } }
        else if (o.st === 'go') { o.leg = (o.leg || 0) + dt * 9; const v = o.how === 'graze' ? 12 : o.how === 'cat' ? 26 : 30; if (!go(v) || o.t < 0) { o.st = 'idle'; o.t = 1.2 + R() * (o.how === 'graze' ? 6 : 3.5); o.h = 0 } else o.h = o.how === 'graze' ? 0 : Math.abs(Math.sin(o.leg)) * (o.k === 'cat' ? 1 : 4) }
        else if (o.t < 0) { const an = Math.hypot(o.x - o.hx, o.y - o.hy) > 70 ? Math.atan2(o.hy - o.y, o.hx - o.x) : R() * TAU; o.vx = Math.cos(an); o.vy = Math.sin(an) * 0.7; o.d = o.vx < 0 ? -1 : 1; o.st = 'go'; o.t = 0.5 + R() * 1.1 }
        if (o.how === 'cat' && near(o, 60) && t - (o.love || -99) > 12) { o.love = t; cry(o); S.hearts?.(o.x, o.y - 20) } if (o.how === 'graze' && near(o, 44) && t - (o.love || -99) > 14) { o.love = t; cry(o) }
      } else if (o.how === 'peck') {
        if (o.st === 'fly') { o.h += dt * 92; o.x += o.vx * 110 * dt; o.y += o.vy * 34 * dt; if (o.t < 0) { o.st = 'gone'; o.t = 14 + R() * 14 } } else if (o.st === 'gone') { if (o.t < 0) { if (Math.hypot(o.hx - a.x, o.hy - a.y) < 200) o.t = 4; else { o.st = 'land'; o.x = o.hx - o.d * 90; o.y = o.hy; o.h = 100; o.t = 1.1 } } }
        else if (o.st === 'land') { o.h = Math.max(0, o.h - dt * 92); o.x += (o.hx - o.x) * Math.min(1, dt * 2.6); if (o.h <= 0) { o.st = 'idle'; o.t = 1 } } else if (near(o, SHY[o.k] || 60)) { o.st = 'fly'; o.t = 1.5; o.vx = o.x < a.x ? -1 : 1; o.vy = -0.6 - R() * 0.6; o.d = o.vx; cry(o); for (const q of this.all) if (q !== o && q.how === 'peck' && q.st === 'idle' && Math.hypot(q.x - o.x, q.y - o.y) < 80) { q.st = 'fly'; q.t = 1.5; q.vx = o.vx; q.vy = o.vy * (0.6 + R() * 0.6); q.d = o.d } }
        else if (o.t < 0) { o.t = 0.7 + R() * 2.4; if (R() < 0.5) { o.d = R() < 0.5 ? 1 : -1; const nx = o.x + o.d * 7; if (Math.abs(nx - o.hx) < 26 && walkable(this.m, nx, o.y, S.shut)) { o.x = nx; o.hop = t } } else o.peck = t }
      } else if (o.how === 'swim') { if (o.t < 0) { o.t = 2 + R() * 4; o.vx = (R() < 0.5 ? -1 : 1) * (0.4 + R()); o.vy = (R() - 0.5) * 0.7 } const nx = o.x + (o.vx || 0) * 13 * dt, ny = o.y + (o.vy || 0) * 13 * dt, W = (x, y) => this.m.g[Math.floor(y / 32)]?.[Math.floor(x / 32)] === '~'; if (W(nx - 14, ny - 14) && W(nx + 14, ny - 14) && W(nx - 14, ny + 10) && W(nx + 14, ny + 10)) { o.x = nx; o.y = ny; if (o.vx) o.d = o.vx < 0 ? -1 : 1 } else o.t = 0; if (near(o, 60) && t - (o.love || -99) > 10) { o.love = t; cry(o) } }
      else if (o.how === 'flit' || o.how === 'glow') { o.c += dt * (0.9 + o.s); const q = near(o, 34) && o.how === 'flit' ? 3 : 1; o.x += Math.cos(o.c * 1.3 + o.s * 9) * 22 * dt * q; o.y += Math.sin(o.c * 0.9 + o.s * 5) * 15 * dt * q; o.x += (o.hx - o.x) * dt * 0.12; o.y += (o.hy - o.y) * dt * 0.12; o.d = Math.cos(o.c * 1.3 + o.s * 9) < 0 ? -1 : 1 }
      else if (o.how === 'bat') { if (near(o, 90) && o.st === 'idle') { o.st = 'fly'; o.t = 2.4; cry(o) } if (o.st === 'fly' && o.t < 0) { o.st = 'idle'; o.t = 3 } const v = o.st === 'fly' ? 3.2 : 1; o.c += dt * (0.8 + o.s * 0.5) * v; o.x = o.hx + Math.cos(o.c) * (54 + o.s * 50); o.y = o.hy + Math.sin(o.c * 1.7) * 34; o.d = Math.sin(o.c) > 0 ? -1 : 1 }
      else if (o.how === 'ghost') { o.c += dt * 0.4; o.x = o.hx + Math.sin(o.c) * 60; o.d = Math.cos(o.c) < 0 ? -1 : 1 } else if (o.how === 'roll') { const w = 26 + o.s * 26; o.x += w * dt; if (o.x > this.m.px + 30) o.x = -30; o.leg = (o.leg || 0) + dt * 3 }
    }
    /* the folk look about, hum, yawn */
    if (S.folk.length && (this.next -= dt) < 0) { this.next = 5 + R() * 7; const l = S.folk.filter((q) => !q.mark && q.x > x0 + 90 && q.x < x1 - 90 && q.y > y0 + 90 && q.y < y1 - 90); const q = l[Math.floor(R() * l.length)]; if (q) q.emo = { s: (this.sky.id === 'night' ? ['z', 'z', '♪'] : this.sky.id === 'morning' ? ['♪', '☀', '!'] : ['♪', '…', '♥', '♪'])[Math.floor(R() * (this.sky.id === 'day' || this.sky.id === 'evening' ? 4 : 3))], t } }
    for (const q of S.folk) { const by = Math.hypot(q.x - a.x, q.y - a.y) < 96; q.pt = (q.pt ?? R() * 6) - dt; if (by) { q.ox = (q.ox || 0) * (1 - Math.min(1, dt * 3)); q.pv = 0 } else { if (q.pt < 0) { q.pt = 1.5 + R() * 5; q.pv = R() < 0.45 ? (R() < 0.5 ? -1 : 1) : 0 } const n = (q.ox || 0) + (q.pv || 0) * 15 * dt; if (Math.abs(n) < 15) q.ox = n; else q.pv = 0 } q.step = q.pv && !by ? (q.step || 0) + dt * 9 : 0 }
  }
  /** on the ground, under everybody: water */
  under(g, S, x0, y0, x1, y1) {
    const t = S.t, s = this.sky; if (!s || !this.full) return; const land = this.land, lava = land === 'volcano', col = lava ? [255, 236, 150] : land === 'swamp' ? [190, 170, 235] : land === 'shadow' ? [160, 130, 240] : s.glint
    for (const o of this.glints) { if (o.x < x0 - 20 || o.x > x1 || o.y < y0 - 4 || o.y > y1) continue; const u = Math.sin(t * o.s * (this.m.ice ? 0.5 : lava ? 0.7 : 1.2) + o.p); if (u < 0.12) continue; const w = Math.max(2, Math.round(o.w * u)); g.fillStyle = rgb(col, (lava ? 0.8 : 0.35 + 0.55 * s.cloud + s.lamp * 0.3) * u); if (this.m.ice) { g.fillRect(Math.round(o.x), Math.round(o.y) - 2, 1, 5); g.fillRect(Math.round(o.x) - 2, Math.round(o.y), 5, 1) } else { const X = Math.round(o.x + Math.sin(t * 0.5 + o.p) * 5 + (o.w - w) / 2), Y = Math.round(o.y); g.fillRect(X, Y, w, 1); if (o.w > 10) g.fillRect(X + 3, Y + 2, Math.max(1, w - 6), 1) } }
    if (this.rain > 0.05 && !this.solid) { g.fillStyle = 'rgba(214,232,255,.6)'; const n = Math.round(34 * this.rain * Math.min(3, (x1 - x0) * (y1 - y0) / 130000)); for (let i = 0; i < n; i++) { const c = Math.floor(t * 3.2 + i * 0.618), q = mod(t * 3.2 + i * 0.618, 1), X = x0 + mod(Math.sin(c * 91.7 + i * 17.3) * 43758, 1) * (x1 - x0), Y = y0 + mod(Math.sin(c * 47.1 + i * 31.9) * 24634, 1) * (y1 - y0), w = 1 + Math.round(q * 3); if (q < 0.7) { g.fillRect(Math.round(X - w), Math.round(Y), 1, 1); g.fillRect(Math.round(X + w), Math.round(Y), 1, 1); if (q < 0.35) g.fillRect(Math.round(X), Math.round(Y - 2), 1, 2) } } }
  }
  /** those that stand on the ground, sorted with everybody else */
  /** what shines by itself is drawn over the dark: fireflies, eyes, glowing mushrooms, sparks */
  glow(g, S, x0, y0, x1, y1) {
    if (!this.full) return; for (const o of this.all) if (SHINE.has(o.how) && o.a > 0.02 && o.x > x0 - 20 && o.x < x1 + 20 && o.y > y0 - 10 && o.y < y1 + 40) { if (o.how === 'glow') { const a = o.a * (0.45 + 0.55 * Math.max(0, Math.sin(S.t * (1.6 + o.s) + o.c * 3))), X = Math.round(o.x), Y = Math.round(o.y - 14 - Math.sin(S.t * 1.3 + o.s * 9) * 8), c = o.k === 'wisp' ? '178,132,255' : '214,240,110'; if (a > 0.3) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${c},${a * 0.13})`; g.fillRect(X - 6, Y - 3, 12, 6); g.fillRect(X - 3, Y - 6, 6, 12); g.fillRect(X - 4, Y - 4, 8, 8); g.globalCompositeOperation = 'source-over' } } this.one(g, o, S) }
  }
  actors(L, g, S, x0, y0, x1, y1) { if (this.full) for (const o of this.all) if (!SHINE.has(o.how) && o.a > 0.02 && o.how !== 'pass' && o.how !== 'soar' && o.x > x0 - 30 && o.x < x1 + 30 && o.y > y0 - 10 && o.y < y1 + 130) L.push([o.y + (o.how === 'flit' || o.how === 'glow' || o.how === 'bat' ? 26 : 0), () => this.one(g, o, S)]) }
  one(g, o, S) {
    const t = S.t, st = SHEETS[`wl_${o.k}`] && still(`wl_${o.k}`) ? SHEETS[`wl_${o.k}`] : null, im = st ? still(`wl_${o.k}`) : still(`am_${o.k}`); if (!im) return; const z = o.z, air = ['flit', 'glow', 'bat', 'ghost', 'float'].includes(o.how); let a = o.a, sy = 1, sx = o.d * (LEFT.has(o.k) && !st ? -1 : 1), rot = 0, h = o.h, y = o.y, x = o.x, F = 0
    if (o.how === 'glow') a *= 0.45 + 0.55 * Math.max(0, Math.sin(t * (1.6 + o.s) + o.c * 3)); if (o.how === 'twinkle') { a *= Math.max(0, Math.sin(t * (0.7 + o.s) + o.s * 40)); h = 8 + o.s * 18; if (a < 0.03) return } if (o.how === 'root') a *= 0.75 + 0.25 * Math.sin(t * 1.4 + o.s * 20)
    if (o.how === 'eyes') { const q = mod(t * 0.16 + o.s * 5, 1), far = Math.hypot(o.x - S.me.x, o.y - S.me.y); if (far < 120 || q > 0.6 || q % 0.23 < 0.012) return; h = 14 } if (o.how === 'bubble') { const q = mod(t * 0.35 + o.s * 9, 1); h = q * 7; a *= q > 0.92 ? (1 - q) * 12 : 0.85 * Math.min(1, q * 6); x += Math.sin(q * 9) * 2 }
    if (o.how === 'float') { const q = mod(t * 0.05 + o.s, 1); x = o.hx + q * 260 - 130 + Math.sin(t + o.s * 9) * 8; h = 20 + Math.sin(t * 0.8 + o.s * 9) * 9; rot = Math.sin(t + o.s * 7) * 0.5; a *= Math.sin(q * Math.PI) }
    if (o.how === 'flit' || (o.st === 'fly' || o.st === 'land') || o.how === 'bat') { if (st) F = [1, 2, 3, 2][Math.floor(t * 13 + o.s * 4) % 4]; else sy = 0.5 + Math.abs(Math.sin(t * (o.how === 'flit' ? 13 : 15) + o.s * 9)) * 0.5 } if (o.how === 'flit') h = 14 + Math.sin(t * 2.4 + o.s * 9) * 5; if (o.how === 'bat') h = 40 + Math.sin(t * 3 + o.s * 9) * 5; if (o.how === 'glow') h = 14 + Math.sin(t * 1.3 + o.s * 9) * 8
    if (o.how === 'ghost') { h = 8 + Math.sin(t * 1.6 + o.s * 9) * 4; a *= 0.55 } if (o.how === 'roll') { rot = o.leg; h = 6 + Math.abs(Math.sin(o.leg * 1.3)) * 7 }
    if (st && (o.st === 'go' || o.st === 'run')) F = 1 + (Math.floor((o.leg || 0) * 0.9) % 2); else if (st && !FLIES.has(o.k) && (o.st === 'idle' || o.how === 'swim') && mod(t * 0.13 + o.s * 7, 1) > 0.62) F = o.k === 'duck' ? 1 + Math.floor(mod(o.s * 7 + Math.floor(t * 0.13 + o.s * 7) * 0.37, 1) * 3) : ['chicken', 'chick', 'rooster'].includes(o.k) && Math.sin(t * 9) < 0 ? 0 : 3; if (o.how === 'peck' && o.st === 'idle') { if (t - (o.hop || -9) < 0.2) h = Math.sin((t - o.hop) * 15) * 4; if (t - (o.peck || -9) < 0.5) { if (st) F = 0; rot = 0.45 * Math.sin((t - o.peck) * TAU * 2) ** 2 * (sx < 0 ? 1 : 1) } } if (o.how === 'hop' && o.st === 'idle') sy = 1 + Math.sin(t * 3 + o.s * 9) * 0.025
    if (!st && o.how === 'graze' && o.st === 'idle') rot = Math.max(0, Math.sin(t * 0.7 + o.s * 9)) * 0.1; if (o.how === 'swim') { h = Math.round(Math.sin(t * 2 + o.s * 9)); g.globalAlpha = a * 0.5; g.fillStyle = '#e0f2fe'; const q = mod(t * 0.8 + o.s, 1), w = z * (0.5 + q * 0.5); g.fillRect(Math.round(x - w), Math.round(y + 1), Math.round(w * 2), 1); g.globalAlpha = a * 0.35 * (1 - q); g.fillRect(Math.round(x - w - 3), Math.round(y + 4), Math.round(w * 2 + 6), 1) }
    else if (!['root', 'twinkle', 'eyes', 'bubble', 'glow', 'float', 'ghost'].includes(o.how) && z > 9) { g.globalAlpha = a * (air || h > 20 ? 0.13 : 0.24); g.fillStyle = '#000'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), z * 0.34, z * 0.13, 0, 0, TAU); g.fill() }
    g.globalAlpha = Math.max(0, Math.min(1, a)); g.save(); g.translate(Math.round(x), Math.round(y - h)); if (rot) g.rotate(rot * (o.d || 1)); g.scale(sx, sy); if (st) { const w = z * 1.25; g.drawImage(im, F * 40, 0, 40, 40, -w / 2, -w + 1, w, w) } else g.drawImage(im, -z / 2, air ? -z / 2 : -z + 2, z, z); g.restore(); g.globalAlpha = 1
  }
  /** over everybody: smoke, birds high up, falling and rising things, clouds, mist, rays, rain */
  over(g, S, x0, y0, x1, y1) {
    const s = this.sky, t = S.t, f = S.fight; if (!s) return; const w = x1 - x0, h = y1 - y0, land = this.land, k = Math.min(3, w * h / 130000) * (this.lite ? 0.5 : 1), calm = f ? 0.4 : 1
    if (this.full) {
      for (const o of this.stacks) { const [dx, dy, big] = SMOKE[o.k], X = o.x + dx, Y = o.y - dy; if (X < x0 - 60 || X > x1 + 40 || Y < y0 - 20 || Y - 70 > y1) continue; for (let i = 0; i < 6; i++) { const u = mod(t * 0.17 + i / 6, 1), z = Math.round((5 + u * 13) * big), a = 0.5 * Math.min(1, u * 6) * (1 - u); g.fillStyle = rgb(s.id === 'night' ? [148, 160, 196] : s.id === 'evening' ? [236, 206, 190] : [236, 238, 244], a); const px = Math.round(X + u * (16 + Math.sin(t * 0.3) * 12) + Math.sin(t + i * 2) * 2 - z / 2), py = Math.round(Y - u * 62 - z / 2); g.fillRect(px + 1, py, z - 2, z); g.fillRect(px, py + 1, z, z - 2) } }
      for (const o of this.all) if (o.a > 0.02 && (o.how === 'pass' || o.how === 'soar')) {
        const st = FLIES.has(o.k) && still(`wl_${o.k}`), im = st || still(`am_${o.k}`), z = o.z; if (!im) continue; let X, Y, d, hi = 110; if (o.how === 'pass') { const q = mod(t * 0.045 + o.s, 1.9); if (q > 1) continue; d = o.s > 0.5 ? 1 : -1; X = x0 + (d > 0 ? q : 1 - q) * (w + 160) - 80; Y = y0 + h * (0.2 + 0.6 * mod(o.s * 7 + Math.floor(t * 0.045 + o.s) * 0.37, 1)) + Math.sin(t * 1.2 + o.s * 9) * 14 } else { o.c += 0.004; X = o.hx + Math.cos(o.c) * 130; Y = o.hy + Math.sin(o.c) * 80; d = Math.sin(o.c) > 0 ? -1 : 1; hi = 150 }
        if (X < x0 - 40 || X > x1 + 40) continue; const sx = d * (LEFT.has(o.k) && !st ? -1 : 1), sy = st ? 1 : o.how === 'soar' ? 0.95 : 0.55 + Math.abs(Math.sin(t * 9 + o.s * 9)) * 0.45; g.globalAlpha = o.a * 0.16; g.fillStyle = '#000'; g.beginPath(); g.ellipse(Math.round(X), Math.round(Y), z * 0.4, z * 0.15, 0, 0, TAU); g.fill(); g.globalAlpha = o.a; g.save(); g.translate(Math.round(X), Math.round(Y - hi)); g.scale(sx, sy); if (st) g.drawImage(im, [1, 2, 3, 2][Math.floor(t * 9 + o.s * 4) % 4] * 40, 0, 40, 40, -z * 0.625, -z * 0.625, z * 1.25, z * 1.25); else g.drawImage(im, -z / 2, -z / 2, z, z); g.restore(); g.globalAlpha = 1
      }
      /* things in the air stand still in the world while he walks: their place is counted from the clock and wrapped around the picture */
      const fly = (n, vx, vy, one) => { for (let i = 0; i < n * k * calm; i++) { const a = mod(i * 0.754877, 1), b = mod(i * 0.569841, 1), q = 0.7 + mod(i * 0.3719, 1) * 0.6, X = x0 - 20 + mod(a * 977 + (vx * q) * t - x0, w + 40), Y = y0 - 20 + mod(b * 1123 + (vy * q) * t - y0, h + 40); one(X, Y, i, q) } }
      const pic = (k2, z, sp = 1) => { const im = still(k2); return (X, Y, i, q) => { if (!im) return; g.save(); g.translate(Math.round(X + Math.sin(t * 1.3 + i) * 9), Math.round(Y)); g.rotate(Math.sin(t * 1.7 * sp + i * 2) * 0.8); g.scale(Math.cos(t * 2.1 + i), 1); g.globalAlpha = 0.9; const Z = z * q; g.drawImage(im, -Z / 2, -Z / 2, Z, Z); g.restore() } }
      if (land === 'forest') fly(s.id === 'night' ? 3 : 6, 12, 22, pic('am_leaf', 11)); else if (land === 'meadow' && s.id !== 'night') fly(5, 18, 12, pic('am_petal', 9)); else if (land === 'town' && s.id !== 'night') fly(3, 12, 14, pic('am_petal', 9))
      else if (land === 'snow') { g.fillStyle = 'rgba(255,255,255,.92)'; fly(46 * this.snow, 10 + Math.sin(t * 0.1) * 14, 34, (X, Y, i, q) => { const z = q > 1.1 ? 3 : q > 0.88 ? 2 : 1; g.fillRect(Math.round(X + Math.sin(t + i) * 6), Math.round(Y), z, z) }) }
      else if (land === 'volcano') { fly(12, 6, 13, (X, Y, i) => { g.fillStyle = 'rgba(190,178,178,.5)'; g.fillRect(Math.round(X + Math.sin(t * 0.8 + i) * 7), Math.round(Y), 2, 1 + (i % 2)) }); fly(20, 7, -30, (X, Y, i, q) => { g.fillStyle = i % 3 ? rgb([253, 146, 60], 0.55 + 0.45 * Math.sin(t * 6 + i)) : rgb([254, 226, 130], 0.8); const z = q > 1.05 ? 2 : 1; g.fillRect(Math.round(X + Math.sin(t * 1.6 + i) * 8), Math.round(Y), z, z) }) }
      else if (land === 'mine') { g.fillStyle = 'rgba(214,226,255,.38)'; fly(16, 3, -3, (X, Y, i) => g.fillRect(Math.round(X + Math.sin(t * 0.6 + i) * 9), Math.round(Y), 1, 1)); g.fillStyle = 'rgba(150,200,255,.85)'; for (let i = 0; i < 5 * k; i++) { const c = Math.floor(t * 0.45 + i * 0.618), q = mod(t * 0.45 + i * 0.618, 1), X = x0 + mod(Math.sin(c * 91.7 + i * 17.3) * 43758, 1) * w, Y = y0 + mod(Math.sin(c * 47.1 + i * 31.9) * 24634, 1) * h, d = Math.min(1, q * 3.4); if (d < 1) g.fillRect(Math.round(X), Math.round(Y - (1 - d * d) * 80), 1, 3); else if (q < 0.42) { const r = Math.round((q - 0.29) * 34); g.fillRect(Math.round(X - r), Math.round(Y), 1, 1); g.fillRect(Math.round(X + r), Math.round(Y), 1, 1) } } }
      else if (land === 'shadow') { fly(18, 4, -9, (X, Y, i) => { g.fillStyle = rgb(i % 3 ? [167, 139, 250] : [216, 180, 254], 0.3 + 0.3 * Math.sin(t * 2 + i)); g.fillRect(Math.round(X + Math.sin(t * 0.7 + i) * 10), Math.round(Y), 1 + (i % 2), 1 + (i % 2)) }) }
      else if (land === 'desert') { g.fillStyle = 'rgba(255,240,205,.5)'; fly(12, 74, 5, (X, Y, i, q) => g.fillRect(Math.round(X), Math.round(Y), Math.round(4 * q), 1)) } else if (land === 'swamp') { g.fillStyle = 'rgba(196,220,160,.42)'; fly(12, 5, -4, (X, Y, i) => g.fillRect(Math.round(X + Math.sin(t * 0.8 + i) * 10), Math.round(Y), 1, 1)) }
      g.globalAlpha = 1
    }
    if (this.rain > 0.03 && this.full && !this.solid) { g.strokeStyle = `rgba(204,224,255,${0.2 + 0.34 * this.rain})`; g.lineWidth = 1; g.beginPath(); const n = Math.round(80 * this.rain * k * calm); for (let i = 0; i < n; i++) { const a = mod(i * 0.754877, 1), b = mod(i * 0.569841, 1), q = 0.8 + mod(i * 0.3719, 1) * 0.5, X = x0 - 30 + mod(a * 977 - 74 * q * t - x0, w + 60), Y = y0 - 30 + mod(b * 1123 + 430 * q * t - y0, h + 60); g.moveTo(X, Y); g.lineTo(X - 1.7, Y + 9 * q) } g.stroke() }
  }
  /**
   * All light in two small pictures of 2×2 art px: one that is multiplied (hour, clouds, night with holes where lamps are) and one that is added (rays, mist, warm light on the ground).
   * Two layers over the screen instead of eight, and everything stays in blocks like the rest of the art. holes: [x, y, r, how much], warms: [x, y, r, how much]
   */
  light(g, S, c, dim, darkCol, holes, warms) {
    const s = this.sky; if (!s) return; const Z = 2, X0 = Math.floor(-c.x / c.k / Z) * Z - Z, Y0 = Math.floor(-c.y / c.k / Z) * Z - Z, w = Math.ceil(S.W / c.k / Z) + 3, h = Math.ceil(S.H / c.k / Z) + 3, x1 = X0 + w * Z, y1 = Y0 + h * Z, land = this.land, t = this.full ? S.t : 0, calm = S.fight ? 0.4 : 1, mk = (k) => { const o = (this[k] ??= document.createElement('canvas')); if (o.width !== w || o.height !== h) { o.width = w; o.height = h } const q = o.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.imageSmoothingEnabled = false; q.clearRect(0, 0, w, h); return q }
    const lay = (q, tex, z, vx, vy, al) => { const W = tex.width * z / Z, H = tex.height * z / Z, ox = -mod(X0 / Z - vx * t / Z, W), oy = -mod(Y0 / Z - vy * t / Z, H); q.globalAlpha = al; for (let y = oy; y < h; y += H) for (let x = ox; x < w; x += W) q.drawImage(tex, Math.round(x), Math.round(y), W, H); q.globalAlpha = 1 }
    /* times */
    const part = this.solid ? 0.3 : land === 'volcano' ? 0.6 : 1, r = this.rain * 0.16, col = s.mul.map((v, i) => 255 - (255 - v) * part - r * [90, 66, 30][i] * part), al = Math.min(0.62, dim + s.dark * (this.solid ? 0.33 : 1) + this.rain * 0.08), cl = (this.solid ? 0 : OPEN[land] || 0) * (s.cloud + this.rain * 0.6) * 0.2 * calm
    if (al > 0.02 || cl > 0.01 || Math.min(...col) < 252) {
      const q = mk('mulC'); q.fillStyle = rgb(col, 1); q.fillRect(0, 0, w, h); if (cl > 0.01) lay(q, this.clouds, 4, 13, 5, Math.min(0.34, cl))
      if (al > 0.02) { const d = mk('darkC'); d.fillStyle = `rgba(${darkCol},${al})`; d.fillRect(0, 0, w, h); d.globalCompositeOperation = 'destination-out'; for (const [x, y, rad, v] of holes) { const X = (x - X0) / Z, Y = (y - Y0) / Z, R0 = rad / Z; if (X < -R0 || Y < -R0 || X > w + R0 || Y > h + R0) continue; const G = d.createRadialGradient(X, Y, 0, X, Y, R0); G.addColorStop(0, `rgba(0,0,0,${v})`); G.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = G; d.fillRect(X - R0, Y - R0, R0 * 2, R0 * 2) } q.drawImage(this.darkC, 0, 0) }
      g.globalCompositeOperation = 'multiply'; g.drawImage(this.mulC, X0, Y0, w * Z, h * Z)
    }
    /* plus */
    const q = mk('addC'), warm = s.warm[3] * part, mi = (MIST[land] || 0) * (this.solid ? 0.55 : Math.min(1, s.mist + this.rain * 0.4)) * 0.2 * calm * (s.id === 'night' ? 0.6 : 1), su = (SUN[land] || 0) * s.sun * (1 - this.rain * 0.85) * calm; let any = false
    if (warm > 0.004) { any = true; q.fillStyle = rgb(s.warm.slice(0, 3), warm); q.fillRect(0, 0, w, h) } if (mi > 0.012) { any = true; lay(q, this.mist, 2, 8, 1.5, mi); lay(q, this.mist, 4, -5, 1, mi * 0.7) }
    if (su > 0.012) {
      any = true; q.globalCompositeOperation = 'lighter'; const ray = s.id === 'evening' ? [255, 150, 70] : s.id === 'night' ? [150, 180, 255] : this.solid ? [150, 190, 255] : [255, 226, 150], gap = this.solid ? 260 : 150, H = y1 - Y0, sl = s.slant * H, G = q.createLinearGradient(0, 0, 0, h); G.addColorStop(0, rgb(ray, su)); G.addColorStop(0.75, rgb(ray, su * 0.45)); G.addColorStop(1, rgb(ray, 0)); q.fillStyle = G
      for (let i = Math.floor((X0 - Math.abs(sl) * 1.2) / gap) - 1; i * gap < x1 + Math.abs(sl) * 1.2; i++) { const v = mod(Math.sin(i * 12.9898) * 43758.5, 1), a = 0.45 + 0.55 * Math.sin(t * 0.25 + i * 2.1), x = (i * gap + v * 70 - sl * 0.5 - X0) / Z, b = (22 + v * 46) / Z, k = sl / Z; if (a <= 0.05) continue; for (const [e, a2] of [[0, 0.6], [b * 0.26, 0.5]]) { q.globalAlpha = a * a2; q.beginPath(); q.moveTo(x + e, 0); q.lineTo(x + b - e, 0); q.lineTo(x + b * 1.3 - e + k, h); q.lineTo(x - b * 0.3 + e + k, h); q.fill() } } q.globalAlpha = 1
    }
    for (const [x, y, rad, v] of warms) { const X = (x - X0) / Z, Y = (y - Y0) / Z, R0 = rad / Z; if (X < -R0 || Y < -R0 || X > w + R0 || Y > h + R0) continue; any = true; q.globalCompositeOperation = 'lighter'; const G = q.createRadialGradient(X, Y, 2, X, Y, R0); G.addColorStop(0, `rgba(255,178,92,${v})`); G.addColorStop(0.5, `rgba(255,156,78,${v * 0.45})`); G.addColorStop(1, 'rgba(255,140,60,0)'); q.fillStyle = G; q.fillRect(X - R0, Y - R0 * 0.85, R0 * 2, R0 * 1.7) }
    if (any) { g.globalCompositeOperation = 'lighter'; g.drawImage(this.addC, X0, Y0, w * Z, h * Z) } g.globalCompositeOperation = 'source-over'
  }
}
export { HOURS }
/** sounds of the place, one now and then: [sound, shortest and longest pause in seconds] */
export function heard(life, S) {
  const s = life.sky?.id, l = life.land, wet = life.rain > 0.25, w = life.glints?.some((o) => Math.abs(o.x - S.me.x) < 130 && Math.abs(o.y - S.me.y) < 110) && !life.m.ice; const out = []
  if (wet) return [['amb_rain', 1.5, 1.7]]; if (['town', 'meadow', 'forest'].includes(l)) out.push(...(s === 'night' ? [['amb_cricket', 1.6, 4], ['amb_owl', 14, 30]] : s === 'evening' ? [['amb_cricket', 4, 9], ['amb_crow', 9, 20]] : [['amb_bird', 3, 8], ['amb_bird2', 5, 12]])); if (l === 'town' && s === 'morning') out.push(['amb_rooster', 18, 40])
  if (l === 'swamp') out.push(['amb_frog', 3, 8], s === 'night' || s === 'evening' ? ['amb_cricket', 2, 5] : ['amb_bubble', 4, 9]); if (l === 'mine') out.push(['amb_drip', 2, 6], ['amb_low', 12, 22]); if (l === 'desert' || l === 'snow' || l === 'meadow') out.push(['amb_wind', 6, 13]); if (l === 'volcano') out.push(['amb_rumble', 6, 13], ['amb_bubble', 3, 7]); if (l === 'shadow') out.push(['amb_low', 7, 14], ['amb_wind', 9, 18]); if (w && l !== 'volcano') out.push(['amb_water', 1.8, 3.6]); return out
}
