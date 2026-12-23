/* The eight stars of the life chart going round you. The one ruling these years is on the near ring, the one passing through on the
 * nearest; the rest wait outside. Decoration with a door: a star opens its own years. */
import { PxIcon } from '../px'
import { Portrait } from '../RpgBits'
import { motionOn } from '../../lib/juice'
import { PLANET } from '../../lib/fortune/taksa'

export default function SkyOrbit({ main, sub, mains, onOpen }) {
  const rest = [...new Set(mains.map((m) => m.planet))].filter((p) => p !== main && p !== sub), same = main === sub
  const stars = [...(same ? [] : [{ p: sub, r: 21, t: 26, z: 34, a: 40, k: 'sub' }]), { p: main, r: same ? 26 : 33, t: 48, z: 46, a: 200, k: 'main' }, ...rest.map((p, i) => ({ p, r: 46, t: 110, z: 24, a: (i / rest.length) * 360, k: 'rest' }))]
  return <div className="orb" data-calm={!motionOn().full || undefined} data-testid="sky-orbit" role="group" aria-label="ดวงดาวรอบตัวคุณ">
    {[...new Set(stars.map((s) => s.r))].map((r) => <i key={r} className="orb-ring" style={{ inset: `${50 - r}%` }} aria-hidden />)}
    <span className="orb-me"><Portrait sprite="hero" size={62} /></span>
    {stars.map((s) => <span key={s.p} className="orb-arm" style={{ '--t': `${s.t}s`, '--a': `${s.a}deg`, '--r': `${s.r}%` }}>
      <button type="button" data-k={s.k} onClick={() => { const m = mains.find((x) => x.planet === s.p); if (m) onOpen(m) }} style={{ '--c': PLANET[s.p].color }} aria-label={`ดาว${PLANET[s.p].name}`}><span><PxIcon name={PLANET[s.p].icon} size={s.z} />{s.k !== 'rest' && <b>{PLANET[s.p].name}</b>}</span></button></span>)}
  </div>
}
