/** The town card on the home page, and the small town pieces the full town page (TownTab.jsx) shares with it. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Emo, EmoText, PxIcon, MessageCircle } from './px'
import { Portrait } from './RpgBits'
import CoinBubbles from './CoinBubbles'
import TownScene from './TownScene'
import { RaidDoor } from './RaidKit'
import { traceList } from './TownTraces'
import { useStore } from '../store'
import { weatherTH } from '../lib/world'
import { useActiveTheme } from '../lib/theme'
import { visitorFor } from '../lib/festivals'
import { storyOf, APPRENTICE } from '../lib/townTalk'
import { townChats, speakers } from '../lib/townChat'
import { rewardPop, motionOn } from '../lib/juice'
import { moodOf, MOODS, letters } from '../lib/mood'
import { voice } from '../lib/sfx'
import { FeastDoor } from './DayFeast'

const btn = 'px-3 py-1.5 text-xs font-semibold border-2 border-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:border-slate-300'
/** the living-world props every town scene gets */
export const sceneWorld = (rpg) => ({ sale: rpg.world.sale?.label || null, cycle: useStore.getState().ui.btcCycle?.zone || null, weather: rpg.world.weather, event: rpg.world.event?.id || null, mood: rpg.world.mood.id, btc: rpg.world.btc, aurora: rpg.world.aurora, tree: rpg.world.tree, rank: rpg.rank.id, holiday: rpg.world.holiday })

const TRACE_PX = { read: 'hb_read', exercise: 'hb_exercise', meditate: 'hb_meditate', vocab: 'hb_vocab', nocarb: 'hb_nocarb', nospend: 'hb_nospend', sleep: 'hb_sleep', saved: 'PiggyBank', paid: 'sk_slash', logged: 'ScrollText', rest: 'hb_rest' }
/** "ร่องรอยวันนี้": one quiet row of what you did today */
export function TodayTraces({ rpg, className = '', compact = false }) {
  const list = traceList(rpg.traces)
  const form = { tired: '😪 นอนน้อย ฮีโร่ง่วงหน่อย', sharp: '✨ ฮีโร่สดชื่นเต็มที่', rest: '☕ วันพัก ฮีโร่จิบชาสบาย ๆ' }[rpg.traces?.form]
  return (
    <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] ${className}`} data-testid="today-traces">
      <span className="shrink-0 text-slate-500">วันนี้</span>
      {list.length ? list.map((t) => compact ? <span key={t.id} title={t.text} className="shrink-0 text-base leading-none"><Emo k={TRACE_PX[t.id]} e={t.emoji} size={18} /></span> : <span key={t.id} className="shrink-0 px-inner px-1.5 py-0.5"><Emo k={TRACE_PX[t.id]} e={t.emoji} size={14} /> {t.text}</span>) : <span className="text-slate-400 shrink-0">ยังไม่มีร่องรอย ทำอะไรสักอย่างแล้วเมืองจะเปลี่ยน</span>}
      {form && <span className="shrink-0 text-slate-500 ml-1">{form}</span>}
      {rpg.condition && rpg.condition.id !== 'rest' && <span className="shrink-0 text-slate-500 ml-1">· 7 วัน <Emo k={rpg.condition.id === 'rest' ? 'hb_rest' : `cd_${rpg.condition.id}`} e={rpg.condition.emoji} size={16} /> {rpg.condition.name}</span>}
    </div>
  )
}

/** villagers who live in town but aren't hired (the apprentice arrives with the reading story) */
export const sceneExtra = (rpg) => [...(storyOf(rpg.habits).arrived ? [APPRENTICE.sprite] : []), ...(visitorFor(rpg.world) ? [visitorFor(rpg.world).sprite] : [])]

/** a line that is written letter by letter; the box has its full size from the start, so nothing jumps. all = show the rest at once */
function Typed({ text, who, all, loud, onEnd }) {
  const L = useMemo(() => letters(text), [text]), [n, setN] = useState(() => (motionOn().full ? 0 : L.length)), at = all ? L.length : n
  useEffect(() => { if (at >= L.length) { onEnd?.(); return } const id = setTimeout(() => { if (loud && at % 3 === 0 && /\S/.test(L[at]) && document.visibilityState === 'visible') voice(who, 1, at); setN(at + 1) }, /[ ,.!?…]/.test(L[at - 1] || 'x') ? 90 : 34); return () => clearTimeout(id) }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  return at >= L.length ? <EmoText text={text} size={13} /> : <><EmoText text={L.slice(0, at).join('')} size={13} /><span className="opacity-0" aria-hidden><EmoText text={L.slice(at).join('')} size={13} /></span></>
}
/** town chat: villagers, the party and you talk back and forth, line by line, built from your real day; tap to move on */
export function TownTalk({ rpg, className = '' }) {
  const setUi = useStore((s) => s.setUi)
  const R = useRef(rpg); R.current = rpg
  const [st, setSt] = useState({ order: null, c: 0, l: 0 }), [all, setAll] = useState(null), [end, setEnd] = useState(null), ear = useRef(true)
  const chats = townChats(rpg)
  const S = speakers(rpg)
  // a shuffled order, conversations from your real day first
  const order = st.order && st.order.length === chats.length ? st.order : chats.map((x, i) => [i, x.w + Math.random() * 1.5]).sort((a, b) => b[1] - a[1]).map(([i]) => i)
  const cur = chats[order[st.c % Math.max(1, order.length)]]
  const step = () => setSt((s0) => {
    const o = s0.order && s0.order.length === chats.length ? s0.order : order
    const c = chats[o[s0.c % o.length]]
    return c && s0.l + 1 < c.lines.length ? { order: o, c: s0.c, l: s0.l + 1 } : { order: o, c: s0.c + 1, l: 0 }
  })
  const line = cur?.lines[Math.min(st.l, cur.lines.length - 1)], key = `${st.c}:${st.l}`
  // the next line comes a moment after this one is written out; voices are heard in the first talk after coming in, and whenever he taps
  useEffect(() => { const done = cur && st.l + 1 >= cur.lines.length, long = letters(line?.[1] || '').length * 38; const id = setTimeout(() => { if (done) ear.current = false; step() }, long + (done ? 5200 : 1700)); return () => clearTimeout(id) }, [st.c, st.l, chats.length]) // eslint-disable-line
  const tap = () => { ear.current = true; if (end !== key && all !== key) setAll(key); else step() }
  useEffect(() => { if (line) setUi({ townTalk: { who: line[0], text: line[1], at: Date.now() } }) }, [line?.[1]]) // eslint-disable-line
  useEffect(() => () => setUi({ townTalk: null }), []) // eslint-disable-line
  if (!cur) return null
  const full = motionOn().full
  const shown = cur.lines.slice(0, st.l + 1)
  return (
    <button onClick={tap} className={`w-full text-left space-y-1 ${className}`} data-testid="town-talk" data-typed={end === key ? 1 : 0}>
      {shown.slice(-3).map(([who, text], i, arr) => {
        const sp = S[who] || S.hero, hero = who === 'hero', last = i === arr.length - 1
        return (
          <div key={`${st.c}:${shown.length - arr.length + i}`} className={`flex items-end gap-2 ${hero ? 'flex-row-reverse' : ''} ${last ? 'anim-pop' : 'opacity-60'}`}>
            <span className={`relative shrink-0 ${last && full ? 'talk-face' : ''}`}><Portrait sprite={sp.sprite} size={34} />{last && <i key={key} className={`talk-mood ${hero ? 'l' : ''} ${full ? '' : 'still'}`} aria-hidden><Emo e={MOODS[moodOf(text)]} size={15} /></i>}</span>
            <div className={`max-w-[80%] px-2 py-1 text-[12px] leading-snug border-2 border-slate-800 ${hero ? 'bg-emerald-50' : 'bg-white'}`}><b className="text-[10px] text-teal-700 block">{sp.name}</b>{last ? <Typed key={key} text={text} who={who} all={all === key} loud={ear.current} onEnd={() => setEnd(key)} /> : <EmoText text={text} size={13} />}</div>
          </div>
        )
      })}
      <div className="flex justify-end text-slate-400" title="แตะเพื่อคุยต่อ" aria-label="แตะเพื่อคุยต่อ"><MessageCircle size={13} /></div>
    </button>
  )
}

/* ---------- money chips ---------- */
export function FiatChip({ v, className = '' }) { return <span className={`px-chip text-emerald-700 ${className}`} title="FIAT — หาง่าย แต่เฟ้อ"><PxIcon name="em_fiat" size={15} /> <b className="num">{Math.round(v).toLocaleString()}</b></span> }
export function GoldChip({ v, className = '' }) { return <span className={`px-chip text-amber-600 ${className}`} title="GOLD — หายาก ไม่เฟ้อ"><PxIcon name="em_gold" size={15} /> <b className="num">{Math.round(v).toLocaleString()}</b></span> }
export function Wallet({ rpg }) { return <><FiatChip v={rpg.fiat} /><GoldChip v={rpg.gold} /></> }

/** Home-page version: the living town, wallet and the daily collect, one card. */
export function TownHomeCard({ rpg, onOpen }) {
  const T = rpg.town
  const theme = useActiveTheme()
  const showToast = useStore((s) => s.showToast)
  const party = rpg.party.filter((p) => p.joined && p.id !== 'knight').map((p) => p.id)
  const world = sceneWorld(rpg)
  const W = { storm: '⛈️', rain: '🌧️', fog: '🌫️', cloud: '☁️', sun: '☀️', leaves: '🍂' }
  return (
    <section className="px-card overflow-hidden" data-testid="home-town">
      <div className="px-3 pt-3 pb-2 flex items-center gap-2">
        <button onClick={onOpen} className="flex-1 min-w-0 text-left">
          <div className="font-bold text-sm">My Town <span className="px-font text-[9px] text-teal-600">LAND {T.landLv}</span> <span className="text-[11px] font-semibold text-slate-600">{T.land.name}</span></div>
          <div className="text-[11px] text-slate-500 truncate"><EmoText size={12} text={(rpg.world.event ? `${rpg.world.event.emoji} ${rpg.world.event.name} · ` : '') + (rpg.world.wx ? `${W[rpg.world.weather] || ''} ${weatherTH(rpg.world.weather)}${rpg.world.temp != null ? ` ${Math.round(rpg.world.temp)}°` : ''} · ` : '')} /><Emo e={rpg.rank.emoji} size={16} /> {rpg.rank.name}</div>
        </button>
        <Wallet rpg={rpg} />
      </div>
      <div onClick={onOpen} className="cursor-pointer relative">
        <CoinBubbles rpg={rpg} />
        <TownScene town={T} party={party} pet={rpg.pet.sprite} pets={rpg.idlePets} hue={rpg.skin?.hue || 0} dark={theme === 'pixel-night'} fill world={world} traces={rpg.traces} extra={sceneExtra(rpg)} growth={rpg.growth} />
      </div>
      <RaidDoor rpg={rpg} />
      <FeastDoor rpg={rpg} />
      <TodayTraces rpg={rpg} compact className="px-3 py-1.5 border-t-2 border-slate-800" />
      <TownTalk rpg={rpg} className="px-3 py-1.5 border-t-2 border-slate-800/10" />
      <div className="px-3 py-2.5 flex items-center gap-2 border-t-2 border-slate-800 text-xs">
        <span className="flex-1 min-w-0 truncate text-slate-600"><EmoText size={13} text={rpg.collectReady ? `🧺 รายได้เมืองสะสม ${rpg.collectDays} วัน (+${rpg.collectAmount} FIAT)` : '🧺 รายได้เมืองสะสมทุกวันที่คุณทำอะไรสักอย่าง'} /></span>
        <button className={`${btn} bg-emerald-700 text-white`} disabled={!rpg.collectReady} onClick={() => { const r = rpg.collect(); if (r) { showToast(`🧺 +${r.fiat} FIAT`); rewardPop({ title: 'เก็บรายได้เมือง!', items: [{ k: 'em_fiat', v: `+${r.fiat}` }], sound: 'win' }) } }} data-testid="home-collect">เก็บ</button>
        <button className={`${btn} bg-white`} onClick={onOpen}>GO TO TOWN</button>
      </div>
    </section>
  )
}
