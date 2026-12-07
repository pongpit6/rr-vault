/**
 * Small pixel "stage" toolkit for the activities (owner 7 Dec 2026: "เห็นแต่ข้อความ" → show each game happening).
 * Only existing PixelLab art: map/battle/town/work backdrops, monster idle strips, party/shadow sheets, NPC/pet stills,
 * fx sheets and props. New art (chest, fort wall, arena crest, trail icons) waits for PixelLab: see claude/backlog.md.
 */
import { SHEETS } from '../lib/spriteSheets'
import { heroSheet, petSprite } from '../lib/heroStage'
import { mirrorMon } from '../lib/farmData'

const PX = { imageRendering: 'pixelated' }

/** one animated or still sprite. who: 'mon:<id>' | 'hero' | 'mage' | 'healer' | 'ranger' | 'sh_x' | 'npc_x' | 'pet_x' | any still name */
export function Actor({ who, size = 48, act = 'idle', face = 'right', dim = false, className = '', style = {}, speed = 0.9 }) {
  let src, frames = 1, w = 1, h = 1
  if (who.startsWith('mon:')) {
    const id = who.slice(4), anim = SHEETS[`mon_${id}_anim`]
    src = `./sprites/mon_${id}${anim ? '_anim' : ''}.png`; frames = anim ? anim.n : 1; w = h = 64
    // monster art faces left unless mirrorMon says it must flip to face the party
    const facesLeft = !mirrorMon(id)
    face = face === 'left' ? (facesLeft ? 'native' : 'flip') : facesLeft ? 'flip' : 'native'
  } else {
    const base = who === 'hero' ? 'hero' : who
    const nm = heroSheet(`${base}_${act}`), sp = SHEETS[nm] || SHEETS[heroSheet(`${base}_idle`)]
    if (sp) { src = `./sprites/${SHEETS[nm] ? nm : heroSheet(`${base}_idle`)}.png`; frames = sp.n; w = sp.w; h = sp.h }
    else { src = `./sprites/${petSprite(who)}.png` }
    face = face === 'left' ? 'flip' : 'native'
  }
  const k = size / h, anim = frames > 1
  return (
    <div className={`shrink-0 ${className}`} style={{
      width: w * k, height: size, ...PX, backgroundImage: `url(${src})`, backgroundRepeat: 'no-repeat',
      backgroundSize: anim ? `${w * frames * k}px ${size}px` : 'contain', backgroundPosition: anim ? '0 0' : 'center bottom',
      transform: face === 'flip' ? 'scaleX(-1)' : undefined, filter: dim ? 'grayscale(1) brightness(.6) opacity(.5)' : undefined,
      ...(anim ? { '--sx': `-${w * frames * k}px`, animation: `sheetRun ${speed}s steps(${frames}) infinite` } : {}), ...style,
    }} />
  )
}

/** a one-shot effect over something (fx sheet plays once, still fx pops) */
export function Fx({ name, size = 40, style = {} }) {
  const sp = SHEETS[name]
  if (!sp) return <img src={`./sprites/${name}.png`} alt="" className="absolute pointer-events-none fx-pop" style={{ width: size, height: size, ...PX, ...style }} />
  const k = size / sp.h
  return <div className="absolute pointer-events-none" style={{ width: sp.w * k, height: size, ...PX, backgroundImage: `url(./sprites/${name}.png)`, backgroundSize: `${sp.w * sp.n * k}px ${size}px`, '--sx': `-${sp.w * sp.n * k}px`, animation: `sheetRun .6s steps(${sp.n}) 1 forwards`, ...style }} />
}

/** a pixel backdrop box; children are absolutely placed on it */
export function Stage({ bg, sky, h = 200, children, className = '', testid, dark = false }) {
  return (
    <div className={`relative overflow-hidden border-2 border-slate-800 ${className}`} data-testid={testid} style={{ height: h, background: '#1e293b' }}>
      {sky && <img src={`./sprites/${sky}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" style={PX} />}
      {bg && <img src={`./sprites/${bg}.png`} alt="" className="absolute inset-0 w-full h-full object-cover object-bottom" style={{ ...PX, filter: dark ? 'brightness(.55) saturate(.8)' : undefined }} />}
      {children}
    </div>
  )
}

/** pixel HP bar with a label */
export function Hp({ v, max, color = '#e11d48', w = 80, label }) {
  const p = Math.max(0, Math.min(1, v / max))
  return (
    <div className="inline-flex items-center gap-1" style={{ width: w }}>
      <div className="flex-1 h-2 bg-slate-900/70 border border-slate-900"><div style={{ width: `${p * 100}%`, height: '100%', background: color, transition: 'width .4s steps(8)' }} /></div>
      {label != null && <span className="text-[9px] font-bold text-white" style={{ textShadow: '1px 1px 0 #000' }}>{label}</span>}
    </div>
  )
}

/** floating damage / text number (re-mount with a new key to replay) */
export const Float = ({ text, color = '#fff', style }) => <div className="px-float text-[13px]" style={{ color, ...style }}>{text}</div>

/** text with a dark outline for use on backdrops */
export const Ink = ({ children, className = '' }) => <span className={`font-bold text-white ${className}`} style={{ textShadow: '1px 0 #0f172a, -1px 0 #0f172a, 0 1px #0f172a, 0 -1px #0f172a' }}>{children}</span>
