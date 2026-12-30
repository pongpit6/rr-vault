/** The hour, the weather and the life of the walked maps: complete, the same for every device, and no rule of the hunt reads them (lib/walk/sky.js, components/walk/life.js). node tests/check-sky.mjs */
import { createServer } from 'vite'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
globalThis.Image ??= class { set src(_) {} }
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const S = await v.ssrLoadModule('/src/lib/walk/sky.js'), L = await v.ssrLoadModule('/src/components/walk/life.js'), W = await v.ssrLoadModule('/src/lib/walk/lands.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }
const bk = (h, m = 0) => new Date(Date.UTC(2026, 11, 30, h - 7, m)), sfx = readFileSync('src/lib/sfx.js', 'utf8')
/* four hours, flowing into one another, dark only at night */
for (const [h, id] of [[6, 'morning'], [12, 'day'], [18, 'evening'], [22, 'night'], [2, 'night']]) ok(S.skyAt(bk(h)).id === id, `${h}:00 is ${id}`)
const keys = Object.keys(S.HOURS.day); for (const h of Object.values(S.HOURS)) ok(keys.every((k) => h[k] !== undefined && [].concat(h[k]).every(Number.isFinite)), 'every hour has every part')
{ let was = S.skyAt(bk(0, 0)); for (let m = 1; m < 1440; m++) { const s = S.skyAt(bk(0, m)); ok(Math.abs(s.dark - was.dark) < 0.05 && s.mul.every((c, i) => Math.abs(c - was.mul[i]) < 12), `no jump at minute ${m}`); was = s } }
ok(S.skyAt('evening').id === 'evening' && S.skyAt('night').dark > 0.3 && S.skyAt('day').dark === 0, 'an hour by name')
/* rain: by the clock alone, comes and goes, now and then */
const T0 = bk(0).getTime(); for (const [land, p] of Object.entries(S.RAIN)) { let wet = 0, N = 0, was = S.rainAt(land, T0), jump = 0; for (let t = T0; t < T0 + 20 * 864e5; t += 30e3) { const r = S.rainAt(land, t); ok(r >= 0 && r <= 1, 'between 0 and 1') || 0; if (r > 0.2) wet++; N++; jump = Math.max(jump, Math.abs(r - was)); was = r } ok(wet / N > p * 0.25 && wet / N < p * 0.8, `${land}: wet ${(wet / N * 100).toFixed(0)}% of the time`); ok(jump <= 0.8, `${land}: comes slowly`) }
ok(S.rainAt('mine') === 0 && S.rainAt('desert') === 0 && S.rainAt('forest', T0) === S.rainAt('forest', T0), 'no rain in the mine or the desert, the same for everybody')
/* everybody has a picture, every land somebody at every hour, every cry a sound */
const lands = [...new Set(Object.values(W.MAPS).map((m) => m.land || 'town'))]; for (const l of lands) { ok(L.WHO[l]?.length > 3, `${l} is alive`); for (const h of 'mden') ok(L.WHO[l].some((w) => w[3].includes(h)), `${l} at ${h}`); for (const [k] of L.WHO[l]) ok(existsSync(`public/sprites/am_${k}.png`), `am_${k}`) }
for (const k of L.CRIES()) ok(new RegExp(`\\b${k}: \\(`).test(sfx), `the voice ${k}`); for (const id of ['morning', 'day', 'evening', 'night']) for (const l of lands) for (const rain of [0, 1]) for (const [k, a, b] of L.heard({ sky: { id }, land: l, rain, glints: [{ x: 0, y: 0 }], m: {} }, { me: { x: 0, y: 0 } })) ok(new RegExp(`\\b${k}: \\(`).test(sfx) && a > 1 && b > a, `${l} ${id}: ${k}`)
for (const k of L.STRIPS) { const f = `public/sprites/wl_${k}.png`; ok(existsSync(f) && readFileSync(f).readUInt32BE(16) === 160 && readFileSync(f).readUInt32BE(20) === 40, `wl_${k}`) }
/* looks only */
for (const d of ['src/lib/walk', 'src/lib']) for (const f of readdirSync(d)) if (/\.js$/.test(f) && !['sky.js', 'townChat.js'].includes(f)) ok(!/walk\/sky|\.\/sky'|walk\/life/.test(readFileSync(`${d}/${f}`, 'utf8')), `${f} does not read the weather`)
console.log(`check-sky: ${n - bad}/${n} ok`); await v.close(); process.exit(bad ? 1 : 0)
