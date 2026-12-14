/**
 * Mastery + upgrade screens shared by the ten activities (spec §3, §14, §18.14).
 * Track list → rank card with current → next, the real value change, cost and requirement, a before/after preview
 * drawn by the game (preview(track, rank)), confirm, then a one-time shine. Disabled cards say exactly what is missing.
 * An upgrade during an active run applies from the next run ("มีผลรอบถัดไป").
 */
import { useState } from 'react'
import { EmoText } from '../px'
import { ACT_BY_ID } from '../../lib/activities/core'
import { PAY, TRACKS, MAX_RANK, RANK_COST, RANK_REQ, levelOf, needXP, MAX_LV, rankOf, canUpgrade, visualTier, VISUAL_TH, MILESTONES } from '../../lib/activities/progress'
import { ActBtn } from './ActivityShell'

const TIER_C = { basic: 'border-slate-400 bg-white', reinforced: 'border-sky-500 bg-sky-50', advanced: 'border-violet-500 bg-violet-50', master: 'border-amber-500 bg-amber-100' }
const Pips = ({ r }) => <span className="inline-flex gap-0.5" aria-label={`ขั้น ${r} จาก ${MAX_RANK}`}>{Array.from({ length: MAX_RANK }, (_, i) => <i key={i} className={`inline-block w-2.5 h-2.5 border border-slate-900 ${i < r ? 'bg-amber-400' : 'bg-white'}`} />)}</span>

/** Lv, XP bar, tokens and this week's caps */
export function MasteryPanel({ game, prog, week, compact }) {
  const G = ACT_BY_ID[game], P = PAY[game], lv = levelOf(prog.xp), a = needXP(lv), b = lv >= MAX_LV ? a : needXP(lv + 1)
  const wk = week || { xp: 0, tk: 0 }
  return (
    <div className="px-inner p-2 space-y-1" data-testid="mastery-panel">
      <div className="flex items-center gap-2"><b className="text-[15px]">ความชำนาญ Lv{lv}</b><span className="text-[13px] text-slate-600 num">{prog.xp.toLocaleString()} EXP</span><span className="flex-1" /><span className="text-[13px] font-bold" title={G.token} data-testid="mastery-tokens">🔶 {G.token} {prog.tokens}</span></div>
      <div className="h-2.5 bg-slate-200 border border-slate-900/30"><div className="h-full bg-emerald-500" style={{ width: `${lv >= MAX_LV ? 100 : Math.round(((prog.xp - a) / (b - a)) * 100)}%` }} /></div>
      {!compact && <div className="text-[12px] text-slate-600">สัปดาห์นี้ EXP {wk.xp}/{P.capXp} · ตรา {wk.tk}/{P.capTk} · ได้ต่อ{P.unit === 'cast' ? 'เบ็ด' : 'รอบ'}ที่สำเร็จ {P.xp} EXP / {P.tk} ตรา (แพ้หลังเล่นจริงได้ครึ่ง, ฝึกซ้อมไม่ได้)</div>}
      {!compact && <div className="flex flex-wrap gap-1">{MILESTONES.map((m) => <span key={m.lv} className={`text-[12px] px-1.5 rounded border ${lv >= m.lv ? 'bg-amber-200 border-amber-700' : 'bg-white border-slate-300 text-slate-500'}`}>Lv{m.lv} {m.th}</span>)}</div>}
    </div>)
}

/** track cards; onUpgrade(track) commits and returns { ok, why } */
export function UpgradeTree({ game, prog, week, onUpgrade, preview, activeRun }) {
  const [sel, setSel] = useState(null), [shine, setShine] = useState(null), [err, setErr] = useState(null)
  const T = TRACKS[game] || []
  const cur = sel && T.find((x) => x.id === sel)
  const r = cur ? rankOf(prog, cur.id) : 0, c = cur ? canUpgrade(prog, game, cur.id) : null
  return (
    <div className="space-y-2" data-testid="upgrade-tree">
      <MasteryPanel game={game} prog={prog} week={week} />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
        {T.map((x) => { const rk = rankOf(prog, x.id), tier = visualTier(rk), ok = canUpgrade(prog, game, x.id).ok
          return <button key={x.id} type="button" onClick={() => { setSel(x.id); setErr(null) }} data-testid={`track-${x.id}`} data-rank={rk}
            className={`text-left rounded-lg border-2 p-1.5 min-h-[64px] ${TIER_C[tier]} ${sel === x.id ? 'ring-2 ring-amber-500' : ''} ${shine === x.id ? 'tier-shine' : ''}`}>
            <div className="flex items-center gap-1"><b className="text-[14px] flex-1 truncate">{x.th}</b>{ok && <span className="text-[11px] font-black bg-emerald-600 text-white rounded px-1" aria-label="อัปได้">อัปได้</span>}</div>
            <Pips r={rk} /><div className="text-[12px] text-slate-700 leading-tight mt-0.5 line-clamp-2">{x.what(rk)}</div>
          </button> })}
      </div>
      {cur && (
        <div className="px-inner p-2 space-y-1.5" data-testid="upgrade-card">
          <div className="flex items-center gap-2"><b className="text-[15px] flex-1">{cur.th}</b><Pips r={r} /><span className="text-[12px] text-slate-600">{VISUAL_TH[visualTier(r)]}</span></div>
          {r >= MAX_RANK ? <div className="text-[14px] text-amber-800 font-bold">สูงสุดแล้ว · {cur.what(r)}</div> : <>
            <div className="grid grid-cols-2 gap-1.5 text-[13px]">
              <div className="rounded border border-slate-300 bg-white p-1.5" data-testid="upgrade-now"><div className="text-[11px] text-slate-500">ตอนนี้ (ขั้น {r})</div>{preview && <div className="my-1">{preview(cur.id, r)}</div>}{cur.what(r)}</div>
              <div className="rounded border-2 border-emerald-600 bg-emerald-50 p-1.5" data-testid="upgrade-next"><div className="text-[11px] text-emerald-800">หลังอัป (ขั้น {r + 1})</div>{preview && <div className="my-1">{preview(cur.id, r + 1)}</div>}{cur.what(r + 1)}</div>
            </div>
            <div className="text-[13px]">ใช้ 🔶 {RANK_COST[r]} · ต้องความชำนาญ Lv{RANK_REQ[r]} · ไม่ใช้ FIAT หรือวัสดุ</div>
            {activeRun && <div className="text-[12px] text-amber-800">มีรอบที่กำลังเล่นอยู่: อัปตอนนี้มีผลรอบถัดไป</div>}
            {err && <div className="text-[13px] text-rose-700">{err}</div>}
            <ActBtn primary disabled={!c.ok} why={c.ok ? null : c.why} testid="upgrade-confirm" onClick={() => { const res = onUpgrade?.(cur.id); if (res?.ok) { setShine(cur.id); setTimeout(() => setShine(null), 700) } else setErr(res?.why || 'อัปเกรดไม่สำเร็จ') }}>{`ยืนยันอัปเกรด → ขั้น ${r + 1}`}</ActBtn>
          </>}
        </div>)}
      {!cur && <div className="text-[13px] text-slate-600"><EmoText text="แตะการ์ดเพื่อดูผลก่อน/หลังและยืนยัน" size={13} /></div>}
    </div>)
}
