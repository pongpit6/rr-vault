/** The panel under the water while he fishes (FishShow.js draws the scene): one large pad for the thumb, the pull of the line, and what he has caught. Used on his land and in the walked lands. */
import { useEffect, useRef, useState } from 'react'
import { FishShow } from './FishShow'
import * as HF from '../../lib/herbFish'
import * as WT from '../../lib/land/water'
import { benchOf } from '../../lib/bench'
import { progOf } from '../../lib/activities/progress'
import { todayBkk } from '../../lib/bkkDate'
import { FishPic } from '../aqua/Pic'
import { sfx } from '../../lib/sfx'
import { X } from '../px'
import { TILE } from './bits'
import { near } from '../../lib/walk/grid'
import './land.css'
const SAY = { look: ['แตะน้ำตรงหน้าเงาปลา', 'ลงใกล้หัวมันแต่อย่าให้โดน'], fly: ['เหวี่ยงแล้ว', ''], float: ['รอปลาเห็นเหยื่อ', 'ยังไม่ต้องกด'], swim: ['มันมาแล้ว', 'ยังไม่ต้องกด'], wait: ['รอทุ่นจมก่อน', 'กระตุกเบา ๆ ยังไม่นับ'], dive: ['กดเลย!', 'ทุ่นจมแล้ว'], rest: ['กดค้างเพื่อดึง', 'ปลาเหนื่อย ดึงเข้ามา'], soon: ['เตรียมปล่อย', 'มันกำลังจะวิ่ง'], run: ['ปล่อย!', 'ปลากำลังวิ่ง'] }
export const kg = (g) => (g >= 1000 ? `${(g / 1000).toFixed(g >= 1e4 ? 0 : 1)} กก.` : `${g} กรัม`)
export default function Fishing({ rpg, stage, spot, place, away = false, onClose, onBook }) {
  const gone = useRef(away); gone.current = away // a book or a sheet lies over it: the keys are for that one
  const R = useRef(rpg); R.current = rpg
  const [say, setSay] = useState('look'), [res, setRes] = useState(null), [gain, setGain] = useState(null), show = useRef(null), bar = useRef(null), fish = useRef(null), foot = useRef(null), n = useRef(null), mode = useRef('look')
  const pd = rpg.farm.pond || {}, lured = pd.lure === todayBkk(), baits = benchOf(rpg.farm).it.bait || 0
  const look = () => { const p = { dex: {}, pity: {}, ...(R.current.farm.pond || {}) }, day = todayBkk(), was = p.day?.d === day ? p.day.n : 0; n.current = n.current == null ? was : Math.max(was, n.current + 1); return { key: `${day}:${n.current}:${place}`, list: WT.shadows(p, day, n.current, place, p.lure === day) } }
  useEffect(() => {
    const s = stage, f = new FishShow(spot, { look, say: (m) => { mode.current = m; setSay(m === 'reel' ? 'rest' : m) }, end: (r) => { const g = R.current.landFish(r); setGain(g); setRes(r); if (g?.isNew) setTimeout(() => sfx('perfect'), 350) } }, progOf(R.current.farm.act || {}, 'fish').tracks || {}); show.current = f; s.let(); s.rod = f
    // the others stand on the land behind him, out of the line
    s.me.d = f.d; s.trail = s.trail.map((_, i) => { const k = Math.max(0, Math.round((i - 9) / 9)), x = spot.x - f.d * (30 + k * 24); return near(s.m, x, spot.y + [-9, 9, -2, 12][k % 4], s.shut, 40) || [spot.x, spot.y] })
    let raf; const tick = () => { raf = requestAnimationFrame(tick); const S = f.S; if (S && bar.current) { bar.current.style.transform = `scaleX(${S.T})`; bar.current.dataset.hot = S.T > 0.86 ? 2 : S.T > 0.62 ? 1 : 0; fish.current.style.left = `${Math.max(2, Math.min(94, 94 - (S.d / 100) * 88))}%` } }; tick()
    const key = (on) => (e) => { if (gone.current) { if (!on) f.up(); return } if (['Space', 'Enter'].includes(e.code) && e.target?.closest?.('button') && !e.target.closest('[data-testid="fish-pad"]')) return; if (!['Space', 'KeyE', 'Enter'].includes(e.code)) { if (on && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!f.S) onClose() } else if (on && f.mode === 'look' && /^Arrow(Left|Right)$/.test(e.code)) f.pickN = ((f.pickN || 0) + 1) % 3; return } e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (!on) f.up(); else if (f.mode === 'done' || f.mode === 'gone') again.current?.(); else f.down() }, dn = key(true), up = key(false); addEventListener('keydown', dn, true); addEventListener('keyup', up, true); const off = () => f.up(); addEventListener('blur', off); addEventListener('pointerup', off); addEventListener('pointercancel', off)
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', dn, true); removeEventListener('keyup', up, true); removeEventListener('blur', off); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); if (s.rod === f) s.rod = null; s.low = 0; s.trail = s.trail.map(() => [s.me.x, s.me.y]) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = foot.current; if (!el) return; const f = () => stage.panel(el.getBoundingClientRect().height + 10); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [res]) // eslint-disable-line react-hooks/exhaustive-deps
  const again = useRef(null); again.current = () => { sfx('tap'); setRes(null); setGain(null); show.current?.fresh() }
  const T = SAY[say] || SAY.look, reel = ['rest', 'soon', 'run'].includes(say), SP = res && HF.FISH_SP[res.sp], press = { onPointerDown: (e) => { e.preventDefault(); e.stopPropagation(); show.current?.down() } }
  return <section className="wk-panel ld-fish" ref={foot} data-testid="fishing" data-say={res ? 'done' : say}>
    {!res && <>
      <div className="ld-pull" data-on={reel ? 1 : undefined} aria-hidden="true"><span><i ref={bar} /></span><b ref={fish}><img src="./sprites/ld_fish.png" alt="" /></b><small>แรงดึง</small><small>ฝั่ง</small></div>
      <button type="button" className="ld-pad" data-k={say} {...press} data-testid="fish-pad"><b>{say === 'look' ? 'เหวี่ยงเบ็ด' : T[0]}</b><small>{say === 'look' ? 'หรือแตะน้ำตรงหน้าเงาที่อยากได้' : T[1]}</small></button>
      <nav data-off={reel ? 1 : undefined}>{say === 'look' && baits > 0 && <button type="button" disabled={lured} onClick={() => { if (R.current.landLure()) { sfx('magic'); n.current -= 1; setTimeout(() => show.current?.fresh(), 60) } }} data-testid="fish-lure">{lured ? 'เหยื่อวิเศษอยู่ในน้ำแล้ว' : `เหยื่อวิเศษ ${baits}`}</button>}{say === 'look' && <button type="button" onClick={onBook} data-testid="fish-bookbtn">สมุดปลา</button>}<button type="button" onClick={onClose} data-testid="fish-leave"><X size={14} />เลิกตก</button></nav></>}
    {res && res.caught && SP && <div className="ld-catch" data-new={gain?.isNew ? 1 : undefined} data-testid="fish-card"><FishPic sp={res.sp} size={104} /><div><h3>{SP.name}</h3><p><em style={{ color: HF.RARITY_COLOR[SP.rarity] }}>{HF.RARITY_TH[SP.rarity]}</em> {kg(res.g)}{gain?.record && !gain.isNew ? ' สถิติใหม่' : ''}</p>{gain?.isNew && <strong>ชนิดใหม่ในสมุด</strong>}{res.grade === 'perfect' && <strong className="p">PERFECT</strong>}<small>{gain?.kept ? 'อยู่ในกล่องปลาแล้ว' : `แล่เป็นปลาสด ${gain?.meat || 0} ชิ้น`}{gain?.xp ? ` · EXP ตกปลา +${gain.xp}` : ''}</small></div></div>}
    {res && !res.caught && <div className="ld-catch lost" data-testid="fish-lost"><i style={TILE('land_tools', 4, 3, 7, 56)} /><div><h3>{res.why === 'snap' ? 'สายขาด' : res.why === 'off' ? 'ปลาหนีไปไกล' : 'ปลาไปหมดแล้ว'}</h3><small>{res.why === 'snap' ? 'ตอนมันวิ่งให้ปล่อย สายจะหย่อนเอง' : res.why === 'off' ? 'ตอนมันเหนื่อยให้กดค้าง' : 'รอทุ่นจมทั้งลูกแล้วค่อยกด'}</small></div></div>}
    {res && <div className="ld-after"><button type="button" className="wk-go" onClick={() => again.current()} data-testid="fish-again">ตกต่อ</button>{res.caught && gain && !gain.isNew && <button type="button" className="wk-go alt" onClick={() => { if (gain.kept) { if (R.current.landFillet([gain.uid])) setGain({ ...gain, kept: false, meat: WT.MEAT[SP.rarity] }) } else { const u = R.current.landKeep(res); if (u) { sfx('bag_in'); setGain({ ...gain, kept: true, uid: u }) } } }} data-testid="fish-keep">{gain.kept ? 'แล่เป็นปลาสด' : 'เก็บใส่กล่อง'}</button>}<button type="button" className="wk-go alt" onClick={onClose} data-testid="fish-leave">พอแล้ว</button></div>}
  </section>
}
