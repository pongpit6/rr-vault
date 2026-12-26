/**
 * ActivityShell — the full-screen board every V3 activity plays in (spec §18.1–§18.2, owner 14 Dec 2026:
 * "เล่นได้ทั้งแนวตั้งและแนวนอน", never forced to rotate).
 * Layout follows the real viewport, not a scaled 960×540 picture, so text and buttons keep their size:
 * Owner 22 Dec 2026: every activity has its own table, like Crystal Duel, not a work panel. data-skin picks the table
 * (index.css .tbl-*): the frame, the surface and the colours are the activity's own. The scene is a large window, the
 * choices lie on the table as cards, and upgrades / book / how-to are tokens that open a sheet over the table.
 * - split (wide landscape ≥900 px): scene ~66% left with HUD and tray, table ~34% right.
 * - side (phone landscape, short height): scene left, table right, compact header.
 * - stack (portrait): header, large scene, tokens, tray + choices, one big action at the bottom.
 * Turning the device only re-lays out; the game component is never remounted, so no state is lost.
 * Sprites are pixelated; text and HUD are HTML. Effects never take pointer events.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Emo, EmoText } from '../px'
import { Chips, Info, lineChips } from '../IconChips'
import { ACT_LINE } from '../../lib/gameNames'
import { useBoardKeys } from './input'
import { useMotionPref } from './motion'
import { useStore } from '../../store'
import { sfx, previewSfx, sfxOn } from '../../lib/sfx'
import { burst, floatText } from '../../lib/juice'
import { pushTheme, musicOn } from '../../lib/music'
import SceneLife from '../SceneLife'
import * as fx from '../../lib/fx'
import { SKILL_BONUS } from '../../lib/activities/boss'
import { HAND_MAX } from '../../lib/activities/garden'
import { LAMP_MAX } from '../../lib/activities/trail'
import { DRIVE_SAFE } from '../../lib/activities/board'
const BOARD_THEME = { siege: 'battle', boss: 'battle', tourney: 'battle', fish: 'chill', garden: 'chill', craft: 'work', trail: 'work', cp: 'work', merchant: 'work', board: 'work', shop: 'town' }

/** the hands-on game of each activity: what to do and what it changes (numbers from the engines' own constants) */
const PLAY_HOW = {
  siege: ['ก่อนรับแต่ละคลื่นจะได้เล่นเกม Tower Defense 5 ระลอก: วางป้อมข้างถนน อัปเกรด สั่งฮีโร่ไปช่วย และแตะประตูให้ตรงจังหวะเพื่อกางโล่', 'กันได้โดยประตูแทบไม่เสีย ศัตรูหลุดเข้าเมืองน้อยลง 2 · กันได้แต่ประตูเสียหาย น้อยลง 1 · กดพักแล้วเลือกข้ามได้ ผลจะเป็นไปตามแผนที่วางไว้'],
  boss: ['หลังเลือกท่า จะได้สู้บอสเอง: บอสฟันบนให้ปัดลง กวาดขาให้ปัดขึ้น พุ่งแทงให้ปัดข้าง พอบอสเปิดช่องให้แตะรัว', `ฝีมือเพิ่มดาเมจวันนั้นสูงสุด ${Math.round(SKILL_BONUS * 100)}% (ไม่เกินเพดานเดิม) · กดข้ามก็ได้ผลปกติ`],
  tourney: ['แต่ละแมตช์ขึ้นสังเวียนสู้เองได้ 1 ครั้ง: ดูท่าคู่แข่ง ปัดหลบให้ถูกทาง แล้วแตะรัว ผลบนสังเวียนคือผลของแมตช์นั้น', 'ถ้าออกกลางคัน แมตช์นั้นต้องเล่นต่อแบบวางแผนแทน'],
  craft: ['ขึ้นรูปและงานละเอียดได้ตีดาบเอง: สูบลมให้เหล็กได้สี ตี ชุบ แล้วลองฟันของที่โยนมา ยิ่งตียิ่งคม แต่ยิ่งเสี่ยงร้าว', 'ได้เกรด B ขึ้นไป คุณภาพ +1 · กดข้ามก็ได้ผลปกติ'],
  garden: ['ปรุงยาบำรุงสวนได้วันละครั้ง: หย่อนสมุนไพรให้ลูกที่เหมือนกันรวมกัน แล้วส่งลูกค้าให้ครบก่อนหม้อล้น', `เกรด A เพิ่มคุณภาพทุกต้นที่กำลังโต +2 · เกรด B +1 (ต้นละไม่เกิน +${HAND_MAX}) · ไม่เล่นก็ไม่เสียอะไร`, 'เรือนกระจก: ผสมสมุนไพร 2 ต้นเป็นดอกไม้สีใหม่ใน 2 วัน เก็บลงสมุดและวางโชว์'],
  trail: ['กดสำรวจแล้วจะได้ลงดันเจี้ยน 3 ชั้น: ปัดเดินทีละก้าว หลบช่องแดง ล้มศัตรูครบแล้วบันไดจะเปิด', `ถ้าทำได้ดี ได้แต้มเดิน (AP) คืน 1 (ไม่เกิน ${LAMP_MAX} ครั้งต่อรอบ) · จะเล่นได้ดีหรือไม่ก็ได้เบาะแสเหมือนกัน`],
  board: ['เลือกสัญญา จัดคน แล้วกดส่งได้เลย', `อยากช่วยเองให้กด “ขับ Kart Rush นำขบวน” ยิ่งเข้าเส้นชัยอันดับดี ภารกิจยิ่งเสี่ยงพลาดน้อยลง สูงสุด ${Math.round(DRIVE_SAFE * 100)}%`],
  merchant: ['เปิด Potion Pot ขายได้วันละครั้ง: รวมสมุนไพรให้ตรงที่ลูกค้าขอ ส่งให้ทันก่อนหม้อล้น', 'ถ้าได้เกรดดี ลูกค้าวันนั้นอดทนขึ้น 1 รอบ · เกรด A ขึ้นไป ยอมจ่ายเพิ่ม 3% (ไม่เกินเพดานรายได้เดิม)'],
  fish: ['แตะน้ำเพื่อเลือกจุดเหวี่ยง ใกล้เงาตัวใหญ่ปลากินไวขึ้น (ชนิดปลาไม่เปลี่ยน)', 'พบปลา 5 ชนิดในน้ำนั้นแล้วจะสู้ปลายักษ์ได้ไม่จำกัด ได้ถ้วยและสถิติ ไม่มีรางวัลเงิน', 'อควาเรียม: เลี้ยงปลาแยกตามน้ำ ให้อาหาร ตกแต่ง และเพาะพันธุ์ ปลาไม่มีวันตาย'],
}
const PX = { imageRendering: 'pixelated' }
function useView() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [v, setV] = useState(get)
  useEffect(() => {
    const on = () => setV(get())
    window.addEventListener('resize', on); window.addEventListener('orientationchange', on)
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) }
  }, [])
  return v
}
export const layoutOf = ({ w, h }) => (w >= 900 && w / h >= 1.15 ? 'split' : w > h && h < 560 ? 'side' : 'stack')

/** a readable chip for the HUD: icon + label + value (colour never carries meaning alone) */
export const HudChip = ({ icon, label, value, tone = 'plain', testid, title }) => {
  const c = { plain: 'bg-black/70 text-white', good: 'bg-emerald-800/90 text-white', warn: 'bg-amber-600/95 text-white', bad: 'bg-rose-700/95 text-white', mana: 'bg-sky-800/90 text-white' }[tone]
  return <span className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[13px] font-bold leading-none ${c}`} data-testid={testid} title={title}>{icon && <EmoText text={icon} size={14} />}{label && <span className="opacity-90 font-semibold">{label}</span>}<span className="num">{value}</span></span>
}

/** big in-board button with a reason when disabled (spec: disabled buttons explain why) */
/** onDown: a timed press, fires the moment the finger lands (onClick stays for the keyboard) */
export function ActBtn({ children, onClick, onDown, disabled, why, primary, tone, testid, className = '', kbd, size = 'md' }) {
  const h = size === 'lg' ? 'min-h-[56px] text-[17px]' : size === 'xl' ? 'min-h-[100px] text-[19px]' : 'min-h-[44px] text-[15px]'
  return (
    <button type="button" disabled={disabled} onClick={onDown ? (e) => { if (e.detail === 0) onDown(e) } : onClick} onPointerDown={onDown ? (e) => { e.preventDefault(); onDown(e) } : undefined} data-testid={testid} title={disabled && why ? why : undefined} aria-disabled={disabled || undefined}
      className={`px-btn ${primary ? 'ready' : ''} justify-center font-bold w-full flex-col !gap-0 ${h} ${className}`}>
      <span className="flex items-center gap-1.5">{typeof children === 'string' ? <EmoText text={children} size={16} /> : children}{kbd && <kbd className="hidden md:inline text-[11px] font-mono bg-white/70 border border-slate-400 rounded px-1">{kbd}</kbd>}</span>
      {disabled && why && <span className="text-[12px] font-normal text-slate-600 leading-tight">{why}</span>}
    </button>)
}

/**
 * props: id, title, status, onClose, bg (sprite), bgFilter, hud, scene (absolute children over the art), tray,
 * panel (the play tab), primary (sticky main action), tabs: { upgrade, collection, howto } nodes,
 * timing (a timed input is running: auxiliary tabs pause/disable), onCancel() → true if it cancelled a selection,
 * keys: { code: fn } board shortcuts, shortcuts: [[key, text]] for the help list, overlay (result sheet / dialogs).
 */
export function ActivityShell({ goTab, id, title, status, onClose, bg, bgFilter, sceneH, hud, scene, tray, panel, primary, tabs = {}, timing = false, onCancel, keys = {}, shortcuts = [], overlay, onPause, practice }) {
  const v = useView(), mode = layoutOf(v)
  const root = useRef(null)
  const [tab, setTab] = useState('play')
  useEffect(() => { if (goTab?.t) setTab(goTab.t) }, [goTab])
  const [exit, setExit] = useState(false), [opts, setOpts] = useState(false)
  const [pref, setPref] = useMotionPref()
  useEffect(() => pushTheme(BOARD_THEME[id] || 'work'), [id])
  useEffect(() => { root.current?.focus({ preventScroll: true }); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev } }, [])
  const openTab = (t) => { if (t !== 'play' && timing) { onPause?.('tab'); return } setTab(t) }
  const esc = () => {
    if (exit) return setExit(false)
    if (opts) return setOpts(false)
    if (tab !== 'play') return setTab('play')
    if (onCancel?.()) return
    setExit(true)
  }
  useBoardKeys(root, { Escape: esc, ...(tab === 'play' && !exit && !opts ? keys : {}) })
  const narrow = v.w < 360
  const bandH = sceneH ?? (mode === 'stack' ? Math.round(Math.max(narrow ? 160 : 200, Math.min(narrow ? 250 : 400, v.h * 0.4))) : null)
  const TABS = [['upgrade', 'Upgrade', '⬆️'], ['collection', 'Collection', '📚'], ['howto', 'How to Play', '📖']].filter(([k]) => tabs[k])
  const header = (
    <div className="tbl-head" data-short={mode === 'side' ? 1 : 0}>
      <b className="tbl-plaque">{title}{ACT_LINE[id] && <small>{ACT_LINE[id]}</small>}</b>
      {status && <span className="hidden sm:inline text-[12px] font-bold bg-black/50 text-amber-200 rounded px-1.5 py-0.5 truncate max-w-[40%]" data-testid="act-status"><EmoText text={status} size={12} /></span>}
      <span className="flex-1" />
      <button type="button" onClick={() => setOpts((x) => !x)} className="tbl-knob" aria-label="ตั้งค่าแอนิเมชัน" data-testid="act-opts"><EmoText text="⚙️" size={16} /></button>
      <button type="button" onClick={() => setExit(true)} className="tbl-knob" aria-label="ออก" data-testid="act-exit">✕</button>
    </div>)
  const sceneBox = (
    <div className="tbl-scene relative overflow-hidden shrink-0" style={mode === 'stack' ? { height: bandH } : { flex: '1 1 auto', minHeight: 0 }} data-testid="act-scene">
      {bg && <img src={`./sprites/${bg}.png`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none scene-drift" style={{ ...PX, filter: bgFilter }} />}
      <SceneLife id={id} />
      <div className="absolute inset-0">{scene}</div>
      <div className="scene-vignette" aria-hidden />
      {hud && <div className="absolute top-1 inset-x-1 flex flex-wrap gap-1 justify-start pointer-events-none" style={{ zIndex: 6 }} data-testid="act-hud">{hud}</div>}
    </div>)
  const tokens = (TABS.length > 0 || practice) && (
    <div className="tbl-tokens" data-testid="act-tokens">
      {practice}
      {TABS.map(([k, label, ic]) => <button key={k} type="button" className="tbl-token" aria-label={label} aria-haspopup="dialog" onClick={() => openTab(k)} data-testid={tab === 'play' ? `act-tab-${k}` : undefined} title={timing ? 'กำลังจับจังหวะอยู่ หยุดก่อนจึงเปิดได้' : label}><EmoText text={ic} size={22} /><span>{label}</span></button>)}
    </div>)
  const body = (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 py-2" data-testid="act-panel">
      {panel}
    </div>)
  const sheet = tab !== 'play' && (
    <div className="tbl-sheet" role="dialog" aria-label={TABS.find(([k]) => k === tab)?.[1]} data-testid="act-sheet">
      <div className="tbl-sheet-head"><div className="tbl-sheet-tabs" role="tablist">{TABS.map(([k, label, ic]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`px-tab ${tab === k ? 'on' : ''}`} onClick={() => openTab(k)} data-testid={`act-tab-${k}`}><EmoText text={ic} size={16} />{label}</button>)}</div><button type="button" className="tbl-knob" onClick={() => setTab('play')} aria-label="กลับไปที่โต๊ะ" data-testid="act-tab-play">✕</button></div>
      <div className="tbl-sheet-body" data-testid="act-sheet-body">{tab === 'upgrade' ? tabs.upgrade : tab === 'collection' ? tabs.collection : (
        <div className="space-y-3 text-[14px]">{PLAY_HOW[id] && <div className="px-inner p-2" data-testid="act-playhow"><b><EmoText text="🎮 In the Game" size={16} /></b><ul className="list-disc pl-5 space-y-1 mt-1">{PLAY_HOW[id].map((x) => <li key={x}>{x}</li>)}</ul></div>}{tabs.howto}
          {shortcuts.length > 0 && <div className="px-inner p-2" data-testid="act-keys"><b className="text-[13px]">Shortcuts</b> · ปุ่มลัดบนคอมพิวเตอร์ ใช้แทนปุ่มบนจอได้ทุกอย่าง
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 text-[13px]">{[...shortcuts, ['Esc', 'ยกเลิก / ออก']].map(([k, t]) => <span key={k}><kbd className="font-mono bg-white border border-slate-400 rounded px-1 text-[12px]">{k}</kbd> {t}</span>)}</div></div>}
        </div>)}</div>
    </div>)
  const sticky = primary && <div className="tbl-main" data-testid="act-primary">{primary}</div>
  const trayBox = tray && <div className="shrink-0 px-2 pt-2" data-testid="act-tray">{tray}</div>

  return createPortal(
    <div ref={root} tabIndex={-1} className="lq tbl fixed inset-0 z-[55] flex justify-center outline-none select-none" data-skin={id} data-testid={`act-${id}`} data-layout={mode} data-board data-motion={pref.speed === 0 ? 'off' : 'on'}>
      <div className="tbl-top w-full h-full flex flex-col">
        {header}
        {mode === 'stack' ? (
          <div className="flex-1 min-h-0 flex flex-col">{sceneBox}{tokens}{trayBox}{body}{sticky}</div>
        ) : (
          <div className="flex-1 min-h-0 grid" style={{ gridTemplateColumns: mode === 'split' ? 'minmax(0,66fr) minmax(330px,34fr)' : 'minmax(0,56fr) minmax(0,44fr)' }}>
            <div className="min-h-0 flex flex-col">{sceneBox}{mode === 'split' && trayBox}</div>
            <div className="min-h-0 flex flex-col act-panel">{tokens}{mode === 'side' && trayBox}{body}{sticky}</div>
          </div>)}
      </div>
      {sheet}
      {opts && (
        <div className="tbl-box absolute right-2 top-14 z-[70] p-3 w-[270px] text-[14px]" data-testid="act-opts-box" role="dialog" aria-label="ตั้งค่าแอนิเมชัน">
          <b>ความเร็วแอนิเมชัน</b>
          <div className="grid grid-cols-3 gap-1 mt-1">{[[1, '1×'], [2, '2×'], [0, 'ทันที']].map(([s, l]) => <button key={s} type="button" className={`px-tab justify-center min-h-[40px] ${pref.speed === s ? 'on' : ''}`} onClick={() => setPref({ speed: s })} data-testid={`act-speed-${s}`}>{l}</button>)}</div>
          <label className="flex items-center gap-2 mt-2 min-h-[40px]"><input type="checkbox" checked={pref.reduced} onChange={(e) => setPref({ reduced: e.target.checked })} data-testid="act-reduced" /> ลดการเคลื่อนไหว</label>
          <div className="text-[12px] text-slate-600">ไม่เปลี่ยนเวลาจริงของเกม ช่วงจับจังหวะ หรือรางวัล</div>
          <SoundOpts />
        </div>)}
      {exit && (
        <div className="absolute inset-0 z-[80] bg-black/60 grid place-items-center p-3" role="dialog" aria-modal="true" aria-label="ออกจากเกม">
          <div className="tbl-box p-4 w-full max-w-[360px] space-y-2">
            <b className="text-[17px]">ออกจากเกม?</b>
            <div className="text-[14px] text-slate-700">สิ่งที่ยืนยันแล้วถูกบันทึกไว้ กลับมาเล่นต่อได้ทุกเมื่อ{timing ? ' จังหวะที่กำลังเล่นจะถูกหยุดไว้' : ''}</div>
            <div className="grid grid-cols-2 gap-2"><ActBtn onClick={() => setExit(false)} testid="act-exit-stay">CONTINUE</ActBtn><ActBtn primary onClick={() => { setExit(false); onPause?.('exit'); onClose?.() }} testid="act-exit-yes">EXIT</ActBtn></div>
          </div>
        </div>)}
      {overlay}
    </div>, document.body)
}

/** result sheet (spec §18.14): what happened, why, the real reward (and what a cap cut), progress, next steps */
export function ResultSheet({ outcome = 'win', title, medal, why = [], reward = [], progress, actions = [], onClose, children }) {
  // juice: a jingle, confetti from the header on a win, and the rewards popping in one by one
  const head0 = useRef(null)
  useEffect(() => {
    sfx(outcome === 'win' ? 'win' : outcome === 'partial' ? 'coin' : 'fail')
    if (outcome === 'win') setTimeout(() => { fx.rays(head0.current, { color: '#fde047', r: 260, n: 16, life: 1600 }); fx.sparkle(head0.current, { color: '#fde047', n: 18, spread: 160 }); burst(head0.current, { n: 26, spread: 140, colors: ['#fde047', '#22c55e', '#38bdf8', '#f472b6', '#fff'], size: 7, ms: 900 }); if (medal === 'gold') floatText(head0.current, '🥇', { size: 34, crit: true }) }, 120)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const tone = outcome === 'win' ? 'bg-emerald-600' : outcome === 'partial' ? 'bg-amber-500' : 'bg-slate-600'
  const head = outcome === 'win' ? 'SUCCESS!' : outcome === 'partial' ? 'PARTIAL SUCCESS' : 'FAILED'
  return (
    <div className="absolute inset-0 z-[75] bg-black/60 grid place-items-center p-3 duel-fade" role="dialog" aria-modal="true" aria-label={title || head} data-testid="act-result">
      <div className="relative w-full max-w-[440px]">{outcome === 'win' && <div className="result-rays" aria-hidden />}
      <div className="tbl-box relative w-full max-h-[92vh] overflow-y-auto duel-pop">
        <div ref={head0} className={`${tone} text-white px-3 py-2 rounded-t-lg flex items-center gap-2`}><b className="text-[19px] flex-1">{title || head}</b>{medal && <span className="text-[15px] font-black bg-black/25 rounded px-2 py-0.5" data-testid="act-medal">{{ gold: '🥇 Gold', silver: '🥈 Silver', bronze: '🥉 Bronze' }[medal] || medal}</span>}</div>
        <div className="p-3 space-y-2 text-[14px]">
          {why.length > 0 && <div className="space-y-0.5" data-testid="act-why">{why.map((w, i) => <div key={i}><EmoText text={w} size={14} /></div>)}</div>}
          {reward.length > 0 && <div className="px-inner p-2" data-testid="act-reward"><div className="flex items-center gap-1.5 flex-wrap"><Emo e="🎁" size={16} /><Chips items={reward.flatMap(lineChips)} size={15} testid="act-reward-chips" className="juice-stagger" /><Info label="รางวัลแบบเต็ม" testid="act-reward-info">{reward.map((r, i) => <span key={i} className="block">{typeof r === 'string' ? <EmoText text={r} size={13} /> : r.tip}</span>)}</Info></div></div>}
          {progress && <div className="px-inner p-2 text-[13px]" data-testid="act-progress"><div className="flex items-center gap-1.5 flex-wrap juice-stagger"><Chips size={15} className="juice-stagger" items={[{ e: '⭐', v: `+${progress.xp}`, tip: `ความชำนาญ +${progress.xp} EXP`, tone: 'gain' }, { e: '🏅', v: `+${progress.tk}`, tip: `ตราความชำนาญ +${progress.tk}`, tone: 'gain' }, (progress.over?.xp || progress.over?.tk) ? { e: '⚠️', v: `−${progress.over.xp}/${progress.over.tk}`, tip: `เกินเพดานสัปดาห์: EXP ${progress.over.xp} ตรา ${progress.over.tk} ไม่ได้รับ`, tone: 'warn' } : null]} />{progress.levelUp && <b className="text-emerald-700 inline-flex items-center gap-1"><Emo e="⬆" size={14} />Lv {progress.levelUp}</b>}</div></div>}
          {children}
          <div className="grid grid-cols-2 gap-2">{actions.map((a, i) => <ActBtn key={i} primary={a.primary} onClick={a.onClick} testid={a.testid}>{a.label}</ActBtn>)}{onClose && !actions.length && <ActBtn primary onClick={onClose} testid="act-result-close">OK</ActBtn>}</div>
        </div>
      </div></div>
    </div>)
}

/** sound on/off and volume, shared by every board (the same switch as Settings → เสียงเอฟเฟกต์) */
export function SoundOpts() {
  const on = useStore((s) => sfxOn(s.ui)), v = useStore((s) => s.ui.sfxVol ?? 0.8), setUi = useStore((s) => s.setUi)
  const mOn = useStore((s) => musicOn(s.ui)), mv = useStore((s) => s.ui.musicVol ?? (s.ui.music == null ? 0.38 : 0.6))
  return (
    <div className="mt-2 pt-2 border-t border-slate-300" data-testid="act-sound">
      <b>เสียง</b>
      <div className="flex items-center gap-2 mt-1">
        <button type="button" className={`px-tab min-h-[40px] ${on ? 'on' : ''}`} onClick={() => { setUi({ sfx: !on }); if (!on) previewSfx('coin') }} data-testid="act-sound-toggle">{on ? 'เปิด' : 'ปิด'}</button>
        <input type="range" min="0" max="1" step="0.1" value={v} disabled={!on} onChange={(e) => setUi({ sfxVol: +e.target.value })} onPointerUp={() => previewSfx('hit')} className="flex-1" aria-label="ระดับเสียง" data-testid="act-sound-vol" />
      </div>
      <b className="block mt-1">เพลงประกอบ</b>
      <div className="flex items-center gap-2 mt-1">
        <button type="button" className={`px-tab min-h-[40px] ${mOn ? 'on' : ''}`} onClick={() => setUi({ music: !mOn })} data-testid="act-music-toggle">{mOn ? 'เปิด' : 'ปิด'}</button>
        <input type="range" min="0" max="1" step="0.1" value={mv} disabled={!mOn} onChange={(e) => setUi({ musicVol: +e.target.value })} className="flex-1" aria-label="ระดับเพลง" data-testid="act-music-vol" />
      </div>
    </div>)
}
