/** A scene of the story: who speaks stands on the map's edge, one line at a time, skippable. Lines are private data. */
import { useEffect, useRef, useState } from 'react'
import { Mon } from './shared'
import Hero, { Ico } from './Hero'
import { sfx } from '../../lib/sfx'
import { shake, motionOn } from '../../lib/juice'

export default function Talk({ lines, people, img, look, stage, fill = {}, onEnd, title }) {
  const [i, setI] = useState(0), [n, setN] = useState(0), box = useRef(null)
  const put = (t) => t.replace(/\{(\w+)\}/g, (m, k) => fill[k] ?? '')
  const L = lines[i], cue = L?.[0] === '!', text = L && !cue ? put(L[1]) : '', who = L?.[0]
  // a wide picture stays behind the words until another cue takes it away
  const pic = lines.slice(0, i + 1).filter((l) => l[0] === '!' && l[1].startsWith('pic')).at(-1)?.[1], still = cue && L[1].startsWith('pic')
  const go = (to) => { if (to >= lines.length) onEnd(); else setI(to) }
  // a cue is a moment, not a line: show it and go on
  useEffect(() => { if (!cue) return; if (still) { if (L[1] !== 'picoff') sfx('magic'); const t = setTimeout(() => go(i + 1), L[1] === 'picoff' ? 60 : 2400); return () => clearTimeout(t) } if (L[1] === 'bell') { sfx('gong'); setTimeout(() => sfx('gong'), 420); setTimeout(() => sfx('gong'), 900); shake(box.current, 1) } else sfx(L[1] === 'train' ? 'rumble' : L[1] === 'song' ? 'magic' : L[1] === 'horn' ? 'win' : 'open'); const t = setTimeout(() => go(i + 1), L[1] === 'train' ? 3600 : L[1] === 'bell' ? 1500 : 1300); return () => clearTimeout(t) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setN(0); if (cue || !text) return; if (!motionOn().on) { setN(999); return } const t = setInterval(() => setN((x) => { if (x >= text.length) clearInterval(t); else if (who !== '-' && x % 6 === 0) sfx('blip'); return x + 2 }), 28); return () => clearInterval(t) }, [i, text, cue])
  const next = () => { if (still) return go(i + 1); if (cue) return; if (n < text.length) { setN(999); return } sfx('tap'); go(i + 1) }
  useEffect(() => { const k = (e) => { if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) next() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) })
  const p = people[who], last = [...lines.slice(0, i)].reverse().find((x) => people[x[0]] && people[x[0]].sha256), other = p?.sha256 ? p : last && people[last[0]]
  return <div className="dw-talk" ref={box} onClick={next} role="dialog" aria-label={title || 'เนื้อเรื่อง'} data-testid="dw-talk" data-i={i}>
    {pic && pic !== 'picoff' && <div key={pic} className="dw-pic" style={{ backgroundImage: `url(./sprites/dw_${pic}.png)` }} aria-hidden="true" data-testid="dw-pic" />}
    <button type="button" className="dg-chip skip" onClick={(e) => { e.stopPropagation(); onEnd() }} data-testid="dw-skip">ข้าม ▸▸</button>
    {title && i === 0 && <b className="ttl">{title}</b>}
    {cue && L[1] === 'train' && <div className="train" aria-hidden="true"><img src="./sprites/dw_train.png" alt="" /></div>}
    {cue && L[1] === 'ticket' && <Ico id="k_ticket" size={150} className="big" />}
    {cue && L[1] === 'song' && <Ico id="k_harp" size={150} className="big ringing" />}
    {cue && L[1] === 'clock' && <Ico id="c_cog" size={150} className="big ringing" />}
    {cue && L[1] === 'horn' && <Ico id="c_post" size={150} className="big ringing" />}
    {cue && L[1] === 'bell' && <Ico id="c_bell" size={150} className="big ringing" />}
    <div className={`cast ${pic && pic !== 'picoff' && (cue || who === '-') ? 'off' : ''}`}><span className={who === 'me' ? 'on' : ''}><Hero look={look} stage={stage} size={132} /></span>{other && <span className={p && who !== 'me' ? 'on' : ''}><Mon sha={other.sha256} img={img} size={other.human ? 148 : 120} still /></span>}</div>
    {!cue && <div className={`say ${who === '-' ? 'nar' : ''}`}><b>{who === 'me' ? 'คุณ' : p?.name || ''}</b><p data-testid="dw-line">{text.slice(0, n)}<span className="ghost">{text.slice(n)}</span></p><i>▼</i></div>}
  </div>
}
