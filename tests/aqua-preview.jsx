/** Every fish, bred look, herb and crossed flower on one page */
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import { FISHES, HERBS } from '../src/lib/herbFish'
import * as AQ from '../src/lib/aqua'
import { FishPic, HerbPic, FlowerPic } from '../src/components/aqua/Pic'
const box = { display: 'flex', flexWrap: 'wrap', gap: 6, padding: 6, background: '#8cc7dd', fontSize: 9 }
createRoot(document.getElementById('root')).render(<div>
  <div style={box}>{FISHES.map((f) => <span key={f.id} style={{ width: 108 }}><FishPic sp={f.id} size={104} /><br />{f.name}</span>)}</div>
  <div style={{ ...box, background: '#5b93b8' }}>{AQ.COLOUR_IDS.flatMap((c) => AQ.PATTERN_IDS.map((p) => <FishPic key={c + p} sp="f_carassius_auratus" m={{ c, p }} size={86} />))}</div>
  <div style={{ ...box, background: '#cfe3b4' }}>{HERBS.map((h) => <span key={h.id} style={{ width: 66 }}><HerbPic id={h.id} size={62} /><br />{h.name.slice(0, 11)}</span>)}</div>
  <div style={{ ...box, background: '#e8dcc0' }}>{AQ.FLOWERS.map((k) => <FlowerPic key={k} k={k} size={62} />)}</div></div>)
