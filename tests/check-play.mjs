// The new games (lib/play): same seed + same moves = same run; nothing leaves the board; every run can be lost; gifts always offer something.
import * as F from '../src/lib/play/fling.js'
import * as P from '../src/lib/play/pot.js'
let n = 0, bad = 0
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const rng = (a) => () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 }
function fling(seed) { const s = F.init(seed), r = rng(seed); let g = 0, fly = 0, out = 0; while (!s.over && g++ < 200000) { s.ev.length = 0; if (s.phase === 'aim') { fly = 0; F.launch(s, -Math.PI * r(), 1) } else if (s.phase === 'pick') { ok(s.offer.length === 3 && new Set(s.offer).size === 3, 'fling gifts'); F.choose(s, Math.floor(r() * 3)) } F.step(s); if (s.phase === 'fly') fly++; if (fly > 60 * 40) { ok(false, `flight never ends ${seed}`); break } for (const m of s.team) if (!(m.x >= 0 && m.x <= F.W && m.y >= 0 && m.y <= F.H)) out++ } return { s, out } }
function pot(seed) { const s = P.init(seed), r = rng(seed); let g = 0, out = 0; while (!s.over && g++ < 400000) { s.ev.length = 0; if (s.phase === 'pick') { ok(s.offer.length > 0, 'pot gifts'); P.choose(s, 0) } if (g % 30 === 0) { const b = s.balls.find((q) => P.wantOf(s, q) >= 0); if (b && r() < 0.5) P.serve(s, b.id); else { P.aim(s, r() * 100); P.drop(s) } } P.step(s); for (const b of s.balls) if (!(b.x > 0 && b.x < P.W && b.y < P.H)) out++ } return { s, out } }
for (let i = 1; i <= 12; i++) { const a = fling(i), b = fling(i); ok(a.s.over, `fling ${i} ends`); ok(!a.out, `fling ${i} inside`); ok(a.s.score === b.s.score && a.s.shots === b.s.shots, `fling ${i} same twice`) }
for (let i = 1; i <= 8; i++) { const a = pot(i), b = pot(i); ok(a.s.over, `pot ${i} ends`); ok(!a.out, `pot ${i} inside ${a.out}`); ok(a.s.score === b.s.score, `pot ${i} same twice`) }
{ const s = P.init(1); s.served = 200; for (const k of Object.keys(P.BOONS)) s.boons[k] = P.BOONS[k].max; s.balls.push({ ...s.balls[0], id: 999, l: s.orders[0].l, x: 50, y: 100, vx: 0, vy: 0, r: 5, q: 5, g: 1, age: 1, a: 0 }); s.served = 204; P.serve(s, 999); ok(s.phase === 'play', 'all gifts full: play goes on') }
console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0)
