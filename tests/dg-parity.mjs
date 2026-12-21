// Digital Gate: the assembled page must equal V42's own Digital_Gate_Play_V42.html (line endings aside).
// Needs the private V42 package, so it is not in CI: DG42_DIR=/path/to/unzipped/V42 node tests/dg-parity.mjs
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { assemble } from '../src/lib/dg/assemble.js'
const P = process.env.DG42_DIR
if (!P || !fs.existsSync(P + '/Digital_Gate_Play_V42.html')) { console.log('skip: set DG42_DIR to the unzipped V42 package'); process.exit(0) }
const text = (f) => f === 'qa/combat32.test32.json'
  ? JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(P + '/qa/combat32.json', 'utf8'))).map(([k, x]) => [k, x.w ?? null])))
  : fs.readFileSync(P + '/' + f, 'utf8')
const tmp = fs.mkdtempSync('/tmp/dgzip-'); execSync(`unzip -q -o "${P}/archive/sprites.zip" -d "${tmp}"`)
const assets = JSON.parse(fs.readFileSync(P + '/catalog/assets.json', 'utf8'))
const images = Object.fromEntries(assets.map((x) => [x.sha256, fs.readFileSync(tmp + '/' + x.path).toString('base64')]))
const nl = (s) => s.replace(/\r+\n/g, '\n')
const mine = nl(assemble(text, images, { bridge: false })), theirs = nl(fs.readFileSync(P + '/Digital_Gate_Play_V42.html', 'utf8'))
console.log(mine === theirs ? `parity OK: ${mine.length} bytes identical to Digital_Gate_Play_V42.html` : 'PARITY FAIL')
process.exit(mine === theirs ? 0 : 1)
