/* The card duel room (looks only, DECISION_LOG #122): everybody sits at a table of his own, packs and rank medals are pictures. No rule, price or odd lives here. */
import { Actor } from './GameScene'
import { DuelCard } from './DuelCard'
import { faceArt, tableOf } from './DuelBoard'

const PACK = { all: 'all', town: 'town', tarot: 'tarot', 'r:ทุ่งหญ้า': 'meadow', 'r:ป่าลึก': 'forest', 'r:เหมือง': 'mine', 'r:ทะเลทราย': 'desert', 'r:หิมะ': 'snow', 'r:ภูเขาไฟ': 'volcano', 'r:หนองน้ำ': 'swamp', 'r:ปราสาทเงา': 'castle', 't:มนุษย์': 'human', 't:สัตว์ป่า': 'beast', 't:อสูร': 'demon', 't:ภูตและวิญญาณ': 'ghost' }
export const packArt = (line) => (PACK[line] ? `./sprites/big/pack_${PACK[line]}.png` : null)
/** a url inside a CSS variable needs its whole address */
export const cssUrl = (u) => `url("${new URL(u, document.baseURI).href}")`
const tableBg = (s) => { const t = tableOf(s); return cssUrl(t ? `./sprites/big/tabl_${t}.png` : './sprites/duel_board2.png') }

/** a rank medal, 0 bronze … 4 legend */
export const Medal = ({ rank, size = 34 }) => <span className="du-medal shrink-0" aria-hidden="true" style={{ width: size, height: size, backgroundImage: 'url("./sprites/big/ranks.png")', backgroundPosition: `${rank * 25}% 0` }} />
const Pips = ({ n }) => <span className="du-pips" aria-hidden="true">{[1, 2, 3, 4].map((k) => <i key={k} data-on={k <= n ? 1 : 0} />)}</span>

/** one opponent at his table */
export function FoeTile({ who, name, sub, level, levelName, setup, picked, note, ...rest }) {
  return (
    <button type="button" className="du-foe" data-on={picked ? 1 : 0} style={{ '--t': tableBg(setup) }} {...rest}>
      <span className="du-foe-top"><Actor who={who} size={58} face="left" /></span>
      <span className="du-foe-txt"><b>{name}</b><span>{sub}</span><span className="du-foe-lv"><Pips n={level} />{levelName}</span>{note && <span className="du-foe-note">{note}</span>}</span>
    </button>)
}

/** the two who are about to play, over the table they will play at; the start button is part of it */
export function Versus({ foe, setup, leader, hi, info, children }) {
  return (
    <div className="du-vs" style={{ '--t': tableBg(setup) }} data-testid="duel-versus">
      {foe ? <div className="du-vs-row" key={foe.name}>
        <span className="du-vs-me">{leader ? <DuelCard id={leader} size={50} as="div" /> : <Actor who="hero" size={52} />}<b>เรา</b></span>
        <span className="du-vs-mid"><em>VS</em>{hi && <q>{hi}</q>}{info && <span>{info}</span>}</span>
        <span className="du-vs-foe">{faceArt(foe.sprite) ? <i className="duel-face" style={{ width: 64, height: 64, backgroundImage: `url("${faceArt(foe.sprite)}")` }} /> : <Actor who={foe.sprite} size={64} face="left" />}<b>{foe.name}</b></span>
      </div> : <div className="du-vs-none">เลือกคู่ดวลจากโต๊ะด้านบน</div>}
      {children}
    </div>)
}
