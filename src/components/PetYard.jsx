/** ลานเล่นกับสัตว์เลี้ยง (owner 23 Dec 2026): stroke it, throw the ball, give a snack. A full heart bar makes it cheerful for the day (party.PET_JOY). */
import { SHEETS } from '../lib/spriteSheets'
import { useEffect, useRef, useState } from 'react'
import { motionOn, floatText, burst } from '../lib/juice'
import { sfx } from '../lib/sfx'
import { Emo } from './px'
import { petPerkOf } from '../lib/party'
import { joyMul, joyNext, benchOf, ITEMS } from '../lib/bench'
import { todayBkk } from '../lib/bkkDate'

const GROUND = 0.8, NEED = 100, MAP_LINE = 0.76
export default function PetYard({ rpg }) {
  const box = useRef(null), pet = useRef(null), ball = useRef(null), sh = useRef(null), S = useRef(null), happy = !!rpg.petJoy
  const [joy, setJoy] = useState(happy ? NEED : 0), [mode, setMode] = useState('ball'), [say, setSay] = useState('')
  const jr = useRef(joy), done = useRef(happy), act = useRef(rpg.petHappy), snack = rpg.farm.bag?.fruit || 0
  act.current = rpg.petHappy
  const days = rpg.farm.petJoyN || 0, mul = joyMul(happy ? days : days + 1), nx = joyNext(days), was = petPerkOf(rpg.petId, rpg.petStage, false), now = petPerkOf(rpg.petId, rpg.petStage, mul), bn = benchOf(rpg.farm), want = ITEMS[bn.got.petWant] ? bn.got.petWant : 'core', helped = bn.got.petRun === todayBkk()
  const gain = (n) => {
    if (done.current) return
    jr.current = Math.min(NEED, jr.current + n); setJoy(jr.current)
    if (jr.current >= NEED) { done.current = true; const g = act.current(); sfx('levelup'); if (g?.gift) setTimeout(() => floatText(box.current, `คาบ${ITEMS[g.gift].th}มาให้ 1 ชิ้น`, { color: '#a5f3fc', size: 18 }), 700); floatText(box.current, 'อารมณ์ดีทั้งวัน!', { color: '#fde047', size: 22, crit: true }); burst(pet.current, { n: 40, colors: ['#fb7185', '#fde047', '#fff'], spread: 120 }) }
  }
  const RUN = SHEETS[`${rpg.pet.sprite}_run`], legs = useRef(null) // the running strip shows while it moves
  const love = (n, e = '❤️') => { for (let k = 0; k < n; k++) setTimeout(() => floatText(pet.current, e, { size: 20, dy: 56 }), k * 110) }
  useEffect(() => {
    const st = (S.current = { x: 0.3, y: 0, vy: 0, dir: 1, go: null, rest: 1, ball: null, carry: false, t: 0, spin: 0, wag: 0 }); let raf, last = performance.now()
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; const r = box.current; if (!r) return
      const w = r.clientWidth, h = r.clientHeight, gy = h * GROUND, full = motionOn().full; st.t += dt
      if (st.w !== w) { st.w = w; const ih = Math.max(h, w * 0.6); r.style.backgroundPosition = `50% ${(GROUND * h - MAP_LINE * ih).toFixed(0)}px` } // the grass line of the picture sits under its feet
      const b = st.ball
      if (b && !st.carry) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 1500 * dt; if (b.y > gy) { b.y = gy; if (Math.abs(b.vy) > 90) sfx('tap'); b.vy *= -0.5; b.vx *= 0.7; if (Math.abs(b.vy) < 60) { b.vy = 0; b.vx *= 0.9 } } if (b.x < 14 || b.x > w - 14) { b.vx *= -0.6; b.x = Math.max(14, Math.min(w - 14, b.x)) } if (b.y > gy - 46) st.go = { x: b.x / w, fast: true, why: b.food ? 'food' : 'ball' } }
      if (st.carry) { b.x = st.x * w + st.dir * 22; b.y = gy - 16 - st.y }
      if (st.go) {
        const d = st.go.x - st.x, sp = (st.go.fast ? 0.85 : 0.16) * dt
        if (Math.abs(d) < 0.03) {
          const why = st.go.why; st.go = null
          if (why === 'ball' && b) { st.carry = true; sfx('catch'); st.vy = 240; st.go = { x: 0.12, fast: true, why: 'back' } }
          else if (why === 'food' && b) { st.ball = null; st.rest = 1.2; sfx('bite'); love(4); setSay('อร่อยจัง!'); gain(26) }
          else if (why === 'back') { st.carry = false; st.ball = null; st.rest = 0.8; st.vy = 300; love(3); setSay('คาบมาให้แล้ว!'); sfx('pickup'); gain(20) }
          else st.rest = 0.8 + Math.random() * 2.2
        } else { st.dir = d > 0 ? 1 : -1; st.x += Math.sign(d) * Math.min(Math.abs(d), sp) }
      } else if ((st.rest -= dt) <= 0) st.go = { x: 0.12 + Math.random() * 0.76 }
      st.y += st.vy * dt; st.vy -= 1100 * dt; if (st.y < 0) { st.y = 0; st.vy = 0 }
      const run = !!st.go, hop = run && full ? Math.abs(Math.sin(st.t * (st.go.fast ? 17 : 8))) * (st.go.fast ? 9 : 4) : 0, tilt = run && full ? Math.sin(st.t * (st.go.fast ? 17 : 8)) * 5 : 0, sq = run || !full ? 1 : 1 + Math.sin(st.t * 3) * 0.03
      if (pet.current) pet.current.style.transform = `translate(${st.x * w - 40}px,${gy - 76 - st.y - hop}px) scaleX(${st.dir}) rotate(${tilt}deg) scaleY(${sq})`
      if (legs.current) { legs.current.style.opacity = run ? 1 : 0; if (legs.current.previousSibling) legs.current.previousSibling.style.opacity = run ? 0 : 1; if (run) legs.current.style.backgroundPosition = `${((Math.floor(st.t * (st.go.fast ? 16 : 9)) % 6) / 5) * 100}% 0` }
      if (sh.current) sh.current.style.transform = `translate(${st.x * w - 26}px,${gy - 5}px) scale(${Math.max(0.5, 1 - (st.y + hop) / 90)})`
      if (ball.current) { ball.current.style.opacity = st.ball ? 1 : 0; if (st.ball) { st.spin += (st.ball.vx || 0) * dt * 3; ball.current.style.transform = `translate(${st.ball.x - 13}px,${st.ball.y - 26}px) rotate(${st.spin}deg)`; ball.current.dataset.food = st.ball.food ? 1 : 0 } }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [])
  const toss = (e) => {
    const st = S.current, r = box.current.getBoundingClientRect(); if (!st || st.ball) return
    const food = mode === 'snack'; if (food && !rpg.petSnack()) { setMode('ball'); return }
    const x = Math.max(24, Math.min(r.width - 24, e.clientX - r.left)), T = 0.62, x0 = r.width * 0.06, y0 = r.height * 0.62
    st.ball = { x: x0, y: y0, vx: (x - x0) / T, vy: -(1500 * T) / 2 + (r.height * GROUND - y0) / T, food }; st.dir = 1; setSay(''); sfx('whoosh')
  }
  const pat = (e) => { e.stopPropagation(); const st = S.current; if (st.y < 2) st.vy = 220; love(1 + Math.floor(Math.random() * 2)); sfx('tap'); setSay(['ชอบเลย', 'ตรงนั้นแหละ', 'อีก ๆ', 'หุ ๆ'][Math.floor(Math.random() * 4)]); gain(5) }
  return (
    <div className="pty" data-testid="pet-yard">
      <div className="pty-box" ref={box} onPointerDown={toss} style={{ backgroundImage: 'url(./sprites/map_meadow.png)' }} data-testid="pet-field">
        <i className="pty-sh" ref={sh} /><button type="button" className="pty-pet" ref={pet} onPointerDown={pat} aria-label={`ลูบ${rpg.pet.name}`} data-testid="pet-pat"><img src={`./sprites/${rpg.pet.sprite}.png`} alt="" draggable="false" />{RUN && <i className="pty-run" ref={legs} style={{ backgroundImage: `url(./sprites/${rpg.pet.sprite}_run.png)`, backgroundSize: `${RUN.n * 100}% 100%` }} />}</button>
        <span className="pty-ball" ref={ball} aria-hidden="true"><i /></span>
        {say && <span className="pty-say">{say}</span>}
      </div>
      <div className="pty-bar" role="img" aria-label={`ความสุข ${joy} จาก ${NEED}`} data-full={joy >= NEED ? 1 : 0}><Emo e="❤️" size={20} /><i><u style={{ width: `${joy}%` }} /></i><b data-testid="pet-joy">{joy >= NEED ? 'อารมณ์ดีทั้งวัน' : `${joy}%`}</b></div>
      <div className="pty-tools">{[['ball', '⚾', 'โยนบอล'], ['snack', '🍎', `ผลไม้ป่า ${snack}`]].map(([k, e, l]) => <button key={k} type="button" aria-pressed={mode === k} disabled={k === 'snack' && !snack} onClick={() => setMode(k)} data-testid={`pet-tool-${k}`}><Emo e={e} size={22} />{l}</button>)}</div>
      <div className="pty-gain" data-on={happy ? 1 : 0} data-testid="pet-gain">
        <b>{happy ? 'วันนี้ได้แล้ว' : 'หัวใจเต็มแล้วได้'}</b>
        <span><Emo e="🐾" size={18} /><s>{was.text.split(': ')[1]}</s><i>→</i><u>{now.text.split(': ')[1]}</u></span>
        <span><Emo e={ITEMS[want].e} size={18} />คาบของมาให้วันละ 1 ชิ้น<select value={want} onChange={(e) => rpg.petWant(e.target.value)} aria-label="ของที่อยากให้คาบ" data-testid="pet-want">{Object.entries(ITEMS).map(([k, x]) => <option key={k} value={k}>{x.th}</option>)}</select></span>
        <span><Emo e="🎮" size={18} />{happy && helped ? 'วันนี้ช่วยในลานเกมแล้ว 1 รอบ' : 'พาไปช่วยในลานเกมได้ 1 รอบ เริ่มพร้อมของขวัญ 1 อย่าง'}</span>
        <small>{nx ? `เล่นจนเต็มมาแล้ว ${days} วัน อีก ${nx.days} วัน ความสามารถเพิ่มเป็น ×${nx.mul}` : `เล่นจนเต็มมาแล้ว ${days} วัน สนิทกันสูงสุดแล้ว ×${joyMul(days)}`}</small>
      </div>
      {!happy && <p>แตะตัวเพื่อลูบ แตะพื้นเพื่อโยน</p>}
    </div>
  )
}
