/** What joins his land with the town he walks through: the merchant buys what the land gives, the bakery lends its oven, neighbours take what they asked for, the fair judges it. The same goods, prices and ceilings as on the land (lib/land/deeds.js). */
import { todayBkk } from '../../lib/bkkDate'
import { landOf } from '../../lib/land/land'
import { activeOf, canHand, orderOf, waitOf } from '../../lib/land/orders'
import { fairOf, todayOf } from '../../lib/land/fair'
import { sfx } from '../../lib/sfx'
import { Kitchen, Orders, Sell } from '../land/Sheets'
import { Fair } from '../land/Works'
import { nameOf } from '../land/bits'
import '../land/land.css'

/** may he hand something to this neighbour now, does one of them ask at all */
export const asksNow = (rpg, npc) => { const f = rpg.farm, L = landOf(f); return !!f.land?.t && activeOf(L, rpg.town?.landLv).includes(npc) && !waitOf(L, npc, Date.now()) }
export const canGive = (rpg, npc) => asksNow(rpg, npc) && canHand(rpg.farm, landOf(rpg.farm), orderOf(landOf(rpg.farm), npc))
export const fairWaits = (farm) => { const L = landOf(farm), d = todayBkk(); return !!farm.land?.t && todayOf(L, d, fairOf(d)).p < 3 }
export const asker = (rpg, npc) => !!rpg.farm.land?.t && activeOf(landOf(rpg.farm), rpg.town?.landLv).includes(npc)
export default function TownTrade({ rpg, k, npc, say }) {
  const f = rpg.farm, L = landOf(f), now = Date.now(), act = (ops, sound) => { const r = rpg.landDo(ops.map((o) => ({ t: Date.now(), ...o }))); if (!r?.out.some(Boolean)) { sfx('error'); return null } sfx(sound); const o = r.out[0]; if (ops[0].k === 'cook') say?.(`ได้${nameOf(ops[0].s)} ${o.n} จาน อยู่ในกระเป๋าแล้ว`, { e: '🍲' }); if (ops[0].k === 'hand') { sfx('perfect'); say?.(`${o.heart ? 'ได้หัวใจ และ' : 'ได้'}ของขอบคุณแล้ว`, { e: '📦' }) } return r }
  if (!f.land?.t) return <p className="wk-say">ยังไม่มีของจากที่ดินเลย เดินออกประตูทิศใต้ของเมืองไปที่ดินของเราก่อน ปลูกผักแปลงแรกแล้วค่อยกลับมา</p>
  return k === 'sell' ? <Sell L={L} farm={f} act={act} /> : k === 'fair' ? <Fair L={L} farm={f} act={act} /> : k === 'order' ? <Orders rpg={rpg} L={L} farm={f} act={act} now={now} only={npc} town={rpg.town?.landLv} /> : <Kitchen L={L} farm={f} act={(ops, s) => act(ops.map((o) => ({ ...o, oven: 1 })), s)} />
}
