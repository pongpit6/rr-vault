// The Town pages (components/town, DECISION_LOG #108): every picture exists, nothing is left to a number typed by hand, the rules stay in lib. Run: node tests/check-town-look.mjs
import { createServer } from 'vite'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
const R = new URL('../', import.meta.url), src = (f) => readFileSync(new URL(f, R), 'utf8'), pic = (n) => existsSync(new URL(`public/sprites/${n}.png`, R))
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ root: R.pathname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const L = (f) => s.ssrLoadModule(`/src/lib/${f}.js`), [F, T, G, Sh, P, B, D] = await Promise.all(['farm', 'town', 'legacy', 'spriteSheets', 'party', 'equip', 'farmData'].map(L))
  const dir = 'src/components/town/', files = readdirSync(new URL(dir, R)).filter((x) => x.endsWith('.jsx')), all = [...files.map((x) => [x, src(dir + x)]), ['ServicesKit.jsx', src('src/components/ServicesKit.jsx')], ['ExchangeCard.jsx', src('src/components/ExchangeCard.jsx')]]
  for (const [f, t] of all) {
    for (const [, k] of t.matchAll(/spr\('([\w/]+)'\)/g)) ok(pic(k), `${f}: picture ${k}`)
    for (const [, k] of t.matchAll(/bg="(\w+)"/g)) ok(pic(k), `${f}: backdrop ${k}`)
    for (const [, k] of t.matchAll(/nowArt\('(\w+)'\)/g)) for (const p of ['', '_morning', '_evening', '_night']) ok(pic(k + p), `${f}: backdrop ${k}${p}`)
    for (const [, k] of t.matchAll(/npc="(\w+)"/g)) ok(Sh.SHEETS[`${k}_idle`] && pic(`${k}_idle`), `${f}: ${k} moves`)
    ok(!/localStorage/.test(t) || /try \{ return JSON\.parse\(localStorage/.test(t), `${f}: browser storage only inside try`)
    // a button that spends keeps Thai words, and the price on it comes from the rules, never typed
    for (const [, body] of t.matchAll(/<Go [^\n]*?testid=[^\n]*?>([^\n]*?)<\/Go>/g)) { ok(!/<(Fiat|Gold) v=\{\d/.test(body), `${f}: no typed price on a button: ${body.slice(0, 40)}`); ok(/[ก-๙]/.test(body), `${f}: button in Thai: ${body.slice(0, 40)}`) }
  }
  const craft = src(dir + 'CraftPage.jsx'), room = Object.fromEntries([...craft.match(/ROOM = \{([^}]*)\}/)[1].matchAll(/(\w+): '(\w+)'/g)].map((x) => [x[1], x[2]]))
  for (const id of Object.keys(F.NPC_INFO)) { ok(room[id] && ['', '_morning', '_evening', '_night'].every((p) => pic(room[id] + p)), `a room for ${id}`); ok(Sh.SHEETS[`${id}_idle`] && Sh.SHEETS[`${id}_atk`], `${id} stands and works`); ok((craft.match(new RegExp(`${id}: '`, 'g')) || []).length === 3, `${id}: room, English name and a line to say`) }
  const build = src(dir + 'BuildPage.jsx'); for (const p of G.PROJECTS) { const m = build.match(new RegExp(`${p.id}: '([\\w/]+)'`)); ok(m && pic(m[1]), `project ${p.id} has a silhouette`) }
  for (const k of Object.keys(T.BUILDINGS)) for (const lv of [1, 2, 3]) ok(pic(`bld_${k}_${lv}`), `house ${k} ${lv}`)
  for (let lv = 1; lv <= T.LAND_MAX; lv++) for (const p of ['day', 'morning', 'evening', 'night']) ok(pic(`land${lv}_${p}`), `street ${lv} ${p}`)
  for (const m of D.MAPS) ok(pic(`map_${m.id}`), `map card ${m.id}`)
  for (const i of P.SHOP) ok(i.type === 'pet' ? pic(i.sprite) : Sh.SHEETS[`${i.sheet || i.id}_idle`], `${i.id} can be tried on`)
  for (const b of B.BUYERS) { const k = B.buyerArt(b).match(/(buyer_\d+)/)[1]; ok(Sh.SHEETS[`${k}_idle`], `${b} walks to the stall`) }
  const css = src(dir + 'town.css').replace(/\/\*[\s\S]*?\*\//g, '')
  for (const [, sel] of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)) for (const o of sel.split(',')) { const c = o.trim(); if (!c || /^(from|to|\d+%)$/.test(c)) continue; ok(/tn/.test(c), `town.css stays in the Town pages: ${c.slice(0, 50)}`) }
  ok(/prefers-reduced-motion/.test(css) && /\[data-motion=off\]/.test(css), 'no motion when he turned it off')
  const sm = src(dir + 'SundayMarket.jsx'); ok(/rpg\.buyEq\(x\.i\)/.test(sm) && /rpg\.buyCard\(c\.i\)/.test(sm) && !/Math\.random/.test(sm), 'the market sells what the rules put on the shelf')
  ok(/SundayNote/.test(src('src/components/GameHub.jsx')) && /<SundayMarket rpg=\{rpg\} first="cards"/.test(src('src/components/CardAlbum.jsx')), 'the market can be reached from Today and from the album')
} finally { await s.close() }
console.log(`${n - fails}/${n} town look checks passed`); process.exit(fails ? 1 : 0)
