import { PxIcon, hasPx } from './px'
import { Portrait } from './RpgBits'
import { itemIcon } from '../lib/farm'

/** an item from the bag: pixel icon for materials, the monster's portrait for its trophy */
export default function ItemIcon({ k, size = 28 }) {
  const key = itemIcon(k)
  if (hasPx(key)) return <PxIcon name={key} size={size} />
  if (k.startsWith('t:')) return <Portrait sprite={`mon_${k.slice(2)}`} size={size} />
  return <span style={{ fontSize: size * 0.7 }}>📦</span>
}
