/**
 * ActivityShell — the full-screen board every V3 activity plays in (spec §18.1–§18.2, owner 14 Dec 2026:
 * "เล่นได้ทั้งแนวตั้งและแนวนอน", never forced to rotate).
 * Layout follows the real viewport, not a scaled 960×540 picture, so text and buttons keep their size:
 * - split (wide landscape ≥900 px): scene ~64% left with HUD and tray, panel ~36% right.
 * - side (phone landscape, short height): scene left, panel right, compact header.
 * - stack (portrait): header, HUD, scene band, tray, in-board tabs + panel, sticky primary action at the bottom.
 * Turning the device only re-lays out; the game component is never remounted, so no state is lost.
 * Sprites are pixelated; text and HUD are HTML. Effects never take pointer events.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Emo, EmoText } from '../px'
import { Chips, Info, lineChips } from '../IconChips'
import { useBoardKeys } from './input'
import { useMotionPref } from './motion'
import { useStore } from '../../store'
import { sfx, previewSfx } from '../../lib/sfx'
import { burst, floatText } from '../../lib/juice'
import { pushTheme } from '../../lib/music'
import SceneLife from '../SceneLife'
import * as fx from '../../lib/fx'
import { SKILL_BONUS } from '../../lib/activities/boss'
import { HAND_MAX } from '../../lib/activities/garden'
import { LAMP_MAX } from '../../lib/activities/trail'
import { DRIVE_SAFE } from '../../lib/activities/board'
const BOARD_THEME = { siege: 'battle', boss: 'battle', tourney: 'battle', fish: 'chill', garden: 'chill', craft: 'work', trail: 'work', cp: 'work', merchant: 'work', board: 'work', shop: 'town' }

/** the hands-on game of each activity: what to do and what it changes (numbers from the engines' own constants) */
const PLAY_HOW = {
  siege: ['ก่อนรับแต่ละคลื่นจะได้ลงป้องกันเอง 3 เลน ย้ายเลน ใช้สกิล วางกับดัก ซ่อมด่าน', 'กันได้ 95% ขึ้นไป ศัตรูรั่วน้อยลง 2 · 70% ขึ้นไป น้อยลง 1 · กดข้ามได้ผลตามแผน'],
  boss: ['หลังเลือกท่า จะได้สู้บอสเอง: หลบวงแดง กระโดดข้ามคลื่น ปัดท่าให้เกราะแตกแล้วรุมตี', `ฝีมือเพิ่มดาเมจวันนั้นสูงสุด ${Math.round(SKILL_BONUS * 100)}% (ยังอยู่ใต้เพดานเดิม) · กดข้ามได้ผลปกติ`],
  tourney: ['ขึ้นสังเวียนสู้จริงได้แมตช์ละครั้ง: ฟันเร็ว ฟันหนัก การ์ด พุ่งหลบ ไม้ตาย ผลบนสังเวียนคือผลของแมตช์', 'ออกกลางคัน แมตช์นั้นจะเล่นต่อแบบวางแผนแทน'],
  craft: ['ขึ้นรูปและงานละเอียดได้ตีเหล็กเอง: ตีตามจังหวะ คุมไฟ พลิกชิ้นงาน', 'เกรด B ขึ้นไป คุณภาพ +1 · กดข้ามได้ผลปกติ'],
  garden: ['ออกไปดูแลสวนได้วันละครั้ง ลากผ่านแปลงที่มีป้ายให้ทัน', `เกรด A คุณภาพทุกต้นที่กำลังโต +2 · B +1 (ต้นละไม่เกิน +${HAND_MAX}) · ไม่เล่นก็ไม่เสียอะไร`, 'เรือนกระจก: ผสมสมุนไพร 2 ต้นเป็นดอกไม้สีใหม่ใน 2 วัน เก็บลงสมุดและวางโชว์'],
  trail: ['กดสำรวจแล้วจะได้เดินในโบราณสถาน: หาผลึก 3 ชิ้น หลบผีและหนาม ก่อนตะเกียงดับ', `ออกมาได้สวยได้ก้าวเดินคืน 1 (ไม่เกิน ${LAMP_MAX} ครั้งต่อรอบ) · เบาะแสได้เหมือนกันทุกกรณี`],
  board: ['ตอนส่งภารกิจจะได้ขับออกเดินทางเอง: เปลี่ยนเลน กระโดด หมอบ เลือกทางแยก', `ขับดีลดความเสี่ยงพลาดสูงสุด ${Math.round(DRIVE_SAFE * 100)}% · กดข้ามได้ผลปกติ`],
  merchant: ['เปิดร้านช่วงคนแน่นได้วันละครั้ง หยิบของให้ถูกคน หยุดเข็มตอนต่อราคา', 'เกรดดี ลูกค้าวันนั้นใจเย็นขึ้น 1 รอบ · เกรด A+ ยอมจ่ายเพิ่ม 3% (เพดานรายได้เท่าเดิม)'],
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
export function ActBtn({ children, onClick, disabled, why, primary, tone, testid, className = '', kbd, size = 'md' }) {
  const h = size === 'lg' ? 'min-h-[56px] text-[17px]' : size === 'xl' ? 'min-h-[100px] text-[19px]' : 'min-h-[44px] text-[15px]'
  return (
    <button type="button" disabled={disabled} onClick={onClick} data-testid={testid} title={disabled && why ? why : undefined} aria-disabled={disabled || undefined}
      className={`px-btn ${primary ? 'ready' : ''} ${tone === 'bad' ? '!bg-rose-100' : ''} justify-center font-bold w-full flex-col !gap-0 ${h} ${className}`}>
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
export function ActivityShell({ goTab, id, title, status, onClose, bg, bgFilter, sceneH, hud, scene, tray, panel, primary, tabs = {}, timing = false, onCancel, keys = {}, shortcuts = [], overlay, onPause }) {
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
  const bandH = sceneH ?? (mode === 'stack' ? Math.round(Math.max(narrow ? 150 : 180, Math.min(narrow ? 230 : 280, v.h * 0.3))) : null)
  const TABS = [['play', 'เล่น', '🎮'], ['upgrade', 'อัปเกรด', '⬆️'], ['collection', 'สมุดสะสม', '📚'], ['howto', 'วิธีเล่น', '📖']].filter(([k]) => k === 'play' || tabs[k])
  const header = (
    <div className="flex items-center gap-2 px-2 shrink-0" style={{ height: mode === 'side' ? 42 : 50, background: 'linear-gradient(180deg,#0f172a,#1e293b)' }}>
      <b className="text-white font-black truncate min-w-0 text-[17px] md:text-[19px]" style={{ textShadow: '2px 2px 0 #000' }}>{title}</b>
      {status && <span className="hidden sm:inline text-[12px] font-bold bg-black/50 text-amber-200 rounded px-1.5 py-0.5 truncate max-w-[40%]" data-testid="act-status"><EmoText text={status} size={12} /></span>}
      <span className="flex-1" />
      <button type="button" onClick={() => setOpts((x) => !x)} className="min-w-[44px] min-h-[40px] text-white bg-black/50 rounded px-2 text-[15px]" aria-label="ตั้งค่าแอนิเมชัน" data-testid="act-opts"><EmoText text="⚙️" size={16} /></button>
      <button type="button" onClick={() => setExit(true)} className="min-w-[44px] min-h-[40px] text-white bg-black/50 rounded px-2 text-[15px] font-bold" aria-label="ออก" data-testid="act-exit">✕</button>
    </div>)
  const sceneBox = (
    <div className="relative overflow-hidden shrink-0 bg-slate-800" style={mode === 'stack' ? { height: bandH } : { flex: '1 1 auto', minHeight: 0 }} data-testid="act-scene">
      {bg && <img src={`./sprites/${bg}.png`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none scene-drift" style={{ ...PX, filter: bgFilter }} />}
      <SceneLife id={id} />
      <div className="absolute inset-0">{scene}</div>
      <div className="scene-vignette" aria-hidden />
      {hud && <div className="absolute top-1 inset-x-1 flex flex-wrap gap-1 justify-start pointer-events-none" style={{ zIndex: 6 }} data-testid="act-hud">{hud}</div>}
    </div>)
  const tabBar = TABS.length > 1 && (
    <div className="flex gap-1 px-2 pt-2 shrink-0" role="tablist">
      {TABS.map(([k, label, ic]) => <button key={k} type="button" role="tab" aria-label={label} aria-selected={tab === k} onClick={() => openTab(k)} data-testid={`act-tab-${k}`}
        className={`px-tab flex-1 justify-center !text-[13px] min-h-[40px] ${tab === k ? 'on' : ''}`} title={k !== 'play' && timing ? 'กำลังจับจังหวะอยู่ หยุดก่อนจึงเปิดได้' : undefined}><EmoText text={ic} size={14} /><span className={mode === 'side' ? 'hidden' : ''}>{label}</span></button>)}
    </div>)
  const body = (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 py-2" data-testid="act-panel">
      {tab === 'play' ? panel : tab === 'upgrade' ? tabs.upgrade : tab === 'collection' ? tabs.collection : (
        <div className="space-y-3 text-[14px]">{PLAY_HOW[id] && <div className="px-inner p-2" data-testid="act-playhow"><b><EmoText text="🎮 ช่วงลงมือเล่น" size={16} /></b><ul className="list-disc pl-5 space-y-1 mt-1">{PLAY_HOW[id].map((x) => <li key={x}>{x}</li>)}</ul></div>}{tabs.howto}
          {shortcuts.length > 0 && <div className="px-inner p-2" data-testid="act-keys"><b className="text-[13px]">ปุ่มลัด (คอม)</b> · แตะ/คลิกปุ่มบนจอได้เหมือนกันทุกอย่าง
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 text-[13px]">{[...shortcuts, ['Esc', 'ยกเลิก / ออก']].map(([k, t]) => <span key={k}><kbd className="font-mono bg-white border border-slate-400 rounded px-1 text-[12px]">{k}</kbd> {t}</span>)}</div></div>}
        </div>)}
    </div>)
  const sticky = primary && tab === 'play' && <div className="shrink-0 px-2 pt-1.5 border-t-2 border-slate-900/15 bg-amber-50" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }} data-testid="act-primary">{primary}</div>
  const trayBox = tray && tab === 'play' && <div className="shrink-0 px-2 pt-2" data-testid="act-tray">{tray}</div>

  return createPortal(
    <div ref={root} tabIndex={-1} className="fixed inset-0 z-[55] flex justify-center outline-none select-none" style={{ background: '#0b1220' }} data-testid={`act-${id}`} data-layout={mode} data-board data-motion={pref.speed === 0 ? 'off' : 'on'}>
      <div className="w-full h-full flex flex-col" style={{ background: 'rgba(255,251,240,.98)' }}>
        {header}
        {mode === 'stack' ? (
          <div className="flex-1 min-h-0 flex flex-col">{sceneBox}{trayBox}{tabBar}{body}{sticky}</div>
        ) : (
          <div className="flex-1 min-h-0 grid" style={{ gridTemplateColumns: mode === 'split' ? 'minmax(0,64fr) minmax(320px,36fr)' : 'minmax(0,56fr) minmax(0,44fr)' }}>
            <div className="min-h-0 flex flex-col border-r-2 border-slate-900/20">{sceneBox}{mode === 'split' && trayBox}</div>
            <div className="min-h-0 flex flex-col act-panel">{mode === 'side' && trayBox}{tabBar}{body}{sticky}</div>
          </div>)}
      </div>
      {opts && (
        <div className="absolute right-2 top-12 z-[70] bg-amber-50 border-2 border-slate-900 rounded-lg p-2 w-[260px] shadow-2xl text-[14px]" data-testid="act-opts-box" role="dialog" aria-label="ตั้งค่าแอนิเมชัน">
          <b>ความเร็วแอนิเมชัน</b>
          <div className="grid grid-cols-3 gap-1 mt-1">{[[1, '1×'], [2, '2×'], [0, 'ทันที']].map(([s, l]) => <button key={s} type="button" className={`px-tab justify-center min-h-[40px] ${pref.speed === s ? 'on' : ''}`} onClick={() => setPref({ speed: s })} data-testid={`act-speed-${s}`}>{l}</button>)}</div>
          <label className="flex items-center gap-2 mt-2 min-h-[40px]"><input type="checkbox" checked={pref.reduced} onChange={(e) => setPref({ reduced: e.target.checked })} data-testid="act-reduced" /> ลดการเคลื่อนไหว</label>
          <div className="text-[12px] text-slate-600">ไม่เปลี่ยนเวลาจริงของเกม ช่วงจับจังหวะ หรือรางวัล</div>
          <SoundOpts />
        </div>)}
      {exit && (
        <div className="absolute inset-0 z-[80] bg-black/60 grid place-items-center p-3" role="dialog" aria-modal="true" aria-label="ออกจากเกม">
          <div className="bg-amber-50 border-[3px] border-slate-900 rounded-xl p-3 w-full max-w-[360px] space-y-2">
            <b className="text-[17px]">ออกจากเกม?</b>
            <div className="text-[14px] text-slate-700">สิ่งที่ยืนยันแล้วถูกบันทึกไว้ กลับมาเล่นต่อได้ทุกเมื่อ{timing ? ' จังหวะที่กำลังเล่นจะถูกหยุดไว้' : ''}</div>
            <div className="grid grid-cols-2 gap-2"><ActBtn onClick={() => setExit(false)} testid="act-exit-stay">เล่นต่อ</ActBtn><ActBtn primary onClick={() => { setExit(false); onPause?.('exit'); onClose?.() }} testid="act-exit-yes">ออก</ActBtn></div>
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
  const head = outcome === 'win' ? 'สำเร็จ!' : outcome === 'partial' ? 'ผ่านบางส่วน' : 'ยังไม่สำเร็จ'
  return (
    <div className="absolute inset-0 z-[75] bg-black/60 grid place-items-center p-3 duel-fade" role="dialog" aria-modal="true" aria-label={title || head} data-testid="act-result">
      <div className="relative w-full max-w-[440px]">{outcome === 'win' && <div className="result-rays" aria-hidden />}
      <div className="relative bg-amber-50 border-[3px] border-slate-900 rounded-xl w-full max-h-[92vh] overflow-y-auto duel-pop">
        <div ref={head0} className={`${tone} text-white px-3 py-2 rounded-t-lg flex items-center gap-2`}><b className="text-[19px] flex-1">{title || head}</b>{medal && <span className="text-[15px] font-black bg-black/25 rounded px-2 py-0.5" data-testid="act-medal">{{ gold: '🥇 ทอง', silver: '🥈 เงิน', bronze: '🥉 ทองแดง' }[medal] || medal}</span>}</div>
        <div className="p-3 space-y-2 text-[14px]">
          {why.length > 0 && <div className="space-y-0.5" data-testid="act-why">{why.map((w, i) => <div key={i}><EmoText text={w} size={14} /></div>)}</div>}
          {reward.length > 0 && <div className="px-inner p-2" data-testid="act-reward"><div className="flex items-center gap-1.5 flex-wrap"><Emo e="🎁" size={16} /><Chips items={reward.flatMap(lineChips)} size={15} testid="act-reward-chips" className="juice-stagger" /><Info label="รางวัลแบบเต็ม" testid="act-reward-info">{reward.map((r, i) => <span key={i} className="block">{typeof r === 'string' ? <EmoText text={r} size={13} /> : r.tip}</span>)}</Info></div></div>}
          {progress && <div className="px-inner p-2 text-[13px]" data-testid="act-progress"><div className="flex items-center gap-1.5 flex-wrap juice-stagger"><Chips size={15} className="juice-stagger" items={[{ e: '⭐', v: `+${progress.xp}`, tip: `ความชำนาญ +${progress.xp} EXP`, tone: 'gain' }, { e: '🏅', v: `+${progress.tk}`, tip: `ตราความชำนาญ +${progress.tk}`, tone: 'gain' }, (progress.over?.xp || progress.over?.tk) ? { e: '⚠️', v: `−${progress.over.xp}/${progress.over.tk}`, tip: `เกินเพดานสัปดาห์: EXP ${progress.over.xp} ตรา ${progress.over.tk} ไม่ได้รับ`, tone: 'warn' } : null]} />{progress.levelUp && <b className="text-emerald-700 inline-flex items-center gap-1"><Emo e="⬆" size={14} />Lv {progress.levelUp}</b>}</div></div>}
          {children}
          <div className="grid grid-cols-2 gap-2">{actions.map((a, i) => <ActBtn key={i} primary={a.primary} onClick={a.onClick} testid={a.testid}>{a.label}</ActBtn>)}{onClose && !actions.length && <ActBtn primary onClick={onClose} testid="act-result-close">ตกลง</ActBtn>}</div>
        </div>
      </div></div>
    </div>)
}

/** sound on/off and volume, shared by every board (the same switch as Settings → เสียงเอฟเฟกต์) */
export function SoundOpts() {
  const on = useStore((s) => s.ui.sfx), v = useStore((s) => s.ui.sfxVol ?? 0.8), setUi = useStore((s) => s.setUi)
  const mOn = useStore((s) => s.ui.music), mv = useStore((s) => s.ui.musicVol ?? 0.6)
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
