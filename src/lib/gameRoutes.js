/**
 * Game navigation V3 (Dec 2026 menu; V2 in project doc claude/nav-v2-plan.md): 8 tabs and their sub-tabs, and one resolver that turns any
 * saved or linked route (old tab ids, old sub ids, unknown ids) into a real screen. No game data is written here.
 */
export const GAME_TABS = ['status', 'adv', 'play', 'party', 'bag', 'market', 'quests', 'collection']
export const TAB_LABEL = { status: 'Today', adv: 'Adventure', play: 'Games', party: 'Party', bag: 'Bag', market: 'Town', quests: 'Quests', collection: 'Collection' }
/** the same in Thai, for tooltips and screen readers */
export const TAB_TH = { status: 'วันนี้', adv: 'ผจญภัย', play: 'เกมและกิจกรรม', party: 'ปาร์ตี้', bag: 'กระเป๋า', market: 'ตลาดและเมือง', quests: 'เควสต์', collection: 'คลังสะสม' }
/** each tab's sub-tabs (id, label); the first is the default */
export const GAME_SUBS = {
  status: [['today', 'Today']],
  adv: [['hunt', 'Hunt'], ['map', 'World Map'], ['camp', 'Camp'], ['log', 'Hunt Log']],
  play: [['all', 'Games']],
  party: [['members', 'Members'], ['identity', 'Identity'], ['skills', 'Skills'], ['gear', 'Gear'], ['shadows', 'Shadows'], ['pets', 'Pets']],
  bag: [['items', 'Items']],
  market: [['shop', 'Shop'], ['costumes', 'Costumes'], ['craft', 'Crafting'], ['stall', 'Market Stall'], ['exchange', 'Exchange'], ['town', 'Overview'], ['buildings', 'Buildings'], ['npcs', 'NPCs'], ['decor', 'Decor'], ['economy', 'Economy']],
  quests: [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['story', 'Story']],
  collection: [['dex', 'Monsters'], ['cards', 'Cards'], ['museum', 'Museum'], ['appearance', 'Skins'], ['achievements', 'Achievements'], ['story', 'Lore']],
}
/** one Thai line for every sub-tab, shown under the tabs */
export const SUB_TH = {
  'status.today': 'สิ่งที่ทำได้วันนี้', 'adv.hunt': 'ส่งทีมออกล่ามอนสเตอร์และเก็บของ', 'adv.map': 'เลือกดินแดนและดูว่าเปิดเมื่อไร', 'adv.camp': 'พักทีม ทำงาน และฝึกทักษะชีวิต', 'adv.log': 'ผลการล่าย้อนหลัง',
  'play.all': 'เลือกเกมที่อยากเล่น', 'party.members': 'เพื่อนร่วมทีมและค่าสถานะ', 'party.identity': 'ตัวคุณในเกม เทียบกับชีวิตจริง', 'party.skills': 'ใช้แต้มสกิลให้ทีมเก่งขึ้น', 'party.gear': 'สวม ตีบวก และจัดชุดอุปกรณ์', 'party.shadows': 'กองทัพทหารเงาที่ช่วยรบ', 'party.pets': 'เลี้ยงและเล่นกับสัตว์เลี้ยง',
  'bag.items': 'ของทุกชิ้นที่มี ใช้หรือขายได้จากตรงนี้', 'market.shop': 'ซื้อของด้วย FIAT และ GOLD', 'market.costumes': 'ชุดของทั้งทีม ตัดจากของที่มอนดรอป', 'market.craft': 'ใช้วัสดุทำของชิ้นใหม่', 'market.stall': 'แผงของคุณ ตลาดนัดวันอาทิตย์ และแลกตั๋ว', 'market.exchange': 'แลก FIAT กับ GOLD', 'market.town': 'รายได้ ความสุข และเทศกาลของเมือง', 'market.buildings': 'สร้างและอัปเกรดอาคาร', 'market.npcs': 'จ้างชาวเมืองและใช้บริการ', 'market.decor': 'ตกแต่งเมืองเพื่อเพิ่มความสุข', 'market.economy': 'เงินในเกมเข้าออกทางไหน',
  'quests.daily': 'งานวันนี้ เริ่มใหม่ทุกเที่ยงคืน', 'quests.weekly': 'งานของสัปดาห์นี้', 'quests.monthly': 'เป้าใหญ่ของเดือนนี้', 'quests.story': 'บอสหนี้และเป้าหมายระยะยาว',
  'collection.dex': 'สมุดมอนสเตอร์และไอเทม', 'collection.cards': 'อัลบั้มการ์ดมอนสเตอร์', 'collection.museum': 'อุปกรณ์ที่เคยได้และตู้โชว์', 'collection.appearance': 'ชุดและสัตว์เลี้ยงที่ปลดล็อก', 'collection.achievements': 'ถ้วยจากชีวิตจริงและในเกม', 'collection.story': 'เรื่องราวของดินแดนต่าง ๆ',
}
/** long tab rows are split by meaning, so no tab hides off the screen */
export const SUB_GROUPS = { market: [['Market', ['shop', 'costumes', 'craft', 'stall', 'exchange']], ['Town', ['town', 'buildings', 'npcs', 'decor', 'economy']]] }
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
export const RAIL_LABEL = TAB_LABEL
export const PHONE_BAR = ['status', 'adv', 'play', 'party']
export const PHONE_MORE = ['bag', 'market', 'quests', 'collection']
