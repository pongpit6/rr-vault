/** The scene of each leader (Crystal Duel): what kind of power it is, its own colours, and the picture and sound that go with it. Looks only. */
import { C } from './DuelCard'

const BY_ABILITY = { buff3: 'buff', hit2: 'strike', heal3: 'heal', forgeCover: 'shield', hunterCover: 'shield', glowCover: 'shield', rangerMove: 'move', nomadMove: 'move', scholarStudy: 'draw', draw2: 'draw', discount: 'mana', rise: 'revive', quest2: 'quest' }
const BY_OP = { buff: 'buff', hit: 'strike', heal: 'heal', shield: 'shield', buffShield: 'shield', ready: 'ready', move: 'move', draw: 'draw', discount: 'mana', freeze: 'freeze', recall: 'revive' }
export const KIND_TH = { buff: 'เพิ่มพลังโจมตี', strike: 'โจมตี', heal: 'ฟื้นพลัง', shield: 'กางโล่', move: 'ย้ายเลน', draw: 'จั่วไพ่', mana: 'ลดมานา', revive: 'เรียกคืนจากสุสาน', quest: 'เร่งภารกิจ', ready: 'พร้อมอีกครั้ง', freeze: 'ตรึงศัตรู' }
export const kindOf = (id) => { const e = C[id]?.engine || {}; return e.ability === 'generic' ? BY_OP[e.spec?.op] || 'buff' : BY_ABILITY[e.ability] || 'buff' }
/** the main colour and the light of every leader, taken from what it wears */
const COL = {
  skin_samurai: ['#ef4444', '#fbbf24'], skin_royal: ['#a855f7', '#fde047'], skin_flame: ['#fb7185', '#fed7aa'], skin_ninja: ['#6366f1', '#e0e7ff'], skin_ranger: ['#22c55e', '#bef264'], skin_scholar: ['#3b82f6', '#bfdbfe'], skin_pirate: ['#dc2626', '#fde68a'], skin_thai: ['#f59e0b', '#fef08a'],
  skin_paladin: ['#eab308', '#fffbeb'], skin_dark: ['#7c3aed', '#94a3b8'], skin_nomad: ['#d97706', '#fde68a'], skin_aviator: ['#b45309', '#7dd3fc'], skin_arctic: ['#38bdf8', '#f0f9ff'], skin_hood: ['#475569', '#f87171'], skin_alchemist: ['#be123c', '#a3e635'], skin_hunter: ['#a16207', '#fef3c7'],
  grad_en: ['#1d4ed8', '#fde047'], grad_ja: ['#e11d48', '#fbcfe8'], grad_zh: ['#b91c1c', '#fcd34d'], grad_ko: ['#2563eb', '#f9a8d4'], grad_doctor: ['#7e22ce', '#fde047'],
  outfit_5: ['#65a30d', '#fde68a'], outfit_10: ['#059669', '#a7f3d0'], outfit_20: ['#0284c7', '#fde68a'], outfit_30: ['#8b5cf6', '#e2e8f0'], outfit_50: ['#facc15', '#ffffff'],
  bday_0: ['#ec4899', '#fef08a'], bday_1: ['#f97316', '#fef08a'], bday_2: ['#14b8a6', '#f0abfc'], bday_3: ['#4338ca', '#fef08a'], tarot_maj_02: ['#0891b2', '#e9d5ff'],
}
export const coloursOf = (id) => { const [a, b] = COL[id] || ['#c084fc', '#fde68a']; return [a, b, '#ffffff'] }
export const LEADER_SND = { buff: ['levelup', 'el_fire'], strike: ['slash', 'boom'], heal: ['heal', 'el_light'], shield: ['shield', 'block'], move: ['whoosh', 'whoosh'], draw: ['deal', 'perfect'], mana: ['el_gold', 'el_water'], revive: ['el_shadow', 'roar'], quest: ['page', 'perfect'], ready: ['el_thunder', 'levelup'], freeze: ['el_ice', 'el_ice'] }
const BITS = { buff: 14, strike: 5, heal: 16, shield: 3, move: 3, draw: 5, mana: 12, revive: 9, quest: 4, ready: 5, freeze: 12 }

/** the big entrance picture of a leader (public/sprites/big/lead_*.png) */
export const leadArt = (id) => `./sprites/big/lead_${id}.png`
const full = (u) => `url("${new URL(u, document.baseURI).href}")` // a url inside a CSS variable needs its whole address
/** the whole scene as one element; CSS (.duel-cine.k-<kind>) moves it, and it removes itself */
export function leaderScene(table, id, icon, foe, short) {
  const kind = kindOf(id), [a, b] = coloursOf(id), box = document.createElement('div'), ms = short ? 900 : 1900
  box.className = `duel-cine duel-lead k-${kind}${short ? ' short' : ''}`; box.dataset.testid = 'duel-cine'; box.dataset.kind = kind; box.dataset.leader = id
  for (const [k, v] of [['--c', a], ['--c2', b], ['--d', foe ? -1 : 1], ['--ms', `${ms}ms`], ['--art', full(icon)], ['--back', full(`./sprites/card/cb_${foe ? 'b' : 'a'}.png`)]]) box.style.setProperty(k, v)
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x }
  const bits = el('div', 'lead-bits'), n = short ? Math.ceil(BITS[kind] / 2) : BITS[kind]
  for (let i = 0; i < n; i++) { const x = el('b'); x.style.setProperty('--i', i); x.style.setProperty('--n', n); x.style.setProperty('--x', `${(((i * 61.8) % 100) + 50 / n) % 100}%`); x.style.setProperty('--r', ((i * 37) % 17) / 17); bits.append(x) }
  const name = el('div', 'duel-cine-name'); name.append(el('span', '', `${foe ? 'ผู้นำคู่แข่ง' : 'ผู้นำของเรา'} · ${KIND_TH[kind]}`), el('b', '', C[id].name), el('em', '', C[id].rules.replace(/^ใช้ครั้งเดียวต่อ(แมตช์|เกม)( ·)? ?/, '').replace(/^ผู้บัญชาการ ใช้ครั้งเดียว /, '')))
  box.append(el('i', 'duel-cine-rays'), el('div', 'duel-cine-art'), bits, name); table.appendChild(box); setTimeout(() => box.remove(), ms)
  return { kind, col: coloursOf(id), ms }
}
