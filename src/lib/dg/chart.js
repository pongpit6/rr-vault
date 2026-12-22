/**
 * Evolution charts in the manner of Humulos' guides (owner 22 Dec 2026): columns by stage from left to right, a
 * requirement box in front of every form, and each form's own line colour running from it to the boxes it leads to.
 * Pure layout: numbers and text in, positions out (tests/check-dg.mjs). The data is the private atlas.
 */
import { STAGE_ORDER } from './book.js'

export const NODE = 74
const GAP = 16, LANE = 7, PAD = 18, LINE = 15, BOX_MAX = 218
export const COLORS = ['#f05252', '#5b6bc0', '#e5b012', '#3fa7f5', '#f57c00', '#a94bc4', '#4caf6a', '#e0559a', '#14a3a8', '#8d6e63']

/* ---------- requirement text ---------- */
const WORDS = [
  [/รวมร่างกับ/, '🤝 รวมร่างกับ'], [/\bany\s+/gi, ''], [/\s+or\s+/g, ' / '], [/\s+and\s+/g, ' และ '], [/\bAdult\b/g, 'ขั้น IV'], [/\bPerfect\b/g, 'ขั้น V'], [/\bUltimate\b/g, 'ขั้น VI'], [/\bChild\b/g, 'ขั้น III'], [/\bStages?\s+/g, 'ขั้น '],
  [/เอาชนะ (\S+) (.*) Digimon in Quest Mode/, 'ชนะ$2ในเควสต์ $1 ตัว'], [/^Clear พื้นที่ (.*)$/, 'ผ่านพื้นที่ $1'], [/^พื้นที่ (\S+) ผ่านแล้ว$/, 'ผ่านพื้นที่ $1'], [/Not Cleared/, 'ยังไม่ผ่าน'], [/^Win Score of (\S+) at (.*)$/, 'คะแนนชนะ $1 ที่$2'],
  [/^([\d.,+\-–%<> ]+) ?Poops on screen(.*)$/, '💩 อึบนจอ $1$2'], [/^([\d.,+\-–%<> ]+) ?Victories(.*)$/, 'ชนะ $1$2'], [/^([\d.,+\-–%<> ]+) ?Battles at (.*)$/, 'ต่อสู้ $1 ที่$2'], [/^([\d.,+\-–%<> ]+) ?Battles(.*)$/, 'ต่อสู้ $1$2'], [/^([\d.,+\-–%<> ]+) ?Trophies(.*)$/, 'ถ้วยรางวัล $1$2'], [/^([\d.,+\-–%<> ]+) ?Vital Values(.*)$/, 'Vital Values $1$2'],
  [/^([\d+\-– ]+) หัวใจ(สภาพ|พยายาม)$/, (_, n, k) => `${k === 'สภาพ' ? 'สภาพ' : 'พยายาม'} ${hearts(n)}`], [/^([\d.,+\-–%<> ]+) ?(?:ครั้ง|แต้ม)?(ดูแลพลาด|ฝึก|ให้อาหารเกิน|รบกวนการนอน|ต่อสู้|ความพยายาม|อัตราชนะ)(\*?)$/, '$2 $1$3'],
  [/^อ้างอิงคู่ร่าง.*$/, 'ดูคู่รวมร่างในรายละเอียด'], [/^เส้นอ้างอิงเฉพาะรุ่น.*$/, 'ยังไม่ยืนยันเงื่อนไข'], [/Effort/g, 'พยายาม'], [/ from /g, ' จาก '],
]
const hearts = (n) => { const m = n.trim().match(/^(\d)(?:([-–])(\d)|(\+))?$/); if (!m) return `♥ ${n}`; const lo = +m[1], hi = m[4] ? 4 : m[3] ? +m[3] : lo; return hi > 4 ? `♥ ${n}` : `${'♥'.repeat(lo)}${'◐'.repeat(hi - lo)}${'♡'.repeat(4 - hi)}` }
export function thai(part) { let t = String(part).trim(); for (const [a, b] of WORDS) t = t.replace(a, b); return t.replace(/\s+/g, ' ').trim() }
const PLAIN = /^(ไม่มีเกณฑ์เพิ่ม|เปลี่ยนตามเวลา)$/
/** lines of one condition: every item of a list is needed, alternatives are parted by "หรือ" */
export function condLines(c) {
  if (!c) return []
  if (c.anyOf?.length) return c.anyOf.flatMap((s, i) => [...(i ? ['— หรือ —'] : []), ...String(s).split(/, | • /).map(thai)]).filter((x) => !PLAIN.test(x))
  const t = c.thresholds
  if (Array.isArray(t)) return t.map(thai)
  if (t) return Object.entries(t).filter(([, v]) => v && v !== 'N/A').map(([k, v]) => `${{ Battles: 'ต่อสู้', 'Win Ratio': 'อัตราชนะ', Trophies: 'ถ้วยรางวัล' }[k] || k} ${v}`)
  return []
}
/** the condition(s) of the edge s → t in this group, from the V42 index */
export function edgeConds(book, group, s, t) {
  const all = book.byKey[t]?.conditions || [], hit = (book.index?.[group.id]?.[s] || []).filter((x) => x[0] === t).flatMap((x) => x[1])
  return hit.length ? hit.map((i) => all[i]).filter(Boolean) : all.filter((c) => c.fromKey === s && (!c.scope || c.scope === group.version))
}

/* ---------- layout ---------- */
const wide = (s) => [...String(s).replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].reduce((n, c) => n + (/[\u{1F300}-\u{1FAFF}♥◐♡]/u.test(c) ? 13 : /[A-Z0-9%+]/.test(c) ? 7.6 : 6.7), 0)
function wrap(line) { if (wide(line) <= BOX_MAX - 18) return [line]; const out = []; let cur = ''; for (const w of line.split(' ')) { if (cur && wide(cur + ' ' + w) > BOX_MAX - 18) { out.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w } out.push(cur); return out }
/** keep the order, stay `need` apart, sit as near as possible to the wished places (pool adjacent violators) */
function settle(want, need) {
  const off = [0]; for (let i = 1; i < want.length; i++) off[i] = off[i - 1] + need[i - 1]
  const st = []
  want.forEach((w, i) => { st.push([w - off[i], 1]); while (st.length > 1 && st.at(-2)[0] > st.at(-1)[0]) { const b = st.pop(), a = st.pop(); st.push([(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1]]) } })
  const out = []; for (const [v, n] of st) for (let i = 0; i < n; i++) out.push(v + off[out.length])
  return out
}

export function chart(group, book) {
  const keys = [...new Set(group.keys)].filter((k) => book.byKey[k]), rank = (k) => { const s = STAGE_ORDER.indexOf(book.byKey[k].stage || book.byKey[k].gameStage); return s < 0 ? 0 : s }
  const inG = new Set(keys), edges = (group.edges || []).filter(([a, b]) => a !== b && inG.has(a) && inG.has(b))
  const into = {}, outs = {}; for (const [a, b] of edges) { (into[b] ??= []).push(a); (outs[a] ??= []).push(b) }
  // column = the stage, but always to the right of what it came from
  const used = [...new Set(keys.map(rank))].sort((a, b) => a - b), col = {}
  for (const k of keys) col[k] = used.indexOf(rank(k))
  for (let n = 0; n < 14; n++) { let moved = false; for (const [a, b] of edges) if (col[b] <= col[a] && col[a] < 14) { col[b] = col[a] + 1; moved = true } if (!moved) break }
  const cs = [...new Set(Object.values(col))].sort((a, b) => a - b); for (const k of keys) col[k] = cs.indexOf(col[k])
  const cols = cs.map((_, i) => keys.filter((k) => col[k] === i)), pos = {}
  // order inside a column: near the middle of what leads there
  for (let pass = 0; pass < 6; pass++) {
    const seq = pass % 2 ? [...cols.keys()].reverse() : [...cols.keys()], near = pass % 2 ? outs : into
    for (const c of seq) { cols[c].forEach((k, i) => { pos[k] = i / Math.max(1, cols[c].length - 1) }); const m = (k) => { const l = (near[k] || []).map((x) => pos[x]); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : pos[k] }; const v = Object.fromEntries(cols[c].map((k) => [k, m(k)])); cols[c].sort((a, b) => v[a] - v[b]); cols[c].forEach((k, i) => { pos[k] = i / Math.max(1, cols[c].length - 1) }) }
  }
  const color = {}; cols.forEach((l) => l.forEach((k, i) => { color[k] = l.length === 1 ? COLORS[3] : COLORS[i % COLORS.length] }))
  // requirement boxes: sources that share the same text share the box
  const boxes = {}
  for (const k of keys) {
    const by = new Map(), solo = !(into[k] || []).length
    for (const s of into[k] || []) { const cs2 = edgeConds(book, group, s, k), lines = cs2.flatMap((c, i) => [...(i ? ['— หรือ —'] : []), ...condLines(c)]), id = lines.join('|'); if (!by.has(id)) by.set(id, { lines, from: [] }); by.get(id).from.push(s) }
    if (solo && (group.kind !== 'raising' || col[k] > 0)) { const lines = (book.byKey[k].conditions || []).filter((c) => !c.scope || c.scope === group.version).slice(0, 1).flatMap(condLines); if (lines.length) by.set('solo', { lines, from: [] }) }
    boxes[k] = [...by.values()].map((b) => { let l = b.lines.flatMap(wrap); const more = l.length > 6; if (more) l = [...l.slice(0, 5), '… แตะดูทั้งหมด']; return { ...b, text: l, w: l.length ? Math.min(BOX_MAX, Math.max(...l.map(wide)) + 18) : 0, h: l.length ? l.length * LINE + 11 : 10 } })
  }
  // vertical places
  const block = (k) => Math.max(NODE + 16, boxes[k].reduce((s, b) => s + b.h + 6, -6)), y = {}
  const needs = (l) => l.slice(1).map((k, i) => (block(l[i]) + block(k)) / 2 + GAP)
  const tall = cols.map((l) => l.reduce((s, k) => s + block(k) + GAP, -GAP)), main = tall.indexOf(Math.max(...tall))
  { let at = 0; for (const k of cols[main]) { y[k] = at + block(k) / 2; at += block(k) + GAP } }
  const avg = (l, d) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : d), mid = tall[main] / 2
  const place = (c, near) => { const l = cols[c], w = l.map((k) => avg((near[k] || []).filter((x) => y[x] != null).map((x) => y[x]), mid)); settle(w, needs(l)).forEach((v, i) => { y[l[i]] = v }) }
  for (let c = main + 1; c < cols.length; c++) place(c, into)
  for (let c = main - 1; c >= 0; c--) place(c, outs)
  // on very tall charts the first forms move towards the top, so the chart does not open on an empty corner
  if (tall[main] > 900) for (let c = 0; c < main; c++) { const f = 0.12 + (0.88 * c) / main; const l = cols[c]; settle(l.map((k) => y[k] * f), needs(l)).forEach((v, i) => { y[l[i]] = v }) }
  const top = Math.min(...keys.map((k) => y[k] - block(k) / 2)); for (const k of keys) y[k] += PAD - top
  const low = Math.max(...keys.map((k) => y[k] + block(k) / 2)), skips = edges.filter(([a, b]) => col[b] > col[a] + 1)
  // horizontal places
  const X = []; let x = PAD
  cols.forEach((l, c) => {
    if (c) {
      const src = [...new Set(edges.filter(([, b]) => col[b] === c).map(([a]) => a))], w = Math.max(0, ...l.flatMap((k) => boxes[k].map((b) => b.w))), comb = l.some((k) => boxes[k].length > 1)
      X[c] = { lane: x + 10, n: src.length, box: x + 10 + src.length * LANE + 12, w }
      x = X[c].box + w + (comb ? 22 : 12)
    } else if (l.some((k) => boxes[k].some((b) => b.w))) { X[c] = { lane: x, n: 0, box: x, w: Math.max(...l.flatMap((k) => boxes[k].map((b) => b.w))) }; x += X[c].w + 16 }
    X[c] = { ...X[c], x }; x += NODE + 4
  })
  const wires = [], outBoxes = []
  cols.forEach((l, c) => {
    const src = [...new Set(edges.filter(([, b]) => col[b] === c).map(([a]) => a))].sort((a, b) => y[a] - y[b]), lane = {}
    // lines going up take the lanes nearest the sources first, so they cross less
    src.forEach((s, i) => { lane[s] = X[c].lane + i * LANE })
    for (const k of l) {
      const B = boxes[k], total = B.reduce((s, b) => s + b.h + 6, -6); let at = y[k] - total / 2
      B.forEach((b) => {
        const by = at + b.h / 2, bx = X[c].box, right = b.w ? bx + b.w : bx
        if (b.w) outBoxes.push({ x: bx, y: at, w: b.w, h: b.h, text: b.text, to: k, from: b.from, c: b.from.length === 1 ? color[b.from[0]] : color[k] })
        b.from.forEach((s, i) => {
          const e = by + (i - (b.from.length - 1) / 2) * Math.min(6, (b.h - 6) / b.from.length), x0 = X[col[s]].x + NODE + 2, ch = skips.findIndex(([p, q]) => p === s && q === k)
          wires.push({ from: s, to: k, c: color[s], dash: ch >= 0, d: ch < 0 ? `M${x0} ${y[s]}H${lane[s]}V${e}H${bx}` : `M${x0} ${y[s]}h${5}V${low + 12 + ch * 7}H${lane[s]}V${e}H${bx}` })
        })
        if (B.length > 1 || b.w) wires.push({ to: k, from: null, froms: b.from, c: B.length > 1 ? color[k] : b.from.length === 1 ? color[b.from[0]] : color[k], d: B.length > 1 ? `M${right} ${by}H${X[c].box + X[c].w + 10}V${y[k]}H${X[c].x}` : `M${right} ${by}H${X[c].x}` })
        else wires.push({ to: k, from: null, froms: b.from, c: b.from.length === 1 ? color[b.from[0]] : color[k], d: `M${bx} ${by}H${X[c].x}` })
        at += b.h + 6
      })
    }
  })
  return { w: x + PAD, h: low + PAD + 8 + (skips.length ? skips.length * 7 + 10 : 0), nodes: cols.flatMap((l, c) => l.map((k) => ({ k, x: X[c].x, y: y[k] - NODE / 2, c: color[k], col: c }))), boxes: outBoxes, wires, cols, into, out: outs }
}
