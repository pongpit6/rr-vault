/**
 * Crystal Duel stage effects (owner 22 Dec 2026: presentation only — rules, cards, bots and results are never touched).
 * Cards slam onto the table, units charge and knock each other back, the dead shatter like glass, spells look like their
 * element, epic and legendary cards and leaders get an entrance. Everything is drawn from the event that already happened.
 * Level per device: full · fast (no entrances, shorter) · off (the plain old board).
 */
import { C, cardIcon } from './DuelCard'
import * as fx from '../lib/fx'
import { sfx } from '../lib/sfx'
import { shake, flashEl, motionOn } from '../lib/juice'
import { leadArt, leaderScene, kindOf, coloursOf, LEADER_SND } from './duelLeader'

const KEY = 'duel:fx'
export const LEVELS = ['full', 'fast', 'off'], LEVEL_TH = { full: 'เอฟเฟกต์เต็ม', fast: 'เอฟเฟกต์เร็ว', off: 'ปิดเอฟเฟกต์' }
export function getLevel() { try { const v = localStorage.getItem(KEY); return LEVELS.includes(v) ? v : 'full' } catch { return 'full' } }
export function nextLevel() { const v = LEVELS[(LEVELS.indexOf(getLevel()) + 1) % 3]; try { localStorage.setItem(KEY, v) } catch { /* private mode */ } return v }
export const levelNow = () => { const m = motionOn(); return !m.on ? 'off' : !m.full ? 'fast' : getLevel() }

const EL = {
  fire: ['#fb923c', '#ef4444', '#fde047'], ice: ['#7dd3fc', '#bae6fd', '#ffffff'], thunder: ['#fde047', '#fef9c3', '#a5b4fc'], poison: ['#a3e635', '#65a30d', '#c084fc'], nature: ['#4ade80', '#86efac', '#fde68a'],
  shadow: ['#a78bfa', '#6d28d9', '#1e1b4b'], light: ['#fef9c3', '#fde047', '#ffffff'], water: ['#38bdf8', '#7dd3fc', '#ffffff'], gold: ['#fbbf24', '#fde68a', '#f59e0b'], earth: ['#d6a35c', '#a16207', '#e7e5e4'], arcane: ['#67e8f9', '#c084fc', '#ffffff'],
}
const WORDS = [['fire', /ไฟ|เพลิง|ลาวา|อุกกาบาต|ฟีนิกซ์|ภูเขาไฟ/], ['ice', /น้ำแข็ง|หิมะ|เยือก/], ['thunder', /สายฟ้า|ฟ้าผ่า|ไฟฟ้า|พายุ/], ['poison', /พิษ|หนอง|เมือก|สไลม์|ปลิง/], ['light', /แสง|รุ่งอรุณ|ฟื้น|เทพ|นักบวช/], ['shadow', /เงา|มืด|ปีศาจ|อสูร|ผี|อันเดด|ซอมบี้/], ['water', /น้ำ|ปลา|ทะเล/], ['gold', /ทอง|เหรียญ|เงิน|ออม|พ่อค้า/], ['earth', /หิน|ดิน|ปฐพี|เหมือง|แร่|ทะเลทราย/], ['nature', /ใบ|ไม้|เห็ด|ดอก|ป่า|ทุ่งหญ้า|สมุนไพร|สัตว์/]]
/** the look of a card: from its own name first, then its tribe and home region */
export function elementOf(id) { const c = C[id]; if (!c) return 'arcane'; for (const s of [c.name, c.tribe, c.region, c.sub]) if (s) for (const [k, re] of WORDS) if (re.test(s)) return k; return 'arcane' }
export const isGrand = (id) => ['epic', 'legendary'].includes(C[id]?.rarity)

const mid = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } }
const after = (ms, fn) => setTimeout(fn, ms)

/** a spell lands: each element has its own weather over the target area */
function storm(el, at, n = 9, area = 130) {
  const c = EL[el], p = (i) => ({ x: at.x + (Math.random() - 0.5) * area * 2, y: at.y + (Math.random() - 0.5) * area * 0.6 })
  if (el === 'fire' || el === 'earth') for (let i = 0; i < n; i++) after(i * 45, () => { const q = p(i); fx.projectile({ x: q.x + 120, y: q.y - 320 }, q, { kind: 'orb', color: c[0], ms: 260, arc: 0, size: 11, onHit: () => { fx.spark(q, { n: 10, colors: c }); if (el === 'earth') fx.debris(q, { n: 6 }) } }) })
  else if (el === 'ice') for (let i = 0; i < n; i++) after(i * 40, () => { const q = p(i); fx.projectile({ x: q.x, y: q.y - 260 }, q, { kind: 'arrow', color: c[0], ms: 200, arc: 0, onHit: () => { fx.ring(q, { color: c[1], r: 36 }); fx.spark(q, { n: 7, colors: c }) } }) })
  else if (el === 'thunder') for (let i = 0; i < Math.ceil(n / 2); i++) after(i * 80, () => { const q = p(i); bolt({ x: q.x, y: q.y - 300 }, q, c); fx.glow(q, { color: c[0], r: 90, life: 200 }) })
  else if (el === 'shadow') { fx.glow(at, { color: '#4c1d95', r: 230, life: 620 }); for (let i = 0; i < n; i++) after(i * 35, () => fx.projectile(p(i), at, { kind: 'orb', color: c[0], ms: 300, size: 8 })) }
  else if (el === 'light') { fx.rays(at, { color: c[1], r: 260, n: 18, life: 900 }); fx.heal(at, { color: c[1], n: 22 }) }
  else if (el === 'poison') for (let i = 0; i < n; i++) after(i * 40, () => fx.smoke(p(i), { n: 4, color: c[i % 3], r: 16, alpha: 0.6 }))
  else { for (let i = 0; i < n; i++) after(i * 30, () => fx.sparkle(p(i), { color: c[i % 3], n: 5 })); fx.ring(at, { color: c[0], r: area * 1.3, width: 10 }) }
}
function bolt(a, b, c) { const k = 7; let p = a; for (let i = 1; i <= k; i++) { const q = { x: a.x + ((b.x - a.x) * i) / k + (i < k ? (Math.random() - 0.5) * 46 : 0), y: a.y + ((b.y - a.y) * i) / k }; fx.projectile(p, q, { kind: 'orb', color: c[0], ms: 60 + i * 9, arc: 0, size: 5 }); p = q } }

/** glass-like shards of the card that just died, cut from the last copy of it on the table */
function shatter(html, r, el) {
  const N = 14, box = document.createElement('div'); box.className = 'duel-shards'; Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` })
  const pts = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [50 + Math.cos(a) * 75, 50 + Math.sin(a) * 75] }), cx = 38 + Math.random() * 24, cy = 38 + Math.random() * 24
  document.body.appendChild(box)
  for (let i = 0; i < N; i++) {
    const s = document.createElement('div'), p = pts[i], q = pts[(i + 1) % N], a = ((i + 0.5) / N) * Math.PI * 2, d = 60 + Math.random() * 120
    s.className = 'duel-shard'; s.innerHTML = html; s.style.clipPath = `polygon(${cx}% ${cy}%, ${p[0]}% ${p[1]}%, ${q[0]}% ${q[1]}%)`; box.appendChild(s)
    s.animate([{ transform: 'none', filter: 'brightness(2.6)' }, { transform: 'none', filter: 'brightness(1.2)', offset: 0.14 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 130}px) rotate(${(Math.random() - 0.5) * 420}deg) scale(.55)`, opacity: 0 }], { duration: 720 + Math.random() * 260, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'forwards' })
  }
  after(1050, () => box.remove()); const at = { x: r.x + r.w / 2, y: r.y + r.h / 2 }
  fx.debris(at, { n: 26, colors: [...EL[el], '#ffffff'], speed: 400, size: 4 }); fx.glow(at, { color: '#ffffff', r: 100, life: 220 })
}
/** the entrance of an epic or legendary card, or a leader's power: black bars, the big card, light behind it */
function entrance(table, id, el, foe, title) {
  const c = C[id], col = EL[el], box = document.createElement('div'); box.className = 'duel-cine'; box.dataset.testid = 'duel-cine'; box.style.setProperty('--c', col[0]); box.style.setProperty('--d', foe ? -1 : 1)
  const art = document.createElement('div'); art.className = 'duel-cine-art'; art.style.backgroundImage = `url(${cardIcon(id)})`
  const t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); t.className = 'duel-cine-name'; b.textContent = c.name; s.textContent = title; t.append(s, b)
  const rays = document.createElement('i'); rays.className = 'duel-cine-rays'; box.append(rays, art, t); table.appendChild(box); after(1350, () => box.remove())
}

/** last picture of each unit slot, so a card can still shatter after React has removed it */
const last = new Map()
export function remember(table) { table?.querySelectorAll('[data-slot*="-u-"]').forEach((s) => { const card = s.querySelector('[data-duelcard]'); if (card) { const r = card.getBoundingClientRect(); last.set(s.dataset.slot, { html: card.outerHTML, r: { x: r.left, y: r.top, w: r.width, h: r.height } }) } }) }
let striker = null // the unit that is attacking now: its element colours the clash
let source = null // where the last spell came from: its damage flies from there

/** extra time an event needs on screen (0 when effects are off) */
export const extraDelay = (ev, H, lv = levelNow()) => { if (!ev || lv === 'off') return 0; if (lv === 'fast') return ev.type === 'leader' ? 500 : 0; if (ev.type === 'leader') return 1200; if (ev.type === 'deploy' && isGrand(ev.card)) return 900; if (ev.type === 'combat') return 160; if (ev.type === 'death') return 150; if (ev.type === 'tactic') return 200; return 0 }

/** what every event sounds like; also with effects switched off */
const SND = { deploy: 'place', attach: 'shield', field: 'magic', questStart: 'page', heal: 'heal', death: 'kill', reaction: 'block', move: 'whoosh', swap: 'whoosh', bounce: 'close', withdraw: 'close', revive: 'el_shadow', draw: 'deal', mill: 'page', archive: 'page', roundStart: 'march' }
export function sound(ev, H) {
  const t = ev?.type; if (!t) return
  const mine = (ev.side ?? ev.pid) === H
  if (t === 'attack') { striker = ev.card; sfx('whoosh') }
  else if (t === 'combat') { // the harder the blow, the heavier it sounds, and the attacker's element rings with it
    const n = Math.max(ev.toDef || 0, ev.toAtk || 0), e = elementOf(striker)
    after(levelNow() === 'off' ? 0 : 180, () => { sfx(n >= 4 ? 'crit' : n >= 2 ? 'clash' : 'hit'); if (n >= 4) sfx('boom'); if (e !== 'arcane') after(50, () => sfx(`el_${e}`)) })
  } else if (t === 'damage') { if (!ev.combat) sfx((ev.n || 1) >= 3 ? 'crit' : 'hit') }
  else if (t === 'tactic') { const e = elementOf(ev.card); sfx('cast'); after(240, () => sfx(`el_${e}`)) }
  else if (t === 'leader') { const [a, b] = LEADER_SND[kindOf(ev.card)]; sfx('roar'); after(120, () => sfx(a)); after(levelNow() === 'full' ? 800 : 300, () => sfx(b)) }
  else if (t === 'turnStart') sfx(ev.pid === H ? 'turn' : 'turnfoe')
  else if (t === 'score') { const g = ev.gained || [0, 0]; sfx(g[H] > g[1 - H] ? 'point' : g[1 - H] > g[H] ? 'lost' : 'close') }
  else if (t === 'quest') sfx(ev.progress >= ev.target ? 'perfect' : 'tick')
  else if (t === 'end') after(300, () => sfx(ev.winner === H ? 'win' : ev.winner === 1 - H ? 'fail' : 'close'))
  else if (t === 'draw' && !mine) sfx('tap')
  else if (SND[t]) sfx(SND[t])
}

export function play(ev, { H, table }) {
  const lv = levelNow(), t = ev?.type; if (!table || lv === 'off' || !t) return
  const full = lv === 'full', me = ev.side === H ? 'me' : 'foe', other = me === 'me' ? 'foe' : 'me', el = elementOf(ev.card), col = EL[el]
  const slot = (sd, l) => table.querySelector(`[data-slot="${sd}-u-${l}"]`), unit = (sd, l) => slot(sd, l)?.querySelector('[data-duelcard]')?.parentElement
  const S = ev.lane != null ? slot(me, ev.lane) : null
  if (t === 'deploy' && S) {
    const grand = full && isGrand(ev.card), wait = grand ? 850 : 0, u = unit(me, ev.lane)
    if (grand) { entrance(table, ev.card, el, me === 'foe', { epic: 'การ์ดเอพิก', legendary: 'การ์ดตำนาน' }[C[ev.card].rarity]); sfx('roar') }
    u?.animate([{ transform: 'translate(0, -150px) scale(1.7) rotate(-8deg)', opacity: 0, offset: 0 }, { transform: 'translate(0, -120px) scale(1.6) rotate(-5deg)', opacity: 1, offset: 0.55 }, { transform: 'translate(0, 0) scale(.94)', offset: 0.8 }, { transform: 'translate(0, 0) scale(1.05)', offset: 0.9 }, { transform: 'translate(0, 0)', offset: 1 }], { duration: 380, delay: wait, fill: 'backwards', easing: 'ease-in' })
    after(wait + 300, () => { const p = mid(S); if (grand) { sfx('boom'); sfx(`el_${el}`) } shake(table, grand ? 1.8 : 0.5); fx.smoke({ x: p.x, y: p.y + p.h * 0.36 }, { n: grand ? 16 : 7, r: 13, spread: p.w * 0.9 }); fx.ring(p, { color: col[0], r: grand ? 150 : 80, flat: 0.5, width: grand ? 12 : 7 }); if (grand) { storm(el, p, 10, 70); flashEl(table, 'rgba(255,255,255,.4)') } else fx.sparkle(p, { color: col[0], n: 8 }) })
  }
  if (t === 'attack' && S) { const u = unit(me, ev.lane), d = me === 'me' ? 1 : -1; u?.animate([{ transform: 'none' }, { transform: `translate(0, ${16 * d}px) scale(.94)`, offset: 0.5 }, { transform: `translate(0, ${16 * d}px) scale(.94)`, offset: 0.9 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' }); fx.glow(S, { color: col[0], r: 90, life: 420, alpha: 0.7 }) }
  if (t === 'combat' && S) {
    const A = unit(me, ev.lane), D = unit(other, ev.lane), ds = slot(other, ev.lane), d = me === 'me' ? -1 : 1, big = Math.max(ev.toDef || 0, ev.toAtk || 0) >= 4
    A?.getAnimations?.().forEach((a) => a.cancel()); const gap = ds ? Math.max(30, Math.abs(mid(ds).y - mid(S).y) * 0.42) : 50, k = table.querySelector('[data-testid=duel-playmat]')?.getBoundingClientRect().width / (table.querySelector('[data-testid=duel-playmat]')?.offsetWidth || 1) || 1
    A?.animate([{ transform: `translate(0, ${-16 * d}px) scale(.94)` }, { transform: `translate(0, ${(gap / k) * d}px) scale(1.12)`, offset: 0.32, easing: 'linear' }, { transform: `translate(0, ${(gap / k) * d}px) scale(1.08)`, offset: 0.46 }, { transform: 'translate(0, 0)' }], { duration: 560, easing: 'cubic-bezier(.6,0,.9,.4)' })
    after(180, () => {
      const p = ds ? mid(ds) : mid(S), be = elementOf(striker); if (be !== 'arcane') storm(be, p, full ? 4 : 2, 46); shake(table, Math.min(2, 0.6 + ((ev.toDef || 0) + (ev.toAtk || 0)) / 7)); if (big) flashEl(table, 'rgba(255,255,255,.35)')
      fx.spark({ x: p.x, y: (p.y + mid(S).y) / 2 }, { n: big ? 34 : 18, speed: big ? 620 : 420 }); fx.slash(p, { r: p.w * 0.55, tilt: Math.random() - 0.5, width: big ? 18 : 11 })
      if (ev.toDef) { fx.impact(p, { power: 0.8 + ev.toDef / 3, color: '#67e8f9', crit: big }); D?.animate([{ transform: 'translate(0, 0)', filter: 'brightness(3)' }, { transform: `translate(0, ${26 * d}px) rotate(${5 * d}deg)`, offset: 0.25 }, { transform: `translate(0, ${-5 * d}px)`, offset: 0.7 }, { transform: 'translate(0, 0)' }], { duration: 380 }) }
      if (ev.toAtk) { fx.impact(mid(S), { power: 0.6 + ev.toAtk / 4, color: '#f472b6' }) }
    })
  }
  if (t === 'damage' && S && !ev.combat) { const go = () => { const p = mid(S); fx.impact(p, { power: 0.7 + (ev.n || 1) / 4, color: (source ? EL[source.el] : col)[0] }); unit(me, ev.lane)?.animate([{ transform: 'translate(0, 0)', filter: 'brightness(2.6)' }, { transform: 'translate(7px, 0)' }, { transform: 'translate(-7px, 0)' }, { transform: 'translate(0, 0)' }], { duration: 240 }) }; if (source && Date.now() - source.at < 4000) fx.projectile(source.p, S, { kind: 'orb', color: EL[source.el][0], ms: 220, size: 12, onHit: go }); else go() }
  if (t === 'death') { const m = last.get(`${me}-u-${ev.lane}`); if (m) { shatter(m.html, m.r, el); last.delete(`${me}-u-${ev.lane}`) } shake(table, 0.9); sfx('snap') }
  if (t === 'heal' && S) { fx.heal(S, { n: 18 }); fx.ring(S, { color: '#4ade80', r: 70, flat: 0.5 }) }
  if (t === 'tactic' || t === 'reaction' || t === 'questStart') { const p = t === 'reaction' && S ? mid(S) : mid(table); source = { p, el, at: Date.now() }; fx.ring(p, { color: col[0], r: 120, width: 9 }); if (t === 'tactic') after(260, () => { storm(el, p, full ? 12 : 5, 190); if (full) shake(table, 0.7) }); if (t === 'reaction') { fx.ring(p, { color: '#ffffff', r: 80, width: 7 }); shake(table, 0.6) } }
  if (t === 'attach' && S) { fx.projectile(mid(table), S, { kind: 'orb', color: col[0], ms: 320, size: 10, onHit: () => { fx.ring(S, { color: col[1], r: 64 }); fx.sparkle(S, { color: col[1], n: 12 }) } }) }
  if (t === 'field' && ev.lane != null) { const a = slot('foe', ev.lane), b = slot('me', ev.lane); for (let i = 0; i < 7; i++) after(i * 55, () => { const x = mid(a), y = mid(b); fx.sparkle({ x: x.x, y: x.y + ((y.y - x.y) * i) / 6 }, { color: col[i % 3], n: 7, spread: x.w * 0.5 }) }) }
  if (t === 'revive' && S) { fx.rays(S, { color: '#c084fc', r: 130, n: 12, life: 800 }); fx.heal(S, { color: '#c084fc', n: 20 }) }
  if ((t === 'bounce' || t === 'withdraw') && S) { fx.smoke(S, { n: 10, r: 14 }); fx.ring(S, { color: '#e2e8f0', r: 70 }) }
  if (t === 'move' && ev.to != null) { const a = slot(me, ev.from), b = slot(me, ev.to); if (a && b) fx.projectile(a, b, { kind: 'orb', color: '#e2e8f0', ms: 200, arc: 0 }) }
  if (t === 'leader') {
    const k = kindOf(ev.card), lc = coloursOf(ev.card), sc = leaderScene(table, ev.card, leadArt(ev.card), me === 'foe', !full), p = mid(table), row = (sd) => [0, 1, 2].map((l) => slot(sd, l)).filter((x) => x?.querySelector('[data-duelcard]')).map(mid)
    source = { p, el: k === 'freeze' ? 'ice' : k === 'heal' ? 'light' : el, at: Date.now() + 1500 }
    after(full ? 800 : 300, () => { shake(table, k === 'strike' || k === 'buff' || k === 'ready' ? 2 : 1); flashEl(table, 'rgba(255,255,255,.4)'); fx.rays(p, { color: lc[1], r: 340, n: 18, life: 700 }) })
    after(sc.ms - 120, () => { // back at the table: the power lands where it works
      const mine = row(me), theirs = row(other), at = mine.length ? mine : [p], on = theirs.length ? theirs : [p]
      if (k === 'strike') for (const q of on) { fx.slash(q, { r: q.w ? q.w * 0.6 : 80, width: 16 }); fx.spark(q, { n: 16, colors: lc }) }
      if (k === 'freeze') for (const q of on) { fx.ring(q, { color: '#bae6fd', r: 90, width: 10 }); storm('ice', q, full ? 4 : 2, 40) }
      if (k === 'heal') for (const q of at) fx.heal(q, { n: 18 })
      if (k === 'shield') for (const q of at) { fx.ring(q, { color: lc[1], r: 90, width: 12 }); fx.sparkle(q, { color: lc[1], n: 12 }) }
      if (k === 'buff' || k === 'ready') for (const q of at) { fx.rays(q, { color: lc[1], r: 130, n: 12, life: 700 }); fx.sparkle(q, { color: lc[0], n: 14 }) }
      if (k === 'move') for (const q of at) fx.smoke(q, { n: 9, r: 13, spread: 90 })
      if (k === 'revive') { fx.glow(p, { color: lc[0], r: 230, life: 620 }); for (const q of at) fx.heal(q, { color: lc[1], n: 14 }) }
      if (k === 'draw' || k === 'mana' || k === 'quest') { const h = table.querySelector(`[data-testid=${k === 'draw' ? 'duel-hand' : k === 'mana' ? (me === 'me' ? 'mana-me' : 'mana-foe') : `quest-${me}-0`}] > *`) || table.querySelector('[data-testid=duel-score]'); if (h) { const q = mid(h); for (let i = 0; i < 8; i++) after(i * 40, () => fx.projectile({ x: p.x + (Math.random() - 0.5) * 160, y: p.y }, q, { kind: 'orb', color: lc[i % 2], ms: 380, size: 9, onHit: () => fx.sparkle(q, { color: lc[1], n: 5 }) })) } }
    })
  }
  if (t === 'turnStart' && full) { const p = mid(table), c = ev.pid === H ? '#34d399' : '#fb7185'; fx.ring(p, { color: c, r: 300, width: 8, flat: 0.35, life: 600 }) }
  if (t === 'score' && ev.gained?.[H] > 0) { const p = mid(table); fx.rays(p, { color: '#fde047', r: 280, n: 16, life: 1100 }) }
  if (t === 'roundStart' && full) { const p = mid(table); fx.ring(p, { color: '#fbbf24', r: 260, width: 12, flat: 0.5, life: 700 }) }
}
