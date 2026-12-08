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

export const emptyLeague = (week) => ({ week, rank: 0, pts: 0, n: 0, w: 0, l: 0, d: 0, day: null, best: 0 })

/** close a finished week: reward (if played enough) and the new rank */
export function settleWeek(L) {
  const r = RANKS[L.rank], paid = L.n >= REWARD_MIN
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
export function addResult(L, result, today) {
  const day = L.day?.d === today ? L.day : { d: today, n: 0 }
  const k = result === 'win' ? 'w' : result === 'loss' ? 'l' : 'd'
  return { ...L, pts: Math.max(0, L.pts + PTS[result]), n: L.n + 1, [k]: L[k] + 1, day: { d: today, n: day.n + 1 } }
}
export const leagueLeft = (L, today) => LEAGUE_DAY - (L?.day?.d === today ? L.day.n : 0)
