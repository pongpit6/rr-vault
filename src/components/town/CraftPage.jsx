/** Crafting: six artisans, each at work in their own room. Recipes and relic tiers come from lib/farm.js; rpg.makeRelic / rpg.craft do the work. */
import { useEffect, useState } from 'react'
import { Tn, Side, Scene, Sprite, Tabs, Rail, Go, Needs, missTxt, shortOf, nowArt, spr, useSay } from './Stage'
import { Emo, hasPx } from '../px'
import { En } from '../EnTitle'
import { LoreButton } from '../Lore'
import { Portrait } from '../RpgBits'
import { NPC_INFO, RELICS, RECIPES } from '../../lib/farm'
import { sfx } from '../../lib/sfx'
import { spark, strip } from '../../lib/fx'

const ROOM = { npc_smith: 'ws_smith', npc_alchemist: 'ws_cook', npc_guild: 'ws_train', npc_shopgirl: 'ws_study', npc_farmer: 'ws_farm', npc_teacher: 'ws_study' }
const EN = { npc_smith: 'Smith', npc_alchemist: 'Alchemist', npc_guild: 'Guild', npc_shopgirl: 'Tailor', npc_farmer: 'Farmer', npc_teacher: 'Teacher' }
const SAY = { npc_smith: 'แร่กับไม้ วางตรงนี้ได้เลย', npc_alchemist: 'ระวังขวดที่ไม่มีฉลากนะ', npc_guild: 'กลับมาแล้วหรือ มีของอะไรมาบ้าง', npc_shopgirl: 'วันนี้อยากได้ชุดแบบไหนดี', npc_farmer: 'ถ้ามีของจากทุ่ง ข้าทำให้ได้', npc_teacher: 'กระดาษขาด ๆ ก็ใช้ได้นะ เอามาเถอะ' }
const IDS = Object.keys(NPC_INFO)
export default function CraftPage({ rpg }) {
  const bag = rpg.farm.bag || {}, own = rpg.farm.relics || {}, worn = rpg.farm.worn || [], built = rpg.town.decor || []
  /** everything one artisan makes, ready first, finished last */
  const goods = (npc) => [
    ...RELICS.filter((r) => r.npc === npc).map((r) => ({ id: r.id, r, relic: true, tier: own[r.id] || 0, need: r.need[own[r.id] || 0] || null })),
    ...RECIPES.filter((r) => r.npc === npc).map((r) => ({ id: r.id, r, need: r.decor && built.includes(r.id) ? null : r.need })),
  ].map((x) => ({ ...x, state: !x.need ? 'done' : shortOf(x.need, bag).length ? 'missing' : 'ready' }))
  const order = { ready: 0, missing: 1, done: 2 }, list = (npc) => goods(npc).sort((a, b) => order[a.state] - order[b.state])
  const [npc, setNpc] = useState(() => IDS.find((n) => goods(n).some((x) => x.state === 'ready')) || IDS[0]), [ids, setIds] = useState(() => list(npc).map((x) => x.id)), [on, setOn] = useState(ids[0])
  const [hit, setHit] = useState(0), [say, setSay] = useSay(null), all = goods(npc), L = ids.map((i) => all.find((x) => x.id === i)).filter(Boolean), x = L.find((y) => y.id === on) || L[0]
  useEffect(() => { if (!hit) return; const t = setTimeout(() => setHit(0), 1000); return () => clearTimeout(t) }, [hit])
  const go = (n) => { const l = list(n); setNpc(n); setIds(l.map((y) => y.id)); setOn(l[0]?.id); setSay(null); setHit(0) }
  const art = (y, z) => (y.relic ? <Emo k={y.id} size={z} /> : y.r.art ? <img src={spr(y.r.art)} alt="" width={z} height={z} style={{ imageRendering: 'pixelated' }} /> : <Emo k={hasPx(y.id) ? y.id : y.r.icon} size={z} />)
  const make = () => {
    const ok = x.relic ? rpg.makeRelic(x.id) : rpg.craft(x.id)
    if (!ok) { sfx('error'); return setSay('วัสดุยังไม่พอนะ') }
    setHit(Date.now()); sfx('clash'); strip('.tn-rc .tn-out', 'hammercrush', { size: 104 }); for (const ms of [0, 180, 360]) setTimeout(() => { const o = document.querySelector('.tn-rc .tn-out'); if (o) spark(o, { n: 12, colors: ['#fdba74', '#fde047', '#fff'] }) }, ms); setTimeout(() => sfx('pickup'), 420); setSay(x.relic && x.tier ? `${x.r.name}ขึ้นขั้น ${x.tier + 1} แล้ว!` : `${x.r.name}เสร็จแล้ว ฝีมือใช้ได้ไหม`)
  }
  const isWorn = x.relic && worn.includes(x.id), atk = `${npc}_atk`, decorN = all.filter((y) => y.r.decor)
  return <section className="tn-card" data-testid="npc-workshop">
    <div className="tn-head"><b><En t="Artisans" th="ช่างประจำเมือง" /></b><LoreButton category="npcs" id={npc} title={NPC_INFO[npc].name} art={<Portrait sprite={npc} size={64} />} icon />{decorN.length > 0 && <small data-testid="decor-count">ของตกแต่ง {decorN.filter((y) => y.state === 'done').length}/{decorN.length}</small>}</div>
    <Tn split="tri" testid={`npc-${npc}`}>
      <div className="full"><Tabs label="ช่าง" className="six" on={npc} onPick={go} items={IDS.map((id) => ({ id, t: EN[id], th: NPC_INFO[id].name, art: <Portrait sprite={id} size={44} />, dot: goods(id).some((y) => y.state === 'ready'), testid: `npc-tab-${id}` }))} /></div>
      <Side><Scene bg={nowArt(ROOM[npc])} say={say || SAY[npc]}><Sprite n={hit ? atk : `${npc}_idle`} w={104} ms={hit ? 500 : 1100} className="tn-npc" key={npc} />{hit > 0 && <i className="tn-spark" />}</Scene></Side>
      <Side><Rail label={`ของที่${NPC_INFO[npc].name}ทำได้`} testid="decor-grid" on={x.id} onPick={setOn} items={L.map((y) => ({ id: y.id, label: y.r.name, art: art(y, 46), dim: y.state === 'missing', state: y.state, done: y.state === 'done', tag: y.state === 'done' ? (y.relic ? 'MAX' : '✓') : y.state === 'ready' ? 'ทำได้' : `ขาด ${shortOf(y.need, bag).reduce((t, [, n]) => t + n, 0)}`, testid: `recipe-${y.id}` }))} /></Side>
      <Side>
        <div className={`tn-rc ${x.state}`} data-testid={x.relic ? `relic-${x.id}` : `recipe-row-${x.id}`} data-state={x.state}>
          {x.need ? <Needs need={x.need} bag={bag} pop={hit} out={art(x, 54)} /> : <div className="tn-needs"><span className="tn-out" style={{ margin: 0 }}>{art(x, 54)}</span><b>{x.relic ? 'ขั้นสูงสุดแล้ว' : 'มีแล้ว ✓'}</b></div>}
          <div className="tn-rc-foot"><span><b>{x.r.name}{x.relic && x.tier ? <i className="tn-stars"> {'★'.repeat(x.tier)}</i> : ''}</b><LoreButton category={x.relic ? 'relics' : x.r.decor ? 'decor' : 'recipes'} id={x.id} title={x.r.name} art={art(x, 56)} icon /></span>
            {x.need && <Go ok={x.state === 'ready'} why={missTxt(x.need, bag)} onClick={make} testid="craft-make">{x.relic && x.tier ? `อัปเป็นขั้น ${x.tier + 1}` : 'สร้าง'}</Go>}</div>
          <div className="tn-gives">{x.relic ? <><p>{x.tier ? 'ตอนนี้' : 'ทำแล้วได้'} {x.r.text(x.r.eff[Math.max(0, x.tier - 1)])}</p>{x.tier > 0 && x.tier < 3 && <p className="tn-up">ขั้น {x.tier + 1} {x.r.text(x.r.eff[x.tier])}</p>}</> : <p>{x.r.gives}</p>}</div>
          {x.relic && x.tier > 0 && <Go className="alt" onClick={() => { if (!rpg.wearRelic(x.id)) { sfx('error'); return setSay('ช่องเต็มแล้ว ถอดชิ้นอื่นก่อน') } sfx('place') }} testid="relic-wear">{isWorn ? 'สวมอยู่ · กดเพื่อถอด' : 'สวม'}</Go>}
        </div></Side>
    </Tn>
  </section>
}
