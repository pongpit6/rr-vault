import { tierInfo } from '../lib/rarity'
import { itemName } from '../lib/farm'

/** small coloured label: "หายาก" */
export const TierChip = ({ k }) => {
  const t = tierInfo(k)
  return <span className="inline-block px-1.5 rounded-[3px] text-[10px] font-bold leading-[16px] text-white align-middle" style={{ background: t.color }} data-testid="tier-chip">{t.name}</span>
}
/** an item name in its tier colour */
export const TierName = ({ k, n }) => {
  const t = tierInfo(k)
  return <span className={`tier-name ${t.rank >= 3 ? 'font-semibold' : ''}`} style={{ '--tn': t.text, '--tl': t.light }}>{itemName(k)}{n != null ? `×${n}` : ''}</span>
}
/** a list of drops, comma separated, each in its tier colour (highest tier first) */
export const DropList = ({ drops }) => {
  const list = Object.entries(drops || {}).sort(([a], [b]) => tierInfo(b).rank - tierInfo(a).rank)
  return <>{list.map(([k, v], i) => <span key={k}>{i ? ', ' : ''}<TierName k={k} n={v} /></span>)}</>
}
/** pixel frame around an icon in the tier colour; legendary items shimmer */
export const TierFrame = ({ k, children, className = '' }) => {
  const t = tierInfo(k)
  return <span className={`inline-grid place-items-center rounded-[3px] p-0.5 shrink-0 ${t.rank === 5 ? 'tier-shine' : ''} ${className}`} style={{ border: `2px solid ${t.color}`, background: t.bg }}>{children}</span>
}
