// Players of the turn-based fights (lib/walk/fight.js) for tests and simulations: basic only strikes, greedy takes the most damage, shield breaks shields, careful heals, guards and defends, stall defends whenever it may, one presses the same skill, ahead tries everything one step.
const CAP = (u) => u.cap ?? u.max // a wound of an earlier fight cannot be healed
export function bots(F) {
  const { clone, alive, unit, aims, barred, SKILLS, carried, BASE, hint } = F
  const skills = (S) => { const u = unit(S, S.turn), o = []; for (const k of [BASE[u.id], ...carried(S.loadout, u.id, u.lv)].filter((q) => !barred(S, q))) { const s = SKILLS[k]; if (s.all || s.on === 'self' || s.on === 'team') o.push([k, null]); else for (const t of aims(S, k)) o.push([k, t.id]) } return o }
  const opts = (S) => [...skills(S), ...(S.extra ? [] : [['defend', null]]), ...(F.canWait(S) ? [['wait', null]] : [])]
  const press = (S, [k, t], good = false) => (k === 'defend' ? F.defend(S) : k === 'wait' ? F.wait(S) : F.act(S, k, t, good))
  const dmg = (S, [k, t]) => { const s = SKILLS[k]; if (!s?.m) return 0; return (s.all ? F.struck(S) : [unit(S, t)]).reduce((a, o) => a + Math.min(o.hp, s.fall ? S.units.find((u) => u.id === 'mage').atk * s.m * 0.8 : hint(S, k, o.id).n), 0) }
  const val = (S) => { if (S.end === 'win') return 1e6 + S.units.filter((u) => u.side === 'us').reduce((a, u) => a + u.hp / u.max, 0) * 1e4; if (S.end === 'lose') return -1e6; const us = S.units.filter((u) => u.side === 'us'), th = S.units.filter((u) => u.side === 'foe' && !u.gone); return us.reduce((a, u) => a + (u.hp > 0 ? 100 * Math.sqrt(u.hp / u.max) + 25 + 12 * Math.min(1, (u.ward || 0) / u.max * 4) - (u.poison ? 5 : 0) - (u.scald ? 5 : 0) - (u.curse ? 7 : 0) - (u.weak ? 4 : 0) - (u.blind ? 4 : 0) - (u.cold ? 2 : 0) - (u.bomb ? 14 : 0) : 0), 0) - th.reduce((a, u) => a + (u.hp > 0 ? 130 * u.hp / u.max * (u.kind === 'normal' ? 1 : 2.4) + 30 : 0) + (u.sh || 0) * 4 - (u.st ? 5 : 0) - (u.trap ? 14 : 0) + (u.link ? 12 : 0) + (u.charged ? 8 : 0), 0) + S.mana * 5 + (S.trial ? S.trial.i * 14 - (5 - S.trial.left) * 7 : 0) + (unit(S, 'knight')?.courage || 0) * 5 + (S.song ? 12 : 0) }
  const choices = (S) => [...(S.relay.only ? [] : alive(S, 'us').filter((q) => q.id !== S.relay.from).map((q) => q.id)), 'keep', ...(S.relay.fin ? ['fin', 'rally'] : [])]
  const run = (S) => { let n = 0; while (!S.end && !S.relay && unit(S, S.turn).side === 'foe' && n++ < 8) F.foeTurn(S); return S }
  const settle = (S, depth) => { let b = null; for (const q of choices(S)) { const c = clone(S); F.pass(c, q); let bv = -1e9; if (depth > 0 && c.extra) for (const o of skills(c)) { const d = clone(c); press(d, o); bv = Math.max(bv, val(run(d))) } else bv = val(c) + (c.extra ? 35 : 0); if (!b || bv > b[0]) b = [bv, q] } return b[1] }
  const none = (S) => (S.extra ? skills(S)[0] || [BASE[S.turn], null] : ['defend', null]), can = (S) => F.open(S).length > 0
  const greedy = (S) => (can(S) ? skills(S).sort((a, b) => dmg(S, b) - dmg(S, a))[0] : none(S))
  const basic = (S) => (can(S) ? [BASE[S.turn], F.open(S).sort((a, b) => a.hp - b.hp)[0].id] : none(S))
  const shield = (S) => { const f = ([k, t]) => { const s = SKILLS[k], o = t && unit(S, t); return dmg(S, [k, t]) / S.us + (o?.side === 'foe' && !o.open && s.m ? (((s.t === 'p' ? o.wp : o.wm) ? 2 : 1) + (s.sh || 0)) * 3 + (o.sh <= 2 ? 4 : 0) : 0) }; return can(S) ? skills(S).sort((a, b) => f(b) - f(a))[0] : none(S) }
  const aimed = (S, id) => alive(S, 'foe').some((f) => !f.halt && f.plan?.m && F.aimOf(S, f).includes(id) && f.plan.m * (f.plan.n || 1) >= 1.3)
  const careful = (S) => {
    // Commit to the first lit target. A player who already picked a part keeps aiming at it.
    const boss = alive(S, 'foe').find((f) => f.parts)
    if (boss && !S.aim && !S.snaps.length) {
      const p = boss.parts.find((q) => F.lit(boss, q))
      if (p) F.aimAt(S, boss.id, p.id)
    }
    const u = unit(S, S.turn), us = S.units.filter((x) => x.side === 'us'), low = alive(S, 'us').sort((a, b) => a.hp / CAP(a) - b.hp / CAP(b))[0], o = skills(S), has = (k) => o.find((x) => x[0] === k)
    if (S.trial && !S.extra) { const need = S.trial.seq[S.trial.i]; if (need === 'd') return ['defend', null]; const l = o.filter(([k, t]) => SKILLS[k].m && !SKILLS[k].fall && SKILLS[k].t === need && (SKILLS[k].all || t === S.trial.by)); if (l.length) return l.sort((a, b) => dmg(S, b) - dmg(S, a))[0] }
    if (u.id === 'healer') { if (us.some((x) => x.hp <= 0) && has('revive')) return has('revive'); if (low.hp < CAP(low) * 0.55 && has('mend')) return ['mend', low.id]; if (low.hp < CAP(low) * 0.85 && !S.song && has('dawn') && alive(S, 'foe').length) return has('dawn') }
    if (u.id === 'knight') { const h = alive(S, 'foe').find((f) => f.plan?.big && f.plan.to && f.plan.to !== 'knight'); if (h && has('guard')) return ['guard', h.plan.to] }
    if (u.id === 'mage' && us.some((q) => q.bomb || q.scald > 1) && has('frost')) return has('frost')
    if (u.id === 'healer' && has('clean')) { const q = us.find((x) => x.hp > 0 && (x.curse > 1 && x.hp < x.max * 0.7 || x.poison > 1 && x.scald > 1 || x.bomb)); if (q) return ['clean', q.id] }
    const bark = alive(S, 'foe').filter((f) => f.bark || f.glass || f.air || f.screen || f.link), ape = alive(S, 'foe').filter((f) => f.ape); if (!S.extra && u.hp < u.max * 0.5 && aimed(S, u.id)) return ['defend', null]
    if (bark.length || ape.length) { const l = o.filter(([k, t]) => { const f = t && unit(S, t); return SKILLS[k].m && f && !((f.bark || f.air) && SKILLS[k].t === 'p') && !(f.glass && SKILLS[k].t === 'm') && !(!f.screen && F.screenOf(S, f)) && !(f.ape === SKILLS[k].t && SKILLS[k].mp) }); if (l.length) return l.sort((a, b) => dmg(S, b) - dmg(S, a))[0] }
    return shield(S)
  }
  const stall = (S) => (S.extra ? basic(S) : S.turns % 3 || !can(S) ? ['defend', null] : greedy(S)), one = (S) => { const o = skills(S).filter(([k]) => !SKILLS[k].base && SKILLS[k].m); return o[0] || basic(S) }
  const reader = (S) => {
    const f = F.signOf(S); if (!f) return careful(S)
    const k = f.plan.answer
    if (k === 'defend') return ['defend', null]
    if (k === 'heal') return ['mend', alive(S, 'us').sort((a, b) => a.hp / CAP(a) - b.hp / CAP(b))[0].id]
    const moves = skills(S).filter(([id, t]) => t === f.id && SKILLS[id].m && !SKILLS[id].fall && (k === 'shield' ? id === 'bash' || (f.sh <= 1 && SKILLS[id].base) : k === 'finish' || (k === 'el' ? F.coat(unit(S, S.turn), SKILLS[id]).el : SKILLS[id].t === k)))
    return moves.sort((a, b) => dmg(S, b) - dmg(S, a))[0] || careful(S)
  }
  const aim = (index) => (S) => {
    const f = alive(S, 'foe').find((q) => q.parts)
    if (f && !S.snaps.length) F.aimAt(S, f.id, f.parts[index].id)
    return careful(S)
  }
  const ahead = (S) => { let b = null; for (const o of opts(S)) { const c = clone(S); press(c, o); if (c.relay) F.pass(c, settle(c, 0)); const v = val(run(c)) - (o[0] === 'wait' ? 1 : 0); if (!b || v > b[0]) b = [v, o] } return b[1] }
  const play = (S, bot, parry = 0, rnd = Math.random, seen = null) => { let n = 0, acts = 0; while (!S.end && n++ < 500) { if (S.relay) { const q = S.relay.fin ? 'fin' : settle(S, bot === ahead ? 1 : 0); seen?.('relay', q); F.pass(S, q); continue } const u = unit(S, S.turn); if (u.side === 'foe') { seen?.('foe', u); F.foeTurn(S, rnd() < parry ? (rnd() < 0.4 ? 2 : 1) : 0); continue } acts++; const o = bot(S); seen?.('us', o); if (!press(S, o, rnd() < parry ? (rnd() < 0.4 ? 2 : 1) : 0)) throw new Error('refused ' + o) } return { win: S.end === 'win', acts, n, S } }
  return { reader, safe: aim(0), fast: aim(1), basic, greedy, shield, careful, stall, one, ahead, play, opts, skills, press }
}
