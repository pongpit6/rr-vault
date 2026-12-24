/** players for the checks and the balance runs: plays one run of a game to its end by the rules only */
export function botOf(id, P, r) {
  if (id === 'pot') return (s, sk) => { const T = P.pot; if (s.wait > 0 || s.phase !== 'play') return; s.bt = (s.bt || 0) + 1; if (s.bt % (sk > 0.8 ? 24 : 40)) return; const b = s.balls.find((q) => T.wantOf(s, q) >= 0 && q.age > 0.3); if (b && r() < 0.4 + sk * 0.6) { T.serve(s, b.id); return } if (s.curN === null && s.cur === 0 && !s.kept && s.guest && r() < sk * 0.3) { T.hold(s); return } if (s.hot > 1 && s.stirs > 0 && r() < sk) { T.stir(s); return } let B = null; for (let c = 10; c <= 90; c += 4) { let t = null; for (const q of s.balls) if (Math.abs(q.x - c) < q.r + 3 && (!t || q.y - q.r < t.y - t.r)) t = q; const v = (t ? t.y - t.r : 152) + (t && t.l === s.cur ? 60 : 0) + r() * (1 - sk) * 90; if (!B || v > B[0]) B = [v, c] } T.aim(s, B[1]); T.drop(s) }
  if (id === 'fling') return (s, sk) => { const F = P.fling; if (s.phase !== 'aim' || s.pt < 0.15) return; let b = null; for (let i = 0; i < Math.round(1 + sk * 6); i++) { const a = -Math.PI * r(), c = JSON.parse(JSON.stringify({ ...s, ev: [] })); F.launch(c, a, 1); let k = 0; while (c.phase === 'fly' && k++ < 500) F.step(c); const v = -c.foes.reduce((x, f) => x + Math.max(0, f.hp), 0); if (!b || v > b[0]) b = [v, a] } if (s.team[s.turn].ch >= s.team[s.turn].need) s.rage = true; F.launch(s, b[1], 1) }
  return P[id].bot
}
export function run(id, P, seed, opt, skill) {
  let a = 7; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 }
  const G = P[id], B = botOf(id, P, r), s = G.init(seed, opt); let n = 0; while (!s.over && n++ < 60 * 60 * 14) { s.ev.length = 0; if (s.phase === 'pick') G.choose(s, 0); else if (s.phase === 'fork' && G.chooseWay) G.chooseWay(s, (n + s.job | 0) % s.ways.length); else { B(s, skill); G.step(s) } } return s
}
