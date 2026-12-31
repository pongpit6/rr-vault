/** Small shared parts of the land's pages: pictures of goods, what something costs, one row. */
import ItemIcon from '../ItemIcon'
import { itemName } from '../../lib/farm'
import { DISH } from '../../lib/land/kitchen'
import { HERB } from '../../lib/herbFish'
import { cropOf } from '../../lib/land/crops'
import { goodTh } from '../../lib/land/orders'
import { GOODS } from '../../lib/land/herd'
import { rowOf } from './art'
export const TILE = (src, cols, rows, i, s) => ({ display: 'inline-block', flex: 'none', width: s, height: s, backgroundImage: `url(./sprites/${src}.png)`, backgroundSize: `${s * cols}px ${s * rows}px`, backgroundPosition: `${-(i % cols) * s}px ${-Math.floor(i / cols) * s}px`, imageRendering: 'pixelated' })
/** vegetable, herb, fresh fish, things of the animals, compost or dish */
export function Good({ k, size = 36 }) {
  const r = rowOf(k); if (r >= 0) { const z = size / 34; return <i aria-hidden="true" style={{ display: 'inline-block', flex: 'none', width: size, height: size, backgroundImage: 'url(./sprites/land_crops.png)', backgroundSize: `${200 * z}px ${880 * z}px`, backgroundPosition: `${-(163 * z)}px ${-(r * 44 + 5) * z}px`, imageRendering: 'pixelated' }} /> }
  if (GOODS[k]) return <i aria-hidden="true" style={TILE('land_goods', 10, 1, GOODS[k].i, size)} />
  if (DISH[k]) return <i aria-hidden="true" style={TILE('land_dishes', 4, 8, DISH[k].i, size)} />; if (k === 'compost') return <i aria-hidden="true" style={TILE('land_tools', 4, 3, 3, size)} />
  return <img src={`./sprites/${k === 'fish' ? 'ld_fish' : HERB[k] ? `herb_${k}` : 'herb_h_ocimum_basilicum'}.png`} alt="" width={size} height={size} style={{ objectFit: 'contain', imageRendering: 'pixelated', flex: 'none' }} />
}
export const Tool = ({ i, size = 32 }) => <i aria-hidden="true" style={TILE('land_tools', 4, 3, i, size)} />
export const nameOf = (k) => (k === 'herb' ? 'สมุนไพรอะไรก็ได้' : k === 'compost' ? 'ปุ๋ยหมัก' : cropOf(k)?.th || goodTh(k))
/** what it costs, with what he has: materials of the bag, FIAT */
export function Cost({ need = {}, bag = {}, fiat = 0, purse = 0 }) { return <span className="wk-needs">{Object.entries(need).map(([k, n]) => <span key={k} data-ok={(bag[k] || 0) >= n ? 1 : undefined}><ItemIcon k={k} size={18} />{itemName(k)} <b>{Math.min(bag[k] || 0, 999)}/{n}</b></span>)}{fiat > 0 && <span data-ok={purse >= fiat ? 1 : undefined}><b>{fiat} FIAT</b></span>}</span> }
export const payable = (need, bag, fiat, purse) => purse >= fiat && Object.entries(need || {}).every(([k, n]) => (bag[k] || 0) >= n)
