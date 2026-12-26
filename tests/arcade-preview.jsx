/** One arcade game on its own: /tests/arcade-preview.html?g=angler&practice=1 */
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import Arcade from '../src/components/arcade/Arcade'
import { giantLook } from '../src/components/aqua/giantLook'
import { flyLook } from '../src/components/arcade/flyLook'

const q = new URLSearchParams(location.search), g = q.get('g') || 'angler'
const look = g === 'angler' ? giantLook(q.get('z') || 'z2') : ['sky', 'pinball'].includes(g) ? flyLook(q.get('map') || 'meadow') : {}
window.__out = []
createRoot(document.getElementById('root')).render(<div style={{ position: 'fixed', inset: 0 }}><Arcade game={g} seed={q.get('seed') || 'demo'} opt={{ ...(q.get('map') ? { map: q.get('map') } : {}), ...JSON.parse(q.get('opt') || '{}') }} look={look} practice={!!q.get('practice')} onDone={(r) => { window.__out.push(r ? { q: r.q, grade: r.grade } : null) }} /></div>)
