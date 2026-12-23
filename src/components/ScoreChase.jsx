/** สถิติประจำสัปดาห์: three games to beat your own mark (lib/chase.js). A tap starts a free practice round at once. */
import { useState } from 'react'
import { chaseOf, beaten, GAME_TH } from '../lib/chase'
import { weekKey } from '../lib/town'
import ArcadePlay from './arcade/Play'
import { giantLook } from './aqua/giantLook'
import { flyLook } from './arcade/flyLook'
import { Emo, PxIcon } from './px'

const IC = { siege: '🏰', boss: '👑', duel: '⚔', dungeon: '🏮', forge: '🔨', garden: '🌱', caravan: '🐫', shop: '🏪', angler: '🎣', sky: '🐉', pinball: '🔮' }
export const LOOK = { boss: { boss: 'king_slime', bg: 'bt_2' }, duel: { npc: 'npc_guard', name: 'ทหารยาม', bg: 'st_arena' }, dungeon: { bg: 'map_forest' }, caravan: { bg: 'land2_day', pet: 'pet_fox' }, siege: { mon: (t) => ({ S: 'slime_g', W: 'wolf', B: 'boar', F: 'bat', C: 'goblin', E: 'king_slime' }[t]) } }
export default function ScoreChase({ rpg }) {
  const wk = weekKey(), C = chaseOf(rpg.farm?.act, wk), [play, setPlay] = useState(null)
  return <div className="col-span-full chase" data-testid="chase" data-done={C.done ? 1 : 0}>
    <div className="chase-head"><Emo e="🏆" size={20} /><b>สถิติประจำสัปดาห์</b><span className="num" title="สัปดาห์ที่ทำลายสถิติครบ 3 เกม">{C.stars} <PxIcon name="Star" size={14} /></span></div>
    <div className="chase-row">{C.rows.map((r) => <button key={r.g} type="button" onClick={() => setPlay(r.g)} data-testid={`chase-${r.g}`} data-ok={beaten(r) ? 1 : 0}><Emo e={IC[r.g]} size={28} /><b>{GAME_TH[r.g]}</b><span className="num">{beaten(r) ? `${r.best.toLocaleString()} ผ่าน!` : r.mark ? `ทำให้เกิน ${r.mark.toLocaleString()}` : r.best ? r.best.toLocaleString() : 'เล่นตั้งสถิติ'}</span></button>)}</div>
    {C.done && <small>ชนะตัวเองครบ 3 เกมแล้ว สัปดาห์หน้าใช้สถิติของสัปดาห์นี้เป็นเป้า</small>}
    {play && <ArcadePlay rpg={rpg} game={play} seed={`chase:${wk}:${play}:${rpg.farm?.act?.arcade?.[play]?.plays || 0}`} opt={play === 'sky' || play === 'pinball' ? { hard: 0, map: 'meadow' } : { hard: 1, bracket: 'challenger', k: 1 }} look={play === 'angler' ? giantLook('z0') : play === 'sky' || play === 'pinball' ? flyLook('meadow', rpg.pet?.sprite) : LOOK[play] || {}} practice onDone={() => setPlay(null)} />}
  </div>
}
