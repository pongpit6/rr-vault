// Boss parry fight (owner 21 Dec 2026: each activity needs its own play style): seeded scripts, fair timing windows,
// up to +15% damage under the gear cap, and skipping (sk 0) replays exactly like before.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const PV = await s.ssrLoadModule('/src/lib/activities/parry.js'), BV = await s.ssrLoadModule('/src/lib/activities/boss.js')
  for (const stance of Object.keys(BV.STANCE)) for (const phase of [1, 2, 3]) {
    const a = PV.parryScript('2026-12', 5, phase, stance), b = PV.parryScript('2026-12', 5, phase, stance)
    ok(JSON.stringify(a) === JSON.stringify(b), `${stance}/${phase}: same day = same script`)
    ok(a.length >= 7 && a.length <= 10, `${stance}/${phase}: 7–10 attacks (${a.length})`)
    ok(a.every((x, i) => PV.DIRS.includes(x.dir) && x.wind >= 440 && (i === 0 || x.at - a[i - 1].at >= 500)), `${stance}/${phase}: every attack has a warning and room to react`)
    ok(a.every((x, i) => x.i === i), `${stance}/${phase}: attacks are numbered in order`)
    const w = PV.parryScript('2026-12', 5, phase, stance, 1.8)
    ok(w.length === a.length && w.at(-1).at > a.at(-1).at * 1.5, `${stance}/${phase}: the word fight is slower`)
  }
  ok(JSON.stringify(PV.parryScript('2026-12', 5, 1, 'rage')) !== JSON.stringify(PV.parryScript('2026-12', 6, 1, 'rage')), 'another day, another script')
  ok(PV.judge(0, true) === 'perfect' && PV.judge(-PV.PERFECT_MS, true) === 'perfect' && PV.judge(-200, true) === 'good' && PV.judge(150, true) === 'good', 'timing windows')
  ok(PV.judge(-400, true) === 'miss' && PV.judge(PV.LATE_MS + 1, true) === 'miss' && PV.judge(0, false) === 'miss' && PV.judge(null, true) === 'miss', 'too early, too late or the wrong side is a miss')
  ok(PV.skillOf([]) === 0 && PV.skillOf(['perfect', 'perfect']) === 1 && PV.skillOf(['good', 'miss']) === 0.3, 'skill = average of 1 / 0.6 / 0')
  // the raid: sk 0 = the old rules, sk 1 = +15% under the cap
  const run = BV.newRaid({ month: '2026-12', boss: 'king_slime', bossPower: 50, profile: 'iron' }), gear = BV.gearOf({}), st = BV.startState()
  for (const list of [['strike'], ['mark', 'volley', 'strike'], ['smash', 'fire']]) for (const base of [1.5, 3, 6]) {
    const r0 = BV.raid(run, st, 3, list, base, gear, 0), rs = BV.raid(run, st, 3, list, base, gear, 0, 0), r1 = BV.raid(run, st, 3, list, base, gear, 0, 1)
    ok(r0.out.dmg === rs.out.dmg, `${list}/${base}: sk 0 changes nothing`)
    ok(r1.out.dmg >= r0.out.dmg && r1.out.dmg <= Math.min(gear.cap, Math.round(r0.out.dmg * 1.15 * 10 + 1) / 10), `${list}/${base}: sk 1 adds at most 15% (${r0.out.dmg} → ${r1.out.dmg})`)
    ok(r1.out.dmg <= gear.cap, `${list}/${base}: the gear cap still holds`)
    ok(BV.raid(run, st, 3, list, base, gear, 0, 7).out.dmg === r1.out.dmg && BV.raid(run, st, 3, list, base, gear, 0, -1).out.dmg === r0.out.dmg, `${list}/${base}: sk is clamped to 0..1`)
  }
  // replay: the saved sk is used, and old saves without sk replay as before
  const acts = [{ d: 0, list: ['mark', 'volley', 'strike'], base: 3, tr: {} }, { d: 1, list: ['smash', 'fire'], base: 3, tr: {}, sk: 1 }]
  const a = BV.state(run, acts, 2), b = BV.state(run, acts.map(({ sk, ...x }) => x), 2)
  ok(a.minHp < b.minHp, 'replay uses the saved parry share')
  ok(BV.state(run, [acts[0]], 1).minHp === BV.state(run, [{ ...acts[0], sk: 0 }], 1).minHp, 'an old save without sk = sk 0')
} finally { await s.close() }
const rpg = readFileSync(new URL('../src/lib/rpg.js', import.meta.url), 'utf8'), board = readFileSync(new URL('../src/components/activity/BossV3.jsx', import.meta.url), 'utf8'), pf = readFileSync(new URL('../src/components/activity/ParryFight.jsx', import.meta.url), 'utf8')
ok(/const bossV3Raid = \(list, sk0 = 0\)/.test(rpg) && /\.\.\.\(sk \? \{ sk \} : \{\}\)/.test(rpg), 'the store saves the parry share with the day (only when there was one)')
ok(/const go = \(\) => \{ if \(!q\.length \|\| why \|\| fight \|\| anim\) return; sfx\('open'\); setFight\(true\) \}/.test(board) && /rpg\.bossV3Raid\(q, sk\)/.test(board), 'the raid opens with the fight and lands with its share')
ok(/onDone\(0, \[\]\)/.test(pf) && /data-testid="parry-skip"/.test(pf), 'the fight can always be skipped (no bonus)')
ok(/if \(fight\) \{ setFight\(false\); return true \}/.test(board), 'Escape leaves the fight without raiding')
ok(/lensGrade\(/.test(pf) && /useLens\(\)/.test(pf), 'with the language lens the parry is the meaning (a real review)')
console.log(`${n - fails}/${n} parry checks passed`)
process.exit(fails ? 1 : 0)
