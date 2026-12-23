// The card look: every Crystal Duel card and every album card has its picture, scene, border and badges; the card data is not touched by the art.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { sceneOf, picOf, isPlace, isTarot, duelFace, albumFace, FULL, SMALL, BACK, BADGE, iconOf } from '../src/lib/duel/cardArt.js'
let n = 0, bad = 0
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const has = (u) => existsSync('public/' + u.slice(2))
const size = (u) => { const b = readFileSync('public/' + u.slice(2)); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('x') }
const C = JSON.parse(readFileSync('src/lib/duel/cards.json', 'utf8'))
ok(C.length === 892, '892 cards')
for (const c of C) {
  const s = sceneOf(c), p = picOf(c)
  ok(has(s), `${c.id}: scene ${s}`); if (has(s)) ok(size(s) === '184x160', `${c.id}: scene size ${size(s)}`)
  if (isPlace(c)) ok(p === null && iconOf(c) === s, `${c.id}: a place shows its scene`)
  else { ok(has(p), `${c.id}: picture ${p}`); if (has(p) && !isTarot(c)) ok(size(p) === '128x128', `${c.id}: picture size`) }
  const f = duelFace(c); ok(f.name === c.name && f.text === c.rules && f.mana === c.mana && f.atk === c.atk && f.hp === c.hp, `${c.id}: the face shows the card's own numbers`)
  ok(has(FULL(f.border)) && has(SMALL(f.border)) && has(BADGE(`gem_${c.rarity}`)), `${c.id}: border`)
}
ok(C.filter(isTarot).length === 78, '78 tarot cards keep their art')
const { createServer } = await import('vite')
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { MAPS } = await vite.ssrLoadModule('/src/lib/farmData.js'); await vite.close()
let al = 0
for (const m of MAPS) for (const x of m.mons) for (const g of [false, true]) { al++; const f = albumFace(x, g, { lv: 1, max: 10 }); ok(has(f.scene) && has(f.pic) && has(FULL(f.border)) && has(SMALL(f.border)), `album ${f.key}`) }
ok(al === 240, '240 album cards')
for (const k of ['a', 'b']) ok(has(BACK(k)) && has(`./sprites/card/cb_${k}.png`), `one back for set ${k}`)
for (const k of ['mana_a', 'atk_a', 'hp_a']) ok(has(BADGE(k)), k)
// every file is used, and the set stays light
const used = new Set(['mana_a', 'atk_a', 'hp_a', 'back_a', 'back_b', 'cb_a', 'cb_b'])
for (const c of C) for (const u of [sceneOf(c), picOf(c), FULL(`a_${c.rarity}`), SMALL(`a_${c.rarity}`), BADGE(`gem_${c.rarity}`)]) if (u) used.add(u.split('/').pop().slice(0, -4))
for (const m of MAPS) for (const x of m.mons) for (const g of [false, true]) { const f = albumFace(x, g, {}); for (const u of [f.scene, f.pic, FULL(f.border), SMALL(f.border)]) used.add(u.split('/').pop().slice(0, -4)) }
const files = readdirSync('public/sprites/card'); for (const f of files) ok(used.has(f.slice(0, -4)), `unused ${f}`)
const mb = files.reduce((a, f) => a + statSync('public/sprites/card/' + f).size, 0) / 1e6; ok(mb < 8, `card art ${mb.toFixed(1)} MB`)
// names, numbers and rules are what they were before the new art (owner: only the look changes)
ok(createHash('sha1').update(readFileSync('src/lib/duel/cards.json')).digest('hex') === '5836d42ef118ce5d4c76cc3898b6195b987d90b6', 'cards.json unchanged')
console.log(`check-cards: ${n} checks, fails=${bad}, art ${mb.toFixed(2)} MB`); process.exit(bad ? 1 : 0)
