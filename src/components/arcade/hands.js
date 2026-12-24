/**
 * How each arcade game feels in the hand (owner 22 Dec 2026): one thumb, touching the thing itself.
 * touch(T, s, v, R) turns the gestures of lib/arcade/touch.js into the fields the rules read; R is a small memory of this run.
 * cards = the few things worth a picture on the screen (they can be dragged onto the field); every other button lives on the keyboard.
 * teach = the first round: three things to do once, in the real game, slowed down. No page of text to read.
 */
import { cellAt, gridOf, cam, shelfAt, inRow, zAt } from './scenes'
import { BAITS } from '../../lib/arcade/angler'
import { TYPES } from '../../lib/arcade/siege'
import { needle } from '../../lib/arcade/shop'
import { skyView, tableView } from './scenesFly'
import { ringAt, laneAt, ringView } from './sceneRing'
import { WIND } from '../../lib/arcade/ring'

const ev = (...k) => (e) => k.includes(e.k)
const U = (x) => x * 100
const noteSoon = (s, w = 0.5) => { const n = s.notes.find((q) => !q.g); return n && n.t - s.t < w ? n.k : null }

export const HANDS = {
  siege: {
    cards: ['b', 'c', 'd', 'e', 't'], dragCards: true,
    touch: (T) => ({ tap: T.tap || null, auto: true }),
    teach: [
      { t: 'แตะเลนที่ศัตรูมา ฮีโร่จะวิ่งไปเอง', k: '↑ ↓', g: 'tap', at: (s) => [0.5, 0.2 + (((s.lane + 1) % 3) + 0.5) * 0.26], ok: ev('step') },
      { t: 'ฮีโร่ฟันเองเมื่อศัตรูเข้าใกล้ คอยดูให้อยู่ถูกเลน', g: null, set: (s) => { s.foes.push({ id: 9e5, t: 'S', lane: s.lane, x: 60, hp: TYPES.S.hp, max: TYPES.S.hp, slow: 0, flash: 0 }) }, ok: ev('kill') },
      { t: 'ลากการ์ดสกิลไปวางบนเลน หรือแตะเพื่อใช้ที่เลนนี้', k: 'J K L U I', g: 'card', ok: ev('spin', 'fire', 'rain', 'mend', 'trap') },
    ],
  },
  boss: {
    cards: ['e'],
    touch(T, s) {
      const press = {}, side = T.flick === 'left' ? -1 : T.flick === 'right' ? 1 : 0; if (T.tap) press.d = 1; if (T.flick === 'up') press.b = 1; if (side) press.c = 1
      const gap = T.pos ? U(T.pos.x) - s.x : 0
      return { press, hold: { a: 1 }, x: side || (T.on && T.age > 0.1 && Math.abs(gap) > 2.5 ? Math.sign(gap) : 0) }
    },
    teach: [
      { t: 'ลากนิ้วซ้ายขวา ฮีโร่เดินตามนิ้ว เข้าใกล้แล้วฟันเอง', k: '← →  J', g: 'drag', at: () => [0.5, 0.86], set: (s) => { s.x0 = s.x; s.wait = 99 }, done: (s) => Math.abs(s.x - s.x0) > 14 },
      { t: 'ปัดขึ้น = กระโดด · ปัดข้าง = กลิ้งหลบ', k: 'Space  L', g: 'up', at: () => [0.5, 0.86], ok: ev('jump', 'roll') },
      { t: 'แตะตอนวงแดงจะเต็ม = ปัดป้อง เกราะบอสจะร้าว', k: 'K', g: 'tap', at: () => [0.5, 0.86], set: (s) => { s.act = null; s.wait = 0.4; s.hearts = 6; s.waves = []; s.zones = []; s.bolts = [] }, // one slow slam after another, aimed at the hero
        tick: (s) => { s.hp = 250; s.stun = 0; if (s.par > 0 && !s.kind) { s.par = 0.42; s.kind = 1 } else if (!s.par) s.kind = 0; if (!s.act && s.wait < 0.1 && !s.zones.length) { const w = 1.25; s.act = { k: 'slam', t: 0, w, done: false, x: s.x, n: 0 }; s.zones.push({ x: s.x, r: 12, t: 0, w }) } }, hint: (s) => s.zones.some((z) => z.w - z.t < 0.32 && z.w > z.t), ok: ev('parry') },
    ],
  },
  duel: {
    cards: ['e'],
    touch(T, s, v, R) {
      const press = {}, hold = {}; let x = 0
      if (T.tap) { R.hv = false; R.g = false } if (T.click && !R.hv) press.a = 1
      if (T.held > 0.24 && !R.hv) { R.hv = true; press.b = 1 }
      if (T.flick === 'up') { R.g = true; R.gt = s.t } if (T.flick === 'left' || T.flick === 'right') { R.g = false; press.d = 1; x = T.flick === 'left' ? -1 : 1 }
      if (R.g && (T.on || s.t - R.gt < 0.5)) hold.c = 1; else R.g = false
      return { press, hold, x, auto: true }
    },
    teach: [
      { t: 'แตะ = ฟันเร็ว เขาจะก้าวเข้าไปเอง', k: 'J', g: 'tap', at: () => [0.5, 0.84], ok: (e) => e.k === 'wind' && e.me && e.m === 'light' },
      { t: 'กดค้าง = ฟันหนัก ทุบการ์ดแตก', k: 'K', g: 'hold', at: () => [0.5, 0.84], ok: (e) => e.k === 'wind' && e.me && e.m === 'heavy' },
      { t: 'ปัดขึ้นค้างไว้ = ยกการ์ด ยกพอดีจังหวะ = ปัดได้', k: 'L', g: 'up', at: () => [0.5, 0.84], done: (s) => s.me.guard },
      { t: 'ปัดซ้ายหรือขวา = พุ่งหลบ', k: 'Space', g: 'side', at: () => [0.5, 0.84], ok: (e) => e.k === 'dash' && e.me },
    ],
  },
  dungeon: {
    touch(T, s, v, R) { if (!T.pos && !T.tap) return {}; const p = T.tap || T.pos; if (!T.tap && s.t - (R.t || 0) < 0.14) return {}; R.t = s.t; const C = cam(s, v); return { go: { x: C.ix(p.x * v.W), y: C.iy(p.y * v.H) } } },
    teach: [
      { t: 'แตะที่ที่อยากไป เขาจะหาทางเดินเอง', k: '← ↑ ↓ →', g: 'tap', at: (s, v) => { const C = cam(s, v), p = s.t0 || [3.5, 1.5]; return [C.X(p[0]) / v.W, C.Y(p[1]) / v.H] }, set: (s) => { s.x0 = s.x; s.y0 = s.y; const d = [[1, 0], [0, 1]].find(([a, b]) => s.g[1 + b * 2]?.[1 + a * 2] === 0 && s.g[1 + b][1 + a] === 0) || [1, 0]; s.t0 = [1.5 + d[0] * 2, 1.5 + d[1] * 2] }, done: (s) => Math.hypot(s.x - s.x0, s.y - s.y0) > 1.4 },
      { t: 'กดค้างแล้วลาก เขาเดินตามนิ้ว เก็บผลึกก้อนนี้', g: 'tap', at: (s, v) => { const C = cam(s, v), i = s.items.find((q) => q.k === 'shard' && !q.got); return i ? [C.X(i.x) / v.W, C.Y(i.y) / v.H] : [0.5, 0.5] }, set: (s) => { const cx = Math.floor(s.x), cy = Math.floor(s.y); let best = null; for (let y = 1; y < 14; y++) for (let x = 1; x < 18; x++) if (!s.g[y][x]) { const d = Math.hypot(x - cx, y - cy); if (d >= 2 && (!best || d < best.d)) best = { d, x, y } } const i = s.items.find((q) => q.k === 'shard'); i.x = best.x + 0.5; i.y = best.y + 0.5; s.ghosts = []; s.spikes = [] }, ok: ev('get') },
    ],
  },
  forge: {
    touch(T, s) {
      const press = {}, hold = {}; if (T.tap && noteSoon(s, 0.55) !== 'flip') press.a = 1; if (T.flick) press.b = 1
      if (T.on && T.age > 0.15 && !T.flicks) hold.c = 2.4
      return { press, hold }
    },
    teach: [
      { t: 'แตะตอนวงหุบเข้าเส้นขาวพอดี', k: 'Space', g: 'tap', at: () => [0.5, 0.78], set: (s) => beats(s, 'hit'), ok: ev('strike') },
      { t: 'ตีแล้วกดค้างไว้ = สูบลม ให้ไฟอยู่ช่วงเขียว', k: 'F', g: 'hold', at: () => [0.5, 0.78], set: (s) => { s.heat = 48; beats(s, 'hit') }, done: (s) => s.heat >= 60 },
      { t: 'วงสีฟ้า = ปัดนิ้วเพื่อพลิกชิ้นงาน', k: 'K', g: 'side', at: () => [0.5, 0.78], set: (s) => beats(s, 'flip'), ok: ev('flip') },
    ],
  },
  garden: {
    touch(T, s, v) { const p = T.tap || T.pos; if (!p) return {}; const G = gridOf(v), c = Math.floor(p.x * G.c), r = Math.floor(((p.y - G.y) / G.h) * G.r); return c >= 0 && c < G.c && r >= 0 && r < G.r ? { cell: r * G.c + c, cellTap: !!T.tap } : {} },
    teach: [
      { t: 'แตะแปลงที่มีป้าย', k: 'ลูกศร + Space', g: 'tap', at: (s, v) => { const i = Math.max(0, s.cells.findIndex((c) => c.k)), p = cellAt(v, i); return [p.x / v.W, p.y / v.H] }, set: (s) => need(s, [4]), ok: ev('serve') },
      { t: 'ลากผ่านหลายแปลงรวดเดียว ได้คอมโบ', g: 'drag', at: (s, v) => { const G = gridOf(v), p = cellAt(v, G.c); return [0.5, p.y / v.H] }, set: (s) => { s.combo = 0; need(s, [3, 4, 5, 6]) }, done: (s) => s.combo >= 3 },
    ],
  },
  caravan: {
    touch(T, s, v, R) {
      const press = {}, hold = {}; if (T.flick === 'up') press.up = 1; if (T.flick === 'down') press.down = 1; if (T.click) press.a = 1
      const duck = T.on && !T.flicks && T.age > 0.17; if (duck) { hold.b = 1; if (!R.d) press.b = 1 } R.d = duck
      return { press, hold }
    },
    teach: [
      { t: 'ปัดขึ้นหรือลง = เปลี่ยนเลน หลบหิน', k: '↑ ↓', g: 'up', at: () => [0.6, 0.75], set: (s) => { s.things = [] }, ok: ev('step') },
      { t: 'แตะ = กระโดดข้ามท่อนไม้', k: 'Space', g: 'tap', at: () => [0.6, 0.75], set: (s) => ahead(s, 'log'), ok: ev('jump') },
      { t: 'กดค้าง = หมอบลอดซุ้ม', k: 'K', g: 'hold', at: () => [0.6, 0.75], set: (s) => ahead(s, 'branch'), ok: ev('roll') },
    ],
  },
  shop: {
    touch(T, s, v) { if (!T.tap) return {}; if (s.deal) return { press: { a: 1 } }; const i = shelfAt(v, T.tap.x * v.W, T.tap.y * v.H); return i == null ? {} : { press: { [`n${i}`]: 1 } } },
    teach: [
      { t: 'แตะของบนชั้น ให้ตรงกับที่ลูกค้าคิดถึง', k: '1–6', g: 'tap', at: (s, v) => { const c = s.seats.find(Boolean); return shelfAt.mid(v, c ? c.want : 0) }, set: (s) => { s.next = 99; s.seats = [null, seatOf(s, 2, false), null] }, ok: ev('sold') },
      { t: 'ลูกค้าต่อราคา: แตะให้เข็มหยุดในช่องทอง', k: 'Space', g: 'tap', at: () => [0.5, 0.55], hint: (s) => !!s.deal && Math.abs(needle(s) - s.deal.sweet) < 0.14, set: (s) => { s.next = 99; s.seats = [null, seatOf(s, 4, true), null]; s.deal = { i: 1, t0: s.t, left: 9, sweet: 0.5 } }, ok: (e, s) => e.k === 'deal' && (e.g > 0 || !s), again: (s) => !s.deal && !s.seats[1] },
    ],
  },
  angler: {
    touch(T, s, v, R) {
      const press = {}, hold = {}; if (s.mode === 'aim') { if (!T.tap) return {}; const i = inRow(v, 4, T.tap.x * v.W, T.tap.y * v.H); if (i >= 0) return { press: { bait: Object.keys(BAITS)[i] } }; return T.tap.y > 0.3 ? { cast: U(T.tap.x), castY: zAt(v, T.tap.y * v.H) } : {} }
      if (s.mode === 'fight') { if (T.tap) { const i = inRow(v, 3, T.tap.x * v.W, T.tap.y * v.H); R.row = i >= 0; if (i >= 0) press.d = i + 1 } if (!T.on) R.row = false; if (R.row) return { press, hold } }
      if (s.mode === 'float') return T.tap ? { press: { a: 1 } } : {}
      if (T.on) hold.a = 1; if (T.flick === 'up') press.up = 1; if (T.flick === 'down') press.b = 1
      return { press, hold }
    },
    teach: [
      { t: 'ดูเวลากับฟ้าฝนด้านบน แล้วแตะเลือกเหยื่อที่ตรงกัน', k: 'E', g: 'tap', at: (s) => [0.14 + Object.keys(BAITS).indexOf(s.like) * 0.24, 0.94], ok: ev('bait') },
      { t: 'แตะตรงเงาตัวใหญ่ = เหวี่ยงเบ็ดไปที่นั่น ลึกเท่านั้น', k: '← → ↑ ↓  Space', g: 'tap', at: (s) => [s.big.x / 100, 0.72], ok: ev('cast') },
      { t: 'ทุ่นกระตุกเบา ๆ รอก่อน จมแรงแล้วค่อยแตะ', k: 'Space', g: 'tap', at: (s) => [s.cast / 100, 0.5], hint: (s) => s.dips.some((d) => d.on && d.real && !d.done), ok: ev('hook') },
      { t: 'กดค้าง = ดึง · ปล่อย = ผ่อนสาย ให้เข็มอยู่ช่วงเขียว', k: 'Space', g: 'hold', at: () => [0.5, 0.8], set: (s) => { s.wait = 99; s.act = null }, done: (s) => s.mode === 'fight' && s.dist < 82 },
      { t: 'ปลาดำน้ำ ปัดขึ้นงัดคัน · ปลากระโดด ปัดลง', k: '↑ · ↓', g: 'up', at: () => [0.5, 0.8], set: (s) => { s.act = { k: 'dive', t: 0, tell: 0.5, d: 6, dir: 1 }; s.lines = 3 }, ok: ev('lift') },
    ],
  },
  sky: {
    cards: ['f', 'e', 'b'],
    // the drake moves as far as the finger does, from wherever it is, so the thumb never covers it; two quick taps = the storm
    touch(T, s, v, R) {
      const press = {}; if (T.tap) { if (s.t - (R.tap ?? -9) < 0.3) press.e = 1; R.tap = s.t; R.p = { x: T.tap.x, y: T.tap.y, sx: s.x, sy: s.y } }
      if (!T.pos || !R.p) return { press }
      const V = skyView(v); return { press, go: { x: R.p.sx + ((T.pos.x - R.p.x) * v.W * 1.25) / V.kx, y: R.p.sy + ((T.pos.y - R.p.y) * v.H * 1.25) / V.ky } }
    },
    teach: [
      { t: 'ลากนิ้วตรงไหนก็ได้ มังกรบินตามนิ้ว และยิงเอง', k: '← ↑ ↓ →', g: 'drag', at: () => [0.5, 0.78], set: (s) => { s.x0 = s.x; s.rest = 99 }, done: (s) => Math.abs(s.x - s.x0) > 16 },
      { t: 'บินชนดวงเวทที่อยากได้ เลือกได้หนึ่งดวง', g: 'drag', at: () => [0.5, 0.78], set: (s) => { s.orbs = ['fan', 'rate', 'power'].map((k, i) => ({ k, x: 20 + i * 30, y: 70 })) }, tick: (s) => { for (const o of s.orbs) o.y = Math.min(o.y, 124) }, ok: ev('charm'), again: (s) => !s.orbs.length && s.up.fan + s.up.rate + s.up.power === 0 },
      { t: 'แถบเต็มแล้วแตะเร็วสองที หรือกดปุ่ม = พายุผลึก ล้างกระสุนทั้งจอ', k: 'Space', g: 'card', set: (s) => { s.storm = 100; s.orbs = []; s.rest = 99 }, ok: ev('storm') },
      { t: 'กดเพ่งค้างไว้ = บินช้า ยิงแคบและแรงขึ้น', k: 'Shift', g: 'card', set: (s) => { s.rest = 99; s.orbs = [] }, done: (s) => s.focus },
      { t: 'กระสุนล้นจอ แตะระเบิด = ล้างกระสุนทั้งจอ มี 2 ลูก', k: 'B', g: 'card', set: (s) => { s.rest = 99; s.bombs = 2; s.hearts = 5; for (let i = 0; i < 24; i++) s.bul.push({ x: 6 + i * 3.8, y: 24 + (i % 4) * 9, vx: 0, vy: 9, r: 1.7 }) }, ok: ev('bomb') },
    ],
  },
  pinball: {
    touch: (T) => ({ press: T.flick === 'left' ? { n: -1 } : T.flick === 'right' ? { n: 1 } : {} }), // the halves of the screen are read by Arcade.jsx (two thumbs at once)
    teach: [
      { t: 'กดค้างที่ไหนก็ได้ แล้วปล่อย = ยิงลูก', k: '← หรือ →', g: 'hold', at: (s, v) => { const V = tableView(v); return [V.X(70) / v.W, V.Y(150) / v.H] }, ok: ev('launch') },
      { t: 'แตะครึ่งซ้ายของจอ = ปีกซ้าย', k: '←', g: 'tap', at: () => [0.22, 0.8], set: (s) => hang(s, 38), ok: (e) => e.k === 'flip' && e.i === 0 },
      { t: 'แตะครึ่งขวาของจอ = ปีกขวา', k: '→', g: 'tap', at: () => [0.78, 0.8], set: (s) => hang(s, 54), ok: (e) => e.k === 'flip' && e.i === 1 },
      { t: 'ลูกติดหรือจะหล่น ปัดนิ้วไปข้าง ๆ = เขย่าโต๊ะ', k: 'N M', g: 'side', at: () => [0.5, 0.5], set: (s) => hang(s, 46), ok: ev('nudge') },
    ],
  },
  ring: {
    // a red ring is closing: any touch guards. Else: a quick tap on one's own monster = its skill, a drag to another lane = trade places
    touch(T, s, v, R) {
      const out = {}, danger = s.foe.some((u) => u.cast && u.cast.hit && u.cast.t > 0.25)
      if (T.tap) { R.g = danger; R.u = danger ? null : ringAt(s, v, T.tap); if (danger) out.guard = 1 }
      if (R.u && T.pos) { const l = laneAt(v, T.pos.y); if (l != null && l !== R.u.lane) { out.move = [R.u.i, l]; R.u = null; R.g = true } }
      if (T.click && R.u && !R.g) { out.skill = R.u.i; R.u = null }
      return out
    },
    teach: [
      { t: 'แตะตัวที่เรืองแสง = ปล่อยสกิล', k: '1 2 3', g: 'tap', at: (s, v) => { const V = ringView(v), u = s.me.find((q) => q.lane >= 0 && q.en >= 100) || s.me[0]; return [V.X(0) / v.W, (V.Y(Math.max(0, u.lane)) - V.z * 0.4) / v.H] }, set: (s) => calm(s, 100), tick: (s) => heal(s), ok: (e) => e.k === 'skill' && e.side === 0 },
      { t: 'ลากไปเลนอื่น = สลับที่ จับคู่ธาตุที่ได้เปรียบ', k: 'Q E', g: 'up', at: (s, v) => { const V = ringView(v); return [V.X(0) / v.W, (V.Y(1) - V.z * 0.3) / v.H] }, set: (s) => calm(s, 0), tick: (s) => heal(s), ok: ev('trade') },
      { t: 'วงแดงหุบเข้ามา แตะที่ไหนก็ได้ = ปัดป้อง', k: 'Space', g: 'tap', at: () => [0.5, 0.62], set: (s) => calm(s, 0), tick: (s) => { heal(s); for (const m of s.me) m.stun = 0; const u = s.foe.find((q) => q.lane >= 0); if (u && !s.foe.some((q) => q.cast)) { u.ar = 'R'; u.cast = { t: -0.4, hit: 1, lane: u.lane } } }, hint: (s) => s.foe.some((u) => u.cast && u.cast.t > WIND - 0.55), ok: ev('guarded') },
    ],
  },
}
function calm(s, en) { for (const u of s.foe) { u.en = -9999; u.cast = null } for (const u of s.me) u.en = en }
function heal(s) { for (const u of [...s.me, ...s.foe]) if (!u.down) u.hp = u.max }
function hang(s, x) { s.left = 9; s.balls = [{ x, y: 96, vx: 0, vy: -20, lane: false, still: 0, trail: [] }]; s.saver = 20 }
function beats(s, k) { s.notes = Array.from({ length: 60 }, (_, i) => ({ t: s.t + 1.8 + i * 1.5, k, spot: 2 })) }
function need(s, l) { s.next = 99; s.cells.forEach((c, i) => { c.k = l.includes(i) ? 'water' : null; c.t = 0; c.p = 0; c.life = 60 }) }
function ahead(s, k) { s.things = Array.from({ length: 30 }, (_, i) => ({ k, z: s.z + 34 + i * 46, lane: s.lane })) }
function seatOf(s, want, haggle) { return { id: s.id++, who: 2, want, t: 0, life: 60, haggle } }
