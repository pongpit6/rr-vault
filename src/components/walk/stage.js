import { drawParts, partPosition } from './partArt'
/**
 * The picture of the walking hunt: one canvas for the ground, everything that stands on it, the party, the monsters and the fight on the spot.
 * It knows no rules: lib/walk/fight.js hands it lists of events, WalkHunt.jsx tells it who stands where. Positions are in px of the art; k = screen pixels for one of them.
 */
import { frame, still, heroSheet } from '../BattleScene'
import { dressNow } from '../../lib/heroStage'
import { SHEETS } from '../../lib/spriteSheets'
import '../../lib/gvSheets'
import '../../lib/pxSheets'
import { bigOf, bigFrame } from '../../lib/bigSheets'
import { mirrorMon } from '../../lib/farmData'
import { blow, nick, drawPx } from '../pixBlow'
import { dmgText, fmtDmg } from '../dmgFx'
import { build, PROP, SWAY, SOFT, HIDE, LIT, exitAt, underfoot, windAt, stormAt, ventAt, VENT } from '../../lib/walk/lands'
import { ANSWER } from '../../lib/walk/mons'
import { aimOf, signOf, unit, barred, nextMoveName } from '../../lib/walk/fight'
import { walkable, findPath, near, tile } from '../../lib/walk/grid'
import { groundOf } from './ground'
import { radar, doorAt } from './radar'
import { Life, shineOf, heard } from './life'
import { Loot } from './loot'
import { sfx } from '../../lib/sfx'
import { motionOn } from '../../lib/juice'
const { Image, cancelAnimationFrame, document, performance, requestAnimationFrame, setTimeout } = globalThis

for (const k of ['hero', 'hero2', 'hero3', 'hero4', 'hero5', 'hero6']) SHEETS[`${k}_walk`] ??= { w: 64, h: 64, n: 8, seq: [0, 1, 2, 3, 4, 5, 6, 7] }
for (const k of ['healer', 'mage', 'ranger']) SHEETS[`${k}_win`] ??= { w: 64, h: 64, n: 6, seq: [0, 1, 2, 3, 4, 5] }
for (const k of ['healer', 'mage', 'ranger']) SHEETS[`${k}_walk`] ??= { w: 64, h: 64, n: 6, seq: [0, 1, 2, 3, 4, 5] }
const WALK = 132, RUN = 186, TAU = Math.PI * 2, cl = (a, b, x) => Math.max(a, Math.min(b, x)), pics = {}
const pic = (n) => (pics[n] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `./sprites/${n}.png` }))
/** how each of them behaves in the wild: see = how far it looks, v = how fast it comes, shy = runs away */
const WAY = { wolf: { see: 136, v: 98 }, goblin: { see: 124, v: 112, shy: 1 }, deer: { see: 124, v: 124, shy: 1 }, spider: { see: 80, v: 132 }, owlbear: { see: 126, v: 78 }, bandit: { see: 130, v: 100 }, ent: { see: 0, v: 0 },
  rabbit: { see: 120, v: 132, shy: 1 }, crow: { see: 130, v: 122, shy: 1 }, duck: { see: 112, v: 104, shy: 1 }, snail: { see: 70, v: 34 }, sprout: { see: 84, v: 60 }, ladybug: { see: 90, v: 76 }, bee: { see: 128, v: 112 }, boar: { see: 132, v: 118 }, frog_g: { see: 100, v: 104 }, scarecrow: { see: 130, v: 72 }, cave_bat: { see: 120, v: 118 }, bat_g: { see: 120, v: 118 }, kobold: { see: 122, v: 104 }, skeleton: { see: 100, v: 64 }, rockling: { see: 84, v: 56 }, gem_crab: { see: 84, v: 62 }, drill: { see: 104, v: 70 }, iron_golem: { see: 120, v: 62 }, dwarf: { see: 120, v: 90 }, spider_c: { see: 84, v: 126 }, leech: { see: 76, v: 46 }, croc: { see: 96, v: 112 }, dragonfly: { see: 126, v: 128 }, mosquito: { see: 124, v: 116 }, turtle_s: { see: 76, v: 40 }, bog_zombie: { see: 110, v: 56 }, hag: { see: 124, v: 74 }, eel: { see: 90, v: 110 }, snake_s: { see: 84, v: 120 }, hydra_jr: { see: 134, v: 88 }, jackal: { see: 138, v: 116 }, vulture: { see: 130, v: 112 }, sandworm: { see: 96, v: 120 }, mummy: { see: 112, v: 58 }, sand_golem: { see: 104, v: 60 }, tumble: { see: 110, v: 124 }, scorpion: { see: 88, v: 96 }, cobra: { see: 84, v: 122 }, camel: { see: 118, v: 92 }, pharaoh: { see: 138, v: 78 }, snow_wolf: { see: 142, v: 116 }, fox_s: { see: 124, v: 126, shy: 1 }, owl_s: { see: 132, v: 112 }, penguin: { see: 108, v: 82 }, mammoth: { see: 112, v: 76 }, walrus: { see: 84, v: 56 }, ice_golem: { see: 100, v: 56 }, seal: { see: 96, v: 92 }, frost_knight: { see: 140, v: 92 }, hellhound: { see: 146, v: 122 }, ash_wolf: { see: 140, v: 116 }, fire_bat: { see: 126, v: 120 }, magma_golem: { see: 104, v: 56 }, rock_turtle: { see: 78, v: 40 }, fire_crab: { see: 86, v: 66 }, imp: { see: 120, v: 110 }, efreet: { see: 142, v: 94 }, shadow_cat: { see: 128, v: 130 }, ghost: { see: 118, v: 74 }, wraith: { see: 126, v: 92 }, armor: { see: 110, v: 66 }, chest_mimic: { see: 52, v: 128 }, book_mimic: { see: 56, v: 122 }, gargoyle: { see: 88, v: 108 }, vampire_bat: { see: 128, v: 120 }, banshee: { see: 124, v: 80 }, death_knight: { see: 146, v: 92 } }, way = (id) => WAY[id] || { see: 104, v: 84 }
/** lamps, houses with somebody in and fires throw warm light on the ground */
const WARM = new Set(['lamp', 'smith', 'bake', 'lib', 'guild', 'mill', 'minelight', 'crookedlamp', 'witchhut', 'firebowl', 'cabin', 'snowlight', 'ironbowl', 'firepit', 'firealtar', 'candlestand', 'fire1', 'blacktower'])
const FACE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
export const COLOUR = { knight: 'fire', healer: 'gold', mage: 'ice', ranger: 'jade' }
// An ambush shifts the line, but the announced signature must still allow an answer.
export function openingLine(S, first) {
  const ours = unit(S, S.turn)?.side === 'us'
  const text = first === 'us' ? (ours ? 'ย่องหลังสำเร็จ ได้ตีก่อน!' : 'มอนรู้ตัว ได้ตีก่อนเรา!') :
    (ours ? 'มอนซุ่มโจมตี เราได้ออกท่าก่อน!' : 'มอนซุ่มโจมตี ได้ตีก่อนเรา!')
  return [text, ours ? '#86efac' : '#fca5a5']
}
/** The sign, command key and skill page point to the same available action. */
export function signCommand(S, watch) {
  const u = unit(S, S.turn), need = watch?.plan.answer
  if (!need || u?.side !== 'us') return null
  if (need === 'defend') return 'defend'
  if (need === 'heal') return 'mend'
  if (need === 'shield' && (watch.open || watch.sh > 1)) return 'bash'
  if (need === 'el' && !u.oil?.n) return ['ember', 'frost', 'bolt'].find((k) => !barred(S, k))
  return 'attack'
}
/** where they stand in a fight, seen from its middle */
const US = { knight: [-28, 6], ranger: [-58, -20], healer: [-84, 16], mage: [-52, 42] }, THEM = { 1: [[48, 6]], 2: [[25, -42], [94, 28]], 3: [[25, -48], [96, -6], [27, 38]] }
// Leave a column for summoned monsters. Their HP bars stay clear of the parts behind them.
function formation(S) {
  const foes = S.units.filter((u) => u.side === 'foe' && !u.gone && u.hp > 0)
  const leader = foes.find((u) => u.parts), wide = !!leader && foes.length > 1
  const count = cl(1, 3, Math.max(foes.length, ...foes.map((u) => u.slot + 1)))
  const places = wide ? [[90, 4], [-14, -34], [-14, 46]] : bigOf(leader?.mon) ? [[58, 16]] : THEM[count]
  // Put the caller immediately below the sign and keep those places between announcements.
  const first = foes.find((u) => u.id === S.watch)?.slot || 0
  const spot = (u) => {
    if (u.side === 'foe') {
      const at = u.slot === first ? 0 : u.slot === 0 ? first : u.slot
      return places[at] || THEM[3][at]
    }
    const [x, y] = US[u.id]
    return [wide ? x - 32 : x, y]
  }
  return { wide, spot }
}


// the two mills: the house without its sails, the sails, and the hub they turn round (picture points). Quiet motion keeps the old still picture
const SAILS = { mill: ['wk_mill0', 'wk_millsail', 48, 52, 0.42], farm: ['wk_farm0', 'wk_farmsail', 99, 26, 0.6] }
const AFLOAT = new Set(['boat', 'flatboat'])
/** the paving of the crystal city: the same stones, pale and cool */
const marble = (im) => { if (!im) return im; const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const r = p[i], q = p[i + 1], b = p[i + 2]; if (!p[i + 3] || q > b + 12 || r > b + 14) continue; const l = Math.min(1, (r * 0.3 + q * 0.5 + b * 0.2) / 150); p[i] = 92 + l * 112; p[i + 1] = 106 + l * 112; p[i + 2] = 146 + l * 98 } g.putImageData(d, 0, 0); return c }
const turning = (k) => { const T = SAILS[k]; if (!T || !motionOn().full) return null; const base = still(T[0]), sail = still(T[1]); return base && sail ? { base, sail, x: T[2], y: T[3], v: T[4] } : null }
export class Stage {
  constructor(cv, cb) { this.cv = cv; this.g = cv.getContext('2d'); this.cb = cb; this.t = 0; this.keys = {}; this.parts = []; this.nums = []; this.fl = []; this.speed = 1; this.shake = 0; this.me = { x: 0, y: 0, d: 1, v: 0, step: 0, foot: 1 }; this.trail = []; this.cam = null; this.packs = []; this.ents = []; this.folk = []; this.mates = []; this.fight = null; this.paused = false; this.safe = 1; this.raf = 0; this.last = 0; this.live = true; this.life = new Life(); this.loot = new Loot(); this.ear = {}
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop) }
  stop() { this.live = false; cancelAnimationFrame(this.raf); this.wake?.() }
  size(w, h, dpr) { this.W = Math.round(w * dpr); this.H = Math.round(h * dpr); this.dpr = dpr; this.ui = w >= 1400 && h >= 760 ? 1.28 : 1; this.cv.width = this.W; this.cv.height = this.H; const z = w < 700 ? 1.45 : h < 640 ? 1.6 : 2; const n = Math.max(1, Math.round(z * dpr)); this.steps = [n >= 4 ? Math.round(n / 2) : n > 1 ? n / 2 : 0.75, n >= 3 ? Math.round(n * 0.7) : n > 1 ? 1.5 : 1, n > 1 ? n : 1.5]; this.k0 = this.steps[this.zoom ?? 1]; this.kf = Math.max(1, Math.min(Math.round(n * 1.4), Math.floor(this.W / 214))); this.cam = null }
  /** the walk seen from farther or nearer: 0 far, 1 middle, 2 near (as it was until 31 Dec 2026). A fight frames itself */
  nearer(d) { this.zoom = cl(0, 2, (this.zoom ?? 1) + d); if (this.steps) this.k0 = this.steps[this.zoom]; return this.zoom }
  /** dodge: the part of the screen at the bottom that a panel covers (css px) */
  panel(px) { this.low = px }

  /* ---------- a map ---------- */
  load(id, at, { look = 1, shut = [], packs = [], ents = [], folk = [], mates = [], extra = [] } = {}) {
    if (this.m) this.finishDrops(); const m = build(id, look); this.m = m; this.life.load(m); this.ear = {}; this.nearKey = undefined; this.shut0 = shut; this.mates = mates; this.fight = null; this.parts = []; this.nums = []; this.out = false
    this.setEnts(ents, folk, extra, shut); const p = near(m, at.x, at.y, this.shut) || [at.x, at.y]; Object.assign(this.me, { x: p[0], y: p[1], v: 0, path: null, go: null, hold: null }); this.trail = Array.from({ length: 80 }, () => [p[0], p[1]]); this.cam = null; this.safe = 1.6; this.setPacks(packs); this.paint(m)
    this.tr = Object.assign(document.createElement('canvas'), { width: m.px, height: m.py }); this.tg = this.tr.getContext('2d')
  }
  setEnts(ents, folk, extra, shut) {
    const was = this.shut
    this.ents = ents; const old = Object.fromEntries(this.folk.map((f) => [f.id, f])); this.folk = folk.map((f) => ({ ...f, t: old[f.id]?.t ?? Math.random() * 5, ox: old[f.id]?.ox || 0, emo: old[f.id]?.emo })); this.extra = extra
    this.shut = [...shut, ...folk.map((f) => ({ x: f.x / 32, y: f.y / 32 - 0.1, w: 0.7, h: 0.35 })), ...ents.filter((e) => e.solid).map((e) => ({ x: e.x / 32, y: (e.y - 6) / 32, w: e.solid / 16, h: 0.5 })), ...extra.filter((e) => PROP[e.k]?.a).map((e) => ({ x: e.x / 32, y: (e.y - PROP[e.k].b / 2) / 32 - 0.1, w: (PROP[e.k].a * 2) / 32, h: PROP[e.k].b / 32 }))]
    // a house that has just gone up where he stands: he steps aside
    const a = this.me; if (was && this.m && !this.fight && walkable(this.m, a.x, a.y, was) && !walkable(this.m, a.x, a.y, this.shut)) { const p = near(this.m, a.x, a.y + 24, this.shut, 200) || near(this.m, a.x, a.y, this.shut, 320); if (p) { a.x = p[0]; a.y = p[1]; a.path = null; a.hold = null } }
  }
  /** the packs that stand here now; those that are there already keep their place */
  setPacks(list) {
    const old = Object.fromEntries(this.packs.map((p) => [p.id, p])); this.packs = list.map((p) => { if (old[p.id]) { const o = old[p.id]; o.glow = p.glow; o.mobs.forEach((q, i) => { q.glow = p.glow?.[i] }); return o }; const s = near(this.m, p.x * 32, p.y * 32, this.shut) || [p.x * 32, p.y * 32]; return { ...p, px: s[0], py: s[1], hx: s[0], hy: s[1], d: Math.random() < 0.5 ? 1 : -1, t: Math.random() * 2, vx: 0, vy: 0, leg: 0, seen: false, born: this.t, mobs: p.mons.map((id, i) => ({ id, glow: p.glow?.[i], x: s[0] + [0, 26, -24][i], y: s[1] + [0, 12, 16][i], d: 1, f: Math.random() * 8 })) } })
  }
  async paint(m) {
    const c = document.createElement('canvas'); c.width = m.px; c.height = m.py; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; const [base, water, stone, marks, bridge, broke, mud] = await Promise.all([pic(groundOf(m).tile), pic(groundOf(m).liquid), pic('dw_t_plaza'), pic('dw_marks16'), pic(m.bridgePic || 'wk_bridge'), pic('wk_bridge0'), m.bog ? pic('dw_t_mud') : null]); if (!this.live || !base) return; const paving = m.tint ? marble(stone) : stone
    const put = (t, i, x, y) => g.drawImage(t, (i % 4) * 32, (i >> 2) * 32, 32, 32, x * 32, y * 32, 32, 32); let s = m.seed * 131; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { put(base, tile(m.low, x, y), x, y); const q = tile(m.stone, x, y), w = tile(m.wet, x, y); if (q < 15) put(paving, q, x, y); if (mud && m.bog && w === 15) { const b = tile(m.bog, x, y); if (b < 15) put(mud, b, x, y) } if (w < 15) put(water, w, x, y) }
    const grit = groundOf(m).grit; if (grit) for (let i = 0; i < m.w * m.h * 0.7; i++) { const x = Math.floor(r() * m.px), y = Math.floor(r() * m.py); if (m.g[y >> 5]?.[x >> 5] !== ',') continue; g.fillStyle = grit[i % 2]; g.fillRect(x, y, 2 + (i % 3), 1); if (i % 4 === 0) g.fillRect(x + 1, y + 1, 2, 1) }
    const col = groundOf(m).blades; if (col) for (let i = 0; i < m.w * m.h * 0.9; i++) { const x = Math.floor(r() * m.px), y = Math.floor(r() * m.py); if (m.g[y >> 5]?.[x >> 5] !== '.') continue; g.fillStyle = col[i % 2]; g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2) }
    const K = groundOf(m).marks, was = []
    for (let i = 0; i < (m.w * m.h) / 3; i++) { const x = r() * m.px, y = r() * m.py, q = r(), at = (a, b) => m.g[Math.floor((y + b) / 32)]?.[Math.floor((x + a) / 32)], L = K[at(0, 0)]; if (!L || was.some(([a, b]) => Math.abs(a - x) < 74 && Math.abs(b - y) < 46) || ![[-24, -17], [24, -17], [-24, 17], [24, 17]].every(([a, b]) => at(a, b) === at(0, 0))) continue; const n = L[Math.floor(q * L.length)]; was.push([x, y]); g.globalAlpha = 0.85; g.drawImage(marks, (n % 8) * 48, (n >> 3) * 34, 48, 34, Math.round(x) - 24, Math.round(y) - 17, 48, 34); g.globalAlpha = 1 }
    if (bridge && broke) (m.bridge || []).forEach(([x, y, a, b], i) => { if (a > b) { g.save(); g.translate(x * 32 + a * 16, y * 32 + b * 16); g.rotate(Math.PI / 2); g.drawImage(bridge, -(b * 32 + 8) / 2, -(a * 32) / 2, b * 32 + 8, a * 32); g.restore(); return } const im = i && this.broken && m.id === 'f1' ? broke : bridge; g.drawImage(im, Math.round(x * 32 + a * 16 - im.width / 2), Math.round(y * 32 + b * 16 - im.height / 2)) })
    if (m.deck) { const j = await pic('ld_jetty'); if (j) for (const [x, y, a] of m.deck) g.drawImage(j, x * 32 + 4, y * 32 - 6, a * 32 - 8, 45) }
    if (this.m === m) this.ground = c
  }

  /* ---------- hands ---------- */
  toWorld(cx, cy) { const c = this.cam || { x: 0, y: 0, k: 1 }; return [(cx * this.dpr - c.x) / c.k, (cy * this.dpr - c.y) / c.k] }
  toScreen(x, y) { const c = this.cam || { x: 0, y: 0, k: 1 }; return { x: (x * c.k + c.x) / this.dpr, y: (y * c.k + c.y) / this.dpr } }
  down(cx, cy, stick = false) {
    if (this.rod) { this.rod.down(...this.toWorld(cx, cy)); return }
    if (this.fight) {
      const [x, y] = this.toWorld(cx, cy); let b = null
      for (const u of this.fight.S.units) {
        const v = this.fight.V[u.id]; if (!v || v.gone || v.dead) continue
        const h = v.big ? 100 : u.parts ? 94 : 54, dx = Math.abs(v.x - x), dy = v.y - h / 2 - y
        if (u.parts) {
          const scale = v.big ? 1 : this.fight.wide ? 0.65 : 0.78, dir = mirrorMon(u.mon, v.glow) ? -1 : 1
          for (const q of u.parts) if (q.hp) {
            const [px, py] = partPosition(q, u.rooted ? 1 : 0), dist = Math.hypot(v.x + dir * (px - 64) * scale - x, v.y + (py - 128) * scale + (v.big ? 8 : 5) - y)
            if (dist < 24 * scale) { this.cb.onUnit?.(u.id, q.id); return }
          }
        }
        if (dx < h * 0.57 && Math.abs(dy) < h / 2 + 12 && (!b || dx < b[1])) b = [u.id, dx]
      }
      this.cb.onUnit?.(b?.[0] || null); return
    }
    if (this.paused) return; this.me.hold = { x: cx, y: cy, t: performance.now(), stick, ox: cx, oy: cy }; this.me.go = null
  }
  move(cx, cy) {
    const h = this.me.hold
    if (!h) return
    h.x = cx; h.y = cy
    if (h.stick && Math.hypot(cx - h.ox, cy - h.oy) >= 9) h.drag = true
  }
  drawStick(g) {
    const h = this.me.hold
    if (!h?.drag || this.paused || this.rod || this.fight) return
    const dx = h.x - h.ox, dy = h.y - h.oy, k = 1 / Math.max(1, Math.hypot(dx, dy) / 32)
    g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.translate(h.ox, h.oy)
    g.lineWidth = 2; g.strokeStyle = '#ffffffdd'
    g.fillStyle = '#18102c55'; g.beginPath(); g.arc(0, 0, 51, 0, TAU); g.fill(); g.stroke()
    g.fillStyle = '#ffffff88'; g.beginPath(); g.arc(dx * k, dy * k, 20, 0, TAU); g.fill(); g.stroke()
    g.restore()
  }
  up(cx, cy) {
    if (this.rod) { this.rod.up(); return }
    const h = this.me.hold; this.me.hold = null; if (!h || h.drag || this.paused || this.fight || performance.now() - h.t > 240) return
    const [x, y] = this.toWorld(cx, cy), out = this.boardAt(cx * this.dpr, cy * this.dpr) || this.doorNear(x, y); if (out) { this.toDoor(out); return } const hit = [...this.ents, ...this.folk].map((e) => [e, Math.hypot(e.x - x, (e.y - (e.h || 40) / 2 - y) * 0.8)]).filter(([e, d]) => d < (e.wide || 34)).sort((a, b) => a[1] - b[1])[0]?.[0]
    if (hit) { this.goTo(hit); return } const p = findPath(this.m, [this.me.x, this.me.y], [x, y], this.shut); this.me.path = p?.length ? p : null; this.me.go = null; if (p) this.ping = { x, y, t: this.t }
  }
  goTo(e) { if (Math.hypot(e.x - this.me.x, e.y - this.me.y) < 44) { this.me.path = null; this.cb.onUse?.(e); return } const p = findPath(this.m, [this.me.x, this.me.y], [e.x, e.y + (e.reach ?? 14)], this.shut); this.me.path = p?.length ? p : null; this.me.go = p ? e.key : null }
  /** the board as it was last drawn (it is pushed into the picture at the edges) */
  boardAt(X, Y) { return (this.doors || []).find((o) => o.box && X >= o.box[0] && X <= o.box[2] && Y >= o.box[1] && Y <= o.box[3]) || null }
  /** a way out is large to the finger: its board and the ground before it */
  doorNear(x, y) { for (const o of this.doors || []) { const [a, b] = doorAt(this.m, o.e), v = o.e.side === 'N' || o.e.side === 'S'; if (Math.abs(x - a) < (v ? 72 : 46) && Math.abs(y - b) < (v ? 46 : 72)) return o } return null }
  toDoor(o) { const [x, y] = doorAt(this.m, o.e), p = findPath(this.m, [this.me.x, this.me.y], [x, y], this.shut); this.me.path = p?.length ? p : null; this.me.go = null; if (p) this.ping = { x, y, t: this.t } }
  key(k, on) { this.keys[k] = on; if (on) { this.me.path = null; this.me.go = null } }
  let() { this.keys = {}; this.me.hold = null; this.me.path = null; this.me.v = 0; this.moving = false; this.cv.removeAttribute?.('data-moving') }

  /* ---------- the walk ---------- */
  step(dt) {
    if (this.rod) { this.rod.step(dt, this); return }
    const a = this.me, m = this.m, full = motionOn().full; this.safe = Math.max(0, this.safe - dt); let dx = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0), dy = (this.keys.d ? 1 : 0) - (this.keys.u ? 1 : 0), run = !!this.keys.run || (dx || dy ? (a.kt = (a.kt || 0) + dt) > 0.7 : (a.kt = 0, false))
    // A short tap still goes to a world point. A thumb drag is relative to its origin.
    const hold = a.hold
    if (!dx && !dy && hold?.stick && (hold.drag || performance.now() - hold.t > 240)) {
      hold.drag = true; a.path = null
      const vx = hold.x - hold.ox, vy = hold.y - hold.oy, length = Math.hypot(vx, vy)
      if (length > 7) { dx = vx; dy = vy; run = length >= 32 }
    } else if (!dx && !dy && a.hold && !hold.stick && performance.now() - a.hold.t > 150) { const [x, y] = this.toWorld(a.hold.x, a.hold.y), vx = x - a.x, vy = y - (a.y - 14); if (Math.hypot(vx, vy) > 12) { dx = vx; dy = vy; a.path = null; a.go = null; run = Math.hypot(vx, vy) > 74 } }
    if (!dx && !dy && a.path) { while (a.path.length > 1 && Math.hypot(a.path[0][0] - a.x, a.path[0][1] - a.y) < 9) a.path.shift(); const p = a.path[0], vx = p[0] - a.x, vy = p[1] - a.y; if (Math.hypot(vx, vy) < 5) { a.path.shift(); if (!a.path.length) { a.path = null; if (a.go) { const e = [...this.ents, ...this.folk].find((q) => q.key === a.go); a.go = null; if (e && Math.hypot(e.x - a.x, e.y - a.y) < 70) this.cb.onUse?.(e) } } } else { dx = vx; dy = vy; run = a.path.length > 5 } }
    const moving = !!(dx || dy)
    if (this.moving !== moving) { this.moving = moving; this.cv.toggleAttribute?.('data-moving', moving) }
    const now = Date.now(), G = this.gear || {}, on0 = underfoot(m, a.x, a.y), on = (on0 === 'mud' && G.boots > now) || (on0 === 'ice' && G.cloak > now) ? null : on0, wind = G.veil > now ? 0 : windAt(m, this.t), hand = !a.path; if (on !== a.on) { a.on = on; if (on) this.cb.onGround?.(on) }
    if (on === 'ice' && hand) { const l = Math.hypot(dx, dy) || 1, e = Math.min(1, dt * 2.1); a.gx = (a.gx || 0) + (dx / l - (a.gx || 0)) * (dx || dy ? e : e * 0.35); a.gy = (a.gy || 0) + (dy / l - (a.gy || 0)) * (dx || dy ? e : e * 0.35); if (Math.hypot(a.gx, a.gy) > 0.12) { dx = a.gx; dy = a.gy; run = true } } else { const l = Math.hypot(dx, dy) || 1; a.gx = dx / l; a.gy = dy / l }
    const d = Math.hypot(dx, dy), to = d ? (run ? RUN : WALK) * (a.ride ? 1.42 : 1) * (on === 'mud' ? 0.55 : on === 'ice' ? Math.min(1.15, hand ? 0.4 + Math.hypot(a.gx, a.gy) * 0.75 : 1) : 1) * (wind && Math.abs(dx) > Math.abs(dy) * 0.5 ? (Math.sign(dx) === wind ? 1.35 : 0.75) : 1) : 0; a.v += (to - a.v) * Math.min(1, dt * (d ? 10 : 18)); a.run = a.v > WALK + 18
    if (d) {
      const v = a.v * dt, mx = (dx / d) * v, my = (dy / d) * v * 0.88, ok = (x, y) => walkable(m, x, y, this.shut); let moved = false
      if (ok(a.x + mx, a.y + my)) { a.x += mx; a.y += my; moved = true } else if (ok(a.x + mx, a.y) && Math.abs(mx) > 0.15) { a.x += mx; moved = true } else if (ok(a.x, a.y + my) && Math.abs(my) > 0.15) { a.y += my; moved = true }
      else for (const o of [4, -4, 8, -8, 12, -12]) { const h = Math.abs(dx) > Math.abs(dy); if (h ? ok(a.x + Math.sign(dx) * 10, a.y + o) && ok(a.x, a.y + Math.sign(o) * v * 0.7) : ok(a.x + o, a.y + Math.sign(dy) * 10) && ok(a.x + Math.sign(o) * v * 0.7, a.y)) { if (h) a.y += Math.sign(o) * v * 0.7; else a.x += Math.sign(o) * v * 0.7; moved = true; break } }
      if (moved) { a.stuck = 0; const l = this.trail[0]; if (Math.hypot(a.x - l[0], a.y - l[1]) > 4) { this.trail.unshift([a.x, a.y]); this.trail.length = 80 } a.leg = (a.leg || 0) + v; a.step += v; if (a.step > (a.run ? 40 : 30)) { a.step = 0; a.foot *= -1; const q = m.g[Math.floor(a.y / 32)]?.[Math.floor(a.x / 32)], gr = on === 'mud' ? 'mud' : on === 'ice' ? 'ice' : m.set === 'snow' ? 'snow' : q === '#' ? 'stone' : q === '=' ? 'wood' : groundOf(m).foot === 'stone' ? 'stone' : q === ',' ? 'dirt' : groundOf(m).foot; sfx(`step_${gr}`); if (gr === 'dirt') { this.tg.fillStyle = 'rgba(30,14,10,.32)'; this.tg.fillRect(Math.round(a.x + a.foot * 3) - 2, Math.round(a.y) - 3, 3, 3) } if (a.run && full) this.dust(a.x - Math.sign(dx) * 6, a.y - 1, 2, gr === 'grass' ? '#5fae7a' : '#b79a80') } } else if ((a.stuck = (a.stuck || 0) + dt) > 0.5) { a.path = null; a.stuck = 0 }
      if (Math.abs(dx) > Math.abs(dy) * 0.35) a.d = dx < 0 ? -1 : 1; a.face = Math.atan2(dy, dx)
      const e = exitAt(m, a.x, a.y); if (e && !this.out) { if (this.cb.onExit?.(e, this.t - (this.no || -9) > 2.6) === false) { a.path = null; a.go = null; if (this.t - (this.no || -9) > 2.6) this.no = this.t; const [qx, qy] = doorAt(m, e), l = near(m, e.side === 'W' ? qx + 40 : e.side === 'E' ? qx - 40 : a.x, e.side === 'N' ? qy + 34 : e.side === 'S' ? qy - 34 : a.y, this.shut); if (l) { a.x = l[0]; a.y = l[1] } a.v = 0 } else this.out = true }
      for (const o of m.things) if (SOFT.has(o.k)) { const on = Math.abs(o.x - a.x) < 22 && a.y > o.y - 20 && a.y < o.y + 10; if (on && !o.on) { o.rus = this.t; sfx('rustle'); if (full) this.leaf(o.x, o.y - 16, 4, groundOf(m).leaves) } o.on = on }
    }
    a.hid = !a.run && m.things.some((o) => HIDE.has(o.k) && Math.abs(o.x - a.x) < 24 && a.y > o.y - 24 && a.y < o.y + 10)
    this.sand = stormAt(m, this.t); if (this.sand > 0.5 && !this.sandy) { this.sandy = true; this.cb.onGround?.('storm') } else if (!this.sand) this.sandy = false
    if (m.vents) m.vents.forEach(([x, y], i) => { const v = ventAt(i, this.t), o = (this.vs ??= {}), X = x * 32, Y = y * 32; if (v !== o[i]) { o[i] = v; const near0 = Math.hypot(X - a.x, Y - a.y) < 260; if (v === 'warn' && near0) sfx('hiss'); if (v === 'fire') { this.strip('flamepillar', X, Y - 26, 64, 620); if (near0) sfx('flare'); this.burnt = null } } if (v === 'fire' && !this.burnt && !(this.gear?.ration > Date.now()) && this.safe <= 1 && Math.hypot(X - a.x, (Y - a.y) * 1.2) < VENT.near) { this.burnt = 1; this.shake = 0.6; const n = near(m, a.x + (a.x < X ? -30 : 30), a.y + 14, this.shut, 40); if (n) { a.x = n[0]; a.y = n[1] } a.path = null; this.cb.onVent?.() } })
    if (m.doors2 && this.t - (this.gone || -9) > 1.4) for (const [x, y, u, v] of m.doors2) for (const [p, q, X, Y] of [[x, y, u, v], [u, v, x, y]]) if (Math.hypot(p * 32 - a.x, q * 32 + 8 - a.y) < 17) { const n = near(m, X * 32, Y * 32 + 44, this.shut) || [X * 32, Y * 32 + 44]; this.strip('teleportcircle', a.x, a.y - 18, 70, 520); a.x = n[0]; a.y = n[1]; a.path = null; a.hold = null; this.trail = Array.from({ length: 80 }, () => [n[0], n[1]]); this.ms = {}; this.cam = null; this.gone = this.t; this.safe = Math.max(this.safe, 1.2); this.strip('teleportcircle', a.x, a.y - 18, 70, 620); sfx('warp') }
    for (const p of this.packs) this.roam(p, dt)
    const list = [...this.ents.filter((e) => e.act), ...this.folk]; let best = null, bd = 48; for (const e of list) { const q = Math.hypot(e.x - a.x, (e.y - a.y) * 0.9) - (e.near || 0); if (q < bd) { bd = q; best = e } } if ((best?.key || null) !== this.nearKey) { this.nearKey = best?.key || null; this.cb.onNear?.(best) }
    for (const e of this.ents) if (e.pass && Math.hypot(e.x - a.x, e.y - a.y) < 34) this.cb.onPass?.(e)
  }
  roam(p, dt) {
    const a = this.me, w = way(p.mons[0]), far = Math.hypot(a.x - p.px, a.y - p.py), front = (a.x - p.px) * p.d > -10, tired = p.calm > 0; if (tired) p.calm -= dt; if (p.lure) { p.seen = false; const vx = p.lure[0] - p.px, vy = p.lure[1] - p.py, l = Math.hypot(vx, vy); p.vx = l > 14 ? (vx / l) * 90 : 0; p.vy = l > 14 ? (vy / l) * 78 : 0; if (l < 16) p.d = a.x > p.px ? -1 : 1 }
    const sight = p.kind === 'boss' || p.sleeps || tired || p.lure ? 0 : a.hid ? (p.seen ? 64 : 34) : p.seen ? w.see * 1.35 : front ? w.see : a.run ? 86 : 44, blur = 1 - 0.6 * (this.sand || 0), sees = this.safe <= 0 && far < sight * blur && Math.hypot(p.px - p.hx, p.py - p.hy) < 210
    if (sees && !p.seen) { p.seen = true; p.t = w.shy ? 0.3 : 0.42; p.vx = p.vy = 0; p.saw = this.t; sfx('alert') } if (!sees && p.seen) { p.seen = false; p.t = 0.6 }
    p.t -= dt
    if (!p.lure) {
      if (p.seen && p.t <= 0) { const s = w.shy ? -1 : 1; p.vx = (s * (a.x - p.px) / (far || 1)) * w.v; p.vy = (s * (a.y - p.py) / (far || 1)) * w.v * 0.88 }
      else if (p.t <= 0 && !p.sleeps && p.kind !== 'boss') { if (p.round && Math.random() < 0.8) { p.at = ((p.at || 0) + (Math.hypot(p.round[p.at || 0][0] * 32 - p.px, p.round[p.at || 0][1] * 32 - p.py) < 30 ? 1 : 0)) % p.round.length; const q = p.round[p.at], vx = q[0] * 32 - p.px, vy = q[1] * 32 - p.py, l = Math.hypot(vx, vy) || 1; p.vx = (vx / l) * 40; p.vy = (vy / l) * 34; p.t = 0.7 } else { const home = Math.hypot(p.hx - p.px, p.hy - p.py) > (p.r || 2) * 32, an = home && !p.round ? Math.atan2(p.hy - p.py, p.hx - p.px) : Math.random() * TAU, rest = !home && Math.random() < 0.5; p.vx = rest ? 0 : Math.cos(an) * 30; p.vy = rest ? 0 : Math.sin(an) * 24; p.t = 0.8 + Math.random() * 1.8 } }
    }
    const nx = p.px + p.vx * dt, ny = p.py + p.vy * dt; if (walkable(this.m, nx, ny, this.shut)) { p.px = nx; p.py = ny } else if (walkable(this.m, nx, p.py, this.shut)) p.px = nx; else if (walkable(this.m, p.px, ny, this.shut)) p.py = ny; else { p.vx = p.vy = 0; if (!p.seen) p.t = 0 }
    if (Math.abs(p.vx) > 4) p.d = p.vx > 0 ? 1 : -1; const mv = Math.hypot(p.vx, p.vy); p.leg += mv * dt
    p.mobs.forEach((o, i) => { const tx = p.px + [0, -p.d * 24, p.d * 6][i], ty = p.py + [0, 13, 20][i], vx = tx - o.x, vy = ty - o.y, l = Math.hypot(vx, vy), s = i ? Math.min(l, Math.max(46, mv * 1.05) * dt) : l; if (l > 0.5) { const x = o.x + (vx / l) * s, y = o.y + (vy / l) * s; if (!i || walkable(this.m, x, y, [])) { o.x = x; o.y = y } } o.d = p.d; o.on = mv > 5 || l > 4 })
    if (this.safe <= 0 && p.mobs.some((o) => Math.hypot(o.x - a.x, (o.y - a.y) * 1.15) < (p.kind === 'boss' ? 58 : 25))) { this.safe = 99; this.me.path = null; this.me.hold = null; const back = !p.seen && (p.sleeps || p.lure || a.hid || !front || w.shy); this.cb.onTouch?.(p, p.kind === 'boss' ? null : back ? 'us' : p.seen && !w.shy && !front ? null : p.seen && !w.shy ? (a.v < 30 ? 'foe' : null) : 'us') }
  }
  lure(p) { const d = this.me.d; p.lure = near(this.m, this.me.x + d * 74, this.me.y, this.shut) || [this.me.x, this.me.y]; p.sleeps = false }

  /* ---------- small things that fly ---------- */
  dust(x, y, n, c) { for (let i = 0; i < n; i++) this.parts.push({ k: 'dot', x, y, vx: (Math.random() - 0.5) * 26, vy: -8 - Math.random() * 16, g: 30, s: 2 + Math.random() * 2, c, life: 0.4, max: 0.4 }) }
  leaf(x, y, n, cs) { for (let i = 0; i < n; i++) this.parts.push({ k: 'dot', x: x + (Math.random() - 0.5) * 24, y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, g: 130, s: 2, c: cs[i % cs.length], life: 0.6, max: 0.6 }) }
  chips(x, y, n, cs, v = 90) { if (!motionOn().full) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.parts.push({ k: 'dot', x, y, vx: Math.cos(a) * v * (0.4 + Math.random()), vy: Math.sin(a) * v * (0.4 + Math.random()) - 40, g: 260, s: 1 + Math.floor(Math.random() * 3), c: cs[i % cs.length], life: 0.55, max: 0.55 }) } }
  strip(name, x, y, z = 64, ms = 520, o = {}) { this.parts.push({ k: 'gv', name: `gv/${name}`, x, y, z, life: ms / 1000, max: ms / 1000, ...o }); still(`gv/${name}`) }
  px(list) { for (const p of list) this.parts.push({ ...p, k: 'px', ms: p.life, mm: p.max, life: p.life / 1000 + 0.4, max: 1 }) }
  num(x, y, text, kind = 'hit', big = 1) { this.nums.push({ x: x + (Math.random() - 0.5) * 8, y, text: String(text), kind, big, t: this.t }) }
  word(x, y, text, c = '#fde68a', big = 1) { this.nums.push({ x, y, word: text, c, big, t: this.t, intro: this.quiet }) }

  // Drain the same pieces that would have arrived by flight. The pickup queue
  // pauses behind fights and sheets, unlike a temporary message.
  finishDrops() {
    const pet = this.loot.pet?.enabled, left = this.loot.rest()
    this.loot.activity(this)
    if (pet) { for (const p of left.sort((a, b) => Number(!!a.rare) - Number(!!b.rare))) this.cb.onPick(p) }
    else if (left.length) this.cb.onRest?.(left)
  }

  /* ---------- the fight on the spot ---------- */
  begin(S, pack) {
    this.let()
    if (this.loot?.pet?.enabled) this.finishDrops()
    const a = this.me, m = this.m, big = pack?.kind === 'boss'; let cx = a.x + 24, cy = a.y; if (big) { cx = a.x + 14; cy = Math.max(a.y, pack.py + 34) } const rim = Math.max(118 + (this.W * 0.05) / this.kf, Math.min((this.W * 0.3) / this.kf, m.px / 2 - 20)); /* leaning in must not push anybody over the edge of the picture */ cx = cl(rim, m.px - rim, cx); cy = cl(96, m.py - 96, cy)
    // nobody fights in the water or in a tree: the nearest middle whose places are free
    const layout = formation(S), spots = S.units.map(layout.spot), cost = (x, y) => spots.reduce((n, q) => { const px = x + q[0], py = y + q[1]; return n + (walkable(m, px, py, this.shut) ? 0 : m.g[Math.floor((py - 4) / 32)]?.[Math.floor(px / 32)] === '~' ? 3 : 1) }, 0)
    let best = [cost(cx, cy) * 26, cx, cy]; for (let dy = -96; dy <= 96; dy += 16) for (let dx = -112; dx <= 112; dx += 16) { const x = cx + dx, y = cy + dy; if (x < rim || x > m.px - rim || y < 96 || y > m.py - 96) continue; const q = cost(x, y) * 26 + Math.hypot(dx, dy); if (q < best[0]) best = [q, x, y] } [, cx, cy] = best
    const V = {}; S.units.forEach((u) => { const from = u.side === 'us' ? this.spotOf(u.id) : pack?.mobs[+u.id.slice(1)] || { x: cx + 60, y: cy }; V[u.id] = this.view(u, from, layout, cx, cy) }); this.fight = { S, V, wide: layout.wide, cx, cy, pack, t: this.t, target: signOf(S)?.id || S.units.find((u) => u.side === 'foe')?.id, dim: 0 }; a.v = 0; for (const id in V) V[id].in = this.t
  }
  // A call or split can change the formation after the camera has settled.
  join(u, from) {
    const f = this.fight, layout = formation(f.S)
    f.wide = layout.wide
    for (const v of Object.values(f.V)) if (!v.gone && !v.dead && v.u.hp > 0) {
      const [x, y] = layout.spot(v.u)
      v.hx = f.cx + x; v.hy = f.cy + y; this.home(v.u.id)
    }
    f.V[u.id] = this.view(u, from, layout, f.cx, f.cy); return f.V[u.id]
  }
  view(u, from, layout, cx, cy) {
    const big = !!bigOf(u.mon), P = layout.spot(u)
    return { u, x: from.x, y: from.y, fx: from.x, fy: from.y, tx: cx + P[0], ty: cy + P[1], hx: cx + P[0], hy: cy + P[1], act: 'idle', at: 0, hp: u.hp, sh: u.sh, a: 1, big, dz: Math.random() * 4 }
  }
  spotOf(id) { if (id === 'knight') return { x: this.me.x, y: this.me.y }; const i = this.mates.indexOf(id), p = this.trail[Math.min(79, 9 + i * 9)] || [this.me.x, this.me.y]; return { x: p[0], y: p[1] } }
  /** over: the party walks on, the pack that lost is gone */
  end(win) { const f = this.fight; if (!f) return; const h = f.V.knight; if (h && walkable(this.m, h.x, h.y, this.shut)) { this.me.x = h.x; this.me.y = h.y } this.trail = Array.from({ length: 80 }, (_, i) => { const id = this.mates[Math.floor((i - 5) / 9)], v = id && f.V[id]; return v ? [v.x, v.y] : [this.me.x, this.me.y] }); if (win) this.packs = this.packs.filter((p) => p !== f.pack); else if (f.pack) { if (f.pack.all) { f.pack.mobs = f.pack.all; delete f.pack.all } f.pack.calm = 4; f.pack.seen = false; f.pack.lure = null } this.fight = null; this.push = null; this.safe = 2.4 }
  /** the camera leans in to somebody while a blow is on its way; null = back */
  lean(id, z = 1.1) { const v = id && this.fight?.V[id]; this.push = v ? { z, x: (v.hx - this.fight.cx) * 0.34, y: (v.hy - this.fight.cy) * 0.2 } : null }
  /** the moment of the blow: the picture stands still, then goes on; heavier and better hits stand longer */
  impact(grade = 0, heavy = 0) { if (!motionOn().full) return; const now = performance.now(), ms = [45, 70, 105][grade] + heavy * 25; this.stopTo = now + ms; if (this.lens) this.lens.z += [0.01, 0.035, 0.07][grade]; this.shake = Math.max(this.shake, [0.35, 0.6, 0.95][grade] + heavy * 0.2); if (grade === 2) { this.slowTo = now + ms + 150; this.flash = now + 55 } }
  /** poses for the beat, on the real clock */
  windup(id, ms) { const v = this.fight?.V[id]; if (v) { v.act = 'wind'; v.at = this.t; v.dur = ms / 1000 } }
  dashTo(id, x, y, ms = 0) { const go = () => { const v = this.fight?.V[id]; if (v) { v.tx = x; v.ty = y; v.back = 0 } }; ms ? setTimeout(go, ms) : go() }
  home(id) { const v = this.fight?.V[id]; if (v) { v.tx = v.hx; v.ty = v.hy; v.back = 0 } }
  wait(ms) { return new Promise((ok) => setTimeout(ok, ms / this.speed)) }
  pose(id, act, ms = 520) { const v = this.fight?.V[id]; if (v) { v.act = act; v.at = this.t; v.dur = ms / 1000 / this.speed } }
  head(id) { const v = this.fight?.V[id]; return v ? this.toScreen(v.x, v.y - (v.big ? 96 : 50)) : null }
  mid(id) { const v = this.fight.V[id]; return [v.x, v.y - (v.big ? 44 : 24)] }
  /** a ring closes on the ones who are aimed at; the tap that meets it counts */
  ring(id, judge) { this.rg = { id, judge } }
  /** a step towards the other one, and back */
  lunge(id, to, far = 0.55) { const v = this.fight?.V[id], o = this.fight?.V[to]; if (!v || !o) return; v.tx = v.hx + (o.hx - v.hx) * far; v.ty = v.hy + (o.hy - v.hy) * far + 2; v.back = this.t + 0.42 / this.speed }

  /* ---------- drawing ---------- */
  loop(now) {
    if (!this.live) return; this.raf = requestAnimationFrame(this.loop); let dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; const slow = this.fight && now < (this.stopTo || 0) ? 0 : this.fight && now < (this.slowTo || 0) ? 0.3 : 1; dt *= slow; this.t += dt; this.ema = (this.ema ?? 0.016) * 0.97 + dt * 0.03; if (this.ema > 0.026) this.life.lite = true; else if (this.ema < 0.019) this.life.lite = false; if (this.m && this.W && !this.asleep) { if (!this.paused && !this.fight && !document.hidden) this.step(dt); if (!this.paused) this.loot.step(dt, this, (p) => { this.cb.onPick?.(p) }); this.life.step(this.paused ? 0 : dt, this); this.listen(); this.draw(dt) }
  }
  /** birds, water, wind: one sound of the place now and then, softer in a fight */
  listen() {
    if (this.t - (this.earT ?? 0) < 0.3 || this.paused || document.hidden) return; this.earT = this.t; const l = heard(this.life, this), on = new Set(l.map((x) => x[0])); for (const k of Object.keys(this.ear)) if (!on.has(k)) delete this.ear[k]
    for (const [k, a, b] of l) { this.ear[k] ??= this.t + (b > 6 ? Math.random() * a : 0.2); if (this.t >= this.ear[k]) { this.ear[k] = this.t + a + Math.random() * (b - a); if (!this.fight || k === 'amb_rain') sfx(k) } }
  }
  hearts(x, y) { this.word(x, y, '♥', '#fb7185') }
  camera(dt) {
    const band = ((this.signTop || 58) + 54 * this.ui) * this.dpr, high = this.H - band - (this.low || 0) * this.dpr
    const scale = Math.max(0.6, Math.min((high - 32 * this.dpr) / 186, this.W / (this.fight?.wide ? 316 : 264), this.dpr * 3.3))
    const f = this.fight, a = this.me, k1 = f ? scale : this.rod ? this.steps?.[2] || this.k0 : this.k0, gx = f ? f.cx : this.rod ? this.rod.gx : a.x + a.d * 14 * Math.min(1, a.v / WALK), gy = f ? f.cy - 30 : this.rod ? this.rod.gy : a.y - 20, low = (f || this.rod ? this.low || 0 : this.sill || 0) * this.dpr, up = f ? band : (this.brow || 0) * this.dpr, H = this.H - low - up, m = this.m, lim = (g, whole, view, k) => f ? view / 2 - g * k : (whole * k <= view ? (view - whole * k) / 2 : Math.max(view - whole * k, Math.min(0, view / 2 - g * k)))
    if (!this.cam) this.cam = { k: k1, x: lim(gx, m.px, this.W, k1), y: up + lim(gy, m.py, H, k1) }; const c = this.cam, e = 1 - Math.exp(-dt * (f ? 6 : 9)), k = Math.abs(c.k - k1) < 0.02 ? k1 : c.k + (k1 - c.k) * e; if (k !== c.k) { const wx = (this.W / 2 - c.x) / c.k, wy = (up + H / 2 - c.y) / c.k; c.x = this.W / 2 - wx * k; c.y = up + H / 2 - wy * k; c.k = k } c.x += (lim(gx, m.px, this.W, k1) - c.x) * e; c.y += (up + lim(gy, m.py, H, k1) - c.y) * e
    // Near a map edge let the camera look past the last tile before the walker slips under a control.
    if (!f && !this.rod) {
      const d = this.dpr, wide = this.W >= 700 * d, center = (low + H + up) / 2
      const side = Math.min(this.W / 2, (wide ? 248 : 54) * d)
      c.x = cl(side, this.W - side, c.x + a.x * k) - a.x * k
      const top = Math.min(center, up + (wide ? 8 : 204) * d + 54 * k)
      const bottom = Math.max(center, this.H - (wide ? 24 : 144) * d - (this.safeBottom || 0) * d)
      c.y = cl(top, bottom, c.y + a.y * k) - a.y * k
    }
    this.shake = Math.max(0, this.shake - dt * 3.4); const s = motionOn().full ? this.shake * this.shake * 7 * this.dpr : 0, P = (this.lens ??= { z: 1, x: 0, y: 0 }), to = f && motionOn().full && this.push ? this.push : { z: 1, x: 0, y: 0 }, q = 1 - Math.exp(-Math.min(0.05, dt || 0.008) * 11); P.z += (to.z - P.z) * q; P.x += (to.x - P.x) * q; P.y += (to.y - P.y) * q; if (!f) { P.z = 1; P.x = P.y = 0 }
    const sx = this.W / 2, sy = up + H / 2, z = P.z; return { k: c.k * z, x: Math.round(sx + (c.x - sx) * z - P.x * c.k * z + (Math.random() - 0.5) * s), y: Math.round(sy + (c.y - sy) * z - P.y * c.k * z + (Math.random() - 0.5) * s) }
  }
  draw(dt) {
    const g = this.g, m = this.m, c = this.camera(dt), f = this.fight, t = this.t, a = this.me; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = groundOf(m).back; g.fillRect(0, 0, this.W, this.H); g.setTransform(c.k, 0, 0, c.k, c.x, c.y)
    const x0 = -c.x / c.k, y0 = -c.y / c.k, x1 = x0 + this.W / c.k, y1 = y0 + this.H / c.k, seen = (x, y, w, h) => x + w > x0 && x - w < x1 && y > y0 - 6 && y - h < y1
    if (this.ground) g.drawImage(this.ground, 0, 0); this.floor?.(g, x0, y0, x1, y1); if (this.tr) g.drawImage(this.tr, 0, 0); const F0 = this.life; F0.under(g, this, x0, y0, x1, y1)
    if (this.ping && t - this.ping.t < 0.5) { const u = (t - this.ping.t) / 0.5; g.fillStyle = `rgba(253,230,138,${1 - u})`; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(Math.round(this.ping.x + i * (4 + u * 6)) - 1, Math.round(this.ping.y + j * (3 + u * 4)) - 1, 3, 2) }
    if (f) f.dim = Math.min(1, f.dim + dt * 3)
    for (const p of this.parts) if (p.under) this.part(g, p)
    const L = [], fade = (o, w, h) => (!f || Math.abs(o.x - f.cx) > 128 + w / 2 || o.y < f.cy - 62 || o.y - h > f.cy + 74 ? 1 : 1 - (o.y > f.cy - 20 ? 0.88 : 0.62) * f.dim)
    const pet = !f && !this.rod && this.loot.pet
    const behind = (q, o, p) => q && q.x != null && q.y < o.y - p.b * 0.5 && q.y > o.y - p.h - 4 && Math.abs(q.x - o.x) < p.w / 2 + 7
    const thing = (o) => { if (o.k === 'decor') { if (seen(o.x, o.y, 60, 60)) L.push([o.y - 4, () => { const im = still(o.img), z = o.z || 44; if (im) { const h = Math.round((im.height * z) / im.width); g.globalAlpha = fade(o, z, h); g.drawImage(im, Math.round(o.x - z / 2), Math.round(o.y - h + 3), z, h); g.globalAlpha = 1 } }]); return } const p = PROP[o.k]; if (!seen(o.x, o.y, p.w, p.h)) return; L.push([o.y - (p.b ? p.b * 0.5 : SOFT.has(o.k) ? 6 : 0), () => { const im = still(p.img); if (!im) return; let al = fade(o, p.w, p.h); if (!f && p.h > 70 && (behind(a, o, p) || behind(pet, o, p))) al = Math.min(al, 0.22); g.globalAlpha = al; const gust = windAt(m, t), br = SWAY[o.k] ? F0.breeze(t, o.x) : 0, sw = SWAY[o.k] && motionOn().full ? (Math.sin(t * (gust ? 5 : 1.4 + br * 1.6) + o.x * 0.05 + o.y * 0.03) * (gust ? 0.7 : 0.75 + br * 0.5) - gust * 2.4 - br * 1.5) * [0, 0.013, 0.034, 0.08][SWAY[o.k]] + (o.rus && t - o.rus < 0.5 ? Math.sin((t - o.rus) * 30) * 0.16 * (1 - (t - o.rus) * 2) : 0) : 0; if (sw) { g.save(); g.translate(Math.round(o.x), Math.round(o.y)); g.transform(1, 0, sw, 1, 0, 0); g.drawImage(im, -Math.round(p.w / 2), -p.h + 3); g.restore() } else { const X = Math.round(o.x - p.w / 2), Y = Math.round(o.y - p.h + 3 + (AFLOAT.has(o.k) && motionOn().full ? Math.sin(t * 1.3 + o.x) * 1.6 : 0)), T = turning(o.k); if (T) { const z = T.sail.width / 2; g.drawImage(T.base, X, Y); g.save(); g.translate(X + T.x + 0.5, Y + T.y + 0.5); g.rotate(t * (T.v + (gust ? 1.6 : 0)) + o.x); g.drawImage(T.sail, -z, -z); g.restore() } else { const pop = o.plot != null && this.fresh?.[o.plot] ? Math.min(1, (t - this.fresh[o.plot]) / 0.5) : 1; if (pop < 1) { const e = pop < 0.7 ? pop / 0.7 * 1.12 : 1.12 - (pop - 0.7) / 0.3 * 0.12; g.drawImage(im, X, Math.round(o.y + 3 - p.h * e), p.w, Math.round(p.h * e)) } else g.drawImage(im, X, Y) } } g.globalAlpha = 1 }]) }
    m.things.forEach(thing); for (const l of m.doors2 || []) for (const [x, y] of [[l[0], l[1]], [l[2], l[3]]]) thing({ k: 'portal', x: x * 32, y: y * 32 }); for (const [x, y] of m.vents || []) thing({ k: 'vent', x: x * 32, y: y * 32 + 12 }); this.extra?.forEach(thing); for (const e of this.ents) if (e.warp) { if (seen(e.x, e.y, 80, 90)) L.push([e.y - 9, () => { g.globalAlpha = fade(e, 80, 78) * (!f && a.y < e.y - 16 && a.y > e.y - 82 && Math.abs(a.x - e.x) < 38 ? 0.5 : 1); this.stone(g, e); g.globalAlpha = 1 }]) } else if (e.prop) thing({ k: e.prop, x: e.x, y: e.y, rus: e.rus }); else if (e.pic && seen(e.x, e.y, 60, 60)) L.push([e.y, () => { const im = still(e.pic); if (im) { g.globalAlpha = fade(e, 40, 40); g.drawImage(im, Math.round(e.x - (e.w || im.width) / 2), Math.round(e.y - (e.h || im.height) + 3), e.w || im.width, e.h || im.height); g.globalAlpha = 1 } }])
    for (const q of this.folk) if (seen(q.x, q.y, 60, 60)) L.push([q.y, () => { q.t += dt; g.globalAlpha = f ? fade(q, 30, 48) : 1; this.shadow(g, q.x + (q.ox || 0), q.y, 13); const im = SHEETS[`${q.pic}_idle`] ? frame(`${q.pic}_idle`, Math.floor(q.t * 5)) : still(q.pic); if (im) { const s = 48 / im.height, flip = a.x < q.x; g.save(); g.translate(Math.round(q.x + (q.ox || 0)), Math.round(q.y + 2 - Math.abs(Math.sin(q.step || 0)) * 2)); if (q.pv ? q.pv < 0 : flip) g.scale(-1, 1); { const br = !SHEETS[`${q.pic}_idle`] && motionOn().full ? Math.round(Math.max(0, Math.sin(t * 2.1 + q.x))) : 0; g.drawImage(im, -im.width * s / 2, -48 + br, im.width * s, 48 - br) } g.restore() } g.globalAlpha = 1 }])
    F0.actors(L, g, this, x0, y0, x1, y1); this.stand?.(L, g, x0, y0, x1, y1); this.rod?.draw(L, g, this)
    if (!f) {
      for (const p of this.packs) for (const o of p.mobs) if (seen(o.x, o.y, 90, 130)) L.push([o.y, () => this.mob(g, p, o)])
      const bob = (x, y, id, w, i, d) => L.push([y, () => { this.shadow(g, x, y, 13); this.actor(g, id, w ? 'walk' : 'idle', w ? (a.leg / 12) + i * 2 : t * 5 + i, x, y, d) }])
      this.mates.forEach((id, i) => { const p = this.trail[Math.min(79, 9 + i * 9)], q = this.trail[Math.min(79, 11 + i * 9)], o = (this.md ??= {}), dx = p[0] - (q?.[0] ?? p[0]); if (Math.abs(dx) > 0.6) o[id] = dx > 0 ? 1 : -1; const s = (this.ms ??= {})[id] ??= { x: p[0], y: p[1] }; const still0 = a.v < 12; let gx = p[0], gy = p[1]; if (still0 && Math.hypot(p[0] - a.x, p[1] - a.y) < 34 + i * 18) { gx = a.x - a.d * [30, 26, 54, 66][i]; gy = a.y + [13, -11, 2, 20][i] } if (Math.hypot(gx - s.x, gy - s.y) > 160) { s.x = gx; s.y = gy } const e = 1 - Math.exp(-dt * 12), ox = s.x, oy = s.y; s.x += (gx - s.x) * e; s.y += (gy - s.y) * e; bob(s.x, s.y, id, Math.hypot(s.x - ox, s.y - oy) > dt * 24, i + 1, still0 ? a.d : o[id] || a.d) })
      this.loot.companion(L, g, this)
      if (!this.rod) L.push([a.y + 0.1, () => { this.shadow(g, a.x, a.y, 14); g.globalAlpha = a.hid ? 0.6 : 1; if (a.ride) this.rider(g, a); else this.actor(g, 'knight', a.v > 14 ? 'walk' : 'idle', a.v > 14 ? a.leg / 11 : t * 5, a.x, a.y, a.d); g.globalAlpha = 1 }])
    } else for (const u of f.S.units) { const v = f.V[u.id]; if (v) L.push([v.y, () => this.fighter(g, u, v, dt)]) }
    if (f) { L.push([f.cy - 62, () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(6,8,22,${0.34 * f.dim})`; g.fillRect(0, 0, this.W, this.H); g.setTransform(c.k, 0, 0, c.k, c.x, c.y) }]) }
    L.sort((p, q) => p[0] - q[0]); for (const [, d] of L) d(); if (!f) for (const o of this.doors || []) this.door(g, o)
    for (const p of this.parts) if (!p.under) this.part(g, p); this.parts = this.parts.filter((p) => { p.life -= dt; if (p.k === 'px') p.ms -= dt * 1000; if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt } return p.life > 0 && !(p.k === 'px' && p.ms <= 0) })
    if (m.vents || m.doors2) this.holes(g, m, t); this.weather(g, m, t, f); F0.over(g, this, x0, y0, x1, y1); if (this.flash > performance.now()) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, this.W, this.H); g.globalCompositeOperation = 'source-over'; g.setTransform(c.k, 0, 0, c.k, c.x, c.y) } this.light(g, c, m); g.setTransform(c.k, 0, 0, c.k, c.x, c.y); F0.glow(g, this, x0, y0, x1, y1); if (!f) this.loot.draw(g, this); if (f) this.signs(g, c, f); else if (!this.rod) { this.boards(g, c); this.marks(g, c) } this.above?.(g, c); this.numbers(g, c); if (m.lv >= 5 && !f) this.airship(g, c, m); if (this.swap) this.turn(g); if (this.me.hold?.drag) this.drawStick(g); if (this.mini && !f && (this.mt = (this.mt || 0) + 1) % 3 === 0) radar(this.mini, this)
  }
  /** the airship of the crystal city; it grows pale over the party, never in the way */
  airship(g, c, m) {
    const im = still('land_airship_big'); if (!im || !motionOn().full) return; const w = 150, h = Math.round((im.height * w) / im.width), way0 = m.px + 700, x = ((this.t * 15) % way0) - 350, y = 520 + Math.sin(this.t * 0.35) * 26 + Math.floor((this.t * 15) / way0) % 3 * 330, a = this.me; g.setTransform(c.k, 0, 0, c.k, c.x, c.y)
    g.fillStyle = 'rgba(8,10,40,.16)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y + 190), 62, 16, 0, 0, TAU); g.fill(); g.globalAlpha = Math.abs(a.x - x) < 130 && Math.abs(a.y - y) < 120 ? 0.35 : 0.96; g.drawImage(im, Math.round(x - w / 2), Math.round(y - h / 2), w, h); g.globalAlpha = 1
  }
  /** the town turns into its next look: the old picture falls away block by block from the middle outwards */
  grow(id, o) {
    const old = Object.assign(document.createElement('canvas'), { width: this.W, height: this.H }); old.getContext('2d').drawImage(this.cv, 0, 0); const cam = this.cam, a = { x: this.me.x, y: this.me.y }; this.load(id, a, o); this.cam = cam; this.swap = { im: old, t: this.t, ms: motionOn().full ? 2.1 : 0.3, n: 0 }; this.shake = motionOn().full ? 0.9 : 0
    return new Promise((r) => setTimeout(() => { this.swap = null; r() }, this.swap.ms * 1000 + 60))
  }
  turn(g) {
    const s = this.swap, u = (this.t - s.t) / s.ms, B = Math.round(20 * this.dpr), R = Math.hypot(this.W, this.H) / 2, r = u * u * (R + B * 5); g.setTransform(1, 0, 0, 1, 0, 0)
    for (let y = 0; y < this.H; y += B) for (let x = 0; x < this.W; x += B) { const d = Math.hypot(x + B / 2 - this.W / 2, y + B / 2 - this.H / 2) + ((x * 7 + y * 13) % 5) * B * 0.35; if (d > r + B * 2) g.drawImage(s.im, x, y, B, B, x, y, B, B); else if (d > r) { const q = (d - r) / (B * 2), z = Math.round(B * q); g.drawImage(s.im, x, y, B, B, x + (B - z) / 2, y + (1 - q) * B * 1.5, z, z) } }
  }
  /** breaths of fire that announce themselves, and violet gates */
  holes(g, m, t) {
    for (const [i, [x, y]] of (m.vents || []).entries()) { const v = ventAt(i, t), X = x * 32, Y = y * 32; if (v === 'warn') { const u = Math.sin(t * 22) > 0; g.fillStyle = u ? 'rgba(253,186,116,.95)' : 'rgba(239,68,68,.9)'; for (const [a, b, w, h] of [[-20, -3, 6, 4], [14, -3, 6, 4], [-3, -14, 6, 4], [-3, 7, 6, 4], [-14, -11, 5, 4], [9, -11, 5, 4], [-14, 4, 5, 4], [9, 4, 5, 4]]) g.fillRect(Math.round(X + a), Math.round(Y + b), w, h) } }
    for (const l of m.doors2 || []) for (const [x, y] of [[l[0], l[1]], [l[2], l[3]]]) this.tag(g, 'gv/teleportcircle', x * 32, y * 32 - 34, 46, 0.55)
  }
  /** streaks of wind, sand in the air */
  weather(g, m, t, f) {
    const gust = f ? 0 : windAt(m, t), sand = f ? 0 : stormAt(m, t), c = this.cam; if ((!gust && !sand) || !c) return; const x0 = -c.x / c.k, y0 = -c.y / c.k, w = this.W / c.k, h = this.H / c.k, full = motionOn().full
    if (gust && full) { g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 16; i++) { const u = (t * (0.5 + (i % 4) * 0.08) + i * 0.137) % 1, X = x0 + (gust > 0 ? u : 1 - u) * (w + 60) - 30, Y = y0 + ((i * 97) % 100) / 100 * h + Math.sin(u * 7 + i) * 6; g.fillRect(Math.round(X), Math.round(Y), 14 + (i % 3) * 7, 1); if (i % 3 === 0) { g.fillStyle = '#f9a8d4'; g.fillRect(Math.round(X + 4), Math.round(Y + 9), 3, 2); g.fillStyle = 'rgba(255,255,255,.55)' } } }
    if (sand) { g.fillStyle = `rgba(214,160,88,${0.42 * sand})`; g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8); if (full) { g.fillStyle = `rgba(255,236,190,${0.8 * sand})`; for (let i = 0; i < 70; i++) { const u = (t * (0.9 + (i % 5) * 0.16) + i * 0.071) % 1; g.fillRect(Math.round(x0 + (1 - u) * (w + 40)), Math.round(y0 + (((i * 61) % 100) / 100) * h + u * 18), 5 + (i % 4) * 3, 1) } } }
  }
  /** the ground before a way out: arrows that run to the edge */
  door(g, o) {
    const [x, y] = doorAt(this.m, o.e), v = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[o.e.side], full = motionOn().full
    for (let i = 0; i < 3; i++) { const u = full ? ((this.t * 0.8 + i / 3) % 1) : i / 3, q = 34 - u * 44, X = Math.round(x - v[0] * q), Y = Math.round(y - v[1] * q * 0.9); g.globalAlpha = Math.sin(Math.min(1, u + 0.12) * Math.PI) * 0.95; for (const [c, d] of [['#1b1030', 2], [o.lock ? '#94a3b8' : '#fde047', 0]]) { g.fillStyle = c; for (let j = 0; j < 7; j++) { const w = 4 + d, a = j * 3; if (v[1]) { g.fillRect(X - a - 3 - d / 2, Y - v[1] * a * 0.6 - d / 2, 4 + d, w); g.fillRect(X + a - d / 2, Y - v[1] * a * 0.6 - d / 2, 4 + d, w) } else { g.fillRect(X - v[0] * a * 0.6 - d / 2, Y - a - 3 - d / 2, w, 4 + d); g.fillRect(X - v[0] * a * 0.6 - d / 2, Y + a - d / 2, w, 4 + d) } } } }
    g.globalAlpha = 1
  }
  /** a warp stone: asleep while nobody has been here, awake its crystal turns */
  stone(g, e) { const im = still('wk_warp'); if (!im) return; const n = e.awake ? 1 + (motionOn().full ? Math.floor(this.t * 5) % 4 : 0) : 0, w = im.width / 5; g.drawImage(im, n * w, 0, w, 78, Math.round(e.x - w / 2), Math.round(e.y - 75), w, 78) }
  /** the party turns into light and goes up, or comes down; resolves when it is over */
  beamUp(out, x = this.me.x, y = this.me.y) { const full = motionOn().full, ms = full ? 0.46 : 0.16; this.let(); this.beam = { t: this.t, ms, out }; sfx('warp'); if (full) for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU; this.parts.push({ k: 'dot', x: x + Math.cos(a) * (10 + (i % 5) * 7), y: y + Math.sin(a) * (5 + (i % 4) * 3), vx: 0, vy: -50 - (i % 7) * 26, g: -60, s: 2 + (i % 3), c: ['#5eead4', '#99f6e4', '#0d9488', '#f0fdfa'][i % 4], life: 0.42 + (i % 5) * 0.07, max: 0.6 }) } return new Promise((r) => setTimeout(() => { this.beam = null; r() }, ms * 1000 / (this.speed || 1))) }
  /** and a board with the name of the place behind it */
  boards(g, c) {
    const D = this.dpr * this.ui; g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'
    this.aimBoard = false
    for (const o of this.doors || []) {
      o.box = null
      const [x, y] = doorAt(this.m, o.e), X0 = x * c.k + c.x, Y0 = y * c.k + c.y
      if (X0 < -90 * D || Y0 < -60 * D || X0 > this.W + 90 * D || Y0 > this.H + 60 * D) continue
      const side = o.e.side, aimed = this.aim?.x === x && this.aim.y === y
      if (aimed) this.aimBoard = true
      g.font = `700 ${13 * D}px "IBM Plex Sans Thai", system-ui, sans-serif`
      const t = `ไป${o.th}` + (aimed ? { N: ' ▲', E: ' ▶', S: ' ▼', W: ' ◀' }[side] : '')
      const w = Math.max(g.measureText(t).width, o.lock ? g.measureText(o.lock).width : 0) + 22 * D, h = (o.lock ? 40 : 28) * D
      const X = cl(w / 2 + 8 * D, this.W - w / 2 - 8 * D, X0)
      // The board and its hit area move together. Leave space for portraits and the compass.
      const wide = this.W >= 700 * this.dpr, short = wide && this.H <= 520 * this.dpr
      const atLeft = X - w / 2 < (short ? 56 : 214) * D, atRight = X + w / 2 > this.W - (wide ? 188 : 136) * D
      const pad = atRight ? (short ? 154 : 188) : atLeft ? (short ? 174 : 70) : 8
      const hit = Math.max(22 * D, h / 2 + 6 * D)
      const msg = this.notice, under = msg?.height && X + w / 2 + 6 * D > msg.left * this.dpr && X - w / 2 - 6 * D < msg.right * this.dpr
      const lo = Math.max((this.brow || 0) * this.dpr + pad * D, under ? (msg.bottom + 6) * this.dpr : 0) + hit
      const tools = this.tools
      const aboveTools = tools && X + w / 2 + hit > tools.left * this.dpr && X - w / 2 - hit < tools.right * this.dpr
      const hi = Math.min(this.H - ((this.sill || 0) + 10) * this.dpr, aboveTools ? (tools.top - 6) * this.dpr : Infinity) - hit
      let Y = cl(lo, hi, Y0 + { N: 46, S: -56, W: -46, E: -46 }[side] * c.k * 0.8)
      const mx = this.me.x * c.k + c.x, my = this.me.y * c.k + c.y
      if (Math.abs(mx - X) < w / 2 + 26 * c.k && Y + hit > my - 54 * c.k && Y - hit < my + 8 * c.k) {
        const above = my - 58 * c.k - hit, below = my + 12 * c.k + hit
        if (above >= lo) Y = above
        else if (below <= hi) Y = below
        else Y = cl((this.brow || 0) * this.dpr + hit, hi, above)
      }
      o.box = [X - w / 2 - 6 * D, Y - hit, X + w / 2 + 6 * D, Y + hit]
      g.fillStyle = aimed ? '#fde047' : '#1b1030'; g.fillRect(Math.round(X - w / 2 - 2 * D), Math.round(Y - h / 2 - 2 * D), Math.round(w + 4 * D), Math.round(h + 4 * D)); g.fillStyle = o.lock ? '#475569' : '#7c4a1e'; g.fillRect(Math.round(X - w / 2), Math.round(Y - h / 2), Math.round(w), Math.round(h)); g.fillStyle = o.lock ? '#64748b' : '#a16232'; g.fillRect(Math.round(X - w / 2), Math.round(Y - h / 2), Math.round(w), Math.round(3 * D)); g.fillStyle = '#fff7ed'; g.fillText(t, X, Y + D - (o.lock ? 8 * D : 0)); if (o.lock) { g.font = `600 ${12 * D}px "IBM Plex Sans Thai", system-ui, sans-serif`; g.fillStyle = '#fde68a'; g.fillText(o.lock, X, Y + 10 * D) } }
    g.textBaseline = 'alphabetic'
  }
  shadow(g, x, y, r) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), r, r * 0.38, 0, 0, TAU); g.fill() }
  /** one of the four (64 px cells, feet near the lower edge) */
  actor(g, id, act, i, x, y, d, mode = 'normal') {
    const b = this.fight ? null : this.beam; if (b) { const u = cl(0, 1, (this.t - b.t) / b.ms), q = b.out ? u : 1 - u; if (q >= 1) return; const sx = q < 0.35 ? 1 : 1 - (q - 0.35) / 0.65 * 0.94, up = q < 0.35 ? 0 : ((q - 0.35) / 0.65) ** 2 * 30; this.beam = null; g.save(); g.translate(Math.round(x), Math.round(y - up)); g.scale(sx, 1 + q * 0.5); this.actor(g, id, 'idle', 0, 0, 0, d, mode); g.restore(); this.beam = b; return }
    if (id === 'scout') { const im = still('wk_scout'); if (im) { g.save(); g.translate(Math.round(x), Math.round(y + 2 - (act === 'walk' ? Math.abs(Math.sin(i * 0.8)) * 2 : 0))); if (d < 0) g.scale(-1, 1); g.drawImage(im, -20, -46); g.restore() } return }
    const base = FACE[id], name = `${base}_${act}`, has = SHEETS[heroSheet(name)], im = frame(has ? name : `${base}_idle`, Math.floor(i), mode); if (!im) return; const hop = act === 'walk' && !has ? Math.abs(Math.sin(i * 0.8)) * 2 : 0; g.save(); g.translate(Math.round(x), Math.round(y + 3 - hop)); if (d < 0) g.scale(-1, 1); g.drawImage(im, -32, -60); g.restore()
  }
  monPic(id, glow, act, i) { const n = `mon_${id}${glow ? '_glow' : ''}_${act}`; if (SHEETS[n] && act !== 'anim') still(n); return frame(SHEETS[n] ? n : `mon_${id}${glow ? '_glow' : ''}_anim`, i) || still(`mon_${id}${glow ? '_glow' : ''}`) || still(`mon_${id}`) }
  /** he sits on one of his own monsters: the animal, then he from the knees up */
  rider(g, a) {
    const m = a.ride, on = a.v > 14, im = this.monPic(m.id, m.glow, 'anim', Math.floor(on ? a.leg / 9 : this.t * 4)), hop = on ? Math.abs(Math.sin(a.leg / 18)) * 4 : 0, right = !mirrorMon(m.id, m.glow); if (im) { const s = 76; g.save(); g.translate(Math.round(a.x), Math.round(a.y + 6 - hop)); if (right ? a.d > 0 : a.d < 0) g.scale(-1, 1); g.drawImage(im, 0, 0, im.width, im.height, -s / 2, -s, s, s); g.restore() }
    const y = a.y - 26 - hop; g.save(); g.beginPath(); g.rect(a.x - 48, y - 90, 96, 82); g.clip(); this.actor(g, 'knight', 'idle', this.t * 5, a.x - a.d * 4, y, a.d); g.restore()
  }
  mob(g, p, o) {
    const big = bigOf(o.id), z = p.kind === 'elite' ? 1.25 : p.quarry ? 1.35 : 1, near0 = Math.min(1, (this.t - p.born) / 0.6); g.globalAlpha = near0; this.shadow(g, o.x, o.y, big ? 44 : 17 * z); o.f += (p.sleeps ? 0 : o.on ? 0.17 : 0.09)
    if (big) { const im = still(big), s = Math.floor(Math.sin(this.t * 2) * 1.5); if (im) this.flip(g, im, 0, 128, o.x, o.y + 8 + s, o.d > 0 !== !mirrorMon(o.id), 1) } else { const im = this.monPic(o.id, o.glow, 'anim', p.sleeps ? 0 : Math.floor(o.f)); if (im) { const right = !mirrorMon(o.id, o.glow), hop = o.on && !p.sleeps ? Math.abs(Math.sin(o.f * 1.1)) * 2 : 0, s = 64 * z; g.save(); g.translate(Math.round(o.x), Math.round(o.y + 5 - hop)); if (right ? o.d > 0 : o.d < 0) g.scale(-1, 1); g.drawImage(im, 0, 0, im.width, im.height, -s / 2, -s, s, s); g.restore() } }
    g.globalAlpha = 1
  }
  flip(g, im, f, w, x, y, mir, z = 1) { g.save(); g.translate(Math.round(x), Math.round(y)); if (mir) g.scale(-1, 1); g.drawImage(im, f * w, 0, w, w, (-w * z) / 2, -w * z, w * z, w * z); g.restore() }
  fighter(g, u, v, dt) {
    const t = this.t, sp = 1 - Math.exp(-dt * 13 * this.speed); if (v.back && t > v.back) { v.tx = v.hx; v.ty = v.hy; v.back = 0 } v.x += (v.tx - v.x) * sp; v.y += (v.ty - v.y) * sp; v.hp += (u.hp - v.hp) * Math.min(1, dt * 9); if (v.dead) v.a = Math.max(0, v.a - dt * 2.4); if (v.a <= 0) { v.gone = true; return }
    const p = v.dur ? (t - v.at) / v.dur : 1, act = p < 1 ? v.act : v.act === 'faint' ? 'faint' : 'idle', jolt = act === 'hurt' ? Math.sin(p * 26) * 4 * (1 - p) : 0, x = v.x + jolt, y = v.y; g.globalAlpha = v.a; this.shadow(g, x, y, v.big ? 44 : 16)
    if (u.side === 'us') { if (u.hp <= 0) { this.actor(g, u.id, 'faint', 99, x, y, 1); g.globalAlpha = 1; return } if (this.fight.S.turn === u.id && !this.busy) { g.fillStyle = '#fde047'; const b = Math.round(Math.sin(t * 6) * 2); g.beginPath(); g.moveTo(x - 5, y - 62 + b); g.lineTo(x + 5, y - 62 + b); g.lineTo(x, y - 55 + b); g.fill() } if (act === 'win') { this.cheer(g, u, x, y, p); g.globalAlpha = 1; return } const n = act === 'wind' ? Math.min(3, p * 4.2) : act === 'atk' ? Math.min(8, (v.cut ? 3 : 0) + p * 7) : act === 'hurt' ? p * 4 : t * 5 + v.dz; this.actor(g, u.id, act === 'wind' ? 'atk' : act === 'idle' && Math.hypot(v.tx - v.x, v.ty - v.y) > 6 ? 'walk' : act, act === 'idle' && Math.hypot(v.tx - v.x, v.ty - v.y) > 6 ? t * 12 : n, x, y, 1, act === 'hurt' && p < 0.16 ? 'flash' : 'normal'); if (u.blessed) this.tag(g, 'gv/guardspark', x + 12, y - 26, 30, 0.35); const own = []; if (u.def) own.push(28); if (u.bomb) own.push(40); if (u.stand) own.push(27); if (u.focus) own.push(39); if (u.cover) own.push(0); if (u.ripo) own.push(3); if (u.id === 'healer' && this.fight.S.song) own.push(30); if (this.fight.S.victim?.id === u.id) own.push(18); own.forEach((n, i) => this.icon(g, n, x - 21, y - 40 + i * 17, 17)); if (u.def) { g.save(); g.translate(x + 15, y - 22); this.icon(g, 28, 0, 0, 24); g.restore() } g.globalAlpha = 1; return }
    if (u.under) { const im = still('wk_molehill'); if (im) { const w = v.big ? 92 : 46, h = Math.round(im.height * w / im.width); g.drawImage(im, Math.round(x - w / 2 + Math.sin(t * 30) * 0.6), Math.round(y - h + 6), w, h) } g.globalAlpha = 1; return } const br = act === 'idle' ? Math.sin(t * 2.4 + v.dz) : 0, sky = u.air ? -20 - Math.sin(t * 3) * 4 : 0; if (u.open) { g.save(); g.translate(x, y); g.rotate(Math.sin(t * 9) * 0.03); g.translate(-x, -y) }
    if (v.big) { const im = still(bigOf(u.mon)), n = bigFrame(v.dead ? 'faint' : act, p); if (im) { g.save(); if (act === 'hurt' && p < 0.14) g.filter = 'brightness(2.4)'; g.translate(Math.round(x), Math.round(y + 8 + br + sky)); if (mirrorMon(u.mon)) g.scale(-1, 1); drawParts(g, u, v, im, u.rooted && n === 0 ? 1 : n, 128, this.fight.S.aim, this.t); g.restore() } }
    else { const im = act === 'wind' ? this.monPic(u.mon, v.glow, 'atk', Math.min(2, Math.floor(p * 3))) : act === 'hurt' || act === 'atk' ? this.monPic(u.mon, v.glow, act, Math.min(6, Math.floor((act === 'atk' && v.cut ? 0.4 : 0) * 7 + p * (act === 'atk' ? 7 : 4)))) : this.monPic(u.mon, v.glow, 'anim', Math.floor(t * 6 + v.dz)); if (im) { const s = 64 * (u.kind === 'elite' ? this.fight.wide ? 1.3 : 1.56 : u.small ? 0.72 : u.helper ? 0.85 : 1) * (u.glow && u.kind === 'normal' ? 1.12 : 1); g.save(); g.translate(Math.round(x), Math.round(y + 5 + br + sky)); if (mirrorMon(u.mon, v.glow)) g.scale(-1, 1); if (act === 'hurt' && p < 0.14) g.filter = 'brightness(2.4)'; if (u.parts) drawParts(g, u, v, im, 0, s, this.fight.S.aim, this.t); else g.drawImage(im, 0, 0, im.width, im.height, -s / 2, -s, s, s); g.restore() } }
    if (u.open) g.restore(); const h = v.big ? 90 : 44; if (u.st === 'burn') this.tag(g, 'gv/burnsparks', x, y - h * 0.35, v.big ? 60 : 38, 0.9); if (u.st === 'chill') this.tag(g, 'gv/icecrystaltrap', x, y - 8, v.big ? 56 : 36, 0.7); if (u.st === 'snare') this.tag(g, 'gv/confuseorbit', x, y - 6, v.big ? 56 : 40, 0.8); if (u.link) { const q = this.fight.V[u.link]; if (q) { g.fillStyle = '#c4b5fd'; const n = 14; for (let i = 1; i < n; i++) { const a = i / n; g.fillRect(Math.round(x + (q.x - x) * a) - 1, Math.round(y - 24 + (q.y - y) * a + Math.sin(a * Math.PI) * 14) - 1, i % 2 ? 4 : 2, 3) } } } if (u.st === 'mark') this.icon(g, 18, x + (v.big ? 26 : 16), y - h - 4 + Math.sin(t * 5) * 1.5, 20); if (u.open) this.tag(g, 'gv/stunbolts', x, y - h * 0.8, v.big ? 60 : 40, 0.9); if (u.shut) this.tag(g, 'gv/guardspark', x - 14, y - h * 0.5, 40, 0.6); const own = []; if (u.bark) own.push(41); if (u.horn) own.push(47); if (u.ape) own.push(u.ape === 'p' ? 4 : 10); if (u.trap) own.push(43); for (const [k, i] of [['air', 54], ['glass', 55], ['screen', 56], ['charged', 57], ['next', 59], ['link', 62]]) if (u[k]) own.push(i); if (this.fight.S.trial?.by === u.id) own.push(63); if (u.taunt) own.push(24); if (u.loot) own.push(9); if (u.mon === 'mushroom_p' && u.sh > 0 && !u.open) own.push(46); own.forEach((n, i) => this.icon(g, n, x + (v.big ? 46 : 27), y - 8 - i * 18, 18)); g.globalAlpha = 1
  }
  /** a won fight: everybody in his own way, he throws up his sword and catches it */
  cheer(g, u, x, y) {
    const t = this.t - (this.fight.won || this.t), full = motionOn().full
    // in a costume he cheers in its own pose like the others; all four in one set do it together
    if (u.id !== 'knight' || dressNow().hero) { this.actor(g, u.id, 'win', full ? Math.min(5, t < 1.5 ? t * 4 : 4 + (Math.floor(t * 2.4) % 2)) : 4, x, y, 1); return }
    const up = Math.max(0, Math.sin(Math.min(1, t / 0.5) * Math.PI)) * 16, hop = t > 0.95 ? Math.abs(Math.sin((t - 0.95) * 4.4)) * 6 * Math.max(0, 1 - (t - 0.95) / 2.4) : 0, base = heroSheet('hero_atk'), im = SHEETS[base] && frame('hero_atk', t < 0.12 ? 3 : 5); if (im) { g.save(); g.translate(Math.round(x), Math.round(y + 3 - (full ? up * 0.5 + hop : 0))); g.drawImage(im, -32, -60); g.restore() }
    if (full) { const fl = Math.min(1, t / 0.95), Y = y - 58 - Math.sin(fl * Math.PI) * 34, im2 = still('walk_skills'); if (im2) { g.save(); g.translate(Math.round(x + 13), Math.round(Y - hop)); g.rotate(fl < 1 ? fl * TAU * 2 : 0); g.drawImage(im2, (4 % 6) * 32, 0, 32, 32, -14, -14, 28, 28); g.restore() } }
  }
  tag(g, name, x, y, z, al) { const im = still(name), sp = SHEETS[name]; if (!im || !sp) return; g.save(); g.globalAlpha *= al; g.drawImage(im, (Math.floor(this.t * 9) % sp.n) * sp.w, 0, sp.w, sp.h, Math.round(x - z / 2), Math.round(y - z / 2), z, z); g.restore() }
  icon(g, i0, x, y, z = 22) { const im = still(i0 < 24 ? 'walk_skills' : i0 < 48 ? 'walk_skills2' : 'walk_skills3'), i = i0 % 24; if (im) g.drawImage(im, (i % 6) * 32, Math.floor(i / 6) * 32, 32, 32, Math.round(x - z / 2), Math.round(y - z / 2), z, z) }
  part(g, p) {
    const u = 1 - p.life / p.max; if (p.wait > 0) { p.wait -= 1 / 60; p.life += 1 / 60; return }
    if (p.k === 'orb') { const e = u * u * (3 - 2 * u); for (let q = 0; q < 3; q++) { const w = Math.max(0, e - q * 0.05), x = p.x0 + (p.x1 - p.x0) * w, y = p.y0 + (p.y1 - p.y0) * w - Math.sin(w * Math.PI) * p.arc, z = 4 - q; g.fillStyle = ['#fff7ad', '#fde047', '#f59e0b'][q]; g.fillRect(Math.round(x - z / 2), Math.round(y - z / 2), z, z) } }
    else if (p.k === 'dot') { g.globalAlpha = Math.min(1, p.life / p.max * 2); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.s), Math.round(p.s)); g.globalAlpha = 1 }
    else if (p.k === 'gv') { const im = still(p.name), sp = SHEETS[p.name]; if (im && sp && u >= 0 && u < 1) g.drawImage(im, Math.floor(u * sp.n) * sp.w, 0, sp.w, sp.h, Math.round(p.x - p.z / 2), Math.round(p.y - p.z / 2), p.z, p.z) }
    else if (p.k === 'px') { const q = { ...p, kind: 'px', life: p.ms, max: p.mm }; drawPx(g, q); p.shown = q.shown; if (!q.shown) p.ms = p.mm }
    else if (p.k === 'shot') { const e = Math.min(1, u * 1.02), x = p.x0 + (p.x1 - p.x0) * e, y = p.y0 + (p.y1 - p.y0) * e - Math.sin(e * Math.PI) * p.arc, an = Math.atan2(p.y1 - p.y0 - Math.cos(e * Math.PI) * p.arc * Math.PI, p.x1 - p.x0); g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(an); if (p.pic != null) { const im = still('walk_skills'); if (im) g.drawImage(im, (p.pic % 6) * 32, Math.floor(p.pic / 6) * 32, 32, 32, -p.z / 2, -p.z / 2, p.z, p.z) } else { g.fillStyle = '#3b2412'; g.fillRect(-12, -1, 20, 3); g.fillStyle = '#c98a4a'; g.fillRect(-12, 0, 20, 1); g.fillStyle = p.c || '#e2e8f0'; g.fillRect(8, -2, 4, 5); g.fillRect(12, -1, 3, 3); g.fillStyle = '#86efac'; g.fillRect(-15, -3, 4, 2); g.fillRect(-15, 2, 4, 2) } g.restore() }
    else if (p.k === 'pic') { const im = still(p.name); if (im) { g.globalAlpha = Math.min(1, p.life / p.max * 3); const y = p.y - (p.up || 0) * u; g.drawImage(im, p.sx || 0, p.sy || 0, p.sw || im.width, p.sh || im.height, Math.round(p.x - p.z / 2), Math.round(y - p.z / 2), p.z, p.z); g.globalAlpha = 1 } }
  }
  /** EXP on its way: small lights from where the monsters stood to each of the four */
  orbs(from, to) { if (!motionOn().full) return; let i = 0; for (const [x1, y1] of to) for (let j = 0; j < 5; j++) { const [x0, y0] = from[j % from.length]; this.parts.push({ k: 'orb', x0, y0: y0 - 14, x1, y1, arc: 24 + (i % 4) * 11, wait: 0.12 + i * 0.03, life: 0.62, max: 0.62 }); i++ } for (let q = 0; q < 6; q++) setTimeout(() => this.live && sfx('exp_in'), 600 + q * 90) }
  shot(a, b, ms, o = {}) { const [x0, y0] = a, [x1, y1] = b; this.parts.push({ k: 'shot', x0, y0, x1, y1, arc: 8, z: 26, life: ms / 1000 / this.speed, max: ms / 1000 / this.speed, ...o }) }
  /** the forest is dim, the night darker; the party carries its own light. Drawn by life.js in two small layers */
  light(g, c, m) {
    const sky = this.life.sky, f = this.fight, a = this.me; if (!sky) return; const fl = 1 + Math.sin(this.t * 7) * 0.04, hot = (sky.lamp || 0) * (m.solid ? 0.5 : 1), holes = [f ? [f.cx, f.cy - 10, 170, 0.95] : [a.x, a.y - 18, 118, 0.85]], warms = f ? [] : sky.dark > 0.05 ? [[a.x, a.y - 16, 104 * fl, sky.dark * 0.62]] : [], own = []
    for (const o of [...m.things, ...(this.extra || []), ...this.ents.filter((e) => e.glow).map((e) => ({ k: e.prop, x: e.x, y: e.y + 10, lit: e.glow }))]) { const r = o.lit || LIT[o.k]; if (!r) continue; holes.push([o.x, o.y - 24, r * fl, o.lit ? 0.95 : 0.8]); own.push(o); if (hot > 0.3 && WARM.has(o.k)) warms.push([o.x, o.y - (PROP[o.k]?.h > 90 ? 26 : 10), Math.min(96, r) * fl, 0.3 * hot]) }
    // Let the pet keep its colours beyond the reach of the hero's lantern.
    const pet = !f && !this.rod && this.loot.pet
    if (pet && pet.x != null) holes.push([pet.x, pet.y - 14, 54, 0.91])
    if (sky.dark > 0.02) for (const [x, y] of this.life.lava) holes.push([x + 16, y + 16, 34, 0.55]) // lava lights itself
    for (const p of this.packs) p.mobs.forEach((o) => o.glow && holes.push([o.x, o.y - 24, 60, 0.9])); g.setTransform(c.k, 0, 0, c.k, c.x, c.y); this.life.light(g, this, c, m.dim || 0, groundOf(m).dark, holes, warms)
    // flames, lit windows and crystals shine through the dark; not over somebody who stands before them
    const lamp = Math.min(1, (sky.lamp || 0) + (m.dim ? 0.6 : 0)) * (0.92 + Math.sin(this.t * 9) * 0.04); if (lamp < 0.05) return
    for (const o of own) { const p = PROP[o.k]; if (!p) continue; const y = o.y - (o.lit ? 10 : 0), X = Math.round(o.x - p.w / 2), Y = Math.round(y - p.h + 3); if ((X + p.w) * c.k + c.x < 0 || X * c.k + c.x > this.W || (Y + p.h) * c.k + c.y < 0 || Y * c.k + c.y > this.H) continue; const T = turning(o.k), im = T ? T.base : still(p.img), s = im && shineOf(im, T ? o.k + '0' : o.k); if (!s) continue; const hid = !f && Math.abs(o.x - a.x) < p.w / 2 + 40 && a.y > y - p.h && a.y < y + 60; g.globalAlpha = lamp * (hid ? 0.25 : f ? 0.4 : 0.85); g.drawImage(s, X, Y) } g.globalAlpha = 1
  }
  /** signs over heads out in the field: ! when seen, z when asleep, names of who is near */
  marks(g, c) {
    const D = this.dpr * this.ui, S = (x, y) => [x * c.k + c.x, y * c.k + c.y]; g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'
    const txt = (s, x, y, z, col, line = '#1b1030') => { g.font = `700 ${Math.max(12, z) * D}px "IBM Plex Sans Thai", system-ui, sans-serif`; g.lineWidth = 4 * D; g.strokeStyle = line; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y) }
    for (const p of this.packs) { const [x, y] = S(p.px, p.py - (p.kind === 'boss' ? 116 : 62)); if (x < -40 || y < -40 || x > this.W + 40 || y > this.H + 40) continue; if (p.seen) txt(way(p.mons[0]).shy ? '!?' : '!', x, y - Math.max(0, 1 - (this.t - p.saw) * 4) * 12 * D, 22, '#fde047'); else if (p.sleeps) txt('z', x + 8 * D, y + Math.sin(this.t * 2) * 3 * D, 14, '#cbd5e1'); else if (p.lure) txt('♪', x, y, 16, '#86efac'); if (p.kind !== 'pack' && Math.hypot(p.px - this.me.x, p.py - this.me.y) < 220) txt(p.name || '', x, y - 20 * D, 12, p.kind === 'boss' ? '#fca5a5' : '#fdba74') }
    for (const e of this.ents) if (e.until) { const u = (e.until - Date.now()) / 18e4; if (u > 0) { const [x, y] = S(e.x, e.y - 50), w = 34 * D; g.fillStyle = '#1b1030'; g.fillRect(x - w / 2 - 2 * D, y - 2 * D, w + 4 * D, 8 * D); g.fillStyle = u > 0.25 ? '#fb923c' : '#ef4444'; g.fillRect(x - w / 2, y, w * Math.min(1, u), 4 * D) } }
    for (const e of [...this.folk, ...this.ents]) { const far = Math.hypot(e.x - this.me.x, e.y - this.me.y); if (e.mark) { const [x, y] = S(e.x, e.y - (e.h || 50) - 4), u = Math.sin(this.t * 4) * 2 * D; txt(e.mark, x, y + u, 26, e.mark === '✓' ? '#86efac' : '#fde047') } if (e.emo && this.t - e.emo.t < 2.6 && !e.mark) { const u = this.t - e.emo.t, [x, y] = S(e.x + (e.ox || 0), e.y - (e.h || 48) - 8 - Math.min(1, u * 4) * 5); txt(e.emo.s, x + Math.sin(u * 4) * 3 * D, y, 18, { '♥': '#fda4af', z: '#cbd5e1', '☀': '#fde047' }[e.emo.s] || '#fff7ed') } if (e.th && far < 86 && !e.quiet) { const [x, y] = S(e.x, e.y + 13), [mx, my] = S(this.me.x, this.me.y)
        const across = Math.abs(mx - x) < 44 * D + 20 * c.k && y > my - 54 * c.k && y < my + 20 * D
        txt(e.th, x, across ? Math.min(my - 53 * c.k, S(e.x, e.y - (e.h || 50))[1] - (e.mark || e.emo ? 34 : 8) * D) : y, 13, '#fff7ed') } }
    if (this.aim && !this.aimBoard) { const e = this.aim, [x, y] = S(e.x, e.y - 40), M = 34 * D, in0 = x > M && x < this.W - M && y > 90 * D && y < this.H - 60 * D; if (!in0) { const X = cl(M, this.W - M, x), Y = cl(100 * D, this.H - 90 * D, y), an = Math.atan2(y - Y, x - X); g.save(); g.translate(X, Y); g.rotate(an); const b = Math.sin(this.t * 5) * 3 * D; g.fillStyle = '#1b1030'; g.beginPath(); g.moveTo(16 * D + b, 0); g.lineTo(-8 * D + b, -12 * D); g.lineTo(-8 * D + b, 12 * D); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(11 * D + b, 0); g.lineTo(-5 * D + b, -8 * D); g.lineTo(-5 * D + b, 8 * D); g.fill(); g.restore() } }
  }
  // Prefer a clear space above the chosen enemy. A crowded field keeps the label in the controls.
  placeWeak(c, f) {
    const el = this.weakTag, v = f.V[f.target], d = this.dpr, full = this.H / d >= 730
    const x = v && cl(92, this.W / d - 92, (v.hx * c.k + c.x) / d)
    const head = (q) => ((q.hy - (q.big ? 113 : q.u.parts ? 97 : 68)) * c.k + c.y) / d
    const sign = this.signBox
    let y = v && head(v) - 36
    // The intent sign can already occupy the headroom. Stack only over this foe's own sign.
    if (sign && (signOf(f.S)?.id || f.target) === f.target && y < sign.y + sign.h + 4) y = Math.min(y, sign.y - 36)
    const clear = full && v && !this.busy && !this.quiet && !v.gone && !v.dead &&
      y >= (this.signTop || 58) + 4 && y + 32 < this.H / d - (this.low || 0) &&
      (!sign || y + 34 <= sign.y || y >= sign.y + sign.h + 4 || x + 90 < sign.x || x - 90 > sign.x + sign.w) &&
      !Object.values(f.V).some((q) => q !== v && !q.gone && !q.dead &&
        Math.abs((q.hx * c.k + c.x) / d - x) < 90 + (q.big ? 66 : 44) * c.k / d &&
        y < (q.hy * c.k + c.y) / d + 28 * this.ui && y + 34 > head(q))
    el.toggleAttribute('data-placed', !!clear)
    if (clear) el.style.transform = `translate(${Math.round(x - 90)}px,${Math.round(y)}px)`
  }
  /** over the monsters in a fight: name, life, shields, and what they will do next */
  signs(g, c, f) {
    const D = this.dpr * this.ui, S = f.S, watch = signOf(S), lane = (this.signTop || 58) * this.dpr + 6 * D; this.signBox = null; g.setTransform(1, 0, 0, 1, 0, 0); g.textBaseline = 'middle'; const next = this.nextFoe
    const many = S.units.filter((q) => q.side === 'foe' && q.hp > 0 && !q.gone).length > 1
    for (const u of S.units) {
      const v = f.V[u.id]; if (!v || v.gone || v.dead || u.side === 'us') continue
      const X = v.hx * c.k + c.x, Y = v.hy * c.k + c.y, id = many ? 18 * D : 0, w = (v.big ? 104 : 62) * D - id
      const x = Math.round(X + (id - w) / 2), y = Math.round(Y + 8 * D), on = f.target === u.id && !this.busy
      // Put the letter in the strip itself. An arrow from the lane can point through another monster.
      if (many) {
        const marked = watch === u || watch?.plan.pair === u.id
        g.fillStyle = '#160c26'; g.fillRect(x - id - 2 * D, y - 2 * D, id, 20 * D)
        g.fillStyle = marked ? '#ffbd69' : '#48305d'; g.fillRect(x - id, y, id - 3 * D, 16 * D)
        g.fillStyle = marked ? '#24132f' : '#fff'; g.font = `900 ${13 * D}px system-ui`; g.textAlign = 'center'
        g.fillText('ABC'[u.slot], x - id / 2 - D, y + 8 * D)
      }
      g.fillStyle = '#160c26'; g.fillRect(x - 2 * D, y - 2 * D, w + 4 * D, 9 * D); g.fillStyle = '#3b1522'; g.fillRect(x, y, w, 5 * D); g.fillStyle = u.hp / u.max > 0.5 ? '#f87171' : '#ef4444'; g.fillRect(x, y, Math.round((w * Math.max(0, v.hp)) / u.max), 5 * D)
      const n = Math.max(u.sh, u.shMax + (u.aura ? 1 : 0)), s = Math.min(7 * D, w / Math.max(1, n) - 2 * D), sx = x + (w - n * (s + 2 * D)) / 2 + D; for (let i = 0; i < n; i++) { const a = sx + i * (s + 2 * D), b = y + 10 * D; g.fillStyle = '#160c26'; g.fillRect(a - D, b - D, s + 2 * D, s + 2 * D); g.fillStyle = u.open ? '#7f1d1d' : i < u.sh ? '#7dd3fc' : '#334155'; g.fillRect(a, b, s, s); if (i < u.sh && !u.open) { g.fillStyle = '#e0f2fe'; g.fillRect(a, b, s, 2 * D) } }
      if (on && !S.aim?.part) { g.strokeStyle = '#fde047'; g.lineWidth = 2.5 * D; const r = (v.big ? 50 : u.parts ? 43 : 27) * c.k, q = 9 * D, cy = Y - (v.big ? 44 : u.parts ? 41 : 26) * c.k, hh = (v.big ? 50 : u.parts ? 44 : 30) * c.k; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(X + i * r - i * q, cy + j * hh); g.lineTo(X + i * r, cy + j * hh); g.lineTo(X + i * r, cy + j * hh - j * q); g.stroke() } }
      // A single reserved lane keeps callouts off companions, parts and bars even with three monsters.
      if (u.id !== (watch?.id || f.target) || !u.plan || this.quiet || this.busy) continue
      const response = watch && ANSWER[u.plan.answer], halt = u.halt, goal = aimOf(S, u)[0], im = !response && goal && frame(`${FACE[goal]}_idle`, 0)
      const label = many ? 'ABC'[u.slot] + (u.plan.pair ? '+' + 'ABC'[unit(S, u.plan.pair).slot] : '') + ' · ' : ''
      const key = response && signCommand(S, watch)
      const say = label + (response ? key === 'defend' || key === 'attack' ? key.toUpperCase() : response[0] : halt ? 'ถูกหยุดไว้' : u.seen ? u.plan.say : '???')
      g.font = `800 ${(response ? 16 : 14) * D}px "IBM Plex Sans Thai", system-ui`; g.textAlign = 'left'
      const icon = response || im ? 30 * D : 0, tw = Math.min(g.measureText(say).width, 210 * D), width = tw + icon + 18 * D
      const left = cl(6 * D, this.W - width - 6 * D, X - width / 2), height = (response ? 36 : 31) * D
      const heads = Object.values(f.V).filter((q) => !q.gone).map((q) => (q.hy - (q.big ? 120 : q.u.parts ? 96 : 66)) * c.k + c.y)
      const high = Math.max(lane, Math.min(...heads) - (response ? 44 : 58) * D)
      g.fillStyle = '#21122f'; g.fillRect(left, high, width, height)
      g.strokeStyle = response ? '#ffbd69' : next === u.id ? '#ff8888' : '#ac90ed'; g.lineWidth = 2 * D; g.strokeRect(left, high, width, height)
      if (response) this.icon(g, response[2], left + 18 * D, high + height / 2, 30 * D)
      else if (im) g.drawImage(im, 20, 6, 26, 26, left + 5 * D, high + 2 * D, 27 * D, 27 * D)
      g.fillStyle = response ? '#ffda91' : '#fff4d6'; g.fillText(say, left + icon + 9 * D, high + height / 2, 210 * D)
      this.signBox = { x: left / this.dpr, y: high / this.dpr, w: width / this.dpr, h: height / this.dpr }
      const following = !response && nextMoveName(S, u)
      if (following) {
        const note = 'ต่อไป · ' + following
        g.font = `600 ${12 * D}px "IBM Plex Sans Thai", system-ui`
        const w3 = Math.min(g.measureText(note).width, 210 * D) + 10 * D, x3 = cl(4 * D, this.W - w3 - 4 * D, X - w3 / 2)
        g.fillStyle = '#21122f'; g.fillRect(x3, high + 32 * D, w3, 18 * D); g.fillStyle = '#eee2ff'; g.fillText(note, x3 + 5 * D, high + 41 * D, 210 * D)
        const x0 = Math.min(left, x3)
        this.signBox = { x: x0 / this.dpr, y: high / this.dpr, w: (Math.max(left + width, x3 + w3) - x0) / this.dpr, h: 50 * this.ui }
      }
    }
    if (this.weakTag) this.placeWeak(c, f)
    g.textBaseline = 'alphabetic'
    // The bar and the ring share the judge's clock, including a delayed press on a held skill.
    const r = this.rg, b = r?.judge.on, v = r && f.V[r.id]
    if (v && b && motionOn().full) {
      const u = r.judge.at(), x = v.x * c.k + c.x, y = (v.y - (v.big ? 44 : 24)) * c.k + c.y
      const radius = (14 + 33 * Math.abs(1 - u)) * c.k, hot = Math.abs(1 - u) * b.ms <= b.p
      g.lineWidth = 3 * D; g.strokeStyle = hot ? '#fde047' : 'rgba(255,255,255,.75)'
      g.beginPath(); g.arc(x, y, radius, 0, TAU); g.stroke()
      g.lineWidth = 2 * D; g.strokeStyle = 'rgba(255,255,255,.5)'
      g.beginPath(); g.arc(x, y, 14 * c.k, 0, TAU); g.stroke()
    }
  }
  numbers(g, c) {
    g.setTransform(1, 0, 0, 1, 0, 0); const D = this.dpr; this.nums = this.nums.filter((n) => (!n.intro || this.quiet) && this.t - n.t < (n.word ? 1.1 : 0.95)); for (const n of this.nums) {
      const u = (this.t - n.t) / (n.word ? 1.1 : 0.95), pop = u < 0.12 ? 0.6 + u * 5 : 1.2 - Math.min(0.2, (u - 0.12) * 1.4), x = n.x * c.k + c.x, y = (n.y - 26 * Math.min(1, u * 1.5)) * c.k + c.y; g.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1
      // The last hit can push a monster against the edge during the victory zoom.
      const pad = 6 * D, room = this.W - 2 * pad
      if (n.word) {
        g.font = `800 ${15 * D * pop * (n.big || 1)}px "IBM Plex Sans Thai", system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5 * D
        const edge = pad + Math.min(room, g.measureText(n.word).width) / 2, X = cl(edge, this.W - edge, x)
        g.strokeStyle = '#1b1030'; g.strokeText(n.word, X, y, room); g.fillStyle = n.c; g.fillText(n.word, X, y, room)
      } else {
        const im = dmgText(n.text, n.kind), s = Math.min(room / im.width, ((n.big * 22 * D) / im.height) * pop), w = im.width * s
        g.drawImage(im, Math.round(cl(pad, this.W - pad - w, x - w / 2)), Math.round(y - (im.height * s) / 2), w, im.height * s)
      }
      g.globalAlpha = 1
    }
  }
}
export { blow, nick, fmtDmg }
