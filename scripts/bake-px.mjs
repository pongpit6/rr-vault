// Bakes scripts/pixfx.mjs to strips: node scripts/bake-px.mjs [--check]. --check writes nothing and fails when a strip in the repo is not what the source draws.
import { deflateSync, inflateSync, crc32 } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PAL, sickle, burst, ground, dust } from './pixfx.mjs'
const times = (n, from, step) => Array.from({ length: n }, (_, i) => from + i * step)
/** w × h of a frame, the times it shows, and the drawing; (cx, cy) is the point that lands on the target */
const KINDS = {
  cut: { w: 104, h: 104, at: [40, 70, 100, 130, 160, 190, 220, 250, 280, 310], draw: (g, t, pal) => sickle(g, t, 52, 52, { pal }) },
  nick: { w: 48, h: 48, at: [30, 60, 90, 130, 170, 210], draw: (g, t, pal) => { sickle(g, t, 24, 24, { pal, r: 21, w: 8, ms: 60, die: 170 }); burst(g, t, 26, 25, { pal, r: 15, n: 7 }) } },
  burst: { w: 120, h: 120, at: times(14, 10, 40), draw: (g, t, pal) => burst(g, t, 60, 60, { pal }) },
  quake: { w: 128, h: 48, at: times(14, 50, 78), draw: (g, t, pal) => ground(g, t, 64, 24, { pal }) },
}
const jobs = []; for (const c of Object.keys(PAL)) for (const k of Object.keys(KINDS)) jobs.push([`${k}_${c}`, KINDS[k], PAL[c]])
jobs.push(['dust', { w: 136, h: 52, at: times(14, 80, 66), draw: (g, t) => dust(g, t, 68, 46) }, null])
/** the little of a canvas that the painter needs */
function board(W, H) { const px = new Uint32Array(W * H); let x0 = 0, x1 = W, col = 0; return { px, clip: (a, b) => { x0 = a; x1 = b }, set fillStyle(c) { col = (0xff000000 | parseInt(c.slice(1), 16)) >>> 0 }, fillRect(x, y, w, h) { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(x0, x + x0); i < Math.min(x1, x + x0 + w); i++) px[j * W + i] = col } } }
function png(px, W, H) { // indexed, one transparent colour
  const pal = [0, ...new Set(px)].filter((c, i, a) => a.indexOf(c) === i), at = new Map(pal.map((c, i) => [c, i])), raw = Buffer.alloc((W + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw[y * (W + 1) + 1 + x] = at.get(px[y * W + x])
  const chunk = (n, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(n, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b }, h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 3
  return { file: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('PLTE', Buffer.from(pal.flatMap((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]))), chunk('tRNS', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]) }
}
/** size, colours, transparency and pixels of a strip, however it was packed */
const shown = (b) => { let p = 8; const d = [], o = []; while (p < b.length) { const n = b.readUInt32BE(p), k = b.toString('latin1', p + 4, p + 8), v = b.subarray(p + 8, p + 8 + n); if (k === 'IDAT') d.push(v); else o.push(b.subarray(p, p + 8 + n)); p += 12 + n } return Buffer.concat([...o, inflateSync(Buffer.concat(d))]) }
const check = process.argv.includes('--check'), out = {}; let bad = 0; mkdirSync('public/sprites/px', { recursive: true })
for (const [name, k, pal] of jobs) {
  const n = k.at.length, W = k.w * n, b = board(W, k.h); k.at.forEach((t, i) => { b.clip(i * k.w, (i + 1) * k.w); k.draw(b, t, pal) })
  const { file } = png(b.px, W, k.h), f = `public/sprites/px/${name}.png`; out[`px/${name}`] = { w: k.w, h: k.h, n, seq: k.at.map((_, i) => i) }
  if (check) { let same = false; try { same = Buffer.compare(shown(readFileSync(f)), shown(file)) === 0 } catch { /* missing */ } if (!same) { bad++; console.log('FAIL', f, 'is not what scripts/pixfx.mjs draws') } } else writeFileSync(f, file)
}
const js = `/** Strips of the pixel blow, written by scripts/bake-px.mjs. Not fetched at the start: warmBlow() asks for the colour that is worn. */\nimport { SHEETS } from './spriteSheets'\nexport const PX = ${JSON.stringify(out)}\nObject.assign(SHEETS, PX)\n`
if (check) { if (readFileSync('src/lib/pxSheets.js', 'utf8') !== js) { bad++; console.log('FAIL src/lib/pxSheets.js is out of date') } console.log(`${jobs.length - bad}/${jobs.length} pixel strips as drawn`); process.exit(bad ? 1 : 0) } else { writeFileSync('src/lib/pxSheets.js', js); console.log(jobs.length, 'strips') }
