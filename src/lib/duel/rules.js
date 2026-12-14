// Crystal Duel headline numbers for help texts outside the (lazy) duel screen.
// FB-01 (CD892-FB01, Approved A). tests/check-duel.mjs checks they equal the engine's own values (fb/engine.js).
export const DUEL_MANA = [3, 4, 5, 6, 7, 7, 7]
export const DUEL_ROUNDS = DUEL_MANA.length
export const DUEL_WIN_AT = 5
export const DUEL_DECK = 20
export const DUEL_HAND = 5
export const DUEL_HAND_MAX = 8
export const DUEL_CHAIN = 3 // follow-up chain cap (Ninja / follow spells)
export const DUEL_QUESTS = 2
export const DUEL_GEAR = 2 // attachments per unit (1 pet)
export const DUEL_MIN_UNITS = 12
// COIN (a currency only for cards) — rules in collection.js, simulated by tests/duel-econ.mjs
export const COIN_WIN = { 1: 10, 2: 20, 3: 35, 4: 60 } // by opponent level: Easy, Normal, Hard, Master
export const COIN_DRAW = 6
export const COIN_LOSS = 3
export const COIN_FIRST_WIN = 20 // first win of each Bangkok day
export const FULL_MATCHES = 8 // full COIN for the first 8 matches a day, half up to 20, then none (cards still drop)
export const MAX_MATCHES = 20
export const PACK_PRICE = 100
export const PRESET_PRICE = 1000
export const KEEP = 2 // copies of one card kept; more become crystal dust
