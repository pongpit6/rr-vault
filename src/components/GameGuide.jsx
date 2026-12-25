/* ตำราเกม: the in-app handbook. Open from Settings → เกม, the "?" in the game header, or a "?" on a card (deep link to a section).
 * Every number is read from the game's own constants, so a rebalance updates the book by itself; "ของคุณตอนนี้" boxes show the
 * player's live values. tests/check-guide.mjs checks that the numbers match the code. */
import { NEED as RING_NEED, FEEDS as RING_FEEDS, HABIT_XP as RING_HABIT, CHAMP_TICKETS as RING_TICKETS, HEART_FX } from '../lib/ring'
import * as BN from '../lib/bench'
import { TREES, NODE_COST } from '../lib/starTree'
import { PLAY_TH } from '../lib/play'
import { NM_LEVEL, NM_STARS, NM_BOSS_AFTER } from '../lib/nightmare'
import { useEffect, useMemo, useRef, useState, useContext } from 'react'
import { createPortal } from 'react-dom'
import { useGuide } from './guideStore'
import { useRpg, PHASE_STAMINA, LIFE_ACH, REALMS } from '../lib/rpg'
import { LUCK_PP, ENERGY_PTS, STAMINA_BASE, happyBonusChance, IDLE_LIVE_MS, IDLE_AWAY_MS, MAP_MODES, RARE_ODDS, LOOT, SHARDS_PER_GOLD, HUNT_XP_KIND, TREE, ENH, ENH_FX, SHADOW_SLOT_LV, relicSlots, rankCost } from '../lib/farm'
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
import { GAME_TABS, GAME_SUBS, TAB_LABEL } from '../lib/gameRoutes'
import { basePower, SOFT_FULL, SOFT_REST, SHADOW_CAP, PTS_FULL, PTS_REST } from '../lib/power'
import { CONTRACT_SIZES } from '../lib/contracts'
import { itemName, TREE_BY_ID } from '../lib/farm'
import { MASTERY as SKILL_MASTERY, MASTERY_COST, MASTERY_LV, ACADEMY } from '../lib/mastery'
import { RESEARCH_COST, RESEARCH_GATE } from '../lib/research'
import { KINDS as MS_KINDS, BOARD_SLOTS, GARDEN_PLOTS, TICKET_WEEK, EXCHANGE as MS_EXCHANGE } from '../lib/missions'
import { CP_HAND, WS_STEPS, KD_WAVES, KD_MEMBER, KD_SHADOW, KD_SUPPLY, KD_WALL, KD_TOWN } from '../lib/games2'
import { HUNT_BUDGET, HUNT_MEDAL, SPAR, SPAR_PAID, CHAMPION, BP_MANA, BP_MEDAL, SCOUT_USES, SCOUT_PER } from '../lib/minigames'
import { POLICIES, REQUEST_QTY, REQUEST_MARKUP, ROUTE_XP } from '../lib/weekly'
import { BUILD_SLOTS, BUILD_SLOTS_INSTITUTE } from '../lib/legacy'
import { PROJECTS, GOLD_ITEMS, LEGACY_WEEK, LEGACY_TIERS, LEGACY_ETERNAL } from '../lib/legacy'
import { RUNE_SOCKETS, RUNE_OPEN, RUNE_RECARVE, RUNE_KINDS, runeText, SHADOW_TRAIN, SHADOW_TRAIN_ACTIVE, PET_TRAIN, tierText, FRONT_SLOTS, FRONT_PCT } from '../lib/drill'
import { CAMPAIGNS, SIEGE_ROLE, SIEGE_WALL, SIEGE_TOWN, siegeReward, TRAIL_TICKETS, CRAFT_STEPS, TOURNEY_TICKETS, CHAMPION_TITLE, BOSS_TELL, BOSS_TACTICS, BOSS_MILESTONES } from '../lib/campaigns'
import { MERCHANT_XP, PERKS as M_PERKS } from '../lib/merchant'
import { CP_TRIES, CP_TK } from '../lib/games2'
import { TRADE_MAX } from '../lib/missions'
import { MAPS as MAPS_G } from '../lib/farmData'
import { NPC_SERVICE, FESTIVAL_KEEPSAKE } from '../lib/services'
const NPC_NAME_TH = { guard: 'ทหารยาม', bard: 'นักกวี', smith: 'ช่างตีเหล็ก', banker: 'นักเวทนายธนาคาร', baker: 'คนทำขนมปัง', fisher: 'ชาวประมง' }
import { V2_CAP, TRAIN, TRAIN_DAYS, TRAIN_PRICE, SCRIBE, EXPEDITION, EVENTS } from '../lib/services'
import { PT_VALUE, PT_MAX, MATCH_CAP, STANCES, STANCE_RIGHT, STANCE_WRONG, RESEARCH_KILLS } from '../lib/combatStats'
import { Emo, PxIcon } from './px'
import { GameSkin } from './ui'
import { GAME_CARDS, ACT_INFO } from '../lib/gameMap'
import { GAME_TH } from '../lib/chase'

const pct = (x, d = 1) => `${+(x * 100).toFixed(d)}%`
const n = (x) => Number(x).toLocaleString()

/* ---------- small building blocks ---------- */
const P = ({ children }) => <p className="text-sm leading-relaxed text-slate-700">{children}</p>
const Ul = ({ items }) => <ul className="list-disc pl-5 text-sm leading-relaxed text-slate-700 space-y-0.5">{items.filter(Boolean).map((x, i) => <li key={i}>{x}</li>)}</ul>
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
  { id: 'start', title: 'เริ่มเล่น', icon: 'Sprout', sections: [
    { id: 'what', h: 'เกมนี้คืออะไร', kw: 'แนวคิด หลักการ ชีวิตจริง', body: () => <>
      <P>ใน LifeQuest <b>สิ่งที่คุณลงมือทำในชีวิตจริงช่วยให้ปาร์ตี้และเมืองเติบโต</b> เริ่มจากบันทึกสิ่งที่ทำวันนี้ ปาร์ตี้จะใช้พลังกายที่มีออกล่าเอง คุณกลับมาดูของที่ได้และเลือกว่าจะใช้พัฒนาอะไรต่อ</P>
      <Ul items={['เริ่มจากบันทึกรายรับรายจ่ายและกิจวัตรในชีวิตจริง เช่น อ่านหนังสือหรือออกกำลังกาย เพื่อรับ XP พลังกาย และแต้มวินัย', 'ปาร์ตี้ใช้พลังกายออกล่ามอนสเตอร์อัตโนมัติ เพื่อสะสม FIAT ของประจำตัว และวัสดุ', 'ใช้ FIAT เพื่อพัฒนาเมือง จ้าง NPC และตีบวกอุปกรณ์ ส่วน GOLD เป็นทรัพยากรหายากสำหรับของระดับสูง', 'หนี้ในชีวิตจริงคือบอสที่คุณต้องเผชิญ ทุกครั้งที่จ่ายหนี้คือการโจมตีบอส ส่วนมูลค่าสุทธิจริงจะกำหนดดินแดนที่คุณอยู่']} />
    </> },
    { id: 'loop', h: 'วันหนึ่งเล่นยังไง', kw: 'ขั้นตอน รายวัน', body: () => <Ul items={['เริ่มวันด้วยการบันทึกรายการเงิน แล้วเช็กกิจวัตรที่คุณทำสำเร็จ', 'เปิดหีบรายวัน และกด "เก็บ" รายได้เมือง (สะสมได้สูงสุด ' + COLLECT_DAYS_MAX + ' วัน)', 'ให้ปาร์ตี้ออกล่าเอง เมื่อเปิดดูเกมจะสู้ทุก ' + IDLE_LIVE_MS / 1000 + ' วินาที เมื่อปิดแอปจะล่าราว ' + IDLE_AWAY_MS / 60000 + ' นาทีต่อครั้ง', 'เมื่อเห็นปุ่มสีเขียว ลองขายของ ส่งเควส อัปสกิล หรือพัฒนาเมืองตามที่ระบบเปิดให้ทำ']} /> },
    { id: 'tabs', h: 'แท็บในเกมอยู่ตรงไหน', kw: 'แท็บ เมนู หา ตลาด ผจญภัย คลังสะสม ภาพรวม', body: () => <Tbl head={['แท็บ', 'ข้างในมี']} rows={GAME_TABS.map((t) => [TAB_LABEL[t], GAME_SUBS[t].map(([, l]) => l).join(' · ')])} /> },
    { id: 'colors', h: 'สีของปุ่ม', kw: 'เขียว เทา ทอง', body: () => <Ul items={['เขียว — พร้อมทำได้เลย', 'เทา — ยังไม่พร้อม ระบบจะบอกว่าขาดอะไร (เช่น "ขาดหมึก 1")', 'ทอง — ทำสำเร็จแล้วหรือถึงขั้นสูงสุด']} /> },
  ] },
  { id: 'stats', title: 'ค่าหลัก', icon: 'BarChart3', sections: [
    { id: 'xp', h: 'XP และเลเวล', kw: 'ประสบการณ์ level', body: ({ rpg }) => <>
      <P>เลเวลของปาร์ตี้เติบโตจาก <b>สิ่งที่คุณทำในชีวิตจริงเท่านั้น</b> เช่น การบันทึก กิจวัตร การอ่าน การลงทุน การชำระหนี้ และความสำเร็จ ส่วนเลเวลการล่าของสมาชิกแต่ละคนจะเพิ่มจาก EXP ระหว่างออกล่า ตามสูตร: (ระดับแผนที่ + 1) × ชนิด (ธรรมดา ×{HUNT_XP_KIND.normal} หัวหน้า ×{HUNT_XP_KIND.elite} บอส ×{HUNT_XP_KIND.boss}) และตัวเรืองแสง ×2</P>
      {rpg && <Me>เลเวล {rpg.level}</Me>}
    </> },
    { id: 'stamina', h: 'พลังกาย', kw: 'stamina พลัง วินัย แต้ม รายชั่วโมง ความสุข Phase', body: ({ rpg }) => <>
      <P>การล่า 1 ครั้งใช้พลังกาย 1 แต้ม พลังกายรายวันคำนวณจาก ฐาน {STAMINA_BASE} + แต้มวินัยของวันนี้ (+ บัฟอื่น ๆ) ระบบเริ่มรอบรายวันใหม่ตอนเที่ยงคืน และเติมพลังกายเข้าคลังรายชั่วโมง +1 ทุกชั่วโมง (เมืองยิ่งมีความสุข ยิ่งมีโอกาสได้โบนัส ดูบท "เมือง")</P>
      <Tbl head={['วินัยวันนี้', 'แต้ม']} rows={ENERGY_PTS.map(([, name, pts]) => [name, `+${pts}`])} />
      <P>บัฟพลังกายรายวันอื่น ๆ: Phase การเงิน {PHASE_STAMINA.slice(2).map((v, i) => `P${i + 2} +${v}`).join(' · ')} · ระดับเมือง {LAND.slice(1).filter((l) => l.stamina).map((l) => `L${l.lv} +${l.stamina}`).join(' · ')} · ความรุ่งเรืองขั้น{PROSPER_TIERS[2].name} +{LEGEND_STAMINA} · {PET_PERK.pet_piggy.name} (สัตว์เลี้ยง) {PET_PERK.pet_piggy.what(PET_PERK.pet_piggy.base)}</P>
      {rpg?.energy && <Me>พลังกายรายวัน {rpg.energy.stamina} แต้ม · มานา {rpg.energy.mana}</Me>}
    </> },
    { id: 'mana', h: 'มานา', kw: 'mana สกิล', body: () => <P>ปาร์ตี้ใช้มานาเมื่อสกิลแบบสุ่มทำงาน มานาพื้นฐานมาจากแต้มวินัย ÷ 2 + 3 ตัวช่วยเพิ่มมานามีฝุ่นเรืองแสง ทหารเงา การ์ดมานา และเต่า</P> },
    { id: 'money', h: 'FIAT, GOLD และเศษทอง', kw: 'เงิน ทอง gold fiat shard เงินเฟ้อ แลก', body: ({ rpg }) => <>
      <Ul items={['FIAT คือเงินหลักของเมือง ได้จากการออกล่า ขายของ รายได้เมือง และความสำเร็จ', `GOLD เป็นทรัพยากรหายาก การล่าไม่ดรอป GOLD เป็นเหรียญโดยตรง แต่มี "เศษทองคำ" (${SHARDS_PER_GOLD} เศษ = 1 GOLD) แลก FIAT เป็น GOLD ได้สัปดาห์ละ ${EXCHANGE_WEEKLY}`, `เงินเฟ้อ: ราคาที่จ่ายด้วย FIAT ขึ้น ${INFLATION * 100}% ทุกเดือน สูงสุด +${Math.round((INFLATION_CAP - 1) * 100)}% · GOLD ไม่เฟ้อ`]} />
      {rpg && <Me>FIAT {n(rpg.fiat)} · GOLD {rpg.gold} · เงินเฟ้อ +{Math.round((rpg.inflation - 1) * 100)}% · เรตแลก {rpg.exchangeRate}</Me>}
    </> },
  ] },
  { id: 'hunt', title: 'การล่า', icon: 'Swords', sections: [
    { id: 'auto', h: 'ล่าอัตโนมัติและโหมดแผนที่', kw: 'idle แผนที่', body: () => <>
      <P>ปาร์ตี้ใช้พลังกายออกล่าให้อัตโนมัติ เมื่อเปิดแอปอีกครั้ง ระบบจะสรุปผลการล่าระหว่างที่คุณไม่อยู่ตามพลังกายที่มี</P>
      <Tbl head={['โหมด', 'ทำอะไร']} rows={MAP_MODES.map((m) => [m.name, m.text])} />
      <P>แผนที่เปิดตามเลเวลปาร์ตี้ (เลเวลมาจากชีวิตจริง) · ดินแดนจากมูลค่าสุทธิช่วยเปิดหนองน้ำและภูเขาหิมะได้เร็วขึ้น และให้พื้นที่สร้างเมืองเพิ่ม</P>
      <Tbl head={['แผนที่', 'ระดับ', 'เปิดที่เลเวล']} rows={MAPS_G.map((m) => [m.name, m.tier, `${m.unlock.level || 1}${m.unlock.orRealm ? ` (หรือถึงดินแดน${REALMS.find((r) => r.tier === m.unlock.orRealm)?.name || ''})` : ''}`])} />
    </> },
    { id: 'drops', h: 'ของดรอปและโอกาส', kw: 'loot ดรอป หายาก ผลึก การ์ด', body: () => <Tbl head={['ของ', 'ธรรมดา', 'หัวหน้า', 'บอส']} rows={[
      ['ของประจำตัว', pct(LOOT.trophy, 0), 'ทุกครั้ง', 'ทุกครั้ง'], ['วัสดุ', pct(LOOT.mat, 0), pct(LOOT.mat, 0), pct(LOOT.mat, 0)],
      ['ช่องของหายาก', pct(RARE_ODDS.normal, 0), pct(RARE_ODDS.elite, 0), pct(RARE_ODDS.boss, 0)],
      ['ผลึกเวท', pct(LOOT.mcrystal.normal), pct(LOOT.mcrystal.elite), pct(LOOT.mcrystal.boss)],
      ['เศษทองคำ', pct(LOOT.shard.normal, 2), pct(LOOT.shard.elite, 2), pct(LOOT.shard.boss, 2)],
      ['การ์ด', pct(CARD_DROP.normal), pct(CARD_DROP.elite), pct(CARD_DROP.boss)]]} /> },
    { id: 'nightmare', h: 'แผนที่ฝันร้าย', kw: 'nightmare star ดาว ฝัน', body: () => <Ul items={[`เปิดที่เลเวล ${NM_LEVEL} กับแผนที่ที่ปราบบอสได้แล้ว เลือกได้ในหน้าออกล่า`, `มีแผนที่ละ ${NM_STARS} ดาว มอนสเตอร์เก่งระดับท้ายเกมทุกแผนที่ ชนะ ${NM_BOSS_AFTER} ตัวบอสจะออกมา ปราบได้จึงเปิดดาวถัดไป`, 'ได้ความคืบหน้าการ์ดเพิ่ม หน้าบันทึก ฉายา แสงฮีโร่ และชิ้นส่วนชุดของแผนที่นั้นเมื่อได้ดาวใหม่', 'ของดรอป FIAT GOLD และ EXP เท่าแผนที่ปกติทุกอย่าง']} /> },
    { id: 'games-map', h: 'หน้ากิจกรรม: หนึ่งเกมหนึ่งการ์ด และปุ่มบน PC', kw: 'กิจกรรม อยู่ตรงไหน หาเกม คีย์บอร์ด WASD ปุ่ม PC คอม', body: () => <>
      <P>หน้ากิจกรรมมีการ์ดเกมละใบ เปิดเข้าไปแล้วงานประจำรอบ ด่าน ดาว และอัปเกรดของเกมนั้นอยู่หน้าเดียวกัน แถว “รออยู่วันนี้” ด้านบนคือรอบที่รอให้รับหรือเล่นต่อ</P>
      <Tbl head={['เกม', 'งานที่อยู่ข้างใน']} rows={GAME_CARDS.filter((c) => c.acts || c.full).map((c) => [GAME_TH[c.g], [...(c.acts || []), ...(c.full ? [c.full] : [])].map((a) => ACT_INFO[a].th).join(' · ')])} />
      <P>ทักษะพ่อค้ากับร้านแลกตั๋วอยู่ที่ เมือง → แผงตลาด คลังช่างเปิดได้จากหน้ากิจกรรมและ เมือง → โรงช่าง</P>
      <P>บน PC ใช้ WASD หรือลูกศรเดิน Space กระโดด ตี หรือยืนยัน เลข 1–4 เลือกของขวัญ Esc พัก ใช้ได้ทั้งแป้นไทยและอังกฤษ แถบซ้ายของเกมบอกปุ่มกับของที่อัปแล้วว่าถึงขั้นไหน ส่วนมือถือแตะปุ่มกระเป๋าเพื่อดูแบบเดียวกัน</P>
      <P>จัดทีมมอน: ลากตัวที่อยากใช้ไปวางในช่อง บนมือถือกดค้างแล้วลาก หรือแตะตัวแล้วแตะช่อง</P></> },
    { id: 'hands', h: 'เกมในกิจกรรม เล่นด้วยนิ้วเดียว', kw: 'มินิเกม ลานเกม ซิ่งลงเขา ดันเจี้ยน ป้อม สังเวียน ตีดาบ หม้อ ดีดมอน ปลายักษ์ แตะ ลาก ปัด สถิติ', body: () => <>
      <Tbl head={['เกม', 'เล่นอย่างไร', 'อยู่ในกิจกรรม']} rows={[['ซิ่งลงเขา', 'แตะกระโดด กดค้างกลางอากาศตีลังกา ปล่อยก่อนถึงพื้น ขึ้นราวไถล เกาะกำแพงแล้วแตะถีบตัว ทำท่าต่อกันเป็นชุดแล้วปีกจะเต็ม แตะปุ่มปีกเพื่อร่อน ท้ายด่านมีสัตว์ร้ายไล่ ใช้ท่าสวยยิงพลุใส่', 'กระดานภารกิจ (เลือกได้)'], ['ดันเจี้ยนลงลึก', 'ปัดเดินทีละก้าว ปัดใส่ศัตรูคือตี ช่องแดงคือที่ที่จะโดนตีหลังก้าวหน้า อาวุธแต่ละชนิดมีสกิล 2 ท่า ใช้พลังงานจากการล้มศัตรู แท่นบูชาและพ่อค้าเดินใส่สองครั้งเพื่อตกลง', 'ตามรอยขุมทรัพย์'], ['ป้อมกันเมือง', 'ในด่านและในกิจกรรม: แตะจุดวางป้อม เลือกชนิด ป้อมขั้นสูงแยกได้สองสาย ค่ายทหารขวางถนน สั่งฮีโร่ไปไหนก็ได้ · แบบไม่มีจบ: ลากป้อมเหมือนกันมารวมขั้น', 'ล้อมเมือง'], ['สังเวียนประจัญบาน', 'ฟันบนปัดลง กวาดขาปัดขึ้น พุ่งแทงปัดข้าง แตะจังหวะสุดท้ายคือปัดป้อง ตอนเปิดช่อง แตะเบา ปัดหนัก ต่อเป็นคอมโบ ระวังหมดลม', 'บอสประจำเดือน ทัวร์นาเมนต์'], ['ตีดาบแล้วฟัน', 'เลือกอาวุธและโลหะ ตีให้ทั่วทั้งใบ แล้วฟันตามลูกศร อาวุธแต่ละชนิดฟันไม่เหมือนกัน งานสุดท้ายเป็นสัตว์ใส่เกราะ', 'งานสั่งทำโรงช่าง'], ['หม้อปรุงยา', 'เลื่อนนิ้วแล้วปล่อยให้หล่น ลูกเหมือนกันรวมร่าง แตะลูกค้าเพื่อส่ง ช่องพักเก็บได้ 1 ลูก สมุนไพรบางลูกลอย เหนียว ระเบิด หรือแข็ง หม้อแต่ละแผนที่รูปร่างต่างกัน', 'สวนสมุนไพร ทักษะพ่อค้า'], ['ดีดมอน', 'ลากถอยหลังแล้วปล่อย เส้นเป็นสีทองคือโดนจุดอ่อน ผ่านเพื่อนแล้วเพื่อนช่วย แต่ละตัวมีท่าไม้ตายของตัวเอง เลือกทีมและลำดับได้ในหน้าด่าน คู่ที่ล่ามโซ่ต้องล้มในนัดเดียว', 'สังเวียนมอน'], ['ปลายักษ์', 'ดูเวลาและฟ้าฝนเลือกเหยื่อ แตะตรงเงาให้ตรงทั้งที่และความลึก ทุ่นจมแรงแล้วแตะ กดค้างดึง ปล่อยผ่อนสาย ปรับเบรกรอกได้ 3 ขั้น ปลาดำน้ำปัดขึ้น ปลากระโดดปัดลง', 'ตกปลา'], ['ฝูงเงาบุกฟ้า', 'ลากนิ้วบิน ยิงเอง กดเพ่งค้างบินช้าและยิงแคบ ระเบิดล้างกระสุนทั้งจอ เลือกเส้นทางทุก 3 คลื่น ล้มผู้คุมแล้วรับเพื่อนมาช่วยยิง', 'ไม่มีงานรายสัปดาห์'], ['พินบอลผลึกเวท', 'กดค้างแล้วปล่อยเพื่อยิง แตะซ้ายขวาคือฟลิปเปอร์ ขึ้นทางลาดครบแล้วห้องลับเปิด บางโต๊ะมีฟลิปเปอร์ตัวที่สาม ปัดเบา ๆ คือเขย่าโต๊ะ', 'ไม่มีงานรายสัปดาห์']]} />
      <P>ในกิจกรรม เกมมีเป้าหมายสั้น ๆ แล้วส่งผลให้กิจกรรมเหมือนเดิม กดพักแล้วเลือกข้ามได้ จะได้ผลปกติ ด่านของแต่ละเกมเล่นได้ไม่จำกัด รอบแรก ๆ ของวันได้ของไปใช้ต่อ อ่านต่อที่หัวข้อ “ของที่ได้ คลังช่าง และดาว”</P>
      <P>ถ้าเปิดเลนส์ภาษาไว้ ก่อนเลือกของขวัญจะมีคำที่กำลังเรียนมาให้ตอบ ตอบถูกได้ของขวัญให้เลือกเพิ่ม 1 อย่าง</P>
      <P>สังเวียนมอน: ชนะมอนชนิดเดียวกันในการล่าครบ {RING_NEED.normal} ตัว (หัวหน้า {RING_NEED.elite} บอส {RING_NEED.boss}) แล้วชวนมาอยู่ด้วยได้ ให้อาหารจากวัสดุและปลาที่เหลือวันละ {RING_FEEDS} มื้อ นิสัยจริงที่ทำวันนี้ให้ EXP อย่างละ {RING_HABIT} ทุกตัวในทีม จัดทีมได้สี่ตัว แล้วดีดใส่ศัตรูสองยก แต่ละตัวมีท่าช่วยเพื่อนตามสายของมัน ธาตุใบไม้ชนะน้ำ น้ำชนะไฟ ไฟชนะใบไม้ มี 40 ด่าน หอคอย และอันดับรายเดือน แชมป์เดือนได้ตั๋ว {RING_TICKETS} ใบในเพดานสัปดาห์</P>
      <P>หัวใจของมอนแต่ละดวงมีผล: {HEART_FX.join(' · ')} แก่นมอนใช้ปลุกพลังได้ 5 ขั้น ขั้นละโจมตีและชีวิต +5% น้ำมันปลาเป็นอาหารชั้นดี</P>
      <P>สถิติประจำสัปดาห์สุ่ม 3 เกมทุกสัปดาห์ ทำคะแนนให้เกินสถิติครั้งก่อนของตัวเองครบ 3 เกม ได้ดาว 1 ดวง รับเศษอุปกรณ์ {BN.CHASE.shards} กับชิ้นส่วนชุดที่เลือก {BN.CHASE.parts} ในคลังช่าง</P>
    </> },
    { id: 'bench', h: 'เกมในกิจกรรม: ของที่ได้ คลังช่าง และดาว', kw: 'คลังช่าง ของจากเกม ชิ้นส่วน เศษอุปกรณ์ ยา อาวุธ อาคม แก่นมอน แร่ รูน ดาว ผังดาว ด่าน เก็บของ', body: () => <>
      <P>ทุกเกมมี {BN.LANDS.length} ด่านตามแผนที่ แต่ละด่านมีกฎของตัวเองและดาว 3 ดวง (ผ่าน · เกรด A ขึ้นไป · ภารกิจพิเศษ) วันหนึ่งเก็บของได้ {BN.RUNS.base} รอบรวมทุกเกม ทำนิสัยจริง 1 อย่างได้เพิ่ม 1 รอบ สูงสุด {BN.RUNS.max} ครบแล้วเล่นต่อได้ไม่จำกัด</P>
      <Tbl head={['เกรด', 'ของเกมนั้น', 'ชิ้นส่วนชุด', 'เศษอุปกรณ์']} rows={[['ยังไม่ผ่าน', 'fail'], ['B–C', 'B'], ['A', 'A'], ['S', 'S']].map(([t, k]) => [t, ...BN.HARVEST[k].map((n) => (n === 0.5 ? 'ครึ่งหนึ่งของครั้ง' : n || '–'))])} />
      <Tbl head={['ของ', 'ได้จาก', 'ใช้ทำอะไร']} rows={Object.values(BN.ITEMS).map((x) => [x.th, PLAY_ALL[x.from], x.use])} />
      <P>ชิ้นส่วนชุดได้ตามแผนที่ที่เล่น ครบ {BN.GEAR_PARTS} ชิ้นประกอบเป็นอุปกรณ์ 1 ชิ้นที่เลือกเอง ค่าประกอบ {BN.gearFiat('meadow')} FIAT × ขั้นของแผนที่ ตีเองได้เกรด A โอกาสหายากเป็น 2 เท่า เกรด S ได้หายากขึ้นไป และทุกชิ้นที่ {BN.GEAR_PITY} ได้ Epic ขึ้นไป โอกาสดรอปจากมอนสเตอร์ยังเท่าเดิม</P>
      <Tbl head={['ยา', 'ดื่มก่อนออกล่า', 'ดื่มก่อนเล่นเกม']} rows={Object.values(BN.POTIONS).map((x) => [x.th, x.hunt, x.game])} />
      <P>ดื่มก่อนล่าได้วันละ 1 ขวด อยู่ถึงเที่ยงคืน ถ้าใส่ดอกไม้ผสมจากเรือนกระจกจะอยู่ถึงวันพรุ่งนี้</P>
      <Tbl head={['ธาตุอาวุธ', 'ในดันเจี้ยนและสังเวียน', 'ตอนล่า (อาคมขั้น 5)']} rows={Object.values(BN.ELEMENTS).map((x) => [x.th, x.game, x.hunt(x.v)])} />
      <P>อาวุธใช้แร่เงา {BN.WPN_COST.ore} เหล็กกล้า {BN.WPN_COST.steel} รูน {BN.WPN_COST.rune} ตีเองได้ดีเท่าไร อาวุธยิ่งดีเท่านั้น ช่องรูนที่สองใช้ตราบอส {BN.SLOT_COST.mark} ธาตุที่สองให้ผลตอนล่าครึ่งหนึ่ง</P>
      <Tbl head={['ดาวในเกม', '8 ดวง', '16 ดวง', '24 ดวง']} rows={BN.GAMES.map((g) => [PLAY_ALL[g], ...BN.STAR_FX[g].v.map((v) => BN.STAR_FX[g].th(v))])} />
      <P>ผังดาว: ดาวของแต่ละเกมเอาไปวางในผังของเกมนั้นได้ 3 สาย ช่องละ {NODE_COST.join(' / ')} ดวง ครบทุกสายไม่ได้ ต้องเลือก ถอนแล้วย้ายได้ฟรีทุกเมื่อ มีผลเฉพาะในเกมนั้น ส่วนโบนัสตอนล่าในตารางนับจากดาวทั้งหมด ไม่ลดลงเมื่อวาง</P>
      <Tbl head={['เกม', 'สายที่ 1', 'สายที่ 2', 'สายที่ 3']} rows={BN.GAMES.map((g) => [PLAY_ALL[g], ...TREES[g].map((b) => `${b.th}: ${b.l.map((q) => q.th).join(' › ')}`)])} />
      <P>ผลทุกอย่างรวมกับระบบเดิมแล้วไม่เกินเพดานที่มีอยู่ ของที่เหลือแลกเป็นของอย่างอื่นได้ {BN.SWAP} ต่อ 1 หรือ {BN.HEAP.n} ชิ้นเป็นชิ้นส่วนชุด {BN.HEAP.parts} กับเศษ {BN.HEAP.shards} ของจากเกมขายไม่ได้ และแลกเป็น FIAT GOLD หรือตั๋วไม่ได้</P>
      <P>ของที่เคยไม่มีผลตอนนี้มีแล้ว: ถ้วยรางวัลเกมใบละเศษอุปกรณ์ {BN.TROPHY_SHARDS} · ดาวสถิติประจำสัปดาห์ได้เศษ {BN.CHASE.shards} ชิ้นส่วน {BN.CHASE.parts} · ดาวฝันร้ายดวงใหม่ได้ชิ้นส่วน {BN.NM_PARTS} · ทำลายสถิติได้เศษ {BN.RECORD_SHARDS} วันละครั้ง · ให้อาหารปลาได้น้ำมันปลาวันละ 1 · รูปปั้นบอสเพิ่มโอกาสชนะหัวหน้าและบอส</P>
    </> },
    { id: 'show', h: 'รูปปั้นบอสและโหมดถ่ายรูป', kw: 'ของที่ระลึก ถ่ายรูป อควาเรียม เรือนกระจก', body: () => <Ul items={['ปราบบอสแผนที่แล้วตั้งรูปปั้นหน้าเมืองได้ 3 ตัว ที่ เมือง › ตกแต่ง ฝันร้ายครบ 5 ดาวรูปปั้นเป็นสีทอง แต่ละตัวเพิ่มโอกาสชนะหัวหน้าและบอส 0.5 (สีทอง 1)', 'อควาเรียมและเรือนกระจกมีปุ่มกล้อง เลือกกรอบและโทนสี แล้วบันทึกหรือแชร์รูปได้']} /> },
    { id: 'night', h: 'กลางคืน ตัวเรืองแสง พระจันทร์เต็มดวง', kw: 'night glow moon', body: () => <Ul items={[`กลางคืน (19:00–04:59) มอนสเตอร์แข็งขึ้น ${Math.round((NIGHT.monPow - 1) * 100)}% แต่โอกาสของหายาก ×${NIGHT.rare}`, `มอนสเตอร์กลางคืน ${pct(NIGHT.glow, 0)} เป็นตัวเรืองแสง: ดรอปของประจำตัวเสมอ (ของทั่วไป ×${NIGHT.glowTrophy}) ของดรอปอื่นออกบ่อยขึ้น ×${NIGHT.glowDrop} · การ์ดเรืองแสง ${pct(GLOW_CARD)}`, `คืนพระจันทร์เต็มดวง: โบนัสกลางคืนแรงขึ้น ×${NIGHT.moonMult} (เรืองแสง ${pct(NIGHT.glow * NIGHT.moonMult, 0)})`, 'ปาร์ตี้ออกล่าตอนกลางคืนได้แม้คุณนอนหลับ ไม่ต้องอดนอนเพื่อเฝ้าเกม']} /> },
    { id: 'mastery', h: 'ความชำนาญการล่า', kw: 'mastery ฆ่า', body: () => <Tbl head={['ขั้น', 'ธรรมดา', 'หัวหน้า', 'บอส', 'ผลกับมอนตัวนั้น']} rows={[1, 2, 3].map((t) => [MASTERY_NAME[t], `${MASTERY.normal[t - 1]} ตัว`, `${MASTERY.elite[t - 1]} ตัว`, `${MASTERY.boss[t - 1]} ตัว`, `พลัง +${MASTERY_FX[t].power}% · EXP +${MASTERY_FX[t].xp}%`])} /> },
  ] },
  { id: 'party', title: 'ปาร์ตี้และสกิล', icon: 'Users', sections: [
    { id: 'members', h: 'สมาชิกและสกิลฝึก', kw: 'ฮีโร่ ลูน่า ไพร์ ฟิน skill', body: () => <>
      <P>สกิลที่ติดป้าย “ตลอด” มีผลเสมอ ส่วนสกิลที่ติดป้าย “สุ่ม” มีโอกาสทำงานในการต่อสู้และใช้มานาเมื่อทำงาน สมาชิกแต่ละคนได้แต้มสกิล 1 แต้มเมื่อเลเวลการล่าของตัวเองเพิ่มขึ้น</P>
      <Tbl head={['สมาชิก', 'สกิล', 'ชนิด', 'ระดับ 1']} rows={TREE.map((s) => [MEMBERS.find((m) => m.id === s.member)?.name, s.name, s.kind === 'steady' ? 'ตลอด' : `สุ่ม (มานา ${s.mana})`, s.text(1)])} />
      <P>ค่าอัปขั้น: ขั้น 1–3 ใช้แต้มสกิล {rankCost(1).pts} แต้ม · ขั้น 4 ใช้แต้ม {rankCost(4).pts} + หน้าคัมภีร์ {rankCost(4).page} + หมึก {rankCost(4).ink} (ขั้นสูงขึ้นจะใช้ทรัพยากรมากขึ้น)</P>
    </> },
    { id: 'legend', h: 'สกิลตำนาน', kw: 'legend นิสัย ตื่น', body: () => <>
      <P>สะสมวันที่ทำกิจวัตรจริงเพื่อปลดล็อกเมื่อครบ {LEGEND_TIERS.join(' / ')} วัน (ขั้น 1/2/3) · "ตื่นเต็มพลัง" เมื่อทำนิสัยนั้น {AWAKE_NEED} วันใน 7 วันล่าสุด หากยังไม่ครบ จะได้รับผลเพียงครึ่งเดียว</P>
      <Tbl head={['สกิล', 'จากนิสัย', 'ขั้น 3 (ตื่น)']} rows={LEGENDS.map((l) => [l.name, l.from, l.text(l.full[2])])} />
    </> },
    { id: 'parallel', h: 'ตัวตนคู่ขนาน (ภาษา)', kw: 'ภาษา ปริญญา', body: () => <>
      <P>เมื่อเรียนภาษาจบระดับปริญญาตรี ตัวตนคู่ขนานจากภาษานั้นจะเข้าร่วมทีม และพัฒนาขึ้นเมื่อเรียนจบปริญญาโทกับเอก</P>
      <Tbl head={['ภาษา', 'ชื่อ', 'ตรี / โท / เอก']} rows={PARALLEL.map((p) => [p.lang.toUpperCase(), p.name, p.vals.map((v) => p.text(v)).join(' · ')])} />
      <P>ปริญญาเอกครบ 4 ภาษา: {UNISON.text}</P>
    </> },
    { id: 'pets', h: 'สัตว์เลี้ยง', kw: 'pet', body: () => <>
      <P>ความสามารถจะมีผลเฉพาะสัตว์เลี้ยงที่พาออกเดินทางด้วย ขั้น 2 (นิสัย 30 วัน) ×{PET_STAGE_MULT[1]} · ขั้น 3 (100 วัน) ×{PET_STAGE_MULT[2]}</P>
      <Tbl head={['สัตว์เลี้ยง', 'ราคา', 'ขั้น 1']} rows={Object.entries(PET_PERK).map(([id, p]) => { const it = SHOP.find((x) => x.id === id); return [`${it?.name || 'จิ้งจอกมิ้นต์'} · ${p.name}`, it ? `${(it.price * GEM_TO_FIAT).toLocaleString()} FIAT` : 'ฟรี', p.what(p.base)] })} />
      <P>ลานเล่น (ปาร์ตี้ → สัตว์เลี้ยง): ลูบ โยนบอล หรือให้ผลไม้ป่าจนหลอดหัวใจเต็ม ตัวที่พาไปจะอารมณ์ดีถึงเที่ยงคืน ความสามารถ ×{PET_JOY} (แบบนับเป็นจำนวน +1) นำของที่เลือกจากเกมมาให้วันละ 1 ชิ้น และช่วยได้ 1 รอบในเกม เล่นจนเต็มครบ {BN.JOY.filter(([d]) => d).reverse().map(([d, m]) => `${d} วัน ×${m}`).join(' · ')} (นับวันเก่าด้วย)</P>
      <P>ตัวที่ราคาสูงกว่าช่วยได้มากกว่า ราคาจริงในร้านขยับตามเงินเฟ้อของเมืองและส่วนลด</P>
    </> },
  ] },
  { id: 'gear', title: 'อุปกรณ์และของช่วย', icon: 'Shield', sections: [
    { id: 'tiers', h: 'ตราชีวิต (อุปกรณ์จากชีวิตจริง)', kw: 'gear เกราะ แหวน ตราชีวิต', body: () => <P>อุปกรณ์มี {GEAR_TIERS.length} ระดับ ({GEAR_TIERS.map((g) => g.name).join(' → ')}) โดยจะเติบโตตามความก้าวหน้าในชีวิตจริงของแต่ละด้าน ดูได้จากการ์ดสมาชิก ไม่สามารถซื้อด้วยเงินในเกม</P> },
    { id: 'equip', h: 'ชุดอุปกรณ์ (ของดรอป)', kw: 'equipment ดาบ ธนู หมวก rarity legend immortal ออฟชั่น เศษอุปกรณ์ ย่อย', body: ({ rpg }) => <>
      <P>มอนสเตอร์ในแต่ละแผนที่จะดรอปอุปกรณ์ตามเอกลักษณ์ของดินแดน ({EQ_ITEMS.length} ชิ้น) สมาชิกแต่ละคนใส่ได้ 10 ช่อง โดยใช้อาวุธตามอาชีพ · โอกาสดรอปจากมอนสเตอร์ธรรมดา {pct(EQ_DROP.normal, 0)} หัวหน้า {pct(EQ_DROP.elite, 0)} บอส {pct(EQ_DROP.boss, 0)} · อุปกรณ์ที่เพิ่งดรอปจะเพิ่มเฉพาะพลัง โดยคำนวณจาก ระดับแมพ × ตัวคูณความแรร์ (อาวุธนับ ×{KIND_WEIGHT.sword} เสื้อ ×{KIND_WEIGHT.body} · 1 แต้ม = พลังทีม +{EQ_PPT}% รวมไม่เกิน {EQ_CAP}%)</P>
      <Tbl head={['ความแรร์', 'โอกาสดรอป', 'ตัวคูณพลัง', 'ออฟชั่นสูงสุด', 'ย่อยได้เศษ']} rows={EQ_RARITY.map((R) => [R.name, R.drop ? `${R.drop}%` : 'พิธีอมตะเท่านั้น', `×${R.mult}`, `${R.lines} บรรทัด`, R.salvage])} />
      <P>ใช้เศษอุปกรณ์และ FIAT เพื่อสุ่มออฟชั่น และล็อกบรรทัดที่ต้องการเก็บไว้ได้ (บรรทัดละ +2 เศษ) · ตีขึ้นขั้น {EQ_UP.map((u, i) => `${EQ_RARITY[i].name}→${EQ_RARITY[i + 1].name} ${u.shards} เศษ ${pct(u.p, 0)}`).join(' · ')} · พิธีอมตะ {EQ_IMM.shards} เศษ + {n(EQ_IMM.fiat)} FIAT โอกาส {pct(EQ_IMM.p, 0)}</P>
      <P>แรงสะสม: พลาดแต่ละครั้ง ชิ้นนั้นได้โอกาสเพิ่ม +{EQ_LUCK.up * 100}% (พิธีอมตะ +{EQ_LUCK.imm * 100}%) จนกว่าจะสำเร็จ · ลงค้อนตรงจังหวะ 3 ครั้งเพิ่มได้อีกถึง {BLOWS * 2}%</P>
      <Tbl head={['ชนิด', 'จุดเด่นในตัว (อมตะ แมพ 8)']} rows={Object.entries(INNATE).map(([k, [o, v]]) => [KIND_NAME[k], `${EQ_OPTIONS.find((x) => x.k === o).name} +${v}${EQ_OPTIONS.find((x) => x.k === o).unit}`])} />
      <P>ชุดประจำแมพ: สมาชิกคนเดียวใส่ของแมพเดียวกัน {SETS.map(([k, b]) => `${k} ชิ้น พลังทั้งชุด +${b * 100}%`).join(' · ')}</P>
      <Tbl head={['ออฟชั่น', 'ต่อบรรทัด (แมพ 8)', 'เพดานรวม']} rows={EQ_OPTIONS.map((o) => [o.name, `${o.max}${o.unit}`, `${o.cap}${o.unit}`])} />
      <P>ร้านรับซื้อคืนทันทีที่ {Math.round(EQ_SHOP * 100)}% ของราคาประเมิน ตั้งให้เก็บ ขาย หรือย่อยอัตโนมัติแยกตามระดับความหายากได้ อุปกรณ์ Immortal ที่จัดแสดงในพิพิธภัณฑ์เพิ่มพลังทีมชิ้นละ {EQ_MUS}% (สูงสุด {EQ_MUS_CAP}%) พิพิธภัณฑ์ไม่จ่าย GOLD หรือเศษทอง เปิดดูของแต่ละชิ้นได้ที่ สมุดภาพ → ไอเทม → อุปกรณ์ หรือหน้ามอนสเตอร์</P>
      {rpg?.eq && <Me>อุปกรณ์ {rpg.eq.bag.length} ชิ้น · พลังจากชุด {rpg.eq.points} แต้ม · เศษอุปกรณ์ {rpg.eq.shards}</Me>}
    </> },
    { id: 'market', h: 'ตลาดและพ่อค้าอุปกรณ์', kw: 'market ตลาด แผง ขาย ราคา พ่อค้า อาทิตย์', body: () => <>
      <P>นำอุปกรณ์มาวางขายที่แผงของตัวเองได้ {EQM.STALL_SLOTS} ชิ้น ตั้งราคา {EQM.PRICE_MIN * 100}–{EQM.PRICE_MAX * 100}% ของราคาประเมิน นักผจญภัย NPC จะแวะมาทุกชั่วโมงแม้ปิดแอป การตั้งราคาถูกลงช่วยให้ขายเร็วขึ้น · หักค่าธรรมเนียม {EQM.STALL_FEE * 100}% · ขายคืนร้านทันทีได้ {Math.round(EQ_SHOP * 100)}%</P>
      <Tbl head={['ราคา ÷ ราคาประเมิน', 'ระดับ', 'โอกาสขายต่อชั่วโมง', 'รอโดยเฉลี่ย']} rows={[0.6, 0.8, 1, 1.2, 1.5].map((r) => [`${Math.round(r * 100)}%`, EQM.verdictOf(r).t, pct(EQM.saleChance(r)), `${EQM.saleHours(r)} ชม.`])} />
      <P>พ่อค้าอุปกรณ์จะมาเยี่ยมเมืองทุกวันอาทิตย์ พร้อมสินค้า {EQM.merchantStock('2026-12-06', [{ id: 'meadow' }]).length > 0 ? '2–5' : ''} ชิ้น จากแมพที่ทีมชนะได้ {Math.round(EQM.MERCHANT_WIN * 100)}% ขึ้นไป · ความแรร์ {EQM.MERCHANT_RARITY.map((x, i) => `${EQ_RARITY[i].name} ${x}%`).join(' · ')} (สูงสุด Epic) · ราคา 130–180% ของราคาประเมิน · อุปกรณ์จากพ่อค้ายังไม่มีออฟชั่น</P>
    </> },
    { id: 'enh', h: 'ตีบวก', kw: 'enhance คริสตัลเวท ผลึกเวท', body: () => <>
      <P>ใช้ผลึกเวทกับ FIAT ตีบวกได้โดยอุปกรณ์ไม่พัง ตั้งแต่ +5 ถ้าพลาดจะลด 1 ขั้น · แรงสะสม: พลาดที่ขั้นไหน ขั้นนั้นได้โอกาสเพิ่มครั้งละ +{LUCK_PP * 100}% จนกว่าจะผ่าน · ผลของแต่ละช่อง: {Object.values(ENH_FX).join(' · ')}</P>
      <Tbl head={['ขั้น', 'โอกาสสำเร็จ', 'ผลึก', 'FIAT']} rows={ENH.slice(1).map((e, i) => [`+${i} → +${i + 1}`, pct(e.p, 0), e.c, e.fiat])} />
    </> },
    { id: 'relic', h: 'เครื่องราง และทหารเงา', kw: 'relic shadow', body: ({ rpg }) => <Ul items={[`เครื่องราง: ชาวเมืองทำจากวัสดุ ใส่ได้ 3 ช่อง (+1 ที่เลเวล 20 และ 40)${rpg ? ` · ตอนนี้ ${relicSlots(rpg.level)} ช่อง` : ''}`, `ทหารเงา: ซื้อด้วย GOLD + FIAT ช่องปลดที่เลเวล ${SHADOW_SLOT_LV.join(' / ')}`]} /> },
  ] },
  { id: 'town', title: 'เมือง', icon: 'em_village', sections: [
    { id: 'buildings', h: 'อาคาร', kw: 'building ฟาร์ม บ้าน ศาลากลาง แปลง', body: () => <>
      <P>ศาลากลางกำหนดจำนวนแปลง ({HALL.plots.join(' / ')} แปลง) · บ้านพักได้ค่าเช่าคนละ {HOUSE_RENT} FIAT/วัน แต่บ้านมากกว่าอาคารอื่นจะหักความสุข</P>
      <Tbl head={['อาคาร', 'ขั้น 1 → สูงสุด']} rows={Object.values(BUILDINGS).filter((b) => b.perkText).map((b) => [b.name, `${b.perkText(b.perk[0])} → ${b.perkText(b.perk[b.perk.length - 1])}`])} />
    </> },
    { id: 'happy', h: 'ความสุข (Happiness)', kw: 'happiness ความสุข', body: ({ rpg }) => {
      const T = rpg?.town
      return <>
        <P>ความสุขมาจาก: พื้นฐาน 40 · บันทึกต่อเนื่อง (+1/วัน สูงสุด 20) · ของแต่ง · NPC · วัดบนเขา · บ้านมากกว่าอาคารอื่นเกิน 1 หลัง หักหลังละ −3 · แสดงสูงสุด 100%</P>
        <Tbl head={['ผลของความสุข', 'สูตร', '0%', '50%', '100%']} rows={[
          ['รายได้เมืองรายวัน', '× (0.6 + ความสุข ÷ 250)', '×0.60', '×0.80', '×1.00'],
          ['พลังกายโบนัสรายชั่วโมง', 'โอกาส ความสุข ÷ 2', pct(happyBonusChance(0), 0), pct(happyBonusChance(50), 0), pct(happyBonusChance(100), 0)]]} />
        <P>เมื่อความสุขเกิน 100 ส่วนที่เกินจะสะสมเป็นความรุ่งเรืองของเมือง</P>
        {T && <Me>ความสุข {T.happiness}% → รายได้เมือง ×{T.happyMult.toFixed(2)} · ทุกชั่วโมงมีโอกาส {pct(happyBonusChance(T.happiness), 0)} ได้พลังกาย +1</Me>}
      </>
    } },
    { id: 'prosper', h: 'ความรุ่งเรือง', kw: 'prosperity คาราวาน ความสุข รายได้เมือง', body: ({ rpg }) => <>
      <P>ทุก {PROSPER_STEP} แต้ม รายได้เมือง +1% (สูงสุด +{PROSPER_MAX_PCT}%)</P>
      <Tbl head={['แต้ม', 'ขั้น', 'ได้อะไร']} rows={PROSPER_TIERS.map((t) => [t.at, t.name, t.text])} />
      {rpg?.town && <Me>ความรุ่งเรือง {rpg.town.prosperity} แต้ม · รายได้เมือง +{rpg.town.prosperPct}%</Me>}
    </> },
    { id: 'land', h: 'ระดับเมือง (Land)', kw: 'land ขยายเมือง รายได้เมือง พลังกาย', body: ({ rpg }) => <>
      <P>เมื่อขยายเมือง ถนนและบรรยากาศของเมืองในหุบเขาจะเปลี่ยนตามระดับ โบนัสประจำระดับใหม่จะเข้ามาแทนโบนัสเดิม</P>
      <Tbl head={['ระดับ', 'ชื่อ', 'ค่าขยาย', 'บัฟ']} rows={LAND.slice(1).map((l) => [`L${l.lv}`, l.name, l.cost ? `${n(l.cost[0])} FIAT + ${l.cost[1]} GOLD` : '—', [l.townPct && `รายได้เมือง +${l.townPct}%`, l.stamina && `พลังกาย +${l.stamina}/วัน`].filter(Boolean).join(' · ') || '—'])} />
      {rpg?.town && <Me>ระดับ {rpg.town.landLv} · {rpg.town.land.name}</Me>}
    </> },
    { id: 'npc', h: 'NPC และการอัปขั้น', kw: 'npc จ้าง ค่าแรง', body: () => <>
      <P>จ้าง NPC เพียงครั้งเดียว ระบบจะจ่ายค่าแรงรายวันเมื่อกดเก็บรายได้ หาก FIAT ไม่พอจะข้ามการจ่ายครั้งนั้น แต่ NPC ยังทำงาน · อัปขั้นได้ถึง {NPC_MAX_LV} ด้วยของประจำตัวจากมอนสเตอร์ + วัสดุ + FIAT</P>
      <Tbl head={['NPC', 'ค่าจ้าง', 'ค่าแรง/วัน', 'ผล']} rows={NPCS.map((x) => [x.name, x.cost[1] ? `${x.cost[1]} GOLD` : `${x.cost[0]} FIAT`, x.wage, x.perkText])} />
    </> },
    { id: 'exchange', h: 'แลกเงินและเงินเฟ้อ', kw: 'exchange gold xau เงินเฟ้อ ราคาทอง', body: () => <Ul items={['เรต = ราคาทองโลกจริง (XAUUSD) ÷ 8 จำกัด 300–900 FIAT ต่อ 1 GOLD', `แลกได้สัปดาห์ละ ${EXCHANGE_WEEKLY} GOLD`, 'ประวัติการได้และใช้ FIAT/GOLD ดูได้ที่ ตลาดและเมือง → เศรษฐกิจ แยกตามเดือนและหมวด รายการเก่าเกิน 300 รายการรวมเป็นยอดรายเดือน ยอดไม่หาย', 'ถ้ารายได้ที่เคยได้ถูกยกเลิกหลังใช้ไปแล้ว (เช่น ลบรายการ) ยอดจะแสดง 0 และขึ้นว่า “ติดค้าง” รายได้ถัดไปหักคืนให้เอง ไม่ต้องทำอะไร', 'เรตต่ำกว่าค่าเฉลี่ย 30 วัน = ใช้ FIAT น้อยลงต่อ 1 GOLD (ชี้กราฟในการ์ดแลกเงินเพื่อดูรายวัน)', `เงินเฟ้อ FIAT +${INFLATION * 100}%/เดือน สูงสุด +${Math.round((INFLATION_CAP - 1) * 100)}% · ถ้าตั้งใจซื้ออะไรด้วย FIAT ซื้อก่อนวันขึ้นราคาถูกกว่า`]} /> },
  ] },
  { id: 'boss', title: 'บอสและเควส', icon: 'em_dragon', sections: [
    { id: 'debt', h: 'บอสหนี้', kw: 'หนี้ บัตรเครดิต มังกร โกเลม จ่ายหนี้', body: () => <Ul items={['HP ของบอสคือยอดหนี้จริง เมื่อบันทึก "ชำระหนี้" HP จะลดลงอัตโนมัติ ไม่ต้องกดโจมตีในเกม', 'มังกรบัตรเครดิต: HP = ยอดค้างในบัตรทั้งหมด เมื่อรูดบัตรเพิ่ม HP จะฟื้นขึ้น และเมื่อเลยกำหนดชำระบอสจะเข้าสู่ภาวะคลั่ง', 'โกเลมผ่อนผ่านบัตร: ระบบตัดงวดเข้าบิลบัตรให้เองทุกวันตัดรอบ คุณแค่จ่ายบิลบัตร', 'การ์ด "หนี้ที่ต้องจ่ายเดือนนี้" บอกยอดบิล วันครบกำหนด และสถานะ']} /> },
    { id: 'quests', h: 'เควสเรื่องราวและเควสรายสัปดาห์', kw: 'quest ส่งของ', body: () => <Ul items={['เควสเรื่องราวส่งได้ครั้งเดียวต่อเควส งานหัวหน้าให้หมึกเวท หน้าคัมภีร์ และคริสตัลเวท งานบอสให้แต้มสกิลอิสระ เศษทอง และคริสตัลเวท ตรวจรายการของที่ต้องส่งบนกระดานก่อนออกล่า', 'เควสรายสัปดาห์มี 3 ช่อง ได้แก่ ของฝาก ล่าหัวหน้า และภารกิจบอส เลือกแผนที่ได้แยกกันทุกช่อง', 'แตะไอเทมเพื่อดูว่าใช้ส่งงานไหนหรือพัฒนา NPC คนใดได้บ้าง ถ้าจะใช้ของที่มีอยู่ทั้งหมด กระเป๋าจะเตือนว่าอย่าเพิ่งขาย']} /> },
    { id: 'weekly', h: 'เควสสัปดาห์และวงล้อนำโชค', kw: 'quest wheel วงล้อ แมพ เศษทอง gold สัปดาห์', body: () => <>
      <P>เลือกเควสบนกระดานแล้วเลือกแผนที่ที่ต้องการส่ง ระบบจะแสดงโอกาสชนะของปาร์ตี้ (มอนทั่วไป / หัวหน้า / บอส ตามช่อง) ถ้ายังไม่เลือก ระบบเลือกแมพยากสุดที่ชนะได้ {Math.round(AUTO_WIN * 100)}% ขึ้นไปให้ · คุณเปลี่ยนแผนที่ได้ก่อนส่งเควส แต่ละช่องส่งได้สัปดาห์ละครั้ง</P>
      <P>ขั้นรางวัลตามระดับแมพ: ขั้น 1 = ระดับ 1–3 · ขั้น 2 = ระดับ 4–5 · ขั้น 3 = ระดับ 6–8 · FIAT = ค่าต่อระดับ × ระดับแมพ</P>
      <Tbl head={['ช่อง', 'ขั้น 1', 'ขั้น 2', 'ขั้น 3', 'FIAT']} rows={WQ_SLOTS.map((sl) => [WQ_SLOT_NAME[sl], ...WQ_ITEMS[sl].map(rewardText), `${WQ_FIAT[sl]} × ระดับแมพ`])} />
      <P>เมื่อส่งเควสรายสัปดาห์ จะได้หมุนวงล้อนำโชค 1 ครั้งทุกช่อง ระบบสุ่มตอนส่งและสูตรโกงไม่มีผล · ในบรรดาวงล้อเควส มีเฉพาะวงล้อภารกิจบอสที่ให้ GOLD และเศษทองคำ</P>
      <Tbl head={['วงล้อภารกิจบอส', 'ขั้น 1', 'ขั้น 2', 'ขั้น 3']} rows={WHEEL.c.map((p, i) => [p.name || REWARD_NAME[p.k] || p.k, ...[1, 2, 3].map((b) => `${wheelOdds('c', b)[i].pct}%`)])} />
      <Tbl head={['วงล้อของฝาก / ล่าหัวหน้า (ขั้น 3)', 'ของฝาก', 'ล่าหัวหน้า']} rows={WHEEL.a.map((p, i) => [p.name || REWARD_NAME[p.k] || p.k, `${wheelOdds('a', 3)[i].pct}%`, `${wheelOdds('b', 3)[i].pct}%`])} />
    </> },
    { id: 'chests', h: 'หีบวินัย', kw: 'chest หีบ อั่งเปา ตรุษจีน', body: () => <Ul items={['ออกกำลังกาย 14 วันติด (วันที่ทำได้ 50% ของเซ็ตขึ้นไปนับ) · ไม่กินแป้ง 7 วันติด · นั่งสมาธิ 21 วันติด · ไม่ใช้เงิน 7 วันติด', 'อ่านหนังสือจบเล่ม · ชนะปีศาจนิสัยประจำเดือน · ออมได้ 20% ทั้งเดือน · ปลดหนี้ก้อนหนึ่งได้', 'หีบวินัยให้ FIAT แต้มสกิล หน้าคัมภีร์ และวัสดุ หีบระดับสูงมีดาวแห่งวินัยด้วย', 'หีบรายวันให้ FIAT และช่วงตรุษจีนมีโอกาสพบอั่งเปา GOLD ส่วน GOLD และเศษทองจากวงล้ออยู่ในวงล้อภารกิจบอส']} /> },
  ] },
  { id: 'collect', title: 'สะสม', icon: 'em_album', sections: [
    { id: 'cards', h: 'การ์ด', kw: 'card อัลบั้ม', body: () => <>
      <P>เปิดการ์ดในอัลบั้มเพื่ออ่านเรื่องของมอนสเตอร์ ทั้งร่างปกติและร่างเรืองแสงมีการ์ดของตัวเอง โอกาสได้การ์ดร่างธรรมดาคือ {pct(CARD_DROP.normal)} ต่อชัยชนะ หัวหน้า ×2 บอส ×3 เลเวลสูงสุด {CARD_MAX} ถ้าได้ใบที่เกินเลเวลสูงสุด คุณขายได้ที่ {Math.round(SELL_RATE * 100)}% ของราคาพ่อค้า</P>
      <Tbl head={['ความสามารถการ์ด', 'ต่อใบ (เลเวล 1)', 'เพดานรวม']} rows={Object.values(ABILITY).map((a) => [a.name, `${a.unit}%`, a.cap ? `${a.cap}%` : '—'])} />
    </> },
    { id: 'realm', h: 'ดินแดน', kw: 'realm มูลค่าสุทธิ', body: () => <Tbl head={['ดินแดน', 'มูลค่าสุทธิสูงสุดที่เคยถึง']} rows={REALMS.map((r) => [r.name, !Number.isFinite(r.min) ? 'ติดลบ' : `${n(r.min)} บาทขึ้นไป`])} /> },
    { id: 'ach', h: 'ความสำเร็จชีวิต', kw: 'achievement รางวัล', body: () => <>
      <P>ความสำเร็จชีวิตจริงให้ FIAT + แต้มสกิลอิสระ 1 แต้ม ไม่มี GOLD · ความสำเร็จนิสัย/เงินให้ GOLD 3 · ความสำเร็จในเกมเป็นเครื่องหมายเกียรติยศเท่านั้น</P>
      <Tbl head={['ความสำเร็จ', 'FIAT']} rows={LIFE_ACH.map((a) => [a.name, n(a.fiat)])} />
    </> },
  ] },
  { id: 'life', title: 'ชีวิตจริงกับเกม', icon: 'em_moneybag', sections: [
    { id: 'phase', h: 'Phase การเงิน (Financial Waterfall)', kw: 'phase แบ่งเงิน สำรอง พลังกาย ลงทุน', body: ({ rpg }) => <>
      <P>เมื่อมีเงินเข้า ระบบจะเติมกระเป๋ากันหนี้ให้ครบก่อน แล้วจึงแบ่งเงินที่เหลือตาม Phase การเงิน (ตั้งปลายทางได้ที่ ตั้งค่า → การเงิน) · เป้าเงินสำรองเริ่มต้น {FIN_DEFAULTS.emergencyMonths} เดือน</P>
      <Tbl head={['Phase', 'เงื่อนไข', 'ใช้ชีวิต / สำรอง / ลงทุน', 'พลังกาย']} rows={PHASES.slice(1).map((p) => [`${p.n} ${p.name}`, p.when, `${p.living} / ${p.emergency} / ${p.invest}`, PHASE_STAMINA[p.n] ? `+${PHASE_STAMINA[p.n]}` : '—'])} />
      {rpg?.fin && <Me>Phase {rpg.fin.phase} · เงินสำรอง {monthsText(rpg.fin)} เดือน</Me>}
    </> },
    { id: 'dca', h: 'ลงทุน DCA และกระสุนรอจังหวะ', kw: 'dca กระสุน ไม้สอง', body: () => <Ul items={['เริ่มใช้งานได้จาก ตั้งค่า → การเงิน → แบ่งเงินลงทุน', `ส่วนลงทุนแบ่งต่อ DCA : กระสุน (เริ่มต้น ${FIN_DEFAULTS.dcaPct}:${100 - FIN_DEFAULTS.dcaPct}) เมื่อเงินกระสุนเต็มเพดาน (${FIN_DEFAULTS.ammoCapMonths} เท่าของส่วน DCA) เงินส่วนถัดไปจะเข้าสู่ DCA`, 'รอบ DCA = จากวันเงินเดือนเข้าถึงรอบถัดไป ซื้ออะไรก็ได้จากกระเป๋า DCA ถือว่าทำรอบนั้นแล้ว', 'คุณเลือกจังหวะใช้เงินกระสุนเอง ระบบไม่ได้ส่งสัญญาณซื้อขาย']} /> },
    { id: 'areas', h: 'บัฟ 5 ด้านชีวิต', kw: 'status radar ร่างกาย', body: () => <>
      <P>บัฟการล่ารายวันคำนวณจากคะแนนของแต่ละด้าน (30 วันล่าสุด) × ค่าสูงสุดของบัฟนั้น</P>
      <Tbl head={['ด้าน', 'มาจาก', 'บัฟสูงสุด']} rows={AREAS.map((a) => [a.name, a.parts.map((x) => PART_NAME[x] || x).join(', '), LIFE_BUFF[a.id]?.what(LIFE_BUFF[a.id].max)])} />
    </> },
    { id: 'services', h: 'บริการเมือง: โรงฝึก คัดลอกคัมภีร์ คณะสำรวจ งานฉลอง', kw: 'บริการ โรงฝึก ฝึก คัดลอก คัมภีร์ หน้าคัมภีร์ หมึก สำรวจ คณะสำรวจ งานฉลอง เทศกาล ความสุข เพดาน', body: () => <Ul items={[
      `อยู่ที่ ตลาดและเมือง → NPC · โบนัสต่อสู้จากระบบใหม่ทั้งหมดรวมกันไม่เกิน พลัง +${V2_CAP.power}% โอกาสชนะ +${V2_CAP.win} แต้ม มานา +${V2_CAP.mana} วัสดุ +${V2_CAP.mat}% และไม่เพิ่มเรทการ์ด อุปกรณ์ หรือเศษทอง`,
      `โรงฝึก ${TRAIN_DAYS} วัน พื้นฐาน ${TRAIN_PRICE.basic} / ขั้นสูง ${TRAIN_PRICE.adv} FIAT ฝึกได้ทีละ 1 วิชา: ${Object.values(TRAIN).map((t) => `${t.name} ${t.text(t.v[0])}`).join(' · ')} (ขั้นสูงได้ 1.5 เท่า)`,
      `ห้องคัดลอกคัมภีร์: ${SCRIBE.map((r) => `${r.name} ${r.fiat} FIAT + ${Object.entries(r.need).map(([k, v]) => `${itemName(k)} ${v}`).join(' ')} (สัปดาห์ละ ${r.week})`).join(' · ')}`,
      `คณะสำรวจ ${EXPEDITION.fiat} FIAT กลับใน ${EXPEDITION.days} วันพร้อมวัสดุทั่วไปที่เลือก ${EXPEDITION.qty} ชิ้นจากแผนที่ที่ไปได้ ส่งได้ทีละคณะ`,
      `บริการ NPC: NPC ที่จ้างแล้วถึงขั้น 3 / 5 ทำให้บริการถูกลงหรือดีขึ้น · ${Object.entries(NPC_SERVICE).map(([id, x]) => `${NPC_NAME_TH[id]}: ${x.what} ${x.boost ? 'ดีขึ้น' : 'ถูกลง'} ${x.pct.join('/')}%`).join(' · ')} · ลดเฉพาะ FIAT ไม่ลดเศษหรือวัสดุ · จัดเทศกาลเมืองครั้งแรกได้ “${FESTIVAL_KEEPSAKE.name}” เป็นของที่ระลึก`,
      `${Object.values(EVENTS).map((e) => `${e.name} ${e.fiat.toLocaleString()} FIAT ความสุข +${e.happy} ${e.days} วัน`).join(' · ')} สองงานไม่ซ้อนกัน ความสุขเกิน 100 ไม่เพิ่มรายได้เมือง`,
    ]} /> },
    { id: 'mastery', h: 'Skill Mastery, Academy และงานวิจัยสายพันธุ์', kw: 'mastery มาสเตอรี่ grand master academy อคาเดมี วิชา สกิลประสาน วิจัย research แต้มสกิล ล้น', body: () => <Ul items={[
      `Skill Mastery: สกิลที่ถึง Rank 5 เรียนต่อได้ 2 สาย สายละ 3 ขั้น ใช้แต้ม ${MASTERY_COST.slice(1).join('/')} (ใช้แต้มของสมาชิกก่อน แล้วค่อยใช้แต้มอิสระ) และต้องเลเวลของสมาชิก ${MASTERY_LV.slice(1).join('/')} · เรียนได้ทั้ง 2 สาย ใช้งานทีละสาย สลับฟรี · ขั้น I/II ได้ 1/3 และ 2/3 ของขั้น III · ครบ 2 สายขั้น III = Grand Master (ฉายา ไม่เพิ่มพลัง)`,
      ...Object.entries(SKILL_MASTERY).map(([id, m]) => `${TREE_BY_ID[id].name}: ${m.a.name} ${m.a.what} +${m.a.v}${m.a.unit} / ${m.b.name} ${m.b.what} +${m.b.v}${m.b.unit} (ขั้น III)`),
      `Academy (ปาร์ตี้ → สกิล): เรียนด้วยแต้มสกิลอิสระ + FIAT ใช้งานได้วิชาขั้นสูง 1 และสกิลประสาน 1 · ${ACADEMY.map((c) => `${c.name} ${c.sp} แต้ม ${c.fiat.toLocaleString()} FIAT (${c.what})`).join(' · ')}`,
      `งานวิจัยสายพันธุ์ (สมุดภาพ → มอนสเตอร์): ขั้น 1/2/3 ใช้ ${RESEARCH_COST.slice(1).map((c) => `${c.fiat.toLocaleString()} FIAT + ของประจำตัว ${c.trophy}`).join(' / ')} และต้องล่าตัวนั้นครบ (ทั่วไป ${RESEARCH_GATE.normal.join('/')}, หัวหน้า ${RESEARCH_GATE.elite.join('/')}, บอส ${RESEARCH_GATE.boss.join('/')}) · ขั้น 2 ชนะตัวนั้น +1 แต้ม ขั้น 3 +2 แต้มและ EXP +5%`,
      `ทุกอย่างรวมกับโรงฝึกอยู่ใต้เพดานเดียว: พลัง +${V2_CAP.power}% ชนะทั่วไป +${V2_CAP.win} ชนะตามประเภท (มอนเร็ว เกราะหนา สายเวท หัวหน้า/บอส วิจัย) รวมไม่เกิน +${V2_CAP.kind} ต่อมอนหนึ่งตัว มานา +${V2_CAP.mana} วัสดุ +${V2_CAP.mat}% ของหายาก +${V2_CAP.rare}`,
    ]} /> },
    { id: 'drill', h: 'รูน ฝึกเงา และฝึกสัตว์เลี้ยง', kw: 'rune รูน ช่องรูน สลัก ฝึกเงา ทหารเงา ฝึกสัตว์เลี้ยง pet shadow training', body: () => <Ul items={[
      `รูน (ปาร์ตี้ → อุปกรณ์ → แตะของ): ของมหากาพย์มี ${RUNE_SOCKETS[2]} ช่อง ตำนาน ${RUNE_SOCKETS[3]} อมตะ ${RUNE_SOCKETS[4]} · เปิดช่องที่ 1/2/3 ใช้ ${RUNE_OPEN.map((c) => `${c.fiat.toLocaleString()} FIAT + เศษอุปกรณ์ ${c.shards}`).join(' / ')} · เปลี่ยนชนิดรูน ${RUNE_RECARVE.fiat} FIAT + เศษ ${RUNE_RECARVE.shards}`,
      `ชนิดรูน (ต่อช่อง): ${RUNE_KINDS.map(runeText).join(' · ')} · นับเฉพาะของที่สวมอยู่กับสมาชิกที่ร่วมทีม · ขายหรือย่อยของ รูนหายไปด้วย`,
      `ฝึกเงา (ปาร์ตี้ → ทหารเงา → แตะตัวที่มี): ขั้น I/II/III ${SHADOW_TRAIN.map((x) => `${x.fiat.toLocaleString()} FIAT + รบ ${x.fights.toLocaleString()} ครั้งตอนออกรบ`).join(' / ')} · ได้โบนัสตามความถนัดของตัวนั้น (เช่น ${tierText('power', 3)} หรือ ${tierText('win', 3)} ที่ขั้น III) · นับ ${SHADOW_TRAIN_ACTIVE} ตัวแรกที่ฝึกแล้วและออกรบอยู่`,
      `แนวหน้าป้องกันเมือง (แตะทหารเงาที่ออกรบ): วางได้ ${FRONT_SLOTS} ตัว ตัวที่ถนัดต่อสู้ (พลังทีม กันแพ้ หัวหน้า/บอส ป้องกันเมือง) ช่วยป้องกันเมืองตอนถูกบุก +${FRONT_PCT}% ต่อตัว`,
      `ฝึกสัตว์เลี้ยง (ตัวละคร → สัตว์เลี้ยง): ขั้น I/II/III ${PET_TRAIN.map((x) => `${x.toLocaleString()} FIAT`).join(' / ')} · เสริมความถนัดของตัวนั้น (เช่น หมูออมสิน ${tierText('stamina', 3)}) · นับตอนตัวนั้นเดินตามปาร์ตี้`,
      `ทั้งหมดรวมกับโรงฝึก Mastery และ Academy อยู่ใต้เพดานเดียว: พลัง +${V2_CAP.power}% ชนะ +${V2_CAP.win} แต้ม EXP +${V2_CAP.xp}% มานา +${V2_CAP.mana} พลังกาย +${V2_CAP.stamina} วัสดุ +${V2_CAP.mat}% ของหายาก +${V2_CAP.rare}% ฟันฟรี +${V2_CAP.free}% · ไม่เปลี่ยนอัตราดรอปการ์ด อุปกรณ์ หรือเศษทอง`,
    ]} /> },
    { id: 'legacy', h: 'โครงการเมือง ของสะสม GOLD และงานวิจัยมรดก', kw: 'โครงการเมือง หอจดหมายเหตุ สถาบัน หอเกียรติยศ พิพิธภัณฑ์ มหาวิหาร ของสะสม gold legacy มรดก ฉายา', body: () => <Ul items={[
      `โครงการเมือง (ตลาดและเมือง → อาคาร) สร้างครั้งเดียว ไม่บังคับ: ${PROJECTS.map((p) => `${p.name} ระดับเมือง ${p.land}+ ${p.fiat.toLocaleString()} FIAT — ${p.what}`).join(' · ')}`,
      `ของสะสม GOLD (สะสม → ความสำเร็จ) ไม่เพิ่มพลัง: ${GOLD_ITEMS.map((x) => `${x.name} ${x.gold}`).join(' · ')} GOLD`,
      `ชุดการจัดทีม (ปาร์ตี้ → สกิล): บันทึกได้ ${BUILD_SLOTS} ช่อง (+${BUILD_SLOTS_INSTITUTE} เมื่อสร้างสถาบันนักผจญภัย) เก็บสาย Mastery ที่ใช้ วิชา Academy ท่าทีปาร์ตี้ ทหารเงาที่ออกรบ และของติดตัว สลับได้ฟรี ไม่รวมแต้มค่าสถานะ`,
      `งานวิจัยมรดก (ปาร์ตี้ → สกิล): สมทบแต้มสกิลอิสระได้สัปดาห์ละ ${LEGACY_WEEK} แต้ม · ${LEGACY_TIERS.map((t) => `${t.name} ${t.sp} = ${t.reward}`).join(' · ')} · หลังจากนั้นทุก ${LEGACY_ETERNAL} แต้มได้เกียรติประวัติ Eternal · ไม่คืน FIAT GOLD หรือพลัง`,
    ]} /> },
    { id: 'weekly', h: 'กิจกรรมรายสัปดาห์: นโยบายเมือง คำขอพ่อค้า เส้นทางนำโชค', kw: 'นโยบาย policy คำขอพ่อค้า request เส้นทางนำโชค route รายสัปดาห์', body: () => <Ul items={[
      `นโยบายเมือง (ตลาดและเมือง → ภาพรวมเมือง) เลือกฟรีสัปดาห์ละ 1 ข้อ เปลี่ยนได้ เริ่มใหม่ทุกวันจันทร์: ${POLICIES.map((p) => `${p.name} — ${p.what}`).join(' · ')}`,
      `คำขอพ่อค้า (กระเป๋า → ของในกระเป๋า) 3 รายการต่อสัปดาห์ เหมือนกันทุกเครื่อง: วัสดุทั่วไป ${REQUEST_QTY[0]} · ของประจำตัวมอนสเตอร์จากแผนที่ที่ไปได้ ${REQUEST_QTY[1]} · วัสดุทั่วไป ${REQUEST_QTY[2]} ชิ้น ได้ราคาขาย +${Math.round((REQUEST_MARKUP - 1) * 100)}% และหมึก / คริสตัลเวท / หน้าคัมภีร์ อย่างละ 1 · ไม่เคยขอของหายาก เศษทอง หรือดาว`,
      `เส้นทางนำโชค (ผจญภัย → ออกล่า): ทุกสัปดาห์มีแผนที่ 1 แห่งที่ล่าแล้วได้ EXP +${ROUTE_XP}% รวมกับระบบใหม่อื่นไม่เกิน +${V2_CAP.xp}%`,
    ]} /> },
    { id: 'games', h: 'กิจกรรมหลายวัน: ล้อมเมือง ตามรอยขุมทรัพย์ งานสั่งทำ ทัวร์นาเมนต์ บอสประจำเดือน ปริศนาการ์ด Crystal Duel ตกปลา ทักษะพ่อค้า', kw: 'Crystal Duel ดวลการ์ด เกมการ์ด duel ลีก league แรงก์ COIN ซองการ์ด ผงคริสตัล จัดเด็ค ผู้มาเยือน ล้อมเมือง siege ขุมทรัพย์ treasure โรงช่าง craft ทัวร์นาเมนต์ tournament บอสประจำเดือน ปริศนาการ์ด card puzzle ตกปลา fishing พ่อค้า merchant คาราวานค้าขาย trade กิจกรรม มินิเกม', body: () => <Ul items={[
      `กติการ่วม (กิจกรรม): เล่นได้วันละ 1 ตา ตัดวันตอนเที่ยงคืน · เห็นแค่สถานการณ์ของวันนี้ ไม่มีเฉลยหรือดูล่วงหน้า · ตาที่ล็อกแล้วแก้ไม่ได้ · วันไหนไม่เข้ามาถือว่าข้าม · ผลสุ่มล็อกตั้งแต่เริ่ม รีเฟรชไม่เปลี่ยน · รางวัลเป็นตั๋วผจญภัย (รวมทุกกิจกรรมไม่เกิน ${TICKET_WEEK} ใบต่อสัปดาห์) และวัสดุทั่วไปเล็กน้อย ไม่มี GOLD`,
      `${CAMPAIGNS.siege.icon} ${CAMPAIGNS.siege.name}: ${CAMPAIGNS.siege.what} · วางสมาชิก ${Object.entries(SIEGE_ROLE).map(([k, v]) => `${{ knight: 'ฮีโร่', healer: 'ลูน่า', mage: 'ไพร์', ranger: 'ฟิน' }[k]} ${v}`).join(' · ')} · สร้างกำแพงวันละ 1 เลน (+${SIEGE_WALL} ถาวร) · เมือง ${SIEGE_TOWN} HP · เหลือ ≥16 / ≥10 / >0 / แตก ได้ตั๋ว ${[20, 10, 1, 0].map((t) => siegeReward(t).tickets).join('/')}`,
      `${CAMPAIGNS.trail.icon} ${CAMPAIGNS.trail.name}: ${CAMPAIGNS.trail.what} · ผู้ต้องสงสัย 8 ตัวจากแผนที่ที่ไปได้ · ทายถูกวันที่ 1–5 ได้ตั๋ว ${TRAIL_TICKETS.join('/')} หาไม่เจอได้ 1`,
      `${CAMPAIGNS.craft.icon} ${CAMPAIGNS.craft.name}: ${CAMPAIGNS.craft.what} · ${Object.values(CRAFT_STEPS).map((x) => `${x.name} (${x.what})`).join(' · ')} · เสร็จและคุณภาพถึงเป้า 🥇 ตั๋ว 5 + หมึก · ขาดไม่เกิน 2 🥈 ตั๋ว 3 · เสร็จ 🥉 ตั๋ว 2 · ไม่เสร็จ ตั๋ว 1`,
      `${CAMPAIGNS.tourney.icon} ${CAMPAIGNS.tourney.name}: ${CAMPAIGNS.tourney.what} · บุกชนะรวมสมาธิ ตั้งรับชนะบุก รวมสมาธิชนะตั้งรับ · คู่แข่งแต่ละคนมีนิสัยให้อ่าน · ชนะ 0–4 แมตช์ ได้ตั๋ว ${TOURNEY_TICKETS.join('/')} · ชนะครบได้ฉายา “${CHAMPION_TITLE}”`,
      `${CAMPAIGNS.boss.icon} ${CAMPAIGNS.boss.name}: ${CAMPAIGNS.boss.what} · ตอนเช้าบอสส่งลาง (ตรงจริง ${Math.round(BOSS_TELL * 100)}%) · ${Object.values(BOSS_TACTICS).map((t) => t.name).join(' / ')} · ความแรงพื้นฐานมาจากพลังทีมเทียบบอส · ${BOSS_MILESTONES.map((m) => `${m.at}% ตั๋ว ${m.tickets}`).join(' · ')} (100% ได้วัสดุเพิ่ม)`,
      `ปริศนาการ์ด (อยู่ในเมนู Crystal Duel): 24 ด่าน ใช้การ์ดในอัลบั้ม ${CP_HAND} ใบ + การ์ดพื้นฐาน · เล่นทีละเทิร์น ไม่มีการบอกผลล่วงหน้า · ลองได้วันละ ${CP_TRIES} ครั้ง (เริ่มสู้ = 1 ครั้ง) · ชนะใน 2/3/4 เทิร์นได้ 🥇/🥈/🥉 · เหรียญที่ดีขึ้นได้ตั๋ว ${CP_TK.gold}/${CP_TK.silver}/${CP_TK.bronze} (ได้ส่วนต่างจากเหรียญเดิม)`,
      `Crystal Duel (กติกา FB-01): เกมการ์ด 3 เลน แต่ละเลนมีช่องยูนิตและช่องสนาม · เด็ค ${DUEL_DECK} ใบ (ยูนิต ≥${DUEL_MIN_UNITS}) + ผู้นำ 1 ใบนอกเด็ค · เริ่มถือ ${DUEL_HAND} ใบ (เลือกเปลี่ยนได้ 0–5 ใบ) · มานาเติมต้นรอบครั้งเดียว ${DUEL_MANA.join('/')} (เหลือไว้ใช้ตอบโต้ได้) · แต่ละรอบเล่นคนละ 1 เทิร์นเต็ม ทำได้หลายอย่างแล้วกด "จบเทิร์น" (คอมโบต่อได้ไม่เกิน ${DUEL_CHAIN} ต่อ) · ภารกิจถือได้ ${DUEL_QUESTS} ช่อง · ยูนิตติดของได้ ${DUEL_GEAR} ชิ้น · ต้องจั่วแต่กองไม่พอ = แพ้ · ตั้งแต่รอบ 2 เลนที่มีตัวเราฝ่ายเดียว = 1 แต้ม · ถึง ${DUEL_WIN_AT} แต้มและนำ = ชนะ หรือครบ ${DUEL_ROUNDS} รอบนับแต้ม · ดวลกับคนในเมือง ${DUELISTS.length} คน และผู้มาเยือน 1–2 คนต่อวัน (รับหรือไม่รับคำท้าก็ได้) · ได้ COIN (ใช้กับการ์ดเท่านั้น ไม่แลกเป็น FIAT/GOLD/ตั๋ว): ชนะ ง่าย/ปกติ/ยาก/มาสเตอร์ ${[1, 2, 3, 4].map((l) => COIN_WIN[l]).join('/')} · แพ้ ${COIN_LOSS} · ชนะตาแรกของวัน +${COIN_FIRST_WIN} · เต็ม ${FULL_MATCHES} ตาแรก ครึ่งเดียวถึงตาที่ ${MAX_MATCHES} · ซอง ${PACK_PRICE} COIN · เด็คสำเร็จรูป ${PRESET_PRICE.toLocaleString()} COIN · การ์ดเดียวกันเก็บ ${KEEP} ใบ ใบเกินเป็นผงคริสตัลไว้สร้างการ์ด`,
      `ลีก Crystal Duel รายสัปดาห์: ${LEAGUE_RANKS.map((r) => r.name).join(' → ')} · วันละ ${LEAGUE_DAY} ตา ชนะ +${LEAGUE_PTS.win} เสมอ +${LEAGUE_PTS.draw} แพ้ ${LEAGUE_PTS.loss} · วันจันทร์สรุป เลื่อนขึ้นที่ ${LEAGUE_RANKS.filter((r) => r.up != null).map((r) => `${r.name} ${r.up}`).join(' / ')} แต้ม · รางวัล (เล่น ≥${LEAGUE_MIN} ตา) ${LEAGUE_RANKS.map((r) => `${r.name} ${r.coin}${r.packs ? `+ซอง ${r.packs}` : ''}`).join(' · ')} COIN`,
      `ตกปลาและสมุดปลา: วันละ ${HF.POND_CASTS} เบ็ด รวมทุกแหล่ง · 5 แหล่งน้ำ 50 ชนิด เปิดแหล่งใหม่เมื่อพบ ${HF.ZONES.map((z) => z.need).join('/')} ชนิด · Common/Uncommon/Rare/Epic ${Object.values(HF.FISH_W).map((w) => `${Math.round(w * 100)}%`).join('/')} · ปลาแต่ละตัวเลือกขาย (${Object.values(HF.FISH_SELL).join('/')} FIAT รับซื้อสัปดาห์ละไม่เกิน ${HF.FISH_SELL_WEEK}) ทำเสบียง (${HF.COOK_PTS} แต้ม + ${HF.COOK_FIAT} FIAT → +${HF.COOK_SUP} วันละ ${HF.COOK_DAY} ครั้ง) ใส่ตู้ ${HF.TANK} ช่อง หรือปล่อย · เพาะปลากระดี่หม้อ/ปลากัดไทยได้`,
      `ทักษะพ่อค้า: FIAT ทุกบาทที่ขายได้ (ขายของในกระเป๋า แผงอุปกรณ์ คำขอพ่อค้า คาราวานค้าขาย ร้านของตัวเอง) เป็น XP · เลเวล 10 ใช้ยอดขายรวม ${MERCHANT_XP.at(-1).toLocaleString()} FIAT · ${M_PERKS.map((p) => `Lv${p.lv} ${p.text}`).join(' · ')}`,
      `${MS_KINDS.trade.icon} ${MS_KINDS.trade.name} (กระดานภารกิจ): ขนถ้วยรางวัล 1 ชนิดไม่เกิน ${TRADE_MAX} ชิ้นไปขายเมืองไกล ราคาล็อกตอนออกเดินทาง · ${Object.values(MS_KINDS.trade.plans).map((p) => `${p.name} ${p.days[0] === p.days[1] ? p.days[0] : p.days.join('–')} วัน ราคา ×${p.mult} เสี่ยง ${Math.round(p.fail * 100)}%`).join(' · ')} · พลาด = ของหายครึ่งหนึ่ง อีกครึ่งกลับมาไม่ได้ขาย`,
    ]} /> },
    { id: 'missions', h: 'กระดานภารกิจ สวนสมุนไพร และตั๋วผจญภัย', kw: 'ภารกิจ mission กระดาน สัตว์เลี้ยงออกหาของ คาราวาน สวน ปลูก ตั๋ว ticket แลกตั๋ว หีบ กาชา', body: () => <Ul items={[
      `กระดานภารกิจ (กิจกรรม) ส่งพร้อมกันได้ ${BOARD_SLOTS} ภารกิจ ใช้เวลาจริง 1–5 วัน · แผนระวัง = เร็วได้น้อยแน่นอน · สมดุล · เสี่ยง = นานได้เยอะแต่อาจพลาด (ได้ของกลับมาบางส่วนและอาจช้ากว่ากำหนด 1 วัน)`,
      `${MS_KINDS.forage.name}: ส่งสัตว์เลี้ยง เส้นทางแต่ละวันมีภูมิประเทศต่างกัน ส่งตัวที่ถนัดกลับเร็วขึ้น 1 วันและพลาดน้อยลง · ${MS_KINDS.caravan.name}: ส่งทหารเงาที่ไม่ได้ออกรบ ทางเสี่ยงเหมาะเงาสายต่อสู้ ทางอื่นเหมาะเงาสายหาของ`,
      `ระหว่างทางมีเหตุการณ์ให้ตัดสินใจวันละเรื่อง ข้อแรกปลอดภัย ข้อสองได้มากขึ้นแต่เสี่ยงขึ้น ไม่ตอบ = เลือกข้อแรก · ผลสุ่มล็อกตั้งแต่ส่ง รีเฟรชไม่เปลี่ยน และรู้ผลตอนกลับมาเท่านั้น`,
      `สวนสมุนไพร ${HF.HERB_PLOTS} แปลง: ซื้อเมล็ด/กิ่ง/เหง้า ${HF.HERBS.length} ชนิด (${Object.entries(HF.HERB_TIER).map(([r, T]) => `${HF.RARITY_TH[r]} ${T.buy}`).join(' · ')} FIAT) โตตามเวลาจริง 24–168 ชม. · ได้ ${HF.HERB_YIELD} ชิ้น ดูแลครบ ${HF.HERB_YIELD_CARED} · ขายสัปดาห์ละไม่เกิน ${HF.HERB_SELL_WEEK} FIAT หรือติดใช้ในไฟต์ ${HF.HERB_USE_DAY} ชิ้น/วัน (บัฟเล็ก อยู่ใต้เพดานรวม) · สวนไม่ให้ตั๋วแล้ว`,
      `ตั๋วผจญภัย: ได้จากกิจกรรม รวมกันไม่เกินสัปดาห์ละ ${TICKET_WEEK} ใบ · ร้านแลกตั๋ว: ${MS_EXCHANGE.map((x) => `${x.name} ${x.cost} ใบ`).join(' · ')} · GOLD แลกได้เดือนละครั้ง หีบสุ่มไม่มี GOLD`,
    ]} /> },
    { id: 'power', h: 'พลังทีม โอกาสชนะ และค่าสถานะต่อสู้', kw: 'พลัง โอกาสชนะ เพดาน stats ค่าสถานะ str vit int dex luk wis แก้ทาง บุคลิก ท่าที บุกหนัก ตั้งรับ ถนอมแรง วิจัย สัญญา กิลด์', body: ({ rpg }) => <>
      <P>พลังทีม = (เลเวลทีม + ตราชีวิต 10 ต่อระดับ + สมาชิก 6 ต่อคน) × (1 + โบนัส %) พลังจากเลเวลโตเร็วช่วงกลางแล้วชะลอหลังเลเวล 40 (เลเวล 20 ≈ {Math.round(basePower(20))}, 40 ≈ {Math.round(basePower(40))}, 60 ≈ {Math.round(basePower(60))})</P>
      <P>โบนัส % จากทุกระบบรวมกันได้เต็มถึง {SOFT_FULL}% ส่วนที่เกินได้ {SOFT_REST * 100}% เช่นรวม 160% ใช้จริง {SOFT_FULL + SOFT_REST * 100}% · พลังจากทหารเงา สัตว์เลี้ยง และสกิลพิเศษ (สาย “พลังทีม” ของเงา) ไม่ถูกเพดานนี้ แต่บวกแยกได้สูงสุด {SHADOW_CAP}% · แต้มโอกาสชนะ (โล่ ตีบวกเกราะ เงา อุปกรณ์ บอส ท่าที ฯลฯ) รวมกัน {PTS_FULL} แต้มแรกได้เต็ม ส่วนที่เกินได้ {PTS_REST * 100}% เช่นรวม 40 แต้ม ใช้จริง {PTS_FULL + PTS_REST * 20} แต้ม มอนสเตอร์แผนที่ลึกแกร่งขึ้นตามระดับแผนที่ ({Math.round(MON_TIER_K * 100)}% ต่อระดับ)</P>
      <P>โอกาสชนะ = 50% + (พลังเรา − พลังมอน) ÷ (2 × พลังมอน) + แต้มโอกาสชนะ ต่ำสุด 5% สูงสุด 97% แตะ “พลังทีม” ในฉากล่าเพื่อดูว่าพลังและโอกาสชนะมาจากไหน</P>
      <P>ค่าสถานะต่อสู้ 6 ค่า (พลังกาย อึด ปัญญา คล่องแคล่ว โชค จิตใจ) โตตามบทบาทของสมาชิกทุกเลเวล และได้แต้มลงเอง 1 แต้มทุก 2 เลเวล (แต้มละ +{PT_VALUE} ค่าละไม่เกิน {PT_MAX} แต้ม รีเซ็ตฟรีสัปดาห์ละครั้ง) ที่ ปาร์ตี้ → สมาชิก</P>
      <P>มอนสเตอร์ทุกตัวมีบุคลิก (ดูในสมุดภาพ) ทีมที่ค่าตรงจุดอ่อนได้เปรียบ: พลังกายชนะมอนเกราะบาง ปัญญาชนะมอนต้านเวทต่ำ อึดกันมอนตีแรง จิตใจกันมอนสายเวท คล่องแคล่วตามทันมอนเร็ว ได้หรือเสียรวมไม่เกิน ±{MATCH_CAP} แต้ม</P>
      <P>ตัวเลขบนกราฟใยแมงมุมของมอน = พลังของมันแบ่งไปตามบุคลิก (รวมกันประมาณเท่ากับพลัง) พลังมาจากระดับแผนที่และชนิดมอน (หัวหน้า ×1.5 บอส ×2.2) ตัวเรืองแสงเจอเฉพาะกลางคืนจึงแรงขึ้น {Math.round((NIGHT.monPow - 1) * 100)}% ตัวเลขบนกราฟก็เพิ่มตาม · ชี้เมาส์หรือแตะแต่ละแกนเพื่อดูว่าค่านั้นหมายถึงอะไรและค่าไหนของทีมแก้ทาง</P>
      <P>ท่าทีทีม (ผจญภัย → ล่า): {STANCES.map((x) => `${x.name} — ${x.text}`).join(' · ')} หัวหน้าและบอสแต่ละตัวแพ้ทางท่าทีหนึ่ง ใช้ถูก +{STANCE_RIGHT} แต้ม ใช้ท่าอื่นที่ไม่ใช่สมดุล {STANCE_WRONG} แต้ม</P>
      <P>สัญญากิลด์ (เควสต์ → รายสัปดาห์): ทุกสัปดาห์มีข้อเสนอ 3 สัญญา ล่ามอนบุคลิกที่กำหนด {CONTRACT_SIZES.map((c) => `${c.n} ตัว ได้ ${c.fiat} FIAT`).join(' / ')} พร้อมวัสดุหายากเล็กน้อย รับได้ทีละ 1 สัญญา ไม่หมดอายุ ไม่ให้ GOLD</P>
      <P>บันทึกวิจัย: บุคลิกการต่อสู้ของมอนในสมุดภาพจะเปิดเมื่อล่าครบ {RESEARCH_KILLS.normal} ตัว (หัวหน้าและบอส {RESEARCH_KILLS.boss} ตัว) พร้อมความสามารถและท่าทีที่ใช้รับมือ</P>
      {rpg?.powerInfo && <Me>พลังทีม {rpg.power.toLocaleString()} · โบนัส +{Math.round(rpg.powerInfo.pctRaw ?? rpg.powerInfo.pct)}% (ใช้จริง +{Math.round(rpg.powerInfo.pct)}%)</Me>}
    </> },
    { id: 'camp', h: 'ตั้งแคมป์และกิจวัตร', kw: 'camp แคมป์ พัก เสบียง ทำงาน ทักษะชีวิต ตีเหล็ก ทำไร่ ขุดเหมือง ทำอาหาร', body: ({ rpg }) => <>
      <P>เมื่อกางแคมป์ ปาร์ตี้หยุดล่าและพักฟื้น สมาชิกที่พักทำให้ได้พลังกาย +1 ทุก {REST_H} ชั่วโมง และ +1 ทุก {REST_SLEEP_H} ชั่วโมงในช่วงที่กด “เข้านอน” ในหน้านิสัย สูงสุดวันละ {REST_DAY_MAX} แต้ม (คิดตามสัดส่วนคนที่พัก) พลังที่ได้เข้าคลังรายชั่วโมง พลังกายรายวันที่เหลือตอนเที่ยงคืนเก็บเป็นเสบียง สูงสุด {CAMP_SUP_DAYS} เท่าของพลังรายวัน (เสบียงที่เก็บไว้ก่อนแล้วไม่ถูกตัด แค่ไม่เพิ่มเกินเพดาน)</P>
      <P>เก็บแคมป์เมื่อพร้อมลุย ทีมใช้พลังกายรายวันก่อน ตามด้วยเสบียงและคลังรายชั่วโมง เหมาะกับการเก็บแรงไว้ฟาร์มแมพที่ต้องการหรือช่วงเวลาที่อยากล่าหนัก ๆ</P>
      <P>มอบหมายกิจวัตรให้สมาชิกได้โดยไม่ใช้พลังกาย แต่ละคนทำ 1 ครั้งทุก 1.5 ชั่วโมง วันละไม่เกิน {WORK_DAY} ครั้ง ได้ของเล็กน้อยและ EXP ทักษะ {LS_XP} (ทำนิสัยจริงวันนั้น ×2) คนที่ทำงานไม่นับเป็นคนพัก · เลเวล 1→{LS_MAX} ใช้ EXP รวม {n(LS_TOTAL)} ราว 6–9 เดือนต่อทักษะ</P>
      <Tbl head={['กิจวัตร', 'ได้ของ', 'ผลที่เลเวล ' + LS_MAX, 'EXP ×2 เมื่อ']} rows={ROUTINES.map((r) => [r.name, r.out.map(([k, p]) => `${k === 'meal' ? 'อาหาร' : k === 'eqshard' ? 'เศษอุปกรณ์' : MATS_[k]?.name || k} ${Math.round(p * 100)}%`).join(', ') || '—', r.perk(perkAt(r, LS_MAX)), r.habitName])} />
      <P>ฉากแคมป์มีเฉพาะคนที่พัก ส่วนคนทำงานอยู่ในฉากสถานที่ทำงาน 8 แห่ง (โรงตีเหล็ก ไร่นา สวน ปากเหมือง ครัว ลานฝึก ศาลา ห้องสมุด) ที่เรียงอยู่ในแท็บ ผจญภัย → แคมป์ แตะฉากเพื่อดูใกล้ ๆ ฉากเปลี่ยนตามช่วงเวลาจริง คนที่ทำครบ {WORK_DAY} ครั้งของวันจะกลับมาพักที่แคมป์และช่วยพักฟื้นทีม แล้วกลับไปทำงานเดิมหลังเที่ยงคืน</P>
      {rpg?.camp && <Me>{rpg.camp.on ? 'ตั้งแคมป์อยู่' : 'ไม่ได้ตั้งแคมป์'} · พักฟื้นวันนี้ +{rpg.camp.restGot}/{rpg.camp.restMax} · เสบียง {rpg.camp.sup || 0} · อาหาร {rpg.camp.meals} จาน</Me>}
    </> },
    { id: 'receivables', h: 'เงินที่คนอื่นจะคืน', kw: 'รอรับคืน ยกให้ ลูกหนี้', body: () => <Ul items={['เมื่อมีคนคืนเงิน คุณสามารถเลือกรายการและบันทึกยอดที่ได้รับคืนทั้งหมดหรือบางส่วนได้', 'คืนไม่ครบและไม่ต้องคืนแล้ว: ติ๊ก "ยกส่วนที่เหลือให้" ยอดส่วนที่ยกให้จะถูกบันทึกเป็นรายจ่ายของคุณ โดยประวัติรายการเดิมยังอยู่', 'เงินที่จะได้คืนไม่นับเป็นเงินกันหนี้']} /> },
  ] },
  { id: 'settings', title: 'ตั้งค่าและสูตร', icon: 'Settings', sections: [
    { id: 'options', h: 'ตัวเลือกเกม', kw: 'บับเบิล แบตเตอรี่', body: () => <Ul items={['สลับกล่องคำพูดเมื่ออยากอ่านบทสนทนาหรือดูฉากเมืองแบบโล่ง ๆ', 'โหมดประหยัดแบตเตอรี่ลดความเร็วของภาพเคลื่อนไหวในเมืองและพื้นหลัง']} /> },
    { id: 'cheats', h: 'สูตร', kw: 'cheat โกง', body: () => <Ul items={['โหมดทดลองดู (มีผลเฉพาะเครื่องนี้ ไม่เปลี่ยนเซฟ): ความเร็วล่า ×2/×4 · ลองดูฉากเมือง L1–L5 · เลือกช่วงเวลาและอากาศ', 'โหมดใช้สูตรจริง (ซิงก์ทุกเครื่อง): พลังกาย ×2 · ดรอป ×2 (ยกเว้นเศษทอง) · FIAT ในเกม ×2 · มีป้าย "ใช้สูตรอยู่"', 'GOLD เศษทอง และรางวัลชีวิตจริงไม่ถูกคูณเลย เมื่อปิดสูตร ระบบจะกลับสู่ค่าปกติทันที']} /> },
  ] },
  { id: 'words', title: 'อภิธานศัพท์', icon: 'hb_vocab', sections: [
    { id: 'glossary', h: 'คำในเกม', kw: 'คำศัพท์ ความหมาย', body: () => <Tbl head={['คำ', 'ความหมาย']} rows={[
      ['กันชำระหนี้', 'กระเป๋าที่แยกเงินไว้สำหรับชำระหนี้ ไม่ควรนำไปใช้จ่ายส่วนอื่น'], ['ของประจำตัว (trophy)', 'ของเฉพาะตัวของมอนสเตอร์ ใช้ขาย ส่งเควส หรือพัฒนา NPC ได้'],
      ['ความชำนาญ', 'โบนัสความสามารถเมื่อล่ามอนสเตอร์ตัวเดิมจนชำนาญ'], ['ความรุ่งเรือง', 'ความสุขส่วนที่เกิน 100'], ['ตัวเรืองแสง', 'มอนสเตอร์เรืองแสงหายากในเวลากลางคืน มีโอกาสได้รับของดรอปมากขึ้น'],
      ['คริสตัลเวท', 'วัสดุสำหรับตีบวกอุปกรณ์ คนละชนิดกับผลึกใส'], ['เศษทองคำ', `${SHARDS_PER_GOLD} เศษแลกได้ 1 GOLD`], ['Phase', 'ขั้นความมั่นคงการเงิน 1–4 ตามเงินสำรอง'],
      ['สูตร', 'ตัวเลือกทดลองหรือปรับตัวคูณใน ตั้งค่า → เกม'], ['หัวหน้า (elite)', 'มอนสเตอร์ที่แข็งกว่า ดรอปดีกว่า']].sort((a, b) => a[0].localeCompare(b[0], 'th'))} /> },
  ] },
]

export { useGuide, GuideBtn } from './guideStore'

/** the book window (mounted once in the app; opens when ui.guide is set) */
const PLAY_ALL = { ...PLAY_TH, angler: 'ปลายักษ์', sky: 'ฝูงเงาบุกฟ้า', pinball: 'พินบอลผลึกเวท' }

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
    return GUIDE.flatMap((c) => c.sections.filter((s) => `${c.title} ${s.h} ${s.kw}`.toLowerCase().includes(t)).map((s) => ({ c, s })))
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
          <PxIcon name="BookOpen" size={22} /><h3 className="font-bold text-lg flex-1">ตำราเกม LifeQuest</h3>
          <button onClick={close} className="p-2 rounded-full hover:bg-slate-100" aria-label="ปิด" data-testid="guide-close"><X size={20} /></button>
        </div>
        <div className="px-4 py-2 border-b border-slate-100">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5"><Search size={15} className="text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา เช่น พลังกาย, ความสุข, GOLD" className="flex-1 outline-none text-sm bg-transparent" data-testid="guide-search" /></label>
        </div>
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* contents: a row of tabs on phones, a sidebar on wide screens */}
          <nav className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r border-slate-100 flex md:flex-col overflow-x-auto md:overflow-y-auto no-scrollbar p-1.5 gap-1" data-testid="guide-toc">
            {GUIDE.map((c) => <button key={c.id} onClick={() => { setCh(c.id); setQ(''); body.current?.scrollTo(0, 0) }} className={`shrink-0 text-left text-sm px-2.5 py-1.5 rounded-lg whitespace-nowrap ${c.id === ch && !hits ? 'bg-slate-900 text-white' : 'hover:bg-slate-100 text-slate-700'}`} data-testid={`guide-ch-${c.id}`}><Emo k={c.icon} size={16} className="-mt-0.5 mr-1" />{c.title}</button>)}
          </nav>
          <div ref={body} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5" data-testid="guide-body">
            {hits ? (
              <div className="space-y-1.5" data-testid="guide-hits">
                <div className="text-xs text-slate-500">พบ {hits.length} หัวข้อ</div>
                {hits.map(({ c, s }) => <button key={`${c.id}.${s.id}`} onClick={() => go(c.id, s.id)} className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm"><span className="text-slate-500"><Emo k={c.icon} size={14} className="-mt-0.5 mr-1" />{c.title} › </span><b>{s.h}</b></button>)}
              </div>
            ) : <>
              <h2 className="text-xl font-bold flex items-center gap-2"><Emo k={C.icon} size={24} />{C.title}</h2>
              {C.sections.map((s) => (
                <section key={s.id} id={`guide-${C.id}-${s.id}`} className="space-y-2 scroll-mt-2" data-testid={`guide-sec-${C.id}-${s.id}`}>
                  <h3 className="font-semibold text-base border-l-4 border-emerald-400 pl-2">{s.h}</h3>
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
