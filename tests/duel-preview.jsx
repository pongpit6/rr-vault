// Crystal Duel board harness for Playwright (tests/duel-ui.py): a match vs a preset bot, no store, no rewards.
// ?me=rush&foe=fort&level=4&seed=7&auto=0
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/themes.css'
import { FbMatch } from '../src/components/DuelBoard'
import DuelPage from '../src/components/DuelUI'
import DECKS from '../src/lib/duel/decks.json'

const q = new URLSearchParams(location.search)
const P = Object.fromEntries(DECKS.presets.map((d) => [d.id, d]))
const me = P[q.get('me') || 'rush'], live = { id: 'test', deck: q.get('foe') || 'fort', level: +(q.get('level') || 4), seed: +(q.get('seed') || 7), my: { list: me.list, leader: me.leader } }
const setup = { live, foe: { name: 'ครูทดสอบ', sprite: 'npc_teacher', win: 'ชนะแล้ว', lose: 'แพ้แล้ว' }, autoReact: q.get('auto') === '1', foeKey: q.get('key') || undefined, league: q.get('league') === '1' }
window.__done = null
const cards = Object.fromEntries([...me.list, me.leader].map((id) => [id, 2]))
const rpg = { farm: { duel: { coin: 1500, dust: 120, cards, decks: [{ id: 'my_rush', name: me.name, list: me.list, leader: me.leader }], active: 'my_rush', presets: { [q.get('me') || 'rush']: true }, starter: 'rush', npc: {}, vis: {}, stats: { w: 3, l: 2, d: 0 } } },
  town: { npcs: [] }, party: [], habits: null, world: {}, duelSetActive: () => true, duelBuyPreset: async () => null, duelBuyPack: async () => null }
createRoot(document.getElementById('root')).render(q.get('lobby') ? <div style={{ maxWidth: 480, margin: '0 auto', padding: 8 }}><DuelPage rpg={rpg} /></div> :
  <FbMatch setup={setup} onExit={(r, again) => { window.__exit = { r, again } }} onDone={(res, rep) => { window.__done = { res, rep }; return { coin: 20, got: [] } }} />,
)
