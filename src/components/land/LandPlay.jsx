/**
 * His own land (owner 31 Dec 2026: "เราซื้อที่ดินในเมือง แล้วก็ทำของเราเอง … เล่นได้แบบ Stardew เลย"; the genre only, our own art and rules).
 * He walks it like the lands of the hunt. The hand does what a square asks for, a finger drawn over squares does a row, one large button does the whole bed.
 * Deeds are shown at once on a copy of the save (view) and written down together a moment later (rpg.landDo → lib/land/deeds.js). The idle hunt goes on meanwhile.
 */
import { Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LandStage } from './LandStage'
import * as LD from '../../lib/land/land'
import { deeds, standing } from '../../lib/land/deeds'
import { cropOf, span } from '../../lib/land/crops'
import { THING, LOTS, ROUGH } from '../../lib/land/things'
import { activeOf, canHand, orderOf, waitOf } from '../../lib/land/orders'
import { MAPS } from '../../lib/walk/lands'
import { openWalk } from '../../lib/walk/open'
import { itemName } from '../../lib/farm'
import { benchOf } from '../../lib/bench'
import { todayBkk } from '../../lib/bkkDate'
import { isNight } from '../../lib/timeOfDay'
import { pushTheme } from '../../lib/music'
import { useStore } from '../../store'
import { lazyPage } from '../../lib/lazyPage'
import { sfx } from '../../lib/sfx'
import SoundBtns from '../SoundBtns'
import ItemIcon from '../ItemIcon'
import { X } from '../px'
import Fishing from './Fishing'
import { Good, Tool, nameOf } from './bits'
import { Basket, Build, Compost, House, Kitchen, Lot, Orders, Seeds, Sell } from './Sheets'
import '../walk/walk.css'
import './land.css'
const Giant = lazyPage(() => import('./Giant')), Aquarium = lazyPage(() => import('../aqua/Aquarium')), Greenhouse = lazyPage(() => import('../aqua/Greenhouse')), HerbBookPage = lazyPage(() => import('../aqua/Book').then((m) => ({ default: m.HerbBook }))), FishBookPage = lazyPage(() => import('../aqua/Book').then((m) => ({ default: m.FishBook })))
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' }, TOOLS = [['hand', 8, 'มือ'], ['hoe', 0, 'จอบ'], ['seed', 2, 'เมล็ด'], ['compost', 3, 'ปุ๋ย'], ['build', 9, 'สร้าง']]
const SHEET = { seeds: ['Seeds', 'เลือกเมล็ด'], build: ['Build', 'สร้างและตกแต่ง'], cook: ['Kitchen', 'ครัวกลางแจ้ง'], orders: ['Orders', 'คำสั่งซื้อชาวเมือง'], sell: ['Market Cart', 'ขายผลผลิต'], compost: ['Compost', 'ถังหมักปุ๋ย'], house: ['House', 'บ้านของเรา'], bag: ['Basket', 'ตะกร้าของเรา'], lot: ['Land', 'ซื้อที่ดินเพิ่ม'], hello: ['Homestead', 'ที่ดินของเรา'] }
const GIFT_PIC = { branch: 'sticks', pebbles: 'ld_pebbles', weed: 'wheat', wildherb: 'herb' }, WATERS = { fish: { x: 39.3 * 32, y: 10.95 * 32, area: [40.4 * 32, 5.4 * 32, 3 * 32, 11 * 32] }, pond: { x: 8 * 32, y: 24.55 * 32, area: [5.8 * 32, 19.6 * 32, 4.4 * 32, 3.6 * 32] } }
/** the next thing to try, for the first days */
const goalOf = (L) => {
  const n = LD.picked(L), P = Object.values(L.c).filter((c) => c.p); if (!n && !P.length) return 'กดเมล็ด เลือกหัวไชเท้าแดง แล้วลากผ่านแปลงดิน'; if (!n && P.some((c) => !c.p.w)) return 'กดปุ่มสีฟ้า หรือลากผ่านต้นอ่อน เพื่อรดน้ำ'; if (!n) return 'รอผักโต ระหว่างนี้ถางตอไม้กับหินเอาไม้และหิน'
  if (!LD.countOf(L, 'kitchen')) return 'เก็บไม้กับหินอย่างละ 6 แล้วกดสร้าง ทำครัวกลางแจ้ง'; if (!standing(L, 'kitchen')) return 'กดสร้าง เปิดโรงเก็บ แล้ววางครัว'; if (!L.n.dishes) return 'เดินไปที่ครัว ทำสลัดสวนจานแรก'; if (!Object.keys(L.o).length) return 'ดูกระดานคำสั่งซื้อ แล้วส่งของให้ชาวเมือง'; return null
}
export default function LandPlay({ rpg, spot = null, onClose }) {
  const R = useRef(rpg); R.current = rpg; const [, redraw] = useReducer((n) => n + 1, 0)
  const cv = useRef(null), box = useRef(null), st = useRef(null), mini = useRef(null), top = useRef(null), alive = useRef(true), toastN = useRef(0)
  const [tool, setTool] = useState('hand'), [seed, setSeed] = useState(null), [lay, setLay] = useState(null), [ghost, setGhost] = useState(null), [panel, setPanel] = useState(null), [near, setNear] = useState(null), [toasts, setToasts] = useState([]), [fish, setFish] = useState(null), [full, setFull] = useState(null), [job, setJob] = useState(null), [ready, setReady] = useState(false), [rare, setRare] = useState(false)
  const [zoomN, setZoomN] = useState(() => { try { const v = localStorage.getItem('wk_zoom'); return ['0', '1', '2'].includes(v) ? +v : 1 } catch { return 1 } })
  const V = useRef({ f: rpg.farm, fiat: 0, ops: [], timer: 0 }), T = useRef({}); T.current = { tool, seed, lay, ghost, rare }
  const land = () => LD.landOf(V.current.f), purse = () => R.current.wallet.fiat + V.current.fiat, day = todayBkk()
  const say = (text, o = {}) => { const id = ++toastN.current; setToasts((l) => [...l.filter((x) => x.text !== text).slice(-2), { id, text, ...o }]); setTimeout(() => alive.current && setToasts((l) => l.filter((x) => x.id !== id)), o.ms || 2300) }

  /* ---------- deeds: seen at once, written down together ---------- */
  const flush = () => {
    const v = V.current; clearTimeout(v.timer); v.timer = 0; if (!v.ops.length) return; const ops = v.ops; v.ops = []; v.fiat = 0; const r = R.current.landDo(ops); v.f = useStore.getState().items.rpg?.data?.farm || v.f
    if (r?.levelUp) { sfx('levelup'); say(`งานสวน Lv ${r.levelUp} อัปเกรดได้ที่บ้าน`, { tool: 0, ms: 3400 }) } if (alive.current) { fresh(); redraw() }
  }
  const run = (ops) => { const v = V.current, r = deeds(v.f, ops, { ...R.current.landCtx(), purse: purse() }); if (!r.out.some(Boolean)) return null; v.f = r.f; v.fiat += r.fiat; v.ops.push(...ops.filter((_, i) => r.out[i])); clearTimeout(v.timer); v.timer = setTimeout(flush, v.ops.length > 40 ? 0 : 900); return r }
  useEffect(() => { const v = V.current; if (v.ops.length) { const r = deeds(rpg.farm, v.ops, { ...rpg.landCtx(), purse: rpg.wallet.fiat }); v.f = r.f; v.fiat = r.fiat } else { v.f = rpg.farm; v.fiat = 0 } if (st.current?.m) fresh() }, [rpg.farm]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- what stands where ---------- */
  const fresh = () => {
    const s = st.current, L = land(), now = Date.now(), B = R.current.landCtx().B; if (!s) return
    const beds = [], flat = [], extra = [], ents = []; for (const [k, c] of Object.entries(L.c)) if (c.s) { const [x, y] = LD.xy(k); beds.push({ x, y, v: LD.look(L, x, y, now, B) }) }
    for (const [id, q] of Object.entries(LOTS)) { const [a, b, w, h] = q.r; for (let y = b; y < b + h; y++) for (let x = a; x < a + w; x++) { const k = LD.roughAt(L, x, y); if (k) { const j = LD.roll(`j:${x}:${y}`); extra.push({ k: ROUGH[k].prop, x: x * 32 + 11 + Math.round(j * 10), y: y * 32 + 24 + Math.round(((j * 37) % 1) * 7) }) } } if (!L.lots[id]) { const e = { key: `lot:${id}`, lot: id, x: (a + w / 2) * 32, y: (b + h / 2) * 32, act: 'ดูที่ดินผืนนี้', th: q.th, h: 46, wide: 40, near: 12 }; ents.push(e); extra.push({ k: 'ld_sale', x: e.x, y: e.y }) } }
    for (const [id, b] of Object.entries(L.b)) { if (b.x == null || id === T.current.ghost?.id) continue; const t = THING[b.k]; if (!t) continue; if (t.flat) { flat.push(b); continue } const e = { x: (b.x + t.w / 2) * 32, y: (b.y + 1) * 32 - 1 }; extra.push({ k: LD.propOf(L, b.k), ...e }); if (t.use) ents.push({ key: `use:${id}`, use: t.use, ...e, act: { house: 'เข้าบ้าน', orders: 'ดูคำสั่งซื้อ', sell: 'ขายของ', cook: 'ทำอาหาร', compost: 'หมักปุ๋ย', tank: 'ดูตู้ปลา', green: 'เข้าเรือนกระจก' }[t.use], th: t.th, h: t.h > 1 ? 90 : 56, wide: t.w * 15, near: t.w * 8, reach: 18, mark: t.use === 'orders' && asks(L, now) ? '✓' : null }) }
    for (const g of LD.gifts(L, day)) ents.push({ key: `gift:${g.i}`, gift: g, x: g.x * 32 + 16, y: g.y * 32 + 26, ...(g.k === 'seedbag' ? { pic: 'ld_seedbag', w: 30, h: 26 } : { prop: GIFT_PIC[g.k] }) })
    for (const [k, w] of Object.entries(WATERS)) if (k === 'fish' || L.lots.e) ents.push({ key: k, water: k, x: w.x, y: w.y, act: 'ตกปลา', th: k === 'fish' ? 'ท่าน้ำ' : 'บึง', h: 30, wide: 44, near: 26 })
    s.setBeds(beds, flat); s.setEnts(ents, [], extra, []); s.night = isNight() ? 1 : 0; offer()
  }
  const asks = (L, now) => activeOf(L).filter((n) => !waitOf(L, n, now) && canHand(V.current.f, L, orderOf(L, n, Object.keys(V.current.f.pond?.dex || {}).length > 0))).length
  /** what a square asks for, with the tool he holds: null = nothing, then the finger walks */
  const actAt = useRef(null); actAt.current = (x, y) => {
    const L = land(), t = T.current; if (!LD.lotAt(x, y)) return null; const g = LD.gifts(L, day).find((q) => q.x === x && q.y === y); if (g) return { act: 'gift', tool: 'basket', i: g.i }
    if (!LD.mine(L, x, y)) return null; const v = LD.look(L, x, y, Date.now(), R.current.landCtx().B)
    if (t.lay) { const id = LD.thingAt(L, x, y), b = id && L.b[id]; if (b) return b.k === t.lay ? { act: 'lay', s: `-${t.lay}`, id } : null; return LD.fits(L, t.lay, x, y) && !LD.gifts(L, day).some((q) => q.x === x && q.y === y) ? { act: 'lay', s: t.lay } : v.rough ? { act: 'clear', tool: ROUGH[v.rough].tool, hits: ROUGH[v.rough].hits } : null }
    if (t.tool === 'build') { const id = LD.thingAt(L, x, y); return id ? { act: 'lift', id, now: 1 } : null }
    if (v.rough) return { act: 'clear', tool: ROUGH[v.rough].tool, hits: ROUGH[v.rough].hits }
    if (t.tool === 'compost' && v.soil && !v.m && !v.ripe) return { act: 'compost' }
    if (v.ripe) return { act: 'pick' }; if (v.want) return { act: 'care', want: v.want }; if (v.crop) return v.dry ? { act: 'water' } : null
    if (v.soil) return t.tool === 'hoe' ? { act: 'level' } : t.tool === 'seed' && t.seed ? { act: 'plant', s: t.seed, ...(t.rare ? { rare: 1 } : {}) } : t.tool === 'compost' ? null : { act: 'sow', now: 1 }
    return t.tool === 'hoe' && LD.canTill(L, x, y) ? { act: 'till' } : null
  }
  /** the deed itself, at the moment the tool comes down */
  const work = useRef(null); work.current = (j) => {
    const s = st.current, { x, y } = j, t = Date.now(), sorry = (m) => { s.drop(); sfx('error'); say(m) }
    if (j.act === 'sow') { sfx('open'); setPanel({ k: 'seeds' }); return } if (j.act === 'lift') { lift(j.id); return }
    if (j.act === 'gift') { const r = run([{ k: 'gift', d: day, i: j.i, t }])?.out[0]; if (r) { sfx('perfect'); s.leaf(x * 32 + 16, y * 32 + 10, 8, ['#fde047', '#4ade80']); if (r.seed) say(`เมล็ด${cropOf(r.seed).th} +3`, { good: r.seed }); else for (const [k, n] of Object.entries(r.give)) say(`${itemName(k)} +${n}`, { item: k }) } fresh(); return }
    if (j.act === 'lay') { const id = j.id, own = !id && LD.shed(land()).find(([, b]) => b.k === j.s)?.[0], r = run([id ? { k: 'store', id, t } : own ? { k: 'move', id: own, x, y, t } : { k: 'build', s: j.s, id: `${t.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, x, y, t }]); if (!r) sorry('ของไม่พอแล้ว'); fresh(); redraw(); return }
    const r = run([{ k: j.act, x, y, ...(j.s ? { s: j.s } : {}), ...(j.rare ? { rare: 1 } : {}), t }]), o = r?.out[0]
    if (!o) { if (j.act === 'plant') sorry('FIAT ไม่พอซื้อเมล็ด'); else if (j.act === 'compost') { sorry('ปุ๋ยหมดแล้ว หมักเพิ่มที่ถังหมัก'); setTool('hand') } return }
    s.show(j.act, x, y, { ...o, th: j.want && LD.WANTS[j.want], tool: j.tool })
    if (j.act === 'clear') { for (const [k, n] of Object.entries(o.give)) say(`${itemName(k)} +${n}`, { item: k, sum: k, n }); if (o.seed) say(`เมล็ด${cropOf(o.seed).th} +2`, { good: o.seed }) }
    if (j.act === 'plant' && o.friend) s.word(x * 32 + 16, y * 32 - 2, 'เพื่อนกัน!', '#f9a8d4', 0.8)
    if (j.act === 'pick') { if (o.seed) say(`ได้เมล็ด${nameOf(o.k)}กลับมา`, { good: o.k }); if (o.first) { sfx('perfect'); say(`${nameOf(o.k)}ชนิดใหม่ในสมุด`, { good: o.k, ms: 3200 }) } if (o.stars === 3) s.word(x * 32 + 16, y * 32 - 18, 'งามมาก!', '#fde047', 0.95) }
    fresh(); redraw()
  }
  /** the large button: the thing beside him, or what most of the bed around him asks for */
  const bedJobs = () => {
    const s = st.current; if (!s?.me || !s.beds.length) return null; const t = T.current; if (t.lay || t.ghost || t.tool === 'build') return null; const cx = Math.floor(s.me.x / 32), cy = Math.floor((s.me.y - 6) / 32), by = Object.fromEntries(s.beds.map((b) => [LD.key(b.x, b.y), b])), start = s.beds.map((b) => [b, Math.hypot(b.x - cx, b.y - cy)]).filter(([, d]) => d < 3.6).sort((p, q) => p[1] - q[1])[0]?.[0]; if (!start) return null
    const seen = new Set([LD.key(start.x, start.y)]), q = [start], all = []; while (q.length) { const b = q.shift(); all.push(b); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const k = LD.key(b.x + i, b.y + j); if (by[k] && !seen.has(k)) { seen.add(k); q.push(by[k]) } } }
    const want = { pick: [], care: [], water: [], plant: [], compost: [] }; for (const b of all) { const a = actAt.current(b.x, b.y); if (a && want[a.act]) want[a.act].push({ ...a, x: b.x, y: b.y }) } const k = (t.tool === 'compost' ? ['compost', 'pick', 'care', 'water'] : t.tool === 'seed' ? ['pick', 'care', 'plant', 'water'] : ['pick', 'care', 'water', 'plant']).find((x) => want[x].length); return k ? { k, l: want[k] } : null
  }
  const offer = () => { const b = bedJobs(); setJob((o) => (o?.k === b?.k && o?.n === b?.l.length ? o : b ? { k: b.k, n: b.l.length } : null)) }
  const whole = () => { const b = bedJobs(); if (!b) return; sfx('tap'); st.current.all(b.l) }

  /* ---------- setting things down ---------- */
  const ghostAt = (g, x, y) => { const L = land(), t = THING[g.k], X = Math.round(x - (t.w - 1) / 2), G = { ...g, x: X, y, w: t.w, h: t.h, prop: LD.propOf(L, g.k), ok: LD.fits(L, g.k, X, y, g.id) }; T.current.ghost = G; st.current.ghost = G; setGhost(G) }
  const take = (g) => { sfx('open'); setPanel(null); setLay(null); setTool('build'); const s = st.current, a = s.me; let at = [Math.floor(a.x / 32), Math.floor(a.y / 32) + 1]; const L = land(), t = THING[g.k]; out: for (let r = 1; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = Math.floor(a.x / 32) + i, y = Math.floor(a.y / 32) + j; if (LD.fits(L, g.k, x, y, g.id)) { at = [x + Math.floor((t.w - 1) / 2), y]; break out } } s.let(); ghostAt(g, ...at); fresh() }
  const lift = (id) => { const L = land(), b = L.b[id]; if (!b) return; T.current.ghost = { id }; sfx('open'); st.current.let(); ghostAt({ id, k: b.k, was: 1 }, b.x + Math.floor((THING[b.k].w - 1) / 2), b.y); fresh() }
  const endGhost = () => { T.current.ghost = null; st.current.ghost = null; setGhost(null); fresh() }
  const setDown = () => { const g = T.current.ghost; if (!g?.ok) { sfx('error'); say('ตรงนี้วางไม่ได้ เลื่อนไปที่โล่ง'); return } const t = Date.now(), r = run([g.id ? { k: 'move', id: g.id, x: g.x, y: g.y, t } : { k: 'build', s: g.k, id: `${t.toString(36)}b`, x: g.x, y: g.y, t }]); if (!r) { sfx('error'); say('ของไม่พอ'); return } sfx('build'); st.current.dust((g.x + g.w / 2) * 32, (g.y + 1) * 32, 14, '#c9b79c'); endGhost(); st.current.unstick?.(); redraw() }
  const shelve = () => { const g = T.current.ghost; if (g?.id && run([{ k: 'store', id: g.id, t: Date.now() }])) { sfx('bag_in'); say(`เก็บ${THING[g.k].th}เข้าโรงแล้ว`) } endGhost(); redraw() }
  const pickTool = (k) => { sfx('tap'); if (T.current.ghost) endGhost(); setLay(null); if (k === 'seed' && (tool === 'seed' || !seed)) setPanel({ k: 'seeds' }); if (k === 'build') setPanel({ k: 'build' }); setTool(k) }
  /** a deed from a page */
  const act = (ops, sound) => { const r = run(ops.map((o) => ({ t: Date.now(), ...o }))); if (!r) { sfx('error'); return null } sfx(sound); const o = r.out[0], k = ops[0].k; if (k === 'hand') { sfx('perfect'); say(`${o.heart ? 'ได้หัวใจ และ' : 'ได้'}ของขอบคุณแล้ว`, { ms: 2600 }) } if (k === 'lot') { setPanel(null); say(`ที่ดิน${LOTS[ops[0].id].th}เป็นของเราแล้ว`, { ms: 3200 }) } if (k === 'house') say('บ้านใหญ่ขึ้นแล้ว', { ms: 3000 }); if (k === 'cook') say(`ได้${nameOf(ops[0].s)} ${o.n} จาน`, { good: ops[0].s }); flush(); return r }

  /* ---------- using what stands there ---------- */
  const use = useRef(null); use.current = (e) => {
    const s = st.current; if (!e?.act || s.paused || s.rod || T.current.ghost) return; s.let(); if (e.water) { flush(); setFish(e.water); return } sfx('open'); if (e.lot) setPanel({ k: 'lot', id: e.lot }); else if (e.use === 'tank' || e.use === 'green') { flush(); setFull(e.use) } else setPanel({ k: e.use })
  }
  const esc = useRef(null); esc.current = () => { if (full) return; if (panel) setPanel(null); else if (ghost) endGhost(); else if (lay) { setLay(null); setTool('hand') } else if (tool !== 'hand') setTool('hand'); else leave() }
  const leave = () => { flush(); onClose() }
  const zoom = (d) => { const s = st.current; if (!s) return; const v = s.nearer(d); setZoomN(v); try { localStorage.setItem('wk_zoom', String(v)) } catch { /* private window */ } }, zoomR = useRef(null); zoomR.current = zoom
  const nearR = useRef(null); nearR.current = near; const wholeR = useRef(null); wholeR.current = whole; const toolR = useRef(null); toolR.current = pickTool; const downR = useRef(null); downR.current = setDown

  /* ---------- start and stop ---------- */
  useEffect(() => {
    alive.current = true; const first = !rpg.farm.land?.t; if (!first && Object.keys(rpg.farm.herb?.plots || {}).length) rpg.landIn(); if (first) { rpg.landIn(); V.current.f = useStore.getState().items.rpg?.data?.farm || rpg.farm; setPanel({ k: 'hello' }) }
    const s = (st.current = new LandStage(cv.current, { actAt: (x, y) => { const a = actAt.current(x, y); if (a?.now) { setTimeout(() => work.current({ ...a, x, y }), 0) } return a }, work: (j) => work.current(j), onGhost: (x, y) => T.current.ghost && ghostAt(T.current.ghost, x, y), onUse: (e) => use.current(e), onNear: (e) => setNear(e), onExit: () => { flush(); onClose(); openWalk('town', { x: 18, y: 31.4 }); return true }, onStuck: () => say('ไปตรงนั้นไม่ได้ มีของขวางอยู่'), onTouch: () => {}, onPick: () => {}, onRest: () => {} }))
    const fit = () => { const r = box.current?.getBoundingClientRect(); if (!r) return; s.size(r.width, r.height, Math.min(3, window.devicePixelRatio || 1)) }; s.zoom = zoomN; fit(); const o = new ResizeObserver(fit); o.observe(box.current); if (import.meta.env.DEV) window.__land = { full: setFull, s, V, R, run, flush, land, LD } // for the browser tests
    let at = { x: 21, y: 6.4 }; try { const q = JSON.parse(localStorage.getItem('ld_at') || 'null'); if (q && spot !== 'gate') at = q } catch { /* none */ } if (spot === 'fish') at = { x: 39, y: 10.95 }; if (spot === 'bed') at = { x: 16.5, y: 12.6 }; if (spot === 'gate') at = { x: 21, y: 2.8 }
    s.doors = MAPS.home.exits.map((e) => ({ e, th: 'เมือง' })); s.load('home', { x: at.x * 32, y: at.y * 32 }, {}); fresh(); { const pet = R.current.pet?.sprite; if (pet) s.pet = { pic: pet, x: s.me.x - 30, y: s.me.y + 8, d: 1, leg: 0 } } setReady(true); if (spot === 'fish' && !first) setTimeout(() => alive.current && setFish('fish'), 500)
    const key = (on) => (e) => { if (e.target.closest?.('input,textarea') || s.rod) return; if (KEYS[e.code]) { if (!on) s.key(KEYS[e.code], false); else if (!s.paused) { e.preventDefault(); s.key(KEYS[e.code], on) } return } if (!on || e.repeat || document.querySelector('.aq-full')) return; if (e.code === 'Escape') { e.preventDefault(); esc.current(); return } if (['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract'].includes(e.code) && !e.ctrlKey && !e.metaKey) { zoomR.current(/Minus|Subtract/.test(e.code) ? -1 : 1); return } if (s.paused) return; if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); toolR.current(TOOLS[+e.code.slice(5) - 1][0]) } else if (['Space', 'KeyE', 'Enter'].includes(e.code)) { if (e.target.closest?.('button') && e.code !== 'KeyE') return; e.preventDefault(); if (T.current.ghost) downR.current(); else if (nearR.current?.act) use.current(nearR.current); else wholeR.current() } }
    const dn = key(true), up = key(false), off = () => s.let(), vis = () => { if (document.hidden) { s.let(); flush(); keep() } }, keep = () => { try { if (s.me) localStorage.setItem('ld_at', JSON.stringify({ x: +(s.me.x / 32).toFixed(2), y: +(s.me.y / 32).toFixed(2) })) } catch { /* private window */ } }
    addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', off); document.addEventListener('visibilitychange', vis); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; const tick = setInterval(() => { if (!document.hidden && !s.paused && !s.rod) fresh() }, 700), theme = pushTheme('meadow')
    return () => { flush(); alive.current = false; keep(); theme?.(); clearInterval(tick); s.stop(); o.disconnect(); removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', off); document.removeEventListener('visibilitychange', vis); document.body.style.overflow = prev }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = st.current, el = top.current; if (!s || !el) return; s.mini = mini.current; const f = () => { s.brow = el.getBoundingClientRect().height; s.sill = window.innerWidth < 900 ? 78 : 84 }; f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [ready, fish]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (st.current) st.current.paused = !!panel || !!full }, [panel, full])
  useEffect(() => { const s = st.current; if (!s) return; const L = land(), on = tool === 'hoe' || tool === 'build' || lay; s.grid = on ? { lots: Object.keys(LOTS).filter((k) => L.lots[k]).map((k) => LOTS[k].r), may: matchMedia('(hover: hover)').matches && !ghost ? (x, y) => !!actAt.current(x, y) : null } : null; if (s.m) fresh() }, [tool, lay, seed, ghost, rpg.farm.land?.lots]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- fingers ---------- */
  const fing = useRef(new Map()), pinch = useRef(null), wheelT = useRef(0), gap = () => { const [a, b] = [...fing.current.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }, lift1 = (e) => { fing.current.delete(e.pointerId); if (fing.current.size < 2) pinch.current = null }, P = (e) => { const r = box.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const touch = { onWheel: (e) => { if (e.ctrlKey || Math.abs(e.deltaY) < 4 || performance.now() - wheelT.current < 260) return; wheelT.current = performance.now(); zoom(e.deltaY < 0 ? 1 : -1) }, onPointerDown: (e) => { if (e.button) return; if (e.pointerType === 'touch') { fing.current.set(e.pointerId, [e.clientX, e.clientY]); if (fing.current.size === 2 && !fish) { pinch.current = gap(); st.current?.let(); return } if (fing.current.size > 2) return } e.currentTarget.setPointerCapture?.(e.pointerId); st.current?.down(...P(e)) }, onPointerMove: (e) => { if (fing.current.has(e.pointerId)) fing.current.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.current) { if (fing.current.size === 2) { const n = gap(), q = n / pinch.current; if (q > 1.28 || q < 0.78) { zoom(q > 1 ? 1 : -1); pinch.current = n } } return } st.current?.move(...P(e)) }, onPointerUp: (e) => { const two = !!pinch.current || fing.current.size > 1; lift1(e); if (two) { st.current?.let(); return } st.current?.up(...P(e)) }, onPointerCancel: (e) => { lift1(e); st.current?.let() } }

  const f = V.current.f, L = land(), now = Date.now(), bag = f.bag || {}, wait = asks(L, now), goal = useMemo(() => goalOf(L), [f.land]), DO = { pick: 'เก็บ', care: 'ดูแล', water: 'รดน้ำ', plant: 'หว่าน', compost: 'ใส่ปุ๋ย' }, S = SHEET[panel?.k], sc = seed && cropOf(seed), own = sc ? L.g[`s:${seed}`] || 0 : 0, magic = rare && sc?.herb && !own ? benchOf(f).it.seed || 0 : 0 // eslint-disable-line react-hooks/exhaustive-deps
  const openBook = (k) => { flush(); setFull(k === 'herb' ? 'herbbook' : 'fishbook') }
  return createPortal(<div className="wk ld" data-testid="land" data-tool={lay ? 'lay' : tool} data-fish={fish ? 1 : undefined} role="dialog" aria-modal="true" aria-label="ที่ดินของเรา">
    <div className="wk-box" ref={box} {...touch}><canvas ref={cv} data-testid="land-canvas" /></div>
    <header className="wk-top" ref={top}><div className="wk-name"><b>Homestead</b><span>ที่ดินของเรา · {purse()} FIAT</span></div>
      <button type="button" onClick={() => { sfx('open'); setPanel({ k: 'orders' }) }} data-testid="land-orders-btn">ORDER{wait > 0 && <i>{wait}</i>}</button><button type="button" onClick={() => { sfx('open'); setPanel({ k: 'bag' }) }} data-testid="land-bag">BAG</button><SoundBtns /><button type="button" className="x" aria-label="ปิด" onClick={leave} data-testid="land-close"><X size={18} /></button></header>
    {!fish && <div className="wk-mini" aria-hidden="true"><canvas ref={mini} /></div>}
    {!fish && <div className="wk-zoom" role="group" aria-label="ซูม" data-town="1"><button type="button" aria-label="ซูมออก" disabled={zoomN <= 0} onClick={() => { sfx('tap'); zoom(-1) }} data-testid="zoom-out">−</button><button type="button" aria-label="ซูมเข้า" disabled={zoomN >= 2} onClick={() => { sfx('tap'); zoom(1) }} data-testid="zoom-in">+</button></div>}
    {goal && !fish && !panel && !ghost && <p className="ld-goal" data-testid="land-goal"><b>NEXT</b>{goal}</p>}
    <div className="wk-toasts" aria-live="polite">{toasts.map((t) => <span key={t.id}>{t.item ? <ItemIcon k={t.item} size={24} /> : t.good ? <Good k={t.good} size={24} /> : t.tool != null ? <Tool i={t.tool} size={24} /> : null}{t.text}</span>)}</div>
    {!fish && !panel && !ghost && near?.act && <button type="button" className="wk-use" onClick={() => use.current(near)} data-testid="land-use">{near.act}<kbd>E</kbd></button>}
    {!fish && !panel && !ghost && !near?.act && job && <button type="button" className="wk-use ld-whole" data-k={job.k} onClick={whole} data-testid="land-whole">{DO[job.k]} {job.n} แปลง<kbd>E</kbd></button>}
    {!fish && !ghost && !lay && <nav className="ld-tools" aria-label="เครื่องมือ">{TOOLS.map(([k, i, th], q) => <button key={k} type="button" aria-pressed={tool === k} onClick={() => pickTool(k)} data-testid={`tool-${k}`}>{k === 'seed' && sc ? <Good k={seed} size={32} /> : <Tool i={i} size={32} />}<span>{k === 'seed' && sc ? (own ? `มี ${own}` : magic ? `ฟรี ${magic}` : `${sc.seed} FIAT`) : k === 'compost' ? `${th} ${L.g.compost || 0}` : th}</span><kbd>{q + 1}</kbd></button>)}</nav>}
    {lay && !fish && <nav className="ld-place"><p><b>{THING[lay].th}</b><small>ลากนิ้ววางเป็นแนว แตะชิ้นเดิมเพื่อเก็บ · {Object.entries(THING[lay].need).map(([k, n]) => `${itemName(k)} ${bag[k] || 0} ใช้ช่องละ ${n}`)}</small></p><button type="button" className="wk-go" onClick={() => { sfx('tap'); setLay(null); setTool('hand') }} data-testid="lay-done">เสร็จแล้ว</button></nav>}
    {ghost && !fish && <nav className="ld-place" data-testid="land-ghost" data-ok={ghost.ok ? 1 : 0}><p><b>{THING[ghost.k]?.th}</b><small>{ghost.ok ? 'ลากไปวางตรงไหนก็ได้' : 'ตรงนี้วางไม่ได้'}</small></p>{ghost.id && ghost.was && !THING[ghost.k].given && <button type="button" className="wk-go alt" onClick={shelve} data-testid="ghost-store">เก็บ</button>}<button type="button" className="wk-go alt" onClick={() => { sfx('close'); endGhost() }} data-testid="ghost-cancel">ยกเลิก</button><button type="button" className="wk-go" disabled={!ghost.ok} onClick={setDown} data-testid="ghost-ok">วาง</button></nav>}
    {fish && st.current && <Fishing rpg={rpg} stage={st.current} spot={WATERS[fish]} place="home" away={!!full || !!panel} onBook={() => openBook('fish')} onClose={() => { sfx('close'); const s = st.current; s.me.x = WATERS[fish].x; s.me.y = WATERS[fish].y; setFish(null); setTimeout(fresh, 60) }} />}
    {panel && S && <div className="wk-sheet" data-k={panel.k} data-testid={`sheet-${panel.k}`} onClick={(e) => e.target === e.currentTarget && setPanel(null)}><div className="wk-card ld-card"><header><h2>{S[0]}<small>{S[1]}</small></h2><button type="button" className="x" aria-label="ปิด" onClick={() => setPanel(null)} data-testid="land-sheet-x"><X size={18} /></button></header>
      {panel.k === 'hello' && <div data-testid="land-hello"><p className="wk-say">ศาลากลางยกที่รกข้างเมืองให้ผืนแรก สวนกับท่าตกปลาเดิมย้ายมาอยู่ที่นี่แล้ว{Object.values(L.c).some((c) => c.p) ? ' ต้นที่ปลูกค้างไว้ก็มาด้วย เวลาที่เหลือเท่าเดิม' : ''}</p><ol className="ld-how"><li><Tool i={8} size={34} /><span><b>มือ</b>แตะแปลงแล้วเขาทำสิ่งที่ต้นนั้นต้องการเอง ลากนิ้วทำทีละแถว</span></li><li><Tool i={0} size={34} /><span><b>จอบ</b>ลากบนหญ้าให้เป็นแปลงใหม่ ตรงไหนก็ได้ในที่ของเรา</span></li><li><Tool i={9} size={34} /><span><b>สร้าง</b>ครัว บ่อน้ำ รั้ว ของแต่งบ้าน วางเอง ย้ายเองได้ตลอด</span></li></ol><p className="wk-note">ไม่มีอะไรตาย ไม่มีงานบังคับ ระหว่างอยู่ที่นี่ทีมยังออกล่า Idle ต่อ</p><button type="button" className="wk-go wide" onClick={() => { sfx('tap'); setPanel(null) }} data-testid="hello-ok">ไปดูที่ดิน</button></div>}
      {panel.k === 'seeds' && <Seeds L={L} farm={f} purse={purse()} sel={seed} rare={rare} onRare={setRare} onPick={(k) => { setSeed(k); setTool('seed'); setPanel(null); say(`ลากผ่านแปลงว่างเพื่อหว่าน${cropOf(k).th} โต ${span(cropOf(k).ms)}`, { good: k, ms: 2800 }) }} />}
      {panel.k === 'build' && <Build L={L} bag={bag} purse={purse()} onTake={take} onMany={(k) => { sfx('tap'); setPanel(null); setLay(k); setTool('build') }} />}
      {panel.k === 'cook' && <Kitchen L={L} farm={f} act={act} />}{panel.k === 'orders' && <Orders rpg={rpg} L={L} farm={f} act={act} now={now} />}{panel.k === 'sell' && <Sell L={L} farm={f} act={act} />}{panel.k === 'compost' && <Compost L={L} farm={f} act={act} />}
      {panel.k === 'house' && <House rpg={rpg} L={L} farm={f} bag={bag} purse={purse()} act={act} onBook={openBook} />}{panel.k === 'lot' && <Lot id={panel.id} L={L} purse={purse()} act={act} />}{panel.k === 'bag' && <Basket L={L} farm={f} />}
    </div></div>}
    <Suspense fallback={null}>{full === 'tank' && <Aquarium rpg={rpg} onClose={() => setFull(null)} />}{full === 'green' && <Greenhouse rpg={rpg} onClose={() => setFull(null)} />}{full === 'herbbook' && <HerbBookPage hb={{ plots: {}, inv: {}, found: {}, ...(rpg.farm.herb || {}) }} onClose={() => setFull(null)} />}{full === 'fishbook' && <FishBookPage rpg={rpg} pd={{ fish: {}, dex: {}, pity: {}, ...(rpg.farm.pond || {}) }} onClose={() => setFull(null)} onGiant={(z) => setFull({ z })} />}{full?.z && <Giant rpg={rpg} z={full.z} onClose={() => setFull('fishbook')} />}</Suspense>
  </div>, document.body)
}

