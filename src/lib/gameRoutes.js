/**
 * Game navigation V3 (Dec 2026 menu; V2 in project doc claude/nav-v2-plan.md): 8 tabs and their sub-tabs, and one resolver that turns any
 * saved or linked route (old tab ids, old sub ids, unknown ids) into a real screen. No game data is written here.
 */
export const GAME_TABS = ['status', 'adv', 'play', 'party', 'bag', 'market', 'quests', 'collection']
export const TAB_LABEL = { status: 'วันนี้', adv: 'ผจญภัย', play: 'กิจกรรม', party: 'ปาร์ตี้', bag: 'กระเป๋า', market: 'ตลาดและเมือง', quests: 'เควสต์', collection: 'คลังสะสม' }
/** each tab's sub-tabs (id, label); the first is the default */
export const GAME_SUBS = {
  status: [['today', 'วันนี้']],
  adv: [['hunt', 'ออกล่า'], ['map', 'แผนที่โลก'], ['camp', 'แคมป์'], ['log', 'บันทึกการล่า']],
  play: [['all', 'กิจกรรม']],
  party: [['members', 'สมาชิก'], ['identity', 'ตัวตนของฉัน'], ['skills', 'สกิล'], ['gear', 'อุปกรณ์'], ['shadows', 'ทหารเงา'], ['pets', 'สัตว์เลี้ยง']],
  bag: [['items', 'ของในกระเป๋า']],
  market: [['shop', 'ร้านค้า'], ['craft', 'โรงช่าง'], ['stall', 'แผงตลาด'], ['exchange', 'แลกเงิน'], ['town', 'ภาพรวมเมือง'], ['buildings', 'อาคาร'], ['npcs', 'NPC และบริการ'], ['decor', 'ตกแต่ง'], ['economy', 'เศรษฐกิจ']],
  quests: [['daily', 'รายวัน'], ['weekly', 'รายสัปดาห์'], ['monthly', 'รายเดือน'], ['story', 'เนื้อเรื่อง']],
  collection: [['dex', 'มอนสเตอร์'], ['cards', 'การ์ด'], ['museum', 'อุปกรณ์'], ['appearance', 'รูปลักษณ์'], ['achievements', 'ความสำเร็จ'], ['story', 'เรื่องราว']],
}
/** long tab rows are split by meaning, so no tab hides off the screen */
export const SUB_GROUPS = { market: [['ตลาด', ['shop', 'craft', 'stall', 'exchange']], ['เมือง', ['town', 'buildings', 'npcs', 'decor', 'economy']]] }
/** sub-tabs of the market that belong to the town (the old เมือง tab) */
export const TOWN_SUBS = ['town', 'buildings', 'npcs', 'decor']
/** old tab ids (links, saved state) → [tab, sub]; town keeps its saved sub through TOWN_OLD */
export const OLD_TABS = { farm: ['adv', 'hunt'], log: ['adv', 'log'], map: ['adv', 'map'], skills: ['party', 'skills'], gear: ['party', 'gear'], shop: ['market', 'shop'], town: ['market', 'town'] }
const TOWN_OLD = { over: 'town', in: 'buildings', fest: 'town', econ: 'town', buildings: 'buildings', npcs: 'npcs', decor: 'decor' }
/** old sub ids that moved → new sub id (per tab) */
export const OLD_SUBS = { quests: { boss: 'story' }, collection: { album: 'story' } }
/** sub-tabs that moved to another tab (Dec 2026 menu): 'tab.sub' → [tab, sub] */
export const MOVED_SUBS = { 'play.weekly': ['play', 'all'], 'play.games': ['play', 'all'], 'play.jobs': ['play', 'all'], 'bag.equip': ['party', 'gear'], 'market.bag': ['bag', 'items'], 'quests.games': ['play', 'all'], 'status.identity': ['party', 'identity'], 'status.economy': ['market', 'economy'] }
export const DEFAULT_TAB = 'status'
const valid = (tab, sub) => GAME_SUBS[tab]?.some(([k]) => k === sub)
/** any (rawTab, saved subs) → { tab, sub } that exists */
export function resolveGameRoute(rawTab, rpgSub = {}) {
  if (rawTab === 'town') return { tab: 'market', sub: TOWN_OLD[rpgSub?.town] || 'town' }
  if (OLD_TABS[rawTab]) { const [tab, sub] = OLD_TABS[rawTab]; return { tab, sub } }
  const tab = GAME_TABS.includes(rawTab) ? rawTab : DEFAULT_TAB
  let sub = rpgSub?.[tab]
  if (MOVED_SUBS[`${tab}.${sub}`]) { const [t, s] = MOVED_SUBS[`${tab}.${sub}`]; return { tab: t, sub: s } }
  if (sub && !valid(tab, sub)) sub = OLD_SUBS[tab]?.[sub]
  if (!sub || !valid(tab, sub)) sub = GAME_SUBS[tab][0][0]
  return { tab, sub }
}
/** the ui patch that opens a game route (always sets both tab and sub) */
export function routePatch(tab, sub, rpgSub = {}) {
  const saved = { ...rpgSub }
  if (!sub && MOVED_SUBS[`${tab}.${saved[tab]}`]) delete saved[tab] // a tab click never follows a stale moved sub
  const r = resolveGameRoute(tab, sub ? { ...saved, [tab]: sub } : saved)
  const out = { ...saved, [r.tab]: r.sub }
  if (r.tab !== tab && GAME_SUBS[tab] && !valid(tab, out[tab])) delete out[tab] // the moved link leaves no stale sub behind
  return { rpgTab: r.tab, rpgSub: out }
}
/** V2 ch.14 menu: short labels for the rail and the phone bar; the phone bar shows 4 + เพิ่มเติม */
export const RAIL_LABEL = { status: 'วันนี้', adv: 'ผจญภัย', play: 'กิจกรรม', party: 'ปาร์ตี้', bag: 'กระเป๋า', market: 'เมือง', quests: 'เควสต์', collection: 'คลัง' }
export const PHONE_BAR = ['status', 'adv', 'play', 'party']
export const PHONE_MORE = ['bag', 'market', 'quests', 'collection']
