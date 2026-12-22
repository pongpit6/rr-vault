/** One arcade game on its own: /tests/arcade-preview.html?g=boss&practice=1 */
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import Arcade from '../src/components/arcade/Arcade'
import { giantLook } from '../src/components/aqua/giantLook'

const q = new URLSearchParams(location.search), g = q.get('g') || 'siege'
const look = { siege: { mon: (t) => ({ S: 'slime_g', W: 'slime_r', B: 'slime_g', F: 'slime_r', C: 'slime_r', E: 'slime_g' }[t]) }, boss: { boss: 'slime_r', bg: 'bt_3' }, duel: { npc: 'npc_smith', name: 'ช่างตีเหล็ก', bg: 'bt_4' }, dungeon: { bg: 'map_forest' }, caravan: { bg: 'land2_day', pet: 'pet_fox' }, angler: giantLook(q.get('z') || 'z2') }[g] || {}
window.__out = []
createRoot(document.getElementById('root')).render(<div style={{ position: 'fixed', inset: 0 }}><Arcade game={g} seed={q.get('seed') || 'demo'} opt={JSON.parse(q.get('opt') || '{}')} look={look} practice={!!q.get('practice')} onDone={(r) => { window.__out.push(r ? { q: r.q, grade: r.grade } : null) }} /></div>)
