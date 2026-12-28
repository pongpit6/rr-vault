// Big round (28 Dec 2026): calling a friend in Monster Arena, the big pictures.
import * as F from '../src/lib/play/fling.js'
import { readFileSync } from 'node:fs'
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }, size = (f) => { try { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('x') } catch { return 'none' } }
const LANDS = ['meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow']
for (const l of LANDS) ok(size(`public/sprites/big/arena_${l}.png`) === '240x360', `${l}: a painted arena floor`)
const B = readFileSync('src/lib/bigSheets.js', 'utf8').match(/BIG_BOSS = \[([^\]]+)\]/)[1].match(/\w+/g); for (const b of B) ok(size(`public/sprites/big/${b}.png`) === '640x128', `${b}: five big poses`)
for (const m of readFileSync('src/components/play/viewFling.js', 'utf8').matchAll(/boss: '(\w+)'/g)) ok(B.includes(m[1]), `${m[1]}: the boss of a land has a big picture`)
{ const s = F.init('c', {}); while (s.phase !== 'aim') F.step(s); ok(F.callable(s).length === 0 && !F.tag(s, 1), 'nobody to call before the shot'); F.launch(s, -1.2, 1); for (let i = 0; i < 12; i++) F.step(s)
  const l = F.callable(s); ok(l.length === 3 && !l.includes(s.turn), 'in flight the three others can be called'); ok(!F.tag(s, s.turn) && !F.tag(s, 9), 'not itself, not nobody'); s.foes = [{ id: 99, t: 'small', x: 80, y: 20, r: 7, hp: 9999, max: 9999, cd: 3, n: 3, dmg: 1, spot: 0, last: -9, in: 0, flash: 0, born: 0 }]; s.bumps = []; s.items = []
  const m = s.run[0], p = s.team[l[2]]; ok(F.tag(s, l[2]) && Math.abs(Math.atan2(m.vy, m.vx) - Math.atan2(p.y - m.y, p.x - m.x)) < 1e-9, 'it turns straight at the friend'); ok(!F.tag(s, l[0]) && F.callable(s).length === 0, 'once a shot'); s.ev = []; let k = 0; while (s.run.length < 2 && k++ < 300) F.step(s)
  ok(s.run.length === 2 && s.run[1].i === l[2] && s.joins === 1, 'the called friend joins the flight'); const hp = s.foes[0].hp; while (s.phase === 'fly' && k++ < 3000) F.step(s); ok(s.phase !== 'fly' && s.foes[0].hp < hp, 'both hit, and the flight ends'); ok(s.team.every((q) => q.x >= q.r && q.x <= F.W - q.r && q.y >= q.r && q.y <= F.H - q.r), 'everybody is on the board'); while (s.phase !== 'aim' && k++ < 6000) F.step(s); F.launch(s, -1, 1); for (let i = 0; i < 5; i++) F.step(s); ok(F.callable(s).length === 3, 'the next shot has its own call') }
{ // Brawl: balance, kneeling, CRUSH, gathering power
  const B = await import('../src/lib/play/brawl.js'), at = (ph) => { const s = B.init('b', {}); while (s.ph !== 'idle') B.step(s); s.ph = ph; s.pt = 0; s.len = 5; s.ev = []; s.foe.hp = s.foe.max = 1e5; return s }, wait = (s, t = 0.4) => { for (let i = 0; i < t * 60; i++) B.step(s) }
  { const s = at('open'); s.foe.bal = 4; ok(B.heavy(s) && s.stag && s.ph === 'open', 'balance gone: he kneels'); ok(s.ev.some((e) => e.k === 'kneel'), 'and it is told'); wait(s); const st = s.st; B.hit(s); ok(s.st >= st, 'taps at a kneeling foe cost no breath'); wait(s); const hp = s.foe.hp; ok(B.heavy(s) && hp - s.foe.hp >= Math.round(B.dmgOf(s) * B.CRUSH) && !s.stag, 'one swipe is the CRUSH and he gets up') }
  { const s = at('open'); s.foe.bal = 50; s.foe.balT = 1.6; wait(s, 1); const a = s.foe.bal; wait(s, 2); ok(a === 50 && s.foe.bal > 50, 'balance comes back when he is left alone') }
  { const s = at('open'); s.foe.trait = 'shell'; s.stag = true; s.len = 0.05; s.pt = 0.04; B.step(s); B.step(s); ok(s.ph === 'guard' && !s.stag, 'up again at once: no CRUSH into a new guard') }
  { const s = at('power'); s.need = B.POWER.n; for (let i = 0; i < B.POWER.n; i++) { ok(B.hit(s), `tap ${i + 1} counts`); wait(s, 0.15) } ok(s.stops === 1 && s.ph === 'open', 'enough taps stop him') }
  { const s = at('power'); s.need = 9; s.len = 0.05; wait(s, 0.2); ok(s.ph === 'tell' && s.seq[0].big, 'not stopped: the great blow comes'); const hp = s.hp; let k = 0; while (s.hp === hp && k++ < 400) { if (s.ph === 'tell') B.hit(s); B.step(s) } ok(s.hp < hp, 'a guard does not hold it') }
}
{ // Tower Defense: two cards, his own place
  const D = await import('../src/lib/play/fort.js'), s = D.init('d', {}); s.coin = 1000; ok(s.cards.length === 2 && s.cards[0] !== s.cards[1], 'two different towers on offer'); const k = s.cards[1], c = D.cost(s); ok(D.buy(s, 1, 0) === 'call' && s.tows.some((t) => t.spot === 0 && t.k === k) && s.coin === 1000 - c, 'the chosen one stands where he put it')
  s.cards = [k, k === 'ice' ? 'bow' : 'ice']; ok(D.buy(s, 1, 0) === null, 'not on another kind'); ok(D.buy(s, 0, 0) === 'merge' && s.tows.find((t) => t.spot === 0).l === 2, 'on its twin it melts'); s.cards = [k, 'ice']; ok(D.buy(s, 0, 0) === null, 'a new one does not fit on a second step'); s.coin = 0; ok(D.buy(s, 0, 1) === null, 'nothing without coins')
  const src = readFileSync('src/lib/play/keep.js', 'utf8')
  for (const q of ['bow', 'fire', 'ice', 'bolt', 'spore', 'drum', 'camp']) for (const l of [1, 2, 3]) ok(size(`public/sprites/big/tw_${q}${l}.png`) !== 'none', `tower ${q} ${l}`)
  const br = src.slice(src.indexOf('BRANCH = {'), src.indexOf('export const POW')); for (const [, q] of br.matchAll(/(\w+): \{ of:/g)) ok(size(`public/sprites/big/tw_${q}.png`) !== 'none', `branch ${q}`)
}
{ // Town Raid: the golden moment
  const R = await import('../src/lib/play/raid.js'), row = (t) => { const s = R.init('r', { hard: 0.2 }); s.line = []; s.wave = 1; s.foes = [30, 55, 75].map((d, i) => ({ id: 90 + i, k: 0, p: 0, x: s.x + d, hp: 3, max: 3, r: 9, st: i ? 'walk' : 'wind', t: i ? 0 : t, v: 0, hit: 0, stun: 0, at: -1, y: 0 })); s.in.tap = [1]; const ev = []; for (let i = 0; i < 60; i++) { R.step(s); ev.push(...s.ev.splice(0)) } return [s, ev] }
  { const [s, ev] = row(R.GOLD - 0.05); ok(s.perfects === 1 && ev.filter((e) => e.k === 'bowl').length === 2, 'PERFECT: it flies and knocks over both others'); ok(s.foes.every((f) => f.id !== 90 || f.st !== 'fly'), 'and lands') }
  { const [s, ev] = row(0.5); ok(!s.perfects && s.counters === 1 && !ev.some((e) => e.k === 'launch'), 'earlier it is a plain counter') }
}
for (const l of LANDS) { ok(size(`public/sprites/big/ring_${l}.png`) === '216x384', `${l}: a stage for a phone`); ok(size(`public/sprites/big/ringw_${l}.png`) === '480x320', `${l}: a stage for a screen`) }
{ const J = readFileSync('src/components/DuelBoard.jsx', 'utf8'), T = new Set([...J.match(/TOWN_TABLE = \{([^}]+)\}/)[1].matchAll(/'(\w+)'/g), ...J.match(/DECK_TABLE = \{([^}]+)\}/)[1].matchAll(/: '(\w+)'/g)].map((m) => m[1]).concat('arena', 'school')); ok(T.size === 8, 'eight tables'); for (const t of T) { ok(size(`public/sprites/big/tabp_${t}.png`) === '270x480', `table ${t} upright`); ok(size(`public/sprites/big/tabl_${t}.png`) === '480x270', `table ${t} wide`) } }
console.log(`${n - bad}/${n} big round checks passed`); process.exit(bad ? 1 : 0)
