// One word for one thing, and every game heading in English with a Thai line (owner, 25 Dec 2026).
// Reads the source: a word outside the list in DECISION_LOG #104 fails here, with the place and the word to use.
// Run: node tests/check-words.mjs
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GAME_NAME, ACT_NAME, ACT_LINE, RARITY_NAME } from '../src/lib/gameNames.js'
import { GAME_TABS, GAME_SUBS, TAB_LABEL, TAB_TH, SUB_TH } from '../src/lib/gameRoutes.js'

let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
const TH = /[ก-๙]/, EN = /^[A-Z][A-Za-z ]+$/

// 1. names and tabs
for (const [k, v] of [...Object.entries(GAME_NAME), ...Object.entries(ACT_NAME), ...Object.entries(RARITY_NAME)]) ok(EN.test(v) && v.split(' ').length <= 3, `name ${k}: "${v}" is English, one to three words`)
for (const k of Object.keys(ACT_LINE)) ok(ACT_NAME[k] && TH.test(ACT_LINE[k]) && ACT_LINE[k].length <= 40, `activity ${k} has a short Thai line`)
for (const t of GAME_TABS) { ok(EN.test(TAB_LABEL[t]) && TH.test(TAB_TH[t]), `tab ${t}: English and Thai`); for (const [k, l] of GAME_SUBS[t]) ok(EN.test(l) && TH.test(SUB_TH[`${t}.${k}`] || ''), `tab ${t}.${k}: English and Thai`) }

// 2. words. Story, talk, lessons, fortune readings and the Digital Gate have their own voice and are left out.
const SKIP = /(lore|story|townTalk|townChat|\/dg\/|\/dg[A-Z.]|decks|cards\.|words|hsk|jlpt|curric|course|\/data\/|fortune|lib\/lang)/i
const WORDS = [
  [/เควส(?!ต์)/, 'เควสต์'], [/ออฟชั่น|ออปชั่น|อ็อปชัน/, 'ออปชัน'], [/บัพ|บัฟฟ์/, 'บัฟ'], [/สตามิน[า่]/, 'พลังกาย'], [/อัพ(?=เกรด|ขั้น|เลเวล|เดต)/, 'อัป'], [/ความเสียหาย/, 'ดาเมจ'], [/พลังชีวิต/, 'HP'],
  [/ล้มเหลว/, 'ไม่สำเร็จ'], [/(?<![A-Za-z_])XP(?![A-Za-z_])/, 'EXP'], [/\bLv\./, 'Lv 5'], [/\bPhase [1-4] ?[·(]/, 'ขั้นการเงิน'], [/เพอร์เฟ[กค]/, 'PERFECT'], [/คลิ๊ก/, 'คลิก'], [/สตรีค|สตรีก/, 'ต่อเนื่อง'], [/มิชชั่?น/, 'ภารกิจ'],
  [/ป้อมกันเมือง|สังเวียนประลองดาบ|ดันเจี้ยนลึก|เลื่อนลงเขา/, 'the English game name (lib/gameNames.js)'],
  [/ระดับ(?:ธรรมดา|หายาก|มหากาพย์|ตำนาน)(?![ก-๙])/, 'Common … Immortal'],
]
const files = []
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.jsx?$/.test(e.name) && !SKIP.test(p)) files.push(p) } }
walk('src')
const seen = []
for (const f of files) readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
  if (/^\s*(\/\/|\/?\*)/.test(line)) return
  for (const [bad, use] of WORDS) for (const m of line.matchAll(new RegExp(bad.source, 'g'))) {
    const near = line.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)
    if (!TH.test(near) || /kw: '[^']*$/.test(line.slice(0, m.index)) || /\bkw="[^"]*$/.test(line.slice(0, m.index)) || line.slice(0, m.index).includes(' // ')) continue // a search keyword or a comment is not shown
    seen.push(`${f}:${i + 1} "${m[0]}" → ${use}   …${near.trim()}…`)
  }
})
ok(files.length > 150, 'source files read'); ok(!seen.length, `words outside the list:\n  ${seen.slice(0, 40).join('\n  ')}`)

// 3. a heading of the game that is written "ENGLISH · ไทย" carries both parts
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/<En t="([^"]*)" th="([^"]*)"/g)) ok(!TH.test(m[1]) && TH.test(m[2]), `${f}: heading "${m[1]}" / "${m[2]}"`)
console.log(`${n - fails}/${n} checks passed`)
process.exit(fails ? 1 : 0)
