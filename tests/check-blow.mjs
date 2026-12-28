// The pixel blow (28 Dec 2026): strips there, colours, what is fetched when, calm mode, whole pixels.
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
const asked = []; globalThis.Image = class { complete = true; naturalWidth = 1; set src(v) { this.s = v; asked.push(v) } }; globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' }), B = await vite.ssrLoadModule('/src/components/pixBlow.js'), { SHEETS } = await vite.ssrLoadModule('/src/lib/spriteSheets.js'), { ELEMENTS } = await vite.ssrLoadModule('/src/lib/bench.js'), G = await vite.ssrLoadModule('/src/lib/gear.js').catch(() => ({}))
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const px = () => asked.filter((s) => s.includes('/px/')), COL = ['fire', 'ice', 'gold', 'jade', 'void']
ok(px().length === 0, 'no strip of the blow is fetched at the start'); B.warmBlow('ice'); ok(px().length === 5 && px().every((s) => /_ice|dust/.test(s)), 'one colour and the dust when asked')
for (const el of [undefined, ...Object.keys(ELEMENTS)]) for (const who of ['knight', 'mage', 'ranger', 'healer', 'shadow', undefined]) ok(COL.includes(B.blowColour(who, el ? { el } : null)), `${who} with ${el}: a colour we have`)
for (const el of Object.keys(ELEMENTS)) ok(el === 'fire' || B.blowColour('knight', { el }) !== 'fire', `${el}: the blade has the colour of its element`)
for (const [h, c] of [['#ef4444', 'fire'], ['#f97316', 'fire'], ['#fbbf24', 'gold'], ['#22c55e', 'jade'], ['#38bdf8', 'ice'], ['#a855f7', 'void'], ['#94a3b8', 'ice'], ['#ffffff', 'ice'], [null, 'fire'], ['red', 'fire']]) ok(B.nearColour(h) === c, `${h} is ${c} (${B.nearColour(h)})`)
for (const c of COL) for (const own of [false, true]) for (const h of [40, 64, 96, 150]) { const L = B.blow(c, 100.4, 80.6, 168, h, { crit: true, own }); ok(L.length === (own ? 3 : 4) && L.every((p) => SHEETS[p.name] && p.life === p.max && p.life > 0 && p.life <= 1200), `${c} ${h}: every part has its strip and ends`); ok(L.filter((p) => p.under).length === 1, 'one part lies on the ground') }
const calls = [], g = { imageSmoothingEnabled: true, drawImage: (...a) => calls.push(a) }; for (const p of B.blow('fire', 100.4, 80.6, 168, 70, {})) for (const q of [1, 0.5, 0.01, 0]) B.drawPx(g, { ...p, life: p.max * q })
ok(calls.length === 12 && calls.every((a) => a.slice(1).every(Number.isInteger)), 'whole pixels, nothing after its end'); ok(calls.every((a) => a[1] >= 0), 'never outside the strip'); ok(g.imageSmoothingEnabled, 'the canvas is left as it was')
const f = readFileSync('src/components/FarmScene.jsx', 'utf8'); for (const [, before] of f.matchAll(/([^\n]{0,60})s\.fx\.push\(\.{0,3}\(?(?:blow|nick)\(/g)) ok(/JM\.full|px\)/.test(before), `only in full motion: ${before.trim().slice(-30)}`)
console.log(`${n - bad}/${n} pixel blow checks passed`); await vite.close(); process.exit(bad ? 1 : 0)
