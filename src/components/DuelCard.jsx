// Crystal Duel card face + art, shared by the match board (DuelBoard.jsx) and the menus (DuelUI.jsx).
// Cards use the existing card frames (cardf_*) and the catalogue art; 60 cards still use placeholder art (PixelLab later).
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { EmoText } from './px'

export const PX = { imageRendering: 'pixelated' }
export const C = Object.fromEntries(CARDS.map((c) => [c.id, c]))
export const RAR = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r]))
export const nm = (id) => C[id]?.name || id
const frameOf = (c) => (c.id.endsWith('_glow') ? 'glow' : c.rarity === 'epic' || c.rarity === 'legendary' ? 'boss' : c.rarity === 'rare' ? 'elite' : 'normal')
export const WIDE = /\/(map|realm|town|ws|bld|ev|cr)_/
export const SHEET = /_(idle|anim)\.png$/
/** what a card is, in plain Thai: category · subtype */
export const kindTh = (c) => (c ? `${c.type}${c.sub && c.sub !== c.type ? ` · ${c.sub}` : ''}` : '')

/** card art; animation sheets (…_idle / …_anim, square frames in a row) show their first frame */
export function Art({ src, className = '', style = {}, fit = 'contain', title }) {
  if (src && SHEET.test(src)) return <div title={title} className={className} style={{ ...PX, backgroundImage: `url(${src})`, backgroundSize: 'auto 100%', backgroundRepeat: 'no-repeat', backgroundPosition: 'left bottom', aspectRatio: '1', ...style }} />
  return <img src={src} alt="" title={title} className={className} style={{ ...PX, objectFit: fit, ...style }} />
}

/* one card (hand / detail / collection). live = { atk, hp, up, down, hurt, hpUp } for a unit on the board; cost = real cost now */
export function DuelCard({ id, size = 72, dim = false, sel = false, onClick, testid, live, as = 'button', cost }) {
  const c = C[id]; if (!c) return null
  const h = Math.round(size * 4 / 3), f = Math.max(12, size / 6.5), rar = RAR[c.rarity]
  const wide = WIDE.test(c.art), Tag = as
  const atk = live ? live.atk : c.atk, hp = live ? live.hp : c.hp
  const m = cost ?? c.mana
  return (
    <Tag type={as === 'button' ? 'button' : undefined} onClick={onClick} data-testid={testid} data-duelcard={live ? id : undefined} className={`relative shrink-0 select-none transition block ${sel ? '-translate-y-2' : ''}`}
      style={{ width: size, height: h, filter: dim ? 'grayscale(.8) brightness(.7)' : undefined, outline: sel ? '2px solid #fbbf24' : undefined }}>
      <div className="absolute overflow-hidden" style={{ left: '6.5%', right: '7%', top: '10%', bottom: '31%', background: '#334155' }}>
        {SHEET.test(c.art) ? <Art src={c.art} className="absolute bottom-0 left-1/2 -translate-x-1/2 h-full" /> : <Art src={c.art} fit={wide ? 'cover' : 'contain'} className="absolute inset-0 w-full h-full" style={{ objectPosition: 'center bottom' }} />}
      </div>
      <img src={`./sprites/cardf_${frameOf(c)}.png`} alt="" className="absolute inset-0 w-full h-full pointer-events-none" style={PX} />
      <span className={`absolute font-black grid place-items-center border border-slate-900 ${m < c.mana ? 'text-lime-950' : m > c.mana ? 'text-white' : 'text-white'}`} title={m !== c.mana ? `ราคาพิมพ์ ${c.mana} · จ่ายจริงตอนนี้ ${m}` : `มานา ${c.mana}`}
        style={{ left: 1, top: 1, width: f * 1.6, height: f * 1.6, fontSize: f, borderRadius: '50%', background: m < c.mana ? '#a3e635' : m > c.mana ? '#dc2626' : '#2563eb', textShadow: m < c.mana ? 'none' : '1px 1px 0 #000' }}>{m}</span>
      <span className="absolute" style={{ right: 3, top: 3, width: f * 0.8, height: f * 0.8, background: rar?.color, border: '1px solid #0f172a', transform: 'rotate(45deg)' }} title={rar?.nameTh} />
      <div className="absolute left-[8%] right-[9%] text-center truncate font-semibold leading-none" style={{ top: '72%', fontSize: Math.max(10, size / 8.5), color: '#fdf4e3', padding: '2px 3px', backgroundImage: 'url(./sprites/card_plate.png)', backgroundSize: '100% 100%', ...PX }}>{c.name}</div>
      {atk != null && <span className={`absolute font-black text-white px-0.5 border leading-tight ${live?.up ? 'bg-lime-500 border-lime-200 text-lime-950' : live?.down ? 'bg-slate-500 border-slate-900' : 'bg-rose-600 border-slate-900'}`} style={{ left: 1, bottom: '29%', fontSize: f }}><EmoText text={`⚔${atk}`} size={f} /></span>}
      {hp != null && <span className={`absolute font-black text-white px-0.5 border leading-tight ${live?.hurt ? 'bg-red-700 border-red-200 duel-hurt' : live?.hpUp ? 'bg-lime-500 border-lime-200 text-lime-950' : 'bg-emerald-600 border-slate-900'}`} style={{ right: 1, bottom: '29%', fontSize: f }}><EmoText text={`❤${hp}`} size={f} /></span>}
      <span className="absolute inset-x-0 text-center text-amber-100 font-bold leading-none truncate px-1" style={{ bottom: '3%', fontSize: Math.max(9, size / 11), textShadow: '1px 1px 0 #000' }}>{c.sub || c.type}</span>
    </Tag>
  )
}
