/**
 * Full-screen stage for every activity (owner 9 Dec 2026: each mini-game gets a big screen with its own scene, like
 * Crystal Duel). The scene art fills the screen, the game's cast stands on it, and the game's controls sit in one
 * readable panel: centred between the cast in landscape, under a scene band in portrait. How-to text is behind 📖.
 * Scene art: PixelLab stage_* where drawn (fishing, garden, siege), the existing map/work/battle backdrops elsewhere.
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Actor } from './GameScene'
import { HowToBody, hasHowTo } from './HowTo'
import { EmoText } from './px'

const PX = { imageRendering: 'pixelated' }
function useView() {
  const get = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [v, setV] = useState(get)
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); window.addEventListener('orientationchange', on); return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) } }, [])
  return v
}

/** actors: [[who, size, face]] — the first stands on the left (the player's side), the rest on the right */
export function GameStage({ id, title, bg, sky, dark, room, actors = [], status, onClose, children }) {
  const { w, h } = useView(), land = w > h * 1.05
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && (help ? setHelp(false) : onClose?.())
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [help, onClose])
  const band = land ? 0 : Math.round(h * 0.3)
  const unit = land ? Math.min(h * 0.26, 150) : Math.min(band * 0.55, 96)
  const [lead, ...rest] = actors
  const pw = land ? Math.min(room ? 860 : 560, Math.round(w * 0.5)) : w - 12
  const zoom = Math.max(1, Math.min(1.25, pw / 440)) // the games were laid out for ~400 px: grow them when there is room
  const panel = land
    ? { left: '50%', '--gx': '-50%', top: 58, bottom: 10, width: pw }
    : { left: 6, right: 6, top: band, bottom: 6, '--gx': '0px' }
  return createPortal(
    <div className="fixed inset-0 z-[55] overflow-hidden select-none keep-day" style={{ background: '#0f172a' }} data-testid={`stage-${id}`}>
      {/* the scene */}
      <div className="absolute inset-0 gs-zoom" style={land ? undefined : { bottom: 'auto', height: band + 40 }}>
        {sky && <img src={`./sprites/${sky}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" style={PX} />}
        {bg && <img src={`./sprites/${bg}.png`} alt="" className="absolute inset-0 w-full h-full object-cover object-bottom" style={{ ...PX, filter: dark ? 'brightness(.6) saturate(.85)' : undefined }} />}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 70%, rgba(0,0,0,.35) 100%)' }} />
      </div>
      {/* the cast */}
      {land ? <>
        {lead && <div className="absolute gs-walk-l flex items-end gap-1" style={{ left: '3%', bottom: '7%' }}><Actor who={lead[0]} size={unit * (lead[1] || 30) / 30} face={lead[2] || 'right'} /></div>}
        {rest.length > 0 && <div className="absolute gs-walk-r flex items-end gap-2" style={{ right: '3%', bottom: '7%' }}>{rest.map(([who, sz, face], i) => <Actor key={i} who={who} size={unit * (sz || 30) / 30} face={face || 'left'} />)}</div>}
      </> : (
        <div className="absolute inset-x-0 flex items-end justify-around px-4" style={{ top: 44, height: band - 50 }}>
          {lead && <div className="gs-walk-l"><Actor who={lead[0]} size={unit * (lead[1] || 30) / 30} face={lead[2] || 'right'} /></div>}
          {rest.map(([who, sz, face], i) => <div key={i} className="gs-walk-r"><Actor who={who} size={unit * (sz || 30) / 30} face={face || 'left'} /></div>)}
        </div>)}
      {/* header */}
      <div className="absolute top-0 inset-x-0 flex items-center gap-2 px-3 py-2" style={{ zIndex: 5 }}>
        <b className="text-[20px] text-white font-black truncate min-w-0" style={{ textShadow: '2px 2px 0 #000' }}>{title}</b>
        {status && land && <span className="text-[12px] font-bold bg-black/55 text-amber-200 rounded px-1.5 py-0.5 truncate max-w-[40%]"><EmoText text={status} size={12} /></span>}
        <span className="flex-1" />
        {hasHowTo(id) && <button type="button" onClick={() => setHelp(true)} className="shrink-0 whitespace-nowrap text-[14px] font-bold text-white bg-black/55 rounded px-2 py-1" data-testid="stage-help" aria-label="วิธีเล่น"><EmoText text={land ? '📖 How to Play' : '📖'} size={15} /></button>}
        <button type="button" onClick={onClose} className="shrink-0 whitespace-nowrap text-[14px] font-bold text-white bg-black/55 rounded px-2 py-1" data-testid="stage-close" aria-label="ออก">{land ? '✕ EXIT' : '✕'}</button>
      </div>
      {/* the game */}
      <div className="absolute gs-rise" style={{ ...panel, zIndex: 4 }}>
        <div className={`h-full overflow-y-auto overscroll-contain rounded-lg border-2 border-slate-900 p-2.5 shadow-2xl${room ? ` ${room}` : ''}`} style={room ? undefined : { background: 'rgba(255,251,240,.95)' }} data-testid="stage-panel"><div style={{ zoom }}>{children}</div></div>
      </div>
      {help && (
        <div className="absolute inset-0 bg-black/60 grid place-items-center p-3" style={{ zIndex: 20 }} onClick={() => setHelp(false)}>
          <div className="bg-amber-50 border-2 border-slate-900 rounded-lg p-3 max-w-[560px] w-full max-h-[86vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center mb-2"><b className="text-[17px] flex-1"><EmoText text={`📖 ${title}`} size={17} /></b><button type="button" className="text-[18px] px-1" onClick={() => setHelp(false)} data-testid="stage-help-close">✕</button></div>
            <HowToBody id={id} />
          </div>
        </div>)}
    </div>, document.body)
}
