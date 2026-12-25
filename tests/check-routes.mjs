// Game navigation V3 (8 tabs, Dec 2026): every old route and saved sub-tab still lands on a real screen (src/lib/gameRoutes.js).
// Run: node tests/check-routes.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const R = await s.ssrLoadModule('/src/lib/gameRoutes.js')
  const real = (r) => R.GAME_TABS.includes(r.tab) && R.GAME_SUBS[r.tab].some(([k]) => k === r.sub)
  ok(R.GAME_TABS.length === 8 && R.GAME_TABS[0] === 'status', '8 tabs, Today first')
  ok(Object.values(R.GAME_SUBS).reduce((t, x) => t + x.length, 0) === 32, 'sub-tab count')
  ok(R.TAB_LABEL.status === 'Today' && R.TAB_LABEL.bag === 'Bag' && R.TAB_LABEL.play === 'Games', 'labels are English')
  ok(R.GAME_TABS.every((t) => /[ก-๙]/.test(R.TAB_TH[t]) && R.GAME_SUBS[t].every(([k, l]) => /^[A-Za-z ]+$/.test(l) && /[ก-๙]/.test(R.SUB_TH[`${t}.${k}`]))), 'every tab is named in English and explained in Thai')
  const cases = [
    [[undefined, {}], { tab: 'status', sub: 'today' }],
    [['town', {}], { tab: 'market', sub: 'town' }],
    [['town', { town: 'npcs' }], { tab: 'market', sub: 'npcs' }],
    [['market', { market: 'bag' }], { tab: 'bag', sub: 'items' }],
    [['quests', { quests: 'games' }], { tab: 'play', sub: 'all' }],
    [['status', { status: 'identity' }], { tab: 'party', sub: 'identity' }],
    [['status', { status: 'economy' }], { tab: 'market', sub: 'economy' }],
    [['farm', {}], { tab: 'adv', sub: 'hunt' }],
    [['log', {}], { tab: 'adv', sub: 'log' }],
    [['map', {}], { tab: 'adv', sub: 'map' }],
    [['skills', {}], { tab: 'party', sub: 'skills' }],
    [['gear', {}], { tab: 'party', sub: 'gear' }],
    [['shop', {}], { tab: 'market', sub: 'shop' }],
    [['quests', { quests: 'boss' }], { tab: 'quests', sub: 'story' }],
    [['quests', { quests: 'weekly' }], { tab: 'quests', sub: 'weekly' }],
    [['collection', { collection: 'album' }], { tab: 'collection', sub: 'story' }],
    [['party', { party: 'pets' }], { tab: 'party', sub: 'pets' }],
    [['party', { party: 'nonsense' }], { tab: 'party', sub: 'members' }],
    [['town', { town: 'in' }], { tab: 'market', sub: 'buildings' }],
    [['whatever', {}], { tab: 'status', sub: 'today' }],
  ]
  for (const [[t, subs], want] of cases) { const r = R.resolveGameRoute(t, subs); ok(r.tab === want.tab && r.sub === want.sub, `${t}/${JSON.stringify(subs)} → ${JSON.stringify(r)}`) }
  for (const t of [...R.GAME_TABS, ...Object.keys(R.OLD_TABS), 'nope']) for (const sub of ['x', ...Object.values(R.GAME_SUBS).flat().map(([k]) => k)]) ok(real(R.resolveGameRoute(t, { [t]: sub })), `${t}/${sub} not a real screen`)
  const p = R.routePatch('party', 'shadows', { adv: 'camp' })
  ok(p.rpgTab === 'party' && p.rpgSub.party === 'shadows' && p.rpgSub.adv === 'camp', 'routePatch keeps other tabs and sets both')
  ok(R.routePatch('quests', 'boss').rpgSub.quests === 'story', 'routePatch maps old sub')
  const m = R.routePatch('market', null, { market: 'bag' })
  ok(m.rpgTab === 'market' && m.rpgSub.market === 'shop', 'a tab click ignores a stale moved sub')
  const b = R.routePatch('market', 'bag', {})
  ok(b.rpgTab === 'bag' && b.rpgSub.bag === 'items' && !b.rpgSub.market, 'an old market/bag link opens กระเป๋า')
} finally { await s.close() }
console.log(`${n - fails}/${n} route checks passed`)
process.exit(fails ? 1 : 0)
