import { souvOn, souvGold } from '../lib/souvenir'
import { useEffect, useRef } from 'react'
import { still, drawStill, frame, skyFor } from './BattleScene'
import { NPC_BY_ID, RESIDENTS, WORKSHOP } from '../lib/town'
import { useStore } from '../store'
import { worldBack, worldFront } from './WorldFx'
import { traceProps, traceNoSpend, heroForm, growthAura } from './TownTraces'
import { drawLandBack, landTod, LW, LH, STREET } from './LandScene'
import { bkkHour } from '../lib/bkkDate'
import { liveRaid } from '../lib/raidDay'
import { moodOf, idleMood, MOODS } from '../lib/mood'
import { drawPxIcon, emoKey } from './px'
import { KEEP_BY_ID, keepsOn } from '../lib/expedition'

const MEMBER_COLOR = { knight: '#f97316', mage: '#6366f1', healer: '#14b8a6', ranger: '#f59e0b' }
export { LW, LH, STREET }

/* town life by time of day (PixelLab am_* sprites, half-res coords): rooster at dawn, birds by day, crows at dusk, cat, fireflies and shooting stars at night */
const hs = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
function townLife(g, now, w, G, phase) {
  const t = now / 1000, put = (name, x, y, sz, flip = false, a = 1) => { const im = still(name); if (!im) return; g.save(); g.globalAlpha = a; g.translate(Math.round(x + sz / 2), Math.round(y)); g.scale(flip ? -1 : 1, 1); g.drawImage(im, -sz / 2, -sz, sz, sz); g.restore() }
  const fly = (name, n, sz, sp) => { for (let i = 0; i < n; i++) { const dir = hs(i, sz) > 0.5, p = ((t * sp * (0.8 + hs(i) * 0.5) + hs(i, 3) * 900) % (w + 60)) - 30; put(name, dir ? p : w - p, 18 + hs(i, 5) * 22 + Math.sin(t * 3 + i) * 2, sz, !dir) } }
  if (phase === 'morning') { put('am_rooster', w * 0.62, G + 1, 8, Math.sin(t * 0.2) > 0); fly('am_bird', 2, 6, 18) }
  if (phase === 'day') fly('am_bird', 3, 6, 20)
  if (phase === 'evening') fly('am_crow', 3, 8, 16)
  if (phase === 'night') {
    put('am_cat', w * 0.38 + Math.sin(t * 0.15) * 30, G + 1, 8, Math.cos(t * 0.15) < 0)
    for (let i = 0; i < 8; i++) put('am_firefly', (hs(i) * w + Math.sin(t * 0.6 + i) * 20 + w) % w, G - 8 - hs(i, 2) * 30 + Math.sin(t * 1.3 + i) * 4, 4, false, 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7))
    const k = (t % 12) / 1.1; if (k < 1) put('am_shoot', w * 0.3 + k * 70, 10 + k * 22, 12, false, 1 - k)
  }
}

/** ความรุ่งเรือง along the road: festival tents (ขั้น 1), a caravan camp (ขั้น 2), balloons over the city. x in backdrop px */
const PROSPER_ROAD = [
  { t: 1, k: 'ps_tent_red', x: 4, s: 18 }, { t: 1, k: 'ps_stall', x: 96, s: 15 }, { t: 1, k: 'ps_tent_blue', x: 380, s: 16 },
  { t: 1, k: 'ps_balloon', x: 110, s: 14, sky: 12 }, { t: 1, k: 'ps_pole', x: 352, s: 15 },
  { t: 2, k: 'ps_wagon', x: 300, s: 17 }, { t: 2, k: 'ps_camp', x: 330, s: 15 }, { t: 2, k: 'ps_crates', x: 128, s: 12 }, { t: 2, k: 'ps_banner', x: 60, s: 15 }, { t: 2, k: 'ps_banner2', x: 240, s: 14 },
  { t: 3, k: 'ps_gballoon', x: 280, s: 15, sky: 22 },
]

/**
 * Draw the town street onto a context already scaled ×2 (backdrop px, 400×160, street from y 124).
 * The painted backdrop changes with the town level (Land L1–L5) and the time of day; the buildings you own live in the
 * "ในเมือง" tab, not in this picture. Returns a full-res painter for the people on the street.
 */
/** a boss in stone (or gold), for the souvenirs on the street */
const STONE = {}
function statue(id, gold) {
  const k = `${id}|${gold ? 1 : 0}`; if (STONE[k]) return STONE[k]; const im = still(`mon_${id}`); if (!im) return null
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.filter = gold ? 'grayscale(1) contrast(.8) brightness(1.3) sepia(1) saturate(4) hue-rotate(-8deg)' : 'grayscale(1) contrast(.72) brightness(1.55)'; x.drawImage(im, 0, 0); return (STONE[k] = c)
}
export function drawTown(g, t, now, o = {}) {
  const w = LW, G = STREET
  const hour = o.hour ?? bkkHour()
  // สูตรดูอย่างเดียว (Settings → เกม): preview another town level, time of day or weather; the save is untouched
  const cv = useStore.getState().ui.cheatView || {}
  const tod = cv.tod || landTod({ dark: o.dark, hour: o.hour })
  const night = tod === 'night'
  const L = cv.land || t.landLv || 1
  if (cv.weather && o.world) o = { ...o, world: { ...o.world, weather: cv.weather, mood: cv.weather === 'sun' ? 'normal' : o.world.mood } }
  if (!drawLandBack(g, L, now, { tod, weather: o.world?.weather, mood: o.world?.mood })) {
    const S = skyFor(night ? 22 : hour); g.fillStyle = S.top; g.fillRect(0, 0, w, G); g.fillStyle = '#a8a29e'; g.fillRect(0, G, w, LH - G)
  }
  const pt = t.prosperTier || 0
  if (pt) for (const p of PROSPER_ROAD) {
    if (p.t > pt) continue
    const im = still(p.k); if (!im) continue
    g.save(); g.globalAlpha = night ? 0.75 : 1
    const y = p.sky ? p.sky + Math.sin(now / 1600 + p.x) * 2 : G + 3 - p.s
    g.drawImage(im, Math.round(p.x + (p.sky ? Math.sin(now / 4000 + p.x) * 6 : 0)), Math.round(y), p.s, p.s); g.restore()
  }
  worldBack(g, now, { w, G, night, world: o.world, deck: false })
  townLife(g, now, w, G, tod)
  // today's traces: little props by the hero, sparkles on a no-spend day
  const tr = o.traces
  if (tr) {
    const loose = ['exercise', 'read', 'meditate', 'vocab', 'nocarb', 'saved', 'paid'].filter((k) => tr[k])
    if (loose.length) traceProps(g, loose, 112, G + 4, now)
    if (tr.nospend) traceNoSpend(g, w, G, now)
  }
  worldFront(g, now, { w, G, TH: LH, night, world: o.world ? { ...o.world, rank: null } : null, hx: 326, hallTop: 400 })

  // full-res: villagers, pets and the party on the street
  return () => {
    const W2 = w * 2, GY = G * 2
    const walkers = [...new Set([...RESIDENTS.map((r) => r.sprite), ...Object.values(WORKSHOP), ...(o.extra || []), ...t.npcs.map((id) => NPC_BY_ID[id]?.sprite).filter(Boolean)])]
    // souvenirs of beaten bosses stand behind the walkers
    { const f = useStore.getState().items.rpg?.data?.farm; souvOn(f).forEach((s, i) => { const x = W2 - 86 - i * 84, z = 54, im = statue(s.id, souvGold(f, s)); g.fillStyle = '#475569'; g.fillRect(x - 4, GY + 8, z + 8, 10); g.fillStyle = '#94a3b8'; g.fillRect(x - 4, GY + 8, z + 8, 3); if (im) g.drawImage(im, x, GY + 10 - z, z, z) }) }
    // what the expedition brought home, along the fence
    if (!o.quiet) keepsOn(useStore.getState().items.rpg?.data?.town).forEach((id, i) => { const im = still(KEEP_BY_ID[id].art), z = 58, x = 326 + i * 74; if (!im) return; const w1 = (z * im.width) / im.height; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + z / 2, GY + 11, z * 0.4, 5, 0, 0, 7); g.fill(); g.drawImage(im, x + (z - w1) / 2, GY + 14 - z, w1, z) })
    const at = {} // where each speaker stands this frame (for the chat bubble)
    const resting = (o.world && o.world.holiday) || (hour >= 22 || hour < 6)
    walkers.forEach((sp, k) => {
      if (resting && k % 2) return // half the town is asleep / off work
      const ph = now / (5200 + k * 900) + k * 1.7
      const x = 40 + ((Math.sin(ph) + 1) / 2) * (W2 - 120)
      const hop = Math.sin(now / 190 + k) > 0.3 ? 1 : 0, fy = GY + 14 + (k % 3) * 9
      drawStill(g, sp, x, fy - hop, 44, Math.cos(ph) < 0)
      at[sp] = [x + 14, fy - 46]
    })
    // pets you own but did not bring along wander the street, small and close to the ground
    ;(o.pets || []).forEach((sp, k) => {
      const ph = now / (4200 + k * 700) + k * 2.3, x = 60 + ((Math.sin(ph) + 1) / 2) * (W2 - 140)
      const hop = Math.sin(now / 160 + k * 2) > 0.5 ? 2 : 0
      drawStill(g, sp, x, GY + 46 + (k % 2) * 6 - hop, 22, Math.cos(ph) < 0)
    })
    // a raid of today he has not driven off himself: some of them still make trouble at the end of the street, the guard holds them
    const rd = o.quiet ? null : liveRaid(useStore.getState().items.rpg?.data?.farm)
    if (rd) {
      const l = rd.mons.slice(0, 4), gx = W2 - 250 + Math.sin(now / 900) * 8, hit = (now / 1100) % 1
      l.forEach((id, k) => { const x = W2 - 205 + k * 44 + Math.sin(now / 420 + k * 2) * 9 - (k === 0 && hit < 0.2 ? 14 : 0), y = GY + 34 + (k % 2) * 16 - Math.abs(Math.sin(now / 170 + k)) * 4; drawStill(g, `mon_${id}`, x, y, 46, false) })
      drawStill(g, 'npc_guard', gx + (hit > 0.5 && hit < 0.7 ? 14 : 0), GY + 42, 44, false)
      if (hit < 0.2 || (hit > 0.5 && hit < 0.7)) { const im = still('gv/impact'); if (im) { const n = Math.max(1, Math.round(im.width / im.height)), f = Math.min(n - 1, Math.floor(((hit % 0.5) / 0.2) * n)); g.drawImage(im, f * im.height, 0, im.height, im.height, gx + 30, GY - 6, 40, 40) } }
      const by = GY - 44 + Math.sin(now / 200) * 3; g.fillStyle = '#0b1220'; g.fillRect(W2 - 172, by - 3, 92, 26); g.fillStyle = '#dc2626'; g.fillRect(W2 - 169, by, 86, 20); g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textBaseline = 'middle'; g.fillText('มอนบุกเมือง', W2 - 163, by + 10, 76); g.textBaseline = 'alphabetic'
    }
    // ความรุ่งเรือง: bunting from ขั้น 1, gold lanterns and twinkling confetti at ขั้น 3 (นครตำนาน)
    if (pt >= 1) {
      const bu = still('pr_bunting'); if (bu) for (let x = 0; x < W2; x += 44) g.drawImage(bu, x, 2 + (Math.floor(x / 44) % 2) * 3, 44, 22)
      if (pt >= 3) {
        const la = still('pr_lantern'), cf = still('pr_confetti')
        if (la) for (let x = 60; x < W2; x += 120) g.drawImage(la, x, 18 + Math.sin(now / 600 + x) * 2, 22, 22)
        if (cf) for (let i = 0; i < 3; i++) { const k = ((now / 2600 + i / 3) % 1); g.globalAlpha = 1 - k; g.drawImage(cf, Math.round((i * 397 + now / 40) % W2), Math.round(10 + k * 60), 20, 20); g.globalAlpha = 1 }
      }
    }
    // the hero at the front of the street, the party just behind
    const hx2 = 150, fy = GY + 58
    const gr = o.growth
    growthAura(g, hx2 + 22, fy, gr?.members?.knight?.stage, MEMBER_COLOR.knight, now, 64)
    ;(o.party || []).forEach((id, k) => growthAura(g, hx2 + 96 + k * 40, fy - 6, gr?.members?.[id]?.stage, MEMBER_COLOR[id] || '#14b8a6', now, 48))
    ;(o.party || []).forEach((id, k) => { const im = frame(`${id}_idle`, Math.floor(now / 200 + k) % 5); if (im) g.drawImage(im, hx2 + 70 + k * 40, fy - 6 - 54, 54, 54); at[id] = [hx2 + 97 + k * 40, fy - 58] })
    const hero = frame('hero_idle', Math.floor(now / 180) % 5, 'normal', o.hue || 0)
    if (hero) g.drawImage(hero, hx2 - 16, fy - 70, (hero.width / hero.height) * 70, 70)
    at.hero = [hx2 + 14, fy - 66]
    if (o.traces?.form) heroForm(g, o.traces.form, hx2 - 4, fy - 74, now)
    if (o.pet) { const ps = [22, 27, 33][(gr?.pet?.stage || 1) - 1]; drawStill(g, o.pet, hx2 - 30 - (ps - 22), fy - (Math.floor(now / 400) % 2), ps) }
    // whoever is talking in the town chat gets a speech bubble
    const tk = useStore.getState().ui.townTalk
    if (tk && !o.quiet && Date.now() - tk.at < 5000 && !useStore.getState().ui.noBubbles) {
      const sp = tk.who === 'hero' ? 'hero' : ['healer', 'mage', 'ranger'].includes(tk.who) ? tk.who : tk.who === 'apprentice' ? 'npc_apprentice' : tk.who === 'visitor' ? (o.extra || []).find((e) => e.startsWith('visitor_')) : (RESIDENTS.find((r) => r.id === tk.who) || NPC_BY_ID[tk.who])?.sprite
      const p = at[sp]
      if (p) { speech(g, tk.text, p[0], p[1], W2); emote(g, moodOf(tk.text), p[0] + 24, p[1] + 20, (Date.now() - tk.at) / 5000) }
    } else if (!o.quiet && !useStore.getState().ui.noBubbles) {
      // nobody talks: now and then one of them feels something
      const l = walkers.filter((sp) => at[sp]), n = Math.floor(now / 5200), u = (now % 5200) / 2600; if (l.length && u < 1) { const i = (n * 7) % l.length, p = at[l[i]]; emote(g, idleMood(n + i, { hour, weather: o.world?.weather }), p[0], p[1], u) }
    }
  }
}

/** a small round bubble with what somebody feels: it pops up, stays, and is gone; (x, y) = just over the head, u = 0…1 of its time */
function emote(g, mood, x, y, u) {
  const k = emoKey(MOODS[mood]) || MOODS[mood], z = 24 * (u < 0.08 ? 0.5 + u * 8 : u > 0.92 ? Math.max(0, (1 - u) * 12.5) : 1); if (z < 4) return
  g.fillStyle = '#1e293b'; g.beginPath(); g.arc(x, y - 14, z * 0.62, 0, 7); g.fill(); g.fillRect(x - 3, y - 14 + z * 0.55, 6, 5); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 14, z * 0.53, 0, 7); g.fill(); drawPxIcon(g, k, x - z * 0.36, y - 14 - z * 0.36, z * 0.72)
}
/** a pixel speech bubble above (x, y): up to two lines, emoji stripped */
function speech(g, text, x, y, W2) {
  if (!text) return
  const clean = String(text).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s+/g, ' ').trim()
  g.font = '600 11px sans-serif'
  const segs = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(clean)].map((x) => x.segment) : clean.split('')
  const lines = ['']
  for (const sg of segs) {
    const t = lines[lines.length - 1] + sg
    if (g.measureText(t).width > 168 && lines[lines.length - 1]) { if (lines.length === 2) { lines[1] = lines[1].trimEnd() + '…'; break } lines.push(sg.trimStart()) } else lines[lines.length - 1] = t
  }
  const w = Math.min(190, Math.max(...lines.map((l) => g.measureText(l).width)) + 12), h = lines.length * 13 + 8
  const bx = Math.round(Math.max(4, Math.min(W2 - w - 4, x - w / 2))), by = Math.round(y - h - 8)
  g.fillStyle = '#1e293b'; g.fillRect(bx - 2, by - 2, w + 4, h + 4)
  g.fillStyle = '#ffffff'; g.fillRect(bx, by, w, h)
  g.fillStyle = '#1e293b'; g.fillRect(Math.round(x) - 3, by + h + 2, 6, 3); g.fillRect(Math.round(x) - 1, by + h + 5, 2, 3)
  g.fillStyle = '#0f172a'; g.textBaseline = 'top'
  lines.forEach((l, i) => g.fillText(l, bx + 6, by + 4 + i * 13, w - 10))
  g.textBaseline = 'alphabetic'
}

/** Canvas wrapper: animates at ~8 fps, horizontally scrollable on narrow screens. */
export default function TownScene({ town, party = [], pet, pets = [], hue, dark, height = 220, fill = false, world = null, traces = null, extra = null, growth = null }) {
  const cv = useRef(null)
  const O = useRef({})
  O.current = { town, party, pet, pets, hue, dark, world, traces, extra, growth }
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d')
    let timer, alive = true
    const draw = () => {
      if (!alive) return
      if (document.visibilityState === 'visible') {
        const o = O.current, now = performance.now()
        g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false
        const fg = drawTown(g, o.town, now, o)
        g.setTransform(1, 0, 0, 1, 0, 0)
        fg()
      }
      timer = setTimeout(draw, useStore.getState().ui.lowAnim ? 400 : 125)
    }
    draw()
    return () => { alive = false; clearTimeout(timer) }
  }, [])
  return (
    <div className={fill ? '' : 'town-scroll overflow-x-auto no-scrollbar'} data-testid="town-scene">
      {/* fill: stretch to the card's width (height follows the 5:2 picture); otherwise a fixed height that scrolls sideways (full screen) */}
      <canvas ref={cv} width={LW * 2} height={LH * 2} data-land={town.landLv || 1} style={fill ? { width: '100%', height: 'auto', imageRendering: 'pixelated', display: 'block' } : { height, width: (LW * height) / LH, imageRendering: 'pixelated', display: 'block' }} />
    </div>
  )
}
