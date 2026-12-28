// Pack opening harness: ?pack=<line id>&seed=7 · no store, no rewards
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import PackOpen from '../src/components/PackOpen'
import * as CL from '../src/lib/duel/collection'
const q = new URLSearchParams(location.search), line = q.get('pack') || 'all'
createRoot(document.getElementById('root')).render(<PackOpen line={line} got={CL.openPack(line, +(q.get('seed') || 7)).map((id) => ({ id, isNew: true }))} coin={500} busy={false} onAgain={() => {}} onClose={() => {}} />)
