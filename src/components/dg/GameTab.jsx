/**
 * The Digital Gate world (owner 24 Dec 2026): walk the maps, fight where you meet, follow the story, farm gear, let the
 * town grow. Only Digimon from his own book fight for him; the ones met on the way can move into the town but are not
 * playable. V42 gives formulas and numbers only. This file joins the pieces: what stands where (entities), what
 * touching it does, and what a win brings. Rules: lib/dg/world.js · land: lib/dg/maps.js · words: private pack.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Mon, Bar, Cel, standSize } from './shared'
import { useGame } from './useGame'
import GateSheet from './GateSheet'
import WorldMap from './WorldMap'
import Fight from './Fight'
import { zoomOf, halfOf } from './Field'
import Talk from './Talk'
import Power from './Power'
import { Ico } from './Hero'
import Loot, { GearShow, Compare, against } from './Loot'
import { Sheet, Got, GearCard, GearPage, Smith, Kitchen, Shop, Yard, Wardrobe, Stage, ClockTower, Onsen, LostRoom, PostOffice, KiteLoft, PhotoRoom, Passive, HuntBook, Journal, MapPage, Bag, Asks, Cost, Thing } from './Panels'
import { stageNow } from '../../lib/heroStage'
import * as G from '../../lib/dg/game'
import * as W from '../../lib/dg/world'
import * as D from '../../lib/dg/deeds'
import { MAPS, PROP, NODES, PEOPLE_AT, inEra, TRAILS, shutGates, exitShut, wayTo, exitSpot, build, tidal, findPath, walkable, homes, iceHint } from '../../lib/dg/maps'
import { fanHint, roofAt, prime } from '../../lib/dg/wind'
import { timeline } from '../../lib/dg/book'
import { isNight } from '../../lib/timeOfDay'
import { sfx } from '../../lib/sfx'
import { LANDS, all } from '../../lib/dg/lands'
import { startAt } from '../../lib/dg/start.js'
import { railsOf, spotAt } from '../../lib/dg/rails.js'
import { hint as machineHint, flipSpot, hasMachines } from '../../lib/dg/zones'
import { light, way, doorGates } from '../../lib/dg/light'
import Photo from './Photo'
import { pushTheme } from '../../lib/music'
import { floatText, rewardPop, banner, fly, motionOn } from '../../lib/juice'
import * as fx from '../../lib/fx'

const TABS = [['team', '⚔️ คู่หู'], ['gear', '🛡️ อุปกรณ์'], ['bag', '🎒 กระเป๋า'], ['wear', '👕 ชุด'], ['book', '📖 สมุดล่า'], ['story', '📜 เรื่องราว'], ['map', '🗺️ แผนที่']]
const px = (p) => ({ x: p[0] * 32, y: p[1] * 32 })
/** what somebody carries, by the thing they look for (dg_loads.png) */
const LOAD = { m_chip: 0, m_vine: 1, m_dew: 2, m_rail: 3, m_shell: 4, m_drift: 3, m_coal: 5, m_wool: 6, coins: 7, m_bell: 3, m_cog: 3, m_plate: 3, m_ribbon: 6, m_wire: 3, m_feather: 6, m_stamp: 7 }, CART = [21.4, 10], PAW = [[4, 6, 5, 4], [2, 3, 2, 2], [5, 1, 2, 2], [8, 1, 2, 2], [10, 4, 2, 2]]
/** prints on the ground, toes ahead: four steps towards the next sign */
const Paws = ({ way, z, dim }) => <svg className="dw-paws" width={112 * z} height={112 * z} viewBox="-56 -56 112 112" shapeRendering="crispEdges" style={{ marginLeft: -56 * z, marginTop: -56 * z }} aria-hidden="true">{[0, 1, 2, 3].map((i) => <g key={i} transform={`rotate(${Math.round((way * 180) / Math.PI / 15) * 15 + 90}) translate(${i % 2 ? 1 : -13} ${-24 - i * 11})`}>{PAW.map(([x, y, w, h]) => <rect key={`${x}${y}`} x={x * 1.15} y={y * 1.15} width={w * 1.15} height={h * 1.15} fill={dim ? '#c9f2c0' : '#3b1d0c'} />)}</g>)}</svg>
/** the later lands: what is repaired where, and what the road picks up on its way */
const FIX = all('fix'), TRAIL = { t7: { ico: 'k_card', act: 'เก็บบัตรตอก', th: 'บัตรตอกเวลา', got: 'บัตรตอก' }, t8: { ico: 'm_photo', act: 'เก็บรูปถ่าย', th: 'รูปถ่ายที่ปลิวมา', got: 'รูปถ่าย' }, t9: { ico: 'm_paper', act: 'เก็บหน้าหนังสือ', th: 'หน้าหนังสือที่หายไป', got: 'หน้าหนังสือ' }, t10: { ico: 'k_gold', act: 'เก็บตั๋วทอง', th: 'ตั๋วทองใบหนึ่ง', got: 'ตั๋วทอง' } }
const CASE = [['แดง', '#f87171'], ['น้ำเงิน', '#60a5fa'], ['เหลือง', '#fde047']], LAMP_PROP = ['lampr', 'lampb', 'lampy']
const hash2 = (s) => [...s].reduce((a, c) => a * 7 + c.charCodeAt(0), 0)
const AWAY = 80e3 // a beaten wild one stays away this long
/** where he stood last, on this device: another tab of the Gate, a reload or tomorrow starts there again */
const POS = 'lq.dg.pos'
const lastPos = (g) => { let l = null; try { l = JSON.parse(localStorage.getItem(POS)) } catch { /* private mode */ } return startAt(g, [l, g.w.pos]) }

/** a fight on a roof stands on the roof: the field moves to where the most feet have something under them */
function footing(m, f, half) {
  let best = null
  for (let dy = -80; dy <= 80; dy += 8) for (let dx = -96; dx <= 96; dx += 16) { let n = 0; for (const i of [-0.95, -0.6, -0.25, 0.3, 0.6, 0.9]) for (const j of [-22, 6, 34]) if ((m.g[Math.floor((f.y + dy + j) / 32)]?.[Math.floor((f.x + dx + i * half) / 32)] ?? 'v') !== 'v') n++; const v = n * 14 - Math.hypot(dx, dy) / 6; if (!best || v > best[0]) best = [v, dx, dy] }
  return { x: f.x + best[1], y: f.y + best[2] }
}
/** the clock of the race, on its own so that the map is not drawn ten times a second */
function RaceClock({ race, secs, of, onOut }) {
  const [t, setT] = useState(secs), out = useRef(onOut); out.current = onOut
  useEffect(() => { const i = setInterval(() => { const l = secs - (Date.now() - race.at) / 1000; setT(Math.min(secs, Math.max(0, l))); if (l <= 0) { clearInterval(i); out.current() } }, 100); return () => clearInterval(i) }, [race.at, secs])
  return <div className={`dw-race ${t < 6 ? 'hot' : ''}`} data-testid="dw-race"><b>{t.toFixed(1)}</b><span>🚩 {race.i}/{of}</span></div>
}

/** the first four lands open with a wide picture too, as the later ones do */
const OPENS = { s1: ['pic1', 'ป่ารางเก่า รถไฟไม่ผ่านมานานแล้ว แต่รางยังอยู่ครบทุกเส้น'], s13: ['pic2', 'ชายฝั่งเมื่อวาน นาฬิกาที่ท่าเรือเดินช้ากว่าคลื่นอยู่เสมอ'], s22: ['pic3', 'หุบเขาที่หิมะไม่เคยหยุด ทะเลสาบใสจนเห็นดาวสองชั้น'], s32: ['pic4', 'เมืองบนหลังคา จดหมายปลิวอยู่บนฟ้า แต่ไม่มีลมสักนิด'] }
const scene = (pack, id) => { const l = pack?.scenes[id], o = OPENS[id]; return l && o && l[0]?.[0] !== '!' ? [['!', o[0]], ['-', o[1]], ['!', 'picoff'], ...l] : l }
/** what a heap looks like when it is broken: [thing, size] */
const LOOSE = { logs: ['splint', 1], rubble: ['chips', 1], pillar: ['pillar0', 1], target: ['ball', 0.55] }

export default function GameTab({ ctx, goDevices, plugDevice, clearPlug }) {
  const { book, img, mine, models } = ctx, { world, game: g, update, err, sync } = useGame({ mine, models })
  const [map, setMap] = useState('town'), [start, setStart] = useState({ x: 17.5 * 32, y: 13 * 32, key: 1 }), [talk, setTalk] = useState(null), [panel, setPanel] = useState(null), [fight, setFight] = useState(null), [won, setWon] = useState(null), [toast, setToast] = useState(null), [plug, setPlug] = useState(!!plugDevice), [tick, setTick] = useState(0), [fade, setFade] = useState(null), [enc, setEnc] = useState(0), [race, setRace] = useState(null), [pause, setPause] = useState(false), [load, setLoad] = useState(null), [trail, setTrail] = useState(null), [lit, setLit] = useState(null), [dug, setDug] = useState(null), [drop, setDrop] = useState(null), [crew, setCrew] = useState(null), [turned, setTurned] = useState({}), [tails, setTails] = useState(null), [era, setEra] = useState(1), [sky, setSkies] = useState({}), [car, setCar] = useState(null), [balls, setBalls] = useState({}), [rush, setRush] = useState(null)
  const api = useRef(null), hud = useRef(null), [hudEl, setHud] = useState(null), away = useRef({}), begun = useRef(false), nth = useRef(1), gone = useRef(null), placed = useRef(false), here = useRef('town'), menuBtn = useRef(null), moving = useRef(false), hint = useRef({ k: '', t: 0 }), lap = useRef(null)
  // the ways through the air are worked out between two pictures, a few milliseconds each
  useEffect(() => { if (!MAPS[map].fans) return; const m = build(map); let t = 0; const go1 = () => { if (prime(m)) setTick((n) => n + 1); else t = setTimeout(go1, 12) }; t = setTimeout(go1, 400); return () => clearTimeout(t) }, [map])
  const [named, setNamed] = useState(1); useEffect(() => { const t = setTimeout(() => setNamed(start.key), 2700); return () => clearTimeout(t) }, [start.key]) // the name of a place is shown when he comes in, not after every fight
  const stage = stageNow(), night = isNight(), now = Date.now()
  const byId = useMemo(() => Object.fromEntries(mine.lives.map((l) => [l.id, l])), [mine.lives])
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 5000); return () => clearInterval(t) }, [])
  useEffect(() => { if (plugDevice) setPlug(true) }, [plugDevice])
  useEffect(() => pushTheme(fight ? 'battle' : MAPS[map].safe ? 'town' : 'field'), [!!fight, map]) // eslint-disable-line react-hooks/exhaustive-deps
  const pack = world?.pack, say = useCallback((id, after, fill) => { const l = scene(pack, id); if (l) setTalk({ id, lines: l, after, fill }); else after?.() }, [pack])
  // back to where he stood; and remember it every second and when this page is left
  if (g && !placed.current) { placed.current = true; const p = lastPos(g); if (p && g.w.done.pro) { here.current = p.m; setMap(p.m); setStart({ x: p.x, y: p.y, key: 1 }) } }
  /** what a deed of the later lands stands at: kept over the maps until it is done or its hours are over */
  const setSky = (k, v = null) => setSkies((s) => ({ ...s, [k]: v }))
  const rushRef = useRef(null), asked = useRef(null), rushOnNow = !!rush; useEffect(() => { if (!rushOnNow) return; const t = setInterval(() => setRush((q) => { const c = api.current?.clk(); if (!q || !(c > q.t + 4.6)) return q; sfx('sink'); return q.i + 1 < q.list.length ? { ...q, i: q.i + 1, t: c + 0.26 } : null }), 120); return () => clearInterval(t) }, [rushOnNow])
  // the sea turned (by him or by another device) or he went elsewhere: what was in the sand is gone; his own low tide brings new ones
  const seaNow = g?.w?.tide; useEffect(() => { setRush(null); if (seaNow || asked.current !== map) return; asked.current = null; const t = setTimeout(() => rushRef.current?.(), 750); return () => clearTimeout(t) }, [seaNow, map])
  const beatOf = useRef(null); useEffect(() => { beatOf.current?.() }, [tick])
  const flipRef = useRef(null), [flash9, setFlash9] = useState(0)
  useEffect(() => { const k = (e) => { if (e.code === 'KeyQ' && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) flipRef.current?.() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const inFight = useRef(false); inFight.current = !!fight
  useEffect(() => {
    const keep = () => { const p = api.current?.at(); if (p && placed.current && !inFight.current && !moving.current) try { localStorage.setItem(POS, JSON.stringify({ m: here.current, x: Math.round(p.x), y: Math.round(p.y), t: Date.now() })) } catch { /* private mode */ } }
    const t = setInterval(keep, 1000); window.addEventListener('pagehide', keep); return () => { clearInterval(t); window.removeEventListener('pagehide', keep); keep() }
  }, [])
  // the first night: the two tickets
  useEffect(() => { if (!g || !pack || begun.current) return; begun.current = true; if (!g.w.done.pro) say('pro', () => { update((x) => W.flag(x, 'pro')); banner(MAPS.town.th, { sub: pack.regions[0].part, tone: 'blue', at: hud.current || document.body, ms: 1900 }) }) }, [g, pack, say, update])
  if (err) return <div className="dg-load"><b>เปิดประตูไม่ได้</b><small>{err}</small></div>
  if (!world || !g) return <div className="dg-load" data-testid="dg-game-load"><b>กำลังต่อสัญญาณ…</b></div>

  const { prof, items, cast } = world, w = g.w, step = Math.min(W.END, w.step), team = W.teamW(g, mine.lives, prof, step >= 2 || w.done.s1 ? pack.guest : null), me = team[0], guest = !!me?.guest, lv = G.levelOf(g.xp[g.partner])
  const tide = MAPS[map].twin ? era : w.tide
  const old = G.residents(g).map((id) => ({ id, key: timeline(byId[id] || {}).at(-1)?.data.key })).filter((x) => x.key), nameOf = (k) => prof[k]?.name || book.byKey[k]?.name || '', P = old.length ? { ...pack.people, FIRST: { ...pack.people.FIRST, name: nameOf(old[0].key), key: old[0].key, sha256: book.art(old[0].key) } } : pack.people
  const talkTo = (id, i) => { const L = (pack.talk[id] || []).filter(([s]) => s <= step), last = L.filter(([s]) => s === L.at(-1)?.[0]); return last.length ? last[i % last.length][1] : '…' }
  const flash = (t) => { setToast({ ...t, k: Math.random() }); clearTimeout(gone.current); gone.current = setTimeout(() => setToast(null), t.ms || 3400) }
  /** a moment to look at something before the scene goes on: nobody may attack meanwhile */
  const later = (ms, fn) => { setPause(true); setTimeout(() => { setPause(false); fn() }, ms) }
  const show = (title, got, gx = g) => flash({ title, got, gear: gx.w.gear })
  const wearer = guest ? 'guest' : g.partner
  /** something was won, found or given at a place on the map: it is his already; it falls there and goes into the bag. A rare piece is held up afterwards */
  const pour = (at, title, got, gx, { gear = got.gear ? [got.gear] : [], note, sure = null, then, more } = {}) => {
    const fine = gear.filter((id) => gx.w.gear[id]?.r >= 2), plain = gear.find((id) => gx.w.gear[id]?.r < 2), big = fine.length || more; setDrop({ k: Math.random(), at: { x: at.x, y: at.y }, got, gear, bag: gx.w.gear })
    flash({ title, got: Object.fromEntries(Object.entries(got).filter(([k]) => k !== 'gear')), gear: gx.w.gear, sure, note, id: plain, ms: plain ? 7000 : 3400 })
    if (big) later(motionOn().full ? 1500 : 250, () => { setToast(null); setWon({ ...more, title, gear: fine, plain, got, after: then }) }); else if (then) later(motionOn().full ? 1100 : 200, then)
  }
  /** an iris closes on him and opens again in the next place */
  const iris = () => { const r = api.current?.hero()?.getBoundingClientRect(), h = hud.current?.getBoundingClientRect(); return r && h ? { x: r.left - h.left, y: r.top - h.top - 50 } : { x: innerWidth / 2, y: innerHeight / 2 } }
  const go = (to, x, y) => { if (moving.current) return; if (race) { lap.current = null; setRace(null) } if (load?.kind === 'fire' || load?.kind === 'case') setLoad(null); setTurned({}); setCar(null); setBalls({}); setRush(null); setDug(null); setDrop(null); setToast(null); moving.current = true; setFade({ ...iris(), way: 'out' }); sfx('whoosh'); setTimeout(() => { here.current = to; setMap(to); setEra(1); setStart({ x: x * 32, y: y * 32, key: ++nth.current }); update((q) => { const n = structuredClone(q); n.w.seen[to] = 1; n.w.pos = { m: to, x: x * 32, y: y * 32, t: Date.now() }; return n }); setTimeout(() => { moving.current = false; setFade({ ...iris(), way: 'in' }); sfx('open'); setTimeout(() => setFade((f) => (f?.way === 'in' ? null : f)), 480) }, 60) }, motionOn().full ? 330 : 60) }
  /** what he picked up flies into the menu */
  const collect = (el, got) => { const to = menuBtn.current; if (!to || !el) return; Object.keys(got).filter((k) => k !== 'gear' && k !== 'head').forEach((k, i) => { for (let j = 0; j < Math.min(3, got[k] || 1); j++) setTimeout(() => fly(el, to, '✦', { node: W.ICONS.includes(k) ? <Ico id={k} size={30} /> : null, size: 30, ms: 620, onArrive: () => { sfx('coin'); to.animate?.([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 180 }) } }), i * 90 + j * 70) }) }

  /* ---------- what stands here ---------- */
  const fit = (sha, key) => standSize(img[sha] || '', ['V', 'VI', 'VI+'].includes(prof[key]?.stage) ? 1.15 : 1)
  const ents = [], ask = (id) => { const s = W.STEPS[step]; return s.who === id ? 'ask' : null }
  const person = (id, p, extra = {}) => { const d = P[id], sz = d.human ? 70 : fit(d.sha256, d.key); ents.push({ key: id, type: 'person', id, ...px(p), sha: d.sha256, size: sz, top: d.human ? 58 : sz - 2, name: d.name, act: 'คุย', th: d.name, reachY: 18, ...extra }) }
  for (const { id, i } of W.peopleOn(g, map, era)) {
    const k = Object.keys(W.SIDE).find((q) => (W.SIDE[q].who === id || W.SIDE[q].to?.[1] === id) && step >= W.SIDE[q].from && w.q[q]?.s !== 2 && (W.SIDE[q].at === map || W.SIDE[q].to?.[0] === map)), q = k && w.q[k], S = k && W.SIDE[k]
    const side = !k ? null : S.to?.[1] === id ? (q ? 'done' : null) : !q ? 'ask' : S.kind === 'bring' && W.can(g, S.need) ? 'done' : S.goal && q.n >= S.goal ? 'done' : 'wait'
    person(id, PEOPLE_AT[map][i], { mark: ask(id) || side, side: ask(id) ? null : k })
  }
  if (map === 'town') {
    for (const k of W.openLots(g)) { const p = MAPS.town.lots[k], st = crew?.k === k ? 'ready' : W.lotState(g, k), main = W.STEPS[step].lot === k; ents.push({ key: `lot_${k}`, type: 'lot', lot: k, ...px(p), prop: st === 'open' ? `b_${k}` : 'b_ruin', top: 96, name: st === 'ruin' ? null : W.LOTS[k].th, mark: st === 'ready' || main ? 'ask' : null, act: st === 'open' ? 'เข้าไป' : 'ดูตู้รถร้าง', th: W.LOTS[k].th, reachY: 20, wide: 26 }) }
    MAPS.town.lamps.forEach((p, i) => ents.push({ key: `lamp${i}`, type: 'deco', ...px(p), prop: w.res.R7 ? 'lamp1' : 'lamp0', th: 'เสาไฟ', act: 'ดู', deep: 999 }))
    const n = W.jobRounds(g, now), at0 = [CART[0] * 32 - 30, CART[1] * 32 + 26]; if (w.jobsAt) ents.push({ key: 'store', type: 'store', ...px(CART), node: <Cel key={n ? 1 : 0} sheet="cart" i={n ? 0 : 1} k={(api.current?.z || 1.6) * 0.8} className={`dw-wagon ${n ? 'in' : ''}`} />, solid: [36, 14], top: 62, wide: 16, name: n ? `ของมาแล้ว ${n} รอบ` : null, mark: n ? 'done' : null, act: n ? 'ขนของลง' : 'ดูตู้สินค้า', prio: n ? 60 : 0, th: 'ตู้สินค้าของเมือง' })
    ents.push({ key: 'board', type: 'board', ...px([13.4, 9.2]), prop: 'sign', act: 'ดูคำขอ', th: 'กระดานคำขอ', top: 50, name: (g.week?.list || []).some((r) => !r.done && r.n >= r.goal) ? 'รับรางวัลคำขอ' : null })
    ents.push({ key: 'station', type: 'station', ...px([17, 7.4]), act: 'ดูประตูสถานี', th: 'สถานี', wide: 10 })
    const spots = homes(); let hn = 0; old.slice(-10).forEach((o, i) => { const c = spots[hn++ % spots.length]; ents.push({ key: `old_${o.id}`, type: 'folk', life: o.id, x: c[0] * 32, y: c[1] * 32, r: 1.8, sha: book.art(o.key), size: fit(book.art(o.key), o.key), act: 'คุย', th: nameOf(o.key), name: nameOf(o.key), top: 50, ...(w.jobsAt ? { haul: [at0[0] - 14 + i * 13, at0[1] + (i % 2) * 9], load: i % 8, from: n && i < 3 ? [(32.4 - i * 1.3) * 32, 12.2 * 32] : null } : {}) }) })
    Object.keys(w.res).filter((r) => P[r] && !crew?.who.includes(r)).forEach((r) => { const L = Object.entries(W.LOTS).find(([, x]) => x.res === r), at = L && w.lots[L[0]] ? MAPS.town.lots[L[0]] : null, sz = fit(P[r].sha256, P[r].key), c = at ? [at[0] + (at[0] < 17 ? 2.7 : -2.7), at[1] + 0.9] : spots[hn++ % spots.length]; ents.push({ key: `res_${r}`, type: 'folk', res: r, x: c[0] * 32, y: c[1] * 32, r: at ? 0.7 : 1.8, sha: P[r].sha256, size: sz, act: 'คุย', th: P[r].name, name: P[r].name, top: sz - 4, ...(W.JOB[r] && w.jobsAt ? { haul: [at0[0] + (hash2(r) % 5) * 15, at0[1] + (hash2(r) % 2) * 9], load: LOAD[W.JOB[r]] ?? 2 } : {}) }) })
    if (crew) { const p = MAPS.town.lots[crew.k]; crew.who.forEach((r, i) => ents.push({ key: `crew${i}`, type: 'crew', x: (p[0] + (i ? 1.5 : -1.5)) * 32, y: (p[1] + 0.9) * 32, sha: P[r].sha256, right: !i, size: fit(P[r].sha256, P[r].key) })); ents.push({ key: 'plank', type: 'deco', x: p[0] * 32, y: (p[1] + 0.7) * 32, node: <Cel sheet="bits" i={7} k={(api.current?.z || 1.6) * 0.8} />, deep: 999 }) }
  }
  const M = MAPS[map], turns = M.mirrors ? W.mirrorsTurn(g) : W.leversTurn(g), busy0 = !!(talk || panel || fight || won)
  ;(M.nodes || []).forEach(([k, x, y, e], i) => { if (!inEra([e], era)) return; const key = `${map}:${i}`, ok = W.nodeReady(g, key, now); if (LOOSE[k]) { ents.push({ key: `n${i}`, type: 'heap', kind: k, nk: key, x: x * 32, y: y * 32 + (M.rails ? 12 : 0), prop: ok ? `n_${k}` : LOOSE[k][0], k: ok ? 1 : LOOSE[k][1], low: !ok, act: ok ? 'ดู' : null, th: NODES[k].th, reachY: 12 }); return }
    ents.push({ key: `n${i}`, type: 'node', kind: k, nk: key, x: x * 32, y: y * 32, prop: `n_${k}`, off: !ok, act: ok ? 'เก็บ' : null, th: NODES[k].th, reachY: 12 }) })
  // the hand car of the forest, the snowballs, the bubbles in the wet sand
  const rail = M.rails && railsOf(build(map, tide)), heap0 = M.old?.[0] ?? 0, heaps = rail && rail.heaps.map((h) => ({ ...h, nk: `${map}:${heap0 + h.i}`, key: `n${heap0 + h.i}` })).filter((h) => W.nodeReady(g, h.nk, now))
  if (rail && car !== 'on') { const at = car || { e: rail.E.findIndex((e) => e.a === rail.at || e.b === rail.at), u: rail.E.find((e) => e.a === rail.at || e.b === rail.at).a === rail.at ? 0 : 1e9 }, q = spotAt(rail, at.e, at.u); ents.push({ key: 'car', type: 'car', at: { e: at.e, u: Math.min(at.u, rail.E[at.e].len) }, x: q.x, y: q.y + 10, prop: Math.abs(q.dx) > 0.5 ? 'car0' : 'carf0', act: load ? null : 'ขึ้นรถโยก', name: car || w.done.car ? null : 'รถโยก', mark: w.done.car ? null : 'wait', prio: 20, th: 'รถโยก', top: 48, reachY: 22, wide: 10 }) }
  ;(M.balls || []).forEach(([x, y], i) => { if (!balls[`ball${i}`]) ents.push({ key: `ball${i}`, type: 'ball', x: x * 32, y: y * 32, prop: 'ball', act: 'ดีดก้อนหิมะ', name: w.done.ball ? null : 'ก้อนหิมะ', mark: w.done.ball ? null : 'wait', prio: 10, th: 'ก้อนหิมะ', top: 36, reachY: 14, solid: [12, 8] }) })
  const throws = M.balls && ents.filter((e) => e.type === 'heap' && !e.low).map((e) => ({ key: e.key, x: e.x, y: e.y - 6, w: 15 }))
  if (rush && rush.m === map && rush.list[rush.i]) { const [x, y] = rush.list[rush.i]; ents.push({ key: `clam${rush.i}`, type: 'clam', i: rush.i, x: x * 32, y: y * 32, prop: 'bubbles', k: 1.15, low: true, pass: true, act: null, mark: 'ask', th: 'ฟองในทราย', top: 26, reachY: 0 }) }
  ;(M.chests || []).forEach(([id, x, y, e]) => inEra([e], era) && ents.push({ key: id, type: 'chest', x: x * 32, y: y * 32, chest: true, open: !!w.done[id], act: w.done[id] ? 'หีบว่าง' : 'เปิดหีบ', th: 'หีบ', reachY: 14 }))
  ;(M.wild || []).forEach(([f, x, y, r, when], i) => { const key = `w${i}`, F = W.FOES[f]; if (!inEra([when], era) || (when === 'night' && !night) || step < (W.STORY_FOE[f] || 0) || (f === 'F5' && step < 2)) return; if (away.current[`${map}:${key}`] > now) return; ents.push({ key, type: 'wild', foe: f, x: x * 32, y: y * 32, r, boss: when === 'boss', sha: cast[f].sha256, size: fit(cast[f].sha256, cast[f].key) + (F.elite ? 12 : 0), th: prof[cast[f].key].name, name: F.elite ? prof[cast[f].key].name : null, top: 66, mark: W.STORY_FOE[f] === step ? 'ask' : null, calm: !!me && !guest && lv.L > 3 + F.ch * 4 }) })
  if (map === 'edge' && step === 1 && w.done.s1) ents.push({ key: 'f1', type: 'wild', foe: 'F1', x: 15.6 * 32, y: 9.6 * 32, r: 1, boss: true, sha: cast.F1.sha256, size: 54, th: '?', mark: 'ask', top: 50 })
  for (const [b, B] of Object.entries(W.BOSS)) if (B.map === map && step >= B.step && !(away.current[`boss:${b}`] > now)) { const nm = prof[cast[b].key].name, fresh = step === B.step; ents.push({ key: b.toLowerCase(), type: fresh ? 'wild' : 'rematch', foe: b, boss: true, x: B.x * 32, y: B.y * 32, r: 0, sha: cast[b].sha256, size: B.size, th: nm, name: fresh ? '???' : `ซ้อมกับ ${nm}`, mark: fresh ? 'ask' : null, act: 'ท้าสู้', top: 80 }) }
  // the wheels that turn the tide
  ;(M.wheels || []).forEach(([x, y], i) => { const first = map === 'port' && step === 15; ents.push({ key: `wheel${i}`, type: 'wheel', gate: first ? 'wheel' : null, x: x * 32, y: y * 32, prop: 'wheel', act: W.wheelsWork(g) ? (w.tide ? 'ปล่อยน้ำลง' : 'ปล่อยน้ำขึ้น') : first ? 'ซ่อมกังหัน' : 'ดูกังหัน', th: 'กังหันคุมน้ำ', mark: first ? 'ask' : null, top: 52, reachY: 12 }) })
  const more = D.deedReady(g, 'stars', D.since(sky.stars, now)) && map === D.STAR_MAP ? D.starsAt(D.since(sky.stars, now)) : null, m9 = M.rays ? build(map) : null, L9 = m9 && light(m9, turned, more), gates = [...shutGates(map, w), ...(m9 ? doorGates(m9, turned) : [])]
  for (const q of gates) { if (q.door != null) continue; if (q.id === 'g_bridge') ents.push({ key: q.id, type: 'gate', gate: q.id, x: 12.9 * 32, y: 10 * 32, prop: 'sign', act: 'ดูสะพานขาด', th: 'สะพานขาด', mark: step === 4 ? 'ask' : null, top: 48 }); else if (q.id === 'g_sea') [-1, 0.6].forEach((d, i) => ents.push({ key: `${q.id}${i}`, type: 'gate', gate: q.id, x: (q.x + d) * 32, y: q.y * 32, prop: 'fence', act: 'อ่านป้าย', th: 'รั้วปิดทาง', wide: 14 })); else if (q.prop) ents.push({ key: q.id, type: 'gate', gate: q.id, q, x: q.x * 32, y: q.y * 32, prop: q.prop, k: q.k || 1.5, act: q.act || 'ลองขยับหิน', th: q.th || 'หินขวางทาง', reachY: q.say ? 6 : 40, wide: q.say ? 34 : 24 }); else if (step >= q.step) q.foe.forEach((f, i) => ents.push({ key: `${q.id}${i}`, type: 'wild', foe: f, pair: q.foe, gate: q.id, boss: true, x: (q.x - 0.9 + i * 1.9) * 32, y: (q.y + 0.6) * 32, r: 0, sha: cast[f].sha256, size: 66, th: prof[cast[f].key].name, mark: i ? null : 'ask', top: 62 })) }
  // region 3: the stove, the fires that burn, the snowmen, the flags of the race
  if (map === 'snowst') ents.push({ key: 'stove', type: step === 25 ? 'gate' : 'deco', gate: 'stove', ...px([17.4, 11.8]), prop: step > 25 ? 'brazier1' : 'brazier0', act: step === 25 ? 'จุดเตาสถานี' : step > 25 ? 'ผิงไฟ' : 'ดูเตา', th: 'เตาสถานี', mark: step === 25 ? 'ask' : null, top: 60 })
  if (map === 'pass') TRAILS.t4[1].forEach((p, i) => { if (step > 23 || w.done[`t4_${i}`]) ents.push({ key: `fire${i}`, type: 'deco', ...px(p), prop: 'brazier1', act: 'ผิงไฟ', th: 'กระถางไฟ' }) })
  if (w.q.snowman) W.SIDE.snowman.spots.forEach(([m, x, y], i) => { if (m === map) { const has = w.q.snowman.got?.includes(i); ents.push({ key: `sm${i}`, type: 'spot', side: 'snowman', i, x: x * 32, y: y * 32, prop: 'snowman', off: !has, act: has ? null : 'ปั้นให้เสร็จ', th: 'กองหิมะที่ปั้นค้างไว้', mark: has ? null : 'ask', top: 56 }) } })
  // regions 5 to 8: what is mended, levers, mirrors, crystals and the doors they open
  for (const [id, f] of Object.entries(FIX)) if (f.map === map && f.prop) ents.push({ key: id, type: step === f.step ? 'gate' : 'deco', gate: step === f.step ? id : null, fix: f, ...px(f.at), prop: f.prop, k: f.k, act: step === f.step ? f.act : step > f.step && f.key === 'board' ? 'ดูรูปถ่าย' : step > f.step ? 'ผิงไฟ' : 'ดู', th: f.th, mark: step === f.step ? 'ask' : null, top: PROP[f.prop][1] * (f.k || 1) + 4, reachY: 12 })
  const mend = (k, i) => Object.entries(FIX).find(([, f]) => f.map === map && f[k] === i && step === f.step)?.[0]
  ;(M.levers || []).forEach((l, i) => { const fx1 = mend('lever', i); ents.push({ key: `lev${i}`, type: 'lever', i, gate: fx1, fix: FIX[fx1], ...px(l.at), prop: `lever${turned[i] ? 1 : 0}`, act: fx1 ? FIX[fx1].act : 'สับคันโยก', mark: fx1 ? 'ask' : null, th: 'คันโยก', top: 50, reachY: 14, prio: 10 }) })
  ;(M.mirrors || []).forEach(([x, y], i) => ents.push({ key: `mir${i}`, type: 'mirror', i, x: x * 32 + 16, y: y * 32 + 29, prop: `mirror${way(m9, turned, i)}`, act: 'หมุนกระจก', th: 'กระจก', top: 54, reachY: 11, prio: 10 }))
  ;(M.rays || []).forEach((q, i) => { const fx1 = mend('ray', i); ents.push({ key: `ray${i}`, type: fx1 ? 'gate' : 'deco', gate: fx1, fix: FIX[fx1], x: q.at[0] * 32 + 16, y: q.at[1] * 32 + 29, prop: q.d[1] ? 'rayd' : 'rayr', act: fx1 ? FIX[fx1].act : null, mark: fx1 ? 'ask' : null, th: 'เครื่องฉายแสง', top: 58, reachY: 12 }) })
  ;[...(M.stars || []), ...(more || [])].forEach(([x, y], i) => { const on = L9.lit.has(i); ents.push({ key: `cry${i}`, type: 'deco', x: x * 32 + 16, y: y * 32 + 27, prop: on ? 'star1' : 'star0', name: i >= (M.stars || []).length ? 'ดาวคืนนี้' : null, th: 'ผลึกดาว', top: 46 }) })
  ;(M.doors || []).forEach((q, i) => { const on = L9.open.has(i); ents.push({ key: `door${i}`, type: `deco door ${on ? 'open' : ''}`, x: (q.r[0] + q.r[2] / 2) * 32, y: (q.r[1] + q.r[3]) * 32 - 2, prop: 'bookdoor', low: on, k: q.r[2] < 2 ? 0.7 : 1, th: 'ชั้นหนังสือลับ', top: 86 }) })
  for (const [k, S] of Object.entries(W.SIDE)) if (S.ico && w.q[k]?.s === 1) S.spots.forEach(([m, x, y, e], i) => { if (m !== map || !inEra([e], era)) return; const has = w.q[k].got?.includes(i); if (has && S.gone) return; ents.push({ key: `${k}${i}`, type: 'spot', side: k, i, x: x * 32, y: y * 32, node: <Ico id={S.ico} size={32 * (api.current?.z || 1.6)} className={has ? '' : 'dim'} />, act: has ? null : S.act, th: S.label, mark: has ? null : 'ask', top: 40 }) })
  // region 4: the fans, the lanterns to hang, the tail of a kite in the wind
  ;(M.fans || []).forEach((f, i) => { const n = (turned[i] ?? f.n ?? 0) % f.lanes.length, [dx, dy] = f.lanes[n].d, oil = map === 'roofs' && step === 34, two = f.lanes.length > 1; ents.push({ key: `fan${i}`, type: 'fan', i, gate: oil ? 'oil' : null, ...px(f.at), prop: 'fan1', flip: dx < 0, solid: [15, 9], act: oil ? 'หยอดน้ำมันพัดลม' : two ? 'หมุนพัดลม' : null, name: two && W.fansTurn(g) ? `ลมไปทาง ${dx > 0 ? '→' : dx < 0 ? '←' : dy < 0 ? '↑' : '↓'}` : oil ? 'พัดลมตัวใหญ่' : null, mark: oil ? 'ask' : null, th: 'พัดลม', top: 78, reachY: 14, prio: 10 }) })
  if (w.q.lamps) W.SIDE.lamps.spots.forEach(([m, x, y], i) => { if (m === map) { const has = w.q.lamps.got?.includes(i); ents.push({ key: `lp${i}`, type: 'spot', side: 'lamps', i, x: x * 32, y: y * 32, prop: 'paperlamp', off: !has, act: has ? null : 'จุดโคมกระดาษ', th: 'โคมกระดาษที่ดับอยู่', mark: has ? null : 'ask', top: 74 }) } })
  if (race) W.SIDE[race.k].spots.forEach(([m, x, y], i) => { if (m === map && i >= race.i && i < race.i + 2) ents.push({ key: `rf${i}`, type: 'flag', i, x: x * 32, y: y * 32, prop: 'rflag', k: 1.15, off: i > race.i, pass: i === race.i, act: null, th: 'ธงแข่ง', mark: i === race.i ? 'ask' : null, top: 54 }) })
  if (map === 'stream' && step > 4) ents.push({ key: 'bridge', type: 'deco', turn: true, x: 16.25 * 32, y: 12.2 * 32, prop: 'bridge', k: 2.35, low: true, deep: 999, th: 'สะพาน' })
  /* ---------- what the land asks (lib/dg/deeds.js) ---------- */
  const Z = api.current?.z || 1.6, tHunt = D.since(trail, now), tCrate = D.since(load?.kind === 'crate' ? load : null, now), tFire = D.since(load?.kind === 'fire' ? load : lit, now), key4 = D.deedKey('hunt', tHunt), hunting = D.deedReady(g, 'hunt', tHunt) && D.huntMap(g, tHunt) === map && D.huntPlan(map, tHunt), tr = trail?.key === key4 ? trail : { key: key4, t: tHunt, at: 0, wary: 0, off: [] }
  if (hunting) {
    const { pts, off, look, foe } = hunting
    pts.slice(0, 3).forEach(([x, y], i) => { if (i > tr.at) return; const [u, v] = pts[i + 1]; if (i < tr.at) ents.push({ key: `paw${i}`, type: 'deco', x: x * 32, y: y * 32, low: true, deep: 999, node: <Paws way={Math.atan2(v - y, u - x)} z={Z} dim={MAPS[map].set === 'deep'} /> }); ents.push({ key: `tk${i}`, type: 'track', i, x: x * 32, y: y * 32, pass: i === tr.at, node: <Cel sheet="tracks" i={look[i]} k={Z * 0.72} />, mark: i ? null : tr.at ? null : 'wait', name: i || tr.at ? null : 'รอยใหม่', top: 40, th: 'รอย' }) })
    if (tr.at && off[tr.at] && !tr.off.includes(tr.at)) { const [x, y] = off[tr.at]; ents.push({ key: `tf${tr.at}`, type: 'track', false: true, i: tr.at, x: x * 32, y: y * 32, pass: true, node: <Cel sheet="tracks" i={1 + ((look[tr.at] + 1) % 4)} k={Z * 0.72} />, th: 'รอย' }) }
    if (tr.at === 3 && !(away.current[`${map}:den`] > now)) { const [x, y] = pts[3], f = cast[foe]; ents.push({ key: 'denhole', type: 'deco', x: x * 32, y: y * 32, node: <Cel sheet="tracks" i={5} k={Z * 1.25} />, deep: 999 }, { key: 'den', type: 'wild', foe, boss: true, den: true, asleep: !tr.wary, watch: !!tr.wary, x: x * 32, y: (y + 0.75) * 32, r: 0, sha: f.sha256, size: fit(f.sha256, f.key) + 8, th: prof[f.key].name, name: tr.wary ? 'มันรู้ตัวแล้ว อ้อมหลังไป' : 'หลับอยู่', top: 62 }) }
  }
  const carry = load?.held && { kind: load.kind, slow: load.kind === 'crate' ? 0.8 : 0, node: load.kind === 'case' ? <img src={`./sprites/dw_case${load.c}.png`} alt="" style={{ width: 33 * Z, imageRendering: 'pixelated' }} /> : load.kind === 'crate' ? <Cel sheet="bits" i={5} k={Z * 0.8} /> : <Cel sheet="fire" i={load.left > load.of / 2 ? 2 : 3} k={Z * 0.8} /> }, sea = D.deedReady(g, 'crate', tCrate) && D.crateAt(tCrate), lay = sea && (load?.kind === 'crate' && !load.held ? [load.m, load.x, load.y] : load?.held && load.kind === 'crate' ? null : sea)
  if (lay && lay[0] === map) ents.push({ key: 'crate', type: 'crate', x: lay[1] * 32, y: lay[2] * 32, node: <Cel sheet="bits" i={5} k={Z * 0.9} />, act: 'ยกลัง', prio: 40, mark: 'wait', name: 'ลังลอยน้ำ', th: 'ลังลอยน้ำ', top: 46, reachY: 12 })
  if (load?.held && load.kind === 'crate' && map === D.DEPOT[0]) ents.push({ key: 'depot', type: 'depot', ...px(D.DEPOT.slice(1)), node: <Cel sheet="bits" i={6} k={Z * 0.8} />, act: 'ส่งลัง', prio: 60, mark: 'ask', name: 'จุดรับของ', th: 'จุดรับของ', top: 44 })
  if (map === 'lake' && step >= D.DEEDS.fire.from) {
    const ready = D.deedReady(g, 'fire', tFire), L = D.lanternsAt(tFire), on = lit?.key === D.deedKey('fire', tFire) ? lit.on : []
    ents.push({ key: 'bowl', type: 'bowl', ...px(D.BOWL.slice(1)), node: <Cel sheet="fire" i={5} k={Z} />, act: ready ? 'จุดคบไฟ' : 'ผิงไฟ', mark: ready && !load ? 'wait' : null, name: ready ? 'กระถางไฟ' : null, th: 'กระถางไฟ', top: 56 })
    L.forEach((i) => { const yes = !ready || on.includes(i); ents.push({ key: `lan${i}`, type: 'lantern', i, ...px(D.LANTERNS[i]), node: <Cel sheet="fire" i={yes ? 1 : 0} k={Z} className={yes ? 'lit' : ''} />, act: yes ? null : load?.kind === 'fire' ? 'จุดโคม' : 'ดูโคม', prio: 40, mark: yes ? null : 'wait', name: yes ? null : 'โคมน้ำแข็ง', th: 'โคมหิน', top: 58 }) })
  }
  const tPart = D.since(sky.parts, now), parts = map === D.PART_MAP && D.deedReady(g, 'parts', tPart), pk = D.deedKey('parts', tPart), pGot = sky.parts?.key === pk ? sky.parts.got : []
  if (parts) for (let i = 0; i < D.PARTS; i++) if (!pGot.includes(i)) ents.push({ key: `part${i}`, type: 'part', i, x: -99, y: -99, pass: true, move: (c) => D.partAt(i, c, tPart), node: <Ico id="m_bolt" size={26 * Z} className="dw-tail" />, th: 'ชิ้นส่วน', top: 34 })
  const tView = D.since(sky.photo, now), viewOn = D.deedReady(g, 'photo', tView) && D.viewAt(tView)
  if (viewOn && viewOn[0] === map && !era) ents.push({ key: 'view', type: 'view', x: viewOn[1] * 32, y: viewOn[2] * 32, node: <i />, act: 'ถ่ายรูปตรงนี้', prio: 50, th: 'ที่ในรูป', top: 40, reachY: 0 })
  const tBag = D.since(load?.kind === 'case' ? load : sky.bags, now), bagKey = D.deedKey('bags', tBag), bagsOn = map === D.CASE_MAP && D.deedReady(g, 'bags', tBag), bGot = sky.bags?.key === bagKey ? sky.bags.got : []
  if (bagsOn) { D.CASES.forEach(([x, y], i) => { if (!bGot.includes(i) && !(load?.kind === 'case' && load.c === i)) ents.push({ key: `case${i}`, type: 'case', i, x: x * 32, y: y * 32, prop: `case${i}`, act: load ? null : 'ถือกระเป๋า', prio: 30, mark: 'wait', th: `กระเป๋าสี${CASE[i][0]}`, top: 38, reachY: 10 }) }); D.lampsAt(tBag).forEach(([x, y], i) => ents.push({ key: `lamp8${i}`, type: 'lamp8', i, x: x * 32, y: y * 32, prop: LAMP_PROP[i], act: load?.kind === 'case' ? 'วางกระเป๋า' : null, prio: 40, mark: load?.kind === 'case' && load.c === i ? 'ask' : null, th: `ที่นั่งโคมสี${CASE[i][0]}`, top: 44, reachY: 12 })) }
  if (dug && dug.m === map) ents.push({ key: 'dig', type: 'dig', x: dug.x, y: dug.y, node: <Cel sheet="marks" i={7} k={Z * 0.5} />, act: 'ขุดดู', mark: 'wait', name: me && !guest ? `${nameOf(me.key)} เจออะไรบางอย่าง` : 'มีอะไรอยู่ข้างใต้', th: 'ดินที่ถูกคุ้ย', top: 26, wide: 14 })
  // the partner sniffs about while they walk
  beatOf.current = () => { if (D.expired(load) && !fight) { setLoad(null); setLit(null); floatText(api.current?.hero(), load.kind === 'case' ? 'เที่ยวนี้หมดเวลาแล้ว กระเป๋ากลับขึ้นชั้นไปแล้ว' : load.kind === 'crate' ? 'ลังลูกเก่าลอยไปแล้ว ลองดูที่ชายฝั่งใหม่' : 'คบไฟมอดแล้ว', { size: 15, color: '#cbd5e1' }); return } if (!talk && !fight && !pause) { const n = W.mend(g, TRAILS); if (n) { update((x) => W.mend(x, TRAILS)); return } } if (dug || talk || panel || fight || won || pause || load || MAPS[map].safe || !team.length || !D.digReady(g) || Math.random() > 0.3) return; const m = api.current?.map(), h = api.current?.at(); if (!m) return; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, x = h.x + Math.cos(a) * 58, y = h.y + Math.sin(a) * 46; if (!walkable(m, x, y, api.current.solids()) || 'ib'.includes(m.g[Math.floor(y / 32)]?.[Math.floor(x / 32)]) || (m.belts && Math.hypot(x - h.x, y - h.y) > 70)) continue; setDug({ m: map, x, y }); const el = api.current.pet(); sfx('alert'); floatText(el || api.current.hero(), '!', { size: 26, color: '#fde047' }); el?.firstChild?.animate?.([{ translate: '-50% 0' }, { translate: '-50% -14px' }, { translate: '-50% 0' }], { duration: 240, iterations: 2 }); return } }
  // when the sea goes out something digs itself in: five bubbles, one after the other
  const rushOn = () => {
    if (tide || rush || fight || !MAPS[map].wheels) return; const free = [0, 1, 2, 3, 4].filter((i) => W.nodeReady(g, `${map}:clam${i}`)), h = api.current?.at(), m = build(map, 0), was = build(map, 1); if (!h || free.length < 3) return
    const spots = []; for (let y = 2; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) { const c = m.g[y][x], sea = (i, j) => was.g[y + j]?.[x + i] === '~'; if (c === '~' || c === '=' || c === '#' || !(sea(0, 0) || sea(1, 0) || sea(-1, 0) || sea(0, 1) || sea(0, -1))) continue; const p = [x + 0.5, y + 0.8]; if (walkable(m, p[0] * 32, p[1] * 32, api.current.solids())) spots.push(p) }
    const list = []; let at = [h.x / 32, h.y / 32]; for (let n = 0; n < free.length; n++) { const near = spots.filter((p) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1]); return d > 2.4 && d < 8.5 && !list.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.6) }).sort(() => Math.random() - 0.5).find((p) => { const w9 = findPath(m, [at[0] * 32, at[1] * 32], [p[0] * 32, p[1] * 32], api.current.solids(), 1500); return w9 && w9.length < 30 }); if (!near) break; list.push([...near, free[n]]); at = near }
    if (list.length < 3) return
    setRush({ m: map, list, i: 0, t: (api.current.clk() || 0) + 0.9, got: [] }); sfx('plop'); banner('มีฟองผุดในทราย!', { sub: 'วิ่งไปให้ถึงก่อนมันมุดหนี', tone: 'blue', at: hud.current || document.body, ms: 1500 })
  }
  const tTail = D.since(tails, now), tailOn = D.deedReady(g, 'tail', tTail) && D.tailsAt(tTail), tl = tails?.key === D.deedKey('tail', tTail) ? tails : { key: D.deedKey('tail', tTail), t: tTail, got: [] }
  if (tailOn && tailOn.map === map) tailOn.pts.forEach((p, i) => { if (!tl.got.includes(i)) ents.push({ key: `tail${i}`, type: 'tail', i, x: p[0] * 32, y: p[1] * 32 + 4, pass: true, off: !D.tailUp(build(map), turned, p), node: <Ico id="m_ribbon" size={30 * (api.current?.z || 1.6)} className="dw-tail" />, th: 'หางว่าว', top: 40 }) })
  const T = W.STEPS[step].trail && TRAILS[W.STEPS[step].trail]
  if (T && T[0] === map) { const n = T[1].findIndex((_, i) => !w.done[`${W.STEPS[step].trail}_${i}`]); if (n >= 0) ents.push({ key: `t${n}`, type: 'trail', n, last: n === T[1].length - 1, ...px(T[1][n]), ...(W.STEPS[step].trail === 't3' ? { node: <Ico id="m_cog" size={26 * (api.current?.z || 1.6)} />, act: 'เก็บเฟือง', th: 'เฟืองที่ตกอยู่' } : W.STEPS[step].trail === 't4' ? { prop: 'brazier0', act: 'จุดไฟ', th: 'กระถางไฟที่ดับอยู่', reachY: 12 } : W.STEPS[step].trail === 't5' ? { prop: 'plate', act: 'เก็บป้ายชื่อ', th: 'ป้ายชื่อที่จมหิมะ', reachY: 10 } : W.STEPS[step].trail === 't6' ? { prop: 'pinned', act: 'เก็บจดหมาย', th: 'จดหมายที่ติดอยู่บนเสา', reachY: 10, top: 70 } : TRAIL[W.STEPS[step].trail] ? { node: <Ico id={TRAIL[W.STEPS[step].trail].ico} size={32 * (api.current?.z || 1.6)} />, act: TRAIL[W.STEPS[step].trail].act, th: TRAIL[W.STEPS[step].trail].th } : { prop: 'flowers', k: 0.62, act: 'ดูกลีบดอกไม้', th: 'รอยกลีบดอกไม้' }), mark: 'ask', ...(W.STEPS[step].trail === 't6' ? {} : { reachY: 4, top: 30 }) }) }
  if (step >= W.SIDE.flags.from && w.q.flags) W.SIDE.flags.spots.forEach(([m, x, y], i) => { if (m === map) { const has = w.q.flags.got?.includes(i); ents.push({ key: `fl${i}`, type: 'spot', side: 'flags', i, x: x * 32, y: y * 32, prop: 'flag', off: !has, act: has ? null : 'ปักธง', th: 'ที่ปักธง', mark: has ? null : 'ask', top: 52 }) } })
  if (w.q.song?.s === 1) W.SIDE.song.spots.forEach(([m, x, y], i) => { if (m === map && !w.q.song.got?.includes(i)) ents.push({ key: `pg${i}`, type: 'spot', side: 'song', i, x: x * 32, y: y * 32, node: <Ico id="k_song" size={34 * (api.current?.z || 1.6)} />, act: 'เก็บหน้าโน้ต', th: 'หน้าโน้ตเพลง', mark: 'ask', top: 36 }) })
  if (step >= W.SIDE.silk.from && w.q.silk?.s !== 2) W.SIDE.silk.spots.forEach(([m, x, y], i) => { if (m === map && i === (w.q.silk?.n || 0)) ents.push({ key: `hd${i}`, type: 'spot', side: 'silk', i, x: x * 32, y: y * 32, prop: 'bush', wig: true, act: 'แหวกพุ่มไม้', th: 'พุ่มไม้ที่ขยับได้', mark: 'wait', top: 44 }) })

  /* ---------- where the story goes on ---------- */
  const goal = W.STEPS[step], goalAt = goal.at, goalPoint = (() => {
    if (!goalAt) return null
    const elsewhen = goalAt === map && goal.who ? LANDS.flatMap((l) => l.people[map] || []).find((q) => q[0] === goal.who && q[4] && step >= q[2] && step < q[3]) : null
    let p
    if (goalAt !== map) { const e = wayTo(map, goalAt); if (!e) return null; const [x, y] = exitSpot(build(map, tide), e); p = { x, y, up: 20 } } else {
      const e = ents.find((q) => q.mark === 'ask' && (goal.who ? q.id === goal.who : goal.lot ? q.lot === goal.lot : goal.trail ? q.type === 'trail' : goal.gate ? q.gate === goal.gate : q.type === 'wild')) || (goal.lot && ents.find((q) => q.lot === goal.lot)); p = e ? { x: e.x, y: e.y, up: (e.top || 56) + 40 } : null
      if (!p && elsewhen) { const [x, y] = PEOPLE_AT[map][elsewhen[1]]; p = { x: x * 32, y: y * 32, up: 96 } } // whoever lives in the other time is not to be seen yet
    }
    // ice in between: after half a minute at the same place in the story, show where to slide next
    const M3 = MAPS[map]; if (M3.ice && p && api.current) { const k = `${map}:${step}:${T ? T[1].findIndex((_, i) => !w.done[`${W.STEPS[step].trail}_${i}`]) : ''}`; if (hint.current.k !== k) hint.current = { k, t: Date.now() }; else if (Date.now() - hint.current.t > 30e3) { const h = api.current.at(), i = iceHint(build(map), [h.x, h.y], [p.x, p.y + (goalAt === map ? 0 : -8)], gates); if (i) return { ...i, up: 20 } } }
    // air in between: the fan to turn, or the edge to step off from
    if (hasMachines(map) && p && api.current && !api.current.busy() && !busy0) {
      const h = api.current.at(), want = elsewhen?.[4]
      const o = machineHint(map, { era, st: turned, from: [h.x, h.y], to: [p.x, p.y + 12], gates: gates.filter((q) => q.door == null), can: { turn: turns, flip: W.canFlip(g) }, want: want ? (want === 'now' ? 1 : 0) : null })
      if (o?.kind === 'ride') return { x: o.at[0] + o.d[0] * 34, y: o.at[1] + o.d[1] * 34, up: 14 }
      // which lever or mirror comes first is his to find out: the arrow tells after a while
      const k9 = `m:${map}:${step}:${T ? T[1].findIndex((_, i) => !w.done[`${W.STEPS[step].trail}_${i}`]) : ''}`; if (hint.current.k !== k9) hint.current = { k: k9, t: Date.now() }
      if (o?.kind === 'turn' && Date.now() - hint.current.t > 25e3) { const q = M3.levers ? M3.levers[o.i].at : [M3.mirrors[o.i][0] + 0.5, M3.mirrors[o.i][1] + 0.9]; return { x: q[0] * 32, y: q[1] * 32, up: 70 } }
      if (o?.kind === 'flip') return o.far < 26 ? { x: h.x, y: h.y, up: 74, flip: true } : { x: o.at[0], y: o.at[1], up: 8 }
    }
    if (M3.fans && p && api.current && !api.current.air()) { const h = api.current.at(), m4 = build(map), q = [p.x, p.y + 12]; if (roofAt(m4, h.x, h.y) !== roofAt(m4, ...q)) { const o = W.canGlide(g) && prime(m4, 0) && fanHint(m4, turned, [h.x, h.y], q); if (o?.way) return { x: o.way.at[0] + o.way.d[0] * 44, y: o.way.at[1] + o.way.d[1] * 40, up: 10 }; if (o && W.fansTurn(g)) return { x: M3.fans[o.fan].at[0] * 32, y: M3.fans[o.fan].at[1] * 32, up: 104 } } }
    // water in between: point at the nearest wheel he can reach
    if (p && M3.wheels && tidal(map) && W.wheelsWork(g) && api.current && !busy0) { const h = api.current.at(), mm = build(map, tide); if (!findPath(mm, [h.x, h.y], [p.x, p.y + 12], gates, 1400)) { const q = ents.filter((e) => e.type === 'wheel').map((e) => ({ e, r: findPath(mm, [h.x, h.y], [e.x, e.y + 14], gates, 1400) })).filter((o) => o.r).sort((m, n) => m.r.length - n.r.length)[0]; if (q) return { x: q.e.x, y: q.e.y, up: 92 } } }
    return p
  })()

  /* ---------- using and touching ---------- */
  /** do something with the save as it is now (not as it was drawn); the answer says what came of it, or null */
  const doIt = (fn, key) => { let r = null; update((x) => { r = fn(x) || null; return r && r.g }, key); return r }
  const next = (to, extra) => update((x) => { const n = W.stepOn(x, to); extra?.(n); return n })
  const fightNow = (ids, at, opt = {}) => {
    if (load?.kind === 'crate' && load.held) { const h = api.current.at(); setLoad({ ...load, held: false, m: map, x: h.x / 32, y: h.y / 32 }); sfx('place') }
    if (!team.length) { sfx('error'); api.current.rest(2.5); banner('ยังไม่มีคู่หู', { sub: 'คุยกับคนในเมืองก่อน หรือเสียบตัวจากเครื่องของคุณ', tone: 'red', at: hud.current || document.body, ms: 1500 }); return }
    const a = api.current.at(), Z = api.current.size, mm = build(map, tide), hw = Z.w / 2 / (api.current.z * zoomOf(Z.w)), hh = Z.h / (api.current.z * zoomOf(Z.w)), fit = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v))) // the field lies where the camera can show all of it
    sfx('strain'); setPanel(null); setToast(null); setDug(null); setDrop(null); setEnc((n) => n + 1); const f0 = { x: fit((a.x + at.x) / 2, hw, mm.px - hw), y: fit((a.y + at.y) / 2 + 6, Math.min(150, hh * 0.42), mm.py - 60) }; setFight({ ids, team, key: at.key, sneak: !!at.sneak, ...(mm.voids ? footing(mm, f0, halfOf(Z.w, api.current.z)) : f0), ...opt }); banner(ids.map((f) => prof[cast[f].key].name).join(' · '), { sub: W.FOES[ids[0]].boss ? 'BOSS' : W.FOES[ids[0]].elite ? 'ตัวเก่งประจำถิ่น' : '', tone: 'red', at: hud.current || document.body, ms: 900, y: 0.2 })
  }
  const touch = (e) => {
    if (W.BOSS[e.foe]?.step === step || W.STORY_FOE[e.foe] === step) { say(`p${step}`, () => fightNow([e.foe], e, { story: e.foe })); return }
    if (e.den) return fightNow([e.foe], e, { den: tHunt })
    if (e.foe === 'F1') { fightNow(['F1'], e, { story: 'F1' }); return }
    fightNow(e.pair || [e.foe], e, e.gate ? { story: e.gate } : {})
  }
  const sideTalk = (k) => {
    const S = W.SIDE[k], q = w.q[k], d = pack.side[k]
    if (!q) { setTalk({ lines: d.ask, title: d.title, after: () => { update((x) => W.sideStart(x, k)); banner('เรื่องใหม่', { sub: d.title, tone: 'blue', at: hud.current || document.body, ms: 1300 }); if (S.kind === 'fight') { const e = ents.find((z) => z.id === S.who); fightNow([S.foe], e, { side: k }) } if (S.kind === 'race') raceOn(k) } }); return }
    if (S.kind === 'race') { setTalk({ lines: [[S.who, d.wait]], after: () => raceOn(k) }); return }
    if (S.kind === 'fight') { const e = ents.find((z) => z.id === S.who); setTalk({ lines: [[S.who, d.wait]], after: () => fightNow([S.foe], e, { side: k }) }); return }
    const can = S.to && S.to[0] !== map ? null : W.sideDone(g, k)
    if (can) setTalk({ lines: d.done, title: d.title, after: () => { const r = doIt((x) => W.sideDone(x, k)); if (!r) return; sfx('win'); show(`สำเร็จ · ${d.title}`, r.got, r.g); if (S.res) setTimeout(() => moved(S.res), 900) } })
    else setTalk({ lines: [[S.who, d.wait.replace('{n}', q.n)]] })
  }
  const moved = (r) => banner(`${P[r].name} ย้ายมาอยู่เมืองแล้ว`, { sub: Object.values(W.LOTS).find((l) => l.res === r) ? `ซ่อมตู้รถร้างในเมืองเพื่อเปิด${Object.values(W.LOTS).find((l) => l.res === r).th}` : P[r].job, tone: 'gold', at: hud.current || document.body, ms: 2100 })
  /** the car: he gets on and off; a heap flies apart and leaves something */
  const onRail = (k, at) => setCar(k === 'on' ? 'on' : at)
  const onSmash = (h, bump) => {
    if (bump) { floatText(api.current.hero(), h.k === 'logs' ? 'ยังแรงไม่พอ! โยกให้ตรงจังหวะ' : 'หินหนัก! ต้องเร็วกว่านี้', { size: 15, color: '#fecaca' }); return }
    const el = api.current.el(h.key), r = doIt((x) => W.gather(x, h.nk, h.k)); if (!r) return; collect(el || api.current.hero(), r.got); const [k, n] = Object.entries(r.got)[0]; floatText(api.current.hero(), `${W.THINGS[k][0]} +${n}`, { size: 16, color: '#fef08a' })
  }
  const onBall = (k, key) => {
    if (k === 'go') { lap.b = 0; setBalls((b) => ({ ...b, [key]: 1 })); return } if (k === 'done') { setBalls((b) => ({ ...b, [key]: 0 })); return }
    lap.b = (lap.b || 0) + 1; const el = api.current.el(key), more9 = lap.b > 1 ? ` ×${lap.b}` : ''
    if (k === 'stun') { floatText(el, `มึนไปเลย!${more9}`, { size: 16, color: '#bfeaff' }); return }
    const e = ents.find((q) => q.key === key), r = e && doIt((x) => W.gather(x, e.nk, e.kind)); if (!r) return; collect(el, r.got); const [m9k, n] = Object.entries(r.got)[0]; floatText(el, `${W.THINGS[m9k][0]} +${n}${more9}`, { size: 16, color: '#fef08a' })
  }
  /** the race: seven flags in order against the clock */
  const raceOn = (k) => { const t = Date.now() + 3000; lap.current = t; setRace({ k, i: 0, at: t }); banner('เตรียมตัว…', { sub: `ผ่านธง ${W.SIDE[k].spots.length} ผืนตามลำดับ ใน ${W.SIDE[k].secs} วินาที`, tone: 'blue', at: hud.current || document.body, ms: 2600 }); [0, 1, 2].forEach((i) => setTimeout(() => sfx('tick'), i * 1000)); setTimeout(() => { if (lap.current === t) { sfx('strain'); banner('ไป!', { tone: 'gold', at: hud.current || document.body, ms: 700 }) } }, 3000) }
  const pass = (e) => {
    if (e.type === 'track') {
      const id = `${key4}:${e.key}`; if (lap.t === id) return; lap.t = id; const el = api.current.el(e.key); sfx('rustle'); fx.debris(el, { n: 6, colors: ['#7fd06b', '#3f9a47', '#a16207'], speed: 120, size: 3 })
      if (e.false) { setTrail({ ...tr, wary: tr.wary + 1, off: [...tr.off, e.i] }); floatText(api.current.hero(), 'รอยเก่า ไม่ใช่ตัวนี้', { size: 15, color: '#fca5a5' }); return }
      setTrail({ ...tr, at: e.i + 1 }); floatText(api.current.hero(), e.i === 2 ? 'ใกล้มากแล้ว เดินเบา ๆ' : 'รอยสด ดูว่ารอยเท้าชี้ไปทางไหน', { size: 15, color: '#fef08a' }); return
    }
    if (e.type === 'clam') {
      const q = rush; if (!q || tide || q.m !== map || e.i !== q.i || q.t > api.current.clk() || lap.c === `${q.t}:${e.i}`) return; lap.c = `${q.t}:${e.i}`; const no = q.list[e.i][2]
      const r = doIt((x) => W.gather(x, `${map}:clam${no}`, no % 2 ? 'clam2' : 'clam')), el = api.current.el(e.key); sfx('plop'); sfx('step_sand'); fx.debris(el, { n: 14, colors: ['#e8c98a', '#c79a58', '#fff3c4'], speed: 240 }); if (r) { collect(el, r.got); const [k, n] = Object.entries(r.got)[0]; floatText(el, `${W.THINGS[k][0]} +${n}`, { size: 15, color: '#fef08a' }) }
      const got = r ? [...q.got, e.i] : q.got, i = q.i + 1; if (i < q.list.length) { setRush({ ...q, i, got, t: api.current.clk() + 0.26 }); return }
      setRush(null); sfx('win'); const all = got.length === q.list.length, b = all && doIt((x) => W.gather(x, `${map}:clam5`, 'clam')); if (b) collect(api.current.hero(), b.got); banner(all ? 'ขุดทันทุกฟอง!' : `ขุดได้ ${got.length}/${q.list.length}`, { sub: b ? 'ได้เปลือกหอยเพิ่ม' : all ? 'วิ่งเร็วกว่าน้ำอีกนะ' : 'น้ำลงรอบหน้าลองใหม่', tone: all ? 'gold' : 'blue', at: hud.current || document.body, ms: 1400 }); return
    }
    if (e.type === 'tail') {
      if (!tailOn || tl.got.includes(e.i) || lap.w === `${tl.key}:${e.i}` || !api.current.air()) return; lap.w = `${tl.key}:${e.i}`
      const got = [...tl.got, e.i], el = api.current.el(e.key); sfx('coin'); fx.sparkle(el, { color: '#fca5a5', n: 12 }); fx.debris(el, { n: 8, colors: ['#ef4444', '#3b82f6', '#fde047'], speed: 170, size: 3 }); setTails({ ...tl, got })
      if (got.length < D.TAILS) { floatText(api.current.hero(), `หางว่าว ${got.length}/${D.TAILS}`, { size: 17, color: '#fecaca' }); return }
      const r = doIt((x) => D.deedDone(x, 'tail', Math.random, tTail), D.deedKey('tail', tTail)); setTails(null); if (r) { sfx('win'); setTimeout(() => pour({ x: api.current.at().x + 26, y: api.current.at().y + 8 }, 'ต่อหางว่าวครบแล้ว!', r.got, r.g), 900) } return
    }
    if (e.type === 'part') {
      if (!parts || pGot.includes(e.i) || lap.w === `${pk}:${e.i}`) return; lap.w = `${pk}:${e.i}`
      const got = [...pGot, e.i], h = api.current.hero(); sfx('coin'); fx.sparkle(h, { color: '#fdba74', n: 12 }); fx.debris(h, { n: 7, colors: ['#cbd5e1', '#fdba74'], speed: 160, size: 3 }); setSky('parts', { key: pk, t: tPart, got })
      if (got.length < D.PARTS) { floatText(h, `ชิ้นส่วน ${got.length}/${D.PARTS}`, { size: 17, color: '#fed7aa' }); return }
      const r = doIt((x) => D.deedDone(x, 'parts', Math.random, tPart), pk); setSky('parts'); if (r) { sfx('win'); setTimeout(() => pour({ x: api.current.at().x + 26, y: api.current.at().y + 8 }, 'คว้าชิ้นส่วนครบแล้ว!', r.got, r.g), 500) } return
    }
    if (e.type !== 'flag' || !race || race.at > Date.now() || e.i !== race.i || lap.i === `${race.at}:${e.i}`) return
    lap.i = `${race.at}:${e.i}`; const el = api.current.el(e.key); sfx('coin'); fx.sparkle(el, { color: '#fca5a5', n: 14 }); const n = race.i + 1
    if (n < W.SIDE[race.k].spots.length) { floatText(api.current.hero(), `${n}/${W.SIDE[race.k].spots.length}`, { size: 18, color: '#fef08a' }); setRace({ ...race, i: n }); return }
    // won at the last flag, whatever happens to the talk
    const k = race.k, sec = ((Date.now() - race.at) / 1000).toFixed(1), d = pack.side[k], r = doIt((x) => W.sideDone(x, k)); lap.current = null; setRace(null); sfx('win'); fx.rays(api.current.hero(), { r: 180, life: 1300 }); banner('เข้าเส้นชัย!', { sub: `${sec} วินาที`, tone: 'gold', at: hud.current || document.body, ms: 1500 })
    later(1300, () => setTalk({ lines: d.done, title: d.title, after: () => { if (r) setTimeout(() => { show(`สำเร็จ · ${d.title}`, r.got, r.g); moved(W.SIDE[k].res) }, 60) } }))
  }
  const ROAD = { 5: 'ถนนลงใต้ของเมืองเปิดแล้ว', 6: 'พงหนามทางตะวันตกของเมืองแหวกออกแล้ว', 7: 'ชั้นหนังสือทางตะวันออกของเมืองขยับแล้ว', 8: 'ชานชาลาทางตะวันออกของเมืองเปิดแล้ว' }
  const opens = (l) => banner(pack.regions[l.id - 1].part, { sub: ROAD[l.id], tone: 'blue', at: hud.current || document.body, ms: 2600 })
  const persons = (id) => {
    if (goal.who === id && goalAt === map) {
      if (step === 0) return say('s0', () => next(1))
      if (step === 1) return w.done.s1 ? setTalk({ lines: [[id, 'อยู่ตรงนั้นไง ฝากด้วยนะ']] }) : say('s1', () => update((x) => W.flag(x, 's1')))
      if (step === 5) return say('s5', () => next(6))
      if (step === 9) return say('s9', () => next(10))
      if (step === 12) return say('s12', () => { next(13, (n) => { if (!n.w.suits.includes('c1')) n.w.suits.push('c1') }); setTimeout(() => banner(pack.regions[1].part, { sub: 'ทางลงใต้จากธารสองฝั่งเปิดแล้ว', tone: 'blue', at: hud.current || document.body, ms: 2300 }), 3400); rewardPop({ title: 'จบตอนที่ 1', items: [{ e: '🎫', v: 'ชุดพนักงานรถไฟกลางคืน' }, { e: '👥', v: 'ผู้ช่วยในทีมเพิ่มเป็น 2' }], ms: 3200 }) })
      if (step === 13) return say('s13', () => next(14))
      if (step === 14) return say('s14', () => next(15))
      if (step === 18) return say('s18', () => next(19))
      if (step === 22) return say('s22', () => next(23))
      if (step === 24) return say('s24', () => next(25))
      if (step === 28) return say('s28', () => next(29))
      if (step === 31) return say('s31', () => { setTimeout(() => banner(pack.regions[3].part, { sub: 'บันไดเชือกมุมขวาบนของเมืองหย่อนลงมาแล้ว', tone: 'blue', at: hud.current || document.body, ms: 2300 }), 3400); next(32, (n) => { if (!n.w.suits.includes('c4')) n.w.suits.push('c4') }); rewardPop({ title: 'จบตอนที่ 3', items: [{ e: '🧣', v: 'ชุดนักเดินทางหิมะ' }, { e: '🏠', v: 'ห้องของหายพร้อมซ่อมในเมือง' }], ms: 3200 }) })
      if (step === 32) return say('s32', () => { next(33); banner('ว่าวแดง', { sub: 'เดินชนขอบหลังคาตรงที่มีลม แล้วเอนตัวไปทางที่อยากไป', tone: 'gold', at: hud.current || document.body, ms: 3200 }) })
      if (step === 33) return say('s33', () => next(34))
      if (step === 37) return say('s37', () => next(38))
      if (step === 40) return say('s40', () => { setTimeout(() => opens(LANDS[0]), 3400); next(41, (n) => { if (!n.w.suits.includes('c5')) n.w.suits.push('c5') }); rewardPop({ title: 'จบตอนที่ 4', items: [{ e: '📮', v: 'ชุดบุรุษไปรษณีย์ลม' }, { e: '🏠', v: 'ไปรษณีย์และห้องทำว่าวพร้อมซ่อมในเมือง' }], ms: 3200 }) })
      if (step === 21) return say('s21', () => { setTimeout(() => banner(pack.regions[2].part, { sub: 'รางสายเหนือ ทางซ้ายของเมือง เปิดแล้ว', tone: 'blue', at: hud.current || document.body, ms: 2300 }), 3400); next(22, (n) => { if (!n.w.suits.includes('c3')) n.w.suits.push('c3') }); rewardPop({ title: 'จบตอนที่ 2', items: [{ e: '⚓', v: 'ชุดกัปตันท่าเรือ' }, { e: '🏠', v: 'หอนาฬิกาพร้อมซ่อมในเมือง' }], ms: 3200 }) })
      const land = LANDS.find((l) => step >= l.from && step < l.end)
      if (land) return say(`s${step}`, () => {
        if (step + 1 < land.end) { next(step + 1); if (step === 50) banner('นาฬิกาสองเวลา', { sub: 'กดปุ่มนาฬิกามุมขวาล่างเพื่อสลับ ตอนนี้ กับ เมื่อก่อน', tone: 'gold', at: hud.current || document.body, ms: 3400 }); return }
        const after = LANDS[LANDS.indexOf(land) + 1], c = land.suitEnd; if (after) setTimeout(() => opens(after), 3400)
        next(land.end, (n) => { if (!n.w.suits.includes(c)) n.w.suits.push(c) }); rewardPop({ title: `จบตอนที่ ${land.id}`, items: [{ e: land.suitIcon, v: W.SUITS[c].th }, { e: '🏠', v: `${Object.values(land.lots).map((l) => l.th).join('และ')}พร้อมซ่อมในเมือง` }], ms: 3200 })
      }, { first: P.FIRST?.name || '' })
    }
    setTalk({ lines: [[id, talkTo(id, nth.current++)]] })
  }
  const use = (e) => {
    if (talk || fight || pause) return
    if (D.expired(load) && ['depot', 'lantern', 'crate', 'case', 'lamp8'].includes(e.type)) return beatOf.current()
    if (e.type === 'person' || e.type === 'folk') api.current.el(e.key)?.querySelector('.sp')?.animate?.([{ translate: '-50% 0' }, { translate: '-50% -12px' }, { translate: '-50% 0' }], { duration: 230, easing: 'ease-out' })
    if (e.type === 'person') { sfx('tap'); return e.side ? sideTalk(e.side) : persons(e.id) }
    if (e.type === 'folk') { sfx('tap'); if (e.life) setPanel({ id: 'resident', life: e.life }); else setTalk({ lines: [[e.res, talkTo(e.res, 0)]] }); return }
    if (e.type === 'node') { if (e.off) return; const r = doIt((x) => W.gather(x, e.nk, e.kind)); if (!r) return; const el = api.current.el(e.key); sfx('pickup'); collect(el, r.got); el?.querySelector('.sp')?.animate?.([{ scale: '1 1' }, { scale: '1.2 .8' }, { scale: '.9 1.15' }, { scale: '1 1' }], { duration: 260 }); fx.sparkle(el, { color: '#86efac', n: 10 }); fx.debris(el, { n: 5, colors: ['#4d7c0f', '#a16207', '#94a3b8'] }); const [k, n] = Object.entries(r.got)[0]; floatText(el, `${W.THINGS[k][0]} +${n}`, { size: 15, color: '#fef08a' }); return }
    if (e.type === 'heap') { setTalk({ lines: [['-', M.rails ? 'กองนี้ขวางรางอยู่ มือเปล่ายกไม่ไหว ขึ้นรถโยกแล้วชนให้แรงพอ' : 'แข็งจนมือเปล่าทำอะไรไม่ได้ ลองดีดก้อนหิมะก้อนใหญ่ใส่']] }); return }
    if (e.type === 'car') { if (load) { floatText(api.current.hero(), 'วางของก่อน แล้วค่อยขึ้นรถ', { size: 15, color: '#fecaca' }); return } if (!api.current.board(e.at)) { setTalk({ lines: [['-', 'รางเส้นนี้ขาดตรงสะพาน ต้องซ่อมสะพานก่อน รถถึงจะข้ามได้']] }); return } if (!w.done.car) { update((x) => W.flag(x, 'car')); banner('รถโยก', { sub: 'กดโยก! ตามจังหวะ ยิ่งตรงยิ่งเร็ว', tone: 'gold', at: hud.current || document.body, ms: 2600 }); setTimeout(() => api.current?.cart() && floatText(api.current.hero(), 'ถึงทางแยก ชี้ทางที่อยากไป', { size: 15, color: '#fef08a' }), 3600) } return }
    if (e.type === 'ball') { api.current.aim(e); if (!w.done.ball) update((x) => W.flag(x, 'ball')); return }
    if (e.type === 'chest') { if (w.done[e.key]) return; const r = doIt((x) => W.openChest(x, e.key)); if (!r) return; const el = api.current.el(e.key); sfx('win'); api.current.punch(1.16, 700); el?.querySelector('.sp')?.animate?.([{ scale: '1 1' }, { scale: '1.25 .7' }, { scale: '.85 1.2' }, { scale: '1 1' }], { duration: 300 }); fx.debris(el, { n: 14, colors: ['#fde047', '#a16207', '#ffffff'] }); pour({ x: e.x, y: e.y + 14 }, 'เปิดหีบ!', r.got, r.g); return }
    if (e.type === 'crate') { setLoad({ kind: 'crate', held: true, t: load?.t || now }); sfx('strain'); floatText(api.current.hero(), 'หนักเอาเรื่อง! เอาไปส่งที่ท่าเรือ', { size: 15, color: '#fde68a' }); return }
    if (e.type === 'depot') { const r = doIt((x) => D.deedDone(x, 'crate', Math.random, tCrate), D.deedKey('crate', tCrate)); setLoad(null); if (!r) return; sfx('place'); const el = api.current.el('depot'); fx.debris(el, { n: 16, colors: ['#b98a55', '#7c4a1e', '#e5c28a'] }); api.current.punch(1.14, 600); pour({ x: e.x + 30, y: e.y + 12 }, 'เปิดลัง!', r.got, r.g); return }
    if (e.type === 'bowl') { if (!D.deedReady(g, 'fire', tFire)) { sfx('heal'); fx.heal(api.current.hero()); floatText(api.current.hero(), 'อุ่นจัง', { size: 15, color: '#fdba74' }); return } const n = D.torchLasts(D.lanternsAt(tFire), api.current.solids()) ?? 9; setLoad({ kind: 'fire', held: true, left: n, of: n, t: tFire }); sfx('el_fire'); fx.spark(api.current.hero(), { n: 12, colors: ['#fdba74', '#fef08a'] }); floatText(api.current.hero(), `คบไฟทนได้ ${n} ไถล จุดโคมให้ครบ 2 ดวง`, { size: 15, color: '#fdba74' }); return }
    if (e.type === 'lantern') {
      if (load?.kind !== 'fire') return setTalk({ lines: [['-', 'โคมหินมีน้ำแข็งเกาะจนมิด ต้องหาไฟมาละลายก่อน'], ['-', 'ที่ฝั่งใต้ของทะเลสาบมีกระถางไฟอยู่ใบหนึ่ง คบไฟดับได้ถ้าไถลไกลเกินไป']] })
      const k = D.deedKey('fire', tFire), was = lit?.key === k ? lit.on : [], on = [...was, e.i], el = api.current.el(e.key); if (was.includes(e.i) || !D.lanternsAt(tFire).includes(e.i) || !D.deedReady(g, 'fire', tFire)) return; setLit({ key: k, on, t: tFire }); sfx('el_fire'); fx.spark(el, { n: 16, colors: ['#fdba74', '#fef08a', '#bfeaff'] }); fx.debris(el, { n: 10, colors: ['#ffffff', '#a5e3ff'], speed: 200, size: 4 })
      if (on.length < 2) { floatText(el, 'โคม 1/2', { size: 17, color: '#fdba74' }); return }
      const r = doIt((x) => D.deedDone(x, 'fire', Math.random, tFire), k); setLoad(null); setLit(null); if (!r) return; api.current.punch(1.14, 600); pour({ x: e.x + 26, y: e.y + 12 }, 'โคมติดครบแล้ว!', r.got, r.g); return
    }
    if (e.type === 'dig') { const r = doIt((x) => D.dig(x, map), D.digKey()); setDug(null); if (!r) return; const el = api.current.pet(); sfx('step_dirt'); el?.firstChild?.animate?.([{ translate: '-50% 0' }, { translate: '-42% 3px' }, { translate: '-58% 3px' }, { translate: '-50% 0' }], { duration: 160, iterations: 4 }); fx.debris(api.current.el('dig'), { n: 14, colors: ['#a16207', '#78350f', '#d6a36a'], speed: 260 }); pour({ x: e.x, y: e.y + 8 }, 'ขุดเจอของ!', r.got, r.g); return }
    if (e.type === 'rematch') return fightNow([e.foe], e, {})
    if (e.type === 'wild') return touch(e)
    if (e.type === 'lot') { sfx('open'); setPanel({ id: W.lotState(g, e.lot) === 'open' ? e.lot : 'lot', lot: e.lot }); return }
    if (e.type === 'store') { const r = doIt((x) => W.collect(x)); if (r) { sfx('open'); api.current.punch(1.1, 500); fx.smoke(api.current.el('store'), { n: 8, r: 7, spread: 80, color: '#d8cfa8' }); pour({ x: e.x, y: e.y + 26 }, 'ของที่ชาวเมืองหามาให้', r.got, r.g) } else setTalk({ lines: [['-', 'ชาวเมืองยังออกไปหาของอยู่ ทุก ' + W.roundMs(g) / 3600e3 + ' ชั่วโมงจะมีของมาเพิ่ม เก็บค้างไว้ได้ ' + W.roundMax(g) + ' รอบ']] }); return }
    if (e.type === 'board') return setPanel({ id: 'asks' })
    if (e.type === 'station') return setPanel({ id: 'station' })
    if (e.type === 'case') { if (load) return; setLoad({ kind: 'case', held: true, c: e.i, t: load?.t || tBag }); sfx('pickup'); floatText(api.current.hero(), `ไปที่โคมสี${CASE[e.i][0]}`, { size: 16, color: CASE[e.i][1] }); return }
    if (e.type === 'lamp8') {
      if (load?.kind !== 'case') return; if (load.c !== e.i) { sfx('error'); floatText(api.current.hero(), `ใบนี้ของโคมสี${CASE[load.c][0]}`, { size: 15, color: CASE[load.c][1] }); return }
      const got = [...bGot, e.i], el = api.current.el(e.key); setLoad(null); sfx('place'); fx.sparkle(el, { color: CASE[e.i][1], n: 16 }); setSky('bags', { key: bagKey, t: tBag, got }); if (got.length < 3) { floatText(el, `กระเป๋า ${got.length}/3`, { size: 17, color: CASE[e.i][1] }); return }
      const r = doIt((x) => D.deedDone(x, 'bags', Math.random, tBag), bagKey); setSky('bags'); if (r) { api.current.punch(1.14, 600); pour({ x: e.x + 30, y: e.y + 12 }, 'กระเป๋าถึงที่ครบแล้ว!', r.got, r.g) } return
    }
    if (e.type === 'view') { const k = D.deedKey('photo', tView), r = doIt((x) => D.deedDone(x, 'photo', Math.random, tView), k); if (!r) return; sfx('snap'); setFlash9(Date.now()); fx.rays(api.current.hero(), { r: 160, life: 900 }); setSky('photo'); pour({ x: api.current.at().x + 26, y: api.current.at().y + 8 }, 'ตรงกับในรูปเป๊ะ!', r.got, r.g); return }
    if (e.key === 'g_board' && e.type === 'deco') { if (step <= 52) return setTalk({ lines: [['-', e.fix.off]] }); return viewOn ? (setSky('photo', { key: D.deedKey('photo', tView), t: tView }), setPanel({ id: 'view' })) : setTalk({ lines: [['-', 'รูปทุกใบอยู่ครบในกรอบแล้ว อีกสักพักคงมีใบใหม่ปลิวมา']] }) }
    if (e.fix && e.type === 'deco' && step <= e.fix.step) return setTalk({ lines: [['-', e.fix.off || '…']] })
    if (e.fix?.key === 'stove8' && e.type === 'deco') { sfx('heal'); fx.heal(api.current.hero()); floatText(api.current.hero(), 'อุ่นจัง', { size: 15, color: '#fdba74' }); return }
    if (e.type === 'deco') { if (e.prop === 'brazier1') { sfx('heal'); fx.heal(api.current.hero()); floatText(api.current.hero(), 'อุ่นจัง', { size: 15, color: '#fdba74' }) } else if (e.key === 'stove') setTalk({ lines: [['-', 'เตาเหล็กเย็นเฉียบ มีน้ำแข็งเกาะจนถึงปากเตา']] }); return }
    if (e.type === 'trail' && goal.trail === 't4') {
      const r = doIt((x) => { const n = !x.w.done[`t4_${e.n}`] && W.handIn(x, { m_coal: 1 }); return n && { g: W.trailOn(n, 't4', e.n, e.last) } }); if (!r) return setPanel({ id: 'need', title: 'จุดไฟ', cost: { m_coal: 1 } })
      const el = api.current.el(e.key); sfx('el_fire'); fx.sheet(el, 'fire', { size: 150 }); fx.spark(el, { n: 18, colors: ['#fdba74', '#fef08a'] }); if (e.last) later(700, () => say('t4')); else floatText(api.current.hero(), `ติดแล้ว ${e.n + 1}/3`, { size: 17, color: '#fdba74' }); return
    }
    if (e.type === 'trail') { const k = goal.trail; sfx('magic'); fx.sparkle(api.current.el(e.key), { color: '#f9a8d4', n: 14 }); update((x) => W.trailOn(x, k, e.n, e.last)); if (e.last) say(k); else floatText(api.current.hero(), TRAIL[k] ? `${TRAIL[k].got} ${e.n + 1}/3` : k === 't5' ? `ป้ายชื่อ ${e.n + 1}/3` : 'รอยไปต่อทางนั้น!', { size: 15, color: '#fbcfe8' }); return }
    if (e.gate && e.fix) return repair(e)
    if (e.type === 'gate') return gate(e)
    if (e.type === 'lever' || e.type === 'mirror') return machine(e)
    if (e.type === 'wheel') return wheel(e)
    if (e.type === 'fan') return fan(e)
    if (e.type === 'spot') {
      const d = pack.side[e.side], S9 = W.SIDE[e.side]
      if (S9.ico) { const n = doIt((x) => { const y = W.sideStep(x, e.side, e.i); return y && { g: y } })?.g; if (!n) return; const el = api.current.el(e.key); sfx(S9.sfx || 'pickup'); fx.sparkle(el, { color: '#fde68a', n: 14 }); floatText(api.current.hero(), `${S9.label} ${n.w.q[e.side].n}/${S9.goal}`, { size: 17 }); return }
      if (e.side === 'flags') { const n = doIt((x) => { const y = W.sideStep(x, 'flags', e.i); return y && { g: y } })?.g; if (!n) return; const el = api.current.el(e.key); sfx('build'); fx.sparkle(el, { color: '#fca5a5', n: 14 }); floatText(el, `ธง ${n.w.q.flags.n}/3`, { size: 17 }); return }
      if (e.side === 'song') { const n = doIt((x) => { const y = W.sideStep(x, 'song', e.i); return y && { g: y } })?.g; if (!n) return; const el = api.current.el(e.key); sfx('pickup'); fx.sparkle(el, { color: '#fde68a', n: 14 }); floatText(api.current.hero(), `หน้าโน้ต ${n.w.q.song.n}/3`, { size: 17 }); return }
      if (e.side === 'snowman') { const n = doIt((x) => { const y = W.sideStep(x, 'snowman', e.i); return y && { g: y } })?.g; if (!n) return; const el = api.current.el(e.key); sfx('build'); fx.smoke(el, { n: 10, r: 8, spread: 60, color: '#ffffff' }); fx.sparkle(el, { color: '#bfeaff', n: 14 }); floatText(el, `ตุ๊กตาหิมะ ${n.w.q.snowman.n}/3`, { size: 17 }); return }
      if (e.side === 'lamps') { const n = doIt((x) => { const y = W.sideStep(x, 'lamps', e.i); return y && { g: y } })?.g; if (!n) return; const el = api.current.el(e.key); sfx('el_fire'); fx.spark(el, { n: 14, colors: ['#fde68a', '#fdba74'] }); floatText(el, `โคม ${n.w.q.lamps.n}/3`, { size: 17 }); return }
      const add = (x) => W.sideStep(W.sideStart(x, 'silk'), 'silk', e.i), n = add(g); if (!n) return; sfx('whoosh'); fx.smoke(api.current.el(e.key), { n: 8 })
      if (n.w.q.silk.n >= 3) { setTalk({ lines: d.done, title: d.title, after: () => { const r = doIt((x) => { const y = add(x) || x; return W.sideDone(y, 'silk') }); if (!r) return; show(`สำเร็จ · ${d.title}`, r.got, r.g); setTimeout(() => moved('R3'), 900) } }) } else setTalk({ lines: n.w.q.silk.n === 1 ? [...d.ask, ['-', d.found[0]]] : [['-', d.found[1]]], title: n.w.q.silk.n === 1 ? d.title : '', after: () => update(add) })
    }
  }
  /** the first lever, the board, the lens, the stove: paid once, then the story goes on */
  const repair = (e) => { const f = e.fix, need = goal.need, r = doIt((x) => { const n = W.payOn(x, need, f.step); return n && { g: n } }, `need:${f.key}`); if (!r) return setPanel({ id: 'need', title: f.title, cost: need }); const el = api.current.el(e.key); sfx('build'); fx.debris(el, { n: 14 }); fx.sparkle(el, { color: '#fde68a', n: 14 }); api.current.punch(1.12, 500); later(420, () => say(f.key)) }
  /** a lever or a mirror is turned: the belts run the other way, the light goes elsewhere */
  const machine = (e) => {
    const el = api.current.el(e.key), mir = e.type === 'mirror'
    if (!turns) return setTalk({ lines: [['-', mir ? 'กระจกหมุนได้ แต่ไม่มีแสงส่องมาเลยสักเส้น ต้องซ่อมเครื่องฉายแสงในโถงก่อน' : 'คันโยกฝืดจนขยับไม่ได้ ต้องปลุกคันโยกตัวแรกที่ลานโรงงานก่อน']] })
    const st = { ...turned, [e.i]: mir ? (way(m9, turned, e.i) + 1) % 2 : turned[e.i] ? 0 : 1 }; setTurned(st); sfx(mir ? 'shield' : 'build'); el?.querySelector('.sp')?.animate?.(mir ? [{ scale: '1 1' }, { scale: '.1 1.05' }, { scale: '1 1' }] : [{ rotate: '0deg' }, { rotate: '6deg' }, { rotate: '0deg' }], { duration: 260 })
    if (!mir) { fx.debris(el, { n: 8, colors: ['#fdba74', '#94a3b8'] }); setTimeout(() => sfx('dash'), 120); floatText(api.current.hero(), 'สายพานกลับทาง!', { size: 17, color: '#fdba74' }); return }
    const was = light(m9, turned, more), on = light(m9, st, more), fresh = [...on.lit].filter((i) => !was.lit.has(i)), open = [...on.open].filter((i) => !was.open.has(i)), shut = [...was.open].some((i) => !on.open.has(i)), base = (M.stars || []).length
    if (fresh.length) setTimeout(() => { sfx('el_light'); fresh.forEach((i) => fx.sparkle(api.current.el(`cry${i}`), { color: '#fde047', n: 16 })) }, 140)
    if (open.length) setTimeout(() => { sfx('rumble'); api.current.punch(1.06, 400); floatText(api.current.hero(), 'ชั้นหนังสือเลื่อนเปิด!', { size: 17, color: '#fde68a' }) }, 380); else if (shut) floatText(api.current.hero(), 'ประตูบานหนึ่งปิดลง', { size: 15, color: '#cbd5e1' })
    if (more) { const n = [...on.lit].filter((i) => i >= base).length, t9 = D.since(sky.stars, now), k = D.deedKey('stars', t9); if (sky.stars?.key !== k) setSky('stars', { key: k, t: t9 }); if (n === 3) { const r = doIt((x) => D.deedDone(x, 'stars', Math.random, t9), k); if (r) setTimeout(() => { sfx('win'); setSky('stars'); api.current.punch(1.14, 700); pour({ x: api.current.at().x + 26, y: api.current.at().y + 8 }, 'ดาวติดครบสามดวง!', r.got, r.g) }, 700) } else if (n && fresh.some((i) => i >= base)) floatText(api.current.hero(), `ดาวคืนนี้ ${n}/3`, { size: 17, color: '#fde68a' }) }
  }
  /** the watch: the same place, long ago or now */
  const flip = () => {
    if (!M.twin || !W.canFlip(g) || busy || fight || !api.current || api.current.busy()) return
    const h = api.current.at(), to = era ? 0 : 1, by = flipSpot(map, era, h.x, h.y, shutGates(map, w)); if (by && (by[0] !== h.x || by[1] !== h.y)) api.current.hop(...by); if (!by) { sfx('error'); floatText(api.current.hero(), to ? 'ตรงนี้ในตอนนี้มีของขวางอยู่' : 'ตรงนี้เมื่อก่อนมีของขวางอยู่', { size: 15, color: '#fecaca' }); return }
    sfx('clash'); setTimeout(() => sfx(to ? 'wind' : 'magic'), 90); setToast(null); setDug(null); setDrop(null); if (load?.kind) setLoad(null); setEra(to); api.current.punch(1.08, 500); floatText(api.current.hero(), to ? 'ตอนนี้' : 'เมื่อก่อน', { size: 20, color: to ? '#cbd5e1' : '#fde68a' })
  }
  flipRef.current = flip; rushRef.current = rushOn
  const wheel = (e) => {
    const el = api.current.el(e.key)
    if (!W.wheelsWork(g)) { if (e.gate !== 'wheel') return setTalk({ lines: [['-', 'กังหันคุมน้ำฝืดจนหมุนไม่ไป ต้องซ่อมตัวหลักที่ท่าเรือก่อน']] }); const need = goal.need, r = doIt((x) => { const n = W.payOn(x, need, 15); if (n) n.w.tide = 0; return n && { g: n } }, 'need:wheel'); if (!r) return setPanel({ id: 'need', title: 'ซ่อมกังหันคุมน้ำ', cost: need }); sfx('build'); fx.debris(el, { n: 12 }); return say('wheel') }
    const up = !w.tide; if (load?.kind === 'crate' && !load.held && !walkable(build(load.m, up ? 1 : 0), load.x * 32, load.y * 32)) { setLoad(null); setTimeout(() => floatText(api.current.hero(), 'น้ำพาลังกลับไปที่เดิมแล้ว', { size: 15, color: '#a5f3fc' }), 900) } update((x) => W.turnTide(x)); sfx('whoosh'); setTimeout(() => sfx('splash'), 160); fx.sparkle(el, { color: '#67e8f9', n: 12 }); floatText(api.current.hero(), up ? 'น้ำขึ้น! แพลอยแล้ว' : 'น้ำลง! มีทางทรายโผล่', { size: 17, color: '#a5f3fc' }); asked.current = up ? null : map
  }
  const fan = (e) => {
    const el = api.current.el(e.key)
    if (e.gate === 'oil') { const need = goal.need, r = doIt((x) => { const n = W.payOn(x, need, 34); return n && { g: n } }, 'need:oil'); if (!r) return setPanel({ id: 'need', title: 'หยอดน้ำมันพัดลม', cost: need }); sfx('build'); fx.debris(el, { n: 12 }); return say('oil') }
    if (!W.fansTurn(g)) return setTalk({ lines: [['-', 'พัดลมหมุนอยู่ แต่พวงมาลัยสนิมเกาะแน่น หันไปทางอื่นไม่ได้'], ...(step === 33 || step === 34 ? [['me', 'ลานดาดฟ้าน่าจะมีคนซ่อมได้']] : [])] })
    const F = M.fans[e.i], n = ((turned[e.i] ?? F.n ?? 0) + 1) % F.lanes.length, [dx, dy] = F.lanes[n].d; setTurned({ ...turned, [e.i]: n }); sfx('build'); setTimeout(() => sfx('wind'), 120); el?.querySelector('.sp')?.animate?.([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '5deg' }, { rotate: '0deg' }], { duration: 340 }); fx.smoke(el, { n: 7, r: 6, spread: 70, color: '#e2e8f0' }); floatText(api.current.hero(), `ลมเปลี่ยนไปทาง ${dx > 0 ? 'ขวา →' : dx < 0 ? 'ซ้าย ←' : dy < 0 ? 'บน ↑' : 'ล่าง ↓'}`, { size: 17, color: '#bae6fd' })
  }
  /** at the edge of a roof, or down and up again */
  const edge = (k, d) => { if (k === 'flat') { if (load?.kind === 'case') setLoad(null); floatText(api.current.hero(), M.trunks ? 'โดนหีบเบียด! กลับมาตั้งหลัก' : 'แบนแต๊ดแต๋! รอให้ค้อนยกก่อน', { size: 15, color: '#fecaca' }); return } if (k === 'curve') { floatText(api.current.hero(), d > 0 ? '🔔 รถจะเอียงลง ↓' : '🔔 รถจะเอียงขึ้น ↑', { size: 16, color: '#fde68a' }); return } if (k === 'wait') { floatText(api.current.hero(), 'รอจังหวะ…', { size: 14, color: '#e2e8f0' }); return } if (k === 'lever') { const t = Date.now(); if (t < (gone.edge || 0)) return; gone.edge = t + 2600; floatText(api.current.hero(), M.mirrors ? 'ยังไปไม่ถึง หาทางเปิดชั้นหนังสือก่อน' : W.leversTurn(g) ? 'สายพานไม่ไปทางนั้น ลองสับคันโยก' : 'สายพานไม่ไปทางนั้น', { size: 15, color: '#fed7aa' }); return } if (k === 'fall' && M.set === 'works') { floatText(api.current.hero(), 'ตกสายพาน! ปีนกลับขึ้นมาแล้ว', { size: 15, color: '#fed7aa' }); return } if (k === 'fall') { floatText(api.current.hero(), 'หลุดลม! กลับมาเริ่มใหม่', { size: 15, color: '#bae6fd' }); return } const t = Date.now(); if (t < (gone.edge || 0)) return; gone.edge = t + 2600; floatText(api.current.hero(), k === 'none' ? 'สูงมาก… ต้องมีอะไรช่วยร่อน' : k === 'no' ? (W.fansTurn(g) ? 'ลมไม่ไปทางนั้น ลองหมุนพัดลม' : 'ลมไม่ไปทางนั้น') : 'ตรงนี้ไม่มีลม หาที่ที่มีเส้นลมพัด', { size: 15, color: '#bae6fd' }) }
  const stuck = () => { const t = Date.now(); if (t < (gone.stuck || 0)) return; gone.stuck = t + 2500; floatText(api.current.hero(), MAPS[map].ice ? 'น้ำแข็งขวางอยู่ เดินลงไปแล้วจะไถลจนชนอะไรสักอย่าง' : W.wheelsWork(g) ? 'น้ำขวางอยู่ ลองหมุนกังหัน' : 'น้ำขวางอยู่ ข้ามไม่ได้', { size: 15, color: '#a5f3fc' }) }
  /** every slide costs the torch a breath */
  const slid = () => { if (load?.kind !== 'fire') return; const n = load.left - 1; if (n < 0) { setLoad(null); sfx('fail'); fx.smoke(api.current.hero(), { n: 8, r: 6, rise: 26, color: '#94a3b8' }); floatText(api.current.hero(), 'คบไฟดับ กลับไปจุดใหม่ที่กระถาง', { size: 15, color: '#cbd5e1' }) } else setLoad({ ...load, left: n }) }
  const gate = (e) => {
    if (e.gate === 'g_sea') return setTalk({ lines: [['-', 'ป้ายเก่าเขียนว่า “ชายหาดปิดจนถึงพรุ่งนี้” มองข้ามรั้วไปเห็นฟ้าโล่ง ๆ'], ['me', 'พรุ่งนี้… ของวันไหนนะ']] })
    if (e.gate === 'g_bridge') { if (step < 4) return setTalk({ lines: [['-', 'สะพานขาดครึ่ง น้ำเชี่ยวเกินกว่าจะเดินลุยไป']] }); const need = W.STEPS[4].need, r = doIt((x) => { const n = W.payOn(x, need, 4); return n && { g: n } }, 'need:bridge'); if (!r) return setPanel({ id: 'need', title: 'ซ่อมสะพาน', cost: need }); sfx('build'); return say('bridge') }
    if (e.gate === 'stove') { const need = goal.need, r = doIt((x) => { const n = W.payOn(x, need, 25); return n && { g: n } }, 'need:stove'); if (!r) return setPanel({ id: 'need', title: 'จุดเตาสถานี', cost: need }); const el = api.current.el(e.key); sfx('el_fire'); fx.sheet(el, 'fire', { size: 190 }); api.current.punch(1.14, 600); return later(650, () => say('stove')) }
    if (e.q?.say) return setTalk({ lines: e.q.say.map((t) => ['-', t]) })
    const q = e.q, ok = W.skillOf(team, prof, q, g.bag)
    if (!ok) return setTalk({ lines: [['-', 'หินก้อนใหญ่ปิดปากทาง ข้างหลังมีลมเย็นพัดออกมา'], ['-', 'ต้องใช้คู่หูสายจู่โจมหรือป้องกัน หรือพลั่วช่างราง (มีขายที่ช่างตีเหล็ก)']] })
    const el = api.current.el(e.key); sfx('hit'); fx.debris(el, { n: 26, speed: 380 }); fx.smoke(el, { n: 10 }); setTimeout(() => { sfx('rumble'); update((x) => W.flag(x, q.id)); floatText(api.current.hero(), 'ทางเปิดแล้ว!', { size: 18 }) }, 260)
  }
  /** the win is written once, the moment the fight is decided; closing the scene only shows it */
  const commit = () => {
    const f = fight; if (!f || f.res) return f?.res
    const t = f.den || 0, res = doIt((x) => {
      const q = W.winW(x, { ids: f.ids, team: f.team, prof, night }), was = q.g, id = f.ids[0], den = t && D.deedReady(q.g, 'hunt', t) ? D.denMore(q.g, id, Math.random, t) : null
      if (den) { q.den = true; for (const k in den.got) if (k === 'coins') q.coins += den.got[k]; else q.mats[k] = (q.mats[k] || 0) + den.got[k]; if (den.gear) q.gear.push(den.gear) }
      if (W.FOES[id].boss) { const h = W.BOSS[id].head; if (!q.g.w.heads.includes(h) && q.g.w.kills[id] >= 3) { q.g.w.heads.push(h); q.newHead = h } }
      q.g = W.storyWin(was, f.story); return q
    }, t ? D.deedKey('hunt', t) : undefined)
    if (res && f.side) { const d = doIt((x) => W.sideDone(x, f.side)); if (d) { res.side = d.got; res.g = d.g } } // its prize is a receipt of its own: two devices, one prize
    if (t) setTrail(null); f.res = res; return res
  }
  const ended = (r) => {
    const res0 = r === true ? commit() : null, f = fight; setFight(null); api.current?.rest(2.2)
    if (r === null || r === false) { if (r === false) { setTimeout(() => setTalk({ lines: [[P.T && step >= 2 ? 'T' : '-', pack.lose[nth.current++ % pack.lose.length]]] }), 200); if (!MAPS[map].safe) go('town', 17.5, 13) } return }
    const res = res0, boss = W.FOES[f.ids[0]].boss, first = res.first, den = res.den
    away.current[boss ? `boss:${f.ids[0]}` : `${map}:${f.key}`] = Date.now() + (boss ? 20e3 : W.FOES[f.ids[0]].elite ? 180e3 : AWAY)
    const after = () => {
      const A = W.AFTER[f.story], names = old.slice(0, 3).map((o) => nameOf(o.key)).join(', ')
      if (A) say(A[2], () => { if (A[1]) moved(A[1]) }, W.BOSS[f.story] ? { old: names ? pack.old[0].replace('{names}', names) : pack.old[1] } : undefined)
      else if (f.side) { const d = pack.side[f.side]; setTalk({ lines: d.done, title: d.title, after: () => { if (res.side) { sfx('win'); setTimeout(() => moved(W.SIDE[f.side].res), 300) } } }) }
    }
    if (res.ups.length) setTimeout(() => { sfx('levelup'); const u = res.ups[0]; banner('LEVEL UP', { sub: res.ups.map((q) => `${nameOf(G.fieldForm(byId[q.id] || {}, prof))} Lv.${q.to}`).join(' · ') + ` · แต้มฝึก +${u.to - u.from}`, tone: 'gold', at: hud.current || document.body, ms: 1700 }) }, 700)
    pour({ x: f.x + halfOf(api.current.size.w, api.current.z) * 0.5, y: f.y + 8 }, den ? 'ตามรอยสำเร็จ!' : guest ? 'ชนะ!' : `ชนะ! EXP +${res.xp}`, { ...res.mats, coins: res.coins }, res.g, { gear: res.gear, note: res.requests?.length ? '📮 คำขอครบแล้ว ไปรับที่กระดานในเมือง' : null, sure: W.FOES[f.ids[0]].gear ? W.toSure(res.g, f.ids[0]) : null, then: f.story || f.side ? after : null, more: boss || res.newHead ? { ids: f.ids, xp: res.xp, newHead: res.newHead, first, boss } : null })
  }
  const onPlug = (id) => { const had = g.partner && g.partner !== id ? nameOf(timeline(byId[g.partner] || {}).at(-1)?.data.key) : null; update((x) => G.plugIn(x, id)); setPlug(false); setPanel(null); clearPlug(); sfx('levelup'); fx.rays({ x: innerWidth / 2, y: innerHeight * 0.4 }, { color: '#7ff3e0', r: 320, life: 1500 }); banner('ประตูเปิดแล้ว', { sub: had ? `${had} ย้ายไปอยู่ในเมือง เดินไปคุยได้เสมอ` : 'คู่หูของคุณก้าวเข้ามาแล้ว', tone: 'blue', at: hud.current || document.body, ms: 1900 }) }
  // for the play-through test only (dev server): take the next exit, look into the bag, let everything grow again
  if (import.meta.env.DEV) window.__dw = { say: (k) => say(k), cart: () => api.current.cart(), board: () => { const e = ents.find((q) => q.type === 'car'); return e && api.current.board(e.at) }, pump: (d) => api.current.pump(d), getoff: () => api.current.off(), throwBall: (i, x, y) => { const e = ents.find((q) => q.key === `ball${i}`); if (!e) return false; api.current.aim(e); api.current.throwBall(x, y); return true }, ball: () => api.current.ball(), rush: () => rush, leave: (k) => { const e = map === k ? null : wayTo(map, k); if (e) go(e.to, e.x, e.y) }, bag: () => g.bag, at: () => api.current.at(), reach: (free) => api.current.reach(free), solids: () => api.current.solids(), slide: (dx, dy) => api.current.slideTo(dx, dy), hop: (x, y) => api.current.hop(x * 32, y * 32), done: (k) => update((x) => W.flag(x, k)), turn: () => update((x) => W.turnTide(x) || x), fan: (i, n) => setTurned((t) => ({ ...t, [i]: n })), fans: () => turned, air: () => api.current.air(), walk: (x, y) => api.current.goTo({ x: x * 32, y: y * 32 }), tails: () => tailOn, era: () => era, flip: () => flipRef.current(), lever: (i) => setTurned((t) => ({ ...t, [i]: M.mirrors ? (way(m9, t, i) + 1) % 2 : t[i] ? 0 : 1 })), clk: (v) => api.current.clk(v), light: () => L9 && { lit: [...L9.lit], open: [...L9.open] }, view: () => viewOn, stars: () => more, busy: () => api.current.busy(), rest: (n = 999) => api.current.rest(n), goal: () => goalPoint, ents: () => ents.map((e) => ({ key: e.key, type: e.type, mark: e.mark, x: e.x, y: e.y, act: e.act })), guide: (key, x, y, want = null) => { const e = ents.find((q) => q.key === key), h = api.current.at(), o = machineHint(map, { era, st: turned, from: [h.x, h.y], to: e ? [e.x, e.y + (e.type === 'person' ? 3 : e.reachY ?? 14)] : [x * 32, y * 32], gates: gates.filter((q) => q.door == null), can: { turn: turns, flip: W.canFlip(g) }, want }); return o && { kind: o.kind, i: o.i, at: o.at, far: o.far } }, step: (n) => update((x) => { const y = structuredClone(x); y.w.step = n; return y }), jump: (k, x, y) => go(k, x, y), give: (o) => update((x) => { const n = structuredClone(x); for (const k in o) n.bag[k] = (n.bag[k] || 0) + o[k]; return n }), w: () => g.w, tool: () => update((x) => { const n = structuredClone(x); n.bag.k_pick = 1; return n }), regrow: () => update((x) => { const n = structuredClone(x); n.w.nodes = {}; return n }) }
  const stale = panel?.id === 'view' && !viewOn; if (stale) setPanel(null) // done on another device: the photo goes back
  const busy = !!(talk || (panel && !stale) || won || plug || pause || fade?.way === 'out'), partnerKey = me?.key || timeline(byId[g.partner] || {}).at(-1)?.data.key
  const forged = (id) => { const p = g.w.gear[id]; if (step === 3) next(4); setPanel((x) => ({ ...x, got: id, then: x.then || (step === 3 && 's4') })); return p }
  const lot = panel?.lot && W.LOTS[panel.lot]

  return <div className="dw" data-testid="dw" data-step={step} ref={(e) => { hud.current = e; if (e && e !== hudEl) setHud(e) }}>
    <WorldMap id={map} start={start} ents={ents} team={team} book={book} img={img} look={w.look} stage={stage} paused={busy || !!fight} fightAt={fight} grown={W.townLevel(g)} night={night} tick={tick} gates={gates} tide={tide} turns={turns} beams={L9} onStuck={stuck} onEdge={edge} onLand={() => setTick((n) => n + 1)} kite={W.canGlide(g)} turned={turned} swift={w.lots.loft ? 1.12 : 1} aero={w.look.head === 'h_aero'} api={api} target={busy ? null : goalPoint}
      load={carry} heaps={heaps} throws={throws} railStep={step} onRail={onRail} onSmash={onSmash} onBall={onBall} onSlide={slid} floor={drop ? <Loot key={drop.k} at={drop.at} z={Z} got={drop.got} gear={drop.gear} bag={drop.bag} to={() => menuBtn.current} /> : null}
      storm={!!MAPS[map].storm && step < MAPS[map].storm} onPass={pass} onUse={use} onTouch={touch} onLeave={(e) => { if (exitShut(e, w)) { const q = (M.gates || []).find((z) => z.step === e.step); if (q?.say) setTalk({ lines: q.say.map((t) => ['-', t]) }); else floatText(api.current.hero(), 'ทางนี้ยังไปไม่ได้', { size: 15, color: '#fde68a' }); return false } go(e.to, e.x, e.y) }}>
      {fight && hudEl && <Fight world={world} g={g} team={fight.team} ids={fight.ids} at={fight} z={api.current?.z || 1.6} hud={hudEl} size={api.current?.size || { w: 390, h: 640 }} stage3={stage} book={book} img={img} wait={w.wait} phones={w.look.head === 'h_phones'} sneak={!!fight.sneak} tough={fight.den ? D.DEN : null} punch={(k, ms) => api.current?.punch(k, ms)} onWait={(v) => update((x) => { const n = structuredClone(x); n.w.wait = v; return n })} onTiming={(v) => update((x) => ({ ...x, timing: v }))} onWin={commit} onEnd={ended} />}
    </WorldMap>
    {fade && <div className={`dw-iris ${fade.way}`} style={{ '--x': `${fade.x}px`, '--y': `${fade.y}px` }} />}
    {enc > 0 && fight && <div key={enc} className="dw-enc" aria-hidden="true" />}
    {!fight && !talk && start.key > 1 && named !== start.key && <div key={`${map}${start.key}`} className="dw-place" aria-hidden="true"><small>{pack.regions[W.regionOf(map) - 1].th}</small><b>{MAPS[map].th}</b></div>}
    {!fight && !talk && <div className="dw-hud">
      <button type="button" className="dw-pcard" onClick={() => (g.partner ? setPanel({ id: 'menu', tab: 'team' }) : setPlug(true))} data-testid="dg-partner">{partnerKey ? <Mon sha={book.art(partnerKey)} img={img} size={42} right still /> : <span className="q">🌀</span>}<span><b data-testid="dg-partner-name">{partnerKey ? nameOf(partnerKey) : 'ยังไม่มีคู่หู'}</b>{guest || !g.partner ? <small className="hot">{guest ? 'ตัวช่วยชั่วคราว · เสียบของคุณ' : 'แตะเพื่อเสียบตัวของคุณ'}</small> : <span className="dg-pstat">Lv.{lv.L} <Bar v={lv.into} max={lv.need} color="#fde047" h={7} /></span>}</span></button>
      <button type="button" className="dw-goal" onClick={() => setPanel({ id: 'menu', tab: 'story' })} data-testid="dw-goal"><small>{M.th}{goalAt && goalAt !== map ? ` → ${w.seen[goalAt] || goalAt === 'town' ? MAPS[goalAt].th : '???'}` : ''}</small><b>{pack.steps[step][0]}</b>{goal.need && <Cost g={g} cost={goal.need} items={items} />}</button>
      <span className="grow" /><span className="dg-lootchip" data-testid="dg-coins">◆ {g.coins}</span>{w.meal && <span className="dg-lootchip">🍙 {w.meal.n}</span>}<small className={sync === 'offline' ? 'dg-warn' : 'dg-muted'} data-testid="dg-sync">{{ ok: '☁️', saving: '☁️…', offline: '📴' }[sync]}</small>
      <button type="button" ref={menuBtn} className="dg-btn gold" onClick={() => setPanel({ id: 'menu', tab: g.partner ? 'gear' : 'bag' })} data-testid="dw-menu">☰ เมนู{G.focusLeft(g, g.partner) > 0 && g.partner ? <em>●</em> : null}</button>
    </div>}
    {M.twin && W.canFlip(g) && !fight && !busy && !race && <button type="button" className={`dw-flip ${era ? '' : 'then'} ${goalPoint?.flip ? 'hint' : ''}`} onClick={flip} data-testid="dw-flip" data-era={era ? 'now' : 'then'} aria-label={era ? 'ไปเมื่อก่อน' : 'กลับมาตอนนี้'}><Ico id="k_watch" size={50} /><small>{era ? 'ไปเมื่อก่อน' : 'กลับตอนนี้'}</small></button>}
    {flash9 > 0 && <i key={flash9} className="dw-snapflash" aria-hidden="true" />}
    {sky.photo && viewOn && !fight && !busy && <button type="button" className="dw-carry tap photo" onClick={() => setPanel({ id: 'view' })} data-testid="dw-viewbtn"><span>📷 ดูรูปอีกครั้ง</span></button>}
    {parts && pGot.length > 0 && !load && !fight && !busy && <div className="dw-carry" data-testid="dw-parts"><span>ชิ้นส่วน</span><span className="pips tail">{Array.from({ length: D.PARTS }, (_, i) => <i key={i} className={i < pGot.length ? 'on' : ''} />)}</span></div>}
    {race && !fight && <RaceClock race={race} secs={W.SIDE[race.k].secs} of={W.SIDE[race.k].spots.length} onOut={() => { lap.current = null; setRace(null); sfx('error'); banner('หมดเวลา', { sub: 'คุยกับเจ้าของสนามเพื่อลองใหม่ วิ่งยาว ๆ จะเร็วขึ้น', tone: 'red', at: hud.current || document.body, ms: 1700 }) }} />}
    {tl.got.length > 0 && tailOn && !load && !fight && !busy && <div className="dw-carry" data-testid="dw-tails"><span>หางว่าว</span><span className="pips tail">{Array.from({ length: D.TAILS }, (_, i) => <i key={i} className={i < tl.got.length ? 'on' : ''} />)}</span></div>}
    {rush && !load && !fight && !busy && <div className="dw-carry" data-testid="dw-rush"><span>ฟองในทราย</span><span className="pips tail">{rush.list.map((_, i) => <i key={i} className={rush.got.includes(i) ? 'on' : i < rush.i ? 'miss' : ''} />)}</span></div>}
    {load && !fight && !busy && <div className="dw-carry" data-testid="dw-carry">{load.kind === 'case' ? <><span>🧳 กระเป๋าสี{CASE[load.c][0]} → โคมสี{CASE[load.c][0]}</span><button type="button" onClick={() => { setLoad(null); sfx('place') }}>วางคืน</button></> : load.kind === 'crate' ? <><span>📦 {load.held ? 'เอาลังไปส่งที่ท่าเรือ' : 'ลังวางอยู่ที่' + MAPS[load.m].th}</span>{load.held && <button type="button" onClick={() => { const h = api.current.at(); setLoad({ ...load, held: false, m: map, x: h.x / 32, y: h.y / 32 }); sfx('place') }} data-testid="dw-putdown">วาง</button>}</> : <><span>คบไฟ</span><span className="pips" data-testid="dw-torch" data-left={load.left}>{Array.from({ length: load.of }, (_, i) => <i key={i} className={i < load.left ? 'on' : ''} />)}</span></>}</div>}
    {toast && !fight && !won && <div className={`dw-toast ${toast.id ? 'long' : ''}`} key={toast.k} data-testid="dw-toast"><b>{toast.title}</b><Got max={6} got={toast.got} items={items} gear={toast.gear} />{toast.id && g.w.gear[toast.id] && <div className="dw-tgear" style={{ '--c': W.RARE[g.w.gear[toast.id].r][1] }}><Ico id={g.w.gear[toast.id].b} size={38} /><span><b>{W.GEAR[g.w.gear[toast.id].b].th}</b>{W.wornBy(g, toast.id) === wearer ? <small className="dg-ok">ใส่แล้ว</small> : <Compare g={g} who={wearer} id={toast.id} />}</span>{wearer && W.wornBy(g, toast.id) !== wearer && <button type="button" className={`dg-btn ${against(g, wearer, toast.id).up ? 'gold' : ''}`} onClick={(e) => { update((x) => W.wear(x, wearer, toast.id)); sfx('build'); fx.debris(e.currentTarget, { n: 10, colors: ['#fde047', '#ffffff'] }); clearTimeout(gone.current); gone.current = setTimeout(() => setToast(null), 1100) }} data-testid="dw-wearnow">ใส่เลย</button>}</div>}{toast.sure != null && !toast.id && <small>อุปกรณ์การันตีในอีก {toast.sure} ครั้ง</small>}{toast.note && <small className="dg-ok">{toast.note}</small>}</div>}
    {talk && <Talk key={talk.id || talk.lines[0][1]} lines={talk.lines} people={P} img={img} look={w.look} stage={stage} title={talk.title} fill={talk.fill} onEnd={() => { const a = talk.after; setTalk(null); a?.() }} />}
    {won && (() => { const end = () => { const a = won.after; setWon(null); a?.() }, id = won.gear[0]; return <Sheet title={won.boss ? 'ชนะบอส!' : won.title} id="dg-result" onClose={end}>
      {id && <GearShow g={g} who={wearer} id={id} onWear={() => { update((x) => W.wear(x, wearer, id)); sfx('build') }} onKeep={() => (won.gear.length > 1 ? setWon({ ...won, gear: won.gear.slice(1) }) : end())} />}
      {won.plain && g.w.gear[won.plain] && <div className="dw-new" style={{ '--c': W.RARE[g.w.gear[won.plain].r][1] }}><GearCard p={g.w.gear[won.plain]} onClick={() => {}} /></div>}
      {won.newHead && <p className="dg-ok"><Ico id={won.newHead} size={36} /> ได้ {W.HEADS[won.newHead].th}</p>}
      {!id && <><Got got={Object.fromEntries(Object.entries(won.got).filter(([k]) => k !== 'gear'))} items={items} gear={g.w.gear} />{won.xp > 0 && <p>EXP +{won.xp}</p>}<button type="button" className="dg-btn gold big" onClick={end} data-testid="dg-result-ok">ไปต่อ</button></>}</Sheet> })()}
    {panel?.id === 'menu' && <Sheet wide title="สมุดเดินทาง" id="dw-menu-sheet" onClose={() => setPanel(null)}>
      <nav className="dg-tabs dg-views">{TABS.map(([id, th]) => <button key={id} type="button" className={`dg-tab ${panel.tab === id ? 'on' : ''}`} onClick={() => setPanel({ id: 'menu', tab: id })} data-testid={`dw-tab-${id}`}>{th}</button>)}</nav>
      {panel.tab === 'team' && <><div className="dg-row"><button type="button" className="dg-btn gold" onClick={() => setPlug(true)} data-testid="dg-plug">🌀 เสียบตัวจากเครื่อง</button>{g.partner && <span className="dg-lootchip">❤ ผูกพัน {G.bondLevel(g.bond[g.partner])}/5</span>}{step >= W.PART_END[1] && <span className="dg-row" data-testid="dw-heat"><small>ความเข้มของศึก</small>{Array.from({ length: step >= W.END ? 9 : 6 }, (_, h) => h).map((h) => <button key={h} type="button" className={`dg-chip sm ${(w.heat || 0) === h ? 'on' : ''}`} onClick={() => update((x) => { const n = structuredClone(x); n.w.heat = h; return n })}>{h}</button>)}<small className="dg-muted">ศัตรูแรงขึ้น {Math.round((W.HEAT(w.heat) - 1) * 100)}% · โอกาสอุปกรณ์ +{(w.heat || 0) * 20}%</small></span>}</div>{guest || !g.partner ? <div className="dg-empty"><b>{guest ? `${nameOf(me.key)} มาช่วยชั่วคราว` : 'ยังไม่มีคู่หู'}</b><span>เสียบตัวที่คุณเลี้ยงจากเครื่องจริง แล้วเลเวล แต้มฝึก และชิปจะเป็นของคุณเอง</span></div> : <Power {...{ world, g, update, team, book, img }} />}</>}
      {panel.tab === 'gear' && <GearPage {...{ g, update, lives: mine.lives, prof, book, img, team }} />}
      {panel.tab === 'bag' && <Bag {...{ g, update, world, name: partnerKey ? nameOf(partnerKey) : '' }} />}
      {panel.tab === 'wear' && <Wardrobe {...{ g, update, stage, world }} />}
      {panel.tab === 'book' && <HuntBook {...{ g, world, img }} />}
      {panel.tab === 'story' && <Journal g={g} pack={pack} replay={(k) => { setPanel(null); setTalk({ id: k, lines: scene(pack, k), fill: { old: pack.old[1] } }) }} />}
      {panel.tab === 'map' && <MapPage g={g} deeds={D.openDeeds(g, now, { hunt: tHunt, crate: tCrate, fire: tFire, tail: tTail, parts: tPart, photo: tView, bags: tBag, stars: D.since(sky.stars, now) })} at={map} target={goalAt} onGo={step >= 2 ? (k) => { setPanel(null); if (load) setLoad(null); const e = MAPS[k].exits[0], s = k === 'town' ? [17.5, 13] : (() => { const q = build(k), [x, y] = exitSpot(q, e); return [x / 32 + (e.side === 'W' ? 1.4 : e.side === 'E' ? -1.4 : 0), y / 32 + (e.side === 'N' ? 1.6 : e.side === 'S' ? -1.6 : 0)] })(); go(k, ...s) } : null} />}
    </Sheet>}
    {panel?.id === 'smith' && <Sheet wide title={W.LOTS.smith.th} sub={P.R1.name} id="dw-panel" face={<Mon sha={P.R1.sha256} img={img} size={56} still />} onClose={() => { const k = panel.then; setPanel(null); if (k) say(k) }}>{panel.got && g.w.gear[panel.got] && <div className="dw-new" style={{ '--c': W.RARE[g.w.gear[panel.got].r][1] }}><GearCard p={g.w.gear[panel.got]} id="dw-forged" onClick={() => {}} /><button type="button" className="dg-btn gold" onClick={() => { update((x) => W.wear(x, guest ? 'guest' : g.partner, panel.got)); sfx('build'); setPanel({ id: 'smith', then: panel.then }) }} data-testid="dw-wearforged">ใส่เลย</button></div>}<Smith {...{ g, update, world, onForged: forged }} />{!g.bag.k_pick && step >= 4 && <div className="dg-ask"><span className="ic"><Ico id="k_pick" size={36} /></span><div><b>พลั่วช่างราง</b><small>ทุบหินขวางทางได้เอง ใช้ได้ตลอด</small><Cost g={g} cost={{ m_rail: 5, m_chip: 3 }} items={items} /></div><button type="button" className="dg-btn gold" disabled={!W.can(g, { m_rail: 5, m_chip: 3 })} onClick={() => { const n = W.handIn(g, { m_rail: 5, m_chip: 3 }); if (n) { n.bag.k_pick = 1; update(() => n); sfx('build') } }} data-testid="dw-pick">ทำ</button></div>}</Sheet>}
    {[...Object.keys(W.LOTS).filter((k) => k !== 'smith')].includes(panel?.id) && <Sheet wide={panel.id === 'tailor' || panel.id === 'clock'} title={W.LOTS[panel.id].th} sub={P[W.LOTS[panel.id].res].name} id="dw-panel" face={<Mon sha={P[W.LOTS[panel.id].res].sha256} img={img} size={56} still />} onClose={() => setPanel(null)}>{panel.id === 'kitchen' && <Kitchen {...{ g, update, world }} />}{panel.id === 'shop' && <Shop {...{ g, update, world, onGear: (id) => floatText({ x: innerWidth / 2, y: innerHeight / 2 }, `ได้ ${W.GEAR[g.w.gear[id]?.b]?.th || 'อุปกรณ์'}`, {}) }} />}{panel.id === 'yard' && <Yard {...{ g, update, lives: mine.lives, prof, book, img, now }} />}{panel.id === 'onsen' && <Onsen {...{ g, update }} />}{panel.id === 'post' && <PostOffice {...{ g, update, world }} />}{panel.id === 'loft' && <KiteLoft />}{panel.id === 'photo' && <PhotoRoom {...{ g, update, team, book, img, look: w.look, stage }} />}{W.LOTS[panel.id].line && <Passive lot={W.LOTS[panel.id]} />}{panel.id === 'lost' && <LostRoom {...{ g, update }} />}{panel.id === 'stage' && <Stage {...{ g, update }} />}{panel.id === 'clock' && <ClockTower {...{ g, update, world, img }} />}{panel.id === 'tailor' && <Wardrobe {...{ g, update, stage, world, sewing: true }} />}</Sheet>}
    {panel?.id === 'lot' && lot && <Sheet title={W.lotState(g, panel.lot) === 'ready' ? `ซ่อมเป็น${lot.th}` : 'ตู้รถร้าง'} id="dw-panel" onClose={() => setPanel(null)}>{W.lotState(g, panel.lot) === 'ready' ? <><p>{P[lot.res].name} จะมาเปิดที่นี่ · {lot.does}</p><Cost g={g} cost={lot.cost} items={items} /><button type="button" className="dg-btn gold big" disabled={!W.can(g, lot.cost)} onClick={() => { const k = panel.lot, made = doIt((x) => { const n = W.buildLot(x, k); if (n && k === 'smith' && x.w.step === 2) { n.w.step = 3; n.bag.m_chip = (n.bag.m_chip || 0) + 4; n.bag.m_vine = (n.bag.m_vine || 0) + 2 } return n && { g: n } }); if (!made) return; setPanel(null); const el = api.current.el(`lot_${k}`), who = [...new Set([lot.res, w.res.R1 && P.R1 ? 'R1' : null, ...Object.keys(w.res)])].filter((r) => r && P[r]).slice(0, 2), quick = !motionOn().full; setCrew({ k, who }); if (!quick) [0, 420, 840, 1260].forEach((d, i) => setTimeout(() => { sfx(i % 2 ? 'hit' : 'build'); fx.smoke(el, { n: 9, r: 11, spread: 110, color: '#d8cfa8' }); fx.debris(el, { n: 7, colors: ['#b98a55', '#7c4a1e', '#94a3b8'] }) }, 240 + d)); later(quick ? 60 : 1900, () => { setCrew(null); sfx('win'); api.current.punch(1.14, 700); fx.debris(el, { n: 20, colors: ['#fde047', '#b98a55', '#ffffff'], speed: 320 }); requestAnimationFrame(() => api.current.el(`lot_${k}`)?.querySelector('.sp')?.animate?.([{ scale: '1.1 .2' }, { scale: '.94 1.14' }, { scale: '1.03 .96' }, { scale: '1 1' }], { duration: 420 })); banner(`${lot.th} เปิดแล้ว!`, { sub: lot.does, at: hud.current || document.body, ms: 1700 }); if (k === 'smith') setTimeout(() => say('b_smith'), 900) }) }} data-testid="dw-build">ซ่อมเลย</button></> : <p>ตู้รถไฟเก่าที่ไม่มีใครอยู่ ถ้ามีคนอยากมาเปิดร้าน ที่นี่คงเหมาะดี</p>}</Sheet>}
    {panel?.id === 'view' && viewOn && <Sheet title="รูปถ่ายใบเก่า" id="dw-panel" onClose={() => setPanel(null)}><Photo at={viewOn} /><p>ที่ไหนในหมู่บ้านนะ หาให้เจอ แล้วสลับไปเมื่อก่อนเพื่อถ่ายซ้ำจากที่เดิม</p></Sheet>}
    {panel?.id === 'need' && <Sheet title={panel.title} id="dw-panel" onClose={() => setPanel(null)}><p>ของยังไม่ครบ</p><Cost g={g} cost={panel.cost} items={items} />{Object.keys(panel.cost).map((k) => <p key={k} className="dg-muted"><Thing id={k} /> {W.THINGS[k][0]} · {W.THINGS[k][1]}</p>)}</Sheet>}
    {panel?.id === 'asks' && <Sheet wide title="กระดานคำขอ" id="dw-panel" onClose={() => setPanel(null)}>{byId[g.partner] ? <Asks {...{ g, update, prof, models, items, mine, life: byId[g.partner] }} /> : <p className="dg-muted">คำขอรายสัปดาห์เปิดเมื่อคุณเสียบคู่หูจากเครื่องของตัวเอง</p>}</Sheet>}
    {panel?.id === 'station' && <Sheet title="สถานีชุมทาง" id="dw-panel" onClose={() => setPanel(null)}><div className="dw-town"><b>{W.TOWN_TH[W.townLevel(g) - 1]}</b><Bar v={W.townPoints(g)} max={W.TOWN_LV[W.townLevel(g)] || W.townPoints(g)} color="#7ff3e0" h={12} /><small>ผู้อยู่ {old.length + Object.keys(w.res).length} · ตู้รถที่เปิดแล้ว {Object.keys(w.lots).length}/{W.openLots(g).length}{W.TOWN_LV[W.townLevel(g)] ? ` · อีก ${W.TOWN_LV[W.townLevel(g)] - W.townPoints(g)} แต้มเมืองจะโตขึ้น` : ''}</small></div><h4>เส้นทางเดินรถ</h4>{pack.regions.slice(0, W.partOf(g)).map((r, i) => <p key={r.th}><b className={step >= W.PART_END[i + 1] ? 'dg-ok' : 'dg-muted'}>{step >= W.PART_END[i + 1] ? '●' : '○'} {r.th}</b></p>)}<p className="dg-muted">{step >= W.END ? pack.regions.at(-1).next : 'ป้ายสถานีถัดไปจางจนอ่านไม่ออก'}</p></Sheet>}
    {panel?.id === 'resident' && byId[panel.life] && (() => { const id = panel.life, k = timeline(byId[id]).at(-1)?.data.key, can = G.fieldForm(byId[id], prof), L = G.levelOf(g.xp[id]), max = G.squadMax(g), lines = pack.talk.old; return <Sheet title={nameOf(k)} sub={`Lv.${L.L} · ผูกพัน ${G.bondLevel(g.bond[id])}/5`} id="dg-resident-sheet" face={<Mon sha={book.art(k)} img={img} size={84} />} onClose={() => setPanel(null)}><p className="dg-say">“{lines[(id.charCodeAt(0) + new Date().getDate()) % lines.length][1]}”</p><div className="dg-actions"><button type="button" className="dg-btn" onClick={(e) => { const r = G.talk(g, id); if (r.up) { update(() => r.g); sfx('heal'); floatText(e.currentTarget, 'ผูกพัน +1', { color: '#fda4af' }) } else floatText(e.currentTarget, 'วันนี้คุยกันแล้ว', { size: 14 }) }} data-testid="dg-talk">💬 คุยเล่น</button><button type="button" className="dg-btn gold" disabled={!can} onClick={() => onPlug(id)} data-testid="dg-call">ไปลุยด้วยกัน (เป็นคู่หู)</button><button type="button" className="dg-btn" disabled={!can || !max} onClick={() => { update((x) => G.toggleSquad(x, id)); setPanel(null); sfx('tap') }} data-testid="dg-squad">{g.squad.includes(id) ? 'ออกจากทีม' : 'ชวนเข้าทีม'}</button></div>{!can && <p className="dg-muted">ร่างนี้ยังสู้ไม่ได้ (ยังเด็กอยู่ หรือไม่มีข้อมูลในสมุด)</p>}{!max && <p className="dg-muted">ช่องผู้ช่วยเปิดเมื่อช่วยแม่ครัวกลับมาได้</p>}</Sheet> })()}
    {plug && <GateSheet ctx={ctx} gated={g.gated} device={plugDevice} onPlug={onPlug} onClose={() => { setPlug(false); clearPlug() }} goDevices={goDevices} />}
  </div>
}
