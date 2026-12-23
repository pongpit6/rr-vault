/* The small flat card of the LifeQuest album (also in the shop, the bag and the card puzzle) */
import { CARD_MAX } from '../lib/cards'
import { albumFace } from '../lib/duel/cardArt'
import { CardBody } from './DuelCard'

/** one small flat card: map scene, the monster in its card pose, a border by rank (wood, silver, gold, moon for glowing), name and level pips */
const PX = { imageRendering: 'pixelated' }
export function MonCard({ mon, glow = false, lv = 0, size = 88, dim = false }) {
  const h = Math.round(size * 4 / 3), f = albumFace(mon, glow, {})
  return (
    <div className="relative select-none" style={{ width: size, height: h, borderRadius: size / 14, boxShadow: glow && !dim ? `0 0 ${Math.round(size / 9)}px ${Math.max(1, Math.round(size / 40))}px rgba(240,171,252,.8)` : undefined }}>
      <CardBody border={f.border} scene={f.scene} pic={f.pic} dark={dim} />
      <div className="absolute flex items-center justify-center" style={{ left: '8%', right: '8%', top: '75.5%', bottom: '10.5%' }}>
        <span className="truncate max-w-full font-semibold" data-testid="card-name" style={{ fontSize: Math.max(8, size / 11), color: '#fff6dc', textShadow: '1px 1px 0 #140c18', lineHeight: 1.45 }}>{dim ? '???' : mon.name}</span>
      </div>
      {!dim && !glow && <div className="absolute grid place-items-center" style={{ left: '9.5%', right: '9.5%', bottom: '25.8%', padding: '1px 0', background: 'rgba(12,6,20,.72)' }}><CardPips lv={lv} size={size * .92} /></div>}
    </div>
  )
}

/** card level as hexagon pips (gold = reached); a glowing card has a single level, so it shows none */
function CardPips({ lv, size }) {
  const d = Math.max(3, Math.min(Math.round(size / 15), Math.floor((size * 0.78) / CARD_MAX))), gap = d >= 10 ? 1 : 0
  const pip = (on, k, extra) => <img key={k} src={`./sprites/card_pip_${on ? 'on' : 'off'}.png`} alt="" width={d} height={d} style={{ ...PX, ...extra }} />
  return (
    <div className="flex" style={{ gap }} title={lv ? `ขั้น ${lv}/${CARD_MAX}` : 'ใหม่'} data-testid="card-pips">
      {Array.from({ length: CARD_MAX }, (_, i) => pip(i < lv, i))}
    </div>
  )
}
