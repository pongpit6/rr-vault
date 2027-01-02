// Game save merge: two devices changing the game must keep both sets of changes. Fixtures only, never production data.
// Run: node tests/check-merge.mjs
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
const fx = (f) => fileURLToPath(new URL(`./fixtures/${f}`, import.meta.url))
const mocks = { name: 'mocks', enforce: 'pre', resolveId(id) { if (id === 'idb-keyval') return fx('fake-idb.js'); if (id.endsWith('/lib/supabase') || id === './lib/supabase') return fx('fake-supabase.js') } }
globalThis.window ||= { addEventListener() {} }
globalThis.document ||= { addEventListener() {} }
if (!globalThis.navigator) globalThis.navigator = { onLine: true }
else Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true })
const servers = []
const device = async () => { const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', appType: 'custom', plugins: [mocks], resolve: { alias: { 'idb-keyval': fx('fake-idb.js') } }, ssr: { noExternal: ['idb-keyval'] }, optimizeDeps: { noDiscovery: true } }); servers.push(s); return s }
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
const clone = (x) => structuredClone(x)
try {
  const A = await device(), B = await device()
  const G = await A.ssrLoadModule('/src/lib/gameMerge.js')
  const m3 = (base, l, r, lr = 1, rr = 2) => G.mergeGame3(base, { data: l, rev: lr }, { data: r, rev: rr }).data
  const base = { fiat: 0, gold: 0, town: { hall: 1 }, farm: { bag: { wood: 10, ore: 2 }, potions: 3, dex: { slime: 5 }, kills: 40, eq: { shards: 4 }, camp: { sup: 2 } }, owned: { hat: true }, title: 'a', log: [1] }

  // 1) the GPT example: farm on one device, town hall on the other
  { const l = clone(base); l.farm.bag.wood = 20; l.farm.kills = 45; const r = clone(base); r.town.hall = 2; r.farm.bag.wood = 10
    const m = m3(base, l, r); ok(m.farm.bag.wood === 20 && m.town.hall === 2 && m.farm.kills === 45, `farm + town hall kept (${JSON.stringify([m.farm.bag.wood, m.town.hall, m.farm.kills])})`) }
  // 2) spend FIAT on A, earn FIAT on B → both count; GOLD adjustments may be negative
  { const l = clone(base); l.fiat = -300; const r = clone(base); r.fiat = 120; r.gold = -2
    const m = m3(base, l, r); ok(m.fiat === -180 && m.gold === -2, `FIAT spend + earn both count (${m.fiat}, ${m.gold})`) }
  // 3) stock: used wood on A while B hunted more → both counted; both hunted the same idle hours → no double loot
  { const l = clone(base); l.farm.bag.wood = 4; const r = clone(base); r.farm.bag.wood = 15
    ok(m3(base, l, r).farm.bag.wood === 9, `spent here + looted there (${m3(base, l, r).farm.bag.wood})`)
    const l2 = clone(base); l2.farm.bag.wood = 16; const r2 = clone(base); r2.farm.bag.wood = 15
    ok(m3(base, l2, r2).farm.bag.wood === 16, `same idle hours replayed twice are not doubled (${m3(base, l2, r2).farm.bag.wood})`)
    const l3 = clone(base); l3.farm.potions = 0; const r3 = clone(base); r3.farm.potions = 1
    ok(m3(base, l3, r3).farm.potions === 0, 'stock never goes below 0 and is not double-used') }
  // 4) progress counters: the larger wins, new keys from either side are kept
  { const l = clone(base); l.farm.dex.slime = 9; l.farm.dex.bat = 1; const r = clone(base); r.farm.dex.slime = 7; r.farm.dex.wolf = 3
    const m = m3(base, l, r); ok(m.farm.dex.slime === 9 && m.farm.dex.bat === 1 && m.farm.dex.wolf === 3, `dex merged ${JSON.stringify(m.farm.dex)}`) }
  // 5) owned flags: union; deletion kept only when the other side did not touch it
  { const l = clone(base); l.owned.cape = true; const r = clone(base); r.owned.boots = true; delete r.title
    const m = m3(base, l, r); ok(m.owned.hat && m.owned.cape && m.owned.boots, 'owned items from both devices'); ok(!('title' in m), 'a key removed on one side and untouched on the other stays removed') }
  // 6) scalars / arrays changed on both sides → newer rev
  { const l = clone(base); l.title = 'L'; l.log = [1, 2]; const r = clone(base); r.title = 'R'; r.log = [1, 3]
    ok(m3(base, l, r, 5, 9).title === 'R' && m3(base, l, r, 9, 5).log.join() === '1,2', 'choices follow the newer save') }
  // 7) only one side changed → that side, whole
  { const r = clone(base); r.farm.kills = 99; ok(m3(base, clone(base), r).farm.kills === 99 && !G.mergeGame3(base, { data: clone(base), rev: 1 }, { data: r, rev: 2 }).push, 'untouched local takes the server copy without pushing') }

  // ---- full sync with two devices on one fake server ----
  const SA = (await A.ssrLoadModule('/src/store.js')).useStore, SB = (await B.ssrLoadModule('/src/store.js')).useStore
  const session = { user: { id: 'u1' } }
  const play = (S, f) => { const it = S.getState().items.rpg; const d = clone(it.data); f(d); S.setState({ items: { ...S.getState().items, rpg: { ...it, data: d, rev: it.rev + 1 } }, dirty: { ...S.getState().dirty, rpg: true } }) }
  const row = () => globalThis.__fakeVault.rows.get('rpg')
  SA.setState({ session, items: { rpg: { id: 'rpg', kind: 'rpg', data: clone(base), rev: 100, deleted: false } }, dirty: { rpg: true } })
  await SA.getState().syncNow()
  ok(row()?.data.farm.kills === 40, 'first save reaches the server')
  SB.setState({ session, items: {}, dirty: {} })
  await SB.getState().syncNow()
  ok(SB.getState().items.rpg?.data.farm.kills === 40, 'second device downloads the game')
  // both play offline, then sync one after the other
  play(SA, (d) => { d.farm.bag.wood = 25; d.farm.kills = 50; d.fiat = -200 })
  play(SB, (d) => { d.town.hall = 2; d.fiat = 150; d.owned.cape = true })
  await SA.getState().syncNow(); await SB.getState().syncNow(); await SA.getState().syncNow()
  for (const [name, S] of [['server', { getState: () => ({ items: { rpg: row() } }) }], ['A', SA], ['B', SB]]) {
    const d = S.getState().items.rpg.data
    ok(d.farm.bag.wood === 25 && d.town.hall === 2 && d.farm.kills === 50 && d.fiat === -50 && d.owned.cape, `${name} holds both devices' play ${JSON.stringify([d.farm.bag.wood, d.town.hall, d.farm.kills, d.fiat, !!d.owned.cape])}`)
  }
  ok(!SA.getState().dirty.rpg && !SB.getState().dirty.rpg, 'nothing left waiting to upload')
  // the other device saves between this device's pull and push → the rev check refuses the upload, it pulls again and merges
  play(SA, (d) => { d.farm.dex.bat = 4 })
  globalThis.__fakeVault.beforeUpdate = (db, stamp) => { const r = db.rows.get('rpg'); db.rows.set('rpg', stamp({ ...r, rev: Number(r.rev) + 7, data: { ...structuredClone(r.data), gold: 1 } })) }
  await SA.getState().syncNow()
  { const d = row().data; ok(d.farm.dex.bat === 4 && d.gold === 1, `save made in between is merged, not overwritten ${JSON.stringify([d.farm.dex.bat, d.gold])}`) }
  await SB.getState().syncNow()
  ok(SB.getState().items.rpg.data.farm.dex.bat === 4 && SB.getState().items.rpg.data.gold === 1, 'the other device then receives the merged game')
  // a fresh install with an empty game never erases the played save
  const C = await device(); const SC = (await C.ssrLoadModule('/src/store.js')).useStore
  SC.setState({ session, items: { rpg: { id: 'rpg', kind: 'rpg', data: { fiat: 0 }, rev: Date.now() * 2, deleted: false } }, dirty: { rpg: true } })
  await SC.getState().syncNow()
  ok(row().data.farm?.kills === 50 && row().data.town?.hall === 2, 'fresh empty install does not erase the played game')
  // An older app saves the game without either collection. A clean reader must repair the row.
  play(SA, (d) => { d.farm.walk = { keeps: { 'king_slime:crown': 1 }, reads: { spider: { a: 1, b: 1, c: 1 } } } })
  await SA.getState().syncNow(); await SB.getState().syncNow()
  const saved = clone(row()), old = clone(saved)
  old.data.farm.walk = { level: 'full' }; old.data.farm.bag.wood = 2; old.rev++
  old.server_ts = String(++globalThis.__fakeVault.ts).padStart(12, '0')
  globalThis.__fakeVault.rows.set('rpg', old)
  const restored = (d) => d.farm.walk.keeps?.['king_slime:crown'] && Object.keys(d.farm.walk.reads?.spider || {}).length === 3 && d.farm.walk.level === 'full' && d.farm.bag.wood === 2
  ok(!SB.getState().dirty.rpg && restored((await A.ssrLoadModule('/src/store.js')).mergeGame(saved, old).item.data), 'first sync without a base keeps both books')
  await SB.getState().syncNow()
  ok(restored(SB.getState().items.rpg.data) && restored(row().data) && row().rev > old.rev, 'clean pull repairs the server without rolling back other changes')
  const revision = row().rev
  await SA.getState().syncNow(); await SB.getState().syncNow(); await SC.getState().syncNow()
  ok([SA, SB, SC].every((q) => !q.getState().dirty.rpg && restored(q.getState().items.rpg.data)) && row().rev === revision, 'all readers agree and the repair is uploaded once')

  // Closing immediately after victory must start the local write in the event handler.
  const offline = await device(), store = (await offline.ssrLoadModule('/src/store.js')).useStore
  const db = await offline.ssrLoadModule('/tests/fixtures/fake-idb.js'), events = {}
  window.addEventListener = document.addEventListener = (name, fn) => { events[name] = fn }
  await store.getState().init()
  const { win, gather } = await offline.ssrLoadModule('/src/lib/walk/field.js'), { emptyFarm } = await offline.ssrLoadModule('/src/lib/farm.js')
  const ctx = { power: 200, skills: {}, joined: [], hard: 0, traces: {}, mana: 0, fx: {}, today: '2026-12-30' }
  let farm = emptyFarm()
  {
    const { mergeGame } = await offline.ssrLoadModule('/src/store.js')
    const enc = { key: 'm3:boss', id: 'w:m3:boss:0' }, now = Date.parse(ctx.today) + 5 * 3600000
    const a = win(farm, enc, [{ id: 'king_slime' }], ctx, { now, keeps: ['king_slime:crown'] }).farm
    const b = gather(farm, 'f1', 0, now + 1), hunt = { data: { farm: a }, rev: 1 }, plant = { data: { farm: b.farm, title: 'plant' }, rev: 2 }
    const paid = (f) => f.walk.keeps['king_slime:crown'] === 1 && f.walk.rc[enc.id] && f.walk.rc['g:f1:0:0'] &&
      f.bag['t:king_slime'] === 1 && f.bag.herb === b.farm.bag.herb && f.huntXp.total === 10 && f.mxp.knight === a.mxp.knight &&
      !gather(f, 'f1', 0, now + 2) && !win(f, enc, [{ id: 'king_slime' }], ctx, { now })
    for (const [l, r] of [[hunt, plant], [plant, hunt]]) {
      const first = mergeGame(l, r).item
      ok(paid(first.data.farm) && first.data.title === 'plant', 'first sync keeps both rewards and the chosen save')
      ok(paid(mergeGame(first, hunt).item.data.farm) && paid(mergeGame(first, plant).item.data.farm), 'repeated first contact cannot replay either reward')
    }
  }
  for (const [i, event] of ['visibilitychange', 'pagehide'].entries()) {
    const enc = { key: 'm3:boss', id: 'w:m3:boss:' + i }
    farm = win(farm, enc, [{ id: 'king_slime' }], ctx, { now: Date.parse(ctx.today) + (5 + i * 6) * 3600000 }).farm
    store.getState().put('rpg', { id: 'rpg', farm })
    ok(!(await db.get('vault:items'))?.rpg?.data.farm.walk.rc[enc.id], event + ' starts with the latest receipt still pending')
    document.visibilityState = 'hidden'
    events[event]()
    const local = (await db.get('vault:items')).rpg.data.farm
    ok(local.walk.rc[enc.id] && local.huntXp.total === farm.huntXp.total && local.huntXp.total > 0 &&
      local.bag['t:king_slime'] === farm.bag['t:king_slime'] && local.bag['t:king_slime'] > 0 && (await db.get('vault:dirty')).rpg,
    event + ' saves receipt, loot, EXP and pending sync offline before the timer fires')
  }
} finally { for (const s of servers) await s.close() }
console.log(`${n - fails}/${n} game-merge checks passed`)
process.exit(fails ? 1 : 0)
