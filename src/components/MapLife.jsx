/** What moves on the world map: the sea and the sky, the team where it hunts, the expedition on its road, the raid at the town. It decides nothing. */
import { useEffect, useRef } from 'react'
import { actor, aura, img, pic } from './arcade/paint'
import { ROADS, MW, MH, teamAt, huntNow } from '../lib/worldLife'
import { liveRaid } from '../lib/raidDay'
import { unread } from '../lib/expedition'
import { MAP_BY_ID, normalsOf } from '../lib/farmData'
import { motionOn } from '../lib/juice'
import { todOf } from '../lib/timeOfDay'
import { todayBkk } from '../lib/bkkDate'

const TINT = { morning: 'rgba(255,196,140,.13)', evening: 'rgba(255,120,50,.2)', night: 'rgba(10,18,60,.5)' }
/** windows and fires that glow after dark */
const LAMPS = [[222, 512], [290, 500], [362, 524], [264, 578], [370, 568], [312, 555], [845, 205], [782, 288], [490, 185], [465, 180], [560, 45], [212, 105]]
/** the places he cannot go yet lie under clouds */
const FOG = { forest: [[720, 440, 330], [880, 410, 300]], mine: [[782, 290, 200]], swamp: [[900, 590, 380]], desert: [[960, 220, 340]], snow: [[840, 90, 420]], volcano: [[215, 200, 360]], shadow: [[500, 180, 250]] }
const h1 = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x) }

export default function MapLife({ rpg, isOpen }) {
  const cv = useRef(null), R = useRef({}); R.current = { rpg, isOpen }
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'); let timer, alive = true, seen = true; const io = new IntersectionObserver((l) => { seen = l[0].isIntersecting }); io.observe(c)
    const frame = () => {
      if (!alive) return; const mo = motionOn().full
      if (seen && document.visibilityState === 'visible') { const w = c.clientWidth, d = Math.min(2, window.devicePixelRatio || 1); if (w > 40) { const W = Math.round(w * d), H = Math.round((W * MH) / MW); if (c.width !== W) { c.width = W; c.height = H } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false; const k = W / MW; g.setTransform(k, 0, 0, k, 0, 0); draw(g, R.current, mo ? performance.now() / 1000 : 3, Math.max(1, Math.min(2, 1.1 / k / 1.6)), mo) } }
      timer = setTimeout(frame, mo ? 66 : 700)
    }
    frame(); return () => { alive = false; clearTimeout(timer); io.disconnect() }
  }, [])
  return <canvas ref={cv} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden data-testid="map-life" />
}
/** z = how much larger the people are drawn on a small screen, so they stay visible */
function draw(g, { rpg, isOpen }, t, z, mo) {
  const tod = todOf().id, night = tod === 'night'
  // the sea glitters, birds pass, smoke over the volcano, light over the core
  for (let i = 0; i < 26; i++) { const x = h1(i) * MW, y = [30, 690, 660, 700][i % 4] + h1(i, 2) * 24, a = Math.sin(t * 1.4 + i * 1.7); if (a > 0.2) { g.globalAlpha = a * 0.6; g.fillStyle = '#dbeafe'; g.fillRect(x, y, 16 + h1(i, 3) * 18, 4) } } g.globalAlpha = 1
  for (let i = 0; i < 5; i++) { const u = (t * 0.16 + i / 5) % 1; g.globalAlpha = 0.5 * (1 - u); g.fillStyle = '#3f2a3a'; g.beginPath(); g.arc(212 + Math.sin(i * 2 + t * 0.4) * 12 - u * 60, 92 - u * 90, 14 + u * 34, 0, 7); g.fill() } g.globalAlpha = 1
  if (mo) { for (let i = 0; i < 14; i++) { const u = (t * 0.35 + h1(i)) % 1; g.globalAlpha = 1 - u; g.fillStyle = i % 2 ? '#fdba74' : '#f97316'; g.fillRect(214 + Math.sin(i * 4) * 40 * u, 96 - u * 70, 5, 5) } for (let i = 0; i < 18; i++) { const u = (t * 0.12 + h1(i, 5)) % 1; g.globalAlpha = 0.85; g.fillStyle = '#fff'; g.fillRect(640 + h1(i, 6) * 420 + Math.sin(t + i) * 10, u * 170, 5, 5) } g.globalAlpha = 1 }
  // roads he is or was sent on
  const e = rpg?.farm?.expedition, team = teamAt(e)
  if (team && !team.home) { const road = ROADS[e.map] || ROADS.meadow; g.strokeStyle = '#7f1d1d'; g.lineWidth = 7 * z; g.setLineDash([12 * z, 11 * z]); g.lineCap = 'round'; for (const [c, w] of [['#0b1220', 9], ['#fbbf24', 5]]) { g.strokeStyle = c; g.lineWidth = w * z; g.beginPath(); road.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() } g.setLineDash([]) }
  // clouds over what is not open yet
  for (const [id, l] of Object.entries(FOG)) if (!isOpen(id)) for (const [i, [x, y, s]] of l.entries()) for (let j = 0; j < 3; j++) { const im = img('am_mist'); if (im) { g.globalAlpha = 0.55; const q = s * (0.62 + j * 0.16); g.drawImage(im, x - q / 2 + Math.sin(t * 0.3 + i + j * 2) * 20 + (j - 1) * s * 0.3, y - q * 0.45, q, q * 0.8) } } g.globalAlpha = 1
  if (TINT[tod]) { g.fillStyle = TINT[tod]; g.fillRect(0, 0, MW, MH) }
  if (night) for (const [i, [x, y]] of LAMPS.entries()) { const r = (34 + Math.sin(t * 3 + i) * 4), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i > 9 ? 'rgba(196,181,253,.8)' : 'rgba(253,224,71,.85)'); q.addColorStop(1, 'rgba(253,224,71,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  for (let i = 0; i < 3; i++) { const u = (t * 0.022 + i * 0.37) % 1.2, y = 200 + h1(i, 8) * 330; pic(g, night ? 'am_owl' : 'am_eagle', u * MW * 1.05 - 60, y + Math.sin(t * 1.6 + i) * 12, 34 * z) }
  if (!rpg) return
  const f = rpg.farm || {}, at = (id) => (ROADS[id] || ROADS.meadow).at(-1), PL = [], put = (y, fn) => PL.push([y, fn])
  // the team where it hunts, with something to hit
  const [m] = huntNow(rpg), p = m && at(m); if (p) { const M = MAP_BY_ID[m] || MAP_BY_ID.meadow, L = normalsOf(M), foe = L[Math.floor(t / 7) % L.length].id, c = (t % 1.4) / 1.4, hit = c < 0.35, [x, y] = p, joined = (rpg.party || []).filter((q) => q.joined && q.id !== 'knight').map((q) => q.id).slice(0, 2)
    put(y, () => { g.globalAlpha = 0.9; g.strokeStyle = '#4ade80'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y + 26 * z, 64 * z, 18 * z, 0, 0, 7); g.stroke(); g.globalAlpha = 1; joined.forEach((id, i) => actor(g, id, x - (44 + i * 26) * z, y + (22 + i * 4) * z, 46 * z, { t: t + i, act: c > 0.5 && c < 0.8 && i === Math.floor(t / 1.4) % 2 ? 'atk' : 'idle', p: c > 0.5 && c < 0.8 ? (c - 0.5) / 0.3 : null })); actor(g, 'hero', x - (hit ? 6 : 14) * z, y + 30 * z, 56 * z, { t, act: hit ? 'atk' : 'idle', p: hit ? c / 0.35 : null }); actor(g, `mon:${foe}`, x + (hit ? 40 : 34) * z, y + 30 * z, 48 * z, { t, face: -1, flash: hit && c > 0.18 ? 1 : 0 }) }) }
  if (team && !team.home) put(team.y, () => { for (const [i, n] of ['npc_guard', 'npc_fisher', 'npc_farmer'].entries()) actor(g, n, team.x - team.dir * i * 24 * z, team.y + (10 + (i % 2) * 5) * z, 40 * z, { t: t + i * 0.3, face: team.dir, rot: mo && !team.there ? Math.sin(t * 7 + i) * 0.06 : 0 }); if (unread(e, todayBkk()).length) { const b = mo ? Math.sin(t * 5) * 5 : 0; g.fillStyle = '#0b1220'; g.fillRect(team.x - 21 * z, team.y - 76 * z + b, 42 * z, 36 * z); g.fillStyle = '#fffbe8'; g.fillRect(team.x - 18 * z, team.y - 73 * z + b, 36 * z, 30 * z); g.strokeStyle = '#b91c1c'; g.lineWidth = 4 * z; g.beginPath(); g.moveTo(team.x - 16 * z, team.y - 71 * z + b); g.lineTo(team.x, team.y - 56 * z + b); g.lineTo(team.x + 16 * z, team.y - 71 * z + b); g.stroke() } })
  const r = liveRaid(f); if (r) put(560, () => { r.mons.slice(0, 3).forEach((id, i) => actor(g, `mon:${id}`, 236 + i * 38 * z, 612 + (i % 2) * 14 - (mo ? Math.abs(Math.sin(t * 5 + i)) * 8 : 0), 44 * z, { t: t + i, face: 1 })); aura(g, 'burnsparks', 222, 530, 50 * z, t) })
  PL.sort((a, b) => a[0] - b[0]); for (const q of PL) q[1]()
}
