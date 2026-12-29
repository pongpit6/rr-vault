// Game UI theme ก (owner 18 Dec 2026): the dark game skin stays inside the game, the home hub has its parts, card titles drop the English prefix
import { readFileSync } from 'node:fs'
import { splitTitle } from '../src/lib/thTitle.js'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const hub = readFileSync(new URL('../src/components/GameHub.jsx', import.meta.url), 'utf8')
const rpg = readFileSync(new URL('../src/screens/VaultRpg.jsx', import.meta.url), 'utf8')
// every theme rule is scoped to the game: .lq / body.lq-game / an lq- class
const block = css.slice(css.indexOf('/* ---- Game UI theme ก')).replace(/\/\*[\s\S]*?\*\//g, '')
const sels = [...block.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter((s) => s && !/^(from|to|\d)/.test(s))
for (const s of sels) for (const one of s.replace(/:(is|not)\([^()]*\)/g, '').split(',')) ok(/\.lq|lq-game|^\.lq-|\[data-board\]|^\.juice-reward|^\.lens-|^\.fg|^\.pty|^\.arm|^\.cnb|^\.eq-set|^\.parry-|^\.forge-|^\.haggle|^\.garden-tend|^\.tend-|^\.duel-strike|^\.duel-lead|^\.duel-ring|^\.duel-svg|^\.duel-npc|^\.duel-word|^\.siege-volley|^\.volley-|^\.trail-search|^\.search-|^\.route-|^\.dg-|^\.arc|\.tbl|^\.ui-nav|^\.nm-|^\.chase|^\.photo|^\.svc|^\.cab|^@keyframes cab|^\.rg|^@keyframes rg|^from$|^\.play-tiles|^\.game-read|^\.aq-|^\.fish-(swim|aim|leap|cue|pull|nibble|ring|tremble|side)|^\.swarm-|^\.raid-|^\.rite|^\.feast|^\.talk-|^\.heist|^\.mo-land|^\.mk-land|^\.moment\.mk-|^\.atlas-|^@keyframes atlas|^\.catch-show|^\.cs-fish|^\.grill|^\.gr-|^\.ghand|^@keyframes gh|^@keyframes fish|^\.bk|^\.gh\b|^\.gmh\b|^\.bn-|^\.md\b|^\.hf-|^\.rl\b|^\.t3\b|^@keyframes rl|^@media \((max-width: (480|600)px|hover: hover)|^\.ftn|^\.tb\b|^\.hall-|^\.pix|^\.gh-|^\.duel-(cine|shard|room|face)|^\.du-|^\.pk-|^\.(mo-maiden|calm|mk-level)|^@keyframes mo|^@keyframes (duel|aq|bk)|^@keyframes arc|^@media \((hover|max-height)|^@keyframes dg(Spin|Bob)|^@media \(prefers-reduced-motion|^@media \(max-width: (640|760)px\)/.test(one.trim()) || /^\d+%|^(from|to)$/.test(one.trim()), `scoped: ${one.trim().slice(0, 60)}`)
ok(/className="space-y-4 game-read lq"/.test(rpg), 'game root carries .lq')
ok(/<GameBackdrop \/>/.test(rpg) && /<GameHeader /.test(rpg) && /<TodayHub /.test(rpg), 'backdrop, header and hub mounted')
ok(/classList\.add\('lq-game'\)/.test(hub) && /classList\.remove\('lq-game'\)/.test(hub), 'body class is removed when the game closes (money screens stay light)')
for (const id of ['hub-stage', 'hub-hunt', 'hub-tiles', 'hub-chest', 'status-today', 'hub-next', 'head-fiat', 'head-gold']) ok(hub.includes(`data-testid="${id}"`), `hub part ${id}`)
ok(/motionOn\(\)\.full/.test(hub), 'count-up follows the motion setting')
ok(/prefers-reduced-motion[^}]*lq-embers/.test(css), 'reduced motion stops the theme animations')
ok(splitTitle('ENERGY · พลังกายและมานา')?.join() === 'ENERGY,พลังกายและมานา' && splitTitle('Quick Sell · ขาย')?.[0] === 'Quick Sell' && !splitTitle('ร้านค้า · ของ') && !splitTitle('ทุ่งหญ้า'), 'headings: English in front, Thai behind')

// round 2 (21 Dec 2026): less text per tab, dark sheets, bag/radar, tab deal-in, reward pop-up
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const ui = src('components/ui.jsx'), juice = src('lib/juice.js'), layer = src('components/JuiceLayer.jsx'), guide = src('components/GameGuide.jsx')
ok(/export const GameSkin = createContext\(false\)/.test(ui) && /useContext\(GameSkin\)/.test(ui) && /ui-sheet \$\{game \? 'lq' : ''\}/.test(ui), 'sheets wear the game skin only through the GameSkin context')
ok(/<GameSkin\.Provider value=\{true\}>/.test(rpg), 'the game screen provides GameSkin (money sheets opened elsewhere stay light)')
ok(!/document\.body\.classList\.contains\('lq-game'\)/.test(ui), 'Sheet does not read the body class (an app-level money sheet must not turn dark)')
ok(/useContext\(GameSkin\)/.test(guide), 'the game guide wears the skin too')
ok(/export function rewardPop/.test(juice) && /rewardPop[\s\S]{0,200}motionOn\(\); if \(!m\.on\) return/.test(juice), 'reward pop-up follows the motion setting')
ok(/kind === 'reward'/.test(layer) && /data-testid="reward-pop"/.test(layer), 'the juice layer draws the reward pop-up')
ok(/import\.meta\.env\?\.DEV && typeof window/.test(juice), 'the test hook exists only in dev builds')
for (const [f, re, m] of [
  ['screens/VaultRpg.jsx', /if \(rpg\.claim\(q\)\) rewardPop\(/, 'quest claim'],
  ['components/TownTab.jsx', /rpg\.collect\(\); setRes\(r\); if \(r\) rewardPop\(/, 'town collect'],
  ['components/GameHub.jsx', /if \(r\) rewardPop\(\{ title: r\.rare/, 'hub chest'],
  ['components/FarmKit.jsx', /r = rpg\.claimContract\(\); if \(r\) setRite\(/, 'guild contract'],
  ['components/HeroKit.jsx', /claimBirthday\(\); if \(s\) \{ showToast[\s\S]{0,80}\); rewardPop\(/, 'birthday gift'],
]) ok(re.test(src(f)), `reward pop-up after a ${m} (only once it paid)`)
ok(/const stage = useRef\(null\)/.test(rpg) && /ref=\{stage\}/.test(rpg) && /m = motionOn\(\); if \(!el \|\| !m\.full/.test(rpg) && /\}, \[tab, sub\]\)/.test(rpg), 'tab switch deals the panels in, only with full motion')
ok(/closest\('nav, \.ui-nav'\)/.test(rpg), 'the menu rail does not animate on tab switches')
for (const [f, id] of [['components/CampKit.jsx', 'camp-how'], ['components/IslandAtlas.jsx', 'atlas-how'], ['components/GrowthKit.jsx', 'growth-how'], ['components/ProgressionKit.jsx', 'academy-how'], ['components/FarmKit.jsx', 'skill-mat-sources'], ['components/FarmKit.jsx', 'skill-pts-how'], ['components/FarmKit.jsx', 'shadow-how'], ['components/DrillKit.jsx', 'shadow-train-how'], ['components/DrillKit.jsx', 'pet-train-how'], ['components/ExchangeCard.jsx', 'rate-how'], ['components/ExchangeCard.jsx', 'infl-how'], ['components/EconHistory.jsx', 'econ-keep'], ['components/CardAlbum.jsx', 'album-how'], ['components/town/SundayMarket.jsx', 'cardshop-how'], ['components/CardAlbum.jsx', 'card-lore'], ['components/EquipKit.jsx', 'museum-how'], ['components/town/SundayMarket.jsx', 'merchant-lore']])
  ok(new RegExp(`<Help label="[^"]+" testid="${id}"`).test(src(f)), `long help folded: ${id}`)
for (const [f, id] of [['components/MonthKit.jsx', 'mboss-how'], ['screens/VaultRpg.jsx', 'boss-how'], ['components/LegacyKit.jsx', 'legacy-how'], ['components/LegacyKit.jsx', 'build-how'], ['components/town/SundayMarket.jsx', 'eq-merchant-how']])
  ok(new RegExp(`<Info label="[^"]+" testid="${id}"`).test(src(f)), `long note behind ⓘ: ${id}`)
ok(/String\(note\)\.length <= 40/.test(src('components/EffectTags.jsx')), 'long effect notes go behind ⓘ')
ok(/data-testid="stamina-order"/.test(src('components/CampKit.jsx')) && /lq-chip-mana/.test(src('components/CampKit.jsx')), 'stamina order is chips')
ok(/bag-empty/.test(src('components/BagGrid.jsx')) && /'--tier': t\.color/.test(src('components/BagGrid.jsx')) && /\.lq \.bag-slot/.test(css), 'bag slots are dark, tinted by tier')
ok(/\.lq svg polygon\[fill="#f8fafc"\]/.test(css), 'radar panel is dark in the game')
ok(/auto-fill/.test(src('components/CardAlbum.jsx')) && /size=\{wide \? 86 : 62\}/.test(src('components/CardAlbum.jsx')), 'card album fills the PC width with bigger cards')
const party = src('lib/party.js'), rpgLib = src('lib/rpg.js')
ok(/export const setAchNames/.test(party) && /setAchNames\(Object\.fromEntries\(ACHIEVEMENTS\.map/.test(rpgLib), 'every achievement id shows its name in the scene log (no raw ids)')
ok(!/<b[^>]*>WORLD MAP/.test(src('components/IslandAtlas.jsx')), 'world map title is not shouted')

// fix 21 Dec 2026: the pixel / pixel-night themes (html[data-theme] .x = 0,2,1) must never win inside the game
const themeBlock = css.slice(css.indexOf('/* ---- Game UI theme ก')).replace(/\/\*[\s\S]*?\*\//g, '')
const tsels = [...themeBlock.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter((x) => x && !/^(\d+%|from|to)/.test(x))
for (const x of tsels) for (const one of x.split(/,(?![^(]*\))/)) { const o = one.trim(); if (/(^|\s)\.lq[\s.:[]/.test(o) || /^\.lq$/.test(o)) ok(/(^|\s|\()\.lq\.lq/.test(o), `game rule outweighs the theme rules: ${o.slice(0, 60)}`) }
for (const x of tsels) for (const one of x.split(/,(?![^(]*\))/)) { const o = one.trim(); if (/^body\.lq-game/.test(o)) ok(false, `body rule outweighs the theme rules: ${o.slice(0, 60)}`) }
ok(/\.lq\.lq \{ --px-card: #241a33; --px-ink: #0b0712/.test(css), 'the pixel theme colour variables are dark inside the game (buttons, fields, cards)')
ok(/\.lq\.lq \{ --color-white: #fff; --color-slate-50:/.test(css), 'the night theme colour variables are reset inside the game')
ok(/\.lq\.lq \.card \{/.test(css) && /\.lq\.lq \.px-more, \.lq\.lq \.lore-ico/.test(css), 'app cards, "อ่านต่อ" and lore buttons are dark in the game')
// every light background with an opacity suffix used by game screens is remapped
const gameFiles = ['screens/VaultRpg.jsx', ...['IslandAtlas', 'EquipKit', 'FarmKit', 'CampKit', 'ProgressionKit', 'DrillKit', 'BagGrid', 'GameNav', 'HowTo', 'QuestWheel', 'DebtDue', 'GameHub', 'TownTab', 'HeroKit', 'PowerKit', 'CardAlbum', 'LegacyKit', 'ServicesKit', 'RpgBits'].map((f) => `components/${f}.jsx`)]
for (const f of gameFiles) { let t = ''; try { t = src(f) } catch { continue }
  for (const [, cls, op] of t.matchAll(/(?<![\w:-])bg-((?:white|slate-(?:50|100|200|300)|[a-z]+-(?:50|100)))\/(\d+)/g)) if (+op >= 40) ok(css.includes(`[class*="bg-${cls}/${op}"]`) || css.includes(`[class*="bg-${cls}/"]`), `${f}: bg-${cls}/${op} is remapped in the game`) }
ok(/return createPortal\(<>\s*<div className="lq-bg"/.test(hub), 'the game backdrop sits on <body>, under the app sidebar (it hid the PC menu)')
// owner 21 Dec 2026: equipment icons sat far apart on PC (10 stretched columns); icon grids use fixed cells that fill from the left
ok(/grid-cols-\[repeat\(auto-fill,44px\)\][^"]*" data-testid="eq-grid"/.test(src('components/EquipKit.jsx')), 'equipment bag: fixed 44px cells, no stretched gaps on wide screens')
{ // the pictures that were still missing (29 Dec): all there, and every look of the hero has its big one or falls back
  const { existsSync } = await import('node:fs'), S = await import('../src/lib/spriteSheets.js'), H = await import('../src/lib/heroStage.js'), G = await import('../src/lib/legacy.js'), has = (n) => existsSync(new URL(`../public/sprites/${n}.png`, import.meta.url))
  const sh = Object.keys(S.SHEETS).filter((k) => /^sh_.*_idle$/.test(k)); ok(sh.length === 20 && sh.every((k) => S.SHEETS[k.replace('_idle', '_hurt')]?.n === 4 && has(k.replace('_idle', '_hurt'))), 'every shadow soldier has a hurt pose')
  ok(G.GOLD_ITEMS.every((x) => has(`gold_${x.id}`)) && G.PROJECTS.every((x) => has(`gv/b_${x.id}`)) && ['b_academy', 'big/chest', 'big/chest_0', 'big/mate_mage', 'big/mate_healer', 'big/mate_ranger'].every(has), 'collectibles, buildings, the chest and the three mates have pictures')
  const looks = Object.keys(S.SHEETS).filter((k) => /^(skin|grad)_.*_idle$|^bday\d_idle$/.test(k)).map((k) => k.slice(0, -5)); for (const k of looks) { H.setHeroSkin(k); ok(!H.heroPic() || has(H.heroPic()), `big picture of ${k}`) } H.setHeroSkin(null); for (let i = 1; i <= 6; i++) { H.setHeroStage(i); ok(i === 1 ? H.heroPic() === null : has(H.heroPic()), `big picture of stage ${i}`) } H.setHeroStage(1)
}
{ // the built style sheet lies in assets/: an address like ./sprites/x works on the bench and is lost on the site
  const { readFileSync, existsSync } = await import('node:fs'), css9 = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8'), U = [...css9.matchAll(/url\(['"]?([^'")]+)/g)].map((q) => q[1]).filter((u) => !u.startsWith('data:'))
  ok(U.length > 5 && U.every((u) => u.startsWith('/') && existsSync(new URL(`../public${u}`, import.meta.url))), `every picture of the style sheet is found on the site ${U.filter((u) => !u.startsWith('/'))}`)
}
console.log(`${n - fails}/${n} game UI checks passed`)
process.exit(fails ? 1 : 0)
