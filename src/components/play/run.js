/**
 * The frame of the new games: one canvas, one thumb, no pages before the play. The view knows how to draw and to react;
 * rules are in lib/play. Gifts and the end card are plain HTML on top, so they can be read and tapped easily.
 * goal: a short run for an activity: { tx, gain, quit, grade(s) } and one result; without it the run is free and starts again at a tap.
 * settle(s, r | null) → what the run gave (bench.js), shown on the end card · roll(): pays a crystal shard for another draw of gifts
 * word: () => a question or null, told(q, ok) saves the answer; it comes before a gift, never while something moves.
 */
import './play.css'
import { makeFx, icon, text, words } from '../arcade/paint'
import { DT } from '../../lib/play/kit'
import { partner, reroll } from '../../lib/play/outfit'
import { pushTheme, setHeat, refreshMusic, musicOn } from '../../lib/music'
import { sfx, sfxOn } from '../../lib/sfx'
import { readMotionPref } from '../activity/motion'
import { useStore } from '../../store'
import { overlay, finale, begin, held as waits, gain, grey, countUp, starsIn } from './juice'
import { freshShow } from './show'
import { warmFx } from '../arcade/paint'
import { sectionsOf, sheetEl, keysEl, pips } from './side'

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
export function play(host, view, { best = 0, onEnd, onHome, opt = {}, seed = null, goal = null, look = {}, word = null, told = null, pause = false, settle = null, roll = null, brought = null } = {}) {
  const root = el('div', 'pl'), cv = el('canvas', 'pl-c'), top = el('div', 'pl-top'), g = cv.getContext('2d'); root.append(cv, top)
  // PC: what he has stands beside the field, so nothing has to be opened · phone: behind the bag button
  const side = el('aside', 'pl-side'), card = el('div', 'pl-card'); side.dataset.testid = 'pl-side'; card.hidden = true; const slot = el('div', 'pl-slot'), list0 = el('div'); side.append(slot, list0); host.append(side, root); root.append(card); let wide = null, sig = ''
  warmFx(); document.activeElement?.blur?.() // the button that opened the game keeps no focus: Space or Enter would press it again under the game
  const calm = !!readMotionPref().reduced, V = { pc: !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches, w: 0, h: 0, k: 1, t: 0, slow: 0, calm, fx: makeFx(calm), best, first: true, look, goal }
  let s, raf = 0, last = 0, acc = 0, ov = null, dead = false, pops = [pushTheme(view.theme)]
  const btn = (label, title, fn) => { const b = el('button', 'pl-ib', ''); b.title = title; b.setAttribute('aria-label', title); const c = el('canvas'); c.width = c.height = 26; b.append(c); const paint = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 26, 26); x.imageSmoothingEnabled = false; if (label === 'x') { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(6, 6); x.lineTo(20, 20); x.moveTo(20, 6); x.lineTo(6, 20); x.stroke() } else icon(x, label, 13, 13, 24) }; paint(); setTimeout(paint, 500); b.onclick = () => fn(b); top.append(b); return b }
  // the app keeps both sound switches on the pause card, the try page has one on top
  const ui = () => useStore.getState().ui, setUi = (p) => { useStore.getState().setUi?.(p); refreshMusic() }
  if (!pause) { const m = btn('🔊', 'เปิดหรือปิดเสียง', (b) => { const on = ui().sfx === false; setUi({ sfx: on, music: on }); b.classList.toggle('off', !on); if (on) sfx('click') }); m.classList.toggle('off', ui().sfx === false) }
  const leave = () => { if (s?.over && goal) return; if (s?.over || !pause) return onHome?.(); if (!ov) hold(); else if (choosing()) { V.under = ov; ov = null; hold() } } // also while he chooses a gift: it waits below
  const choosing = () => !!ov && !V.under && !s.over && (s.phase === 'pick' || s.phase === 'fork')
  const bag = btn('🎒', 'ของที่มีและขั้นอัปเกรด', () => { if (!ov && !s?.over) hold(true) }); bag.classList.add('pl-bag'); bag.dataset.testid = 'pl-bag'
  if (onHome || goal) btn('x', pause ? 'พัก' : 'ออก', leave)
  const size = () => { const hw = host.getBoundingClientRect().width, w1 = hw >= 1000; if (w1 !== wide) { wide = w1; side.hidden = !w1; root.dataset.side = w1 ? 1 : 0; sig = '' } const r = root.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); V.w = Math.max(280, r.width); V.h = Math.max(320, r.height); cv.width = Math.round(V.w * d); cv.height = Math.round(V.h * d); V.d = d; view.fit(V) }
  const ro = new ResizeObserver(size); ro.observe(root); ro.observe(host)
  const start = () => { s = view.init(seed ?? `${Date.now()}-${Math.random()}`, typeof opt === 'function' ? opt() : opt); V.words = 0; V.rolls = s.kit?.roll || 0; V.s = s; V.fx = makeFx(calm); V.slow = 0; V.ended = 0; V.intro = V.stamp = V.gain = null; cv.__grey = 0; begin(V, view.ready !== false && !goal?.law); freshShow(V); V.beat = 0; V.lawT = 0; V.lock = goal?.law ? (V.seenLaw ? 1.4 : 600) : 0; V.seenLaw = true; V.shown = false; V.kept = null; V.pressed = null; view.reset?.(V, s); close(); close(); setHeat(0) }
  const close = () => { ov?.remove(); ov = V.under || null; V.under = null }
  /** the pause card: also when the page is left for a moment */
  const hold = (list = false) => {
    V.pid = null; view.cancel?.(V, s); ov = el('div', `pl-ov pl-pause${list ? ' list' : ''}`, `<h2>${list ? 'YOUR ITEMS' : 'PAUSED'}</h2>${goal?.law ? `<p class="sub">${goal.tx}<br>${goal.law}${goal.mission ? `<br>★ ${goal.mission.th}` : ''}</p>` : ''}${goal?.gain ? `<p class="pl-gain">${goal.gain}</p>` : ''}`); const a = el('button', 'pl-go', 'CONTINUE'); a.onclick = () => { sfx('click'); close() }; ov.append(a); a.dataset.testid = 'pl-resume'
    const b = el('button', goal ? 'pl-home' : 'pl-back', goal ? goal.quit : 'EXIT'); b.dataset.testid = 'pl-quit'; b.onclick = () => { if (!goal) onEnd?.(view.result(s)); onHome?.() }; ov.append(b)
    const row = el('div', 'pl-snd'); for (const [k, t] of [['sfx', 'Sound'], ['music', 'Music']]) { const c = el('button', 'pl-sw'), draw = () => { const on = k === 'sfx' ? sfxOn(ui()) : musicOn(ui()); c.textContent = `${t} ${on ? 'ON' : 'OFF'}`; c.dataset.on = on ? 1 : 0 }; c.onclick = () => { setUi({ [k]: k === 'sfx' ? !sfxOn(ui()) : !musicOn(ui()) }); draw(); sfx('click') }; draw(); row.append(c) } ov.append(row)
    const sh = sheetEl([...(wide ? [] : sectionsOf(s, view, V, brought?.())), ...(view.book?.(s) || [])], pic); sh.hidden = !sh.childNodes.length; sh.dataset.testid = 'pl-sheet'; if (list) ov.insertBefore(sh, a); else ov.append(sh); if (V.pc && !wide && view.keys) ov.insertBefore(keysEl(view.keys), sh.nextSibling); root.append(ov); ov.scrollTop = 0
  }
  /** the panel beside the field and the card of what is chosen now: drawn again only when something changed */
  let look0 = 0
  const refresh = () => {
    const C = ov ? null : view.card?.(s, V), ck = C ? C.key : ''; if (card.dataset.k !== ck + wide) { card.dataset.k = ck + wide; const at = wide ? slot : card; slot.replaceChildren(); card.replaceChildren(); card.hidden = !C || wide; if (C) at.append(C.node()) } if (C && !wide) { card.style.top = C.top ? '56px' : 'auto'; card.style.bottom = C.top ? 'auto' : `${Math.max(8, V.h - (V.fy || V.h) + 8)}px` }
    if (V.t - look0 < 0.25) return; look0 = V.t; const l = sectionsOf(s, view, V, brought?.()), k = JSON.stringify(l, (q, v) => (q === 'node' ? undefined : v)); if (k === sig) return; sig = k
    bag.dataset.n = Object.keys(s.boons || {}).length || ''; if (!wide) return; const top0 = side.scrollTop; list0.replaceChildren(sheetEl(l, pic)); if (view.keys) list0.append(keysEl(view.keys)); side.scrollTop = top0
  }
  /** a word he is learning, before the gifts: the right meaning adds a fourth gift */
  const ask = (q) => {
    ov = el('div', 'pl-ov'); ov.dataset.testid = 'pl-word'; const h = el('h2', 'pl-word'); h.textContent = q.show; if (!q.rev && q.lang) h.lang = q.lang; const p = el('p', 'sub', 'ตอบถูก ได้ของขวัญให้เลือกเพิ่ม 1 อย่าง'), box = el('div', 'pl-opts'); let done = false; const at = performance.now()
    q.opts.forEach((o) => { const b = el('button', 'pl-opt'); b.textContent = o; b.dataset.ok = o === q.ans ? 1 : 0; b.onclick = () => { if (done || performance.now() - at < 350) return; done = true; const ok = o === q.ans; told?.(q, ok); sfx(ok ? 'perfect' : 'error'); for (const c of box.children) c.dataset.st = c.dataset.ok === '1' ? 'good' : c === b ? 'bad' : ''; if (ok) { const B = view.boons, l = Object.keys(B).filter((k) => !B[k].mix && !B[k].curse && !s.offer.includes(k) && (s.boons[k] || 0) < (B[k].max || 99) && (!view.fits || view.fits(s, k))); if (l.length) s.offer.push(l[Math.floor(Math.random() * l.length)]) } setTimeout(() => { if (dead) return; close(); gifts() }, ok ? 650 : 1600) }; box.append(b) }); ov.append(h, p, box); root.append(ov)
  }
  /** two or three ways on: the fork in the road, the next room */
  const fork = () => {
    const [ft, fs] = view.forkLine?.(s) || ['CHOOSE A PATH', 'เลือกทางที่จะไปต่อ']; ov = el('div', 'pl-ov', `<h2>${ft}</h2>${fs ? `<p class="sub">${fs}</p>` : ''}`); ov.dataset.testid = 'pl-fork'; const box = el('div', 'pl-gifts'); ov.append(box); let ready = false; setTimeout(() => { ready = true }, 260)
    s.ways.forEach((k, i) => { const W = view.ways[k], b = el('button', 'pl-gift pl-way'); b.append(pic(W.e), el('div', '', `<b>${W.th}</b><span>${W.d}</span>`)); b.onclick = () => { if (!ready || !ov) return; sfx('click'); close(); view.chooseWay(s, i) }; box.append(b) }); root.append(ov)
  }
  const pic = (e) => { const c = el('canvas'); c.width = c.height = 64; const paint = () => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 64, 64); icon(x, e, 32, 32, 64) }; paint(); setTimeout(paint, 300); return c }
  /** what the run gave, as a row of pictures */
  const given = (h) => {
    if (!h) return null; const d = el('div', 'pl-got'); d.dataset.testid = 'pl-got'; if (h.fresh) { const p = el('p', 'pl-star', `<span>${'<i>★</i>'.repeat(h.fresh)}</span> ได้ดาวใหม่ ${h.fresh} ดวง`); d.append(p); starsIn(p, h.fresh, 0.9) }
    if (h.shards != null) { const n = h.shards, r = el('div', `pl-drop${n ? ' on' : ''}${calm ? ' calm' : ''}`); r.dataset.testid = 'pl-drop'; r.dataset.n = n; r.dataset.t = n >= 5 ? 3 : n >= 3 ? 2 : n ? 1 : 0; r.append(pic('💠'), el('div', '', n ? `<b>+${n}</b><span>เศษอุปกรณ์ · มีทั้งหมด ${h.total.toLocaleString()}</span>` : `<b>NO DROP</b><span>${h.won ? 'รอบนี้เศษอุปกรณ์ไม่ดรอป เล่นอีกได้ไม่จำกัด' : 'ต้องผ่านก่อน เศษอุปกรณ์ถึงจะมีโอกาสดรอป'}</span>`)); d.append(r); if (n) setTimeout(() => { if (!dead) sfx(n >= 4 ? 'levelup' : 'coin') }, 520) }
    if (h.rows?.length) { const r = el('div', 'pl-gots'); for (const [e, t] of h.rows) { const q = el('span'); q.append(pic(e), el('i', '', t)); r.append(q) } d.append(r) }
    if (h.only) return d
    d.append(el('small', '', h.rows?.length ? `ของอื่นวันนี้เก็บได้อีก ${h.left} รอบ · เศษอุปกรณ์ไม่จำกัด` : 'ของอื่นวันนี้เก็บครบแล้ว · เศษอุปกรณ์ยังได้ทุกรอบ')); return d
  }
  const gifts = () => {
    if (word && V.words < 2 && s.asked !== s.offer) { s.asked = s.offer; const q = word(); if (q) { V.words++; ask(q); return } }
    const B = view.boons; ov = el('div', 'pl-ov', `<h2>CHOOSE A GIFT</h2><p class="sub">เลือกได้ 1 อย่าง · ${view.giftLine(s)}</p>`); const box = el('div', 'pl-gifts'); ov.append(box); let ready = false; setTimeout(() => { ready = true }, 260)
    s.offer.forEach((k, i) => { const b = el('button', `pl-gift${B[k].mix ? ' mix' : B[k].curse ? ' curse' : ''}`), n = s.boons[k] || 0, pr = B[k].mix ? null : partner(s, B, k); b.append(pic(B[k].e), el('div', '', `<b>${B[k].th}${B[k].mix ? '<i>FUSION!</i>' : B[k].curse ? '<i>CURSED</i>' : ''}</b><span>${B[k].d}</span>${pr ? `<em${pr.ready ? ' class="on"' : ''}>${pr.ready ? 'ครบคู่ กลายเป็น' : `เข้าคู่กับ ${B[pr.other].th} =`} ${B[pr.mix].th}</em>` : ''}`)); if (!B[k].mix && !B[k].curse) { const mx = B[k].max || 0, st = el('p', 'pl-step'); if (mx > 1) st.append(pips(n + 1, mx)); st.append(document.createTextNode(mx === 1 ? 'มีได้ครั้งเดียว' : mx ? (n ? `ขั้น ${n} → ${n + 1} จาก ${mx}` : `ขั้น 1 จาก ${mx}`) : n ? `มีแล้ว ${n} → ${n + 1} เพิ่มได้เรื่อย ๆ` : 'เพิ่มได้เรื่อย ๆ')); if (mx > 1 && n + 1 >= mx) st.append(el('em', '', 'เต็มเลย')); b.lastChild.append(st) } if (V.pc) b.append(el('kbd', 'pl-num', `${i + 1}`)); b.onclick = () => { if (!ready || !ov) return; flyIn(b.querySelector('canvas')); close(); view.choose(s, i); if (B[k].mix) gain(V, B[k].e, B[k].th, B[k].d, 'FUSION!') }; box.append(b) }); if (roll && V.rolls > 0) { const b = el('button', 'pl-roll', `สุ่มใหม่ · เศษผลึก ${V.rolls}`); b.dataset.testid = 'pl-roll'; b.onclick = () => { if (!ready || !ov || !roll()) return; V.rolls--; s.asked = null; sfx('magic'); close(); reroll(s, B, view.fit0?.(s)); s.asked = s.offer; gifts() }; ov.append(b) } const lv = view.leave?.(s); if (lv) { const b = el('button', 'pl-home', lv); b.onclick = () => { if (!ready || !ov) return; close(); view.goHome(s) }; ov.append(b) } root.append(ov)
  }
  /** what he chose flies into the bag, and the number on the bag jumps */
  const flyIn = (c) => {
    const to = wide ? side : bag; if (!c || calm || window.__play?.bot) return; const a = c.getBoundingClientRect(), b = to.getBoundingClientRect(), r = root.getBoundingClientRect(), q = el('canvas', 'pl-fly'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); const x = a.left - r.left, y = a.top - r.top, tx = b.left + Math.min(b.width / 2, 60) - r.left - 24, ty = b.top + Math.min(b.height / 2, 60) - r.top - 24; q.style.cssText = `left:${x}px;top:${y}px`; root.append(q); sfx('whoosh')
    const an = q.animate([{ transform: 'scale(1.1)' }, { transform: `translate(${(tx - x) * 0.45}px,${(ty - y) * 0.3 - 60}px) scale(1.35)`, offset: 0.45 }, { transform: `translate(${tx - x}px,${ty - y}px) scale(.45)` }], { duration: 480, easing: 'ease-in' }); an.onfinish = () => { q.remove(); if (dead) return; sfx('pickup'); bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump') }
  }
  const TONE = { S: '#fde047', A: '#86efac', B: '#7dd3fc', C: '#fdba74', D: '#cbd5e1' }
  /** the end of a run with a goal: a grade and what it was for; one result, no second try */
  /** the result is put away in the very frame the game ends; the card comes a second later (closing the app in between loses nothing) */
  const keep = () => (V.kept ??= (() => { const r = goal.grade(s); return { r, got: settle?.(s, r) || null } })())
  const endGoal = () => {
    const { r, got } = keep(); ov = el('div', 'pl-ov', `<h2>${s.won ? 'STAGE CLEAR!' : 'NOT YET'}</h2><div class="pl-big" style="color:${TONE[r.grade] || '#fff'}">${r.grade}</div>${r.lines.map((l) => `<p class="sub">${l}</p>`).join('')}${goal.mission ? `<p class="sub">${!s.won ? '★' : goal.mission.done(s) ? '✓' : '✗'} Mission: ${goal.mission.th}${!s.won ? ' (นับเมื่อผ่านด่าน)' : ''}</p>` : ''}${got?.say ? `<p class="pl-gain" data-testid="pl-say">${got.say.join('<br>')}</p>` : goal.gain && !goal.again ? `<p class="pl-gain">${goal.gain}</p>` : ''}`); const gv = given(got); if (gv) ov.append(gv); ov.dataset.testid = 'pl-end'; ov.dataset.q = r.q.toFixed(3)
    if (goal.again) { const a = el('button', 'pl-go', s.won ? 'PLAY AGAIN' : 'TRY AGAIN'); a.dataset.testid = 'pl-again'; a.onclick = () => { sfx('click'); start() }; ov.append(a) }
    const go = el('button', goal.again ? 'pl-back' : 'pl-go', goal.back || (goal.again ? 'STAGES' : 'CONTINUE')); go.dataset.testid = 'pl-done'; go.onclick = () => { sfx('click'); onEnd?.(r) }; ov.append(go); root.append(ov); const w8 = countUp(ov, ':scope > .sub', calm); ov.style.setProperty('--slam', `${w8}s`); finale(ov, { won: s.won, calm, wait: w8 }); sfx(r.q >= 0.6 ? 'win' : 'coin')
  }
  const end = () => {
    if (goal) { endGoal(); return }
    const r = view.result(s), nw = r.main > V.best, got = settle?.(s, null) || null; onEnd?.(r); ov = el('div', 'pl-ov', `<h2>${r.title}</h2>${nw && V.best > 0 ? '<div class="pl-new">NEW RECORD!</div>' : ''}<div class="pl-big">${r.main.toLocaleString()}</div><p class="sub">${r.unit}${!nw ? ` · Best ${V.best.toLocaleString()}` : ''}</p><div class="pl-stats">${r.stats.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>`)
    const gv = given(got); if (gv) ov.append(gv); V.best = Math.max(V.best, r.main); const go = el('button', 'pl-go', 'PLAY AGAIN'); go.dataset.testid = 'pl-again'; go.onclick = () => { sfx('click'); start() }; ov.append(go); ov.dataset.testid = 'pl-over'; if (onHome) { const b = el('button', 'pl-back', pause ? 'EXIT' : 'GAMES'); b.dataset.testid = 'pl-quit'; b.onclick = () => onHome(); ov.append(b) } root.append(ov); const w8 = countUp(ov, '.pl-stats > div', calm); ov.style.setProperty('--slam', `${w8}s`); finale(ov, { n: r.main, won: nw && r.main > 0, calm, wait: w8 })
  }
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * V.w) / r.width, y: ((e.clientY - r.top) * V.h) / r.height, mouse: e.pointerType === 'mouse' } }
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType === 'touch') V.pc = false; if (ov) return; if (V.lock > 0) { V.lock = Math.min(V.lock, 0.01); sfx('click'); return } if (V.intro) { if (V.intro.t > 0.35) V.intro.t = Math.max(V.intro.t, V.intro.d - 0.15); return } if (V.gain) { if (V.gain.t > 0.5) V.gain.t = Math.max(V.gain.t, V.gain.d - 0.2); return } if (s.over) { if (V.ended > 0.35 && !V.shown) V.ended = 9; return } if (V.pid != null && V.pid !== e.pointerId && view.second) { view.second(V, s, at(e)); return } try { cv.setPointerCapture(e.pointerId) } catch { /* old browser */ } V.pid = e.pointerId; view.down(V, s, at(e)) })
  cv.addEventListener('pointermove', (e) => { if (!ov && !s.over && (V.pid == null || V.pid === e.pointerId)) view.move(V, s, at(e)) })
  cv.addEventListener('pointerup', (e) => { if (V.pid !== e.pointerId) return; V.pid = null; if (!ov && !s.over) view.up(V, s, at(e)); else view.cancel?.(V, s) })
  cv.addEventListener('pointercancel', () => { V.pid = null; view.cancel?.(V, s) })
  cv.addEventListener('contextmenu', (e) => e.preventDefault())
  // the place of a key counts, not the letter: WASD works with a Thai keyboard too, and means the same as the arrows
  const CODE = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight', Space: ' ', NumpadEnter: 'Enter' }, keyOf = (e) => CODE[e.code] || (/^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key)
  const key = (dn) => (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input,textarea,select')) return; const k = keyOf(e); if (dn) V.pc = true
    if (ov) { if (!dn || e.repeat) return; const l = ov.querySelectorAll('.pl-gift, .pl-opt'); if (k === 'r' && s.over && V.shown) { ov.querySelector('[data-testid=pl-again]')?.click(); return } if (l.length && k >= '1' && k <= '9') { l[k - 1]?.click(); e.preventDefault() } else if (!l.length && (k === 'Enter' || k === ' ') && !e.target?.closest?.('button')) { ov.querySelector('.pl-go, .pl-home')?.click(); e.preventDefault() } return }
    if (e.repeat || !view.key) return; if (k === ' ' || k === 'Enter' || k.startsWith('Arrow')) e.preventDefault(); if (V.lock > 0) { if (dn && !/^(Shift|Control|Alt|Meta|Tab|Escape)$/.test(e.key)) V.lock = Math.min(V.lock, 0.01); return } if (V.gain && dn) { if (V.gain.t > 0.5) V.gain.t = Math.max(V.gain.t, V.gain.d - 0.2); return } if (V.intro && dn) { if (V.intro.t > 0.35) V.intro.t = Math.max(V.intro.t, V.intro.d - 0.15); return } if (s.over) return; view.key(V, s, k, dn)
  }, kd = key(true), ku = key(false); addEventListener('keydown', kd); addEventListener('keyup', ku)
  const held = () => ov && s.phase !== 'pick' && s.phase !== 'fork' && !s.over, away = () => { if (pause && document.hidden && !ov && !s.over && s.phase !== 'pick' && s.phase !== 'fork') hold() }; document.addEventListener('visibilitychange', away)
  const frame = (now) => {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; V.t += dt; V.slow = Math.max(0, V.slow - dt)
    if (V.fx.stop > 0) V.fx.stop -= dt; else if (V.lock > 0 && !window.__play?.bot) { if (!held() && !document.hidden) V.lock -= dt; if (V.lock <= 0) { V.lawT = 0.4; if (view.ready !== false) { begin(V, true); V.go.t = V.go.d - 0.42 } } } else if (V.intro || V.gain || waits(V)) acc = 0; else if (!document.hidden && !held()) { V.lock = 0; acc += dt * (V.slow > 0 ? 0.3 : 1) * (window.__play?.speed || view.speed?.(V, s) || 1); let n = 0; while (acc >= DT && n++ < 40) { acc -= DT; window.__play?.bot?.(s, view, V); if (s.phase === 'pick' || (s.phase === 'fork' && !window.__play?.bot)) { acc = 0; break } view.step(s); for (const e of s.ev.splice(0)) view.on(e, s, V); if (V.fx.stop > 0 || V.intro || V.gain) break } }
    for (const e of s.ev.splice(0)) view.on(e, s, V)
    V.acc = acc; V.fx.update(dt); for (const p of V.fx.l) if (p.k === 'text') { const m = Math.min(V.w / 2, String(p.s).length * p.size * 0.33 + 8); p.x = Math.max(m, Math.min(V.w - m, p.x)) } const z = V.fx.shake * 0.55; g.setTransform(V.d, 0, 0, V.d, 0, 0); g.imageSmoothingEnabled = false; g.translate((Math.random() - 0.5) * z, (Math.random() - 0.5) * z); view.draw(g, s, V, dt); g.setTransform(V.d, 0, 0, V.d, 0, 0); overlay(g, V, dt, s.over ? null : view.low?.(s))
    grey(cv, s.over && !s.won && !!(goal || view.loses !== false) && !window.__play?.bot, dt)
    if (V.fx.flash > 0) { g.setTransform(V.d, 0, 0, V.d, 0, 0); g.globalAlpha = Math.min(0.7, V.fx.flash); g.fillStyle = V.fx.fc; g.fillRect(0, 0, V.w, V.h); g.globalAlpha = 1 }
    if (V.lawT > 0) V.lawT -= dt
    // the law of the stage: the game stands still until he has read it and taps
    if (goal?.law && (V.lock > 0 || V.lawT > 0) && !s.over && !ov) { const a = V.lock > 0 ? 1 : Math.max(0, V.lawT / 0.4), L = [[goal.tx, 20, '#fff'], [goal.law, 16, '#fde68a'], ...(goal.mission ? [[`★ ${goal.mission.th}`, 16, '#a5f3fc']] : []), [V.lock > 0 ? (V.pc ? 'คลิก หรือกดปุ่มใดก็ได้ เพื่อเริ่ม' : 'แตะเพื่อเริ่ม') : 'GO!', 16, '#86efac']], F = 'px "IBM Plex Sans Thai",Sarabun,sans-serif'; g.setTransform(V.d, 0, 0, V.d, 0, 0); g.globalAlpha = 0.5 * a; g.fillStyle = '#050a18'; g.fillRect(0, 0, V.w, V.h); g.globalAlpha = a; const wide = (t, z) => { g.font = `900 ${z}${F}`; return g.measureText(t).width }, max = Math.min(V.w - 48, 460), Z = L.map(([t, z]) => Math.min(z, (z * max) / Math.max(1, wide(t, z)))), w = Math.max(...L.map(([t], k) => wide(t, Z[k]))) + 40, y = V.h * 0.36; panel(g, V.w / 2 - w / 2, y - 28, w, 138, '#0f172af5', '#86efac', 3); L.forEach(([t, , c], k) => { if (k === 3) g.globalAlpha = a * (0.65 + 0.35 * Math.sin(V.t * 6)); text(g, t, V.w / 2, y + [0, 30, 56, 90][k], Z[k], c, { outline: false }) }); g.globalAlpha = 1 } else if (goal && !goal.law && V.t < 3 && !s.over) { const a = Math.min(1, (3 - V.t) * 2); g.setTransform(V.d, 0, 0, V.d, 0, 0); g.globalAlpha = a; g.font = '900 17px "IBM Plex Sans Thai",Sarabun,sans-serif'; const w = g.measureText(goal.tx).width + 40, y = V.h * 0.3; panel(g, V.w / 2 - w / 2, y - 21, w, 42, '#14532d', '#86efac', 3); text(g, goal.tx, V.w / 2, y + 1, 17, '#fff', { outline: false }); g.globalAlpha = 1 }
    words.pc = V.pc; refresh(); { const k = choosing() ? '1' : '0'; if (root.dataset.pick !== k) root.dataset.pick = k }
    if (s.phase === 'pick' && !ov && !s.over && !window.__play?.bot) gifts()
    if (s.phase === 'fork' && !(V.lock > 0) && !ov && !s.over && !window.__play?.bot) fork()
    if (s.over && goal && !V.kept) keep()
    if (s.over && !V.shown) { V.ended += dt; if (V.ended > (s.won ? 1.1 : 1.5)) { V.shown = true; end() } }
  }
  size(); start(); raf = requestAnimationFrame(frame); window.__run = () => ({ s, V, view, start })
  return () => { dead = true; removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', away); cancelAnimationFrame(raf); ro.disconnect(); pops.forEach((p) => p()); setHeat(0); words.pc = false; root.remove(); side.remove() }
}
/** little coloured panel in the pixel look */
export function panel(g, x, y, w, h, fill = '#0f172a', edge = '#475569', b = 2) { g.fillStyle = '#050a18'; g.fillRect(x - b - 1, y - b - 1, w + 2 * b + 2, h + 2 * b + 3); g.fillStyle = edge; g.fillRect(x - b, y - b, w + 2 * b, h + 2 * b); g.fillStyle = fill; g.fillRect(x, y, w, h) }
