/** ธาตุในตัวคุณ: the five elements as a circle (each feeds the next). Size = how much of it the birth chart holds; a green ring helps you, an orange one is to be used with care. */
import { useState } from 'react'
import { motionOn } from '../../lib/juice'
import { PxIcon } from '../px'
import { EL, EL_ICON, EL_COLOR } from '../../lib/fortune/bazi'
import { EL_ADVICE } from '../../lib/fortune/baziText'

export default function ElementWheel({ N }) {
  const first = N.fav[0] ?? N.dmEl, [sel, setSel] = useState(first), S = 300, C = S / 2, R = 100, max = Math.max(...N.count, 1), flow = motionOn().full
  const at = (e, r = R) => { const a = (e / 5) * 2 * Math.PI; return [C + Math.sin(a) * r, C - Math.cos(a) * r] }
  const role = (e) => (N.fav.includes(e) ? ['ช่วยคุณ', '#4ade80', '▲'] : N.unfav.includes(e) ? ['ใช้พอดี', '#fb923c', '!'] : ['กลาง ๆ', '#a596bd', '●'])
  const most = N.count.indexOf(Math.max(...N.count)), none = N.count.map((v, e) => (v ? null : e)).filter((e) => e != null), [word, color] = role(sel)
  return <div className="ftn-el" data-testid="element-wheel">
    <svg viewBox={`0 0 ${S} ${S}`} role="group" aria-label="วงล้อธาตุห้า">
      <defs><marker id="elArrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0,0L7,3.5L0,7Z" fill="#8f82a6" /></marker></defs>
      {[0, 1, 2, 3, 4].map((e) => { const a = (e / 5) * 2 * Math.PI + 0.42, b = ((e + 1) / 5) * 2 * Math.PI - 0.42, d = `M${C + Math.sin(a) * R},${C - Math.cos(a) * R}A${R},${R} 0 0 1 ${C + Math.sin(b) * R},${C - Math.cos(b) * R}`
        // sparks of an element run on into the one it feeds: more of it in the chart, more sparks
        return <g key={e}><path d={d} fill="none" stroke="#8f82a6" strokeWidth="2.5" markerEnd="url(#elArrow)" />{flow && Array.from({ length: Math.min(4, N.count[e]) }, (_, i) => <circle key={i} r={4.2 - i * 0.5} fill={EL_COLOR[e]} stroke="#fff" strokeOpacity=".7" strokeWidth="1" data-flow={e}><animateMotion dur="2.8s" begin={`${(-2.8 * i) / Math.min(4, N.count[e]) - e * 0.4}s`} repeatCount="indefinite" path={d} /></circle>)}</g> })}
      {[0, 1, 2, 3, 4].map((e) => { const [x, y] = at(e), r = 24 + (N.count[e] / max) * 16, q = role(e); return <g key={e} onClick={() => setSel(e)} role="button" tabIndex="0" onKeyDown={(k) => k.key === 'Enter' && setSel(e)} aria-label={`ธาตุ${EL[e]} ${q[0]}`} style={{ cursor: 'pointer' }} data-testid={`el-${e}`}>
        <circle className={flow ? 'el-node' : ''} style={{ '--d': `${e * -0.7}s`, transformOrigin: `${x}px ${y}px` }} cx={x} cy={y} r={r} fill={EL_COLOR[e]} fillOpacity={N.count[e] ? 0.92 : 0.25} stroke={q[1]} strokeWidth={e === sel ? 6 : 3.5} strokeDasharray={N.count[e] ? undefined : '5 4'} />
        <foreignObject x={x - 15} y={y - 15} width="30" height="30" style={{ pointerEvents: 'none' }}><PxIcon name={EL_ICON[e]} size={30} /></foreignObject>
        <g transform={`translate(${x + r * 0.72},${y - r * 0.72})`}><circle r="10" fill={q[1]} stroke="#18111f" strokeWidth="2" /><text textAnchor="middle" y="4.5" fontSize="12" fontWeight="900" fill="#18111f">{q[2]}</text></g></g> })}
      <text x={C} y={C - 14} textAnchor="middle" fontSize="13" fill="#c4b5d9">คุณคือธาตุ</text><text x={C} y={C + 14} textAnchor="middle" fontSize="28" fontWeight="900" fill="#fff">{EL[N.dmEl]}</text><text x={C} y={C + 34} textAnchor="middle" fontSize="12" fill="#c4b5d9">{N.strength === 'strong' ? 'กำลังแข็ง' : N.strength === 'weak' ? 'กำลังอ่อน' : 'ค่อนข้างกลาง'}</text>
    </svg>
    <div className="say">
      <p>ในผังมี<b>{EL[most]}</b>มากสุด{none.length ? <> และไม่มี<b>{none.map((e) => EL[e]).join(' ')}</b></> : ' และครบทั้งห้าธาตุ'}</p>
      <div className="tip" style={{ '--c': color }} data-testid="element-tip"><div className="flex items-center gap-2"><PxIcon name={EL_ICON[sel]} size={32} /><b>ธาตุ{EL[sel]}</b><span style={{ color }}>{word}</span></div>
        {N.fav.includes(sel) ? <ul><li><small>สี</small>{EL_ADVICE[sel].color}</li><li><small>ทิศ</small>{EL_ADVICE[sel].dir}</li><li><small>งาน</small>{EL_ADVICE[sel].work}</li><li><small>ลองทำ</small>{EL_ADVICE[sel].act}</li></ul> : <p>{N.unfav.includes(sel) ? 'มีมากไปจะเพิ่มแรงกดให้ผัง ใช้แต่พอดี' : 'ไม่ได้ช่วยหรือถ่วงเป็นพิเศษ'}</p>}</div>
      <p className="ftn-src">วงใหญ่ = มีมากในผัง · ลูกศร = ธาตุหนึ่งหนุนธาตุถัดไป</p>
    </div>
  </div>
}
