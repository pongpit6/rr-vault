/**
 * Game navigation V2 (project doc claude/nav-v2-plan.md): 7 tabs and their sub-tabs, and one resolver that turns any
 * saved or linked route (old tab ids, old sub ids, unknown ids) into a real screen. No game data is written here.
 */
export const GAME_TABS = ['status', 'adv', 'party', 'town', 'market', 'quests', 'collection']
export const TAB_LABEL = { status: 'ภาพรวม', adv: 'ผจญภัย', party: 'ปาร์ตี้', town: 'เมือง', market: 'ตลาด', quests: 'เควสต์', collection: 'คลังสะสม' }
/** each tab's sub-tabs (id, label); the first is the default */
export const GAME_SUBS = {
  status: [['today', 'วันนี้'], ['identity', 'ตัวตนของฉัน'], ['economy', 'เศรษฐกิจ']],
  adv: [['hunt', 'ออกล่า'], ['map', 'แผนที่โลก'], ['camp', 'แคมป์'], ['log', 'บันทึกการล่า']],
  party: [['members', 'สมาชิก'], ['skills', 'สกิล'], ['gear', 'อุปกรณ์'], ['shadows', 'ทหารเงา'], ['pets', 'สัตว์เลี้ยง']],
  town: [['over', 'ภาพรวมเมือง'], ['buildings', 'อาคาร'], ['npcs', 'NPC และบริการ'], ['decor', 'ตกแต่ง']],
  market: [['shop', 'ร้านค้า'], ['bag', 'กระเป๋า · ขายของ'], ['craft', 'โรงช่าง'], ['stall', 'แผงตลาด'], ['exchange', 'แลกเงิน']],
  quests: [['daily', 'รายวัน'], ['weekly', 'รายสัปดาห์'], ['monthly', 'รายเดือน'], ['story', 'เนื้อเรื่อง'], ['games', 'กิจกรรม']],
  collection: [['dex', 'มอนสเตอร์'], ['cards', 'การ์ด'], ['museum', 'อุปกรณ์'], ['appearance', 'รูปลักษณ์'], ['achievements', 'ความสำเร็จ'], ['story', 'เรื่องราว']],
}
/** old tab ids (links, saved state) → [tab, sub] */
export const OLD_TABS = { farm: ['adv', 'hunt'], log: ['adv', 'log'], map: ['adv', 'map'], skills: ['party', 'skills'], gear: ['party', 'gear'], shop: ['market', 'shop'] }
/** old sub ids that moved → new sub id (per tab) */
export const OLD_SUBS = { quests: { boss: 'story' }, collection: { album: 'story' }, town: { in: 'buildings', fest: 'over', econ: 'over' } }
export const DEFAULT_TAB = 'status'
const valid = (tab, sub) => GAME_SUBS[tab]?.some(([k]) => k === sub)
/** any (rawTab, saved subs) → { tab, sub } that exists */
export function resolveGameRoute(rawTab, rpgSub = {}) {
  if (OLD_TABS[rawTab]) { const [tab, sub] = OLD_TABS[rawTab]; return { tab, sub } }
  const tab = GAME_TABS.includes(rawTab) ? rawTab : DEFAULT_TAB
  let sub = rpgSub?.[tab]
  if (sub && !valid(tab, sub)) sub = OLD_SUBS[tab]?.[sub]
  if (!sub || !valid(tab, sub)) sub = GAME_SUBS[tab][0][0]
  return { tab, sub }
}
/** the ui patch that opens a game route (always sets both tab and sub) */
export function routePatch(tab, sub, rpgSub = {}) {
  const r = resolveGameRoute(tab, sub ? { ...rpgSub, [tab]: sub } : rpgSub)
  return { rpgTab: r.tab, rpgSub: { ...rpgSub, [r.tab]: r.sub } }
}
