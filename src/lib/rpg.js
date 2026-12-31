import { bestOf } from './huntReel'
import { sfx } from './sfx'
import { recKey } from './gameNames'
import { monPower, MATS } from './farmData'
import { merchantLv, sellPct, stallExtra, requestPct, stallSpeed, hasShop, SHOP_MAX, SHOP_PCT } from './merchant'
import { CASTS as FISH_CASTS, castOf as fishCastOf, judge as fishJudge, COOK_DAY, COOK_PTS, COOK_FIAT, COOK_SUP } from './fishing'
import { CAMPAIGNS, BOSS_TACTICS, bossBase, dayState as campDay, newRun as newCamp, rewardOf as campReward, bossState as campBossState, COMMON_OF as campCommon } from './campaigns'
import { useEffect, useMemo, useRef } from 'react'
import { useStore } from '../store'
import { useVault } from './useVault'
import { postingsOf, cardCycle } from './ledger'
import { addEcon } from './gameLedger'
import { masterySpent, MASTERY, MASTERY_COST, MASTERY_LV, academySpent, ACADEMY_BY_ID, academyGate } from './mastery'
import { researchNext } from './research'
import { huntCase, huntClues, huntState, SPAR_BY, SPAR_PAID, MOVES, sparScore, bossPuzzle, bossResolve, scoutTrail, scoutRun } from './minigames'
import { CP_BY_ID, CP_HAND, CP_TRIES, CP_TK, CP_TURNS, cpCard, cpPlay, cpReward, wsOrder, wsRun, WS_REWARD, ceTrip, ceRun, CE_REWARD, ceMat, kdSiege, kdRun, KD_REWARD, KD_MEMBER, KD_TOWN } from './games2'
import { POLICY_BY_ID, merchantRequests, routeOfWeek, ROUTE_XP } from './weekly'
import { KINDS as MS_KINDS, BOARD_SLOTS, GARDEN_PLOTS, PET_TALENT as MS_PET_TALENT, terrainOf, caravanFit, startDays, openEvents, isBack as msBack, resultOf as msResult, claimTickets, settleTickets, EXCHANGE_BY_ID, spendTickets, chestRoll, limitKey, COMMON as MS_COMMON, TRADE_MAX } from './missions'
import { buildSlots, buildOf, applyBuild } from './legacy'
import { PROJECT_BY_ID, projectRaw, researchDiscount, academyDiscount, stallBonus, discounted, GOLD_ITEM_BY_ID, legacyTotal, legacyWeekLeft, SHOWCASE_SLOTS } from './legacy'
import { FRONT_SLOTS, frontBonus } from './drill'
import { RUNE_KINDS, RUNE_RECARVE, runeNext, runeText, shadowNext, shadowCh, tierText, petTier, petCh, PET_TRAIN } from './drill'
import { npcService, withNpc, FESTIVAL_KEEPSAKE } from './services'
import { raidDone } from './raidDay'
import { mail, keepFor, KEEPS, KEEP_BY_ID, keepsOn, KEEP_SHOW, GIFTS } from './expedition'
import { askerOf, heartPts, heartRow, heartRows, heartsAt, warm } from './hearts'
import { heistDone } from './heist'
import { tally } from './feast'
import { econFx, V2_CAP, TRAIN, TRAIN_PRICE, TRAIN_DAYS, trainActive, SCRIBE, scribeLeft, EXPEDITION, EXPEDITION_MATS, expeditionReady, EVENTS, eventHappy } from './services'
import { todayBkk, addDaysISO as addBkk, bkkDayOf } from './bkkDate'
import { round2, todayISO, monthKey, shiftMonth } from './format'
import { computeParty, petPerkOf, setAchNames } from './party'
import { masteryFx, npcUpCost, STORY_QUESTS, weeklyQuest, haveAll, WQ_SLOTS, slotMon, AUTO_WIN, spinWheel } from './npcQuest'
import { computeHabits } from './habits'
import { selectList } from '../store'
import { useWeather, loadWeather, sceneWeather, thaiEvent, isThaiHoliday, moneyMood } from './world'
import { doubleDay, decorOnSale } from './festivals'
import { setHeroStage, setHeroSkin, setPetStage, setDress } from './heroStage'
import * as CO from './costumes'
import { tarotBuff, tarotStam } from './fortune/tarot'
import { legendState } from './legend'
import { CARD_SHOP_OFF, LEGEND_STAMINA, caravanOf } from './prosperity'
import { parallelState, PARALLEL_IDS } from './parallel'
/** today's tarot card adds its buff on top of the card album (outside the album caps) */
const withTarot = (card, t) => { if (!t) return card; const o = { ...card }; for (const [k, v] of Object.entries(t.fx)) o[k] = Math.round(((o[k] || 0) + v) * 100) / 100; return o }
import { cardFx, addCard, shopCards, sundayOf, sellPrice, cardPrice, CARD_MAX, pityCards } from './cards'
const MON_COUNT = 120
import { COURSE_LANGS, DEGREES, DOCTOR, LANG_TH, LESSON_XP, CHECKPOINT_XP } from './course'
import { powerParts } from './power'
import { partyStats, ARCH, monStats } from './combatStats'
import * as HF from './herbFish'
import * as AQ from './aqua'
import * as RM from './ring'
import * as BN from './bench'
import * as FV from './activities/fish'
import * as GV from './activities/garden'
import * as CV from './activities/craft'
import * as SV from './activities/siege'
import * as MD from './activities/modes'
import * as BV from './activities/boss'
import * as TV from './activities/tourney'
import * as XV from './activities/trail'
import * as GB from './activities/board'
import * as CPV from './activities/cardpuzzle'
import * as MV from './activities/tycoon'
import { daysBetween as campDaysBetween } from './campaigns'
import { grant as actGrant0, upgrade as actUpgrade, progOf as actProg, contentRank as contentRankOf, levelOf as actLevel, stampJournal } from './activities/progress'
/** activity mastery pay + the V2 travel-journal stamp for real play (f > 0) */
const actGrant = (act, game, key, f, wk) => { const g = actGrant0(act, game, key, f, wk); return f > 0 && !g.dup && key ? { ...g, act: stampJournal(g.act, game, todayBkk(), wk) } : g }
import { moment } from './moments'
import { hash as hashStr } from './activities/core'
import { acceptRecord, contractProgress } from './contracts'
import * as HU from './walk/hurt'
import * as FI from './walk/field'
import * as WC from './walk/craft'
import * as LS from './walk/lease'
import * as QB from './questBook'
import { settle as settleWalk } from './walk/receipts'
import { nmTotal, NM_STARS, nmOf } from './nightmare'
import { chaseOf, chaseScore } from './chase'
import { winChance, mapWinRate, MAP_BY_ID, mapUnlocked, MAPS, MON_BY_ID, energyOf, partyPower, fight, emptyFarm, chestsDue, chestLoot, rankCost, RECIPES, CRAFT_DECOR, itemPrice, SKILLS_V, RELIC_BY_ID, relicFx, relicSlots, shadowFx, shadowSlots, SHADOW_BY_ID, enhStep, enhLuck, SHARDS_PER_GOLD, raidsOf, defendRaid, hourlyOf, huntMaps, IDLE_AWAY_MS, IDLE_LIVE_MS, TREE_BY_ID, huntXpOf, itemName, MEMBERS as MEMBER_IDS, fightPack, coreOpen, fightAran, aranOpen, ARAN_COST, dayKey } from './farm'
import { outfitOf, condition7, shadowRace, birthdayInfo, bdaySkin, storyAct, albumSnap, FREEDOM_STEPS } from './hero'
import { usePrices } from './prices'
import { loadXau } from './market'
import { schedule as instSchedule } from './installments'
import { budgetStatus } from './plan'
import { lifeStats, growthOf, lifeBuffs } from './growth'
import { financeState, finSettings, dcaStatus, ammoCapOf } from './waterfall'
import { monthStats, monthChapter, CHALLENGE_BY_ID, challengeTarget, suggestChallenges, prevMonth } from './chronicle'
import { pendingDays, computeTown, computeWallet, priceOf, inflationMult, exchangeRate, EXCHANGE_WEEKLY, BUILDINGS, LEVEL_REQ, HALL, NPC_BY_ID, DECOR_BY_ID, GEM_TO_FIAT, weekKey, NPC_MAX_LV, LAND, LAND_MAX } from './town'

/**
 * Everything RPG is derived from real data, so it syncs with no extra storage.
 * Only unlocked achievements are persisted (item "rpg") so they stay unlocked.
 */

/** the Bangkok calendar day of a timestamp (one clock for the whole app) */
const localDate = (iso) => bkkDayOf(iso)
const loggedDay = (t) => localDate(t.createdAt) || t.date

export const TITLES = [
  [1, 'ผู้ฝึกหัด', 'Novice'], [5, 'นักผจญภัย', 'Adventurer'], [10, 'นักสะสม', 'Collector'],
  [20, 'พ่อค้าผู้มั่งคั่ง', 'Merchant'], [30, 'ขุนนาง', 'Noble'], [50, 'ผู้พิทักษ์เส้นทาง', 'Road Warden'],
]
export const REALMS = [
  { min: -Infinity, name: 'แดนหมอกหนี้', en: 'Debt Mire', tier: 0 },
  { min: 0, name: 'หมู่บ้านเริ่มต้น', en: 'Starter Village', tier: 1 },
  { min: 10000, name: 'เมืองการค้า', en: 'Trade Town', tier: 2 },
  { min: 100000, name: 'ปราสาทมั่งคั่ง', en: 'Wealth Castle', tier: 3 },
  { min: 1000000, name: 'อาณาจักรทองคำ', en: 'Golden Kingdom', tier: 4 },
]

import { legacyLevel } from './levels'
import { lifeFx, smithBonus, mealPct, rollSupplies, campTick, ROUTINE_BY_ID, CAMP_SUP_DAYS, lsLevel, ROUTINES, REST_DAY_MAX, restShare } from './camp'
import { newUid as newUidEq } from './equip'
import { marketTick, merchantStock, MERCHANT_WIN, STALL_SLOTS, PRICE_MIN, PRICE_MAX, valueOf as eqValue, EQ_BAG_MAX, KIND_NAME } from './equip'
import { focusPp } from './forge'
import { eqFx, EQ_BY_ID, RARITY, canWear, slotsFor, rollOpt, rerollCost, upgradeCost, IMMORTAL, immortalP, shopPrice, powerOf, eqPoints } from './equip'
export { xpNeed, levelFromXp } from './levels'

const BOSS_KIND = {
  credit: { sprite: 'dragon', name: 'มังกรดอกเบี้ย', en: 'Interest Dragon' },
  loan: { sprite: 'golem', name: 'โกเลมผ่อนงวด', en: 'Installment Golem' },
}

export const ACHIEVEMENTS = [
  { id: 'read_first', name: 'นักอ่านหน้าใหม่', desc: 'อ่านหนังสือวันแรก', icon: 'book', habit: true },
  { id: 'book1', name: 'จบเล่มแรก', desc: 'อ่านหนังสือจบ 1 เล่ม', icon: 'book', habit: true },
  { id: 'book10', name: 'ชั้นหนังสือเต็มแถว', desc: 'อ่านจบ 10 เล่ม', icon: 'book', habit: true },
  { id: 'pages1000', name: 'พันหน้า', desc: 'อ่านรวม 1,000 หน้า', icon: 'book', habit: true },
  { id: 'read30', name: 'หนอนหนังสือ', desc: 'อ่านทุกวัน 30 วันติด', icon: 'book', habit: true },
  { id: 'ex_first', name: 'เหงื่อหยดแรก', desc: 'ออกกำลังกายวันแรก', icon: 'gym', habit: true },
  { id: 'ex7', name: 'ร่างเหล็ก', desc: 'ออกกำลังกายครบ 7 วันติด', icon: 'gym', habit: true },
  { id: 'push1000', name: 'พันวิดพื้น', desc: 'วิดพื้นสะสม 1,000 ครั้ง', icon: 'gym', habit: true },
  { id: 'reps10k', name: 'หมื่นครั้ง', desc: 'ทุกท่ารวม 10,000 ครั้ง', icon: 'gym', habit: true },
  { id: 'med_first', name: 'ลมหายใจแรก', desc: 'นั่งสมาธิครั้งแรก', icon: 'sparkles', habit: true },
  { id: 'med600', name: 'จิตนิ่ง', desc: 'สมาธิสะสม 10 ชั่วโมง', icon: 'sparkles', habit: true },
  { id: 'med30', name: 'พระธุดงค์', desc: 'นั่งสมาธิ 30 วันติด', icon: 'sparkles', habit: true },
  { id: 'sleep_first', name: 'หลับฝันดี', desc: 'บันทึกการนอนครั้งแรก', icon: 'home', habit: true },
  { id: 'sleep8x7', name: 'นอนเต็มอิ่ม', desc: 'นอน ≥ 8 ชม. 7 คืน', icon: 'home', habit: true },
  { id: 'ontime14', name: 'นาฬิกาชีวิต', desc: 'เข้านอนตรงเวลา 14 คืนติด', icon: 'home', habit: true },
  { id: 'carb7', name: 'ลาก่อนแป้ง', desc: 'ไม่กินแป้ง/น้ำตาล 7 วันติด', icon: 'health', habit: true },
  { id: 'carb30', name: 'สายคลีน', desc: 'ไม่กินแป้ง/น้ำตาล 30 วันติด', icon: 'health', habit: true },
  { id: 'vocab50', name: 'คำศัพท์ 50', desc: 'จำศัพท์ได้ 50 คำ', icon: 'edu', habit: true },
  { id: 'vocab300', name: 'นักภาษา', desc: 'จำศัพท์ได้ 300 คำ', icon: 'edu', habit: true },
  { id: 'allsix', name: 'วันสมบูรณ์แบบ', desc: 'ทำครบทั้ง 6 นิสัยในวันเดียว', icon: 'award', habit: true },
  { id: 'life_knight', name: 'อัศวินแห่งนิสัย', desc: 'ยศแห่งวินัยถึงขั้นอัศวิน', icon: 'shield', habit: true },
  { id: 'profit10k', name: 'กำไรหมื่นแรก', desc: 'กำไรจากการลงทุนรวม ฿10,000', icon: 'trending', habit: true },
  { id: 'first_step', name: 'ก้าวแรก', desc: 'บันทึกรายการแรก', icon: 'sparkles' },
  { id: 'streak7', name: 'วินัยเหล็ก', desc: 'บันทึกต่อเนื่อง 7 วัน', icon: 'zap' },
  { id: 'streak30', name: 'ตำนานแห่งวินัย', desc: 'บันทึกต่อเนื่อง 30 วัน', icon: 'award' },
  { id: 'first_strike', name: 'ดาบแรก', desc: 'ชำระหนี้ครั้งแรก', icon: 'shield' },
  { id: 'boss_slayer', name: 'ผู้ปราบบอส', desc: 'ปราบบอสหนี้ได้ 1 ตัว', icon: 'target' },
  { id: 'shield_wall', name: 'กำแพงโล่', desc: 'กันเงินชำระหนี้ครบ 100%', icon: 'vault' },
  { id: 'saver20', name: 'นักออม', desc: 'เดือนที่ออม ลงทุน และกันเงินจ่ายหนี้ได้ 20% ขึ้นไป', icon: 'piggy' },
  { id: 'investor', name: 'นักลงทุนฝึกหัด', desc: 'ส่งเงินเข้ากระเป๋าลงทุนครั้งแรก', icon: 'trending' },
  { id: 'first_loot', name: 'นักล่าสมบัติ', desc: 'ซื้อสินทรัพย์ลงทุนครั้งแรก', icon: 'gem' },
  { id: 'diversified', name: 'คลังหลากหลาย', desc: 'ถือสินทรัพย์ 3 ประเภทขึ้นไป', icon: 'coins' },
  { id: 'profit10', name: 'มือทอง', desc: 'พอร์ตกำไรเกิน 10%', icon: 'trending' },
  { id: 'goal_done', name: 'ผู้พิชิตเป้าหมาย', desc: 'ออมครบเป้าหมายแรก', icon: 'target' },
  { id: 'planner', name: 'นักวางแผน', desc: 'ตั้งงบประมาณหรือเป้าหมายการออม', icon: 'scale' },
  { id: 'txn100', name: 'นักบันทึก', desc: 'บันทึกครบ 100 รายการ', icon: 'book' },
  { id: 'free_land', name: 'พ้นแดนหมอก', desc: 'มูลค่าสุทธิเป็นบวก', icon: 'home' },
  { id: 'nw100k', name: 'ปราสาทแรก', desc: 'มูลค่าสุทธิถึง 100,000', icon: 'building' },
  { id: 'nw1m', name: 'เจ้าคลังทอง', desc: 'มูลค่าสุทธิถึง 1,000,000', icon: 'gem' },
  // the hunt, cards, crafting (game side)
  { id: 'hunt_first', name: 'นักล่าหน้าใหม่', desc: 'ล่ามอนสเตอร์ตัวแรก', px: 'Swords', group: 'game' },
  { id: 'hunt100', name: 'นักล่าร้อยตัว', desc: 'ล่ามอนสเตอร์รวม 100 ตัว', px: 'Swords', group: 'game' },
  { id: 'hunt1000', name: 'ตำนานนักล่า', desc: 'ล่ามอนสเตอร์รวม 1,000 ตัว', px: 'Swords', group: 'game' },
  { id: 'boss_first', name: 'ผู้โค่นบอส', desc: 'ปราบบอสประจำแผนที่ได้ 1 ตัว', px: 'tro_king_slime', group: 'game' },
  { id: 'boss_all', name: 'ผู้พิชิตแปดแดน', desc: 'ปราบบอสครบทั้ง 8 แผนที่', px: 'em_crown', group: 'game' },
  { id: 'nm_first', name: 'หลับตาแล้วยังสู้', desc: 'ปราบบอสฝันร้ายได้ 1 ดาว', px: 'em_night', group: 'game' },
  { id: 'nm_map', name: 'ฝันร้ายห้าดาว', desc: 'ปราบบอสฝันร้ายครบ 5 ดาวในแผนที่ใดก็ได้', px: 'Star', group: 'game' },
  { id: 'nm_all', name: 'ผู้ตื่นจากฝันร้ายทั้งแปด', desc: 'เก็บดาวฝันร้ายครบ 40 ดวง', px: 'em_crown', group: 'game' },
  { id: 'dex_map', name: 'นักบันทึกแดนเดียว', desc: 'สมุดมอนสเตอร์ครบ 1 แผนที่ (15 ตัว)', px: 'BookOpen', group: 'game' },
  { id: 'dex_all', name: 'สารานุกรมมอนสเตอร์', desc: 'สมุดมอนสเตอร์ครบทั้ง 120 ตัว', px: 'BookOpen', group: 'game' },
  { id: 'glow_first', name: 'แสงแรกในความมืด', desc: 'เจอตัวเรืองแสงครั้งแรก', px: 'em_glow', group: 'game' },
  { id: 'glow10', name: 'นักล่ายามราตรี', desc: 'เจอตัวเรืองแสงครบ 10 ชนิด', px: 'em_nighthunt', group: 'game' },
  { id: 'card_first', name: 'การ์ดใบแรก', desc: 'ได้การ์ดมอนสเตอร์ใบแรก', px: 'em_card', group: 'game' },
  { id: 'card50', name: 'นักสะสมการ์ด', desc: 'มีการ์ดครบ 50 ชนิด', px: 'em_album', group: 'game' },
  { id: 'card_max', name: 'การ์ดขั้นสูงสุด', desc: 'อัปการ์ดใบใดก็ได้ถึงขั้น 10', px: 'em_cardpack', group: 'game' },
  { id: 'card_glow', name: 'การ์ดเรืองแสง', desc: 'ได้การ์ดเรืองแสงใบแรก', px: 'em_cardglow', group: 'game' },
  { id: 'gold_smelt', name: 'ช่างหลอมทอง', desc: 'หลอมเศษทองคำเป็น GOLD ครั้งแรก', px: 'mat_shard', group: 'game' },
  { id: 'enh5', name: 'ช่างตีบวก', desc: 'ตีบวกอุปกรณ์ชิ้นใดก็ได้ถึง +5', px: 'fx_enh', group: 'game' },
  { id: 'enh10', name: 'ตีบวกสูงสุด', desc: 'ตีบวกอุปกรณ์ชิ้นใดก็ได้ถึง +10', px: 'fx_enh', group: 'game' },
  { id: 'relic_first', name: 'ของติดตัวชิ้นแรก', desc: 'ให้ชาวเมืองทำของติดตัวชิ้นแรก', px: 'rl_badge', group: 'game' },
  { id: 'chest_first', name: 'หีบแห่งวินัย', desc: 'เปิดหีบวินัยใบแรก', px: 'Gift', group: 'game' },
  { id: 'decor_first', name: 'แต่งเมือง', desc: 'สร้างของตกแต่งเมืองจากวัสดุชิ้นแรก', px: 'dc_fountain', group: 'game' },
  { id: 'eq_first', name: 'ของสวมใส่ชิ้นแรก', desc: 'ได้อุปกรณ์จากมอนสเตอร์ชิ้นแรก', px: 'eq_meadow_sword', group: 'game' },
  { id: 'eq_epic', name: 'ประกายสีม่วง', desc: 'ได้อุปกรณ์ระดับ Epic ขึ้นไป', px: 'eq_snow_staff1', group: 'game' },
  { id: 'eq_legend', name: 'ของในตำนาน', desc: 'ได้อุปกรณ์ระดับ Legendary', px: 'eq_shadow_headTop', group: 'game' },
  { id: 'eq_immortal', name: 'อมตะ', desc: 'ทำ พิธี Immortal สำเร็จ', px: 'eq_volcano_staff1', group: 'game' },
  { id: 'eq_fullset', name: 'ชุดครบสิบช่อง', desc: 'ใส่อุปกรณ์ครบ 10 ช่องให้สมาชิก 1 คน', px: 'eq_forest_body', group: 'game' },
  { id: 'eq_book48', name: 'นักสำรวจคลังอาวุธ', desc: 'สมุดอุปกรณ์พบครบ 48 ชิ้น', px: 'BookOpen', group: 'game' },
  { id: 'museum_hall', name: 'ภัณฑารักษ์', desc: 'พิพิธภัณฑ์ครบ 12 ชิ้นของแผนที่ใดก็ได้', px: 'eq_desert_acc', group: 'game' },
  { id: 'camp_first', name: 'คืนแรกใต้ดวงดาว', desc: 'ตั้งแคมป์ครั้งแรก', px: 'camp_tent', group: 'game' },
  { id: 'camp_rest7', name: 'นอนเต็มอิ่ม', desc: 'พักฟื้นในแคมป์ได้ 8 แต้มขึ้นไปในวันเดียว ครบ 7 วัน', px: 'camp_tent', group: 'game' },
  { id: 'ls5', name: 'มือใหม่หัดทำ', desc: 'ทักษะชีวิตใดก็ได้ถึงเลเวล 5', px: 'camp_anvil', group: 'game' },
  { id: 'ls10', name: 'ปรมาจารย์', desc: 'ทักษะชีวิตใดก็ได้ถึงเลเวล 10', px: 'camp_anvil', group: 'game' },
  { id: 'ls_all5', name: 'สารพัดช่าง', desc: 'ทักษะชีวิตครบ 8 อย่างถึงเลเวล 5', px: 'camp_pot', group: 'game' },
  { id: 'wheel_gold', name: 'โชคทองคำ', desc: 'วงล้อนำโชคหยุดที่ช่อง GOLD', px: 'em_gold', group: 'game' },
  { id: 'market_sale', name: 'พ่อค้าหน้าใหม่', desc: 'ขายอุปกรณ์ที่แผงตลาดได้ชิ้นแรก', px: 'em_moneybag', group: 'game' },
  { id: 'merchant_buy', name: 'ลูกค้าวันอาทิตย์', desc: 'ซื้ออุปกรณ์จากพ่อค้าวันอาทิตย์', px: 'em_handshake', group: 'game' },
  { id: 'story_full', name: 'นักเล่าตำนาน', desc: 'เปิดเรื่องราวครบ 3 บทของแผนที่ใดก็ได้', px: 'ScrollText', group: 'game' },
  // fortune
  { id: 'birth_set', name: 'รู้จักดวงตัวเอง', desc: 'ใส่ข้อมูลวันเกิดในเมนูดวงชะตา', px: 'ft_yinyang', group: 'fortune' },
  { id: 'tarot_first', name: 'ไพ่ใบแรก', desc: 'จั่วไพ่ยิปซีประจำวันครั้งแรก', px: 'tr_back', group: 'fortune' },
  { id: 'tarot30', name: 'นักอ่านไพ่', desc: 'จั่วไพ่ประจำวันครบ 30 วัน', px: 'ft_ball', group: 'fortune' },
  { id: 'tarot_review10', name: 'ทบทวนตัวเอง', desc: 'ทบทวนไพ่ตอนเย็น 10 ครั้ง', px: 'ev_study', group: 'fortune' },
  // degrees from the language curriculum (these do pay XP and GOLD like habit trophies: real study)
  ...COURSE_LANGS.flatMap((lang) => [1, 2, 3, 4].map((k) => ({
    id: `deg_${lang}${k}`, name: `${DEGREES[k]}ภาษา${LANG_TH[lang]}`, group: 'degree', px: 'GraduationCap', lang, lv: k,
    desc: `จบช่วง 1${k > 1 ? `–${k}` : ''} (บท 1–${k * 8}) ของหลักสูตรภาษา${LANG_TH[lang]}${k === 1 ? ' · ได้ชุดบัณฑิตฟรี' : k === 3 ? ' · ได้ทหารเงาประจำภาษาฟรี' : ''}`,
  }))),
  { id: 'deg_doctor', name: `${DOCTOR}สี่ภาษา`, desc: 'จบหลักสูตรครบ 32 บททั้ง 4 ภาษา · ได้ชุดดุษฎีบัณฑิตฟรี', group: 'degree', px: 'Award' },
]
setAchNames(Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a.name])))

/**
 * Real-life milestones (they replaced real-life XP when levels moved to hunting). Each pays FIAT and 1 free skill point
 * (no GOLD: GOLD stays with the older habit/money trophies); some also unlock a special skill (SPECIALS).
 */
import { SPECIALS } from './specials'
export { SPECIALS }
const LIFE = [
  // [metric, need, name, icon, fiat, special, habit]
  ['logdays', 30, 'บันทึกครบ 30 วัน', 'book', 300], ['logdays', 100, 'บันทึกครบ 100 วัน', 'book', 1000], ['logdays', 365, 'บันทึกครบหนึ่งปี', 'award', 3000, 'iron_heart'], ['logdays', 1000, 'บันทึกครบพันวัน', 'award', 10000, 'chronicler'],
  ['pays', 10, 'ชำระหนี้ 10 ครั้ง', 'shield', 300], ['pays', 50, 'ชำระหนี้ 50 ครั้ง', 'shield', 1000, 'debt_hunter'], ['pays', 100, 'ชำระหนี้ 100 ครั้ง', 'shield', 3000],
  ['leftover', 3, 'เงินเหลือ 3 เดือน', 'piggy', 300], ['leftover', 12, 'เงินเหลือ 12 เดือน', 'piggy', 1000], ['leftover', 36, 'เงินเหลือ 36 เดือน', 'piggy', 3000],
  ['save20', 6, 'ออม 20% ได้ 6 เดือน', 'piggy', 1000], ['save20', 12, 'ออม 20% ได้ 12 เดือน', 'piggy', 3000, 'thrift_hand'], ['save20', 24, 'ออม 20% ได้ 24 เดือน', 'piggy', 6000],
  ['invest', 10000, 'ส่งเงินลงทุนรวม ฿10,000', 'trending', 300], ['invest', 100000, 'ส่งเงินลงทุนรวม ฿100,000', 'trending', 1000, 'patient_eye'], ['invest', 1000000, 'ส่งเงินลงทุนรวม ฿1,000,000', 'trending', 6000],
  ['buys', 10, 'ซื้อสินทรัพย์ 10 ครั้ง', 'gem', 300], ['buys', 50, 'ซื้อสินทรัพย์ 50 ครั้ง', 'gem', 1000],
  ['habits', 100, 'ทำนิสัย 100 ครั้ง', 'sparkles', 300, null, true], ['habits', 500, 'ทำนิสัย 500 ครั้ง', 'sparkles', 1000, null, true], ['habits', 2000, 'ทำนิสัย 2,000 ครั้ง', 'sparkles', 3000, 'still_mind', true],
  ['books', 5, 'อ่านจบ 5 เล่ม', 'book', 1000, null, true], ['books', 25, 'อ่านจบ 25 เล่ม', 'book', 3000, 'book_sage', true],
  ['words', 1000, 'จำศัพท์ได้ 1,000 คำ', 'edu', 1000, null, true], ['words', 3000, 'จำศัพท์ได้ 3,000 คำ', 'edu', 3000, null, true],
  ['phase', 2, 'ถึงขั้นการเงิน 2 · สร้างเกราะ', 'shield', 500], ['phase', 3, 'ถึงขั้นการเงิน 3 · มั่นคง', 'shield', 1500], ['phase', 4, 'ถึงขั้นการเงิน 4 · สร้างอิสรภาพ', 'award', 4000],
  ['emerg', 1, 'เงินสำรองฉุกเฉิน 1 เดือน', 'vault', 300], ['emerg', 3, 'เงินสำรองฉุกเฉิน 3 เดือน', 'vault', 800], ['emerg', 6, 'เงินสำรองฉุกเฉิน 6 เดือน', 'vault', 2000], ['emerg', 9, 'เงินสำรองฉุกเฉิน 9 เดือน', 'vault', 3000], ['emerg', 12, 'เงินสำรองฉุกเฉิน 12 เดือน', 'vault', 5000],
  ['investv', 100000, 'เงินลงทุนรวม ฿100,000', 'trending', 1000], ['investv', 500000, 'เงินลงทุนรวม ฿500,000', 'trending', 3000], ['investv', 1000000, 'เงินลงทุนรวม ฿1,000,000', 'gem', 6000],
  ['fi', 10, 'อิสรภาพทางการเงิน 10%', 'target', 1000], ['fi', 25, 'อิสรภาพทางการเงิน 25%', 'target', 3000], ['fi', 50, 'อิสรภาพทางการเงิน 50%', 'target', 6000], ['fi', 100, 'อิสรภาพทางการเงิน 100%', 'award', 10000],
  ['dca', 3, 'DCA ตรงรอบติดกัน 3 รอบ', 'trending', 500], ['dca', 6, 'DCA ตรงรอบติดกัน 6 รอบ', 'trending', 1500], ['dca', 12, 'DCA ตรงรอบครบ 12 รอบติด', 'trending', 4000],
  ['ammo', 1, 'ใช้เงินกระสุนซื้อครั้งแรก', 'target', 300], ['ammo', 5, 'ใช้เงินกระสุนซื้อครบ 5 ครั้ง', 'target', 1000], ['ammofull', 1, 'กระสุนเต็มเพดาน', 'target', 1000],
  ['lessons', 10, 'ผ่านบทเรียนภาษา 10 บท', 'edu', 300, null, true], ['lessons', 50, 'ผ่านบทเรียนภาษา 50 บท', 'edu', 1000, 'polyglot', true], ['lessons', 128, 'ผ่านบทเรียนครบทั้ง 128 บท', 'edu', 3000, null, true],
]
/** daily stamina from the security phase (Financial Waterfall): the more secure your real money, the more the party can hunt */
export const PHASE_STAMINA = [0, 0, 1, 2, 3]
/** สูตรโกง (Settings → เกม): stamina ×2, drops ×2 (never gold shards), game FIAT ×2 (town income, item sales). GOLD is never touched. */
export const cheatOf = (data = {}) => ({ stam: !!data.cheat?.stam, drop: !!data.cheat?.drop, fiat: !!data.cheat?.fiat })
export const LIFE_ACH = LIFE.map(([metric, need, name, icon, fiat, special, habit]) => ({
  id: `life_${metric}_${need}`, name, icon, metric, need, fiat, special: special || null, life: true, ...(habit ? { habit: true } : {}),
  desc: `${name} · รางวัล ${fiat.toLocaleString()} FIAT + แต้มสกิลอิสระ 1${special ? ` · ปลดล็อกสกิลพิเศษ “${SPECIALS[special].name}” (${SPECIALS[special].text})` : ''}`,
}))
ACHIEVEMENTS.push(...LIFE_ACH)
const LIFE_BY_ID = Object.fromEntries(LIFE_ACH.map((a) => [a.id, a]))

/** DCA streak (payday cycles in a row with a buy from the DCA wallet), buys from the ammo wallet, ammo wallet at its cap */
function investLife(txns, settings, balances) {
  const T = settings.allocation?.targets || {}, S = finSettings(settings)
  const dca = T.invest ? dcaStatus(txns, T.invest, S.payday).streak : 0
  if (!T.ammo) return { dca, ammo: 0, ammofull: 0 }
  const ammo = txns.filter((t) => t.kind === 'trade' && t.side === 'buy' && t.account === T.ammo).length
  const cap = ammoCapOf(txns)
  return { dca, ammo, ammofull: cap > 0 && (balances[T.ammo] || 0) >= cap - 0.5 ? 1 : 0 }
}
/** habit, money and degree trophies pay this FIAT too (it replaced their +50 XP) */
const ACH_FIAT = 100
/** add two effect maps key by key (relics, shadows and special skills can share a key) */
const sumFx = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] || 0) + v; return o }
/** game and fortune trophies pay no GOLD (GOLD stays scarce; the hunt already rewards those) */
const ACH_NO_GOLD = new Set(ACHIEVEMENTS.filter((a) => (a.group && a.group !== 'degree') || a.life).map((a) => a.id))

const addDaysISO = (d, n) => addBkk(d, n) // pure calendar math, no time zone

function computeRpg({ accounts, txns, settings, balances, summary, unlocked, portfolio, goals = [], budgets = [], catById = {}, data = {}, privacy = false, wx = null, btcPct = null, habits = null, habitDays = {}, books = [] }) {
  portfolio ||= { open: [], value: 0, pnlPct: 0, byType: {} }
  const typesHeld = Object.keys(portfolio.byType).filter((k) => portfolio.byType[k] > 0).length
  const accById = Object.fromEntries(accounts.map((a) => [a.id, a]))
  const today = todayISO()
  const evNow = thaiEvent(today, settings.payday)
  const chrono = [...txns].sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')))

  // ---------- bosses (each debt account) ----------
  const bosses = accounts.filter((a) => (a.type === 'credit' || a.type === 'loan') && !a.archived).map((a) => {
    let bal = a.opening || 0, peak = Math.max(0, -bal), dmg = 0, hits = 0
    for (const t of chrono) {
      for (const p of postingsOf(t, accById, settings)) {
        if (p.acc !== a.id) continue
        bal = round2(bal + p.amt)
        peak = Math.max(peak, -bal)
        if (p.amt > 0 && (t.kind === 'payment' || (a.viaCard && t.instOf === a.id))) { dmg += p.amt; hits++ } // a card-installment loan is hit by each installment billed to the card
      }
    }
    let owed = Math.max(0, -(balances[a.id] || 0))
    // Financial Waterfall: card spending is a burden the moment you swipe, so the card dragon heals with every swipe
    // (its HP is the whole unpaid card balance); past the due date it is enraged (overdue)
    let overdue = false, cycle = null, inst = null
    if (a.type === 'credit') { cycle = cardCycle(a, txns, accById, settings, todayISO()); overdue = !!cycle?.overdue }
    if (a.viaCard) {
      // paid through the card: no direct attack; each statement date moves one installment onto the card bill
      const sch = instSchedule(a, accById[a.viaCard]), t0 = todayISO(), next = sch.find((x) => x.date > t0)
      inst = { card: accById[a.viaCard]?.name || 'บัตรเครดิต', done: sch.filter((x) => x.date <= t0).length, count: sch.length, next: next ? { date: next.date, amount: round2((Number(a.instPrincipal) || 0) + (Number(a.instInterest) || 0)) } : null }
    }
    const kind = BOSS_KIND[a.type]
    return {
      id: a.id, account: a, sprite: kind.sprite, name: `${kind.name}`, en: kind.en, accName: a.name,
      hp: owed, maxHp: Math.max(peak, owed), damage: round2(dmg), hits,
      level: Math.max(1, Math.ceil(Math.max(peak, owed) / 5000)),
      defeated: peak > 0 && owed <= 0, active: owed > 0, overdue, cycle, inst,
    }
  }).filter((b) => b.maxHp > 0)
  // ---------- goal bosses: each savings goal is a creature you defeat by filling it ----------
  const goalBosses = goals.filter((g) => g.target > 0 && g.account).map((g) => {
    const saved = Math.max(0, balances[g.account] || 0)
    const left = Math.max(0, round2(g.target - saved))
    return {
      id: `goal:${g.id}`, goal: g, sprite: 'slime', name: 'สไลม์เป้าหมาย', en: 'Goal Slime', accName: g.name,
      hp: left, maxHp: g.target, damage: round2(Math.min(saved, g.target)), hits: 0,
      level: Math.max(1, Math.ceil(g.target / 10000)), defeated: saved >= g.target, active: left > 0, isGoal: true,
    }
  })
  bosses.push(...goalBosses)

  // ---------- activity ----------
  const days = new Map()
  for (const t of txns) { const d = loggedDay(t); days.set(d, (days.get(d) || 0) + 1) }
  // a day with any habit done counts as an active day too
  for (const d of habits?.activeDays || []) if (!days.has(d)) days.set(d, 1)
  // "วันนี้ไม่ใช้เงิน" days count as logged days (no entry, but a conscious decision)
  const noSpendMarks = data?.noSpend || {}
  for (const d of Object.keys(noSpendMarks)) if (!days.has(d)) days.set(d, 1)
  let noSpendStreak = 0
  {
    let k = noSpendMarks[today] ? today : addBkk(today, -1)
    while (noSpendMarks[k]) { noSpendStreak++; k = addBkk(k, -1) }
  }
  const noSpendTotal = Object.keys(noSpendMarks).length
  let streak = 0
  {
    let k = days.has(today) ? today : addBkk(today, -1)
    while (days.has(k)) { streak++; k = addBkk(k, -1) }
  }

  let bestStreak = streak
  {
    const sorted = [...days.keys()].filter(Boolean).sort()
    let run = 0, prev = null
    for (const k of sorted) {
      const d = new Date(k + 'T12:00:00')
      run = prev && (d - prev) / 86400000 < 1.5 ? run + 1 : 1
      bestStreak = Math.max(bestStreak, run); prev = d
    }
  }

  const months = {}
  for (const t of txns) {
    const m = monthKey(t.date)
    months[m] ||= { inc: 0, exp: 0 }
    if (t.kind === 'income') months[m].inc += t.amount
    if (t.kind === 'expense') months[m].exp += t.amount
  }
  const investIds = new Set(accounts.filter((a) => a.type === 'invest').map((a) => a.id))
  let investIn = 0, payments = 0
  for (const t of txns) {
    if (t.kind === 'payment') payments++
    if (t.kind === 'income' && t.split) for (const [k, v] of Object.entries(t.split)) if (investIds.has(k)) investIn += v
    if (t.kind === 'transfer' && investIds.has(t.to) && !investIds.has(t.account)) investIn += t.amount
  }

  // ---------- saver rank: (saving + invest + reserve inflow) / income, this month and last ----------
  const rankOf = (ratio) => ratio >= 0.3 ? { id: 'legend', name: 'ตำนานนักออม', emoji: '👑', min: 0.3 } : ratio >= 0.2 ? { id: 'sage', name: 'ปราชญ์การเงิน', emoji: '🔮', min: 0.2 } : ratio >= 0.1 ? { id: 'saver', name: 'นักออม', emoji: '🐷', min: 0.1 } : { id: 'novice', name: 'ฝึกหัด', emoji: '🌱', min: 0 }
  const saveRatioOf = (mk) => {
    let inc = 0, sav = 0
    const typeOf = (id) => accById[id]?.type
    for (const t of txns) {
      if (monthKey(t.date) !== mk) continue
      if (t.kind === 'income') { inc += t.amount; if (t.split) for (const [k, v] of Object.entries(t.split)) if (['saving', 'emergency', 'invest', 'reserve'].includes(typeOf(k))) sav += v }
      if (t.kind === 'transfer' && ['saving', 'emergency', 'invest', 'reserve'].includes(typeOf(t.to)) && !['saving', 'emergency', 'invest', 'reserve'].includes(typeOf(t.account))) sav += t.amount
      if (t.kind === 'trade' && t.side === 'buy' && t.account && !['invest'].includes(typeOf(t.account))) sav += t.total || t.amount || 0
    }
    return inc > 0 ? Math.min(1, sav / inc) : null
  }
  const thisMonthRatio = saveRatioOf(monthKey(today))
  const lastMonthKey = shiftMonth(monthKey(today), -1)
  const lastMonthRatio = saveRatioOf(lastMonthKey)
  const rankRatio = thisMonthRatio ?? lastMonthRatio ?? 0
  const rank = { ...rankOf(rankRatio), ratio: rankRatio, thisMonth: thisMonthRatio, lastMonth: lastMonthRatio, next: [0.1, 0.2, 0.3].find((x) => x > rankRatio) ?? null }

  // ---------- achievements (persisted once unlocked) ----------
  const goodMonths = Object.values(months).filter((m) => m.inc > 0 && (m.inc - m.exp) / m.inc >= 0.2).length
  const h = habits
  // Financial Waterfall (waterfall.js): phase, emergency months, investment and freedom drive gear, buffs and milestones
  const fin = financeState({ accounts, balances, summary, txns, catById, settings, portfolioValue: portfolio?.value || 0, today })
  const cond = {
    read_first: !!(h && h.by.read.total > 0),
    book1: !!(h && h.finished.length >= 1),
    book10: !!(h && h.finished.length >= 10),
    pages1000: !!(h && h.pagesTotal >= 1000),
    read30: !!(h && h.by.read.best >= 30),
    ex_first: !!(h && h.by.exercise.total > 0),
    ex7: !!(h && h.by.exercise.best >= 7),
    push1000: !!(h && h.reps.push >= 1000),
    reps10k: !!(h && h.reps.push + h.reps.squat + h.reps.sit >= 10000),
    med_first: !!(h && h.by.meditate.total > 0),
    med600: !!(h && h.medMin >= 600),
    med30: !!(h && h.by.meditate.best >= 30),
    sleep_first: !!(h && h.sleeps.length > 0),
    sleep8x7: !!(h && h.sleeps.filter((x) => x.hours >= 8).length >= 7),
    ontime14: !!(h && h.by.sleep.best >= 14),
    carb7: !!(h && h.by.nocarb.best >= 7),
    carb30: !!(h && h.by.nocarb.best >= 30),
    vocab50: !!(h && h.learnt >= 50),
    vocab300: !!(h && h.learnt >= 300),
    allsix: !!(h && Object.values(h.by).filter((x) => x.id !== 'nospend' && x.today >= 1).length >= 6),
    life_knight: !!(h && h.life >= 0.6),
    profit10k: !!((data.profitPeak || 0) >= 10000),
    first_step: txns.length > 0,
    streak7: streak >= 7, streak30: streak >= 30,
    first_strike: payments > 0,
    boss_slayer: bosses.some((b) => b.defeated),
    shield_wall: summary.target > 0 && summary.coverage >= 1,
    saver20: goodMonths > 0,
    investor: investIn > 0,
    txn100: txns.length >= 100,
    goal_done: goals.some((g) => g.target > 0 && (balances[g.account] || 0) >= g.target),
    planner: goals.length > 0 || budgets.length > 0,
    first_loot: txns.some((t) => t.kind === 'trade' && t.side === 'buy'),
    diversified: typesHeld >= 3,
    profit10: portfolio.cost > 0 && portfolio.pnlPct >= 0.1,
    free_land: txns.length > 0 && summary.net >= 0,
    nw100k: summary.net >= 100000,
    nw1m: summary.net >= 1000000,
  }
  // game and fortune achievements, with progress for the countable ones
  const fm = { ...emptyFarm(), ...(data.farm || {}) }, ft = useStore.getState().items.fortune?.data || {}
  const kills = Object.values(fm.kills || {}).reduce((a, b) => a + b, 0)
  const bossMaps = MAPS.filter((m) => (fm.bossKills || {})[m.id] > 0).length
  const dexN = Object.values(fm.dex || {}).filter((v) => v > 0).length, dexMap = Math.max(0, ...MAPS.map((m) => m.mons.filter((x) => (fm.dex || {})[x.id] > 0).length))
  const glowN = Object.values(fm.glowDex || {}).filter((v) => v > 0).length
  const cardN = Object.values(fm.cards || {}).filter((v) => v > 0).length, cardTop = Math.max(0, ...Object.values(fm.cards || {}))
  const enhTop = Math.max(0, ...Object.values(fm.enh || {})), tarotDays = Object.values(ft.tarot || {}), reviews = tarotDays.filter((x) => x.review).length
  const eqd = fm.eq || {}, eqAll = [...(eqd.bag || []), ...Object.values(eqd.museum || {})]
  const eqSeen = Object.keys(eqd.seen || {}).length, eqTop = Math.max(-1, ...Object.values(eqd.seen || {}), ...eqAll.map((x) => x.r))
  const museumMap = Math.max(0, ...MAPS.map((m) => Object.keys(eqd.museum || {}).filter((b) => b.startsWith(`eq_${m.id}_`)).length))
  const lsLv = ROUTINES.map((r) => lsLevel((fm.life || {})[r.id] || 0).lv), lsTop = Math.max(...lsLv), ls5n = lsLv.filter((v) => v >= 5).length
  const fullSet = Math.max(0, ...Object.values(eqd.worn || {}).map((sl) => Object.values(sl || {}).filter((u) => (eqd.bag || []).some((x) => x.u === u)).length))
  const prog = {
    eq_book48: [eqSeen, 48], museum_hall: [museumMap, 12], ls5: [lsTop, 5], ls10: [lsTop, 10], camp_rest7: [fm.camp?.restFull || 0, 7], ls_all5: [ls5n, 8], eq_fullset: [fullSet, 10],
    hunt100: [kills, 100], hunt1000: [kills, 1000], boss_all: [bossMaps, MAPS.length], nm_map: [Math.max(0, ...Object.values(fm.nm?.best || {})), NM_STARS], nm_all: [nmTotal(fm), 40], dex_map: [dexMap, 15], dex_all: [dexN, MON_COUNT],
    glow10: [glowN, 10], card50: [cardN, 50], card_max: [cardTop, CARD_MAX], enh5: [enhTop, 5], enh10: [enhTop, 10], tarot30: [tarotDays.length, 30], tarot_review10: [reviews, 10],
    ...Object.fromEntries(COURSE_LANGS.flatMap((lang) => [1, 2, 3, 4].map((k) => [`deg_${lang}${k}`, [Math.min(k, h?.path?.degree?.[lang] || 0), k]]))),
    deg_doctor: [COURSE_LANGS.filter((l) => (h?.path?.degree?.[l] || 0) >= 4).length, 4],
  }
  Object.assign(cond, {
    hunt_first: kills > 0, hunt100: kills >= 100, hunt1000: kills >= 1000, boss_first: bossMaps > 0, boss_all: bossMaps >= MAPS.length, nm_first: nmTotal(fm) > 0, nm_map: Object.values(fm.nm?.best || {}).some((v) => v >= NM_STARS), nm_all: nmTotal(fm) >= 40,
    dex_map: dexMap >= 15, dex_all: dexN >= MON_COUNT, glow_first: glowN > 0, glow10: glowN >= 10,
    card_first: cardN > 0, card50: cardN >= 50, card_max: cardTop >= CARD_MAX, card_glow: Object.values(fm.glowCards || {}).some(Boolean),
    gold_smelt: (fm.goldMade || 0) > 0, enh5: enhTop >= 5, enh10: enhTop >= 10, relic_first: Object.values(fm.relics || {}).some((v) => v > 0),
    chest_first: Object.keys(fm.chests || {}).length > 0, decor_first: Object.keys(data.town?.decor || {}).some((k) => CRAFT_DECOR[k]),
    eq_first: (eqd.found || 0) > 0 || eqAll.length > 0, eq_epic: eqTop >= 2, eq_legend: eqTop >= 3, eq_immortal: eqTop >= 4, eq_fullset: fullSet >= 10,
    eq_book48: eqSeen >= 48, museum_hall: museumMap >= 12, camp_first: !!fm.camp?.since, camp_rest7: (fm.camp?.restFull || 0) >= 7, ls5: lsTop >= 5, ls10: lsTop >= 10, ls_all5: ls5n >= 8,
    wheel_gold: Object.values(data.npcQuests || {}).some((x) => x?.spin?.k === 'gold'),
    market_sale: (eqd.sales || []).length > 0, merchant_buy: (fm.eqShop?.bought || []).length > 0 || !!fm.eqBought,
    story_full: MAPS.some((m) => (fm.kills || {})[m.id] >= 15 && (fm.bossKills || {})[m.id] > 0),
    ...Object.fromEntries(COURSE_LANGS.flatMap((lang) => [1, 2, 3, 4].map((k) => [`deg_${lang}${k}`, (h?.path?.degree?.[lang] || 0) >= k]))),
    deg_doctor: COURSE_LANGS.every((l) => (h?.path?.degree?.[l] || 0) >= 4),
    birth_set: !!ft.birth?.date, tarot_first: tarotDays.length > 0, tarot30: tarotDays.length >= 30, tarot_review10: reviews >= 10,
  })
  // real-life milestones (LIFE_ACH): progress from the same numbers the old XP used
  const lifeVal = {
    logdays: days.size, pays: payments, leftover: Object.values(months).filter((m) => m.inc > m.exp && m.inc > 0).length, save20: goodMonths,
    invest: investIn, buys: txns.filter((t) => t.kind === 'trade' && t.side === 'buy').length,
    habits: h ? Object.values(h.by).reduce((t, x) => t + (x.total || 0), 0) : 0, books: h ? h.finished.length : 0, words: h ? h.learnt : 0, lessons: h?.path?.lessons || 0,
    phase: fin.phase, emerg: fin.emergency > 0 ? Math.floor(fin.months * 10) / 10 : 0, investv: fin.invest, fi: Math.floor(fin.fiPct * 100),
    ...investLife(txns, settings, balances),
  }
  for (const a of LIFE_ACH) { cond[a.id] = lifeVal[a.metric] >= a.need; prog[a.id] = [lifeVal[a.metric], a.need] }
  const achievements = ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: unlocked[a.id] || null, ready: !!cond[a.id], prog: prog[a.id] || null }))
  const lifeGot = achievements.filter((a) => a.life && (a.unlockedAt || a.ready))
  const lifeAch = { pts: lifeGot.length }
  const specialFx = {}
  for (const a of lifeGot) if (a.special) { const x = SPECIALS[a.special]; specialFx[x.key] = (specialFx[x.key] || 0) + x.val }
  // the pet's small perk (party.js PET_PERK)
  const growth = growthOf({ habits: h, noSpendTotal })
  const petId = data.equip?.pet && (data.owned || {})[data.equip.pet] ? data.equip.pet : 'pet_fox', petJoy = data.farm?.petJoy === today, petPerk = petPerkOf(petId, growth.pet.stage, petJoy ? BN.joyMul(data.farm?.petJoyN || 0) : false)
  for (const [k, v] of Object.entries(petPerk.fx || {})) specialFx[k] = (specialFx[k] || 0) + v
  // the five life areas (last 30 days, STATUS card) give a small daily buff, up to the full value at 100%
  const life = lifeStats({ days: habitDays, noSpend: noSpendMarks, loggedDays: new Set(txns.map(loggedDay)), saveRate: thisMonthRatio ?? lastMonthRatio, coverage: summary.target > 0 ? summary.coverage : null, emergency: fin.emergencyPct, today })
  life.buffs = lifeBuffs(life)
  for (const b of life.buffs) if (b.value) specialFx[b.key] = (specialFx[b.key] || 0) + b.value
  // legendary skills (real habits) and the parallel selves (language degrees) add to the same fight fx
  const legends = legendState({ days: habitDays, noSpend: noSpendMarks, logged: new Set(txns.map(loggedDay)), today })
  const parallel = parallelState(h?.path?.degree || {}, COURSE_LANGS.every((l) => (h?.path?.degree?.[l] || 0) >= 4))
  for (const L of legends) for (const [k, v] of Object.entries(L.fxv)) specialFx[k] = (specialFx[k] || 0) + v
  for (const [k, v] of Object.entries(parallel.fx)) specialFx[k] = (specialFx[k] || 0) + v
  const newlyUnlocked = achievements.filter((a) => a.ready && !a.unlockedAt).map((a) => a.id)
  const unlockedCount = achievements.filter((a) => a.unlockedAt || a.ready).length

  // ---------- XP ----------
  let xp = 0
  const xpParts = []
  const add = (label, v) => { v = Math.round(v); if (v > 0) { xp += v; xpParts.push([label, v]) } }
  add('วันที่บันทึกรายการ', days.size * 10)
  add('รายการที่บันทึก', [...days.values()].reduce((s, n) => s + Math.min(5, n) * 2, 0))
  add('โจมตีบอส (ชำระหนี้)', txns.filter((t) => t.kind === 'payment').reduce((s, t) => s + 20 + Math.min(200, t.amount / 200), 0))
  add('เดือนที่มีเงินเหลือ', Object.values(months).filter((m) => m.inc > m.exp && m.inc > 0).length * 100)
  add('เดือนที่ออม ลงทุน และกันเงินจ่ายหนี้ 20%+', goodMonths * 100)
  add('ส่งเงินไปลงทุน', investIn / 500)
  add('ซื้อสินทรัพย์ลงทุน', txns.filter((t) => t.kind === 'trade' && t.side === 'buy').reduce((s, t) => s + 15 + Math.min(300, (t.amount || t.total || 0) / 500), 0))
  if (habits) {
    add('นิสัยที่ทำ', Object.values(habits.by).reduce((s, h) => s + h.total * 5, 0))
    add('หนังสือที่อ่านจบ', habits.finished.length * 100)
    add('คำศัพท์ที่จำได้', habits.learnt)
  }
  if (habits?.path) {
    add('บทเรียนภาษาที่ผ่าน', habits.path.lessons * LESSON_XP)
    add('จุดตรวจหลักสูตรภาษา', habits.path.checkpoints.length * CHECKPOINT_XP)
  }
  add('Achievement', achievements.filter((a) => (a.unlockedAt || a.ready) && (!a.group || a.group === 'degree')).length * 50) // game & fortune trophies: honour only
  add('ล่ามอนสเตอร์ (ชนะตัวละ 1 สูงสุดวันละ 30)', data.farm?.huntXp?.total || 0)
  const realmNet = Math.max(summary.net, data.peakNet || 0) // the highest you ever reached: market dips never take land away
  const realmNow = [...REALMS].reverse().find((r) => realmNet >= r.min)
  const debtFog = Math.min(0.55, summary.debts / Math.max(1, summary.assets + summary.debts))
  const town = computeTown(data, { realmTier: realmNow.tier, streak })
  if (town.xpBonus) add(`ห้องสมุด +${town.xpBonus}%`, (xp * town.xpBonus) / 100)
  if (town.skinPerk?.xpPct) add(`ชุดที่สะสม +${town.skinPerk.xpPct}%`, (xp * town.skinPerk.xpPct) / 100)
  const legacy = legacyLevel(xp) // the old real-life XP: only the starting level of the party in the hunting-XP system

  // ---------- stats 0..99 ----------
  const cur = months[monthKey(today)] || { inc: 0, exp: 0 }
  const rate = cur.inc > 0 ? (cur.inc - cur.exp) / cur.inc : 0
  const avgExp = Object.values(months).reduce((s, m) => s + m.exp, 0) / Math.max(1, Object.keys(months).length)
  const cash = summary.byType.cash || 0
  const assets = Math.max(1, summary.assets)
  const clamp = (v) => Math.max(0, Math.min(99, Math.round(v)))
  const stats = [
    { key: 'STR', name: 'พลังออม', value: clamp(rate * 200), hint: 'อัตราการออมเดือนนี้' },
    { key: 'DEF', name: 'ป้องกัน', value: clamp((summary.target > 0 ? summary.coverage : 1) * 60 + Math.min(39, avgExp > 0 ? (cash / avgExp) * 10 : 0)), hint: 'เงินกันชำระหนี้ + เงินสำรองกี่เดือน' },
    { key: 'INT', name: 'ปัญญา', value: clamp((((summary.byType.invest || 0) + (summary.byType.saving || 0) + portfolio.value) / assets) * 150 + typesHeld * 8), hint: 'สัดส่วนเงินลงทุน/ออม + ความหลากหลายของพอร์ต' },
    { key: 'AGI', name: 'วินัย', value: clamp(streak * 3.3), hint: 'บันทึกต่อเนื่อง (วัน)' },
    { key: 'LUK', name: 'โชค', value: clamp(50 + (portfolio.cost > 0 ? portfolio.pnlPct * 200 : 0)), hint: 'ผลตอบแทนพอร์ตลงทุน (50 = เท่าทุน)' },
  ]

  // ---------- life areas (last 30 days, as share of the plan kept) + permanent growth of the party ----------

  // ---------- quests (rewards: FIAT for daily, GOLD for weekly / monthly / main) ----------
  const startOfWeek = weekKey()
  const lastWeek = addBkk(startOfWeek, -7)
  const todayCount = days.get(today) || 0
  const weekDays = [...days.keys()].filter((d) => d >= startOfWeek && d <= today).length
  const weekHits = txns.filter((t) => t.kind === 'payment' && t.date >= startOfWeek).length
  const investWeek = txns.filter((t) => t.date >= startOfWeek && ((t.kind === 'transfer' && investIds.has(t.to) && !investIds.has(t.account)) || (t.kind === 'income' && t.split && Object.keys(t.split).some((k) => investIds.has(k))) || (t.kind === 'trade' && t.side === 'buy'))).length
  const firstDay = chrono[0]?.date || today
  const spendDays = new Set(txns.filter((t) => t.kind === 'expense').map((t) => t.date))
  let noSpend = 0
  for (let k = startOfWeek; k < today; k = addBkk(k, 1)) {
    if (k >= firstDay && !spendDays.has(k)) noSpend++
  }
  const weekSpend = (from, to) => txns.filter((t) => t.kind === 'expense' && t.date >= from && t.date < to).reduce((s, t) => s + t.amount, 0)
  const wkShift = (k, n) => addBkk(k, 7 * n)
  const lastWeekSpend = weekSpend(lastWeek, startOfWeek)
  // เข้าพรรษา: last week within budget (monthly budgets scaled to a week; no budgets → the usual weekly average)
  const budgetWeekOf = () => budgets.reduce((t, b) => t + (Number(b.limit ?? b.amount) || 0), 0) * 7 / 30.44
  const prevWeeks = [1, 2, 3, 4].map((n) => weekSpend(wkShift(lastWeek, -n), wkShift(lastWeek, -n + 1)))
  const prevAvg = prevWeeks.filter((v) => v > 0).length >= 2 ? prevWeeks.reduce((a, b) => a + b, 0) / prevWeeks.filter((v) => v > 0).length : 0
  const budgetWeek = budgetWeekOf()
  const budgetCats = new Set(budgets.map((b) => b.category))
  const lastWeekBudgeted = txns.filter((t) => t.kind === 'expense' && budgetCats.has(t.category) && t.date >= lastWeek && t.date < startOfWeek).reduce((a, t) => a + t.amount, 0)
  const phansaOk = budgetWeek > 0 ? lastWeekBudgeted <= budgetWeek : prevAvg > 0 && lastWeekSpend <= prevAvg
  const lastMonth = shiftMonth(monthKey(today), -1)
  const lm = months[lastMonth] || { inc: 0, exp: 0 }
  const lmRate = lm.inc > 0 ? (lm.inc - lm.exp) / lm.inc : 0
  const aliveBosses = bosses.filter((b) => b.active)
  const mk = monthKey(today)
  // ---------- monthly boss (a challenge you choose) + month chronicle ----------
  const statArgs = { txns, accounts, days: habitDays, noSpend: noSpendMarks, books }
  const curStats = monthStats(mk, statArgs), prevStats = monthStats(prevMonth(mk), statArgs)
  const hasPrev = txns.some((t) => t.date.startsWith(prevMonth(mk))) || Object.keys(habitDays).some((d) => d.startsWith(prevMonth(mk)))
  const pick = (data.monthBoss || {})[mk] || null // { id, target } (or a bare id from an older version)
  const chosen = pick && CHALLENGE_BY_ID[pick.id || pick]
  // picked mid-month: the bar starts one step above what is already done, so the boss is never beaten on the spot
  const targetNow = (c) => Math.min(c.max, Math.max(challengeTarget(c, hasPrev ? prevStats : null), c.cur(curStats) + c.step))
  const monthBoss = {
    mk, chosen: chosen ? { ...chosen, target: pick.target || targetNow(chosen) } : null,
    options: suggestChallenges(hasPrev ? prevStats : null).map((c) => ({ ...c, target: targetNow(c), lastValue: hasPrev ? c.last(prevStats) : null })),
    progress: chosen ? chosen.cur(curStats) : 0,
  }
  if (monthBoss.chosen) monthBoss.done = monthBoss.progress >= monthBoss.chosen.target
  const prevSame = hasPrev ? monthStats(prevMonth(mk), statArgs, +today.slice(8, 10)) : null // last month up to the same day, for a fair comparison
  const chronicle = { cur: curStats, prev: hasPrev ? prevStats : null, prevSame, chapter: monthChapter(curStats, prevSame), prevChapter: hasPrev ? monthChapter(prevStats, null) : null }
  // ---------- you as the hero: shadow of last month, story act, birthday ----------
  const shadow = shadowRace(curStats, prevSame)
  const ppMk = prevMonth(prevMonth(mk))
  const hasPP = txns.some((t) => t.date.startsWith(ppMk)) || Object.keys(habitDays).some((d) => d.startsWith(ppMk))
  const lastShadow = hasPrev && hasPP ? shadowRace(prevStats, monthStats(ppMk, statArgs)) : null
  const act = storyAct({ bosses, coverage: summary.coverage, hasCoverTarget: summary.target > 0, invTotal: (summary.byType.invest || 0) + portfolio.value, avgExp })
  const birthday = birthdayInfo(settings.birthday, today)
  const FREE_GOLD = { 10: 3, 25: 5, 50: 10, 100: 30 }
  const quests = [
    { tier: 'รายวัน', key: `d:${today}:1`, name: 'บันทึกรายการวันนี้', progress: Math.min(1, todayCount), goal: 1, fiat: 20 * (evNow?.id === 'newyear' ? 2 : 1) },
    // V2 (spec ch. 12): the same reward code can be done by logging 3 real entries, or by reviewing today and doing one
    // habit; no fake entries are ever needed
    (() => { const alt = data.reviewDay === today && Object.values(habitDays?.[today] || {}).some((v) => v === true || v?.done || v?.onTime); return { tier: 'รายวัน', key: `d:${today}:3`, name: 'บันทึกครบตามจริง 3 รายการ หรือทบทวนวันนี้และทำนิสัย 1 อย่าง', progress: alt ? 3 : Math.min(3, todayCount), goal: 3, fiat: 20 * (evNow?.id === 'newyear' ? 2 : 1), review: data.reviewDay !== today } })(),
    { tier: 'รายสัปดาห์', key: `w:${startOfWeek}:habits`, name: `ทำนิสัยอย่างน้อย 1 อย่าง ครบ ${habits?.thisWeekGoal || 5} วันในสัปดาห์`, progress: Math.min(habits?.thisWeekGoal || 5, habits?.thisWeek || 0), goal: habits?.thisWeekGoal || 5, gold: 1, auto: true, hint: 'ได้ GOLD อัตโนมัติเมื่อครบ' },
    { tier: 'รายสัปดาห์', key: `w:${startOfWeek}:days`, name: 'บันทึกครบ 5 วันในสัปดาห์นี้', progress: Math.min(5, weekDays), goal: 5, fiat: 60 },
    { tier: 'รายสัปดาห์', key: `w:${startOfWeek}:nospend`, name: 'มีวันที่ไม่ใช้จ่ายเลย 2 วัน', progress: Math.min(2, noSpend), goal: 2, fiat: 60, hint: 'นับวันที่ผ่านไปแล้วของสัปดาห์นี้' },
    aliveBosses.length
      ? { tier: 'รายสัปดาห์', key: `w:${startOfWeek}:hit`, name: 'โจมตีบอสอย่างน้อย 1 ครั้ง', progress: Math.min(1, weekHits), goal: 1, fiat: 60 }
      : { tier: 'รายสัปดาห์', key: `w:${startOfWeek}:invest`, name: 'ส่งเงินเข้าลงทุนหรือซื้อสินทรัพย์สัปดาห์นี้', progress: Math.min(1, investWeek), goal: 1, fiat: 60 },
    town.towerGold && prevAvg > 0
      ? { tier: 'รายสัปดาห์', key: `w:${lastWeek}:tower`, name: '🗼 สัปดาห์ที่แล้วใช้จ่ายน้อยกว่าค่าเฉลี่ย', progress: lastWeekSpend < prevAvg ? 1 : 0, goal: 1, fiat: town.towerGold * 40, hint: `ใช้ ${Math.round(lastWeekSpend).toLocaleString()} · เฉลี่ย ${Math.round(prevAvg).toLocaleString()}` }
      : null,
    evNow?.id === 'phansa'
      ? { tier: 'รายสัปดาห์', key: `w:${lastWeek}:phansa`, name: '🪷 เข้าพรรษา: สัปดาห์ที่แล้วใช้จ่ายไม่เกินงบ', progress: phansaOk ? 1 : 0, goal: 1, gold: 1, hint: budgetWeek > 0 ? `หมวดที่ตั้งงบ: งบต่อสัปดาห์ราว ฿${Math.round(budgetWeek).toLocaleString()} · ใช้ไป ฿${Math.round(lastWeekBudgeted).toLocaleString()}` : `ยังไม่ได้ตั้งงบ เทียบกับค่าเฉลี่ยรายสัปดาห์ ฿${Math.round(prevAvg).toLocaleString()}` }
      : null,
    { tier: 'รายเดือน', key: `m:${lastMonth}:save`, name: 'เดือนที่แล้วออม ลงทุน และกันเงินจ่ายหนี้ 20% ของรายรับ', progress: Math.max(0, Math.min(20, Math.round(lmRate * 100))), goal: 20, unit: '%', gold: 5 },
    monthBoss.chosen ? { tier: 'รายเดือน', key: `m:${mk}:boss`, name: `${monthBoss.chosen.emoji} ปราบ${monthBoss.chosen.boss}: ${monthBoss.chosen.name(monthBoss.chosen.target)}`, progress: Math.min(monthBoss.chosen.target, monthBoss.progress), goal: monthBoss.chosen.target, unit: monthBoss.chosen.unit === '%' ? '%' : undefined, gold: 2, fiat: 150 } : null,
    { tier: 'รายเดือน', key: `m:${mk}:cover`, name: 'กันเงินชำระหนี้ให้ครบ 100%', progress: Math.round((summary.target > 0 ? summary.coverage : 1) * 100), goal: 100, unit: '%', gold: 1 },
    lastShadow ? { tier: 'รายเดือน', key: `m:${prevMonth(mk)}:shadow`, name: '👤 เดือนที่แล้วชนะเงาของตัวเอง (ชนะ 2 ใน 3 ด้าน)', progress: lastShadow.wins, goal: 2, fiat: 120, hint: lastShadow.lanes.map((l) => `${l.icon}${l.win ? 'ชนะ' : l.tie ? 'เสมอ' : 'แพ้'}`).join(' · ') } : null,
    ...(act.free ? FREEDOM_STEPS.filter((st) => st <= (act.nextStep ?? 100)).map((st) => ({ tier: 'เควสต์หลัก', key: `main:free${st}`, name: `🏰 สร้างอาณาจักร: เงินลงทุนจ่ายแทนค่าใช้จ่ายได้ ${st}%`, progress: Math.min(st, Math.floor(act.freedom * 100)), goal: st, unit: '%', gold: FREE_GOLD[st], hint: 'คิดแบบถอนปีละ 4% ของเงินลงทุน เทียบค่าใช้จ่ายเฉลี่ยต่อเดือน' })) : []),
    { tier: 'เควสต์หลัก', key: 'main:bosses', name: 'ปราบบอสหนี้ทุกตัว', progress: bosses.filter((b) => b.defeated).length, goal: Math.max(1, bosses.length), gold: 20, need: bosses.length > 0 },
    { tier: 'เควสต์หลัก', key: 'main:free', name: 'ออกจากแดนหมอกหนี้ (มูลค่าสุทธิ ≥ 0)', progress: summary.net >= 0 && txns.length ? 1 : 0, goal: 1, gold: 10 },
    { tier: 'เควสต์หลัก', key: 'main:invest100k', name: 'สะสมเงินลงทุน 100,000', progress: Math.min(100000, Math.round((summary.byType.invest || 0) + portfolio.value)), goal: 100000, money: true, gold: 30 },
  ].filter(Boolean).map((q) => {
    const done = q.progress >= q.goal && q.need !== false
    const claimedAt = (data.claims || {})[q.key] || null
    return { ...q, done, claimedAt: q.auto && done ? 'auto' : claimedAt, claimable: done && !claimedAt && !q.auto }
  })

  // ---------- wallet ----------
  const wallet = computeWallet({ days, txns, data, achievementsUnlocked: Object.keys(unlocked).filter((id) => !ACH_NO_GOLD.has(id)).length, achFiat: Object.keys(unlocked).reduce((t, id) => t + (LIFE_BY_ID[id]?.fiat || (ACH_NO_GOLD.has(id) ? 0 : ACH_FIAT)), 0), bossesDefeated: bosses.filter((b) => b.defeated).length, habits, habitBoost: town.habitBoost, today: todayISO() })

  // weather mirrors this month's money: overspending brings storms, otherwise the Thai season
  const mo = Number(today.slice(5, 7))
  const dayHash = [...today].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 997
  const overspend = cur.inc > 0 && cur.exp > cur.inc
  const real = sceneWeather(wx)
  const weather = overspend ? 'storm'
    : real === 'rain' || real === 'storm' || real === 'fog' ? real
    : real === 'sun' && (mo >= 11 || mo <= 2) ? 'leaves'
    : real || (mo >= 6 && mo <= 10 && dayHash < 0.45 ? 'rain' : (mo >= 11 || mo <= 2) ? 'leaves' : 'sun')

  // ---------- today's traces: what you did today leaves marks in town until midnight ----------
  const typeOfAcc = (id) => accById[id]?.type
  const SAVE_T = ['saving', 'emergency', 'invest', 'reserve']
  const todayTx = txns.filter((t) => t.date === today)
  const traces = {
    read: !!h?.by.read.today, exercise: (h?.by.exercise.today || 0) >= 1, meditate: !!h?.by.meditate.today, vocab: !!h?.by.vocab.today,
    nocarb: !!h?.by.nocarb.today, sleep: (() => { const d = h?.sleeps?.find((x) => x.date === today); return d ? d.hours : null })(),
    nospend: !!noSpendMarks[today], paused: !!h?.paused, logged: todayCount > 0, entries: todayCount,
    saved: todayTx.some((t) => (t.kind === 'transfer' && SAVE_T.includes(typeOfAcc(t.to)) && !SAVE_T.includes(typeOfAcc(t.account))) || (t.kind === 'income' && t.split && Object.keys(t.split).some((k) => SAVE_T.includes(typeOfAcc(k)))) || (t.kind === 'trade' && t.side === 'buy')),
    paid: todayTx.some((t) => t.kind === 'payment'),
  }
  traces.count = ['read', 'exercise', 'meditate', 'vocab', 'nocarb', 'nospend', 'saved', 'paid'].filter((k) => traces[k]).length + (traces.sleep != null && traces.sleep >= 6 ? 1 : 0)
  // within budget: today's spending in budgeted categories stays under the daily share of the monthly budgets (needs logging today)
  const bLimit = (b) => Number(b.limit ?? b.amount) || 0
  const bCats = new Set(budgets.map((b) => b.category))
  const dailyAllow = budgets.reduce((t, b) => t + bLimit(b), 0) / 30.44
  const todayBudgeted = todayTx.filter((t) => t.kind === 'expense' && bCats.has(t.category)).reduce((a, t) => a + t.amount, 0)
  traces.budget = budgets.length > 0 && todayCount > 0 && todayBudgeted <= dailyAllow
  const lmKey = prevMonth(mk)
  const budgetMonthOk = budgets.length > 0 && txns.some((t) => t.date.startsWith(lmKey)) && budgets.every((b) => txns.filter((t) => t.kind === 'expense' && t.category === b.category && t.date.startsWith(lmKey)).reduce((a, t) => a + t.amount, 0) <= bLimit(b))
  // the hero's form today, from last night's sleep and this morning's workout
  traces.form = traces.paused ? 'rest' : traces.sleep != null && traces.sleep < 6 ? 'tired' : (traces.sleep >= 8 || traces.exercise) ? 'sharp' : 'ok'

  const realm = realmNow
  const nextRealm = REALMS.find((r) => r.min > realmNet)
  const party = computeParty({ emMonths: fin.emergency > 0 ? fin.months : 0, growthG: growth.g, accounts, txns, summary, portfolio, settings, catById, level: legacy.level, into: legacy.into, need: legacy.need, streak, bestStreak, goodMonths, months, data: { ...data, unlocked }, privacy, farm: data.farm || {} })
  // the hero's level (from hunting) opens maps, relic and shadow slots, titles and outfits
  const heroM = party.party.find((p) => p.id === 'knight'), lv = { level: heroM.lv, into: heroM.into, need: heroM.need }
  const title = [...TITLES].reverse().find(([min]) => lv.level >= min)
  // ---------- the living world: real weather, Thai calendar, money mood, market mood ----------
  const budgetStates = budgetStatus(budgets, txns)
  const event = evNow
  const world = {
    weather, real, wx, event, holiday: isThaiHoliday(today), sale: doubleDay(today),
    mood: moneyMood({ budgets: budgetStates, rank, overspend }),
    btc: btcPct == null ? 'flat' : btcPct <= -5 ? 'crash' : btcPct >= 5 ? 'pump' : 'flat', btcPct,
    aurora: noSpendStreak >= 7,
    tree: Math.min(5, Math.floor((party.totals.savingIn || 0) / 2000)), // golden tree grows with lifetime saving
    sunrise: wx?.sunrise || '06:10', sunset: wx?.sunset || '18:10', temp: wx?.temp,
  }

  const outfit = outfitOf(lv.level)
  setHeroStage(outfit.stage)
  setHeroSkin(party.skin?.art ? party.skin.sheet || party.skin.id : null)
  setPetStage(growth?.pet?.stage || 1)
  const condition = condition7(habitDays, today)
  world.birthday = birthday

  const farm = { ...emptyFarm(), ...(data.farm || {}) }
  const worn = CO.wornOf(farm); setDress({ hero: worn.knight, healer: worn.healer, mage: worn.mage, ranger: worn.ranger })
  if (farm.skillsV !== SKILLS_V) farm.skills = {} // skills were rebalanced: every point comes back
  const fortune = useStore.getState().items.fortune?.data || null
  const tarot = tarotBuff(fortune)
  const fxR = { ...sumFx(sumFx(sumFx(sumFx(relicFx(farm), shadowFx(farm)), specialFx), lifeFx(farm.life)), eqFx(farm, party.party.filter((p) => p.joined).map((p) => p.id))), ...econFx(farm, undefined, party.party.filter((p) => p.joined).map((p) => p.id), petId, { ...projectRaw(town.town), ...(town.policy?.xp ? { xp: (projectRaw(town.town).xp || 0) + town.policy.xp } : {}) }), enh: farm.enh || {}, card: withTarot(cardFx(farm), tarot), mastery: masteryFx(farm), stance: farm.stance || 'balanced', pstats: partyStats(party.party.filter((p) => p.joined || p.id === 'knight').map((p) => ({ id: p.id, lv: p.lv || 1, pts: farm.statPts?.[p.id] }))) }
  const energy0 = energyOf({ traces, habitDays, condition, today })
  const stamExtra = [fxR.shadowStamina && ['สกิลพิเศษ/ทหารเงา', fxR.shadowStamina], town.prosperTier >= 3 && ['ความรุ่งเรือง “นครตำนาน”', LEGEND_STAMINA], petPerk.stamina && [`สัตว์เลี้ยง (ออมแรง ร่าง ${growth.pet.stage})`, petPerk.stamina], fin.phase > 1 && [`ขั้นการเงิน ${fin.phase} · ${fin.P.name}`, PHASE_STAMINA[fin.phase]], town.landStamina && [`ระดับเมือง ${town.landLv} · ${town.land.name}`, town.landStamina], fxR.econStamina && ['การฝึกสัตว์เลี้ยง/เงา (Economy V2)', fxR.econStamina]].filter(Boolean)
  const cheat = cheatOf(data)
  const stam0 = energy0.stamina + stamExtra.reduce((t, [, v]) => t + v, 0)
  if (cheat.stam) stamExtra.push(['สูตร พลังกาย ×2', stam0])
  const energy = { ...energy0, extra: stamExtra, stamina: stam0 * (cheat.stam ? 2 : 1), mana: energy0.mana + (fxR.rl_dust || 0) + (fxR.shadowMana || 0) }
  // skill points: each member gets 1 per own level for their own branch; points from chests and achievements (free) fill any branch
  const spentBy = {}
  for (const [id, r] of Object.entries(farm.skills || {})) { const m = TREE_BY_ID[id]?.member; if (m) spentBy[m] = (spentBy[m] || 0) + [0, 1, 2, 3, 4, 6][r] }
  // skill mastery (mastery.js) is paid like ranks: the member's own points first, then free points
  for (const m of MEMBER_IDS) { const sp = masterySpent(farm.mastery, Object.values(TREE_BY_ID).filter((t) => t.member === m).map((t) => t.id)); if (sp) spentBy[m] = (spentBy[m] || 0) + sp }
  const ownLv = Object.fromEntries(party.party.map((p) => [p.id, p.lv]))
  const overflow = MEMBER_IDS.reduce((t, m) => t + Math.max(0, (spentBy[m] || 0) - (ownLv[m] || 1)), 0)
  const freePts = Math.max(0, (farm.bonusPts || 0) + lifeAch.pts - overflow - academySpent(farm.academy) - legacyTotal(farm)) // academy courses and legacy research use free points only
  const memberPts = Object.fromEntries(MEMBER_IDS.map((m) => [m, Math.max(0, (ownLv[m] || 1) - (spentBy[m] || 0))]))
  const skillPts = MEMBER_IDS.reduce((t, m) => t + memberPts[m], 0) + freePts
  const powerInfo = powerParts({ level: lv.level, gear: party.gear, party: party.party, skills: farm.skills, traces, fx: fxR }) // power.js: same number as partyPower, split by source
  const power = powerInfo.power
  const used = farm.day?.date === today ? farm.day : { date: today, runs: 0, mana: 0 }
  const hourly = hourlyOf(farm, Date.now(), town.happiness, tarotStam(fortune))
  const chests = chestsDue({ habits: h, rpg: { noSpendStreak, monthBoss, quests, bosses, budgetMonth: budgetMonthOk ? lmKey : null }, today }).filter((c) => !(farm.chests || {})[c.key])

  // workshop quests (npcQuest.js): story quests for maps you can hunt in, plus 3 a week
  const openMaps = MAPS.filter((m) => mapUnlocked(m, { level: lv.level, realmTier: realm.tier }).ok)
  const qDone = data.npcQuests || {}, bagNow = farm.bag || {}
  const qOf = (q) => ({ ...q, done: qDone[q.id] || null, ready: !qDone[q.id] && haveAll(q.need, bagNow) })
  // weekly: you pick the map for each slot; until you do, the hardest map you beat at least AUTO_WIN of the time
  const wk = weekKey(), wqPick = data.wqPick?.week === wk ? data.wqPick : {}
  const qMaps = openMaps.length ? openMaps : [MAPS[0]]
  const slotWin = (slot, m) => (slot === 'a' ? mapWinRate(m, power, fxR) : winChance(power, slotMon(slot, m), fxR))
  const wqOdds = Object.fromEntries(qMaps.map((m) => [m.id, Object.fromEntries(WQ_SLOTS.map((sl) => [sl, slotWin(sl, m)]))]))
  const autoMap = (slot) => [...qMaps].reverse().find((m) => wqOdds[m.id][slot] >= AUTO_WIN) || qMaps[0]
  const weekly = WQ_SLOTS.map((slot) => {
    const id = `wq_${wk}_${slot}`, doneMap = qDone[id]?.map, chosen = MAP_BY_ID[wqPick[slot]]
    const m = MAP_BY_ID[doneMap] || (chosen && qMaps.includes(chosen) ? chosen : autoMap(slot))
    return { ...qOf(weeklyQuest(wk, slot, m)), picked: !!(chosen && !doneMap), auto: autoMap(slot).id, win: wqOdds[m.id]?.[slot] ?? null }
  })
  const npcQuests = { story: STORY_QUESTS.filter((q) => openMaps.some((m) => m.id === q.map)).map(qOf), weekly, week: wk, odds: wqOdds, maps: qMaps.map((m) => m.id) }

  return {
    fin, npcQuests, hearts: heartRows(data), camp: { on: false, sup: 0, work: {}, ...(farm.camp || {}), cap: CAMP_SUP_DAYS * (energy?.stamina || 0), restGot: farm.camp?.restDay?.date === localDate(new Date()) ? farm.camp.restDay.got : 0, restMax: REST_DAY_MAX, asleep: !!habits?.sleeping, share: restShare(['knight', ...party.party.filter((p) => p.joined && p.id !== 'knight').map((p) => p.id)], farm.camp || {}), meals: farm.meals || 0, mealPct: mealPct(farm.life), skills: ROUTINES.map((r) => ({ ...r, xp: farm.life?.[r.id] || 0, ...lsLevel(farm.life?.[r.id] || 0) })) }, eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, ...(farm.eq || {}), points: eqPoints(farm), fx: eqFx(farm, party.party.filter((p) => p.joined).map((p) => p.id)) }, cheat, cheatOn: cheat.stam || cheat.drop || cheat.fiat,
    outfit, condition, shadow, act, birthday, energy, farm, skillPts, memberPts, freePts, lvBase: party.lvBase, specialFx, petPerk, petJoy, petId, petStage: growth.pet.stage, openLands: openMaps.filter((m) => !m.core).map((m) => m.id), goldCollect: data.goldCollect || {}, cosmetics: data.cosmetics || {}, weekly: { week: weekKey(), policy: town.policy, requests: merchantRequests(weekKey(), openMaps), route: routeOfWeek(weekKey()), hunt: huntCase(weekKey(), openMaps), boss: bossPuzzle(todayBkk().slice(0, 7), openMaps), ws: wsOrder(weekKey()), ce: ceTrip(weekKey()), kd: kdSiege(weekKey(), openMaps), scout: scoutTrail(weekKey(), ['pet_fox', ...Object.keys(data.owned || {}).filter((k) => k.startsWith('pet_'))]), ownedPets: ['pet_fox', ...Object.keys(data.owned || {}).filter((k) => k.startsWith('pet_'))] }, legends, parallel, power, powerInfo, chests, relicFx: fxR, tarot, relicSlots: relicSlots(lv.level), shadowSlots: shadowSlots(lv.level),
    staminaDaily: Math.max(0, energy.stamina - used.runs), staminaBank: hourly.bank, nextHourIn: hourly.nextIn, happyBonusToday: hourly.bonusToday, hourToday: hourly.hourToday, tarotStamToday: hourly.tarotToday, huntXpToday: farm.huntXp?.date === today ? farm.huntXp.day || 0 : 0,
    dailyLeft: Math.max(0, energy.stamina - used.runs), hourlyNextAt: Date.now() + (hourly.nextIn ?? 36e5), hourlyBank: hourly.bank,
    staminaLeft: Math.max(0, energy.stamina - used.runs) + hourly.bank + (farm.camp?.sup || 0), manaLeft: Math.max(0, energy.mana - used.mana),
    inventory: portfolio.open, portfolioValue: portfolio.value,
    xp, xpParts, ...lv, title: title[1], titleEn: title[2], stats, bosses, quests, achievements, newlyUnlocked,
    streak, bestStreak, realm, nextRealm, realmNet, weather, loggedToday: todayCount, debtFog, town, wallet, days,
    noSpendStreak, noSpendTotal, noSpendToday: !!noSpendMarks[today], spentToday: spendDays.has(today),
    rank, goalBosses, world, habits, traces, monthBoss, chronicle, life, growth,
    ...party,
  }
}

/** one idle runner for the whole app, however many screens use the hook */
const CAMP_TICK = { t: 0 }
const IDLE_LOCK = { t: 0 }

export function useRpg() {
  const R = useRef(null)
  const v = useVault()
  const put = useStore((s) => s.put)
  const privacy = useStore((s) => s.ui.privacy)
  const rpgItem = useStore((s) => s.items.rpg)
  const data = (rpgItem && !rpgItem.deleted && rpgItem.data) || {}
  const unlocked = data.unlocked || {}
  const fortuneRev = useStore((s) => s.items.fortune?.rev)
  const key = JSON.stringify([v.balances, v.txns.length, v.txns[0]?.id, v.txns[0]?.amount, rpgItem?.rev, fortuneRev, todayISO(), Math.round(v.portfolio.value / 10), privacy])
  const items = useStore((s) => s.items)
  const goals = useMemo(() => Object.values(items).filter((i) => i.kind === 'goal' && !i.deleted).map((i) => i.data), [items])
  const budgets = useMemo(() => Object.values(items).filter((i) => i.kind === 'budget' && !i.deleted).map((i) => i.data), [items])
  const wx = useWeather((s) => s.data)
  const btcPct = usePrices((s) => s.quotes['BTC-USD']?.changePct ?? null)
  useEffect(() => {
    const w = v.settings?.weather
    if (!w?.lat) return
    loadWeather(w.lat, w.lon)
    const id = setInterval(() => document.visibilityState === 'visible' && loadWeather(w.lat, w.lon), 20 * 60_000)
    return () => clearInterval(id)
  }, [v.settings?.weather?.lat, v.settings?.weather?.lon])
  const habitItems = useMemo(() => {
    const it = items
    return {
      days: Object.fromEntries(selectList(it, 'habitday').map((d) => [d.date, d])), books: selectList(it, 'book'),
      vocab: it.vocab && !it.vocab.deleted ? it.vocab.data : {}, state: it['habit-state'] && !it['habit-state'].deleted ? it['habit-state'].data : {},
    }
  }, [items])
  const habits = useMemo(() => computeHabits({ ...habitItems, noSpend: data.noSpend || {}, today: todayISO() }), [habitItems, JSON.stringify(data.noSpend || {})]) // eslint-disable-line
  const rpg = useMemo(() => computeRpg({ ...v, unlocked, goals, budgets, data, privacy, wx, btcPct: btcPct == null ? null : Math.round(btcPct), habits, habitDays: habitItems.days, books: habitItems.books }), [key, goals.length, budgets.length, JSON.stringify(data), wx?.at, wx?.code, btcPct == null ? null : Math.round(btcPct), habits, habitItems]) // eslint-disable-line
  const chestReady = rpg.loggedToday > 0 && data.chestLast !== todayISO()
  const setUi = useStore((s) => s.setUi)
  // new investment profit (open + realized), kept as a high-water mark so a dip never takes GOLD back
  const profitNow = Math.round((v.portfolio.pnl || 0) + (v.portfolio.realized || 0))
  useEffect(() => {
    if (!v.portfolio.value && !v.portfolio.realized) return
    const st = useStore.getState()
    if (st.session && !st.pulled) return
    const d = fresh()
    if (profitNow > (d.profitPeak || 0) + 1) put('rpg', { ...d, id: 'rpg', profitPeak: profitNow })
  }, [Math.floor(profitNow / 1000)]) // eslint-disable-line
  useEffect(() => { loadXau() }, [todayISO()]) // eslint-disable-line
  const worldLite = JSON.stringify({ weather: rpg.world.weather, event: rpg.world.event?.id || null, mood: rpg.world.mood.id, btc: rpg.world.btc, aurora: rpg.world.aurora, tree: rpg.world.tree, rank: rpg.rank.id, holiday: rpg.world.holiday })
  useEffect(() => { if (JSON.stringify(useStore.getState().ui._worldCache || null) !== worldLite) setUi({ _worldCache: JSON.parse(worldLite) }) }, [worldLite]) // eslint-disable-line
  const fresh = () => useStore.getState().items.rpg?.data || {}
  // signed in but the game hasn't been downloaded yet (fresh install): don't write a blank game over the real one
  let econArchiveNext = null // set by logE when an old entry is folded into the archive
  const save = (patch) => {
    const st = useStore.getState()
    if (st.session && !st.pulled) { st.showToast('กำลังโหลดข้อมูลเกม ลองใหม่อีกครั้งในอีกสักครู่'); return }
    // an entry folded out of the detailed log goes to the monthly archive in the same save
    if (patch.econLog && econArchiveNext) { patch = { ...patch, econArchive: econArchiveNext }; econArchiveNext = null }
    put('rpg', { ...fresh(), id: 'rpg', ...patch })
  }
  const { fiat, gold } = rpg.wallet
  const now = () => new Date().toISOString()
  // game ledger (gameLedger.js): newest entries in full, older ones folded into the monthly archive
  const logE = (d, e) => { const r = addEcon(d, e, now()); econArchiveNext = r.econArchive; return r.econLog }
  /** add (or spend, with negatives) FIAT/GOLD and record it in the adventure log */
  const pay = (dF, dG, e, patch = {}) => {
    const d = fresh()
    save({ fiat: (d.fiat || 0) + dF, gold: (d.gold || 0) + dG, econLog: logE(d, { ...e, fiat: dF || undefined, gold: dG || undefined }), ...patch })
  }
  const afford = (p) => fiat >= p.fiat && gold >= p.gold
  /** "วันนี้ไม่ใช้เงิน": FIAT grows with the run, every 3rd day in a row pays GOLD */
  const noSpendReward = (() => {
    const run = rpg.noSpendToday ? rpg.noSpendStreak : rpg.noSpendStreak + 1
    const x2 = rpg.world.event?.id === 'songkran' ? 2 : 1
    // GOLD comes from the 7/30/100-day streak milestones, plus 1 for walking past a double-date sale (1.1 … 12.12)
    return { run, fiat: Math.round((30 + 10 * Math.min(7, run)) * x2 * (1 + (rpg.town.skinPerk?.nospendPct || 0) / 100)), gold: rpg.world.sale ? 1 : 0, sale: rpg.world.sale?.label || null }
  })()
  const markNoSpend = () => {
    if (rpg.noSpendToday || rpg.spentToday) return null
    const d = fresh()
    const r = noSpendReward
    pay(r.fiat, r.gold, { type: 'nospend', run: r.run, text: r.sale ? `ผ่านวันเลขเบิ้ล ${r.sale} โดยไม่ช้อป 🛍️✨ ติดกัน ${r.run} วัน` : `วันนี้ไม่ใช้เงิน ✨ ติดกัน ${r.run} วัน` }, { noSpend: { ...(d.noSpend || {}), [localDate(now())]: true } })
    return r
  }
  // backfill a no-spend day of the last 7 days, only if that day really had no spending
  const spentOn = (d) => v.txns.some((t) => t.date === d && (t.kind === 'expense' || (t.kind === 'trade' && t.side === 'buy')))
  const canNoSpendOn = (d) => { const t = localDate(now()); return d < t && d >= addDaysISO(t, -7) && !(fresh().noSpend || {})[d] && !spentOn(d) }
  const markNoSpendOn = (d) => {
    if (!canNoSpendOn(d)) return null
    const fiat = 30
    pay(fiat, 0, { type: 'nospend', text: `ลงย้อนหลัง: ${d} ไม่ใช้เงิน ✨` }, { noSpend: { ...(fresh().noSpend || {}), [d]: true } })
    return { fiat }
  }
  const openChest = () => {
    if (!chestReady) return null
    const bonus = rpg.streak >= 3 ? Math.min(10, rpg.streak) : 0
    const roll = Math.random()
    const fit = rpg.condition?.id === 'fit' ? 3 : 0
    let gain = 5 + bonus + fit + (roll > 0.9 ? 15 : roll > 0.6 ? 5 : 0)
    const double = rpg.streak >= 30
    if (double) gain *= 2
    gain = Math.round(gain * GEM_TO_FIAT * (1 + (rpg.town.skinPerk?.chestPct || 0) / 100))
    const tip = CHEST_TIPS[Math.floor(Math.random() * CHEST_TIPS.length)]
    sfx('coin')
    const d = fresh()
    // ตรุษจีน: 1 in 4 chests hides a red envelope with 1 GOLD
    const angpao = rpg.world.event?.id === 'cny' && Math.random() < 0.25
    save({ fiat: (d.fiat || 0) + gain, ...(angpao ? { gold: (d.gold || 0) + 1, econLog: logE(d, { icon: '🧧', text: 'อั่งเปาในหีบตรุษจีน', gold: 1 }) } : {}), chestLast: todayISO(), chestCount: (d.chestCount || 0) + 1, chestLog: [...(d.chestLog || []).slice(-40), { at: now(), gain, ccy: 'fiat', rare: roll > 0.9, angpao }] })
    return { gain, rare: roll > 0.9, tip, bonus, double, angpao, fit: fit * GEM_TO_FIAT }
  }
  const saleOff = (rpg.world.event?.id === 'payday' ? 10 : 0) + (rpg.world.sale?.pct || 0)
  const shopPrice = (item) => priceOf([item.price * GEM_TO_FIAT, 0], data, { discount: Math.min(50, rpg.town.shopDiscount + saleOff) })
  const decorPrice = (x) => (x.cost ? priceOf(x.cost, data, { discount: Math.min(50, saleOff) }) : { fiat: 0, gold: 0 })
  const buy = (item) => {
    const d = fresh(), p = shopPrice(item)
    if ((d.owned || {})[item.id] || !afford(p)) return false
    const equip = { ...(d.equip || {}) }
    if (item.type === 'pet') equip.pet = item.id
    if (item.type === 'skin') equip.skin = item.id
    sfx('coin')
    pay(-p.fiat, 0, { icon: '🛒', text: `ซื้อ “${item.name}” จากร้านพ่อค้า` }, { owned: { ...(d.owned || {}), [item.id]: now() }, equip })
    return true
  }

  // ---------- town ----------
  const T = rpg.town
  const townOf = (d) => ({ hall: 1, plots: [], decor: {}, npcs: {}, ...(d.town || {}) })
  const kitOn = ((data.farm || {}).kit || 0) > 0
  const buildPrice = (type, lv) => priceOf(BUILDINGS[type].cost[lv - 1], data, { discount: Math.min(70, T.buildDiscount + (kitOn ? 40 : 0)) })
  const useKit = (patch) => (kitOn ? { ...patch, farm: { ...(fresh().farm || {}), kit: ((fresh().farm || {}).kit || 1) - 1 } } : patch)
  // V2: per-day building history (which level stood on which day). Days already earned are always paid
  // before a level changes (collect() first), so backpay never mixes two levels; the log keeps that visible.
  const townLogged = (town, e) => [...(town.log || []), { d: todayISO(), ...e }].slice(-60)
  const build = (i, type) => {
    const B = BUILDINGS[type], p = buildPrice(type, 1)
    if (collectReady && collect) collect() // V2: a new building never pays for days before it stood
    if (!B || T.plots[i] || T.count(type) >= B.max || !afford(p) || (B.req && !B.req(habits))) return false
    const d = fresh(), town = townOf(d), plots = [...town.plots]
    plots[i] = { type, lv: 1, at: now() }
    sfx('levelup')
    pay(-p.fiat, -p.gold, { icon: B.emoji, text: `สร้าง${B.name}ในแปลงที่ ${i + 1}` }, useKit({ town: { ...town, plots, log: townLogged(town, { i, type, lv: 1 }) } }))
    return true
  }
  const upgrade = (i) => {
    const b = T.plots[i]; if (!b || b.lv >= 3) return false
    if (collectReady && collect) collect() // V2: days already earned are paid at the level they were earned at, before the level changes
    const B = BUILDINGS[b.type], p = buildPrice(b.type, b.lv + 1)
    const lr = LEVEL_REQ[b.type]?.[b.lv + 1]
    if (!afford(p) || (lr && !lr.req(habits))) return false
    const d = fresh(), town = townOf(d), plots = [...town.plots]
    plots[i] = { ...b, lv: b.lv + 1 }
    sfx('levelup')
    pay(-p.fiat, -p.gold, { icon: '⬆️', text: `อัปเกรด${B.name}เป็นระดับ ${b.lv + 1}` }, useKit({ town: { ...town, plots, log: townLogged(town, { i, type: b.type, lv: b.lv + 1 }) } }))
    return true
  }
  const demolish = (i) => {
    const b = T.plots[i]; if (!b) return false
    const refund = Math.round(buildPrice(b.type, 1).fiat * 0.3)
    if (collectReady && collect) collect() // V2: the days it stood are paid before it goes
    const d = fresh(), town = townOf(d), plots = [...town.plots]
    plots[i] = null
    pay(refund, 0, { icon: '🪓', text: `รื้อ${BUILDINGS[b.type].name} ได้วัสดุคืน` }, { town: { ...town, plots, log: townLogged(town, { i, type: b.type, lv: 0 }) } })
    return true
  }
  const hallPrice = () => (T.town.hall < 3 ? priceOf(HALL.cost[T.town.hall], data, { discount: T.buildDiscount }) : null)
  const upgradeHall = () => {
    const p = hallPrice(); if (!p || !afford(p)) return false
    const d = fresh(), town = townOf(d)
    sfx('levelup')
    pay(-p.fiat, -p.gold, { icon: '🏛️', text: `ขยายศาลากลางเป็นระดับ ${town.hall + 1} — ได้ที่ดินเพิ่ม` }, { town: { ...town, hall: town.hall + 1 } })
    return true
  }
  const landPrice = () => (T.landLv < LAND_MAX ? priceOf(LAND[T.landLv + 1].cost, data) : null)
  const upgradeLand = () => {
    const p = landPrice(); if (!p || !afford(p)) return false
    const d = fresh(), town = townOf(d), next = Math.min(LAND_MAX, (town.land || 1) + 1)
    sfx('levelup')
    pay(-p.fiat, -p.gold, { icon: '🏰', text: `ขยายเมืองเป็นระดับ ${next} · ${LAND[next].name}` }, { town: { ...town, land: next } })
    return true
  }
  const hire = (id) => {
    const n = NPC_BY_ID[id]; if (!n || T.npcs.includes(id) || T.npcs.length >= T.npcSlots) return false
    const p = priceOf(n.cost, data); if (!afford(p)) return false
    const d = fresh(), town = townOf(d)
    sfx('coin')
    pay(-p.fiat, -p.gold, { icon: '🤝', text: `จ้าง${n.name}มาอยู่ในเมือง` }, { town: { ...town, npcs: { ...town.npcs, [id]: now() } } })
    return true
  }
  const dismiss = (id) => { const d = fresh(), town = townOf(d), npcs = { ...town.npcs }; delete npcs[id]; save({ town: { ...town, npcs } }) }
  const buyDecor = (id) => {
    const x = DECOR_BY_ID[id]; if (!x || x.keep || T.decor.includes(id) || !decorOnSale(x, rpg.world)) return false
    const p = decorPrice(x); if (!afford(p)) return false
    const d = fresh(), town = townOf(d)
    sfx('coin')
    pay(-p.fiat, -p.gold, { icon: x.emoji, text: `ตกแต่งเมืองด้วย${x.name}` }, { town: { ...town, decor: { ...town.decor, [id]: now() } } })
    return true
  }
  // income piles up for every active day since the last collection (max 7), nothing is lost by not opening the app
  const collectDays = pendingDays(rpg.days, data.collectLast, todayISO())
  const collectReady = collectDays > 0 && (T.dailyFiat > 0 || T.bankRate > 0 || T.wages > 0)
  const collectAmount = Math.round(T.dailyFiat * collectDays * (rpg.world.event?.id === 'xmas' ? 1.5 : 1) * (rpg.cheat.fiat ? 2 : 1))
  const collect = () => {
    if (!collectReady) return null
    const interest = T.bankRate ? Math.min(T.bankCap * collectDays, Math.round((fiat * T.bankRate * collectDays) / 100)) : 0
    // NPC wages for the same days; paid only as far as FIAT allows (an unpaid wage is skipped, NPCs still work)
    const owed = (T.wages || 0) * collectDays, wage = Math.min(owed, Math.max(0, fiat + collectAmount + interest))
    const f = collectAmount + interest - wage
    sfx('coin')
    pay(f, 0, { icon: '🧺', text: `เก็บรายได้เมือง ${collectDays} วัน${interest ? ` (ดอกเบี้ยธนาคาร ${interest})` : ''}${wage ? ` · จ่ายค่าจ้าง NPC ${wage}` : ''}${owed > wage ? ` (ค้าง ${owed - wage} ไม่เป็นไร)` : ''}` }, { collectLast: todayISO() })
    return { fiat: f, interest, gold: 0, days: collectDays, wage, owed }
  }
  /** V2: mark today as reviewed (with one habit it completes the third daily quest; no transaction is created) */
  const reviewToday = () => save({ reviewDay: todayISO() })
  const claim = (q) => {
    if (!q.claimable) return false
    const d = fresh()
    sfx('levelup')
    pay(Math.round((q.fiat || 0) * (1 + (rpg.town.skinPerk?.questPct || 0) / 100)), q.gold || 0, { icon: q.gold ? '🪙' : '💵', text: `รับรางวัลเควสต์ “${q.name}”` }, { claims: { ...(d.claims || {}), [q.key]: now() } })
    return true
  }
  const wk = weekKey()
  const exchangedThisWeek = (data.exch || {})[wk] || 0
  const exchange = (n = 1) => {
    const rate = exchangeRate(data), cost = rate * n
    if (n < 1 || exchangedThisWeek + n > EXCHANGE_WEEKLY || fiat < cost) return false
    sfx('coin')
    pay(-cost, n, { icon: '⚖️', text: `แลก FIAT เป็น GOLD (เรต ${rate}:1)` }, { exch: { [wk]: exchangedThisWeek + n } })
    return true
  }
  const chooseMonthBoss = (id) => { const d = fresh(); const o = rpg.monthBoss.options.find((x) => x.id === id); if (!o || (d.monthBoss || {})[rpg.monthBoss.mk]) return false; save({ monthBoss: { ...(d.monthBoss || {}), [rpg.monthBoss.mk]: { id, target: o.target } } }); sfx('levelup'); return true }
  const markMonthSeen = (mk) => { if (fresh().recapSeen !== mk) save({ recapSeen: mk }) }
  const markStorySeen = (n) => { if ((fresh().storySeen || 0) < n) save({ storySeen: n }) }
  // birthday week: an outfit for this age + 1 GOLD, once a year
  const bdayId = rpg.birthday ? `bday_${rpg.birthday.age}` : null
  const bdayReady = !!(rpg.birthday?.week && bdayId && !(data.owned || {})[bdayId])
  const claimBirthday = () => {
    if (!bdayReady) return null
    const d = fresh()
    sfx('levelup')
    pay(0, 1, { icon: '🎂', text: `สุขสันต์วันเกิดอายุ ${rpg.birthday.age}! ได้ชุดวันเกิดประจำปี` }, { owned: { ...(d.owned || {}), [bdayId]: now() }, equip: { ...(d.equip || {}), skin: bdayId } })
    return bdaySkin(bdayId)
  }
  // ---------- monster farm ----------
  const F = () => {
    const f = { ...emptyFarm(), ...(fresh().farm || {}) }
    if (f.skillsV !== SKILLS_V) { f.skills = {}; f.skillsV = SKILLS_V }
    if (f.bond > 0) { f.bag = { ...f.bag, fruit: (f.bag.fruit || 0) + f.bond * 2, herb: (f.bag.herb || 0) + f.bond }; f.bond = 0 } // pet treats were retired: their materials come back
    if ((f.shadowWorn || []).some((id) => PARALLEL_IDS.has(id))) f.shadowWorn = f.shadowWorn.filter((id) => !PARALLEL_IDS.has(id)) // language heroes left the shadow slots: they are parallel selves now
    return f
  }
  const dayOf = (f) => (f.day?.date === todayISO() ? { ...f.day } : { date: todayISO(), runs: 0, mana: 0 })
  // the first save after the hunting-XP update freezes every member's starting level (levels.js)
  const saveFarm = (f) => save({ farm: f.lvBase ? f : { ...f, lvBase: rpg.lvBase } })
  /** every bonus that reaches a fight, for the idle hunt and for the hunt by hand alike */
  const huntFxOf = (f) => ({ ...sumFx(sumFx(sumFx(sumFx(relicFx(f), shadowFx(f)), rpg.specialFx), lifeFx(f.life)), eqFx(f, rpg.party.filter((p) => p.joined).map((p) => p.id))), ...econFx(f, undefined, rpg.party.filter((p) => p.joined).map((p) => p.id), rpg.petId, { ...projectRaw(rpg.town?.town), ...(rpg.town?.policy?.xp ? { xp: (projectRaw(rpg.town?.town).xp || 0) + rpg.town.policy.xp } : {}) }), enh: f.enh || {}, card: cardFx(f), mastery: masteryFx(f), pstats: rpg.relicFx?.pstats, stance: f.stance || 'balanced', cheatDrop: !!rpg.cheat.drop })
  const huntXpPct = (fx) => 1 + ((rpg.town.xpBonus || 0) + (rpg.town.skinPerk?.xpPct || 0) + (rpg.specialFx?.xpPct || 0) + (fx.eqXp || 0) + (fx.econXp || 0)) / 100
  const huntXpOne = (fx) => { const route = routeOfWeek(weekKey()), routeXp = Math.max(0, Math.min(ROUTE_XP, V2_CAP.xp - (fx.econXp || 0))); return (id) => 1 + ((fx.mastery?.[id]?.xp || 0) + (fx.research?.[id]?.xp || 0) + (MON_BY_ID[id]?.map === route ? routeXp : 0)) / 100 }
  /** n idle fights: today's discipline stamina first, then the hourly bank. away = a catch-up after time away (kept as a summary) */
  const farmFight = (n = 1, away = null, opt = {}) => {
    if (!opt.aran && (LS.walking(F()) || F().walk?.on)) return [] // he hunts himself: nothing else moves (lib/walk/lease.js)
    const f = F(); f.bag = { ...f.bag }; f.kills = { ...f.kills }; f.dex = { ...f.dex }
    const day = dayOf(f), logs = [], nowMs = Date.now()
    const fortune = useStore.getState().items.fortune?.data || null
    const hr = hourlyOf(f, nowMs, rpg.town.happiness, tarotStam(fortune))
    let bank = hr.bank
    const fx = huntFxOf(f), baseCard = fx.card
    const ctx = { power: rpg.power, level: rpg.level, skills: f.skills || {}, joined: rpg.party.filter((p) => p.joined).map((p) => p.id), hard: rpg.energy.hard, traces: rpg.traces, mana: rpg.energy.mana, fx }
    const maps = huntMaps(f, { level: rpg.level, realmTier: rpg.realm.tier, power: rpg.power, fx })
    // stamina: today's first, then the hourly bank; one per monster faced
    // camp (camp.js): at a new day, unused daily stamina becomes supplies; stamina order: today's → supplies → hourly bank
    const recDay0 = f.camp?.rec?.date
    if (f.camp?.on) f.camp = rollSupplies(f.camp, day.date, rpg.energy.stamina, day.runs)
    const sup0 = f.camp?.sup || 0, campDirty = !!f.camp?.on && recDay0 !== day.date
    const spend = () => { if (day.runs < rpg.energy.stamina) { day.runs++; return true } if ((f.camp?.sup || 0) > 0) { f.camp.sup--; return true } if (bank > 0) { bank--; return true } return false }
    const keepCamp = () => { if (f.camp?.on) f.camp.rec = { date: day.date, stam: rpg.energy.stamina, runs: day.runs } }
    if (f.camp?.on && !opt.aran) {
      // camping (camp.js campTick): no hunting. Resting members recover stamina into the hourly bank; workers act on their own
      // 1.5-hour clocks (no stamina). Time is counted from what was last counted, so catch-up after time away is exact.
      const its = useStore.getState().items, sleeping = its['habit-state']?.data?.sleeping
      const sleeps = selectList(its, 'habitday').filter((d) => d.sleep?.bed && d.sleep?.wake && d.date >= addDaysISO(day.date, -9)).map((d) => [new Date(d.sleep.bed).getTime(), new Date(d.sleep.wake).getTime()])
      if (sleeping) sleeps.push([new Date(sleeping).getTime(), nowMs])
      f.camp = { ...f.camp }
      const tk = campTick(f, nowMs, { members: [...new Set(['knight', ...ctx.joined])], habits: rpg.traces, sleeps })
      bank += tk.rest
      for (const w of tk.done) { // this member's running tally since they started this routine (the camp card shows it)
        const ws = { ...(f.camp.wses || {}) }, cur = ws[w.member]?.rid === w.rid ? { ...ws[w.member], got: { ...ws[w.member].got } } : { rid: w.rid, since: w.at, n: 0, xp: 0, got: {} }
        cur.n += 1; cur.xp += w.xp; cur.last = w.at
        for (const [k, v] of Object.entries(w.got)) cur.got[k] = (cur.got[k] || 0) + v
        ws[w.member] = cur; f.camp.wses = ws
      }
      keepCamp()
      f.day = day; f.hourly = { at: hr.at, bank, bonusDay: hr.bonusDay, bonusN: hr.bonusToday, hourN: hr.hourToday, tarotN: hr.tarotToday }; f.last = new Date(nowMs).toISOString(); f.idleAt = f.last
      if (!tk.changed && !campDirty) return [] // resting between counts: nothing to save this tick
      if (tk.done.length) {
        f.camp.log = [...(f.camp.log || []), ...tk.done].slice(-20)
        if (tk.done.length >= 2) { const got = {}; for (const w of tk.done) for (const [k, v] of Object.entries(w.got)) got[k] = (got[k] || 0) + v; f.camp.away = { from: tk.done[0].at, to: f.last, n: tk.done.length, got } }
      }
      if (tk.rest) f.camp.restLog = [...(f.camp.restLog || []), { at: f.last, n: tk.rest }].slice(-10)
      saveFarm(f)
      return []
    }
    // the story fight with Aran: ARAN_COST stamina, once a day, only when asked for
    if (opt.aran) {
      const left = Math.max(0, rpg.energy.stamina - day.runs) + (f.camp?.sup || 0) + bank // same order as spend(): today's → camp supplies → hourly bank
      if (!aranOpen(f) || f.core?.aranDay === dayKey(nowMs) || left < ARAN_COST) return []
      for (let k = 0; k < ARAN_COST; k++) spend()
      const l = fightAran(f, day, { ...ctx, fx: { ...fx, card: withTarot(baseCard, tarotBuff(fortune, nowMs)) }, at: new Date(nowMs) })
      logs.push({ ...l, seq: f.runs, at: new Date(nowMs).toISOString() })
      n = 0
    }
    // เขตแกนผลึกเวท: a picked destination only (never in the auto modes); each round is a pack of 2–5, one stamina per monster faced
    if (!opt.aran && f.map === 'core' && (f.mapMode || 'pick') === 'pick' && coreOpen(f)) {
      const capM = n === 1 ? 5 : n // a live tick plays one whole pack; a catch-up plays up to n monsters
      for (let i = 0; i < n && logs.length < capM; i++) {
        const atMs = away ? Math.min(nowMs, new Date(away).getTime() + (logs.length + 1) * IDLE_AWAY_MS) : nowMs
        const got = fightPack(f, day, { ...ctx, fx: { ...fx, card: withTarot(baseCard, tarotBuff(fortune, atMs)) }, at: new Date(atMs) }, () => logs.length + 1 <= capM && spend())
        if (!got.length) break
        got.forEach((l, j) => logs.push({ ...l, seq: f.runs - got.length + 1 + j, at: new Date(atMs).toISOString() }))
      }
    }
    for (let i = 0; i < n && !opt.aran && !(f.map === 'core' && coreOpen(f)); i++) {
      if (!spend()) break
      const m = maps[(f.runs || 0) % maps.length]
      // a catch-up replays the fights at the times they happened (one every IDLE_AWAY_MS), so night hunts count as night
      const atMs = away ? Math.min(nowMs, new Date(away).getTime() + (i + 1) * IDLE_AWAY_MS) : nowMs
      // a meal from the camp kitchen: one per fight while any are left, power +mealPct%
      const meal = (f.meals || 0) > 0 ? mealPct(f.life) * (1 + npcService('baker', rpg.town) / 100) : 0 // baker Lv3/5: +10/20% (services.js NPC_SERVICE)
      if (meal) f.meals -= 1
      let fctx = { ...ctx, power: meal ? Math.round(ctx.power * (1 + meal / 100)) : ctx.power, fx: { ...fx, card: withTarot(baseCard, tarotBuff(fortune, atMs)) }, at: new Date(atMs) }
      // a herb from the garden (herbFish.js): live fights only (not catch-up), normal and elite monsters, 3 a Bangkok day,
      // its bonus goes through econFx so the shared V2 cap holds; at the cap it is not eaten
      let herbUsed = null
      const fctxNoHerb = fctx // free strikes never get the herb
      if (!away && f.herb?.equip) {
        const hday = todayBkk(), hu = HF.herbFor(f.herb, hday, MON_BY_ID[m.id], monStats(m.id))
        if (hu && !hu.skip) {
          const econArgs = [f, undefined, rpg.party.filter((p) => p.joined).map((p) => p.id), rpg.petId]
          const extra = { ...projectRaw(rpg.town?.town), ...(rpg.town?.policy?.xp ? { xp: (projectRaw(rpg.town?.town).xp || 0) + rpg.town.policy.xp } : {}) }
          const withHerb = econFx(...econArgs, Object.fromEntries([...new Set([...Object.keys(extra), ...Object.keys(hu.raw)])].map((k) => [k, (extra[k] || 0) + (hu.raw[k] || 0)])))
          if ((withHerb[hu.cap] || 0) > (fx[hu.cap] || 0)) {
            const herb = { ...f.herb, inv: { ...f.herb.inv, [hu.id]: f.herb.inv[hu.id] - 1 }, used: { day: hday, n: (f.herb.used?.day === hday ? f.herb.used.n : 0) + 1 } }
            if (!herb.inv[hu.id]) delete herb.inv[hu.id]
            f.herb = herb; herbUsed = hu.id
            fctx = { ...fctx, fx: { ...fctx.fx, ...Object.fromEntries(Object.entries(withHerb).filter(([k]) => k.startsWith('econ'))) } }
          } else f.herb = { ...f.herb, capNote: hday }
        }
      }
      const l = fight(f, day, fctx, m.id)
      if (herbUsed) { l.herb = herbUsed; l.note = [`🌿 ${HF.HERB[herbUsed].name}`, l.note].filter(Boolean).join(' · ') }
      logs.push({ ...l, seq: f.runs, at: new Date(atMs).toISOString() })
      // legendary skill (hero, from exercise): after a win, a chance to strike the next monster for free (no stamina)
      if (l.win && (fx.legendQuake || fx.econFree) && Math.random() < ((fx.legendQuake || 0) + (fx.econFree || 0)) / 100) {
        const q = fight(f, day, { ...fctxNoHerb, free: true }, m.id)
        logs.push({ ...q, free: true, note: ['ปฐพีสะท้าน', q.note].filter(Boolean).join(' · '), skills: ['lg_quake', ...(q.skills || [])], seq: f.runs, at: new Date(atMs).toISOString() })
      }
    }
    if (!logs.length) { if ((f.camp?.sup || 0) !== sup0) saveFarm(f); return [] }
    f.day = day; f.hourly = { at: hr.at, bank, bonusDay: hr.bonusDay, bonusN: hr.bonusToday, hourN: hr.hourToday, tarotN: hr.tarotToday }; f.last = new Date(nowMs).toISOString(); f.idleAt = f.last
    // character XP: every member in the team gets the XP of each win (library and collected outfits add a %)
    const xpPct = huntXpPct(fx)
    const xpOne = huntXpOne(fx), mxp = (l) => xpOne(l.mon) // the weekly route buff inside the shared XP cap; hunting mastery and research tier III add a little EXP for that monster
    const gain = Math.round(logs.reduce((t, l) => t + (l.win ? huntXpOf(MON_BY_ID[l.mon], l.glow) * mxp(l) : 0), 0) * xpPct)
    const tday = todayISO(), hx = f.huntXp?.date === tday ? { ...f.huntXp } : { date: tday, day: 0, total: f.huntXp?.total || 0 }
    if (gain > 0) {
      hx.day += gain; hx.total += gain
      f.mxp = { ...(f.mxp || {}) }
      for (const m of new Set(['knight', ...ctx.joined])) f.mxp[m] = (f.mxp[m] || 0) + gain
      for (const l of logs) if (l.win) l.xp = Math.round(huntXpOf(MON_BY_ID[l.mon], l.glow) * mxp(l) * xpPct)
    }
    f.huntXp = hx
    f.recent = [...(f.recent || []), ...logs].slice(-30)
    // shadow training (drill.js): every fielded shadow counts the battles it fought
    { const sf = { ...(f.shadowFights || {}) }; for (const id of f.shadowWorn || []) if ((f.shadows || {})[id]) sf[id] = (sf[id] || 0) + logs.length; f.shadowFights = sf }
    if (away && logs.length >= 2) {
      const drops = {}
      for (const l of logs) for (const [k, v] of Object.entries(l.drops)) drops[k] = (drops[k] || 0) + v
      f.away = { best: bestOf(logs), eq: logs.filter((l) => l.eq).length, from: away, to: f.last, stam: { hour: hr.gained, happy: hr.bonus, tarot: hr.tarot }, n: logs.length, wins: logs.filter((l) => l.win).length, drops, night: logs.filter((l) => l.night).length, moon: logs.some((l) => l.moon), glow: logs.filter((l) => l.glow && l.win).map((l) => l.mon), cards: logs.flatMap((l) => [l.card && { id: l.card.id }, l.glowCard && { id: l.glowCard.id, glow: true }, ...(l.pity || []).map((c) => ({ id: c.id, glow: c.glow, pity: true }))].filter(Boolean)) }
    }
    // equipment the auto rules sold while hunting: pay its FIAT now
    if (f.eq?.pend) {
      const p = f.eq.pend, n = f.eq.sold || 0
      f.eq = { ...f.eq, pend: 0, sold: 0 }
      pay(p, 0, { icon: '🛒', text: `ขายอุปกรณ์อัตโนมัติ ${n} ชิ้น` }, { farm: f.lvBase ? f : { ...f, lvBase: rpg.lvBase } })
    } else saveFarm(f)
    return logs
  }
  /* ---- the walking hunt (lib/walk, lib/questBook.js): every change is a receipt, paid once ---- */
  const WK = (f) => ({ ...FI.walkOf(f), rc: f.walk?.rc || {} }), walkId = (k) => `${k}:${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
  const heartsNow = (npc) => heartPts(fresh(), npc), heartLv = (npc) => heartsAt(heartsNow(npc))
  /** strength and people for a fight by hand, from the same sources as the idle one */
  /** what the merchant pays for a request, his level counted */
  const requestFiat = (n) => Math.round(n * (1 + requestPct(merchantLv(F().merchant?.xp)) / 100))
  const handCtx = () => {
    const f = F(), fx = huntFxOf(f), fortune = useStore.getState().items.fortune?.data || null; fx.card = withTarot(fx.card, tarotBuff(fortune, Date.now()))
    return { power: rpg.power, level: rpg.level, skills: f.skills || {}, joined: rpg.party.filter((p) => p.joined).map((p) => p.id), hard: rpg.energy.hard, traces: rpg.traces, mana: 0, fx, today: todayISO(), xpPct: huntXpPct(fx), xpOf: huntXpOne(fx),
      party: rpg.party.filter((p) => p.joined).map((p) => ({ id: p.id, lv: p.lv || 1, pts: (f.statPts || {})[p.id] || {} })), stance: f.stance || 'balanced', shadow: (f.shadowWorn || []).find((id) => (f.shadows || {})[id]) || null }
  }
  /** where he stands, wounds, camps, choices: nothing that is paid */
  const walkSave = (patch) => { const f = F(), w = WK(f), wk = weekKey(); saveFarm({ ...f, walk: { ...w, q: QB.tidy(w.q, wk), ...patch, ...(patch.at ? { at: { ...w.at, ...patch.at, t: Date.now() } } : {}) } }); return true }
  /** he walks: the clocks of the idle hunt and the camp stand still until he is home (lib/walk/lease.js) */
  const leaseSave = (g, f) => { if (g !== f) saveFarm(g) }, stamNow = () => ({ stamina: rpg.energy.stamina, runs: dayOf(F()).runs })
  const walkTake = (id) => { const f = F(); leaseSave(LS.take(f, id, Date.now(), stamNow()), f) }, walkAway = (id) => { const f = F(); leaseSave(LS.away(f, id), f) }, walkLeave = (id) => { const f = F(); leaseSave(LS.leave(f, id, Date.now(), rpg.energy.stamina), f) }, walkSettle = () => { const f = F(); leaseSave(LS.settle(f, Date.now(), rpg.energy.stamina), f) }
  const keepBoss = (on) => setFarm({ keepBoss: !!on })
  const walkWin = (enc, mons, o = {}) => {
    const wk = weekKey(), r = FI.win(F(), enc, mons, handCtx(), { even: o.even, marks: (loot) => QB.marksOf(wk, { won: loot }) }); if (!r) return null
    const f = tally({ ...r.farm, walk: { ...r.farm.walk, at: { ...r.farm.walk.at, ...(o.at || {}), t: Date.now() }, hold: null } }, 'games', todayBkk())
    if (r.fiat) pay(r.fiat, 0, { id: `ec${enc.id}`, icon: '🛒', text: `ขายอุปกรณ์อัตโนมัติ ${r.sold} ชิ้น` }, { farm: f.lvBase ? f : { ...f, lvBase: rpg.lvBase } }); else saveFarm(f)
    return r
  }
  /** things used up, in a fight (at the moment he uses them) or out in the field. false = no longer there */
  const walkUse = (ids, patch = {}) => { let f = F(); for (const id of ids) { const n = id === 'potion' ? (f.potions > 0 ? { ...f, potions: f.potions - 1 } : null) : FI.useKit(f, id, walkId('u')); if (!n) return false; f = n } const w = WK(f); saveFarm({ ...f, walk: { ...w, ...patch, ...(patch.at ? { at: { ...w.at, ...patch.at, t: Date.now() } } : {}) } }); return true }
  /** the camp fire: what it burns is paid, it is lit and they are well, in one step */
  const walkFire = (camp, need, at, hurt = {}) => { const id = walkId(`fire:${camp}`), n = HU.light({ ...F(), walk: WK(F()) }, camp, need, id); if (!n) return false; const was = n.walk.at || {}; saveFarm({ ...n, walk: { ...n.walk, at: { ...was, ...at, camp, t: Date.now(), by: need ? id : null, was: need ? { hp: hurt.hp, wd: hurt.wd, camp: was.camp } : null } } }); return true }
  const walkHold = (map) => { const f = F(); saveFarm({ ...f, walk: { ...WK(f), hold: map ? { map, to: Date.now() + 20 * 60e3 } : null } }) }
  const walkGather = (map, i) => { const r = FI.gather({ ...F(), walk: WK(F()) }, map, i, Date.now(), QB.marksOf(weekKey(), { gathered: 1 })); if (r) saveFarm(r.farm); return r }
  const walkRan = (enc) => { const n = FI.ranAway(F(), enc); if (n) saveFarm(n); return !!n }
  const walkFind = (id) => { const f = F(), w = WK(f); if (w.open[id]) return false; const c = FI.openChest({ ...f, walk: w }, id); saveFarm(c ? c.farm : { ...f, walk: { ...w, open: { ...w.open, [id]: 1 } } }); return c ? c.got : true }
  const walkEscort = () => { const f = F(), n = settleWalk({ ...f, walk: { ...WK(f), escort: 0 } }, 'escort', { add: QB.marksOf(weekKey(), { escort: 1 }) }); if (n) saveFarm(n); return !!n }
  const walkCraft = (id) => { const r = WC.craft({ ...F(), walk: WK(F()) }, id, walkId(`k:${id}`), heartLv(WC.CRAFTS[id]?.npc)); if (!r) return null; saveFarm(r.farm); return r }
  /** the tailor: one receipt per piece, things and FIAT together, never twice (lib/costumes.js). → who got one */
  const costumeCut = (set, whos) => {
    let f = { ...F(), walk: WK(F()) }, cost = 0; const got = [], purse = fiat + (fresh().fiat || 0) - (data.fiat || 0); for (const w of whos) { const r = CO.tailor(f, purse - cost, set, w); if (r) { f = r.farm; cost += r.fiat; got.push(w) } } if (!got.length) return got
    pay(-cost, 0, { id: `cos${set}${got.join('')}`, icon: '🧵', text: `ตัดชุด “${CO.SETS[set].th}” ${got.length} คน` }, { farm: f.lvBase ? f : { ...f, lvBase: rpg.lvBase } }); return got
  }
  const costumeWear = (patch) => saveFarm(CO.wear(F(), patch))
  const walkIdle = (id) => { const f = WC.useIdle({ ...F(), walk: WK(F()) }, id, walkId('i')); if (!f) return false; saveFarm(f); return true }
  const questHand = (id) => { const q = QB.Q_BY_ID[id], before = q && heartsNow(q.npc), f = q && QB.hand({ ...F(), walk: WK(F()) }, id, weekKey()); if (!f) return null; saveFarm(tally(f, 'quests', todayBkk())); sfx('levelup'); return { before, heart: q.npc, q } }
  const questGift = (land) => { const f = QB.gift({ ...F(), walk: WK(F()) }, land); if (!f) return null; const a = QB.worksStage(F()); saveFarm(f); sfx('build'); return { stage: QB.worksStage(f) > a ? QB.WORKS[QB.worksStage(f) - 1] : null, n: QB.giftsOf(f) } }
  /* ---- camp (camp.js) ---- */
  /** nothing about the camp changes while he walks, here or on another device: his time out would be counted wrongly. → true = refused, and told */
  const outNow = () => { const o = F().walk?.on, left = LS.walking(F()) ? Math.ceil((o.to - Date.now()) / 6e4) : 0; if (left > 0) useStore.getState().showToast(`คุณกำลังเดินล่าเองอยู่ กลับมาก่อนแล้วค่อยเปลี่ยน (ถ้าปิดไปแล้ว รออีกไม่เกิน ${left} นาที)`); return left > 0 }
  const campToggle = () => {
    if (outNow()) return null; const f = LS.settle(F(), Date.now(), rpg.energy.stamina), day = dayOf(f), c = f.camp?.on ? rollSupplies(f.camp, day.date, rpg.energy.stamina, day.runs) : f.camp || {} // what was left at midnight goes into the supplies before the tents come down
    const on = !c.on
    const nc = on ? { ...c, on: true, since: new Date().toISOString(), restAt: new Date().toISOString(), restAcc: 0, wt: {}, rec: { date: day.date, stam: rpg.energy.stamina, runs: day.runs } } : { ...c, on: false, rec: null, away: null }
    // breaking camp restarts the idle clock, so the hours spent camping are not replayed as catch-up hunts
    saveFarm({ ...f, camp: nc, ...(on ? {} : { idleAt: new Date().toISOString() }) }); sfx('click'); return on
  }
  const campWork = (member, rid) => {
    if (outNow()) return false; const f = LS.settle(F(), Date.now(), rpg.energy.stamina), c = f.camp || {}, ws = { ...(c.wses || {}) }
    ws[member] = rid ? { rid, since: new Date().toISOString(), n: 0, xp: 0, got: {} } : null
    saveFarm({ ...f, camp: { ...c, work: { ...(c.work || {}), [member]: rid || null }, wses: ws } }); return true
  }
  /* ---- equipment (equip.js) ---- */
  const EQ = (f) => ({ bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0, ...(f.eq || {}) })
  const eqSave = (f, eq, fiatD = 0, log = null) => (fiatD || log ? pay(fiatD, 0, log || { icon: '🛡️', text: 'อุปกรณ์' }, { farm: { ...f, eq } }) : saveFarm({ ...f, eq }))
  const wornBy = (eq, u) => { for (const [m, sl] of Object.entries(eq.worn)) for (const [slot, x] of Object.entries(sl || {})) if (x === u) return { m, slot }; return null }
  const unwear = (eq, u) => { const w = wornBy(eq, u); if (w) eq.worn = { ...eq.worn, [w.m]: { ...eq.worn[w.m], [w.slot]: undefined } }; return eq }
  const eqItem = (eq, u) => eq.bag.find((x) => x.u === u)
  const equip = (member, u, slot = null) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u), base = it && EQ_BY_ID[it.b]
    if (!it || !canWear(member, base.kind)) return false
    const slots = slotsFor(base.kind), cur = eq.worn[member] || {}
    const to = slot && slots.includes(slot) ? slot : slots.find((s0) => !cur[s0]) || slots[0]
    unwear(eq, u)
    eq.worn = { ...eq.worn, [member]: { ...(eq.worn[member] || {}), [to]: u } }
    eqSave(f, eq); sfx('click'); return true
  }
  /** several pieces at once: [{ id, slot, u }] */
  const equipMany = (list) => {
    const f = F(), eq = EQ(f); for (const { id, slot, u } of list) { const it = eqItem(eq, u), kind = it && EQ_BY_ID[it.b].kind; if (!it || !canWear(id, kind) || !slotsFor(kind).includes(slot)) return false }
    for (const { u } of list) unwear(eq, u); for (const { id, slot, u } of list) eq.worn = { ...eq.worn, [id]: { ...(eq.worn[id] || {}), [slot]: u } }
    eqSave(f, eq); return true
  }
  const unequip = (u) => { const f = F(); eqSave(f, unwear(EQ(f), u)); return true }
  const eqLock = (u) => { const f = F(), eq = EQ(f); eq.bag = eq.bag.map((x) => (x.u === u ? { ...x, lock: !x.lock } : x)); eqSave(f, eq); return true }
  const eqLockLine = (u, i) => { const f = F(), eq = EQ(f); eq.bag = eq.bag.map((x) => (x.u === u ? { ...x, o: (x.o || []).map((o, j) => (j === i ? { ...o, lock: !o.lock } : o)) } : x)); eqSave(f, eq); return true }
  /** reroll every unlocked option line (and fill empty lines up to the rarity's count) */
  const eqReroll = (u) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u); if (!it) return null
    const c = rerollCost(it), n = RARITY[it.r].lines, cur = it.o || []
    if (cur.length >= n && cur.every((o) => o.lock)) return null
    if (eq.shards < c.shards || fiat < c.fiat) return null
    const tier = EQ_BY_ID[it.b].tier, o = Array.from({ length: n }, (_, i) => (cur[i]?.lock ? cur[i] : rollOpt(tier)))
    eq.shards -= c.shards; eq.bag = eq.bag.map((x) => (x.u === u ? { ...x, o } : x))
    eqSave(f, eq, -c.fiat, { icon: '🎲', text: `สุ่มออปชัน ${EQ_BY_ID[it.b].name}` }); sfx('coin'); return { o }
  }
  /** try to raise the rarity one step (common→rare→epic→legend); a miss keeps the item */
  const eqUpgrade = (u, focus = 0) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u), c = it && upgradeCost(it); if (!c) return null
    if (eq.shards < c.shards || fiat < c.fiat) return null
    eq.shards -= c.shards
    const ok = Math.random() < c.p + smithBonus(f.life) + focusPp(focus)
    eq.bag = eq.bag.map((x) => (x.u === u ? (ok ? { ...x, r: x.r + 1, luck: 0 } : { ...x, luck: (x.luck || 0) + 1 }) : x))
    eqSave(f, eq, -c.fiat, { icon: ok ? '✨' : '💥', text: `${ok ? 'ตีขึ้นขั้นสำเร็จ' : 'ตีขึ้นขั้นไม่สำเร็จ'}: ${EQ_BY_ID[it.b].name}` }); sfx(ok ? 'levelup' : 'hit'); return { ok, r: ok ? it.r + 1 : it.r }
  }
  /** the Immortal rite: a Legend item + shards + FIAT, a small chance to become Immortal */
  const eqImmortal = (u, focus = 0) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u); if (!it || it.r !== 3) return null
    if (eq.shards < IMMORTAL.shards || fiat < IMMORTAL.fiat) return null
    eq.shards -= IMMORTAL.shards
    const ok = Math.random() < immortalP(it) + focusPp(focus)
    eq.bag = eq.bag.map((x) => (x.u === u ? (ok ? { ...x, r: 4, luck: 0 } : { ...x, luck: (x.luck || 0) + 1 }) : x))
    eqSave(f, eq, -IMMORTAL.fiat, { icon: ok ? '🌟' : '💥', text: `${ok ? 'พิธี Immortal สำเร็จ' : 'พิธี Immortal ไม่สำเร็จ'}: ${EQ_BY_ID[it.b].name}` }); sfx(ok ? 'levelup' : 'hit'); return { ok }
  }
  const eqRemove = (eq, u) => { unwear(eq, u); eq.bag = eq.bag.filter((x) => x.u !== u); return eq }
  const eqSalvage = (us) => {
    const f = F(), eq = EQ(f), list = (Array.isArray(us) ? us : [us]).map((u) => eqItem(eq, u)).filter((x) => x && !x.lock && !wornBy(eq, x.u))
    if (!list.length) return null
    const n = list.reduce((t, x) => t + RARITY[x.r].salvage, 0)
    for (const x of list) eqRemove(eq, x.u)
    eq.shards += n; eqSave(f, eq); sfx('coin'); return { n, count: list.length }
  }
  const eqSell = (us) => {
    const f = F(), eq = EQ(f), list = (Array.isArray(us) ? us : [us]).map((u) => eqItem(eq, u)).filter((x) => x && !x.lock && !wornBy(eq, x.u))
    if (!list.length) return null
    const p = list.reduce((t, x) => t + shopPrice(x), 0)
    for (const x of list) eqRemove(eq, x.u)
    eqSave(f, eq, p, { icon: '🛒', text: `ขายอุปกรณ์คืนร้าน ${list.length} ชิ้น` }); sfx('coin'); return { fiat: p, count: list.length }
  }
  /** museum: only Immortal items, one per base item; it leaves the bag for good */
  const eqMuseum = (u) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u)
    if (!it || it.r !== 4 || eq.museum[it.b]) return false
    eqRemove(eq, u); eq.museum = { ...eq.museum, [it.b]: { ...it, at: new Date().toISOString() } }
    eqSave(f, eq); sfx('levelup'); return true
  }
  /* market: list an item on your stall (it leaves the bag), take it back, and the hourly run that sells to NPC buyers */
  const eqList = (u, price) => {
    const f = F(), eq = EQ(f), it = eqItem(eq, u)
    if (!it || it.lock || wornBy(eq, u) || (eq.stall || []).length >= STALL_SLOTS + stallBonus(rpg.town?.town) + stallExtra(merchantLv(f.merchant?.xp))) return false
    const v = eqValue(it), pr = Math.round(Math.max(v * PRICE_MIN, Math.min(v * PRICE_MAX, price)))
    eqRemove(eq, u); const now = new Date().toISOString()
    eq.stall = [...(eq.stall || []), { item: it, price: pr, at: now, checked: now }]
    eqSave(f, eq); sfx('coin'); return true
  }
  const eqUnlist = (u) => {
    const f = F(), eq = EQ(f), l = (eq.stall || []).find((x) => x.item.u === u)
    if (!l || eq.bag.length >= EQ_BAG_MAX) return false
    eq.stall = eq.stall.filter((x) => x !== l); eq.bag = [...eq.bag, l.item]
    eqSave(f, eq); return true
  }
  const eqMarketDue = () => (rpg.farm.eq?.stall || []).some((l) => Date.now() - new Date(l.checked || l.at).getTime() >= 36e5)
  const eqMarketRun = () => {
    const f = F(), eq = EQ(f); eq.stall = (eq.stall || []).map((l) => ({ ...l }))
    const sp = stallSpeed(merchantLv(f.merchant?.xp)), sold = marketTick(eq, Date.now(), sp > 1 ? () => Math.random() / sp : Math.random) // Lv7: each hourly sale roll is ×1.2 as likely
    if (sold.length) { const p = eq.pend; eq.pend = 0; pay(p, 0, { icon: '🏪', text: `ขายอุปกรณ์ที่แผงได้ ${sold.length} ชิ้น` }, { farm: { ...f, eq, merchant: mxp(f, p) } }) } else saveFarm({ ...f, eq })
    return sold
  }
  /** the Sunday equipment merchant: stock kept once you buy so it never reshuffles */
  const eqShop = (() => {
    const sun = sundayOf(new Date()); if (!sun) return null
    const maps = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok && mapWinRate(m, rpg.power, rpg.relicFx || {}) >= MERCHANT_WIN)
    const kept = rpg.farm.eqShop?.date === sun ? rpg.farm.eqShop : null
    return { date: sun, maps: maps.map((m) => m.id), items: (kept?.items || merchantStock(sun, maps)).map((x) => ({ ...x, sold: (kept?.bought || []).includes(x.i) })) }
  })()
  const buyEq = (i) => {
    const shop = eqShop, x = shop?.items.find((y) => y.i === i)
    const f = F(), eq = EQ(f)
    if (!x || x.sold || fiat < x.price || eq.bag.length >= EQ_BAG_MAX) return null
    eq.bag = [...eq.bag, { ...x.item, u: newUidEq(), at: new Date().toISOString() }]
    eq.seen = { ...(eq.seen || {}), [x.item.b]: Math.max(eq.seen?.[x.item.b] ?? -1, x.item.r) }
    const kept = f.eqShop?.date === shop.date ? f.eqShop : { date: shop.date, items: shop.items.map(({ i: k, item, price }) => ({ i: k, item, price })), bought: [] }
    pay(-x.price, 0, { icon: '🛒', text: `ซื้อ${EQ_BY_ID[x.item.b].name} จากพ่อค้าอุปกรณ์วันอาทิตย์` }, { farm: { ...f, eq, eqBought: (f.eqBought || 0) + 1, eqShop: { ...kept, bought: [...kept.bought, i] } } }); sfx('coin'); return true
  }
  const eqAuto = (r, act) => { const f = F(), eq = EQ(f); eq.auto = { ...eq.auto, [r]: act }; eqSave(f, eq); return true }
  const setFarm = (patch) => saveFarm({ ...F(), ...patch })
  // relics: villagers make or upgrade them from materials; wear up to rpg.relicSlots
  const makeRelic = (id) => {
    const r = RELIC_BY_ID[id], f = F(), t = (f.relics || {})[id] || 0, need = r?.need[t], bag = { ...f.bag }
    if (!need || Object.entries(need).some(([k, v]) => (bag[k] || 0) < v)) return false
    for (const [k, v] of Object.entries(need)) bag[k] -= v
    const worn = f.worn || []
    const autoWear = !t && worn.length < rpg.relicSlots
    saveFarm({ ...f, bag, relics: { ...(f.relics || {}), [id]: t + 1 }, worn: autoWear ? [...worn, id] : worn }); sfx('levelup'); return true
  }
  const wearRelic = (id) => {
    const f = F(), worn = f.worn || []
    if (worn.includes(id)) return saveFarm({ ...f, worn: worn.filter((x) => x !== id) }) || true
    if (!(f.relics || {})[id] || worn.length >= rpg.relicSlots) return false
    saveFarm({ ...f, worn: [...worn, id] }); return true
  }
  const rankUp = (id) => {
    const f = F(), r = ((f.skills || {})[id] || 0) + 1, c = rankCost(r), bag = { ...f.bag }
    const m = TREE_BY_ID[id]?.member
    if (m !== 'knight' && !rpg.party.find((p) => p.id === m)?.joined) return false // a member who has not joined keeps their points until they join
    if (r > 5 || (rpg.memberPts[m] || 0) + rpg.freePts < c.pts) return false
    for (const k of ['page', 'ink', 'star']) if ((bag[k] || 0) < (c[k] || 0)) return false
    for (const k of ['page', 'ink', 'star']) if (c[k]) bag[k] -= c[k]
    saveFarm({ ...f, bag, skills: { ...(f.skills || {}), [id]: r }, skillsV: SKILLS_V }); sfx('levelup'); return true
  }
  /* ---------- Economy V2 step 3: skill mastery, academy, research tiers ---------- */
  /** learn the next tier of one branch (a/b) of a Rank-5 skill; the first branch learnt becomes active */
  const learnMastery = (id, br) => {
    const f = F(), t = TREE_BY_ID[id], cur = f.mastery?.[id] || {}, tier = (cur[br] || 0) + 1, m = t?.member
    if (!t || !MASTERY[id]?.[br] || tier > 3 || (f.skills?.[id] || 0) < 5) return false
    if (m !== 'knight' && !rpg.party.find((p) => p.id === m)?.joined) return false
    const ownLvl = rpg.party.find((p) => p.id === m)?.lv || 1
    if (ownLvl < MASTERY_LV[tier] || (rpg.memberPts[m] || 0) + rpg.freePts < MASTERY_COST[tier]) return false
    saveFarm({ ...f, mastery: { ...(f.mastery || {}), [id]: { ...cur, [br]: tier, on: cur.on || br } } }); sfx('levelup'); return true
  }
  /** switch the active branch of a skill (free) */
  const setMasteryBranch = (id, br) => {
    const f = F(), cur = f.mastery?.[id]
    if (!cur || !cur[br]) return false
    saveFarm({ ...f, mastery: { ...f.mastery, [id]: { ...cur, on: br } } }); return true
  }
  /** learn an academy course with free skill points + FIAT; it becomes active in its slot when the slot is empty */
  const learnCourse = (cid) => {
    const c = ACADEMY_BY_ID[cid], f = F(), ac = f.academy || {}
    if (!c || ac.learnt?.[cid]) return false
    const gate = academyGate(c, { level: rpg.level, skills: f.skills, mastery: f.mastery, joined: rpg.party.filter((p) => p.joined).map((p) => p.id) })
    const cf = discounted(c.fiat, academyDiscount(rpg.town?.town))
    if (gate || rpg.freePts < c.sp || fiat < cf) return false
    const next = { ...ac, learnt: { ...(ac.learnt || {}), [cid]: new Date().toISOString() }, [c.kind]: ac[c.kind] || cid }
    pay(-cf, 0, { icon: '🎓', text: `เรียนวิชา “${c.name}” ที่ Academy (${c.sp} แต้มสกิล)` }, { farm: { ...f, academy: next } }); sfx('levelup'); return true
  }
  /** choose which learnt course is active in its slot (free) */
  const setCourse = (cid) => {
    const c = ACADEMY_BY_ID[cid], f = F(), ac = f.academy || {}
    if (!c || !ac.learnt?.[cid]) return false
    saveFarm({ ...f, academy: { ...ac, [c.kind]: cid } }); return true
  }
  /** research the next tier of one species (FIAT + its trophies, after enough kills) */
  const researchUp = (id) => {
    const f = F(), n = researchNext(f, id), rf = n && discounted(n.fiat, researchDiscount(rpg.town?.town))
    if (!n || !n.killsOk || n.have < n.trophy || fiat < rf) return false
    const bag = { ...f.bag, ['t:' + id]: n.have - n.trophy }
    pay(-rf, 0, { icon: '🔬', text: `วิจัย${MON_BY_ID[id].name} ขั้น ${n.tier}` }, { farm: { ...f, bag, research: { ...(f.research || {}), [id]: n.tier } } }); sfx('levelup'); return true
  }
  /* ---- Economy V2 step 3b (drill.js): runes, shadow training, pet training ---- */
  /** open the next rune socket of an item (Epic 1 / Legend 2 / Immortal 3) and carve a rune kind */
  const openRune = (u, kind) => {
    const f = F(), eq = { bag: [], shards: 0, ...(f.eq || {}) }, it = (eq.bag || []).find((x) => x.u === u), c0 = runeNext(it), c = c0 && { ...c0, fiat: withNpc(c0.fiat, 'smith', rpg.town) }
    if (!it || !c || !RUNE_KINDS.includes(kind) || (eq.shards || 0) < c.shards || fiat < c.fiat) return false
    const ne = { ...eq, shards: eq.shards - c.shards, bag: eq.bag.map((x) => (x.u === u ? { ...x, rn: [...(x.rn || []), kind] } : x)) }
    pay(-c.fiat, 0, { icon: '💠', text: `สลักรูน ${runeText(kind)} ช่องที่ ${(it.rn || []).length + 1} (${c.shards} เศษอุปกรณ์)` }, { farm: { ...f, eq: ne } }); sfx('levelup'); return true
  }
  /** change the rune kind in an open socket */
  const recarveRune = (u, i, kind) => {
    const f = F(), eq = { bag: [], shards: 0, ...(f.eq || {}) }, it = (eq.bag || []).find((x) => x.u === u), c = { ...RUNE_RECARVE, fiat: withNpc(RUNE_RECARVE.fiat, 'smith', rpg.town) }
    if (!it || !(it.rn || [])[i] || it.rn[i] === kind || !RUNE_KINDS.includes(kind) || (eq.shards || 0) < c.shards || fiat < c.fiat) return false
    const ne = { ...eq, shards: eq.shards - c.shards, bag: eq.bag.map((x) => (x.u === u ? { ...x, rn: x.rn.map((k, j) => (j === i ? kind : k)) } : x)) }
    pay(-c.fiat, 0, { icon: '💠', text: `สลักรูนใหม่เป็น ${runeText(kind)}` }, { farm: { ...f, eq: ne } }); sfx('click'); return true
  }
  /** shadow training I/II/III: FIAT + battles fought while fielded */
  const trainShadow = (id) => {
    const f = F(), n = shadowNext(f, id)
    if (!n || !(f.shadows || {})[id] || SHADOW_BY_ID[id]?.deg || n.have < n.fights || fiat < n.fiat) return false
    pay(-n.fiat, 0, { icon: '🥷', text: `ฝึกเงา ${SHADOW_BY_ID[id].name} ขั้น ${n.tier} (${tierText(shadowCh(id), n.tier)})` }, { farm: { ...f, shadowTrain: { ...(f.shadowTrain || {}), [id]: n.tier } } }); sfx('levelup'); return true
  }
  /** pet training I/II/III: FIAT only; counts while that pet walks with the party */
  // playing with the pet (PetYard.jsx): a full heart bar lasts until midnight; a snack is one wild fruit
  const petHappy = () => { const f = F(), d = todayISO(); if (f.petJoy === d) return false; const n = (f.petJoyN || 0) + 1, g = BN.benchOf(f).got.petWant, gift = BN.ITEMS[g] ? g : 'core', f2 = BN.giveAll(f, { it: { [gift]: 1 } }); saveFarm({ ...f2, petJoy: d, petJoyN: n }); return { gift, n } }
  const petSnack = () => { const f = F(); if (!((f.bag || {}).fruit > 0)) return false; setFarm({ bag: { ...f.bag, fruit: f.bag.fruit - 1 } }); return true }
  const trainPet = (id) => {
    const f = F(), t = petTier(f, id)
    const owned = id === 'pet_fox' || (fresh().owned || {})[id]
    if (!owned || t >= 3 || fiat < PET_TRAIN[t]) return false
    pay(-PET_TRAIN[t], 0, { icon: '🐾', text: `ฝึกสัตว์เลี้ยงขั้น ${t + 1} (${tierText(petCh(id), t + 1)})` }, { farm: { ...f, petTrain: { ...(f.petTrain || {}), [id]: t + 1 } } }); sfx('levelup'); return true
  }
  // enhancement with magic crystals
  const enhance = (slot, focus = 0) => {
    const f = F(), n = (f.enh || {})[slot] || 0, st = enhStep(n, enhLuck(f, slot)), bag = { ...f.bag }
    if (!st || (bag.mcrystal || 0) < st.c || fiat < st.fiat) return null
    bag.mcrystal -= st.c
    const ok = Math.random() < st.p + smithBonus(f.life) + focusPp(focus), to = ok ? n + 1 : st.down ? n - 1 : n, luck = { ...(f.enhLuck || {}), [slot]: { ...(f.enhLuck?.[slot] || {}), [n + 1]: ok ? 0 : st.luck + 1 } }
    pay(-st.fiat, 0, { icon: ok ? '✨' : '💥', text: ok ? `ตีบวกสำเร็จ +${to}` : `ตีบวกไม่สำเร็จ${to < n ? ` (ลดเหลือ +${to})` : ''}` }, { farm: { ...f, bag, enh: { ...(f.enh || {}), [slot]: to }, enhLuck: luck } })
    sfx(ok ? 'levelup' : 'hit'); return { ok, from: n, to }
  }
  const combineShards = () => {
    const f = F(), have = f.bag.shard || 0, n = Math.floor(have / SHARDS_PER_GOLD)
    if (!n) return 0
    pay(0, n, { icon: '🪙', text: `หลอมเศษทองคำเป็น ${n} GOLD` }, { farm: { ...f, goldMade: (f.goldMade || 0) + n, bag: { ...f.bag, shard: have - n * SHARDS_PER_GOLD } } }); sfx('levelup'); return n
  }
  // shadow soldiers
  const buyShadow = (id) => {
    const x = SHADOW_BY_ID[id], f = F()
    if (!x || x.deg || (f.shadows || {})[id] || fiat < x.fiat || gold < x.gold) return false
    const worn = f.shadowWorn || []
    pay(-x.fiat, -x.gold, { icon: '👤', text: `ทหารเงา “${x.name}” เข้าร่วมทีม` }, { farm: { ...f, shadows: { ...(f.shadows || {}), [id]: now() }, shadowWorn: worn.length < rpg.shadowSlots ? [...worn, id] : worn } }); sfx('levelup'); return true
  }
  const wearShadow = (id) => {
    const f = F(), worn = f.shadowWorn || []
    if (worn.includes(id)) { saveFarm({ ...f, shadowWorn: worn.filter((x) => x !== id) }); return true }
    if (!(f.shadows || {})[id] || worn.length >= rpg.shadowSlots) return false
    saveFarm({ ...f, shadowWorn: [...worn, id] }); return true
  }
  /** put a fielded shadow in (or out of) the raid front line (drill.js frontLine) */
  const setFront = (id) => {
    const f = F(), cur = (f.shadowFront || []).filter((x) => (f.shadowWorn || []).includes(x))
    if (cur.includes(id)) { saveFarm({ ...f, shadowFront: cur.filter((x) => x !== id) }); return true }
    if (!(f.shadowWorn || []).includes(id) || cur.length >= FRONT_SLOTS) return false
    saveFarm({ ...f, shadowFront: [...cur, id] }); return true
  }
  /** sell whole stacks, or only `qty` of each key when given */
  /** keys: a list (sell all of each, or qty of each) or a plan {key: count} (bag-wide selling keeps what quests still need) */
  const sellItems = (keys, qty = null) => {
    const f = F(), bag = { ...f.bag }; let got = 0
    const cf = cardFx(f), mk = 1 + sellPct(merchantLv(f.merchant?.xp)) / 100, tm = (1 + (cf.trophy || 0) / 100) * mk, sm = (1 + (cf.sell || 0) / 100) * mk // card abilities and the merchant skill raise sale prices
    const plan = Array.isArray(keys) ? null : keys
    for (const k of plan ? Object.keys(plan) : keys) {
      if (!itemPrice(k)) continue // unsellable (gold shards)
      const have = bag[k] || 0, want = plan ? plan[k] : qty, n = want == null ? have : Math.max(0, Math.min(have, Math.floor(want)))
      if (!n) continue
      got += Math.round(itemPrice(k) * (k.startsWith('t:') ? tm : sm) * n * (rpg.cheat.fiat ? 2 : 1))
      if (n >= have) delete bag[k]; else bag[k] = have - n
    }
    if (!got) return 0
    pay(got, 0, { icon: '💰', text: `ขายของจากการล่ามอนสเตอร์` }, { farm: { ...f, bag, merchant: mxp(f, got) } }); sfx('coin'); return got
  }
  /* ---------- collector cards ---------- */
  /** this Sunday's merchant stock (5 cards, the same on every device); null on other days */
  const cardShopToday = (() => {
    const sun = sundayOf(new Date()); if (!sun) return null
    const open = MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)
    // the stock depends on the album, so it is kept once you buy (a card bought or dropped must not reshuffle the shelf)
    const f = rpg.farm, kept = f.cardShop?.date === sun ? f.cardShop : null, bought = kept?.bought || []
    const off = rpg.town.prosperTier >= 1 ? CARD_SHOP_OFF : 0 // ความรุ่งเรือง ขั้น 1
    return { date: sun, off, items: (kept?.items || shopCards(sun, open, f)).map((c, i) => ({ ...c, i, sold: bought.includes(i), full: c.price, price: Math.round(c.price * (1 - off / 100)) })) }
  })()
  const buyCard = (i) => {
    const shop = cardShopToday, c = shop?.items[i]
    if (!c || c.sold || fiat < c.price) return null
    const f = F(), res = addCard(f, c.id, c.glow)
    f.cardShop = { date: shop.date, items: shop.items.map(({ id, glow, full, fresh }) => ({ id, glow, price: full, fresh })), bought: [...(f.cardShop?.date === shop.date ? f.cardShop.bought || [] : []), i] }
    pay(-c.price, 0, { icon: '🃏', text: `ซื้อการ์ด${c.glow ? 'เรืองแสง' : ''} ${MON_BY_ID[c.id]?.name} จากพ่อค้าวันอาทิตย์` }, { farm: f }); sfx('coin'); return res
  }
  /** ความรุ่งเรือง ขั้น 2: the travelling caravan (3 offers a week, each once) */
  const caravan = (() => {
    if (rpg.town.prosperTier < 2) return null
    const week = weekKey(), bought = data.caravan?.week === week ? data.caravan.bought || [] : []
    return { week, items: caravanOf(week).map((o) => ({ ...o, sold: bought.includes(o.id) })) }
  })()
  const buyCaravan = (id) => {
    const o = caravan?.items.find((x) => x.id === id)
    if (!o || o.sold || fiat < o.price) return false
    const f = F(); f.bag = { ...f.bag, [o.k]: (f.bag[o.k] || 0) + o.n }
    pay(-o.price, 0, { icon: '🛒', text: `ซื้อ${o.name} ×${o.n} จากคาราวานนักเดินทาง` }, { farm: f, caravan: { week: caravan.week, bought: [...(data.caravan?.week === caravan.week ? data.caravan.bought || [] : []), id] } }); sfx('coin'); return true
  }
  /** sell spare copies (only cards already at level 10, or a second glowing card) */
  const sellCard = (id, glow = false) => {
    const f = F(), key = glow ? 'glowSpare' : 'cardSpare', n = f[key]?.[id] || 0, mon = MON_BY_ID[id]
    if (!n || !mon) return 0
    const got = sellPrice(mon, glow) * n
    f[key] = { ...f[key] }; delete f[key][id]
    pay(got, 0, { icon: '🃏', text: `ขายการ์ด${glow ? 'เรืองแสง' : ''}ซ้ำ ${mon.name} ×${n}` }, { farm: f }); sfx('coin'); return got
  }
  const craft = (id) => {
    const rc = RECIPES.find((x) => x.id === id), d = fresh(), f = { ...emptyFarm(), ...(d.farm || {}) }, bag = { ...f.bag }
    if (!rc || Object.entries(rc.need).some(([k, v]) => (bag[k] || 0) < v)) return false
    for (const [k, v] of Object.entries(rc.need)) bag[k] -= v
    const nf = { ...f, bag }, patch = { farm: nf }
    if (id === 'potion') nf.potions = (f.potions || 0) + 1
    if (id === 'kit') nf.kit = (f.kit || 0) + 1
    if (CRAFT_DECOR[id]) { const town = { hall: 1, plots: [], decor: {}, npcs: {}, ...(d.town || {}) }; if (town.decor[id]) return false; patch.town = { ...town, decor: { ...town.decor, [id]: now() } } }
    save(patch); sfx('levelup'); return true
  }
  /* ---------- Economy V2 step 2: town services (services.js) ---------- */
  const farmOf = (d) => ({ ...emptyFarm(), ...(d.farm || {}) })
  /** โรงฝึก: one subject for the party for 7 Bangkok days; a new subject replaces the running one */
  const buyTraining = (stat, adv = false) => {
    const t = TRAIN[stat], price = TRAIN_PRICE[adv ? 'adv' : 'basic']
    if (!t || fiat < price) return false
    const d = fresh(), f = farmOf(d), today = todayBkk()
    pay(-price, 0, { icon: '🏋️', text: `โรงฝึก: ${t.name}${adv ? ' ขั้นสูง' : ''} ${TRAIN_DAYS} วัน (${t.text(t.v[adv ? 1 : 0])})` }, { farm: { ...f, train: { stat, adv: !!adv, from: today, until: addBkk(today, TRAIN_DAYS - 1) } } }); sfx('levelup'); return true
  }
  /** ห้องคัดลอกคัมภีร์: page / ink from FIAT + common materials, weekly limit */
  const scribe = (id) => {
    const r = SCRIBE.find((x) => x.id === id), d = fresh(), f = farmOf(d), wk = weekKey(), bag = { ...f.bag }
    if (!r || scribeLeft(f, id, wk) < 1 || fiat < r.fiat || Object.entries(r.need).some(([k, v]) => (bag[k] || 0) < v)) return false
    for (const [k, v] of Object.entries(r.need)) bag[k] -= v
    bag[id] = (bag[id] || 0) + 1
    const n = f.scribe?.week === wk ? { ...f.scribe.n } : {}
    n[id] = (n[id] || 0) + 1
    pay(-r.fiat, 0, { icon: '🖋️', text: `คัดลอก${r.name} 1 ชิ้น` }, { farm: { ...f, bag, scribe: { week: wk, n } } }); sfx('coin'); return true
  }
  /** คณะสำรวจ: 300 FIAT now, 20 of one common material of an open map after 7 days; one at a time */
  const startExpedition = (mapId, mat) => {
    const d = fresh(), f = farmOf(d), m = MAPS.find((x) => x.id === mapId)
    if (f.expedition || !m || !mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok || !m.mats.includes(mat) || !EXPEDITION_MATS.includes(mat) || fiat < withNpc(EXPEDITION.fiat, 'guard', rpg.town)) return false
    const today = todayBkk()
    pay(-withNpc(EXPEDITION.fiat, 'guard', rpg.town), 0, { icon: '🧭', text: `ส่งคณะสำรวจไป${m.name} หา${itemName(mat)} ${EXPEDITION.qty} ชิ้น` }, { farm: { ...f, expedition: { map: mapId, mat, from: today, back: addBkk(today, EXPEDITION.days) } } }); sfx('coin'); return true
  }
  /** one answer to one letter (expedition.js); an answer given stays */
  const answerLetter = (i, a) => { const f = farmOf(fresh()), e = f.expedition, m = mail(e).find((x) => x.i === i); if (!m || m.ans != null || !m.letter.opts[a]) return null; saveFarm({ ...f, expedition: { ...e, ans: { ...(e.ans || {}), [i]: a } } }); sfx('page'); return m.letter.opts[a] }
  /** which three keepsakes stand on the street */
  const keepShow = (id) => { const d = fresh(), town = townOf(d); if (!KEEP_BY_ID[id] || !town.decor?.[id]) return false; save({ town: { ...town, keepOn: [id, ...keepsOn(town).filter((x) => x !== id)].slice(0, KEEP_SHOW) } }); sfx('place'); return true }
  const claimExpedition = () => {
    const d = fresh(), f = farmOf(d), e = f.expedition
    if (!e || !expeditionReady(f)) return null
    const bag = { ...f.bag, [e.mat]: (f.bag?.[e.mat] || 0) + EXPEDITION.qty }
    const nf = { ...f, bag, expeditionsDone: (f.expeditionsDone || 0) + 1 }; delete nf.expedition
    // the keepsake of the way he answered; when it already stands in town, another one of that land
    const town = townOf(d), has = (k) => !!town.decor?.[k.id], first = keepFor(e), keep = has(first) ? Object.values(KEEPS[e.map] || {}).find((k) => !has(k)) || null : first
    save({ farm: nf, ...(keep ? { town: { ...town, decor: { ...town.decor, [keep.id]: now() }, keepOn: [keep.id, ...keepsOn(town)].slice(0, KEEP_SHOW) } } : {}) }); sfx('levelup'); return { mat: e.mat, n: EXPEDITION.qty, keep: keep?.id || null }
  }
  /** งานฉลอง / เทศกาลเมือง: happiness for a while; holding one again extends it from today */
  const holdEvent = (kind) => {
    const e = EVENTS[kind], d = fresh(), town = townOf(d), today = todayBkk()
    const ef = withNpc(e?.fiat || 0, 'bard', rpg.town)
    if (!e || fiat < ef) return false
    const cur = town.events?.[kind]
    if (cur && cur.until >= today) return false // already running: no double paying
    const keep = kind === 'festival' && !(d.cosmetics || {})[FESTIVAL_KEEPSAKE.id] ? { cosmetics: { ...(d.cosmetics || {}), [FESTIVAL_KEEPSAKE.id]: now() } } : {}
    pay(-ef, 0, { icon: '🎉', text: `จัด${e.name} ความสุข +${e.happy} ${e.days} วัน${keep.cosmetics ? ` · ได้${FESTIVAL_KEEPSAKE.name}` : ''}` }, { ...keep, town: { ...town, events: { ...(town.events || {}), [kind]: { from: today, until: addBkk(today, e.days - 1) } } } }); sfx('levelup'); return true
  }
  /* ---- Economy V2 step 4 (legacy.js): town projects, GOLD collectibles, legacy research ---- */
  const buildProject = (id) => {
    const p = PROJECT_BY_ID[id], d = fresh(), town = townOf(d)
    const pf = withNpc(p?.fiat || 0, 'banker', rpg.town)
    if (!p || town.projects?.[id] || (rpg.town?.landLv || 1) < p.land || fiat < pf) return false
    pay(-pf, 0, { icon: '🏗️', text: `สร้าง${p.name}` }, { town: { ...town, projects: { ...(town.projects || {}), [id]: now() } } }); sfx('levelup'); return true
  }
  const buyGoldItem = (id) => {
    const x = GOLD_ITEM_BY_ID[id], d = fresh()
    if (!x || (d.goldCollect || {})[id] || gold < x.gold) return false
    pay(0, -x.gold, { icon: '🏆', text: `สะสม${x.name}` }, { goldCollect: { ...(d.goldCollect || {}), [id]: now() } }); sfx('levelup'); return true
  }
  /** legacy research: give n free skill points (max 10 a week); titles only */
  const legacyGive = (n = 1) => {
    const f = F(), wk = weekKey(), left = legacyWeekLeft(f, wk), k = Math.min(n, left, rpg.freePts)
    if (k < 1) return false
    const L = f.legacy || {}
    saveFarm({ ...f, legacy: { total: (L.total || 0) + k, week: wk, n: (L.week === wk ? L.n || 0 : 0) + k } }); sfx('levelup'); return k
  }
  /** pick up to 20 seen equipment pieces for the kingdom museum showcase (display only) */
  const setShowcase = (b) => {
    const d = fresh(), town = townOf(d), cur = town.showcase || []
    const next = cur.includes(b) ? cur.filter((x) => x !== b) : cur.length < SHOWCASE_SLOTS ? [...cur, b] : null
    if (!next || !town.projects?.museum) return false
    save({ town: { ...town, showcase: next } }); return true
  }
  /* ---- weekly features (weekly.js): town policy, merchant requests ---- */
  /** set this week's town policy (free; can be changed during the week) */
  const setPolicy = (id) => {
    if (!POLICY_BY_ID[id]) return false
    const d = fresh(), town = townOf(d)
    save({ town: { ...town, policy: { week: weekKey(), id } } }); sfx('click'); return true
  }
  /** hand in one merchant request: the items leave the bag, FIAT (+20%) and one rare material arrive */
  const fulfillRequest = (rid) => {
    const f = F(), rq = merchantRequests(weekKey(), MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)).find((x) => x.id === rid)
    if (!rq || f.requests?.[rid] || (f.bag[rq.k] || 0) < rq.qty) return false
    const bag = { ...f.bag, [rq.k]: f.bag[rq.k] - rq.qty }
    for (const [k, v] of Object.entries(rq.bonus)) bag[k] = (bag[k] || 0) + v
    const keep = Object.fromEntries(Object.entries(f.requests || {}).filter(([k]) => k.includes(weekKey()))) // only this week's record is kept
    const fiatR = requestFiat(rq.fiat) // merchant Lv5 +10%
    pay(fiatR, 0, { icon: '🛒', text: `ส่งของตามคำขอพ่อค้า: ${itemName(rq.k)} ${rq.qty}` }, { farm: { ...f, bag, merchant: mxp(f, fiatR), requests: { ...keep, [rid]: new Date().toISOString() } } }); sfx('coin'); return true
  }
  /* ---- small activities (minigames.js): treasure hunt, NPC sparring ---- */
  const openMapsNow = () => MAPS.filter((m) => mapUnlocked(m, { level: rpg.level, realmTier: rpg.realm.tier }).ok)
  const huntRec = (f, cs) => (f.thunt?.id === cs.id ? f.thunt : { id: cs.id, opened: [], wrong: [] })
  /** open one clue of this week's treasure case (costs 1 of the budget) */
  const huntOpen = (k) => {
    const f = F(), cs = huntCase(weekKey(), openMapsNow()), r = huntRec(f, cs), st = huntState(cs, r)
    if (st.done || r.opened.includes(k) || !huntClues(cs.target).some((c) => c.k === k)) return false
    saveFarm({ ...f, thunt: { ...r, opened: [...r.opened, k] } }); sfx('click'); return true
  }
  /** name a suspect: right → medal + materials; wrong → costs 1 */
  const huntGuess = (id) => {
    const f = F(), cs = huntCase(weekKey(), openMapsNow()), r = huntRec(f, cs), st = huntState(cs, r)
    if (st.done || !cs.suspects.includes(id) || r.wrong.includes(id)) return null
    if (id !== cs.target) { saveFarm({ ...f, thunt: { ...r, wrong: [...r.wrong, id] } }); sfx('hit'); return { ok: false } }
    const medal = huntState(cs, { ...r, solved: true }).medal, bag = { ...f.bag }
    for (const [k, v] of Object.entries(medal.reward)) bag[k] = (bag[k] || 0) + v
    const medals = { ...(f.thuntMedals || {}), [medal.id]: (f.thuntMedals?.[medal.id] || 0) + 1 }
    saveFarm({ ...f, bag, thunt: { ...r, solved: true }, thuntMedals: medals }); sfx('levelup'); return { ok: true, medal }
  }
  const sparOf = (f) => { const wk = weekKey(), sp = f.spar || {}; return sp.week === wk ? sp : { week: wk, wins: {}, n: {}, ever: sp.ever || {}, cur: null } }
  /** start (or resume) a best-of-3 against one NPC */
  const sparStart = (npc) => {
    if (!SPAR_BY[npc]) return false
    const f = F(), sp = sparOf(f)
    if (sp.cur && !sparScore(sp.cur.id, sp.cur.npc, sp.cur.mine).over) return false // finish the running match first
    const n = (sp.n[npc] || 0) + 1
    saveFarm({ ...f, spar: { ...sp, n: { ...sp.n, [npc]: n }, cur: { id: `${sp.week}:${npc}:${n}`, npc, mine: [] } } }); sfx('click'); return true
  }
  /** play one round; when the match ends a win is recorded (and paid for the first SPAR_PAID wins per NPC per week) */
  const sparMove = (mv) => {
    const f = F(), sp = sparOf(f), c = sp.cur
    if (!c || !MOVES[mv] || sparScore(c.id, c.npc, c.mine).over) return null
    const mine = [...c.mine, mv], sc = sparScore(c.id, c.npc, mine), S = SPAR_BY[c.npc]
    let next = { ...sp, cur: { ...c, mine } }
    if (sc.over && sc.won) {
      const w = (sp.wins[c.npc] || 0) + 1
      next = { ...next, wins: { ...sp.wins, [c.npc]: w }, ever: { ...sp.ever, [c.npc]: (sp.ever?.[c.npc] || 0) + 1 } }
      if (w <= SPAR_PAID) { pay(S.fiat, 0, { icon: '🤺', text: `ชนะการประลองกับ${S.name}` }, { farm: { ...f, spar: next } }); sfx('levelup'); return sc }
    }
    saveFarm({ ...f, spar: next }); sfx(sc.over ? (sc.won ? 'levelup' : 'hit') : 'click'); return sc
  }
  /** monthly boss phases: try a full plan; the first clear of the month pays its medal */
  const bossTry = (plan) => {
    const f = F(), bp = bossPuzzle(todayBkk().slice(0, 7), openMapsNow()), r = bossResolve(bp, plan)
    const rec = f.bpuzzle?.id === bp.id ? f.bpuzzle : { id: bp.id, tries: 0 }
    const next = { ...rec, tries: (rec.tries || 0) + 1 }
    if (!r.cleared) { saveFarm({ ...f, bpuzzle: next }); sfx('hit'); return r }
    if (!rec.paid) {
      const bag = { ...f.bag }; for (const [k, v] of Object.entries(r.medal.reward)) bag[k] = (bag[k] || 0) + v
      saveFarm({ ...f, bag, bpuzzle: { ...next, paid: r.medal.id, best: r.medal.id } }); sfx('levelup'); return { ...r, paid: true }
    }
    const order = ['bronze', 'silver', 'gold'], best = order.indexOf(r.medal.id) > order.indexOf(rec.best) ? r.medal.id : rec.best
    saveFarm({ ...f, bpuzzle: { ...next, best } }); sfx('levelup'); return r
  }
  /** pet scouting: once a week, two owned pets walk this week's trail */
  const scoutGo = (pair) => {
    const d = fresh(), f = F(), owned = ['pet_fox', ...Object.keys(d.owned || {}).filter((k) => k.startsWith('pet_'))]
    const need = Math.min(2, owned.length) // with only one pet it goes alone
    if (!Array.isArray(pair) || pair.length !== need || new Set(pair).size !== pair.length || !pair.every((p) => owned.includes(p))) return null
    const tr = scoutTrail(weekKey(), owned)
    if (f.scout?.id === tr.id) return null
    const r = scoutRun(tr, pair), bag = { ...f.bag }
    for (const [k, v] of Object.entries(r.haul)) bag[k] = (bag[k] || 0) + v
    saveFarm({ ...f, bag, scout: { id: tr.id, pair, n: r.n, haul: r.haul } }); sfx(r.n ? 'coin' : 'hit'); return r
  }
  /* ---- more activities (games2.js): card puzzle, workshop order, camp expedition, Kingdom Defense ---- */
  const giveReward = (f, r, icon, text, patch) => {
    const bag = { ...f.bag }; for (const [k, v] of Object.entries(r.items || {})) bag[k] = (bag[k] || 0) + v
    if (r.mat) bag[r.mat] = (bag[r.mat] || 0) + r.mats
    pay(r.fiat || 0, 0, { icon, text }, { farm: { ...f, bag, ...patch } }); sfx('levelup')
  }
  const MEDAL_RANK = { bronze: 1, silver: 2, gold: 3 }
  /** card puzzle: hand = album card keys ('c:monId' / 'g:monId'); pays when a better medal is reached on that stage */
  const cardPuzzle = (sid, hand, turns) => {
    const f = F(), st = CP_BY_ID[sid]; if (!st) return null
    const cards = (hand || []).slice(0, CP_HAND).map((k) => { const [t, id] = k.split(':'); return t === 'g' ? (f.glowCards?.[id] ? cpCard(id, 10, true, st.map) : null) : f.cards?.[id] ? cpCard(id, f.cards[id], false, st.map) : null })
    if (cards.some((c) => !c)) return null
    const r = cpPlay(st, cards, turns); if (!r.ok || !r.win) return r
    const prev = f.cpuz?.[sid]
    if (MEDAL_RANK[r.medal] > (MEDAL_RANK[prev] || 0)) giveReward(f, cpReward(st, r.medal), '🃏', `Card Puzzle ${MAP_BY_ID[st.map].name} ด่าน ${st.n} เหรียญ${r.medal === 'gold' ? 'ทอง' : r.medal === 'silver' ? 'เงิน' : 'ทองแดง'}`, { cpuz: { ...(f.cpuz || {}), [sid]: r.medal } })
    return { ...r, newBest: MEDAL_RANK[r.medal] > (MEDAL_RANK[prev] || 0) }
  }
  /* card puzzle, turn by turn (owner 8 Dec 2026): 3 tries a Bangkok day; the fight lives in farm.cpFight until it ends */
  const cpCardsOf = (f, keys, st) => (keys || []).slice(0, CP_HAND).map((k) => { const [t, id] = k.split(':'); return t === 'g' ? (f.glowCards?.[id] ? { ...cpCard(id, 10, true, st.map), id: k } : null) : f.cards?.[id] ? { ...cpCard(id, f.cards[id], false, st.map), id: k } : null })
  const cpStart = (sid, hand) => {
    const f = F(), st = CP_BY_ID[sid], today = todayBkk(), n = f.cpTries?.day === today ? f.cpTries.n : 0
    if (!st || f.cpFight || f.act?.runs?.cp || n >= CP_TRIES) return null
    const keys = [...new Set(hand || [])].slice(0, CP_HAND); if (cpCardsOf(f, keys, st).some((c) => !c)) return null
    const fight = { sid, hand: keys, turns: [] }
    saveFarm({ ...f, cpFight: fight, cpTries: { day: today, n: n + 1 } }); sfx('click'); return fight
  }
  const cpTurn = (ids) => {
    const f = F(), fight = f.cpFight, st = fight && CP_BY_ID[fight.sid]; if (!st) return null
    const cards = cpCardsOf(f, fight.hand, st); if (cards.some((c) => !c)) return null
    const turns = [...fight.turns, [...new Set(ids || [])]], r = cpPlay(st, cards, turns)
    if (!r.ok) return { bad: r.bad }
    const done = r.win || r.lost || turns.length >= CP_TURNS
    if (!done) { saveFarm({ ...f, cpFight: { ...fight, turns } }); return { ...r, done: false } }
    const prev = f.cpuz?.[fight.sid], better = r.win && MEDAL_RANK[r.medal] > (MEDAL_RANK[prev] || 0)
    let tickets = f.tickets, added = 0
    if (better) { const t = claimTickets(f.tickets, CP_TK[r.medal] - (prev ? CP_TK[prev] : 0), weekKey(), `cp:${fight.sid}:${r.medal}`, false, { g: `cp:${fight.sid}`, u: CP_TK[r.medal] }); tickets = t.tickets; added = t.added }
    saveFarm({ ...f, cpFight: null, tickets, ...(better ? { cpuz: { ...(f.cpuz || {}), [fight.sid]: r.medal } } : {}) }); sfx(r.win ? 'levelup' : 'hit')
    return { ...r, done: true, added, newBest: better }
  }
  /* ---- Crystal Duel collection & COIN (duel/collection.js, loaded on first use) ---- */
  const DU = (f) => ({ coin: 0, dust: 0, cards: {}, decks: [], presets: {}, npc: {}, vis: {}, stats: { w: 0, l: 0, d: 0 }, ...(f.duel || {}) })
  const duelLog = (d, e) => [...(d.log || []), { at: now(), ...e }].slice(-20)
  const seedNow = () => (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0
  /** first visit: one of the starter decks is free */
  const duelStarter = async (presetId) => {
    const C = await import('./duel/collection.js'), f = F(), d = DU(f)
    if (d.starter || !C.STARTERS.includes(presetId)) return null
    const add = C.addCards(d.cards, C.presetCards(presetId)), P = C.PRESET[presetId]
    const deck = { id: `my_${presetId}`, name: C.PRESET_INFO[presetId].name, list: [...P.list], leader: P.leader }
    saveFarm({ ...f, duel: { ...d, starter: presetId, cards: add.cards, dust: d.dust + add.dust, presets: { ...d.presets, [presetId]: true }, decks: [deck], active: deck.id, log: duelLog(d, { k: 'starter', id: presetId }) } }); sfx('levelup')
    return deck
  }
  /** start a match vs a town duelist ({town: id}) or today's visitor ({visitor: id}); returns the match setup */
  const duelBegin = async (foe) => {
    const C = await import('./duel/collection.js'), N = await import('./duel/npcs.js'), f = F(), d = DU(f)
    if (foe.tutorial) { // a lesson: lent preset decks, nothing is owned or paid
      const t = C.TUTORIAL_BY_ID[foe.tutorial]; if (!t) return null
      const P = C.PRESET[t.deck], live = { id: `m${now()}`, kind: 'tutorial', key: `tut:${t.id}`, lesson: t.id, deck: t.foe, level: 1, seed: seedNow(), my: { list: [...P.list], leader: P.leader }, myKey: 'tutorial' }
      saveFarm({ ...f, duel: { ...d, live } }); return live
    }
    const deck = d.decks.find((x) => x.id === d.active); if (!deck || C.deckProblem(deck, d.cards)) return null
    let opp, extra = {}
    if (foe.league) {
      const G = await import('./duel/league.js'), r = G.rollLeague(d.league, weekKey()), today = todayBkk()
      if (G.leagueLeft(r.L, today) <= 0) return null
      const o = G.leagueOpponent(r.L.week, today, r.L.rank, G.LEAGUE_DAY - G.leagueLeft(r.L, today))
      opp = { kind: 'league', key: 'league', deck: o.deck, level: o.level, name: o.name, sprite: o.sprite, rank: r.L.rank }
      extra = { league: r.L, ...(r.settled ? { leaguePending: [...(d.leaguePending || []), r.settled] } : {}) }
    } else if (foe.town) { const t = N.DUELIST_BY_ID[foe.town]; if (!t) return null; opp = { kind: 'town', key: t.id, deck: t.deck, level: t.level } }
    else { const v = C.visitorsOf(todayBkk()).find((x) => x.id === foe.visitor); if (!v || d.vis[v.id]) return null; opp = { kind: 'visitor', key: v.id, deck: v.deck, level: v.level, sig: v.sig } }
    const pre = Object.keys(C.PRESET).find((k) => C.PRESET[k].leader === deck.leader && [...C.PRESET[k].list].sort().join() === [...deck.list].sort().join())
    const live = { id: `m${now()}`, ...opp, seed: seedNow(), my: { list: deck.list, leader: deck.leader }, myKey: pre ? `preset:${pre}` : 'custom' }
    saveFarm({ ...f, duel: { ...d, ...extra, live } }); return live
  }
  /** a finished match: COIN, card drops, records. result: 'win' | 'loss' | 'draw' */
  /** report = { played: [card ids], rounds, score: [mine, theirs] } from the match screen, for the play statistics */
  const duelFinish = async (id, result, report = {}) => {
    const C = await import('./duel/collection.js'), ST = await import('./duel/stats.js'), f = F(), d = DU(f), live = d.live
    if (!live || live.id !== id || !['win', 'loss', 'draw'].includes(result)) return null
    if (live.kind === 'tutorial') { // finishing a lesson marks it done; no COIN, drops, records or stats
      saveFarm({ ...f, duel: { ...d, live: null, tutDone: { ...(d.tutDone || {}), [live.lesson]: result === 'win' ? 'win' : (d.tutDone?.[live.lesson] || 'done') } } }); sfx('coin')
      return { none: true, tutorial: live.lesson, result }
    }
    const today = todayBkk(), day = d.day?.d === today ? d.day : { d: today, n: 0, won: false }
    const coin = C.coinFor(result, live.level, day.n, day.won)
    const rec = d.npc[live.key] || { w: 0, l: 0, d: 0 }, first = result === 'win' && !rec.w && live.kind === 'town'
    const rnd = C.rngOf(live.seed ^ 0x5eed), drops = []
    if (result === 'win') {
      const x = C.dropFor(live.deck, live.level, first, d.cards, rnd); if (x) drops.push(x)
      if (live.sig && rnd() < (C.SIG_CHANCE[live.level] ?? 0)) drops.push(live.sig)
    }
    let lg = {}
    if (live.kind === 'league') {
      const G = await import('./duel/league.js'), r = G.rollLeague(d.league, weekKey())
      lg = { league: G.addResult(r.L, result, today, live.id), ...(r.settled ? { leaguePending: [...(d.leaguePending || []), r.settled] } : {}) }
    }
    const add = C.addCards(d.cards, drops), k = result === 'win' ? 'w' : result === 'loss' ? 'l' : 'd'
    const next = { ...d, live: null, coin: d.coin + coin, cards: add.cards, dust: d.dust + add.dust,
      day: { d: today, n: day.n + 1, won: day.won || result === 'win' },
      npc: { ...d.npc, [live.key]: { ...rec, [k]: rec[k] + 1 } }, stats: { ...d.stats, [k]: (d.stats[k] || 0) + 1 },
      vis: live.kind === 'visitor' && result === 'win' ? { ...d.vis, [live.key]: 'won' } : d.vis,
      ...lg,
      play: ST.addStat(d.play, { result, myKey: live.myKey, oppDeck: live.deck, level: live.level, kind: live.kind, played: (report.played || []).filter((x) => C.CARD[x]).slice(0, 40), rounds: +report.rounds || 0, score: report.score }),
      log: duelLog(d, { k: 'match', foe: live.key, result, coin, drops }) }
    saveFarm({ ...f, duel: next }); sfx(result === 'win' ? 'levelup' : 'coin')
    return { coin, got: add.got, dust: add.dust, first, league: lg.league ? { pts: lg.league.pts, rank: lg.league.rank } : null }
  }
  /** collect finished league weeks: COIN, packs (from the all-cards line) and the Legend title */
  const duelLeagueClaim = async () => {
    const C = await import('./duel/collection.js'), G = await import('./duel/league.js'), f = F(), d = DU(f)
    const r = G.rollLeague(d.league, weekKey()), pend = [...(d.leaguePending || []), ...(r.settled ? [r.settled] : [])]
    if (!pend.length) return null
    let coin = 0, cards = d.cards, dust = 0, titles = { ...(d.titles || {}) }; const got = []
    for (const s of pend) {
      coin += s.coin
      for (let k = 0; k < s.packs; k++) { const a = C.addCards(cards, C.openPack('all', seedNow() + k)); cards = a.cards; dust += a.dust; got.push(...a.got) }
      if (s.title) titles[s.title] = s.week
    }
    saveFarm({ ...f, duel: { ...d, league: r.L, leaguePending: [], coin: d.coin + coin, cards, dust: d.dust + dust, titles, log: duelLog(d, { k: 'league', weeks: pend.map((s) => s.week), coin }) } }); sfx('levelup')
    return { weeks: pend, coin, got, dust }
  }
  const duelDecline = (visId) => { const f = F(), d = DU(f); if (d.vis[visId]) return false; saveFarm({ ...f, duel: { ...d, vis: { ...d.vis, [visId]: 'no' } } }); return true }
  const duelBuyPack = async (lineId) => {
    const C = await import('./duel/collection.js'), f = F(), d = DU(f)
    if (!C.LINE_BY_ID[lineId] || d.coin < C.PACK_PRICE) return null
    const ids = C.openPack(lineId, seedNow()), add = C.addCards(d.cards, ids)
    saveFarm({ ...f, duel: { ...d, coin: d.coin - C.PACK_PRICE, cards: add.cards, dust: d.dust + add.dust, packs: (d.packs || 0) + 1, log: duelLog(d, { k: 'pack', line: lineId, ids }) } }); sfx('coin')
    return { ids, got: add.got, dust: add.dust }
  }
  const duelBuyPreset = async (presetId) => {
    const C = await import('./duel/collection.js'), f = F(), d = DU(f)
    if (!C.PRESET[presetId] || d.presets[presetId] || d.coin < C.PRESET_PRICE) return null
    const add = C.addCards(d.cards, C.presetCards(presetId)), P = C.PRESET[presetId], did = `my_${presetId}`
    const decks = d.decks.some((x) => x.id === did) ? d.decks : [...d.decks, { id: did, name: C.PRESET_INFO[presetId].name, list: [...P.list], leader: P.leader }]
    saveFarm({ ...f, duel: { ...d, coin: d.coin - C.PRESET_PRICE, cards: add.cards, dust: d.dust + add.dust, presets: { ...d.presets, [presetId]: true }, decks, log: duelLog(d, { k: 'preset', id: presetId }) } }); sfx('coin')
    return { got: add.got, dust: add.dust }
  }
  const duelCraft = async (cardId) => {
    const C = await import('./duel/collection.js'), f = F(), d = DU(f), c = C.CARD[cardId]
    if (!c || (d.cards[cardId] || 0) >= C.KEEP || d.dust < C.CRAFT[c.rarity]) return null
    saveFarm({ ...f, duel: { ...d, dust: d.dust - C.CRAFT[c.rarity], cards: { ...d.cards, [cardId]: (d.cards[cardId] || 0) + 1 }, log: duelLog(d, { k: 'craft', id: cardId }) } }); sfx('coin')
    return true
  }
  /** save (or add) a deck; it must be legal with the cards you own. Up to 8 decks. */
  const duelSaveDeck = async (deck) => {
    const C = await import('./duel/collection.js'), f = F(), d = DU(f)
    const bad = C.deckProblem(deck, d.cards); if (bad) return { bad }
    const id = deck.id || `my_${now()}`, clean = { id, name: String(deck.name || 'เด็คของฉัน').slice(0, 24), list: [...deck.list], leader: deck.leader }
    const has = d.decks.some((x) => x.id === id); if (!has && d.decks.length >= 8) return { bad: 'เก็บเด็คได้ไม่เกิน 8 ชุด' }
    saveFarm({ ...f, duel: { ...d, decks: has ? d.decks.map((x) => (x.id === id ? clean : x)) : [...d.decks, clean], active: id } })
    return { id }
  }
  const duelSetActive = (id) => { const f = F(), d = DU(f); if (!d.decks.some((x) => x.id === id)) return false; saveFarm({ ...f, duel: { ...d, active: id } }); return true }
  const duelDeleteDeck = (id) => { const f = F(), d = DU(f); if (d.decks.length <= 1 || !d.decks.some((x) => x.id === id)) return false; const decks = d.decks.filter((x) => x.id !== id); saveFarm({ ...f, duel: { ...d, decks, active: d.active === id ? decks[0].id : d.active } }); return true }
  const cpGiveUp = () => { const f = F(); if (!f.cpFight) return false; saveFarm({ ...f, cpFight: null }); return true }
  /** workshop order: hand in a plan once a week */
  const workshopSubmit = (acts) => {
    const f = F(), o = wsOrder(weekKey()); if (f.ws?.id === o.id) return null
    const r = wsRun(o, acts); if (r.bad || !r.medal) return r
    giveReward(f, WS_REWARD[r.medal], '🔨', `ใบสั่งงานโรงช่าง: ${o.name}`, { ws: { id: o.id, medal: r.medal } }); return r
  }
  /** camp expedition: once a week, 3 picks [member, pace] */
  const campExpedition = (picks) => {
    const f = F(), t = ceTrip(weekKey()); if (f.cexp?.id === t.id) return null
    if (!Array.isArray(picks) || picks.length !== 3 || new Set(picks.map((p) => p[0])).size !== 3) return null
    const r = ceRun(t, picks)
    if (r.medal) giveReward(f, { ...CE_REWARD[r.medal], mat: ceMat(weekKey()) }, '🏕️', 'คณะสำรวจแคมป์กลับมาแล้ว', { cexp: { id: t.id, medal: r.medal, prog: r.prog } })
    else { saveFarm({ ...f, cexp: { id: t.id, medal: null, prog: r.prog } }); sfx('hit') }
    return r
  }
  /** Kingdom Defense: retry freely; the first win of the week pays */
  const kingdomDefend = (place, walls) => {
    const f = F(), sg = kdSiege(weekKey(), openMapsNow())
    const shadows = Object.keys(place || {}).filter((k) => KD_MEMBER[k] == null)
    if (shadows.some((id) => !(f.shadowWorn || []).includes(id))) return null
    const r = kdRun(sg, place, walls); if (r.bad || !r.win) return r
    const rec = f.kdef?.id === sg.id ? f.kdef : null
    if (!rec) giveReward(f, KD_REWARD[r.medal], '🏰', `ป้องกันอาณาจักรสำเร็จ (เมืองเหลือ ${r.town}/${KD_TOWN})`, { kdef: { id: sg.id, medal: r.medal, best: r.medal } })
    else if (MEDAL_RANK[r.medal] > MEDAL_RANK[rec.best]) saveFarm({ ...f, kdef: { ...rec, best: r.medal } })
    return { ...r, paid: !rec }
  }
  /** save the current free-to-switch choices into build slot i (named) */
  const saveBuild = (i, name) => {
    const f = F(), n = buildSlots(rpg.town?.town); if (i < 0 || i >= n) return false
    const builds = [...(f.builds || [])]; builds[i] = { name: (name || `ชุดที่ ${i + 1}`).slice(0, 20), at: new Date().toISOString(), b: buildOf(f) }
    saveFarm({ ...f, builds }); sfx('click'); return true
  }
  const loadBuild = (i) => {
    const f = F(), b = f.builds?.[i]; if (!b || i >= buildSlots(rpg.town?.town)) return false
    saveFarm(applyBuild(f, b.b, { shadowSlots: rpg.shadowSlots, relicSlots: rpg.relicSlots })); sfx('levelup'); return true
  }
  /* ---- mission board + garden + tickets (missions.js) ---- */
  const ownedPetsNow = () => ['pet_fox', ...Object.keys(fresh().owned || {}).filter((k) => k.startsWith('pet_'))]
  const busyWho = (f) => new Set([...Object.values(f.missions || {}), ...Object.values(f.act?.runs?.board?.missions || {})].map((m) => m.who).filter(Boolean))
  /** send a mission: kind forage (who = pet), caravan (who = owned shadow), garden (no one) */
  const startMission = (kind, plan, who = null) => {
    const K = MS_KINDS[kind], f = F(); if (!K || !K.plans[plan]) return null
    const all = Object.values(f.missions || {}), inPool = all.filter((m) => MS_KINDS[m.kind].pool === K.pool).length + (K.pool === 'board' ? Object.values(f.act?.runs?.board?.missions || {}).filter((m) => !m.training).length : 0)
    if (inPool >= (K.pool === 'garden' ? GARDEN_PLOTS : BOARD_SLOTS)) return null
    let fit = false
    if (kind === 'forage') { if (!ownedPetsNow().includes(who) || busyWho(f).has(who)) return null; fit = MS_PET_TALENT[who] === terrainOf(kind, plan, todayBkk()) }
    else if (kind === 'caravan') { if (!(f.shadows || {})[who] || SHADOW_BY_ID[who]?.deg || busyWho(f).has(who) || (f.shadowWorn || []).includes(who)) return null; fit = caravanFit(plan, SHADOW_BY_ID[who].key) } // caravans take bench shadows only: fielded ones are fighting
    let cargo = null, bag = f.bag
    if (kind === 'trade') { // who = { k, n }: the goods leave the bag now; the price is fixed at the start (merchant level included)
      const k = who?.k, n = Math.floor(who?.n || 0)
      if (!k || !k.startsWith('t:') || n < 1 || n > TRADE_MAX || (f.bag?.[k] || 0) < n || !itemPrice(k)) return null
      cargo = { k, n, price: itemPrice(k) * (1 + sellPct(merchantLv(f.merchant?.xp)) / 100) }
      bag = { ...f.bag, [k]: f.bag[k] - n }; if (!bag[k]) delete bag[k]
    }
    if (kind !== 'forage' && kind !== 'caravan') who = null
    const startAt = Date.now(), id = `${kind}_${startAt}`
    const ms = { id, kind, plan, who, startAt, fit, days: startDays(kind, plan, id, fit), answers: {}, ...(cargo ? { cargo } : {}) }
    saveFarm({ ...f, bag, missions: { ...(f.missions || {}), [id]: ms } }); sfx('click'); return ms
  }
  const answerEvent = (id, k, ans) => {
    const f = F(), ms = f.missions?.[id]; if (!ms || ms.answers?.[k] || !openEvents(ms).includes(k) || !['a', 'b'].includes(ans)) return false
    saveFarm({ ...f, missions: { ...f.missions, [id]: { ...ms, answers: { ...(ms.answers || {}), [k]: ans } } } }); sfx('click'); return true
  }
  /** bring a mission home: materials into the bag, tickets within this week's cap */
  const claimMission = (id) => {
    const f = F(), ms = f.missions?.[id]; if (!ms || !msBack(ms)) return null
    const r = msResult(ms), bag = { ...f.bag }
    for (const [k, v] of Object.entries(r.items)) bag[k] = (bag[k] || 0) + v
    const t = claimTickets(f.tickets, r.tickets, weekKey(), `mission:${id}:${ms.startAt || ms.at || ''}`, false, { b: { ...r.items }, ...(r.fiat ? { c: { fiat: r.fiat } } : {}) })
    const missions = { ...f.missions }; delete missions[id]
    const log = [...(f.msLog || []), { kind: ms.kind, plan: ms.plan, at: Date.now(), failed: r.failed, items: r.items, tickets: t.added, fiat: r.fiat || 0, rid: `mission:${id}` }].slice(-20)
    const next = { ...f, bag, tickets: t.tickets, missions, msLog: log }
    if (r.fiat) { next.merchant = mxp(f, r.fiat); pay(r.fiat, 0, { icon: '🛒', text: `คาราวานค้าขายขาย${itemName(ms.cargo.k)} ${ms.cargo.n} ชิ้น` }, { farm: next }) }
    else saveFarm(next)
    sfx(r.failed ? 'hit' : 'coin')
    return { ...r, added: t.added, over: t.over }
  }
  /* ---- merchant skill (merchant.js), fishing (fishing.js) ---- */
  const mxp = (f, fiat) => ({ ...(f.merchant || {}), xp: (f.merchant?.xp || 0) + Math.max(0, Math.round(fiat)) })
  /** Lv10 shop: once a Bangkok day sell up to SHOP_MAX of one trophy at +15% on top of the usual price */
  const shopSell = (k) => {
    const f = F(), lv = merchantLv(f.merchant?.xp), today = todayBkk()
    if (!hasShop(lv) || f.merchant?.shopDay === today || !k?.startsWith('t:') || !(f.bag?.[k] > 0)) return 0
    const n = Math.min(SHOP_MAX, f.bag[k]), cf = cardFx(f)
    const base = Math.round(itemPrice(k) * n * (1 + (cf.trophy || 0) / 100) * (1 + sellPct(lv) / 100))
    const cap = MV.capPayout(Math.round(base * (1 + SHOP_PCT / 100)), base, mPrem(f)), got = cap.pay // owner decision 14 Dec 2026: the +15% shares the 100 FIAT/week premium budget
    const bag = { ...f.bag, [k]: f.bag[k] - n }; if (!bag[k]) delete bag[k]
    pay(got, 0, { icon: '🏬', text: `ร้านของคุณขาย${itemName(k)} ${n} ชิ้น` }, { farm: { ...f, bag, merchant: { ...mxp(f, got), shopDay: today, prem: { week: weekKey(), paid: mPrem(f) + cap.premium } } } }); sfx('coin'); return got
  }
  const fishDay = (f) => { const today = todayBkk(), fi = f.fishing || {}; return fi.day === today ? fi : { ...fi, day: today, n: 0, cooked: 0 } }
  /** one cast; pos = where the swinging marker was when tapped (0–1) */
  const fishCast = (pos) => {
    const f = F(), fi = fishDay(f); if (fi.n >= FISH_CASTS) return null
    const c = fishCastOf(fi.day, fi.n), j = fishJudge(c, Math.max(0, Math.min(1, +pos || 0)))
    const log = [...(fi.log || []), { day: fi.day, fish: c.fish, grade: j.grade, pts: j.pts }].slice(-15)
    saveFarm({ ...f, fishing: { ...fi, n: fi.n + 1, pts: (fi.pts || 0) + j.pts, catches: (fi.catches || 0) + (j.pts ? 1 : 0), log } }); sfx(j.pts ? 'coin' : 'hit')
    return { ...c, ...j }
  }
  /** cook fish into camp supplies (fisher Lv3/5: FIAT 5/10% cheaper) */
  const cookFish = () => {
    const f = F(), fi = fishDay(f), cost = withNpc(COOK_FIAT, 'fisher', rpg.town)
    const cap = CAMP_SUP_DAYS * (rpg.energy?.stamina || 0), sup = f.camp?.sup || 0
    if (fi.cooked >= COOK_DAY || (fi.pts || 0) < COOK_PTS || fiat < cost || sup + COOK_SUP > cap) return null
    pay(-cost, 0, { icon: '🍲', text: `ทำเสบียงแคมป์จากปลา (+${COOK_SUP})` }, { farm: { ...f, fishing: { ...fi, pts: fi.pts - COOK_PTS, cooked: fi.cooked + 1 }, camp: { ...(f.camp || {}), sup: sup + COOK_SUP } } }); sfx('coin'); return COOK_SUP
  }
  /* ---- herb garden 50 + fish book 50 (herbFish.js, Work 9 Dec 2026) ---- */
  const HB = (f) => ({ plots: {}, inv: {}, found: {}, ...(f.herb || {}) })
  const oldGarden = (f) => Object.values(f.missions || {}).filter((m) => m.kind === 'garden') // planted before the change: they finish under the old rules
  const plotKeys = (f) => { const free = HF.HERB_PLOTS - oldGarden(f).length; return Array.from({ length: Math.max(0, free) }, (_, i) => `p${i}`) }
  /** buy a planting (seed / cutting / rhizome / seedling) and put it in an empty plot, one ledger entry */
  const herbBuy = (pk, id) => {
    const f = F(), hb = HB(f), H = HF.HERB[id]
    if (!H || !plotKeys(f).includes(pk) || hb.plots[pk] || !HF.tierOpen(hb, H.rarity) || fiat < H.buy) return null
    const now = Date.now(), fd = hb.found[id] || { at: null, planted: 0, harvested: 0, best: 0 }
    const herb = { ...hb, plots: { ...hb.plots, [pk]: { herb: id, at: now, cares: [] } }, found: { ...hb.found, [id]: { ...fd, planted: fd.planted + 1 } } }
    pay(-H.buy, 0, { icon: '🌱', text: `ซื้อ${H.mat}${H.name}ลงแปลง` }, { farm: { ...f, herb } }); sfx('click'); return herb.plots[pk]
  }
  /** answer today's care card of a plot (one try a plot a day); a right answer counts as a care */
  const herbCare = (pk, ans) => {
    const f = F(), hb = HB(f), pl = hb.plots[pk]; if (!pl) return null
    const now = Date.now(), st = HF.plotState(pl, now); if (st.care?.state !== 'open') return null
    const day = HF.bkkDay(now), card = HF.careCard(pk, pl, day), ok = ans === card.answer
    saveFarm({ ...f, herb: { ...hb, plots: { ...hb.plots, [pk]: { ...pl, tried: day, cares: ok ? [...(pl.cares || []), day] : pl.cares || [] } } } }); sfx(ok ? 'coin' : 'hit')
    return { ok, why: card.why, answer: card.options[card.answer] }
  }
  const herbHarvest = (pk) => {
    const f = F(), hb = HB(f), pl = hb.plots[pk]; if (!pl) return null
    const st = HF.plotState(pl, Date.now()); if (!st.ready) return null
    const id = pl.herb, fd = hb.found[id] || { planted: 1, harvested: 0, best: 0 }
    const herb = { ...hb, plots: { ...hb.plots, [pk]: null }, inv: { ...hb.inv, [id]: (hb.inv[id] || 0) + st.yield }, found: { ...hb.found, [id]: { ...fd, at: fd.at || todayBkk(), harvested: (fd.harvested || 0) + 1, best: Math.max(fd.best || 0, st.yield) } } }
    saveFarm({ ...f, herb }); sfx('coin'); return { id, n: st.yield, first: !fd.at }
  }
  const skill01 = (q) => Math.round(Math.max(0, Math.min(1, +q || 0)) * 100) / 100 // how well a hands-on game went; 0 = skipped
  /* ---- Garden V3 (activities/garden.js): care actions instead of the quiz; plots 4–6 are a nursery (no harvest goods) ---- */
  const gvNeighbours = (hb, i) => [hb.plots?.[`p${i - 1}`]?.herb, hb.plots?.[`p${i + 1}`]?.herb]
  const gvPlot = (hb, i, now) => { const pl = hb.plots?.[`p${i}`]; return pl?.v === 3 ? GV.advance(pl, now, gvNeighbours(hb, i)) : pl }
  const gardenV3Plant = (i, id, free = false) => { // free: a rare seed from the sled game pays for the planting
    const f0 = F(), sd = free ? BN.useItem(f0, 'seed') : null, f = sd ? sd.f : f0, hb = HB(f), H = HF.HERB[id], prog = actProg(ACT(f), 'garden'), pk = `p${i}`
    if (!H || i < 0 || i >= GV.plotCount(prog.tracks) || hb.plots[pk] || !HF.tierOpen(hb, H.rarity) || (!sd && fiat < H.buy)) return null
    if (i < GV.PROD_PLOTS && !plotKeys(f).includes(pk)) return null // a slot still held by an old garden mission
    const now = Date.now(), fd = hb.found[id] || { at: null, planted: 0, harvested: 0, best: 0 }
    const pl = GV.plant(id, now, i, prog.tracks, prog.masteryByContent?.[id] || 0)
    const herb = { ...hb, plots: { ...hb.plots, [pk]: pl }, found: { ...hb.found, [id]: { ...fd, planted: fd.planted + 1 } } }
    if (sd) { saveFarm({ ...f, herb }); sfx('click'); return pl }
    pay(-H.buy, 0, { icon: '🌱', text: `ซื้อ${H.mat}${H.name}ลงแปลง${GV.isNursery(i) ? 'อนุบาล' : ''}` }, { farm: { ...f, herb } }); sfx('click'); return pl
  }
  const gardenV3Care = (i, act) => {
    const f = F(), hb = HB(f), now = Date.now(), pl = gvPlot(hb, i, now); if (pl?.v !== 3) return null
    const r = GV.care(pl, act, now); if (!r.ok) return r
    saveFarm({ ...f, herb: { ...hb, plots: { ...hb.plots, [`p${i}`]: r.plot } } }); sfx('click'); return r
  }
  /** the garden game (lib/play/pot.js), once a Bangkok day: a good round lifts the final quality of everything growing (garden.js HAND_MAX) */
  const gardenV3Harvest = (i) => {
    const f = F(), hb = HB(f), now = Date.now(), pl = gvPlot(hb, i, now); if (pl?.v !== 3) return null
    const r = GV.harvest(pl, now); if (!r.ok) return r
    const id = pl.herb, fd = hb.found[id] || { planted: 1, harvested: 0, best: 0 }
    // V2: a nursery (practice) plot gives no herbs, no EXP or tokens and no book entry
    if (pl.nursery) { saveFarm({ ...f, herb: { ...hb, plots: { ...hb.plots, [`p${i}`]: null } } }); sfx('click'); return { ...r, id, i, nursery: true, xp: 0, tk: 0 } }
    const perfectNew = r.quality.score >= 90 && !fd.perfectAt
    const herb = { ...hb, plots: { ...hb.plots, [`p${i}`]: null }, inv: r.yield ? { ...hb.inv, [id]: (hb.inv[id] || 0) + r.yield } : hb.inv,
      found: { ...hb.found, [id]: { ...fd, at: fd.at || todayBkk(), harvested: (fd.harvested || 0) + 1, best: Math.max(fd.best || 0, r.yield), bestQ: Math.max(fd.bestQ || 0, r.quality.score), ...(perfectNew ? { perfectAt: todayBkk() } : {}) } } }
    const g = actGrant(ACT(f), 'garden', `garden:${pl.at}:${i}`, 1, weekKey())
    const pr = g.act.progress.garden
    const act = { ...g.act, progress: { ...g.act.progress, garden: { ...pr, masteryByContent: { ...(pr.masteryByContent || {}), [id]: (pr.masteryByContent?.[id] || 0) + 1 }, best: { ...(pr.best || {}), [id]: Math.max(pr.best?.[id] || 0, r.quality.score) } } } }
    saveFarm({ ...f, herb, act }); sfx('coin')
    return { ...r, id, i, first: !fd.at, perfectNew, nursery: false, xp: g.xp, tk: g.tk, over: g.over, levelUp: g.levelUp }
  }
  /** sell herbs to the garden buyer (weekly quota in FIAT; what does not fit stays in the bag) */
  const herbSell = (id, n) => {
    const f = F(), hb = HB(f), H = HF.HERB[id], wk = weekKey(); if (!H) return null
    const left = HF.quotaLeft(hb.sold, wk, HF.HERB_SELL_WEEK), k = Math.min(Math.floor(n), hb.inv[id] || 0, Math.floor(left / H.sell))
    if (k < 1) return null
    const got = k * H.sell, inv = { ...hb.inv, [id]: hb.inv[id] - k }; if (!inv[id]) delete inv[id]
    const herb = { ...hb, inv, sold: { wk, fiat: (hb.sold?.wk === wk ? hb.sold.fiat : 0) + got } }
    pay(got, 0, { icon: '🌿', text: `ขาย${H.name} ${k} ชิ้น` }, { farm: { ...f, herb, merchant: mxp(f, got) } }); sfx('coin'); return { k, got }
  }
  const herbEquip = (id) => { const f = F(), hb = HB(f); if (id && !HF.HERB[id]) return false; saveFarm({ ...f, herb: { ...hb, equip: id || null } }); sfx('click'); return true }
  // ---- the pond (5 waters, one fish per catch, aquarium and breeding) ----
  const PD = (f) => {
    const pd = { fish: {}, dex: {}, pity: {}, pts: 0, tank: [], zone: 'z0', ...(f.pond || {}) }
    if (!f.pond && (f.fishing?.pts || 0) > 0) pd.pts = f.fishing.pts // the old creel's points become supply credit
    return pd
  }
  const pondSave = (f, pd, extra = {}) => saveFarm({ ...f, pond: pd, ...(!f.pond && f.fishing?.pts ? { fishing: { ...f.fishing, pts: 0 } } : {}), ...extra })
  const pondZone = (zid) => { const f = F(), pd = PD(f); if (!HF.ZONE[zid] || !HF.zoneOpen(pd, zid)) return false; pondSave(f, { ...pd, zone: zid }); return true }
  /** one cast at the chosen water; pos = where the marker was when tapped (0–1) */
  const pondCast = (pos) => {
    const f = F(), pd = PD(f), day = todayBkk(), dd = pd.day?.d === day ? pd.day : { d: day, n: 0 }
    if (dd.n >= HF.POND_CASTS || !HF.zoneOpen(pd, pd.zone)) return null
    const c = HF.pondCast(pd, day, dd.n, pd.zone), grade = HF.judgeCast(c, Math.max(0, Math.min(1, +pos || 0))), caught = grade !== 'miss'
    const isNew = caught && !pd.dex[c.sp]
    const next = { ...pd, day: { d: day, n: dd.n + 1 }, pity: { ...pd.pity, [pd.zone]: HF.pityAfter(pd, pd.zone, c.sp, caught, isNew) } }
    let uid = null
    if (caught) {
      uid = `${day}-${dd.n}`
      next.fish = { ...pd.fish, [uid]: { sp: c.sp, grade, day, zone: pd.zone, src: 'wild' } }
      const dx = pd.dex[c.sp] || { at: day, n: 0, perfect: 0, good: 0 }
      next.dex = { ...pd.dex, [c.sp]: { ...dx, n: dx.n + 1, [grade]: (dx[grade] || 0) + 1 } }
    }
    pondSave(f, next); sfx(caught ? 'coin' : 'hit')
    return { ...c, grade, caught, isNew, uid }
  }
  /* ---- Activities V3: shared progression (activities/progress.js) ---- */
  const ACT = (f) => f.act || {}
  /** spend tokens on one rank of a track (no FIAT, no materials) */
  const actUpgradeTrack = (game, track) => { const f = F(), r = actUpgrade(ACT(f), game, track); if (!r.ok) return r; saveFarm({ ...f, act: r.act }); sfx('levelup'); return r }
  /* ---- Fishing V3 (activities/fish.js): cast → hook → reel; the fish and odds come from the old pondCast ---- */
  /** start a paid cast: uses one of today's 5 casts at once and freezes the fish, bait, mode and upgrades */
  const fishV3Start = (bait = 'standard', mode = 'hold', bait2 = false) => {
    const f = F(), pd = PD(f), day = todayBkk(), dd = pd.day?.d === day ? pd.day : { d: day, n: 0 }
    if (pd.v3 || dd.n >= HF.POND_CASTS || !HF.zoneOpen(pd, pd.zone) || !FV.BAIT[bait]) return null
    const lure = bait2 && !pd.pity?.[pd.zone]?.on ? BN.useItem(f, 'bait') : null, cast = HF.pondCast(pd, day, dd.n, pd.zone, !!lure), prog = actProg(ACT(f), 'fish')
    const enc = FV.encounter({ cast, day, n: dd.n, zid: pd.zone, bait, mode, tr: prog.tracks, masteryN: prog.masteryByContent?.[cast.sp] || 0 })
    pondSave(lure ? lure.f : f, { ...pd, day: { d: day, n: dd.n + 1 }, v3: { enc, hook: null, inputs: [], at: Date.now() } }); sfx('click')
    return enc
  }
  /** the bite starts the 6 s hook window once (wall clock, so a reload can't restart the window) */
  const fishV3Bite = () => { const f = F(), pd = PD(f), c = pd.v3; if (!c || c.hook || c.biteAt) return c?.biteAt || null; const at = Date.now(); pondSave(f, { ...pd, v3: { ...c, biteAt: at } }); return at }
  /** the hook tap (pos 0–1, or { assist: spot index }); a miss ends the cast */
  const fishV3Hook = (pos) => {
    const f = F(), pd = PD(f), c = pd.v3; if (!c || c.hook) return null
    if (c.biteAt && Date.now() - c.biteAt > FV.HOOK_MS + 1500) pos = null // the window had closed (allowing for save lag)
    const hook = pos && typeof pos === 'object' ? (pos.assist === FV.assistRight(c.enc) ? 'perfect' : 'miss') : FV.judgeHook(c.enc, pos == null ? null : Math.max(0, Math.min(1, +pos)))
    if (hook === 'miss') return fishV3End(f, pd, { ...c, hook }, 'hook')
    pondSave(f, { ...pd, v3: { ...c, hook } }); sfx('click'); return { hook }
  }
  /** reel checkpoint: the full list of tick inputs so far (only new ticks are taken); finishes on a terminal tick */
  const fishV3Reel = (inputs) => {
    const f = F(), pd = PD(f), c = pd.v3; if (!c || !c.hook || c.hook === 'miss') return null
    const all = [...c.inputs, ...(inputs || []).slice(c.inputs.length)].slice(0, FV.TICKS).map(FV.inputOf)
    const r = FV.reel(c.enc, c.hook, all), cut = r.end ? all.slice(0, r.ticks) : all
    if (r.end) return fishV3End(f, pd, { ...c, inputs: cut }, null)
    pondSave(f, { ...pd, v3: { ...c, inputs: cut } }); return { r }
  }
  /** give up the current cast (the cast stays used; a played reel still counts as a played loss) */
  const fishV3Quit = () => { const f = F(), pd = PD(f), c = pd.v3; if (!c) return null; return fishV3End(f, pd, c, 'quit') }
  const fishV3End = (f, pd, c, forced) => {
    const enc = c.enc, r = c.hook && c.hook !== 'miss' ? FV.reel(enc, c.hook, c.inputs) : null
    const out = forced === 'hook' ? { caught: false, why: 'hook' } : forced === 'quit' ? { caught: false, why: 'quit' } : FV.outcome(enc, c.hook, r)
    const day = enc.day, isNew = out.caught && !pd.dex[enc.sp], castId = `fish:${day}:${enc.n}`
    const next = { ...pd, v3: null, pity: { ...pd.pity, [enc.zid]: HF.pityAfter(pd, enc.zid, enc.sp, out.caught, isNew) } }
    let uid = null
    if (out.caught) {
      uid = `${day}-${enc.n}`
      next.fish = { ...pd.fish, [uid]: { sp: enc.sp, grade: out.grade, day, zone: enc.zid, src: 'wild', weightG: out.weightG, behavior: enc.behavior, mode: enc.mode } }
      const dx = pd.dex[enc.sp] || { at: day, n: 0, perfect: 0, good: 0 }
      next.dex = { ...pd.dex, [enc.sp]: { ...dx, n: dx.n + 1, [out.grade]: (dx[out.grade] || 0) + 1, maxG: Math.max(dx.maxG || 0, out.weightG) } }
    }
    // progress: success 1, a played hook/reel that failed 0.5, quitting before playing 0
    const played = c.hook && (c.hook !== 'miss' || forced === 'hook')
    const g = actGrant(ACT(f), 'fish', castId, out.caught ? 1 : played && forced !== 'quit' ? 0.5 : 0, weekKey())
    let act = g.act
    if (out.caught) { const pr = act.progress.fish; act = { ...act, progress: { ...act.progress, fish: { ...pr, masteryByContent: { ...(pr.masteryByContent || {}), [enc.sp]: (pr.masteryByContent?.[enc.sp] || 0) + 1 }, best: { ...(pr.best || {}), [enc.sp]: Math.max(pr.best?.[enc.sp] || 0, out.weightG) } } } } }
    const receipt = { castId, ...out, sp: out.caught ? enc.sp : null, rarity: out.caught ? enc.rarity : null, isNew, uid, hook: c.hook, ratio: r ? Math.round(r.ratio * 100) : 0, xp: g.xp, tk: g.tk, over: g.over, levelUp: g.levelUp, record: out.caught && out.weightG > (pd.dex[enc.sp]?.maxG || 0) }
    next.v3last = receipt
    pondSave({ ...f, act }, next); sfx(out.caught ? 'coin' : 'hit')
    return { done: true, receipt }
  }
  const takeFish = (pd, uids) => { const fish = { ...pd.fish }; for (const u of uids) delete fish[u]; return { ...pd, fish, tank: (pd.tank || []).filter((u) => !uids.includes(u)) } }
  const pondSell = (uids) => {
    const f = F(), pd = PD(f), wk = weekKey(), list = [...new Set(uids)].filter((u) => pd.fish[u])
    let left = HF.quotaLeft(pd.sold, wk, HF.FISH_SELL_WEEK), got = 0
    const sold = []
    for (const u of list) { const pr = HF.FISH_SELL[HF.FISH_SP[pd.fish[u].sp].rarity]; if (pr > left) continue; left -= pr; got += pr; sold.push(u) }
    if (!sold.length) return null
    const next = { ...takeFish(pd, sold), sold: { wk, fiat: (pd.sold?.wk === wk ? pd.sold.fiat : 0) + got } }
    pay(got, 0, { icon: '🐟', text: `ขายปลา ${sold.length} ตัว` }, { farm: { ...f, pond: next, merchant: mxp(f, got) } }); sfx('coin'); return { n: sold.length, got }
  }
  const pondRelease = (uids) => { const f = F(), pd = PD(f), list = uids.filter((u) => pd.fish[u]); if (!list.length) return 0; pondSave(f, takeFish(pd, list)); sfx('click'); return list.length }
  const pondTank = (uid, on) => {
    const f = F(), pd = PD(f); if (!pd.fish[uid]) return false
    const tank = (pd.tank || []).filter((u) => u !== uid && pd.fish[u])
    if (on) { if (tank.length >= HF.TANK) return false; tank.push(uid) }
    pondSave(f, { ...pd, tank }); sfx('click'); return true
  }
  // ---- aquarium (aqua.js): five tanks, decorations opened by collecting, feeding just for fun; nothing dies, nothing pays ----
  const aqWith = (pd, zid, patch) => { const T = AQ.tanksOf(pd), aq = Object.fromEntries(Object.values(T).map((t) => [t.id, { fish: t.fish, lv: t.lv, decor: t.decor }])); aq[zid] = { ...aq[zid], ...patch }; return { ...pd, aq, tank: Object.values(aq).flatMap((t) => t.fish) } }
  const aqMove = (uid, on) => {
    const f = F(), pd = PD(f), x = pd.fish[uid]; if (!x) return false
    const zid = AQ.zoneOf(x.sp), t = AQ.tanksOf(pd)[zid], list = t.fish.filter((u) => u !== uid)
    if (on && list.length >= t.cap) return false
    pondSave(f, aqWith(pd, zid, { fish: on ? [...list, uid] : list })); sfx(on ? 'splash' : 'click'); return true
  }
  const aqUp = (zid) => {
    const f = F(), pd = PD(f), t = AQ.tanksOf(pd)[zid]; if (!t || t.lv >= AQ.TANK_CAP.length - 1) return null
    const cost = AQ.TANK_COST[t.lv + 1]; if (fiat < cost) return null
    pay(-cost, 0, { icon: '🐠', text: `ขยายตู้ปลา ${t.name}` }, { farm: { ...f, pond: aqWith(pd, zid, { lv: t.lv + 1 }) } }); sfx('build'); return t.lv + 1
  }
  const aqDecor = (zid, list) => {
    const f = F(), pd = PD(f), open = new Set(AQ.decorOpen(pd)); if (!HF.ZONE[zid]) return false
    const decor = (list || []).filter((d) => open.has(d.k)).slice(0, AQ.DECOR_MAX).map((d) => ({ k: d.k, x: Math.round(Math.max(4, Math.min(96, +d.x || 50))) }))
    pondSave(f, aqWith(pd, zid, { decor })); return true
  }
  const aqFeed = () => { const f = F(), pd = PD(f), day = todayBkk(); if (pd.fedDay === day || !AQ.inTank(pd).size) return null; pondSave(BN.giveAll(f, { it: { oil: 1 } }), { ...pd, fedDay: day, feeds: (pd.feeds || 0) + 1 }); sfx('plop'); return (pd.feeds || 0) + 1 }
  /** a giant beaten in the arcade fight (arcade/angler.js): a trophy and a size record, never fish, FIAT or tickets */
  const pondGiant = (zid, r) => {
    const f = F(), pd = PD(f), q = skill01(r?.q); if (!AQ.GIANTS[zid] || !AQ.giantOpen(pd, zid) || !r?.landed) return null
    const kg = AQ.giantKg(zid, q), old = pd.giants?.[zid], best = !old || kg > old.kg, wk = weekKey(), gain = !old ? { it: { scale: 3 }, shards: 5 } : old.wk !== wk ? { it: { scale: 2 } } : null // the first win, then once a week
    pondSave(gain ? BN.giveAll(f, gain) : f, { ...pd, giants: { ...(pd.giants || {}), [zid]: { at: old?.at || todayBkk(), n: (old?.n || 0) + 1, kg: Math.max(old?.kg || 0, kg), grade: best ? r.grade : old.grade, wk } } }); sfx('levelup'); return { kg, first: !old, best, gain }
  }
  // ---- flower crossing (aqua.js): two parents, two days, one new flower for the greenhouse; flowers are never sold ----
  const herbCross = (a, b, at2 = false) => {
    const f = F(), hb = HB(f), now = Date.now(), K = at2 ? 'cross2' : 'cross'; if (at2 && !BN.benchOf(f).up.cross) return null; if (hb[K] || !AQ.parentLook(a) || !AQ.parentLook(b)) return null
    const inv = { ...hb.inv }; for (const k of [a, b]) if (HF.HERB[k]) { if (!((inv[k] || 0) > 0)) return null; inv[k] -= 1; if (!inv[k]) delete inv[k] } else if (!hb.flowers?.[k]) return null
    saveFarm({ ...f, herb: { ...hb, inv, [K]: { a, b, at: now + (at2 ? 1 : 0) } } }); sfx('click'); return true
  }
  const herbCrossTake = (at2 = false) => {
    const f = F(), hb = HB(f), K = at2 ? 'cross2' : 'cross', x = hb[K]; if (!AQ.crossReady(x, Date.now())) return null
    const k = AQ.crossOf(x.a, x.b, `cross:${x.at}`), old = hb.flowers?.[k], show = hb.show || []
    saveFarm({ ...f, herb: { ...hb, [K]: null, flowers: { ...(hb.flowers || {}), [k]: { at: old?.at || todayBkk(), n: (old?.n || 0) + 1 } }, show: !old && show.length < AQ.SHOW_MAX ? [...show, k] : show } }); sfx(old ? 'coin' : 'levelup'); return { k, first: !old }
  }
  const flowerShow = (k) => { const f = F(), hb = HB(f), s = hb.show || []; if (!hb.flowers?.[k]) return false; const show = s.includes(k) ? s.filter((x) => x !== k) : s.length < AQ.SHOW_MAX ? [...s, k] : s; saveFarm({ ...f, herb: { ...hb, show } }); sfx('click'); return true }
  /** cook camp supplies from fish points (and old credit): COOK_PTS points + COOK_FIAT FIAT → COOK_SUP supplies; extra points are lost */
  const pondCook = (uids = []) => {
    const f = F(), pd = PD(f), day = todayBkk(), ck = pd.cooked?.d === day ? pd.cooked.n : 0, cost = withNpc(HF.COOK_FIAT, 'fisher', rpg.town)
    const cap = CAMP_SUP_DAYS * (rpg.energy?.stamina || 0), sup = f.camp?.sup || 0
    if (ck >= HF.COOK_DAY || fiat < cost || sup + HF.COOK_SUP > cap) return null
    const list = [...new Set(uids)].filter((u) => pd.fish[u])
    let next
    if ((pd.pts || 0) >= HF.COOK_PTS) next = { ...pd, pts: pd.pts - HF.COOK_PTS }
    else {
      const pts = (pd.pts || 0) + list.reduce((t, u) => t + HF.fishPts(pd.fish[u]), 0)
      if (pts < HF.COOK_PTS) return null
      next = { ...takeFish(pd, list), pts: 0 }
    }
    next.cooked = { d: day, n: ck + 1 }
    pay(-cost, 0, { icon: '🍲', text: `ทำเสบียงแคมป์จากปลา (+${HF.COOK_SUP})` }, { farm: { ...f, pond: next, camp: { ...(f.camp || {}), sup: sup + HF.COOK_SUP }, ...(!f.pond && f.fishing?.pts ? { fishing: { ...f.fishing, pts: 0 } } : {}) } }); sfx('coin'); return HF.COOK_SUP
  }
  /** breeding: two fish of a breedable kind (caught or bred, their looks pass on, aqua.js); the parents come back after hatching, the young grows in the nursery */
  const pondBreed = (a, b) => {
    const f = F(), pd = PD(f), A = pd.fish[a], Bf = pd.fish[b], now = Date.now()
    if (!A || !Bf || a === b || A.sp !== Bf.sp || !HF.BREED[A.sp] || pd.pen || pd.nursery) return null
    const fee = HF.BREED[A.sp].fee; if (fiat < fee) return null
    const next = { ...takeFish(pd, [a, b]), pen: { sp: A.sp, at: now, parents: { [a]: A, [b]: Bf } }, nursery: { sp: A.sp, reserved: true } }
    pay(-fee, 0, { icon: '🐠', text: `ค่าดูแลคอกเพาะ${HF.FISH_SP[A.sp].name}` }, { farm: { ...f, pond: next } }); sfx('click'); return next.pen
  }
  /** move on the pen: hatched → parents back, young to the nursery; grown → the young joins the fish box */
  const pondNursery = () => {
    const f = F(), pd = PD(f), now = Date.now(); let next = pd, out = null
    const ps = HF.penState(pd.pen, now)
    if (ps?.hatched) { next = { ...next, fish: { ...next.fish, ...pd.pen.parents }, pen: null, nursery: { sp: pd.pen.sp, at: pd.pen.at, m: AQ.childOf(...Object.values(pd.pen.parents), `pen:${pd.pen.at}`) } }; out = 'hatched' }
    const ns = next.nursery?.at ? HF.penState({ sp: next.nursery.sp, at: next.nursery.at }, now) : null
    if (ns?.grown) {
      const uid = `b-${next.nursery.at}`, sp = next.nursery.sp, m = AQ.morphOf({ m: next.nursery.m }), wild = AQ.isWildLook(m), mk = AQ.morphKey(sp, m), om = next.morphs?.[mk]
      next = { ...next, fish: { ...next.fish, [uid]: { sp, grade: 'good', day: todayBkk(), zone: null, src: 'bred', ...(wild ? {} : { m }) } }, bred: { ...(next.bred || {}), [sp]: (next.bred?.[sp] || 0) + 1 }, nursery: null, ...(wild ? {} : { morphs: { ...(next.morphs || {}), [mk]: { at: om?.at || todayBkk(), n: (om?.n || 0) + 1 } } }) }; out = 'grown'
    }
    if (next !== pd) { pondSave(f, next); sfx('coin') }
    return out
  }
  /* ---- multi-day campaigns (campaigns.js): one move a Bangkok day, tickets at the end ---- */
  const campPeriod = (kind) => (CAMPAIGNS[kind].period === 'month' ? todayBkk().slice(0, 7) : weekKey())
  const campStart = (kind) => {
    const f = F(), per = campPeriod(kind), cur = f.camps?.[kind]
    if (!CAMPAIGNS[kind] || f.campLast?.[kind] === per) return null
    if (cur && !(kind === 'boss' && cur.period !== per) && !campDay(cur, todayBkk()).over) return null // finish (or claim) the running one first
    const camps = { ...(f.camps || {}) }
    if (cur && kind !== 'boss' && campDay(cur, todayBkk()).over) return null // claim the finished run first
    const run = newCamp(kind, per, todayBkk(), openMapsNow(), rpg.power, monPower)
    camps[kind] = run
    saveFarm({ ...f, camps, campLast: { ...(f.campLast || {}), [kind]: per } }); sfx('click'); return run
  }
  /** today's move; for the boss the pick is a tactic and the base damage is frozen from today's party power */
  const campMove = (kind, pick) => {
    const f = F(), run = f.camps?.[kind]; if (!run) return null
    const ds = campDay(run, todayBkk()); if (!ds.open) return null
    if (kind === 'boss') { if (!BOSS_TACTICS[pick]) return null; pick = { t: pick, b: bossBase(rpg.power, run.bossPower) } }
    const picks = Array.from({ length: ds.idx + 1 }, (_, i) => (i === ds.idx ? pick : run.picks?.[i] ?? null))
    const next = { ...run, picks }, extra = {}
    if (kind === 'boss') { // milestones pay as soon as they are reached
      const st = campBossState(next), paid = run.paid || []
      const fresh = st.reached.filter((m) => !paid.includes(m.at))
      if (fresh.length) {
        const t = claimTickets(f.tickets, fresh.reduce((a, m) => a + m.tickets, 0), weekKey(), `camp:boss:${run.period || run.id || ''}:${fresh.map((m) => m.at).join('-')}`); extra.tickets = t.tickets
        const mats = fresh.reduce((a, m) => a + (m.mats || 0), 0)
        if (mats) { const k = campCommon(run); extra.bag = { ...f.bag, [k]: (f.bag?.[k] || 0) + mats } }
        next.paid = [...paid, ...fresh.map((m) => m.at)]; next.gotTk = (run.gotTk || 0) + t.added
      }
    }
    saveFarm({ ...f, ...extra, camps: { ...f.camps, [kind]: next } }); sfx('click'); return next
  }
  /** close a finished run and pay it */
  const campClaim = (kind) => {
    const f = F(), run = f.camps?.[kind]; if (!run || !campDay(run, todayBkk()).over) return null
    const r = campReward(run), camps = { ...f.camps }; delete camps[kind]
    let tickets = f.tickets, added = 0, bag = { ...f.bag }
    if (r) {
      const t = claimTickets(f.tickets, r.tickets, weekKey(), `camp:${kind}:${run.period || run.id || ''}`); tickets = t.tickets; added = t.added
      const k = campCommon(run); bag[k] = (bag[k] || 0) + (r.mats || 0)
      for (const [i, v] of Object.entries(r.items || {})) bag[i] = (bag[i] || 0) + v
    }
    const champ = kind === 'tourney' && r?.medal === 'gold' ? (f.champ || 0) + 1 : f.champ
    const log = [...(f.campLog || []), { kind, period: run.period, at: Date.now(), medal: r?.medal || null, tickets: r ? added : run.gotTk || 0 }].slice(-30)
    saveFarm({ ...f, bag, tickets, camps, campLog: log, ...(champ != null ? { champ } : {}) }); sfx(r?.medal ? 'levelup' : 'coin')
    return { ...(r || {}), added, mat: campCommon(run) }
  }
  /* ---- An activity is a mode of its game (activities/modes.js, 28 Dec 2026): start a period, start a day, put its result in, claim. ----
   * act.settled = receipts of what was paid, by run id (and boss milestone): only ever added, so a copy from another device can not be paid twice. */
  const modeCtx = () => ({ today: todayBkk(), week: weekKey() })
  const modeRun = (f, id) => MD.runOf(f, id)
  /** the things of a reward, for its receipt */
  const goodsOf = (k, rw) => { const o = { ...(rw.items || {}) }; if (rw.mats) o[k] = (o[k] || 0) + rw.mats; return o }
  const modeSave = (f, id, r, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), [id]: r } } })
  const settled = (act, keys) => ({ ...act, settled: { ...(act.settled || {}), ...Object.fromEntries(keys.map((k) => [k, 1])) } })
  const monName = (id) => MON_BY_ID[id]?.name || id
  /** what today's run is; counts the try. A day may be started three times (a page that was closed), then only the team can go */
  const modeLaunch = (id, { door = null } = {}) => {
    const f = F(), m = MD.modeOf(f, id, modeCtx()); if (m.phase !== 'play' || m.tries >= MD.TRIES) return null
    if (door != null && (id !== 'trail' || !XV.mayOpen(m.st) || !XV.openDoors(m.r.run, m.st).includes(door))) return null
    const tr = actProg(ACT(f), id).tracks || {}, r = { ...m.r, tries: { ...(m.r.tries || {}), [m.d]: m.tries + 1 } }; modeSave(f, id, r); sfx('open')
    return { id, d: m.d, run: m.r.id, cfg: JSON.stringify(m.r.run), door, n: id === 'craft' ? m.st.l.length : null, seed: `${m.r.id}:${m.d}:${id === 'craft' ? m.st.l.length : ''}:${door ?? ''}`, left: MD.TRIES - m.tries - 1, ...MD.launch(id, { ...m.r, tr }, m.d, { door, mon: monName, landOf: (x) => MON_BY_ID[x]?.map || 'meadow' }) }
  }
  /** the steps of the boss's HP that are reached and not paid, one receipt each, and the mark of a beaten boss (once) */
  const bossPay = (f, act0, r, st) => {
    let act = act0, tickets = f.tickets, added = 0; const due = MD.owed(act, r, st), extra = {}, down = st.hp <= 0 && !act.settled?.[`${r.id}:down`], pf = r.run.profile; let mat = null
    for (const x of due) { const t = claimTickets(tickets, x.tickets, weekKey(), `boss:${r.id}:${x.at}`, true, x.mats ? { b: { [campCommon({ id: r.id })]: x.mats } } : {}); tickets = t.tickets; added += t.added } if (due.length) extra.tickets = tickets
    const mats = due.reduce((n, x) => n + (x.mats || 0), 0); if (mats) { mat = campCommon({ id: r.id }); extra.bag = { ...f.bag, [mat]: (f.bag?.[mat] || 0) + mats } }
    act = settled(act, [...due.map((x) => `${r.id}:${x.at}`), ...(down ? [`${r.id}:down`] : [])])
    if (down) { const pr = actProg(act, 'boss'); act = { ...act, progress: { ...act.progress, boss: { ...pr, best: { ...(pr.best || {}), [pf]: Math.min(pr.best?.[pf] || 99, st.raids) }, ...(r.run.mode === 'challenge' ? { badges: { ...(pr.badges || {}), [r.month]: pf } } : {}) } } }; extra.campLog = [...(f.campLog || []), { kind: 'boss', period: r.month, at: Date.now(), medal: 'gold', tickets: added, v: 3 }].slice(-30) }
    return { act, extra, due, added, mats, mat, down, paid: [...(r.paid || []), ...due.map((x) => x.at)] }
  }
  /** what two devices reached together and none of them was paid for */
  const bossClaim = () => { const f = F(), r = MD.runOf(f, 'boss'); if (!r) return null; const st = MD.stateOf('boss', r, 40), x = bossPay(f, ACT(f), r, st); if (!x.due.length) return null; modeSave(f, 'boss', { ...r, paid: x.paid }, { ...x.extra, act: x.act }); sfx('levelup'); return { ...x, medal: x.down ? 'gold' : null, st } }
  /** the result of a day: fact from the game, or null when the team went without him. Belongs to the day it was started on, also after midnight */
  const modeEnd = (id, { d, run, cfg = null, door = null, n = null }, fact) => {
    const f = F(), r0 = modeRun(f, id); if (!r0 || (run && r0.id !== run)) return null
    if (cfg && cfg !== JSON.stringify(r0.run)) return null // the week was begun with other choices on another device: this fight belonged to the one that went away
    const today = MD.dayOf(id, r0, todayBkk()); if (d > today || d < today - 1 || (!fact && d !== today)) return null
    if (d === today && MD.modeOf(f, id, modeCtx()).phase !== 'play') return null
    if (id === 'craft' && n != null && MD.stateOf(id, r0, d).l.length !== n) return null // the same blade was finished on another device
    const prog = actProg(ACT(f), id), ctx = { door }
    if (id === 'boss') Object.assign(ctx, { base: BV.baseOf(rpg.power, r0.run.bossPower, BV.floorOf(r0.run)), tr: prog.tracks, mr: contentRankOf(prog.masteryByContent?.[r0.run.profile] || 0) })
    const a = MD.actionOf(id, r0, d, fact, ctx), r = MD.commit(id, r0, a); if (!r) return null
    const was = MD.stateOf(id, r0, d), st = MD.stateOf(id, r, d); let act = ACT(f), extra = {}, g = null, due = [], added = 0, mats = 0, mat = null
    if (id === 'trail' && st.log.length === was.log.length) return null // the engine refused it
    if (id === 'tourney') {
      const won = st.matches[d]?.result === 'win', npc = r.run.roster[d]; g = actGrant(act, id, `tourney:${r.id}:${d}`, won ? 1 : 0.5, weekKey()); act = g.act
      const pr = act.progress.tourney; act = { ...act, progress: { ...act.progress, tourney: { ...pr, best: won ? { ...(pr.best || {}), [npc]: (pr.best?.[npc] || 0) + 1 } : pr.best, masteryByContent: { ...(pr.masteryByContent || {}), [r.run.style]: (pr.masteryByContent?.[r.run.style] || 0) + 1 } } } }
    }
    if (id === 'boss') {
      g = actGrant(act, id, `boss:${r.month}:${d}`, 1, weekKey()); act = g.act; const pr = act.progress.boss, pf = r.run.profile
      act = { ...act, progress: { ...act.progress, boss: { ...pr, masteryByContent: { ...(pr.masteryByContent || {}), [pf]: (pr.masteryByContent?.[pf] || 0) + 1 } } } }
      const x = bossPay(f, act, r, st); ({ act, extra, due, added, mats, mat } = x); r.paid = x.paid
    }
    modeSave(f, id, r, { ...extra, act }); return { id, d, was, st, team: !fact, fact, action: a, due, added, mats, mat, xp: g?.xp || 0, tk: g?.tk || 0, xpOver: g?.over, levelUp: g?.levelUp }
  }
  const modeTeam = (id, { door = null } = {}) => { const m = MD.modeOf(F(), id, modeCtx()); return m.phase === 'play' ? modeEnd(id, { d: m.d, run: m.r.id, door }, null) : null }
  /** a run is paid here and nowhere else; an old copy of a paid run is only put away */
  const modeClaim = (id) => {
    const f = F(), raw = ACT(f).runs?.[id]; if (raw && MD.isGone(ACT(f), raw.id)) { const runs = { ...(ACT(f).runs || {}) }; delete runs[id]; saveFarm({ ...f, act: { ...ACT(f), runs } }); return null }
    return { boss: bossClaim, craft: craftV3Claim, siege: siegeV3Claim, tourney: tourneyV3Claim, trail: trailV3Claim }[id]?.() || null
  }
  /* ---- Craft V3 (activities/craft.js): one order a week (shares the week with the old commission), replayed from actions ---- */
  const CR = (f) => MD.runOf(f, 'craft')
  const crSave = (f, cr, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), craft: cr } } })
  const crDay = (cr) => campDaysBetween(cr.startDay, todayBkk())
  const craftV3Start = () => {
    const f = F(), per = weekKey()
    if (CR(f) || f.camps?.craft || f.campLast?.craft === per) return null
    const prog = actProg(ACT(f), 'craft'), run = CV.newOrder({ week: per, tr: prog.tracks, famMastery: prog.masteryByContent })
    crSave(f, { run, actions: [], startDay: todayBkk(), period: per, id: `craft_${per}` }, { campLast: { ...(f.campLast || {}), craft: per } }); sfx('click'); return run
  }
  const craftV3Claim = () => {
    const f = F(), cr = CR(f); if (!cr) return null
    const st = CV.orderState(cr.run, cr.actions, crDay(cr)); if (!st.over) return null
    const medal = CV.medalOf(cr.run, st), rw = CV.rewardOf(medal, cr.actions.some((a) => a.cmd !== 'rest')), O = CV.ORDER_BY[cr.run.order]
    const t = claimTickets(f.tickets, rw.tickets, weekKey(), `craft:${cr.id}`, true, { b: goodsOf(campCommon({ id: cr.id }), rw) }), k = campCommon({ id: cr.id }), bag = { ...f.bag, [k]: (f.bag?.[k] || 0) + rw.mats }
    for (const [i, v] of Object.entries(rw.items || {})) bag[i] = (bag[i] || 0) + v
    const played = cr.actions.some((a) => a.cmd !== 'submit')
    const g = actGrant(ACT(f), 'craft', `craft:${cr.id}:complete`, medal ? 1 : played ? 0.5 : 0, weekKey())
    const pr = g.act.progress.craft
    const prog = { ...pr, masteryByContent: st.done ? { ...(pr.masteryByContent || {}), [O.fam]: (pr.masteryByContent?.[O.fam] || 0) + 1 } : pr.masteryByContent, best: { ...(pr.best || {}), [O.id]: Math.max(pr.best?.[O.id] || 0, ['', 'bronze', 'silver', 'gold'].indexOf(medal || '')) } }
    const runs = { ...(g.act.runs || {}) }; delete runs.craft
    const log = [...(f.campLog || []), { kind: 'craft', period: cr.period, at: Date.now(), medal: medal || null, tickets: t.added, v: 3 }].slice(-30)
    saveFarm({ ...f, bag, tickets: t.tickets, campLog: log, act: { ...settled(g.act, [cr.id]), runs, progress: { ...g.act.progress, craft: prog } } }); sfx(medal ? 'levelup' : 'coin')
    return { medal, ...rw, added: t.added, over: t.over, mat: k, st, order: O, client: cr.run.client, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /* ---- Kingdom Defense V3 (activities/siege.js): one campaign a week (shares the week with the old siege), replayed from actions ---- */
  const SG = (f) => MD.runOf(f, 'siege')
  const sgSave = (f, sg, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), siege: sg } } })
  const sgDay = (sg) => campDaysBetween(sg.startDay, todayBkk())
  const siegeMons = (per) => {
    const maps = openMapsNow(), pool = (maps.length ? maps : [MAPS[0]]).slice(-3), m = pool[hashStr(`siege:map:${per}`) % pool.length]
    const normal = m.mons.filter((x) => x.kind === 'normal').map((x) => x.id)
    return { map: m.id, normal: [0, 1, 2].map((i) => normal[i % normal.length]), elite: m.mons.find((x) => x.kind === 'elite')?.id || normal[0], boss: m.mons.find((x) => x.kind === 'boss')?.id || normal[0] }
  }
  const siegeV3Start = (diff = 'normal') => {
    const f = F(), per = weekKey()
    if (SG(f) || f.camps?.siege || f.campLast?.siege === per || !SV.DIFF[diff]) return null
    const prog = actProg(ACT(f), 'siege'), mc = prog.masteryByContent || {}, busy = busyWho(f)
    const um = Object.fromEntries([...SV.UNITS, 'shadow'].map((u) => [u, contentRankOf(mc[u] || 0)]))
    const shadow = (f.shadowWorn || []).some((id) => (f.shadows || {})[id] && !busy.has(id))
    const run = SV.newCampaign({ week: per, diff, tr: prog.tracks, um, shadow, mons: siegeMons(per) })
    sgSave(f, { run, actions: [], startDay: todayBkk(), period: per, id: `siege_${per}` }, { campLast: { ...(f.campLast || {}), siege: per } }); sfx('click'); return run
  }
  const siegeV3Claim = () => {
    const f = F(), sg = SG(f); if (!sg) return null
    const st = SV.state(sg.run, sg.actions, sgDay(sg)); if (!st.over) return null
    const rw = SV.rewardOf(st), medal = rw.medal
    const t = claimTickets(f.tickets, rw.tickets, weekKey(), `siege:${sg.id}`, true, { b: goodsOf(campCommon({ id: sg.id }), rw) }), k = campCommon({ id: sg.id }), bag = { ...f.bag, [k]: (f.bag?.[k] || 0) + rw.mats }
    const played = sg.actions.length > 0
    const g = actGrant(ACT(f), 'siege', `siege:${sg.id}:complete`, played ? (medal ? 1 : 0.5) : 0, weekKey())
    const pr = g.act.progress.siege
    const rec = pr.best?.[sg.run.camp] || 0, score = medal ? ['', 'bronze', 'silver', 'gold'].indexOf(medal) : 0
    const had = pr.flags?.[sg.run.camp] || [], newFlags = SV.flagsOf(sg.run, st).filter((x) => !had.includes(x))
    const prog = { ...pr, best: { ...(pr.best || {}), [sg.run.camp]: Math.max(rec, score) }, ...(newFlags.length ? { flags: { ...(pr.flags || {}), [sg.run.camp]: [...had, ...newFlags] } } : {}) }
    const runs = { ...(g.act.runs || {}) }; delete runs.siege
    const log = [...(f.campLog || []), { kind: 'siege', period: sg.period, at: Date.now(), medal: medal || null, tickets: t.added, v: 3 }].slice(-30)
    saveFarm({ ...f, bag, tickets: t.tickets, campLog: log, act: { ...settled(g.act, [sg.id]), runs, progress: { ...g.act.progress, siege: prog } } }); sfx(medal ? 'levelup' : 'coin')
    return { ...rw, added: t.added, over: t.over, pending: t.pending, flags: newFlags, mat: k, st, camp: sg.run.camp, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /* ---- Monthly Raid V3 (activities/boss.js): one raid a Bangkok day, HP lasts the month, milestones pay when reached ---- */
  const BS = (f) => MD.runOf(f, 'boss')
  const bsMonth = () => todayBkk().slice(0, 7)
  const bsSave = (f, bs, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), boss: bs } } })
  /** the boss of a month: one of the lands that are open when the month's fight begins */
  const bossOf = (month, mode) => { const maps = openMapsNow(), pool = maps.length ? maps : [MAPS[0]], m = pool[hashStr(`boss:map:${month}`) % pool.length], b = m.mons.find((x) => x.kind === 'boss') || m.mons[m.mons.length - 1]; return BV.newRaid({ month, boss: b.id, bossPower: monPower(b), mode }) }
  const bossPeek = () => bossOf(bsMonth(), 'standard')
  const bossV3Start = (mode = 'standard') => {
    const f = F(), month = bsMonth(), cur = BS(f)
    if (cur && cur.month === month) return null
    const run = bossOf(month, mode)
    const carried = f.legacyBoss?.month === month ? f.legacyBoss.paid || [] : []
    bsSave(f, { run, month, actions: [], paid: [...carried], id: `boss_${month}` }); sfx('click'); return run
  }
  /* ---- Arena Duel V3 (activities/tourney.js): 4 knockout matches a week, one a Bangkok day, replayed from moves ---- */
  const TN = (f) => MD.runOf(f, 'tourney')
  const tnSave = (f, tn, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), tourney: tn } } })
  const tnDay = (tn) => campDaysBetween(tn.startDay, todayBkk())
  const tourneyV3Start = (bracket = 'beginner', style = 'offensive', passives = []) => {
    const f = F(), per = weekKey()
    if (TN(f) || f.camps?.tourney || f.campLast?.tourney === per || !TV.BRACKETS[bracket] || !TV.STYLES[style]) return null
    const prog = actProg(ACT(f), 'tourney'), slots = TV.passiveSlots(actLevel(prog.xp))
    const run = TV.newTourney({ week: per, bracket, style, tr: prog.tracks, passives: (passives || []).slice(0, slots) })
    tnSave(f, { run, actions: [], startDay: todayBkk(), period: per, id: `tourney_${per}` }, { campLast: { ...(f.campLast || {}), tourney: per } }); sfx('click'); return run
  }
  /* ---- สังเวียนมอน (ring.js): invite, feed, train by real habits, arenas, tower, monthly ladder; honour only, 3 tickets a month for the champion inside the weekly cap ---- */
  const RG = (f) => ({ own: {}, team: [], arena: {}, tower: 0, ...(f.ring || {}) })
  const ringSave = (f, r, extra = {}) => saveFarm({ ...f, ring: r, ...extra })
  const ringGive = (r, ids, n) => { const own = { ...r.own }; for (const id of ids) if (own[id]) own[id] = { ...own[id], xp: Math.min(RM.xpFor(RM.MAX_LV), (own[id].xp || 0) + n) }; return { ...r, own } }
  const ringStart = () => { const f = F(), r = RG(f), day = todayBkk(); if (Object.keys(r.own).length) return false; ringSave(f, { ...r, own: Object.fromEntries(RM.STARTERS.map((id) => [id, RM.newOne(id, day)])), team: [...RM.STARTERS] }); sfx('levelup'); return true }
  const ringInvite = (id) => { const f = F(), r = RG(f); if (!MON_BY_ID[id] || id === 'aran' || !RM.askState(id, f.dex || {}, r.own).ok) return false; ringSave(f, { ...r, own: { ...r.own, [id]: RM.newOne(id, todayBkk(), RM.joinXp(r)) }, team: r.team.length < RM.TEAM ? [...r.team, id] : r.team }); sfx('levelup'); return true }
  const ringTeam = (list) => { const f = F(), r = RG(f), t = [...new Set(list)].filter((id) => r.own[id]).slice(0, RM.TEAM); if (!t.length) return false; ringSave(f, { ...r, team: t }); sfx('click'); return true }
  /** food = { mat } from the bag or { fish: uid } from the fish box (never one swimming in a tank); five meals a day each */
  const ringFeed = (id, food) => {
    const f = F(), r = RG(f), o = r.own[id], day = todayBkk(), fed = r.fed?.d === day ? r.fed : { d: day, n: {} }; if (!o || (fed.n[id] || 0) >= RM.FEEDS) return null
    let xp = 0, extra = {}, bond = 2
    if (food.oil) { const u = BN.useItem(f, 'oil'); if (!u) return null; xp = BN.OIL_XP; bond = BN.OIL_BOND; extra = { bench: u.f.bench } }
    else if (food.mat) { if (!MATS[food.mat] || !((f.bag?.[food.mat] || 0) > 0)) return null; const bag = { ...f.bag, [food.mat]: f.bag[food.mat] - 1 }; if (!bag[food.mat]) delete bag[food.mat]; xp = RM.foodXp(id, food.mat); extra = { bag } }
    else { const pd = PD(f), x = pd.fish[food.fish]; if (!x || AQ.inTank(pd).has(food.fish) || x.lock) return null; const fish = { ...pd.fish }; delete fish[food.fish]; xp = Math.round((RM.FISH_XP[HF.FISH_SP[x.sp]?.rarity] || 60) * (x.grade === 'perfect' ? 1.25 : 1)); extra = { pond: { ...pd, fish } } }
    const g = ringGive(r, [id], xp), own = { ...g.own, [id]: { ...g.own[id], bond: (o.bond || 0) + bond } }; ringSave(f, { ...g, own, fed: { d: day, n: { ...fed.n, [id]: (fed.n[id] || 0) + 1 } } }, extra); sfx('pickup'); return { xp, left: RM.FEEDS - (fed.n[id] || 0) - 1 }
  }
  /** habits really done today feed the whole team, once each */
  const ringHabit = () => { const f = F(), r = RG(f), day = todayBkk(), had = r.hab?.d === day ? r.hab.n : 0, n = Math.min(RM.HABIT_MAX, rpg.energy.parts.filter((p) => p.done).length) - had; if (n <= 0 || !r.team.length) return null; ringSave(f, { ...ringGive(r, r.team, n * RM.HABIT_XP), hab: { d: day, n: had + n } }); sfx('levelup'); return { n, xp: n * RM.HABIT_XP } }
  /** monster cores wake it up, five steps, 5% stronger each */
  const ringAwake = (id) => { const f = F(), r = RG(f), o = r.own[id], c = o && BN.awakeCost(o.aw || 0, RM.heartsOf(o.bond)), u = c && BN.useItem(f, 'core', c); if (!u) return false; ringSave(u.f, { ...r, own: { ...r.own, [id]: { ...o, aw: (o.aw || 0) + 1 } } }); sfx('win'); return (o.aw || 0) + 1 }
  const ringGlow = (id) => { const f = F(), r = RG(f), o = r.own[id]; if (!o || !RM.canGlow(o, id, f.glowDex || {})) return false; ringSave(f, { ...r, own: { ...r.own, [id]: { ...o, glow: 1 } } }); sfx('win'); return true }
  /** a finished fight: where = { arena: map, st } | { tower: floor } | { ladder: n }; foes only for their levels */
  const ringFight = (where, res, foes) => {
    const f = F(); let r = RG(f), extra = {}, out = { xp: 0, stars: 0, first: false }; const win = !!res?.win, again = where.arena ? (r.arena[where.arena]?.[where.st] || 0) > 0 : false
    if (where.arena && !RM.arenaOpen(r, where.arena, where.st)) return null; if (where.tower && where.tower > (r.tower || 0) + 1) return null
    out.xp = RM.fightXp(foes, win, again ? 1 : 0); r = ringGive(r, r.team, out.xp); r.own = { ...r.own }; for (const id of r.team) if (r.own[id]) r.own[id] = { ...r.own[id], bond: (r.own[id].bond || 0) + 1 }; r.wins = (r.wins || 0) + (win ? 1 : 0)
    if (where.arena && win) { const st = RM.starsOf(res), A = r.arena[where.arena] || {}; out.stars = st; out.first = !A[where.st]; out.badge = where.st === 4 && out.first; r.arena = { ...r.arena, [where.arena]: { ...A, [where.st]: Math.max(A[where.st] || 0, st) } } }
    if (where.tower && win) { out.first = where.tower > (r.tower || 0); r.tower = Math.max(r.tower || 0, where.tower) }
    if (where.ladder != null) { const mo = todayBkk().slice(0, 7), L = RM.ladderOf(r, mo); if (where.ladder !== L.rank) return null; if (win) { const rank = L.rank + 1, champ = rank >= RM.TOP; r.ladder = { mo, rank, crowns: (L.crowns || 0) + (champ ? 1 : 0) }; out.first = true; if (champ) { const t = claimTickets(f.tickets, RM.CHAMP_TICKETS, weekKey(), `ring:${mo}`, true); extra = { tickets: t.tickets }; out.champ = true; out.tickets = t.added } } }
    ringSave(f, r, extra); return out
  }
  /** personal best of an arcade game (practice counts); numbers merge by the larger one across devices */
  const arcadeRecord = (g0, r) => {
    const game = recKey(g0)
    const f = tally(F(), 'games', todayBkk()), a = ACT(f), old = a.arcade?.[game] || { best: 0, plays: 0 }, score = Math.max(0, Math.round(+r?.score || 0)), up = score > old.best
    // สถิติประจำสัปดาห์ (chase.js): honour only
    const week = weekKey(), wk = chaseScore(old, week, score), after = chaseOf({ ...a, arcade: { ...(a.arcade || {}), [game]: { ...old, wk } } }, week), chase = after.done && !after.won ? { wk: week, stars: after.stars + 1 } : a.chase || null
    saveFarm({ ...f, act: { ...a, arcade: { ...(a.arcade || {}), [game]: { best: Math.max(old.best, score), plays: (old.plays || 0) + 1, grade: up ? r.grade : old.grade || r.grade, wk, ...(r.map || old.maps ? { maps: r.map ? { ...(old.maps || {}), [r.map]: Math.max(old.maps?.[r.map] || 0, score) } : old.maps } : {}) } }, chase } }); if (up && old.best > 0 && game !== 'swarm') benchDo('recordGift', [todayBkk()], { sound: null }); return up
  }
  /* ---- คลังช่าง (bench.js): one door for every action there. fiat = what it costs */
  const benchDo = (fn, args = [], { sound = 'coin', fiat: cost = 0, log = null } = {}) => { if (cost > fiat) return null; const r = BN[fn]?.(F(), ...args); if (!r) return null; if (cost) pay(-cost, 0, log, { farm: r.f }); else saveFarm(r.f); if (sound) sfx(sound); return r }
  const benchCtx = () => ({ day: todayBkk(), habits: rpg.energy.parts.filter((p) => p.done).length })
  /** the end of a run: stars and today's harvest */
  const benchRun = (r) => { const x = benchDo('settle', [r, benchCtx()], { sound: null }); if (r && (r.game === 'pot' || r.game === 'ride') && r.q > 0) placeHelp(r.game, r.q); return x }
  /** the day's best Potion Pot run feeds the garden and brings customers to the stall, the best Kart Rush run rides ahead of the next mission
   * (28 Dec 2026: these places no longer open a game of their own). act.help = { d, pot, ride }; a better run adds only the difference */
  const placeHelp = (game, q0) => {
    const f = F(), day = todayBkk(), H = ACT(f).help?.d === day ? ACT(f).help : { d: day }, was = H[game] || 0, q = skill01(q0); if (q <= was) return
    const add = game === 'pot' ? GV.handOf(q) - GV.handOf(was) : 0, now = Date.now(), hb = HB(f), plots = { ...hb.plots }
    if (add > 0) for (const [k, p] of Object.entries(plots)) if (p?.v === 3 && now < p.readyAt) plots[k] = { ...p, hand: Math.min(GV.HAND_MAX, (p.hand || 0) + add) }
    saveFarm({ ...f, act: { ...ACT(f), help: { ...H, [game]: q } }, ...(add > 0 ? { herb: { ...hb, plots } } : {}), ...(game === 'pot' ? { merchant: { ...(f.merchant || {}), rush: { d: day, q } } } : {}) })
  }
  /** a town raid he fought himself (lib/raidDay.js): shards by the rule of every game, a mark on the raid */
  const raidRun = (r) => { const x = raidDone(F(), r); saveFarm(tally(x.f, 'games', todayBkk())); return x }
  /** a chest fetched back from a den (lib/heist.js): shards by the rule of every game, a heart for its owner once a day */
  const heistRun = (r) => { const d = fresh(), x = heistDone(F(), r, todayBkk()), npc = x.heart; if (npc) x.before = heartPts(d, npc); saveFarm(x.f); return x }
  /** the piece a villager gives when the heart is full: once, for the eye only */
  const claimGift = (npc) => { const d = fresh(), town = townOf(d); if (!heartRow(d, npc).ready) return null; const G = GIFTS[npc]; save({ town: { ...town, decor: { ...town.decor, [G.id]: now() }, keepOn: [G.id, ...keepsOn(town)].slice(0, KEEP_SHOW) } }); return G }
  const feastSeen = () => { if (F().feastSeen !== todayBkk()) saveFarm({ ...F(), feastSeen: todayBkk() }) }
  const benchDrink = (k, flower = null) => benchDo('drink', [k, todayBkk(), addDaysISO(todayBkk(), 1), flower], { sound: 'heal' })
  const benchClaims = () => ({ trophies: rpg.achievements.filter((a) => a.group === 'game' && (a.unlockedAt || a.ready)).map((a) => a.id), nightmare: nmOf(rpg.farm).best })
  const benchClaim = (id, map) => benchDo('claim', [benchClaims(), id, map], { sound: 'levelup' })
  const benchGear = (map, kind, grade) => benchDo('makeGear', [{ map, kind, grade }, { bagMax: EQ_BAG_MAX }], { sound: 'levelup', fiat: BN.gearFiat(map), log: { icon: '🛠️', text: `ประกอบ${KIND_NAME[kind]}${MAP_BY_ID[map]?.name || ''}` } })
  const petRunUse = () => { const f = F(), b = BN.benchOf(f), d = todayBkk(); if (b.got.petRun === d || f.petJoy !== todayISO()) return false; saveFarm({ ...f, bench: { ...b, got: { ...b.got, petRun: d } } }); return true }
  const petWant = (k) => { const f = F(), b = BN.benchOf(f); if (!BN.ITEMS[k]) return false; saveFarm({ ...f, bench: { ...b, got: { ...b.got, petWant: k } } }); sfx('click'); return true }
  const tourneyV3Claim = () => {
    const f = F(), tn = TN(f); if (!tn) return null
    const st = TV.state(tn.run, tn.actions, tnDay(tn)); if (!st.over) return null
    const rw = TV.rewardOf(st), t = claimTickets(f.tickets, rw.tickets, weekKey(), `tourney:${tn.id}`, true, { b: goodsOf(campCommon({ id: tn.id }), rw) }), k = campCommon({ id: tn.id }), bag = { ...f.bag, [k]: (f.bag?.[k] || 0) + rw.mats }
    const runs = { ...(ACT(f).runs || {}) }; delete runs.tourney
    const champ = rw.medal === 'gold' ? (f.champ || 0) + 1 : f.champ
    const log = [...(f.campLog || []), { kind: 'tourney', period: tn.period, at: Date.now(), medal: rw.medal, tickets: t.added, v: 3 }].slice(-30)
    // V2: a bracket flag on the first gold of that bracket; repeats only update the final's best HP left (no power)
    const pr = actProg(ACT(f), 'tourney'), br = tn.run.bracket, fin = st.matches[3], gold = rw.medal === 'gold'
    const flag = gold && !pr.flags?.[br] ? br : null, bestHp = gold && fin ? Math.max(pr.finalHp?.[br] || 0, fin.me.hp) : null
    const prog = { ...pr, ...(flag ? { flags: { ...(pr.flags || {}), [br]: 1 } } : {}), ...(bestHp != null ? { finalHp: { ...(pr.finalHp || {}), [br]: bestHp } } : {}) }
    saveFarm({ ...f, bag, tickets: t.tickets, campLog: log, ...(champ != null ? { champ } : {}), act: { ...settled(ACT(f), [tn.id]), runs, progress: { ...(ACT(f).progress || {}), tourney: prog } } }); sfx(rw.medal ? 'levelup' : 'coin')
    return { ...rw, added: t.added, over: t.over, pending: t.pending, mat: k, st, flag, bestHp }
  }
  /* ---- Treasure Expedition V3 (activities/trail.js): 5 days × AP, one map × objective a week, replayed from actions ---- */
  const XP_ = (f) => MD.runOf(f, 'trail')
  const xSave = (f, x, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), trail: x } } })
  const xDay = (x) => campDaysBetween(x.startDay, todayBkk())
  const trailV3Start = () => {
    const f = F(), per = weekKey()
    if (XP_(f) || f.camps?.trail || f.campLast?.trail === per) return null
    const prog = actProg(ACT(f), 'trail')
    const run = XV.newExpedition({ week: per, tr: prog.tracks, pets: rpg.petId ? 1 : 0 })
    xSave(f, { run, actions: [], startDay: todayBkk(), period: per, id: `trail_${per}` }, { campLast: { ...(f.campLast || {}), trail: per } }); sfx('click'); return run
  }
  const trailV3Claim = () => {
    const f = F(), tr = XP_(f); if (!tr) return null
    const st = XV.state(tr.run, tr.actions, xDay(tr)); if (!st.done && !st.failed) return null
    const rw = XV.rewardOf(st), t = claimTickets(f.tickets, rw.tickets, weekKey(), `trail:${tr.id}`, true, { b: goodsOf(campCommon({ id: tr.id }), rw) }), k = campCommon({ id: tr.id }), bag = { ...f.bag, [k]: (f.bag?.[k] || 0) + rw.mats }
    const played = tr.actions.length > 0
    const g = actGrant(ACT(f), 'trail', `trail:${tr.id}:complete`, played ? (st.done ? 1 : 0.5) : 0, weekKey()), pr = g.act.progress.trail
    const used = st.day + 1, keyB = `${tr.run.map}:${tr.run.obj}`, days = st.done ? { ...(pr.days || {}), [keyB]: Math.min(pr.days?.[keyB] || 99, used) } : pr.days, best = pr.best // days it took; `best` keeps the steps of the old map
    const mc = st.done ? { ...(pr.masteryByContent || {}), [tr.run.map]: (pr.masteryByContent?.[tr.run.map] || 0) + 1 } : pr.masteryByContent
    const runs = { ...(g.act.runs || {}) }; delete runs.trail
    const log = [...(f.campLog || []), { kind: 'trail', period: tr.period, at: Date.now(), medal: rw.medal, tickets: t.added, v: 3 }].slice(-30)
    saveFarm({ ...f, bag, tickets: t.tickets, campLog: log, act: { ...settled(g.act, [tr.id]), runs, progress: { ...g.act.progress, trail: { ...pr, best, days, masteryByContent: mc } } } }); sfx(rw.medal ? 'levelup' : 'coin')
    return { ...rw, added: t.added, over: t.over, mat: k, st, used, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /**
   * Owner 15 Dec 2026: everything plays on V3 now. Old-rule runs are closed once. Nothing already paid is taken back,
   * and the old boss's paid milestones carry into this month's V3 raid so they are never paid twice. The week's slot
   * is freed so V3 can start at once. Old guild missions keep running and are claimed from the V3 board.
   */
  const retireLegacy = () => {
    const f = F(), camps = { ...(f.camps || {}) }, last = { ...(f.campLast || {}) }, ids = []
    for (const id of ['siege', 'trail', 'craft', 'tourney', 'boss']) {
      const c = camps[id]; if (!c) continue
      ids.push(id); delete camps[id]; if (last[id] === c.period) delete last[id]
    }
    const bossCarry = f.camps?.boss ? { month: f.camps.boss.period, paid: [...(f.camps.boss.paid || [])] } : f.legacyBoss
    let cpTries = f.cpTries, cpFight = f.cpFight
    if (cpFight) { ids.push('cp'); cpFight = null; if (cpTries?.day === todayBkk() && cpTries.n > 0) cpTries = { ...cpTries, n: cpTries.n - 1 } }
    if (!ids.length) return null
    const log = [...(f.campLog || []), { kind: 'legacy', at: Date.now(), ids, v: 3 }].slice(-30)
    saveFarm({ ...f, camps, campLast: last, cpFight, cpTries, legacyBoss: bossCarry, legacyRetired: { at: Date.now(), ids }, campLog: log })
    return ids
  }
  /* ---- Adventure Guild V3 (activities/board.js): real-time missions with events; 3 paid slots shared with old missions ---- */
  const GBR = (f) => ACT(f).runs?.board || { missions: {}, n: 0 }
  const gbSave = (f, b, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), board: b } } })
  const boardV3Start = ({ contract, plan, who = null, kits = [], cargo = null, training = false }) => {
    const f = F(), b = GBR(f), today = todayBkk(), c = GB.contractsOf(today).find((x) => x.id === contract)
    if (!c || !GB.PLANS[GB.SUBTYPES[c.sub].kind][plan]) return null
    const kind = GB.SUBTYPES[c.sub].kind, prog = actProg(ACT(f), 'board'), P = GB.paramsOf(prog.tracks)
    const v3 = Object.values(b.missions), paidNow = v3.filter((m) => !m.training).length + Object.values(f.missions || {}).filter((m) => MS_KINDS[m.kind]?.pool === 'board').length
    if (training) { if (kind === 'trade' || v3.filter((m) => m.training).length >= P.slots - GB.PAID_SLOTS) return null } else if (paidNow >= GB.PAID_SLOTS) return null
    const ks = [...new Set(kits)].filter((k) => GB.KITS[k]).slice(0, P.kits)
    let fit = false, bag = f.bag, lock = null
    if (kind === 'forage') { if (!ownedPetsNow().includes(who) || busyWho(f).has(who)) return null; fit = MS_PET_TALENT[who] === c.terr }
    else if (kind === 'caravan') { if (!(f.shadows || {})[who] || SHADOW_BY_ID[who]?.deg || busyWho(f).has(who) || (f.shadowWorn || []).includes(who)) return null; fit = caravanFit(plan, SHADOW_BY_ID[who].key) }
    else { const k = cargo?.k, n = Math.floor(cargo?.n || 0); if (!k || !k.startsWith('t:') || n < 1 || n > GB.TRADE_MAX || (f.bag?.[k] || 0) < n || !itemPrice(k)) return null
      lock = { k, n, price: itemPrice(k) * (1 + sellPct(merchantLv(f.merchant?.xp)) / 100) }; bag = { ...f.bag, [k]: f.bag[k] - n }; if (!bag[k]) delete bag[k]; who = null }
    const mastery = who ? contentRankOf(prog.masteryByContent?.[who] || 0) : 0
    const ms = GB.newMission({ c, plan, agent: { who, fit, mastery }, kits: ks, cargo: lock, training, tr: prog.tracks, startAt: Date.now(), ordinal: b.n || 0, q: ACT(f).help?.d === today ? skill01(ACT(f).help.ride) : 0 })
    gbSave(f, { ...b, n: (b.n || 0) + 1, missions: { ...b.missions, [ms.id]: ms } }, { bag }); sfx('click'); return ms
  }
  const boardV3Answer = (id, k, opt) => {
    const f = F(), b = GBR(f), ms = b.missions[id]; if (!ms) return null
    if (!GB.optionsOf(ms, k, Date.now()).some((o) => o.opt === opt)) return null
    const nx = { ...ms, answers: { ...ms.answers, [k]: { opt, at: Date.now() } } }
    gbSave(f, { ...b, missions: { ...b.missions, [id]: nx } }); sfx('click'); return nx
  }
  const boardV3Emergency = (id) => {
    const f = F(), b = GBR(f), ms = b.missions[id]; if (!ms || (ms.emerg || 0) >= ms.emergMax || Date.now() >= GB.plannedEnd(ms)) return null
    gbSave(f, { ...b, missions: { ...b.missions, [id]: { ...ms, emerg: (ms.emerg || 0) + 1 } } }); sfx('click'); return true
  }
  const boardV3Claim = (id) => {
    const f = F(), b = GBR(f), ms = b.missions[id]; if (!ms || !GB.isBack(ms, Date.now())) return null
    const r = GB.resultOf(ms), bag = { ...f.bag }
    for (const [k, v] of Object.entries(r.items)) bag[k] = (bag[k] || 0) + v
    if (r.returned) bag[ms.cargo.k] = (bag[ms.cargo.k] || 0) + r.returned
    const t = claimTickets(f.tickets, r.tickets, weekKey(), `board:${ms.id}`, false, { b: { ...r.items, ...(r.returned ? { [ms.cargo.k]: (r.items[ms.cargo.k] || 0) + r.returned } : {}) }, ...(r.fiat ? { c: { fiat: r.fiat } } : {}) })
    const g = actGrant(ACT(f), 'board', `board:${ms.id}`, r.ok ? 1 : 0.5, weekKey()), pr = g.act.progress.board
    const mc = r.ok && ms.who ? { ...(pr.masteryByContent || {}), [ms.who]: (pr.masteryByContent?.[ms.who] || 0) + 1 } : pr.masteryByContent
    const best = r.ok ? { ...(pr.best || {}), [ms.sub]: (pr.best?.[ms.sub] || 0) + 1 } : pr.best
    const missions = { ...b.missions }; delete missions[id]
    const act2 = { ...g.act, runs: { ...(g.act.runs || {}), board: { ...b, missions } }, progress: { ...g.act.progress, board: { ...pr, masteryByContent: mc, best } } }
    const log = [...(f.msLog || []), { kind: ms.kind, plan: ms.plan, at: Date.now(), failed: !r.ok, items: r.items, tickets: t.added, fiat: r.fiat || 0, v: 3, sub: ms.sub, rid: `board:${ms.id}` }].slice(-20)
    const next = { ...f, bag, tickets: t.tickets, msLog: log, act: act2 }
    if (r.fiat) { next.merchant = mxp(f, r.fiat); pay(r.fiat, 0, { icon: '🛒', text: `คาราวานค้าขายขาย${itemName(ms.cargo.k)} ${ms.cargo.n} ชิ้น` }, { farm: next }) } else saveFarm(next)
    sfx(r.ok ? 'coin' : 'hit')
    return { ...r, added: t.added, over: t.over, ms, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /* ---- Card Puzzle V3 (activities/cardpuzzle.js): 60 stages, modes, ordered queues; 3 paid attempts a day shared with V1 ---- */
  const CPR = (f) => ACT(f).runs?.cp || null
  const cpSave = (f, x, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), cp: x } } })
  const cpStageOf = (x) => (x.weekly ? CPV.weeklyOf(x.week, F().cpuz || {}, openMapsNow().map((m) => m.id)) : CPV.STAGE_BY[x.sid])
  const cpV3Start = (sid, mode = 'classic', lib = []) => {
    const f = F(), today = todayBkk(), n = f.cpTries?.day === today ? f.cpTries.n : 0
    if (CPR(f) || f.cpFight || !['classic', 'adventure', 'master', 'practice', 'weekly'].includes(mode)) return null
    const weekly = mode === 'weekly', st = weekly ? CPV.weeklyOf(weekKey(), f.cpuz || {}, openMapsNow().map((m) => m.id)) : CPV.STAGE_BY[sid]
    if (!st || (!weekly && !CPV.unlocked(sid, f.cpuz || {}, openMapsNow().map((m) => m.id)))) return null
    const paid = mode !== 'practice'; if (paid && n >= CPV.CP_TRIES) return null
    // V2: opening reserves a try; it is spent on the first confirmed turn (on the day the fight started), and leaving
    // before that gives it back with the same puzzle kept
    const prog = actProg(ACT(f), 'cp'), x = { sid: st.id, mode: weekly ? 'classic' : mode, weekly, week: weekKey(), lib: mode === 'adventure' || mode === 'master' ? lib : [], tr: { ...(prog.tracks || {}) }, turns: [], rewinds: 0, hints: 0, paid, day: today, spent: false }
    cpSave(f, x); sfx('click'); return x
  }
  /** leave before the first turn: nothing spent */
  const cpV3Leave = () => { const f = F(), x = CPR(f); if (!x || x.turns.length) return null; const runs = { ...(ACT(f).runs || {}) }; delete runs.cp; saveFarm({ ...f, act: { ...ACT(f), runs } }); return true }
  const cpV3State = (f = F()) => { const x = CPR(f); if (!x) return null; const st = cpStageOf(x), setup = CPV.setupOf(st, x.mode, x.tr, x.lib); return { x, st, setup, s: CPV.replay(st, setup, x.turns) } }
  const cpV3Turn = (q) => {
    const f = F(), z = cpV3State(f); if (!z || z.s.over) return null
    const n2 = CPV.playTurn(z.st, z.setup, z.s, q); if (n2.bad) return { bad: n2.bad }
    let x = { ...z.x, turns: [...z.x.turns, q] }, ff = f
    if (x.paid && !x.spent) { const day = x.day || todayBkk(), used = f.cpTries?.day === day ? f.cpTries.n : 0; if (used >= CPV.CP_TRIES) return { bad: 'สิทธิ์วันนี้หมดแล้ว' }; x = { ...x, spent: true }; ff = { ...f, cpTries: { day, n: used + 1 } } }
    if (!n2.over) { cpSave(ff, x); sfx('hit'); return { s: n2 } }
    return cpV3Finish(ff, x, z.st, n2)
  }
  const cpV3Finish = (f, x, st, end) => {
    const medal = CPV.medalOf(st, end), runs = { ...(ACT(f).runs || {}) }; delete runs.cp
    let tickets = f.tickets, added = 0, patch = {}, act = { ...ACT(f), runs }, g = null
    if (x.paid && !end.gaveUp) { g = actGrant(act, 'cp', `cp:${todayBkk()}:${f.cpTries?.n || 0}:${x.sid}`, medal ? 1 : 0.5, weekKey()); act = { ...g.act, runs } } // V2: giving up pays no EXP or tokens
    const pr = act.progress?.cp || actProg(act, 'cp')
    if (x.paid && medal && !x.weekly && x.mode !== 'master') { const prev = f.cpuz?.[x.sid]; if ((MEDAL_RANK[medal] || 0) > (MEDAL_RANK[prev] || 0)) { const t = claimTickets(f.tickets, CPV.CP_TK[medal] - (prev ? CPV.CP_TK[prev] : 0), weekKey(), `cp:${x.sid}:${medal}`, true, { g: `cp:${x.sid}`, u: CPV.CP_TK[medal] }); tickets = t.tickets; added = t.added; patch.cpuz = { ...(f.cpuz || {}), [x.sid]: medal } } }
    if (x.paid && medal && x.weekly) { const prev = f.cpWeekly?.week === x.week ? f.cpWeekly.medal : null; if ((MEDAL_RANK[medal] || 0) > (MEDAL_RANK[prev] || 0)) { const t = claimTickets(f.tickets, CPV.CP_TK[medal] - (prev ? CPV.CP_TK[prev] : 0), weekKey(), `cpw:${x.week}:${medal}`, true, { g: `cpw:${x.week}`, u: CPV.CP_TK[medal] }); tickets = t.tickets; added = t.added; patch.cpWeekly = { week: x.week, medal } } }
    const bk = `${x.mode}:${x.sid}`, best = medal ? { ...(pr.best || {}), [bk]: Math.max(pr.best?.[bk] || 0, MEDAL_RANK[medal]) } : pr.best
    act = { ...act, progress: { ...(act.progress || {}), cp: { ...pr, best } } }
    saveFarm({ ...f, tickets, ...patch, act }); sfx(medal ? 'levelup' : 'hit')
    return { s: end, done: true, medal, added, xp: g?.xp || 0, tk: g?.tk || 0, xpOver: g?.over, levelUp: g?.levelUp, newBest: !!patch.cpuz || !!patch.cpWeekly }
  }
  const cpV3Rewind = () => { const f = F(), z = cpV3State(f); if (!z || z.s.over || !z.x.turns.length || z.x.rewinds >= z.setup.rewind) return null; cpSave(f, { ...z.x, turns: z.x.turns.slice(0, -1), rewinds: z.x.rewinds + 1 }); sfx('click'); return true }
  const cpV3Hint = () => {
    const f = F(), z = cpV3State(f); if (!z || z.s.over || z.x.hints >= z.setup.hints) return null
    // V2: the first hint says what is missing; later hints search from the live state (≤50,000 states) and show only
    // the next card and its target. Nothing hidden (random draws) is revealed.
    const cur = (() => { let s = CPV.startState(z.st, z.setup); for (const q of z.x.turns) s = CPV.playTurn(z.st, z.setup, s, q); return s })()
    const n = z.x.hints + 1
    cpSave(f, { ...z.x, hints: n })
    if (n === 1) return { level: 1, text: CPV.missingOf(z.st, cur), hp: cur.hp }
    const sol = CPV.solve(z.st, z.setup, cur, CPV.HINT_BUDGET), step = sol.plan?.[0]?.[0] || null
    return { level: n, card: step?.c || null, to: step?.to ?? null, medal: sol.medal, cut: sol.cut, dead: !sol.cut && !sol.medal, onTrack: !!step, hp: cur.hp }
  }
  const cpV3GiveUp = () => { const f = F(), z = cpV3State(f); if (!z) return null; if (!z.x.turns.length) return cpV3Leave() && { left: true }; return cpV3Finish(f, z.x, z.st, { ...z.s, over: true, win: false, gaveUp: true }) }
  /* ---- Merchant Tycoon V3 (activities/tycoon.js): 1 negotiation + 1 Lv10 shop a day; shared 100 FIAT/week premium ---- */
  const MR = (f) => ACT(f).runs?.merchant || null
  const mSave = (f, x, extra = {}) => saveFarm({ ...f, ...extra, act: { ...ACT(f), ...(extra.act || {}), runs: { ...(ACT(f).runs || {}), merchant: x } } })
  const mTag = (k) => (k?.startsWith('t:') && MON_BY_ID[k.slice(2)] && itemPrice(k) > 0 ? (MON_BY_ID[k.slice(2)].kind === 'boss' ? 'boss' : MON_BY_ID[k.slice(2)].kind === 'elite' ? 'elite' : 'normal') : null)
  const mB = (f, k) => itemPrice(k) * (1 + (cardFx(f).trophy || 0) / 100) * (1 + sellPct(merchantLv(f.merchant?.xp)) / 100)
  const mPrem = (f) => (f.merchant?.prem?.week === weekKey() ? f.merchant.prem.paid : 0)
  const mPayout = (f, pay, premium, text, extra = {}) => {
    const g = actGrant(ACT(f), 'merchant', `merchant:${todayBkk()}:${extra.key || 'deal'}`, 1, weekKey())
    const next = { ...f, ...extra.patch, act: { ...g.act, ...(extra.patch?.act ? {} : {}) }, merchant: { ...mxp(f, pay), ...(extra.merchant || {}), prem: { week: weekKey(), paid: mPrem(f) + premium } } }
    if (pay > 0) pay0(pay, next, text); else saveFarm(next)
    return g
  }
  const pay0 = (fiat, farm, text) => pay(fiat, 0, { icon: '🏪', text }, { farm })
  /** k = one item key with qty, or a list [{ k, qty }] of up to 3 kinds of the buyer's tag (multi-item deal) */
  const merchV3Start = (i, k, qty) => {
    const f = F(), today = todayBkk(); if (MR(f) || f.merchant?.negoDay === today) return null
    const m = MV.marketOf(today), b = m.buyers[i]; if (!b) return null
    const list = (Array.isArray(k) ? k : [{ k, qty }]).map((x) => ({ k: x.k, qty: Math.floor(x.qty) })).filter((x) => x.k && x.qty > 0)
    if (!list.length || list.length > MV.MAX_LINES || new Set(list.map((x) => x.k)).size !== list.length) return null
    const total = list.reduce((a, x) => a + x.qty, 0)
    if (total > MV.BUYERS[b.id].cap || list.some((x) => mTag(x.k) !== b.tag || (f.bag?.[x.k] || 0) < x.qty)) return null
    const prog = actProg(ACT(f), 'merchant'), rel = prog.masteryByContent?.[b.id] || 0
    const lines = list.map((x) => ({ ...x, B: mB(f, x.k) }))
    const deal = MV.rushDeal(MV.startDeal({ buyer: b.id, demand: m.demand[b.tag], tr: prog.tracks, rel, lines }), f.merchant?.rush?.d === today ? f.merchant.rush.q : 0)
    const bag = { ...f.bag }; for (const x of list) { bag[x.k] -= x.qty; if (!bag[x.k]) delete bag[x.k] }
    mSave(f, { deal, k: list[0].k, lines: list, day: today, tr: { ...(prog.tracks || {}) } }, { bag, merchant: { ...(f.merchant || {}), negoDay: today } }); sfx('click'); return deal
  }
  const merchV3Act = (action, ask) => {
    const f = F(), x = MR(f); if (!x) return null
    if (x.day !== todayBkk()) return merchV3Settle(false) // a deal never crosses the Bangkok day: goods come back
    const d = MV.act(x.deal, action, ask, x.tr); if (!d) return null
    mSave(f, { ...x, deal: d }); sfx(d.status === 'accepted' ? 'coin' : 'click')
    return { deal: d, quote: d.status === 'accepted' ? MV.capPayout(d.ask, Math.floor(d.base), mPrem(f)) : null }
  }
  /** close the deal: confirm = take the (capped) payout of an accepted deal; otherwise the goods return to the bag */
  const merchV3Settle = (confirm = true) => {
    const f = F(), x = MR(f); if (!x) return null
    const runs = { ...(ACT(f).runs || {}) }; delete runs.merchant
    const d = x.deal, ok = confirm && d.status === 'accepted' && x.day === todayBkk()
    if (!ok) { const bag = { ...f.bag }; for (const ln of x.lines || [{ k: x.k, qty: d.qty }]) bag[ln.k] = (bag[ln.k] || 0) + ln.qty; saveFarm({ ...f, bag, act: { ...ACT(f), runs } }); sfx('click'); return { sold: false, returned: d.qty } }
    const q = MV.capPayout(d.ask, Math.floor(d.base), mPrem(f)), pr = actProg(ACT(f), 'merchant')
    const f2 = { ...f, act: { ...ACT(f), runs, progress: { ...(ACT(f).progress || {}), merchant: { ...pr, masteryByContent: { ...(pr.masteryByContent || {}), [d.buyer]: (pr.masteryByContent?.[d.buyer] || 0) + 1 }, best: { ...(pr.best || {}), sales: (pr.best?.sales || 0) + 1, top: Math.max(pr.best?.top || 0, q.pay) } } } } }
    const g = mPayout(f2, q.pay, q.premium, `ต่อรองขาย${(x.lines || [{ k: x.k, qty: d.qty }]).map((ln) => `${itemName(ln.k)} ${ln.qty}`).join(' + ')} ชิ้นให้${MV.BUYERS[d.buyer].th}`, { key: 'deal' })
    sfx('levelup'); return { sold: true, ...q, qty: d.qty, k: x.k, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /** Lv10 shop: slots [{ k, qty, mode }] settle at once; unsold pieces return; one settlement a Bangkok day */
  const shopV3Open = (slots) => {
    const f = F(), today = todayBkk(); if (!hasShop(merchantLv(f.merchant?.xp)) || f.merchant?.shopDay === today || MR(f)) return null
    const P = MV.paramsOf(actProg(ACT(f), 'merchant').tracks), list = (slots || []).filter((x) => x?.k && x.qty > 0)
    if (!list.length || list.length > P.slots || new Set(list.map((x) => x.k)).size !== list.length || list.reduce((a, x) => a + Math.floor(x.qty), 0) > MV.SHOP_QTY) return null
    if (list.some((x) => !mTag(x.k) || !MV.MODES[x.mode] || (f.bag?.[x.k] || 0) < x.qty)) return null
    const m = MV.marketOf(today), res = MV.shopSettle(today, m, list.map((x) => ({ k: x.k, qty: Math.floor(x.qty), mode: x.mode, tag: mTag(x.k), B: mB(f, x.k) })))
    const bag = { ...f.bag }; let prem = mPrem(f), pay2 = 0, premium = 0
    for (const r of res) { bag[r.k] -= r.sold; if (!bag[r.k]) delete bag[r.k]; const c = MV.capPayout(r.proposed, r.base, prem); prem += c.premium; premium += c.premium; pay2 += c.pay; r.pay = c.pay; r.cut = c.cut }
    const g = mPayout({ ...f, bag }, pay2, premium, `ร้านของคุณขาย ${res.reduce((a, r) => a + r.sold, 0)} ชิ้น`, { key: 'shop', merchant: { shopDay: today } })
    sfx('coin'); return { res, pay: pay2, premium, xp: g.xp, tk: g.tk, xpOver: g.over, levelUp: g.levelUp }
  }
  /** spend tickets at the exchange; pick = a common material for the "pick" rewards */
  const exchangeTickets = (xid, pick) => {
    const x = EXCHANGE_BY_ID[xid], f = F(), t = f.tickets || {}
    if (!x || (t.bal || 0) < x.cost) return null
    const lk = x.limit ? limitKey(x.limit.per, weekKey(), todayBkk().slice(0, 7)) : null
    const used = lk && f.exch?.[xid]?.key === lk ? f.exch[xid].n : 0
    if (x.limit && used >= x.limit.n) return null
    let give = x.give, chest = null
    if (give.chest) { chest = chestRoll(`${xid}:${Date.now()}:${t.bal}`); give = chest.give }
    if (give.pick && !MS_COMMON.includes(pick)) pick = 'herb'
    const bag = { ...f.bag }
    for (const [k, v] of Object.entries(give.items || {})) bag[k] = (bag[k] || 0) + v
    if (give.pick) bag[pick] = (bag[pick] || 0) + give.pick
    const eq = give.eqShards ? { ...(f.eq || {}), shards: (f.eq?.shards || 0) + give.eqShards } : f.eq
    const exch = x.limit ? { ...(f.exch || {}), [xid]: { key: lk, n: used + 1 } } : f.exch
    const b = { ...(give.items || {}), ...(give.pick ? { [pick]: give.pick } : {}), ...(give.eqShards ? { '#shards': give.eqShards } : {}) }, c = { ...(give.fiat ? { fiat: give.fiat } : {}), ...(give.gold ? { gold: give.gold } : {}) }
    const deal = spendTickets(t, x.cost, weekKey(), { i: xid, ...(lk ? { l: lk, m: x.limit.n } : {}), ...(Object.keys(b).length ? { b } : {}), ...(Object.keys(c).length ? { c } : {}), ...(give.cosmetic ? { s: give.cosmetic } : {}) })
    const nf = { ...f, bag, eq, exch, tickets: deal.tickets }
    const d = fresh(), cos = give.cosmetic ? { cosmetics: { ...(d.cosmetics || {}), [give.cosmetic]: now() } } : {}
    pay(give.fiat || 0, give.gold || 0, { rid: deal.rid, icon: '🎟️', text: `แลกตั๋ว ${x.cost} ใบ: ${chest ? `หีบผจญภัย → ${chest.text}` : x.name}` }, { farm: nf, ...cos }); sfx(chest ? 'levelup' : 'coin')
    return { ok: true, chest }
  }
  /** grow a hired NPC one level with monster trophies + a little FIAT (npcQuest.js npcUpCost) */
  const upgradeNpc = (id) => {
    const d = fresh(), town = townOf(d), lv = town.npcLv?.[id] || 1
    if (!town.npcs?.[id] || lv >= NPC_MAX_LV) return false
    const c = npcUpCost(id, lv + 1), p = priceOf([c.fiat, 0], data)
    const f = { ...emptyFarm(), ...(d.farm || {}) }, bag = { ...f.bag }
    if (!haveAll(c.need, bag) || !afford(p)) return false
    for (const [k, v] of Object.entries(c.need)) bag[k] -= v
    pay(-p.fiat, 0, { icon: '🤝', text: `${NPC_BY_ID[id].name}ขึ้นขั้น ${lv + 1} (ใช้ของจาก${c.map.name})` }, { farm: { ...f, bag }, town: { ...town, npcLv: { ...(town.npcLv || {}), [id]: lv + 1 } } })
    sfx('levelup'); return true
  }
  /** hand in a workshop quest: the items leave the bag, the rewards arrive (skill points, potions, shards, materials) */
  // guild contracts (contracts.js): accept one of this week's offers, drop it, or hand it in when the kills are done
  const acceptContract = (offer) => { const f = F(); if (f.contract || (f.contractsTaken || {})[offer.id]) return false; saveFarm({ ...f, contract: acceptRecord(offer, f), contractsTaken: { ...(f.contractsTaken || {}), [offer.id]: 1 } }); return true }
  const dropContract = () => { const f = F(); if (!f.contract) return; saveFarm({ ...f, contract: null }) }
  const claimContract = () => {
    const d = fresh(), f = { ...emptyFarm(), ...(d.farm || {}) }, c = f.contract
    if (!c || contractProgress(c, f) < c.n) return false
    const bag = { ...f.bag }
    for (const [k, v] of Object.entries(c.items || {})) bag[k] = (bag[k] || 0) + v
    pay(c.fiat, 0, { icon: '📜', text: `สัญญากิลด์สำเร็จ: ${c.name} ล่า${ARCH[c.arch]?.name || ''} ${c.n} ตัว` }, { farm: tally(warm({ ...f, bag, contract: null, contractsDone: (f.contractsDone || 0) + 1 }, 'npc_guild'), 'quests', todayBkk()) })
    sfx('levelup'); return { heart: 'npc_guild', before: heartPts(d, 'npc_guild') }
  }
  const turnInQuest = (q) => {
    const d = fresh(), done = d.npcQuests || {}
    if (!q || done[q.id]) return false
    const f = { ...emptyFarm(), ...(d.farm || {}) }, bag = { ...f.bag }
    if (!haveAll(q.need, bag)) return false
    for (const [k, v] of Object.entries(q.need)) bag[k] -= v
    const nf = tally({ ...f, bag }, 'quests', todayBkk())
    let dF = 0, dG = 0
    const give = (r) => { for (const [k, v] of Object.entries(r)) {
      if (k === 'pts') nf.bonusPts = (nf.bonusPts || 0) + v
      else if (k === 'potion') nf.potions = (nf.potions || 0) + v
      else if (k === 'fiat') dF += v
      else if (k === 'gold') dG += v
      else if (k === 'card') addCard(nf, v)
      else bag[k] = (bag[k] || 0) + v
    } }
    give(q.reward)
    // weekly quests: one spin of the lucky wheel (a real random roll at hand-in; cheats don't touch it)
    const spin = q.slot ? spinWheel(q) : null
    if (spin) give(spin.gives)
    const rec = q.slot ? { at: now(), map: q.map, spin } : now()
    pay(dF, dG, { icon: '📜', text: `ส่งเควสต์: ${q.name}${spin ? ' · หมุนวงล้อ' : ''}` }, { farm: nf, npcQuests: { ...done, [q.id]: rec } }); sfx('levelup')
    const heart = askerOf(q.id, q.slot ? { map: q.map } : null) || q.giver
    return { spin, heart, before: heartPts(d, heart) }
  }
  /** weekly quest board: choose the map for a slot (until that slot is handed in) */
  const setQuestMap = (slot, mapId) => {
    const d = fresh(), wk = weekKey(), cur = d.wqPick?.week === wk ? d.wqPick : { week: wk }
    if ((d.npcQuests || {})[`wq_${wk}_${slot}`]) return false
    save({ wqPick: { ...cur, week: wk, [slot]: mapId } }); return true
  }
  const openDiscipline = (c) => {
    const f = F(); if ((f.chests || {})[c.key]) return null
    const L = chestLoot(c), bag = { ...f.bag }
    for (const [k, v] of Object.entries(L.mats)) bag[k] = (bag[k] || 0) + v
    bag.page = (bag.page || 0) + L.page; if (L.star) bag.star = (bag.star || 0) + L.star
    const gl = relicFx(f).rl_glasses || 0; L.points += gl
    pay(L.fiat, 0, { icon: '🎁', text: `เปิดหีบวินัย: ${c.name}` }, { farm: { ...f, bag, bonusPts: (f.bonusPts || 0) + L.points, chests: { ...(f.chests || {}), [c.key]: now() } } }); sfx('levelup')
    return L
  }
  const setEquip = (patch) => save({ equip: { ...(fresh().equip || {}), ...patch } })
  /** record a change of the habit FIAT boost (gym, outfits) from today on (town.js boostedHabitFiat); the first record keeps all earlier days as they are */
  const boostDue = () => { const log = data.boostLog || []; return !log.length || log[log.length - 1][1] !== (rpg.town.habitBoost || 0) }
  const syncBoost = () => {
    const log = fresh().boostLog || [], pct = rpg.town.habitBoost || 0, last = log[log.length - 1], day = todayISO()
    if (last && last[1] === pct) return
    save({ boostLog: !last ? [['0000-00-00', pct]] : last[0] === day ? [...log.slice(0, -1), [day, pct]] : [...log, [day, pct]] })
  }
  const toggleDeco = (id) => { const off = { ...(fresh().decoOff || {}) }; off[id] = !off[id]; save({ decoOff: off }) }

  // idle hunting: the party spends stamina by itself — every 8 s while you watch the hunt, about every 5 min otherwise,
  // and on return it catches up the time away in one go (still limited by stamina)
  // V2 (spec ch. 12): game loops run for any save with game history or money records; never gated on transactions alone
  const gameOn = v.txns.length > 0 || (rpg.farm?.runs || 0) > 0 || Object.keys(rpg.farm?.dex || {}).length > 0
  useEffect(() => {
    const tick = () => {
      const st = useStore.getState(), nowMs = Date.now()
      const live = IDLE_LIVE_MS / (st.ui.cheatView?.speed || 1) // สูตรดูอย่างเดียว: the watched hunt plays faster, stamina per fight unchanged
      if ((st.session && !st.pulled) || !gameOn || nowMs - IDLE_LOCK.t < Math.min(6000, live - 500)) return
      const r = R.current
      if (!r) return
      if (!r.farm.hourly?.at) { r.setFarm({ hourly: { at: new Date(nowMs).toISOString(), bank: 0 } }); return } // the hourly clock starts now
      if (r.eqMarketDue()) r.eqMarketRun() // the stall sells by the hour, even with no stamina
      if (r.boostDue()) r.syncBoost() // a gym/outfit change boosts habit FIAT from today on
      if (r.farm.walk?.on) { if (nowMs >= r.farm.walk.on.to) r.walkSettle(); return } // he is out himself (or was: his time is taken out of the clocks first)
      if (r.farm.camp?.on) { if (nowMs - CAMP_TICK.t >= 60e3) { CAMP_TICK.t = nowMs; IDLE_LOCK.t = nowMs; r.farmFight(1) } return } // camping: rest and work run on the clock, not on stamina
      if (r.staminaLeft <= 0) return
      IDLE_LOCK.t = nowMs
      const f = r.farm, lastMs = f.idleAt ? new Date(f.idleAt).getTime() : nowMs - IDLE_AWAY_MS
      const gap = nowMs - lastMs, watching = !!st.ui.huntOpen && document.visibilityState === 'visible'
      if (gap >= 2 * IDLE_AWAY_MS) r.farmFight(Math.min(r.staminaLeft, Math.floor(gap / IDLE_AWAY_MS)), f.idleAt || new Date(lastMs).toISOString())
      else if (gap >= (watching ? live : IDLE_AWAY_MS)) r.farmFight(1)
    }
    const first = setTimeout(tick, 1500), id = setInterval(tick, 1000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [gameOn]) // eslint-disable-line

  // town raids happen in the background; resolve the ones whose time has come (today and yesterday), keep 7 days of log
  // milestone cards (cards.js CARD_PITY): wins counted before the update count too, so grant what is owed once the save is in
  const pulledNow = useStore((x) => x.pulled)
  useEffect(() => {
    const run = () => {
      const st = useStore.getState()
      if (st.session && !st.pulled) return
      const f = F(), ids = [...new Set([...Object.keys(f.dex || {}), ...Object.keys(f.glowDex || {})])], got = pityCards(f, ids)
      // a new week pays tickets still owed from one-time rewards (missions.js settleTickets)
      const wk = weekKey(); if (f.tickets?.pend?.length && f.tickets.week !== wk) { f.tickets = settleTickets(f.tickets, wk); if (!got.length) { saveFarm(f); return } }
      if (!got.length) return
      f.pityNote = [...(f.pityNote || []), ...got.map((c) => ({ ...c, at: Date.now() }))].slice(-40)
      saveFarm(f)
    }
    run(); const id = setInterval(run, 10 * 60e3); return () => clearInterval(id)
  }, [pulledNow]) // eslint-disable-line
  useEffect(() => {
    const run = () => {
      const st = useStore.getState()
      if ((st.session && !st.pulled) || !gameOn) return
      const f = F(), seen = new Set((f.raids || []).map((r) => r.id)), nowIso = new Date().toISOString().slice(0, 16)
      const due = [addDaysISO(todayISO(), -1), todayISO()].flatMap((d) => raidsOf(d, st.session?.user?.id || '')).filter((r) => !seen.has(r.id) && new Date(r.at).toISOString().slice(0, 16) <= nowIso)
      if (!due.length) return
      const nf = { ...f, bag: { ...f.bag }, dex: { ...f.dex } }
      const towerLv = (rpg.town.plots || []).find((p) => p?.type === 'tower')?.lv || 0
      const sfx0 = shadowFx(f), ctx = { power: rpg.power, level: rpg.level, realmTier: rpg.realm.tier, towerLv, fx: { ...sfx0, shadowRaid: (sfx0.shadowRaid || 0) + (rpg.town?.policy?.raid || 0) + frontBonus(f) } } // + weekly guard policy (weekly.js)
      const res = due.map((r) => defendRaid(nf, r, ctx))
      const keep = addDaysISO(todayISO(), -7)
      nf.raids = [...(f.raids || []), ...res].filter((r) => r.at.slice(0, 10) >= keep).slice(-40)
      const pr = res.flatMap((r) => r.pity || []); if (pr.length) nf.pityNote = [...(f.pityNote || []), ...pr.map((c) => ({ ...c, at: Date.now() }))].slice(-40)
      saveFarm(nf)
    }
    run(); const id = setInterval(run, 10 * 60e3); return () => clearInterval(id)
  }, [gameOn, rpg.level]) // eslint-disable-line

  // growth album: this month's picture of you, refreshed once a day (the last one of a month stays as its page)
  useEffect(() => {
    const st = useStore.getState()
    if ((st.session && !st.pulled) || !gameOn) return
    const d = fresh(), mkNow = monthKey(todayISO()), cur = (d.album || {})[mkNow]
    if (cur && cur.day === todayISO()) return
    put('rpg', { ...d, id: 'rpg', album: { ...(d.album || {}), [mkNow]: { day: todayISO(), ...albumSnap(rpg, v.summary) } } })
  }, [todayISO(), rpg.level, gameOn]) // eslint-disable-line

  // keep milestones (achievements, party joins, level-ups, realms) so they show in the adventure log
  useEffect(() => {
    const d = fresh()
    const now = new Date().toISOString()
    const patch = {}
    if (rpg.newlyUnlocked.length) { patch.unlocked = { ...(d.unlocked || {}) }; rpg.newlyUnlocked.forEach((id) => { patch.unlocked[id] = now }); if (d.unlocked) rpg.newlyUnlocked.forEach((id) => { const a = rpg.achievements.find((x) => x.id === id); if (a) moment({ kind: 'medal', key: `ach:${id}`, items: [{ px: a.px, icon: a.icon, name: a.name, sub: a.desc }] }) }) }
    // free curriculum rewards: graduation outfits (degree 1 / doctorate) and language shadows (degree 3)
    const got = (id) => rpg.achievements.some((a) => a.id === id && (a.unlockedAt || a.ready))
    const owned = { ...(d.owned || {}) }, shadows = { ...(d.farm?.shadows || {}) }
    let ow = false, sw = false
    for (const lang of COURSE_LANGS) {
      if (got(`deg_${lang}1`) && !owned[`grad_${lang}`]) { owned[`grad_${lang}`] = now; ow = true }
      if (got(`deg_${lang}3`) && !shadows[`sh_${lang}`]) { shadows[`sh_${lang}`] = now; sw = true }
    }
    if (got('deg_doctor') && !owned.grad_doctor) { owned.grad_doctor = now; ow = true }
    if (ow) patch.owned = owned
    if (sw) patch.farm = { ...(d.farm || {}), shadows }
    if (rpg.newlyJoined.length) { patch.joined = { ...(d.joined || {}) }; rpg.newlyJoined.forEach((id) => { patch.joined[id] = now }) }
    if (!d.econStart) patch.econStart = now
    if (d.gems && !d.gemsMigrated) { patch.fiat = (d.fiat || 0) + d.gems * GEM_TO_FIAT; patch.gemsMigrated = d.gems; patch.gems = 0; patch.econLog = [...(d.econLog || []), { at: now, icon: '💱', text: `แปลงเจมเดิม ${d.gems} เป็น FIAT`, fiat: d.gems * GEM_TO_FIAT }] }
    if (!d.maxLevel) patch.maxLevel = rpg.level
    else if (rpg.level > d.maxLevel) { moment({ kind: 'level', key: `lv:${rpg.level}`, lv: rpg.level, name: rpg.title }); patch.maxLevel = rpg.level; patch.levels = [...(d.levels || []).slice(-40), { lv: rpg.level, at: now }] }
    if (d.tier === undefined) patch.tier = rpg.realm.tier
    else if (rpg.realm.tier !== d.tier) { if (rpg.realm.tier > d.tier) moment({ kind: 'rank', key: `tier:${rpg.realm.tier}`, e: rpg.realm.emoji || '🏰', name: rpg.realm.name, sub: 'การเงินของคุณเติบโตขึ้นอีกขั้น' }); patch.tier = rpg.realm.tier; patch.realms = [...(d.realms || []).slice(-20), { name: rpg.realm.name, at: now, down: rpg.realm.tier < d.tier }] }
    if (rpg.act.free && !d.act2At) patch.act2At = now
    // a land that opened since the last visit is shown once; the first time ever only writes down what is open already
    const st0 = useStore.getState(); if (!st0.session || st0.pulled) { const open = rpg.openLands || [], seen = d.landsSeen; if (!seen) patch.landsSeen = open; else { const neu = open.filter((m) => !seen.includes(m)); if (neu.length) { patch.landsSeen = [...seen, ...neu]; for (const m of neu.slice(-2)) moment({ kind: 'land', key: `land:${m}`, map: m, name: MAP_BY_ID[m]?.name || '' }) } } }
    if (v.summary.net > (d.peakNet || 0) + 1) patch.peakNet = Math.round(v.summary.net)
    if (Object.keys(patch).length) save(patch)
  }, [rpg.newlyUnlocked.join(), rpg.newlyJoined.join(), rpg.level, rpg.realm.tier, rpg.act.free, (rpg.openLands || []).join(), Math.round(v.summary.net / 1000)]) // eslint-disable-line

  const api = {
    ...rpg, vault: v, fiat, gold, chestReady, openChest, buy, shopPrice, caravan, buyCaravan, setEquip, boostDue, syncBoost, toggleDeco, decorPrice, saleOff, chestCount: data.chestCount || 0,
    campToggle, campWork,
    eqList, eqUnlist, eqMarketDue, eqMarketRun, eqShop, buyEq,
    equip, equipMany, unequip, eqLock, eqLockLine, eqReroll, eqUpgrade, eqImmortal, eqSalvage, eqSell, eqMuseum, eqAuto,
    setQuestMap, inflation: inflationMult(data), afford, buildPrice, build, upgrade, demolish, hallPrice, upgradeHall, landPrice, upgradeLand, setCheat: (patch) => save({ cheat: { ...(fresh().cheat || {}), ...patch } }), landReady: (() => { const p = landPrice(); return !!p && afford(p) })(), hire, dismiss, upgradeNpc, turnInQuest, acceptContract, dropContract, claimContract, buyDecor,
    collectReady, collect, collectDays, collectAmount, claim, exchange, exchangeRate: exchangeRate(data), exchangedThisWeek, econData: data,
    bdayReady, claimBirthday, album: data.album || {}, farmFight, setFarm, handCtx, requestFiat, heartLv, walkSave, walkTake, walkAway, walkLeave, walkSettle, keepBoss, walkWin, walkRan, walkUse, walkFire, walkHold, walkGather, walkFind, walkEscort, walkCraft, costumeCut, costumeWear, walkIdle, questHand, questGift, ringAwake, benchDo, benchCtx, benchRun, raidRun, heistRun, claimGift, feastSeen, answerLetter, keepShow, benchDrink, benchClaims, benchClaim, benchGear, petRunUse, petWant, petHappy, petSnack, learnMastery, setMasteryBranch, learnCourse, setCourse, researchUp, startMission, answerEvent, claimMission, campStart, campMove, campClaim, modeLaunch, modeEnd, modeTeam, modeClaim, bossPeek, craftV3Start, siegeV3Start, arcadeRecord, ringStart, ringInvite, ringTeam, ringFeed, ringHabit, ringGlow, ringFight, aqMove, aqUp, aqDecor, aqFeed, pondGiant, herbCross, herbCrossTake, flowerShow, bossV3Start, tourneyV3Start, trailV3Start, retireLegacy, claimMission, boardV3Start, boardV3Answer, boardV3Emergency, boardV3Claim, cpV3Start, cpV3Leave, cpV3Turn, reviewToday, cpV3Rewind, cpV3Hint, cpV3GiveUp, merchV3Start, merchV3Act, merchV3Settle, shopV3Open, merchPremLeft: () => MV.PREMIUM_WEEK - mPrem(F()), merchQuote: (k) => ({ B: mB(F(), k), tag: mTag(k) }), cpV3State: () => cpV3State(), openMapIds: () => openMapsNow().map((m) => m.id), ownedPets: ownedPetsNow, busyAgents: () => busyWho(F()), shopSell, fishCast, cookFish, herbBuy, herbCare, herbHarvest, gardenV3Plant, gardenV3Care, gardenV3Harvest, herbSell, herbEquip, pondZone, pondCast, fishV3Start, fishV3Bite, fishV3Hook, fishV3Reel, fishV3Quit, actUpgradeTrack, pondSell, pondRelease, pondTank, pondCook, pondBreed, pondNursery, exchangeTickets, saveBuild, loadBuild, huntOpen, huntGuess, bossTry, scoutGo, cardPuzzle, cpStart, cpTurn, cpGiveUp, duelStarter, duelBegin, duelFinish, duelDecline, duelLeagueClaim, duelBuyPack, duelBuyPreset, duelCraft, duelSaveDeck, duelSetActive, duelDeleteDeck, workshopSubmit, campExpedition, kingdomDefend, sparStart, sparMove, setPolicy, fulfillRequest, buildProject, buyGoldItem, legacyGive, setShowcase, openRune, recarveRune, trainShadow, trainPet, buyTraining, scribe, startExpedition, claimExpedition, holdEvent, makeRelic, wearRelic, rankUp, enhance, combineShards, buyShadow, wearShadow, setFront, sellItems, craft, cardShopToday, buyCard, sellCard, cardFx: cardFx(rpg.farm), openDiscipline,
    markNoSpend, noSpendReward, canNoSpendOn, markNoSpendOn, spentOn, markStorySeen, chooseMonthBoss, markMonthSeen,
  }
  R.current = api
  return api
}

const CHEST_TIPS = [
  'จ่ายบัตรเต็มจำนวนก่อนวันครบกำหนด = ไม่เสียดอกเลยสักบาท',
  'กันเงินจ่ายหนี้ไว้ก่อน แล้วค่อยใช้ส่วนที่เหลือ',
  'ค่าใช้จ่ายเล็ก ๆ ทุกวัน รวมกันทั้งเดือนอาจเท่าค่าโทรศัพท์',
  'ลงทุนสม่ำเสมอทุกเดือน (DCA) สำคัญกว่าจับจังหวะตลาด',
  'เงินสำรองฉุกเฉิน 3–6 เดือนของรายจ่าย คือโล่ที่ดีที่สุด',
  'เช็ก Subscription ที่ไม่ได้ใช้ ยกเลิกได้ = ได้เงินคืนทุกเดือน',
  'ก่อนซื้อของชิ้นใหญ่ ลองรอ 48 ชั่วโมงก่อนตัดสินใจ',
  'ผ่อน 0% ยังกินวงเงินบัตร อย่าให้ยอดรวมเกินที่จ่ายไหว',
]

/** Compare a snapshot with what this device last displayed → battle events to replay. */
export function diffEvents(prev, snap, bosses) {
  if (!prev) return []
  const ev = []
  for (const b of bosses) {
    const before = prev.owed?.[b.id]
    if (before === undefined) continue
    const d = round2(before - b.hp)
    if (d > 0) ev.push({ type: 'hit', boss: b.id, amount: d, kill: b.hp <= 0 })
    if (d < 0) ev.push({ type: 'heal', boss: b.id, amount: -d })
  }
  if (prev.inv !== undefined && snap.inv > prev.inv + 0.5) ev.push({ type: 'skill', member: 'mage', skill: snap.inv - prev.inv >= 5000 ? 'meteor' : 'fireball', amount: round2(snap.inv - prev.inv) })
  if (prev.res !== undefined && snap.res > prev.res + 0.5) ev.push({ type: 'skill', member: 'healer', skill: 'shield', amount: round2(snap.res - prev.res) })
  if (prev.inc !== undefined && snap.inc > prev.inc) ev.push({ type: 'skill', member: 'healer', skill: 'heal' })
  if (prev.sav !== undefined && snap.sav > prev.sav + 0.5) ev.push({ type: 'skill', member: 'mage', skill: 'bless', amount: round2(snap.sav - prev.sav), text: `ร่ายเวทออม +${Math.round(snap.sav - prev.sav).toLocaleString()}` })
  for (const id of snap.party || []) if (prev.party && !prev.party.includes(id)) ev.push({ type: 'join', member: id })
  if (snap.level > (prev.level || 0) && prev.level) ev.push({ type: 'levelup', level: snap.level })
  for (const id of snap.ach || []) if (!(prev.ach || []).includes(id)) ev.push({ type: 'achievement', id })
  return ev
}
