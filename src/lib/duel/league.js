// Crystal Duel weekly league (step 4). Pure rules, small (no card catalogue), so help texts can import it.
// Week = Monday–Sunday (weekKey from town.js). Simulated by tests/duel-league-sim.mjs, checked by check-duel-collection.
export const RANKS = [
  // up = week points to move up · down = below this (after DEMOTE_MIN league matches) move down
  { id: 'bronze', name: 'บรอนซ์', icon: '🥉', level: 1, coin: 20, packs: 0, up: 12, down: 0 },
  { id: 'silver', name: 'เงิน', icon: '🥈', level: 2, coin: 40, packs: 0, up: 15, down: 3 },
  { id: 'gold', name: 'ทอง', icon: '🥇', level: 2, coin: 70, packs: 1, up: 20, down: 4 },
  { id: 'crystal', name: 'คริสตัล', icon: '💎', level: 3, coin: 100, packs: 1, up: 30, down: 6 },
  { id: 'legend', name: 'ตำนาน', icon: '👑', level: 4, coin: 150, packs: 2, up: null, down: 8, title: 'ตำนานโต๊ะการ์ด' },
]
export const LEAGUE_DAY = 5 // league matches a Bangkok day
export const PTS = { win: 3, draw: 1, loss: -1 } // week points never go below 0
export const DEMOTE_MIN = 5 // a rank's `down` applies only after this many league matches in the week (Bronze never drops)
export const REWARD_MIN = 3 // league matches in the week needed for the week's reward
/** stronger decks at higher ranks (gold and up never face the weakest presets) */
const DECKS = [
  ['rush', 'fort', 'spell', 'pets', 'glow', 'forge'],
  ['rush', 'fort', 'spell', 'pets', 'glow', 'forge', 'materials', 'dragons'],
  ['shadow', 'pets', 'forge', 'grave', 'field', 'materials', 'quests', 'dragons'],
  ['shadow', 'pets', 'grave', 'field', 'quests', 'materials'],
  ['field', 'shadow', 'pets', 'quests'],
]
const NAMES = ['ใบไม้คมกริบ', 'เงาริมบึง', 'ลมหนาวเหนือ', 'ตะเกียงเหมือง', 'หมัดทะเลทราย', 'นกฮูกห้องสมุด', 'คนเฝ้าประตู', 'ประกายผลึก', 'ฝีเท้าแมว', 'นักเดินเรือแห้ง', 'ชาวสวนจอมวางแผน', 'ม้าเหล็ก']
const SPRITES = ['buyer_0', 'buyer_1', 'buyer_2', 'buyer_3', 'buyer_4', 'buyer_5', 'buyer_6', 'buyer_7']
const hashOf = (s) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0

/** today's k-th league opponent at a rank (same on every device) */
export function leagueOpponent(week, day, rank, k) {
  const h = hashOf(`league:${week}:${day}:${rank}:${k}`), decks = DECKS[rank]
  return { id: `L:${day}:${k}`, name: `${NAMES[h % NAMES.length]}`, sprite: SPRITES[(h >>> 8) % SPRITES.length], deck: decks[(h >>> 16) % decks.length], level: RANKS[rank].level, rank }
}

export const emptyLeague = (week) => ({ week, rank: 0, pts: 0, n: 0, w: 0, l: 0, d: 0, day: null, best: 0, rv: 2 })
/**
 * V2 (weeks started after the update, rv 2): fewer than 3 league matches pay nothing; 3–4 pay 20 COIN at every rank
 * with the rank paused (no move up or down); 5 or more pay the full rank reward (which includes those 20) and the rank
 * is judged as before. Paid only at the weekly settlement, never live at match 3.
 */
export const PARTIAL = { min: 3, full: 5, coin: 20 }

/** close a finished week: reward (if played enough) and the new rank */
export function settleWeek(L) {
  const r = RANKS[L.rank]
  if ((L.rv || 0) >= 2 && L.n < PARTIAL.full) return { week: L.week, from: L.rank, to: L.rank, pts: L.pts, n: L.n, coin: L.n >= PARTIAL.min ? PARTIAL.coin : 0, packs: 0, title: null, paused: true }
  const paid = L.n >= REWARD_MIN
  let rank = L.rank
  if (r.up != null && L.pts >= r.up) rank = rank + 1
  else if (L.n >= DEMOTE_MIN && L.pts < r.down) rank = Math.max(0, rank - 1)
  return { week: L.week, from: L.rank, to: rank, pts: L.pts, n: L.n, coin: paid ? r.coin : 0, packs: paid ? r.packs : 0, title: paid ? r.title || null : null }
}

/** the league record for this week; a stale week is settled into `pending` (claimed with duelLeagueClaim) */
export function rollLeague(L, week) {
  if (!L) return { L: emptyLeague(week), settled: null }
  if (L.week === week) return { L, settled: null }
  const s = settleWeek(L)
  return { L: { ...emptyLeague(week), rank: s.to, best: Math.max(L.best || 0, s.to) }, settled: s }
}

/** add one finished league match */
export function addResult(L, result, today, matchId = null) {
  if (matchId && (L.ids || []).includes(matchId)) return L // one result per match id
  const day = L.day?.d === today ? L.day : { d: today, n: 0 }
  const k = result === 'win' ? 'w' : result === 'loss' ? 'l' : 'd'
  return { ...L, pts: Math.max(0, L.pts + PTS[result]), n: L.n + 1, [k]: L[k] + 1, day: { d: today, n: day.n + 1 }, ...(matchId ? { ids: [...(L.ids || []), matchId].slice(-60) } : {}) }
}
export const leagueLeft = (L, today) => LEAGUE_DAY - (L?.day?.d === today ? L.day.n : 0)

/** V2 league page lines: what stopping now vs finishing 5 would pay (only for rv 2 weeks) */
export function stakesOf(L) {
  if (!L || (L.rv || 0) < 2) return null
  const r = RANKS[L.rank]
  if (L.n < PARTIAL.min) return { now: 0, need: PARTIAL.min - L.n, line: `อีก ${PARTIAL.min - L.n} นัดได้ ${PARTIAL.coin} COIN` }
  if (L.n < PARTIAL.full) return { now: PARTIAL.coin, full: r.coin, packs: r.packs, line: `หยุดตอนนี้ได้ ${PARTIAL.coin} COIN · เล่นครบ ${PARTIAL.full} นัดได้ ${r.coin} COIN${r.packs ? ` + ${r.packs} ซอง` : ''}${L.rank > 0 ? ` (ต้องรักษาแต้ม ≥ ${r.down} ไม่ให้ตกชั้น)` : ' (บรอนซ์เงินเท่าเดิม แต่เริ่มนับผลอันดับ)'}` }
  return { now: r.coin, line: `ครบ ${PARTIAL.full} นัดแล้ว · ได้ ${r.coin} COIN${r.packs ? ` + ${r.packs} ซอง` : ''} ตอนปิดสัปดาห์ 🏅` }
}
