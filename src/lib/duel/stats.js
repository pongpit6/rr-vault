// Crystal Duel play statistics (step 5: live tuning). Small and pure: each finished match adds one record,
// the stats panel reads it, and report() makes a plain-text summary the owner can send to Work.
// Watch list (FB-01): D5 changes (Goblin Glow HP3, Arrow 2) and the Approved-A rules R02/R06b/R08b touch.
export const WATCH = ['goblin_glow', 'party_skill_arrow', 'core_story_2', 'quest_ice_dragon', 'grad_doctor', 'tarot_maj_21', 'tro_book_mimic', 'sh_ninja']
/** stats are kept per ruleset: a new revision starts a fresh record (the old one stays under prev) */
export const STATS_REV = 'CD892-FB01'
const wld = () => ({ w: 0, l: 0, d: 0 })
const bump = (o, k, result) => { const r = { ...wld(), ...(o?.[k] || {}) }; r[result === 'win' ? 'w' : result === 'loss' ? 'l' : 'd']++; return { ...(o || {}), [k]: r } }
export const emptyStats = () => ({ rev: STATS_REV, n: 0, rounds: 0, margin: 0, byDeck: {}, byOpp: {}, byLevel: {}, byKind: {}, cards: {} })
/** the current revision's record (an older revision's numbers would mix two rulesets) */
export const currentStats = (s) => (s && (s.rev || 'CD814-Balance-R3') === STATS_REV ? s : { ...emptyStats(), prev: s?.n ? { rev: s.rev || 'CD814-Balance-R3', n: s.n } : s?.prev })

/** add one match: { result, myKey, oppDeck, level, kind, played: [ids], rounds, score: [mine, theirs] } */
export function addStat(s, m) {
  const st = { ...emptyStats(), ...currentStats(s) }
  const cards = { ...st.cards }
  for (const id of new Set(m.played || [])) { const c = cards[id] || { n: 0, w: 0 }; cards[id] = { n: c.n + 1, w: c.w + (m.result === 'win' ? 1 : 0) } }
  return {
    rev: STATS_REV, ...(st.prev ? { prev: st.prev } : {}), n: st.n + 1, rounds: st.rounds + (m.rounds || 0), margin: st.margin + ((m.score?.[0] ?? 0) - (m.score?.[1] ?? 0)),
    byDeck: bump(st.byDeck, m.myKey || 'custom', m.result), byOpp: bump(st.byOpp, m.oppDeck || '?', m.result),
    byLevel: bump(st.byLevel, String(m.level || 0), m.result), byKind: bump(st.byKind, m.kind || 'town', m.result), cards,
  }
}
/** win rate with draws as half (the same measure Work's tables use) */
export const rate = (r) => { const n = (r?.w || 0) + (r?.l || 0) + (r?.d || 0); return n ? ((r.w || 0) + (r.d || 0) / 2) / n : null }
export const games = (r) => (r?.w || 0) + (r?.l || 0) + (r?.d || 0)

/** plain-text report for Work (English keys, Thai names in brackets where given) */
export function report(st, nameOf = (id) => id, levelName = (l) => l) {
  const s = { ...emptyStats(), ...currentStats(st) }, pct = (x) => (x == null ? '-' : `${(x * 100).toFixed(1)}%`)
  const line = (k, r) => `${k}: ${games(r)} games, W${r.w} L${r.l} D${r.d}, ${pct(rate(r))}`
  const out = [`Crystal Duel live report (${STATS_REV}) — ${s.n} human games, avg rounds ${s.n ? (s.rounds / s.n).toFixed(2) : '-'}, avg margin ${s.n ? (s.margin / s.n).toFixed(2) : '-'}`]
  out.push('', '[by bot level]', ...Object.entries(s.byLevel).map(([k, r]) => line(`L${k} ${levelName(k)}`, r)))
  out.push('', '[by my deck] (preset:<id> = unmodified preset)', ...Object.entries(s.byDeck).sort((a, b) => games(b[1]) - games(a[1])).map(([k, r]) => line(k, r)))
  out.push('', '[by opponent deck]', ...Object.entries(s.byOpp).sort((a, b) => games(b[1]) - games(a[1])).map(([k, r]) => line(k, r)))
  out.push('', '[by mode]', ...Object.entries(s.byKind).map(([k, r]) => line(k, r)))
  out.push('', '[watch list] played-in games, win% when played')
  for (const id of WATCH) { const c = s.cards[id]; out.push(`${id} (${nameOf(id)}): ${c ? `${c.n} games, ${pct(c.w / c.n)}` : 'not played yet'}`) }
  out.push('', '[cards played in 5+ games] id, games, win%')
  for (const [id, c] of Object.entries(s.cards).filter(([, c]) => c.n >= 5).sort((a, b) => b[1].n - a[1].n).slice(0, 60)) out.push(`${id} (${nameOf(id)}), ${c.n}, ${pct(c.w / c.n)}`)
  return out.join('\n')
}
