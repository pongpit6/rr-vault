// Game navigation V2: every old route and saved sub-tab still lands on a real screen (src/lib/gameRoutes.js).
// Run: node tests/check-routes.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const R = await s.ssrLoadModule('/src/lib/gameRoutes.js')
  const real = (r) => R.GAME_TABS.includes(r.tab) && R.GAME_SUBS[r.tab].some(([k]) => k === r.sub)
  ok(R.GAME_TABS.length === 7 && R.GAME_TABS[0] === 'status', '7 tabs, ภาพรวม first')
  ok(Object.values(R.GAME_SUBS).reduce((t, x) => t + x.length, 0) === 32, 'sub-tab count')
  ok(R.TAB_LABEL.status === 'ภาพรวม', 'status label')
  const cases = [
    [[undefined, {}], { tab: 'status', sub: 'today' }],
    [['town', {}], { tab: 'town', sub: 'over' }],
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
    [['town', { town: 'in' }], { tab: 'town', sub: 'buildings' }],
    [['whatever', {}], { tab: 'status', sub: 'today' }],
  ]
  for (const [[t, subs], want] of cases) { const r = R.resolveGameRoute(t, subs); ok(r.tab === want.tab && r.sub === want.sub, `${t}/${JSON.stringify(subs)} → ${JSON.stringify(r)}`) }
  for (const t of [...R.GAME_TABS, ...Object.keys(R.OLD_TABS), 'nope']) for (const sub of ['x', ...Object.values(R.GAME_SUBS).flat().map(([k]) => k)]) ok(real(R.resolveGameRoute(t, { [t]: sub })), `${t}/${sub} not a real screen`)
  const p = R.routePatch('party', 'shadows', { adv: 'camp' })
  ok(p.rpgTab === 'party' && p.rpgSub.party === 'shadows' && p.rpgSub.adv === 'camp', 'routePatch keeps other tabs and sets both')
  ok(R.routePatch('quests', 'boss').rpgSub.quests === 'story', 'routePatch maps old sub')
} finally { await s.close() }
console.log(`${n - fails}/${n} route checks passed`)
process.exit(fails ? 1 : 0)
