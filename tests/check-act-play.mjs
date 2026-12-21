// The activities' own play styles (owner 21 Dec 2026), one block per game: each one keeps the engine's rules and
// rewards; the play decides an existing choice or result, and the old way stays as a skip.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  // merchant: read the buyer
  const H = await s.ssrLoadModule('/src/components/activity/HaggleRead.jsx')
  ok(H.moodOf(90, 100) === 'glad' && H.moodOf(100, 100) === 'ok' && H.moodOf(104, 100) === 'think' && H.moodOf(120, 100) === 'angry', 'merchant: the face follows price ÷ what the buyer would pay')
  for (let w = 10; w <= 400; w += 13) ok(H.moodOf(w, w) === 'ok' && H.moodOf(w + Math.ceil(w * 0.06), w) === 'angry', `merchant: an offer at the buyer's price smiles, 6% over frowns (${w})`)
  ok(H.sweep(0, 1000) === 0 && Math.abs(H.sweep(500, 1000) - 0.5) < 1e-9 && H.sweep(1000, 1000) === 1 && H.sweep(2000, 1000) === 0, 'merchant: the needle sweeps both ways')
} finally { await s.close() }
const mb = src('components/activity/MerchantV3.jsx'), hr = src('components/activity/HaggleRead.jsx')
ok(/if \(a === 'offer' && !read\) \{ setHaggle\(true\); return \}/.test(mb) && /doAct\('offer', p, true\)/.test(mb), 'merchant: an offer opens the haggle and sends the locked price')
ok(/onClose=\{\(\) => \{ setHaggle\(false\); doAct\('offer', askNow, true\) \}\}/.test(mb), 'merchant: "ใช้ราคาที่ตั้งไว้" = the old slider offer')
ok(!/merchV3Act|capPayout\(|rpg\./.test(hr), 'merchant: the haggle never pays by itself (prices and the weekly premium cap stay in tycoon.js)')
ok(/lensGrade\(/.test(hr), 'merchant: the buyer chats in the lens language (a real review)')
console.log(`${n - fails}/${n} activity play checks passed`)
process.exit(fails ? 1 : 0)
