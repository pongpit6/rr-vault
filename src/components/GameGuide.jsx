/* ตำราเกม: the in-app handbook. Open from Settings → เกม, the "?" in the game header, or a "?" on a card (deep link to a section).
 * Every number is read from the game's own constants, so a rebalance updates the book by itself; "ของคุณตอนนี้" boxes show the
 * player's live values. tests/check-guide.mjs checks that the numbers match the code. */
import { En, EnTitle } from './EnTitle'
import { NEED as RING_NEED, FEEDS as RING_FEEDS, HABIT_XP as RING_HABIT, CHAMP_TICKETS as RING_TICKETS, HEART_FX } from '../lib/ring'
import * as BN from '../lib/bench'
import { TREES, NODE_COST } from '../lib/starTree'
import { GAME_NAME } from '../lib/gameNames'
import { NM_LEVEL, NM_STARS, NM_BOSS_AFTER, NM_LAWS, nmLaw } from '../lib/nightmare'
import { STANCE_BY_ID as NM_ST, STAT_TH as NM_STAT } from '../lib/combatStats'
import { WAYS, KEEP_LIST, LETTERS } from '../lib/expedition'
import { LAWS as HEIST_LAWS, LANDS as HEIST_LANDS } from '../lib/play/sneak'
import { HEART_AT } from '../lib/hearts'
import * as WFI from '../lib/walk/field'
import { FETCH } from '../lib/walk/pet'
import { SETS as COSTUMES, SET_IDS as COS_IDS, PRICE as COS_PRICE } from '../lib/costumes'
import * as HURT from '../lib/walk/hurt'
import * as WFT from '../lib/walk/fight'
import { MAPS as WMAPS, VENT as WVENT } from '../lib/walk/lands'
import { BRAINS as WBR, TIPS as WTIPS, STAMP as WSTAMP, PAIRS as WPAIRS } from '../lib/walk/mons'
import { MAPS as FARM_MAPS, MON_BY_ID as WMON } from '../lib/farmData'
import { CRAFTS as WCRAFTS } from '../lib/walk/craft'
import { WORKS } from '../lib/questBook'
import { FEAST_FROM, FEAST_AUTO } from '../lib/feast'
import { useEffect, useMemo, useRef, useState, useContext } from 'react'
import { createPortal } from 'react-dom'
import { useGuide } from './guideStore'
import { useRpg, PHASE_STAMINA, LIFE_ACH, REALMS } from '../lib/rpg'
import { LUCK_PP, ENERGY_PTS, STAMINA_BASE, happyBonusChance, IDLE_LIVE_MS, IDLE_AWAY_MS, MAP_MODES, RARE_ODDS, LOOT, SHARDS_PER_GOLD, HUNT_XP_KIND, TREE, ENH, ENH_FX, SHADOW_SLOT_LV, relicSlots, rankCost, BOSS_KEEP } from '../lib/farm'
import { INFLATION, INFLATION_CAP, BUILDINGS, HALL, NPCS, LAND, EXCHANGE_WEEKLY, COLLECT_DAYS_MAX, HOUSE_RENT, NPC_MAX_LV, GEM_TO_FIAT } from '../lib/town'
import { PROSPER_TIERS, PROSPER_STEP, PROSPER_MAX_PCT, LEGEND_STAMINA } from '../lib/prosperity'
import { LIFE_BUFF, AREAS, PART_NAME } from '../lib/growth'
import { PET_JOY, PET_PERK, PET_STAGE_MULT, MEMBERS, GEAR_TIERS, SHOP } from '../lib/party'
import { ABILITY, CARD_MAX, CARD_DROP, GLOW_CARD, SELL_RATE } from '../lib/cards'
import { MASTERY, MASTERY_FX, MASTERY_NAME, WQ_SLOTS, WQ_SLOT_NAME, WQ_ITEMS, WQ_FIAT, WHEEL, wheelOdds, AUTO_WIN, REWARD_NAME, rewardText } from '../lib/npcQuest'
import { LEGENDS, LEGEND_TIERS, AWAKE_NEED } from '../lib/legend'
import { PARALLEL, UNISON } from '../lib/parallel'
import { PHASES, FIN_DEFAULTS, monthsText } from '../lib/waterfall'
import { NIGHT } from '../lib/timeOfDay'
import * as EQM from '../lib/equip'
import { ROUTINES, perkAt, LS_MAX, LS_XP, LS_TOTAL, CAMP_SUP_DAYS, WORK_DAY, REST_H, REST_SLEEP_H, REST_DAY_MAX } from '../lib/camp'
import { MATS as MATS_, MON_TIER_K } from '../lib/farmData'
import { BLOWS } from '../lib/forge'
import { EQ_ITEMS, EQ_DROP, RARITY as EQ_RARITY, UPGRADE as EQ_UP, IMMORTAL as EQ_IMM, EQ_OPTS as EQ_OPTIONS, SHOP_RATE as EQ_SHOP, MUSEUM_PCT as EQ_MUS, MUSEUM_CAP as EQ_MUS_CAP, POWER_PER_PT as EQ_PPT, EQ_POWER_CAP as EQ_CAP, KIND_WEIGHT, KIND_NAME, INNATE, SETS, EQ_LUCK } from '../lib/equip'
import { X, Search } from 'lucide-react'
import { DUEL_MANA, DUEL_ROUNDS, DUEL_WIN_AT, DUEL_DECK, DUEL_HAND, DUEL_CHAIN, DUEL_QUESTS, DUEL_GEAR, DUEL_MIN_UNITS, COIN_WIN, COIN_LOSS, COIN_FIRST_WIN, FULL_MATCHES, MAX_MATCHES, PACK_PRICE, PRESET_PRICE, KEEP } from '../lib/duel/rules'
import { DUELISTS } from '../lib/duel/npcs'
import * as HF from '../lib/herbFish'
import { RANKS as LEAGUE_RANKS, LEAGUE_DAY, PTS as LEAGUE_PTS, REWARD_MIN as LEAGUE_MIN } from '../lib/duel/league'
import { GAME_TABS, GAME_SUBS, TAB_LABEL, TAB_TH, SUB_TH } from '../lib/gameRoutes'
import { basePower, SOFT_FULL, SOFT_REST, SHADOW_CAP, PTS_FULL, PTS_REST } from '../lib/power'
import { CONTRACT_SIZES } from '../lib/contracts'
import { itemName, TREE_BY_ID } from '../lib/farm'
import { MASTERY as SKILL_MASTERY, MASTERY_COST, MASTERY_LV, ACADEMY } from '../lib/mastery'
import { RESEARCH_COST, RESEARCH_GATE } from '../lib/research'
import { TICKET_WEEK, EXCHANGE as MS_EXCHANGE } from '../lib/missions'
import { POLICIES, REQUEST_QTY, REQUEST_MARKUP, ROUTE_XP } from '../lib/weekly'
import { BUILD_SLOTS, BUILD_SLOTS_INSTITUTE } from '../lib/legacy'
import { PROJECTS, GOLD_ITEMS, LEGACY_WEEK, LEGACY_TIERS, LEGACY_ETERNAL } from '../lib/legacy'
import { RUNE_SOCKETS, RUNE_OPEN, RUNE_RECARVE, RUNE_KINDS, runeText, SHADOW_TRAIN, SHADOW_TRAIN_ACTIVE, PET_TRAIN, tierText, FRONT_SLOTS, FRONT_PCT } from '../lib/drill'
import * as SG from '../lib/activities/siege'
import * as TR from '../lib/activities/trail'
import * as CR from '../lib/activities/craft'
import * as TN from '../lib/activities/tourney'
import * as BS from '../lib/activities/boss'
import * as CPZ from '../lib/activities/cardpuzzle'
import * as GBD from '../lib/activities/board'
import * as LH from '../lib/land/herd'
import * as LC from '../lib/land/crew'
import * as LB from '../lib/land/book'
import { WARP } from '../lib/walk/lands'
import { COMMANDS as WCOMMANDS } from '../lib/walk/monsWorld'
import { FX as WFX, PARTS as WPARTS, BODY, LIT, EXPOSE } from '../lib/walk/parts'
import { QUARRY as WQ } from '../lib/walk/quarry'
import { STEPS as WSTEPS, EACH as WEACH } from '../lib/walk/fireside'
import { PLACES as WPLACES, PLAY_WITH as WPLAY } from '../lib/walk/town'
import { RECIPES as LWORK, BATCH as LBATCH } from '../lib/land/works'
import { FAIR as LFAIR, NEED as LNEED, PLACE as LPLACE } from '../lib/land/fair'
import { SEASONS as LSEA, likes as llikes } from '../lib/land/season'
import { SADDLE as LSADDLE } from '../lib/land/deeds'
import { CROPS as LCROPS, VEG as LVEG, span as lspan, cropOf as lcrop } from '../lib/land/crops'
import { LOTS as LLOTS, HOUSE as LHOUSE } from '../lib/land/things'
import { DISHES as LDISH } from '../lib/land/kitchen'
import { MERCHANT_XP, PERKS as M_PERKS } from '../lib/merchant'
import { MAPS as MAPS_G, BOSS_AFTER } from '../lib/farmData'
import { FULL as LIFE_FULL } from '../lib/mapLife'
import { NPC_SERVICE, FESTIVAL_KEEPSAKE } from '../lib/services'
const NPC_NAME_TH = { guard: 'ทหารยาม', bard: 'นักกวี', smith: 'ช่างตีเหล็ก', banker: 'นักเวทนายธนาคาร', baker: 'คนทำขนมปัง', fisher: 'ชาวประมง' }
import { V2_CAP, TRAIN, TRAIN_DAYS, TRAIN_PRICE, SCRIBE, EXPEDITION, EVENTS } from '../lib/services'
import { PT_VALUE, PT_MAX, MATCH_CAP, STANCES, STANCE_RIGHT, STANCE_WRONG, RESEARCH_KILLS } from '../lib/combatStats'
import { Emo, PxIcon } from './px'
import { GameSkin } from './ui'
import { GAME_CARDS, ACT_INFO } from '../lib/gameMap'
import { GAME_TH } from '../lib/chase'
import { Dots } from './Dots'

const pct = (x, d = 1) => `${+(x * 100).toFixed(d)}%`
const n = (x) => Number(x).toLocaleString()

/** tickets by medal of an activity: ทอง 6 · เงิน 4 · ทองแดง 2 · ไม่ได้เหรียญ 1 */
const medals = (R) => `ทอง ${R.gold.tickets} · เงิน ${R.silver.tickets} · ทองแดง ${R.bronze.tickets} · ไม่ได้เหรียญ ${R.none.tickets}`

/* ---------- small building blocks ---------- */
const P = ({ children }) => <div className="text-sm leading-relaxed text-slate-700"><Dots min={120}>{children}</Dots></div>
const Ul = ({ items }) => <ul className="list-disc pl-5 text-sm leading-relaxed text-slate-700 space-y-0.5">{items.filter(Boolean).map((x, i) => <li key={i}><Dots min={120}>{x}</Dots></li>)}</ul>
function Tbl({ head, rows }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-xs border-collapse">
      <thead><tr>{head.map((h) => <th key={h} className="text-left font-semibold text-slate-600 bg-slate-50 border-b border-slate-200 px-2 py-1.5">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-slate-100">{r.map((c, j) => <td key={j} className="px-2 py-1.5 align-top">{c}</td>)}</tr>)}</tbody>
    </table></div>
  )
}
/** the player's own numbers for this topic */
const Me = ({ children }) => <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900" data-testid="guide-me"><b>ของคุณตอนนี้ · </b>{children}</div>
const Tip = ({ children }) => <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"><PxIcon name="Lightbulb" size={14} className="-mt-0.5 mr-1" />{children}</div>

/* ---------- the book: chapters → sections. kw = extra words for search ---------- */
export const GUIDE = [
  { id: 'start', title: 'Getting Started', th: 'เริ่มเล่น', icon: 'Sprout', sections: [
    { id: 'what', h: 'About the Game · เกมนี้คืออะไร', kw: 'แนวคิด หลักการ ชีวิตจริง', body: () => <>
      <P>ใน LifeQuest <b>ยิ่งคุณดูแลเงินและทำนิสัยดีในชีวิตจริง ปาร์ตี้และเมืองยิ่งโต</b> แค่บันทึกสิ่งที่ทำในแต่ละวัน ปาร์ตี้จะออกล่ามอนสเตอร์ให้เอง แล้วคุณค่อยกลับมารับของและเลือกว่าจะพัฒนาอะไรต่อ</P>
      <Ul items={['บันทึกรายรับรายจ่ายและนิสัยในชีวิตจริง เช่น อ่านหนังสือ ออกกำลังกาย แล้วจะได้ EXP พลังกาย และแต้มวินัย', 'ปาร์ตี้ใช้พลังกายออกล่ามอนสเตอร์เองอัตโนมัติ ได้ FIAT ของประจำตัวมอน และวัสดุ', 'ใช้ FIAT เพื่อพัฒนาเมือง จ้าง NPC และตีบวกอุปกรณ์ ส่วน GOLD หายาก เก็บไว้ใช้กับของระดับสูง', 'หนี้จริงคือบอส จ่ายหนี้ทุกครั้งเท่ากับโจมตีบอส ส่วนมูลค่าสุทธิจริงเป็นตัวกำหนดดินแดนที่คุณอยู่']} />
    </> },
    { id: 'loop', h: 'Your Day · วันหนึ่งเล่นยังไง', kw: 'ขั้นตอน รายวัน', body: () => <Ul items={['เริ่มวันด้วยการบันทึกรายการเงิน แล้วกดนิสัยที่ทำสำเร็จ', 'เปิดหีบรายวัน และกด "เก็บ" รายได้เมือง (สะสมได้สูงสุด ' + COLLECT_DAYS_MAX + ' วัน)', 'ให้ปาร์ตี้ออกล่าเอง เมื่อเปิดดูเกมจะสู้ทุก ' + IDLE_LIVE_MS / 1000 + ' วินาที เมื่อปิดแอปจะล่าราว ' + IDLE_AWAY_MS / 60000 + ' นาทีต่อครั้ง', 'ปุ่มไหนเป็นสีเขียวแปลว่าทำได้แล้ว เช่น ขายของ ส่งเควสต์ อัปสกิล หรือพัฒนาเมือง']} /> },
    { id: 'tabs', h: 'Menus · แท็บในเกมอยู่ตรงไหน', kw: 'แท็บ เมนู หา ตลาด ผจญภัย คลังสะสม ภาพรวม', body: () => <Tbl head={['แท็บ', 'ข้างในมี']} rows={GAME_TABS.map((t) => [`${TAB_LABEL[t]} (${TAB_TH[t]})`, GAME_SUBS[t].map(([k, l]) => `${l}: ${SUB_TH[`${t}.${k}`]}`).join(' · ')])} /> },
    { id: 'colors', h: 'Button Colors · สีของปุ่ม', kw: 'เขียว เทา ทอง', body: () => <Ul items={['เขียว — พร้อมทำได้เลย', 'เทา — ยังไม่พร้อม ระบบจะบอกว่าขาดอะไร (เช่น "ขาดหมึก 1")', 'ทอง — ทำสำเร็จแล้วหรือถึงขั้นสูงสุด']} /> },
  ] },
  { id: 'stats', title: 'Core Stats', th: 'ค่าหลัก', icon: 'BarChart3', sections: [
    { id: 'xp', h: 'EXP & Levels · EXP และเลเวลของปาร์ตี้', kw: 'ประสบการณ์ level', body: ({ rpg }) => <>
      <P>เลเวลของปาร์ตี้เติบโตจาก <b>สิ่งที่คุณทำในชีวิตจริงเท่านั้น</b> เช่น บันทึกรายการ ทำนิสัย อ่านหนังสือ ลงทุน ชำระหนี้ และความสำเร็จ ส่วนเลเวลการล่าของสมาชิกแต่ละคนจะเพิ่มจาก EXP ที่ได้ตอนล่า คิดจาก (ระดับแผนที่ + 1) × ชนิด (ธรรมดา ×{HUNT_XP_KIND.normal} หัวหน้า ×{HUNT_XP_KIND.elite} บอส ×{HUNT_XP_KIND.boss}) และตัวเรืองแสง ×2</P>
      {rpg && <Me>เลเวล {rpg.level}</Me>}
    </> },
    { id: 'stamina', h: 'Stamina · พลังกาย', kw: 'stamina พลัง วินัย แต้ม รายชั่วโมง ความสุข Phase', body: ({ rpg }) => <>
      <P>การล่า 1 ครั้งใช้พลังกาย 1 แต้ม พลังกายรายวัน = ฐาน {STAMINA_BASE} + แต้มวินัยของวันนี้ (+ บัฟอื่น ๆ) เริ่มนับใหม่ทุกเที่ยงคืน และยังได้พลังกายเพิ่มอีกชั่วโมงละ 1 เก็บไว้ในคลังรายชั่วโมง (เมืองยิ่งมีความสุข ยิ่งมีโอกาสได้เพิ่มอีก ดูบท "เมือง")</P>
      <Tbl head={['วินัยวันนี้', 'แต้ม']} rows={ENERGY_PTS.map(([, name, pts]) => [name, `+${pts}`])} />
      <P>บัฟพลังกายรายวันอื่น ๆ: ขั้นการเงิน {PHASE_STAMINA.slice(2).map((v, i) => `P${i + 2} +${v}`).join(' · ')} · ระดับเมือง {LAND.slice(1).filter((l) => l.stamina).map((l) => `L${l.lv} +${l.stamina}`).join(' · ')} · ความรุ่งเรืองขั้น{PROSPER_TIERS[2].name} +{LEGEND_STAMINA} · {PET_PERK.pet_piggy.name} (สัตว์เลี้ยง) {PET_PERK.pet_piggy.what(PET_PERK.pet_piggy.base)}</P>
      {rpg?.energy && <Me>พลังกายรายวัน {rpg.energy.stamina} แต้ม · มานา {rpg.energy.mana}</Me>}
    </> },
    { id: 'mana', h: 'Mana · มานา', kw: 'mana สกิล', body: () => <P>มานาถูกใช้เมื่อสกิลแบบ “สุ่ม” ทำงาน แต่ละวันได้มานา = แต้มวินัย ÷ 2 + 3 เพิ่มได้อีกจากฝุ่นเรืองแสง ทหารเงา การ์ดมานา และเต่า</P> },
    { id: 'money', h: 'Currencies · FIAT, GOLD และเศษทอง', kw: 'เงิน ทอง gold fiat shard เงินเฟ้อ แลก', body: ({ rpg }) => <>
      <Ul items={['FIAT คือเงินหลักของเมือง ได้จากการออกล่า ขายของ รายได้เมือง และความสำเร็จ', `GOLD หายาก ล่ามอนไม่ได้ GOLD โดยตรง ได้แค่ "เศษทองคำ" (${SHARDS_PER_GOLD} เศษ = 1 GOLD) แลก FIAT เป็น GOLD ได้สัปดาห์ละ ${EXCHANGE_WEEKLY}`, `เงินเฟ้อ: ราคาที่จ่ายด้วย FIAT ขึ้น ${INFLATION * 100}% ทุกเดือน สูงสุด +${Math.round((INFLATION_CAP - 1) * 100)}% · GOLD ไม่เฟ้อ`]} />
      {rpg && <Me>FIAT {n(rpg.fiat)} · GOLD {rpg.gold} · เงินเฟ้อ +{Math.round((rpg.inflation - 1) * 100)}% · เรตแลก {rpg.exchangeRate}</Me>}
    </> },
  ] },
  { id: 'hunt', title: 'Hunting', th: 'การล่า', icon: 'Swords', sections: [
    { id: 'auto', h: 'Auto Hunt · ล่าอัตโนมัติและโหมดแผนที่', kw: 'idle แผนที่ สีของแมพ map life ดอกไม้', body: () => <>
      <P>Map Life: แมพที่เพิ่งเข้าจะสีหม่น ชนะครบ {BOSS_AFTER} ตัวกับล้มบอสครั้งแรกแล้วสีกลับมาครบ จากนั้นล้มบอสอีกจะมีดอกไม้เพิ่ม จนครบ {LIFE_FULL} ครั้ง ดูสวยอย่างเดียว ไม่มีผลกับของที่ได้</P>
      <P>ปาร์ตี้ใช้พลังกายออกล่าให้อัตโนมัติ เมื่อเปิดแอปอีกครั้ง ระบบจะฉายช่วงเด็ดของการล่าระหว่างที่คุณไม่อยู่ราว 15 วินาที (กดข้ามได้) แล้วสรุปของที่ได้</P>
      <P>แต่ละแมพเป็นทาง 3 ช่วง ทีมเดินไปเรื่อย ๆ ใกล้บอสจะเห็นรอยเท้าและเงาผ่านด้านหลัง ช่วงสุดท้ายคือถิ่นของบอส บอสทุกตัวมีท่าไม้ตายของตัวเอง เพื่อนในทีมจับคู่ใช้ท่าร่วมกันได้ ระหว่างทางอาจเจอคนในเมือง มอนตีกันเอง ฝนตก หรือแวะพัก ทั้งหมดดูสนุกอย่างเดียว ไม่มีผลกับของที่ได้</P>
      <P>อยากคุมฮีโร่ในฉากล่า Idle กด “ดูทีมล่าเต็มจอ” แล้วแตะปุ่มไหนก็ได้เพื่อคุมฮีโร่ HIT ฟัน (ครั้งที่ 3 แรงที่สุด) เห็นคำว่า GUARD ให้ยกโล่ เห็นคำว่า JUMP ให้กระโดด แก้ทางถูกมอนจะมึนและเจ็บมากขึ้น ปล่อยมือ 9 วินาทีทีมจะล่าต่อเอง บน PC ใช้ A D เดิน J ฟัน K กระโดด S ยกโล่ คุมเองหรือไม่ก็ได้ของเท่ากัน</P>
      <Tbl head={['โหมด', 'ทำอะไร']} rows={MAP_MODES.map((m) => [m.name, m.text])} />
      <P>แผนที่เปิดตามเลเวลปาร์ตี้ (เลเวลมาจากชีวิตจริง) · ดินแดน (ตามมูลค่าสุทธิ) ช่วยเปิดหนองน้ำและภูเขาหิมะได้เร็วขึ้น และเพิ่มที่ดินให้สร้างเมือง</P>
      <Tbl head={['แผนที่', 'ระดับ', 'เปิดที่เลเวล']} rows={MAPS_G.map((m) => [m.name, m.tier, `${m.unlock.level || 1}${m.unlock.orRealm ? ` (หรือถึงดินแดน${REALMS.find((r) => r.tier === m.unlock.orRealm)?.name || ''})` : ''}`])} />
    </> },
    { id: 'walk', h: 'Field Hunt · ออกล่าเอง', kw: 'เดิน ล่าเอง manual turn based เทิร์น ป่าลึก สะพาน แคมป์ มินิแมพ ทางออก วาร์ป โคลน น้ำแข็ง ปล่องไฟ', body: () => <>
      <P>เข้าจากหน้า Hunt หรือ World Map แล้วเดินในแมพจริง มีเมืองกับ 8 ดินแดน รวม {Object.keys(WMAPS).length} แมพเดินต่อถึงกัน ไม่ใช้พลังกายและไม่จำกัดจำนวนไฟต์ เข้าได้แม้ตั้งแคมป์อยู่</P>
      <P>ตอนคุณเดินล่าเอง ทีมชุดเดียวกันออกไปกับคุณ ล่า Idle กับการพักในแคมป์จึงหยุดรอ กลับออกมาแล้วทำงานต่อจากจุดเดิม ไม่มีของฟรีและไม่มีอะไรหาย หน้า Hunt เลือกได้ว่าพอกลับมาแล้วให้ทีมล่า Idle หรือพักที่แคมป์</P>
      <P>ชนะแล้ว EXP วิ่งเข้าหลอดของทั้งทีม ของที่ตกเป็นของเราตั้งแต่ตอนชนะ เดินไปเก็บเองหรือให้สัตว์เลี้ยงคาบมาฝากก็ได้ สู้ต่อ เปลี่ยนแมพ หรือปิดเกม ของก็ไม่หาย หัวหน้าและบอสมีหน้าสรุปเพิ่ม: เทิร์นที่ใช้ PERFECT ดาเมจแรงสุด และเควสต์ที่คืบหน้า</P>
      <P>เลือกเพื่อนที่ Party › Pets เวลาเดินล่า เพื่อนจะเก็บของใกล้ตัวก่อน เก็บของหายากเป็นชิ้นสุดท้าย แล้วช่วยเก็บวัสดุตามทางด้วย ถ้าอยากเก็บเอง กด MENU › Battle › Pet pickup เพื่อปิด</P>
      <P>แมพเปลี่ยนตามเวลาจริง 4 ช่วง เช้า กลางวัน เย็น กลางคืน สัตว์ที่ออกมาก็ต่างกัน เมือง ทุ่งหญ้า ป่า และหนองน้ำมีฝนตกเป็นพัก ๆ ทั้งหมดนี้ให้ดูสวยอย่างเดียว ไม่เปลี่ยนของดรอปหรือความยาก (ยกเว้นตัวเรืองแสงที่ออกตอนกลางคืนเหมือนเดิม)</P>
      <P>บอสและหัวหน้าเกิดจากจำนวนที่ล่าเหมือน Idle และนับรวมกัน บอสมาเมื่อชนะครบ {BOSS_AFTER} ตัวในดินแดนนั้น หัวหน้ากลับมาหลังชนะอีก {WFI.ELITE_AFTER} ตัว ตัวเลขที่เหลืออยู่ใต้มินิแมพ เปิด “เก็บบอสไว้ให้ผม” แล้วทีม Idle จะเว้นบอสไว้ให้คุณ {BOSS_KEEP} ตัว</P>
      <P>ออกจากเมืองได้ 3 ทาง ซ้ายไปทุ่งหญ้าแล้วต่อถึงทะเลทราย บนไปป่าลึก หนองน้ำ และปราสาทเงา ขวาไปเหมือง ภูเขาหิมะ และภูเขาไฟ ทางออกมีลูกศรเขียวกับป้ายชื่อที่ขอบแมพ แตะป้ายแล้วฮีโร่เดินไปเอง ป้ายสีเทาคือยังไม่เปิด</P>
      <P>เมืองที่เดินได้โตตาม Land จริง 5 ระดับ ถนนหิน กำแพง คลอง และโคมคริสตัลมาทีละขั้น ตึกที่สร้างตั้งอยู่ที่แปลงของมัน เดินไปที่ป้ายแปลงเพื่อสร้างหรืออัปเกรด เข้าศาลากลางเพื่อขยายเมืองและเก็บรายได้ ราคาและโบนัสเท่ากับหน้า Town</P>
      <P>มินิแมพและแผนที่ใหญ่ใช้ภาพจริงของที่นั้น สามเหลี่ยมที่ขอบคือทางออก หมุดคือบอส หัวหน้า หีบ กองไฟ และแท่นวาร์ป กดเพื่อเปิดแผนที่ใหญ่ เลื่อน ซูม แตะเพื่อให้ชี้ทาง แท็บ World คือเกาะทั้งทวีป</P>
      <Tbl head={['ที่ในเมือง', 'เล่นอะไรได้']} rows={[...WPLACES.filter((p) => p.what.some((w) => w !== 'gate')).map((p) => [p.th, p.what.filter((w) => w !== 'gate').map((w) => (w === 'swarm' ? 'Swarm' : w === 'sneak' ? 'Moonlight Heist' : GAME_TH[w] || ACT_INFO[w]?.th || w)).join(' · ')]), ['ช่างตีเหล็ก นักเล่นแร่แปรธาตุ หัวหน้ากิลด์ พ่อค้า', Object.values(WPLAY).flat().map((w) => GAME_TH[w] || ACT_INFO[w]?.th || w).join(' · ')]]} />
      <Tbl head={['พื้นแบบนี้', 'เกิดอะไรขึ้น', 'ของที่ช่วย']} rows={[['โคลนในหนองน้ำ', 'เดินช้าลงเกือบครึ่ง', WCRAFTS.boots.th], ['ลมในทะเลทราย', 'ทวนลมช้าลง 25% ตามลมเร็วขึ้น 35%', WCRAFTS.veil.th], ['น้ำแข็ง', 'ลื่น หยุดไม่ทันที เดินด้วยการแตะปลายทางจะไม่ลื่น', WCRAFTS.cloak.th], ['ปล่องไฟ', `มีแสงเตือนก่อนพ่น โดนแล้ว HP ลด ${Math.round(WVENT.hurt * 100)}%`, WCRAFTS.ration.th], ['ประตูเงาในปราสาท', 'ก้าวเข้าไปแล้วโผล่อีกบานในแมพเดียวกัน', '']]} />
      <P>มอนมองเห็นเราได้ เข้าหาจากข้างหลังหรือซ่อนในพงหญ้าแล้วเราได้ตีก่อน ถ้ามันวิ่งมาชนข้างหลังเรา มันได้ตีก่อน ฝูงที่ล้มแล้วกลับมาใน {WFI.BACK.pack[0]} ถึง {WFI.BACK.pack[1]} นาที</P>
      <P>ถึงเทิร์นใคร คนนั้นเลือก ATTACK (ได้มานา 1) SKILL (ใช้มานา มีได้ {WFT.MANA.max}) DEFEND (เจ็บครึ่งเดียวจนถึงเทิร์นหน้า) หรือ ITEM (ไฟต์ละ {WFT.ITEM_MAX} ชิ้น ไม่เสียเทิร์น) แถวบนคือลำดับเทิร์น กดค้างที่ท่าจะเห็นลำดับหลังใช้ก่อนปล่อยมือ กดรอเพื่อนเพื่อให้คนถัดไปเล่นก่อนได้</P>
      <Tbl head={['ใคร', 'จุดเด่น', 'DEFEND แล้วได้เพิ่ม']} rows={[['ฮีโร่', `โดนตีแล้วได้ความกล้า สูงสุด ${WFT.COURAGE}`, 'knight'], ['ลูน่า', 'ร้องเพลงให้ทีมฟื้น หยุดเมื่อเธอเจ็บ', 'healer'], ['ไพร์', `สลับธาตุแล้วแรงขึ้น ${Math.round((WFT.CHAIN - 1) * 100)}% โล่หายเพิ่ม 1`, 'mage'], ['ฟิน', 'วางกับดักรอมอนขยับ', 'ranger']].map(([a, b, k]) => [a, b, WFT.DEFEND[k]])} />
      <P>แต่ละคนมี 8 ท่า ปลดตามเลเวล พกได้ {WFT.carryOf(1)} ท่า แล้วเพิ่มเป็น {WFT.carryOf(4)} และ {WFT.carryOf(8)} ที่เลเวล 4 กับ 8 เลือกได้ในกระเป๋า</P>
      <P>เหนือหัวมอนบอกท่าถัดไปและคนที่มันเล็ง ตีจุดอ่อนให้โล่แตก มันจะเจ็บขึ้น {Math.round((WFT.OPEN - 1) * 100)}% แล้วเราส่งไม้ต่อให้เพื่อนเล่นแทรก 1 เทิร์น หรือเก็บเป็นมานา {WFT.KEEP} ถ้าโล่แตกพร้อมกัน 2 ตัว หรือบอสโล่แตกครั้งที่สอง ใช้ TEAM FINISH ให้ทั้งทีมรุมพร้อมกันได้ไฟต์ละครั้ง</P>
      <P>TEAM: ท่าผสาน การส่งไม้ต่อ และการหักชิ้นส่วน ได้ครั้งละ 1 แต้ม ครบ {WFT.TIE} แล้วกด TEAM เรียกเพื่อนมาตีพร้อมกัน คิวของเพื่อนคนนั้นช้าลงครึ่งเทิร์น</P>
      <Tbl head={['ท่าประสาน', 'ใครกับใคร', 'ผล']} rows={Object.entries(WFT.DUOS).map(([k, d]) => [d.th, k.split('+').map((q) => ({ knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }[q])).join(' + '), d.txt])} />
      <P>ดูคิวกับ HP ด้านบน กดคำสั่งค้างเพื่อดูผลก่อนปล่อย เลือกเป้าหรือชิ้นส่วนได้ทั้งแตะที่ตัวมอนและกดปุ่มเหนือคำสั่ง ถ้าถนัดซ้าย กด MENU แล้วเลือก Battle และ Hand เครื่องนี้จะจำไว้</P>
      <P>หัวหน้าและบอสมีจุดให้เล็งตัวละ 2 จุด จุดแรกช่วยให้ทีมปลอดภัย อีกจุดช่วยให้จบไว เวลาเล็ง ตัวมันรับดาเมจ {BODY * 100}% หักได้แล้วท่าที่ใช้ชิ้นนั้นจะเปลี่ยนไปทั้งไฟต์ ทีมได้มานา 1 กับแต้ม TEAM 1 แต้ม</P>
      <P>ตอนมันเตรียมใช้ท่า ชิ้นส่วนนั้นจะสว่างและรับดาเมจ ×{LIT} หักทันจะหยุดท่า ดันคิวมอนกลับ และเปิดช่องให้เพื่อนตีแรงขึ้น {Math.round((EXPOSE - 1) * 100)}% หนึ่งครั้ง ท่าเปลี่ยนช่วงหยุดได้ครั้งเดียว มันจะลองใหม่ ชนะแล้วเก็บชิ้นแรกของแต่ละแบบไว้ดูใน Collection → Parts ขายไม่ได้ ไม่เพิ่มพลัง</P>
      <details><summary className="cursor-pointer font-semibold">หักจุดไหนแล้วเกิดอะไรขึ้น</summary><Tbl head={['มอน', 'ปลอดภัย', 'จบไว']} rows={Object.entries(WPARTS).map(([id, parts]) => [WMON[id].name, ...parts.map(([, th, fx]) => th + ' · ' + WFX[fx])])} /></details>
      <P>ในฝูงให้ดูป้ายเหนือหัวมอนกับกรอบแดงรอบคนที่มันเล็ง ทำตามรูปบนป้ายเพื่อหยุดท่า ได้มานา 1 หรือเปิดช่องให้ตีแรงขึ้น {Math.round((WFT.COUNTER - 1) * 100)}% หนึ่งครั้ง ถ้าคนที่ถึงเทิร์นไม่มีท่าที่ใช้แก้ ป้ายจะบอกให้กด DEFEND แทน มอนต้องทำอย่างอื่นอีก {WFT.COOLDOWN} เทิร์นก่อนใช้ท่าเดิม ตอบถูกครบ {WSTAMP} ครั้งในไฟต์ที่ชนะ จะมีตรากับวิธีรับมือในสมุดมอน</P>
      <details><summary className="cursor-pointer font-semibold">มอนคู่ที่ใช้ป้ายเดียวกัน หยุดหรือล้มตัวไหนก็ได้</summary><Tbl head={['คู่หู', 'ท่าร่วม']} rows={WPAIRS.map(([a,b,say]) => [WMON[a].name + ' + ' + WMON[b].name, say])} /></details>
      <P>เหยื่อหมายหัว: ทุกดินแดนมีวันละตัว รวม {WQ.length} ชื่อ เริ่มจากรอยเท้าในแมพแรก ตามครบ 3 รอยจะรู้จุดอ่อนกับนิสัยของมัน แล้วเจอรังในแมพที่สาม ของดรอปเท่ามอนชนิดเดียวกัน บวกเมล็ดของดินแดน 3 และของใช้ ดูและให้ชี้ทางได้ที่ QUEST แท็บบันทึกนักล่า</P>
      <P>ซากหินเก่า: ทุกดินแดนมีหนึ่งแห่ง อ่านแผ่นหินแล้วแตะหิน 4 ก้อนให้ถูกลำดับ ผิดแล้วเริ่มใหม่ได้เลย เปิดได้วันละครั้ง ได้ของใช้กับเมล็ด 2 และเรื่องเล่าเก่า 3 หน้า</P>
      <P>ข้างกองไฟที่ติดอยู่ นั่งคุยกับเพื่อนได้คนละเรื่องต่อวัน คนละ {WEACH} เรื่อง คุยครบ {WSTEPS.join(' / ')} เรื่อง ท่าประสานกับคนนั้นแรงขึ้นอีกขั้นละ {WFT.TRUST * 100}%</P>
      <P>เย็บอานที่รังมอนบนที่ดิน (ไหมพรม {LSADDLE.yarn} กับหนัง {LSADDLE.hide}) แล้วขี่มอนจาก Monster Arena ตอนเดินได้ เร็วขึ้น 40%</P>
      <Tbl head={['นิสัยมอน', 'มักเล็งใคร']} rows={Object.values(WBR).map((b) => [b.th, b.txt])} />
      <P>มอนเจ้าเล่ห์ซ่อนท่าทั่วไปไว้จนกว่าจะชนะมันครบ {WFT.KNOWN} ตัว มอนทุกชนิดมีท่าของตัวเอง และทุกท่ามีทางแก้ บอสบางตัวถามปริศนา ใช้ท่าตามลำดับบนจอให้ทันใน {WCOMMANDS} คำสั่ง ถ้าเหลือแต่สายดาบหรือสายเวท ปริศนาจะเปลี่ยนให้ใช้ท่าที่ทีมยังมีอยู่</P>
      {FARM_MAPS.map((m) => <details key={m.id} className="my-1"><summary className="cursor-pointer font-semibold">ท่ามอนและทางแก้ · {m.name}</summary><Tbl head={['มอน', 'ท่าของมันและทางแก้']} rows={m.mons.filter((q) => WTIPS[q.id]).map((q) => [q.name, WTIPS[q.id]])} /></details>)}
      <Tbl head={['ทีมติดสถานะ', 'ผล']} rows={Object.entries(WFT.AILS).map(([k, th]) => [th, WFT.AIL_TXT[k]])} />
      <P>ธาตุมี 3 อย่าง ไฟ น้ำแข็ง สายฟ้า ตีถูกธาตุที่แพ้แรงขึ้น {Math.round((WFT.WEAK - 1) * 100)}% (บอสครึ่งเดียว) ธาตุที่ต้านแรงเหลือ {Math.round(WFT.RESIST * 100)}% ชนะมันครบ 3 ครั้งแล้วจะเห็นธาตุตั้งแต่ต้นไฟต์</P>
      <Tbl head={['มอนติดสถานะ', 'คนตีต่อ', 'ท่าผสาน']} rows={Object.entries(WFT.COMBOS).map(([k, c]) => { const [st, who] = k.split('+'); return [WFT.STATES[st].th, { knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }[who], `${c.th} ${c.txt}`] })} />
      <P>ตอนตีและตอนมอนตี แผงล่างกลายเป็นปุ่มใหญ่ กดตอนขีดขาวเข้าแถบ ฟ้าคือ GOOD ดาเมจ +{Math.round((WFT.TAP[1] - 1) * 100)}% หรือเจ็บลด {Math.round((1 - WFT.BRACE[1]) * 100)}% เหลืองคือ PERFECT ดาเมจ +{Math.round((WFT.TAP[2] - 1) * 100)}% หรือเจ็บลด {Math.round((1 - WFT.BRACE[2]) * 100)}% ไม่กดก็สู้ได้ แผงบอกผลทันทีที่กด PERFECT จอกระแทก GOOD จอสั่นเบา พลาดบอกว่าเร็วหรือช้าไป ปรับแถบให้กว้างหรือปิดได้ในเมนู แท็บ Battle และซ้อมได้ที่เสาฝึกในเมือง</P>
      <P>ชนะแล้ว HP ไม่คืนเอง ดาเมจที่โดนบางส่วนค้างเป็นบาดแผล คือแถบแดงเข้มที่ปลายหลอด สกิลรักษาไม่ได้ อาหาร ยา และกองไฟรักษาได้ กลับถึงเมืองหายหมดฟรี พักนอกหน้าล่าเองเกิน {HURT.SLEPT / 6e4} นาทีก็หายเอง</P>
      <P>กองไฟติดอยู่ {HURT.BURNS / 6e4} นาที ระหว่างนั้นพักให้ HP เต็มได้ไม่จำกัด ครั้งแรกของแต่ละแมพจุดฟรี ครั้งต่อไปใช้ไม้ 2 หรือซากมอนธรรมดาของดินแดนนั้น 3 ดับแล้วยังวาร์ปมาและตั้งหลักที่นั่นได้ แต่จะวาร์ปออกไปต้องยืนข้างกองไฟที่ติดอยู่หรืออยู่ในเมือง</P>
      <P>แท่นวาร์ปมีแมพละ 1 แท่น รวม {Object.keys(WARP).length} แท่น รวมในเมืองและที่ดินของเรา ไปถึงแมพไหนครั้งแรก แท่นของแมพนั้นตื่นทันที ยืนข้างแท่นแล้วกดวาร์ป เลือกไปแท่นไหนก็ได้ที่ตื่นแล้ว ฟรี ไม่จำกัดครั้ง ดินแดนที่เลเวลยังไม่ถึงต้องรอเปิดก่อน</P>
      <P>ซูมได้ 3 ระดับ ถ่างนิ้ว หมุนล้อเมาส์ กดปุ่ม + − หรือปุ่มใต้แผนที่กลม ปุ่ม MENU รวมของใช้ ของสวมใส่ แต้ม และท่าไว้ที่เดียว ของรักษาที่กดดาวไว้จะขึ้นเป็นช่องลัดบนจอตอนมีคนเจ็บ</P>
      <P>กลางคืน (19:00–04:59) มีโอกาสเจอตัวเรืองแสงเหมือนล่าแบบ Idle มันถึกขึ้น {Math.round((WFT.GLOW.hp - 1) * 100)}% ตีแรงขึ้น {Math.round((WFT.GLOW.atk - 1) * 100)}% และโล่หนาขึ้น แต่ของดรอปดีกว่า</P>
      <P>พลังมาจากพลังทีมชุดเดียวกับที่ล่า Idle ใช้ เลือกความยากในเมนู แท็บ Battle ได้: สมน้ำสมเนื้อจะลดพลังทีมที่แรงเกินให้พอดีกับมอน แล้วได้ EXP ×{WFI.EVEN_XP}</P>
      <Tbl head={['ล่าเองวันนี้', 'EXP ที่ได้']} rows={WFI.STEPS.map(([to, p], i) => [to === Infinity ? `เกิน ${WFI.STEPS[i - 1][0]} ตัว` : `ตัวที่ ${(WFI.STEPS[i - 1]?.[0] || 0) + 1} ถึง ${to}`, `${p * 100}%`])} />
      <P>ของดรอปใช้โอกาสเดียวกับล่าแบบ Idle ยกเว้นเศษทองคำที่ไม่ดรอป ทีมล้มไม่เสียของ กลับไปเริ่มที่กองไฟล่าสุดด้วย HP ครึ่งเดียว</P>
    </> },
    { id: 'book', h: 'Quest Book & Field Craft · สมุดเควสต์และของใช้ออกล่า', kw: 'เควสต์ ส่งของ คราฟ โอกาสสำเร็จ หัวใจ งานสร้างเมือง ซากมอน', body: () => <>
      <P>เควสต์ของคนในเมืองอยู่ในสมุดเล่มเดียว จะเดินไปส่งกับเขาหรือกดส่งที่หน้า Quests ก็ได้ รางวัลเท่ากัน ทุกครั้งที่ส่งได้หัวใจของคนนั้น 1 แต้ม หัวใจเปิดสูตรใหม่และเพิ่มโอกาสคราฟดวงละ 2%</P>
      <P>ของที่คราฟใช้ตอนออกล่า ขายไม่ได้ บางอย่างมีโอกาสไม่สำเร็จ ถ้าพลาดเสียวัสดุทั่วไปบางส่วน ซากมอนไม่หาย ครั้งต่อไปโอกาสเพิ่ม 15% และครั้งที่ 4 สำเร็จแน่นอน</P>
      <Tbl head={['ของ', 'ผล', 'โอกาส']} rows={Object.values(WCRAFTS).filter((c) => c.npc !== 'kitchen').map((c) => [c.th, c.txt, `${c.p}%`])} />
      <P>งานสร้างลานเมืองรับวัสดุกับซากมอนของแมพไหนก็ได้ สร้างครบ {WORKS.at(-1).at} ครั้งจะได้ {WORKS.map((w) => w.th).join(' ')} ตั้งอยู่ในเมืองที่เดินได้</P>
    </> },
    { id: 'drops', h: 'Drops · ของดรอปและโอกาส', kw: 'loot ดรอป หายาก ผลึก การ์ด', body: () => <Tbl head={['ของ', 'ธรรมดา', 'หัวหน้า', 'บอส']} rows={[
      ['ของประจำตัว', pct(LOOT.trophy, 0), 'ทุกครั้ง', 'ทุกครั้ง'], ['วัสดุ', pct(LOOT.mat, 0), pct(LOOT.mat, 0), pct(LOOT.mat, 0)],
      ['ช่องของหายาก', pct(RARE_ODDS.normal, 0), pct(RARE_ODDS.elite, 0), pct(RARE_ODDS.boss, 0)],
      ['ผลึกเวท', pct(LOOT.mcrystal.normal), pct(LOOT.mcrystal.elite), pct(LOOT.mcrystal.boss)],
      ['เศษทองคำ', pct(LOOT.shard.normal, 2), pct(LOOT.shard.elite, 2), pct(LOOT.shard.boss, 2)],
      ['การ์ด', pct(CARD_DROP.normal), pct(CARD_DROP.elite), pct(CARD_DROP.boss)]]} /> },
    { id: 'raid', h: 'Town Raid · มอนบุกเมือง', kw: 'raid บุก กันเมือง ระฆัง ยาม หอสังเกตการณ์', body: () => <Ul items={['มอนบุกเมืองวันละ 0–5 ครั้ง ทหารยามสู้ให้เองเสมอ ของที่ได้จากยามไม่เปลี่ยน ไม่เล่นก็ไม่เสียอะไร', 'อยากลงไปกันเอง กด DEFEND ที่หน้า Town หรือ World Map วันที่ไม่มีมอนบุกก็กด PLAY ซ้อมได้', 'แตะซ้าย = ฟันซ้าย แตะขวา = ฟันขวา ไม่มีตัวในระยะจะพุ่งไปทางนั้น กดค้าง = วิ่ง (PC ใช้ A D และ Space)', 'รอมอนง้างมือ (มีวงล้อมตัว) แล้วฟัน = COUNTER แรง 2 เท่า ตัวมีโล่ต้องฟันจังหวะนี้เท่านั้น', 'ฟันตอนวงกลายเป็นสีทอง (เสี้ยววินาทีสุดท้าย) = PERFECT มอนกระเด็นไปตามถนน ชนตัวอื่นล้มทั้งแถว', 'ตัวถือคบไฟจะไปเผาบ้าน วิ่งไปฟันก่อนไฟเต็ม บ้านในสนามคืออาคารจริงของคุณ แต่เมืองจริงไม่เสียหาย', 'ล้มมอนแล้วระฆังจะเต็ม ตีระฆัง บ้านทุกหลังที่ยังอยู่จะออกมาช่วย หอสังเกตการณ์ยิงให้ตลอด เงาที่ตั้งไว้หน้าด่านและทหารยามยืนสู้ด้วย', 'ชนะแล้วมีโอกาสได้เศษอุปกรณ์เหมือนเกมอื่น เล่นได้ไม่จำกัด']} /> },
    { id: 'heist', h: 'Moonlight Heist · ลอบเอาของคืน', kw: 'ย่อง ซ่อน stealth ยาม หีบ รังมอน heist', body: ({ rpg }) => <><Ul items={['มอนขนหีบของชาวเมืองไปไว้ในรัง ย่องเข้าไปหยิบหีบแล้วออกทางประตูโดยไม่ให้ถูกเห็น มี 4 ชั้น ชั้นสุดท้ายเป็นรังบอส', 'ลากเบา = ย่อง เงียบ ลากสุด = วิ่ง เร็วแต่มีเสียง ปล่อยนิ้ว = ซ่อนใต้ตะกร้า ยามมองไม่เห็นเว้นแต่เดินมาถึงตัว บนคอมใช้ W A S D กด Shift ค้างเพื่อวิ่ง', 'แตะพื้น = โยนเหรียญล่อ ยามที่ได้ยินจะเดินไปดู เดินเข้าข้างหลังยาม = น็อกให้หลับไปหลายวินาที', 'ของที่เก็บมีน้ำหนัก ถุงยิ่งหนักยิ่งช้าและเสียงดัง ถูกจับแล้วของในถุงหายครึ่งหนึ่ง แวะโพรงบนพื้นเพื่อฝากของไว้ ของที่ฝากแล้วไม่หาย รูปปั้นทองมีค่ามากแต่หนักเท่าถุงหนัก 2 ขั้น', 'ส่วนที่สว่างในกรวยไฟคือระยะที่ยามเห็นท่านจริงในตอนนั้น พอซ่อนหรือเข้าพุ่มไม้จะหดลง ถูกไล่อยู่ประตูจะไม่เปิด ต้องหลบให้พ้นก่อน ยกเว้นในรังบอส', ...HEIST_LANDS.map((m) => `${MAPS_G.find((x) => x.id === m)?.name}: ${HEIST_LAWS[m][0]}`), 'ชนะแล้วมีโอกาสได้เศษอุปกรณ์แบบเดียวกับทุกเกม เล่นได้ไม่จำกัด และชนะครั้งแรกของวันได้หัวใจของเจ้าของหีบ +1']} /><Me>ผ่านแล้ว {Object.keys(rpg?.farm?.heist?.best || {}).length}/8 ดินแดน ชนะรวม {rpg?.farm?.heist?.won || 0} ครั้ง</Me></> },
    { id: 'worldmap', h: 'World Map · แผนที่ทวีป', kw: 'แผนที่ ทางลัด ทวีป', body: () => <Ul items={['แผนที่แสดงสิ่งที่เกิดขึ้นตอนนี้ วงเขียวคือที่ที่ทีมกำลังล่า เส้นประคือทางของคณะสำรวจ หมอกคือที่ที่ยังไปไม่ถึง', 'ป้ายเด้งเหนือจุดคือมีอะไรรออยู่วันนี้ แตะจุดเพื่อดูรายการ แล้วกด GO เพื่อไปได้เลย', 'กด GO ที่ Hunt here = ย้ายทีมมาล่าที่นั่นและเปลี่ยนเป็นโหมดแผนที่ที่เลือก']} /> },
    { id: 'nightmare', h: 'Nightmare · แผนที่ฝันร้าย', kw: 'nightmare star ดาว ฝัน กฎ ท่าที', body: () => <Ul items={[`แต่ละดาวมีกฎของตัวเอง ${[1, 2, 3, 4].map((s) => { const L = NM_LAWS[nmLaw(s, 'meadow')]; return `${s} ดาว ${L.th}: ใช้ท่าที${NM_ST[L.stance].name} และ${NM_STAT[L.stat]}` }).join(' · ')} · 5 ดาว กฎเปลี่ยนทุกวัน`, 'ใช้ท่าทีตรงกฎและมีค่าสถานะที่กฎต้องการสูง โอกาสชนะเพิ่ม ใช้ท่าทีผิดโอกาสชนะลดเล็กน้อย ดูได้ในการ์ดกฎก่อนเข้าฝัน', `เปิดที่เลเวล ${NM_LEVEL} กับแผนที่ที่ปราบบอสได้แล้ว เลือกได้ในหน้าออกล่า`, `มีแผนที่ละ ${NM_STARS} ดาว มอนสเตอร์ทุกแผนที่เก่งเท่าระดับท้ายเกม ชนะครบ ${NM_BOSS_AFTER} ตัวแล้วบอสจะออกมา ปราบบอสได้จึงเปิดดาวถัดไป`, 'การ์ดคืบหน้าเร็วกว่าแผนที่ปกติ และทุกดาวใหม่ได้หน้าบันทึก ฉายา แสงรอบตัวฮีโร่ กับชิ้นส่วนชุดของแผนที่นั้น', 'ของดรอป FIAT GOLD และ EXP เท่าแผนที่ปกติทุกอย่าง']} /> },
    { id: 'games-map', h: 'Games Page · หน้ารวมเกม และปุ่มบน PC', kw: 'กิจกรรม อยู่ตรงไหน หาเกม คีย์บอร์ด WASD ปุ่ม PC คอม', body: () => <>
      <P>หน้า Games มีการ์ดเกมละใบ เปิดเข้าไปมี 3 แท็บ: Events คืองานประจำสัปดาห์หรือเดือนที่เล่นในเกมนั้นเลย Stages คือด่านกับดาว Upgrades คือสิ่งที่อัปได้ จุดแดงบอกว่าวันนี้มีงานรออยู่</P>
      <Tbl head={['เกม', 'กิจกรรมที่อยู่ข้างใน']} rows={GAME_CARDS.filter((c) => c.modes || c.full).map((c) => [GAME_TH[c.g], [...(c.modes || []), ...(c.full ? [c.full] : [])].map((a) => `${ACT_INFO[a].th} (${ACT_INFO[a].when})`).join(' · ')])} />
      <P>ปลูกผักและตกปลาอยู่ที่ Homestead (Adventure › Hunt หรือเดินออกทางใต้ของเมือง) · Mission Board อยู่ที่ Adventure › Camp · Merchant กับ Ticket Shop อยู่ที่ Town › Market Stall ส่วน Workshop เปิดได้จากหน้า Games และ Town › Crafting</P>
      <P>บน PC ใช้ WASD หรือลูกศรเดิน Space กระโดด ตี หรือยืนยัน เลข 1–4 เลือกของขวัญ Esc พัก ใช้ได้ทั้งแป้นไทยและอังกฤษ แถบด้านซ้ายของเกมบอกปุ่มที่ใช้ กับของที่มีและขั้นอัปเกรด บนมือถือแตะปุ่มกระเป๋าเพื่อดูอย่างเดียวกัน</P>
      <P>จัดทีมมอน: ลากตัวที่อยากใช้ไปวางในช่อง บนมือถือกดค้างแล้วลาก หรือแตะตัวแล้วแตะช่อง</P></> },
    { id: 'hands', h: 'The Games · วิธีเล่นแต่ละเกม ใช้นิ้วเดียว', kw: 'มินิเกม ลานเกม แข่งรถ โกคาร์ต ดริฟต์ ดันเจี้ยน ป้อม สังเวียน ตีดาบ หม้อ ดีดมอน ปลายักษ์ แตะ ลาก ปัด สถิติ', body: () => <>
      <Tbl head={['เกม', 'เล่นอย่างไร', 'อยู่ในกิจกรรม']} rows={[['Kart Rush', 'รถวิ่งเอง ลากนิ้วซ้ายขวาเพื่อเลี้ยว ลากสุดแล้วค้างไว้ในโค้ง = ดริฟต์ ประกายเปลี่ยนสีแล้วปล่อยนิ้วได้เทอร์โบ (ฟ้า ส้ม ม่วง ยิ่งนานยิ่งแรง) แตะค้างตอนไฟเลข 1 = ออกตัวพุ่ง ตามท้ายคันหน้าสักพักได้แรงดูด ขึ้นเนินแล้วตั้งรถให้ตรงก่อนลงพื้นได้แรงส่ง กล่อง ? ให้ไอเทม แตะปุ่มขวาล่างเพื่อใช้ เข้าเส้นชัยใน 3 อันดับแรกคือผ่าน คู่แข่ง 5 คันขับไม่เหมือนกัน: นักชนเบียดเราออกนอกทาง จอมขวางขวางเมื่ออยู่ข้างหน้า สายพุ่งเร็วบนทางตรงแต่เข้าโค้งไม่เก่ง จอมป่วนเก็บไอเทมไว้ใส่คนข้างหลัง เจ้าโค้งดริฟต์เก่ง ต้องแซงบนทางตรง บน PC ใช้ A D เลี้ยว Space ดริฟต์ S เบรก E ใช้ไอเทม', 'ช่วย Mission Board: วันนี้ผ่าน 1 รอบ งานค้าขายได้ผลดีขึ้น'], ['Deep Dungeon', 'ปัดเดินทีละก้าว ปัดใส่ศัตรูคือตี ช่องแดงคือที่ที่กำลังจะโดนตี ให้รีบออกมา อาวุธแต่ละชนิดมีสกิล 2 ท่า ใช้พลังงานที่ได้จากการล้มศัตรู เดินใส่แท่นบูชาหรือพ่อค้า 2 ครั้งเพื่อตกลง เดินดันลังไม้แล้วลังจะไถลไปจนชนอะไรสักอย่าง ชนมอนเป็นดาเมจ ตกหลุมแล้วถมหลุมให้เดินผ่านได้ ลังที่หยุดอยู่ใช้บังลูกธนูและการพุ่งชน ดันไม่ไปลังจะแตก ไหตีแตกได้ หีบใหญ่ต้องใช้กุญแจจากศัตรูที่ถือไว้ กองไฟทุก 3 ชั้นช่วยฟื้น HP พื้นร้าวเหยียบแล้วพัง สายพานจะพาเลื่อนไป 1 ช่อง ผีขี้อายหยุดนิ่งเมื่อเราหันหน้าไปหา หันหลังให้เมื่อไรมันพุ่งมา 2 ช่อง ประตูวาร์ป 2 บานเดินทะลุถึงกัน ใช้หนีช่องแดงได้', 'Treasure Trail'], ['Tower Defense', 'ในด่านและในกิจกรรม: แตะจุดวางป้อม เลือกชนิด ป้อมขั้นสูงเลือกได้ 2 สาย ค่ายทหารช่วยขวางถนน และสั่งฮีโร่เดินไปไหนก็ได้ แตะมอนเพื่อดูประเภทและป้อมที่ปราบมันได้ ศัตรูถึงประตูเมื่อไหร่ แตะประตูตอนวงหุบพอดีจะกันได้หมดและดีดมันกลับ หอเวท 2 หลังที่อยู่ใกล้กันจะมีกระแสไฟเชื่อม เผาตัวที่เดินผ่าน ถังดินปืนข้างถนนแตะแล้วระเบิดทั้งกลุ่ม ถังที่อยู่ใกล้กันระเบิดต่อกัน ได้ถังใหม่ทุก 3 ระลอก · แบบเล่นไม่มีจบ: มีป้อมให้เลือกทีละ 2 ใบ ลากใบที่ต้องการไปวางเอง วางทับป้อมแบบเดียวกันหรือลากมาชนกัน = รวมเป็นขั้นสูงขึ้น', 'Siege'], ['Brawl', 'ฟันบนปัดลง กวาดขาปัดขึ้น พุ่งแทงปัดข้าง แตะตอนวงซ้อนกันพอดีคือปัดป้อง เมื่อคู่ต่อสู้เปิดช่อง แตะ = ตีเบา ปัด = ตีหนัก ต่อเป็นคอมโบ กดค้าง = ชาร์จหมัดได้ 3 ขั้น ปล่อยตอนวงเป็นสีทองแรงที่สุด แต่ถ้ายังค้างอยู่ตอนโดนตีจะเจ็บกว่าเดิม อย่าตีจนหมดแรง · แถบ BALANCE ใต้ HP ของคู่ต่อสู้ลดเมื่อโดนตี ทำลายการ์ด ปัดป้อง และหลบเฉียดฉิว หมดแล้วเขาจะทรุด ให้แตะรัวแล้วปัดนิ้วปิดฉาก = CRUSH · ตอนเขารวมพลัง (วงสีส้ม) แตะรัวให้จุดหมดเพื่อหยุด ถ้าหยุดไม่ทันต้องหลบ เพราะการ์ดกันไม่ได้', 'Monthly Boss · Tournament'], ['Blade Forge', 'เลือกอาวุธและโลหะ กดสูบลมค้างจนเหล็กได้สี ตีให้ทั่วทั้งใบ แล้วเลือกอ่างชุบ (ไฟ น้ำแข็ง สายฟ้า) จากนั้นฟันตามลูกศร อาวุธแต่ละชนิดฟันไม่เหมือนกัน ฟันไม่พลาดจนเกจเต็มแล้วแตะเพื่อเปิด Blade Rush งานสุดท้ายเป็นสัตว์ใส่เกราะ เห็นเส้นแดงให้ปัดสวนเพื่อปัดป้อง · ตีตรงไหนมากใบดาบจะเป็นทรงนั้นและฟันต่างกัน: Straight เกจ BLADE RUSH เต็มไวขึ้น · Crescent (ปลายกว้าง) รอยฟันกว้างขึ้น · Cleaver (โคนหนา) ฟันของแข็งขึ้นได้อีก 1 ขั้น · Leaf (กลางป่อง) ของลอยช้าลง', 'Craft Orders'], ['Potion Pot', 'เลื่อนนิ้วเล็งแล้วปล่อยให้สมุนไพรหล่น ลูกที่เหมือนกันชนกันจะรวมเป็นลูกใหญ่ ได้ของที่ลูกค้าขอแล้วแตะที่ลูกค้าเพื่อส่ง แตะหูหม้อซ้ายหรือขวาเพื่อเอียงหม้อ ลูกจะไถลไปรวมกันฝั่งนั้น มีได้ 2 ครั้ง หย่อนครบ 6 ลูกได้คืน 1 ครั้ง (PC ใช้ Q E) เก็บลูกที่ยังไม่อยากใช้ไว้ได้ 1 ลูก บางลูกลอย เหนียว ระเบิด หรือแข็ง และหม้อแต่ละแผนที่รูปร่างไม่เหมือนกัน', 'ช่วย Herb Garden กับ Merchant: รอบที่ดีที่สุดของวันส่งผลต่อให้เอง'], ['Monster Arena', 'ลากถอยหลังแล้วปล่อย เส้นเล็งเป็นสีทองแปลว่าจะโดนจุดอ่อน พุ่งผ่านเพื่อนแล้วเพื่อนจะช่วยโจมตี ระหว่างที่ตัวหนึ่งกำลังพุ่ง แตะเพื่อนที่มีวงกะพริบ 1 ตัว ตัวที่พุ่งจะหักไปหาแล้วออกไปลุยด้วยกัน = TEAM UP แต่ละตัวมีท่าไม้ตายของตัวเอง เลือกทีมและลำดับได้ในหน้าด่าน ศัตรูคู่ที่ล่ามโซ่ต้องล้มพร้อมกันในการดีดครั้งเดียว กำแพงผลึกชนแล้วแตก ก้อนสีทองมีของข้างใน โดนจุดอ่อน 2 ครั้งในนัดเดียวศัตรูจะสับสน (บอส 3 ครั้ง) ครั้งต่อไปมันจะตีพวกเดียวกัน', 'Monster Arena'], ['Giant Catch', 'ดูเวลาและฟ้าฝนก่อนเลือกเหยื่อ แตะตรงเงาปลาให้ตรงทั้งตำแหน่งและความลึก ทุ่นจมแรงแล้วค่อยแตะ กดค้าง = ดึง ปล่อย = ผ่อนสาย ปรับความแน่นของรอกได้ 3 ขั้น ปลาดำน้ำให้ปัดขึ้น ปลากระโดดให้ปัดลง ปลาพุ่งเข้าหาโขดหินให้ปัดไปทางตรงข้ามก่อนถึงหิน ไม่ทันสายจะตึงขึ้นมาก', 'Fishing'], ['Shadow Skies', 'ลากนิ้วเพื่อบิน มังกรยิงเองตลอด กดปุ่มเพ่งค้าง = บินช้าลงแต่ยิงแคบและแรงขึ้น ปุ่มระเบิดล้างกระสุนทั้งจอ ทุก 3 คลื่นได้เลือกเส้นทาง ล้มผู้คุมที่จับเพื่อนไว้แล้วเพื่อนจะมาช่วยยิง บอสมีปืน 4 กระบอก ยิงให้หลุดทีละกระบอก กระสุนจะน้อยลง หลุดครบแล้วบอสหยุดยิง 4 วินาทีและรับดาเมจ 2 เท่า', 'ไม่มีงานรายสัปดาห์'], ['Crystal Pinball', 'กดค้างแล้วปล่อยเพื่อยิงลูก แตะครึ่งซ้ายหรือขวาของจอเพื่อขยับปีกปัดลูก กดปีกค้างไว้ตอนลูกมาช้า ๆ = รับลูกไว้บนปีก เส้นเล็งจะแกว่ง ปล่อยนิ้วเพื่อยิงไปตามเส้น ขึ้นทางลาดครบแล้วห้องลับจะเปิด บางโต๊ะมีปีกปัดตัวที่สาม ปัดนิ้วเบา ๆ เพื่อเขย่าโต๊ะ เขย่า 3 ครั้งติดกันโต๊ะจะล็อก กำแพงผลึก 2 ข้างพังครบแถวได้คะแนนก้อนใหญ่', 'ไม่มีงานรายสัปดาห์'], ['Swarm', 'เปิดจากการ์ด Swarm ในหน้า Games ลากนิ้วเพื่อเดิน ปาร์ตี้โจมตีเอง พุ่งแล้วเท้าจะติดไฟ เดินวนกลับมาชนเส้นไฟของตัวเอง ทุกตัวที่อยู่ในวงโดนระเบิดพร้อมกัน เก็บเม็ด EXP แล้วเลือกพลัง 1 ใน 3 จบด้วยบอส ระหว่างทางมีถังระเบิด หุ่นฟางที่ล่อฝูงไปรุมแทน และคลื่นยักษ์กวาดมอน (ทั้งหมดไม่ทำร้ายเรา) สุ่มลำดับทุกตา เล่นหรือไม่เล่นก็ได้ ได้แค่สถิติ ไม่มีของดรอป', 'ไม่มีงานรายสัปดาห์']]} />
      <P>งานในแท็บ Events เล่นด้วยเกมนั้นตรง ๆ วันละ 1 ครั้ง ผลออกมาแล้วนับเลย ถ้าออกกลางคันเริ่มใหม่ได้ (รวมวันละ 3 ครั้ง) ไม่อยากเล่นก็กดให้ทีมไปแทน ได้ผลน้อยกว่าเล่นเอง ส่วนด่านของแต่ละเกมเล่นได้ไม่จำกัด ของเก็บได้เฉพาะรอบแรก ๆ ของวัน แต่เศษอุปกรณ์ได้ทุกรอบ อ่านต่อที่หัวข้อ “Workshop & Stars”</P>
      <P>ถ้าเปิดเลนส์ภาษาไว้ ก่อนเลือกของขวัญจะมีคำที่กำลังเรียนมาให้ตอบ ตอบถูกได้ของขวัญให้เลือกเพิ่ม 1 อย่าง</P>
      <P>Monster Arena: ชนะมอนชนิดเดียวกันในการล่าครบ {RING_NEED.normal} ตัว (หัวหน้า {RING_NEED.elite} บอส {RING_NEED.boss}) แล้วชวนมาอยู่ด้วยได้ ให้อาหารจากวัสดุและปลาที่เหลือวันละ {RING_FEEDS} มื้อ ทำนิสัยจริงแต่ละอย่างวันนี้ มอนทุกตัวในทีมได้ EXP {RING_HABIT} จัดทีมได้ 4 ตัว แล้วดีดใส่ศัตรู 2 ยก แต่ละตัวมีท่าช่วยเพื่อนตามสายของมัน ธาตุใบไม้ชนะน้ำ น้ำชนะไฟ ไฟชนะใบไม้ มี 40 ด่าน หอคอย และอันดับรายเดือน แชมป์เดือนได้ตั๋ว {RING_TICKETS} ใบในเพดานสัปดาห์</P>
      <P>ป้อนอาหารแล้วหัวใจจะเพิ่ม แต่ละดวงให้ผล: {HEART_FX.join(' · ')} · แก่นมอนใช้ปลุกพลังได้ 5 ขั้น เพิ่มโจมตีและชีวิตขั้นละ 5% · น้ำมันปลาเป็นอาหารชั้นดี</P>
      <P>สถิติประจำสัปดาห์: ทุกสัปดาห์ระบบสุ่มมา 3 เกม ทำคะแนนให้เกินสถิติเดิมของตัวเองครบทั้ง 3 เกม จะได้เศษอุปกรณ์ {BN.CHASE.shards} กับชิ้นส่วนชุดที่เลือกเอง {BN.CHASE.parts} ชิ้น รับได้ที่ Workshop</P>
    </> },
    { id: 'bench', h: 'Workshop & Stars · ของที่ได้จากเกมและการใช้', kw: 'คลังช่าง ของจากเกม ชิ้นส่วน เศษอุปกรณ์ ยา อาวุธ อาคม แก่นมอน แร่ รูน ดาว ผังดาว ด่าน เก็บของ', body: () => <>
      <P>ทุกเกมมี {BN.LANDS.length} ด่านตามแผนที่ แต่ละด่านมีกฎของตัวเองและดาว 3 ดวง (ผ่าน · เกรด A ขึ้นไป · ภารกิจพิเศษ) แต่ละวันเก็บของได้ {BN.RUNS.base} รอบ (รวมทุกเกม) ทำนิสัยจริง 1 อย่างได้เพิ่ม 1 รอบ สูงสุดวันละ {BN.RUNS.max} รอบ ครบแล้วยังเล่นต่อได้ และยังได้เศษอุปกรณ์ทุกรอบไม่จำกัด</P>
      <Tbl head={['เกรด', 'ของเกมนั้น', 'ชิ้นส่วนชุด', 'โอกาสได้เศษอุปกรณ์']} rows={[['ยังไม่ผ่าน', 'fail'], ['C–D', 'C'], ['B', 'B'], ['A', 'A'], ['S', 'S']].map(([t, k]) => [t, ...BN.HARVEST[k].map((n) => n || '–'), BN.SHARD_P[k] ? `${Math.round(BN.SHARD_P[k] * 100)}%` : '–'])} />
      <P>เศษอุปกรณ์ได้ทุกรอบที่ผ่าน เล่นกี่รอบก็ได้ จำนวนสุ่มตามด่าน: ด่าน 1–3 ได้ {BN.SHARD_N[0].join('–')} · ด่าน 4–6 ได้ {BN.SHARD_N[1].join('–')} · ด่าน 7–8 ได้ {BN.SHARD_N[2].join('–')} · เกรด S สุ่ม 2 ครั้งแล้วเอาครั้งที่ได้มากกว่า · โหมด ENDLESS และเกมจากกิจกรรมดูจากเกรดแทนด่าน (B ลงไป {BN.SHARD_N[0].join('–')} · A {BN.SHARD_N[1].join('–')} · S {BN.SHARD_N[2].join('–')})</P>
      <Tbl head={['ของ', 'ได้จาก', 'ใช้ทำอะไร']} rows={Object.values(BN.ITEMS).map((x) => [x.th, PLAY_ALL[x.from], x.use])} />
      <P>เล่นด่านของแผนที่ไหนก็ได้ชิ้นส่วนชุดของแผนที่นั้น ครบ {BN.GEAR_PARTS} ชิ้นประกอบเป็นอุปกรณ์ที่เลือกเองได้ 1 ชิ้น ค่าประกอบ {BN.gearFiat('meadow')} FIAT × ระดับแผนที่ ถ้าลงมือตีเอง เกรด A ได้โอกาสของหายากเป็น 2 เท่า เกรด S ได้ระดับ Rare ขึ้นไปแน่นอน และทุก {BN.GEAR_PITY} ชิ้นที่ประกอบ จะได้ระดับ Epic ขึ้นไป 1 ชิ้น</P>
      <Tbl head={['ยา', 'ดื่มก่อนออกล่า', 'ดื่มก่อนเล่นเกม']} rows={Object.values(BN.POTIONS).map((x) => [x.th, x.hunt, x.game])} />
      <P>ดื่มก่อนล่าได้วันละ 1 ขวด ออกฤทธิ์ถึงเที่ยงคืน ถ้าใส่ดอกไม้ผสมจากเรือนกระจกลงไปด้วย จะอยู่ถึงเที่ยงคืนของวันพรุ่งนี้</P>
      <Tbl head={['ธาตุอาวุธ', 'ในดันเจี้ยนและสังเวียน', 'ตอนล่า (อาคมขั้น 5)']} rows={Object.values(BN.ELEMENTS).map((x) => [x.th, x.game, x.hunt(x.v)])} />
      <P>อาวุธใช้แร่เงา {BN.WPN_COST.ore} เหล็กกล้า {BN.WPN_COST.steel} รูน {BN.WPN_COST.rune} ตีเองได้ดีเท่าไร อาวุธยิ่งดีเท่านั้น เปิดช่องรูนที่สองใช้ตราบอส {BN.SLOT_COST.mark} (ตอนล่า ธาตุในช่องที่สองให้ผลแค่ครึ่งเดียว)</P>
      <Tbl head={['ดาวในเกม', '8 ดวง', '16 ดวง', '24 ดวง']} rows={BN.GAMES.map((g) => [PLAY_ALL[g], ...BN.STAR_FX[g].v.map((v) => BN.STAR_FX[g].th(v))])} />
      <P>ผังดาว: เอาดาวของเกมไหนไปวางในผังของเกมนั้น มี 3 สาย แต่ละช่องใช้ {NODE_COST.join(' / ')} ดวง ดาวไม่พอวางครบทุกสาย จึงต้องเลือก แต่ถอนแล้วย้ายได้ฟรีเสมอ ผลของผังมีเฉพาะในเกมนั้น ส่วนโบนัสตอนล่าในตารางด้านบนนับจากดาวทั้งหมดที่มี วางแล้วก็ไม่ลด</P>
      <Tbl head={['เกม', 'สายที่ 1', 'สายที่ 2', 'สายที่ 3']} rows={BN.GAMES.map((g) => [PLAY_ALL[g], ...TREES[g].map((b) => `${b.th}: ${b.l.map((q) => q.th).join(' › ')}`)])} />
      <P>โบนัสทุกอย่างรวมกับระบบอื่นแล้วไม่เกินเพดานเดิม ของที่เหลือใช้แลกกันได้ {BN.SWAP} ชิ้นต่อของอื่น 1 ชิ้น หรือ {BN.HEAP.n} ชิ้นแลกชิ้นส่วนชุด {BN.HEAP.parts} กับเศษอุปกรณ์ {BN.HEAP.shards} ของจากเกมเอาไปขายหรือแลกเป็น FIAT GOLD และตั๋วไม่ได้</P>
      <P>ของที่ได้จากที่อื่น: ถ้วยรางวัลของเกมใบละเศษอุปกรณ์ {BN.TROPHY_SHARDS} · ทำสถิติประจำสัปดาห์ครบได้เศษ {BN.CHASE.shards} กับชิ้นส่วนชุด {BN.CHASE.parts} · ได้ดาวฝันร้ายดวงใหม่ ได้ชิ้นส่วนชุด {BN.NM_PARTS} · ทำลายสถิติของตัวเอง ได้เศษ {BN.RECORD_SHARDS} วันละครั้ง · ให้อาหารปลาในตู้ ได้น้ำมันปลาวันละ 1</P>
    </> },
    { id: 'show', h: 'Statues & Photos · รูปปั้นบอสและโหมดถ่ายรูป', kw: 'ของที่ระลึก ถ่ายรูป อควาเรียม เรือนกระจก', body: () => <Ul items={['ปราบบอสของแผนที่ไหน ตั้งรูปปั้นบอสตัวนั้นหน้าเมืองได้ (สูงสุด 3 ตัว) ที่ Town › Decor แต่ละตัวเพิ่มโอกาสชนะหัวหน้าและบอส 0.5 แต้ม ถ้าเก็บดาวฝันร้ายครบ 5 ดาว รูปปั้นเป็นสีทองและเพิ่มเป็น 1 แต้ม', 'อควาเรียมและเรือนกระจกมีปุ่มกล้อง เลือกกรอบและโทนสี แล้วบันทึกหรือแชร์รูปได้']} /> },
    { id: 'night', h: 'Night Hunting · กลางคืน ตัวเรืองแสง พระจันทร์เต็มดวง', kw: 'night glow moon', body: () => <Ul items={[`กลางคืน (19:00–04:59) มอนสเตอร์แข็งขึ้น ${Math.round((NIGHT.monPow - 1) * 100)}% แต่โอกาสของหายาก ×${NIGHT.rare}`, `มอนสเตอร์กลางคืน ${pct(NIGHT.glow, 0)} เป็นตัวเรืองแสง: ดรอปของประจำตัวทุกครั้ง (มอนทั่วไปได้ ×${NIGHT.glowTrophy}) ของอื่นออกบ่อยขึ้น ×${NIGHT.glowDrop} · โอกาสได้การ์ดเรืองแสง ${pct(GLOW_CARD)}`, `คืนพระจันทร์เต็มดวง: โบนัสกลางคืนแรงขึ้น ×${NIGHT.moonMult} (เรืองแสง ${pct(NIGHT.glow * NIGHT.moonMult, 0)})`, 'ปาร์ตี้ออกล่าเองตอนกลางคืนแม้คุณหลับ ไม่ต้องอดนอนเฝ้าเกม']} /> },
    { id: 'mastery', h: 'Hunt Mastery · ความชำนาญการล่า', kw: 'mastery ฆ่า', body: () => <Tbl head={['ขั้น', 'ธรรมดา', 'หัวหน้า', 'บอส', 'ผลกับมอนตัวนั้น']} rows={[1, 2, 3].map((t) => [MASTERY_NAME[t], `${MASTERY.normal[t - 1]} ตัว`, `${MASTERY.elite[t - 1]} ตัว`, `${MASTERY.boss[t - 1]} ตัว`, `พลัง +${MASTERY_FX[t].power}% · EXP +${MASTERY_FX[t].xp}%`])} /> },
  ] },
  { id: 'party', title: 'Party & Skills', th: 'ปาร์ตี้และสกิล', icon: 'Users', sections: [
    { id: 'members', h: 'Members & Skills · สมาชิกและสกิลฝึก', kw: 'ฮีโร่ ลูน่า ไพร์ ฟิน skill', body: () => <>
      <P>สกิลที่ติดป้าย “ตลอด” มีผลเสมอ ส่วนสกิลที่ติดป้าย “สุ่ม” มีโอกาสทำงานในการต่อสู้และใช้มานาเมื่อทำงาน สมาชิกแต่ละคนได้แต้มสกิล 1 แต้มเมื่อเลเวลการล่าของตัวเองเพิ่มขึ้น</P>
      <Tbl head={['สมาชิก', 'สกิล', 'ชนิด', 'ระดับ 1']} rows={TREE.map((s) => [MEMBERS.find((m) => m.id === s.member)?.name, s.name, s.kind === 'steady' ? 'ตลอด' : `สุ่ม (มานา ${s.mana})`, s.text(1)])} />
      <P>ค่าอัปขั้น: ขั้น 1–3 ใช้แต้มสกิล {rankCost(1).pts} แต้ม · ขั้น 4 ใช้แต้ม {rankCost(4).pts} + หน้าคัมภีร์ {rankCost(4).page} + หมึก {rankCost(4).ink} (ขั้นถัดไปใช้มากขึ้นเรื่อย ๆ)</P>
    </> },
    { id: 'legend', h: 'Legendary Skills · สกิลตำนาน', kw: 'legend นิสัย ตื่น', body: () => <>
      <P>สะสมวันที่ทำนิสัยจริง ปลดล็อกเมื่อครบ {LEGEND_TIERS.join(' / ')} วัน (ขั้น 1/2/3) · "ตื่นเต็มพลัง" เมื่อทำนิสัยนั้น {AWAKE_NEED} วันใน 7 วันล่าสุด ถ้าไม่ครบ สกิลจะให้ผลแค่ครึ่งเดียว</P>
      <Tbl head={['สกิล', 'จากนิสัย', 'ขั้น 3 (ตื่น)']} rows={LEGENDS.map((l) => [l.name, l.from, l.text(l.full[2])])} />
    </> },
    { id: 'languages', h: 'Languages · เรียนภาษา', kw: 'ภาษา อังกฤษ ญี่ปุ่น จีน เกาหลี คำศัพท์ สอบ บทเรียน', body: () => <>
      <P>เปิดจากหน้า นิสัย แล้วกด เรียนภาษา มี 4 ภาษา แต่ละภาษามี 4 ขั้น ขั้นละ 8 บท บทหนึ่งแบ่งเป็น 4 ส่วนสั้น ๆ</P>
      <Ul items={['เริ่มได้ 3 แบบ: เริ่มจาก 0, เลือกขั้นเอง, หรือให้แอปช่วยวัดไม่เกิน 20 ข้อ เปลี่ยนใจได้ตลอด', 'ปุ่มใหญ่ปุ่มเดียวจัดชุดของวันนี้ให้: ทวนคำเก่า เรื่องใหม่ ฟัง แต่งประโยค และข้อที่เคยพลาด วันที่ไม่ไหวมีแบบ 3 นาที', 'คำที่จำได้ดีจะเว้นนานขึ้นเรื่อย ๆ คำที่ลืมกลับมาพรุ่งนี้ หายไปหลายวันก็ไม่กองท่วม', 'เรียนครบบทแล้ว วันถัดไปจะมีเช็กสั้น ๆ ถูก 70% ขึ้นไปถือว่าผ่านและได้ EXP ของบท', 'สอบจบขั้น 32 ข้อที่ไม่ซ้ำแบบฝึก ต้องถูก 26 ข้อ และได้อย่างน้อย 6 จาก 8 ทุกด้าน: ฟัง อ่าน คำศัพท์ ประโยค บทที่ผ่านด้วยการสอบไม่ได้ EXP', 'ปิดคำอ่านไทย คำแปล หรือตัวช่วยอ่านได้ในหน้าตั้งค่าของบทเรียน เสียงใช้เสียงของเครื่องคุณเอง', 'ผลสอบบอกความพร้อมในบทเรียนนี้ ไม่ใช่ใบรับรองระดับภาษา']} />
    </> },
    { id: 'parallel', h: 'Parallel Selves · ตัวตนคู่ขนาน (ภาษา)', kw: 'ภาษา ปริญญา', body: () => <>
      <P>เมื่อเรียนภาษาจบระดับปริญญาตรี ตัวตนคู่ขนานจากภาษานั้นจะเข้าร่วมทีม และพัฒนาขึ้นเมื่อเรียนจบปริญญาโทกับเอก</P>
      <Tbl head={['ภาษา', 'ชื่อ', 'ตรี / โท / เอก']} rows={PARALLEL.map((p) => [p.lang.toUpperCase(), p.name, p.vals.map((v) => p.text(v)).join(' · ')])} />
      <P>ปริญญาเอกครบ 4 ภาษา: {UNISON.text}</P>
    </> },
    { id: 'pets', h: 'Pets · สัตว์เลี้ยง', kw: 'pet pickup เก็บของ คาบของ ฝึก เดินล่า', body: () => <>
      <P>มีผลเฉพาะสัตว์เลี้ยงตัวที่พาไปด้วย · โตเป็นขั้น 2 เมื่อทำนิสัยครบ 30 วัน ความสามารถ ×{PET_STAGE_MULT[1]} · ขั้น 3 (100 วัน) ×{PET_STAGE_MULT[2]}</P>
      <Tbl head={['สัตว์เลี้ยง', 'ราคา', 'ขั้น 1']} rows={Object.entries(PET_PERK).map(([id, p]) => { const it = SHOP.find((x) => x.id === id); return [`${it?.name || 'จิ้งจอกมิ้นต์'} · ${p.name}`, it ? `${(it.price * GEM_TO_FIAT).toLocaleString()} FIAT` : 'ฟรี', p.what(p.base)] })} />
      <P>เดินล่าเอง เพื่อนคาบของได้ครั้งละ {FETCH[0].load} ชิ้น ฝึกแต่ละขั้นแล้ววิ่งไวขึ้น มองหาวัสดุได้ไกลขึ้น และคาบได้ครั้งละ {FETCH.slice(1).map((p) => p.load).join(' / ')} ชิ้นตามลำดับ ของที่มอนทำตกยังเท่าเดิม</P>
      <P>พืชกับวัสดุริมทางต้องรอขึ้นใหม่เหมือนตอนเก็บเอง ส่วนหีบต้องเปิดเอง ส่งเพื่อนไปทำภารกิจหาของแล้วก็ยังพาเดินล่าด้วยกันได้</P>
      <P>ลานเล่น (Party › Pets): ลูบ โยนบอล หรือให้ผลไม้ป่าจนหลอดหัวใจเต็ม ตัวที่พาไปจะอารมณ์ดีถึงเที่ยงคืน: ความสามารถ ×{PET_JOY} (ถ้าเป็นแบบนับจำนวน จะ +1) คาบของจากเกมที่คุณเลือกมาให้วันละ 1 ชิ้น และช่วยในเกมได้วันละ 1 รอบ ยิ่งเล่นจนหัวใจเต็มหลายวัน ความสามารถยิ่งแรง: {BN.JOY.filter(([d]) => d).reverse().map(([d, m]) => `${d} วัน ×${m}`).join(' · ')} (นับวันเก่าด้วย)</P>
      <P>ตัวที่แพงกว่าช่วยได้มากกว่า ราคาจริงในร้านอาจต่างจากตารางเพราะเงินเฟ้อและส่วนลด</P>
    </> },
  ] },
  { id: 'gear', title: 'Gear & Helpers', th: 'อุปกรณ์และของช่วย', icon: 'Shield', sections: [
    { id: 'tiers', h: 'Life Gear · ตราชีวิต (อุปกรณ์จากชีวิตจริง)', kw: 'gear เกราะ แหวน ตราชีวิต', body: () => <P>ตราชีวิตมี {GEAR_TIERS.length} ระดับ ({GEAR_TIERS.map((g) => g.name).join(' → ')}) เลื่อนขั้นเองตามความก้าวหน้าในชีวิตจริงของแต่ละด้าน ซื้อด้วยเงินในเกมไม่ได้ ดูได้ที่การ์ดสมาชิก</P> },
    { id: 'equip', h: 'Equipment · ชุดอุปกรณ์ (ของดรอป)', kw: 'equipment ดาบ ธนู หมวก rarity legend immortal ออปชัน เศษอุปกรณ์ ย่อย', body: ({ rpg }) => <>
      <P>แต่ละแผนที่ดรอปอุปกรณ์ไม่เหมือนกัน (รวม {EQ_ITEMS.length} ชิ้น) สมาชิกใส่ได้คนละ 10 ช่อง อาวุธต้องตรงกับอาชีพ · โอกาสดรอปจากมอนสเตอร์ธรรมดา {pct(EQ_DROP.normal, 0)} หัวหน้า {pct(EQ_DROP.elite, 0)} บอส {pct(EQ_DROP.boss, 0)} · ของที่เพิ่งได้จะเพิ่มแค่พลัง = ระดับแผนที่ × ตัวคูณตามระดับความหายาก (อาวุธนับ ×{KIND_WEIGHT.sword} เสื้อ ×{KIND_WEIGHT.body} · 1 แต้ม = พลังทีม +{EQ_PPT}% รวมไม่เกิน {EQ_CAP}%)</P>
      <Tbl head={['ระดับความหายาก', 'โอกาสดรอป', 'ตัวคูณพลัง', 'ออปชันสูงสุด', 'ย่อยได้เศษ']} rows={EQ_RARITY.map((R) => [R.name, R.drop ? `${R.drop}%` : 'พิธี Immortal เท่านั้น', `×${R.mult}`, `${R.lines} บรรทัด`, R.salvage])} />
      <P>ใช้เศษอุปกรณ์กับ FIAT เพื่อสุ่มออปชัน (โบนัสเสริมของชิ้นนั้น) ล็อกบรรทัดที่ชอบไว้ได้ บรรทัดละ +2 เศษ · ตีขึ้นขั้น {EQ_UP.map((u, i) => `${EQ_RARITY[i].name}→${EQ_RARITY[i + 1].name} ${u.shards} เศษ โอกาส ${pct(u.p, 0)}`).join(' · ')} · พิธี Immortal {EQ_IMM.shards} เศษ + {n(EQ_IMM.fiat)} FIAT โอกาส {pct(EQ_IMM.p, 0)}</P>
      <P>แรงสะสม: พลาดแต่ละครั้ง ชิ้นนั้นได้โอกาสเพิ่ม +{EQ_LUCK.up * 100}% (พิธี Immortal +{EQ_LUCK.imm * 100}%) จนกว่าจะสำเร็จ · ลงค้อนตรงจังหวะ 3 ครั้งเพิ่มได้อีกถึง {BLOWS * 2}%</P>
      <Tbl head={['ชนิด', 'จุดเด่นในตัว (Immortal แผนที่ 8)']} rows={Object.entries(INNATE).map(([k, [o, v]]) => [KIND_NAME[k], `${EQ_OPTIONS.find((x) => x.k === o).name} +${v}${EQ_OPTIONS.find((x) => x.k === o).unit}`])} />
      <P>ชุดประจำแผนที่: สมาชิกคนเดียวกันใส่ของจากแผนที่เดียวกันครบ {SETS.map(([k, b]) => `${k} ชิ้น พลังทั้งชุด +${b * 100}%`).join(' · ')}</P>
      <Tbl head={['ออปชัน', 'ต่อบรรทัด (แผนที่ 8)', 'เพดานรวม']} rows={EQ_OPTIONS.map((o) => [o.name, `${o.max}${o.unit}`, `${o.cap}${o.unit}`])} />
      <P>ร้านรับซื้อคืนทันทีที่ {Math.round(EQ_SHOP * 100)}% ของราคาประเมิน ตั้งให้เก็บ ขาย หรือย่อยเองอัตโนมัติแยกตามระดับความหายากได้ อุปกรณ์ Immortal ที่ตั้งในพิพิธภัณฑ์เพิ่มพลังทีมชิ้นละ {EQ_MUS}% (สูงสุด {EQ_MUS_CAP}%) พิพิธภัณฑ์ไม่ให้ GOLD หรือเศษทอง ดูรายละเอียดของแต่ละชิ้นได้ที่ สมุดภาพ → ไอเทม → อุปกรณ์ หรือหน้ามอนสเตอร์</P>
      {rpg?.eq && <Me>อุปกรณ์ {rpg.eq.bag.length} ชิ้น · พลังจากชุด {rpg.eq.points} แต้ม · เศษอุปกรณ์ {rpg.eq.shards}</Me>}
    </> },
    { id: 'market', h: 'Gear Market · ตลาดและพ่อค้าอุปกรณ์', kw: 'market ตลาด แผง ขาย ราคา พ่อค้า อาทิตย์', body: () => <>
      <P>นำอุปกรณ์มาวางขายที่แผงของตัวเองได้ {EQM.STALL_SLOTS} ชิ้น ตั้งราคา {EQM.PRICE_MIN * 100}–{EQM.PRICE_MAX * 100}% ของราคาประเมิน จะมีนักผจญภัยแวะมาดูทุกชั่วโมงแม้ปิดแอป ยิ่งตั้งถูกยิ่งขายเร็ว · หักค่าธรรมเนียม {EQM.STALL_FEE * 100}% · ขายคืนร้านทันทีได้ {Math.round(EQ_SHOP * 100)}%</P>
      <Tbl head={['ราคา ÷ ราคาประเมิน', 'ระดับ', 'โอกาสขายต่อชั่วโมง', 'รอโดยเฉลี่ย']} rows={[0.6, 0.8, 1, 1.2, 1.5].map((r) => [`${Math.round(r * 100)}%`, EQM.verdictOf(r).t, pct(EQM.saleChance(r)), `${EQM.saleHours(r)} ชม.`])} />
      <P>ตลาดนัดวันอาทิตย์อยู่ที่ Town › Market Stall มีทั้งพ่อค้าอุปกรณ์และพ่อค้าการ์ด (แผงการ์ดเปิดจาก Collection › Cards ได้ด้วย) · พ่อค้าอุปกรณ์จะมาเยี่ยมเมืองทุกวันอาทิตย์ พร้อมสินค้า {EQM.merchantStock('2026-12-06', [{ id: 'meadow' }]).length > 0 ? '2–5' : ''} ชิ้น จากแผนที่ที่ทีมชนะได้ {Math.round(EQM.MERCHANT_WIN * 100)}% ขึ้นไป · ระดับความหายาก {EQM.MERCHANT_RARITY.map((x, i) => `${EQ_RARITY[i].name} ${x}%`).join(' · ')} (สูงสุด Epic) · ราคา 130–180% ของราคาประเมิน · อุปกรณ์จากพ่อค้ายังไม่มีออปชัน</P>
    </> },
    { id: 'enh', h: 'Enhance · ตีบวก', kw: 'enhance คริสตัลเวท ผลึกเวท', body: () => <>
      <P>ใช้ผลึกเวทกับ FIAT พลาดแล้วของไม่หาย แต่ตั้งแต่ +5 ขึ้นไปจะลดลง 1 ขั้น · แรงสะสม: พลาดที่ขั้นไหน ครั้งต่อไปของขั้นนั้นได้โอกาสเพิ่ม +{LUCK_PP * 100}% จนกว่าจะผ่าน · ผลของแต่ละช่อง: {Object.values(ENH_FX).join(' · ')}</P>
      <Tbl head={['ขั้น', 'โอกาสสำเร็จ', 'ผลึก', 'FIAT']} rows={ENH.slice(1).map((e, i) => [`+${i} → +${i + 1}`, pct(e.p, 0), e.c, e.fiat])} />
    </> },
    { id: 'relic', h: 'Relics & Shadows · เครื่องราง และทหารเงา', kw: 'relic shadow', body: ({ rpg }) => <Ul items={[`เครื่องราง: ชาวเมืองทำจากวัสดุ ใส่ได้ 3 ช่อง (+1 ที่เลเวล 20 และ 40)${rpg ? ` · ตอนนี้ ${relicSlots(rpg.level)} ช่อง` : ''}`, `ทหารเงา: ซื้อด้วย GOLD + FIAT ช่องปลดที่เลเวล ${SHADOW_SLOT_LV.join(' / ')}`]} /> },
  ] },
  { id: 'town', title: 'Town', th: 'เมือง', icon: 'em_village', sections: [
    { id: 'buildings', h: 'Buildings · อาคาร', kw: 'building ฟาร์ม บ้าน ศาลากลาง แปลง', body: () => <>
      <P>ศาลากลางกำหนดจำนวนแปลง ({HALL.plots.join(' / ')} แปลง) · บ้านพักเก็บค่าเช่าได้คนละ {HOUSE_RENT} FIAT/วัน แต่ถ้ามีบ้านมากกว่าอาคารอื่น เมืองจะแออัดและความสุขลด</P>
      <Tbl head={['อาคาร', 'ขั้น 1 → สูงสุด']} rows={Object.values(BUILDINGS).filter((b) => b.perkText).map((b) => [b.name, `${b.perkText(b.perk[0])} → ${b.perkText(b.perk[b.perk.length - 1])}`])} />
    </> },
    { id: 'happy', h: 'Happiness · ความสุขของเมือง', kw: 'happiness ความสุข', body: ({ rpg }) => {
      const T = rpg?.town
      return <>
        <P>ความสุขมาจาก: พื้นฐาน 40 · บันทึกต่อเนื่อง (+1/วัน สูงสุด 20) · ของแต่ง · NPC · วัดบนเขา · ถ้ามีบ้านมากกว่าอาคารอื่นเกิน 1 หลัง หักหลังละ 3 · แสดงสูงสุด 100%</P>
        <Tbl head={['ผลของความสุข', 'สูตร', '0%', '50%', '100%']} rows={[
          ['รายได้เมืองรายวัน', '× (0.6 + ความสุข ÷ 250)', '×0.60', '×0.80', '×1.00'],
          ['พลังกายโบนัสรายชั่วโมง', 'โอกาส ความสุข ÷ 2', pct(happyBonusChance(0), 0), pct(happyBonusChance(50), 0), pct(happyBonusChance(100), 0)]]} />
        <P>เมื่อความสุขเกิน 100 ส่วนที่เกินจะสะสมเป็นความรุ่งเรืองของเมือง</P>
        {T && <Me>ความสุข {T.happiness}% → รายได้เมือง ×{T.happyMult.toFixed(2)} · ทุกชั่วโมงมีโอกาส {pct(happyBonusChance(T.happiness), 0)} ได้พลังกาย +1</Me>}
      </>
    } },
    { id: 'prosper', h: 'Prosperity · ความรุ่งเรือง', kw: 'prosperity คาราวาน ความสุข รายได้เมือง', body: ({ rpg }) => <>
      <P>ทุก {PROSPER_STEP} แต้ม รายได้เมือง +1% (สูงสุด +{PROSPER_MAX_PCT}%)</P>
      <Tbl head={['แต้ม', 'ขั้น', 'ได้อะไร']} rows={PROSPER_TIERS.map((t) => [t.at, t.name, t.text])} />
      {rpg?.town && <Me>ความรุ่งเรือง {rpg.town.prosperity} แต้ม · รายได้เมือง +{rpg.town.prosperPct}%</Me>}
    </> },
    { id: 'land', h: 'Town Level · ระดับเมืองและที่ดิน', kw: 'land ขยายเมือง รายได้เมือง พลังกาย', body: ({ rpg }) => <>
      <P>เมื่อขยายเมือง ถนนและบรรยากาศของเมืองในหุบเขาจะเปลี่ยนตามระดับ โบนัสของระดับใหม่ใช้แทนโบนัสเดิม (ไม่บวกกัน)</P>
      <Tbl head={['ระดับ', 'ชื่อ', 'ค่าขยาย', 'บัฟ']} rows={LAND.slice(1).map((l) => [`L${l.lv}`, l.name, l.cost ? `${n(l.cost[0])} FIAT + ${l.cost[1]} GOLD` : '—', [l.townPct && `รายได้เมือง +${l.townPct}%`, l.stamina && `พลังกาย +${l.stamina}/วัน`].filter(Boolean).join(' · ') || '—'])} />
      {rpg?.town && <Me>ระดับ {rpg.town.landLv} · {rpg.town.land.name}</Me>}
    </> },
    { id: 'npc', h: 'NPCs · ชาวเมืองและการอัปขั้น', kw: 'npc จ้าง ค่าแรง', body: () => <>
      <P>จ่ายค่าจ้างครั้งเดียว หลังจากนั้นหักค่าแรงรายวันตอนกดเก็บรายได้เมือง ถ้า FIAT ไม่พอ ระบบจะไม่หักและ NPC ยังทำงานต่อ · อัปขั้นได้ถึง {NPC_MAX_LV} ด้วยของประจำตัวจากมอนสเตอร์ + วัสดุ + FIAT</P>
      <Tbl head={['NPC', 'ค่าจ้าง', 'ค่าแรง/วัน', 'ผล']} rows={NPCS.map((x) => [x.name, x.cost[1] ? `${x.cost[1]} GOLD` : `${x.cost[0]} FIAT`, x.wage, x.perkText])} />
    </> },
    { id: 'exchange', h: 'Exchange & Inflation · แลกเงินและเงินเฟ้อ', kw: 'exchange gold xau เงินเฟ้อ ราคาทอง', body: () => <Ul items={['เรต = ราคาทองโลกจริง (XAUUSD) ÷ 8 จำกัด 300–900 FIAT ต่อ 1 GOLD', `แลกได้สัปดาห์ละ ${EXCHANGE_WEEKLY} GOLD`, 'ดูประวัติการได้และใช้ FIAT/GOLD ได้ที่ Town › Economy แยกตามเดือนและหมวด รายการที่เก่าเกิน 300 รายการล่าสุดจะรวมเป็นยอดรายเดือน', 'ถ้าใช้เงินรางวัลไปแล้ว แต่ภายหลังลบรายการที่ทำให้ได้รางวัลนั้น ยอดจะแสดง 0 และขึ้นว่า “ติดค้าง” ระบบจะหักคืนจากรายได้ครั้งต่อไปเอง คุณไม่ต้องทำอะไร', 'เรตต่ำกว่าค่าเฉลี่ย 30 วัน = ใช้ FIAT แลก 1 GOLD น้อยกว่าปกติ (ชี้หรือแตะกราฟในการ์ดแลกเงินเพื่อดูแต่ละวัน)', `เงินเฟ้อ FIAT +${INFLATION * 100}%/เดือน สูงสุด +${Math.round((INFLATION_CAP - 1) * 100)}% · ถ้าตั้งใจจะซื้อของด้วย FIAT ซื้อก่อนสิ้นเดือนถูกกว่า`]} /> },
  ] },
  { id: 'boss', title: 'Bosses & Quests', th: 'บอสและเควสต์', icon: 'em_dragon', sections: [
    { id: 'debt', h: 'Debt Bosses · บอสหนี้', kw: 'หนี้ บัตรเครดิต มังกร โกเลม จ่ายหนี้', body: () => <Ul items={['HP ของบอสคือยอดหนี้จริง เมื่อบันทึก "ชำระหนี้" HP จะลดลงอัตโนมัติ ไม่ต้องกดโจมตีในเกม', 'มังกรบัตรเครดิต: HP = ยอดค้างในบัตรทั้งหมด เมื่อรูดบัตรเพิ่ม HP จะฟื้นขึ้น และเมื่อเลยกำหนดชำระ บอสจะคลั่ง', 'โกเลมผ่อนผ่านบัตร: ระบบลงค่างวดในบิลบัตรให้เองทุกวันตัดรอบ คุณแค่จ่ายบิลบัตร', 'การ์ด "หนี้ที่ต้องจ่ายเดือนนี้" บอกยอดบิล วันครบกำหนด และสถานะ']} /> },
    { id: 'quests', h: 'Story Quests · เควสต์เรื่องราวและเควสต์รายสัปดาห์', kw: 'quest ส่งของ', body: () => <Ul items={['เควสต์เรื่องราวส่งได้ครั้งเดียวต่อเควสต์ งานหัวหน้าให้หมึกเวท หน้าคัมภีร์ และคริสตัลเวท งานบอสให้แต้มสกิลอิสระ เศษทอง และคริสตัลเวท ตรวจรายการของที่ต้องส่งบนกระดานก่อนออกล่า', 'เควสต์รายสัปดาห์มี 3 ช่อง ได้แก่ ของฝาก ล่าหัวหน้า และภารกิจบอส เลือกแผนที่ได้แยกกันทุกช่อง', 'แตะไอเทมเพื่อดูว่าใช้ส่งงานไหนหรือพัฒนา NPC คนใดได้บ้าง ถ้าของที่มีต้องใช้ทั้งหมด กระเป๋าจะเตือนว่าอย่าเพิ่งขาย']} /> },
    { id: 'hearts', h: 'Friends · หัวใจชาวเมือง', kw: 'หัวใจ เพื่อน ของขวัญ ชาวเมือง', body: ({ rpg }) => <><Ul items={[`ส่งเควสต์ให้ชาวเมืองคนไหน หัวใจของคนนั้นก็เพิ่ม เควสต์ที่เคยส่งไปแล้วนับด้วย ครบ ${HEART_AT.join(', ')} ครั้ง ได้หัวใจดวงที่ 1 ถึง 5`, 'สัญญากิลด์นับให้หัวหน้ากิลด์ ชนะ Moonlight Heist ครั้งแรกของวันนับให้เจ้าของหีบ', 'หัวใจเต็ม 5 ดวงได้ของแต่งเมืองจากคนนั้น 1 ชิ้น ตั้งบนถนนหน้าเมือง ไว้ดูเล่น ไม่มีโบนัส', 'ดูหัวใจทั้ง 6 คนได้บนกระดานเควสต์ที่ Quests › Weekly']} /><Me>{(rpg?.hearts || []).map((x) => `${x.name} ${x.n}/5`).join(' · ')}</Me></> },
    { id: 'feast', h: "Today's Feast · งานเลี้ยงท้ายวัน", kw: 'ฉลอง สรุปวัน พลุ งานเลี้ยง', body: () => <Ul items={[`ตั้งแต่ ${FEAST_FROM}:00 น. กด JOIN ที่หน้า Town ชาวเมืองจะมานั่งโต๊ะเดียวกันแล้วนับสิ่งที่ท่านทำวันนี้ทีละเรื่อง ได้แก่ นิสัย บันทึกรายการเงิน ออมหรือจ่ายหนี้ ออกล่า เล่นเกม และช่วยชาวเมือง`, `หลัง ${FEAST_AUTO}:00 น. จะเปิดเองวันละครั้งเมื่อเข้าหน้า Town ยิ่งทำหลายเรื่องงานยิ่งใหญ่ มี 4 ระดับ`, 'นับเป็นจำนวนครั้งเท่านั้น ไม่แสดงจำนวนเงิน และไม่มีรางวัล']} /> },
    { id: 'weekly', h: 'Weekly Quests & Lucky Wheel · เควสต์สัปดาห์และวงล้อนำโชค', kw: 'quest wheel วงล้อ แผนที่ เศษทอง gold สัปดาห์', body: () => <>
      <P>เลือกเควสต์บนกระดานแล้วเลือกแผนที่ที่ต้องการส่ง ระบบจะแสดงโอกาสชนะของปาร์ตี้ (มอนทั่วไป / หัวหน้า / บอส แล้วแต่ช่อง) ถ้าไม่เลือกเอง ระบบจะเลือกแผนที่ยากที่สุดที่ชนะได้ {Math.round(AUTO_WIN * 100)}% ขึ้นไปให้ · คุณเปลี่ยนแผนที่ได้ก่อนส่งเควสต์ แต่ละช่องส่งได้สัปดาห์ละครั้ง</P>
      <P>ขั้นรางวัลตามระดับแผนที่: ขั้น 1 = ระดับ 1–3 · ขั้น 2 = ระดับ 4–5 · ขั้น 3 = ระดับ 6–8 · FIAT = ค่าต่อระดับ × ระดับแผนที่</P>
      <Tbl head={['ช่อง', 'ขั้น 1', 'ขั้น 2', 'ขั้น 3', 'FIAT']} rows={WQ_SLOTS.map((sl) => [WQ_SLOT_NAME[sl], ...WQ_ITEMS[sl].map(rewardText), `${WQ_FIAT[sl]} × ระดับแผนที่`])} />
      <P>เมื่อส่งเควสต์รายสัปดาห์ ได้หมุนวงล้อนำโชคช่องละ 1 ครั้ง ระบบสุ่มผลตอนส่ง (สูตรในตั้งค่าไม่มีผล) · GOLD และเศษทองคำมีเฉพาะในวงล้อของช่องภารกิจบอส</P>
      <Tbl head={['วงล้อภารกิจบอส', 'ขั้น 1', 'ขั้น 2', 'ขั้น 3']} rows={WHEEL.c.map((p, i) => [p.name || REWARD_NAME[p.k] || p.k, ...[1, 2, 3].map((b) => `${wheelOdds('c', b)[i].pct}%`)])} />
      <Tbl head={['วงล้อของฝาก / ล่าหัวหน้า (ขั้น 3)', 'ของฝาก', 'ล่าหัวหน้า']} rows={WHEEL.a.map((p, i) => [p.name || REWARD_NAME[p.k] || p.k, `${wheelOdds('a', 3)[i].pct}%`, `${wheelOdds('b', 3)[i].pct}%`])} />
    </> },
    { id: 'chests', h: 'Discipline Chests · หีบวินัย', kw: 'chest หีบ อั่งเปา ตรุษจีน', body: () => <Ul items={['ออกกำลังกาย 14 วันติด (วันที่ทำได้ 50% ของเซ็ตขึ้นไปนับ) · ไม่กินแป้ง 7 วันติด · นั่งสมาธิ 21 วันติด · ไม่ใช้เงิน 7 วันติด', 'อ่านหนังสือจบเล่ม · ชนะปีศาจนิสัยประจำเดือน · ออมได้ 20% ทั้งเดือน · ปลดหนี้ก้อนหนึ่งได้', 'หีบวินัยให้ FIAT แต้มสกิล หน้าคัมภีร์ และวัสดุ หีบระดับสูงมีดาวแห่งวินัยด้วย', 'หีบรายวันให้ FIAT และช่วงตรุษจีนมีโอกาสพบอั่งเปา GOLD']} /> },
  ] },
  { id: 'collect', title: 'Collection', th: 'สะสม', icon: 'em_album', sections: [
    { id: 'cards', h: 'Cards · การ์ด', kw: 'card อัลบั้ม', body: () => <>
      <P>เปิดการ์ดในอัลบั้มเพื่ออ่านเรื่องของมอนสเตอร์ ร่างปกติและร่างเรืองแสงมีการ์ดคนละใบ ชนะมอนธรรมดามีโอกาสได้การ์ดร่างปกติ {pct(CARD_DROP.normal)} หัวหน้า ×2 บอส ×3 การ์ดมีเลเวลสูงสุด {CARD_MAX} ใบที่ได้เกินจากนั้นขายได้ที่ {Math.round(SELL_RATE * 100)}% ของราคาพ่อค้า</P>
      <Tbl head={['ความสามารถการ์ด', 'ต่อใบ (เลเวล 1)', 'เพดานรวม']} rows={Object.values(ABILITY).map((a) => [a.name, `${a.unit}%`, a.cap ? `${a.cap}%` : '—'])} />
    </> },
    { id: 'realm', h: 'Realms · ดินแดน', kw: 'realm มูลค่าสุทธิ', body: () => <Tbl head={['ดินแดน', 'มูลค่าสุทธิสูงสุดที่เคยถึง']} rows={REALMS.map((r) => [r.name, !Number.isFinite(r.min) ? 'ติดลบ' : `${n(r.min)} บาทขึ้นไป`])} /> },
    { id: 'ach', h: 'Achievements · ความสำเร็จชีวิต', kw: 'achievement รางวัล', body: () => <>
      <P>ความสำเร็จชีวิตจริงให้ FIAT + แต้มสกิลอิสระ 1 แต้ม ไม่มี GOLD · ความสำเร็จนิสัย/เงินให้ GOLD 3 · ความสำเร็จในเกมมีไว้สะสม ไม่มีรางวัล</P>
      <Tbl head={['ความสำเร็จ', 'FIAT']} rows={LIFE_ACH.map((a) => [a.name, n(a.fiat)])} />
    </> },
  ] },
  { id: 'life', title: 'Real Life Link', th: 'ชีวิตจริงกับเกม', icon: 'em_moneybag', sections: [
    { id: 'phase', h: 'Money Steps · ขั้นการเงินและการแบ่งเงิน', kw: 'phase แบ่งเงิน สำรอง พลังกาย ลงทุน', body: ({ rpg }) => <>
      <P>เมื่อมีเงินเข้า ระบบจะเติมกระเป๋ากันชำระหนี้ให้ครบก่อน แล้วจึงแบ่งเงินที่เหลือตามขั้นการเงิน (ตั้งปลายทางได้ที่ ตั้งค่า → การเงิน) · เป้าเงินสำรองเริ่มต้น {FIN_DEFAULTS.emergencyMonths} เดือน</P>
      <Tbl head={['ขั้นการเงิน', 'เงื่อนไข', 'ใช้ชีวิต / สำรอง / ลงทุน', 'พลังกาย']} rows={PHASES.slice(1).map((p) => [`${p.n} ${p.name}`, p.when, `${p.living} / ${p.emergency} / ${p.invest}`, PHASE_STAMINA[p.n] ? `+${PHASE_STAMINA[p.n]}` : '—'])} />
      {rpg?.fin && <Me>ขั้นการเงิน {rpg.fin.phase} · เงินสำรอง {monthsText(rpg.fin)} เดือน</Me>}
    </> },
    { id: 'dca', h: 'DCA · ลงทุนประจำและกระสุนรอจังหวะ', kw: 'dca กระสุน ไม้สอง รอจังหวะ', body: () => <Ul items={['เริ่มใช้งานได้จาก ตั้งค่า → การเงิน → แบ่งเงินลงทุน', `ส่วนลงทุนแบ่งต่อ DCA : กระสุน (เริ่มต้น ${FIN_DEFAULTS.dcaPct}:${100 - FIN_DEFAULTS.dcaPct}) เมื่อเงินกระสุนเต็มเพดาน (${FIN_DEFAULTS.ammoCapMonths} เท่าของส่วน DCA) ส่วนที่เกินจะไปเข้า DCA`, 'รอบ DCA = จากวันเงินเดือนเข้าถึงรอบถัดไป ซื้อสินทรัพย์อะไรก็ได้ด้วยเงินในกระเป๋า DCA ก็นับว่าทำรอบนั้นแล้ว', 'กระสุนคือเงินที่เก็บไว้ซื้อตอนราคาลง คุณเลือกจังหวะเอง ระบบไม่บอกให้ซื้อหรือขาย']} /> },
    { id: 'areas', h: 'Life Buffs · บัฟจากชีวิต 5 ด้าน', kw: 'status radar ร่างกาย', body: () => <>
      <P>บัฟการล่ารายวันคำนวณจากคะแนนของแต่ละด้าน (30 วันล่าสุด) × ค่าสูงสุดของบัฟนั้น</P>
      <Tbl head={['ด้าน', 'มาจาก', 'บัฟสูงสุด']} rows={AREAS.map((a) => [a.name, a.parts.map((x) => PART_NAME[x] || x).join(', '), LIFE_BUFF[a.id]?.what(LIFE_BUFF[a.id].max)])} />
    </> },
    { id: 'services', h: 'Town Services · โรงฝึก คัดลอกคัมภีร์ คณะสำรวจ งานฉลอง', kw: 'บริการ โรงฝึก ฝึก คัดลอก คัมภีร์ หน้าคัมภีร์ หมึก สำรวจ คณะสำรวจ งานฉลอง เทศกาล ความสุข เพดาน', body: () => <Ul items={[
      `อยู่ที่ Town › NPCs · โบนัสต่อสู้จากระบบเสริมทั้งหมด (โรงฝึก สกิลขั้นสูง Academy รูน ฝึกเงา ฝึกสัตว์เลี้ยง) รวมกันไม่เกิน พลัง +${V2_CAP.power}% โอกาสชนะ +${V2_CAP.win} แต้ม มานา +${V2_CAP.mana} วัสดุ +${V2_CAP.mat}% และไม่เพิ่มโอกาสได้การ์ด อุปกรณ์ หรือเศษทอง`,
      `โรงฝึก ${TRAIN_DAYS} วัน พื้นฐาน ${TRAIN_PRICE.basic} / ขั้นสูง ${TRAIN_PRICE.adv} FIAT ฝึกได้ทีละ 1 วิชา: ${Object.values(TRAIN).map((t) => `${t.name} ${t.text(t.v[0])}`).join(' · ')} (ขั้นสูงได้ 1.5 เท่า)`,
      `ห้องคัดลอกคัมภีร์: ${SCRIBE.map((r) => `${r.name} ${r.fiat} FIAT + ${Object.entries(r.need).map(([k, v]) => `${itemName(k)} ${v}`).join(' ')} (สัปดาห์ละ ${r.week})`).join(' · ')}`,
      `คณะสำรวจ ${EXPEDITION.fiat} FIAT กลับใน ${EXPEDITION.days} วันพร้อมวัสดุทั่วไปที่เลือก ${EXPEDITION.qty} ชิ้นจากแผนที่ที่ไปได้ ส่งได้ทีละคณะ`,
      `ระหว่างทางทีมส่งจดหมายมาถามวันละฉบับ รวม ${LETTERS} ฉบับ ตอบได้ 2 แบบ ไม่มีคำตอบผิด ไม่ตอบก็ไม่เสียอะไร · ตอบแบบ${Object.values(WAYS).map((w) => w.th).join(' ')} แบบไหนมากที่สุด ได้ของฝากแบบนั้นมาตั้งในเมือง มีทั้งหมด ${KEEP_LIST.length} ชิ้น เลือกตั้งบนถนนได้ที่ Decor › ของฝาก (เพื่อความสวยงาม ไม่มีโบนัส)`,
      `บริการ NPC: NPC ที่อัปถึงขั้น 3 และ 5 ทำให้บริการถูกลงหรือดีขึ้น · ${Object.entries(NPC_SERVICE).map(([id, x]) => `${NPC_NAME_TH[id]}: ${x.what} ${x.boost ? 'ดีขึ้น' : 'ถูกลง'} ${x.pct.join('/')}%`).join(' · ')} · ลดเฉพาะ FIAT ไม่ลดเศษหรือวัสดุ · จัดเทศกาลเมืองครั้งแรกได้ “${FESTIVAL_KEEPSAKE.name}” เป็นของที่ระลึก`,
      `${Object.values(EVENTS).map((e) => `${e.name} ${e.fiat.toLocaleString()} FIAT ความสุข +${e.happy} ${e.days} วัน`).join(' · ')} จัดสองงานพร้อมกันจะนับแค่งานที่ให้มากกว่า ความสุขที่เกิน 100 ไม่เพิ่มรายได้เมือง`,
    ]} /> },
    { id: 'mastery', h: 'Mastery & Academy · สกิลขั้นสูง วิชา และงานวิจัยสายพันธุ์', kw: 'mastery มาสเตอรี่ grand master academy อคาเดมี วิชา สกิลประสาน วิจัย research แต้มสกิล ล้น', body: () => <Ul items={[
      `สกิลขั้นสูง (Mastery): สกิลที่อัปถึงขั้น 5 เรียนต่อได้ 2 สาย สายละ 3 ขั้น ใช้แต้มสกิล ${MASTERY_COST.slice(1).join('/')} (ใช้แต้มของสมาชิกก่อน แล้วค่อยใช้แต้มอิสระ) และสมาชิกต้องมีเลเวล ${MASTERY_LV.slice(1).join('/')} · เรียนได้ทั้ง 2 สายแต่ใช้ได้ทีละสาย สลับฟรี · ขั้น I/II ได้ 1/3 และ 2/3 ของขั้น III · เรียนครบทั้ง 2 สายถึงขั้น III ได้ฉายา Grand Master (ไม่เพิ่มพลัง)`,
      ...Object.entries(SKILL_MASTERY).map(([id, m]) => `${TREE_BY_ID[id].name}: ${m.a.name} ${m.a.what} +${m.a.v}${m.a.unit} / ${m.b.name} ${m.b.what} +${m.b.v}${m.b.unit} (ขั้น III)`),
      `Academy (Party › Skills): เรียนด้วยแต้มสกิลอิสระ + FIAT เปิดใช้พร้อมกันได้ วิชาขั้นสูง 1 วิชา กับสกิลประสาน 1 วิชา · ${ACADEMY.map((c) => `${c.name} ${c.sp} แต้ม ${c.fiat.toLocaleString()} FIAT (${c.what})`).join(' · ')}`,
      `งานวิจัยสายพันธุ์ (สมุดภาพ → มอนสเตอร์): ขั้น 1/2/3 ใช้ ${RESEARCH_COST.slice(1).map((c) => `${c.fiat.toLocaleString()} FIAT + ของประจำตัว ${c.trophy}`).join(' / ')} และต้องล่าตัวนั้นครบ (ทั่วไป ${RESEARCH_GATE.normal.join('/')}, หัวหน้า ${RESEARCH_GATE.elite.join('/')}, บอส ${RESEARCH_GATE.boss.join('/')}) · ขั้น 2 ชนะตัวนั้น +1 แต้ม ขั้น 3 +2 แต้มและ EXP +5%`,
      `ทุกอย่างรวมกับโรงฝึกแล้วไม่เกินเพดานนี้: พลัง +${V2_CAP.power}% ชนะทั่วไป +${V2_CAP.win} ชนะตามประเภท (มอนเร็ว เกราะหนา สายเวท หัวหน้า/บอส วิจัย) รวมไม่เกิน +${V2_CAP.kind} ต่อมอนหนึ่งตัว มานา +${V2_CAP.mana} วัสดุ +${V2_CAP.mat}% ของหายาก +${V2_CAP.rare}`,
    ]} /> },
    { id: 'drill', h: 'Runes & Training · รูน ฝึกเงา และฝึกสัตว์เลี้ยง', kw: 'rune รูน ช่องรูน สลัก ฝึกเงา ทหารเงา ฝึกสัตว์เลี้ยง pet shadow training', body: () => <Ul items={[
      `รูน (Party › Gear → แตะของ): ระดับ Epic มี ${RUNE_SOCKETS[2]} ช่อง Legendary ${RUNE_SOCKETS[3]} Immortal ${RUNE_SOCKETS[4]} · เปิดช่องที่ 1/2/3 ใช้ ${RUNE_OPEN.map((c) => `${c.fiat.toLocaleString()} FIAT + เศษอุปกรณ์ ${c.shards}`).join(' / ')} · เปลี่ยนชนิดรูน ${RUNE_RECARVE.fiat} FIAT + เศษ ${RUNE_RECARVE.shards}`,
      `ชนิดรูน (ต่อช่อง): ${RUNE_KINDS.map(runeText).join(' · ')} · นับเฉพาะของที่สมาชิกในทีมใส่อยู่ · ถ้าขายหรือย่อยอุปกรณ์ รูนจะหายไปด้วย`,
      `ฝึกเงา (Party › Shadows → แตะตัวที่มี): ขั้น I/II/III ${SHADOW_TRAIN.map((x) => `${x.fiat.toLocaleString()} FIAT + ออกรบครบ ${x.fights.toLocaleString()} ครั้ง`).join(' / ')} · ได้โบนัสตามความถนัดของตัวนั้น (เช่น ${tierText('power', 3)} หรือ ${tierText('win', 3)} ที่ขั้น III) · โบนัสนี้นับแค่ ${SHADOW_TRAIN_ACTIVE} ตัวแรกที่ฝึกแล้วและออกรบอยู่`,
      `แนวหน้าป้องกันเมือง (แตะทหารเงาที่ออกรบ): วางได้ ${FRONT_SLOTS} ตัว ตัวที่ถนัดต่อสู้ (พลังทีม กันแพ้ หัวหน้า/บอส ป้องกันเมือง) ช่วยป้องกันเมืองตอนถูกบุก +${FRONT_PCT}% ต่อตัว`,
      `ฝึกสัตว์เลี้ยง (ตัวละคร → สัตว์เลี้ยง): ขั้น I/II/III ${PET_TRAIN.map((x) => `${x.toLocaleString()} FIAT`).join(' / ')} · เพิ่มความถนัดของตัวนั้น (เช่น หมูออมสิน ${tierText('stamina', 3)}) · มีผลเมื่อพาตัวนั้นไปด้วย`,
      `ทั้งหมดรวมกับโรงฝึก สกิลขั้นสูง และ Academy แล้วไม่เกินเพดานนี้: พลัง +${V2_CAP.power}% ชนะ +${V2_CAP.win} แต้ม EXP +${V2_CAP.xp}% มานา +${V2_CAP.mana} พลังกาย +${V2_CAP.stamina} วัสดุ +${V2_CAP.mat}% ของหายาก +${V2_CAP.rare}% ฟันฟรี +${V2_CAP.free}% · ไม่เพิ่มโอกาสได้การ์ด อุปกรณ์ หรือเศษทอง`,
    ]} /> },
    { id: 'legacy', h: 'Endgame · โครงการเมือง ของสะสม GOLD และงานวิจัยมรดก', kw: 'โครงการเมือง หอจดหมายเหตุ สถาบัน หอเกียรติยศ พิพิธภัณฑ์ มหาวิหาร ของสะสม gold legacy มรดก ฉายา', body: () => <Ul items={[
      `โครงการเมือง (Town › Buildings) สร้างครั้งเดียว ไม่บังคับ: ${PROJECTS.map((p) => `${p.name} ระดับเมือง ${p.land}+ ${p.fiat.toLocaleString()} FIAT — ${p.what}`).join(' · ')}`,
      `ของสะสม GOLD (สะสม → ความสำเร็จ) ไม่เพิ่มพลัง: ${GOLD_ITEMS.map((x) => `${x.name} ${x.gold}`).join(' · ')} GOLD`,
      `ชุดการจัดทีม (Party › Skills): บันทึกได้ ${BUILD_SLOTS} ช่อง (+${BUILD_SLOTS_INSTITUTE} เมื่อสร้างสถาบันนักผจญภัย) จำสายสกิลขั้นสูงที่ใช้ วิชา Academy ท่าทีปาร์ตี้ ทหารเงาที่ออกรบ และของติดตัวไว้ให้ สลับได้ฟรี (ไม่รวมแต้มค่าสถานะ)`,
      `งานวิจัยมรดก (Party › Skills): ใช้แต้มสกิลอิสระที่เหลือแลกฉายา ใส่ได้สัปดาห์ละ ${LEGACY_WEEK} แต้ม · ${LEGACY_TIERS.map((t) => `${t.name} ${t.sp} = ${t.reward}`).join(' · ')} · หลังจากนั้นทุก ${LEGACY_ETERNAL} แต้มได้เกียรติประวัติ Eternal 1 ขั้น · แต้มที่ใส่แล้วเอาคืนไม่ได้ และไม่ได้ FIAT GOLD หรือพลัง`,
    ]} /> },
    { id: 'weekly', h: 'Weekly Extras · นโยบายเมือง คำขอพ่อค้า เส้นทางนำโชค', kw: 'นโยบาย policy คำขอพ่อค้า request เส้นทางนำโชค route รายสัปดาห์', body: () => <Ul items={[
      `นโยบายเมือง (Town › Overview) เลือกฟรีสัปดาห์ละ 1 ข้อ เปลี่ยนได้ เริ่มใหม่ทุกวันจันทร์: ${POLICIES.map((p) => `${p.name} — ${p.what}`).join(' · ')}`,
      `คำขอพ่อค้า (Bag › Items) สัปดาห์ละ 3 รายการ: วัสดุทั่วไป ${REQUEST_QTY[0]} · ของประจำตัวมอนสเตอร์จากแผนที่ที่ไปได้ ${REQUEST_QTY[1]} · วัสดุทั่วไป ${REQUEST_QTY[2]} ชิ้น ได้ราคาขาย +${Math.round((REQUEST_MARKUP - 1) * 100)}% และหมึก / คริสตัลเวท / หน้าคัมภีร์ อย่างละ 1 · ไม่เคยขอของหายาก เศษทอง หรือดาว`,
      `เส้นทางนำโชค (Adventure › Hunt): ทุกสัปดาห์มีแผนที่ 1 แห่งที่ล่าแล้วได้ EXP +${ROUTE_XP}% (รวมกับระบบเสริมอื่นไม่เกิน +${V2_CAP.xp}%)`,
    ]} /> },
    { id: 'games', h: 'Activities · กติกาของแต่ละกิจกรรม', kw: 'Crystal Duel ดวลการ์ด เกมการ์ด duel ลีก league แรงก์ COIN ซองการ์ด ผงคริสตัล จัดเด็ค ผู้มาเยือน ล้อมเมือง siege ขุมทรัพย์ treasure โรงช่าง craft ทัวร์นาเมนต์ tournament บอสประจำเดือน ปริศนาการ์ด card puzzle ตกปลา fishing พ่อค้า merchant คาราวานค้าขาย trade กิจกรรม มินิเกม', body: () => <Ul items={[
      `กติการ่วม: เล่นได้ตามโควตาของแต่ละกิจกรรม วันใหม่เริ่มตอนเที่ยงคืน สัปดาห์ใหม่เริ่มวันจันทร์ · สิ่งที่ยืนยันไปแล้วแก้ไม่ได้ และปิดแอปเปิดใหม่ผลก็ไม่เปลี่ยน · รางวัลเป็นตั๋วผจญภัย (รวมทุกกิจกรรมไม่เกิน ${TICKET_WEEK} ใบต่อสัปดาห์) กับวัสดุทั่วไปเล็กน้อย ไม่มี GOLD`,
      `🏰 Siege (Tower Defense › Events สัปดาห์ละครั้ง): กันเมือง ${SG.DAYS} คืน คืนละด่าน ${SG.NIGHT.waves.join(', ')} ระลอก · HP เมืองนับต่อกันทั้ง 3 คืน มอนที่หลุดเข้าประตูทำให้ HP เมืองลด คืนหนึ่งเสียได้ไม่เกินราว ${Math.round(SG.NIGHT.cap * 100)}% ถ้าให้ทีมกันแทนเสียราว ${Math.round(SG.NIGHT.team * 100)}% (ปัดเศษขึ้น ตัวเลขจริงบอกไว้บนการ์ด) · กองทัพมี ${Object.keys(SG.ARMY_LAW).length} แบบ แต่ละแบบมีกฎของตัวเอง · HP เมืองเหลือ 80% ขึ้นไปได้ทอง 50% ขึ้นไปได้เงิน · ตั๋ว ${medals(SG.REWARD)}`,
      `🗺️ Treasure Trail (Deep Dungeon › Events สัปดาห์ละครั้ง): มีประตู ${TR.DOORS} บาน ขุมทรัพย์อยู่หลังบานเดียว · ลงดันเจี้ยนวันละรอบ ผ่าน 1 รอบได้เบาะแส 1 ข้อ ผ่านด้วยเกรด A ได้ 2 ข้อ เบาะแสตัดประตูที่ผิดออก · มีเบาะแสแล้วเลือกเปิดประตูได้ ต้องล้มผู้เฝ้าให้ได้ เปิดผิดบานก็รู้ว่าไม่ใช่บานนั้น · เจอในวันที่ 1–5 ได้ตั๋ว ${TR.DOOR_TICKETS.join(' / ')} ไม่เจอได้ 1`,
      `🔨 Craft Orders (Blade Forge › Events สัปดาห์ละ 1 ใบสั่ง): ลูกค้าสั่งอาวุธ ${CR.PIECES} เล่ม ตีเองใน Blade Forge ให้ครบภายใน ${CR.PIECE_DAYS} วัน วันละเล่ม (โต๊ะช่างขั้น 5 ได้วันละ 2 เล่ม) · ลูกค้าแต่ละคนอยากได้ไม่เหมือนกัน เช่น คมมาก ทนมาก ประหยัดค้อน หรือรีบใช้ เล่มที่ถูกใจนับเป็นคะแนน · ถูกใจครบ ${CR.PIECES} เล่มได้ทอง (ลูกค้ารีบต้องครบใน 3 วัน) 2 เล่มได้เงิน เล่มที่ไม่ผ่านการลองฟันไม่นับ · ตั๋ว ${medals(CR.REWARD)} (ทองได้หมึกเพิ่ม)`,
      `🏆 Tournament (Brawl › Events สัปดาห์ละครั้ง): 4 แมตช์ วันละ 1 แมตช์ แพ้คือตกรอบ · สู้ใน Brawl คู่แข่งแต่ละคนต่อยไม่เหมือนกัน ก่อนเริ่มเลือกรุ่นและสไตล์ ความชำนาญ Lv 10 เลือกท่าติดตัวได้ 1 อย่าง Lv 20 ได้ 2 อย่าง · ให้ทีมขึ้นแทนได้ โอกาสชนะ ${Object.values(TN.TEAM_ODDS).map((x) => `${Math.round(x * 100)}%`).join(' / ')} ตามรุ่น · ชนะ 0–4 แมตช์ได้ตั๋ว ${[0, 1, 2, 3, 4].map((w) => TN.rewardOf({ wins: w, credits: w }).tickets).join(' / ')}`,
      `👹 Monthly Boss (Brawl › Events): สู้กับบอสตัวจริงใน Brawl ได้วันละครั้ง ดาเมจสะสมทั้งเดือน เล่นดีได้ดาเมจมากกว่าเล่นพลาดราว ${((BS.FIGHT.lo + BS.FIGHT.hi) / BS.FIGHT.lo).toFixed(1)} เท่า ให้ทีมไปแทนก็นับแต่ได้น้อย · บอสแต่ละตัวมีนิสัยและกฎของตัวเอง บอกไว้บนการ์ดก่อนเริ่ม · ลด HP บอสได้ ${BS.MILESTONES.map((m) => `${m.at}% ได้ตั๋ว ${m.tickets}`).join(' · ')}`,
      `🃏 Card Puzzle (อยู่ใน Crystal Duel): ${CPZ.STAGES.length} ด่าน จัดลำดับการ์ดให้ชนะตามเป้าของด่าน ศัตรูบอกล่วงหน้าว่าจะตีเท่าไร ไม่มีการสุ่ม · เล่นได้วันละ ${CPZ.CP_TRIES} ครั้ง ฝึกซ้อมไม่จำกัด · เหรียญทอง / เงิน / ทองแดงได้ตั๋ว ${CPZ.CP_TK.gold} / ${CPZ.CP_TK.silver} / ${CPZ.CP_TK.bronze} (ถ้าเคยได้เหรียญแล้ว ได้เฉพาะส่วนที่เพิ่ม)`,
      `Crystal Duel (กติกา FB-01): เกมการ์ด 3 เลน แต่ละเลนมีช่องยูนิตและช่องสนาม · เด็ค ${DUEL_DECK} ใบ (ยูนิต ≥${DUEL_MIN_UNITS}) + ผู้นำ 1 ใบนอกเด็ค · เริ่มถือ ${DUEL_HAND} ใบ (เลือกเปลี่ยนได้ 0–5 ใบ) · มานาเติมต้นรอบครั้งเดียว ${DUEL_MANA.join('/')} (เหลือไว้ใช้ตอบโต้ได้) · แต่ละรอบเล่นคนละ 1 เทิร์นเต็ม ทำได้หลายอย่างแล้วกด "จบเทิร์น" (คอมโบต่อได้ไม่เกิน ${DUEL_CHAIN} ต่อ) · ภารกิจถือได้ ${DUEL_QUESTS} ช่อง · ยูนิตติดของได้ ${DUEL_GEAR} ชิ้น · ต้องจั่วแต่กองไม่พอ = แพ้ · ตั้งแต่รอบ 2 เลนที่มีตัวเราฝ่ายเดียว = 1 แต้ม · ถึง ${DUEL_WIN_AT} แต้มและนำ = ชนะ หรือครบ ${DUEL_ROUNDS} รอบนับแต้ม · ดวลกับคนในเมือง ${DUELISTS.length} คน และผู้มาเยือน 1–2 คนต่อวัน (รับหรือไม่รับคำท้าก็ได้) · ได้ COIN (ใช้กับการ์ดเท่านั้น ไม่แลกเป็น FIAT/GOLD/ตั๋ว): ชนะ ง่าย/ปกติ/ยาก/มาสเตอร์ ${[1, 2, 3, 4].map((l) => COIN_WIN[l]).join('/')} · แพ้ ${COIN_LOSS} · ชนะเกมแรกของวัน +${COIN_FIRST_WIN} · เต็ม ${FULL_MATCHES} เกมแรก ครึ่งเดียวถึงเกมที่ ${MAX_MATCHES} · ซอง ${PACK_PRICE} COIN · เด็คสำเร็จรูป ${PRESET_PRICE.toLocaleString()} COIN · การ์ดเดียวกันเก็บ ${KEEP} ใบ ใบเกินเป็นผงคริสตัลไว้สร้างการ์ด`,
      `ลีก Crystal Duel รายสัปดาห์: ${LEAGUE_RANKS.map((r) => r.name).join(' → ')} · วันละ ${LEAGUE_DAY} เกม ชนะ +${LEAGUE_PTS.win} เสมอ +${LEAGUE_PTS.draw} แพ้ ${LEAGUE_PTS.loss} · วันจันทร์สรุป เลื่อนขึ้นที่ ${LEAGUE_RANKS.filter((r) => r.up != null).map((r) => `${r.name} ${r.up}`).join(' / ')} แต้ม · รางวัล (เล่น ≥${LEAGUE_MIN} ตา) ${LEAGUE_RANKS.map((r) => `${r.name} ${r.coin}${r.packs ? `+ซอง ${r.packs}` : ''}`).join(' · ')} COIN`,
      `🎣 ตกปลา: ที่ท่าน้ำบนที่ดินของเรา และแหล่งน้ำในดินแดนที่เดินได้ ตกได้ไม่จำกัด · เห็นเงาปลา 3 ตัว เหวี่ยงลงตรงหน้าตัวที่อยากได้ กดตอนทุ่นจม กดค้างเพื่อดึง ปล่อยตอนมันวิ่ง · 50 ชนิดใน 5 แหล่งน้ำ แหล่งถัดไปเปิดเมื่อพบปลาครบ ${HF.ZONES.map((z) => z.need).filter(Boolean).join(' / ')} ชนิด · โอกาสเจอ ${Object.entries(HF.FISH_W).map(([r, w]) => `${HF.RARITY_TH[r]} ${Math.round(w * 100)}%`).join(' · ')} · ชนิดใหม่และสถิติเข้ากล่องปลา ที่เหลือแล่เป็นปลาสดไว้ทำอาหาร · ร้านรับซื้อไม่เกิน ${HF.FISH_SELL_WEEK} FIAT ต่อสัปดาห์`,
      `🏪 Merchant: ทุก 1 FIAT ที่ขายของได้ = 1 EXP พ่อค้า (ขายของในกระเป๋า แผงอุปกรณ์ คำขอพ่อค้า คาราวาน และร้านของตัวเอง) · ถึงเลเวล 10 เมื่อขายรวม ${MERCHANT_XP.at(-1).toLocaleString()} FIAT · ${M_PERKS.map((p) => `Lv${p.lv} ${p.text}`).join(' · ')}`,
    ]} /> },
    { id: 'land', h: 'Homestead · ที่ดินของเรา', kw: 'สัตว์ ไก่ เป็ด แกะ วัว ไข่ นม บ่อปลา รังมอน ทหารเงา สมุดสะสม collection ฟาร์ม สวน ปลูกผัก สมุนไพร ที่ดิน บ้าน ครัว ทำอาหาร จอบ รดน้ำ ปุ๋ย ตกแต่ง คำสั่งซื้อ homestead farm garden', body: () => <><Ul items={[
      'ไปได้จาก Adventure › Hunt, หน้า Town หรือเดินออกประตูใต้ของเมือง ผืนแรกได้ฟรี ปลา ตู้ปลา และสมุดเดิมอยู่ครบ ระหว่างอยู่ที่ดิน ทีมยังล่า Idle ต่อ',
      'มือ: แตะหรือลากผ่านแปลง เขาทำสิ่งที่ต้นนั้นต้องการเอง ทั้งเก็บ ดูแล รดน้ำ และถางของรก ปุ่มใหญ่ขวาล่างทำทั้งแปลง · จอบ: ลากบนหญ้าให้เป็นแปลง ลากแปลงว่างให้กลับเป็นหญ้า',
      'ดินแห้งโตช้าลงครึ่งหนึ่ง รดน้ำครั้งหนึ่งชื้นนาน 24 ชั่วโมง ฝนช่วยรดให้ ไม่มีอะไรตาย · ระหว่างโต ต้นจะขอให้ดูแล 2 ครั้ง ดูแลแล้วโตเร็วขึ้นและคุณภาพสูงขึ้น',
      'คุณภาพมาจากการดูแล 2 ครั้ง ปุ๋ย และเพื่อนปลูกที่อยู่ติดกัน ได้ครบ 4 อย่างเก็บได้ 3 ชิ้นและได้เมล็ดคืนแน่นอน 2–3 อย่างได้ 2 ชิ้น',
      `เมล็ดมี ${LCROPS.length} ชนิดในรายการเดียว ผัก ${LVEG.length} และสมุนไพร ${HF.HERBS.length} ปลูกและดูแลเหมือนกัน โตในเวลา ${lspan(Math.min(...LCROPS.map((c) => c.ms)))} ถึง ${lspan(Math.max(...LCROPS.map((c) => c.ms)))} เก็บมากขึ้นเมล็ดใหม่ก็เปิดเอง สมุนไพรพกไปล่าได้วันละ ${HF.HERB_USE_DAY} ชิ้น`,
      'คำสั่งซื้อชาวเมืองให้วัสดุ เมล็ด และปุ๋ย ส่งครบทุก 3 ครั้งได้หัวใจของคนนั้น ทำได้ไม่จำกัด',
      `ฤดู: ${Object.values(LSEA).map((s) => s.th).join(' · ')} ตามปฏิทินจริง พืชที่ชอบฤดูที่หว่านโตไวขึ้น 20% ไม่มีพืชไหนปลูกไม่ได้`,
      `เมล็ดจาก 8 ดินแดน: เดินล่าเองแล้วมีโอกาสได้เมล็ดของดินแดนนั้น หัวหน้าและบอสให้ทุกครั้ง ปลูกสำเร็จครั้งแรกแล้วซื้อเพิ่มได้ตลอด`,
      `โรงแปรรูป: ${LWORK.map((r) => `${r.th} ได้${LH.GOODS[r.out].th}`).join(' · ')} ใส่ได้ครั้งละ ${LBATCH} รอบ ไม่รับซื้อเป็นเงิน`,
      `ลานประกวดในเมือง เปลี่ยนทุกวัน: ${Object.values(LFAIR).map((q) => q.th.replace('ประกวด', '')).join(' · ')} ส่งได้ไม่จำกัด ${[1, 2, 3].map((p) => `${LPLACE[p]} ${LNEED[p]}`).join(' / ')} คะแนน รับของได้เหรียญละครั้งต่อวัน เป็นปุ๋ย อาหารสัตว์ เมล็ด และหัวใจ`,
      'ในเมืองก็ใช้ของชุดเดียวกัน: ขายให้พ่อค้า ใช้เตาอบร้านขนมปัง ส่งของถึงมือคนที่สั่ง ส่วนคนที่รอของอยู่จะเดินมายืนข้างกระดานบนที่ดิน เมืองโตขึ้นมีคนมาสั่งเพิ่ม',
      `รถเข็นขายผักรวมกับสมุนไพรได้ไม่เกิน ${HF.HERB_SELL_WEEK} FIAT ต่อสัปดาห์ ปลาไม่เกิน ${HF.FISH_SELL_WEEK} ที่เหลือทำอาหาร ส่งชาวเมือง ทำอาหารสัตว์ หรือหมักปุ๋ย ไข่ นม และขนแกะไม่รับซื้อเป็นเงิน`,
      `สัตว์: เล้าอยู่ได้ ${LH.ROOM} ตัว โรงนาอีก ${LH.ROOM} ตัว ให้อาหารแล้วรอเก็บของ แตะที่ตัวมันเพื่อเก็บ ให้อาหาร หรือลูบ ลูบได้ทุก ${LH.STROKE / 36e5} ชม. หัวใจมากขึ้นได้ครั้งละหลายชิ้นบ่อยขึ้น ลืมให้อาหารแค่ไม่ได้ของ ไม่มีตัวไหนป่วยหรือตาย`,
      `บ่อเลี้ยงปลา: ย้ายปลาจากกล่องมาว่ายได้ ${LH.YARD} ตัว ให้อาหารแล้วรอ ${LH.POND_MS / 36e5} ชม. ตักปลาสดได้ ปลาในบ่อไม่หาย`,
      `รังมอน: มอนจาก Monster Arena มาอยู่ได้ ${LH.DEN} ตัว ดูแลได้วันละครั้ง ใช้อาหารสัตว์ 1 ถุง ความผูกพัน +3 หัวใจนี้คือหัวใจเดียวกับในสังเวียน`,
      `โรงทหารเงา: เฉพาะทหารที่ไม่อยู่ในทีมล่าและไม่ได้ออกภารกิจ ทำงานคนละหนึ่งอย่างทุก ${LC.STEP / 1e3} วินาที แม้คุณไม่อยู่ สูงสุดครั้งละ ${LC.AWAY / 36e5} ชม. รับได้ ${LC.ROOMS.slice(1).join(' / ')} คนตามระดับบ้าน ทหารไม่ดูแลต้นไม้ให้ มือของคุณจึงได้คุณภาพดีกว่า`,
      `สัตว์เลี้ยงของคุณขุดเจอของวันละ ${LH.DIGS} ครั้ง · สมุดสะสมมี ${LB.PAGES.length} หน้า ปลา ผัก สมุนไพร สัตว์ อาหาร ครบ 1 ใน 3, 2 ใน 3 และทั้งหน้าได้รางวัล รูปปั้นห้าแบบมีจากสมุดเท่านั้น`,
      `ที่ดินเพิ่ม: ${Object.values(LLOTS).filter((q) => q.fiat).map((q) => `${q.th} ${q.fiat}`).join(' · ')} FIAT · บ้าน: ${LHOUSE.slice(2).map((h) => `${h.th} (${h.fx})`).join(' · ')}`,
    ]} /><Tbl head={['พืช', 'โต', 'ชอบ', 'เพื่อนปลูก', 'เปิดเมื่อเก็บรวม']} rows={LCROPS.map((v) => [v.th, lspan(lcrop(v.id).ms), LSEA[llikes(v.id)].th, lcrop(v.friend).th, v.land ? `พบใน${FARM_MAPS.find((m) => m.id === v.land).name}` : v.at || 'ตั้งแต่แรก'])} /><Tbl head={['สัตว์', 'ให้', 'ทุก', 'ราคา', 'เปิดเมื่อเก็บรวม']} rows={LH.BEASTS.map((b) => [b.th, LH.GOODS[b.good].th, lspan(b.ms), `${b.fiat} FIAT`, b.from ? `ชนะหัวหน้าใน${FARM_MAPS.find((m) => m.id === b.from).name}` : b.at])} /><Tbl head={['อาหาร', 'ผลตอนออกล่า']} rows={LDISH.map((d) => [d.th, d.fx])} /></> },
    { id: 'missions', h: 'Missions · Mission Board และตั๋วผจญภัย', kw: 'ภารกิจ mission กระดาน สัตว์เลี้ยงออกหาของ คาราวาน สวน ปลูก ตั๋ว ticket แลกตั๋ว หีบ กาชา', body: () => <Ul items={[
      `📜 Mission Board: ส่งพร้อมกันได้ ${GBD.PAID_SLOTS} ภารกิจ ใช้เวลาจริง 1–5 วัน · เลือกสัญญาของวันนี้ → แผน → ผู้เดินทางหรือสินค้า → อุปกรณ์ · แผนระวังเสร็จเร็วแต่ได้น้อย แผนเสี่ยงได้มากแต่พลาดง่ายกว่า`,
      `งานหาของใช้สัตว์เลี้ยง งานสำรวจใช้ทหารเงาที่ไม่ได้ออกรบ งานค้าขายใช้ของประจำตัวมอนไม่เกิน ${GBD.TRADE_MAX} ชิ้น (ล็อกราคาตอนส่ง) · ส่งตัวที่ถนัดจะพลาดน้อยลง`,
      `ระหว่างทางมีเหตุการณ์วันละครั้ง เลือก ระวัง (ปลอดภัยขึ้นแต่ช้าครึ่งวัน) เร่ง (เร็วขึ้นครึ่งวันแต่เสี่ยงขึ้น) หรือใช้อุปกรณ์ที่ตรงกัน (เสี่ยงน้อยลง) · ถ้าไม่ตอบ ระบบเลือก “ระวัง” ให้ · ต้องตอบให้ตรงเป้าของสัญญาจึงจะสำเร็จ`,
      `ถ้าภารกิจไม่สำเร็จ: งานหาของและงานสำรวจได้วัสดุราว 40% ไม่ได้ตั๋ว · งานค้าขายได้ของคืนครึ่งหนึ่ง ไม่มีใครบาดเจ็บ`,
      `ตั๋วผจญภัย: ได้จากกิจกรรม รวมกันไม่เกินสัปดาห์ละ ${TICKET_WEEK} ใบ · Ticket Shop: ${MS_EXCHANGE.map((x) => `${x.name} (${x.cost} ใบ)`).join(' · ')} · GOLD แลกได้เดือนละครั้ง และไม่มีในหีบสุ่ม`,
    ]} /> },
    { id: 'power', h: 'Power & Win Chance · พลังทีม โอกาสชนะ และค่าสถานะต่อสู้', kw: 'พลัง โอกาสชนะ เพดาน stats ค่าสถานะ str vit int dex luk wis แก้ทาง บุคลิก ท่าที บุกหนัก ตั้งรับ ถนอมแรง วิจัย สัญญา กิลด์', body: ({ rpg }) => <>
      <P>พลังทีม = (เลเวลทีม + ตราชีวิต 10 ต่อระดับ + สมาชิก 6 ต่อคน) × (1 + โบนัส %) พลังจากเลเวลเพิ่มเร็วในช่วงกลาง แล้วเพิ่มช้าลงหลังเลเวล 40 (เลเวล 20 ≈ {Math.round(basePower(20))}, 40 ≈ {Math.round(basePower(40))}, 60 ≈ {Math.round(basePower(60))})</P>
      <P>โบนัส % จากทุกระบบรวมกันได้เต็มถึง {SOFT_FULL}% ส่วนที่เกินได้ {SOFT_REST * 100}% เช่นรวม 160% ใช้จริง {SOFT_FULL + SOFT_REST * 100}% · พลังจากทหารเงา สัตว์เลี้ยง และสกิลพิเศษ (สาย “พลังทีม” ของเงา) ไม่ติดเพดานนี้ แต่บวกแยกได้สูงสุด {SHADOW_CAP}% · แต้มโอกาสชนะ (โล่ ตีบวกเกราะ เงา อุปกรณ์ บอส ท่าที ฯลฯ) รวมกัน {PTS_FULL} แต้มแรกได้เต็ม ส่วนที่เกินได้ {PTS_REST * 100}% เช่นรวม 40 แต้ม ใช้จริง {PTS_FULL + PTS_REST * 20} แต้ม มอนสเตอร์ในแผนที่ยาก ๆ แข็งขึ้นตามระดับแผนที่ ({Math.round(MON_TIER_K * 100)}% ต่อระดับ)</P>
      <P>โอกาสชนะ = 50% + (พลังเรา − พลังมอน) ÷ (2 × พลังมอน) + แต้มโอกาสชนะ ต่ำสุด 5% สูงสุด 97% แตะ “พลังทีม” ในฉากล่าเพื่อดูว่าพลังและโอกาสชนะมาจากไหน</P>
      <P>ค่าสถานะต่อสู้ 6 ค่า (พลังกาย อึด ปัญญา คล่องแคล่ว โชค จิตใจ) โตตามบทบาทของสมาชิกทุกเลเวล และได้แต้มลงเอง 1 แต้มทุก 2 เลเวล (แต้มละ +{PT_VALUE} ค่าละไม่เกิน {PT_MAX} แต้ม รีเซ็ตฟรีสัปดาห์ละครั้ง) ที่ Party › Members</P>
      <P>มอนสเตอร์ทุกตัวมีบุคลิก (ดูในสมุดภาพ) ทีมที่มีค่าสถานะตรงกับจุดอ่อนของมันจะได้เปรียบ: พลังกายชนะมอนเกราะบาง ปัญญาชนะมอนต้านเวทต่ำ อึดกันมอนตีแรง จิตใจกันมอนสายเวท คล่องแคล่วตามทันมอนเร็ว ได้เปรียบหรือเสียเปรียบรวมไม่เกิน ±{MATCH_CAP} แต้ม</P>
      <P>ตัวเลขบนกราฟหกเหลี่ยมของมอน คือพลังของมันแบ่งตามบุคลิก (รวมกันได้ประมาณเท่าพลังทั้งหมด) พลังมาจากระดับแผนที่และชนิดมอน (หัวหน้า ×1.5 บอส ×2.2) ตัวเรืองแสงเจอเฉพาะกลางคืนจึงแรงขึ้น {Math.round((NIGHT.monPow - 1) * 100)}% ตัวเลขบนกราฟก็เพิ่มตาม · แตะหรือชี้แต่ละด้านเพื่อดูความหมาย และดูว่าทีมควรเพิ่มค่าไหนเพื่อเอาชนะ</P>
      <P>ท่าทีทีม (Adventure › Hunt): {STANCES.map((x) => `${x.name} — ${x.text}`).join(' · ')} หัวหน้าและบอสแต่ละตัวแพ้ทางท่าทีไม่เหมือนกัน เลือกถูกได้โอกาสชนะ +{STANCE_RIGHT} แต้ม เลือกผิด {STANCE_WRONG} แต้ม (ใช้ “สมดุล” ไม่บวกไม่ลบ)</P>
      <P>สัญญากิลด์ (Quests › Weekly): ทุกสัปดาห์มีข้อเสนอ 3 สัญญา ล่ามอนบุคลิกที่กำหนด {CONTRACT_SIZES.map((c) => `${c.n} ตัว ได้ ${c.fiat} FIAT`).join(' / ')} พร้อมวัสดุหายากเล็กน้อย รับได้ทีละ 1 สัญญา ไม่หมดอายุ ไม่ให้ GOLD</P>
      <P>บันทึกวิจัย: บุคลิกการต่อสู้ของมอนในสมุดภาพจะเปิดเมื่อล่าครบ {RESEARCH_KILLS.normal} ตัว (หัวหน้าและบอส {RESEARCH_KILLS.boss} ตัว) พร้อมบอกความสามารถของมันและท่าทีที่ควรใช้</P>
      {rpg?.powerInfo && <Me>พลังทีม {rpg.power.toLocaleString()} · โบนัส +{Math.round(rpg.powerInfo.pctRaw ?? rpg.powerInfo.pct)}% (ใช้จริง +{Math.round(rpg.powerInfo.pct)}%)</Me>}
    </> },
    { id: 'costumes', h: 'Costumes · ชุดของทั้งทีม', kw: 'ชุด คอสตูม แต่งตัว ช่างตัดชุด อนิเมะ ซามูไร ชุดไทย จอมยุทธ ฮีโร่ costume skin', body: ({ rpg }) => <>
      <P>มี {COS_IDS.length} เซ็ต เซ็ตละ 4 คน รวม {COS_IDS.length * 4} ชุด ตัดได้ที่ Town › Costumes ลองดูก่อนได้ทุกชุด ตัดสำเร็จทุกครั้ง</P>
      <P>ชุดเปลี่ยนแค่หน้าตา ไม่เพิ่มและไม่ลดพลัง ใส่ทับชุดตามยศหรือชุดที่ซื้อด้วย GOLD ได้ โบนัสของชุดนั้นยังอยู่ครบ ใส่คนละเซ็ตก็ได้</P>
      <P>จ่ายด้วยซากมอนกับวัสดุของดินแดนเดียวกัน และ FIAT ระบบหยิบซากชนิดที่มีมากที่สุดก่อน ตัวสุดท้ายของแต่ละชนิดจึงไปทีหลังสุด</P>
      <P>ทุกคนที่ออกล่าใส่เซ็ตเดียวกันแล้วชนะตอนล่าเอง จะได้คำพูดและเพลงฉลองของเซ็ตนั้น</P>
      <Tbl head={['ของจาก', 'เซ็ต', 'ต่อ 1 ชุด']} rows={FARM_MAPS.filter((m) => COS_PRICE[m.id]).map((m) => { const [a, b, c, d, e] = COS_PRICE[m.id]; return [m.name, COS_IDS.filter((k) => COSTUMES[k].land === m.id).map((k) => COSTUMES[k].th).join(', '), `ซากมอน ${a} ซากหัวหน้า ${b} ซากบอส ${c} วัสดุ 2 อย่าง อย่างละ ${d} และ ${e} FIAT`] })} />
      {rpg?.farm && <Me>มีแล้ว {Object.keys(rpg.farm.cos?.own || {}).length}/{COS_IDS.length * 4} ชุด</Me>}
    </> },
    { id: 'camp', h: 'Camp · ตั้งแคมป์และงานในแคมป์', kw: 'camp แคมป์ พัก เสบียง ทำงาน ทักษะชีวิต ตีเหล็ก ทำไร่ ขุดเหมือง ทำอาหาร', body: ({ rpg }) => <>
      <P>เมื่อตั้งแคมป์ ปาร์ตี้จะหยุดล่า Idle เพื่อพักฟื้น (คุณยังเดินออกล่าเองได้ ระหว่างนั้นการพักหยุดรอ) ถ้าพักกันครบทีมจะได้พลังกาย +1 ทุก {REST_H} ชั่วโมง และ +1 ทุก {REST_SLEEP_H} ชั่วโมงในช่วงที่กด “เข้านอน” ในหน้านิสัย สูงสุดวันละ {REST_DAY_MAX} แต้ม (คนพักน้อยลงก็ได้น้อยลงตามส่วน) พลังที่ได้เก็บในคลังรายชั่วโมง ส่วนพลังกายรายวันที่ใช้ไม่หมดตอนเที่ยงคืนจะเก็บเป็นเสบียง สูงสุด {CAMP_SUP_DAYS} เท่าของพลังกายรายวัน (ถึงเพดานแล้วไม่เพิ่ม แต่ของเดิมไม่หาย)</P>
      <P>เก็บแคมป์เมื่อพร้อมลุย ทีมใช้พลังกายรายวันก่อน ตามด้วยเสบียงและคลังรายชั่วโมง เหมาะกับการเก็บแรงไว้ล่าแผนที่ที่อยากได้ของ หรือไว้ล่ารวดเดียวตอนที่ว่าง</P>
      <P>ระหว่างตั้งแคมป์ ให้สมาชิกทำงานได้โดยไม่เสียพลังกาย แต่ละคนทำ 1 ครั้งทุก 1.5 ชั่วโมง วันละไม่เกิน {WORK_DAY} ครั้ง ได้ของเล็กน้อยและ EXP ทักษะ {LS_XP} (ทำนิสัยจริงวันนั้น ×2) คนที่ทำงานไม่นับเป็นคนพัก · เลเวล 1→{LS_MAX} ใช้ EXP รวม {n(LS_TOTAL)} ใช้เวลาราว 6–9 เดือนต่อทักษะ</P>
      <Tbl head={['งาน', 'ได้ของ', 'ผลที่เลเวล ' + LS_MAX, 'EXP ×2 เมื่อ']} rows={ROUTINES.map((r) => [r.name, r.out.map(([k, p]) => `${k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS_[k]?.name || k} ${Math.round(p * 100)}%`).join(', ') || '—', r.perk(perkAt(r, LS_MAX)), r.habitName])} />
      <P>ฉากแคมป์แสดงเฉพาะคนที่พัก คนที่ทำงานจะไปอยู่ในฉากที่ทำงาน 8 แห่ง (โรงตีเหล็ก ไร่นา สวน ปากเหมือง ครัว ลานฝึก ศาลา ห้องสมุด) ดูได้ที่ Adventure › Camp แตะฉากเพื่อดูใกล้ ๆ แสงในฉากเปลี่ยนตามเวลาจริง คนที่ทำครบ {WORK_DAY} ครั้งของวันจะกลับมาพักที่แคมป์และช่วยพักฟื้นทีม แล้วกลับไปทำงานเดิมหลังเที่ยงคืน</P>
      {rpg?.camp && <Me>{rpg.camp.on ? 'ตั้งแคมป์อยู่' : 'ไม่ได้ตั้งแคมป์'} · พักฟื้นวันนี้ +{rpg.camp.restGot}/{rpg.camp.restMax} · เสบียง {rpg.camp.sup || 0} · อาหาร {rpg.camp.meals} จาน</Me>}
    </> },
    { id: 'receivables', h: 'Money Owed to You · เงินที่คนอื่นจะคืน', kw: 'รอรับคืน ยกให้ ลูกหนี้', body: () => <Ul items={['เมื่อมีคนคืนเงิน เลือกรายการแล้วใส่ยอดที่ได้คืน จะคืนครบหรือคืนบางส่วนก็ได้', 'ถ้าไม่ต้องให้เขาคืนส่วนที่เหลือแล้ว ให้ติ๊ก "ยกส่วนที่เหลือให้" ส่วนที่ยกให้จะนับเป็นรายจ่ายของคุณ และประวัติรายการเดิมยังอยู่', 'เงินที่ยังไม่ได้คืน ไม่นับเป็นเงินกันชำระหนี้']} /> },
  ] },
  { id: 'settings', title: 'Settings & Cheats', th: 'ตั้งค่าและสูตร', icon: 'Settings', sections: [
    { id: 'options', h: 'Options · ตัวเลือกเกม', kw: 'บับเบิล แบตเตอรี่', body: () => <Ul items={['เปิดหรือปิดกล่องคำพูดของชาวเมืองในฉากเมือง', 'โหมดประหยัดแบตเตอรี่ทำให้ภาพเคลื่อนไหวในเมืองและพื้นหลังช้าลง']} /> },
    { id: 'cheats', h: 'Cheats · สูตร', kw: 'cheat โกง', body: () => <Ul items={['แบบลองดูเฉย ๆ (มีผลเฉพาะเครื่องนี้ ไม่เปลี่ยนข้อมูลเกม): ความเร็วล่า ×2/×4 · ลองดูฉากเมือง L1–L5 · เลือกช่วงเวลาและอากาศ', 'แบบใช้สูตรจริง (มีผลทุกเครื่อง): พลังกาย ×2 · ดรอป ×2 (ยกเว้นเศษทอง) · FIAT ในเกม ×2 · มีป้าย "ใช้สูตรอยู่"', 'GOLD เศษทอง และรางวัลชีวิตจริงไม่ถูกคูณเลย ปิดสูตรแล้วกลับเป็นค่าปกติทันที']} /> },
  ] },
  { id: 'words', title: 'Glossary', th: 'รวมคำศัพท์', icon: 'hb_vocab', sections: [
    { id: 'glossary', h: 'Game Words · คำในเกม', kw: 'คำศัพท์ ความหมาย', body: () => <Tbl head={['คำ', 'ความหมาย']} rows={[
      ['กันชำระหนี้', 'กระเป๋าที่แยกเงินไว้สำหรับชำระหนี้ ไม่ควรนำไปใช้จ่ายส่วนอื่น'], ['ของประจำตัว (trophy)', 'ของเฉพาะตัวของมอนสเตอร์ ใช้ขาย ส่งเควสต์ หรือพัฒนา NPC ได้'],
      ['ความชำนาญ', 'โบนัสพลังและ EXP เมื่อล่ามอนตัวเดิมครบจำนวน'], ['ความรุ่งเรือง', 'ความสุขเมืองส่วนที่เกิน 100 สะสมแล้วได้โบนัส'], ['ตัวเรืองแสง', 'มอนสเตอร์พิเศษที่เจอเฉพาะกลางคืน ให้ของมากกว่าปกติ'],
      ['คริสตัลเวท', 'วัสดุสำหรับตีบวกอุปกรณ์ คนละชนิดกับผลึกใส'], ['เศษทองคำ', `${SHARDS_PER_GOLD} เศษแลกได้ 1 GOLD`], ['ขั้นการเงิน', 'ขั้นความมั่นคงการเงิน 1–4 ตามเงินสำรอง'],
      ['สูตร', 'ตัวช่วยเร่งเกมหรือลองดูฉาก เปิดได้ที่ ตั้งค่า → เกม'], ['หัวหน้า (elite)', 'มอนสเตอร์ที่แข็งกว่าปกติ และให้ของดีกว่า']].sort((a, b) => a[0].localeCompare(b[0], 'th'))} /> },
  ] },
]

export { useGuide, GuideBtn } from './guideStore'

/** the book window (mounted once in the app; opens when ui.guide is set) */
const PLAY_ALL = GAME_NAME

export default function GameGuide() {
  const open = useGuide((s) => s.open), close = useGuide((s) => s.close)
  const rpg = useRpg()
  const [q, setQ] = useState('')
  const [ch, setCh] = useState('start')
  const body = useRef(null)
  useEffect(() => {
    if (!open) return
    const [c, s] = String(open).split('.')
    if (GUIDE.some((x) => x.id === c)) setCh(c)
    setQ('')
    setTimeout(() => { const el = s && document.getElementById(`guide-${c}-${s}`); if (el) el.scrollIntoView({ block: 'start' }); else body.current?.scrollTo(0, 0) }, 30)
  }, [open])
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [open, close])
  // keep the open chapter's tab in view on phones (the contents are a scrolling row there)
  useEffect(() => { if (open) document.querySelector(`[data-testid="guide-ch-${ch}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [open, ch])
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!t) return null
    return GUIDE.flatMap((c) => c.sections.filter((s) => `${c.title} ${c.th} ${s.h} ${s.kw}`.toLowerCase().includes(t)).map((s) => ({ c, s })))
  }, [q])
  const game = useContext(GameSkin) || (typeof document !== 'undefined' && document.body.classList.contains('lq-game')) // the guide lives at app level; it is game content
  if (!open) return null
  const C = GUIDE.find((x) => x.id === ch) || GUIDE[0]
  const ctx = { rpg }
  const go = (c, s) => { setCh(c); setQ(''); setTimeout(() => document.getElementById(`guide-${c}-${s}`)?.scrollIntoView({ block: 'start' }), 30) }
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center" data-testid="game-guide">
      <div className="absolute inset-0 bg-slate-900/25 backdrop-blur-sm anim-fade" onClick={close} />
      <div className={`ui-sheet ${game ? 'lq' : ''} relative w-full md:max-w-4xl h-[92dvh] md:h-[86vh] bg-white border border-slate-200 rounded-t-[28px] md:rounded-[28px] shadow-2xl flex flex-col overflow-hidden anim-sheet md:anim-pop`}>
        <div className="flex items-center gap-2 px-4 pt-3 pb-2 border-b border-slate-100">
          <PxIcon name="BookOpen" size={22} /><h3 className="font-bold text-lg flex-1"><En t="LifeQuest Guide" th="ตำราเกม" /></h3>
          <button onClick={close} className="p-2 rounded-full hover:bg-slate-100" aria-label="ปิด" data-testid="guide-close"><X size={20} /></button>
        </div>
        <div className="px-4 py-2 border-b border-slate-100">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5"><Search size={15} className="text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา เช่น พลังกาย, ความสุข, GOLD" className="flex-1 outline-none text-sm bg-transparent" data-testid="guide-search" /></label>
        </div>
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* contents: a row of tabs on phones, a sidebar on wide screens */}
          <nav className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r border-slate-100 flex md:flex-col overflow-x-auto md:overflow-y-auto no-scrollbar p-1.5 gap-1" data-testid="guide-toc">
            {GUIDE.map((c) => <button key={c.id} onClick={() => { setCh(c.id); setQ(''); body.current?.scrollTo(0, 0) }} className={`shrink-0 text-left text-sm px-2.5 py-1.5 rounded-lg whitespace-nowrap ${c.id === ch && !hits ? 'bg-slate-900 text-white' : (game ? 'text-slate-700' : 'hover:bg-slate-100 text-slate-700')}`} data-testid={`guide-ch-${c.id}`}><Emo k={c.icon} size={16} className="-mt-0.5 mr-1" />{c.title}</button>)}
          </nav>
          <div ref={body} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5" data-testid="guide-body">
            {hits ? (
              <div className="space-y-1.5" data-testid="guide-hits">
                <div className="text-xs text-slate-500">พบ {hits.length} หัวข้อ</div>
                {hits.map(({ c, s }) => <button key={`${c.id}.${s.id}`} onClick={() => go(c.id, s.id)} className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm"><span className="text-slate-500"><Emo k={c.icon} size={14} className="-mt-0.5 mr-1" />{c.title} › </span><b>{s.h}</b></button>)}
              </div>
            ) : <>
              <h2 className="text-xl font-bold flex items-center gap-2"><Emo k={C.icon} size={24} /><En t={C.title} th={C.th} /></h2>
              {C.sections.map((s) => (
                <section key={s.id} id={`guide-${C.id}-${s.id}`} className="space-y-2 scroll-mt-2" data-testid={`guide-sec-${C.id}-${s.id}`}>
                  <h3 className="font-semibold text-base border-l-4 border-emerald-400 pl-2"><EnTitle t={s.h} /></h3>
                  {s.body(ctx)}
                </section>
              ))}
            </>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
