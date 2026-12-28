/**
 * Game UI theme ก (owner 18 Dec 2026: "เมนูยังดูตัดแปะ ข้อความเยอะ ไม่ให้อารมณ์เกม"; picked theme ก, dark fantasy RPG).
 * The game's own frame: backdrop with embers, a header plaque with live counters, and the วันนี้ hub —
 * a big hunt stage with chunky bars and one glowing "ออกล่า!" button, ready-to-play tiles, the chest with light rays,
 * a "รับได้เลย" list and the next goal. Presentation only: every button goes to an existing screen or action.
 */
import Turn3D from './Turn3D'
import { useEffect, useRef, useState } from 'react'
import { useStore, useProfile } from '../store'
import { routePatch, TAB_TH } from '../lib/gameRoutes'
import { ACT_NAME, GAME_NAME } from '../lib/gameNames'
import { En } from './EnTitle'
import { openAct } from '../lib/openAct'
import { GAME_OF, isMode } from '../lib/gameMap'
import { getActivityView } from '../lib/activities/view'
import { todayBkk } from '../lib/bkkDate'
import { weekKey } from '../lib/town'
import { MAPS } from '../lib/farmData'
import { STATS, PT_MAX, ptsOf } from '../lib/combatStats'
import { contractProgress } from '../lib/contracts'
import { HuntBattleCard } from './FarmKit'
import { Actor } from './GameScene'
import { Avatar } from './ui'
import { PxIcon } from './px'
import { motionOn, rewardPop } from '../lib/juice'
import * as fx from '../lib/fx'
import { sfx } from '../lib/sfx'
import { SundayNote } from './town/SundayMarket'
import { createPortal } from 'react-dom'

const go = (tab, sub, extra) => { const st = useStore.getState(); st.setUi({ ...routePatch(tab, sub, st.ui.rpgSub || {}), ...(extra || {}) }) }

/** numbers that run up to their value (off with the motion setting) */
export function useCount(v, ms = 900) {
  const [n, setN] = useState(v), from = useRef(v)
  useEffect(() => {
    const a = from.current, b = v; from.current = v
    if (a === b || !motionOn().full) { setN(b); return }
    let raf, t0 = performance.now()
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; setN(Math.round(a + (b - a) * e)); if (k < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  return n
}

/** page backdrop: the evening meadow, blurred and dark, with embers rising (body class scopes the dark page) */
export function GameBackdrop() {
  useEffect(() => { document.body.classList.add('lq-game'); return () => document.body.classList.remove('lq-game') }, [])
  // portal to <body>: inside the page wrapper (z-10) the backdrop covered the app sidebar on PC/tablet
  return createPortal(<>
    <div className="lq-bg" aria-hidden style={{ backgroundImage: 'url(./sprites/map_meadow_evening.png)' }} />
    <div className="lq-embers" aria-hidden>{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 7) % 100}%`, animationDuration: `${8 + (i % 5) * 1.7}s`, animationDelay: `${-((i * 1.3) % 10)}s` }} />)}</div>
  </>, document.body)
}

const Coin = ({ c }) => <span aria-hidden className="lq-coin" style={{ background: `radial-gradient(circle at 35% 35%, ${c[0]}, ${c[1]})`, boxShadow: `0 0 10px ${c[2]}` }} />

/** header: shimmering title plaque, live FIAT/GOLD pills, the hero badge, then the small tools (guide, sound, music) */
export function GameHeader({ rpg, tools }) {
  const profile = useProfile()
  const fiat = useCount(Math.round(rpg.fiat)), gold = useCount(Math.round(rpg.gold))
  return (
    <header className="lq-head" data-testid="game-head">
      <div className="lq-plaque"><PxIcon name="Swords" size={22} /><h1 className="lq-title">LifeQuest</h1></div>
      <span className="flex-1" />
      <span className="lq-pill" title="FIAT — หาง่าย แต่เฟ้อ" data-testid="head-fiat"><Coin c={['#bbf7d0', '#16a34a', '#22c55e']} /><b className="lq-num text-emerald-200">{fiat.toLocaleString()}</b><small>FIAT</small></span>
      <span className="lq-pill" title="GOLD — หายาก ไม่เฟ้อ" data-testid="head-gold"><Coin c={['#fef3c7', '#d97706', '#fbbf24']} /><b className="lq-num text-amber-200">{gold.toLocaleString()}</b><small>GOLD</small></span>
      <button type="button" className="lq-badge" onClick={() => go('party', 'identity')} title="ตัวตนของฉัน" data-testid="head-hero">
        <span className="lq-ava"><Avatar size={38} ring={false} /></span>
        <span className="text-left leading-tight"><b className="block text-[14px] truncate max-w-[120px]">{profile.name}</b><span className="lq-num text-[12px] text-amber-300">Lv {rpg.level} <span className="max-sm:hidden">· พลัง </span><PxIcon name="Swords" size={12} className="sm:hidden" />{rpg.power}</span></span>
      </button>
      <div className="lq-tools flex items-center gap-1.5">{tools}</div>
    </header>
  )
}

/** the hunt as the hero of the home screen: scene, bars and the big button */
function HeroStage({ rpg }) {
  const daily = rpg.energy?.stamina || 0, left = rpg.staminaDaily, bank = rpg.staminaBank || 0, manaMax = rpg.energy?.mana || 0
  const cells = Math.max(1, Math.min(40, daily))
  const go1 = (e) => { sfx('open'); fx.spark(e.currentTarget, { n: 18, colors: ['#fde047', '#f59e0b', '#ffffff'], speed: 360 }); go('adv', 'hunt') }
  return (
    <section className="lq-stage" data-testid="hub-stage">
      <HuntBattleCard rpg={rpg} sceneOnly />
      <div className="lq-hud">
        <div className="flex-1 min-w-[230px] space-y-1.5">
          <div className="flex items-center gap-2" title={`พลังกายรายวัน ${left}/${daily}${bank ? ` · คลังชั่วโมง ${bank}` : ''}`}>
            <PxIcon name="Zap" size={16} /><b className="text-[13px] w-14 shrink-0">พลังกาย</b>
            <div className="lq-cells" style={{ gridTemplateColumns: `repeat(${cells}, minmax(0,1fr))` }} data-testid="hub-stamina">{Array.from({ length: cells }, (_, i) => <i key={i} className={i < Math.round((left / Math.max(1, daily)) * cells) ? 'on' : ''} />)}</div>
            <b className="lq-num text-[14px] text-orange-300 shrink-0">{left}/{daily}{bank ? <span className="text-[11px] text-amber-200"> +{bank}</span> : null}</b>
          </div>
          <div className="flex items-center gap-2"><PxIcon name="Droplet" size={16} /><b className="text-[13px] w-14 shrink-0">มานา</b>
            <span className="flex gap-1.5" data-testid="hub-mana">{Array.from({ length: Math.min(8, manaMax) }, (_, i) => <i key={i} className={`lq-orb ${i < rpg.manaLeft ? '' : 'off'}`} />)}</span></div>
        </div>
        <button type="button" className="lq-cta" onClick={go1} data-testid="hub-hunt"><PxIcon name="Swords" size={24} />{rpg.staminaLeft > 0 ? 'HUNT!' : 'WATCH'}<i aria-hidden className="lq-shine" /></button>
      </div>
    </section>
  )
}

/** the tile is the GAME (or the place); the job is its badge line, so nothing here looks like one more game */
const TILES = [['siege', 'stage_siege'], ['boss', 'bt_2'], ['trail', 'big/ground_mine'], ['tourney', 'st_arena'], ['craft', 'ws_smith'], ['board', 'st_guild']].map(([id, bg]) => [id, isMode(id) ? GAME_NAME[GAME_OF[id]] : 'Camp', bg])
const BADGE = { event: ['DECIDE', 'bg-amber-400 text-slate-900'], claim: ['CLAIM', 'bg-amber-400 text-slate-900'], play: ['PLAY', 'bg-emerald-400 text-slate-900'], ready: ['READY', 'bg-emerald-400 text-slate-900'], wait: ['WAIT', 'bg-slate-700 text-white'], done: ['DONE', 'bg-slate-700 text-white'] }
function ActTiles({ rpg }) {
  const f = rpg.farm, ctx = { loaded: !!f, today: todayBkk(), week: weekKey(), now: Date.now() }
  const list = TILES.map(([id, th, bg]) => ({ id, th, bg, v: getActivityView(id, f, ctx) }))
  const RANK = { event: 0, claim: 1, play: 2, ready: 3, wait: 4, done: 5 }
  list.sort((a, b) => (RANK[a.v.phase] ?? 9) - (RANK[b.v.phase] ?? 9))
  // only what he can do now; everything else is one tab away
  const now = list.filter((x) => ['event', 'claim', 'play', 'ready'].includes(x.v.phase)).slice(0, 4)
  return (
    <section aria-label="กิจกรรมวันนี้" data-testid="hub-tiles">
      <SundayNote rpg={rpg} go={() => go('market', 'stall')} />
      <div className="gh-head"><h2>{now.length ? <En t="DO NOW" th="ทำได้วันนี้" /> : <En t="ALL DONE" th="งานวันนี้ครบแล้ว" />}</h2><button type="button" onClick={() => go('play')} data-testid="hub-allgames">All Games</button></div>
      <div className="grid grid-cols-2 gap-3">
      {now.map((x) => { const b = BADGE[x.v.phase]
        return (
          <button key={x.id} type="button" className="lq-tile hot" onClick={() => openAct(x.id)} data-testid={`today-next-${x.id}`} title={x.v.label}>
            <span className="lq-tile-bg" aria-hidden style={{ backgroundImage: `url(./sprites/${x.bg}.png)` }} />
            {b && <span className={`lq-ribbon ${b[1]}`}>{b[0]}</span>}
            <span className="lq-tile-text"><b>{x.th}</b><small><i>{ACT_NAME[x.id]}</i> {[x.v.label?.split('•')[0]?.trim(), x.v.detail].filter(Boolean).join(' · ')}</small></span>
          </button>) })}
      </div>
    </section>
  )
}

/** the daily chest with light rays; it wobbles when ready and bursts when opened */
function HubChest({ rpg, onAdd }) {
  const [res, setRes] = useState(null), [opening, setOpening] = useState(false), box = useRef(null)
  const ready = rpg.chestReady && !res
  const open = () => {
    if (!rpg.chestReady || opening) return
    setOpening(true); sfx('open')
    setTimeout(() => { const r = rpg.openChest(); setRes(r); setOpening(false); sfx('coin'); if (r) rewardPop({ title: r.rare ? 'RARE CHEST!' : 'CHEST OPENED!', items: [{ k: 'em_fiat', v: `+${r.gain}` }], sound: r.rare ? 'levelup' : 'win', rare: r.rare ? 3 : 1 }); fx.rays(box.current, { color: '#fde047', r: 220, life: 1500 }); fx.spark(box.current, { n: 34, colors: ['#fde047', '#22c55e', '#ffffff'], speed: 460 }); fx.sparkle(box.current, { n: 16, spread: 80 }) }, 700)
  }
  return (
    <section className={`lq-chest ${ready ? 'ready' : ''}`} id="daily-chest" data-testid="hub-chest">
      {ready && <i aria-hidden className="lq-rays" />}
      <b className="relative text-[14px] text-amber-200"><En t="DAILY CHEST" th="หีบรายวัน" /></b>
      <div ref={box} className={`relative mx-auto my-1 w-24 h-24 ${ready && !opening ? 'lq-wobble' : ''} ${opening ? 'anim-shake' : ''}`}>
        {ready && !opening ? <Turn3D plain src="./sprites/chest_closed.png" kind="box" size={96} name="หีบรายวัน" back={<img src="./sprites/chest_closed.png" alt="" className="w-full h-full" style={{ imageRendering: 'pixelated' }} />} testid="chest-turn" /> : <img src={`./sprites/${res ? 'chest_open' : 'chest_closed'}.png`} alt="" className={`w-full h-full ${!rpg.chestReady && !res ? 'grayscale opacity-60' : ''}`} style={{ imageRendering: 'pixelated' }} />}
        {res && <b className="lq-gain">+{res.gain}</b>}
      </div>
      {res ? <div className="relative text-[13px] text-emerald-200 font-semibold">{res.rare ? 'หีบหายาก! ' : ''}+{res.gain} FIAT{res.bonus ? ` · โบนัส +${res.bonus}` : ''}</div>
        : ready ? <button type="button" className="lq-big green" onClick={open} data-testid="hub-chest-open">OPEN</button>
          : rpg.loggedToday ? <div className="relative text-[13px] text-[#c4b5d9]">เปิดแล้ว · พรุ่งนี้มาใหม่</div>
            : <button type="button" className="lq-big" onClick={() => onAdd?.()} data-testid="hub-chest-log">บันทึก 1 รายการเพื่อเปิด</button>}
    </section>
  )
}

/** everything that can be claimed or spent now, each one button to its screen */
function ReadyList({ rpg }) {
  const statLeft = rpg.party.filter((p) => p.joined || p.id === 'knight').reduce((t, p) => t + Math.max(0, ptsOf(p.lv || 1) - STATS.reduce((u, k) => u + Math.min(PT_MAX, rpg.farm.statPts?.[p.id]?.[k] || 0), 0)), 0)
  const c = rpg.farm.contract, cDone = c && contractProgress(c, rpg.farm) >= c.n
  const qc = rpg.quests.filter((q) => q.claimable), qTier = { 'รายวัน': 'daily', 'รายสัปดาห์': 'weekly', 'รายเดือน': 'monthly' }[qc[0]?.tier] || 'story'
  const rows = [
    rpg.chests.length > 0 && ['หีบวินัยรอเปิด', rpg.chests.length, 'quests', 'daily', 'Gift', 'เปิด', '#7c3aed'],
    qc.length > 0 && ['เควสต์รับรางวัลได้', qc.length, 'quests', qTier, 'ScrollText', 'รับ', '#b45309'],
    rpg.collectReady && ['รายได้เมืองรอเก็บ', '', 'market', 'town', 'Store', 'เก็บ', '#15803d'],
    (rpg.npcQuests?.weekly || []).some((q) => q.ready) && ['ส่งเควสต์รายสัปดาห์', (rpg.npcQuests.weekly || []).filter((q) => q.ready).length, 'quests', 'weekly', 'ScrollText', 'ส่ง', '#7c3aed'],
    cDone && ['สัญญากิลด์ส่งได้', '', 'quests', 'weekly', 'Award', 'ส่ง', '#0e7490'],
    statLeft > 0 && ['แต้มค่าสถานะ', statLeft, 'party', 'members', 'Users', 'ลง', '#0e7490'],
    rpg.skillPts > 0 && ['แต้มสกิล', rpg.skillPts, 'party', 'skills', 'Sparkles', 'ใช้', '#0e7490'],
    !!rpg.farm.away && ['สรุปตอนไม่อยู่', '', 'adv', 'hunt', 'Swords', 'ดู', '#b91c1c'],
  ].filter(Boolean)
  return (
    <section className="lq-panel" data-testid="status-today">
      <div className="flex items-center gap-2 mb-2"><b className="text-[16px]"><En t="READY" th="รับหรือใช้ได้เลย" /></b>{rows.length > 0 && <span className="lq-count">{rows.length}</span>}</div>
      {rows.length ? <div className="space-y-2">{rows.map(([label, n, t, s, ic, cta, tint]) => (
        <div key={label} className="lq-row" data-testid="today-ready">
          <span className="lq-ic" style={{ background: tint }}><PxIcon name={ic} size={18} /></span>
          <span className="flex-1 min-w-0 text-[14px] font-semibold truncate">{label}{n !== '' && <b className="lq-num text-amber-300 ml-1.5">{n}</b>}</span>
          <button type="button" className="lq-mini" onClick={() => go(t, s)} title={TAB_TH[t]}>{cta}</button>
        </div>))}</div>
        : <div className="flex items-center gap-2 text-[13px] text-[#c4b5d9]"><Actor who="pet_fox" size={32} shadow={false} />ทำครบแล้ว ทีมกำลังออกล่าเอง</div>}
    </section>
  )
}

function NextGoal({ rpg }) {
  const next = MAPS.find((m) => m.unlock.level && m.unlock.level > rpg.level)
  if (!next) return null
  return (
    <section className="lq-panel" data-testid="hub-next">
      <div className="flex justify-between text-[14px]"><b>NEXT: {next.name}</b><span className="lq-num text-amber-300">Lv {rpg.level}/{next.unlock.level}</span></div>
      <div className="lq-bar mt-2"><div style={{ width: `${Math.min(100, (rpg.level / next.unlock.level) * 100)}%` }}><i className="lq-shine" /></div></div>
    </section>
  )
}

/** วันนี้: the home screen of the game */
export function TodayHub({ rpg, onAdd, buffs }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] gap-4 items-start" data-testid="today-hub">
      <div className="space-y-4 min-w-0"><HeroStage rpg={rpg} /><ActTiles rpg={rpg} /></div>
      <div className="space-y-4 min-w-0"><HubChest rpg={rpg} onAdd={onAdd} /><ReadyList rpg={rpg} /><NextGoal rpg={rpg} />{buffs}</div>
    </div>
  )
}
export { go as goGameTab }
