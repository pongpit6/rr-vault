// V2 "less text" round: chips keep every number, help text stays reachable behind ⓘ. Run: node tests/check-v2-icons.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
globalThis.Image = globalThis.Image || class { set src(v) { this._s = v } }
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
try {
  const I = await sv.ssrLoadModule('/src/components/IconChips.jsx')
  const t = (line) => I.lineChips(line)
  let c = t('🎟️ ตั๋ว +3 (เกินเพดานสัปดาห์ 2)')
  ok(c.length === 2 && c[0].v === '+3' && c[0].tone === 'gain' && c[1].e === '⚠️' && c[1].v === '2' && c[0].tip.includes('ตั๋ว'), 'ticket line → +3 chip and a ⚠ cap chip')
  c = t('🎟️ ตั๋ว +4 · ค้างรับ 1 (เข้าสัปดาห์หน้า)'); ok(c[0].v === '+4' && c[1].v === '1' && c[1].tip.includes('ค้างรับ'), 'held tickets → ⚠ chip')
  c = t('📦 วัสดุ +12'); ok(c.length === 1 && c[0].v === '+12' && c[0].item === 'mat_wood', 'materials')
  c = t('💰 +250 FIAT'); ok(c[0].v === '+250', 'FIAT')
  c = t('🏁 หลักชัย 25% 50%'); ok(c[0].v === '25%', 'milestone %')
  c = t('ยังไม่ถึงหลักชัยถัดไป'); ok(c[0].v === 'ยังไม่ถึงหลักชัยถัดไป' && c[0].tone === 'info', 'a line without a number stays readable')
  c = t({ item: 'mat_wood', v: '+2' }); ok(c[0].item === 'mat_wood', 'item objects pass through')
  ok(I.effectPart('เรื่อง · ผลผลิต FIAT ทุกวัน') === 'ผลผลิต FIAT ทุกวัน' && I.effectPart('แค่ผล') === 'แค่ผล', 'building effect part')
  ok(I.practiceChip('x').e === '🎯', 'practice chip')
  // one card a game: every activity is reached from exactly one place, and says how often and what it gives
  const M = await sv.ssrLoadModule('/src/lib/gameMap.js'), inside = [...M.GAME_CARDS.flatMap((x) => [...(x.modes || []), ...(x.full ? [x.full] : [])]), ...Object.keys(M.PLACE_ACTS)]
  for (const id of ['siege', 'boss', 'trail', 'tourney', 'craft', 'fish', 'board', 'garden', 'merchant', 'shop', 'ring']) ok(inside.filter((x) => x === id).length === 1 && M.ACT_INFO[id].th && M.ACT_INFO[id].when && M.ACT_INFO[id].give, `one place for ${id}`)
  ok(M.GAME_CARDS.length === 10 && new Set(M.GAME_CARDS.map((x) => x.g)).size === 10, 'ten games, ten cards')
  ok(M.openOf('siege').game === 'fort' && M.openOf('siege').mode === 'siege' && M.openOf('garden').act === 'garden' && M.openOf('fort').game === 'fort' && M.openOf('hall') === null && M.openOf('bench').bench === 'items' && M.openOf('zzz') === null, 'links open the right thing')
  // the result sheet keeps the full text behind ⓘ and shows caps as chips
  const S = src('src/components/activity/ActivityShell.jsx')
  ok(S.includes('act-reward-info') && S.includes('lineChips') && S.includes('เกินเพดานสัปดาห์: EXP'), 'result sheet: chips + full text')
  // moved help text is still in the code (behind Help / Info)
  const T = src('src/components/TownTab.jsx')
  for (const k of ['เก็บไว้ได้สูงสุด 7 วัน', 'แปลงเพิ่มเมื่อขยายศาลากลาง', 'ความสุขที่เกิน 100 ไม่หายไปไหน', 'วันนี้ไม่ใช้เงิน', 'ของเปลี่ยนทุกวันจันทร์', 'แตะไอเทมเพื่อดูว่าดรอปจากมอนตัวไหน']) ok((T + src('src/components/town/BuildPage.jsx')).includes(k), `town help kept: ${k}`)
  ok(!/<div className="text-\[1[01]px\] text-slate-[45]00[^"]*">[^<{]{30,}<\/div>/.test(T), 'no long static grey help line left in town')
  for (const f of ['src/components/FarmKit.jsx', 'src/components/HeroKit.jsx', 'src/screens/VaultRpg.jsx']) ok(!/<div className="text-\[1[01]px\] text-slate-[45]00[^"]*">[^<{]{30,}<\/div>/.test(src(f).replace('ดรอปจาก (โอกาสต่อตัว ก่อนโบนัส)', '')), `no long static grey help line in ${f}`)
  const px = await sv.ssrLoadModule('/src/components/px.jsx')
  for (const e of ['⚠', '📅', '🗓', '😊', '👥']) ok(!!px.emoKey(e), `pixel icon for ${e}`)
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 icon checks passed`)
process.exit(fails ? 1 : 0)
