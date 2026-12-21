/**
 * Digital Gate (V42) page assembly. Owner decisions 21 Dec 2026 (claude/digital-gate-v42-plan.md):
 * the game runs exactly as V42 built it; its data, scripts and images are private (Supabase dg_game.packs and
 * dg_reference sprites, owner-only) and are joined here at runtime, the same way V42's build_play.py joins
 * them into Digital_Gate_Play_V42.html. Nothing Digimon-related is in this public file, only pack names.
 *
 * The one change from V42: the save goes through `DGStore` (a bridge to the parent app) instead of the
 * browser's localStorage, so it is kept in Supabase and follows the player across devices.
 */

/** packs the page needs, by name in dg_game.packs */
export const PACKS = [
  'catalog/combat.json', 'game/cast.json', 'stage/zones.json', 'stage/world.json', 'stage/bosses.json', 'catalog/assets.json',
  'game/items.json', 'game/drops.json', 'game/nursery.json', 'catalog/entries.json', 'catalog/atlas.json', 'qa/combat32.test32.json',
  'game/core.mjs', 'game/visuals.mjs', 'stage/world.js', 'stage/audio.js', 'stage/play.js', 'stage/story.js', 'stage/life.js',
  'stage/plus.js', 'stage/frontier.js', 'stage/battle.js', 'stage/scenery.js', 'stage/atlas.js', 'stage/expansion.js',
  'stage/guide28.js', 'stage/guide29.js', 'stage/guide30.js', 'stage/guide31.js', 'stage/guide32.js', 'stage/guide33.js',
  'stage/guide35.js', 'stage/guide36.js', 'stage/guide37.js', 'stage/guide42.js', 'stage/layout.html', 'stage/atlas.css', 'stage/guide35.css',
]

export const SAVE_KEY = 'dg.offline.v42'
const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)
const json = (x) => JSON.stringify(x)
/** Python truthiness, as build_play.py filters `if x['conditions']` */
const truthy = (v) => !!v && (typeof v !== 'object' || (Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0))
const safe = (s) => s.replace(/<\//g, '<\\/')

/** the storage bridge that replaces localStorage inside the game frame */
export function bridgeScript(seed) {
  return 'const DGStore=(()=>{const m=new Map(Object.entries(' + safe(json(seed || {})) + '));' +
    'return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{v=String(v);m.set(k,v);parent.postMessage({dg:"save",key:k,value:v},"*")},removeItem:k=>{m.delete(k)}}})();\n'
}

/**
 * @param text   (name) => the pack's text (UTF-8)
 * @param images { [sha256]: base64 GIF }
 * @param opt    { seed: { [key]: string } save seed, demo: true for V42's no-save preview mode, bridge: false to skip the bridge (parity test) }
 */
export function assemble(text, images, opt = {}) {
  const j = (f) => JSON.parse(stripBom(text(f)))
  const src = (f) => stripBom(text(f))
  const assets = j('catalog/assets.json')
  const icons = Object.fromEntries(assets.map((x) => [x.asset_id, x.sha256]))
  const imgs = Object.fromEntries(assets.map((x) => [x.sha256, images[x.sha256]]))
  const payload = [j('catalog/combat.json'), j('game/cast.json'), j('stage/zones.json'), j('stage/world.json'), j('stage/bosses.json'), icons, imgs]
  let script = 'const [profiles,cast,zones,world,bosses,icons,images]=' + safe(json(payload)) + ';\n' +
    ['game/core.mjs', 'game/visuals.mjs', 'stage/world.js', 'stage/audio.js', 'stage/play.js', 'stage/story.js', 'stage/life.js', 'stage/plus.js', 'stage/frontier.js', 'stage/battle.js']
      .map((f) => text(f).replaceAll('export ', '')).join('\n')
  script = 'const [ITEMS,DROPS,NURSERY]=' + json([j('game/items.json'), j('game/drops.json'), j('game/nursery.json')]) + ';\n' + script
  script = 'const criteria=' + safe(json(Object.fromEntries(j('catalog/entries.json').filter((x) => truthy(x.conditions)).map((x) => [x.key, x.conditions])))) + ';\n' + script
  script = script.replace('const VERSION=', 'const createGate=(()=>{const VERSION=').replace('// Render hints', 'return createGate})();\n// Render hints')
  script += '\n' + text('stage/scenery.js')
  script += '\nconst ATLAS=' + safe(json(j('catalog/atlas.json'))) + ';\n' + src('stage/atlas.js')
  for (const f of ['expansion', 'guide28', 'guide29', 'guide30', 'guide31']) script += '\n' + src(`stage/${f}.js`)
  script = 'const TEST32=' + json(j('qa/combat32.test32.json')) + ';\n' + script + '\n' + src('stage/guide32.js')
  for (const f of ['guide33', 'guide35', 'guide36', 'guide37', 'guide42']) script += '\n' + src(`stage/${f}.js`)
  if (opt.bridge !== false) script = bridgeScript(opt.seed) + script.replaceAll('localStorage', 'DGStore')
  let html = text('stage/layout.html').replace('/*DG7*/', () => script).replace('</style>', () => src('stage/atlas.css') + src('stage/guide35.css') + '</style>')
  if (opt.demo) html = html.replace(/<main(?=[\s>])/, '<main data-preview')
  return html
}
