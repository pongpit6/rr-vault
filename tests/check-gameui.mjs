// Game UI theme ก (owner 18 Dec 2026): the dark game skin stays inside the game, the home hub has its parts, card titles drop the English prefix
import { readFileSync } from 'node:fs'
import { thTitle } from '../src/lib/thTitle.js'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const hub = readFileSync(new URL('../src/components/GameHub.jsx', import.meta.url), 'utf8')
const rpg = readFileSync(new URL('../src/screens/VaultRpg.jsx', import.meta.url), 'utf8')
// every theme rule is scoped to the game: .lq / body.lq-game / an lq- class
const block = css.slice(css.indexOf('/* ---- Game UI theme ก')).replace(/\/\*[\s\S]*?\*\//g, '')
const sels = [...block.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter((s) => s && !/^(from|to|\d)/.test(s))
for (const s of sels) for (const one of s.split(',')) ok(/\.lq|lq-game|^\.lq-|\[data-board\]/.test(one.trim()) || /^\d+%|^(from|to)$/.test(one.trim()), `scoped: ${one.trim().slice(0, 60)}`)
ok(/className="space-y-4 game-read lq"/.test(rpg), 'game root carries .lq')
ok(/<GameBackdrop \/>/.test(rpg) && /<GameHeader /.test(rpg) && /<TodayHub /.test(rpg), 'backdrop, header and hub mounted')
ok(/classList\.add\('lq-game'\)/.test(hub) && /classList\.remove\('lq-game'\)/.test(hub), 'body class is removed when the game closes (money screens stay light)')
for (const id of ['hub-stage', 'hub-hunt', 'hub-tiles', 'hub-chest', 'status-today', 'hub-next', 'head-fiat', 'head-gold']) ok(hub.includes(`data-testid="${id}"`), `hub part ${id}`)
ok(/motionOn\(\)\.full/.test(hub), 'count-up follows the motion setting')
ok(/prefers-reduced-motion[^}]*lq-embers/.test(css), 'reduced motion stops the theme animations')
ok(thTitle('ENERGY · พลังกายและมานา') === 'พลังกายและมานา' && thTitle('HUNT · ล่าอัตโนมัติ') === 'ล่าอัตโนมัติ' && thTitle('ร้านค้า · ของ') === 'ร้านค้า · ของ' && thTitle('ผจญภัย') === 'ผจญภัย', 'thTitle drops only an English prefix')
console.log(`${n - fails}/${n} game UI checks passed`)
process.exit(fails ? 1 : 0)
