/** ดีดมอน on screen: the board from above, monsters standing in their circles, everything answers a touch. */
import * as F from '../../lib/play/fling'
import { actor, img, icon, text, bar, cover, wideOf, aura } from '../arcade/paint'
import { panel } from './run'
import { sfx, rise } from '../../lib/sfx'
import { setHeat } from '../../lib/music'
import { bossIn, stamp } from './juice'
import { arriveOf, burstArmour, life, pose, sore, weather } from './show'
import { edge } from '../../lib/play/elem'
import { MON_BY_ID } from '../../lib/farmData'

/** who plays which part on each land: two small ones, a big one, a shield, a bomb and the boss */
export const CAST = {
  meadow: { small: ['ladybug', 'frog_g', 'duck'], tank: 'boar', guard: 'snail', bomb: 'sprout', boss: 'king_slime' }, forest: { small: ['spider', 'goblin', 'fox_fire'], tank: 'treant', guard: 'beetle', bomb: 'mushroom_p', boss: 'ent' },
  mine: { small: ['cave_bat', 'kobold'], tank: 'worm', guard: 'gem_crab', bomb: 'drill', boss: 'crystal_wyrm' }, desert: { small: ['scorpion', 'jackal'], tank: 'sandworm', guard: 'beetle_s', bomb: 'tumble', boss: 'sphinx' },
  snow: { small: ['penguin', 'ice_imp'], tank: 'mammoth', guard: 'ice_golem', bomb: 'ice_slime', boss: 'ice_dragon' }, volcano: { small: ['imp', 'fire_bat'], tank: 'magma_golem', guard: 'rock_turtle', bomb: 'ember', boss: 'red_dragon' },
  shadow: { small: ['ghost', 'shadow_cat'], tank: 'gargoyle', guard: 'armor', bomb: 'candle', boss: 'shadow_lord' },
  swamp: { small: ['frog', 'leech', 'mosquito'], tank: 'croc', guard: 'turtle_s', bomb: 'wisp', boss: 'bog_lord' },
}
const GROUND = { meadow: ['dw_t_path', 3, 3, null, '#2f6b35'], forest: ['dw_t_deep', 3, 3, null, '#0c3f3a'], mine: ['dw_t_cave', 0, 0, null, '#20263a'], desert: ['dw_t_sand', 3, 3, 'rgba(180,110,40,.22)', '#a8743a'], snow: ['dw_t_snow', 3, 3, 'rgba(60,110,170,.28)', '#5f86ad'], volcano: ['dw_t_deep', 0, 0, 'rgba(170,30,10,.25)', '#3a0f0f'], shadow: ['dw_t_plaza', 0, 0, 'rgba(50,20,90,.5)', '#1c1030'], swamp: ['dw_t_deep', 3, 3, 'rgba(90,120,20,.3)', '#1f3a24'] }
const who = (land, f) => { if (f.mon) return `mon:${f.mon}`; const c = CAST[land][f.t]; return `mon:${Array.isArray(c) ? c[f.id % c.length] : c}` }
const TIP = ['ลากถอยหลัง แล้วปล่อย', 'จุดสีทองข้างตัว โดนแล้วเจ็บกว่ามาก', 'ผ่านเพื่อนเมื่อไร เพื่อนช่วยสู้', 'เลขบนหัว คืออีกกี่เทิร์นมันจะตีเรา']
const NEW = { brick: 'กำแพงผลึก: ชนทีเดียวแตก ก้อนสีทองมีของข้างใน', warp: 'ประตูมิติ: พุ่งเข้าบานหนึ่ง โผล่อีกบาน', bar: 'กำแพงแสง: ชน 4 ครั้งแล้วแตก', tie: 'ล่ามโซ่: ต้องล้มคู่นี้ในนัดเดียวกัน ไม่งั้นฟื้น', core: 'แกนพลัง: ยังอยู่ บอสเจ็บแค่ครึ่งเดียว', daze: 'โดนจุดสีทอง 2 ครั้งในนัดเดียว = สับสน ตาหน้ามันจะตีพวกเดียวกัน', ult: 'ท่าไม้ตายเต็มแล้ว แตะปุ่มก่อนดีด' }
const EL = { leaf: '#22c55e', water: '#0ea5e9', fire: '#f97316' }, col = (s, id) => s.team.find((m) => m.id === id)?.c || '#fff'
const X = (V, x) => V.ox + x * V.k, Y = (V, y) => V.oy + y * V.k

function ground(V, land) {
  const key = `${land}|${Math.round(V.k * 100)}`; if (V.gk === key) return V.gc
  const [n, tx, ty, tint, edge] = GROUND[land], im = img(n); if (!im) return null
  const c = document.createElement('canvas'), z = 40; c.width = Math.ceil(F.W * 4); c.height = Math.ceil(F.H * 4); const g = c.getContext('2d'); g.imageSmoothingEnabled = false
  for (let y = 0; y < c.height; y += z) for (let x = 0; x < c.width; x += z) { g.save(); g.translate(x + z / 2, y + z / 2); g.scale((x / z) % 2 ? -1 : 1, 1); g.drawImage(im, tx * 32, ty * 32, 32, 32, -z / 2, -z / 2, z, z); g.restore() }
  if (tint) { g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height) }
  const v = g.createRadialGradient(200, 300, 120, 200, 300, 380); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = v; g.fillRect(0, 0, c.width, c.height)
  V.gk = key; V.edge = edge; return (V.gc = c)
}
const pull = (V) => { const a = V.aim; if (!a) return null; const dx = a.x0 - a.x, dy = a.y0 - a.y, d = Math.hypot(dx, dy); return { a: Math.atan2(dy, dx), d, p: Math.min(1, d / (24 * V.k)), ok: d > 16 } }
/** one block of the crystal wall, lit from within when it hides something */
function crystal(g, x, y, w, h, full, t) { const c = full ? ['#a16207', '#facc15', '#fef9c3'] : ['#155e75', '#22d3ee', '#cffafe']; if (full) { g.fillStyle = `rgba(253,224,71,${0.22 + Math.sin(t * 5) * 0.1})`; g.fillRect(x - w * 0.62, y - h * 0.75, w * 1.24, h * 1.5) } g.fillStyle = '#050a18'; g.fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 5); g.fillStyle = c[0]; g.fillRect(x - w / 2, y - h / 2, w, h); g.fillStyle = c[1]; g.beginPath(); g.moveTo(x - w / 2, y - h / 2); g.lineTo(x + w / 2, y - h / 2); g.lineTo(x + w * 0.2, y + h * 0.18); g.lineTo(x - w * 0.36, y + h * 0.3); g.fill(); g.fillStyle = c[2]; g.fillRect(x - w * 0.4, y - h * 0.38, w * 0.32, h * 0.16); g.fillRect(x + w * 0.24, y + h * 0.16, w * 0.12, h * 0.12) }
const pickup = { heart: '❤', sword: '⚔️' }

export default {
  id: 'fling', theme: 'battle', keys: [['เมาส์', 'ลากถอยหลังแล้วปล่อย'], ['E', 'เปิดท่าไม้ตาย']],
  sheet: (s) => [{ t: 'Your Team', rows: s.team.map((m, i) => ({ art: `mon_${m.spr || m.id}`, th: `${i + 1}. ${m.th || MON_BY_ID[m.id]?.name || m.id}`, d: `${m.move === 'pierce' ? 'พุ่งทะลุศัตรู' : 'ชนแล้วเด้ง'} · เพื่อนแตะโดน: ${F.FRIEND[m.friend]}`, note: `ท่าไม้ตาย ${F.ULT[m.friend].th} (${Math.min(m.ch, m.need)}/${m.need} นัด): ${F.ULT[m.friend].d}`, tone: i === s.turn ? 'now' : '' })) }], boons: F.BOONS, fit0: F.fits, init: F.init, step: F.step, choose: F.choose,
  low: (s) => s.hp / s.maxHp, giftLine: (s) => `ผ่านชั้น ${s.floor} แล้ว`,
  result: (s) => ({ main: s.floor, unit: 'Floor Reached', title: 'DEFEATED', stats: [['Best Combo', s.best], ['Kills', s.kills], ['Score', s.score.toLocaleString()]] }),
  fit(V) { const topH = 52, botH = 76; V.k = Math.min(V.w / (F.W + 3), (V.h - topH - botH) / (F.H + 2)); V.ox = (V.w - F.W * V.k) / 2; V.oy = topH + Math.max(1, (V.h - topH - botH - F.H * V.k) / 2); V.by = V.oy + F.H * V.k; V.gk = null },
  reset(V) { V.aim = null; V.trail = []; V.land = 'meadow'; V.banner = null; V.combo = 0; V.lean = {}; V.tip = V.taught ? 9 : 0; V.fast = 0; V.told = {}; V.note = null },
  speed: (V, s) => (s.phase === 'fly' && s.pt > 7 ? 1.8 : 1),
  down(V, s, p) {
    if (s.phase !== 'aim') return
    const r = V.rageBox, c = s.team[s.turn]; if (r && Math.hypot(p.x - r.x, p.y - r.y) < r.r) { if (c.ch >= c.need) { s.rage = !s.rage; sfx(s.rage ? 'ult' : 'click'); if (s.rage) V.note = { t: 0, s: `${F.ULT[c.friend].th}: ${F.ULT[c.friend].d}` } } else { sfx('error'); V.note = { t: 1.5, s: `${F.ULT[c.friend].th} อีก ${c.need - c.ch} นัด` } } return }
    V.aim = { x0: p.x, y0: p.y, x: p.x, y: p.y, n: 0 }
  },
  move(V, s, p) { if (!V.aim || !V.pid) return; V.aim.x = p.x; V.aim.y = p.y; const n = Math.floor(pull(V).p * 5); if (n > V.aim.n) sfx('tick'); V.aim.n = n },
  up(V, s) { const q = pull(V); V.aim = null; if (!q?.ok || s.phase !== 'aim') return; F.launch(s, q.a, 0.45 + 0.55 * q.p) },
  cancel(V) { V.aim = null },
  key(V, s, k, dn) { if (!dn || !/^(e|Enter)$/.test(k) || s.phase !== 'aim') return; const r = V.rageBox; if (r) { this.down(V, s, r); V.aim = null } },
  on(e, s, V) {
    const x = X(V, e.x), y = Y(V, e.y), fx = V.fx, k = V.k
    if (e.k === 'great') { V.cut = { t: 0, id: e.id, u: e.u }; sfx('ult'); fx.gv('starfall', x, y, 44 * k, { life: 0.7 }); fx.pow(14, 0.12); fx.light(col(s, e.id), 0.5); fx.ring(x, y, { r: 40 * k, c: col(s, e.id), w: 14, life: 0.5 }) } else if (e.k === 'warp') { sfx('magic'); for (const [a, b] of [[x, y], [X(V, e.tx), Y(V, e.ty)]]) { fx.ring(a, b, { r: 11 * k, c: '#c4b5fd', w: 8 }); fx.spark(a, b, { n: 9, sp: 200, colors: ['#c4b5fd', '#fff', '#67e8f9'] }) } }
    else if (e.k === 'bar') { rise(e.combo); fx.spark(x, y, { n: 6, sp: 180, colors: ['#67e8f9', '#fff'] }); fx.pow(3); V.combo = e.combo } else if (e.k === 'brick') { rise(e.combo); sfx('clash'); fx.gv('glassshatter', x, y, 15 * k, { life: 0.4 }); fx.spark(x, y, { n: 14, sp: 260, colors: ['#67e8f9', '#fff', '#a78bfa'] }); fx.pow(4, 0.015); V.combo = e.combo; V.pulse = 1; if (e.i) { sfx('pickup'); fx.ring(x, y, { r: 9 * k, c: e.i === 'heart' ? '#fb7185' : '#fde047', w: 6 }) } } else if (e.k === 'barbreak') { sfx('snap'); fx.gv('glassshatter', x, y, 26 * k, { life: 0.55 }); fx.spark(x, y, { n: 24, sp: 300, colors: ['#67e8f9', '#fff', '#a5f3fc'] }); fx.pow(8, 0.04) } else if (e.k === 'again') { sfx('el_shadow'); fx.ring(x, y, { r: 14 * k, c: '#c084fc', w: 8 }); fx.text(x, y - 24, 'ฟื้นแล้ว! ล้มพร้อมกันสิ', { c: '#e9d5ff', size: 15, life: 1.4 }) } else if (e.k === 'rain') { sfx('rumble'); fx.light('#fde047', 0.4) }
    else if (e.k === 'form') { const b = s.foes.find((f) => f.t === 'boss'); if (b) burstArmour(V, X(V, b.x), Y(V, b.y), b.r * k * 2.2); sfx('roar'); setHeat(2); fx.pow(20, 0.14); fx.light('#ef4444', 0.45); V.banner = { t: 0, a: 'PHASE 2!', c: '#fca5a5', boss: true } }
    else if (e.k === 'floor') { V.land = e.land; V.banner = { t: 0, a: e.ring ? (e.last ? 'ตัวจริงมาแล้ว' : 'ลูกสมุนมาก่อน') : e.boss ? `FLOOR ${e.n} · BOSS` : `FLOOR ${e.n}`, c: e.boss ? '#fca5a5' : '#fff', boss: e.boss }; sfx(e.boss ? 'roar' : 'march'); setHeat(e.boss ? 2 : 0); if (e.boss) { const b = s.foes.find((f) => f.t === 'boss'); if (b && bossIn(V, who(e.land, b), null, `FLOOR ${e.n}`)) V.banner = null } }
    else if (e.k === 'turn') sfx('turn')
    else if (e.k === 'launch') { V.trail = []; V.combo = 0; sfx(e.rage ? 'ult' : 'dash'); fx.smoke(x, y, { n: 8, spread: 30 }); fx.ring(x, y, { r: 14 * k, c: col(s, e.id), w: 8 }); if (e.rage) fx.light('#fde047', 0.45); V.tip++; if (V.tip > TIP.length) V.taught = true }
    else if (e.k === 'wall') { sfx('bump'); fx.spark(x, y, { n: 5, sp: 130, colors: ['#fff', '#cbd5e1'], life: 0.25, up: 0, grav: 0 }); if (e.v > 150) fx.pow(2.5) }
    else if (e.k === 'bump') { rise(e.combo); fx.ring(x, y, { r: 11 * k, c: '#67e8f9', w: 6 }); fx.pow(3); V.pulse = 1; V.combo = e.combo }
    else if (e.k === 'touch') {
      V.combo = e.combo; V.pulse = 1; rise(e.combo); if (e.combo === 10 || e.combo === 25 || e.combo === 50) setHeat(1)
      if (e.shield) { sfx('block'); fx.spark(x, y, { n: 6, colors: ['#94a3b8', '#e2e8f0'] }); fx.pow(2, 0.015) }
      else if (e.crit) { sfx('crit'); fx.spark(x, y, { n: 18, sp: 340 }); fx.ring(x, y, { r: 15 * k, c: '#fde047', w: 9, life: 0.3 }); fx.pow(9, e.ghost ? 0.03 : 0.075) }
      else { sfx('hit'); fx.spark(x, y, { n: 9, sp: 240 }); fx.pow(5, e.ghost ? 0 : 0.028) }
    } else if (e.k === 'hurt') { V.lean[e.id] = 1; fx.text(x + (Math.random() - 0.5) * 6 * k, y - e.r * k * 0.7, e.n, { c: e.crit ? '#fde047' : e.shield ? '#94a3b8' : e.soft ? '#a5f3fc' : '#fff', size: e.crit ? 30 : e.shield ? 14 : 20, life: e.crit ? 0.9 : 0.65 }) }
    else if (e.k === 'kill') { sfx('kill'); fx.spark(x, y, { n: 20, sp: 300, colors: ['#fff', '#fca5a5', '#fde047'] }); fx.die(x, y, { big: e.t === 'boss', far: 20 * k }); fx.pow(e.t === 'boss' ? 22 : 9, e.t === 'boss' ? 0.2 : 0.06); if (e.t === 'boss') { fx.light('#fff', 0.7); sfx('boom') } }
    else if (e.k === 'last') { V.slow = 0.55; fx.light('#fff', 0.35); fx.pow(12, 0.14); sfx('gong') }
    else if (e.k === 'burst') { sfx('boom'); for (let i = 0; i < 7; i++) { const a = i * 0.9, d = i ? e.r * k * 0.62 : 0; fx.sheet('fx_boom_anim', x + Math.cos(a) * d, y + Math.sin(a) * d, i ? 72 : 110, { life: 0.38 + i * 0.035 }) } fx.ring(x, y, { r: e.r * k, c: e.spore ? '#fdba74' : '#fca5a5', w: 10 }); fx.pow(11, 0.04) }
    else if (e.k === 'friend') { sfx('magic'); fx.ring(x, y, { r: 16 * k, c: col(s, e.id), w: 9 }); fx.text(x, y - 11 * k, F.FRIEND[e.f], { c: col(s, e.id), size: 17, life: 1, up: 30 }); V.lean[`t${e.id}`] = 1; if (e.f === 'push') sfx('dash') }
    else if (e.k === 'beam') { sfx('el_light'); const o = { c: '#fef08a', w: 9 * k, life: 0.42 }, i = { c: '#fff', w: 4 * k, life: 0.34 }; for (const b of [o, i]) { fx.beam(X(V, 0), y, X(V, F.W), y, b); fx.beam(x, Y(V, 0), x, Y(V, F.H), b) } fx.pow(9, 0.05) }
    else if (e.k === 'quake') { sfx('rumble'); fx.gv('groundcrack', x, y, 70 * k, { life: 0.8 }); fx.pow(16, 0.06); fx.ring(x, y, { r: 80 * k, c: '#d6a26a', w: 14, life: 0.5 }) } else if (e.k === 'mist') { sfx('el_poison'); fx.smoke(x, y, { n: 20, r: 20, spread: 60 * k, c: '#a3e635' }) } else if (e.k === 'won') { sfx('win'); fx.light('#fde047', 0.4) }
    else if (e.k === 'pop') { sfx('pew'); fx.spark(x, y, { n: 6, colors: [e.c, '#fff'] }) }
    else if (e.k === 'bolt') { sfx('el_thunder'); fx.light('#a5f3fc', 0.35) } else if (e.k === 'zap') { fx.beam(x + 14, Y(V, 0), x, y, { c: '#67e8f9', w: 8, life: 0.24 }); fx.beam(x - 6, Y(V, 0), x, y, { c: '#fff', w: 3, life: 0.2 }); fx.gv('thunderstrike', x, y + 6 * k, 22 * k, { life: 0.4, foot: true }) }
    else if (e.k === 'item') { sfx('pickup'); fx.spark(x, y, { n: 12, colors: ['#fff', e.i === 'heart' ? '#fb7185' : '#fde047'] }); fx.text(x, y - 20, e.i === 'heart' ? `+${Math.round(s.maxHp * 0.18)}` : 'ดาบ! แรง x1.6', { c: e.i === 'heart' ? '#86efac' : '#fde047', size: 17, life: 1 }) }
    else if (e.k === 'heal') { sfx('heal'); V.hpGlow = 1; fx.gv('healburst', V.w / 2, V.by - 20, 24 * k, { life: 0.6 }) } else if (e.k === 'cold') { sfx('el_ice'); fx.gv('icecrystaltrap', x, y, 17 * k, { life: 0.8 }); fx.text(x, y - 26, '❄ ช้าลง', { c: '#a5f3fc', size: 15 }) }
    else if (e.k === 'strike') { V.lunge = { t: 0 }; sfx('hurt'); fx.light('#ef4444', 0.4); fx.pow(16, 0.06); fx.text(V.w / 2, V.by - 26, `-${e.n}`, { c: '#fca5a5', size: 38, life: 1 }); fx.beam(x, y, V.w / 2, V.by + 20, { c: '#fca5a5', w: 14, life: 0.25 }) }
    else if (e.k === 'daze') { sfx('magic'); fx.ring(x, y, { r: 15 * k, c: '#f0abfc', w: 9 }); fx.spark(x, y - e.r * k * 0.6, { n: 14, sp: 190, colors: ['#fde047', '#f0abfc', '#fff'] }); fx.text(x, y - e.r * k - 14, 'CONFUSED!', { c: '#f0abfc', size: 21, life: 1.2 }); if (!V.told.daze) { V.told.daze = 1; V.note = { t: 0, s: NEW.daze } } }
    else if (e.k === 'muddle') { const a = X(V, e.tx), b = Y(V, e.ty); sfx('whoosh'); sfx('clash'); if (!e.self) { fx.beam(x, y, a, b, { c: '#f0abfc', w: 12, life: 0.3 }); fx.beam(x, y, a, b, { c: '#fff', w: 5, life: 0.24 }) } fx.gv('impact', a, b, 26 * k, { life: 0.4 }); fx.pow(12, 0.07); fx.text(a, b - 13 * k, e.self ? 'ล้มเอง!' : 'FRIENDLY FIRE!', { c: '#fde047', size: 20, life: 1.2 }); if (!V.calm) V.slow = Math.max(V.slow || 0, 0.18) }
    else if (e.k === 'angry') { sfx('fail'); V.banner = { t: 0, a: 'ศัตรูเดือดแล้ว ตีทุกเทิร์นและแรงขึ้น', c: '#fca5a5' } }
    else if (e.k === 'clear') { sfx('win'); stamp(V, 'ROOM CLEAR!', '#86efac') } else if (e.k === 'pick') sfx('open'); else if (e.k === 'boon') sfx('levelup')
    else if (e.k === 'over') { sfx('fail'); V.slow = 0.8; V.banner = { t: 0, a: 'DEFEATED…', c: '#fca5a5' } }
  },
  draw(g, s, V, dt) {
    const k = V.k, gr = ground(V, V.land); cover(g, `map_${V.land}`, -20, -20, V.w + 40, V.h + 40, { ay: 0.4, dark: 0.72 })
    const bx = X(V, 0), by = Y(V, 0), bw = F.W * k, bh = F.H * k
    g.fillStyle = '#050a18'; g.fillRect(bx - 5, by - 5, bw + 10, bh + 12); g.fillStyle = V.edge || '#334155'; g.fillRect(bx - 3, by - 3, bw + 6, bh + 6); if (gr) g.drawImage(gr, bx, by, bw, bh)
    for (const p of s.pads || []) { g.fillStyle = V.land === 'shadow' ? 'rgba(76,29,149,.6)' : 'rgba(68,48,14,.62)'; g.beginPath(); g.ellipse(X(V, p.x), Y(V, p.y), p.r * k, p.r * k * 0.86, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.stroke() }
    // warps, bars of light, chains
    for (const [i, w] of (s.warps || []).entries()) { const im = img('fx_portal'), x = X(V, w.x), y = Y(V, w.y), z = w.r * k * 2.5; g.fillStyle = i % 2 ? 'rgba(249,115,22,.35)' : 'rgba(99,102,241,.4)'; g.beginPath(); g.arc(x, y, w.r * k * (1.12 + Math.sin(V.t * 4) * 0.05), 0, 7); g.fill(); if (im) { g.save(); g.translate(x, y); g.rotate(V.t * (i % 2 ? -1.6 : 1.6)); g.drawImage(im, -z / 2, -z / 2, z, z); g.restore() } }
    for (const b of s.bars || []) { if (b.hp <= 0) continue; const c = ['#fca5a5', '#fdba74', '#67e8f9', '#67e8f9'][b.hp - 1]; g.lineCap = 'round'; for (const [w, q] of [[4.4, '#050a18'], [3.2, c], [1.2, '#fff']]) { g.strokeStyle = q; g.lineWidth = w * k * (b.hit > 0 ? 1.3 : 1); g.beginPath(); g.moveTo(X(V, b.x0), Y(V, b.y0)); g.lineTo(X(V, b.x1), Y(V, b.y1)); g.stroke() } g.lineCap = 'butt' }
    for (const b of s.bricks || []) if (!b.gone) crystal(g, X(V, b.x), Y(V, b.y), F.BRICK[0] * k * 1.9, F.BRICK[1] * k * 1.9, b.in, V.t + b.x)
    for (const f of s.foes) { const o = f.tie != null && f.tie > f.id ? s.foes.find((q) => q.id === f.tie) : f.of != null && f.hp > 0 ? s.foes.find((q) => q.id === f.of) : null; if (!o || (f.hp <= 0 && o.hp <= 0)) continue; const n = 9; for (let i = 0; i <= n; i++) { const u = i / n, sag = Math.sin(u * 3.14) * 5; g.fillStyle = f.of != null ? (i % 2 ? '#f472b6' : '#fff') : i % 2 ? '#c084fc' : '#e2e8f0'; g.strokeStyle = '#050a18'; g.lineWidth = 2; g.beginPath(); g.arc(X(V, f.x + (o.x - f.x) * u), Y(V, f.y + (o.y - f.y) * u + sag), 4, 0, 7); g.stroke(); g.fill() } }
    // items and round bumpers lie on the ground
    for (const i of s.items) { const b = Math.sin(V.t * 4 + i.x) * 2; g.fillStyle = i.k === 'heart' ? 'rgba(251,113,133,.35)' : 'rgba(253,224,71,.35)'; g.beginPath(); g.arc(X(V, i.x), Y(V, i.y), i.r * k * 1.15, 0, 7); g.fill(); icon(g, pickup[i.k], X(V, i.x), Y(V, i.y) + b, i.r * k * 1.7) }
    for (const b of s.bumps) { const z = 1 + (b.hit > 0 ? b.hit * 1.6 : 0), im = img('pb_bump2'); if (im) { const h = b.r * k * 2.3 * z; g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, X(V, b.x) - h / 2, Y(V, b.y) - h / 2, h, h) } }
    const cur = s.team[s.turn], q = s.phase === 'aim' ? pull(V) : null
    // the aiming line: honest dots, golden when the first touch lands on a weak spot
    if (q?.ok) {
      const P = F.path(s, q.a, Math.round(60 + q.p * 95)), n = P.pts.length, back = 5 + q.p * 13, cx = X(V, cur.x), cy = Y(V, cur.y)
      g.strokeStyle = s.rage ? '#fde047' : cur.c; g.lineWidth = 7; g.lineCap = 'round'; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - Math.cos(q.a) * back * k, cy - Math.sin(q.a) * back * k); g.stroke(); g.globalAlpha = 1
      P.pts.forEach((pt, i) => { if (!i || !pt) return; const [x, y] = pt; const u = (i + V.t * 6) % 1, z = (4.4 - (i / n) * 2.2) * (P.crit ? 1.25 : 1); g.globalAlpha = 0.95 - (i / n) * 0.7; g.fillStyle = P.crit ? '#fde047' : '#fff'; g.strokeStyle = '#0b1220'; g.lineWidth = 2; g.beginPath(); g.arc(X(V, x), Y(V, y), z + u * 0.6, 0, 7); g.stroke(); g.fill() }); g.globalAlpha = 1
      if (P.crit) text(g, 'WEAK SPOT!', cx, cy + 13 * k, 17, '#fde047')
    }
    for (const m of s.run) if (!m.stop) V.trail.push({ x: m.x, y: m.y, i: m.i, t: 0, g: m.ghost }); for (const t of V.trail) t.t += dt; V.trail = V.trail.filter((t) => t.t < 0.24)
    V.trail.forEach((t) => { const T = s.team[t.i]; g.globalAlpha = (1 - t.t / 0.24) * 0.4; g.fillStyle = s.raging ? '#fde047' : T.c; g.beginPath(); g.arc(X(V, t.x), Y(V, t.y), (5.4 - t.t * 13) * k, 0, 7); g.fill(); g.globalAlpha = 1 })
    const L = [...s.foes.filter((f) => f.hp > 0).map((f) => ({ y: f.y + (f.t === 'boss' ? 4 : 0), f })), ...s.team.map((m, i) => ({ y: m.y, m, i }))].sort((a, b) => a.y - b.y)
    for (const o of L) {
      if (o.f) {
        const f = o.f, x = X(V, f.x), y = Y(V, f.y), R = f.r * k, age = Math.min(1, Math.max(0, (s.t - f.born) / 0.4)), w = who(V.land, f), hot = f.n <= 1, dz = f.t === 'core' ? (1 - age) ** 2 * -140 : 0, ln = (V.lean[f.id] = Math.max(0, (V.lean[f.id] || 0) - dt * 6))
        if (age <= 0) continue
        if (f.t === 'core') { const z = R * (1 + Math.sin(V.t * 5 + f.id) * 0.06) * (1 + ln * 0.25); g.fillStyle = 'rgba(244,114,182,.3)'; g.beginPath(); g.arc(x, y, z * 1.25, 0, 7); g.fill(); g.strokeStyle = f.flash > 0 ? '#fff' : '#f472b6'; g.lineWidth = 3; g.stroke(); icon(g, 'mat_crystal', x, y + dz, z * 1.9); bar(g, x - R * 0.75, y + R * 1.05, R * 1.5, 5, f.hp / f.max, '#f472b6'); continue }
        const lu = f.lunge ? s.t - f.lunge : 9, hop = lu < 0.4 ? Math.sin((lu / 0.4) * Math.PI) * 22 : 0
        g.fillStyle = hot ? `rgba(220,38,38,${0.34 + Math.sin(V.t * 9) * 0.14})` : 'rgba(8,12,28,.36)'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = hot ? '#fca5a5' : 'rgba(255,255,255,.38)'; g.lineWidth = 2; g.stroke()
        const hz = f.t === 'boss' ? 2.25 : 2.15; pose(g, V, arriveOf(w.slice(4)), age, x, y + R * 0.78, R * hz, () => actor(g, w, x + (hot ? Math.sin(V.t * 40) * 1.2 : 0), y + R * 0.78 + hop, R * hz, { tint: f.t === 'boss' && f.hp <= f.max / 2 ? sore(V) : null, t: V.t + f.id, act: lu < 0.4 ? 'atk' : f.flash > 0 ? 'hurt' : 'idle', p: lu < 0.4 ? lu / 0.4 : f.flash > 0 ? 0.5 : null, face: f.x > 50 ? -1 : 1, flash: f.flash > 0.05 ? 1 : 0, sx: 1 + ln * 0.2, sy: 1 - ln * 0.16 }), f.x > 50 ? 1 : -1)
        const sp = F.SPOT * (1 + 0.22 * (s.boons.spot || 0)); g.lineCap = 'butt'; g.strokeStyle = '#7c2d12'; g.lineWidth = R * 0.27; g.beginPath(); g.arc(x, y, R * 0.98, f.spot - sp, f.spot + sp); g.stroke(); g.strokeStyle = Math.sin(V.t * 6) > 0 ? '#fef08a' : '#facc15'; g.lineWidth = R * 0.17; g.beginPath(); g.arc(x, y, R * 0.98, f.spot - sp + 0.05, f.spot + sp - 0.05); g.stroke()
        if (f.t === 'guard') { g.strokeStyle = '#0f172a'; g.lineWidth = R * 0.34; g.beginPath(); g.arc(x, y, R * 1.04, f.face - 1.05, f.face + 1.05); g.stroke(); g.strokeStyle = '#cbd5e1'; g.lineWidth = R * 0.2; g.beginPath(); g.arc(x, y, R * 1.04, f.face - 1, f.face + 1); g.stroke() }
        const bw2 = R * 1.5; life(g, V, f.id, x - bw2 / 2, y + R * 0.92, bw2, f.t === 'boss' ? 8 : 5, f.hp / f.max, hot ? '#f87171' : '#4ade80', { boss: f.t === 'boss' })
        if (f.conf) aura(g, 'confuseorbit', x, y - R * 0.55, R * 1.9, V.t + f.id); else if (f.gold && s.phase === 'fly') for (let i = 0; i < F.DAZE; i++) { g.fillStyle = '#050a18'; g.beginPath(); g.arc(x + (i - 0.5) * 14, y - R * 1.25, 6, 0, 7); g.fill(); g.fillStyle = i < f.gold ? '#fde047' : '#475569'; g.beginPath(); g.arc(x + (i - 0.5) * 14, y - R * 1.25, 4, 0, 7); g.fill() }
        const nx = x - R * 0.82, ny = y - R * 0.95, z = f.n <= 1 ? 12 + Math.sin(V.t * 9) * 1.5 : 11; g.fillStyle = '#050a18'; g.beginPath(); g.arc(nx, ny, z + 2, 0, 7); g.fill(); g.fillStyle = f.conf ? '#a21caf' : hot ? '#dc2626' : f.n === 2 ? '#d97706' : '#334155'; g.beginPath(); g.arc(nx, ny, z, 0, 7); g.fill(); text(g, Math.max(0, f.n), nx, ny + 1, 15, '#fff', { outline: false })
        if (f.el) { const m = s.team[s.turn], up = m?.el ? edge(m.el, f.el) : 1; g.fillStyle = '#050a18'; g.beginPath(); g.arc(x + R * 0.82, ny, 11, 0, 7); g.fill(); g.fillStyle = EL[f.el]; g.beginPath(); g.arc(x + R * 0.82, ny, 8.5, 0, 7); g.fill(); if (s.phase === 'aim' && up !== 1) text(g, up > 1 ? '▲' : '▼', x + R * 0.82, ny + 1, 13, '#fff') }
        if (f.t === 'bomb') icon(g, '💥', x + R * 0.85, y - R * 0.85, 20)
      } else {
        const m = o.m, on = o.i === s.turn, T = m, fly = s.run.find((r) => r.i === o.i && !r.ghost), x = X(V, m.x), y = Y(V, m.y), R = (fly ? fly.r : m.r) * k, ln = (V.lean[`t${m.id}`] = Math.max(0, (V.lean[`t${m.id}`] || 0) - dt * 3)), hop = on && s.phase === 'aim' && !q ? Math.abs(Math.sin(V.t * 5)) * -5 : ln ? Math.sin(ln * Math.PI) * -14 : 0
        g.fillStyle = on ? 'rgba(255,255,255,.3)' : 'rgba(8,12,28,.3)'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = T.c; g.lineWidth = on ? 4 : 2; g.globalAlpha = on ? 1 : 0.75; g.stroke(); g.globalAlpha = 1
        if (on && s.phase === 'aim') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R + 4 + (V.t * 14) % 12, 0, 7); g.globalAlpha = 1 - ((V.t * 14) % 12) / 12; g.stroke(); g.globalAlpha = 1 }
        const st = q?.ok && on ? q.p : 0, sq = fly?.sq > 0 ? fly.sq / 0.12 : 0; actor(g, `mon:${m.spr}`, x - (st ? Math.cos(q.a) * st * 8 : 0), y + R * 0.8 + hop - (st ? Math.sin(q.a) * st * 8 : 0), R * 2.2, { t: V.t + o.i, act: fly && !fly.stop ? 'atk' : 'idle', p: fly && !fly.stop ? Math.min(0.99, (s.pt * 3) % 1) : null, face: fly ? (fly.vx < 0 ? -1 : 1) : q?.ok && on ? (Math.cos(q.a) < 0 ? -1 : 1) : 1, sx: 1 + sq * 0.22 - st * 0.08, sy: 1 - sq * 0.2 + st * 0.06, tint: s.raging && fly ? '#fde047' : null })
      }
    }
    for (const m of s.run) if (m.ghost && !m.stop) actor(g, `mon:${s.team[m.i].spr}`, X(V, m.x), Y(V, m.y) + m.r * k * 0.8, m.r * k * 2.1, { t: V.t, alpha: 0.6, tint: '#a5f3fc', face: m.vx < 0 ? -1 : 1, shadow: false })
    for (const b of s.bul) { if (b.t < 0) continue; const f = s.foes.find((z) => z.id === b.f) || s.foes[0]; if (!f) continue; const u = b.t / b.d, mx = b.x + (f.x - b.x) * u + Math.sin(u * Math.PI) * b.a * 20, my = b.y + (f.y - b.y) * u - Math.sin(u * Math.PI) * 14; g.fillStyle = '#fff'; g.beginPath(); g.arc(X(V, mx), Y(V, my), 6, 0, 7); g.fill(); g.fillStyle = b.c; g.beginPath(); g.arc(X(V, mx), Y(V, my), 4, 0, 7); g.fill() }
    weather(g, V, V.land, dt, 0.8); V.fx.draw(g)
    // the count of touches in one flight
    V.pulse = Math.max(0, (V.pulse || 0) - dt * 5); if (V.combo > 1 && (s.phase === 'fly' || s.phase === 'foe')) { const z = Math.min(44, 30 + V.combo * 0.5) * (1 + V.pulse * 0.28), c = V.combo >= 25 ? '#fca5a5' : V.combo >= 10 ? '#fde047' : '#fff'; const cx = Math.min(V.w - 160, V.w / 2 + 34); if (V.w < 1000) { text(g, V.combo, V.w - 146, 22, z * 0.8, c); text(g, 'HITS', V.w - 146, 43, 13, c) } else { text(g, V.combo, cx, 28, z, c); text(g, 'HITS', cx + 14 + String(V.combo).length * z * 0.3, 36, 15, c, { align: 'left' }) } }
    if (V.banner) { const b = V.banner; b.t += dt; const u = b.t / 1.15; if (u >= 1) V.banner = null; else { const z = u < 0.18 ? 1.9 - u * 5 : 1, a = u > 0.75 ? (1 - u) * 4 : 1; g.globalAlpha = a * 0.6; g.fillStyle = b.boss ? '#7f1d1d' : '#050a18'; g.fillRect(0, by + bh * 0.38 - 34, V.w, 68); g.globalAlpha = 1; text(g, b.a, V.w / 2, by + bh * 0.38, 42 * z, b.c, { alpha: a }) } }
    if (V.tip < TIP.length && s.phase === 'aim' && !q) { const y = by + bh * 0.52; g.font = '900 17px "IBM Plex Sans Thai",Sarabun,sans-serif'; const w = g.measureText(TIP[V.tip]).width + 34; panel(g, V.w / 2 - w / 2, y - 19, w, 38, '#0f172aee', '#fde047'); text(g, TIP[V.tip], V.w / 2, y + 1, 17, '#fff', { outline: false }); if (V.tip === 0) { const u = (V.t * 0.7) % 1, e = u < 0.7 ? 1 - (1 - u / 0.7) ** 2 : 1, x = X(V, cur.x) + 12 * e, yy = Y(V, cur.y) + e * 16 * k * 0.5; g.globalAlpha = u > 0.85 ? (1 - u) / 0.15 : 1; g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([2, 10]); g.beginPath(); g.moveTo(X(V, cur.x), Y(V, cur.y)); g.lineTo(X(V, cur.x) - 24 * e, Y(V, cur.y) - 90 * e); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.strokeStyle = '#0b1220'; g.lineWidth = 4; g.beginPath(); g.arc(x, yy, 14 - e * 2, 0, 7); g.stroke(); g.fill(); g.globalAlpha = 1 } }
    // head line: floor and score
    const hl = Math.max(12, V.ox); const fl = s.real ? `ROUND ${s.floor}/${s.goal}` : `FLOOR ${s.floor}${s.goal ? `/${s.goal}` : ''}`; text(g, fl, hl, 25, 24, '#fff', { align: 'left' }); text(g, s.score.toLocaleString(), hl + wideOf(g, fl, 24) + 10, 26, 17, '#fde047', { align: 'left' })
    // foot: hearts, who is next, the rage button
    const fy = V.by + 12, fw = Math.min(V.w, bw + 10), fx0 = (V.w - fw) / 2 + 8; V.hpGlow = Math.max(0, (V.hpGlow || 0) - dt * 2); const hw = fw - 96
    icon(g, '❤', fx0 + 12, fy + 11, 26); life(g, V, 'me', fx0 + 30, fy + 2, hw - 34, 18, s.hp / s.maxHp, s.hp / s.maxHp < 0.3 ? '#ef4444' : V.hpGlow > 0 ? '#bbf7d0' : '#22c55e', { boss: true }); text(g, `${s.hp} / ${s.maxHp}`, fx0 + 30 + (hw - 34) / 2, fy + 12, 14)
    for (let i = 0; i < s.team.length; i++) { const m = s.team[(s.turn + i) % s.team.length], x = fx0 + 16 + i * 37, y = fy + 56; g.globalAlpha = i ? 0.6 : 1; actor(g, `mon:${m.spr}`, x, y, i ? 22 : 30, { t: V.t, shadow: false }); g.globalAlpha = 1 } Object.entries(s.boons).slice(-6).forEach(([b, n], i) => { const x = fx0 + 168 + i * 24; if (x > fx0 + hw - 6) return; icon(g, F.BOONS[b].e, x, fy + 43, 20); if (n > 1) text(g, n, x + 8, fy + 52, 12, '#fde047') })
    { const m = cur, U = F.ULT[m.friend], rx = fx0 + fw - 48, ry = fy + 24, full = m.ch >= m.need, rr = 30 + (full ? Math.sin(V.t * 7) * 1.6 : 0); V.rageBox = { x: rx, y: ry, r: 38 }; g.fillStyle = '#050a18'; g.beginPath(); g.arc(rx, ry, rr + 4, 0, 7); g.fill(); g.fillStyle = s.rage ? '#fde047' : full ? '#ea580c' : '#1e293b'; g.beginPath(); g.arc(rx, ry, rr, 0, 7); g.fill(); g.strokeStyle = m.c; g.lineWidth = 6; g.beginPath(); g.arc(rx, ry, rr - 3, -1.57, -1.57 + 6.283 * (m.ch / m.need)); g.stroke(); actor(g, `mon:${m.spr}`, rx, ry + 13, 32, { t: V.t, shadow: false, alpha: full ? 1 : 0.55 }); text(g, full ? (s.rage ? 'READY!' : 'แตะ!') : `อีก ${m.need - m.ch}`, rx, ry + 21, 13, full ? '#fef08a' : '#fff'); if (full && !V.told.ult && s.phase === 'aim' && V.tip >= TIP.length) { V.told.ult = 1; V.note = { t: 0, s: NEW.ult } } text(g, U.th, Math.min(V.w, fx0 + fw) - 6, ry + rr + 11, 12, full ? '#fef08a' : '#94a3b8', { align: 'right' }) }
    // a new thing on the board is told once
    { const has = [s.bricks?.length && 'brick', s.warps?.length && 'warp', s.bars?.length && 'bar', s.foes.some((f) => f.tie != null) && 'tie', s.foes.some((f) => f.t === 'core') && 'core'].filter(Boolean); if (!V.note && !V.banner && V.tip >= TIP.length) for (const q of has) if (!V.told[q]) { V.told[q] = 1; V.note = { t: 0, s: NEW[q] }; break } if (V.note) { const q = V.note; q.t += dt; if (q.t > 3.6) V.note = null; else { g.font = '900 15px "IBM Plex Sans Thai",Sarabun,sans-serif'; const m = g.measureText(q.s).width, z = Math.min(V.w - 10, m + 28), y = by + bh - 22; panel(g, V.w / 2 - z / 2, y - 17, z, 34, '#0f172af2', '#67e8f9'); text(g, q.s, V.w / 2, y + 1, Math.min(15, (15 * (z - 18)) / m), '#fff', { outline: false }) } } }
    if (V.cut) { const q = V.cut; q.t += dt; const u = q.t / 0.8; if (u >= 1) V.cut = null; else { const m = s.team.find((z) => z.id === q.id), a = u > 0.75 ? (1 - u) * 4 : 1, y = by + bh * 0.42, off = u < 0.2 ? (1 - u / 0.2) * V.w : 0; g.globalAlpha = a; g.fillStyle = '#050a18ee'; g.fillRect(0, y - 46, V.w, 92); g.fillStyle = m?.c || '#fde047'; g.fillRect(0, y - 46, V.w, 4); g.fillRect(0, y + 42, V.w, 4); g.globalAlpha = 1; if (m) actor(g, `mon:${m.spr}`, V.w / 2 - 110 - off, y + 38, 84, { t: V.t, act: 'atk', p: Math.min(0.99, u * 1.2), shadow: false, alpha: a }); text(g, F.ULT[q.u].th, V.w / 2 + 34 + off, y, 32, m?.c || '#fde047', { alpha: a }) } }
  },
}
