// Digital Gate (V42) checks that need no private data (owner decisions 21 Dec 2026, claude/digital-gate-v42-plan.md).
// The full V42 parity test (assembled page == Digital_Gate_Play_V42.html, byte for byte) runs on the work machine
// with the private package; here: the assembler contract on stand-in packs, the privacy guard, and the SQL rules.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { PACKS, SAVE_KEY, PATCHES, assemble, bridgeScript, patched } from '../src/lib/dg/assemble.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

// 1. assembler on stand-in packs (no real data): same joins as V42 build_play.py
const fake = {
  'catalog/combat.json': '[{"key":"x:1"}]', 'game/cast.json': '[]', 'stage/zones.json': '[]', 'stage/world.json': '[]', 'stage/bosses.json': '[]',
  'catalog/assets.json': '[{"asset_id":"a/1","sha256":"s1"}]', 'game/items.json': '{}', 'game/drops.json': '[]', 'game/nursery.json': '[]',
  'catalog/entries.json': '[{"key":"x:1","conditions":[{"a":1}]},{"key":"x:2","conditions":[]},{"key":"x:3","conditions":{}},{"key":"x:4","conditions":null}]',
  'catalog/atlas.json': '{"m":"</script>"}', 'qa/combat32.test32.json': '{"x:1":null}',
  'game/core.mjs': "export const VERSION='T'\nexport function createGate(){}", 'game/visuals.mjs': '// Render hints\nexport const V=1',
  'stage/story.js': "let s=localStorage.getItem('dg.offline.v42');localStorage.setItem('dg.offline.v42','{}')\nlet cost=secret||zone.ch>1||save.clear?2:0\nlet cost=zone.ch===1&&!save.clear?0:2\nx='/60 <strong>⚡ '+save.power+'/8　◆ '+c",
  'stage/layout.html': '<html><style>x{}</style><main id=m><script>/*DG7*/</script></main></html>', 'stage/atlas.css': '.a{}', 'stage/guide35.css': '.g{}',
}
for (const p of PACKS) if (!(p in fake)) fake[p] = p.endsWith('.js') ? `/* ${p} */` : ''
const page = assemble((f) => fake[f], { s1: 'R0lG' }, { seed: { [SAVE_KEY]: '{"v":42}' } })
ok(!page.includes('localStorage'), 'the game never touches the browser storage (sandboxed frame; the save goes through DGStore)')
ok(page.includes("DGStore.getItem('dg.offline.v42')") && page.includes('parent.postMessage({dg:"save"'), 'save reads and writes go through the bridge')
ok(page.includes('const createGate=(()=>{const VERSION=') && page.includes('return createGate})();\n// Render hints'), 'engine wrapped exactly as build_play.py does')
ok(page.includes('const criteria={"x:1":[{"a":1}]};'), 'criteria keep only entries with conditions (Python truthiness)')
ok(page.includes('<\\/script>') && !/"<\/script>"/.test(page), 'data cannot close the script tag')
ok(page.includes('.a{}.g{}</style>') && page.indexOf('const TEST32=') < page.indexOf('const criteria='), 'styles and script order as V42')
ok(page.includes('"s1":"R0lG"') && page.includes('{"a/1":"s1"}'), 'images joined by sha256, icons by asset id')
ok(!page.includes('data-preview') && assemble((f) => fake[f], {}, { demo: true }).includes('<main data-preview'), 'demo = V42 no-save preview mode')
ok(bridgeScript({ k: '</script>' }).includes('<\\/script>'), 'the save seed cannot close the script tag either')

// owner decision 4 (21 Dec 2026): no ⚡ cost; drops untouched; a V42 change makes assembly stop, never half-patch
ok(PATCHES.every(([f]) => f === 'stage/story.js') && !PATCHES.some(([, a, b]) => /drop|pity|RX|DROPS/i.test(a + b)), 'patches touch only the ⚡ cost/label, never drops or pity')
ok(page.includes('let cost=0\nlet cost=0') && page.includes("x='/60 <strong>⚡ ∞　◆ '+c") && !page.includes('save.clear?2:0'), 'stages cost no power; header shows ∞')
ok(assemble((f) => fake[f], {}, { bridge: false }).includes('save.clear?2:0'), 'parity mode keeps V42 untouched')
let threw = false; try { patched('stage/story.js', 'nothing here') } catch { threw = true }
ok(threw, 'if V42 changes, assembly stops instead of half-patching')

// 2. privacy: no Digimon or cast names in public files (hashed list, so the names are not in this repo either)
const guard = new Set(JSON.parse(read('tests/dg-name-guard.json'))), leaks = new Set()
const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d))) { const p = path.join(d, f), st = fs.statSync(path.join(root, p)); if (st.isDirectory()) walk(p); else if (/\.(jsx?|mjs|css|json|html|md|sql)$/.test(f)) for (const w of read(p).toLowerCase().match(/[a-z]{5,}/g) || []) if (guard.has(crypto.createHash('sha256').update(w).digest('hex').slice(0, 16))) leaks.add(p) } }
for (const d of ['src', 'supabase', 'public', 'docs']) if (fs.existsSync(path.join(root, d))) walk(d)
ok(guard.size > 500 && leaks.size === 0, `no Digimon/cast names in public files ${[...leaks].join(', ')}`)
const ui = ['src/components/dg/DigitalGate.jsx', 'src/components/dg/BookTab.jsx', 'src/components/dg/DevicesTab.jsx', 'src/components/dg/AcomTab.jsx', 'src/lib/dg/load.js', 'src/lib/dg/book.js', 'src/lib/dg/acom.js'].map(read).join('\n')
ok(!/\b(fiat|gold|rpg\.|addFiat|addGold)\b/i.test(ui.replace(/className="[^"]*"|'gold'|dg-btn gold|\bgold\b(?=[^\n]*className)/g, '')), 'no link to the main economy (owner: no rewards either way)')
ok(!/device_verified['"]?\s*[,)]/.test(read('src/lib/dg/load.js')) && !/p_source/.test(read('src/lib/dg/load.js')), 'the page never claims a life came from a device')
ok(!fs.existsSync(path.join(root, 'src/components/DigitalGate.jsx')) && !/assemble|srcDoc|iframe/.test(['dg/DigitalGate', 'dg/BookTab', 'dg/DevicesTab', 'dg/AcomTab'].map((f) => read(`src/components/${f}.jsx`)).join('')), 'V42 game screen removed (owner 21 Dec 2026: collection first, game later)')

// ACom link = ACom Wiki / DMComm transports, the player's own WiFiCom app id
const ac = read('src/lib/dg/acom.js')
ok(/BAUD = 9600/.test(ac) && /baudRate: BAUD/.test(ac) && /code \+ '\\n'/.test(ac), 'USB: Web Serial 9600, one command per line')
ok(/6e400001-b5a3-f393-e0a9-e50e24dcca9e/.test(ac) && /chunk: 20/.test(ac) && /REPEAT_MS = 4000/.test(ac), 'BTCom: BLE UART, 20-byte chunks, 4 s repeat')
ok(/send_digirom/.test(ac) && /last_output/.test(ac) && !/1790395819498816/.test(ac + ui) && /appUuid/.test(ac), "WiFiCom: player's own application id (never ACom Wiki's)")
const { cleanCode, looksLikeCode } = await import('../src/lib/dg/acom.js')
ok(cleanCode(' v1-0000 ') === 'V1-0000' && looksLikeCode('C1-47444C43-47444C43') && !looksLikeCode('hello'), 'custom codes are tidied, not rewritten')

// book logic on a stand-in tree (no real names)
const B = await import('../src/lib/dg/book.js')
const atlas = { groups: { 'x::A': { model: 'x', version: 'A', label: 'A', keys: ['x:1', 'x:2', 'x:3', 'x:4'], edges: [['x:1', 'x:2'], ['x:2', 'x:3'], ['x:2', 'x:4']], fusion: [] } } }
const ents = [1, 2, 3, 4].map((i) => ({ key: `x:${i}`, name: `F${i}`, version: 'A', stage: ['I', 'II', 'III', 'III'][i - 1], art: [`x/${i}`], conditions: i === 4 ? [{ scope: 'A', thresholds: ['ชนะ 5'] }] : [] }))
const I = B.indexBook(atlas, ents, ents.map((e) => ({ asset_id: e.art[0], sha256: 's' + e.key })))
const g = I.byModel.x[0], L = B.layout(g, I.byKey)
ok(JSON.stringify(L.cols) === '[["x:1"],["x:2"],["x:3","x:4"]]' && I.art('x:3') === 'sx:3', 'tree columns follow the evolution edges')
ok(JSON.stringify(B.route(g, 'x:1', 'x:4')) === '["x:1","x:2","x:4"]' && B.route(g, 'x:3', 'x:1') === null, 'planning route along the tree')
const lives = [{ id: 'a', started_at: '2026-12-01', events: [{ id: 1, kind: 'form', source: 'manual', data: { key: 'x:1', at: '2026-12-01' } }, { id: 2, kind: 'form', source: 'manual', data: { key: 'x:2', at: '2026-12-03' } }] },
  { id: 'b', started_at: '2026-12-05', events: [{ id: 3, kind: 'form', source: 'device_verified', data: { key: 'x:1', at: '2026-12-05' } }] }]
const own = B.ownedOf(lives)
ok(own['x:1'].n === 2 && own['x:1'].first === '2026-12-01' && own['x:1'].verified && !own['x:2'].verified && !own['x:3'], 'owned forms count lives, first date and device proof')
ok(B.condText(I.byKey['x:4'])[0] === 'ชนะ 5' && B.progress(g, own).got === 2, 'conditions and progress')

// 3. the SQL: owner-only functions, no direct access, the page cannot claim device data
const sql = read('supabase/digital-gate/001_dg_game.sql') + '\n' + read('supabase/digital-gate/002_collection.sql')
const fns = [...sql.matchAll(/create or replace function public\.(dg_\w+)\(/g)].map((m) => m[1])
ok(fns.length >= 10 && fns.filter((f) => f !== 'dg_is_owner').every((f) => new RegExp(`function public\\.${f}\\([\\s\\S]*?if not public\\.dg_is_owner\\(\\) then raise`).test(sql)), 'every dg_* function checks the owner first')
ok(/revoke all on schema dg_game from public, anon, authenticated/.test(sql) && (sql.match(/enable row level security/g) || []).length >= 8, 'schema closed, RLS on every table')
ok(/security definer set search_path = ''/.test(sql) && !/search_path = public/.test(sql), 'definer functions pin an empty search_path')
ok(/drop function if exists public\.dg_life_start/.test(sql) && /values \(uid, 'manual', mdl/.test(sql) && !/dg_life_begin[\s\S]*?p_source/.test(sql.slice(sql.indexOf('dg_life_begin'))), 'lives from the page are always manual; simulated lives are gone')
ok(/primary key \(user_id, enemy_id, day\)/.test(sql) && /request_id uuid not null unique/.test(sql), 'one receipt per player, enemy and Bangkok day; each request runs once')
ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.test(sql), 'no account id in the public SQL')
console.log(`${n - fails}/${n} Digital Gate checks passed`)
process.exit(fails ? 1 : 0)
