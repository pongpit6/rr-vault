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
{ // Codex, round 2: a friend that has already helped joins when called, but does not help twice
  const s = F.init('c2', {}); while (s.phase !== 'aim') F.step(s); F.launch(s, -1.2, 1); for (let i = 0; i < 12; i++) F.step(s); const j = F.callable(s)[0], p = s.team[j]; p.used = true; p.uses = 1; s.foes = [{ id: 99, t: 'small', x: 80, y: 20, r: 7, hp: 9999, max: 9999, cd: 3, n: 3, dmg: 1, spot: 0, last: -9, in: 0, flash: 0 }]; ok(F.tag(s, j) && p.uses === 1, 'the count of his help stays'); s.ev = []; let k = 0; const ev = []; while (s.run.length < 2 && k++ < 300) { F.step(s); ev.push(...s.ev.splice(0)) } ok(s.run.length === 2 && !ev.some((e) => e.k === 'friend' && e.id === p.id), 'he joins without helping again') }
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
// ---- part two (28 Dec 2026, DECISION_LOG #122) ----
const many = (s, f, k) => { const l = []; for (let i = 0; i < k; i++) { f(); l.push(...s.ev.splice(0)) } return l }
{ // Swarm: the ring of fire
  const G = await import('../src/lib/play/swarm.js'), ring = (R) => { const s = G.init('w', {}); s.nextUp = 1e9; s.next = 999; s.wait = 999; s.inv = 99; for (const k in s.cd) s.cd[k] = 99; s.foes = []; s.hot = 9; s.trail = []
    const f = (id, x, y) => ({ id, k: 0, p: 0, x, y, vx: 0, vy: 0, hp: 5, max: 5, r: 4, hit: 0, cd: 9 }); s.foes = [f(1, 0, 0), f(2, 80, 0)]; s.foes[0].hp = 25; s.foes[1].hp = 25; const ev = []; for (let i = 0; i <= 64; i++) { const a = (i / 60) * 6.283; s.x = Math.cos(a) * R; s.y = Math.sin(a) * R; for (const q of s.foes) { if (q.id === 1) q.x = q.y = 0; else { q.x = 80; q.y = 0 } } G.step(s); ev.push(...s.ev.splice(0)); if (s.loops) break } return [s, ev] }
  { const [s, ev] = ring(18), e = ev.find((q) => q.k === 'loop'); ok(s.loops === 1 && e?.n === 1, `the ring closes once, with one foe in it (${s.loops}, ${e?.n}, ${s.trail.length})`); ok(!s.foes.some((f) => f.id === 1 && f.hp > 0) && s.foes.some((f) => f.id === 2 && f.hp > 0), 'who stands inside goes up, who stands outside does not') }
  { const s = G.init('w2', {}); s.nextUp = 1e9; s.inv = 99; s.foes = []; for (let i = 0; i < 40; i++) { s.x = i; G.step(s) } ok(!s.trail.length, 'no fire without a dash') }
  { const s = G.init('w3', {}); s.dash = 0; s.fx = 1; s.fy = 0; s.in.dash = true; G.step(s); ok(s.hot > 0 && s.ev.some((e) => e.k === 'dash'), 'a dash lights his feet') }
}
{ // Deep Dungeon: crates
  const D = await import('../src/lib/play/delve.js'), room = () => { const s = D.init('d', {}); while (s.phase === 'fork') D.chooseWay(s, 0); s.w = 7; s.h = 8; s.walls = []; s.holes = []; s.cracks = []; s.belts = []; s.warps = []; s.items = []; s.foes = []; s.x = 0; s.y = 4; s.stairs = { x: 6, y: 0 }; s.phase = 'hero'; s.ev = []; s.items.push({ id: 900, k: 'crate', x: 1, y: 4, hp: 1, bare: true }); return s }, foe = (x, k = 'slime') => ({ id: 901, k, x, y: 4, hp: 50, max: 50, rest: 0, aim: null, d: [1, 0] })
  { const s = room(); D.act(s, 'right'); const it = s.items.find((q) => q.id === 900); ok(it && it.x === 6 && s.ev.some((e) => e.k === 'kick'), 'it slides to the wall and stands there') }
  { const s = room(); s.walls = []; s.holes = [D.ROW * 4 + 3]; D.act(s, 'right'); ok(!s.holes.length && !s.items.some((q) => q.id === 900) && s.ev.some((e) => e.k === 'filled'), 'a hole is filled') }
  { const s = room(); s.foes = [foe(4)]; const hp = s.foes[0].hp; D.act(s, 'right'); ok(s.foes[0].hp <= hp - D.KICK && s.crashed === 1 && !s.items.some((q) => q.id === 900), 'a foe in the way is struck') }
  { const s = room(); s.items.push({ id: 902, k: 'iron', x: 2, y: 4, hp: 3 }); D.act(s, 'right'); ok(s.broke === 1 && s.ev.some((e) => e.k === 'break' && !e.g), 'nowhere to go: it breaks, and an empty one holds no gold') }
  { const s = room(); s.items[0].x = 3; const f = { ...foe(6, 'archer'), aim: [5, 4, 3, 2, 1, 0].map((x) => [x, 4]) }; ok(D.aimNow(s, f).length < 6 && !D.aimNow(s, f).some(([x]) => x < 3), 'behind a crate the arrow does not reach him') }
  { const s = room(); s.x = 3; s.foes = [{ ...foe(5, 'caller'), aim: [], kid: [4, 4], n: 1 }]; s.items = [{ id: 900, k: 'crate', x: 4, y: 4, hp: 1, bare: true }]; s.phase = 'foe'; s.pt = 0; for (let i = 0; i < 120 && s.phase === 'foe'; i++) D.step(s); ok(!s.foes.some((f) => f.x === 4 && f.y === 4), 'nobody is called into a crate') }
}
{ // Potion Pot: the handles
  const P = await import('../src/lib/play/pot.js'), s = P.init('p', {}); ok(s.tilts === 1 && P.leanOf(s) === 0, 'one tilt at the start, the pot stands straight')
  const run = (n) => { for (let i = 0; i < n; i++) P.step(s) }; for (const x of [20, 40]) { s.cur = x / 20; s.curN = null; P.aim(s, x); P.drop(s); run(120) } const x0 = s.balls.reduce((a, q) => a + q.x, 0) / s.balls.length
  ok(P.tilt(s, 1) && s.tilts === 0 && !P.tilt(s, 1), 'it is used up'); for (let i = 0; i < 40; i++) P.step(s); ok(P.leanOf(s) > 0 && s.balls.reduce((a, q) => a + q.x, 0) / s.balls.length > x0 + 4, 'everything slides to that side'); for (let i = 0; i < 200; i++) P.step(s); ok(P.leanOf(s) === 0, 'and the pot stands again')
  for (const n of ['air', 'gum']) { const q = P.init('n', {}); q.cur = 1; q.curN = n; P.aim(q, 40); P.drop(q); for (let i = 0; i < 160; i++) P.step(q); const x = q.balls[0].x; P.tilt(q, 1); for (let i = 0; i < 40; i++) P.step(q); ok(q.balls[0].x > x + 3, `${n} slides along`) }
}
{ // Kart Rush: five drivers
  const K = await import('../src/lib/play/kart.js'); ok(K.DRIVER.length === K.N_KART && new Set(K.DRIVER.slice(1).map((d) => d.id)).size === 5 && K.DRIVER.slice(1).every((d) => d.th && d.d && d.w > 0), 'every rival has a way of his own')
  const s = K.init('k', { map: 'meadow' }), seen = new Set(); let k = 0; while (!s.over && k++ < 60 * 200) { if (s.phase === 'pick') K.choose(s, 0); const i = K.bot(s, 0.9); if (i) s.in = { ...s.in, ...i }; K.step(s); for (const e of s.ev.splice(0)) if (e.k === 'mood') seen.add(e.w) } ok(seen.size > 0, `they show it in a race (${[...seen]})`)
}
{ // Blade Forge: form
  const B = await import('../src/lib/play/blade.js'), f = (...seg) => B.shapeOf({ seg }); ok(f(2, 2, 2, 2, 2) === 'even' && f(1, 1, 2, 3, 3) === 'tip' && f(3, 3, 2, 1, 1) === 'root' && f(1, 1, 3, 1, 1) === 'mid', 'the blows give the form'); ok(Object.values(B.SHAPE).every((q) => q.seg.length === B.SEGS && q.d), 'every form is told and drawn')
  const p = (shape) => B.powerOf({ part: 'cut', wp: 'sword', sharp: 3, blade: { shape } }); ok(p('root') === p('even') + 1, 'a Cleaver cuts one step harder')
}
{ // Crystal Pinball: the catch
  const P = await import('../src/lib/arcade/pinball.js'), s = P.init('b', {}), inp = (on) => ({ press: {}, hold: on ? { left: 1 } : {}, x: 0, y: 0 }); s.balls = [P.newBall({ x: 34, y: 135, lane: false })]; const ev = []; for (let i = 0; i < 90 && !s.grab; i++) { P.step(s, inp(1), 1 / 60); ev.push(...s.ev.splice(0)) } ok(s.grab?.i === 0, 'a slow ball rests on the raised flipper')
  for (let i = 0; i < 20; i++) P.step(s, inp(1), 1 / 60); ok(s.grab && s.balls[0].vx === 0, 'while it is held'); s.ev = []; P.step(s, inp(0), 1 / 60); ok(!s.grab && s.ev.some((e) => e.k === 'shoot') && Math.hypot(s.balls[0].vx, s.balls[0].vy) > 100 && s.grip > 0, 'letting go shoots it')
}
{ // Moonlight Heist: the weight of the bag
  const H = await import('../src/lib/play/sneak.js'), s = H.init('h', { map: 'meadow', floors: 4 }); s.guards && (s.guards = []); ok(s.pits.length >= 1 && s.figure, 'hollows and a golden figure on a floor'); ok(H.loadOf({ bag: 2, gold: 0 }) === 0 && H.loadOf({ bag: 7, gold: 0 }) === 2 && H.loadOf({ bag: 6, gold: 1 }) === 2 && H.loadOf({ bag: 99, gold: 9 }) === H.BAG.max, 'the steps of the weight')
  const n0 = H.noiseOf(s); s.bag = 12; ok(H.noiseOf(s) > n0, 'a full bag is louder'); s.got = 12; const p = s.pits[0]; s.x = p.x; s.y = p.y; s.ev = []; H.step(s); ok(s.bag === 0 && s.stashed === 12 && s.got === 12 && s.ev.some((e) => e.k === 'stash'), 'the hollow keeps it safe')
  { let near = 0; for (let i = 0; i < 400; i++) { const q = H.init(String(i), { map: 'meadow', floors: 4 }); if (q.figure && q.pits.some((p) => Math.hypot(p.x - q.figure.x, p.y - q.figure.y) < 13)) near++ } ok(!near, 'no hollow under a golden figure') }
}
{ // Shadow Skies: four guns
  const S = await import('../src/lib/arcade/sky.js'); ok(S.GUNS.length === 4, 'four guns'); const s = S.init('s', {}); let k = 0; const rnd = () => 0.5, ev = []; while (!s.over && k++ < 60 * 400 && !ev.some((e) => e.k === 'stripped')) { s.hearts = 5; for (const f of s.foes) if (f.wings && !f.soft) { f.soft = 1; f.hp = f.max = 1e5; for (const w of f.wings) w.hp = 1 } S.step(s, S.bot(s, 1, rnd), 1 / 60); ev.push(...s.ev.splice(0)) } const parts = ev.filter((e) => e.k === 'part'); ok(parts.length >= 4 && ev.some((e) => e.k === 'stripped'), 'shot off one by one'); const b = s.foes.find((f) => f.k === 'boss'); ok(!b || b.open > 0, 'then he hangs open')
  if (b) { b.y = 36; let t = 0; while (!b.act && t++ < 900) { s.hearts = 5; s.foes = [b]; S.step(s, { press: {}, hold: {}, x: 0, y: 0 }, 1 / 60) } ok(t / 60 > S.OPEN && t / 60 < S.OPEN + 1, `and is back after ${(t / 60).toFixed(1)} s`) }
  for (const k of ['fan', 'aim', 'ring', 'rain']) { const n = [4, 3, 2, 1].map((g) => { const q = S.init('g', {}); q.shield = 0; const B = { id: 1, k: 'boss', x: 50, y: 36, hp: 1e6, max: 1e6, r: 13, t: 0, act: { k, t: 0, n: 0 }, wait: 1, n: 0, flash: 0, wings: S.GUNS.map(([d, y], i) => ({ d, y, hp: i < g ? 1e5 : 0, max: 1e5 })) }; q.foes = [B]; q.next = 999; let c = 0; for (let i = 0; i < 400 && B.act; i++) { q.hearts = 5; q.x = 2; q.y = 148; q.inv = 9; S.step(q, { press: {}, hold: {}, x: 0, y: 0 }, 1 / 60); c += q.bul.length; q.bul = [] } return c }); ok(n[0] > n[1] && n[1] > n[2] && n[2] > n[3] && n[3] > 0, `${k}: every gun lost means fewer shots (${n})`) }
}
{ // Giant Catch: the rock
  const A = await import('../src/lib/arcade/angler.js'), at = (press) => { const s = A.init('a', {}); s.mode = 'fight'; s.act = { k: 'snag', t: 0, tell: 0.3, d: A.SNAG + 0.4, dir: 1 }; s.T = 50; const ev = []; for (let i = 0; i < 95 && s.mode === 'fight'; i++) { A.step(s, { press: i === 40 ? press : {}, hold: {}, x: 0, y: 0 }, 1 / 60); ev.push(...s.ev.splice(0)) } return ev }; ok(at({ sl: 1 }).some((e) => e.k === 'steer'), 'pulled the other way it misses the rock'); ok(at({}).some((e) => e.k === 'rock') && at({ sr: 1 }).some((e) => e.k === 'rock'), 'too late or the wrong way: the line scrapes')
}
{ // Crystal Duel, looks only: a picture for every leader, pack, rank and status; src/lib/duel is not touched
  const { createServer } = await import('vite'), sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' }), C = await sv.ssrLoadModule('/src/lib/duel/collection.js'), R = readFileSync('src/components/DuelRoom.jsx', 'utf8'), M = Object.fromEntries([...R.match(/PACK = \{([^}]+)\}/)[1].matchAll(/'?([^',{ ][^':]*(?::[^':]+)?)'?: '(\w+)'/g)].map((m) => [m[1], m[2]]))
  for (const l of C.LINES) ok(M[l.id] && size(`public/sprites/big/pack_${M[l.id]}.png`) === '60x88', `${l.name}: a pack of its own`)
  const cards = JSON.parse(readFileSync('src/lib/duel/cards.json', 'utf8')); for (const c of cards.filter((q) => C.isLeader(q.id))) ok(size(`public/sprites/big/lead_${c.id}.png`) === '160x160', `${c.name}: a big picture`)
  ok(size('public/sprites/big/ranks.png') === '320x64' && size('public/sprites/big/status.png') === '144x24', 'medals and status badges'); for (const m of readFileSync('src/components/DuelBoard.jsx', 'utf8').matchAll(/<Badge k="(\w+)"/g)) ok(/BADGE = \[([^\]]+)\]/.exec(readFileSync('src/components/DuelBoard.jsx', 'utf8'))[1].includes(`'${m[1]}'`), `badge ${m[1]}`); await sv.close()
}
for (const l of LANDS) for (const [k, z] of [['floor', null], ['block', null], ['ground', null]]) ok(size(`public/sprites/big/${k}_${l}.png`) !== 'none', `${k} of ${l}`)
for (const f of ['kitchen_p', 'kitchen_w', 'crate', 'duelroom']) ok(size(`public/sprites/big/${f}.png`) !== 'none', f)
console.log(`${n - bad}/${n} big round checks passed`); process.exit(bad ? 1 : 0)
