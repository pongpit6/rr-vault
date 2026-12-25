// ลงทุน: the four-year spiral's maths, the value-over-time series, movers, the network numbers and the page wiring.
// Run: node tests/check-invest.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const near = (a, b, e) => Math.abs(a - b) <= e
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
try {
  const S = await s.ssrLoadModule('/src/lib/btcSpiral.js'), P = await s.ssrLoadModule('/src/lib/powerlaw.js'), H = await s.ssrLoadModule('/src/lib/portfolioHistory.js'), N = await s.ssrLoadModule('/src/lib/btcNetwork.js')
  const raw = JSON.parse(src('lib/btcHistory.json'))
  const day = (iso) => (Date.parse(`${iso}T00:00:00Z`) - P.GENESIS) / 864e5
  // turns: one turn = four calendar years from 2009, clockwise from the top
  for (const [iso, t] of [['2009-01-01', 0], ['2013-01-01', 1], ['2017-01-01', 2], ['2021-01-01', 3], ['2025-01-01', 4], ['2026-01-01', 4.25], ['2027-01-01', 4.5]]) ok(near(S.turnAt(day(iso)), t, 1e-9), `turn of ${iso}`)
  for (let d = 200; d < 6600; d += 37) ok(near(S.dayOfTurn(S.turnAt(d)), d, 1e-6), `turn ↔ day at ${d}`)
  ok(S.PHASES.length === 16 && new Set(S.PHASES).size === 16, '16 different phases')
  ok(S.phaseOf(S.turnAt(day('2026-12-22'))) === 'ยอมแพ้' && S.phaseOf(S.turnAt(day('2025-02-01'))) === 'ศรัทธา' && S.phaseOf(S.turnAt(day('2027-02-01'))) === 'หดหู่' && S.phaseOf(S.turnAt(day('2028-12-31'))) === 'มองบวก', 'phases follow the calendar')
  ok(S.cycleName(4) === '2025–28' && S.cycleName(0) === '2009–12', 'cycle names')
  // the history file: either [[day, price]] or {start, prices}; go through the app's own loader shape
  const hist = Array.isArray(raw[0]) ? raw : await (async () => { globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.fetch = () => Promise.reject(new Error('offline')); return P.loadHistory() })()
  ok(hist.length > 4000 && hist.every((r, i) => !i || r[0] > hist[i - 1][0]), 'history is in day order')
  const rows = S.spiralOf(hist)
  ok(rows.length === rows[rows.length - 1].d - rows[0].d + 1, 'every day filled in'); ok(rows.every((r) => r.p > 0 && r.cost > 0 && Number.isFinite(r.z)), 'no holes in the estimate')
  const live = S.spiralOf(hist, 12345, rows[rows.length - 1].d + 3.4); ok(live[live.length - 1].p === 12345 && live[live.length - 1].d === rows[rows.length - 1].d + 3, 'today uses the live price'); ok(live[live.length - 2].p === rows[rows.length - 1].p, 'days without a close keep the last one')
  ok(S.spiralOf([]).length === 0 && S.spiralOf(null).length === 0, 'no history → nothing')
  // (the file in the repo ends in June 2022; the app adds the rest from Binance)
  // the known highs and lows of the finished cycles, and no low for a window that is still open
  const tp = S.turningPoints(rows), iso = (r) => new Date(P.GENESIS + r.d * 864e5).toISOString().slice(0, 7)
  const got = tp.map((r) => `${r.kind} ${iso(r)}`); for (const w of ['top 2013-1', 'low 2015-01', 'top 2017-12', 'low 2018-12', 'top 2021-11']) ok(got.some((g) => g.startsWith(w)), `turning point ${w} (got ${got.join(', ')})`)
  const lastDay = rows[rows.length - 1].d; ok(tp.every((r) => r.d < lastDay), 'today is never called a turning point'); { const cut = rows.filter((r) => r.d <= day('2026-12-22')); ok(!S.turningPoints(cut).some((r) => r.kind === 'low' && r.d > day('2025-06-01')), 'no bottom is announced before its window closes') }
  // the same moment of earlier cycles
  const sm = S.sameMoment(rows); ok(sm[0].now && sm.filter((r) => r.now).length === 1, 'today first'); ok(sm.slice(1).every((r) => near(r.d % 1, 0, 1e-9) && S.phaseOf(S.turnAt(r.d)) === S.phaseOf(S.turnAt(sm[0].d))), 'same phase in each cycle'); ok(sm[0].after === null && sm.slice(1).every((r) => r.after == null || Number.isFinite(r.after)), 'one year later only when it has happened')
  // drawing: tapping the point of a day finds that day again, also when only one cycle is shown
  const hi = S.outerPrice(rows); ok(rows.every((r) => { const x = S.radiusOf(r.p, hi); return x > 0 && x <= 1 }), 'every price fits in the circle')
  for (let i = 400; i < rows.length; i += 211) { const r = rows[i], k = Math.floor(r.t), g = S.pickAt(rows, r.t % 1, S.radiusOf(r.p, hi), hi, k); ok(g && Math.abs(g.d - r.d) <= 1, `tap finds day ${r.d}`) }
  ok(S.pickAt(rows, 0.5, 5, hi) === null, 'a tap far away finds nothing'); ok(S.gapColor(-9) === 'rgb(190,18,60)' && S.gapColor(9) === 'rgb(22,163,74)' && S.gapColor(0) === 'rgb(250,204,21)', 'colour scale')

  // value over time: topping up is not profit
  const tr = (date, side, amount) => ({ kind: 'trade', date, side, amount })
  const q = H.portfolioSeries([{ date: '2026-01-02', portfolio: 0 }, { date: '2026-01-05', portfolio: 110 }, { date: '2026-01-09', portfolio: 400 }, { date: '2026-01-20', portfolio: 999 }], [tr('2026-01-09', 'buy', 300), tr('2026-01-04', 'buy', 100), tr('2026-01-15', 'sell', 50), { kind: 'expense', date: '2026-01-06', amount: 70 }], '2026-01-20', 360)
  ok(JSON.stringify(q) === JSON.stringify([{ date: '2026-01-05', value: 110, put: 100 }, { date: '2026-01-09', value: 400, put: 400 }, { date: '2026-01-20', value: 360, put: 350 }]), `series ${JSON.stringify(q)}`)
  ok(H.portfolioSeries([], [], '2026-01-01', 0).length === 0, 'nothing owned → no chart')
  const A = await s.ssrLoadModule('/src/lib/portfolio.js')
  { const assets = [{ id: 'a', type: 'stock', source: 'manual', manualPrice: 12, currency: 'THB' }], t = [{ id: 1, kind: 'trade', side: 'buy', assetId: 'a', qty: 10, price: 10, fx: 1, amount: 100, date: '2026-01-01' }, { id: 2, kind: 'trade', side: 'sell', assetId: 'a', qty: 4, price: 15, fx: 1, amount: 60, date: '2026-02-01' }]
    const pf = A.computePortfolio(assets, t, {}), last = H.portfolioSeries([], t, '2026-03-01', pf.value).at(-1); ok(near(last.value - last.put, pf.pnl + pf.realized, 0.01), 'value − money in = open profit + profit already taken') }
  const mv = H.moversOf([{ asset: { type: 'stock' }, value: 110, changePct: 10 }, { asset: { type: 'stock' }, value: 900, changePct: -10 }, { asset: { type: 'derivative' }, value: 100, changePct: 50 }, { asset: { type: 'gold' }, value: 5, changePct: null }])
  ok(mv.length === 2 && mv[0].baht === -100 && mv[1].baht === 10, 'movers in baht, biggest first, no margin contracts')

  // network numbers: a server that never answers cannot freeze the page, and old numbers say so
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } }
  globalThis.fetch = (url, o) => url.includes('blockchain.info') ? Promise.resolve({ ok: true, text: async () => '929000' }) : new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('aborted'))))
  const t0 = Date.now(), net = await N.fetchNetwork(); ok(net.height === 929000 && net.nextHalvingAt > Date.now() && Date.now() - t0 < 9000, 'mempool.space hangs → the backup answers after 6 s'); ok(net.avgMin === 10, 'ten minutes a block when the speed is unknown')
  globalThis.fetch = () => Promise.resolve({ ok: true, text: async () => '<html>' }); ok(await N.fetchNetwork().then(() => false, () => true), 'a page that is not a number is refused')
  ok(N.staleSince({ at: Date.now() - 3 * 864e5 }) && N.staleSince({ at: Date.now() - 3600e3 }) === null && N.staleSince(null) === null, 'data older than a day shows its date')

  // wiring
  const app = src('App.jsx'), inv = src('screens/Invest.jsx'), btc = src('screens/Bitcoin.jsx'), sp = src('components/BtcSpiral.jsx'), home = src('screens/Home.jsx')
  ok(/ALL_TABS\.includes\(h\) \|\| ALIAS\[h\]\) go\(h\)/.test(app) && /go\(NAV\[Number\(e\.code\.slice\(-1\)\) - 1\]\.id\)/.test(app), 'links and number keys clear the last sub page')
  ok(/bitcoin: \['portfolio', 'btc'\]/.test(app) && /value: 'btc', label: 'Bitcoin'/.test(inv), 'Bitcoin has its own tab and link')
  for (const f of ['Money', 'Habits', 'Settings', 'Invest', 'VaultRpg', 'Fortune']) ok(new RegExp(`const ${f} = lazyPage\\(`).test(app) && !new RegExp(`import ${f} from`).test(app), `${f} is fetched on its own`)
  for (const f of ['screens/Home.jsx', 'components/HabitKit.jsx', 'components/DcaCard.jsx', 'components/DebtDue.jsx']) ok(!/from '[^']*(TownTab|FarmKit|GameGuide|VaultRpg|VocabKit)'/.test(src(f)), `${f} does not pull the game into the first load`)
  for (const v of ['spiral', 'power', 'cycle', 'fng']) ok(btc.includes(`view === '${v}'`), `chart ${v}`)
  ok(/now - hist\[hist\.length - 1\]\[0\] > 30/.test(sp), 'years that failed to load are not drawn as a flat line')
  ok(/ประมาณ/.test(sp) && /Rational Root/.test(sp) && /ไม่ใช่คำทำนาย/.test(sp), 'the spiral says it is an estimate, whose idea it is, and that it is no forecast')
  ok(home.indexOf('{!wide && todoCard}') > 0 && home.indexOf('{!wide && todoCard}') < home.indexOf('data-testid="import-slips"'), 'on phones the to-do card comes right after the balance')
  for (const [f, re] of [['lib/chronicle.js', /ออมและลงทุน|ออม\/ลงทุน/], ['components/HeroKit.jsx', /ออม \+ ลงทุน/], ['components/MonthKit.jsx', /ออม\/ลงทุน/], ['lib/hero.js', /ออม \+ ลงทุน/], ['screens/VaultRpg.jsx', /ออม\+ลงทุน/]]) ok(!re.test(src(f)) && src(f).includes('ออม ลงทุน และกันเงินจ่ายหนี้'), `${f} names the debt reserve in the saving rate`)
} finally { await s.close() }
console.log(`invest: ${n - fails}/${n}`); process.exit(fails ? 1 : 0)
