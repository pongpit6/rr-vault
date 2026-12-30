/**
 * The walking hunt (owner 30 Dec 2026): he walks the town and the lands himself, meets the monsters where they live and fights on the spot, turn by turn.
 * The idle hunt goes on beside it, unchanged. This file joins four things: the canvas (stage.js), the rules (lib/walk/fight.js), what stands where and what is
 * paid (rpg.walk…, lib/walk/field.js) and the panels. Positions and wounds are saved at every change of map, camp fire and fight.
 */
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Stage, blow, nick, fmtDmg, COLOUR } from './stage'
import { MakerCrafts, QuestRows, SkillIcon, ThingIcon, TownWorks, questList } from './bits'
import * as FT from '../../lib/walk/fight'
import * as FI from '../../lib/walk/field'
import { MAPS, FOLK, exitTo, shutOf, CHAIN } from '../../lib/walk/lands'
import { CRAFTS, FIGHT_ITEMS, FIELD_ITEMS, MAKERS } from '../../lib/walk/craft'
import { WORKS, worksStage } from '../../lib/questBook'
import { MON_BY_ID, itemName, NPC_INFO, mapUnlocked, MAP_BY_ID, bossUp, bossAfterOf } from '../../lib/farm'
import { normalsOf } from '../../lib/farmData'
import { STANCES, MON_COUNTER, STANCE_BY_ID } from '../../lib/combatStats'
import { NPC_BY_ID, RESIDENTS } from '../../lib/town'
import { QUEST_GIVERS } from '../../lib/npcQuest'
import { heartsAt, HEARTS } from '../../lib/hearts'
import { isNight } from '../../lib/timeOfDay'
import { heroPic } from '../../lib/heroStage'
import { bigOf } from '../../lib/bigSheets'
import { sfx, voice } from '../../lib/sfx'
import { pushTheme, setHeat } from '../../lib/music'
import { motionOn } from '../../lib/juice'
import ItemIcon from '../ItemIcon'
import SoundBtns from '../SoundBtns'
import { Emo, X } from '../px'
import './walk.css'

const TH = { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }, PIC = { knight: heroPic, healer: () => 'big/mate_healer', mage: () => 'big/mate_mage', ranger: () => 'big/mate_ranger' }
const SPR = { knight: 'hero_idle', healer: 'healer_idle', mage: 'mage_idle', ranger: 'ranger_idle' }
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' }
const Face = ({ id, size = 30, src = null }) => { const c = useRef(null); useEffect(() => { const im = new Image(), g = c.current?.getContext('2d'); if (!g) return; im.onload = () => { g.clearRect(0, 0, 30, 30); g.imageSmoothingEnabled = false; if (src) { const s = Math.min(im.width, im.height, 64); g.drawImage(im, 0, 0, s, s, 1, 1, 28, 28) } else g.drawImage(im, 17, 4, 30, 30, 0, 0, 30, 30) }; im.src = `./sprites/${src || faceOf(id)}.png` }, [id, src]); return <canvas ref={c} width="30" height="30" style={{ width: size, height: size }} aria-hidden="true" /> }
const faceOf = (id) => heroSheetName(SPR[id])
let sheetName = (n) => n; const heroSheetName = (n) => sheetName(n)
import('../../lib/heroStage').then((m) => { sheetName = m.heroSheet }).catch(() => {})

export default function WalkHunt({ rpg, start = null, onClose }) {
  const R = useRef(rpg); R.current = rpg
  const cv = useRef(null), box = useRef(null), st = useRef(null), F = useRef(null), tap = useRef(0), foot = useRef(null)
  const [, redraw] = useReducer((n) => n + 1, 0), [map, setMap] = useState(null), [near, setNear] = useState(null), [hud, setHud] = useState(null), [panel, setPanel] = useState(null), [toasts, setToasts] = useState([]), [fade, setFade] = useState(false), [cut, setCut] = useState(null), [tab, setTab] = useState('act'), [aimFor, setAimFor] = useState(null), [relay, setRelay] = useState(null), [end, setEnd] = useState(null), [fast, setFast] = useState(() => { try { return localStorage.getItem('wk_fast') === '1' } catch { return false } })
  const hp = useRef(null), alive = useRef(true), busy = useRef(false), used = useRef({}), toastN = useRef(0), mapRef = useRef(null)
  const W = () => FI.walkOf(R.current.farm), joined = () => R.current.party.filter((p) => p.joined).map((p) => p.id)
  const say = (text, o = {}) => { const id = ++toastN.current; setToasts((l) => [...l.slice(-4), { id, text, ...o }]); setTimeout(() => alive.current && setToasts((l) => l.filter((x) => x.id !== id)), o.ms || 2600) }
  const save = (patch) => R.current.walkSave(patch)
  const here = () => { const a = st.current?.me; return { map: mapRef.current, x: +(a.x / 32).toFixed(2), y: +(a.y / 32).toFixed(2), hp: hp.current } }

  /* ---------- what stands on the map ---------- */
  const entsOf = (id) => {
    const m = MAPS[id], w = W(), f = R.current.farm, now = Date.now(), P = (c) => [c[0] * 32, c[1] * 32], out = []
    for (const c of m.camps || []) if (id !== 'town') { const [x, y] = P([c[1], c[2]]), lit = !!w.camps[c[0]]; out.push({ key: `camp:${c[0]}`, camp: c[0], x, y, prop: lit ? 'fire1' : 'fire0', solid: 18, act: lit ? 'พักที่กองไฟ' : 'จุดไฟ', th: lit ? 'กองไฟ' : 'กองไฟดับ', glow: lit ? 96 : 0, h: 50, wide: 40 }) }
    for (const c of m.chests || []) { const [x, y] = P([c[1], c[2]]), on = !!w.open[c[0]]; out.push({ key: `chest:${c[0]}`, chest: c[0], x, y, pic: on ? 'chest_open' : 'chest_closed', w: 34, h: 34, solid: 12, act: on ? null : 'เปิดหีบ', th: on ? null : 'หีบ' }) }
    ;(m.gather || []).forEach((g, i) => { const [x, y] = P([g[2], g[3]]); if (FI.backAt(w.gt[`${id}:${i}`], `${id}:${i}`, 'gather') <= now) out.push({ key: `gather:${i}`, gather: i, x, y, prop: g[0], act: 'เก็บ', th: itemName(g[1]), h: 40 }) })
    for (const s of m.seeds || []) if (!w.open[s[0]]) { const [x, y] = P([s[1], s[2]]); out.push({ key: `find:${s[0]}`, find: s[0], x, y, prop: 'seed', act: 'เก็บต้นกล้า', th: 'ต้นกล้าเรืองแสง', glow: 34, h: 30 }) }
    for (const s of m.sights || []) { const [x, y] = P([s[1], s[2]]); out.push({ key: `find:${s[0]}`, find: s[0], sight: s[3], x, y, act: w.open[s[0]] ? null : 'หยุดดู', th: s[3], h: 20, near: 14 }) }
    for (const g of m.gates || []) if (!w.open[g.id]) { const [x, y] = P([g.x, g.y]); out.push({ key: `gate:${g.id}`, gate: g, x, y: y + 16, prop: g.look === 'thorn' ? 'thorn' : null, act: g.by ? (joined().includes(g.by) ? 'ให้ไพร์เผาหนาม' : 'ดู') : 'ดู', th: g.th, h: 40, near: 22, wide: 50 }) }
    if (m.boss && !bossUp(f, m.land)) { const [x, y] = P([m.boss[1], m.boss[2]]); out.push({ key: 'den', den: 1, x, y: y - 18, act: 'ส่องดูโพรงราก', th: 'โพรงราก', h: 40, near: 16 }) }
    if (id === 'town') { const b = P(m.board), k = P(m.works); out.push({ key: 'board', board: 1, x: b[0], y: b[1], act: 'ดูสมุดเควสต์', th: 'กระดานเควสต์', h: 80, near: 14, wide: 44, mark: questList(R.current).some((q) => q.ready) ? '✓' : null }); out.push({ key: 'works', works: 1, x: k[0], y: k[1] + 44, act: 'ช่วยสร้างลานเมือง', th: 'งานสร้างเมือง', h: 30, near: 18 }) }
    return out
  }
  const extraOf = (id) => {
    if (id !== 'town') return []; const f = R.current.farm, s = worksStage(f), w = W(), out = [], at = { garden: [14.4, 19.9], fountain: [18, 18.3], bell: [22, 16.9], pillar: [14.2, 15.4] }; WORKS.forEach((k, i) => { if (i < s) out.push({ k: k.prop, x: at[k.prop][0] * 32, y: at[k.prop][1] * 32 }) }); if (s < WORKS.length) { const p = at[WORKS[s].prop]; out.push({ k: 'heap', x: p[0] * 32, y: p[1] * 32 }) }
    if (w.kit?.arch) out.push({ k: 'arch', x: 18 * 32, y: 22.6 * 32 }); if (w.q?.['d:fa2']) out.push({ k: 'seedbed', x: 10.6 * 32, y: 25.6 * 32 }); return out
  }
  const folkOf = (id) => {
    if (id !== 'town') return []; const town = R.current.town?.npcs || [], l = questList(R.current)
    return Object.entries(FOLK).filter(([, o]) => !o.hired || town.includes(o.hired)).map(([npc, o]) => ({ key: npc, id: npc, npc, pic: npc, x: o.x * 32, y: o.y * 32, th: QUEST_GIVERS[npc] || NPC_BY_ID[o.hired]?.name || RESIDENTS.find((r) => r.sprite === npc)?.name, act: 'คุย', h: 48, wide: 36, mark: l.some((q) => q.npc === npc && q.ready) ? '✓' : l.some((q) => q.npc === npc && !q.done && q.rep === 'S' && q.field) ? '!' : null }))
  }
  const packsOf = (id) => FI.standing(R.current.farm, id).map((p) => ({ ...p, name: p.kind === 'pack' ? null : MON_BY_ID[p.mons[0]].name }))
  const fresh = () => { const s = st.current, id = mapRef.current; if (!s || !id) return; s.setEnts(entsOf(id), folkOf(id), extraOf(id), shutOf(id, W().open)); if (!s.fight) s.setPacks(packsOf(id)); s.night = isNight() ? 1 : 0; aim() }
  /** the arrow points to where the open walk leads: his own aim on the map sheet, else nothing */
  const goal = useRef(null), aim = () => { const s = st.current, g = goal.current; if (!s) return; if (!g) { s.aim = null; return } if (g.map === mapRef.current) { s.aim = { x: g.x * 32, y: g.y * 32 }; return } const e = exitTo(mapRef.current, g.map); s.aim = e ? (e.side === 'N' ? { x: (e.at + 1) * 32, y: 30 } : { x: (e.at + 1) * 32, y: MAPS[mapRef.current].h * 32 - 20 }) : null }
  const enter = (id, at, quick = false) => {
    const go = () => { if (!alive.current) return; mapRef.current = id; setMap(id); setNear(null); const mates = joined().filter((m) => m !== 'knight'); if (W().escort) mates.push('scout'); st.current.broken = !W().open.g_bridge; st.current.load(id, { x: at.x * 32, y: at.y * 32 }, { shut: shutOf(id, W().open), packs: packsOf(id), ents: entsOf(id), folk: folkOf(id), extra: extraOf(id), mates }); st.current.night = isNight() ? 1 : 0; if (id === 'town' && Object.values(hp.current).some((v) => v < 1)) { hp.current = Object.fromEntries(joined().map((m) => [m, 1])); say('กลับถึงเมือง พักจน HP เต็มแล้ว', { e: '💗' }) } save({ at: { ...here(), x: at.x, y: at.y }, camps: { ...W().camps, town: 1 } }); aim(); setFade(false); redraw() }
    if (quick) return go(); st.current?.let(); setFade(true); sfx('dash'); setTimeout(go, 260)
  }

  /* ---------- start and stop ---------- */
  useEffect(() => {
    alive.current = true; const w = W(), at0 = w.at?.map && MAPS[w.at.map] ? w.at : { map: 'town', x: 18, y: 15.6 }, saved = at0.hp || {}; hp.current = Object.fromEntries(joined().map((m) => [m, saved[m] > 0 ? saved[m] : 1]))
    const s = (st.current = new Stage(cv.current, { onTouch: (p, first) => meet.current(p, first), onUse: (e) => use.current(e), onNear: (e) => setNear(e), onExit: (e) => leave.current(e), onUnit: (id) => pick.current(id) })), fit = () => { const r = box.current.getBoundingClientRect(); s.size(r.width, r.height, Math.min(3, window.devicePixelRatio || 1)) }; fit(); const o = new ResizeObserver(fit); o.observe(box.current); if (import.meta.env.DEV) window.__walk = { s, F, FT, meet, use, enter, hp, R } // for the browser tests
    const land = start && Object.keys(MAPS).find((k) => MAPS[k].land === start || k === start), open = !land || !MAPS[land].land || mapUnlocked(MAP_BY_ID[MAPS[land].land], { level: rpg.level, realmTier: rpg.realm.tier }).ok
    if (land && open && MAPS[at0.map].land !== MAPS[land].land) { const e = MAPS[land].land ? { x: 15.6, y: 32.2 } : { x: 18, y: 15.6 }; enter(land, e, true) } else enter(at0.map, at0, true)
    const key = (on) => (e) => { if (e.target.closest?.('input,textarea')) return; if (KEYS[e.code]) { if (!s.fight && !s.paused) { e.preventDefault(); s.key(KEYS[e.code], on) } return } if (!on || e.repeat) return; if (e.code === 'Escape') { e.preventDefault(); esc.current(); return } if (['Space', 'KeyE', 'Enter'].includes(e.code)) { if (e.target.closest?.('button') && e.code !== 'KeyE' && !busy.current) return; e.preventDefault(); if (s.fight) tap.current = performance.now(); else if (nearR.current && !s.paused) use.current(nearR.current) } else if (s.fight && /^Digit[1-4]$/.test(e.code)) hot.current(+e.code.slice(5) - 1) }
    const dn = key(true), up = key(false), off = () => s.let(), vis = () => { if (document.hidden) { s.let(); if (mapRef.current && !s.fight) save({ at: here() }) } }; addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', off); document.addEventListener('visibilitychange', vis); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const id = setInterval(() => { if (!s.fight && !s.paused) fresh() }, 20e3)
    return () => { alive.current = false; clearInterval(id); if (mapRef.current && !s.fight) save({ at: here() }); if (s.fight) R.current.walkHold(null); s.stop(); o.disconnect(); removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', off); document.removeEventListener('visibilitychange', vis); document.body.style.overflow = prev; setHeat(0) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const inFight = !!hud, big = hud?.big; useEffect(() => { if (!map) return; const off = pushTheme(inFight ? 'battle' : map === 'town' ? 'town' : 'forest'); setHeat(big ? 2 : 0); return off }, [map, inFight, big])
  useEffect(() => { if (st.current) st.current.paused = !!panel || !!end || fade }, [panel, end, fade])
  useEffect(() => { if (st.current) st.current.speed = fast ? 2 : 1; try { localStorage.setItem('wk_fast', fast ? '1' : '0') } catch { /* private */ } }, [fast, map])
  useEffect(() => { const el = foot.current; if (!el || !st.current) return; const f = () => st.current?.panel(window.innerWidth >= 900 ? el.offsetHeight * 0.9 : el.offsetHeight); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [inFight])
  const sig = JSON.stringify([rpg.farm.walk?.open, rpg.farm.walk?.camps, rpg.farm.walk?.q, rpg.farm.kills, rpg.farm.walk?.sp, rpg.farm.walk?.kit?.arch]); useEffect(() => { const s = st.current; if (!s?.m) return; const b = !W().open.g_bridge; if (b !== s.broken) { s.broken = b; s.paint(s.m) } fresh() }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- in the field ---------- */
  const nearR = useRef(null); nearR.current = near && !panel && !hud ? near : null
  const leave = useRef(null); leave.current = (e) => {
    if (MAPS[e.to].land) { const u = mapUnlocked(MAP_BY_ID[MAPS[e.to].land], { level: R.current.level, realmTier: R.current.realm.tier }); if (!u.ok) { say(`ทางนี้เปิดเมื่อถึง${u.why}`, { e: '🔒' }); return false } } enter(e.to, { x: e.x, y: e.y }); return true
  }
  const use = useRef(null); use.current = (e) => {
    if (!e?.act || st.current?.fight || st.current?.paused) return; const s = st.current; s.let()
    if (e.npc) { sfx('open'); voice(e.npc, 4); setPanel({ k: 'talk', npc: e.npc }) } else if (e.board) { sfx('open'); setPanel({ k: 'quests' }) } else if (e.works) { sfx('open'); setPanel({ k: 'works' }) }
    else if (e.camp) { const first = !W().camps[e.camp]; hp.current = Object.fromEntries(joined().map((m) => [m, 1])); sfx(first ? 'el_fire' : 'heal'); s.strip('flamepillar', e.x, e.y - 26, 54, 700); for (const id of joined()) { const p = s.spotOf(id); s.strip('healburst', p.x, p.y - 24, 40, 700) } save({ at: { ...here(), camp: e.camp }, camps: { ...W().camps, [e.camp]: 1 } }); say(first ? 'จุดไฟแล้ว กลับมาที่นี่ได้เสมอ HP เต็มทุกคน' : 'พักแล้ว HP เต็มทุกคน', { e: '🔥' }); if (e.camp === 'f3a' && W().escort) { R.current.walkEscort(); s.mates = s.mates.filter((m) => m !== 'scout'); say('ส่งหน่วยสอดแนมถึงกองไฟแล้ว กลับไปรับรางวัลที่หัวหน้ากิลด์', { e: '📜', ms: 4200 }) } setTimeout(fresh, 60) }
    else if (e.gather != null) { const r = R.current.walkGather(mapRef.current, e.gather); if (r) { sfx('pickup'); s.leaf(e.x, e.y - 14, 8, ['#4ade80', '#166534']); say(`${itemName(r.k)} +${r.n}`, { k: r.k }) } setTimeout(fresh, 60) }
    else if (e.chest) { const r = R.current.walkFind(e.chest); if (r) { sfx('perfect'); s.chips(e.x, e.y - 18, 22, ['#fde047', '#f59e0b', '#fff7ad']); for (const [k, n] of Object.entries(r)) say(`${CRAFTS[k].th} ${n}`, { thing: k }) } setTimeout(fresh, 60) }
    else if (e.find) { if (R.current.walkFind(e.find)) { sfx('perfect'); s.chips(e.x, e.y - 14, 14, ['#bbf7d0', '#4ade80', '#fff']); say(e.sight ? `จำภาพ${e.sight}ไว้แล้ว` : 'เก็บต้นกล้าเรืองแสงแล้ว', { e: e.sight ? '👁️' : '🌱' }) } setTimeout(fresh, 60) }
    else if (e.gate) { if (e.gate.by && joined().includes(e.gate.by)) { sfx('el_fire'); s.strip('flamepillar', e.x, e.y - 22, 80, 900); s.strip('firenova', e.x, e.y - 20, 90, 700); R.current.walkFind(e.gate.id); say('หนามไหม้หมดแล้ว ทางลัดเปิด', { e: '🔥' }); setTimeout(fresh, 420) } else setPanel({ k: 'say', title: e.gate.th, text: e.gate.say }) }
    else if (e.den) { const f = R.current.farm, land = MAPS[mapRef.current].land, left = Math.max(1, bossAfterOf(f) * ((f.bossKills?.[land] || 0) + 1) - (f.kills?.[land] || 0)); setPanel({ k: 'say', title: 'โพรงราก', text: `ข้างในมืดและเงียบ มีลมอุ่นพัดออกมาเป็นจังหวะเหมือนลมหายใจ ล่าในป่าลึกอีก ${left} ตัว พฤกษาโบราณถึงจะตื่น นับทั้งที่ล่าเองและที่ทีมล่าให้` }) }
  }
  /** things that work out here */
  const useThing = (id, who = null) => {
    const s = st.current, all = joined(), up = W().up || {}, H = (v, l = all) => { const boost = up.stew > 0 ? 1.2 : 1; hp.current = { ...hp.current, ...Object.fromEntries(l.map((m) => [m, Math.min(1, (hp.current[m] || 0.1) + v * boost)])) }; for (const m of l) { const p = s.spotOf(m); s.strip('healburst', p.x, p.y - 24, 42, 700) } sfx('heal') }
    const hurt = all.some((m) => hp.current[m] < 0.995); let patch = {}
    if (['bread', 'mist', 'frame', 'bandage'].includes(id) && !hurt) { say('HP เต็มอยู่แล้ว เก็บไว้ก่อน'); return }
    if (id === 'bait') { const p = s.packs.filter((q) => q.kind === 'pack').sort((a, b) => Math.hypot(a.px - s.me.x, a.py - s.me.y) - Math.hypot(b.px - s.me.x, b.py - s.me.y))[0]; if (!p || Math.hypot(p.px - s.me.x, p.py - s.me.y) > 420) { say('แถวนี้ไม่มีมอนใกล้พอ'); return } if (!R.current.walkUse(['bait'])) return; s.lure(p); s.safe = Math.max(s.safe, 1); say('มอนได้กลิ่นแล้ว รอให้มันก้มกิน แล้วเดินเข้าหลัง', { thing: 'bait' }); setPanel(null); return }
    if (id === 'recall') { setPanel({ k: 'map', recall: true }); return }
    if (id === 'whistle' || id === 'notes') { if (up[id]) { say('เตรียมไว้สำหรับไฟต์ถัดไปแล้ว'); return } patch = { up: { ...up, [id]: 1 } } } if (id === 'stew') patch = { up: { ...up, stew: 3 } }
    if (!R.current.walkUse([id], patch)) return
    if (id === 'bread') H(0.12); else if (id === 'mist') H(0.2); else if (id === 'frame') { H(0.35); s.strip('flamepillar', s.me.x + 26, s.me.y - 20, 44, 1100) } else if (id === 'bandage') H(0.35, [who || [...all].sort((a, b) => hp.current[a] - hp.current[b])[0]]); else sfx('perfect')
    say(`ใช้${CRAFTS[id].th}แล้ว`, { thing: id }); save({ at: here() }); redraw()
  }

  /* ---------- a fight ---------- */
  const look = () => { const S = F.current; if (!S) return; setHud({ S, turn: S.turn, mana: S.mana, line: FT.order(S, 8), hp: Object.fromEntries(S.units.filter((u) => u.side === 'us').map((u) => [u.id, [u.hp, u.max, u.poison > 0, u.ward > 0]])), big: S.units.some((u) => u.kind === 'boss'), busy: busy.current, items: S.items, n: S.turns }); const s = st.current; s.busy = busy.current; s.nextFoe = FT.order(S, 8).find((id) => id.startsWith('f') && id !== 'fall' && FT.unit(S, id)?.side === 'foe') }
  const meet = useRef(null); meet.current = async (p, first) => {
    const s = st.current, c = R.current.handCtx(), w = W(), up = { ...(w.up || {}) }; let mons = p.mons.map((id, i) => ({ id, glow: !!p.glow?.[i] })); used.current = {}
    if (up.whistle && p.kind === 'pack' && mons.length > 1) { mons = mons.slice(0, -1); p.mobs = p.mobs.slice(0, -1); delete up.whistle; save({ up }); say('นกหวีดแยกออกไปได้ 1 ตัว', { thing: 'whistle' }) }
    const even = (w.level || 'even') === 'even', ids = mons.map((m) => m.id), base = FT.strength(c.power, normalsOf(MAP_BY_ID[MAPS[mapRef.current].land])[0], c.fx).them, power = even ? FI.evenPower(c.power, base, p.kind) : c.power
    s.me.v = 0; s.safe = 99; const enc = { id: p.id, key: p.key }, meta = { pack: p, enc, mons, even: power < c.power }
    if (!even && first === 'us' && FT.outclassed(c.power, ids, c.fx)) { // one stroke, no fight
      s.paused = true; for (const m of p.mobs) { s.px(blow('fire', m.x, m.y - 24, m.y, 64, { crit: true })); s.num(m.x, m.y - 44, fmtDmg(c.power * 12), 'crit', 1.3) } sfx('crit'); s.shake = 0.7; await s.wait(380); for (const m of p.mobs) s.strip('vanishpoof', m.x, m.y - 24, 60, 420); s.packs = s.packs.filter((q) => q !== p); s.paused = false; s.safe = 1.6; payOut(meta); return
    }
    const S = FT.begin({ power, fx: c.fx, party: c.party.map((m) => ({ ...m, hp: hp.current[m.id] ?? 1 })), foes: ids, stance: c.stance, first, ranks: c.skills, loadout: w.load || {}, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, shadow: c.shadow, notes: !!up.notes }); S.ups = up.stew > 0 ? 0.2 : 0
    if (up.notes || up.stew) { if (up.notes) delete up.notes; if (up.stew) { up.stew--; if (!up.stew) delete up.stew } save({ up }) }
    if (p.kind === 'boss') R.current.walkHold(MAPS[mapRef.current].land); F.current = S; S.meta = meta; busy.current = true; setTab('act'); setAimFor(null); s.begin(S, p); mons.forEach((m, i) => { s.fight.V[`f${i}`].glow = m.glow }); sfx(p.kind === 'boss' ? 'roar' : 'clash'); s.shake = 0.5; look()
    s.quiet = true; const B = bigOf(ids[0]); if (p.kind !== 'pack') { setCut({ k: 'foe', pic: B ? null : `mon_${ids[0]}`, big: B, name: MON_BY_ID[ids[0]].name, sub: p.kind === 'boss' ? 'BOSS' : 'ELITE' }); await s.wait(1250); setCut(null) } else if (first) { s.word(s.fight.cx, s.fight.cy - 60, first === 'us' ? 'ย่องหลังสำเร็จ ได้ตีก่อน!' : 'โดนล้อม มอนได้ตีก่อน!', first === 'us' ? '#86efac' : '#fca5a5'); await s.wait(760) } else await s.wait(420)
    s.quiet = false; run()
  }
  /** until it is our turn, somebody has to be chosen, or it is over */
  const run = async () => {
    const s = st.current; for (let n = 0; n < 60; n++) {
      const S = F.current; if (!alive.current || !S || !s.fight) return; if (S.end) { busy.current = true; look(); await over(); return }
      if (S.relay) { busy.current = false; look(); const f = FT.unit(S, S.relay.foe); s.speed = fastR.current ? 1.4 : 1; setRelay({ from: S.relay.from, foe: f.name }); sfx('ult'); return }
      const u = FT.unit(S, S.turn); if (u.side === 'us') { busy.current = false; const t = FT.unit(S, s.fight.target); if (!t || t.hp <= 0 || t.gone) s.fight.target = [...FT.alive(S, 'foe')].sort((a, b) => a.hp - b.hp)[0]?.id; if (S.extra) s.fight.target = FT.unit(S, S.extra.foe)?.hp > 0 ? S.extra.foe : s.fight.target; setTab('act'); setAimFor(null); look(); sfx('turn'); return }
      busy.current = true; look(); const p = u.plan, to = u.halt ? [] : p.all ? FT.alive(S, 'us').map((q) => q.id) : p.to && FT.unit(S, p.to)?.hp > 0 ? [p.to] : [], ms = u.halt ? 300 : p.big ? 860 : 620; if (to.length && p.m) { const h = FT.unit(S, 'knight'), aim2 = !p.all && h?.hp > 0 && h.cover === to[0] ? ['knight'] : to; s.pose(u.id, 'wind', ms); s.ring(aim2, ms); tap.current = 0; if (p.big) sfx('rumble') } await s.wait(ms); const good = to.length > 0 && hit(ms)
      if (!alive.current || !s.fight) return; const ev = FT.foeTurn(S, good); await play(ev, { by: u.id, good }); await s.wait(130)
    }
  }
  const fastR = useRef(fast); fastR.current = fast
  /** did the tap come while the ring met? */
  const hit = (ms) => { const r = st.current.rg; if (!r || !tap.current) return false; const u = (tap.current - r.t) / r.ms; tap.current = 0; return u > 0.72 && u < 1.12 && ms > 0 }
  const pick = useRef(null); pick.current = (id) => { const S = F.current; tap.current = performance.now(); if (!S || !id || busy.current) return; const u = FT.unit(S, id); if (aimFor) { if (aimFor.item) thing(aimFor.item, id); else if (FT.aims(S, aimFor.key).some((q) => q.id === id)) doSkill(aimFor.key, id); return } if (u.side === 'foe' && u.hp > 0 && !u.gone) { st.current.fight.target = id; sfx('tap'); redraw() } }
  const acts = () => { const S = F.current, u = S?.turn; return u && FT.unit(S, u)?.side === 'us' ? [FT.BASE[u], ...FT.carried(S.loadout, u)] : [] }
  const hot = useRef(null); hot.current = (i) => { const k = acts()[i]; if (k && !busy.current && !relay) press(k) }
  /** a move is pressed: enemies are aimed at already, a friend has to be chosen (the one in most need stands first) */
  const press = (key) => {
    const S = F.current; if (!S || busy.current || relay) return; const why = FT.barred(S, key); if (why) { sfx('error'); return } const k = FT.SKILLS[key]
    if (k.on === 'ally') { const l = FT.aims(S, key); if (l.length === 1 || aimFor?.key === key) { doSkill(key, aimFor?.key === key ? aimFor.best : l[0].id); return } const best = key === 'guard' ? (S.units.filter((u) => u.side === 'foe' && u.hp > 0 && u.plan?.to && l.some((q) => q.id === u.plan.to)).sort((a, b) => (b.plan.m || 0) - (a.plan.m || 0))[0]?.plan.to || l[0].id) : key === 'haste' ? (l.find((q) => q.id === 'mage') || l[0]).id : [...l].sort((a, b) => a.hp / a.max - b.hp / b.max)[0].id; sfx('tap'); setAimFor({ key, best, ids: l.map((q) => q.id) }); return }
    doSkill(key, k.on === 'foe' && !k.all ? st.current.fight.target : null)
  }
  const doSkill = async (key, to) => {
    const S = F.current, s = st.current, k = FT.SKILLS[key], id = S.turn; if (busy.current) return; busy.current = true; setAimFor(null); look(); const list = k.on === 'foe' ? (k.all ? FT.alive(S, 'foe').map((u) => u.id) : [to || FT.alive(S, 'foe')[0].id]) : []; s.word(s.fight.V[id].x, s.fight.V[id].y - 66, k.th, '#fde68a')
    if (list.length && !k.fall) { const ms = 440; tap.current = 0; s.ring(list, ms); s.pose(id, 'atk', ms + 260); if (id === 'knight') s.lunge(id, list[0], k.all ? 0.4 : 0.62); else if (id === 'ranger') { sfx('whoosh'); if (!k.all) setTimeout(() => s.fight && s.shot([s.fight.V[id].x + 14, s.fight.V[id].y - 28], s.mid(list[0]), 200, { arc: key === 'pierce' ? 0 : 9, c: key === 'pierce' ? '#fde047' : '#e2e8f0' }), (ms - 200) / s.speed) } else if (id === 'mage' && key === 'ember') setTimeout(() => s.fight && s.shot([s.fight.V[id].x + 14, s.fight.V[id].y - 30], s.mid(list[0]), 230, { pic: 12, arc: 12 }), (ms - 230) / s.speed); else if (['spark', 'ray', 'frost'].includes(key)) setTimeout(() => s.fight && s.shot([s.fight.V[id].x + 14, s.fight.V[id].y - 30], s.mid(list[0]), 220, { pic: key === 'spark' ? 16 : key === 'ray' ? 10 : 13, arc: 8, z: 22 }), (ms - 220) / s.speed); sfx(id === 'knight' ? 'slash' : id === 'ranger' ? 'pew' : 'cast'); await s.wait(ms) } else { s.pose(id, 'atk', 560); sfx('cast'); await s.wait(300) }
    if (!alive.current || !s.fight) return; const good = list.length > 0 && !k.fall && hit(1), ev = FT.act(S, key, to, good); if (!ev) { busy.current = false; look(); return } await play(ev, { by: id, key, good }); run()
  }
  const thing = async (id, to = null) => {
    const S = F.current, s = st.current; if (busy.current || !S) return; const c = CRAFTS[id]; if (c?.on && !to) { sfx('tap'); setAimFor({ item: id, ids: FT.alive(S, c.on === 'foe' ? 'foe' : 'us').map((u) => u.id), side: c.on }); if (c.on === 'foe') { thing(id, s.fight.target) } return }
    const ev = FT.item(S, id, to); if (!ev) { sfx('error'); say('ใช้ตอนนี้ไม่ได้'); return } used.current[id] = (used.current[id] || 0) + 1; setAimFor(null); setTab('act'); busy.current = true; look(); await play(ev, { by: S.turn, item: id }); busy.current = false; look()
  }
  const stock = (id) => (id === 'potion' ? R.current.farm.potions || 0 : W().kit[id] || 0) - (used.current[id] || 0)

  /** the list of events becomes a picture: one thing, one clear picture */
  const play = async (ev, o = {}) => {
    const s = st.current, V = () => s.fight?.V || {}, S = F.current; let hits = 0
    for (const x of ev || []) {
      if (!alive.current || !s.fight) return; const v = V()[x.to], at = v && s.mid(x.to)
      if (x.e === 'hit') {
        const k = o.key, [X, Y] = at, big = v.big ? 96 : 60; s.pose(x.to, 'hurt', 420); if (x.crit || x.weak) s.shake = Math.max(s.shake, x.crit ? 0.75 : 0.45)
        if (x.from === 'shadow') { s.strip('darkvortex', X, Y, big, 460); s.px(blow('void', X, Y, v.y, 64)) } else if (k === 'bash') s.strip('hammercrush', X, Y, big * 1.15, 420); else if (k === 'storm') s.strip('multislash', X, Y, big * 1.2, 460); else if (k === 'bolt') { s.strip('thunderstrike', X, Y - 14, big * 1.4, 420); sfx('el_thunder') } else if (k === 'ember') { s.strip('flamepillar', X, Y, big * 1.1, 520); sfx('el_fire') } else if (k === 'frost') { s.strip('icepillar', X, Y, big, 560); sfx('el_ice') } else if (k === 'rain') { s.strip('starfall', X, Y - 10, big * 1.2, 520) } else if (k === 'pierce') s.px([nick('jade', X, Y, 1.6)]); else s.px(x.from === 'knight' || x.crit ? blow(COLOUR[x.from] || 'fire', X, Y, v.y, v.big ? 100 : 60, { crit: x.crit }) : [nick(COLOUR[x.from] || 'fire', X, Y, 1.3)])
        if (x.good) { s.strip('parryflash', X, Y - 16, 46, 380); if (!hits) s.word(X, Y - 44, 'PERFECT', '#fde047') } s.num(X, Y - 18 - (hits % 3) * 9, fmtDmg(x.n), x.crit ? 'crit' : 'hit', x.crit ? 1.5 : x.weak ? 1.25 : 1); if (x.weak && !hits) s.word(X + 30, Y + 4, 'WEAK', '#7dd3fc'); sfx(x.crit ? 'crit' : 'hit'); hits++; await s.wait(ev.filter((q) => q.e === 'hit').length > 2 ? 90 : 170)
      } else if (x.e === 'hurt') { const [X, Y] = at; if (o.by && !hits) { s.lunge(o.by, x.to, V()[o.by]?.big ? 0.22 : 0.6); s.pose(o.by, 'atk', 420); await s.wait(140) } s.pose(x.to, 'hurt', 420); x.t === 'm' ? s.strip('blastwave', X, Y, 54, 420) : s.strip('crossslash', X, Y, 50, 380); s.shake = Math.max(s.shake, x.n > S.units.find((u) => u.id === x.to).max * 0.25 ? 0.8 : 0.35); s.num(X, Y - 18, fmtDmg(x.n), 'hurt', 1.15); if (x.good) { s.strip('guardspark', X + 10, Y, 46, 380); if (!hits) s.word(X, Y - 42, 'GUARD', '#7dd3fc') } sfx(x.good ? 'block' : 'hurt'); hits++; look(); await s.wait(190) }
      else if (x.e === 'shield') { if (x.left > 0) { sfx('block') } }
      else if (x.e === 'break') { const [X, Y] = at; s.strip('shieldshatter', X, Y, v.big ? 110 : 74, 560); s.word(X, Y - 46, 'BREAK!', '#7dd3fc'); s.shake = 1; sfx('snap'); s.chips(X, Y, 18, ['#7dd3fc', '#e0f2fe', '#0ea5e9'], 130); await s.wait(360) }
      else if (x.e === 'combo') { const c = FT.COMBOS[x.c]; s.word(s.fight.cx, s.fight.cy - 78, c.th, '#fdba74'); sfx('perfect'); if (x.c === 'burn+ranger') s.strip('firenova', at[0], at[1], 90, 560); if (x.c === 'chill+knight') s.strip('iceshatter', at[0], at[1], 78, 520); await s.wait(260) }
      else if (x.e === 'state') { s.word(at[0], at[1] - 30, FT.STATES[x.s].th, '#fef08a'); await s.wait(80) } else if (x.e === 'late') { s.word(at[0], at[1] - 18, 'ช้าลง', '#c4b5fd'); s.strip(V()[x.to]?.u.side === 'us' ? 'sleepbubbles' : 'windblades', at[0], at[1], 48, 420); await s.wait(130) }
      else if (x.e === 'heal') { if (x.n > 0) { s.strip('healburst', at[0], at[1], 50, 620); s.num(at[0], at[1] - 16, `+${fmtDmg(x.n)}`, 'heal'); sfx('heal'); look(); await s.wait(130) } }
      else if (x.e === 'rise') { s.strip('teleportcircle', at[0], at[1] + 8, 64, 760); s.word(at[0], at[1] - 34, 'ลุกขึ้นแล้ว', '#86efac'); sfx('ult'); s.pose(x.to, 'idle', 1); look(); await s.wait(420) }
      else if (x.e === 'cover') { s.strip('guardspark', at[0] + 12, at[1], 54, 520); s.word(at[0], at[1] - 34, 'ฮีโร่บังให้', '#fdba74'); sfx('shield'); await s.wait(260) } else if (x.e === 'covered') { const k = V().knight, a = V()[x.for]; if (k && a) { k.tx = a.hx + 18; k.ty = a.hy; k.back = s.t + 0.7 / s.speed } sfx('dash'); await s.wait(150) }
      else if (x.e === 'stance') { s.strip('parryflash', at[0], at[1], 56, 460); sfx('shield'); await s.wait(240) } else if (x.e === 'bless') { for (const u of FT.alive(S, 'us')) { const p = s.mid(u.id); s.strip('guardspark', p[0], p[1], 44, 560) } sfx('shield'); await s.wait(320) } else if (x.e === 'hasten') { s.strip('windblades', at[0], at[1], 54, 460); s.word(at[0], at[1] - 34, 'ได้เล่นถัดไป', '#86efac'); sfx('dash'); await s.wait(240) }
      else if (x.e === 'ward') { if (!x.n) { s.strip('shieldshatter', at[0], at[1], 50, 260); s.word(at[0], at[1] - 32, 'ได้เกราะ', '#7dd3fc'); sfx('shield'); await s.wait(200) } } else if (x.e === 'down') { v.dead = true; s.strip('vanishpoof', at[0], at[1], v.big ? 120 : 66, 460); sfx('kill'); if (v.big) { s.shake = 1.4; s.strip('blastwave', at[0], at[1], 140, 620); await s.wait(700) } else await s.wait(200) }
      else if (x.e === 'fallen') { s.pose(x.to, 'faint', 600); s.word(at[0], at[1] - 34, `${TH[x.to]}ล้ม`, '#fca5a5'); sfx('fail'); look(); await s.wait(420) } else if (x.e === 'foe') { const b = V()[x.by]; s.word(b.x, b.y - (b.big ? 112 : 70), x.say, x.big ? '#fdba74' : '#fecaca'); if (!x.to && !x.all) { s.pose(x.by, 'atk', 460); await s.wait(330) } }
      else if (x.e === 'shut') { s.strip('guardspark', at[0], at[1], 54, 520); sfx('block'); await s.wait(200) } else if (x.e === 'poison' || x.e === 'burn') { s.strip(x.e === 'burn' ? 'burnsparks' : 'poisondrips', at[0], at[1], 44, 460); s.num(at[0], at[1] - 14, fmtDmg(x.n), x.e === 'burn' ? 'crit' : 'hurt', 0.9); sfx(x.e === 'burn' ? 'el_fire' : 'el_poison'); look(); await s.wait(200) } else if (x.e === 'poisoned') { s.word(at[0], at[1] - 26, 'ติดพิษ', '#d8b4fe'); s.strip('poisondrips', at[0], at[1], 44, 460) }
      else if (x.e === 'halt' || x.e === 'halted') { s.word(at[0], at[1] - 40, x.e === 'halt' ? 'หยุดท่าไว้แล้ว!' : 'ออกท่าไม่ได้', '#fdba74'); sfx('clash'); s.strip('confuseorbit', at[0], at[1] - 14, 56, 560); await s.wait(320) } else if (x.e === 'root') { s.strip('rockeruption', at[0], at[1] + 12, 130, 760); s.word(at[0], at[1] - 60, 'หยั่งราก! ดาบเข้าได้น้อยลง ใช้ไฟหรือทุบโล่', '#fdba74'); s.shake = 1; sfx('rumble'); await s.wait(900) } else if (x.e === 'unroot') { s.word(at[0], at[1] - 60, 'รากขาดแล้ว', '#86efac') }
      else if (x.e === 'call') { const u = FT.unit(S, x.id); s.fight.V[u.id] = s.view(u, { x: s.fight.cx + 120, y: s.fight.cy + 10 }, S, s.fight.cx, s.fight.cy, FT.alive(S, 'foe').indexOf(u)); s.strip('rockeruption', s.fight.V[u.id].tx, s.fight.V[u.id].ty - 10, 60, 560); sfx('roar'); await s.wait(360) } else if (x.e === 'steal') { s.word(V()[x.by].x, V()[x.by].y - 60, 'ฉกของไปแล้ว รีบล้มมันก่อนหนี', '#fde047'); sfx('pickup'); await s.wait(320) } else if (x.e === 'flee') { const b = V()[x.by]; b.tx = b.hx + 180; b.a = 1; b.dead = true; s.word(b.x, b.y - 50, 'หนีไปได้', '#cbd5e1'); sfx('dash'); await s.wait(420) }
      else if (x.e === 'fall') { const [X, Y] = at; s.shot([X - 130, Y - 190], [X, Y], 420, { pic: 15, arc: 0, z: 52 }); sfx('whoosh'); await s.wait(420); s.strip('firenova', X, Y, 130, 620); s.strip('groundcrack', X, V()[x.to].y, 90, 700, { under: true }); s.shake = 1.2; sfx('boom') } else if (x.e === 'shadow') { s.word(s.fight.cx, s.fight.cy - 60, 'ทหารเงาเข้าตี', '#c4b5fd'); const p = s.mid(x.to); s.parts.push({ k: 'pic', name: `${x.id}_atk`, sx: 192, sy: 0, sw: 64, sh: 64, x: p[0] - 34, y: p[1], z: 64, life: 0.5, max: 0.5 }); sfx('el_shadow'); await s.wait(260) }
      else if (x.e === 'pass') { setCut({ k: 'us', id: x.to, pic: PIC[x.to]?.(), name: TH[x.to], sub: FT.RELAY[x.to] }); sfx('ult'); await s.wait(motionOn().full ? 780 : 380); setCut(null) } else if (x.e === 'learn') { s.word(at[0], at[1] - 56, 'มันจำท่านี้ได้แล้ว ใช้ซ้ำจะเบาลงครึ่ง', '#fdba74'); await s.wait(300) } else if (x.e === 'smoke') { for (const u of FT.alive(S, 'foe')) { const p = s.mid(u.id); s.strip('vanishpoof', p[0], p[1], 64, 620) } sfx('whoosh'); await s.wait(260) } else if (x.e === 'mana') look(); else if (x.e === 'rush') { sfx('alert'); s.word(s.fight.cx + 40, s.fight.cy - 60, 'ทั้งฝูงเร็วขึ้น', '#fca5a5'); await s.wait(260) }
    }
    look()
  }
  const choose = async (id) => { const S = F.current; setRelay(null); st.current.speed = fastR.current ? 2 : 1; busy.current = true; const ev = FT.pass(S, id); await play(ev, { by: id }); run() }
  const flee = () => { const S = F.current, s = st.current; if (busy.current || hud?.big) return; hp.current = FT.left(S); const l = Object.entries(used.current).flatMap(([k, n]) => Array(n).fill(k)); if (l.length) R.current.walkUse(l); s.end(false); F.current = null; setHud(null); sfx('dash'); say('ถอยออกมาแล้ว'); save({ at: here() }) }
  const over = async () => {
    const S = F.current, s = st.current, m = S.meta, win = S.end === 'win'; await s.wait(win ? 380 : 700); if (!alive.current) return; hp.current = FT.left(S)
    if (win) { hp.current = Object.fromEntries(Object.entries(hp.current).map(([k, v]) => [k, Math.min(1, v + FI.BREATH)])); sfx('win'); s.end(true); F.current = null; setHud(null); m.mons.forEach((x, i) => { x.gone = !!S.units.find((u) => u.id === `f${i}`)?.gone }); payOut(m); return }
    const l = Object.entries(used.current).flatMap(([k, n]) => Array(n).fill(k)); if (l.length) R.current.walkUse(l); if (m.pack.kind === 'boss') R.current.walkHold(null); F.current = null; setHud(null); s.end(false); hp.current = Object.fromEntries(joined().map((x) => [x, 1])); if (W().escort) { save({ escort: 0 }); s.mates = s.mates.filter((x) => x !== 'scout') } setEnd({ k: 'lose', name: m.mons.map((x) => MON_BY_ID[x.id].name)[0], camp: FI.homeCamp(W()) })
  }
  const payOut = (m) => {
    const s = st.current, all = m.mons.every((x) => x.gone), r = R.current.walkWin(m.enc, m.mons, { even: m.even, at: here(), used: used.current }); used.current = {}; if (!r) { if (all) { say('มันหนีไปหมด'); save({ sp: { ...W().sp, [m.enc.key]: { g: FI.genOf(W(), m.enc.key) + 1, t: Date.now() } } }) } return }
    const drops = {}; for (const l of r.loot) for (const [k, n] of Object.entries(l.drops)) drops[k] = (drops[k] || 0) + n; const eq = r.loot.filter((l) => l.eq).map((l) => l.eq), cards = r.loot.flatMap((l) => [l.card, l.glowCard && { ...l.glowCard, glow: 1 }, ...(l.pity || [])].filter(Boolean))
    if (m.pack.kind !== 'pack' || cards.length || eq.length) setEnd({ k: 'win', kind: m.pack.kind, mon: m.mons[0].id, drops, eq, cards, xp: r.xp }); else { for (const [k, n] of Object.entries(drops)) say(`${itemName(k)} +${n}`, { k }); if (r.xp > 0) say(`EXP +${r.xp}`, { e: '✨', ms: 1900 }); if (!Object.keys(drops).length && !r.xp) say('ชนะแล้ว') }
    s.chips(s.me.x + 30, s.me.y - 10, 14, ['#fde047', '#fff7ad', '#f59e0b']); setTimeout(fresh, 80); redraw()
  }

  /* ---------- panels ---------- */
  const esc = useRef(null); esc.current = () => { if (aimFor) setAimFor(null); else if (panel) setPanel(null); else if (end) closeEnd(); else if (!hud) onClose() }
  const closeEnd = () => { const e = end; setEnd(null); if (e?.k === 'lose') enter(e.camp.map, { x: e.camp.x, y: e.camp.y }) }
  const S = F.current, uTurn = hud && S && FT.unit(S, hud.turn), mine = uTurn?.side === 'us' && !hud.busy && !relay, tgt = hud && S && st.current?.fight && FT.unit(S, st.current.fight.target), kills = FI.killsToday(W()), step = FI.stepOf(kills), alert = useMemo(() => questList(rpg).filter((q) => q.ready).length, [rpg.farm, rpg.npcQuests]) // eslint-disable-line react-hooks/exhaustive-deps
  const level = W().level || 'even', land = map && MAPS[map]
  const touch = { onPointerDown: (e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); const r = box.current.getBoundingClientRect(); tap.current = hud?.busy ? performance.now() : tap.current; st.current?.down(e.clientX - r.left, e.clientY - r.top) }, onPointerMove: (e) => { const r = box.current.getBoundingClientRect(); st.current?.move(e.clientX - r.left, e.clientY - r.top) }, onPointerUp: (e) => { const r = box.current.getBoundingClientRect(); st.current?.up(e.clientX - r.left, e.clientY - r.top) }, onPointerCancel: () => st.current?.let() }
  return createPortal(<div className="wk" data-testid="walk" data-map={map} data-fight={hud ? 1 : undefined} data-busy={hud?.busy ? 1 : undefined} role="dialog" aria-modal="true" aria-label="ออกล่าเอง">
    <div className="wk-box" ref={box} {...touch}><canvas ref={cv} data-testid="walk-canvas" /></div>
    <header className="wk-top">
      <div className="wk-name"><b>{land?.en || 'Field Hunt'}</b><span>{land?.land ? `${MAP_BY_ID[land.land].name.replace('เงาไม้', '')} · ${land.th}` : land?.th || 'ออกล่าเอง'}</span></div>
      {!hud && <><button type="button" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'map' }) }} data-testid="walk-map">MAP</button><button type="button" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'quests' }) }} data-testid="walk-quests">QUEST{alert > 0 && <i>{alert}</i>}</button><button type="button" onClick={() => { sfx('open'); st.current?.let(); setPanel({ k: 'bag' }) }} data-testid="walk-bag">BAG</button></>}
      {hud && <button type="button" className={fast ? 'on' : ''} onClick={() => setFast(!fast)} data-testid="walk-fast">×2</button>}
      <SoundBtns /><button type="button" className="x" aria-label="ปิด" onClick={() => (hud ? say('ถอยก่อนแล้วค่อยออก') : onClose())} data-testid="walk-close"><X size={18} /></button>
    </header>

    {!hud && map && <div className="wk-hp" aria-label="HP ของทีม">{joined().map((m) => <span key={m}><Face id={m} size={34} /><i><b style={{ width: `${(hp.current?.[m] ?? 1) * 100}%` }} data-low={(hp.current?.[m] ?? 1) < 0.35 ? 1 : 0} /></i></span>)}</div>}
    {near?.act && !panel && !hud && !end && <button type="button" className="wk-use" onClick={() => use.current(near)} data-testid="walk-use">{near.act}<kbd>E</kbd></button>}
    <div className="wk-toasts" aria-live="polite" data-low={hud ? 1 : undefined}>{toasts.map((t) => <span key={t.id}>{t.k ? <ItemIcon k={t.k} size={24} /> : t.thing ? <ThingIcon id={t.thing} size={24} /> : t.e ? <Emo e={t.e} size={20} /> : null}{t.text}</span>)}</div>

    {hud && S && <>
      <div className="wk-line" data-testid="walk-line">{hud.line.map((id, i) => { const u = FT.unit(S, id); return <span key={i} data-side={u ? u.side : 'us'} data-now={i === 0 ? 1 : undefined}>{id === 'fall' ? <SkillIcon id="meteor" size={30} /> : u.side === 'us' ? <Face id={id} size={30} /> : <Face src={`mon_${u.mon}`} id={id} size={30} />}{u?.side === 'foe' && S.units.filter((q) => q.mon === u.mon).length > 1 && <em>{'ABC'[S.units.filter((q) => q.mon === u.mon).indexOf(u)]}</em>}</span> })}</div>
      <section className="wk-panel" ref={foot} data-testid="walk-panel">
        <div className="wk-team">{S.units.filter((u) => u.side === 'us').map((u) => { const [h, max, poison, ward] = hud.hp[u.id], can = aimFor?.ids?.includes(u.id); return <button key={u.id} type="button" disabled={!can} data-turn={mine && hud.turn === u.id ? 1 : undefined} data-aim={can ? 1 : undefined} data-best={aimFor?.best === u.id ? 1 : undefined} data-down={h <= 0 ? 1 : undefined} data-testid={`ally-${u.id}`} onClick={() => pick.current(u.id)}><Face id={u.id} size={34} /><span><b>{TH[u.id]}</b><i><u style={{ width: `${(h / max) * 100}%` }} data-low={h / max < 0.35 ? 1 : 0} /></i><small>{h}{poison ? ' พิษ' : ''}{ward ? ' เกราะ' : ''}</small></span></button> })}</div>
        <div className="wk-mana" aria-label={`มานา ${hud.mana}`}><span>มานา</span>{Array.from({ length: FT.MANA.max }, (_, i) => <i key={i} data-on={i < hud.mana ? 1 : 0} />)}<nav>{[['act', 'ท่า'], ['item', 'ของ'], ['stance', 'ท่าที']].map(([k, th]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setAimFor(null) }} data-testid={`tab-${k}`}>{th}</button>)}{!hud.big && <button type="button" onClick={flee} disabled={hud.busy || !!relay} data-testid="walk-flee">ถอย</button>}</nav></div>
        {tab === 'act' && <div className="wk-acts" data-wait={mine ? undefined : 1}>{(acts()).map((k, i) => { const q = FT.SKILLS[k], why = mine ? FT.barred(S, k) : 'busy', c = mine && q.on === 'foe' && tgt ? FT.comboOf(S, uTurn, tgt) : null, n = mine && q.on === 'foe' && tgt ? Math.round(FT.reckon(S, uTurn, tgt, { ...q, m: q.m + (q.tree ? (uTurn.rank[q.tree] || 0) * q.up : 0) }, { combo: c, gift: S.extra?.x, key: k })) : null, weak = tgt && q.on === 'foe' && (q.t === 'p' ? tgt.wp : tgt.wm); return <button key={k} type="button" disabled={!!why} data-combo={c ? 1 : undefined} data-pick={aimFor?.key === k ? 1 : undefined} onClick={() => press(k)} data-testid={`act-${k}`}><SkillIcon id={k} size={36} /><span><b><span className="nm">{q.th}</span>{weak && <em>WEAK</em>}</b><small>{aimFor?.key === k ? 'แตะเพื่อน หรือกดซ้ำเลือกให้' : c ? `${c.th} ${c.txt}` : q.txt}</small></span><strong>{q.mp > 0 ? <u data-short={why === 'mana' ? 1 : 0}>{q.mp}</u> : <u className="plus">+1</u>}{n > 0 && <i>{fmtDmg(n)}</i>}</strong><kbd>{i + 1}</kbd></button> })}{!mine && <p className="wk-wait">{relay ? 'เลือกคนรับไม้ต่อ' : 'แตะจอตอนวงบรรจบ ช่วยให้ตีแรงขึ้นหรือกันได้'}</p>}</div>}
        {tab === 'item' && <div className="wk-items">{['potion', ...FIGHT_ITEMS].filter((id) => stock(id) > 0).map((id) => <button key={id} type="button" disabled={!mine || hud.items >= FT.ITEM_MAX} data-pick={aimFor?.item === id ? 1 : undefined} onClick={() => thing(id)} data-testid={`item-${id}`}><ThingIcon id={id} size={34} /><span><b>{id === 'potion' ? 'ยาฟื้นพลัง' : CRAFTS[id].th} <em>×{stock(id)}</em></b><small>{id === 'potion' ? 'ปลุกคนล้ม หรือฟื้น 60%' : CRAFTS[id].txt}</small></span></button>)}{!['potion', ...FIGHT_ITEMS].some((id) => stock(id) > 0) && <p className="wk-wait">ยังไม่มีของ ให้ช่างในเมืองคราฟได้</p>}<p className="wk-note">ใช้ได้ไฟต์ละ {FT.ITEM_MAX} ชิ้น เหลือ {FT.ITEM_MAX - hud.items} ไม่เสียเทิร์น</p></div>}
        {tab === 'stance' && <div className="wk-items">{STANCES.map((q) => <button key={q.id} type="button" disabled={!mine || !S.swaps || S.stance === q.id} data-pick={S.stance === q.id ? 1 : undefined} onClick={() => { if (FT.setStance(S, q.id)) { sfx('shield'); look() } }} data-testid={`stance-${q.id}`}><span><b>{q.name}</b><small>{{ balanced: 'ไม่ได้ไม่เสีย', burst: 'ตีแรงขึ้น 15% เจ็บขึ้น 8%', guard: 'เจ็บน้อยลง 15% ตีเบาลง 5%', conserve: 'เริ่มไฟต์มีมานาเพิ่ม 2 ตีเบาลง 8%' }[q.id]}</small></span></button>)}<p className="wk-note">{(() => { const b = S.units.find((u) => u.kind && u.kind !== 'normal' && !u.helper); return b && (R.current.farm.dex?.[b.mon] || 0) >= 3 ? `${b.name}แพ้ท่าที${STANCE_BY_ID[MON_COUNTER[b.mon]]?.name} ท่าของมันเบาลง 30%` : 'เปลี่ยนได้ไฟต์ละครั้ง หัวหน้าและบอสแพ้ท่าทีคนละแบบ' })()}</p></div>}
      </section>
      {relay && <div className="wk-relay" data-testid="walk-relay"><h3>PARTY RELAY<small>โล่ของ{relay.foe}แตกแล้ว ส่งไม้ต่อให้ใคร</small></h3><div>{S.units.filter((u) => u.side === 'us' && u.hp > 0 && u.id !== relay.from).map((u) => <button key={u.id} type="button" onClick={() => choose(u.id)} data-testid={`relay-${u.id}`}><span className="pic"><img src={`./sprites/${PIC[u.id]?.() || 'big/mate_mage'}.png`} alt="" /></span><b>{TH[u.id]}</b><small>{FT.RELAY[u.id]}</small></button>)}</div></div>}
    </>}
    {cut && <div className="wk-cut" data-side={cut.k} aria-hidden="true">{cut.big ? <i style={{ backgroundImage: `url(./sprites/${cut.big}.png)` }} /> : cut.pic ? <img src={`./sprites/${cut.pic}.png`} alt="" className={cut.k === 'foe' ? 'mon' : ''} /> : null}<div><b>{cut.name}</b><small>{cut.sub}</small></div></div>}

    {panel && <div className="wk-sheet" data-testid={`walk-${panel.k}`} onClick={(e) => e.target === e.currentTarget && setPanel(null)}><div className="wk-card">
      <header><h2>{{ map: <>World Road<small>เส้นทางที่เดินได้</small></>, quests: <>Quest Book<small>สมุดเควสต์ของทั้งเกม</small></>, bag: <>Field Bag<small>ของใช้ตอนออกล่า</small></>, works: <>Town Works<small>งานสร้างเมือง</small></>, say: panel.title, talk: QUEST_GIVERS[panel.npc] || NPC_BY_ID[FOLK[panel.npc]?.hired]?.name || RESIDENTS.find((r) => r.sprite === panel.npc)?.name }[panel.k]}</h2><button type="button" className="x" aria-label="ปิด" onClick={() => setPanel(null)} data-testid="walk-sheet-x"><X size={18} /></button></header>
      {panel.k === 'say' && <><p className="wk-say">{panel.text}</p><button type="button" className="wk-go wide" onClick={() => setPanel(null)}>เข้าใจแล้ว</button></>}
      {panel.k === 'talk' && <Talk rpg={rpg} npc={panel.npc} onStart={() => { save({ escort: 1 }); st.current.mates = [...st.current.mates.filter((m) => m !== 'scout'), 'scout']; setPanel(null); goal.current = { map: 'f3', x: 13, y: 25 }; aim(); say('หน่วยสอดแนมเดินไปกับเราแล้ว มุ่งหน้ากองไฟในแมพต้นไม้หัวใจป่า', { ms: 4200 }) }} />}
      {panel.k === 'quests' && <QuestRows rpg={rpg} />}{panel.k === 'works' && <TownWorks rpg={rpg} />}
      {panel.k === 'bag' && <Bag rpg={rpg} hp={hp.current} useThing={useThing} level={level} onLevel={(v) => { save({ level: v }); redraw() }} kills={kills} step={step} load={W().load || {}} onLoad={(l) => save({ load: l })} team={joined()} />}
      {panel.k === 'map' && <Roads w={W()} now={map} farm={rpg.farm} recall={panel.recall} canGo={map === 'town' || panel.recall || !!near?.camp} goal={goal.current} onAim={(g) => { goal.current = g; aim(); setPanel(null) }} onGo={(c) => { if (panel.recall && !R.current.walkUse(['recall'])) return; setPanel(null); goal.current = null; enter(c.map, { x: c.x, y: c.y }) }} />}
    </div></div>}
    {end && <div className="wk-end" data-testid={`walk-${end.k}`} onClick={closeEnd}><div className="wk-card">
      {end.k === 'lose' ? <><h2>ทีมล้ม<small>ไม่เสียของอะไร กลับไปตั้งหลักที่{end.camp.id === 'town' ? 'เมือง' : 'กองไฟล่าสุด'}</small></h2><button type="button" className="wk-go wide" onClick={closeEnd} data-testid="walk-back">กลับไปพัก</button></>
        : <><h2>{end.kind === 'boss' ? 'BOSS DOWN' : end.kind === 'elite' ? 'ELITE DOWN' : 'NICE FIND'}<small>ชนะ{MON_BY_ID[end.mon].name}{end.xp > 0 ? ` · EXP +${end.xp}` : ''}</small></h2><div className="loot">{end.cards.map((c, i) => <span key={`c${i}`} className="rare"><Emo k={c.glow ? 'em_cardglow' : 'em_card'} size={32} /><b>การ์ด{MON_BY_ID[c.id].name}</b></span>)}{end.eq.map((q, i) => <EqLine key={`e${i}`} q={q} />)}{Object.entries(end.drops).map(([k, n]) => <span key={k}><ItemIcon k={k} size={32} /><b>{itemName(k)}</b><em>{n}</em></span>)}</div><button type="button" className="wk-go wide" onClick={closeEnd} data-testid="walk-ok">เดินต่อ</button></>}
    </div></div>}
    <div className="wk-fade" data-on={fade ? 1 : 0} aria-hidden="true" />
  </div>, document.body)
}
function EqLine({ q }) { const [E, setE] = useState(null); useEffect(() => { let on = true; import('../../lib/equip').then((m) => on && setE({ it: m.EQ_BY_ID[q.b], r: m.RARITY[q.r] })); return () => { on = false } }, [q]); return <span className="rare"><b>{E?.it.name || 'อุปกรณ์'}</b><em>{E?.r.name}{q.act === 'salvage' ? ' แยกเป็นเศษ' : q.act === 'sell' ? ' ขายแล้ว' : ''}</em></span> }

/** somebody of the town: his line, his heart, what he asks, what he makes */
function Talk({ rpg, npc, onStart }) {
  const who = npc.slice(4), maker = MAKERS.includes(npc), n = QUEST_GIVERS[npc] ? heartsAt((rpg.hearts || []).find((h) => h.npc === npc)?.pts || 0) : 0, quests = questList(rpg, npc), [tab, setTab] = useState(quests.some((q) => !q.done) || !maker ? 'quest' : 'craft'), line = NPC_INFO[npc]?.line || NPC_BY_ID[who]?.line || RESIDENTS.find((r) => r.sprite === npc)?.line, face = ['alchemist', 'farmer', 'guild', 'merchant', 'shopgirl', 'smith', 'teacher'].includes(who)
  return <div className="wk-talk"><div className="who">{face ? <i className="face" style={{ backgroundImage: `url(./sprites/big/face_${npc}.png)` }} aria-hidden="true" /> : <img src={`./sprites/${npc}.png`} alt="" className="small" />}<div><p>{line}</p>{maker && <span className="hearts" aria-label={`หัวใจ ${n} จาก ${HEARTS}`}>{Array.from({ length: HEARTS }, (_, i) => <Emo key={i} e="💗" size={18} className={i < n ? '' : 'off'} />)}</span>}</div></div>
    {maker && <nav><button type="button" className={tab === 'quest' ? 'on' : ''} onClick={() => setTab('quest')} data-testid="talk-quest">เควสต์{quests.some((q) => q.ready) && <i />}</button><button type="button" className={tab === 'craft' ? 'on' : ''} onClick={() => setTab('craft')} data-testid="talk-craft">คราฟ</button></nav>}
    {tab === 'craft' && maker ? <MakerCrafts rpg={rpg} npc={npc} /> : quests.length > 0 ? <QuestRows rpg={rpg} giver={npc} onStart={onStart} /> : null}</div>
}
/** what he carries, how hard the land is, which moves the four take along */
function Bag({ rpg, hp, useThing, level, onLevel, kills, step, load, onLoad, team }) {
  const w = rpg.farm.walk || {}, kit = w.kit || {}, own = Object.keys(CRAFTS).filter((k) => kit[k] > 0 && CRAFTS[k].use !== 'look'), idle = w.idle?.to > Date.now() ? w.idle : null, up = w.up || {}, [tab, setTab] = useState('bag')
  return <div className="wk-bagp"><nav><button type="button" className={tab === 'bag' ? 'on' : ''} onClick={() => setTab('bag')}>ของ</button><button type="button" className={tab === 'moves' ? 'on' : ''} onClick={() => setTab('moves')} data-testid="bag-moves">ท่าที่พกไป</button><button type="button" className={tab === 'level' ? 'on' : ''} onClick={() => setTab('level')} data-testid="bag-level">ความยาก</button></nav>
    {tab === 'bag' && <><div className="team">{team.map((m) => <span key={m}><Face id={m} size={34} /><i><b style={{ width: `${(hp?.[m] ?? 1) * 100}%` }} /></i></span>)}</div>{idle && <p className="wk-note">{CRAFTS[idle.id].th}มีผลอีก {Math.ceil((idle.to - Date.now()) / 36e5)} ชั่วโมง</p>}{(up.stew || up.whistle || up.notes) && <p className="wk-note">เตรียมไว้แล้ว: {[up.stew && `สตูว์เห็ด อีก ${up.stew} ไฟต์`, up.whistle && 'นกหวีดแยกฝูง', up.notes && 'สมุดจดท่ามอน'].filter(Boolean).join(' · ')}</p>}
      {own.length ? own.map((k) => { const c = CRAFTS[k], field = FIELD_ITEMS.includes(k); return <div key={k} className="wk-craft" data-testid={`bag-${k}`}><span className="wk-slot"><ThingIcon id={k} size={40} /><em>{kit[k]}</em></span><div className="min-w-0 flex-1"><b>{c.th}</b><small>{c.txt}</small></div>{field ? <button type="button" className="wk-go" onClick={() => useThing(k)} data-testid={`use-${k}`}>ใช้</button> : c.use === 'idle' ? <button type="button" className="wk-go" onClick={() => { if (rpg.walkIdle(k)) sfx('perfect') }} data-testid={`use-${k}`}>ใช้</button> : <small className="lock">ใช้ในไฟต์</small>}</div> }) : <p className="wk-note">ยังไม่มีของ ให้ช่างในเมืองคราฟจากของที่ล่าได้ หรือหาจากหีบในป่า</p>}</>}
    {tab === 'moves' && team.map((m) => { const on = FT.carried(load, m); return <div key={m} className="wk-load"><Face id={m} size={34} /><div><b>{TH[m]}</b><small>เลือก {FT.CARRY} จาก {FT.LEARN[m].length} ท่า</small><span>{FT.LEARN[m].map((k) => <button key={k} type="button" className={on.includes(k) ? 'on' : ''} title={FT.SKILLS[k].txt} onClick={() => { sfx('tap'); const l = on.includes(k) ? [...on.filter((q) => q !== k), LEFT(m, on)] : [...on.slice(1), k]; onLoad({ ...load, [m]: l.filter(Boolean).slice(0, FT.CARRY) }) }} data-testid={`load-${k}`}><SkillIcon id={k} size={28} />{FT.SKILLS[k].th}<em>{FT.SKILLS[k].mp}</em></button>)}</span></div></div> })}
    {tab === 'level' && <>{[['even', 'สมน้ำสมเนื้อ', 'ถ้าทีมแรงกว่ามอนมาก จะลดพลังลงให้สูสี ของดรอปเท่าเดิม ได้ EXP ×1.5'], ['full', 'เต็มกำลัง', 'ใช้พลังทีมจริง ถ้าแรงกว่า 3 เท่าและย่องหลังได้ ล้มในดาบเดียว']].map(([k, th, tx]) => <button key={k} type="button" className={`wk-pickrow ${level === k ? 'on' : ''}`} onClick={() => { sfx('tap'); onLevel(k) }} data-testid={`level-${k}`}><b>{th}</b><small>{tx}</small></button>)}<p className="wk-note">วันนี้ล่าเองไป {kills} ตัว ตอนนี้ได้ EXP {step * 100}% ของปกติ (ตัวที่ 1–60 ได้ 50% · 61–150 ได้ 25% · จากนั้น 10%) ของดรอปไม่ลด เศษทองคำได้จากล่าแบบ Idle เท่านั้น</p></>}</div>
}
const LEFT = (m, on) => FT.LEARN[m].find((k) => !on.includes(k))
/** the roads he can walk, his camp fires, what waits there */
function Roads({ w, now, farm, canGo, recall, goal, onGo, onAim }) {
  return <div className="wk-roads">{recall && <p className="wk-note">เลือกกองไฟที่จะกลับไป</p>}{[...CHAIN].reverse().map((id) => { const m = MAPS[id], here = id === now, camps = (m.camps || []).filter((c) => w.camps?.[c[0]]), packs = m.land ? FI.standing(farm, id) : [], boss = packs.find((p) => p.kind === 'boss'), elite = packs.find((p) => p.kind === 'elite'), known = id === 'town' || camps.length || here || w.at?.map === id || Object.keys(w.sp || {}).some((k) => k.startsWith(`${id}:`))
    return <div key={id} className="wk-road" data-here={here ? 1 : undefined} data-new={known ? undefined : 1}><i /><div className="min-w-0 flex-1"><b>{known ? m.th : '???'}</b><small>{here ? 'อยู่ที่นี่' : !known ? 'ยังไม่เคยไป' : m.land ? `มอน ${packs.filter((p) => p.kind === 'pack').length} ฝูง${elite ? ' · หัวหน้าเดินอยู่' : ''}${boss ? ' · บอสตื่นแล้ว' : ''}` : 'พัก คราฟ และส่งเควสต์'}</small></div>
      {camps.length > 0 && canGo && !here ? camps.map((c) => <button key={c[0]} type="button" className="wk-go" onClick={() => onGo({ map: id, x: c[1], y: c[2] + 1 })} data-testid={`go-${c[0]}`}>ไป</button>) : !here && !recall ? <button type="button" className="wk-go alt" onClick={() => onAim(goal?.map === id ? null : { map: id, x: (m.camps?.[0]?.[1] || 18), y: (m.camps?.[0]?.[2] || 15) + 0.8 })} data-testid={`aim-${id}`}>{goal?.map === id ? 'เลิกชี้ทาง' : 'ชี้ทาง'}</button> : null}</div> })}
    {!recall && <p className="wk-note">{canGo ? 'กดไป เพื่อไปกองไฟที่จุดไว้ได้ทันที' : 'ไปกองไฟที่จุดไว้ได้เมื่อยืนข้างกองไฟหรืออยู่ในเมือง'}</p>}</div>
}
