// Crystal Duel collection & COIN (step 3). Pure rules, no React, no store.
// Loaded lazily (rpg.js imports it with import()), so the 892-card catalogue stays out of the main bundle.
// Every number here is checked by tests/check-duel-collection.mjs and simulated by tests/duel-econ.mjs.
import CARDS from './cards.json'
import DECKS from './decks.json'
import { DUEL_DECK, COIN_WIN, COIN_DRAW, COIN_LOSS, COIN_FIRST_WIN, FULL_MATCHES, MAX_MATCHES, PACK_PRICE, PRESET_PRICE, KEEP } from './rules.js'
export { COIN_WIN, COIN_DRAW, COIN_LOSS, COIN_FIRST_WIN, FULL_MATCHES, MAX_MATCHES, PACK_PRICE, PRESET_PRICE, KEEP }

export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]))
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
export const RARITY_TH = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r.nameTh]))
export const RARITY_COLOR = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r.color]))
const RANK = Object.fromEntries(RARITIES.map((r, i) => [r, i]))

/* ---------------- COIN ---------------- */
/** COIN for one finished match. Level = the opponent's bot level (1 Easy … 4 Master). */
export function coinFor(result, level, dayMatches, firstWinToday) {
  if (dayMatches >= MAX_MATCHES) return 0
  const base = result === 'win' ? COIN_WIN[level] : result === 'draw' ? COIN_DRAW : COIN_LOSS
  const cut = dayMatches >= FULL_MATCHES ? 0.5 : 1
  return Math.round(base * cut) + (result === 'win' && !firstWinToday ? COIN_FIRST_WIN : 0)
}

/* ---------------- packs ---------------- */
export const PACK_SIZE = 5
/** the top slot of a pack (slot 5) */
export const TOP_ODDS = { uncommon: 0.70, rare: 0.25, epic: 0.04, legendary: 0.01 }
export const UNC_UP = 0.10 // slot 4 is uncommon, upgraded to rare 10% of the time
export const LINE_MIN = 30 // a line opens only with at least 30 cards

const regionOf = (c) => c.region || null
const tribeOf = (c) => c.tribe || null
const REGIONS = [...new Set(CARDS.map(regionOf).filter(Boolean))].filter((r) => r !== 'แกนผลึก')
const TAROT = 'ไพ่ยิปซี'
const TRIBES = [...new Set(CARDS.filter((c) => c.group !== TAROT).map(tribeOf).filter(Boolean))]
/** pack lines: one per map region, one per big tribe, town & festival, and the all-cards pack */
export const LINES = [
  { id: 'all', name: 'ซองรวมทุกการ์ด', icon: '🃏', test: () => true },
  ...REGIONS.map((r) => ({ id: `r:${r}`, name: `ซอง${r}`, icon: '🗺', test: (c) => regionOf(c) === r })),
  ...TRIBES.map((t) => ({ id: `t:${t}`, name: `ซองเผ่า${t}`, icon: '🐾', test: (c) => tribeOf(c) === t })),
  { id: 'town', name: 'ซองเมืองและเทศกาล', icon: '🏘', test: (c) => !regionOf(c) && !tribeOf(c) && c.group !== TAROT },
  { id: 'tarot', name: 'ซองไพ่ยิปซี', icon: '🔮', test: (c) => c.group === TAROT },
].map((l) => ({ ...l, pool: CARDS.filter(l.test).map((c) => c.id) })).filter((l) => l.pool.length >= LINE_MIN)
export const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l]))

/** a small seeded RNG (mulberry32) so a pack is reproducible from its seed */
export function rngOf(seed) {
  let n = seed >>> 0
  return () => { n = (n + 0x6D2B79F5) | 0; let z = Math.imul(n ^ (n >>> 15), n | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296 }
}
/** a card of this rarity from the pool, or the nearest lower rarity the pool has (then the nearest higher) */
function pickRarity(pool, rarity, rnd) {
  const order = [...RARITIES.slice(0, RANK[rarity] + 1).reverse(), ...RARITIES.slice(RANK[rarity] + 1)]
  for (const r of order) { const ids = pool.filter((id) => CARD[id].rarity === r); if (ids.length) return ids[Math.floor(rnd() * ids.length)] }
  return pool[Math.floor(rnd() * pool.length)]
}
/** open one pack of a line: 3 common, 1 uncommon (10% rare), 1 top slot by TOP_ODDS */
export function openPack(lineId, seed) {
  const line = LINE_BY_ID[lineId]; if (!line) return null
  const rnd = rngOf(seed), out = []
  for (let k = 0; k < 3; k++) out.push(pickRarity(line.pool, 'common', rnd))
  out.push(pickRarity(line.pool, rnd() < UNC_UP ? 'rare' : 'uncommon', rnd))
  let x = rnd(), top = 'uncommon'
  for (const [r, p] of Object.entries(TOP_ODDS)) { if (x < p) { top = r; break } x -= p }
  out.push(pickRarity(line.pool, top, rnd))
  return out
}

/* ---------------- copies, dust, crafting ---------------- */
export const DUST = { common: 5, uncommon: 15, rare: 50, epic: 200, legendary: 500 }
export const CRAFT = { common: 40, uncommon: 100, rare: 400, epic: 1600, legendary: 4000 }
/** add cards to a collection; extra copies turn into dust. Returns { cards, dust, got: [{id, dust}] } */
export function addCards(cards, ids) {
  const next = { ...(cards || {}) }, got = []
  let dust = 0
  for (const id of ids) {
    if (!CARD[id]) continue
    if ((next[id] || 0) >= KEEP) { const d = DUST[CARD[id].rarity]; dust += d; got.push({ id, dust: d }) }
    else { next[id] = (next[id] || 0) + 1; got.push({ id, dust: 0, isNew: !cards?.[id] }) }
  }
  return { cards: next, dust, got }
}

/* ---------------- decks ---------------- */
export const STARTERS = ['rush', 'fort', 'spell'] // one is free when you first open Crystal Duel
/** FB-01 presets (21): the 15 earlier decks with the same lists + 6 new (hybrid / showcase) */
export const PRESET = Object.fromEntries(DECKS.presets.map((d) => [d.id, d]))
export const PRESET_INFO = PRESET
export const DECK_MIN_UNITS = 12
export const COPY_MAX = 2
export const isUnit = (id) => CARD[id]?.kind === 'unit'
export const isLeader = (id) => CARD[id]?.kind === 'leader'
/** what is wrong with a deck for this collection (null = legal). deck = { list: [20 ids], leader } */
/** every problem of a deck, not just the first (deck builder shows them all) */
export function deckProblems(deck, cards) {
  const out = []
  if (!deck || !Array.isArray(deck.list)) return ['ยังไม่มีเด็ค']
  if (deck.list.length !== DUEL_DECK) out.push(`ต้องมี ${DUEL_DECK} ใบ (ตอนนี้ ${deck.list.length})`)
  if (!isLeader(deck.leader)) out.push('ยังไม่ได้เลือกผู้นำ')
  if (deck.list.some((id) => !CARD[id] || isLeader(id))) out.push('มีการ์ดที่ใส่ในเด็คไม่ได้')
  const units = deck.list.filter(isUnit).length
  if (units < DECK_MIN_UNITS) out.push(`ต้องมียูนิตอย่างน้อย ${DECK_MIN_UNITS} ใบ (ตอนนี้ ${units})`)
  const per = {}, own = {}
  for (const id of deck.list) { if (!CARD[id]) continue; const g = CARD[id].copyGroup || id; per[g] = (per[g] || 0) + 1; own[id] = (own[id] || 0) + 1 }
  for (const [g, n] of Object.entries(per)) if (n > COPY_MAX) out.push(`${CARD[g]?.name || g}: กลุ่มเดียวกันใส่ได้ไม่เกิน ${COPY_MAX} ใบ (ตอนนี้ ${n})`)
  if (cards) {
    if (isLeader(deck.leader) && !cards[deck.leader]) out.push('ยังไม่มีผู้นำใบนี้')
    for (const [id, n] of Object.entries(own)) if ((cards[id] || 0) < n) out.push(`มี ${CARD[id].name} ไม่พอ (${cards[id] || 0}/${n})`)
  }
  return out
}
/** why a card cannot go into the deck now (null = it can) */
export function addBlock(deck, cards, id) {
  if (!CARD[id] || isLeader(id)) return 'ใส่ในเด็คไม่ได้'
  if (deck.list.length >= DUEL_DECK) return `เด็คครบ ${DUEL_DECK} ใบแล้ว เอาใบอื่นออกก่อน`
  const n = deck.list.filter((x) => x === id).length
  if (n >= (cards?.[id] || 0)) return `ใส่ครบเท่าที่มีแล้ว (มี ${cards?.[id] || 0} ใบ)`
  const g = CARD[id].copyGroup || id, ng = deck.list.filter((x) => (CARD[x]?.copyGroup || x) === g).length
  if (ng >= COPY_MAX) return `การ์ดกลุ่มเดียวกัน (รวมร่างอื่น) ใส่ได้ไม่เกิน ${COPY_MAX} ใบ`
  return null
}
export function deckProblem(deck, cards) {
  if (!deck || !Array.isArray(deck.list)) return 'ยังไม่มีเด็ค'
  if (deck.list.length !== DUEL_DECK) return `ต้องมี ${DUEL_DECK} ใบ (ตอนนี้ ${deck.list.length})`
  if (!isLeader(deck.leader)) return 'ยังไม่ได้เลือกผู้นำ'
  if (deck.list.some((id) => !CARD[id] || isLeader(id))) return 'มีการ์ดที่ใส่ในเด็คไม่ได้'
  if (deck.list.filter(isUnit).length < DECK_MIN_UNITS) return `ต้องมียูนิตอย่างน้อย ${DECK_MIN_UNITS} ใบ`
  const per = {}, own = {}
  for (const id of deck.list) { const g = CARD[id].copyGroup || id; per[g] = (per[g] || 0) + 1; own[id] = (own[id] || 0) + 1 }
  if (Object.values(per).some((n) => n > COPY_MAX)) return `การ์ดชื่อเดียวกันใส่ได้ไม่เกิน ${COPY_MAX} ใบ`
  if (cards) {
    if (!cards[deck.leader]) return 'ยังไม่มีผู้นำใบนี้'
    for (const [id, n] of Object.entries(own)) if ((cards[id] || 0) < n) return `มี ${CARD[id].name} ไม่พอ (${cards[id] || 0}/${n})`
  }
  return null
}
/** the cards a preset deck gives (its 20 + its commander) */
export const presetCards = (id) => [...PRESET[id].list, PRESET[id].leader]

/* ---------------- NPC card drops ---------------- */
export const DROP_CHANCE = { 1: 0.15, 2: 0.25, 3: 0.40, 4: 0.60 }
export const SIG_CHANCE = { 3: 0.5, 4: 1 } // a visitor's signature card, on a win
/** cards an opponent can drop: its deck list + commander */
export const dropPool = (deckId) => [...new Set(presetCards(deckId))]
/** the drop for a win: first win vs this opponent = its best card not yet owned twice (rare+ when it has one) */
export function dropFor(deckId, level, firstWin, cards, rnd) {
  const pool = dropPool(deckId)
  if (firstWin) {
    const best = [...pool].sort((a, b) => RANK[CARD[b].rarity] - RANK[CARD[a].rarity] || (cards?.[a] || 0) - (cards?.[b] || 0))
    return best.find((id) => (cards?.[id] || 0) < KEEP) || best[0]
  }
  if (rnd() >= (DROP_CHANCE[level] ?? 0)) return null
  return pool[Math.floor(rnd() * pool.length)]
}

/* ---------------- visitors (challengers from other regions) ---------------- */
export const VISIT_SPRITES = ['buyer_0', 'buyer_1', 'buyer_2', 'buyer_3', 'buyer_4', 'buyer_5', 'buyer_6', 'buyer_7']
const VISIT_TITLES = ['นักดวลพเนจร', 'ผู้ท้าชิงจาก', 'แชมป์ประจำ', 'นักสะสมการ์ดจาก']
// FB-01: Hard visitors also bring the six new presets; Master visitors keep the four strongest R5.1 suite decks
const VISIT_DECKS = { 3: ['shadow', 'grave', 'dragons', 'forge', 'spell', 'materials', 'quests', 'pets', 'glow', 'arcana', 'arcanaForge', 'arcanaGrave', 'hybrid_forest_shadow', 'hybrid_desert_dragon', 'hybrid_swamp_burn', 'hybrid_grave_crystal', 'r64_royal_crystal', 'r64_tribal_pack'], 4: ['quests', 'arcana', 'dragons', 'forge'] }
export const VISIT_MASTER = 0.15 // chance a visitor is Master level
const hashOf = (s) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0
/** today's 1–2 visitors (same for everyone on the same Bangkok day; they leave at midnight) */
export function visitorsOf(day) {
  const rnd = rngOf(hashOf(`duel-visit:${day}`)), n = rnd() < 0.5 ? 1 : 2, out = []
  for (let k = 0; k < n; k++) {
    const region = REGIONS[Math.floor(rnd() * REGIONS.length)], level = rnd() < VISIT_MASTER ? 4 : 3
    const decks = VISIT_DECKS[level].filter((d) => PRESET[d]), deck = decks[Math.floor(rnd() * decks.length)]
    const sigPool = CARDS.filter((c) => c.region === region && RANK[c.rarity] >= RANK.rare && !isLeader(c.id)).map((c) => c.id)
    const sig = sigPool[Math.floor(rnd() * sigPool.length)]
    const title = VISIT_TITLES[Math.floor(rnd() * VISIT_TITLES.length)]
    out.push({ id: `v:${day}:${k}`, day, name: title.endsWith('จาก') || title.endsWith('ประจำ') ? `${title}${region}` : `${title}แห่ง${region}`, sprite: VISIT_SPRITES[Math.floor(rnd() * VISIT_SPRITES.length)], region, level, deck, sig })
  }
  return out
}

/* V2 tutorial chapters: borrowed preset decks, the easy foe, no COIN, no drops, no records.
   Cards are lent for the lesson only (nothing joins the collection). */
export const TUTORIALS = [
  { id: 't1', name: 'บท 1 · วางยูนิตแล้วติดของติดตัว', deck: 'pets', foe: 'rush', focus: 'item',
    steps: ['ลงยูนิตในเลนว่างก่อน', 'ติด "ของติดตัว" บนยูนิตที่ลงแล้ว ค่าพลังจะเพิ่มทันที', 'ยูนิตที่ติดของไว้ตายเมื่อไร ของติดตัวก็หายไปด้วย'] },
  { id: 't2', name: 'บท 2 · เลือกเป้าเวทแล้วดูการตอบโต้', deck: 'arcana', foe: 'fort', focus: 'spell',
    steps: ['การ์ดกลยุทธ์ (เวท) ต้องเลือกเป้าที่เรืองแสง', 'เก็บมานาไว้บ้าง ตอนโดนตีจะใช้การ์ดตอบโต้ได้', 'ศัตรูก็มีการ์ดตอบโต้ ดูมานาที่เขาเหลือก่อนร่ายใส่'] },
  { id: 't3', name: 'บท 3 · วางสนามแล้วเทียบเลนก่อนหลัง', deck: 'field', foe: 'rush', focus: 'field',
    steps: ['การ์ดสนามวางที่ช่องสนามของเลน มีผลกับยูนิตในเลนนั้น', 'วางทับสนามเดิมได้ สนามใหม่ชนะเสมอ', 'จบรอบ เลนที่มีตัวเราอยู่ฝ่ายเดียวได้ 1 แต้ม'] },
]
export const TUTORIAL_BY_ID = Object.fromEntries(TUTORIALS.map((t) => [t.id, t]))
