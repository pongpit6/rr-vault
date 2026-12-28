// Every registered animation strip exists and is exactly n frames wide; every monster has an attack and a hurt pose (23 Dec 2026).
import { readFileSync, existsSync } from 'node:fs'
const src = readFileSync('src/lib/spriteSheets.js', 'utf8'), S = JSON.parse(src.match(/export const SHEETS = (\{.*\})/)[1])
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
for (const [k, s] of Object.entries(S)) {
  const f = `public/sprites/${k}.png`; if (!existsSync(f)) { ok(false, `${k}: no file`); continue }
  const b = readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20); ok(w === s.w * s.n && h === s.h, `${k}: ${w}×${h}, expected ${s.w * s.n}×${s.h}`); ok(s.seq.every((i) => i < s.n), `${k}: sequence inside the strip`)
}
const mons = [...readFileSync('src/lib/farmData.js', 'utf8').matchAll(/\['(\w+)', '[^']+', '[^']+', '[^']+'\]/g)].map((m) => m[1]).filter((id) => existsSync(`public/sprites/mon_${id}.png`))
ok(mons.length === 120, `120 monsters read (${mons.length})`); for (const id of [...mons, 'core_knight', 'core_warden', 'aran']) ok(S[`mon_${id}_atk`] && S[`mon_${id}_hurt`], `${id}: attack and hurt poses`)
for (const id of [...mons, 'core_knight', 'core_warden', 'aran']) for (const p of ['atk', 'hurt']) { const a = S[`mon_${id}_${p}`], b = S[`mon_${id}_glow_${p}`]; ok(b && a && b.n === a.n, `${id}: the glowing form has its own ${p} pose, as long as the plain one`) } // 28 Dec 2026
// camp: whoever sits by the fire has a strip for what he wears; a new outfit without one fails here
const worn = ['hero', 'mage', 'ranger', 'healer', ...Object.keys(S).filter((k) => /^(hero[2-6]|skin_\w+|bday\d|grad_\w+)_idle$/.test(k)).map((k) => k.slice(0, -5))]; ok(worn.length === 34, `34 outfits sit (${worn.length})`)
for (const k of worn) { const f = `public/sprites/camp_sit_${k}.png`, b = existsSync(f) && readFileSync(f); ok(b && b.readUInt32BE(16) === 320 && b.readUInt32BE(20) === 64, `${k}: sits by the camp fire, 5 frames`) }
for (const id of ['hero', 'mage', 'ranger', 'healer']) ok(S[`${id}_hurt`] && S[`${id}_faint`], `${id}: hurt and faint poses`)
console.log(`${n - fails}/${n} sprite sheet checks passed`); process.exit(fails ? 1 : 0)
