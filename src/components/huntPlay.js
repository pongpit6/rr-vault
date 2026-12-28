/**
 * He steps into the hunt himself (owner 28 Dec 2026): on the full screen the hero can be led by hand and let go again at any moment. The fight itself is
 * decided in lib/farm.js; this changes how it looks and feels, never what it gives. No drops, no EXP, no loss.
 * me = { on, x, y, vy, hp, guard, down, act, combo … } lives on the scene's state. Input comes as a ref: { left, right, guard, ev: [] }.
 */
import { sfx } from '../lib/sfx'
import { gvFx } from './huntShow'
import { GY } from './huntRoad'

export const HOME = 156, LO = 18, IDLE = 9000, HEARTS = 5
/** what the monster can do to him: how it is told, how it is answered, how far it reaches */
export const FOE = {
  smash: { sign: 'GUARD', c: '#7dd3fc', reach: 150, tell: 820, ok: (m) => m.guardT != null || m.away > 150 }, sweep: { sign: 'JUMP', c: '#86efac', reach: 230, tell: 760, ok: (m) => m.y > 14 }, rush: { sign: 'JUMP', c: '#fca5a5', reach: 400, tell: 980, ok: (m) => m.y > 14 || (m.guardT != null && m.guardT < 260) },
}
const KINDS = Object.keys(FOE)
export const fresh = (now, x) => ({ on: true, x: x ?? HOME, y: 0, vy: 0, hp: HEARTS, at: now, combo: 0, comboAt: 0, chain: 0, best: 0, foes: 0, hits: 0, parry: 0, away: 200 })
const word = (text, x, y, color, life = 800) => ({ kind: 'num', text, x, y, life, color })

/** once a frame. mx = middle of the monster, tools = { hit(big), kick, fill } from the scene. Returns true while he leads the hero */
export function lead(s, c, now, dt, pad, mx, tools) {
  const P = pad?.current; if (!P) { if (s.me) s.me.on = false; return false } const ev = P.ev.splice(0); let m = s.me
  if (ev.length || P.left || P.right || P.guard) { if (!m?.on) { const keep = m; m = s.me = { ...fresh(now, s.pos?.knight ? s.pos.knight.x - 32 : HOME), ...(keep ? { best: keep.best, foes: keep.foes, hits: keep.hits, parry: keep.parry } : {}) }; tools.say('คุณคุมฮีโร่แล้ว', '#fde047') } m.at = now }
  if (!m?.on) return false
  if (now - m.at > IDLE) { m.on = false; tools.say('ทีมล่าต่อเอง', '#bbf7d0'); return false }
  if (m.down > 0) { m.down -= dt; if (m.down <= 0) { m.hp = HEARTS; m.x = HOME; tools.say('ลุกแล้ว!', '#86efac') } return true }
  const hi = mx - 74, v = P.guard ? 0.05 : 0.15; if (!m.dash) { if (P.left) m.x -= v * dt; if (P.right) m.x += v * dt; m.face = P.left && !P.right ? -1 : 1 } m.move = (P.left || P.right) && !m.dash
  if (m.kb > 0) { m.x -= m.kb * dt; m.kb = Math.max(0, m.kb - dt * 0.0011) }
  m.guardT = P.guard && m.y === 0 ? (m.guardT ?? 0) + dt : null
  for (const e of ev) {
    if (e === 'jump' && m.y === 0) { m.vy = 0.36; m.y = 0.1; sfx('dash') }
    if (e === 'hit' && (!m.act || now - m.act > 190)) { m.act = now; m.chain = now - (m.actEnd || 0) < 620 ? (m.chain % 3) + 1 : 1; m.actEnd = now; if (mx - 74 - m.x > 26 && c) { m.dash = { t: now, from: m.x, to: hi } } else if (c) blow(s, c, now, m, tools) ; else sfx('whoosh') }
  }
  if (m.dash) { const u = Math.min(1, (now - m.dash.t) / 150); m.x = m.dash.from + (m.dash.to - m.dash.from) * u; if (u >= 1) { m.dash = null; if (c) blow(s, c, now, m, tools) } }
  if (m.y > 0) { m.vy -= 0.00105 * dt; m.y = Math.max(0, m.y + m.vy * dt); if (m.y === 0) m.vy = 0 }
  m.x = Math.max(LO, Math.min(hi, m.x)); m.away = mx - m.x - 32; if (now - m.comboAt > 1500) m.combo = 0
  if (c && !(c.ent > 0)) foe(s, c, now, m, mx, tools)
  return true
}
function blow(s, c, now, m, T) {
  const big = m.chain === 3, open = c.stun > now; m.combo++; m.comboAt = now; m.hits++; m.best = Math.max(m.best, m.combo); T.hit(open ? (big ? 0.12 : 0.07) : big ? 0.06 : 0.03, big, open); T.fill(open ? 7 : big ? 5 : 3)
}
function foe(s, c, now, m, mx, T) {
  if (c.stun > now || (c.sp && now - c.sp.t < 1700) || c.duo) { c.fa = null; c.fn = Math.max(c.fn || 0, now + 700); return } c.fn ??= now + 1500
  if (!c.fa && now > c.fn && c.pre > 0) { c.fa = { k: KINDS[Math.floor(Math.random() * 3)], t: now }; sfx('blip') } const A = c.fa; if (!A) return; const K = FOE[A.k], a = now - A.t
  if (a > K.tell && !A.go) { A.go = now; c.lunge = now; c.tgt = 'knight'; sfx('whoosh') }
  if (A.go && !A.done && now - A.go > (A.k === 'rush' ? 200 : 130)) {
    A.done = true; c.fn = now + 1500 + Math.random() * 900; setTimeout(() => { if (c.fa === A) c.fa = null }, 260); const near = m.away < K.reach
    if (!near) { s.fx.push(word('พ้นระยะ', m.x + 32, GY - 78, '#cbd5e1')); return }
    if (K.ok(m)) { const sharp = A.k === 'smash' ? m.guardT != null && m.guardT < 300 : m.y > 14; m.parry++; m.combo += 2; m.comboAt = now; m.best = Math.max(m.best, m.combo); c.stun = now + (sharp ? 1700 : 900); s.fx.push(gvFx('parryflash', m.x + 66, GY - 40 - m.y, 64), word(sharp ? 'PERFECT!' : 'NICE!', m.x + 40, GY - 86, '#fde047', 950)); s.stopUntil = now + 80; T.fill(sharp ? 14 : 7); T.kick(4, 160); sfx(sharp ? 'perfect' : 'clash') }
    else { m.hp--; m.combo = 0; m.kb = 0.34; m.hurtAt = now; s.fx.push(gvFx('impact', m.x + 32, GY - 34, 50)); T.hurt(m.x + 32, GY - 66); T.kick(6, 220); sfx('hurt'); if (m.hp <= 0) { m.down = 3600; s.fx.push(word('DOWN!', m.x + 32, GY - 84, '#fca5a5', 1400)) } }
  }
}
/** the answer that is asked for, over the hero's head, and how far the blow will reach on the ground */
export function foeSign(g, c, now, mx, m) {
  const A = c?.fa; if (!A || A.done) return; const K = FOE[A.k], u = Math.min(1, (now - A.t) / K.tell); g.save(); g.fillStyle = K.c; g.globalAlpha = 0.16 + 0.22 * u; const w = Math.min(mx - 20, K.reach * u); g.fillRect(mx - 20 - w, GY - 4, w, 8); g.globalAlpha = 1; g.translate(Math.max(50, m.x + 32), GY - 84 - m.y * 0.4); const z = 1 + Math.sin(now / 45) * 0.07 + (u > 0.85 ? 0.2 : 0); g.scale(z, z); g.font = 'bold 21px sans-serif'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = '#0b1220'; g.strokeText(K.sign, 0, 0); g.fillStyle = K.c; g.fillText(K.sign, 0, 0); g.restore()
}
/** the hero's own picture now: { x, lift, sheet, f } */
export function mePose(s, sprite, now, i) {
  const m = s.me; if (!m?.on) return null; if (m.down > 0) return { x: m.x, lift: 0, sit: true }
  if (m.act && now - m.act < 330) return { x: m.x, lift: -m.y, sheet: `${sprite}_atk`, f: Math.min(8, Math.floor(((now - m.act) / 330) * 9)) }
  return { x: m.x, lift: -m.y - (m.move && m.y === 0 ? Math.abs(Math.sin(now / 80)) * 3 : 0), sheet: `${sprite}_idle`, f: Math.floor(now / (m.move ? 90 : 160) + i), guard: m.guardT != null, hurt: m.hurtAt && now - m.hurtAt < 300 ? (now - m.hurtAt) / 300 : null }
}
/** hearts and the shield he holds */
export function meHud(g, s) {
  const m = s.me; if (!m?.on) return; for (let i = 0; i < HEARTS; i++) { const x = 10 + i * 13, y = 12; g.fillStyle = '#0b1220'; g.fillRect(x - 1, y - 1, 12, 10); g.fillStyle = i < m.hp ? '#f43f5e' : '#334155'; g.fillRect(x, y, 4, 3); g.fillRect(x + 6, y, 4, 3); g.fillRect(x, y + 2, 10, 3); g.fillRect(x + 2, y + 5, 6, 2); g.fillRect(x + 4, y + 7, 2, 1) }
  if (m.guardT != null) { const x = m.x + 58, y = GY - 50; g.save(); g.globalAlpha = 0.85; g.fillStyle = m.guardT < 300 ? '#e0f2fe' : '#7dd3fc'; for (let i = 0; i < 9; i++) { const q = Math.sin((i / 8) * Math.PI) * 9; g.fillRect(Math.round(x + q), y + i * 5, 4, 5) } g.restore() }
}
