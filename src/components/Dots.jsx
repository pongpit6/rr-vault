import { Children, Fragment, cloneElement, isValidElement } from 'react'
import { EmoText } from './px'

/** cuts "a · b · c" into its points; a dot inside brackets belongs to the bracket and stays */
export function pointsOf(children) {
  const out = [[]]; let deep = 0, len = 0
  const walk = (n) => {
    if (n == null || typeof n === 'boolean') return
    if (Array.isArray(n)) { n.forEach(walk); return }
    if (isValidElement(n) && n.type === Fragment) { Children.toArray(n.props.children).forEach(walk); return }
    if (typeof n !== 'string' && typeof n !== 'number') { out.at(-1).push(n); return }
    const s = String(n); len += s.length; let from = 0
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(' || s[i] === '“') deep++
      else if ((s[i] === ')' || s[i] === '”') && deep) deep--
      else if (s[i] === '·' && !deep && (/\s/.test(s[i - 1] ?? ' ')) && /\s/.test(s[i + 1] ?? ' ')) { out.at(-1).push(s.slice(from, i)); out.push([]); from = i + 1 }
    }
    out.at(-1).push(s.slice(from))
  }
  walk(children)
  const list = []
  // a scrap such as "เงิน 4" stays on the line of the fact before it
  for (const g of out.filter((q) => q.some((x) => typeof x !== 'string' || x.trim()))) { const tiny = g.every((x) => typeof x === 'string') && g.join('').trim().length < 18; if (tiny && list.length) list.at(-1).push(' · ', ...g); else list.push([...g]) }
  return { len, list }
}

/** a long line made of three or more facts becomes a short list; a short line stays as it is. Spans, because it also stands inside a paragraph or a button row. */
export function Dots({ children, min = 90 }) {
  const only = Children.toArray(children)
  if (only.length === 1 && isValidElement(only[0]) && ['div', 'p'].includes(only[0].type)) return cloneElement(only[0], {}, <Dots min={min}>{only[0].props.children}</Dots>)
  const { len, list } = pointsOf(children)
  if (list.length < 3 || len < min) return typeof children === 'string' ? <EmoText text={children} size={13} /> : children
  return <span className="pts" role="list">{list.map((g, i) => <span key={i} role="listitem">{g.map((x, j) => <Fragment key={j}>{typeof x === 'string' ? <EmoText text={x} size={13} /> : x}</Fragment>)}</span>)}</span>
}
