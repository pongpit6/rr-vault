/** The giant of a water, from the fish book: the fight of the Giant Catch game (lib/arcade/angler.js) once five kinds of that water are known. A trophy and a record, scales the first time and once a week. */
import { useStore } from '../../store'
import { lazyPage } from '../../lib/lazyPage'
import * as AQ from '../../lib/aqua'
import { weekKey } from '../../lib/town'
import { giantLook } from '../aqua/giantLook'
const ArcadePlay = lazyPage(() => import('../arcade/Play'))
const gainOf = (pd, z) => (!pd.giants?.[z] ? 'ชนะครั้งแรก = ถ้วย เกล็ดมุก 3 และเศษอุปกรณ์ 5' : pd.giants[z].wk !== weekKey() ? 'ชนะ = เกล็ดมุก 2 (สัปดาห์ละครั้ง) และสถิติขนาดในสมุด' : 'ชนะ = สถิติขนาดในสมุด เกล็ดมุกได้อีกครั้งสัปดาห์หน้า')
export default function Giant({ rpg, z, onClose }) {
  const say = useStore((s) => s.showToast), pd = { giants: {}, ...(rpg.farm.pond || {}) }
  return <ArcadePlay rpg={rpg} game="angler" seed={`giant:${z}:${(Date.now() % 1e5) | 0}`} opt={{ hard: AQ.GIANTS[z].hard }} look={giantLook(z)} gain={gainOf(pd, z)} skipText="กลับ" quitText="กลับ" onDone={(res) => { const g = res && rpg.pondGiant(z, res); onClose(); if (g) say(`${AQ.GIANTS[z].th} ${g.kg} กก.${g.first ? ' ได้ถ้วยแรก' : g.best ? ' สถิติใหม่' : ''}`) }} />
}
