// Crystal Duel COIN economy: simulated players over 60 days (packs, presets, collection, dust).
// Run: node tests/duel-econ.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
const C = await sv.ssrLoadModule('/src/lib/duel/collection.js')
const DAYS = 60
// typical human win rates by opponent level (measured bot-vs-bot: Easy≈32% vs Normal, Hard≈56%, Master≈57%; a learning human sits around these)
const WIN = { 1: 0.70, 2: 0.50, 3: 0.40, 4: 0.30 }, DRAW = 0.07
const PROFILES = {
  'เล่นเบา (3 ตา/วัน ง่าย-ปกติ)': { n: 3, mix: [1, 2, 2], visitors: 0 },
  'ทั่วไป (6 ตา/วัน + ผู้มาเยือน)': { n: 6, mix: [1, 2, 2, 2, 2, 2], visitors: 1 },
  'ขยัน (12 ตา/วัน ปกติ + ผู้มาเยือน)': { n: 12, mix: [2], visitors: 2 },
  'ฟาร์มบอตง่าย (25 ตา/วัน ง่าย)': { n: 25, mix: [1], visitors: 0 },
}
const rnd = C.rngOf(12345)
for (const [name, pf] of Object.entries(PROFILES)) {
  let coin = 0, dust = 0, cards = {}, packs = 0, presets = 0, earned = 0, presetDay = null
  ;({ cards, dust } = C.addCards({}, C.presetCards('rush')))
  for (let day = 0; day < DAYS; day++) {
    let won = false
    const plan = [...Array.from({ length: pf.n }, (_, k) => pf.mix[k % pf.mix.length]), ...Array(pf.visitors).fill(rnd() < C.VISIT_MASTER ? 4 : 3)]
    plan.forEach((lv, k) => {
      const x = rnd(), res = x < WIN[lv] ? 'win' : x < WIN[lv] + DRAW ? 'draw' : 'loss'
      const c = C.coinFor(res, lv, k, won); coin += c; earned += c; if (res === 'win') won = true
      if (res === 'win') { const drop = C.dropFor('pets', lv, false, cards, rnd); if (drop) { const a = C.addCards(cards, [drop]); cards = a.cards; dust += a.dust } }
    })
    // spend: one preset deck once 600 is saved (first 2), else packs
    while (coin >= C.PACK_PRICE) {
      if (presets < 2 && coin < C.PRESET_PRICE) break
      if (presets < 2) { coin -= C.PRESET_PRICE; presets++; presetDay ??= day + 1; const a = C.addCards(cards, C.presetCards(['field', 'shadow'][presets - 1])); cards = a.cards; dust += a.dust; continue }
      coin -= C.PACK_PRICE; packs++; const a = C.addCards(cards, C.openPack('all', Math.floor(rnd() * 2 ** 31))); cards = a.cards; dust += a.dust
    }
  }
  const owned = Object.keys(cards).length
  console.log(`${name}: COIN/วัน ${(earned / DAYS).toFixed(0)} · ซอง/วัน (หลังซื้อเด็ค) ${(packs / DAYS).toFixed(2)} · เด็คสำเร็จรูปใบแรกวันที่ ${presetDay} · 60 วัน: การ์ดต่างกัน ${owned}/814 (${(owned / 8.14).toFixed(0)}%) · ผง ${dust}`)
}
// pack rarity check (100k packs)
const t = {}; let n = 0
for (let k = 0; k < 20000; k++) for (const id of C.openPack('all', k * 2654435761)) { t[C.CARD[id].rarity] = (t[C.CARD[id].rarity] || 0) + 1; n++ }
console.log('ซองรวม 20,000 ซอง:', Object.entries(t).map(([r, v]) => `${r} ${(v / n * 100).toFixed(2)}%`).join(' · '), `· legendary ต่อซอง 1 ใน ${(20000 / (t.legendary || 1)).toFixed(0)}`)
console.log('lines:', C.LINES.map((l) => `${l.id}(${l.pool.length})`).join(' '))
await sv.close()
