// Digital Gate checks that need no private data (claude/digital-gate-v42-plan.md): the V42 engine is unchanged, the
// game rules on stand-in data (no real names), the save, the privacy guard and the SQL rules.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as G from '../src/lib/dg/game.js'
import { cutSheet } from '../src/components/dg/art.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

// 2. privacy: no Digimon or cast names in public files (hashed list, so the names are not in this repo either)
const guard = new Set(JSON.parse(read('tests/dg-name-guard.json'))), leaks = new Set()
// plain words the battle rules need (an attribute and two status names), not names of anyone
const PLAIN = new Set(['vaccine', 'grace', 'venom'])
const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d))) { const p = path.join(d, f), st = fs.statSync(path.join(root, p)); if (st.isDirectory()) walk(p); else if (/\.(jsx?|mjs|css|json|html|md|sql)$/.test(f)) for (const w of read(p).toLowerCase().match(/[a-z]{5,}/g) || []) if (!PLAIN.has(w) && guard.has(crypto.createHash('sha256').update(w).digest('hex').slice(0, 16))) leaks.add(p) } }
for (const d of ['src', 'supabase', 'public', 'docs']) if (fs.existsSync(path.join(root, d))) walk(d)
ok(guard.size > 500 && leaks.size === 0, `no Digimon/cast names in public files ${[...leaks].join(', ')}`)
const ui = ['src/components/dg/DigitalGate.jsx', 'src/components/dg/BookTab.jsx', 'src/components/dg/DevicesTab.jsx', 'src/components/dg/AcomTab.jsx', 'src/components/dg/GameTab.jsx', 'src/components/dg/GateSheet.jsx', 'src/components/dg/Fight.jsx', 'src/components/dg/WorldMap.jsx', 'src/components/dg/Panels.jsx', 'src/components/dg/Power.jsx', 'src/components/dg/Chart.jsx', 'src/lib/dg/chart.js', 'src/components/dg/useGame.js', 'src/lib/dg/game.js', 'src/lib/dg/load.js', 'src/lib/dg/book.js', 'src/lib/dg/acom.js'].map(read).join('\n')
ok(!/\b(fiat|gold|rpg\.|addFiat|addGold)\b/i.test(ui.replace(/\/\*[\s\S]*?\*\//g, '').replace(/className="[^"]*"|'gold'|dg-btn gold|\bgold\b(?=[^\n]*className)/g, '')), 'no link to the main economy (owner: no rewards either way)')
ok(!/device_verified['"]?\s*[,)]/.test(read('src/lib/dg/load.js')) && !/p_source/.test(read('src/lib/dg/load.js')), 'the page never claims a life came from a device')
ok(!fs.existsSync(path.join(root, 'src/components/DigitalGate.jsx')) && !/assemble|srcDoc|iframe/.test(['dg/DigitalGate', 'dg/BookTab', 'dg/DevicesTab', 'dg/AcomTab'].map((f) => read(`src/components/${f}.jsx`)).join('')), 'V42 game screen removed (owner 21 Dec 2026)')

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
ok(B.condText(I.byKey['x:4'], (c) => c.thresholds)[0] === 'ชนะ 5' && B.progress(g, own).got === 2, 'conditions and progress')

// 3. the SQL: owner-only functions, no direct access, the page cannot claim device data
const sql = read('supabase/digital-gate/001_dg_game.sql') + '\n' + read('supabase/digital-gate/002_collection.sql')
const fns = [...sql.matchAll(/create or replace function public\.(dg_\w+)\(/g)].map((m) => m[1])
ok(fns.length >= 10 && fns.filter((f) => f !== 'dg_is_owner').every((f) => new RegExp(`function public\\.${f}\\([\\s\\S]*?if not public\\.dg_is_owner\\(\\) then raise`).test(sql)), 'every dg_* function checks the owner first')
ok(/revoke all on schema dg_game from public, anon, authenticated/.test(sql) && (sql.match(/enable row level security/g) || []).length >= 8, 'schema closed, RLS on every table')
ok(/security definer set search_path = ''/.test(sql) && !/search_path = public/.test(sql), 'definer functions pin an empty search_path')
ok(/drop function if exists public\.dg_life_start/.test(sql) && /values \(uid, 'manual', mdl/.test(sql) && !/dg_life_begin[\s\S]*?p_source/.test(sql.slice(sql.indexOf('dg_life_begin'))), 'lives from the page are always manual; simulated lives are gone')
ok(/primary key \(user_id, enemy_id, day\)/.test(sql) && /request_id uuid not null unique/.test(sql), 'one receipt per player, enemy and Bangkok day; each request runs once')
ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.test(sql), 'no account id in the public SQL')
// 4. the game (owner 22 Dec 2026)
// the V42 engine kept as it came, against ours: with no LifeQuest layer every fight is the same, step for step
import * as V42 from './fixtures/dg-core-v42.mjs'
import * as ENG from '../src/lib/dg/engine.js'
ok(crypto.createHash('sha256').update(read('tests/fixtures/dg-core-v42.mjs')).digest('hex') === 'fa721fc63f4cd31d8f31f5ce9d168d3840d347a1374e700eda288abc6a9f2b8f', 'the reference engine is V42 core.mjs, byte for byte')
const FX = ['burn', 'ignite', 'mark', 'hunt', 'poison', 'venom', 'chill', 'time', 'ward', 'heal', 'execute', 'punish', 'volley', 'crack', 'rally', 'void', 'leech', 'cleanse'], RO = ['balanced', 'strike', 'wall', 'speed', 'aid', 'control'], EL = ['Vaccine', 'Data', 'Virus', 'Free']
const RW = Array.from({ length: 36 }, (_, i) => ({ key: `k:${i}`, name: `K${i}`, model: 'k' + (i % 4), version: 'a', stage: ['III', 'IV', 'V', 'VI'][i % 4], mode: 'battle', P: 28 + (i * 13) % 150, cost: 3 + (i % 4), element: EL[i % 4], role: RO[i % 6], passive: ['rage', 'shell', 'focus', 'haste', 'grace'][i % 5], rider: ['surge', 'fortify', 'ambush', 'sync'][i % 4], deviceTrait: ['ember', 'force', 'frost', 'guard'][i % 4], inherit: 'mercy', ai: ['weak', 'fast', 'tank', 'strong'][i % 4], normal: { name: 'n', pct: 70, energy: 2, effect: null }, special: { name: 's', pct: 110, energy: -2, effect: FX[i % 18] }, ultimate: { name: 'u', pct: 170, energy: -4, effect: FX[(i * 5) % 18] } }))
const CA = [...Array.from({ length: 20 }, (_, i) => ({ id: `E${String(1 + (i % 12)).padStart(2, '0')}_${i}`, kind: 'Monster', key: `k:${i}`, area: `C${String(1 + (i % 12)).padStart(2, '0')}A`, pattern: `M${1 + (i % 10)}` })), ...Array.from({ length: 12 }, (_, i) => ({ id: `B${String(i + 1).padStart(2, '0')}`, kind: 'Boss', key: `k:${35 - i}`, area: `C${String(i + 1).padStart(2, '0')}E`, effect: ['drain', 'lock', 'delay', 'repair', 'pierce'][i % 5], tell: 't' }))]
const gA = V42.createGate(RW, CA), gB = ENG.createGate(RW, CA); let same = 0
for (let i = 0; i < 640; i++) { const e = CA[i % 32], o = { team: [...new Set([i % 36, (i * 7 + 1) % 36, (i * 11 + 2) % 36, (i * 5 + 3) % 36].slice(0, 1 + (i % 4)))].map((n) => `k:${n}`), ids: [e.id], mode: 'replay', seed: i, trace: true, policy: ['read', 'rush', 'alternate'][i % 3], cycle: e.kind === 'Boss' ? i % 4 : 0 }; if (JSON.stringify(gA.fight(o)) === JSON.stringify(gB.fight(o))) same++ }
ok(same === 640, `without the layer our engine fights exactly like V42 (${same}/640)`)
// the layer: timing, parry, armour gauge, chips, training
const LY = { hp: 1.45, atk: 1.65 }, duel = (q, parry, extra = {}, seeds = 80) => { let w = 0, brk = 0; for (let s = 0; s < seeds; s++) { const r = gB.fight({ team: [{ key: 'k:3', ...extra }], ids: ['B06'], mode: 'story', seed: s * 31 + 5, trace: true, x: LY, command: (S) => (S.who === 'foe' ? { parry } : S.who === 'ally' ? { q } : null) }); w += r.won; brk += r.log.filter((l) => l[1] === 'break').length } return { w, brk } }
const good = duel('perfect', 'perfect'), idle = duel(undefined, undefined), bad = duel('miss', 'miss')
ok(good.w > idle.w && idle.w >= bad.w && good.brk > bad.brk, `skill decides: perfect ${good.w} > auto ${idle.w} >= missed ${bad.w} of 80; armour breaks ${good.brk} > ${bad.brk}`)
ok(duel(undefined, undefined, { focus: { hp: 20, atk: 19 }, chips: { ward: 1, crit: 1, last: 1 } }).w > idle.w, 'training points and chips make a stronger fighter')
let gf = { ...G.fresh(), gated: { A: 1 }, xp: { A: 60 }, bag: { M01: 16 } }; const f0 = G.focusLeft(gf, 'A')
ok(f0 === G.levelOf(60).L - 1 && G.focusLeft(G.addFocus(gf, 'A', 'atk'), 'A') === f0 - 1 && !G.addFocus(gf, 'A', 'atk', 0), 'one training point per level')
gf = G.makeChip(gf, 'CH01'); ok(gf.bag.M01 === 10 && gf.chips.CH01 === 1 && G.makeChip(gf, 'CH01').chips.CH01 === 2 && G.wearChip(gf, 'A', 'CH01').worn.A.length === 1 && !G.wearChip(gf, 'A', 'CH02'), 'chips are made from a chapter material, raised once, and only owned ones are worn')
// evolution charts
const { chart, thai, condLines } = await import('../src/lib/dg/chart.js')
const cb = { byKey: { a: { name: 'A', stage: 'I' }, b: { name: 'B', stage: 'II', conditions: [{ fromKey: 'a', anyOf: ['ไม่มีเกณฑ์เพิ่ม'] }] }, c: { name: 'C', stage: 'III', conditions: [{ fromKey: 'b', anyOf: ['0-3 ครั้งดูแลพลาด, 32+ ครั้งฝึก'] }] }, d: { name: 'D', stage: 'III', conditions: [{ fromKey: 'b', thresholds: { PP: '5+', Battles: 'N/A' } }] }, e: { name: 'E', stage: 'IV', conditions: [{ fromKey: 'c', anyOf: ['15+ ครั้งต่อสู้'] }, { fromKey: 'd', anyOf: ['15+ ครั้งต่อสู้'] }] } } }
const ch = chart({ id: 'g', kind: 'raising', version: 'v', keys: ['a', 'b', 'c', 'd', 'e'], edges: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'e'], ['d', 'e']] }, cb)
ok(ch.nodes.length === 5 && ch.cols.length === 4 && ch.boxes.length === 3 && ch.boxes.find((x) => x.to === 'e').from.length === 2, 'chart: a column per stage, one box per different requirement, shared when the text is the same')
ok(ch.nodes.every((n) => n.x + 74 <= ch.w && n.y >= 0 && n.y + 74 <= ch.h) && !ch.wires.some((w) => /NaN|undefined/.test(w.d)) && ch.nodes.every((n, i) => ch.nodes.every((m, j) => i === j || Math.abs(n.x - m.x) >= 74 || Math.abs(n.y - m.y) >= 74)), 'chart: nothing overlaps or leaves the sheet')
ok(thai('0-3 ครั้งดูแลพลาด') === 'ดูแลพลาด 0-3' && condLines({ thresholds: { PP: '5+', Battles: 'N/A' } }).join() === 'PP 5+' && thai('1+ หัวใจสภาพ') === 'สภาพ ♥◐◐◐', 'requirements read in Thai, empty ones left out')
const prof = { 'm:3': { key: 'm:3', model: 'm', stage: 'III', mode: 'battle', cost: 5, element: 'Data' }, 'm:4': { key: 'm:4', model: 'm', stage: 'IV', mode: 'battle', cost: 7, element: 'Virus', inherit: 1 }, 'n:3': { key: 'n:3', model: 'n', stage: 'III', mode: 'battle', cost: 5, element: 'Free' } }
const LV = (id, model, ...ks) => ({ id, model, events: ks.map((k, i) => ({ id: i, kind: 'form', data: { key: k, at: '2026-12-0' + (i + 1) } })) })
const LS = [LV('A', 'm', 'm:1', 'm:3', 'm:4'), LV('B', 'n', 'n:1', 'n:3'), LV('C', 'n', 'n:1')], t0 = Date.parse('2026-12-22T05:00:00Z')
let s0 = G.fresh()
ok(!s0.partner && G.teamOf(s0, LS, prof).length === 0 && s0.area === 0 && !G.canEnter(s0, 1), 'starts empty: no free partner, only the first area')
s0 = G.plugIn(s0, 'A', 1); ok(s0.partner === 'A' && G.residents(s0).length === 0, 'the plugged-in one is the partner')
s0 = G.plugIn(s0, 'B', 2); ok(s0.partner === 'B' && G.residents(s0).join() === 'A', 'a new one takes over; the old partner lives in the town')
ok(G.fieldForm(LS[2], prof) === null && G.fieldForm(LS[0], prof) === 'm:4', 'a baby cannot fight; the newest form does')
ok(G.squadMax(s0) === 0 && G.toggleSquad(s0, 'A').squad.length === 0 && G.toggleSquad({ ...s0, clear: 2 }, 'A').squad.join() === 'A', 'helper slot opens after chapter 2')
const tree = { keys: ['a', 'b', 'c', 'd'], edges: [['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd']] }
ok(G.lineages(tree, 'd').length === 2 && JSON.stringify(G.lineages(tree, 'd', 'b')) === '[["b","d"]]', 'every way the tree leads to a form; from the last recorded one when there is a running life')
const T1 = G.teamOf(s0, LS, prof), mob = { id: 'E1', kind: 'Monster' }, bs = { id: 'B01', kind: 'Boss', area: 'C01E' }, drop = { id: 'E1', material: 'M01', count: 1, utility: 'U1', chance: 0 }
const w1 = G.win(s0, { enemy: mob, ch: 1, team: T1, lives: LS, prof, drop, now: t0, rnd: () => 0.99 }), w2 = G.win(w1.g, { enemy: mob, ch: 1, team: T1, lives: LS, prof, drop, now: t0, rnd: () => 0.99 }), w3 = G.win(w2.g, { enemy: mob, ch: 1, team: T1, lives: LS, prof, drop, now: t0 + 864e5, rnd: () => 0.99 })
ok(w1.g.bag.M01 === 1 && w2.g.bag.M01 === 1 && w3.g.bag.M01 === 2 && w2.xp > 0, 'loot once per enemy per Bangkok day; EXP every time')
ok(G.rollDrop({ ...s0, miss: 9 }, { ...drop, rare: 'RX', rareChance: 1 }, t0, () => 0.99).loot.RX === 1, 'the 10th try for a light core is sure (V42 pity)')
const wb = G.win(s0, { enemy: bs, ch: 1, team: T1, lives: LS, prof, drop: null, now: t0 }), wb2 = G.win(wb.g, { enemy: bs, ch: 1, team: T1, lives: LS, prof, drop: null, now: t0 })
ok(wb.first && wb.g.clear === 1 && wb.g.area === 5 && wb.coins === 24 && !wb2.first && wb2.coins === 12, 'the boss opens the next chapter once')
ok(G.passArea({ ...s0, area: 4 }, 4).area === 4, 'a boss area cannot be walked past')
const wk = G.makeWeek(s0, { devices: [{ model: 'm' }, { model: 'n' }], lives: LS, prof, models: ['m', 'n'] }, t0)
ok(wk.id === '2026-12-21' && wk.list.length === 5 && wk.list[0].t === 'model' && wk.list[0].v === 'm', "weekly requests ask for the owner's other device")
let gw = { ...s0, week: { id: wk.id, list: [{ ...wk.list[0], n: 5 }] } }; const cl = G.claimWeek(gw, 0)
ok(cl && !G.claimWeek(cl.g, 0) && cl.g.coins === 16, 'a request pays once')
const mA = { ...w1.g, coins: 30 }, mB = G.plugIn({ ...s0, clear: 1, area: 5, quests: ['q'] }, 'A', 9), mm = G.merge(mA, mB)
ok(mm.clear === 1 && mm.coins === 30 && mm.bag.M01 === 1 && mm.partner === 'A' && mm.quests.length === 1, 'two devices: the further progress of both is kept, the latest plug-in is the partner')
ok(G.merge(mA, mA).bag.M01 === 1, 'merging the same save twice never doubles anything')
ok(G.useItem({ ...s0, bag: { U1: 1 } }, 'U1', 'B').bond.B === 3 && !G.useItem(s0, 'U1', 'B'), 'an item is spent when used')
const bos = [1, 2, 3, 4].map((i) => ({ id: 'B' + i, solve: 's' + i })), an = G.answers(bos[0], bos, 'x')
ok(an.length === 3 && an.filter((a) => a.ok).length === 1 && new Set(an.map((a) => a.t)).size === 3, 'a warning has three different answers, one right')
const px = new Uint8ClampedArray(25 * 4).fill(255); for (const i of [6, 7, 8, 11, 13, 16, 17, 18]) px.set([0, 0, 0, 255], i * 4)
ok(cutSheet(px, 5, 5) && px[12 * 4 + 3] === 255 && px[0 * 4 + 3] === 255, 'white inside the body stays when the sheet is cut')
ok(/rpcAll\('dg_sprite_index'\)/.test(read('src/lib/dg/load.js')) && /\.range\(a, b\)/.test(read('src/lib/dg/load.js')), 'the picture list is read page by page (the server stops at 1,000 rows)')
ok(/data = \{ \.\.\.cur\.data, game/.test(read('src/lib/dg/load.js')), 'saving keeps the old V42 slot in the row')
// 5. the new world (owner 24 Dec 2026): our own land, gear, farming, town. Stand-in names only.
const W = await import('../src/lib/dg/world.js'), M = await import('../src/lib/dg/maps.js'), { HEAD } = await import('../src/lib/dg/heads.js')
/** every square a foot can reach from here, in one state of the tide */
const flood = (m, x, y) => { const Wd = m.w * 2, can = (a, b) => M.walkable(m, a * 16 + 8, b * 16 + 12), seen = new Set(); let st = null; const c = [Math.floor(x / 16), Math.floor((y - 4) / 16)]; for (let d = 0; d < 3 && !st; d++) for (let j = -d; j <= d && !st; j++) for (let i = -d; i <= d && !st; i++) if (can(c[0] + i, c[1] + j)) st = [c[0] + i, c[1] + j]; if (!st) return seen; const q = [st]; seen.add(st[1] * Wd + st[0]); while (q.length) { const [e, f] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (f + j) * Wd + e + i; if (!seen.has(k) && can(e + i, f + j)) { seen.add(k); q.push([e + i, f + j]) } } } return seen }
const near = (m, s, x, y) => { const a = Math.floor(x / 16), b = Math.floor((y - 4) / 16); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (s.has((b + j) * m.w * 2 + a + i)) return true; return false }
for (const id in M.MAPS) {
  const sea = [M.build(id, 0), M.build(id, 1)], m = sea[0], pts = [...(m.nodes || []).map((q) => [q[1] * 32, q[2] * 32 + 14]), ...(m.wild || []).map((q) => [q[1] * 32, q[2] * 32]), ...(m.chests || []).map((q) => [q[1] * 32, q[2] * 32 + 14]), ...(M.PEOPLE_AT[id] || []).map((q) => [q[0] * 32, q[1] * 32]), ...m.exits.map((e) => M.exitSpot(m, e)), ...(m.wheels || []).map((q) => [q[0] * 32, q[1] * 32 + 14]), ...Object.values(m.lots || {}).map((q) => [q[0] * 32, q[1] * 32 + 20]), ...Object.values(W.BOSS).filter((q) => q.map === id).map((q) => [q.x * 32, q.y * 32]), ...Object.values(M.TRAILS).filter((t) => t[0] === id).flatMap((t) => t[1].map((q) => [q[0] * 32, q[1] * 32])), ...Object.values(W.SIDE).flatMap((x) => (x.spots || []).filter((q) => q[0] === id).map((q) => [q[1] * 32, q[2] * 32]))]
  // from every way in, with the water high or low: turning the wheels he can reach must lead to everything
  let lost = [], dry = true
  for (const e of m.exits) for (const t0 of [0, 1]) { const got = new Set(), done = new Set(), todo = [[...M.exitSpot(m, e), t0]]; while (todo.length) { const [x, y, t] = todo.pop(), k = `${t}:${x},${y}`; if (done.has(k)) continue; done.add(k); const s = flood(sea[t], x, y); if (!s.size) { dry = false; continue } pts.forEach((p, i) => near(m, s, ...p) && got.add(i)); for (const q of m.wheels || []) if (near(m, s, q[0] * 32, q[1] * 32 + 14)) todo.push([q[0] * 32, q[1] * 32 + 14, 1 - t]) } lost.push(...pts.filter((_, i) => !got.has(i))) }
  ok((m.voids || !lost.length) && dry && m.exits.every((e) => [0, 1].every((t) => M.walkable(M.build(e.to, t), e.x * 32, e.y * 32))), `${id}: everything on the map can be reached ${JSON.stringify(lost.slice(0, 4))}`)
}
ok(Object.keys(M.MAPS).every((a) => Object.keys(M.MAPS).every((b) => a === b || M.wayTo(a, b))), 'every place leads to every other')
ok([...Object.keys(M.PROP).map((k) => `dw_${k}`), 'dw_icons', 'dw_train', 'dw_t_path', 'dw_t_deep', 'dw_t_cave', 'dw_t_water', 'dw_t_plaza', 'dw_t_sand', 'dw_t_sea', ...Object.keys(HEAD)].every((f) => fs.existsSync(path.join(root, `public/sprites/${f}.png`))), 'every picture of the land and every hero strip is there')
ok(['hero', 'hero2', 'hero3', 'hero4', 'hero5', 'hero6', 'hero7', 'hero8', 'hero9'].every((h) => ['idle', 'walk', 'atk', 'hurt'].every((a) => HEAD[`${h}_${a}`]?.length >= 4)), 'nine suits, each with idle, walk, order and hurt')
let g1 = W.normW({ ...G.fresh(), partner: 'A', gated: { A: 1, B: 2 }, coins: 50 }); const lucky = () => 0.001, dull = () => 0.999
ok(g1.w.step === 0 && W.normW({ clear: 3, area: 12, quests: ['q'] }).clear === 3 && W.normW({ clear: 3 }).w.step === 0, 'the new story starts at the beginning; the old road stays in the save')
{ let g = g1, sure = 0; for (let i = 0; i < W.FOES.F2.pity; i++) { const c = structuredClone(g), d = W.drops(c, 'F2', dull, 1); g = c; if (d.gear) sure = i + 1 } ok(sure === W.FOES.F2.pity && g.w.pity.F2 === 0, `gear is sure on the ${W.FOES.F2.pity}th win at the latest, then the count starts again`) }
{ const c = structuredClone(g1), a = W.drops(c, 'F2', lucky, 1), b = W.drops(c, 'F2', lucky, 2); ok(a.gear && b.gear && Object.keys(c.w.gear).length === 2, 'no daily limit on farming') }
{ let hit = 0; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4000; i++) { const c = structuredClone(g1); if (W.drops(c, 'F2', rnd, i).gear) hit++ } ok(Math.abs(hit / 40 - W.gearChance(g1, 'F2')) < 2, `the odds shown are the odds used (${(hit / 40).toFixed(1)}% / ${W.gearChance(g1, 'F2')}%)`) }
{ const g = structuredClone(g1), ids = ['w_root', 'a_root', 'c_root'].map((b) => W.give(g, { b, r: 1, u: 0, s: ['hp', 0.01] })); let h = g; for (const i of ids) h = W.wear(h, 'A', i); const w = W.wearOf(h, 'A'); ok(w.n === 3 && w.sets.length === 2 && w.fx.heal === 1 && w.hp > 0.06, 'a full set gives both bonuses'); ok(G.chipSlots(h, 'A') === 3 && G.chipSlots(g, 'A') === 1, 'chips sit in worn gear')
  const m2 = W.wear(h, 'B', ids[0]); ok(W.wornBy(m2, ids[0]) === 'B' && !m2.w.eq.A.w, 'one piece is worn by one Digimon'); ok(!W.breakUp(h, ids) && W.breakUp(m2, [ids[0]]) === null, 'worn gear cannot be broken down')
  const u = W.unwear(h, 'A', 'w'), br = W.breakUp(u, [ids[0]]); ok(br.n === 2 && !W.mergeW(br.g, h).w.gear[ids[0]], 'what was broken down does not come back from another device')
  const base = gB.stats('k:3', 5), st = G.statsOf(gB, { key: 'k:3', L: 5, wear: { hp: 0.1, atk: 0.1, def: 0, spd: 0 } }); ok(st.max === Math.round(base.max * 1.1) && st.atk === Math.round(base.atk * 1.1), 'the numbers shown count the gear')
  ok(duel(undefined, undefined, { wear: { hp: 0.15, atk: 0.2, def: 0.1, spd: 0.03 } }).w > idle.w, 'and the fight feels it') }
{ let g = { ...structuredClone(g1), bag: { m_chip: 4, m_vine: 2 } }; const f = W.forge(g, 'w_root', false, dull, 1); ok(f && f.g.bag.m_chip === 0 && !W.forge(f.g, 'w_root', false), 'the smith takes what he says'); g = { ...structuredClone(f.g), bag: { m_chip: 50, m_shard: 200 } }; let k = 0; while (W.upgrade(g, f.id)) { g = W.upgrade(g, f.id); k++ } ok(k === W.maxUp(g.w.gear[f.id].r), 'upgrades never fail and end at the shown limit') }
{ const g = structuredClone(g1); W.recruit(g, 'R1', 1000); const n = W.jobRounds(g, 1000 + 30 * 3600e3), c = W.collect(g, 1000 + 30 * 3600e3); ok(n === 3 && c.got.m_rail === 3 && !W.collect(c.g, 1000 + 30 * 3600e3), 'residents gather at most three rounds, paid once'); ok(!W.buildLot(g, 'smith') && W.buildLot({ ...g, bag: { m_rail: 3 } }, 'smith').w.lots.smith === 1 && W.lotState(g, 'shop') === 'ruin', 'a carriage opens when its keeper has come and the things are there') }
{ const a = structuredClone(g1), b = structuredClone(g1); a.w.step = 5; a.w.q.flags = { s: 1, n: 1, got: [0] }; b.w.step = 3; b.w.res.R1 = 5; b.w.heads.push('h_cap'); const m = W.mergeW(a, b); ok(m.w.step === 5 && m.w.res.R1 && m.w.heads.length === 1 && m.w.q.flags.n === 1, 'two devices: the further story and everything found on both') }
{ let g = W.sideStart({ ...structuredClone(g1), bag: { m_dew: 4 } }, 'coin'); const d = W.sideDone(g, 'coin'); ok(d && d.g.bag.m_dew === 0 && d.g.w.res.R4 && !W.sideDone(d.g, 'coin'), 'a side story pays once') }
{ const c = W.CHESTS, g = W.openChest(g1, 'c1'); ok(g && !W.openChest(g.g, 'c1') && Object.keys(c).length === Object.values(M.MAPS).flatMap((m) => m.chests || []).length, 'every chest has something, once') }
{ const at = (step, o = {}) => ({ ...structuredClone(g1), w: { ...structuredClone(g1.w), step, ...o } })
  ok(W.openLots(at(12)).length === 5 && W.openLots(at(13)).length === 7 && !W.openSets(at(12)).includes('tide') && W.openSets(at(13)).includes('cog'), 'things of the coast show once part 1 is closed')
  ok(Object.entries(W.BOSS).every(([k, b]) => W.STEPS[b.step].foe === k && W.STEPS[b.step].at === b.map) && Object.entries(W.STORY_FOE).every(([k, s]) => W.STEPS[s].foe === k), 'bosses and strong ones stand where the story says')
  ok(!W.wheelsWork(at(15)) && W.wheelsWork(at(16)) && W.turnTide(at(16)).w.tide === 0 && W.turnTide(W.turnTide(at(16))).w.tide === 1, 'the wheels turn after the first is mended')
  const now = Date.parse('2026-12-24T03:00:00Z'), c = at(22, { lots: { clock: 1, stage: 1 }, kills: { F13: 2 } }), h = W.setHunt(c, 'F13', now); ok(h && W.gearChance(h, 'F13', now) === Math.round(W.FOES.F13.gear[0] * 1.5) && !W.setHunt(h, 'F13', now) && !W.setHunt(c, 'F12', now) && W.huntOf(h, now + 86400e3) === null, 'the clock tower helps against one beaten foe a day')
  const p = W.playSong(c, now); ok(p && p.g.bond.A > (c.bond.A || 0) && !W.playSong(p.g, now + 1000) && W.playSong(p.g, now + 86400e3), 'one song a day')
  c.w.res = { R1: 1 }; c.w.jobsAt = now; ok(W.jobRounds(c, now + 3 * 3600e3) === 1 && W.jobRounds(c, now + 99 * 3600e3) === 4, 'with the clock tower residents are quicker')
  ok(Object.values(W.FOES).every((f) => !f.gear || f.gear[1].every((b) => W.GEAR[b])) && Object.keys(W.GEAR).every((b) => Object.values(W.FOES).some((f) => f.gear?.[1].includes(b))), 'every piece of gear drops from somebody')
  ok([...Object.keys(W.GEAR), ...Object.keys(W.HEADS), ...Object.keys(W.THINGS).filter((k) => k !== 'k_heart')].every((k) => W.ICONS.includes(k)), 'every thing has its picture') }
{ // the feel of the world (owner 24 Dec 2026): worn hats, homes apart, his place kept
  const { HEAD } = await import('../src/lib/dg/heads.js'), hero = read('src/components/dg/Hero.jsx'), size = (f) => { const b = fs.readFileSync(path.join(root, 'public/sprites', f)); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
  const hats = [...hero.match(/const HATS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1])
  ok(Object.keys(W.HEADS).every((k) => hats.includes(k)) && size('dw_hats.png').join() === `${hats.length * 64},128`, 'every hat is drawn for the head, with the hair that goes under it')
  ok(Object.entries(HEAD).every(([f, a]) => size(`${f}.png`)[0] === a.length * 64), 'the head is known in every frame of every suit')
  ok(size('dw_fx.png').join() === '960,864', 'nine attack effects of ten frames')
  const h = M.homes(); ok(h.length >= 18 && h.every(([x, y], i) => M.walkable(M.build('town'), x * 32, y * 32) && h.every(([a, b], j) => i === j || Math.hypot(a - x, (b - y) * 1.3) >= 3)), `those who live in the town stand apart (${h.length})`)
 }
{ // region 3: the ice can always be solved and never keeps anybody
  const block = (m) => [...(m.nodes || []), ...(m.chests || [])].map(([, x, y]) => ({ x, y: y - 0.1, w: 1.1, h: 0.9 }))
  for (const id of ['pass', 'lake', 'tunnel']) {
    const m = M.build(id), e = m.exits[0], [ex, ey] = M.exitSpot(m, e), sx = ex + (e.side === 'E' ? -60 : e.side === 'W' ? 60 : 0), sy = ey + (e.side === 'S' ? -60 : e.side === 'N' ? 60 : 0), ex2 = [...block(m), ...(id === 'pass' ? [{ x: 21.5, y: 15.2, w: 1.1, h: 0.9 }] : [])], S = M.iceReach(m, sx, sy, ex2), near = (x, y) => [...S.keys()].some((j) => Math.hypot(j % m.w + 0.5 - x, Math.floor(j / m.w) + 0.66 - y) < 1.9)
    const want = [...(m.nodes || []), ...(m.chests || [])].map(([, x, y]) => [x, y]).concat(m.exits.map((q) => M.exitSpot(m, q).map((v) => v / 32)), Object.values(M.TRAILS).filter((t) => t[0] === id).flatMap((t) => t[1]), Object.values(W.SIDE).flatMap((q) => q.spots || []).filter((p) => p[0] === id).map((p) => [p[1], p[2]]))
    ok(want.every(([x, y]) => near(x, y)), `${id}: everything can be reached over the ice ${want.filter(([x, y]) => !near(x, y))}`)
    const back = M.cellAt(sx, sy), b = back[1] * m.w + back[0], good = new Set(); let stuck = 0
    for (const j of S.keys()) { if (good.has(j)) continue; if (M.iceReach(m, (j % m.w) * 32 + 16, Math.floor(j / m.w) * 32 + 21, ex2).has(b)) good.add(j); else stuck++ }
    ok(!stuck, `${id}: no place without a way back (${stuck})`)
  }
  const J = W.joinPack({ people: { A: 1 }, foes: {}, scenes: {}, side: {}, talk: { A: [[0, 'a']] }, steps: ['x', 'end'], regions: ['1'] }, { from: 1, region: 1, people: { B: 2 }, foes: {}, scenes: {}, side: {}, talk: { A: [[1, 'b']] }, steps: ['y', 'z'], regions: ['2'] }); ok(J.people.A && J.people.B && J.talk.A.length === 2 && J.steps.join() === 'x,y,z' && J.regions.length === 2, 'the words of a later part are laid over the first')
  const m = M.build('lake'), h = M.iceHint(m, [15.5 * 32, 23.4 * 32], [9 * 32, 10.8 * 32]); ok(h && Number.isFinite(h.x), 'the hint knows the way')
  const c = { ...structuredClone(g1), bag: { m_chip: 7, m_plate: 1 }, w: { ...structuredClone(g1.w), step: 32, lots: { lost: 1, onsen: 1 } } }, s = W.swap(c, 'm_chip', 'm_plate'); ok(s && s.bag.m_chip === 1 && s.bag.m_plate === 2 && !W.swap(s, 'm_chip', 'm_vine') && W.swap(c, 'm_plate', 'm_vine').bag.m_vine === 1 && !W.swap(c, 'm_chip', 'm_shard'), 'the lost and found: three for one, six for a rare one')
  const now = Date.parse('2026-12-24T03:00:00Z'), o = W.soak(c, now); ok(o && !W.soak(o.g, now + 1000) && W.soak(o.g, now + 86400e3), 'one bath a day')
  ok(W.partOf({ ...c, w: { ...c.w, step: 31 } }) === 3 && W.openSets(c).includes('ember') && !W.openSets({ ...c, w: { ...c.w, step: 21 } }).includes('snow') && W.SCENES.length === 4 && W.END === W.PART_END[4], 'part 3 opens its things')
  const r = W.SIDE.race, way = r.spots.reduce((a, p, i) => a + (i ? Math.hypot(p[1] - r.spots[i - 1][1], p[2] - r.spots[i - 1][2]) * 32 : 220), 0); ok(way / 190 < r.secs * 0.75, `the race can be won (${(way / 190).toFixed(0)} of ${r.secs} s)`) }
/* ---------- the city on the roofs: flying ---------- */
{ const X = await import('../src/lib/dg/wind.js'), D = await import('../src/lib/dg/deeds.js'), px = (q) => [q[0] * 32, q[1] * 32 + 12]
  const states = (m) => (m.fans || []).reduce((a, f) => a.flatMap((t) => f.lanes.map((_, k) => [...t, k])), [[]])
  for (const id of Object.keys(M.MAPS).filter((k) => M.MAPS[k].voids)) {
    const m = M.build(id), F = m.fans || [], fanOn = F.map((f) => X.roofAt(m, ...px(f.at))), all = states(m)
    // the quick look of the game and the full one (every place on the edge, a slow phone too) agree
    let differ = 0; for (const t of all) { const a = new Set(X.ways(m, t).map((w) => `${w.from}>${w.to}`)), b = new Set(X.ways(m, t, true).map((w) => `${w.from}>${w.to}`)); if (a.size !== b.size || [...a].some((v) => !b.has(v))) differ++ }
    ok(!differ, `${id}: the game knows the same flights as the full test (${all.length} positions of the fans)`)
    // from where he comes in, over every turn of every fan: every roof, and from every roof every other one again
    const start = m.exits.map((e) => X.roofAt(m, ...M.exitSpot(m, e))), t0 = F.map((f) => f.n || 0), key = (r, t) => `${r}:${t}`, next = (r, t) => [...X.ways(m, t, true).filter((w) => w.from === r).map((w) => [w.to, t]), ...F.flatMap((f, i) => (fanOn[i] === r && f.lanes.length > 1 ? [[r, t.map((v, j) => (j === i ? (v + 1) % f.lanes.length : v))]] : []))]
    const seen = new Map(start.map((r) => [key(r, t0), [r, t0]])), back = new Map(), q = [...seen.values()]; while (q.length) { const [r, t] = q.shift(); for (const n of next(r, t)) { const k = key(...n); back.set(k, [...(back.get(k) || []), key(r, t)]); if (!seen.has(k)) { seen.set(k, n); q.push(n) } } }
    const roofs = new Set([...seen.values()].map((v) => v[0])), stuck = []; for (const r of roofs) { const good = new Set([...seen.keys()].filter((k) => +k.split(':')[0] === r)), w = [...good]; while (w.length) for (const k of back.get(w.pop()) || []) if (!good.has(k)) { good.add(k); w.push(k) } if (good.size < seen.size) stuck.push(r) }
    ok(!stuck.length, `${id}: no roof without a way on, whatever way the fans stand (${seen.size} positions)`)
    // everything stands on a roof he can get to, and can be walked to there
    const things = [...m.nodes.map((n) => [n[0], n[1], n[2]]), ...(m.chests || []), ...(M.PEOPLE_AT[id] || []).map((p) => ['person', ...p]), ...F.map((f, i) => [`fan${i}`, ...f.at]), ...(m.wild || []).map((w) => [w[0], w[1], w[2]]), ...m.exits.map((e) => { const [x, y] = M.exitSpot(m, e); return [e.to, x / 32, y / 32] }), ...Object.values(W.SIDE).flatMap((S) => (S.spots || []).filter((v) => v[0] === id).map((v) => ['spot', v[1], v[2]])), ...Object.values(M.TRAILS).filter((v) => v[0] === id).flatMap((v) => v[1].map((z) => ['trail', ...z])), ...Object.values(W.BOSS).filter((b) => b.map === id).map((b) => ['boss', b.x, b.y])]
    const solids = [...F.map((f) => ({ x: f.at[0], y: f.at[1] - 0.14 + 0.14, w: (30 + 14) / 32, h: 18 / 32 }))], lost = things.filter(([k, x, y]) => { const r = X.roofAt(m, x * 32, y * 32 + 12); if (!r || !roofs.has(r)) return true; const w = [...seen.values()].flatMap(([a, t]) => X.ways(m, t).filter((v) => v.from === a && v.to === r)), from = start.includes(r) ? M.exitSpot(m, m.exits[start.indexOf(r)]) : w[0]?.aim.at(-1); if (!from) return true; const p = M.findPath(m, from, [x * 32, y * 32 + 12], k.startsWith('fan') ? [] : solids, 9000); if (!p) return true; const [a, b] = p.at(-1) || from; return Math.hypot(a - x * 32, b - y * 32 - 6) > 46 })
    // wherever the wind sets him down, he can walk on from there: to the middle of things on that roof
    const shut = []; for (const t of all) for (const w of X.ways(m, t)) for (const dt of [1 / 60, 0.05]) { const f = X.fly(m, X.lanesOf(m, t), ...w.at, ...w.d, w.aim, dt, solids), r = things.filter(([k, x, y]) => !/^(fan|person)/.test(k) && X.roofAt(m, x * 32, y * 32 + 12) === w.to); for (const [k, x, y] of r) { const p = f?.end === 'land' && M.findPath(m, [f.x, f.y], [x * 32, y * 32 + 12], solids, 9000), q = p && (p.at(-1) || [f.x, f.y]); if (!q || Math.hypot(q[0] - x * 32, q[1] - y * 32 - 6) > 46) { shut.push([k, w.from, w.to, f && [Math.round(f.x), Math.round(f.y)]]); break } } }
    ok(!shut.length, `${id}: from every landing the whole roof can be walked ${JSON.stringify(shut.slice(0, 4))}`)
    ok(!lost.length, `${id}: everything can be reached ${JSON.stringify(lost.slice(0, 5))}`)
    // every way starts at a place he can walk to on that roof
    const cut = []; for (const t of all) for (const w of X.ways(m, t)) if (!M.walkable(m, ...w.at)) cut.push(w.at); ok(!cut.length, `${id}: a flight starts where one can stand`)
  }
  // a gate of the story cannot be walked or flown around: the exit behind it knows its step
  const open = []; for (const id in M.MAPS) for (const g of M.MAPS[id].gates || []) { if (g.step == null) continue; const m = M.build(id), w = { step: g.step, done: {} }, shut = M.shutGates(id, w), far = m.exits.filter((e) => { const [x, y] = M.exitSpot(m, e); return Math.hypot(x - g.x * 32, y - g.y * 32) < 200 }), ins = m.exits.filter((e) => !far.includes(e)); for (const e of far) { const to = M.exitSpot(m, e), got = ins.some((q) => { const from = M.exitSpot(m, q); const gets = (p) => { const r = M.findPath(m, p, to, shut, 20000), z = r && (r.at(-1) || p); return !!z && Math.hypot(z[0] - to[0], z[1] - to[1]) < 24 }; if (!m.voids) return gets(from); const same = X.roofAt(m, ...to); return [...Array(1)].some(() => { const land = states(m).flatMap((t) => X.ways(m, t).filter((v) => v.to === same).map((v) => { const f = X.fly(m, X.lanesOf(m, t), ...v.at, ...v.d, v.aim); return [f.x, f.y] })); return [from, ...land].some((p) => X.roofAt(m, ...p) === same && gets(p)) }) }); if (got && e.step !== g.step) open.push(`${id}>${e.to}`) } }
  ok(!open.length, `no way around a gate of the story ${open}`)
  ok(M.exitShut(M.MAPS.lines.exits[1], { step: 37 }) && !M.exitShut(M.MAPS.lines.exits[1], { step: 38 }) && M.exitShut(M.MAPS.tanks.exits[1], { step: 38 }) && !M.exitAt(M.build('lines'), 21 * 32, 20) && M.exitAt(M.build('lines'), 18 * 32, 20)?.to === 'tanks', 'the exits of the roofs are doors, and open with their step')
  { const m = M.build('tanks'); m.primed = false; m.primer = null; let n = 0, worst = 0; m.waysOf = null; for (; n < 1e5; n++) { const t = performance.now(), d = X.prime(m, 0.5); worst = Math.max(worst, performance.now() - t); if (d) break } ok(m.primed && X.prime(m), 'the ways through the air can be worked out bit by bit') }
  const later = { ...structuredClone(g1), w: { ...structuredClone(g1.w), gear: { q: { b: 'w_future', r: 1, u: 0, t: 1 } }, eq: { A: { w: 'q' } } } }; ok(W.wearOf(later, 'A').n === 0 && Object.keys(W.statOf({ b: 'w_future', r: 1, u: 0 })).length === 0 && W.act(g1, { ...structuredClone(g1), coins: 5 }, 'x').w.app === W.READS && W.mergeW({ ...g1, w: { ...g1.w, app: 9 } }, g1).w.app === 9, 'gear from a newer app does no harm, and a save says which app wrote on it')
  // a newer app saved first: this page must not write over it, not at once and not at the next try
  { const src = read('src/lib/dg/load.js'), body = src.slice(src.indexOf('export async function putGame'), src.indexOf('export const pendingGames')).replace('export ', ''); let srv = { rev: 2, data: { game: { n: 'new' } } }, writes = 0
    const rpc = async (k, p) => { if (k === 'dg_save_put') { if (p.p_rev !== srv.rev) return null; writes++; srv = { rev: srv.rev + 1, data: p.p_data }; return srv.rev } }, getSave = async () => structuredClone(srv), put = new Function('rpc', 'getSave', `${body}; return putGame`)(rpc, getSave)
    const base = { data: {}, rev: 1 }; let threw = 0; for (let i = 0; i < 2; i++) await put({ n: 'old' }, base, () => { throw Object.assign(new Error('x'), { newer: true }) }).catch((e) => { threw += e.newer ? 1 : 0 }); const soft = await put({ n: 'old' }, base, () => { throw new Error('bug') }); ok(threw === 2 && !writes && soft.offline && soft.base.rev === 1 && srv.data.game.n === 'new', 'a save of a newer app is never written over, whatever is tried again')
    const good = await put({ n: 'mine' }, base, (a, b) => ({ n: a.n + b.n })); ok(good.ok && srv.data.game.n === 'newmine', 'and an ordinary meeting of two devices still ends in one save') }
  // a tap anywhere in the first cells of a wind next to him takes that wind
  { const miss = []; for (const id of ['eaves', 'lines', 'tanks']) { const m = M.build(id); for (const w of X.ways(m, {})) { const [dx, dy] = w.d; for (const k of [18, 30, 46]) { const p = [w.at[0] + dx * k, w.at[1] + dy * k]; if (!X.isVoid(m, p[0], p[1] + 5)) continue; const b = X.wayBy(m, {}, w.at, p); if (!b || b.from !== w.from) miss.push([id, p]) } } } ok(!miss.length, `a tap into the wind is understood ${JSON.stringify(miss.slice(0, 3))}`) }
  { const u = 1.8e12 + 0, o = D.openDeeds({ ...structuredClone(g1), w: { ...structuredClone(g1.w), step: 41, nodes: {} } }, u + D.SPAN, { tail: u }); ok(o.find((d) => d.k === 'tail').map === D.tailsAt(u).map, 'a deed begun stays on the map where it was begun') }
  // nothing is owed to the clock of the phone: the same flight at 60 and at 20 pictures a second ends on the same roof, never far apart
  const m = M.build('eaves'), L = X.lanesOf(m, {}), a = X.fly(m, L, 9.6 * 32, 15 * 32, 1, 0, null, 1 / 60), b = X.fly(m, L, 9.6 * 32, 15 * 32, 1, 0, null, 0.05); ok(a.end === 'land' && b.end === 'land' && Math.hypot(a.x - b.x, a.y - b.y) < 12 && Math.abs(a.t - b.t) < 0.12, 'a slow phone flies the same way')
  const c = X.fly(m, L, 9.6 * 32, 15 * 32, 1, 0, [[12 * 32, 0]]); ok(c.end === 'fall' && c.s.from[0] === 9.6 * 32, 'out of the wind he sinks, and the place he left is known')
  ok(!X.takeOff(m, L, 9.6 * 32, 20 * 32, 1, 0) && X.atEdge(m, 9.6 * 32, 20 * 32, 1, 0) && !X.takeOff(m, L, 14.4 * 32, 14 * 32, -1, 0), 'no wind, no step; not against the wind either')
  const ln = M.build('lines'), h = X.fanHint(ln, {}, [18 * 32, 23 * 32], [18 * 32, 2 * 32]); ok(h && (h.fan === 0 || h.way), 'the hint names the next fan or the next edge')
  // the tail of a kite: five pieces, each in a wind that some position of the fans blows, and he can fly through it
  let bad = []; for (let i = 0; i < 60; i++) { const T = D.tailsAt(1.8e12 + i * D.SPAN), k = M.build(T.map), F = k.fans || [], hit = new Set(); if (T.pts.length !== D.TAILS) { bad.push(i); continue }
    for (const t of states(k)) { if (hit.size === D.TAILS) break; const S = X.lanesOf(k, t); T.pts.forEach((p, j) => { if (hit.has(j) || !D.tailUp(k, t, p)) return; const l = S.findIndex((z) => p[0] >= z.r[0] && p[0] < z.r[0] + z.r[2] && p[1] >= z.r[1] && p[1] < z.r[1] + z.r[3]), to = [p[0] * 32, p[1] * 32 + 4]; for (const w of X.ways(k, t)) { const s = X.begin(X.takeOff(k, S, ...w.at, ...w.d)); for (let n = 0; n < 500; n++) { const lane = S[s.lane], e = lane.d[0] ? [0, Math.max(-1, Math.min(1, (to[1] - s.y) / 14))] : [Math.max(-1, Math.min(1, (to[0] - s.x) / 14)), 0], r = X.glide(k, S, s, s.lane === l || w.aim.length === 1 ? e : X.follow(s, w.aim, S), 1 / 60); if (Math.hypot(s.x - to[0], s.y - to[1]) < 30) { hit.add(j); return } if (r) break } } }) }
    if (hit.size < D.TAILS) bad.push(`${i}:${T.map}:${T.pts.filter((_, j) => !hit.has(j))}`) }
  ok(!bad.length, `60 times the tail of a kite: every piece can be caught ${bad.slice(0, 3)}`)
  const g = { ...structuredClone(g1), w: { ...structuredClone(g1.w), step: 35, nodes: {} } }, d = D.deedDone(g, 'tail', () => 0.9, 1.8e12); ok(d && d.got.m_ribbon === 2 && !D.deedReady(d.g, 'tail', 1.8e12 + 60e3) && !D.deedReady({ ...g, w: { ...g.w, step: 34 } }, 'tail', 1.8e12), 'the tail pays once in four hours, and only when the fans can be turned')
  const e = { ...g, w: { ...g.w, lots: { post: 1 }, mail: 0 } }, o = W.openMail(e, 1.8e12); ok(o && !W.openMail(o.g, 1.8e12 + 1000) && W.openMail(o.g, 1.8e12 + 86400e3) && Object.keys(o.got).length === 2, 'one letter a day')
  ok(!W.canGlide({ w: { step: 32 } }) && W.canGlide({ w: { step: 33 } }) && !W.fansTurn({ w: { step: 34 } }) && W.fansTurn({ w: { step: 35 } }) && W.partOf({ w: { step: 32 } }) === 4 && W.partOf({ w: { step: 99 } }) === 4, 'the kite with the first talk, the hand wheels after the oil')
  // before the hand wheels turn he gets from the ladder to the people on the big roof and back
  const ea = M.build('eaves'), A = M.exitSpot(ea, ea.exits[0]), B = M.exitSpot(ea, ea.exits[1]); ok(X.trip(ea, {}, A, B)?.length === 3 && X.trip(ea, {}, B, A)?.length === 3, 'the way there and back without turning a fan')
  const r = W.SIDE.skyrace; let secs = 0, at = [16.4 * 32, 3 * 32 + 10]; for (const z of r.spots) { const to = [z[1] * 32, z[2] * 32 + 6], T = X.trip(ea, {}, at, to); let p = at; for (const w of T || []) { const path = M.findPath(ea, p, w.at, [], 9000) || []; let c = p; for (const v of path) { secs += Math.hypot(v[0] - c[0], v[1] - c[1]) / 150; c = v } secs += w.s + 0.4; p = w.aim.at(-1) } let c = p; for (const v of M.findPath(ea, p, to, [], 9000) || []) { secs += Math.hypot(v[0] - c[0], v[1] - c[1]) / 150; c = v } if (!T) secs = 999; at = to } ok(secs < r.secs * 0.85, `the race over the roofs can be won (${secs.toFixed(0)} of ${r.secs} s)`)
}
/* ---------- what each land asks (29 Dec 2026) ---------- */
{ const D = await import('../src/lib/dg/deeds.js'), t0 = 1.8e12, gg = { ...structuredClone(g1), w: { ...structuredClone(g1.w), step: 32, nodes: {} } }
  let bad = [], near = 0; for (const id of ['edge', 'stream', 'fork', 'deep']) for (let i = 0; i < 80; i++) { const now = t0 + i * D.SPAN, p = D.huntPlan(id, now); if (!p) { bad.push(`${id}:${i}`); continue } const m = M.build(id); for (const [x, y] of [...p.pts, p.off[1], p.off[2]]) if (!M.walkable(m, x * 32, y * 32)) bad.push(`${id}:${i} stands in something`); for (const k of [1, 2]) { const a = p.pts[k - 1], w = (b) => Math.atan2(b[1] - a[1], b[0] - a[0]), d = w(p.pts[k]) - w(p.off[k]); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.2) near++ } }
  ok(!bad.length && !near, `320 hunts: every sign can be reached, the false one lies well off the way the prints point ${bad.slice(0, 3)}`)
  const from = (m, k) => { const e = m.exits.find((q) => q.to === k); return M.exitSpot(m, e) }, reach = (m, a, b) => !!M.findPath(m, a, [b[0] * 32, b[1] * 32], [], 6000), lo = M.build('flats', 0), hi = M.build('flats', 1), isle = [15.6, 13.4 + 0.5]
  ok(reach(lo, from(lo, 'port'), isle) && !reach(hi, from(hi, 'port'), isle) && !!M.findPath(hi, [15 * 32, 13 * 32], [22.6 * 32, 12.4 * 32], [], 6000) && !M.findPath(lo, [15 * 32, 13 * 32], [22.6 * 32, 12.4 * 32], [], 6000), 'the crate in the middle of the flats: over the sand at low water, over the rafts at high water')
  ok(reach(hi, from(hi, 'port'), [14.4, 19.2]) && (() => { const d = M.build('dune', 0); return reach(d, from(d, 'port'), [6.4, 18.4]) && !reach(M.build('dune', 1), from(M.build('dune', 1), 'port'), [6.4, 18.4]) })(), 'the other two need the water too')
  const lamps = []; for (let a = 0; a < D.LANTERNS.length; a++) for (let b = 0; b < D.LANTERNS.length; b++) if (a !== b) lamps.push(D.torchLasts([a, b])); ok(lamps.every((n) => n >= 3 && n <= 9), `every pair of lanterns can be lit with one torch and two slides to spare (${Math.min(...lamps)} to ${Math.max(...lamps)})`)
  const c = D.deedDone(gg, 'crate', () => 0.2, t0), f = D.deedDone(gg, 'fire', () => 0.9, t0); ok(c && c.got.gear && !D.deedDone(c.g, 'crate', () => 0.2, t0 + 60e3) && D.deedDone(c.g, 'crate', () => 0.2, t0 + D.SPAN) && f && !f.got.gear && f.g.bag.m_shard > (gg.bag.m_shard || 0), 'one crate and one fire in four hours, nothing piles up')
  const w = structuredClone(gg), d1 = D.denMore(w, 'F2', () => 0.1, t0); ok(d1.gear && w.w.gear[d1.gear] && !D.deedReady(w, 'hunt', t0 + 1000) && D.deedReady(w, 'hunt', t0 + D.SPAN), 'the den: more on it, once')
  const e1 = D.dig(gg, 'edge', () => 0.3, t0), e2 = D.dig(gg, 'lake', () => 0.3, t0); ok(e1 && !D.dig(e1.g, 'edge', () => 0.3, t0 + 1000) && Object.keys(e1.got).every((k) => W.THINGS[k] || k === 'coins') && Object.keys(e2.got).some((k) => ['m_coal', 'm_frost', 'm_wool'].includes(k)), 'the partner digs up what lies in that land, now and then')
  const k = D.deedKey('crate', t0), A = W.act(gg, c.g, 'a', k, t0), B = W.act(gg, D.deedDone(gg, 'crate', () => 0.9, t0).g, 'b', k, t0 + 5000), J = W.mergeW(A, B); ok(J.coins === gg.coins + 10 && Object.keys(J.w.gear).length <= Object.keys(gg.w.gear).length + 1, 'the same crate opened on two devices pays once')
  const src = read('src/lib/dg/deeds.js'); ok(!/rpg|farm\.js|store/.test(src) && !D.openDeeds({ ...gg, w: { ...gg.w, step: 3 } }, t0).length && D.openDeeds(gg, t0).length === 3, 'nothing of it leaves the Gate, nothing shows before its land is open')
  const late = t0 + D.SPAN + 60e3, tq = D.since({ t: t0 + D.SPAN - 60e3 }, late), old = D.deedDone(gg, 'crate', () => 0.9, tq); ok(tq === t0 + D.SPAN - 60e3 && old && D.deedReady(old.g, 'crate', late) && D.deedKey('crate', tq) !== D.deedKey('crate', late) && D.since({ t: t0 }, t0 + 2 * D.SPAN) === t0 + 2 * D.SPAN, 'a crate picked up before the hour changes is that crate; the next one still waits')
  const tr = { ...gg, w: { ...gg.w, step: 23, done: { t4_0: 1, t4_1: 1 } } }, tn = W.trailOn(tr, 't4', 2, true), stuck = { ...gg, w: { ...gg.w, step: 23, done: { t4_0: 1, t4_1: 1, t4_2: 1 } } }; ok(tn.w.step === 24 && tn.w.done.t4_2 && W.trailOn(tr, 't4', 1, false).w.step === 23 && W.mend(stuck, M.TRAILS).w.step === 24 && !W.mend(tr, M.TRAILS), 'the last fire and the next step are one; a save that stopped between them goes on')
  const pay = { ...gg, w: { ...gg.w, step: 4 }, bag: { m_chip: 3, m_vine: 2 } }, br = W.payOn(pay, W.STEPS[4].need, 4); ok(br.w.step === 5 && br.bag.m_chip === 0 && !W.payOn(br, W.STEPS[4].need, 4), 'a bridge is paid and open in one')
  const wn = W.storyWin({ ...gg, w: { ...gg.w, step: 11, res: {} } }, 'BX', t0); ok(wn.w.step === 12 && wn.w.res.R9 && Object.keys(W.AFTER).every((k) => W.FOES[k] || Object.values(M.MAPS).some((m) => (m.gates || []).some((q) => q.id === k))) && D.expired({ t: t0 }, t0 + 2 * D.SPAN) && !D.expired({ t: t0 }, t0 + 60e3), 'a story fight writes its step and who moves in with the win; what is carried too long is gone')
  const O = await import('../src/lib/dg/orders.js'), st = (o) => ({ link: 4, team: [['a', 50, 90, 3], ['h', 60, 60, 3]], bench: [['r', 40]], x: { team: [{ cap: 10, cost: 3, used: false, ttl: 0 }] }, ...o }), form = { t: 'T', move: 'form', slot: 0, key: 'z', price: 2, cost: 5, from: 'a' }; ok(O.legal(st(), form) && !O.legal(st({ team: [['a', 0, 90, 3], ['h', 60, 60, 3]] }), form) && O.isVoid(st({ team: [['r', 40, 40, 3]] }), form) && !O.legal(st({ link: 1 }), form) && !O.isVoid(st({ link: 1 }), form) && !O.legal(st({ x: { team: [{ cap: 22, cost: 3 }] } }), form), 'a new form waits for the Link, and is forgotten when its fighter falls')
  { const need = { M1: 1, M3: 1, M4: 1, M6: 1, M9: 1, M10: 1 }, seen = {}, asked = {}, hits = {}; for (let n = 0; n < 10; n++) { const pat = CA[n].pattern; for (let sd = 0; sd < 30; sd++) { let last = null; const q = seen[pat] ??= new Set(); try { gB.fight({ team: [{ key: 'k:3' }, { key: 'k:9' }], ids: [CA[n].id], mode: 'story', seed: sd * 17 + 3, trace: true, x: { hp: 3, atk: 0.4 }, observe: (S) => { last = S }, command: (S) => { if (S.who === 'foe') { q.add(O.incoming(last, S)); asked[pat] = (asked[pat] || 0) + 1 } return null } }) } catch { /* a team too dear */ } } }
    const all = Object.keys(asked); ok(all.length === 10 && all.every((p) => seen[p].has('attack')) && Object.keys(need).every((p) => seen[p].has(p)) && seen.M7.has('heavy') && !seen.M7.has('M7') && !seen.M2.has('M2') && !seen.M8.has('M8'), `every pattern asks for the guard, and by the name of the blow that comes (${all.map((p) => `${p}:${[...seen[p]].join('/')}`).join(' ')})`) }
  ok(!O.legal(st({ bench: [['q', 40]] }), { move: 'swap', reserve: 0, who: 'r' }) && O.isVoid(st({ bench: [] }), { move: 'swap', reserve: 0, who: 'r' }) && Object.keys(O.bare(form)).join() === 'move,slot,key', 'a reserve is called by name, and the engine hears only what it knows')
  const F = read('src/components/dg/Fight.jsx'); ok(/paysFor/.test(F) && (F.match(/pays\(/g) || []).length >= 5 && /catch \(e\) \{ \/\/ the engine refused/.test(F) && !/fx\.(ring|impact|glow)\(/.test(F), 'an order without energy never reaches the engine; no rings in a fight') }
const words = read('src/lib/dg/world.js') + read('src/components/dg/GameTab.jsx') + read('src/components/dg/Panels.jsx')
ok(!/finance|FIAT\b(?!, no)/.test(read('src/components/dg/GameTab.jsx')) && !/rpg\./.test(words), 'the world touches nothing of the main game')
console.log(`${n - fails}/${n} Digital Gate checks passed`)
process.exit(fails ? 1 : 0)
