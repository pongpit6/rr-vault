/**
 * The frame of the new games: one canvas, one thumb, no pages before the play. The view knows how to draw and to react;
 * rules are in lib/play. Gifts and the end card are plain HTML on top, so they can be read and tapped easily.
 */
import './play.css'
import { makeFx, icon } from '../arcade/paint'
import { DT } from '../../lib/play/kit'
import { pushTheme, setHeat, refreshMusic } from '../../lib/music'
import { sfx } from '../../lib/sfx'
import { readMotionPref } from '../activity/motion'
import { useStore } from '../../store'

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e }
export function play(host, view, { best = 0, onEnd, onHome } = {}) {
  const root = el('div', 'pl'), cv = el('canvas', 'pl-c'), top = el('div', 'pl-top'), g = cv.getContext('2d'); root.append(cv, top); host.append(root)
  const calm = !!readMotionPref().reduced, V = { w: 0, h: 0, k: 1, t: 0, slow: 0, calm, fx: makeFx(calm), best, first: true }
  let s, raf = 0, last = 0, acc = 0, ov = null, dead = false, pops = [pushTheme(view.theme)]
  const btn = (label, title, fn) => { const b = el('button', 'pl-ib', ''); b.title = title; b.setAttribute('aria-label', title); const c = el('canvas'); c.width = c.height = 26; b.append(c); const paint = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 26, 26); x.imageSmoothingEnabled = false; if (label === 'x') { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(6, 6); x.lineTo(20, 20); x.moveTo(20, 6); x.lineTo(6, 20); x.stroke() } else icon(x, label, 13, 13, 24) }; paint(); setTimeout(paint, 500); b.onclick = () => fn(b); top.append(b); return b }
  const mute = btn('🔊', 'เปิดหรือปิดเสียง', (b) => { const on = useStore.getState().ui.sfx === false; useStore.getState().setUi?.({ sfx: on, music: on, musicVol: on ? 0.45 : 0 }); refreshMusic(); b.classList.toggle('off', !on); if (on) sfx('click') }); mute.classList.toggle('off', useStore.getState().ui.sfx === false)
  if (onHome) btn('x', 'ออก', () => onHome())
  const size = () => { const r = root.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); V.w = Math.max(280, r.width); V.h = Math.max(320, r.height); cv.width = Math.round(V.w * d); cv.height = Math.round(V.h * d); V.d = d; view.fit(V) }
  const ro = new ResizeObserver(size); ro.observe(root)
  const start = () => { s = view.init(`${Date.now()}-${Math.random()}`); V.s = s; V.fx = makeFx(calm); V.slow = 0; V.ended = 0; V.shown = false; V.pressed = null; view.reset?.(V, s); close(); setHeat(0) }
  const close = () => { ov?.remove(); ov = null }
  const gifts = () => {
    const B = view.boons; ov = el('div', 'pl-ov', `<h2>เลือกของขวัญ 1 อย่าง</h2><p class="sub">${view.giftLine(s)}</p>`); const box = el('div', 'pl-gifts'); ov.append(box); let ready = false; setTimeout(() => { ready = true }, 260)
    s.offer.forEach((k, i) => { const b = el('button', 'pl-gift'), c = el('canvas'), n = s.boons[k] || 0; c.width = c.height = 64; const paint = () => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 64, 64); icon(x, B[k].e, 32, 32, 64) }; paint(); setTimeout(paint, 300); b.append(c, el('div', '', `<b>${B[k].th}${n ? `<i>ขั้น ${n + 1}</i>` : ''}</b><span>${B[k].d}</span>`)); b.onclick = () => { if (!ready || !ov) return; close(); view.choose(s, i) }; box.append(b) }); const lv = view.leave?.(s); if (lv) { const b = el('button', 'pl-home', lv); b.onclick = () => { if (!ready || !ov) return; close(); view.goHome(s) }; ov.append(b) } root.append(ov)
  }
  const end = () => {
    const r = view.result(s), nw = r.main > V.best; onEnd?.(r); ov = el('div', 'pl-ov', `<h2>${r.title}</h2>${nw && V.best > 0 ? '<div class="pl-new">สถิติใหม่!</div>' : ''}<div class="pl-big">${r.main.toLocaleString()}</div><p class="sub">${r.unit}${!nw ? ` · ดีที่สุด ${V.best.toLocaleString()}` : ''}</p><div class="pl-stats">${r.stats.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('')}</div>`)
    V.best = Math.max(V.best, r.main); const go = el('button', 'pl-go', 'เล่นอีกตา'); go.onclick = () => { sfx('click'); start() }; ov.append(go); if (onHome) { const b = el('button', 'pl-back', 'กลับไปเลือกเกม'); b.onclick = () => onHome(); ov.append(b) } root.append(ov)
  }
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * V.w) / r.width, y: ((e.clientY - r.top) * V.h) / r.height, mouse: e.pointerType === 'mouse' } }
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (ov) return; try { cv.setPointerCapture(e.pointerId) } catch { /* old browser */ } V.pid = e.pointerId; view.down(V, s, at(e)) })
  cv.addEventListener('pointermove', (e) => { if (!ov && (V.pid == null || V.pid === e.pointerId)) view.move(V, s, at(e)) })
  cv.addEventListener('pointerup', (e) => { if (V.pid !== e.pointerId) return; V.pid = null; if (!ov) view.up(V, s, at(e)) })
  cv.addEventListener('pointercancel', () => { V.pid = null; view.cancel?.(V, s) })
  cv.addEventListener('contextmenu', (e) => e.preventDefault())
  const key = (dn) => (e) => { if (ov || e.repeat || !view.key) return; if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault(); view.key(V, s, e.key, dn) }, kd = key(true), ku = key(false); addEventListener('keydown', kd); addEventListener('keyup', ku)
  const frame = (now) => {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; V.t += dt; V.slow = Math.max(0, V.slow - dt)
    if (V.fx.stop > 0) V.fx.stop -= dt; else if (!document.hidden) { acc += dt * (V.slow > 0 ? 0.3 : 1) * (window.__play?.speed || view.speed?.(V, s) || 1); let n = 0; while (acc >= DT && n++ < 40) { acc -= DT; window.__play?.bot?.(s, view, V); if (s.phase === 'pick') { acc = 0; break } view.step(s); for (const e of s.ev.splice(0)) view.on(e, s, V); if (V.fx.stop > 0) break } }
    for (const e of s.ev.splice(0)) view.on(e, s, V)
    V.fx.update(dt); for (const p of V.fx.l) if (p.k === 'text') { const m = Math.min(V.w / 2, String(p.s).length * p.size * 0.33 + 8); p.x = Math.max(m, Math.min(V.w - m, p.x)) } const z = V.fx.shake * 0.55; g.setTransform(V.d, 0, 0, V.d, 0, 0); g.imageSmoothingEnabled = false; g.translate((Math.random() - 0.5) * z, (Math.random() - 0.5) * z); view.draw(g, s, V, dt)
    if (V.fx.flash > 0) { g.setTransform(V.d, 0, 0, V.d, 0, 0); g.globalAlpha = Math.min(0.7, V.fx.flash); g.fillStyle = V.fx.fc; g.fillRect(0, 0, V.w, V.h); g.globalAlpha = 1 }
    if (s.phase === 'pick' && !ov && !s.over && !window.__play?.bot) gifts()
    if (s.over && !V.shown) { V.ended += dt; if (V.ended > 1.5) { V.shown = true; end() } }
  }
  size(); start(); raf = requestAnimationFrame(frame); window.__run = () => ({ s, V, view, start })
  return () => { dead = true; removeEventListener('keydown', kd); removeEventListener('keyup', ku); cancelAnimationFrame(raf); ro.disconnect(); pops.forEach((p) => p()); setHeat(0); root.remove() }
}
/** little coloured panel in the pixel look */
export function panel(g, x, y, w, h, fill = '#0f172a', edge = '#475569', b = 2) { g.fillStyle = '#050a18'; g.fillRect(x - b - 1, y - b - 1, w + 2 * b + 2, h + 2 * b + 3); g.fillStyle = edge; g.fillRect(x - b, y - b, w + 2 * b, h + 2 * b); g.fillStyle = fill; g.fillRect(x, y, w, h) }
