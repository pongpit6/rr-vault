// Crystal Duel card face + art, shared by the match board (DuelBoard.jsx) and the menus (DuelUI.jsx).
// Small flat cards: scene + picture + border (public/sprites/card, see lib/duel/cardArt.js). One big card that turns: Card3D.jsx.
import CARDS from '../lib/duel/cards.json'
import DECKS from '../lib/duel/decks.json'
import { sceneOf, picOf, iconOf, isTarot, isGlow, SMALL, BADGE } from '../lib/duel/cardArt'

export const PX = { imageRendering: 'pixelated' }
export const C = Object.fromEntries(CARDS.map((c) => [c.id, c]))
export const RAR = Object.fromEntries(DECKS.rarity.map((r) => [r.id, r]))
export const nm = (id) => C[id]?.name || id
/** the little picture of a card, for rows and icons */
export const cardIcon = (id) => iconOf(C[id])
/** what a card is, in plain Thai: category · subtype */
export const kindTh = (c) => (c ? `${c.type}${c.sub && c.sub !== c.type ? ` · ${c.sub}` : ''}` : '')

/** a plain picture */
export function Art({ src, className = '', style = {}, fit = 'contain', title }) {
  return <img src={src} alt="" title={title} loading="lazy" decoding="async" className={className} style={{ objectFit: fit, ...style }} />
}

/** the flat card body used by both card sets: scene, picture, border. dark = a silhouette (card not found yet) */
export function CardBody({ border, scene, pic, tarot = false, dark = false }) {
  return (<>
    <div className="absolute overflow-hidden" style={{ left: '9.5%', right: '9.5%', top: '8%', bottom: '25.5%', background: '#1c1530' }}>
      <img src={scene} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full" style={{ objectFit: 'cover', filter: dark ? 'grayscale(1) brightness(.35)' : undefined }} />
      {pic && <img src={pic} alt="" loading="lazy" decoding="async" className="absolute" style={tarot ? { left: '16%', width: '68%', top: '3%', height: '94%', objectFit: 'contain' } : { left: '4%', width: '92%', bottom: '1%', top: '8%', height: '91%', objectFit: 'contain', objectPosition: 'center bottom', filter: dark ? 'brightness(0)' : undefined, opacity: dark ? 0.6 : 1 }} />}
    </div>
    <img src={SMALL(border)} alt="" decoding="async" className="absolute inset-0 w-full h-full pointer-events-none" />
  </>)
}
/** letters that take room (Thai vowels above and below do not), so a long name gets a smaller size before it is cut */
const fitName = (t, size) => Math.max(9, Math.min(Math.max(10, size / 8.5), (size * 0.74) / (t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length * 0.56)))
/** a number on its badge */
const Num = ({ k, v, f, style, color = '#fff', className = '', title }) => (
  <span className={`absolute grid place-items-center font-black leading-none ${className}`} title={title} style={{ width: f * 1.9, height: f * 1.9, fontSize: f, color, backgroundImage: `url(${BADGE(k)})`, backgroundSize: '100% 100%', textShadow: '1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000', ...style }}>{v}</span>)

/* one card (hand / detail / collection). live = { atk, hp, up, down, hurt, hpUp } for a unit on the board; cost = real cost now */
export function DuelCard({ id, size = 72, dim = false, sel = false, onClick, testid, live, as = 'button', cost }) {
  const c = C[id]; if (!c) return null
  const name = c.name.replace(' · เรืองแสง', '')
  const h = Math.round(size * 4 / 3), f = Math.max(12, size / 6), rar = RAR[c.rarity], Tag = as
  const atk = live ? live.atk : c.atk, hp = live ? live.hp : c.hp, m = cost ?? c.mana
  return (
    <Tag type={as === 'button' ? 'button' : undefined} onClick={onClick} data-testid={testid} data-duelcard={live ? id : undefined} className={`relative shrink-0 select-none transition block ${sel ? '-translate-y-2' : ''}`}
      style={{ width: size, height: h, filter: dim ? 'grayscale(.8) brightness(.7)' : undefined, outline: sel ? '2px solid #fbbf24' : undefined, boxShadow: isGlow(c) ? `0 0 ${Math.round(size / 9)}px ${Math.max(1, Math.round(size / 40))}px rgba(103,232,249,.75)` : undefined, borderRadius: size / 14 }}>
      <CardBody border={`a_${c.rarity}`} scene={sceneOf(c)} pic={picOf(c)} tarot={isTarot(c)} />
      <div className="absolute flex items-center justify-center" style={{ left: '8%', right: '8%', top: '75.5%', bottom: '10.5%' }}>
        <span className="truncate font-semibold leading-tight" style={{ fontSize: fitName(name, size), color: '#fff6dc', textShadow: '1px 1px 0 #140c18' }}>{name}</span>
      </div>
      <Num k="mana_a" v={m} f={f} color={m < c.mana ? '#bef264' : m > c.mana ? '#fca5a5' : '#fff'} title={m !== c.mana ? `ราคาพิมพ์ ${c.mana} · จ่ายจริงตอนนี้ ${m}` : `มานา ${c.mana}`} style={{ left: -1, top: -1 }} />
      <img src={BADGE(`gem_${c.rarity}`)} alt="" title={rar?.nameTh} className="absolute" style={{ width: f * 1.2, height: f * 1.2, left: `calc(50% - ${f * 0.6}px)`, bottom: -f * 0.15 }} />
      {atk != null && <Num k="atk_a" v={atk} f={f} color={live?.up ? '#bef264' : live?.down ? '#cbd5e1' : '#fff'} title={`พลังโจมตี ${atk}`} style={{ left: -1, bottom: '20%' }} />}
      {hp != null && <Num k="hp_a" v={hp} f={f} className={live?.hurt ? 'duel-hurt' : ''} color={live?.hurt ? '#fecaca' : live?.hpUp ? '#bef264' : '#fff'} title={`พลังชีวิต ${hp}`} style={{ right: -1, bottom: '20%' }} />}
    </Tag>
  )
}
