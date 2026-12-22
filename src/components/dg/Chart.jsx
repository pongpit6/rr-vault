/** One evolution chart (Humulos manner): frame in the version's colour, title card, forms, requirement boxes and lines. */
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { useArt } from './art'
import { chart, NODE, COLORS } from '../../lib/dg/chart'
import { progress } from '../../lib/dg/book'

const Node = memo(function Node({ n, sha, img, name, own, now, on, off, pick }) {
  const src = useArt(sha, img)
  return <button type="button" className={`dg-cn ${own ? 'own' : ''} ${now ? 'now' : ''} ${on ? 'on' : ''} ${off ? 'off' : ''}`} style={{ left: n.x, top: n.y, width: NODE, height: NODE, borderColor: n.c }} onClick={() => pick(n.k)} title={name} data-testid="dg-node" data-key={n.k} data-own={own ? 1 : 0}>
    {src ? <img src={src} alt={name} draggable="false" /> : <i>?</i>}<small>{name}</small></button>
})

/** phones: a tall chart is drawn smaller so its whole height fits on the screen, down to a size that can still be read */
const fitOf = (h) => (typeof innerWidth === 'number' && innerWidth < 700 ? Math.max(0.78, Math.min(1, (innerHeight - 250) / h)) : 1)
export default function Chart({ group, book, img, own, now, goal, path, onPick, zoom: zoomIn, index }) {
  const c = useMemo(() => chart(group, book), [group, book]), zoom = zoomIn * fitOf(c.h), box = useRef(null), [seen, setSeen] = useState(index < 2), [over, setOver] = useState(null)
  useEffect(() => {
    if (seen) return
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setSeen(true) }, { rootMargin: '600px' })
    io.observe(box.current); return () => io.disconnect()
  }, [seen])
  // start at the form being raised now, or at the egg
  useEffect(() => { const n = now && c.nodes.find((x) => x.k === now), el = box.current?.querySelector('.dg-cscroll'); if (!el) return; const first = c.nodes.reduce((a, b) => (b.x < a.x ? b : a), c.nodes[0]); el.scrollLeft = n ? Math.max(0, n.x * zoom - el.clientWidth / 2) : Math.max(0, first.x * zoom - 12); if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = Math.max(0, (n || first).y * zoom - el.clientHeight / 2) }, [now, c, zoom, seen])
  const p = progress(group, own), tone = COLORS[(index * 3 + 2) % COLORS.length], onPath = new Set(path), pairs = new Set(path.slice(1).map((k, i) => `${path[i]}>${k}`))
  const lit = (w) => (path.length ? (w.from ? pairs.has(`${w.from}>${w.to}`) : (w.froms || []).some((s) => pairs.has(`${s}>${w.to}`))) : over && (w.from === over || w.to === over || (w.froms || []).includes(over)))
  const focus = path.length > 0 || !!over
  return (
    <section className="dg-chart" ref={box} style={{ borderColor: tone }} id={`dg-chart-${group.id}`} data-testid="dg-chart">
      <header><b style={{ color: tone }}>{group.title}</b><span data-testid="dg-chart-progress">เลี้ยงแล้ว {p.got}/{p.all}</span></header>
      <div className="dg-cscroll" style={{ height: c.h * zoom + 14 }}>{seen && <div className="dg-cin" style={{ width: c.w, height: c.h, transform: `scale(${zoom})` }} onPointerOver={(e) => { const k = e.pointerType === 'mouse' && e.target.closest?.('.dg-cn')?.dataset.key; setOver(k || null) }}>
        <svg width={c.w} height={c.h} aria-hidden="true">{c.wires.map((w, i) => { const l = lit(w); return <path key={i} d={w.d} fill="none" stroke={w.c} strokeWidth={l ? 5 : 3.5} strokeLinejoin="round" strokeDasharray={w.dash ? '7 5' : undefined} opacity={focus && !l ? 0.18 : 1} /> })}</svg>
        {c.boxes.map((b, i) => { const l = !focus || (path.length ? b.from.some((s) => pairs.has(`${s}>${b.to}`)) : b.to === over || b.from.includes(over)); return <button type="button" key={i} className="dg-creq" style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderColor: b.c, opacity: l ? 1 : 0.25 }} onClick={() => onPick(group, b.to)} data-testid="dg-req">{b.text.map((t, j) => <span key={j}>{t.includes('◐') ? t.split(/(◐)/).map((x, n) => (x === '◐' ? <i key={n}>♥</i> : x)) : t}</span>)}</button> })}
        {c.nodes.map((n) => <Node key={n.k} n={n} sha={book.art(n.k)} img={img} name={book.byKey[n.k].name} own={!!own[n.k]} now={n.k === now} on={onPath.has(n.k) || n.k === goal} off={path.length > 0 && !onPath.has(n.k)} pick={(k) => onPick(group, k)} />)}
      </div>}</div>
    </section>
  )
}
