/** What each arcade game looks and sounds like: draw(g, s, v, fx, look), on(event, s, v, fx, look), its buttons and its 30-second lesson. */
import { TYPES, SKILLS } from '../../lib/arcade/siege'
import { HP as BOSS_HP, HEARTS, phaseOf } from '../../lib/arcade/boss'
import { MOVES } from '../../lib/arcade/duel'
import { W as DW, H as DH, spikeUp, light } from '../../lib/arcade/dungeon'
import { band, LEAD, PERFECT } from '../../lib/arcade/forge'
import { COLS, ROWS } from '../../lib/arcade/garden'
import { HEARTS as CAR_HEARTS } from '../../lib/arcade/caravan'
import { ITEMS, needle } from '../../lib/arcade/shop'
import { clamp } from '../../lib/arcade/kit'
import { sfx } from '../../lib/sfx'
import { actor, pic, cover, scroll, icon, text, bar, img } from './paint'

const HOT = ['#fde047', '#fb923c', '#fff'], ICE = ['#bae6fd', '#38bdf8', '#fff'], RED = ['#f87171', '#ef4444', '#fff']
const hearts = (g, n, max, x, y, z) => { for (let i = 0; i < max; i++) { g.globalAlpha = i < n ? 1 : 0.25; icon(g, '❤', x + i * (z + 3), y, z) } g.globalAlpha = 1 }

/* ---------------- town defence ---------------- */
const laneY = (v, l) => v.H * (0.2 + ((l + 0.82) * 0.78) / 3), SX = (v, x) => (v.W * x) / 100
const siege = {
  th: 'ป้องกันเมือง', pad: 'ud', auto: true, tap: 'แตะเลนเพื่อย้ายไป', keysLR: true,
  btn: [{ k: 'b', e: '🌪', th: SKILLS.b.th, key: 'KeyJ', cd: (s) => [s.cd.b, SKILLS.b.cd] }, { k: 'c', e: '🔥', th: SKILLS.c.th, key: 'KeyK', cd: (s) => [s.cd.c, SKILLS.c.cd] }, { k: 'd', e: '🏹', th: SKILLS.d.th, key: 'KeyL', cd: (s) => [s.cd.d, SKILLS.d.cd] }, { k: 'e', e: '🔨', th: SKILLS.e.th, key: 'KeyU', cd: (s) => [s.cd.e, SKILLS.e.cd] }, { k: 't', e: '🎯', th: 'กับดัก', key: 'KeyI', n: (s) => s.trapN }],
  how: ['▲▼ ย้ายเลน ฮีโร่ฟันเองเมื่อศัตรูเข้าใกล้', 'กดสกิลให้ตรงจังหวะ วางกับดักดักทาง', 'ด่านพังแล้วศัตรูจะเข้าเมือง'],
  draw(g, s, v, fx, L) {
    const { W, H } = v; cover(g, 'stage_siege', 0, 0, W, H * 0.24, { ay: 0.4 })
    for (let l = 0; l < 3; l++) { const y0 = H * (0.2 + (l * 0.78) / 3), h = (H * 0.78) / 3; g.fillStyle = l % 2 ? '#3f6b3a' : '#477541'; g.fillRect(0, y0, W, h + 1); g.fillStyle = '#8a6a45'; g.fillRect(0, y0 + h * 0.62, W, h * 0.26); g.fillStyle = '#a07e54'; for (let i = 0; i < 26; i++) g.fillRect(((i * 97 + l * 41) % 100) * W * 0.01, y0 + h * (0.65 + ((i * 37) % 20) / 100), 5, 3); g.fillStyle = '#5c8a52'; for (let i = 0; i < 18; i++) g.fillRect(((i * 53 + l * 29) % 100) * W * 0.01, y0 + h * (0.12 + ((i * 31) % 44) / 100), 3, 5); if (l === s.lane) { g.fillStyle = `rgba(253,224,71,${0.1 + 0.05 * Math.sin(s.t * 6)})`; g.fillRect(0, y0, W, h) } }
    g.fillStyle = '#475569'; g.fillRect(0, H * 0.2, SX(v, 5.5), H * 0.78); const Z = Math.min(H * 0.24, W * 0.21)
    for (let l = 0; l < 3; l++) { const y = laneY(v, l); pic(g, 'bld_tower_2', SX(v, 5), y + 2, Z * 1.05); const w = s.wall[l] / s.wallMax[l]; if (w > 0) { pic(g, 'ps_crates', SX(v, 13), y + 4, Z * 0.72 * (0.7 + 0.3 * w)); bar(g, SX(v, 13) - 20, y - Z * 0.8, 40, 5, w, w > 0.5 ? '#4ade80' : w > 0.25 ? '#fbbf24' : '#f87171') } else text(g, 'ด่านแตก!', SX(v, 14), y - Z * 0.35, 12, '#fca5a5') }
    for (const p of s.party) actor(g, ['mage', 'ranger', 'healer'][p.lane], SX(v, 7), laneY(v, p.lane) - Z * 0.5, Z * 0.62, { t: s.t + p.lane, act: p.t > 1.6 ? 'atk' : 'idle', p: p.t > 1.6 ? (2.1 - p.t) / 0.5 : null, shadow: false })
    for (const t of s.traps) if (t.n > 0) { const x = SX(v, t.x), y = laneY(v, t.lane); g.fillStyle = '#334155'; g.fillRect(x - 15, y - 4, 30, 6); g.fillStyle = '#cbd5e1'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - 14 + i * 6, y - 3); g.lineTo(x - 11 + i * 6, y - 13); g.lineTo(x - 8 + i * 6, y - 3); g.fill() } }
    const list = [...s.foes.map((f) => ({ y: f.lane, f })), { y: s.lane, hero: true }].sort((a, b) => a.y - b.y)
    for (const o of list) {
      if (o.hero) { const y = laneY(v, s.lane) - Math.sin((s.hop / 0.18) * Math.PI) * 14, a = s.atk > 0; actor(g, 'hero', SX(v, s.x), y, Z, { t: s.t, act: a ? 'atk' : 'idle', p: a ? 1 - s.atk / 0.27 : null }); continue }
      const f = o.f, T = TYPES[f.t], x = SX(v, f.x), y = laneY(v, f.lane) - (T.fly ? Z * 0.35 + Math.sin(s.t * 5 + f.id) * 5 : 0), z = Z * (T.boss ? 1.5 : f.t === 'B' ? 1.12 : f.t === 'W' ? 0.66 : 0.82)
      actor(g, `mon:${L.mon?.(f.t) || 'slime_g'}`, x, y, z, { t: s.t + f.id * 0.3, face: -1, flash: f.flash, tint: f.slow ? '#60a5fa' : null }); if (f.hp < f.max) bar(g, x - z * 0.3, y - z - 5, z * 0.6, 4, f.hp / f.max, '#fb7185')
    }
  },
  hud: (g, s, v) => { bar(g, 10, 44, Math.min(170, v.W * 0.4), 9, 1 - s.lost / Math.max(1, s.total), '#4ade80'); text(g, `เมือง · เหลือ ${s.plan.length + s.foes.length}`, 12, 64, 12, '#fff', { align: 'left' }) },
  on(e, s, v, fx) {
    const x = e.x != null ? SX(v, e.x) : 0, y = e.lane != null ? laneY(v, e.lane) - v.H * 0.07 : 0
    if (e.k === 'swing') { fx.slash(x + 16, y, { r: v.H * 0.08, tilt: Math.random() - 0.5 }); if (e.hit) sfx('slash') } if (e.k === 'hit') { fx.spark(x, y, { n: 5, colors: e.kind === 'fire' ? HOT : ICE }); fx.text(x, y - 18, String(Math.round(e.n)), { size: e.n > 2 ? 18 : 13, c: e.kind === 'fire' ? '#fdba74' : '#fff', life: 0.5 }) }
    if (e.k === 'kill') { sfx('kill'); fx.sheet('fx_boom_anim', x, y, v.H * 0.16); fx.spark(x, y, { n: 14 }); fx.pow(2) } if (e.k === 'spin') { sfx('whoosh'); fx.ring(x, y + 14, { r: SX(v, 24), flat: 0.35, c: '#e0f2fe', w: 14 }); fx.sheet('fx_whirl_anim', x + 10, y, v.H * 0.24); fx.pow(5, 0.05) }
    if (e.k === 'fire') { sfx('magic'); fx.beam(x, y, v.W, y, { c: '#fb923c', w: 34, life: 0.35 }); fx.beam(x, y, v.W, y, { c: '#fef08a', w: 14, life: 0.3 }); fx.light('#fb923c', 0.3); fx.pow(9, 0.07) } if (e.k === 'rain') { sfx('clash'); for (let i = 0; i < 22; i++) { const a = Math.random() * v.W; fx.beam(a + 40, v.H * (0.1 + Math.random() * 0.3), a, v.H * (0.4 + Math.random() * 0.5), { c: '#fef9c3', w: 3, life: 0.25 + Math.random() * 0.2 }) } fx.pow(6) }
    if (e.k === 'mend') { sfx('build'); fx.sheet('fx_heal_anim', SX(v, 13), y, v.H * 0.2) } if (e.k === 'trap') sfx('place'); if (e.k === 'arrow') { fx.beam(SX(v, 8), y - 10, SX(v, e.to), y + 6, { c: '#fef9c3', w: 3, life: 0.14 }); sfx('whoosh') }
    if (e.k === 'crash') { sfx('rumble'); fx.smoke(SX(v, 13), y, { n: 12, c: '#a8a29e' }); fx.pow(12); fx.text(SX(v, 20), y - 20, 'ด่านแตก!', { c: '#fca5a5', size: 20 }) } if (e.k === 'leak') { sfx('hurt'); fx.light('#ef4444', 0.5); fx.pow(9); fx.text(SX(v, 14), y - 30, `หลุด ${e.n}`, { c: '#f87171', size: 20 }) } if (e.k === 'roar') { sfx('roar'); fx.pow(10); fx.text(v.W / 2, v.H * 0.3, 'หัวหน้าทัพมาแล้ว!', { c: '#fca5a5', size: 26, life: 1.4, up: 20 }) }
  },
}

/* ---------------- raid boss ---------------- */
const TELL = { slam: '⬇ ทุบพื้น', sweep: '⬆ กระโดด!', charge: '➡ พุ่งชน', bolt: '🛡 ปัดกลับ', rain: '☄ หลบวงแดง' }
const gy = (v) => v.H * 0.8
const boss = {
  th: 'ศึกบอส', pad: 'lr',
  btn: [{ k: 'a', e: '⚔', th: 'ฟัน', key: 'KeyJ', big: true }, { k: 'd', e: '🛡', th: 'ปัด', key: 'KeyK' }, { k: 'c', e: '🏃', th: 'กลิ้ง', key: 'KeyL', cd: (s) => [s.rollCd, 0.75] }, { k: 'b', e: '⬆', th: 'กระโดด', key: 'Space' }, { k: 'e', e: '👥', th: 'ท่ารวม', key: 'KeyU', fill: (s) => s.ult / 100 }],
  how: ['วงแดง = อย่ายืน · คลื่น = กระโดด', 'ปัดตอนท่ากำลังจะโดน เกราะบอสจะร้าวเร็ว', 'เกราะแตกแล้วรุมตี ดาเมจ ×2'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, G = gy(v), ph = phaseOf(s); cover(g, L.bg || 'bt_3', 0, 0, W, H, { ay: 1, dark: [0.05, 0.18, 0.3][ph - 1] }); if (ph > 1) { g.fillStyle = `rgba(${ph > 2 ? '220,38,38' : '147,51,234'},${0.1 + 0.05 * Math.sin(s.t * 3)})`; g.fillRect(0, 0, W, H) }
    g.fillStyle = 'rgba(15,23,42,.35)'; g.fillRect(0, G + 4, W, H - G)
    for (const z of s.zones) if (z.t > 0) { const p = clamp(z.t / z.w, 0, 1), x = SX(v, z.x), r = SX(v, z.r); g.fillStyle = `rgba(239,68,68,${0.18 + 0.3 * p})`; g.beginPath(); g.ellipse(x, G + 2, r, 13, 0, 0, 7); g.fill(); g.strokeStyle = p > 0.75 ? '#fff' : '#f87171'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, G + 2, r * p, 13 * p, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, G + 2, r, 13, 0, 0, 7); g.stroke(); if (p > 0.35) pic(g, 'fx_meteor', x, G - (1 - p) * H * 0.9, 46) }
    const a = s.act, tell = a && a.t < a.w; if (tell && a.k === 'charge') { const d = Math.sign(a.x - s.bx) || -1; g.fillStyle = `rgba(239,68,68,${0.15 + 0.3 * (a.t / a.w)})`; g.fillRect(d < 0 ? 0 : SX(v, s.bx), G - 34, d < 0 ? SX(v, s.bx) : W, 36) } if (tell && a.k === 'sweep') { g.strokeStyle = '#fde047'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(0, G - 6); g.lineTo(W, G - 6); g.stroke(); g.setLineDash([]) }
    const Z = Math.min(H * 0.46, W * 0.44), bx = SX(v, s.bx), sh = tell ? Math.sin(s.t * 60) * 3 * (a.t / a.w) : 0, st = s.stun > 0
    actor(g, L.boss ? `mon:${L.boss}` : 'golem', bx + sh, G + 6, Z, { t: st ? 0 : s.t, face: s.bdir, flash: fx.bflash > 0 ? 1 : 0, sy: tell ? 1 - 0.12 * (a.t / a.w) : 1, sx: tell ? 1 + 0.08 * (a.t / a.w) : 1, rot: st ? 0.16 * s.bdir : 0, tint: st ? '#c084fc' : null }); if (st) for (let i = 0; i < 4; i++) icon(g, '⭐', bx + Math.cos(s.t * 5 + i * 1.57) * Z * 0.25, G - Z * 0.95 + Math.sin(s.t * 5 + i * 1.57) * 8, 18)
    if (tell) text(g, TELL[a.k].slice(TELL[a.k].indexOf(' ') + 1), bx, G - Z - 8, 17, '#fecaca')
    for (const w of s.waves) { const x = SX(v, w.x); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(x - 16, G + 4); g.quadraticCurveTo(x, G - 42, x + 16, G + 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 7, G + 4); g.quadraticCurveTo(x, G - 24, x + 7, G + 4); g.fill() }
    for (const b of s.bolts) { const x = SX(v, b.x), y = G - H * 0.1; g.fillStyle = b.back ? '#38bdf8' : '#a855f7'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill() }
    const hz = Math.min(H * 0.27, W * 0.27), hx = SX(v, s.x), hy = G + 8 - s.y * H * 0.012, at = s.atk > 0, ro = s.roll > 0
    ;['mage', 'ranger', 'healer'].forEach((m, i) => actor(g, m, SX(v, 5 + i * 6), G - 4, hz * 0.6, { t: s.t + i, alpha: 0.85 }))
    actor(g, 'hero', hx, hy, hz, { t: s.t, face: s.dir, act: at ? 'atk' : 'idle', p: at ? 1 - s.atk / 0.42 : null, rot: ro ? (1 - s.roll / 0.34) * 6.28 * s.dir * 0.5 : 0, sy: ro ? 0.7 : 1, alpha: s.inv > 0 && Math.floor(s.t * 16) % 2 ? 0.45 : 1 }); if (s.par > 0) { g.strokeStyle = '#7dd3fc'; g.lineWidth = 5; g.beginPath(); g.arc(hx, hy - hz * 0.45, hz * 0.52, 0, 7); g.stroke() }
  },
  hud(g, s, v) { const w = v.W - 20; bar(g, 10, 44, w, 13, s.hp / BOSS_HP, '#f43f5e', { seg: 3, label: `เฟส ${phaseOf(s)}` }); bar(g, 10, 64, w, 6, s.stun > 0 ? s.stun / 4.2 : s.brk / 100, s.stun > 0 ? '#c084fc' : '#fbbf24'); hearts(g, s.hearts, HEARTS, 20, 86, 18); if (s.combo > 2) text(g, `${s.combo} HIT`, v.W - 12, 88, 18, '#fde047', { align: 'right' }) },
  on(e, s, v, fx, L) {
    const G = gy(v), x = e.x != null ? SX(v, e.x) : 0, hz = v.H * 0.13, bx = SX(v, s.bx)
    if (e.k === 'swing') { fx.slash(x + s.dir * 26, G - hz, { r: 40 + e.n * 12, dir: s.dir, tilt: [-0.4, 0.5, 0][e.n], w: 9 + e.n * 5 }); sfx(e.hit ? 'slash' : 'whoosh') } if (e.k === 'bhit') { fx.bflash = 0.07; fx.spark(bx - s.bdir * -12, G - hz * 1.3, { n: e.crit ? 18 : 9, colors: e.crit ? ['#e9d5ff', '#c084fc', '#fff'] : HOT }); fx.text(bx + (Math.random() - 0.5) * 50, G - hz * 2.4, String(Math.round(e.n * 10)), { size: e.crit ? 27 : 18, c: e.crit ? '#e9d5ff' : '#fff' }); fx.pow(e.crit ? 7 : 3, e.crit ? 0.05 : 0.025); sfx(e.crit ? 'crit' : 'hit') }
    if (e.k === 'parry') { sfx('perfect'); fx.light('#7dd3fc', 0.35); fx.ring(x, G - hz, { r: 90, c: '#7dd3fc', w: 10 }); fx.spark(x, G - hz, { n: 24, colors: ICE, sp: 360 }); fx.text(x, G - hz * 2.2, 'ปัดได้!', { c: '#7dd3fc', size: 24 }); fx.pow(6, 0.12) } if (e.k === 'ouch') { sfx('hurt'); fx.light('#ef4444', 0.5); fx.pow(12, 0.08); fx.spark(x, G - hz, { n: 16, colors: RED }) }
    if (e.k === 'boom') { sfx('hit'); fx.sheet('fx_boom_anim', x, G - 20, 100); fx.ring(x, G, { r: SX(v, e.r) * 1.3, flat: 0.3, c: '#fb923c', w: 9 }); fx.smoke(x, G); fx.pow(8) } if (e.k === 'stomp') { sfx('rumble'); fx.pow(12); fx.smoke(x, G, { n: 10 }) } if (e.k === 'break') { sfx('rumble'); sfx('win'); fx.light('#c084fc', 0.7); fx.pow(18, 0.18); fx.spark(x, G - hz * 1.6, { n: 44, colors: ['#e9d5ff', '#c084fc', '#fde047'], sp: 460, size: 5 }); fx.text(v.W / 2, v.H * 0.36, 'เกราะแตก! รุมเลย', { c: '#e9d5ff', size: 30, life: 1.4, up: 20 }) }
    if (e.k === 'ult') { sfx('levelup'); fx.light('#fde047', 0.8); fx.pow(16, 0.2); for (let i = 0; i < 4; i++) fx.beam(SX(v, 5 + i * 8), v.H * 0.1 * i, bx, G - hz * 1.4, { c: ['#fde047', '#a78bfa', '#4ade80', '#fb7185'][i], w: 20, life: 0.5 }); fx.sheet('fx_pillar_anim', bx, G - 90, 220, { life: 0.6 }); fx.text(v.W / 2, v.H * 0.32, 'ท่ารวมสี่คน!', { c: '#fde047', size: 32, life: 1.2, up: 20 }) }
    if (e.k === 'tell') sfx(e.a === 'charge' ? 'roar' : 'magic'); if (e.k === 'dash') { sfx('whoosh'); fx.smoke(bx, G) } if (e.k === 'cast') sfx('cast'); if (e.k === 'jump' || e.k === 'roll') sfx('whoosh'); if (e.k === 'slain') { sfx('kill'); fx.light('#fff', 1); fx.pow(20, 0.25); fx.spark(bx, G - hz * 1.4, { n: 60, sp: 520, size: 6 }) }
  },
  tick: (fx, dt) => { fx.bflash = Math.max(0, (fx.bflash || 0) - dt) },
}

/* ---------------- arena duel ---------------- */
const duel = {
  th: 'ดวลในสนาม', pad: 'lr',
  btn: [{ k: 'a', e: '⚔', th: 'ฟันเร็ว', key: 'KeyJ', big: true }, { k: 'b', e: '🔨', th: 'ฟันหนัก', key: 'KeyK' }, { k: 'c', e: '🛡', th: 'การ์ด', key: 'KeyL', hold: true }, { k: 'd', e: '🏃', th: 'พุ่งหลบ', key: 'Space' }, { k: 'e', e: '⭐', th: 'ไม้ตาย', key: 'KeyU', fill: (s) => s.me.mt / 100 }],
  how: ['ยกการ์ดพอดีตอนโดนตี = ปัด คู่ต่อสู้เซ', 'ฟันหนักทุบการ์ด · พุ่งหลบแล้วสวน', 'สตามินาหมดจะช้า อย่ากดรัว'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, G = gy(v); cover(g, L.bg || 'bt_4', 0, 0, W, H, { ay: 1, dark: 0.08 }); g.fillStyle = 'rgba(15,23,42,.35)'; g.fillRect(0, G + 4, W, H - G)
    const Z = Math.min(H * 0.42, W * 0.38)
    for (const [a, who, me] of [[s.foe, L.npc || 'npc_guard', 0], [s.me, 'hero', 1]]) {
      const M = a.move && MOVES[a.move], wind = M && a.mt0 < M.s ? a.mt0 / M.s : null, p = M ? clamp(a.mt0 / (M.s + M.rec * 0.5), 0, 1) : null, x = SX(v, a.x) + (wind != null ? -a.dir * wind * (a.move === 'light' ? 5 : 14) : M ? a.dir * 12 : 0), ko = a.hp <= 0
      if (wind != null && a.move !== 'light') { g.fillStyle = a.move === 'ult' ? 'rgba(253,224,71,.45)' : 'rgba(248,113,113,.4)'; g.beginPath(); g.arc(x, G - Z * 0.45, Z * (0.3 + 0.3 * wind), 0, 7); g.fill() }
      if (a.dash > 0) for (let i = 1; i < 4; i++) actor(g, who, x - a.dashDir * i * 14, G + 6, Z, { t: s.t, face: a.dir, alpha: 0.18, shadow: false })
      actor(g, who, x, G + 6, Z, { t: s.t, face: a.dir, act: M ? 'atk' : 'idle', p, flash: a.stag > 0.12 && a.stag < 0.9 && fx[me ? 'mf' : 'ff'] > 0 ? 1 : 0, rot: ko ? -a.dir * 1.4 : a.stag > 0 ? -a.dir * 0.14 : a.guard ? 0 : M && wind == null ? a.dir * 0.1 : 0, sy: a.guard ? 0.94 : 1, tint: a.stag > 0.5 ? '#c084fc' : null })
      if (a.guard) { g.strokeStyle = a.gT < 0.18 ? '#fff' : '#7dd3fc'; g.lineWidth = a.gT < 0.18 ? 6 : 4; g.beginPath(); g.arc(x + a.dir * Z * 0.14, G - Z * 0.42, Z * 0.36, -1.2 + (a.dir < 0 ? Math.PI : 0), 1.2 + (a.dir < 0 ? Math.PI : 0)); g.stroke() } if (wind != null && !me) text(g, a.move === 'light' ? '!' : a.move === 'heavy' ? '!!' : 'ไม้ตาย!', x, G - Z - 6, a.move === 'light' ? 18 : 26, a.move === 'light' ? '#fff' : '#fca5a5')
    }
  },
  hud(g, s, v, L) { const w = v.W / 2 - 34; for (const [a, i] of [[s.me, 0], [s.foe, 1]]) { const x = i ? v.W - 10 - w : 10; bar(g, x, 44, w, 13, a.hp / a.max, i ? '#f43f5e' : '#4ade80'); bar(g, x, 62, w * 0.8, 5, a.st / 100, '#fbbf24'); bar(g, x, 72, w * 0.8, 5, a.mt / 100, a.mt >= 100 ? '#fff' : '#a78bfa') } text(g, L.name || 'คู่ต่อสู้', v.W - 12, 88, 13, '#fff', { align: 'right' }); if (s.combo > 1) text(g, `${s.combo} คอมโบ`, 12, 92, 17, '#fde047', { align: 'left' }) },
  on(e, s, v, fx) {
    const G = gy(v), a = e.me ? s.me : s.foe, x = SX(v, a.x), y = G - v.H * 0.18, o = e.me ? s.foe : s.me
    if (e.k === 'wind') sfx('whoosh'); if (e.k === 'hit') { fx[e.me ? 'mf' : 'ff'] = 0.1; const big = e.m !== 'light'; sfx(big ? 'crit' : 'hit'); fx.slash(x, y, { r: big ? 70 : 46, dir: o.dir, w: big ? 16 : 9, tilt: Math.random() - 0.5 }); fx.spark(x, y, { n: big ? 26 : 12, colors: e.me ? RED : HOT, sp: big ? 380 : 240 }); fx.text(x, y - 40, String(e.n), { size: big ? 32 : 20, c: e.me ? '#fca5a5' : '#fff' }); fx.pow(big ? 12 : 4, big ? 0.1 : 0.04); if (e.m === 'ult') { fx.light('#fde047', 0.8); fx.sheet('fx_pillar_anim', x, G - 80, 200) } }
    if (e.k === 'block') { sfx('block'); fx.spark(x, y, { n: 8, colors: ICE }); fx.pow(2) } if (e.k === 'crush') { sfx('clash'); fx.ring(x, y, { r: 80, c: '#f87171', w: 10 }); fx.text(x, y - 50, 'การ์ดแตก!', { c: '#fca5a5', size: 24 }); fx.pow(10, 0.1) } if (e.k === 'parry') { sfx('perfect'); fx.light('#7dd3fc', 0.35); fx.ring(x, y, { r: 90, c: '#7dd3fc', w: 10 }); fx.text(x, y - 50, 'ปัด!', { c: '#7dd3fc', size: 26 }); fx.pow(7, 0.14) }
    if (e.k === 'dodge') { fx.text(x, y - 40, 'หลบ!', { c: '#a7f3d0', size: 20 }); sfx('whoosh') } if (e.k === 'dash') fx.smoke(x, G, { n: 4 }); if (e.k === 'ko') { sfx(e.win ? 'win' : 'fail'); fx.light('#fff', 0.9); fx.pow(18, 0.35); fx.text(v.W / 2, v.H * 0.38, 'K.O.!', { size: 54, c: '#fde047', life: 1.4, up: 10 }) }
  },
  tick: (fx, dt) => { fx.mf = Math.max(0, (fx.mf || 0) - dt); fx.ff = Math.max(0, (fx.ff || 0) - dt) },
}

/* ---------------- dungeon ---------------- */
let DARK = null
const THEME = { map_forest: ['#1c3a2b', '#2b5a3e', '#56724a'], map_desert: ['#6b4a22', '#9a6f38', '#c49a5a'], map_snow: ['#33506e', '#5c7fa3', '#a9c2d8'], map_volcano: ['#3a1717', '#6b2a22', '#5a4540'], map_swamp: ['#23331f', '#40583a', '#5b6b45'], map_shadow: ['#1d1533', '#3a2a5e', '#463c66'] }
const cam = (s, v) => { const T = Math.max(34, Math.min(v.W / 9, v.H / 8.2)), cx = clamp(s.x * T - v.W / 2, 0, Math.max(0, DW * T - v.W)), cy = clamp(s.y * T - v.H / 2, -40, Math.max(0, DH * T - v.H)); return { T, X: (x) => x * T - cx - Math.min(0, (DW * T - v.W) / 2), Y: (y) => y * T - cy } }
const dungeon = {
  th: 'สำรวจโบราณสถาน', pad: 'x4', dragMove: true, tap: 'ลากนิ้วเพื่อเดิน', btn: [{ k: 'a', e: '🏃', th: 'วิ่ง (เปลืองตะเกียง)', key: 'Space', hold: true, big: true }],
  how: ['ตะเกียงลดลงเรื่อย ๆ เก็บน้ำมันเติมไฟ', 'หาผลึก 3 ชิ้น ประตูจะเปิด', 'อย่าให้ผีเห็น · รอหนามหดก่อนเดิน'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, C = cam(s, v), T = C.T, P = THEME[(L.bg || '').replace(/_(morning|evening|night)$/, '')] || ['#2a2f45', '#434a68', '#5b5a63']; g.fillStyle = '#05070f'; g.fillRect(0, 0, W, H)
    const R = light(s) + 1.6; for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { if (Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) > R + 1.2 && !(s.reveal > s.t)) continue; const X = Math.floor(C.X(x)), Y = Math.floor(C.Y(y)), w = s.g[y][x]; g.fillStyle = w ? P[0] : P[2]; g.fillRect(X, Y, T + 1, T + 1); if (w) { g.fillStyle = P[1]; g.fillRect(X, Y, T + 1, T * 0.62); g.fillStyle = P[0]; const o = (x + y) % 2 ? 0.3 : 0.6; g.fillRect(X, Y + T * 0.3, T, 2); g.fillRect(X + T * o, Y, 2, T * 0.3); g.fillRect(X + T * (0.9 - o), Y + T * 0.3, 2, T * 0.32) } else { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X, Y, T, 2); g.fillRect(X, Y, 2, T); if ((x * 7 + y * 13) % 5 === 0) g.fillRect(X + T * 0.3, Y + T * 0.4, T * 0.3, 3) } }
    for (const p of s.spikes) { const X = C.X(p.x), Y = C.Y(p.y), up = spikeUp(s, p); g.fillStyle = '#1f2937'; g.fillRect(X - T * 0.36, Y - T * 0.3, T * 0.72, T * 0.66); g.fillStyle = up ? '#e2e8f0' : '#64748b'; for (let i = 0; i < 6; i++) { const a = X - T * 0.24 + (i % 3) * T * 0.24, b = Y + (i > 2 ? T * 0.26 : 0), h = up ? T * 0.34 : 4; g.beginPath(); g.moveTo(a - 5, b); g.lineTo(a, b - h); g.lineTo(a + 5, b); g.fill() } }
    pic(g, s.open ? 'pr_goldarch' : 'cr_bonearch', C.X(s.exit.x), C.Y(s.exit.y + 0.42), T * 1.15)
    for (const i of s.items) if (!i.got) { const b = Math.sin(s.t * 4 + i.x) * 4; g.fillStyle = i.k === 'shard' ? 'rgba(125,211,252,.35)' : 'rgba(253,224,71,.25)'; g.beginPath(); g.arc(C.X(i.x), C.Y(i.y), T * 0.36, 0, 7); g.fill(); icon(g, i.k === 'shard' ? '💎' : i.k === 'oil' ? '🏮' : '🪙', C.X(i.x), C.Y(i.y) + b, T * 0.56) }
    for (const h of s.ghosts) { pic(g, 'am_ghost', C.X(h.x), C.Y(h.y) + T * 0.4 + Math.sin(s.t * 5) * 3, T * 0.9, { alpha: h.hunt > 0 ? 1 : 0.75, flip: h.x > s.x }); if (h.hunt > 0) text(g, '!', C.X(h.x), C.Y(h.y) - T * 0.65, 24, '#f87171') }
    actor(g, 'hero', C.X(s.x), C.Y(s.y) + T * 0.4 - (s.walk ? Math.abs(Math.sin(s.t * 12)) * 4 : 0), T * 1.35, { t: s.t, face: s.face, alpha: s.inv > 0 && Math.floor(s.t * 14) % 2 ? 0.4 : 1 })
    if (!DARK) DARK = document.createElement('canvas'); const k = 0.25; if (DARK.width !== Math.ceil(W * k) || DARK.height !== Math.ceil(H * k)) { DARK.width = Math.ceil(W * k); DARK.height = Math.ceil(H * k) } const d = DARK.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, DARK.width, DARK.height); d.fillStyle = `rgba(3,5,14,${s.reveal > s.t ? 0.45 : 0.96})`; d.fillRect(0, 0, DARK.width, DARK.height); d.globalCompositeOperation = 'destination-out'
    const hole = (x, y, r, a = 1) => { const q = d.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.55, `rgba(0,0,0,${a * 0.85})`); q.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = q; d.fillRect(0, 0, DARK.width, DARK.height) }
    hole(C.X(s.x), C.Y(s.y), light(s) * T * (1 + Math.sin(s.t * 9) * 0.02)); if (s.open) hole(C.X(s.exit.x), C.Y(s.exit.y), T * 1.4, 0.8); for (const i of s.items) if (!i.got && i.k === 'shard') hole(C.X(i.x), C.Y(i.y), T * 0.7, 0.55)
    g.imageSmoothingEnabled = true; g.drawImage(DARK, 0, 0, W, H); g.imageSmoothingEnabled = false; g.fillStyle = `rgba(251,146,60,${0.07 + 0.02 * Math.sin(s.t * 9)})`; g.fillRect(0, 0, W, H)
    const goal = s.open ? s.exit : null; if (goal) { const a = Math.atan2(C.Y(goal.y) - C.Y(s.y), C.X(goal.x) - C.X(s.x)), r = T * 1.3; g.save(); g.translate(C.X(s.x) + Math.cos(a) * r, C.Y(s.y) + Math.sin(a) * r); g.rotate(a); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(12, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.fill(); g.restore() }
  },
  hud(g, s, v) { icon(g, '🏮', 20, 52, 22); bar(g, 36, 46, Math.min(180, v.W * 0.42), 11, s.oil / 60, s.oil > 20 ? '#fbbf24' : '#ef4444'); for (let i = 0; i < 3; i++) { g.globalAlpha = i < s.shards ? 1 : 0.25; icon(g, '💎', 20 + i * 26, 80, 22) } g.globalAlpha = 1; if (s.open) text(g, 'ประตูเปิดแล้ว!', 104, 80, 14, '#fde047', { align: 'left' }) },
  on(e, s, v, fx) { const C = cam(s, v), x = C.X(e.x ?? s.x), y = C.Y(e.y ?? s.y); if (e.k === 'get') { sfx(e.i === 'shard' ? 'perfect' : 'pickup'); fx.spark(x, y, { n: 16, colors: e.i === 'shard' ? ICE : HOT }); fx.text(x, y - 24, e.i === 'shard' ? `ผลึก ${s.shards}/3` : e.i === 'oil' ? '+ไฟ' : '+30', { c: e.i === 'shard' ? '#7dd3fc' : '#fde047', size: 20 }) } if (e.k === 'open') { sfx('open'); fx.light('#fde047', 0.5); fx.pow(8); fx.text(v.W / 2, v.H * 0.35, 'ประตูเปิดแล้ว ไปเลย!', { c: '#fde047', size: 24, life: 1.6, up: 10 }) } if (e.k === 'ouch') { sfx('hurt'); fx.light('#ef4444', 0.6); fx.pow(12, 0.08) } if (e.k === 'spot') { sfx('error'); fx.pow(3) } if (e.k === 'step') sfx('tap'); if (e.k === 'win') { sfx('win'); fx.light('#fff', 0.9) } if (e.k === 'dark') sfx('fail') },
}

/* ---------------- forge ---------------- */
const heatC = (h) => { const k = clamp(h / 100, 0, 1); return k < 0.5 ? `rgb(${90 + k * 280},${70 + k * 60},${80 - k * 60})` : `rgb(${230 + (k - 0.5) * 50},${100 + (k - 0.5) * 300},${50 + (k - 0.5) * 220})` }
const forge = {
  th: 'ตีเหล็กตามจังหวะ', pad: null, tap: 'แตะจอ = ตี', btn: [{ k: 'c', e: '🔥', th: 'สูบลม (กดค้าง)', key: 'KeyF', hold: true }, { k: 'b', e: '🔁', th: 'พลิก', key: 'KeyK' }, { k: 'a', e: '🔨', th: 'ตี', key: 'Space', big: true }],
  how: ['ตีตอนวงหุบพอดีที่เส้นทอง', 'สูบลมให้ไฟอยู่ช่วงเขียว ไฟเย็นตีได้ครึ่งเดียว', 'ป้ายสีฟ้า = ต้องกดพลิก'],
  draw(g, s, v) {
    const { W, H } = v; cover(g, 'ws_smith', 0, 0, W, H, { ay: 1, dark: 0.55, ox: 0.2 }); const cx = W / 2, ay = H * 0.62, gl = g.createRadialGradient(cx, ay, 10, cx, ay, W * 0.6); gl.addColorStop(0, `rgba(251,146,60,${0.15 + s.heat / 260})`); gl.addColorStop(1, 'rgba(251,146,60,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H)
    const z = Math.min(H * 0.4, W * 0.5); pic(g, 'camp_anvil', cx, ay + z * 0.62, z); const bw = Math.min(W * 0.72, 460), bx = cx - bw / 2, by = ay - z * 0.24, prog = clamp(s.shape / Math.max(1, s.total), 0, 1)
    g.save(); if (s.side) { g.translate(0, 2 * by + 14); g.scale(1, -1) } g.fillStyle = '#0b1220'; g.beginPath(); g.moveTo(bx - 4, by - 5); g.lineTo(bx + bw - 26 * prog, by - 5); g.lineTo(bx + bw + 8, by + 7); g.lineTo(bx + bw - 26 * prog, by + 21); g.lineTo(bx - 4, by + 21); g.fill(); g.fillStyle = heatC(s.heat); g.beginPath(); g.moveTo(bx, by - 1); g.lineTo(bx + bw - 26 * prog, by - 1); g.lineTo(bx + bw + 2, by + 7); g.lineTo(bx + bw - 26 * prog, by + 17); g.lineTo(bx, by + 17); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(bx, by + 1, bw * 0.92, 4); g.restore()
    const SPX = (i) => bx + bw * (0.12 + (0.76 * i) / (s.spots - 1)), next = s.notes.filter((n) => !n.g && n.t - s.t < LEAD && n.t > s.t - 0.2)
    for (const n of next.slice(0, 3).reverse()) { const p = clamp((n.t - s.t) / LEAD, 0, 1), x = n.k === 'flip' ? cx : SPX(n.spot), c = n.k === 'flip' ? '#38bdf8' : '#fde047'; g.globalAlpha = 1 - p * 0.7; g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(x, by + 7, 18 + p * 74, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, by + 7, 18, 0, 7); g.stroke(); if (n.k === 'flip') text(g, 'พลิก', x, by + 7, 15, '#7dd3fc'); g.globalAlpha = 1 }
    const ty = H * 0.3, tx = W * 0.2; g.fillStyle = 'rgba(11,18,32,.75)'; g.fillRect(0, ty - 22, W, 44); g.fillStyle = 'rgba(253,224,71,.3)'; const u = (W * 0.75) / LEAD; g.fillRect(tx - PERFECT * u, ty - 22, PERFECT * 2 * u, 44); g.fillStyle = '#fde047'; g.fillRect(tx - 2, ty - 22, 4, 44)
    for (const n of s.notes) { const d = n.t - s.t; if (d > LEAD || d < -0.3 || (n.g && n.g !== 'miss')) continue; const x = tx + d * u; g.globalAlpha = n.g ? 0.3 : 1; g.fillStyle = '#0b1220'; g.beginPath(); g.arc(x, ty, 17, 0, 7); g.fill(); g.fillStyle = n.k === 'flip' ? '#38bdf8' : '#f59e0b'; g.beginPath(); g.arc(x, ty, 14, 0, 7); g.fill(); icon(g, n.k === 'flip' ? '🔁' : '🔨', x, ty, 20); g.globalAlpha = 1 }
    const hz = Math.min(H * 0.34, W * 0.34), beat = s.last && s.t - s.last < 0.22; actor(g, 'npc_smith', W * 0.14, ay + z * 0.55, hz * 0.8, { t: s.t }); actor(g, 'hero', W * 0.86, ay + z * 0.55, hz, { t: s.t, face: -1, act: beat ? 'atk' : 'idle', p: beat ? (s.t - s.last) / 0.22 : null })
  },
  hud(g, s, v) { const w = Math.min(260, v.W * 0.62), b = band(s); icon(g, '🔥', 20, 52, 22); bar(g, 36, 46, w, 12, s.heat / 100, b === 'hot' ? '#4ade80' : b === 'burn' ? '#ef4444' : '#60a5fa'); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(36 + w * 0.55, 42, 2, 20); g.fillRect(36 + w * 0.88, 42, 2, 20); text(g, b === 'hot' ? 'ไฟพอดี' : b === 'burn' ? 'ไหม้!' : 'เย็นไป', 40, 74, 13, b === 'hot' ? '#86efac' : b === 'burn' ? '#fca5a5' : '#93c5fd', { align: 'left' }); if (s.combo > 3) text(g, `${s.combo} คอมโบ`, v.W - 12, 74, 18, '#fde047', { align: 'right' }) },
  on(e, s, v, fx) { const x = v.W / 2 + (e.spot != null ? (e.spot / 4 - 0.5) * v.W * 0.5 : 0), y = v.H * 0.52; if (e.k === 'strike') { s.last = s.t; const p = e.g === 'perfect'; sfx(p ? 'perfect' : 'clash'); sfx('hit'); fx.spark(x, y, { n: p ? 34 : 14, colors: e.hot ? HOT : ICE, sp: p ? 460 : 260, up: 140 }); fx.text(x, y - 46, p ? 'เป๊ะ!' : 'ดี', { c: p ? '#fde047' : '#fff', size: p ? 26 : 18 }); if (p) fx.ring(x, y, { r: 70, c: '#fde047' }); fx.pow(p ? 7 : 3, p ? 0.04 : 0) } if (e.k === 'flip') { sfx('whoosh'); fx.ring(v.W / 2, y, { r: 120, c: '#38bdf8', flat: 0.4 }); fx.text(v.W / 2, y - 50, 'พลิก!', { c: '#7dd3fc', size: 24 }) } if (e.k === 'clank' || e.k === 'late') { sfx('block'); fx.text(x, y - 30, 'พลาด', { c: '#cbd5e1', size: 16 }) } if (e.k === 'puff') { sfx('whoosh'); fx.smoke(v.W * 0.5, v.H * 0.72, { c: '#fb923c', n: 4, spread: v.W * 0.4 }) } if (e.k === 'burn') { sfx('error'); fx.light('#ef4444', 0.3) } if (e.k === 'end') sfx('win') },
}

/* ---------------- garden ---------------- */
const NEEDS = { water: ['💧', '#38bdf8', 'รดน้ำ'], bug: ['🐛', '#f87171', 'ไล่แมลง'], ripe: ['🧺', '#4ade80', 'เก็บ'], weed: ['🌿', '#fbbf24', 'ถอนหญ้า'] }
const cellAt = (v, i) => ({ x: ((i % COLS) + 0.5) * (v.W / COLS), y: v.H * (0.16 + ((Math.floor(i / COLS) + 0.5) / ROWS) * 0.78) })
const garden = {
  th: 'ช่วยสวนให้ทัน', pad: null, tap: 'แตะหรือลากผ่านแปลงที่ต้องการ', keys4: true, btn: [{ k: 'a', e: '🌱', th: 'ดูแลแปลงที่เลือก', key: 'Space', big: true, pc: true }],
  how: ['ลากนิ้วผ่านแปลงที่มีป้าย ดูแลได้หลายแปลงรวด', 'ทำต่อกันเร็ว ๆ ได้คอมโบ', 'ช้าไปป้ายแค่หายไป ไม่มีอะไรตาย'],
  draw(g, s, v, fx, L) {
    const { W, H } = v; cover(g, 'stage_garden', 0, 0, W, H * 0.34, { ay: 0.3 }); g.fillStyle = '#7fb069'; g.fillRect(0, H * 0.155, W, H); g.fillStyle = '#6fa05b'; for (let i = 0; i < 60; i++) g.fillRect(((i * 61) % 100) * W * 0.01, H * (0.17 + ((i * 37) % 80) / 100), 4, 6)
    g.fillStyle = '#d8b981'; for (let r = 1; r < ROWS; r++) g.fillRect(0, H * (0.16 + (r * 0.78) / ROWS) - 5, W, 12); const cw = W / COLS, ch = (H * 0.78) / ROWS, z = Math.min(cw * 1.12, ch * 1.12)
    s.cells.forEach((c, i) => {
      const p = cellAt(v, i), by = p.y + z * 0.42; pic(g, 'camp_crop', p.x, by, z); if (i % 4 === 1) pic(g, 'dc_flowers', p.x, by - z * 0.2, z * 0.34); if (i % 4 === 3) pic(g, 'pr_lotus_pot', p.x + z * 0.2, by - z * 0.12, z * 0.3); if (c.k === 'ripe') { for (let j = 0; j < 3; j++) pic(g, 'dc_flowers', p.x + (j - 1) * z * 0.22, by - z * (0.3 + (j % 2) * 0.12), z * 0.3) } if (c.k === 'bug') pic(g, 'am_bee', p.x + Math.sin(s.t * 6 + i) * z * 0.25, by - z * 0.4 + Math.cos(s.t * 7) * 8, z * 0.32); if_weed(g, c, p, by, z)
      if (i === s.cur && v.keys) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(p.x - z * 0.48, by - z * 0.86, z * 0.96, z * 0.92) }
      if (c.k) { const N = NEEDS[c.k], l = 1 - c.t / c.life, r = z * 0.2, y = p.y - z * 0.32 + Math.sin(s.t * 5 + i) * 3, pop = Math.min(1, c.t * 6); g.fillStyle = '#fffbeb'; g.beginPath(); g.arc(p.x, y, r * pop, 0, 7); g.fill(); g.strokeStyle = l < 0.3 ? '#ef4444' : N[1]; g.lineWidth = 5; g.beginPath(); g.arc(p.x, y, r * pop, -1.57, -1.57 + 6.28 * l); g.stroke(); if (pop === 1) { if (c.k === 'bug') pic(g, 'am_bee', p.x, y + r * 0.7, r * 1.4); else icon(g, N[0], p.x, y, r * 1.25) } if (c.p > 0) bar(g, p.x - r, y + r + 5, r * 2, 5, c.p, N[1]) }
    })
  },
  hud(g, s, v) { text(g, `ดูแลแล้ว ${s.served}`, 12, 52, 16, '#fff', { align: 'left' }); if (s.combo > 1) text(g, `คอมโบ ${s.combo}`, v.W - 12, 52, 18, '#fde047', { align: 'right', alpha: Math.max(0.4, s.chainT / 2.2) }) },
  on(e, s, v, fx) { const p = e.i != null ? cellAt(v, e.i) : { x: 0, y: 0 }; if (e.k === 'serve') { sfx(e.need === 'water' ? 'splash' : e.need === 'ripe' ? 'coin' : e.need === 'bug' ? 'whoosh' : 'pickup'); fx.spark(p.x, p.y, { n: 14, colors: e.need === 'water' ? ICE : ['#86efac', '#fde047', '#fff'] }); fx.text(p.x, p.y - 30, e.combo > 1 ? `${NEEDS[e.need][2]} ×${e.combo}` : NEEDS[e.need][2], { c: NEEDS[e.need][1], size: 16 + Math.min(10, e.combo) }) } if (e.k === 'drip' && Math.random() < 0.3) fx.spark(p.x, p.y, { n: 2, colors: ICE, sp: 80 }); if (e.k === 'need') sfx('tap'); if (e.k === 'wilt') { sfx('close'); fx.smoke(p.x, p.y, { n: 4 }) } if (e.k === 'end') sfx('win') },
}
function if_weed(g, c, p, by, z) { if (c.k !== 'weed') return; g.fillStyle = '#4d7c0f'; for (let j = 0; j < 7; j++) { const x = p.x + (j - 3) * z * 0.1; g.beginPath(); g.moveTo(x - 4, by - z * 0.18); g.lineTo(x + (j % 2 ? 6 : -6), by - z * 0.46); g.lineTo(x + 4, by - z * 0.18); g.fill() } }

/* ---------------- caravan ---------------- */
const roadY = (v, l) => v.H * (0.56 + l * 0.17), RZ = (v) => Math.max(v.W / 46, 11)
const caravan = {
  th: 'ขับคาราวาน', pad: 'ud', keysLR: true, tap: 'แตะบน = กระโดด · แตะเลน = ย้าย', btn: [{ k: 'b', e: '⬇', th: 'หมอบ', key: 'KeyK' }, { k: 'a', e: '⬆', th: 'กระโดด', key: 'Space', big: true }],
  how: ['▲▼ เปลี่ยนเลน หลบหิน', 'ท่อนไม้ = กระโดด · กิ่งไม้ = หมอบ', 'ทางแยก: ทางรวยได้ทองคู่ แต่กับดักเยอะ'],
  draw(g, s, v, fx, L) {
    const { W, H } = v, u = RZ(v), x0 = W * 0.2, off = s.z * u; scroll(g, L.bg || 'land2_day', 0, 0, W, H * 0.5, off * 0.25); g.fillStyle = '#5d8a4a'; g.fillRect(0, H * 0.42, W, H); g.fillStyle = '#4d7a3d'; for (let i = 0; i < 30; i++) g.fillRect(((((i * 137) - off) % (W + 40)) + W + 40) % (W + 40) - 20, H * 0.43 + ((i * 29) % 20), 14, 5)
    for (let l = 0; l < 3; l++) { const y = roadY(v, l); g.fillStyle = '#a57c50'; g.fillRect(0, y - H * 0.055, W, H * 0.1); g.fillStyle = '#8c6740'; for (let i = 0; i < 14; i++) g.fillRect(((((i * 211 + l * 77) - off) % (W + 60)) + W + 60) % (W + 60) - 30, y - H * 0.02 + ((i * 17) % 24) - 8, 16, 4) } if (s.rich) { g.fillStyle = 'rgba(253,224,71,.1)'; g.fillRect(0, H * 0.5, W, H * 0.45) }
    const Z = Math.min(H * 0.19, W * 0.2), hero = () => { const y = v.H * (0.56 + s.laneX * 0.17) + 8, j = s.y * Z * 0.24, d = s.slide > 0; g.globalAlpha = s.inv > 0 && Math.floor(s.t * 14) % 2 ? 0.5 : 1; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x0, y + 2, Z * 0.7, 7, 0, 0, 7); g.fill(); pic(g, 'ps_wagon', x0 - Z * 0.25, y - j + Math.sin(s.t * 22) * 1.5, Z * (d ? 0.85 : 1.2)); actor(g, 'hero', x0 + Z * 0.62, y - j, Z * (d ? 0.7 : 1.05), { t: s.t * 2, sy: d ? 0.8 : 1, shadow: false }); if (L.pet) actor(g, L.pet, x0 + Z * 1.1, y - j + 2, Z * 0.5, { t: s.t, shadow: false }); g.globalAlpha = 1 }
    for (let l = 0; l < 3; l++) { for (const t of s.things) { const X = x0 + (t.z - s.z) * u; if (X < -80 || X > W + 80 || (t.done && t.k !== 'fork')) continue; if (t.k === 'fork') { if (l === 0) { for (let k = 0; k < 3; k++) { const y = roadY(v, k); g.fillStyle = k === t.rich ? 'rgba(253,224,71,.4)' : 'rgba(74,222,128,.3)'; g.fillRect(X - 20, y - H * 0.06, 120, H * 0.11); text(g, k === t.rich ? 'ทางรวย เสี่ยง' : 'ทางสงบ', X + 40, y, 14, k === t.rich ? '#fde047' : '#bbf7d0') } } continue } if (t.lane !== l) continue; const y = roadY(v, l) + 8
      if (t.k === 'loot') { icon(g, t.gold ? '🪙' : '🧺', X, y - Z * 0.3 + Math.sin(s.t * 6 + t.z) * 3, Z * 0.42) } else if (t.k === 'rock') { pic(g, 'camp_ore', X, y + 5, Z * 0.95) } else if (t.k === 'log') { g.fillStyle = '#3b2614'; g.fillRect(X - 20, y - 22, 40, 24); g.fillStyle = '#8b5a2b'; g.fillRect(X - 18, y - 20, 36, 20); g.fillStyle = '#c08a50'; g.fillRect(X - 18, y - 20, 36, 5); text(g, '⬆', X, y - 36, 18, '#fde047') } else { pic(g, 'dc_archway', X, y + 4, Z * 1.25); text(g, '⬇', X, y - Z * 0.45, 18, '#fde047') } }
      if (l === s.lane) hero() }
  },
  hud(g, s, v) { hearts(g, s.hearts, CAR_HEARTS, 20, 52, 20); bar(g, 12, 70, Math.min(200, v.W * 0.5), 7, s.t / s.dur, '#38bdf8'); icon(g, '🏁', Math.min(200, v.W * 0.5) + 26, 73, 18); icon(g, '🧺', v.W - 60, 52, 20); text(g, String(s.loot), v.W - 14, 53, 18, '#fde047', { align: 'right' }) },
  on(e, s, v, fx) { const x = v.W * 0.2, y = roadY(v, s.lane); if (e.k === 'coin') { sfx('pickup'); fx.spark(x + 50, y - 20, { n: 6 }) } if (e.k === 'ouch') { sfx('hurt'); fx.light('#ef4444', 0.45); fx.pow(14, 0.1); fx.smoke(x + 40, y, { n: 10, c: '#a8a29e' }); fx.spark(x + 40, y - 10, { n: 16, colors: ['#8b5a2b', '#c08a50', '#fff'] }) } if (e.k === 'jump' || e.k === 'roll') sfx('whoosh'); if (e.k === 'step') sfx('tap'); if (e.k === 'fork') { sfx('open'); fx.text(v.W / 2, v.H * 0.3, e.rich ? 'ทางรวย! ระวัง' : 'ทางสงบ', { c: e.rich ? '#fde047' : '#bbf7d0', size: 26, life: 1.2, up: 10 }) } if (e.k === 'win') { sfx('win'); fx.light('#fff', 0.7) } if (e.k === 'down') sfx('fail') },
}

/* ---------------- shop rush ---------------- */
const seat = (v, i) => ({ x: v.W * (0.18 + i * 0.32), y: v.H * 0.6 })
const shop = {
  th: 'ร้านคนแน่น', pad: null, tap: 'แตะของบนชั้นให้ลูกค้า', digits: 6, btn: [{ k: 'a', e: '🤝', th: 'ตกลงราคา', key: 'Space', big: true, show: (s) => !!s.deal }],
  how: ['หยิบของให้ตรงกับที่ลูกค้าอยากได้', 'หน้าแดง = ใกล้หมดความอดทน ทำก่อน', 'ลูกค้าขอต่อ: หยุดเข็มตรงช่องทอง'],
  draw(g, s, v) {
    const { W, H } = v; cover(g, 'ws_cook', 0, 0, W, H * 0.72, { ay: 1, dark: 0.12 }); const Z = Math.min(H * 0.32, W * 0.3)
    s.seats.forEach((c, i) => { const p = seat(v, i); if (!c) return; const l = 1 - c.t / c.life, hot = l < 0.3; actor(g, `buyer_${c.who}`, p.x + (hot ? Math.sin(s.t * 40) * 2 : 0), p.y + 10 - Math.min(1, c.t * 4) * 0, Z * Math.min(1, 0.6 + c.t * 3), { t: s.t + i, tint: hot ? '#ef4444' : null }); const bx = p.x, by = p.y - Z - 14, r = Z * 0.27; g.fillStyle = '#0b1220'; g.beginPath(); g.arc(bx, by, r + 3, 0, 7); g.fill(); g.fillStyle = '#fffbeb'; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); icon(g, ITEMS[c.want], bx, by, r * 1.3); g.strokeStyle = l > 0.6 ? '#4ade80' : l > 0.3 ? '#fbbf24' : '#ef4444'; g.lineWidth = 5; g.beginPath(); g.arc(bx, by, r + 1, -1.57, -1.57 + 6.28 * l); g.stroke(); if (c.haggle) icon(g, '⚖', bx + r, by + r * 0.7, r * 0.9) })
    g.fillStyle = '#5b3a1e'; g.fillRect(0, H * 0.61, W, H * 0.12); g.fillStyle = '#8b5a2b'; g.fillRect(0, H * 0.61, W, 10); g.fillStyle = '#3b2614'; g.fillRect(0, H * 0.72, W, H * 0.3)
    const w = W / ITEMS.length; ITEMS.forEach((e, i) => { const x = i * w, on = s.seats.some((c) => c?.want === i); g.fillStyle = on ? '#fde68a' : '#c9a372'; g.fillRect(x + 4, H * 0.745, w - 8, H * 0.225); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x + 4, H * 0.93, w - 8, H * 0.04); icon(g, e, x + w / 2, H * 0.855, Math.min(w * 0.68, H * 0.17)); if (v.keys) text(g, String(i + 1), x + 14, H * 0.77, 13) })
    if (s.deal) { g.fillStyle = 'rgba(8,12,28,.6)'; g.fillRect(0, H * 0.14, W, H * 0.58); const bw = Math.min(W * 0.84, 460), x = (W - bw) / 2, y = H * 0.42; text(g, 'ลูกค้าขอต่อราคา!', W / 2, y - 50, 22, '#fde047'); bar(g, x, y, bw, 30, 0, '#fff', { back: '#475569' }); const z = (a, c) => { const l = clamp(s.deal.sweet - a, 0, 1), r = clamp(s.deal.sweet + a, 0, 1); g.fillStyle = c; g.fillRect(x + l * bw, y, (r - l) * bw, 30) }; z(0.2, '#86efac'); z(0.08, '#fde047'); const n = needle(s); g.fillStyle = '#fff'; g.fillRect(x + n * bw - 3, y - 10, 6, 50); g.strokeStyle = '#0b1220'; g.lineWidth = 2; g.strokeRect(x + n * bw - 3, y - 10, 6, 50); bar(g, x, y + 50, bw, 6, s.deal.left / 3.2, '#f87171'); text(g, 'แตะเพื่อตกลง', W / 2, y + 78, 15) }
  },
  hud(g, s, v) { icon(g, '😊', 20, 52, 22); text(g, `${s.served}`, 36, 53, 18, '#86efac', { align: 'left' }); text(g, `หนี ${s.lost}`, 74, 53, 14, '#fca5a5', { align: 'left' }); if (s.combo > 2) text(g, `คอมโบ ${s.combo}`, v.W - 12, 53, 17, '#fde047', { align: 'right' }) },
  on(e, s, v, fx) { const p = e.i != null ? seat(v, e.i) : { x: v.W / 2, y: v.H / 2 }, y = p.y - v.H * 0.15; if (e.k === 'sold') { sfx('coin'); fx.spark(p.x, y, { n: 18 }); fx.text(p.x, y - 30, 'ขอบคุณ!', { c: '#86efac', size: 20 }) } if (e.k === 'come') sfx('open'); if (e.k === 'leave') { sfx('close'); fx.smoke(p.x, p.y); fx.text(p.x, y, 'ไปละ', { c: '#fca5a5', size: 18 }) } if (e.k === 'wrong') { sfx('error'); fx.pow(5); fx.text(v.W / 2, v.H * 0.68, 'ไม่มีใครขอชิ้นนี้', { c: '#fca5a5', size: 18 }) } if (e.k === 'haggle') sfx('magic'); if (e.k === 'deal') { sfx(e.g === 2 ? 'perfect' : e.g ? 'coin' : 'close'); fx.spark(v.W / 2, v.H * 0.45, { n: e.g * 18 + 4, sp: 340 }); fx.text(v.W / 2, v.H * 0.36, ['ขายถูกไปหน่อย', 'ราคาดี', 'ราคาเยี่ยม!'][e.g], { c: ['#cbd5e1', '#86efac', '#fde047'][e.g], size: 28 }) } if (e.k === 'end') sfx('win') },
}
export const SCENES = { siege, boss, duel, dungeon, forge, garden, caravan, shop }
export const preload = (L = {}) => ['stage_siege', 'stage_garden', 'ws_smith', 'ws_cook', 'camp_anvil', 'camp_crop', 'camp_ore', 'ps_wagon', 'ps_crates', 'bld_tower_2', 'am_ghost', 'am_bee', 'dc_flowers', 'fx_meteor', 'fx_boom_anim', L.bg].filter(Boolean).forEach(img)
