/**
 * Game boards for the mini-games (owner 9 Dec 2026: "ทุกมินิเกมมีบอร์ด กลไก และแอนิเมชันของตัวเอง เหมือน Crystal Duel").
 * Every board is a fixed 960×540 play field scaled to the screen. On a portrait phone it turns sideways, like the
 * Crystal Duel table, so the layout and the animations are the same everywhere. Menus open as in-board modals (not
 * page sheets) so they turn with the board. Positions inside a board are in board pixels.
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { HowToBody, hasHowTo } from './HowTo'
import { EmoText } from './px'

export const BW = 960, BH = 540
const PX = { imageRendering: 'pixelated' }

function useFit() {
  const get = () => { const w = window.innerWidth, h = window.innerHeight, rot = h > w * 1.05; return { rot, k: rot ? Math.min(w / BH, h / BW) : Math.min(w / BW, h / BH) } }
  const [v, setV] = useState(get)
  useEffect(() => { const on = () => setV(get()); window.addEventListener('resize', on); window.addEventListener('orientationchange', on); return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on) } }, [])
  return v
}

/** the board: background art, a header (title, status, 📖, ✕) and the game's own pieces as children */
export function GameBoard({ id, title, bg, bgFilter, sky, dark, status, onClose, children, modal }) {
  const { rot, k } = useFit()
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && (help ? setHelp(false) : !modal && onClose?.())
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [help, onClose, modal])
  return createPortal(
    <div className="fixed inset-0 z-[55] grid place-items-center overflow-hidden select-none keep-day" style={{ background: '#0b1220' }} data-testid={`stage-${id}`}>
      <div style={{ width: (rot ? BH : BW) * k, height: (rot ? BW : BH) * k, position: 'relative' }}>
        <div className="absolute overflow-hidden" data-testid="board" style={{ width: BW, height: BH, left: 0, top: 0, transformOrigin: '0 0', transform: rot ? `translate(${BH * k}px,0) rotate(90deg) scale(${k})` : `scale(${k})` }}>
          <div className="absolute inset-0 gs-zoom">
            {sky && <img src={`./sprites/${sky}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" style={PX} />}
            {bg && <img src={`./sprites/${bg}.png`} alt="" className="absolute inset-0 w-full h-full object-cover object-bottom" style={{ ...PX, filter: dark ? 'brightness(.6) saturate(.85)' : bgFilter && bgFilter !== 'none' ? bgFilter : undefined, transition: 'filter .6s' }} />}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 16%)' }} />
          </div>
          <div className="absolute top-0 inset-x-0 flex items-center gap-2 px-3 py-2" style={{ zIndex: 30 }}>
            <b className="text-[22px] text-white font-black truncate" style={{ textShadow: '2px 2px 0 #000' }}>{title}</b>
            {status && <span className="text-[14px] font-bold bg-black/60 text-amber-200 rounded px-2 py-0.5 truncate max-w-[45%]" data-testid="board-status"><EmoText text={status} size={14} /></span>}
            <span className="flex-1" />
            {hasHowTo(id) && <button type="button" onClick={() => setHelp(true)} className="text-[15px] font-bold text-white bg-black/60 rounded px-2 py-1" data-testid="stage-help"><EmoText text="📖 วิธีเล่น" size={15} /></button>}
            <button type="button" onClick={onClose} className="text-[15px] font-bold text-white bg-black/60 rounded px-2 py-1" data-testid="stage-close">✕ ออก</button>
          </div>
          {children}
          {modal}
          {help && <BoardModal title={`📖 ${title}`} onClose={() => setHelp(false)} testid="stage-help-box" closeId="stage-help-close"><div className="text-[15px]"><HowToBody id={id} /></div></BoardModal>}
        </div>
      </div>
    </div>, document.body)
}

/** a modal inside the board (turns with it). wide = most of the board */
export function BoardModal({ title, onClose, children, w = 620, testid, closeId = 'modal-close', footer }) {
  return (
    <div className="absolute inset-0 bg-black/60 grid place-items-center duel-fade" style={{ zIndex: 40 }} onClick={onClose} data-testid={testid}>
      <div className="bg-amber-50 border-[3px] border-slate-900 rounded-xl shadow-2xl flex flex-col duel-pop" style={{ width: w, maxHeight: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-3 pt-2 pb-1 border-b-2 border-amber-900/20">
          <b className="text-[19px] flex-1 truncate"><EmoText text={title} size={19} /></b>
          <button type="button" className="text-[22px] leading-none px-1" onClick={onClose} data-testid={closeId} aria-label="ปิด">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-3">{children}</div>
        {footer && <div className="px-3 pb-3">{footer}</div>}
      </div>
    </div>)
}

/** a big tappable board button */
export function BBtn({ children, onClick, on, disabled, className = '', style, testid, size = 16 }) {
  // px-btn sets its own position, so a placed button sits in an absolute wrapper
  if (/(^|\s)absolute(\s|$)/.test(className)) return <div className="absolute" style={style}><BBtn onClick={onClick} on={on} disabled={disabled} className={className.replace(/(^|\s)absolute(\s|$)/, ' ')} testid={testid} size={size}>{children}</BBtn></div>
  return <button type="button" disabled={disabled} onClick={onClick} data-testid={testid} style={style}
    className={`px-btn ${on ? 'ready' : ''} justify-center font-bold ${className}`}><span style={{ fontSize: size }}>{typeof children === 'string' ? <EmoText text={children} size={size} /> : children}</span></button>
}

/** a dark readable chip on the art */
export const Chip = ({ children, className = '', style, testid }) => <span data-testid={testid} className={`inline-flex items-center gap-1 bg-black/65 text-white font-bold rounded px-2 py-0.5 text-[14px] ${className}`} style={style}>{typeof children === 'string' ? <EmoText text={children} size={14} /> : children}</span>

/** a parchment box on the board */
export const Parch = ({ children, className = '', style, testid }) => <div data-testid={testid} className={`absolute bg-amber-50/95 border-[3px] border-slate-900 rounded-lg shadow-xl ${className}`} style={style}>{children}</div>

/**
 * A two-page book: the left page is a grid of entries in sections, the right page the open entry, both big.
 * sections: [{ name, items: [{ id, seen, label, icon }] }]
 */
export function BigBook({ title, sections, render, onClose, testid, first }) {
  const [sec, setSec] = useState(0)
  const [open, setOpen] = useState(first ?? null)
  const S = sections[sec]
  return (
    <div className="absolute inset-0 bg-black/70 grid place-items-center duel-fade" style={{ zIndex: 40 }} onClick={onClose} data-testid={testid}>
      <div className="relative flex duel-pop" style={{ width: 920, height: 490 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex-1 bg-amber-50 border-[3px] border-slate-900 rounded-l-xl p-3 flex flex-col" style={{ boxShadow: 'inset -14px 0 18px -12px rgba(120,53,15,.45)' }}>
          <div className="flex items-center gap-2 mb-2"><b className="text-[20px] flex-1"><EmoText text={title} size={20} /></b></div>
          <div className="flex gap-1 mb-2 overflow-x-auto pb-1">{sections.map((s, i) => <button key={i} type="button" onClick={() => setSec(i)} className={`px-btn !py-0.5 text-[13px] shrink-0 ${i === sec ? 'ready' : ''}`} data-testid={`book-sec-${i}`}>{s.name}</button>)}</div>
          <div className="grid grid-cols-5 gap-1.5 overflow-y-auto">{S.items.map((x) => (
            <button key={x.id} type="button" onClick={() => setOpen(x.id)} className={`rounded-lg border-2 p-1 flex flex-col items-center gap-0.5 ${open === x.id ? 'border-amber-500 bg-amber-200' : 'border-slate-900/30 bg-white'}`} style={{ height: 112 }} data-testid={`book-${x.id}`}>
              <span className="grid place-items-center" style={{ height: 66 }}>{x.icon}</span>
              <span className="text-[13px] font-bold leading-tight text-center line-clamp-2">{x.seen ? x.label : '???'}</span>
            </button>))}</div>
        </div>
        <div className="flex-1 bg-amber-50 border-[3px] border-l-0 border-slate-900 rounded-r-xl p-4 overflow-y-auto" style={{ boxShadow: 'inset 14px 0 18px -12px rgba(120,53,15,.45)' }} data-testid={`${testid}-page`}>
          {open ? render(open) : <div className="h-full grid place-items-center text-[16px] text-slate-500 text-center">แตะรายการทางซ้าย<br />เพื่อเปิดหน้านั้น</div>}
        </div>
        <button type="button" className="absolute -top-3 -right-3 bg-rose-500 text-white border-2 border-slate-900 rounded-full w-10 h-10 text-[20px] font-black" onClick={onClose} data-testid="book-close" aria-label="ปิด">✕</button>
      </div>
    </div>)
}
