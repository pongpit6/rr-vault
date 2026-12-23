// Card look harness (tests/card-look.py): ?ids=a,b&size=96 flat cards, ?big=a,b turning cards, ?al=wolf,wolf_glow album cards
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import { DuelCard, C } from '../src/components/DuelCard'
import { MonCard } from '../src/components/MonCard'
import { Card3D } from '../src/components/Card3D'
import { duelFace, albumFace } from '../src/lib/duel/cardArt'
import { MON_BY_ID } from '../src/lib/farmData'
const q = new URLSearchParams(location.search), L = (k) => (q.get(k) || '').split(',').filter(Boolean), size = +(q.get('size') || 72)
const mon = (x) => [MON_BY_ID[x.replace('_glow', '')], x.endsWith('_glow')]
createRoot(document.getElementById('root')).render(<div style={{ background: '#3a3550', padding: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
  {L('ids').map((id) => <DuelCard key={id} id={id} size={size} />)}
  {L('al').map((x) => { const [m, g] = mon(x); return <MonCard key={x} mon={m} glow={g} lv={6} size={size} /> })}
  {L('big').map((id) => <Card3D key={id} face={duelFace(C[id])} width={+(q.get('w') || 300)} />)}
  {L('albig').map((x) => { const [m, g] = mon(x); return <Card3D key={x} face={albumFace(m, g, { type: 'หัวหน้า · ป่าลึก', text: 'พลังโจมตี +0.24%', lv: 6, max: 10 })} width={+(q.get('w') || 300)} /> })}
</div>)
