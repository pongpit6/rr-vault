/**
 * How each arcade game feels in the hand (owner 22 Dec 2026): one thumb, touching the thing itself.
 * touch(T, s, v, R) turns the gestures of lib/arcade/touch.js into the fields the rules read; R is a small memory of this run.
 * cards = the few things worth a picture on the screen; every other button lives on the keyboard.
 * teach = the first round: three things to do once, in the real game, slowed down. No page of text to read.
 */
import { inRow, zAt } from './scenes'
import { BAITS } from '../../lib/arcade/angler'
import { skyView, tableView } from './scenesFly'

const ev = (...k) => (e) => k.includes(e.k)
const U = (x) => x * 100
/** a lesson about the fight starts in the fight, the second try too */
const fight = (s) => { s.mode = 'fight'; s.T = 50; s.dist = Math.min(s.dist, 80); s.stam = 100; s.snap = s.slack = 0; s.lines = 3 }

export const HANDS = {
  angler: {
    touch(T, s, v, R) {
      const press = {}, hold = {}; if (s.mode === 'aim') { if (!T.tap) return {}; const i = inRow(v, 4, T.tap.x * v.W, T.tap.y * v.H); if (i >= 0) return { press: { bait: Object.keys(BAITS)[i] } }; return T.tap.y > 0.3 ? { cast: U(T.tap.x), castY: zAt(v, T.tap.y * v.H) } : {} }
      if (s.mode === 'fight') { if (T.tap) { const i = inRow(v, 3, T.tap.x * v.W, T.tap.y * v.H); R.row = i >= 0; if (i >= 0) press.d = i + 1 } if (!T.on) R.row = false; if (R.row) return { press, hold } }
      if (s.mode === 'float') return T.tap ? { press: { a: 1 } } : {}
      if (T.on) hold.a = 1; if (T.flick === 'up') press.up = 1; if (T.flick === 'down') press.b = 1; if (T.flick === 'left') press.sl = 1; if (T.flick === 'right') press.sr = 1
      return { press, hold }
    },
    teach: [
      { t: 'ดูเวลากับฟ้าฝนด้านบน แล้วแตะเลือกเหยื่อที่ตรงกัน', k: 'E', g: 'tap', at: (s) => [0.14 + Object.keys(BAITS).indexOf(s.like) * 0.24, 0.94], ok: ev('bait') },
      { t: 'แตะตรงเงาตัวใหญ่ = เหวี่ยงเบ็ดไปที่นั่น ลึกเท่านั้น', k: '← → ↑ ↓  Space', g: 'tap', at: (s) => [s.big.x / 100, 0.72], ok: ev('cast') },
      { t: 'ทุ่นกระตุกเบา ๆ รอก่อน จมแรงแล้วค่อยแตะ', k: 'Space', g: 'tap', at: (s) => [s.cast / 100, 0.5], hint: (s) => s.dips.some((d) => d.on && d.real && !d.done), ok: ev('hook') },
      { t: 'กดค้าง = ดึง · ปล่อย = ผ่อนสาย ให้เข็มอยู่ช่วงเขียว', k: 'Space', g: 'hold', at: () => [0.5, 0.8], set: (s) => { s.wait = 99; s.act = null }, done: (s) => s.mode === 'fight' && s.dist < 82 },
      { t: 'ปลาดำน้ำ ปัดขึ้นงัดคัน · ปลากระโดด ปัดลง', k: '↑ · ↓', g: 'up', at: () => [0.5, 0.8], set: (s) => { fight(s); s.act = { k: 'dive', t: 0, tell: 0.5, d: 6, dir: 1 } }, ok: ev('lift') },
      { t: 'ปลาพุ่งเข้าหาโขดหิน ปัดไปทางตรงข้าม', k: '← · →', g: 'side', at: () => [0.5, 0.8], set: (s) => { fight(s); s.act = { k: 'snag', t: 0, tell: 0.5, d: 6, dir: 1 } }, ok: ev('steer'), again: (s) => !s.act || s.act.done },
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
}
function hang(s, x) { s.left = 9; s.balls = [{ x, y: 96, vx: 0, vy: -20, lane: false, still: 0, trail: [] }]; s.saver = 20 }
