# Activities V3.1 — decision log

Every number or rule that differs from the spec, or that the spec left open, is recorded here with the reason. Nothing is tuned silently.

| # | Date | Area | Decision | Why / who |
|---|---|---|---|---|
| 1 | 14 Dec 2026 | release | All 10 games ship together in one Merge Deploy; per-game flags exist for development and rollback | Owner |
| 2 | 14 Dec 2026 | economy | Follow the spec guardrails: merchant premium 100 FIAT/week shared, trail max 6 tickets, siege medals by HP share (gold ≥80%, silver ≥50%) | Owner chose ก |
| 3 | 14 Dec 2026 | layout | No forced rotation; every board works in portrait and landscape and keeps its state when the device turns. The old 960×540 rotating GameBoard is not used by V3 boards | Owner; spec §18.2 |
| 4 | 14 Dec 2026 | order | Phase order from spec §16 (fish, garden, craft first) | Owner left it to Claude |
| 5 | 14 Dec 2026 | baseline | V2 rules are implemented directly from the appendix together with V3 (the repo has only V1 engines) | Audit finding |
| 6 | 14 Dec 2026 | fish | The hook window runs on the wall clock from the bite (saved once), so a reload cannot restart it. The reel clock counts active time only and pauses when the tab is hidden | Spec §18.2 asks for no free retries. A wall-clock bite is the simplest proof against reload retries |
| 7 | 14 Dec 2026 | fish | The bait set follows V3: standard / stable (band +2 per edge, hook ×0.9) / trophy (band −2 per edge, weight ×1.10). V2's "sport" bait is replaced | V3 §12 overrides V2 §10.1 |
| 8 | 14 Dec 2026 | garden | Seed-knowledge growth speed (−10%/−20%) applies to nursery plots only | Faster production would add harvests per week. Spec §3.4 sends any excess to local stock; skipping the speed-up on production plots is the same outcome with less state |
| 9 | 14 Dec 2026 | garden | The companion effect is decided by the neighbours' herb kinds (static), not their daily state, so the order of processing cannot matter | Spec asks for order-independent companion snapshots |
| 10 | 14 Dec 2026 | craft | Armor checkpoints are shape → repair → polish (was two repairs) | The exhaustive solver showed two repairs clash with the budget client (limit 1 repair) and the repair gate (D < 6); gold was unreachable |
| 11 | 14 Dec 2026 | craft | A rush client adds one day and must be submitted by day (days − 2) of the extended order | On 4-day orders the V2 rush deadline was impossible; this keeps rush faster than normal while always reachable |
| 12 | 14 Dec 2026 | craft | The anvil starts at max durability − 2; hammer rank 3/4/5 add +1 progress / +1 quality on ideal shapes / one free repair-day; precision fine gives +1/+2 quality | Spec gives track names only; values solver-checked (bronze on every sequence, gold ≥60%) |
| 13 | 14 Dec 2026 | craft | Training sword and hammer perks (+1 progress) apply only on an ideal-heat shape; sword gold quality 6, helmet durability 6 | Solver tuning: helmet/perfection and sword/perfection reached gold on only 56% of material-grade sequences |
| 14 | 14 Dec 2026 | app | App-wide number/N/T shortcuts are ignored while an activity board is open | Digit keys are board commands (craft 1–6) and used to switch the app tab underneath |
| 15 | 14 Dec 2026 | siege | Builds: at most 2 per day in total (before wave 1 and between waves), supply 2→4 by rank. Traps are used up by the next subwave. Emergencies are applied in order: reposition first, then the rest | Spec §2.1 caps builds at 2 a day; supply ranks then pay for towers (cost 2) rather than more builds |
| 16 | 14 Dec 2026 | siege | Each day is two confirms: the plan resolves subwave 1, and the emergency choice resolves subwave 2. A missed day plays the default formation with no builds or emergency | One save per decision, so a reload cannot replay a wave |
| 17 | 14 Dec 2026 | siege | Campaign modifiers: Twin Generals puts siege n=1 on the template siege lane plus one more lane. Dragon replaces the centre lane on day 3 with siege n=2. Beast's +1 applies to swift lanes with no front unit | The spec table leaves these placements open |
| 18 | 14 Dec 2026 | siege | Solver result (beam search, starter gear, no shadow): every campaign × difficulty × rotation can reach gold. An idle player (default formation, nothing built) gets bronze on Normal (HP 0–8/20) and loses on Hard/Expert | Skill decides the medal. Difficulty pays the same, as the spec says |
| 19 | 14 Dec 2026 | boss | Daily base = 3.2 × clamp(power ratio, .6, 1.6) (V2 used 5) | The spec lets base/raw coefficients be tuned. With 5, a mid-power strategic player cleared in 11 days. With 3.2: starter gear 17 days, full gear 10, low power still clears with skill in 9 of 12 profiles, high power with full gear takes ≥7 days (cap 16) |
| 20 | 14 Dec 2026 | boss | Gear and boss mastery are snapshotted with each raid, so a later upgrade changes later raids only. Ring bonus applies to a damaging action that eats a flag. Crystal multiplies the break gain, stored to 0.1 | Replay must give the same month |
| 21 | 14 Dec 2026 | boss | Thunder Dragon P3: on charge days Defend does not lower fatigue. Mirror Demon compares with the damaging actions of the last raid day. A missed day clears that memory | Spec wording is short; this is the narrowest reading |
| 22 | 14 Dec 2026 | boss | A month already started on the old rules finishes on them; V3 starts from the next month | Keeps old saves valid |
| 23 | 14 Dec 2026 | tourney | Extra moves: brace reduces 6 (guard 4 + 2) and gives no guard ST. Riposte costs 1 ST (spec says 2) and deals 3 when the opponent attacks | As written, both moves were strictly worse than guard and counter |
| 24 | 14 Dec 2026 | tourney | Master/Grandmaster odds are the true odds before the seeded draw (read chance × history answer + the rest × habits). They never reveal whether the history read fired | An earlier version showed 100% after a read, which leaked the move |
| 25 | 14 Dec 2026 | tourney | Under pressure (player attacked last turn) the ice mage stops channelling and favours its heavy blow | Its literal "focus until ultimate" priority lost every match to quick-spam (0 of 127 for the NPC) |
| 26 | 14 Dec 2026 | tourney | Simulator: novice (random) clears Challenger 13%. A tell-based player clears it 57%, Master 6%, Grandmaster 10%. An expert (one-ply expected value) clears Master/Grandmaster ~91–93%. Every NPC loses to strong play and beats a tell-based player sometimes | Spec targets: novice 5–25%, skilled 35–70% (Challenger) |
| 27 | 14 Dec 2026 | tourney | Player passive slots (mastery 10/20) are deferred to the content backlog. The 4 styles and 5 extra moves ship now | Spec: ship the tested starting set first; no move that differs by name only |
| 28 | 14 Dec 2026 | trail | Content is solver-gated at load: each map × objective pair builds variants from its seed in order and keeps the first 6 that a logical BFS (no upgrades, no pet, ≤10 AP in 5 days) can win. All 72 pairs have ≥3. The week picks among passing variants only | Spec: never release a pair the solver fails; never reroll on player input |
| 29 | 14 Dec 2026 | trail | Objective details the spec left open: cipher clues never use "X is in slot i"; any single clue leaves ≥2 answers. Mystery has exactly one lying witness and the culprit is unique only with all 3 statements. Temple has 2 order clues, one carved on a seal, with roles within 3 steps of camp. Relic: consult hands over one piece. Tracking: only traces already pointed to can be inspected | Keeps each family a deduction, not a lucky guess |
| 30 | 14 Dec 2026 | trail | Pet assist reveals the next unknown clue (no V2 affinity table). Days pass by the Bangkok clock; unused AP is lost | Simpler and still no RNG after commit |
| 31 | 14 Dec 2026 | board | V3 missions share the 3 paid slots with old missions still out. Old ones finish on the old rules, and agents are busy across both. Slots 4–5 are training only (progress, no items/tickets, no trade) | Spec: three paid slots cap |
| 32 | 14 Dec 2026 | board | Objective meter rules per type. Scout counts answers the player gave. Gather counts kits or a fast "find". Search counts NPC/lost-goods answers that are not fast. Escort counts safe/kit. Rescue counts fast/kit. Investigate counts NPC/lost/route answers that are not fast. Delivery protects cargo from monster/lost and hurries on weather/NPC. Every contract with events gets at least one event its goal can be met on without a kit | Spec states goals in words only; the guarantee keeps every contract winnable |
| 33 | 14 Dec 2026 | board | Kits match hazards: weather→ration, route→repair, monster→guard, lost goods→map, resource find→rope, NPC→medicine | Spec names guard→monster and repair→route; the rest map one-to-one |
| 34 | 14 Dec 2026 | board | Simulator: a player who plays for the goal succeeds ~94–97%. An idle scout always misses its goal. Fit helps, and risk is never strictly dominant on materials per day. Tickets stay under the shared 30/week cap | Safe answers lower risk by design (−5% each) |
| 35 | 14 Dec 2026 | cp | The 36 new stages were authored, then tuned by the solver: foe HP or hazard hits were lowered until the stage could be solved, and gold was set to the proven best. All 60 have a Classic gold witness that replays. The 24 original stages kept their spec numbers and pass as written once healing caps at 10 (V2 §5.2), not at the starting HP | Spec: no stage ships without a solver-proven gold path |
| 36 | 14 Dec 2026 | cp | New objective rules. Multi: two enemies, attacks pick a target, flame hits all, the enemies' hits add up and a block soaks them in turn. Curse: −1 energy per stack (min 1), with stacks set per turn. Ordered: the lethal turn must play mark → break → attack in that order. Evolving: crossing the HP threshold once gives armour and switches to the harder hit pattern | Spec lists the types only |
| 37 | 14 Dec 2026 | cp | Rewards stay as live today: a better medal pays the ticket difference (3/2/1), shared by Classic and Adventure. Master and Practice only record. The weekly puzzle pays its own ticket difference once a week. The 3 attempts a day are shared with the old puzzle | Spec: no double payout across modes; no new FIAT |
| 38 | 14 Dec 2026 | cp | Chapters 9–12 open after chapter 8 stage 3, and each needs the one before. Hints give the first card of the proven plan, but only while the player is still on it | Simple and never reveals more than one card |
| 39 | 14 Dec 2026 | merchant | The old Lv10 shop sale (+15%) now draws on the same 100 FIAT/week premium budget as negotiation and the V3 shop. Its normal-route part is never cut | Owner decision 2 (ก): the cap is shared by negotiation and the Lv10 shop |
| 40 | 14 Dec 2026 | merchant | Market scenarios change demand per tag. Default: seeded high 1.10 / normal 1.00 / low 0.90. Oversupply puts the low tag at 0.85. Expedition season makes normal trophies high. Collector event makes elite and boss high and normal low. Festival adds +10% shop fill. Quiet market lowers premium fill by 10% | Spec names the six scenarios only |
| 41 | 14 Dec 2026 | merchant | An accepted deal waits for the player to confirm the capped payout, or cancel (goods return). A deal never crosses the Bangkok day; the next action returns the goods. Relationship rank counts successful sales per buyer, thresholds 30/70/100% of 10 (8 or 6 with the track) | Spec §11.4: confirm before transfer; rollover refunds escrow |
| 42 | 14 Dec 2026 | merchant | Simulator: over 1,000 weeks at Lv0/5/10 with optimal, quick and random strategies, the weekly premium never goes above 100 | Hard ceiling §11.4 |
| 43 | 15 Dec 2026 | tourney | Six player passives ship: second wind, iron skin, focus flow, steady feet, keen edge, payback. Slot 1 opens at tourney mastery Lv10 and slot 2 at Lv20. Passives are chosen at signup and locked for the week. Simulated with iron skin + second wind: tell-based play clears Challenger 57% → 73% and Master 6% → 17% | Owner 15 Dec 2026: "ทำให้ครบก่อน". Passives help without trivialising the higher brackets |
| 44 | 15 Dec 2026 | merchant | Multi-item negotiation: up to 3 kinds of the buyer's tag in one deal, total within the buyer's cap. It is priced on the summed normal value, with the same 1.15× and weekly premium caps. On failure every line returns | Same owner request; was the last V3.1 item deferred |
| 45 | 15 Dec 2026 | all | Hotfix. A run started on the old rules (siege, trail, craft, tourney, monthly boss, old card puzzle fight) now opens the old board until it is claimed. Old guild missions get a "เปิดภารกิจแบบเดิม" button on the new board. The new board takes over once the old run is done | Owner 15 Dec 2026: after deploy every game said a run was pending, with no way to continue it |

## 46. Old-rule runs are retired, V3 only (15 Dec 2026)
Owner: "why make me play the old one — force the new one". Any open old run (siege, trail, craft, tourney, boss, card duel) is closed once by `rpg.retireLegacy()` when the activity hub opens. Nothing already paid is taken back. The week's `campLast` slot is freed so V3 starts at once. The old boss's paid milestones carry into this month's V3 raid (`farm.legacyBoss`) so they are never paid twice. A card-duel try spent on the closed fight is refunded. Old guild missions keep travelling and are claimed with "รับผล" on the V3 board; the old boards and the "เปิดภารกิจแบบเดิม" button are gone. A one-time hub notice explains the change. Test: `tests/act-legacy-routing-ui.py` with the owner's real run state.

## 47. Implementation V2 (owner's spec "ข้อกำหนดการพัฒนา 01–16 ฉบับตัดสินใจแล้ว V2", 15 Dec 2026)
Owner decisions on the spec: V3 runs already started finish on their rules and V2 numbers apply to new runs (`rv: 2`); the two-device revision system is not built (existing sync stays); play metrics stay on the device; our sprite sizes stay; everything ships in one Merge Deploy. Card milestones follow the owner's own rule (PR #92) instead of the spec's 200-win guarantee.
- **Foundation:** `activities/view.js` `getActivityView` is the one status reader for the hub tiles, the "ทำต่อ" list and Today's "ทำได้ทันที" (phases event/claim/play/wait/done/ready/loading). Ticket receipts (`missions.js` `claimTickets`/`settleTickets`): one-time rewards over the 30/week cap stay pending and pay first in a later week; a receipt key never pays twice. This fixes card-puzzle medals losing capped tickets.
- **01 Siege:** tower costs 1 supply on rv 2 runs; 4 picture flags per campaign (flawless, no-wall, thrift ≤3 supplies, expert), hand-played runs only; day brief (last night's loss, weakest lane) and the gold HP line. Hard, towers only: passes rise (checked in `check-v2-games`).
- **02 Boss:** standard (floor 0.90, default) or challenge (0.60) chosen at the month's start and locked; old runs keep 0.60. "ลองจัดคิว" helper (heal at poison ≥2/fatigue ≥3, interrupt on charge/recover, cleave on summon, then mark/fire/volley/strike/smash), raids left counting today, a challenge badge, practice after the kill. Proof: a weak party on standard clears every 2026 month within 30 days.
- **03 Trail:** up to 2 unused steps carry to the next day only, spent first; "ไปที่นี่" BFS walk that stops at new information; a fail pays 1 ticket only after an action.
- **04 Card puzzle:** the hub counts real V3 Classic ids out of 60; a try is reserved on open and spent on the first confirmed turn (on the start day); leaving before that is free; giving up pays no EXP/tokens; hint 1 states what is missing, later hints search from the live state (≤50,000 states) and show the next card only.
- **05 Tourney:** worst-turn review with what other moves would have done; a flag per bracket on the first gold; best final HP kept. Pay was already 45/9 with caps 160/27, so win 4 gives 25/0.
- **06 Workshop:** no auto-submit; "จบวันนี้"; the reasons gold is lost are shown live; the fail reward needs real work.
- **07 Board:** goal and odds lines ("ยังไม่ผ่านเป้า" instead of a success %), two-line result causes, the goal-serving guarantee fixes the last event on rv 2.
- **08 Garden:** nursery plots pay nothing (no herbs, EXP, tokens or book entry); a gold stamp at 90+ the first time; replant from the result; suggestion ties pest → water → light → food; "พอดีแล้ว".
- **09 Fishing:** "เหวี่ยงเบ็ด • เหลือ 5 → 4", "ยังไม่มีบันทึกน้ำหนัก", a pinned target fish, a frame per fully collected water.
- **10 Merchant:** integer price rates (115/100, never 114); profession level and activity mastery shown apart.
- **11 Crystal Duel:** from weeks started after V2, 3–4 league matches pay 20 COIN with the rank paused, 5+ the full table; one result per match id; a stakes line. Deck builder rebuilt in PR #92.
- **12–14:** hunt goal advice (expected values, keep the pin unless ≥5% better), loops no longer gated on money records, the third daily quest also completes with "ทบทวนวันนี้" + one habit, building changes settle town backpay first, four looks-only decorations, clearer gear bag counts, a slim header on the phone activities tab, "ศึกและการสำรวจ" filter, the travel journal (one stamp a day from real play, a sticker at 3 days).
- **Tests:** `check-v2-tickets`, `check-v2-view`, `check-v2-games` (spec cases S01, S02, B01, B02, T01, P01, A01, W01, M01, G01, E01, D01 and more), all in CI.
- **Not built (reasons):** two-device revision (owner decision 3). The rest landed in #48.

## 48 · V2 remaining items (Dec 2026)
- **Fishing practice:** when today's casts are used up, "🎯 ฝึกฟรี" casts in memory only (same encounter, hook and reel rules, `day: 'practice'`): no cast used, nothing saved, no fish, EXP, book entry or tickets.
- **Crystal Duel lessons:** three chapters (t1 ของติดตัว with the pets deck vs rush, t2 เวทและตอบโต้ with arcana vs fort, t3 สนาม with field vs rush). Preset decks are lent for the match (no ownership, nothing joins the collection); the easy level; no COIN, drops, records, stats or league; finishing marks `duel.tutDone[id]` ('win' or 'done'). Chapter-specific coach lines on the board. Lessons show before the starter deck too.
- **Ch.14 menu:** ≥1200px a 184px rail with the 8 categories, 768–1199px a 64px icon rail; inside the game the app menu folds to a 64px icon column (an arrow opens it). Phone: a 5-slot bottom bar (วันนี้ ผจญภัย กิจกรรม ปาร์ตี้ เพิ่มเติม) replaces the app bar in the game; เพิ่มเติม opens bag/town/quests/collection and the five main app pages (two taps). Category and sub-tab changes go into browser history; back walks through them; each category keeps its scroll. Routes still go through `gameRoutes.js`.
- **Building history:** build, upgrade and demolish collect earned town days first, so backpay always uses the level each day had; `town.log` keeps one line per change (day, plot, building, level; last 60), shown under อาคาร.
- **Tests:** `check-v2-rest` (24) in CI; browser runs of all three lessons at 390/1280 (no COIN, no cards, no records, chapter marked).

## 49 · Less text: icon chips and folded help (16 Dec 2026)
- Owner: "ทำแค่เปลี่ยนข้อความในเกมให้เป็นไอคอนมากขึ้น". Display only: no rule, number, reward or data change.
- `src/components/IconChips.jsx`: `Chip`/`Chips` (icon + value, tone gain/cost/warn/info, full words in the tooltip), `Info` (ⓘ inline), `Help` (folded help row), `lineChips` (old reward lines → chips, caps and held tickets → ⚠ chip), `practiceChip`, `effectPart`.
- Result sheets: rewards and mastery (⭐ EXP, 🏅 ตรา, ⚠ cap, ⬆ Lv) as chips; the full lines stay behind ⓘ. Tourney review lines moved to "why".
- Activity tiles: what you get / what it uses / how often, as chips (limits read `POND_CASTS`, `CP_TRIES`).
- Town: collect box, daily income formula, story, merchant requests, sale/birthday/festival banners, decor, crowding, caravan day, buildings (effect part shown, lore behind ⓘ), weekly policy effects, town projects (price and level as chips).
- Long static help lines in hunt, bag, gear, party, quests, collection and town are folded behind "ⓘ วิธีใช้" (28 lines). Siege difficulty, fishing EXP cap, garden lock, enhancing rule and service caps as chips.
- New pixel mappings for ⚠ 📅 🗓 🔁 ↩ 🏁 😊 👥 🕒. 📦 in reward lines shows a material icon (the atlas 📦 is a card pack).
- Tests: `check-v2-icons` (38) in CI.

## 50 · Juice round 1: feedback, sound, two pilot games (18 Dec 2026)
- Owner: "อยากให้มีอนิเมชัน ซาวด์เอฟเฟกต์ แอคชันตอนกด … ให้รู้สึกสนุกทุกครั้ง". No engine change: React + the existing canvas scenes. Presentation only; no result, timing window or reward changes.
- `src/lib/sfx.js`: 30 synthesised sounds (taps, whoosh, slash, hit, crit, hurt, kill, magic, coin, pickup, win/fail jingles, cast, splash, plop, bite, hook, perfect, reel, strain, snap, catch). Volume `ui.sfxVol`; the same sound at most once per 35 ms. Sound stays off by default: a 🔊 chip in the game header and a sound box in every board's ⚙ panel switch it on.
- `src/lib/juice.js` + `JuiceLayer`: shake, flash, floating text, pixel bursts, flying icons. All follow the board motion setting (speed 0 = off, reduced = short fades only).
- Every button in the game and the boards squashes when pressed and plays a soft tap.
- Result sheets (all 11 boards): win/fail jingle, confetti from the header on a win, rewards pop in one by one.
- Pilot 1, hunt scene: hit-stop on impact, camera shake (stronger on crits), white flash on crits, smoke puff + thud on the finishing blow, attack whoosh / skill chime, pickup sounds when drops reach the hero. Replays shake lightly and stay silent.
- Pilot 2, fishing: the bobber flies in an arc and splashes; bite alarm with shake and "!"; hook / perfect flash and words; reel clicks, strain sound and shake near the red; the fish thrashes; a catch splashes and the fish flies to the hero before the result sheet (0.85 s), a snapped line shakes.
- Check `tests/check-juice.mjs` (every sound used exists; juice stays presentation-only) in CI.

## 51 · Juice round 2: siege, monthly boss, tourney (18 Dec 2026)
- Owner: "ดำเนินการส่วนถัดไปต่อได้เลย". Presentation only; the engines and timings are unchanged.
- New sounds: clash, block, march, build, place, rumble, roar, shield, heal (39 in all).
- Siege: drums as waves march, steel and sparks on every lane at the clash, a red flash, "−N" and a shake on the town when damage leaks (bigger leak, bigger shake), "กัน!" and a shield clang when every lane holds; place / build / emergency sounds; an error buzz on an invalid build.
- Monthly boss: each queued action has its own sound (slash, spell, arrow, shield, heal) and sparks on the boss; combos chime; the total lands with a shake and flash, a Break rumbles with a bigger burst; the boss roars (or heals) at the end. Queue add/remove sounds.
- Tourney: a whoosh or guard as you commit; both hits land with sparks on the opponent, a red flash when you are hit, a shake scaled to the bigger hit, a clang on a guard; a knockout thud or rumble.
- `check-juice` now covers 131 sound uses.

## 52 · Juice round 3: table boards and Crystal Duel (18 Dec 2026)
- Owner: "ทำต่อให้ครบทุกอย่างได้เลยครับ และค่อย Merge Deploy ทีเดียว". Presentation only; rules, odds and rewards are unchanged.
- One table-FX helper `actFx(kind)` in `juice.js` (sound + small burst + optional word/shake), so every board speaks the same language.
- Garden: plant, water, care and harvest each have a sound and sparkle; the harvest count rises before the result sheet (0.45 s); a failed plant buzzes.
- Craft: heat / strike / quench / polish / rest sounds, strikes shake the table, a perfect strike flashes "เพอร์เฟกต์!"; claiming the piece chimes.
- Trail: footsteps, digging, a chime when a clue is found and a seal sound when a seal is gained; an invalid action buzzes.
- Card puzzle: a start chime, a resolve sound and a shake scaled to the queue; a fizzle buzzes.
- Merchant: offer, counter and deal sounds; settling shows "+FIAT" with a coin shower, or a walk-away sound.
- Guild board: send, answer and help sounds.
- Crystal Duel: every played event has its own sound (deploy, attach, field, tactic, attack whoosh, combat clash with a shake scaled to the damage, heal, death thud with a shake, reaction clang, leader fanfare, quest done); winning a round's score showers sparks.

## 53 · Juice round 4: background music (18 Dec 2026)
- `src/lib/music.js`: small chiptune loops synthesised with Web Audio (no audio files). Themes: field (game screen), town (market tab), battle (siege, boss, tourney, Crystal Duel), chill (fishing, garden), work (craft, trail, card puzzle, merchant, guild board).
- Off by default (`ui.music`); its own switch 🎵 in the game header and in the board ⚙ panel, with a volume slider (`ui.musicVol`, default 0.6). Nothing is created or played while it is off.
- Screens push their theme while shown and pop it when closed, so leaving a board returns to the game-screen theme.
- Hurt / faint poses for heroes and monsters need PixelLab art; noted in the backlog, not drawn in code.

## 54 · Juice round 5: light, living sprites, choreography (18 Dec 2026)
- Owner: "ยังให้อารมณ์ภาพตัดแปะ… ทำให้สนุกมากขึ้น… ถ้าต้องใช้ PixelLab ก็ทำรอไว้". Presentation only: no rule, number, timing window or reward changes. Everything follows the board motion setting (off / reduced = no motion).
- `src/lib/fx.js`: one glow canvas above the app — glowing sparks with streaks, bloom, shock rings, slash arcs, smoke, bouncing pixel debris, light rays, projectiles with trails (orb / bolt / arrow), heal lights, and a pixel dissolve that breaks a sprite into its own colours. `juice.burst` now draws here.
- `src/lib/anim.js`: character choreography on DOM sprites (individual translate/scale/rotate, never fighting the mirror transform): lunge with anticipation and dust, hurt knockback with red flash, faint (topple + pixel dissolve), hop, cast glow, spawn, wind-up, and `strike` (hero dashes and slashes, mage throws a bolt, ranger shoots, healer sends light).
- Living sprites: every Actor stands on a soft ground shadow, still sprites (NPCs, pets) breathe; bigger characters on big screens (boss, party, smith, farmer, trail hero).
- Scene life (`SceneLife.jsx`) per board: dust in sun shafts, pollen, leaves, petals, butterflies, fireflies, embers, wind streaks; the backdrop drifts slowly; a vignette; the board opens with an iris.
- Banners ("คลื่น 1.1", "แมตช์ 1/4", "BREAK!", "เฟส 2!", "ชนะ!"), HP bars with a white lag bar, result sheets with turning light rays on a win, floating numbers arc out.
- Boards: siege (units strike the wave, foes flinch, leaks fly at the town, rubble and smoke), monthly boss (each action is a real attack or a shield/heal, BREAK shatter, phase banners, the boss lunges back, a defeated boss dissolves), tourney (both fighters lunge, clash sparks, guards ring, the loser topples and dissolves, the winner jumps), card puzzle (card-by-card play-out, foes strike back, defeated foes dissolve; result 1–2 s later), craft (smith swings, spark showers, forge flare, quench steam, polish glint), garden (water rain, soil, harvest burst), merchant (nods, leans, the buyer jumps on a deal, coin rain), trail (dust, dig earth, light from a find, seal shockwave), Crystal Duel (impacts on combat, crystal shatter on death, deploy ring, heal light, leader rays).
- Hunt scene (canvas): hero dash afterimages and dust, glowing projectile trails, bloom + shock ring + glowing sparks on hit, knockback, and the beaten monster breaks into its own pixels.
- PixelLab-ready: pose sheets drop in by name with no code change — `<member>_hurt` / `_faint` and `mon_<id>_hurt` / `_faint` (DOM boards via `poseSwap`, hunt scene via `frame`). `frame()` never requests a sheet that does not exist.
- `tests/check-juice.mjs` grows to 243 checks.

## 55 · Game UI theme ก: dark fantasy skin and the วันนี้ hub (18–21 Dec 2026)
- Owner: menus still felt like a work app ("ข้อความเยอะ ไม่ให้อารมณ์เกม"); saw two mockups (canvas "LifeQuest หน้าวันนี้ ธีม ก vs ข") and picked ก. Presentation only; no rule, number or reward changes. Money screens are untouched: every theme rule is scoped to `.lq` (the game root) or `body.lq-game` (set only while the game is open).
- Theme: dark panels with gold edges, a blurred evening-meadow backdrop with rising embers, gold tabs, glowing buttons, light text on dark; Tailwind text/background/border colours are remapped inside the game only.
- Header: shimmering LifeQuest plaque, FIAT/GOLD pills that count up, a hero badge (avatar, level, power) that opens ตัวตนของฉัน, then guide/sound/music.
- วันนี้ is now the game's home (`GameHub.jsx`): the hunt scene with segmented stamina and mana orbs and one pulsing "ออกล่า!" button; six activity tiles with their state ribbons (open the board directly); the daily chest with light rays that wobbles when ready and bursts on opening; "รับได้เลย" with one button per row; the next map goal; buffs.
- Other tabs: the repeated scene/profile/chest column is gone; content uses the full width. The side column stays only for the hunt, camp, quests (debt boss), town and realm previews. Sub-tabs are one scrolling row; the rail shows "!" badges.
- Less text: English card prefixes removed (`thTitle`); the stamina ledger, the hunt rules, the moon legend and the stat explanation fold behind ⓘ; the shop merchant's line is clamped to two lines.
- `tests/check-gameui.mjs` (310 checks) in CI.

## 56 · Theme ก round 2: less text per tab, dark sheets, tab deal-in, reward pop-up (21 Dec 2026)
- Owner: "ทำรอบถัดไปให้ครบก่อน ค่อย Merge Deploy ทีเดียว". Presentation only; no rule, number or reward changes. Money screens unchanged.
- Less text: long help lines in camp, world map, growth, academy, skills (materials, points), shadows, shadow/pet training, exchange (rate, inflation), economy history, card album (drops, Sunday card shop, card lore), museum and the Sunday equipment merchant fold behind ⓘ buttons. Long effect notes (over 40 characters) and the month boss, debt boss, legacy research and build notes sit behind an inline ⓘ. Camp stamina order, life-skill perks and the party stat total are chips.
- Sheets and the game guide wear the dark skin. Sheets get it through a React context (`GameSkin`) that only the game screen provides, so a money sheet opened from the app keeps the light look.
- Bag slots are dark and tinted by tier; empty slots are sunken. The stat radar panel is dark. The card album fills the PC width with bigger cards that lift on hover.
- Tab and sub-tab switches deal the visible panels in one after another (full motion only; the menu rail never moves).
- Reward pop-up (`rewardPop` in `lib/juice.js`): a gold card with light rays, sparks and the rewards popping in. It shows after a quest claim, town collect, the daily chest, a guild contract and the birthday gift, only once the action paid. Motion off = none, reduced motion = a short fade.
- Fix: the scene log showed raw achievement ids (`hunt_first`); every achievement now registers its Thai name.
- `tests/check-gameui.mjs` grows to 387 checks. Form fields and the phone settings button also wear the skin in the game.

## 57 · Theme ก fix: no more white patches (21 Dec 2026)
- Owner sent screenshots of white boxes with unreadable text: "อ่านต่อ ›" / "อ่านเรื่อง ›" buttons, drop-downs (camp, equipment bag, gear, expedition), lore book buttons, the debt card on quests › story, map labels.
- Cause: the pixel theme (the app default) paints buttons, fields and cards with its own white `--px-card`, and its rules (`html[data-theme] .x`) outweighed the game's `.lq .x` rules; the game then turned their text light. Light Tailwind backgrounds with an opacity suffix (`bg-white/80`, `bg-slate-300/90`) were not remapped either. In the night theme the game's purple/gold turned navy/teal and some light text went dark.
- Fix: every game rule carries one more class of weight (`.lq.lq`, `html body.lq-game`); inside the game the pixel variables are dark and the night theme's colour variables are reset; app cards (`.card`), "…›" buttons, lore buttons and opacity backgrounds get the dark skin. Money screens are unchanged.
- Checks: `tests/check-gameui.mjs` checks the rule weight, the variables and every opacity background used by game screens; `tests/game-contrast-ui.py` (local) measures real pixels behind every text, button and field on all game pages, sheets and the guide in the three themes.

## 58 · Language lens, round 1: practise one language while playing (21 Dec 2026)
- Owner: "อยากเล่นไป ฝึกไปด้วย ... ควรจะมีให้เลือกได้ว่าอยากเอาภาษาอะไรมาฝึก ไม่งั้นมันปนกันมั่ว". Crystal Duel is not touched (owner: "ไม่ต้องแตะเลย").
- One choice for every game: a chip in the game header opens the picker: ไม่ฝึก / อังกฤษ / ญี่ปุ่น / จีน / เกาหลี, and ตัวอักษร (the writing course letters, ja/zh/ko) or คำศัพท์ (the word bank). Saved with the vocab progress (`vocab.prefs.gameLang`), so it follows the player across devices.
- Answers are real reviews: they move the same review boxes as the vocab page (`lensGrade` = `vocab.grade`). Due reviews first, at most 10 new items a day from games. They do not tick the real-life vocab habit for the day, and never pay FIAT, GOLD, tickets or drops.
- Hunt tab: "คาถาภาษา" panel under the hunt scene: the word or letter, a speaker, four answers; a right answer casts a glowing strike on the scene with a combo count.
- Craft: a finished piece can be engraved: write a letter stroke by stroke (KanjiVG / Make Me a Hanzi / own jamo data) or type the word for its meaning (English / word lens).
- `src/lib/langLens.js`, `src/components/LangLens.jsx`; `tests/check-lang-lens.mjs` (75) in CI.
- Next rounds (one game at a time, each with its new play style): merchant prices spoken in the language, boss parry with words, trail clues, siege word targets, garden seed labels, fishing letter catch.

## 59 · Monthly boss: the parry fight (21 Dec 2026)
- Owner: every activity needs its own way to play ("มีเอกลักษณ์การเล่นของตัวเองจริง ๆ"), with the language lens. Crystal Duel untouched.
- The planning stays (3 actions against the boss's stance). The raid now opens with a 15–25 s parry fight: the boss throws a seeded string of attacks from the left, the top or the right, each with a closing ring; parry with ← ↑ → (or the buttons) when the ring hits the gold band. Perfect ±120 ms = 1, good = 0.6, miss = 0. The rhythm follows the stance (rage fast, guard slow, charge ends with a double) and speeds up in phases 2–3. Every 3 parries in a row the party counter-attacks (presentation).
- Language lens on: each attack carries a word or letter; the parry is picking its meaning (a real review; the word fight is 1.8× slower).
- Effect: the share of parries `sk` (0..1) adds up to +15% damage before the gear cap (`SKILL_BONUS`), saved with the day so replays match. Skipping the fight (button) = sk 0 = the old rules, so nobody earns less than before; milestones and tickets are unchanged and the cap still keeps a clear at ≥7 days (sim unchanged at sk 0: mid 17 days, full 10, high min 7).
- `src/lib/activities/parry.js`, `src/components/activity/ParryFight.jsx`; `tests/check-parry.mjs` (122) in CI; `tests/act-boss-ui.py` plays the fight with a timing bot (7/7 → ×1.15) and the skip path.

## 60 · Craft: strikes played on the anvil (21 Dec 2026)
- The planning stays (choose heat / shape / fine / quench / polish / repair against the gauges and checkpoints). Shape and fine in "ตีบนทั่ง" mode now open the anvil: the piece glows at the heat band's colour, hot spots light one beat at a time, and the player strikes each (tap it, or Space / 1–5) while the hammer ring closes. 4 beats, seeded per run/day/action.
- Language lens on: three spots glow at once with letters or words; the smith calls one by its reading or meaning; strike that one (a real review; 1.7× slower).
- Result: three clean strikes of four (average ≥ 0.75; perfect 1, good 0.7) = the command's existing "perfect" (+1 quality, exactly what the old timing bar gave); otherwise the base effect. The craft engine, gauges, medals and rewards are unchanged. "ช่วยเหลือ" (three buttons) and "ไม่ใช้" stay.
- `src/lib/activities/forge.js`, `src/components/activity/ForgeStrike.jsx`; `tests/check-forge.mjs` (79) in CI; `tests/act-craft-ui.py` plays the anvil with a timing bot (4/4 → perfect).

## 61 · Merchant: read the buyer · Garden: tend by hand (21 Dec 2026)
- Merchant: an offer opens a sweeping price needle; the buyer's face follows it 0.25 s late (😄 well under what they'd pay, 🙂 just under, 🤔 a little over, 😠 far over); lock the price with the button or Space. The offer then goes through tycoon.js unchanged (prices, patience, the 100 FIAT/week premium cap, 1.15× per sale). "ใช้ราคาที่ตั้งไว้" = the old slider offer. Lens on: the buyer chats in the language; the right meaning slows the needle for a sweep.
- Garden: pest and water care are done by hand first: catch the scurrying bugs, or hold to pour and let go in the blue band. Lens on: bugs carry letters/words, catch the one the gardener calls. The care is the same garden.js action whatever happens (cozy rule: plants never die); skip stays.
- `HaggleRead.jsx`, `GardenTend.jsx`; `tests/check-act-play.mjs` (43) in CI; act-merchant-ui.py and act-garden-ui.py play them.

## 62 · Arena duel: strike the opening (21 Dec 2026)
- The mind game stays (read the tell, pick a move). An attack is then struck through the opponent's guard: a shield wheel turns around them with one gold gap; strike (button / Space) when the gap passes under your blade's glint. A clean opening adds +1 to an attack that lands (`OPENING_BONUS`); missing, guarding or skipping = the old rules. Saved per move (`sk`), so replays match. Lens on: the gap carries a word or letter and the strike is its meaning.
- Tourney sim at sk none unchanged; `check-act-play.mjs` duel block; act-tourney-ui.py strikes with a bot (clean every time → won 7:0 damage).

## 63 · Kingdom defense: the archers' volley (21 Dec 2026)
- The planning stays (placement, builds, emergencies). The evening subwave opens with a volley: the attackers of the most threatened lane (highest raw threat before the evening's builds, `volleyLane`) charge the wall; tap each before it reaches the gate. 80% hits = a clean volley: that lane leaks 1 less (`VOLLEY_SAVE`, evening subwave only, so at most 3 a campaign). Less or skip = the old rules. Saved per day (`volley: true`), replays match. Lens on: attackers carry letters/words; the lookout calls one.
- Siege solver unchanged without the volley; `check-act-play.mjs` siege block; act-siege-ui.py shoots with a bot (clean → the evening leak 8 → 7).

## 64 · Treasure trail: search by lantern (21 Dec 2026)
- The deduction stays the core (move, inspect, consult, the final action). Inspecting a place opens a dark scene of the map; move the lantern to light it and tap the hidden mark (12 s). The clue is the engine's and the same whether the mark is found or not, so the puzzle stays fair and solver-proven; finding it is the explorer's moment. Lens on: three marks carry letters/words and the guide names the one to find (a real review).
- `TrailSearch.jsx`; `check-act-play.mjs` trail block.

## 65 · Guild board: draw the caravan route (21 Dec 2026)
- Sending a mission opens a parchment map: drag one line from the guild through every waypoint in order to the destination. The mission, odds and rewards are board.js's and the same whether the route is drawn or skipped ("ส่งเลย"), so it is a moment of play, not a new lever
- Lens on: each waypoint carries a letter/word; the guide calls the next one by meaning (reading); a wrong pick breaks the line and counts as a real review, never a payout
- `RouteDraw.jsx`; `check-act-play.mjs` board block.

## 66 · Arcade: every activity has a real-time game (22 Dec 2026, owner: "ฟีลลิ่งเหมือนเราเล่นเกมจริง ๆ")
- Replaces the short plays of #59, #60, #61 (garden), #63, #64 and #65. The buyer-reading haggle (#61) and the turn-based duel with its opening strike (#62) stay.
- Rules are pure modules in `src/lib/arcade/*.js` (`init` / `step` / `result` / `boost` / `bot`, seeded, no clock, no React). `src/components/arcade/` holds one screen for all of them (`Arcade.jsx`), the looks (`scenes.js`, `paint.js`) and the board glue (`Play.jsx`: a paid run, and unlimited practice that only keeps a personal record in `farm.act.arcade`).
- Siege = three-lane defence · boss = phases, parry, armour break, team move · tourney = one-on-one fighter · trail = lantern maze · craft = rhythm forge · garden = beds to serve · board = caravan runner · merchant = shop rush · fishing = giants.
- What a run may change (skipping or leaving = exactly the old result): siege −1/−2 leaks a subwave (`saveOf`), boss up to +25% damage under the old gear cap (`SKILL_BONUS`, was 15%), craft perfect = +1 quality at grade B, garden +1/+2 final quality a day, +6 a plant (`HAND_MAX`), trail 1 spare step twice an expedition (`LAMP_MAX`), board up to −6% risk (`DRIVE_SAFE`), merchant +1 patience and +3% willing inside the old 1.2× / 1.15× / 100 FIAT limits (`rushDeal`).
- Arena: the real-time match is the match result. One try a match: `{k, rtx}` is saved when it starts, so leaving falls back to the turn-based match instead of a retry. Old saves replay unchanged.
- Bots of four skill levels play every game in `tests/check-arcade.mjs` (skill must pay, rounds stay short, each arena bracket is harder). They are bots: real difficulty still needs the owner's feedback.
- Language lens: twice a run the game pauses for a word with three meanings; a right answer gives that game's boost and is a real review.

## 67 · Crystal Duel stage effects (22 Dec 2026)
- Presentation only (`src/components/duelFx.js`), read from events that already happened: card slams, charges with knock-back, glass shatter on death, spells by element, entrances for epic/legendary cards and leaders. Rules, cards, bots, COIN: untouched (`src/lib/duel` has no diff). A button on the board switches full / fast / off per device.

## 68 · Aquarium, breeding, books, giants, greenhouse (22 Dec 2026)
- `src/lib/aqua.js` (rules), `src/lib/aquaLook.js` (looks), `src/components/aqua/`. Five tanks by water, fish swim, feeding is optional, nothing dies. Decorations open by collecting. 24 kinds can be bred; children inherit colour and pattern, and the shown odds are the real ones (`childOdds`, tested against 20,000 rolls).
- Fish box with sell, cook, release is reachable again from the V3 board (it had been left on the old screen), and so is the herb bag (sell, equip).
- Collection books: pages by water or tier, silhouettes with a hint, size records, first date, stamps.
- Giants: one per water after 5 kinds there; unlimited fights; a trophy and a size record only.
- Greenhouse: two plants cross into one of 24 flowers in 2 days; never sold.
- No new income: fish still sell inside 80 FIAT a week, herbs inside 90. New sinks: tank sizes (40, 90 FIAT) and pen fees (3–12).
- `tests/check-aqua.mjs`, `tests/act-aqua-ui.py`, `tests/act-arcade-ui.py`.

## 69 · Card puzzle combos (22 Dec 2026)
- Presentation only: a turn counts up as a combo, a set-up card and its hit are named together, damage numbers and finishers show on the foe.

## 70 · Playable with one thumb, one table per activity (22 Dec 2026, owner: "ปุ่มมันกดยาก … มือเราไม่ได้อยู่ตรงนั้น")
- `src/lib/arcade/touch.js` turns a pointer into tap / hold / drag / swipe; `src/components/arcade/hands.js` maps them per game. No on-screen direction pad anywhere. PC keeps keys and mouse.
- First round of each game opens a short lesson on the real field (`teach`), saved per device in `arc:taught:<game>`; it can be skipped and repeated.
- Scenes are framed for upright phones. Rules changed for the new hand: boss, arena, dungeon, forge, garden, caravan, angler; the easy siege tiers got more and faster attackers because the new control is easier.
- `ActivityShell.jsx` is now a table (`.tbl`): large scene, choices on it, one main button, corner tokens for practice / upgrades / book / help. Rules, saves and rewards unchanged. Crystal Duel untouched.
- Tests: `check-arcade.mjs`, `arcade-touch-ui.py` (real gestures), `act-contrast-ui.py`.

## 71 · Drops match their pictures (22 Dec 2026)
- `src/lib/dropFit.js`: 44 trophies point to the picture the atlas already had in the wrong slot; 53 without art show the monster's portrait until PixelLab art exists. Names are unchanged (they are also duel cards).
- Each monster drops materials that suit it. Every map's total per material and the drop rates are unchanged (`check-drops.mjs`).

## 72 · Nightmare maps (22 Dec 2026)
- `src/lib/nightmare.js`: after a map's boss falls and at level 30, the map can be hunted at 1–5 stars. Same drops, FIAT, GOLD and EXP as the normal map; rewards are card progress, book pages, titles and a hero light.
- Audited 9-month profile: 97% normal / 81% boss at one star, 89% / 59% at five (`check-nightmare.mjs`).

## 73 · Weekly chase, boss statues, photo mode; phone layout (22 Dec 2026)
- `chase.js`: three games a week against your own last best; a star, no pay. `souvenir.js`: up to three beaten map bosses in stone on the town street, looks only. `aqua/Photo.jsx`: framed picture of the tank or shelf, made on the device.
- Phone: one-row header, solid bottom bar, larger text and tap areas, town tabs in two groups. Financial-health explanations fold; no figure changed.
- PC: the town scene gets the wider column. The aquarium pages use a dark water skin; books keep their paper.

## 74 · Bitcoin page, portfolio pictures, one file per page (22 Dec 2026)
- ลงทุน has three tabs: พอร์ต, Bitcoin, ตลาด. The Bitcoin page is one sentence, four tiles that also switch the chart (4-year spiral, Power Law, cycle signals, Fear & Greed) and your own buys.
- `lib/btcSpiral.js`: one turn = 4 calendar years, 16 calendar phases, log radius. Colour = price against an 80-day exponential average, which stands in for the short-term holders' cost and is labelled "ประมาณ" everywhere. The paid on-chain series is not used: its terms do not allow showing it in an app. Idea credited to Rational Root. No forecast is drawn.
- `lib/portfolioHistory.js`: value from the daily snapshots next to money put in (buys − sales), so a top-up never looks like profit. Nothing new is stored.
- Saving rate: the formula, ranks and rewards are unchanged. The label now says "ออม ลงทุน และกันหนี้", because the debt reserve is counted.
- `lazyPage`: only the home page is in the first file; other pages are fetched after the first screen is up. First load went from about 1,110 KB to about 620 KB (compressed script).
- Bitcoin network numbers: requests give up after 6 seconds, blockchain.info is the backup, and data older than a day shows its date.

## 75 · Fortune room redrawn (22 Dec 2026, owner: "อ่านปุ๊บเข้าใจปั๊บ มองภาพก็เข้าใจ")
- Four tabs in a dark room: วันนี้ (crystal ball with one sentence, four go / slow / care tiles, hour dial, seven days), ไพ่ (hold to shuffle, a fan, flip), ดาวชีวิต, ปาจื้อ. `lib/fortune/daily.js` turns the existing readings into signs; no reading rule or bonus changed.

## 76 · Money, home, habits and settings: one thing per page (22 Dec 2026)
- Layout and wording only; figures and formulas unchanged. Transactions have one filter button and a flat list by day, the plan page four sub-pages, "รายจ่ายประจำ" is the one name for subscriptions, settings fold into groups with a search. Default buttons are green; red means delete.

## 77 · Game pages (22 Dec 2026)
- The fight comes first on ออกล่า and no longer repeats on map, camp and log; quest tabs show a slim debt-boss bar on phones. Every row of tabs fits one line. Town services are one card each with the price on the button. Item grids show full names, three across. Card album and museum show one map at a time. Academy lists what can be learned now, the rest folded. The picture-facing tool shows only with the cheat switch.
- Digital Gate: chapter 1 can be walked with no partner. A wild one pushes the hero back; three crystals give one material a day per area; battles, bosses and later chapters still need a partner. Guardians passed on foot stay unbeaten in the save.

## 78 · Sky shooter and pinball (22 Dec 2026)
- `lib/arcade/sky.js`, `lib/arcade/pinball.js`: seeded pure rules like the other arcade games. Unlimited, honour only: stars and records per map, and they join the weekly chase from the week of 28 Dec 2026 (earlier weeks keep their picks).
- Pinball reads two thumbs at once (`S.sides`) or one (`pin:one` on the device). Eight physics steps a frame; checked for escapes and stuck balls by bots.

## 79 · สังเวียนมอน (22 Dec 2026)
- `lib/ring.js` + `lib/arcade/ring.js`, saved in `farm.ring`. 122 kinds (never Aran) join after enough hunt wins; food uses bag materials and fish outside the tanks; habits really done give EXP. Real-time three lanes: tap, drag, guard. 40 arenas, tower, monthly ladder.
- Pays honour. The month's champion gets 3 tickets through `claimTickets`, inside the 30 a week cap. No FIAT, no GOLD.

## 80 · Hunt by hand, entrances, fuller music, weekly page (22 Dec 2026)
- Tapping the hunt scene strikes along with a combo; the result, drops and pay are decided as before. Elites and bosses get an entrance and a slow last blow; chance skills get a cut-in. Music adds layers with the heat of a game (`setHeat`).
- `lib/weekReview.js`: one week, Monday to Sunday, read-only; spending is the same sum the home page uses. The 30-day cash forecast is not built: the owner checks the formula first.

## 81 · Digital Gate pictures, and what can be spent a day (23 Dec 2026)
- The private picture list is longer than the 1,000 rows the server gives in one call; it is now read page by page. The test mock has the same limit.
- `lib/cashflow.js`, formula approved by the owner: spend a day = (cash now − payments before payday that are not set aside) ÷ days to payday; the 30-day line adds known payments, the salary and the usual spending a day. Reads only. The salary counts with the part that reached the cash wallets, so the line stays on one scale. A payment on a card counts too, because it moves cash to the reserve.

## 82 · Balance of 23 Dec 2026 (owner: items, monsters, town, weapons, pets, shadows may be adjusted)
- Measured with `fight()` on five profiles before and after. Drop odds of cards, equipment and gold shards are unchanged, and no new source of FIAT or GOLD was added.
- Maps: the swamp and the snow paid no more than the map before them. Trophies now sell for 2, 3, 3, 4, 5, 6, 7, 8 by map (`TROPHY_BASE`); hide and feather 2 → 3. Hunting pays about 16% more at the last map, the same on the first.
- Equipment: a weapon counts three times a hat, a shirt one and a half. Every other kind has one strength of its own (`INNATE`) inside the old caps. Pieces of one map on one member form a set (3 / 6 / 9 pieces: +10 / 25 / 50% of that member's equipment power). Cap 15 → 25%, because a Rare set of the last map already filled it.
- Upgrades: one Immortal took about 1,500 shards at one or two a day. Costs 8 / 18 / 40 and 60 for the rite, salvage about doubled, and every miss adds chance to the same piece (`EQ_LUCK`). Enhancing has the same rule for each step (`LUCK_PP`).
- Shadows: the dearest was worth the least. Dragon, Samurai, Star and Astronaut have a second effect; Demon, Pirate, Assassin and Gunner a little more; shadow power cap 35 → 45.
- Pets: fox 2 → 5%, owl 10 → 30% of the odds, rabbit 3 → 5%, drake 6 → 8%.
- Land levels: town income +2 / 4 / 6 / 8% → +3 / 6 / 10 / 15%.
- `tests/check-balance.mjs` keeps these true.

## 83 · Things to do with your hands (23 Dec 2026)
- `components/Forge.jsx`: three timed blows before every upgrade, rite and enhancement; good timing adds up to 6 points of chance, skipping is free.
- `FarmScene`: a fight now lasts most of the eight seconds. The party and the monster trade blows, the monster has a health bar, a ring shows the beat; taps fill a gauge that calls the shadow army. The result and the drops are decided as before.
- `components/PetYard.jsx`: stroke, throw the ball, give a wild fruit. A full heart bar makes the pet cheerful until midnight (perk ×1.25, whole numbers +1), saved as `farm.petJoy`.
- `components/CoinBubbles.jsx`: town income can be tapped from coins over the street; it is the same `collect()`.

## 84 · After the owner's first real play (23 Dec 2026)
- Words in games: only what he has learned. Letters come from passed lessons (no longer the next lesson), words from the vocab page's own cards. A due review first; with nothing due, free practice asks the item asked longest ago and never moves a review box. The last 60 items are kept on the device, so a new round does not start with the same ones. The daily cap for new words is gone, because games no longer introduce any.
- When: `lib/arcade/calm.js` says when a game rests; a word comes only then, or not at all in that part of the run. The arena, giant fishing and the ring never rest: their word comes before the start. Back from a word: a count of three, then time picks up speed over a second. The first 0.35 s of the card ignores taps. In the duel strike and the haggle, the word is answered first with no clock, then the timing starts. Words inside action games can be switched off in the language sheet.
- Timing on a phone (`touch.js`): a press counts from the moment the finger landed, not when it was lifted or handled, against the best needle position of the last 90 ms. The fishing needle moves outside React. Same rule for the forge blows, the duel strike and the forge rhythm. The zone widths are unchanged.
- Sky shooter: each charm shows level now → next / highest, the taken ones stay listed on the left, full ones turn gold.
- Hunt: striking, the beat ring and the army gauge exist only on the full screen. The small scene plays by itself and has one button to go in.

## 85 · PixelLab art, everything but Crystal Duel (23 Dec 2026)
- Icon atlas 482 → 768: the 53 missing drops and 3 wrong ones (`drop_<id>`), about 170 emoji that still showed as phone emoji, shooter charms and shots (`ch_`, `sh_`), ring elements and skills (`el_`, `rs_`). `Emo` and the canvas `icon()` take an emoji or an atlas name.
- `public/sprites`: 50 fish, 50 herbs, 24 crossed flowers. A bred fish colour repaints its own picture (`aqua/art.js` repaint), so shapes stay right. Seven more tank decorations, looks only, opened by play. Five tank backdrops, five fishing spots.
- Poses: attack and hurt for all 123 monsters; hurt and faint for the party in every outfit; roll and jump for the hero; idle, act and hurt for 13 townsfolk; idle and cheer for 8 buyers; running strips for the 8 pets at every stage. `tests/check-sheets.mjs` keeps files and registry equal. Glowing monsters keep the coded motion, because their colours differ.
- Sky shooter: rider and drake seen from behind (one look for every outfit). Pinball: table art, flippers, runes, targets, bumpers. New stages: ring, arena, ranch, shop, ticket booth, boss lair, card table, treasure map, guild hall, fortune room. Siege barricade breaks in three steps.
- Rules, odds, prices and saves unchanged. Crystal Duel files untouched; its art waits for the owner.

## 86 · New cards: art, borders, and one that turns (23 Dec 2026)
- Owner's choice: Crystal Duel (892 cards) uses the dark border in five rarities; the LifeQuest album (240 cards) uses the collectible border in four kinds (normal, elite, boss, glowing). Border ค. is not used.
- 814 new pictures in `public/sprites/card/<id>.png` (128 px, subject only) and 46 scenes (184×160) behind them. The 78 tarot cards keep their art. `lib/duel/cardArt.js` says which picture, scene and border a card has; `cards.json` is untouched, and `tests/check-cards.mjs` holds it to that.
- Small cards are flat: scene, picture, a border with a tall window and a big name (`s_<border>`). Attack is a sword shield, HP a heart, mana a crystal; green number = raised, red = hurt, as before.
- One big card (deck detail, collection, opened pack, board detail, album) is drawn in layers with name, type, ability and numbers, and turns all the way round with ply2d (`src/vendor/ply2d.js`, Daniel White, MIT). It loads only when a card is opened. Drag turns it, a flick spins it, a tap flips it; let go, it comes to rest facing the reader. `prefers-reduced-motion`: no sway, no light band.
- One back per set, so a back never tells the rarity. The ability gets smaller letters until it fits, and is cut at 7 px; the full text stays beside the card.
- Rules, bots, card bonuses, odds and saves unchanged. The album's ability moved from the back to the front.

## 87 · Crystal Duel you can read at a glance, sound in every game, the shooter back inside its frame (23 Dec 2026)

Owner asked for all of it (14:29–15:16). Rules, bots, cards.json, odds, rewards and saves are unchanged.

- **One screen from the dice to the last card.** The dice are rolled on the playmat, the opening five are chosen in the hand: a tap marks (lifts, ✕), a second tap unmarks, the button at the end-turn spot says "keep all" or "swap N". Holding a card (or the right mouse button) opens the big card. Still 0–5 cards, once.
- **One big card everywhere** (`CardFocus`): match, collection, deck editor on a phone, opened pack, LifeQuest album. Card left, details and buttons right; under the card on an upright phone. Mouse over a card shows a short note first.
- **Who scores is written out**: a strip gives the score if the round ended now, lanes say who gets +1 or "ยันกันอยู่ 0", the round banner names the winner lane by lane. Round 1 never scores and says so.
- **Leaders act before their effect.** The match log inserts the leader event ahead of what it causes; 31 leaders share 11 scenes by kind of power (`duelLeader.js`), the effect is drawn on the table in the same colour.
- **Bug: cards left their slot after a fight.** Tailwind v4 centres with the CSS `translate` property; the attack animations added −50% again through `transform` and `fill: forwards` kept it. Animations now start from 0 and never stay. Also gone: a stray "0", tags over mana numbers.
- **Tall phones** use the spare height for a bigger hand instead of a black band.
- **Sound is on by default inside games**, soft (effects .7, music .38), silent on money pages; a choice made earlier in Settings wins. Every game has both switches (board, arcade intro and pause cards, ring). Element sounds, heavier blows sound heavier, own tune for the duel that fills out near the end.
- **Sky shooter**: formations stay between y 18 and 60 of 150 for any flock size (before: up to −9, where shots do not count), a flock over nine flies a second V, the boss stops below its health bar, charms appear inside the screen, big words have a line each. Bot scores before/after within 10%.
- Small marks (ⓘ, help lines, atlas pins) answer to a whole fingertip on touch screens; a disabled green button is now grey with readable text.
- **Bug: no way out of the fortune page on a PC or tablet.** Its full-screen picture sat inside the page's own layer and was painted over the app menu (the buttons were there, unseen). It is now on the body, behind everything, as in the game. `tests/menu-ui.py` checks on every main page, at three sizes, that nothing is painted over the menu.

## 88 · The seconds that say "you did it" (23 Dec 2026)

Owner asked what motion could still improve (18:42) and approved groups 1 and 2 (18:48). Presentation only: no reward, odds, money figure or formula changed.

- **Moments** (`src/lib/moments.js`, `Moments.jsx`): a building goes up behind scaffolding with the smith hammering; a medal for an achievement; a new level; a new realm; a goal reached; every habit of the day done. One at a time, never over a running game or an open sheet, each event once, one tap ends it. On money and habit pages it is a small card at the top. Motion off = the old toast.
- **Packs** (`PackOpen.jsx`): tear (tap or swipe), turn five cards one by one. A rare card glows before it is turned; epic and legendary darken the room first. "Turn all" and "skip" always there. The cards are in the collection before the scene starts, so leaving loses nothing.
- **Gear** flies onto the wearer and the set's power runs up.
- **Real life**: a habit gets its stamp and its light flies to the hero; a saved entry moves coins to or from the money tab; a savings goal's bar grows from where he last saw it (only the ratio is kept, on the device); charts draw in once. Figures are never delayed by any of it.
- **Bug: lesson dialogues were silent in all four languages** since the curriculum shipped (`speechSynthesis.say` does not exist; it is `speak`). `tests/moments-ui.py` checks it.
- Bug: the equipment set row showed a strip of icons instead of one.

## 89 · Smooth ways and a living world (23 Dec 2026)

Owner, 19:55: groups 3 and 4 of the motion plan, then merge and deploy. Speaking is left out of the language plan for now (speech on phones is unreliable). Presentation only: no rule, odds, reward or money figure changed.

- **Pages slide** (230 ms) from the side their tab lies on; **sheets and big cards grow out of the touched spot** (`src/lib/pageFx.js`). Nothing waits for either.
- **Vibration** with the sounds that have weight (`src/lib/haptic.js`): Android only, inside games only, own switch in Settings, shown only where the phone can do it.
- **Depth** (`src/lib/depth.js`): the backdrop drifts a few pixels, a strip of plants and stones in front (`fg_<land>.png`, nine lands, PixelLab) goes 2.4 times as far the other way; the view leans in on a blow. The picture is moved, never scaled, so pixels stay crisp; edges are its own mirror image.
- **Guild board** (`GuildRoad.jsx`): the hall and one road a mission. The team walks out to the flag during the first half of the real mission time and comes home with a pack in the second; goods go by wagon with the guard beside it; a finished team waits at the door. The dots on the road are the mission's events. Rules and test ids unchanged.
- **Fortune**: the eight stars circle the hero, the one ruling these years large on the inner ring (tap = its years); sparks run from each element to the one it feeds, more sparks for more of it.
- All of it stops with the motion switch. `tests/motion-ui.py` checks this on a phone and a PC.

## 90 · Digital Gate: a world of our own, part 1 (24 Dec 2026)

Owner, 06:11 to 06:42: the earlier package is a skeleton only. Story, places, play and quests are to be ours; its formulas and power values may be used, and the sprites he already has. He wants to explore, let a town grow, farm gear and dress the Tamer. "ลุยยาว ๆ", we look at it together afterwards: **not to be merged before he says so.**

- **Gone:** the 12 chapters and 60 corridors, their jobs, texts, bosses and borrowed backdrops (FieldScene, AreaTask, Town, Battle, scenery). Their progress stays untouched in the save. The book, devices, ACom, charts, power page, requests, chips, bonds and levels stay.
- **Land** (`lib/dg/maps.js`, `WorldMap.jsx`): eight joined places from corner tiles; hold to walk, tap to go there around things, keys on a PC. Trees thin out when one walks behind them.
- **Fight where you meet** (`Fight.jsx`): the engine and its layer decide as before (without the layer still identical to the original, checked). The partner acts by itself, an order is its next move; "รอคำสั่ง" stops the clock at each turn. The bell boss is answered with its own rhythm.
- **Gear** (`lib/dg/world.js`): 12 pieces, 4 sets, 4 rarities, one rolled line, upgrades that never fail, chips sit in worn pieces. Odds are shown and used as shown; a guarantee counts per foe; no daily limit. Crafting, dismantling, meals, shop, training yard, gathering by residents (three rounds of four hours at most). Closed economy, nothing touches the main game.
- **Town:** earlier partners and wild ones who were helped live in it; five old train carriages become shops; it grows with its people. Wild ones are residents only, so raising a real device keeps its worth.
- **Without a device of his own** a friend's Digimon helps and learns nothing, so the story can be played at once.
- **Costumes:** eight suits (six from the main game, two new), six hats that follow the head frame by frame (`heads.js`), six cloth colours by code.
- **Private:** every name, line and who is who is in the pack `lq/world1.json`, never in this repo.
- Tests: `check-dg.mjs` (every spot reachable, odds, guarantee, merge), `dg-world-ui.py` plays the whole part and all side stories (local, needs the private packs).

## 91 · A-Com over USB: say what happened, and close properly (24 Dec 2026)
- **Bug found:** the port was never closed on disconnect (its streams were still piped), so a second connect in the same visit failed until the page was reloaded. Both pipes now end first.
- Pressing USB and picking nothing used to say nothing. Now each failure is told in words (nothing picked, port busy, not allowed), with a button to pick another port.
- A port picked once is used again without the chooser. Pulling the cable out is noticed. The monitor names the port (vendor:product).
- `tests/check-acom.mjs` runs this against a fake port that refuses to close while in use, like the real one. The real A-Com has not been tried yet: the chooser has to be answered by the owner in Chrome or Edge.
- The Digital Gate tile in the activity page shows the town's night station instead of an empty band.

## 92 · Digital Gate, region 2: the coast where it is always yesterday (24 Dec 2026)
- Owner, 24 Dec 09:11: no toy at hand to read, go on with the other parts. So the next region of the plan: steps 13–22, five maps (dune, port, tidal flats, grotto, cape), nine wild ones and a boss, three side stories.
- **The tide.** Wheels turn the water for the whole coast. Low: sand ways lie open. High: rafts float and carry. The two are never open together, so the flats are a small puzzle. Wheels stand on dry ground only; `check-dg` floods every map in both states from every way in, so nobody can be stuck. The story arrow points at a wheel when water is in between, and a tap on a place across water says why he cannot go.
- **The clock boss** is answered differently from the bell: stop a hand that runs backwards at twelve, three times; it turns round each time.
- Two gear sets (tide, clock hand), four materials, one suit, three things for the head, one meal. Shown only once part 1 is closed.
- Town: a stage (one song a day, everybody a little closer) and a clock tower (residents every 3 hours instead of 4, four rounds kept; one beaten foe a day gives gear ×1.5 until midnight).
- Difficulty by simulation: a partner of Lv.8 with plain gear wins most fights and loses to the strong ones; Lv.11 with a good set wins all, the pair in the grotto stays the hard gate. The friend who helps an owner without a partner is Lv.11 from here on.
- Every spoken line and who is who stay in the private pack.

## 93 · The owner's A-Com (24 Dec 2026)
- It is a TTGO T-Display with its own games; it answers over USB (9600) only in WIFICOM, MODE: SERIAL, five to ten seconds late. The page says so, and has buttons for "which version" and for listening only. Repeated "nothing yet" lines are shown once.

## 94 · A game opened from an old tab (24 Dec 2026)
- Seen on the owner's PC right after a release: a tab left open since before it asked for a game file that no longer exists and showed the error page. Pages already reload once in that case (`lazyPage`); the duel, Digital Gate and the ring now do the same.

## 95 · The Gate must feel like a game (24 Dec 2026)
- Owner's words after playing: the layers on the map are not right, a hat looks odd on the head, effects do not feel like a game, and he starts at the signal man again after every look into another tab.
- **Layers.** Order is by the foot; a house counts from the middle of its base. Everything that stands has a closed place for feet, so nobody walks through a house or a chest. Names have their own layer above all and show only when he is near. Followers walk in his steps, spaced by distance. Those who live in the town have places of their own.
- **Hats.** A hat is no icon any more: it is drawn for the head, the hair under it is taken away, and it is set on every frame of every suit.
- **Feel.** Dust, footprints, steps by ground, running, wind in the trees, moving light on water, leaves, butterflies, gulls and fireflies; an iris between maps; nine pixel attack effects, a cut-in for the strongest move, a short stop on every hit, camera and combo. Only pictures and sound: the engine and its numbers are unchanged. A small fight closes by itself two seconds after it is won.
- **His place.** Kept every second on the device and at every change of map in the save; the newer one counts.
- Test: `tests/dg-feel-ui.py` (local) checks his place, that things in the way never close a way, and the walls.

## 96 · Region 3: the station under the snow (24 Dec 2026)
- Owner: "do the next region, then merge and deploy in one go". Way in: the town's west exit, once part 2 is closed. Five places, steps 22 to 32, a boss, three side stories, two houses (hot spring, lost and found), gear sets snow and ember, one suit, three hats, one meal.
- **Its own play: ice.** Whoever steps on it slides until a block, the shore or something standing there stops him. Every lake was searched by a program: everything can be reached and there is no place without a way back (check-dg). A button takes him back to the shore at any time; after half a minute at the same place in the story the arrow shows the next slide.
- Fires bring the storm down; a race against the clock instead of one more thing to fetch.
- Hot spring: once a day 80 EXP for everybody in the town. Lost and found: three plain things for one, things from bosses count double. Nothing leaves the Gate: no FIAT, no GOLD.
- While a fire is lit and the scene has not begun, nobody may attack (a fight and a talk could open together).
- The words of part 3 are a small row of their own (`lq/part3.json`), laid over the first pack by `joinPack`; the old row is not touched.
- Test: `tests/dg-world-ui.py W H snow`, ice with real keys, taps and a held finger in `tests/dg-feel-ui.py`.

## 97 · Seven new games instead of nine thin ones (24 Dec 2026)
Owner: most of the activity games were too thin to play; he likes fishing, Crystal Duel, pinball and the sky shooter, so those four stay as they are. He played the new ride and pot on a private page and asked for the rest and for the integration.
- **Games** (`src/lib/play`, drawn in `src/components/play`): ซิ่งลงเขา (sled), ดันเจี้ยนลงลึก (delve), ป้อมกันเมือง (towers), สังเวียนประจัญบาน (brawl), ตีดาบแล้วฟัน (blade), ดีดมอน (fling), หม้อปรุงยา (pot). Each has gifts to choose, and rules checked by bots without a screen.
- **Two ways in.** An activity gives a goal (4 waves, 3 floors, 10 customers …) and gets one result with a grade, exactly where the old game stood: siege and town defence → towers, month boss and arena → brawl, trail → delve, forge → blade, garden and shop → pot, escort → sled. ลานเกม (new tile) and "เล่นฟรี" play without an end and keep a personal record.
- **Rewards, ceilings and tickets are unchanged.** Leaving by the pause card gives the plain result, as "ข้าม" did. Free play gives nothing but the record.
- **Monster ring** is fought with ดีดมอน by the four monsters he raised: levels, elements, friend skills. Stars: win, half of the life left, at most 11 shots. Giving up gives nothing, as before.
- **Card puzzles** moved behind Crystal Duel (button in its menu). **Guild board** sends a team with one press; riding along is a choice.
- Weekly score chase uses the new games; the running week keeps its game under its new name. Records start fresh under the new ids, old ones stay in the save.
- Words from the language sheet come before a gift, at most twice a run; the right meaning adds a fourth gift.
- Found while testing in the app: a tower run lost its gift when a slow enemy was still on the road; a job at the forge ended with the first crack, so luck decided it. Both fixed (a crack now costs edge and one blade, the hammering goes on).
- The old engines in `src/lib/arcade` (siege, boss, duel, dungeon, forge, garden, shop, caravan, ring) stay in the repo, unused, until the owner has approved the new ones.
- Tests: `check-play.mjs`, `play-ui.py W H tag`, `play-touch-ui.py`, player in `play_bot.py`.

## 98. Depth for every game: stages, things, the workshop (24 Dec 2026)
- Owner: before the next deploy, every game except Crystal Duel gets more depth; what he does must always give something back; gear must be farmable, not only a drop. Plan approved on 24 Dec 19:55 (`claude/games-depth-plan.md` in the project).
- `src/lib/bench.js` holds all rules: harvests (3 a day + 1 per real habit, max 8, by grade), things of the ten games, potions, weapons, tools, upgrades, stars, gear from parts, claims, swaps. Pure functions `(farm, …) → { f, … } | null`; `rpg.benchDo` is the only door to the save.
- Effects on the hunt go through `econFx` and `V2_CAP`; the workshop page shows the sum and says when a ceiling is reached. Things can never be sold or turned into FIAT, GOLD or tickets.
- 80 stages (`src/lib/play/stages.js`): one law, one goal, one mission each; three stars. The old score stars of the sky and pinball count as the first two.
- Melted gifts (`outfit.js`): two gifts at their full level offer a third; the gift card names the partner. The sled and the dungeon have forks.
- An endless fling run could never end when frost held every enemy: after ten shots on one floor no frost holds them and they hit harder each turn (not in the ring).
- Spare things: 3 for 1 of another kind, or 10 for 2 parts and 1 shard, so a player who likes one game only is not stuck and nothing piles up without a use.
- Second rune slot of a weapon: 6 boss marks + 1 rune, half strength in the hunt.
- Existing pictures of the atlas stand in for new icons (PixelLab: 6.5 left, about 20–30 would be needed).
- Tests: `check-bench.mjs`, `check-stages.mjs`, `bench-ui.py W H tag`, balance tables `tests/play/stage-table*.mjs`, economy `tests/play/bench-sim.mjs`.


## 99. The core play of all ten games goes deeper (owner, 25 Dec 2026 "ทำให้ครบเลย")
- Depth had meant upgrades around the games; the owner asked for depth in the play itself, compared with well-known games of each kind.
- **Towers** (`keep.js`, stages and the siege activity): eight roads, twelve places, five kinds with two branches each, barracks on the road, a hero to order, eight kinds of foes, a boss with a trick per land. The endless mode keeps the merging game.
- **Forge**: weapon and metal, five parts of the blade, arrows, a beast in armour. **Arena**: light and heavy, parry, breath, combos, a trait and a second form per boss.
- **Sled**: rails, walls to kick off, springs, mud, ice, one chain for all tricks, wings, a beast that hunts on the last stretch.
- **Potions**: four natures of herbs, a place to put one drop aside, a pot of its own shape per land, a hard last customer with three wishes.
- **Dungeon**: two skills per weapon paid with energy, four new foes, five sizes of rooms, altar and trader, eight bosses whose every blow leaves a way out.
- **Fling**: a team of four in his order, an own great move each, warps, bars, chained pairs, a boss with two cores and a second form.
- **Pinball**: a ramp per table, a third flipper, a secret room. **Sky**: focus, bombs, a fork every third wave, friends to free. **Big fish**: bait by hour and weather, place and depth, a brake with three steps.
- **Star tree** (`starTree.js`): the stars of a game are laid on nodes (2, 3, 5) of three branches, moved for nothing, only felt inside that game. The hunt bonus still counts all stars, so laying never costs anything outside.
- Rewards, daily harvests, ceilings, tickets, FIAT and GOLD did not change. The ring got tougher foes because the great moves made blind throws win.
- Existing pictures stand in; no PixelLab was used.
- Tests: `check-core.mjs`, `tests/play/icons.mjs`, `tree-ui.py W H tag`; balance `tests/play/sim.mjs <game> <N>`, `tests/play/sim-arcade.mjs <game> <N>`.


## 100. One card a game, one room for the fortunes, the whole app looked over (owner, 25 Dec 2026)
- Owner: the old activities open the same games again, so the menu is double; check every section on a PC and a phone; the fortune pages feel like cut-out pictures pasted on. Proposal approved 09:35 (`claude/games-menu-ux-plan.md` in the project).
- **กิจกรรม** is one page (`GameHome.jsx`, map in `src/lib/gameMap.js`): eleven cards, one a game. The weekly and daily jobs are on the page of the game they are played with (`StagePage.jsx`: jobs, stages, what is upgraded and how far). The pond and the monster arena open directly and hold the stages of their own game. The trader and the ticket shop are in เมือง → แผงตลาด, คลังช่าง also in เมือง → โรงช่าง. The "free play" buttons on eight boards are gone: free play is on the game's page.
- **In a run** (`run.js`, `side.js`): a panel on the left on a PC, a bag button on a phone, saying what every gift, tower, skill and team member does, its step now and its last step. WASD and arrows by key position (works with a Thai keyboard), Space, digits for gifts. The app's own 1–7 keys rest while a game, a board or a sheet is open: "1" used to throw him out of a run.
- **Team**: drag and drop (`TeamBoard.jsx`), hold and drag on touch, tap still works.
- **Fortunes** (`Room.jsx`): `st_fortune.png` is one place. The weather is drawn inside its own ball, the camera moves in the same room (ball, table, left window → star sky, round window → the twelve double hours), everything in the painting's own pixels. The dial and the five elements are drawn the same way (`Pix.jsx`). Readings, formulas and card odds did not change.
- **PC pages**: content uses the full width, two columns (`.lq-cols`); the hunt scene stays only where it is looked at. Page headers are a framed banner as wide as the page. Text under 12 px grows on a PC as it already did on a phone. Arrows are drawn as pixels in the text colour.
- **Recurring expense form** says what pressing save does: recorded now or on which day, and what it does to the card limit shown in the app. No formula changed.
- The quest "month boss" is called ปีศาจนิสัยประจำเดือน now, so it is not confused with the activity บอสประจำเดือน. Pets are bought in the shop only; ปาร์ตี้ → สัตว์เลี้ยง shows his own.
- Bugs fixed on the way: number keys left a game; Enter pressed the play button under a running game; the second skill step of the frost tower did nothing; the year chart of ba zi ran out of its box on a zoomed screen; a town bubble could say "undefined".
- Rewards, harvests, ceilings, tickets, FIAT, GOLD and odds did not change. PixelLab: none used.
- Tests: helper `tests/open_act.py` opens a game the way he does; `check-v2-icons.mjs` now proves every activity has exactly one place.

## 101. One word for one thing: the wording of the whole app (owner, 25 Dec 2026, 13:24)
His words: "สำรวจคำอธิบายทุกส่วนในแอป ว่ามีส่วนไหนที่ใช้คำผิดแปลก หรือเข้าใจยากหรือไม่ และปรับปรุงคำเหล่านั้นให้ดียิ่งขึ้นไป ยกเว้นพวก Lore ของ เกมไม่ต้องแตก".
Every label and explanation outside the lore was read. Text only: no formula, number, odd, reward or saved value changed.

Words to use from now on (rarity and game names were replaced the same evening, see #104):
| Use | Not |
|---|---|
| เควสต์ · ออปชัน · บัฟ · ไอเทม · เรียลไทม์ | เควส · ออฟชั่น · บัพ · ไอเท็ม · Realtime |
| แผนที่ | แมพ, ด่าน (for a hunting map) |
| พลังกาย | สตามินา (a fighter's ST in the tournament is "แรง (ST)") |
| ระดับความหายาก: Common · Uncommon · Rare · Epic · Legendary · Immortal (#104) | แรร์, มหากาพย์, any Thai name for a tier |
| ของประจำตัว (from a monster) · ถ้วยรางวัล (achievement) | ถ้วยรางวัล for both |
| หัวหน้า | อีลิต |
| กันชำระหนี้ (the wallet) · กันเงินจ่ายหนี้ (the act) | กันหนี้, กันจ่ายหนี้ |
| ระบบเสริม | ระบบใหม่ |
| ความสำเร็จ | Achievement |
| ต่อเนื่อง, วันต่อเนื่อง | streak |
| จุดต่ำสุด / จุดสูงสุดของรอบ · ต่ำกว่า Floor | ก้นรอบ / ยอดรอบ · หลุด Floor |
| ซื้อครั้งที่… | ไม้ (his own term "กระสุน" stays) |
| ครั้ง (casts a day) · ปีกปัด (pinball) · แปลงฝึกปลูก | เบ็ด · ฟลิปเปอร์ · แปลงอนุบาล |

The handbook still explained the activities by their December rules (one wave a day, eight suspects, 24 puzzles). The sections กิจกรรม and กระดานภารกิจ now read the constants of `src/lib/activities/*`, so they follow the games.
Left alone: lore, stories, cards.json, rules and bots of Crystal Duel, the boards of the old activities (never shown).

## 102. Words he could not see (25 Dec 2026)
His words 14:42: "มองไม่เห็นตัวอักษร ฝากตรวจสอบทั้งหมดด้วย ว่ายังมีแบบนี้ตรงไหนอีกไหม" (the type filter of the Crystal Duel collection).
- Cause: the game skin says `color-scheme: dark`, so the browser paints an opened list black; the Crystal Duel page is cream and gave the list its dark letters. Every `option` now has its own ground and ink, one pair for light pages, one for dark ones.
- Same family, found by the scan: cream game pages in the night theme (tabs, deck editor and league had pale letters on cream) now carry `keep-day`; the accent card of the money pages is shaded so that white letters read on it, also at night; helper grey is darker on white pages; tier colours are lighter on the dark skin; green "ready" buttons are darker.
- `tests/dropdown-ui.py` measures it: money pages, Crystal Duel, activities, game pages, three themes. Lists need 4.5:1, words 2.9:1. A new light page inside a game needs `keep-day`.
- Figures, rules, cards and lore: untouched.

## 103. The replaced games are gone (25 Dec 2026)
His words 16:01: "ดำเนินการต่อได้เลย แล้วเดี๋ยวค่อย Merge Deploy ทีเดียว ตรวจสอบความเรียบร้อยให้ดีนะครับ", after the note that removing the old engines comes next.
- Removed: nine first-arcade engines (`lib/arcade` siege, boss, duel, dungeon, forge, garden, shop, caravan, ring) with their scenes, thumb code and lessons; the first boards of all ten activities (`CampaignBoards`, `CampaignsUI`, `HerbFishUI`, `Games2Kit`, `MiniGamesKit`, `GameBoard`, most of `ActivitiesUI`); how-to texts nobody could open. None of them could be reached: `lib/play` and `activity/*V3` took their place on 24 Dec and before.
- `Arcade.jsx` now plays three games: giant fish, sky shooter, pinball. `ActBoard` is a short list of screens.
- Kept on purpose: the rules in `minigames.js`, `games2.js`, `campaigns.js` and the actions in `rpg.js`, because old saves, records and town talk still read them; all pictures; the old tarot text (lore).
- The ticket shop was the last page still drawn sideways on a phone. It stands upright now, with larger letters, and says how many tickets are missing. Goods, prices, odds and limits unchanged.
- Two tidy-ups: no button inside a button in the starter decks, no React warnings in the page sweep.
- About 3,400 lines and 220 KB of script less. No save, reward or number changed.

## 104. English headings with a Thai line, in every game (owner, 25 Dec 2026, 18:27)
His words: "ใจผมอยากได้ หัวข้อ Eng นะ และคำอธิบายไทย สำหรับทุก ๆ เกม เพราะมันดูสากลกว่า แต่ส่วนอื่น ๆ ของแอปใช้ตามความเหมาะสมครับ", then "ดำเนินการทำทั้งหมดได้เลยครับ" to the list below.

**In the games**
- English, one to three words: game and activity names, menu, tabs, headings, stats, tiers, medals, words that pop up in play (PERFECT!, COMBO, PARRY!, YOU WIN!), short buttons (CONTINUE, PLAY AGAIN), and the names of gifts, towers, moves and stars. A Thai line stands under or behind each heading; a gift, tower or star says in Thai what it does.
- Thai: every explanation, how-to, talk and story; names of monsters, items, maps, tools and potions; buttons that spend money or things, so that nobody taps wrongly.
- All names live in `lib/gameNames.js` and `lib/gameRoutes.js` (`TAB_LABEL`, `TAB_TH`, `SUB_TH`). Never type a game name by hand. A heading is `<En t="Upgrade" th="..." />` or a card title "English · ไทย".
- Digital Gate: only its tile in the menu. Crystal Duel: page headings, tabs and tiers; the board, the rules and the card data are unchanged.

**Outside the games** Thai, with English only for words people really use (DCA, ETF, FIAT, GOLD). "Phase 2" is "ขั้นการเงิน 2".

**One word for one thing**
| Use | Not |
|---|---|
| EXP · HP · Lv 5 (badge) · เลเวล 5 (sentence) | XP · เลือด, พลังชีวิต · Lv.5 |
| ดาเมจ | ความเสียหาย |
| เทิร์น (a move) · เกม (a whole match) | ตา |
| ไม่สำเร็จ, with what to do next | ล้มเหลว, ผิดพลาด |
| กด a button · แตะ something on the screen (คลิก when a mouse is used) | คลิ๊ก |

- A text of three or more facts joined by "·" shows itself as a short list (`components/Dots.jsx`, used by every help box).
- `tests/check-words.mjs` reads the source in CI and stops a word outside the list, a tab without its Thai line, or a heading in the wrong language.
- Old log lines with "XP" still count (`weekReview.js`, `VaultRpg.jsx`). No formula, number, price, odd, reward or saved value changed.

## 105. Equipment shards from every game, without a daily limit (owner, 25 Dec 2026, 20:47 and 20:50)
His words: "ผมเลยอยากให้พวกเกมพวกนี้ เล่นแล้วมีโอกาสดรอปเศษ 1-5 สุ่มเอาเลย ยิ่งเล่นยาก ก็อาจจะได้เยอะขึ้น", then "ไม่ต้องลิมิตนะครับ ขึ้นอยู่กับความขยัน ถ้าขยันเล่นก็ฟาร์มเศษได้ และเด้งขึ้นมาให้เห็นด้วยตอนจบเกมว่าได้หรือไม่ได้".
- `lib/bench.js` `shardsOf`: only a won run. Chance by grade: C–D 60%, B 75%, A 90%, S 100%. Number by stage: lands 1–3 give 1–3, 4–6 give 2–4, 7–8 give 3–5; an S rolls twice and keeps the better. Endless runs and runs from an activity take the grade for the stage.
- A lost run gives none, so that losing on purpose is no way to farm.
- Things, potions and gear parts keep the harvests of the day (3 + habits, at most 8).
- The end card of every game shows it: "+4 เศษอุปกรณ์ · มีทั้งหมด …" pops up, or "NO DROP" with the reason. The stage page tells the range before he plays. `tests/drop-ui.py`.
- Money: raising a piece costs FIAT each try. Expected cost and value were compared: from Common about even or a loss, a piece that already is Epic can earn a little when sold dear at the stall. The number of pieces stays limited (hunt drops, parts), so this is no money machine. The Immortal rite still costs 5,000 FIAT a try.
- Fixed on the way: ENDLESS of the sky shooter and pinball counted as the stage of the furthest land and could give its stars. Stars already won stay.


## 106. The Games page split in two on his phone (25 Dec 2026, 21:20)
His words: "ในมือถือหน้ากิจกรรม แสดงผลผิดพลาดนะครับ", with a screenshot of the live page.
- Cause: the Digital Gate card, shown only to the owner's account, still asked for two columns from the page before PR #125. The new page has one, so the browser made a second one for the whole page and squeezed everything. With a job under way ("WAITING FOR YOU") it stood beside the strip instead of under it. It had been so since PR #125, on every width.
- Not found before because no test save had the owner's card. `tests/games-home-ui.py` opens the page with and without that card, with and without jobs, at five widths; it fails on the old code and passes now.
- Rule: a page that is a grid names its one column, and its children never bring a span of their own.

## 107. The Sunday card merchant: new cards more often (owner, 26 Dec 2026, 06:06)
His words: "ให้สุ่มเอาแต่การ์ดที่แมพที่เราไปได้มาขายพอ แต่อาจจะปรับเป็น มีโอกาสได้การ์ดที่ไม่มีมากขึ้น แต่ไม่ได้มากเกินไป".
- Only cards of maps he can enter: that was the rule already and is now checked (`tests/check-cardshop.mjs`), also for cards he owns from a map that is closed.
- `SHOP_NEW` 5% → 15% a slot: a card he lacks on about 56% of Sundays (was 23%), about 3 in four weeks (was 1). No guarantee: 20% with one sure card a week was offered and was more than he wanted.
- The draw used the date itself as the seed, so neighbouring Sundays came out alike (new cards several weeks in a row, then long nothing). The date is mixed first now. The gear trader in `lib/equip.js` still uses the old way; not changed.
- Kinds among the new ones (78/15/5, glowing 2), prices, five cards, one of each a week, drop odds: unchanged.

## 108. Town pages: pictures first, words second (26 Dec 2026)
Owner: "ข้อความมันเยอะ … ควรทำให้เห็นไอคอนของ และให้ความรู้สึกเหมือนเล่นเกม"; sample shown the same morning, then "ลุย และ Merge Deploy ได้เลย".
- One pattern for 13 pages (`src/components/town/`, shared parts in `Stage.jsx`, classes `tn-`): a living scene with the person who runs the place, goods as pictures with a price tag, one large card for the chosen thing, one button; the reason it cannot be pressed stands on the button. Long explanations are behind ⓘ.
- Sunday Market = gear trader + card merchant in one place: Town › Market Stall (first on Sundays), the card stall also in Collection › Cards, a note on Today while something is still for sale. Cards lie face down until tapped; which ones were turned is remembered in the browser only (`lq-turned-<date>`), nothing depends on it.
- Gear shows the change against what the wearer has on in that slot (the best among the members who can use it).
- Try before buying: pets and outfits on the hero, decor in the street.
- Services show one place at a time; the tab has a dot when an expedition is back or a manuscript can be made.
- Not touched: Overview, Economy, the list of townsfolk, prices, odds, limits, bonuses and saves. No PixelLab; five still pictures lost one stray speck at the edge.
- Checks: `tests/check-town-look.mjs` (CI) and `tests/town-ui.py W H tag [theme] [still]`, which buys on every page and compares the wallet with the price on the button.

## 109. The Sunday gear trader really draws how many pieces he brings (26 Dec 2026)
Owner: "ปรับปรุงเรื่องนี้ให้เกิดการสุ่มจริง ๆ … เริ่มตั้งแต่พรุ่งนี้เลย".
- The number (2 to 5) came from the plain date, so it stood still for weeks: 3 pieces until 31 Jan, 4 all February, 5 all March. The date is mixed first now, the same way as the card merchant (#107); both share `src/lib/seed.js`.
- From Sunday 27 Dec 2026. 2, 3, 4 and 5 come on a quarter of the Sundays each. Still the same on every device and not to be rerolled by opening the page again.
- Unchanged: 62/30/8, only maps with a 90% win chance, price 130 to 180% of the appraisal, no options. Which pieces come on a given Sunday is a new draw.
- `tests/check-geartrader.mjs` (CI) measures 2,000 Sundays.

## #110 Game juice in all ten games, and Pixel Grove pictures where we had none (26 Dec 2026)
Owner, 09:09: pictures that already work are not replaced, only what is missing is filled with Pixel Grove; and the ideas of the "game juice" page are used in many places so the games feel more fun.
- **Pictures:** 35 effect strips, with 19 workshop icons that had only been borrowed (things, potions, three weapons, three elements) and the five Town Projects. Files in `public/sprites/gv/`, sizes in `src/lib/gvSheets.js`. Source: github.com/goemon-labs/pixel-grove, CC0 1.0, made with AI; drawn once offline into PNG, their code is not in the app. Characters, monsters, stages and every icon with a picture of its own stay. An exception to "all art from PixelLab" (art/ART_STYLE.md), for these files only.
- **What a player sees** (`components/play/juice.js`, `arcade/paint.js`): foes die in the way of their kind (melt, crumble, soul, thrown away; a boss shakes, cracks and falls apart); a boss walks on in a short scene that stops the clock (a tap or a key goes on); foes of a new room drop in; ROOM CLEAR and other words are stamped; foes on fire, poisoned, frozen, stunned or asleep carry a sign; a red edge with a heartbeat when he is nearly down; coins fly to the purse; every skill, parry, guard break and finisher has an effect of its own; the grade is slammed on the end card and the number runs up.
- **Not changed:** rules, rewards, chances, difficulty, saves, Crystal Duel. The engines in `lib/play` and `lib/arcade` import nothing of it (`tests/check-gv.mjs`). During the entrance of a boss the game stands still, so no time is lost.
- Reduced motion: a dying foe only fades, no drop, no rain, no shake; the entrance is shorter.
- Tests: `tests/check-gv.mjs` (CI), `tests/juice-ui.py W H tag [games]` plays each game and waits for these moments.
- On the way: FLOOR/ROUND ran into the score beside it since the headings became English (#104); the place is measured now. The sky shooter said "คลื่น" where the others say WAVE.

## #111 What the hand does is what the game does: spear, sled, and the kinds of monsters in the towers (26 Dec 2026)
Owner, 13:42, after his first play of the juice round: the kinds of monsters in Tower Defense cannot be told apart, and the fighter he takes along should be his own hero; the spear in Blade Forge "hits but does not hit"; the sled's physics feel wrong, scenery is mistaken for obstacles, the way it is played feels odd.
- **Spear, the cause:** the stab was fixed from the first one or two units the finger moved (a wobble, not a direction) and then held for a quarter of a second, while the drawn trail went on through the thing. A simulated finger straight through the middle cut 29 of 100 times, the sword 100. Now the direction is read over seven units, the stab starts at the finger and the finger's own trail cuts too: 100 of 100, and across the arrow still 0.
- **Sled, the causes:** (1) letting go in the middle of a turn left it hanging: 48 of 120 such flips fell; now a turn that is more than a third done finishes itself, a shorter one swings back. (2) A jump held for a tenth of a second already began to turn. (3) A press just after an edge or just before the ground was lost; both count now (0.13 s). (4) The picture moved in steps of the rules, not of the screen, so the hill trembled; it is drawn between two steps now. (5) Ramps ended in a cliff of one metre; they have a slope to land on. (6) In the air it turned about its runners, now about its middle; springs on landing.
- **What lies in the way:** in five lands the same picture was scenery and obstacle (boulder, stump, skulls). Now red edge + striped ground + warning sign = jump; yellow or blue arrow = helps. Trees stand as shadows on the far hill only.
- **The brick wall to cling to is gone** (rails and springs in its place): it was the least sled-like rule.
- **Towers:** one picture, one colour and one name for each kind, over its head, at the way in, on a card when he taps a monster (what to use, what does not work) and in the side panel or bag. Both the stages and the endless game. The ice picture no longer covers slowed monsters. The hero is he himself in his outfit; the monster he raised still lends its power, so the strength is unchanged.
- **Unchanged:** rewards, chances, prices, saves, Crystal Duel. Stage difficulty measured with the same bots before and after: Blade Forge the same within a few points, the sled about the same on the whole, much easier in the desert (a good player without gear 19 → 94 of 100), harder in the forest (81 → 63).
- Tests: `tests/check-feel.mjs` (CI) plays with a wobbling finger and compares the signs with the rules.

## #112 Game juice, second part: six more shows (26 Dec 2026)

His pick from the list ("Game Juice 1-6"). All of it lives in `components/play/show.js` and only draws; no rule, reward, chance, price or save is touched. Calm mode: no slow motion, no shaking, no weather, nobody leaps in.

1. **Near miss:** a blow on the square he has just left (Delve), a rock or a chasm edge barely cleared and a bomb beside him (sled), six grazes in a row (sky): CLOSE!, a ring, and 0.2 s of slow motion, at most once in 1.4 s. The slow motion is the only thing here that a player can feel in his hands: it gives him a breath in the sled and the sky.
2. **Life bars:** the part just lost stays pale for a quarter of a second, then runs down; the bar shakes with the blow, a boss's bar more. In all games that have a bar.
3. **A boss at half its life:** its armour bursts, HALF DOWN! where the game had no word of its own, then it glows red in beats and smoulders. Once a boss.
4. **Treasure:** the chest in Delve pops up with rays, by how much was in it (four steps); shards on the end card shine blue, purple or gold by how many; the daily chest and forged gear shine by rarity.
5. **How a monster comes in:** a mark on the ground, then spirits step out of a portal, heavy ones break out of the ground, soft ones fall from above, the rest leaps in (Delve, Fling, Brawl). On the roads of the two tower games a portal stands open while more are to come.
6. **Weather by land:** petals, leaves, dust, rain, blown sand, snow, embers, dark motes with far lightning. Not in the sky and the pinball (it would hide shots and the ball), not in the arena under a roof.

Test: `tests/check-show.mjs` (CI), `tests/juice-ui.py`.

## #113 Round three of game juice: a kart race, the forge, the hunt, the pier (26 Dec 2026)
Owner, 17:06 to 17:22: the sled is no fun and its physics are not real, make a kart race of it; the hunt is idle and may only look alive, with a game to join for fun and without drops; the pier, the forge and every other game may take what fits from the game juice page. "ดำเนินการทั้งหมดได้เลย".
- **Kart Rush** replaces the sled in the same place (same stars, prizes, chances): heading and movement are two things, so a kart slides and drifts; eight tracks, five rivals, items, a new record table (best place and time cannot be compared with the old distance).
- **Blade Forge:** fire (colour of the steel), a bath that gives the blade its element, a name and a rack of the best six (to look at), rounds of their own (a log, a row of bamboo, a wall), Blade Rush, a beast whose red line can be parried. Difficulty measured before and after with the same bots.
- **Hunt:** wind-up, dodge, parry, last blow by weapon, crates, gems into the bar, weather. Nothing of a fight changes: the picture reads the finished fight. **Swarm** is optional and pays nothing, only a record.
- **Fishing:** cast by dragging back, nibbles, a ring on the float, pull against the run (a bonus only; catch rates measured the same), the catch held up, a grill. Assisted mode stays.

## #114 Round three: dungeon, towers, sky, pinball, arena, pot (26 Dec 2026)
- **Deep Dungeon:** crates, jars, an iron barrel (three blows), a locked chest whose key one foe carries, diggers, floors that crack after a step, belts, a fire on every third floor, the way so far and an arrow to the stairs. A floor never falls if that would shut the way out. On the way an old bug: the rocks of a boss could wall off the stairs for ever.
- **Tower Defense:** the shield of the gate (a tap in the last moment: nobody gets in, everybody is thrown back; a breath late still counts; the same enemy at most three times), diggers in the mine and the desert (they cannot be hit below ground), two mage towers side by side join by a current. The healing of the swamp boss fades each time, a fight in front of the gate could last for ever before.
- **Sky:** light and kick of the gun, a mark of its own for every kind of shot, chains, a beam that aims first, a ring that shows how long he cannot be hurt. **Pinball:** running lamps, a current from each seal to the sleeping boss, two small walls of crystal (a rising ball smashes through, a falling one bounces), a word before TILT. **Arena:** walls of crystal that may hide a heart or a sword. **Pot:** weight, a trail, a warning at the brim, the clock of a combo, PERFECT when a customer is served early (looks only).
- All new rules measured with bots before and after; the level stays within what chance does.

## #115 The garden by hand, and one show for every game (26 Dec 2026)
- **Garden:** till, sow, water until the soil is dark, pick the caterpillars, one sweep of the sickle. It runs the same action as the button, so cares a day, growth, scores and harvest are the same; "ทำให้เลย" and the keyboard skip it, a switch turns it off, leaving costs nothing.
- **Every game** (`components/play/juice.js`): the round shutter, READY GO (the rules wait), grey at a loss and a tap to go on, R or one button to try again, a gift flies into the bag and its number jumps, a new power stands on a pedestal with its name and use, the lines of the end card one by one and the grade last, stars one by one, the score of the arcade games rolls. Swipes a breath too early count in the arena of fists as they did in the dungeon.
- **Whole app:** big announcements and small notices wait for each other instead of covering one another. Money pages are as they were.
- Pictures from Pixel Grove (CC0) only for things we had none of: garden tools, parts of the dungeon, forge and track. PixelLab: 0.


## #116 Round four: what is left of the game juice page that changes how a game is played (27 Dec 2026)
Owner, 01:00 and 01:06: "is there anything left in Game Juice that makes the hunt or the activities more fun", then "all of it" to the seven points below. Rewards, chances, FIAT, GOLD, tickets, EXP: unchanged. Crystal Duel, Digital Gate, money pages: not touched.
- **Map Life (hunt, looks only, `lib/mapLife.js`):** a land is pale until 30 wins and the first fall of its boss have brought the colour back; every further boss brings flowers, up to ten. Read from wins that are counted anyway, nothing new is saved.
- **Swarm:** every 19 seconds something turns up in shuffled order: three powder barrels (touch, lead the swarm to them), a straw man the swarm runs to for six seconds, a great wave in the manner of the land. None hurts him. The swarm grows a little tougher for it. Still only a record.
- **Treasure Trail:** the end by hand (`DigHand.jsx`): dig two layers, crack two rocks, then the chest or an empty hole; shrine and seals lie under a stone with five bright spots. It runs the same action as the button when the work is done, so steps, answers and prizes are the same; leaving spends nothing; "ทำให้เลย" and a switch skip it. Code and culprit quests stay as they are.
- **Brawl** (Monthly Boss, Tournament, stages): hold = charge in three steps, let go in the gold moment = PERFECT; caught while holding = 35% more damage, held too long = out of breath. Rows of blows and held blows are worth about the same (bots).
- **Deep Dungeon:** the ghost is shy: it stands still while he looks its way and comes two squares behind his back; two gates lead to each other. A gate never blocks the only way (counted as a wall when a room is built and when a floor falls).
- **Monster Arena:** two touches of the bright spot in one flight confuse a foe (a boss needs three): its next blow hits its nearest friend. New gift Dizzy Star. Enemy blows are stronger in the later lands to keep the level.
- **Tower Defense:** three powder barrels beside the road, a tap lights the fuse, one can set off the next, new ones after every third wave; enemies have 9% more life for it.
- Pictures: shovel, pickaxe, rock, seal, shrine from Pixel Grove (CC0), where we had none. PixelLab: 0.

## 117. Four systems come alive: Town Raid, World Map, Expedition, Nightmare (owner 27 Dec 2026)

Owner: "ยังอัพเกรดระบบเกมไหนเพิ่มขึ้นได้อีกไหม" and, after the proposal, "ทำให้ครบเลย". No new FIAT or GOLD source, no change to a drop table, PixelLab 0.

- **Town Raid by hand** (`lib/play/raid.js`, `viewRaid.js`, `raidDay.js`, `RaidKit.jsx`): the guards fight every raid as before (`farm.defendRaid`, same drops). On top he may go in himself: his own street (land level, time of day, his real buildings), go left or go right, COUNTER when a foe lifts its arm, torch bearers go for the houses, a bell brings every standing house out to help, tower, front-line shadows and the guard stand with him, the leader of the land with a clash of arrows. A win drops equipment shards by the rule of #105 (stage tier = tier of the land) and marks the raid (`raid.hand`). Nothing in the real town burns. Without a raid it can be played as a drill. Raids are seen at the end of the street in the town scene until he drives them off or the day ends.
- **World Map** (`lib/worldLife.js`, `MapLife.jsx`, `IslandAtlas.jsx`): the team stands where it hunts, the expedition walks its road, closed lands lie under clouds, the hour of the day, badges for what waits today. A tap lists what can be done at the place, GO leads there. It pays nothing. `actState` moved from GameHome to `lib/actState.js` so the map and the game page cannot disagree.
- **Expedition** (`lib/expedition.js`): six letters in seven days, two answers each, none is wrong, never answered costs nothing. 36 letters (3 a land, 12 for the road). The most frequent way (กล้า, ใจดี, ช่างสังเกต) picks the keepsake: 24 pieces (8 lands × 3), looks only, no happiness, up to three stand on the street (`town.keepOn`). A second one of the same kind becomes another of that land. The 20 materials are unchanged.
- **Nightmare laws** (`lib/nightmare.js` NM_LAWS): one to four stars have one law each (Thick Hide, Swift Pack, Dark Magic, Heavy Blows), five stars change it every day. A law gives win points for the right stance and for a high stat of the party, takes a few for a wrong stance; neither right nor wrong is where it was before. Drops unchanged. Simulated with `tests/play/nm-law-sim.mjs` (average of all maps, normal / boss, old → both right): month 3 at 5★ 45/33 → 59/47, month 9 88/59 → 96/73, year 1 97/71 → 97/85; wrong stance never costs more than 2 points against before.

## 118. The moments between the games, and a game of hiding (owner 27 Dec 2026)

Owner: "ใน Game Juice ยังมีอะไรที่ช่วยให้แอปเราดูสนุกมายิ่ง ๆ ขึ้นไปอีกไหม" and, after five points were proposed, "ลุยให้ครบและ merge deploy เลย". No new FIAT or GOLD source, no change to a drop table, PixelLab 0.

- **A land opens** (`LandReveal.jsx`, moments kind `land`): over the world map to the place, the fog bursts, who lives there steps up as dark shapes, the boss last, then the name. Lands already open are written down silently the first time (`landsSeen`), so nobody sees eight scenes after the update. On money pages it is the small card.
- **Town talk** (`TownHome.jsx`, `lib/mood.js`, `sfx.voice`): lines are written letter by letter (Thai vowels and tone marks never alone), a tap finishes the line, the next goes on. Every villager has a voice of its own; it is heard in the first talk after coming in and whenever he taps, the talk that runs by itself stays silent. What a line feels like is read from its words and floats over the head, in the talk and in the street; without talk somebody feels something now and then.
- **Handing a quest in** (`QuestRite.jsx`, `lib/hearts.js`): the villager takes the things one by one, stamp, heart, reward, a new sheet, then the wheel as before. Hearts are counted from the quests already recorded (`npcQuests`), so the past counts; guild contracts and the heist add to `farm.hearts`. 1, 3, 6, 10, 15 good turns are the five hearts; a full heart gives one piece for the street (six pieces, looks only, same street places as the keepsakes).
- **The evening feast** (`DayFeast.jsx`, `lib/feast.js`): from 18:00, by itself once a day after 19:00 on the town page and only if something was done. Counts kinds of things, never amounts of money, pays nothing. `farm.today` counts games and quests of the day.
- **Moonlight Heist** (`lib/play/sneak.js`, `viewSneak.js`, `heist.js`, `HeistKit.jsx`): hiding instead of fighting. Push a little = tiptoe, far = run and be heard, let go = under a basket, tap = a coin that draws them away, from behind = out cold. The bright part of a cone is exactly as far as the guard would notice him now. Chased, the door stays shut. The fourth floor is the den: the boss sleeps on the chest and wakes when it is lifted. Eight laws of the lands, 13 gifts (3 melted). The floor takes the shape of the screen (3 × 5 blocks on a phone, 6 × 4 on a wide one). It stands beside the ten games with a card of its own and no stars, so star totals and harvests stay as they are; a win drops shards by #105. Bots: running straight in wins about 70% in the meadow and under 10% from the fifth land on, a planner wins nearly always in the first five lands and about 75% in the last.

## 119. The glowing ones move like the others (owner 28 Dec 2026)
- 123 glowing monsters get their own attack and hurt poses (`mon_<id>_glow_atk`, `mon_<id>_glow_hurt`). They are made from the poses we had: every place of a pose is matched with the resting picture, and the same place of its glowing twin gives the colour. No new art was bought.
- Three glowing pictures had see-through bodies (wisp, frog, hydra_jr); the body is closed now, still and moving.
- The poses are loaded when a glowing monster shows up, not with the other strips at the start.
- `mirrorMon('goblin_glow')` answers like `mirrorMon('goblin', true)`. Before, the games that ask with one name drew some glowing monsters looking away from the party.
- A glowing monster that wins stays glowing after the fight; before, it turned plain.
- Town siege board: a wave of three large foes stood on the front slot and took the tap; taps pass through them now.
- Claude and Codex share `PROJECT_STATE.md`. Codex reviews and does not write; only the owner merges.

## 120. A pixel blow, and everybody sits by the fire (owner 28 Dec 2026)
- **The blow** of the hunt and the battle scene is drawn in hard pixels: sickle, star and splinters, ring and cracks in the ground, dust. Own painter `scripts/pixfx.mjs`, baked to 21 strips (`node scripts/bake-px.mjs`, 35 KB); the app only plays the strips. Codex advised strips over drawing live on the phone, not fetched at the start.
- Colour: element of the weapon, else fire; mage fire, ranger jade, healer gold, shadows void; in the battle scene the colour nearest to the weapon tier. Weapons with a blow of their own (hammer, spear, twin, staff) keep it and get the burst, the ground and the dust.
- Gone in full motion: soft light, thin ring, white screen at a critical hit, white squares at a kill. Reduced motion looks as before.
- **Camp:** the hero sits in all 30 other outfits (ranks 2 to 6, 16 shop, 4 birthday, 5 graduation; before, he stood). Drawn by GPT in the owner's ChatGPT after our own strip and outfits, brought to 64 px in the colours of each outfit. A new outfit without a strip fails `tests/check-blow.mjs`.
- Looks only: no rule, reward, chance or time of a fight changed.

## 121. Big games, part one (28 Dec 2026, owner: "ดำเนินการให้ครบได้เลยครับ")
Aim: bosses no longer look alike everywhere, the scenes are not empty, and the world answers to a blow. Rewards, drop odds and stars unchanged.
- **Big bosses:** eight, 128 px, five poses (stand, wind up, strike, stagger, beaten), `lib/bigSheets.js`. `paint.actor` takes them by itself from 84 px on, in every game.
- **Monster Arena:** while one flies, a tap calls a friend: the flight turns to him and both go on (TEAM UP). Once a shot. Foe life x1.4 keeps the wins where they were. Painted floors for the eight lands.
- **Brawl:** every foe has a BALANCE. Blows, broken guards, parries and close dodges wear it down; then he kneels for 2.8 s, taps are free, one swipe is the CRUSH. From the second round on he may gather power: quick taps stop him, or a blow falls that no guard holds. Life x1.4 against it (measured with 24 bouts a cell before and after). Sixteen painted stages, tall and wide.
- **Tower Defense:** two towers on offer instead of a random one on a random place; he drags his choice where he wants, on a twin it melts at once. Same waves reached by the bot as before. 31 tower pictures, three steps of each kind and one for each of the ten branches, in both tower games.
- **Town Raid:** a counter in the last 0.27 s (gold ring) launches the foe down the street and bowls over the row. A slow hand wins a little more often by luck (last land 1 % before, 12 % now without a town, the town lifts it to about half as before); prizes of the raid do not grow with it.
- **Crystal Duel, looks only:** eight tables, upright and wide: every townsman at his own, the league on its stage, visitors at the one that fits their deck. `src/lib/duel` untouched.
- Pictures drawn by GPT in the owner's ChatGPT after our own sprites, brought to one pixel grid. PixelLab 0. Fetched when needed, not at start.

## 122. Big games, part two (28 Dec 2026, same order)
Every game got one thing to do that no other has. Rewards, drop odds and stars unchanged; bots reach about the same results as before.
- **Swarm:** a dash lights his feet for 2.3 s; coming back to his own line closes a ring and all inside go up.
- **Deep Dungeon:** a push sends a crate sliding: it strikes the foe in its way (3), fills a hole, or stands as cover against arrows and charges. Two to four empty crates a room, without gold. A crate that cannot slide breaks as before.
- **Shadow Skies:** a boss carries four guns instead of two. Each one lost means fewer shots; all gone, he hangs open for 4 s and takes double. Mission parts 2 and 3 became 3 and 4.
- **Potion Pot:** handles tilt the pot, everything slides to that side. One at the start, two at most, one back every six drops.
- **Kart Rush:** five drivers with habits (ram, wall, dash, trick, ace), the shape of the kart shows which.
- **Blade Forge:** where he hammers most gives the blade its form: Straight, Crescent, Cleaver, Leaf, each cuts in its own way.
- **Crystal Pinball:** a held flipper catches a slow ball, letting go shoots along the swinging line. Once every 9 s.
- **Moonlight Heist:** the bag weighs (slower, louder), half of it is lost when caught, a hollow in the ground keeps it. A golden figure on every floor but the den.
- **Giant Catch:** the fish makes for a rock, a swipe the other way pulls it off; too late and the line tightens.
- **Crystal Duel, looks only:** the menu is a card duel room (every opponent at his table, the start button between the two players), 15 packs, five rank medals, status badges, red backs for the opponent, faces that change with the match, 31 big leader pictures. `src/lib/duel` untouched.
- Pictures by GPT in the owner's ChatGPT, one pixel grid. PixelLab 0. Fetched when needed.

## 123. A step up is told by somebody, not by gold rings (owner 28 Dec 2026, 16:10)
The owner disliked one effect we had used in fifteen places: a gold column with rings (`gv/levelupglow`). It is gone, picture and all. One event, one clear picture:
- **A level gained** (hunt, battle scene, the full screen level card, Swarm): a guardian maiden of our own design rises over the hero, rings her bell and flies off in feathers. She also comes when he gets up again in Brawl and in the towers. No rings or rays are laid over her.
- **A tower goes up** (both tower games): two builders hammer in front of a covered scaffold for .85 s, the old tower stands meanwhile, then the cloth falls and the new one shows. The rules do not wait: it keeps shooting. In the endless game the picture changes with every second step; a pennant marks the steps between, and each step is a little larger.
- **Other places:** key rises over his head, light falls out of the open door, coins for a rich chest, a splash for the largest herb, the gift itself in Town Raid, petals in the garden, hammer sparks in Crafting, builders for Town Projects, hearts for a new pet, small stars for new clothes.
- Reduced motion: one still picture of the maiden, no builders. Codex advised on layering, steps that follow quickly and calm mode. Pictures by GPT, PixelLab 0. Looks only. `tests/check-rise.mjs`.


## 124. One game, one door; a hunt that travels; things that turn (owner 28 Dec 2026, 18:21 and 18:35)
The owner still saw games inside games, asked whether the hunt can be more fun, and what had become of 2D → 3D. He approved the whole proposal, the removal of the old boards and the release.
- **Five jobs are modes of their games** (`lib/activities/modes.js`, `components/play/ModeCard.jsx`): Siege = three nights in Tower Defense, Monthly Boss and Tournament = fights in Brawl, Treasure Trail = dives and four doors in Deep Dungeon, Craft Orders = three blades in Blade Forge. One run a day, saved before the end card; three starts a day; the team can go instead for less. Tickets, caps, medals, weekly locks, upgrades and records are unchanged. Their seven old screens are deleted. Runs that were open go on; what was made of an old order counts, an order already finished keeps its medal.
- **Places:** Herb Garden is in Town, Mission Board in Adventure › Camp, Swarm is a card on the Games page, Town Raid in Town. They open no game of their own; the best Potion Pot and Kart Rush run of the day helps them. The hunt page has ONE button.
- **Receipts:** `act.settled` holds every paid run and milestone. The merge of two devices keeps one action a day, never mixes two runs (a new month against an old one), and keeps EXP, tokens and tickets both devices earned for different things, inside the caps. Found by Codex.
- **Two devices, one ledger (`lib/receipts.js`):** every reward and purchase in tickets leaves a receipt (`missions.js` `claimTickets`, `spendTickets`) with what it really brought. The merge first agrees on purchases (one the shared tickets cannot pay, or the shop does not allow, is taken back as a whole on every copy), then plays the receipts of both sides once each from the shared copy, paying what waited in the weeks somebody opened the app. A side written by an app from before this change has no receipts: then the older rules apply as a whole. `tests/check-devices.mjs` plays three devices and a server at random.
- **The hunt** stays idle, same drops, same odds: three places a land (16 pictures by GPT), tracks and a shadow before the boss, five poses and a blow of its own for every boss, moves for two of the party, people of the town, a camp fire, monsters that quarrel, a shower, and the best four moments (~15 s) after time away. `huntRoad.js` knows no game data.
- **By hand, if he likes** (`huntPlay.js`): on the whole screen any button leads the hero (hit, guard, jump); nine seconds without a hand and the team goes on. It never touches a result.
- **Solid things** (`lib/turn3d.js`, `Turn3D.jsx`, own code, no library): equipment, gear, trophies and materials, the league medal, new achievements, card packs, the daily chest and all towers turn where they are opened. ply2d stays for the cards: it gives one thickness, these need a round tower and a thin sword. Not for monsters and people.
- PixelLab 0. `tests/check-modes.mjs`, `tests/modes-ui.py`.

## 125. Digital Gate: a hand in every blow, three lands, things that fall, a town at work (29 Dec 2026)
Owner: "ทีนี้ Digital Gate … คุณจะทำและแก้ไขตรงไหนบ้าง" → the proposal, five parts → "งั้นลุยเลย". Region 4 waits until he has played this.
- **Saves of two devices** (`lib/dg/ledger.js`): what can be counted is kept as rows, one writer each, what happens once has a key. Coins spent on one device no longer come back from the other, a weekly request keeps its count. `tests/check-gate-save.mjs` plays thousands of random stories of three devices.
- **A fight stands on the ground where they met, and everybody is inside the picture.** The camera, the trees and the size of the field follow the screen (`zoomOf`, `halfOf` in `Field.js`). Centring was done with `translate`, which every blow overwrites: figures jumped half their width at each hit. It is `transform` now.
- **His hand is in every blow.** The foe winds up on the field and comes, running or shooting, over a chalk line: GUARD (button, Space, a tap anywhere) on the line sends it back. On the partner's turn four corners close on the foe: a move flung or tapped in that moment counts how well it was timed. Automatic and "รอคำสั่ง" stay. `engine.js` is untouched; because everything can be answered, foes hit 1.22 times as hard and stand 1.06 times as long (`HAND`), so a boss is won by a middling hand 83% of the time (73% before), 57% by a poor one, 95% by a good one, 33% without a hand as before (simulated). The engine asks for the guard after it has counted the turn, so the blow in the air is the one announced before (`orders.js` incoming): until 29 Dec eight kinds of foe never offered the guard.
- **An order that cannot be paid yet waits**, it never reaches the engine: that was the freeze of "รอคำสั่ง". One word for the partner and one of his own can wait at the same time. The helpers act alone.
- **Every attack leaves its own mark**, armour breaks into plates, a new form is built up from the ground. No rings, no glow in a fight.
- **What each land asks** (`lib/dg/deeds.js`), one of each every four hours, nothing piles up: forest = read the prints, choose the way they point, come up from behind (grass hides, eyes have a side, AMBUSH = energy +1); coast = fetch the crate, turning the tide on the way; snow = carry fire over the ice, a torch lasts the shortest way plus two slides. The partner digs something up now and then (20 minutes). All of it stays inside the Gate: no FIAT, no GOLD.
- **Loot** is his at the win; it only falls, bounces and flies into the bag (`Loot.jsx`). New gear shows what gets better or worse against what is worn; a rare piece turns as a solid.
- **The town**: people carry what they found to the wagon (three at a time), old partners come in through the gate with a load when a round is ready, two of them hammer before a house opens. Shows never decide a number.
- Pictures (marks, shield and plates, loads, wagon, tracks, fire): GPT, our own designs. No Digimon was drawn or sent. PixelLab 0. `tests/dg-deeds-ui.py` (needs the private packs), `tests/check-dg.mjs`.

## 126 · Digital Gate: the city on the roofs (region 4, 29 Dec 2026)
- Owner: "ตรวจให้ผ่านและ Merge Deploy เลย จากนั้นดำเนินการภูมิภาคถัด ๆ ไปได้เลย". Every land plays its own way; this one is **gliding**.
- **The wind** (`src/lib/dg/wind.js`, pure): between the roofs is only air. Fans blow a straight lane; pushing on at the edge steps into it, he hangs on his kite, is carried along and steers sideways. Out of the wind he sinks and stands again where he stepped off: nothing is lost. A hand wheel turns a fan to its next lane; where two winds cross, leaning into the other one changes over. A tap on another roof flies there if the wind goes that way.
- The positions of the fans are not saved (asked Codex): a map starts as it was drawn. `tests/check-dg.mjs` proves for every map and every position of the fans that no roof is a trap, that everything can be reached, and that from every landing the whole roof can be walked. Flights in the test are real ones, at 60 and at 20 pictures a second.
- Five maps, steps 32–41, three side stories (one a race over the roofs), a deed every four hours (`tail`: five pieces of a kite's tail, caught in the air), two houses (post office: a letter a day; kite loft: 12% faster on foot), two sets of gear, three hats, a costume, seven wild ones and a boss.
- Numbers from the simulation (real engine): the boss is won 77% of the time with a middling hand (part 3: 53%, average of all bosses 83%), never without touching anything.
- A later part shows only what this app knows: the step is read through `stepOf` / `END`, a save from a newer app no longer breaks the page.
- Pictures (roofs, props, fans, houses, icons, costume, hats): GPT, our own designs. PixelLab 0. Story, names and letters stay in the private pack (`lq/part4.json`).

## 127 · Digital Gate: the last four regions (5 to 8, 29 Dec 2026)
- Owner: "เหลือกี่ภูมิภาค ทำให้ครบและ Merge Deploy ทีเดียวเลย ทำให้สนุกนะครับ ใช้ GPT ให้เต็มที่". Released together with region 4. Story steps 41 to 77, 22 maps, 28 wild ones, four bosses, twelve side stories, eight houses, eight sets of gear, twelve hats, four costumes. Every land plays its own way:
  - **5 the factory** (`lib/dg/works.js`): slow belts can be walked, fast ones only ridden; hand levers turn belts round, one lever may turn several; steam hammers strike on one beat (up, a striped warning, down). Whoever is hit or falls stands again on the last firm floor, nothing is lost.
  - **6 the village of two times**: one press (button, Q) and the same place is long ago; brambles and broken bridges of now are not there then, flower beds of then are not there now. What stands in the other time shows as a thin shape. No flip into a wall or the water. Two variants of one map through the path the tide already used (`maps.js` build, marks `now` / `then`).
  - **7 the library of mirrors** (`lib/dg/light.js`): beams run along the cells, mirrors stand in two ways, a bookcase is open as long as its crystals are lit; a wild one standing in the light is dazzled and can be taken by surprise. A door behind which there is no machine also opens from inside.
  - **8 the night train**: the car leans in the curves (a bell and an arrow warn), trunks slide from wall to wall and push him; the other cars bring back wind, two times, belts and hammers. The story ends here.
- **Data first** (asked Codex): one pure file a region (`src/lib/dg/lands/r5.js` to `r8.js`), laid over the tables of `maps.js`, `world.js`, `deeds.js` when they load. The screen reads the road of the story from them (who, gate with something to bring, trail, foe), there is no new `if (step === 50)`.
- **Zones** (`lib/dg/zones.js`): a map is cut into floors one can walk, for each time and each set of open doors; rides join them, levers and mirrors change them. The same search finds the way for a tap (it rides by itself, as far as the belts go now), the arrow (it names the first lever or mirror only after 25 seconds), and the test that no state of any map is a trap.
- **Moving things and a tap:** sent somewhere, he waits on firm floor in front of a hammer or a trunk until the way is clear, then runs. The clock of a map stands still while he talks, fights or reads. Nothing of the machines is saved.
- **What each land asks** every four hours: gear parts picked off a running belt; an old photograph (painted from the map as it was) whose place he finds and takes again; one beam through three crystals (always solvable, never solved at the start); three suitcases to the lamp of their colour.
- **The town is half as big again** (42 rows): eight new places for houses, four roads out. People far outside the picture are not moved in the page.
- Houses: rest house (things grow back 30% faster), workshop (better odds at the smith, shown there), photo room (a picture a day: EXP and bond), tea house (meals last 3 fights longer), observatory (guarantee one win nearer), book house (EXP +10%), dining car (+2 shards of light a win), home (bond +1 a win). All inside the Gate: no FIAT, no GOLD, drop odds of the main game untouched.
- Numbers from the simulation (real engine, no gear worn): bosses of 5 to 8 are won 89, 79, 71 and 70% of the time with a middling hand, never without touching anything.
- Wide pictures (nine, GPT) open a land in the talk; all props, grounds, houses, icons, hats and costumes: GPT, our own designs, no Digimon and no people sent. PixelLab 0. Story and names stay in the private packs (`lq/part5.json` to `lq/part8.json`). `READS` = 8: an older open page does not write over a save of this one.
- After the review and the play test: `start.js` decides where the game opens again (machines, doors and the time as at first, never in a wall or without a way out, all maps). `clear()` walks the whole way in advance with the movement of the loop; while going he looks again until the last firm step. Deeds keep their own state over the maps. The watch takes a step of up to 30 px when something stands there in the other time (`flipSpot`). The arrow leads to people who live only in the other time.

## 128. Digital Gate: the first three lands and the town up to the later ones, and the pictures still missing elsewhere (29 Dec 2026, the owner: "งั้นเริ่มจากส่งรหัสมาให้ผมก่อนครับ เดี๋ยวผมไปกดให้")
- Look: 72 new props (GPT, six sheets) and small ground marks, about 260 things laid by hand-made wishes and a fitter that keeps ways, arrivals, people and finds free (`decor.js`: DPROP, DECOR, MARKS). Old good pictures stay. Scatter trees keep their old places; none grows on a rail or a new thing.
- Land 1, hand car (`rails.js`, pure): old rails with a switch on edge, stream, fork and deep. On the beat (0.62 s) a push is worth more; the way he points at is taken at the switch; heaps of logs need 185 px/s, rubble 290, every knock loosens a heap (x0.6), so nobody gets stuck. Three clearings behind thorns are reached only by car (chests c53, c54, c55). No step of the story lies there. While riding there is no contact, no exit and no hiding; he cannot get on with a crate or torch.
- Land 2, bubbles: when a wheel lets the sea out, up to five bubbles come up one after the other in the wet sand within reach, 4.6 s each. Shells for each, one more when all are caught. Own keys (`map:clam0..5`) with the ordinary time to come back.
- Land 3, snowball (`snowball.js`, pure): pulled back like a slingshot, far on ice, short in snow, grows, bounces. Ice pillars and targets give things of the land; wild ones it hits are dazed.
- A wide picture opens lands 1 to 4 as well (drawn before, never shown), one neutral line each in the code.
- Other games: hurt pose of all 20 shadow soldiers (they shake when a blow gets through), big pictures of the mates and of what the hero wears in the skill cut-in of the hunt, five town projects and the Academy, eight GOLD collectibles instead of emoji, the daily chest and the ticket chest open in six frames. The reward popup has a drawn frame and ribbon for each rarity (iron, sapphire, amethyst, gold) in place of the glowing box and ring. No rule, price or drop changed.
- Nothing new in the save but flags `car`, `ball`, three chests and node times. PixelLab 0.

## 129. Hunting by hand, round one: a town and a forest one walks through, turn-based fights, crafts that use things up, one quest book (30 Dec 2026, the owner: "การเล่น ก็อยากได้ Turn Base แบบพวก Final Fantasy แต่อยากให้มันลึกหน่อย … ต้องไม่หนีจากระบบเดิม", "เควสทุกเควส ทั้งเกมเชื่อมกัน", "งั้นก็จัดมาครับ ร่วมมือกับ Codex ได้เลยครับ")
- Idle stays what it is: a helper with stamina as its ceiling. Hunting by hand needs no stamina and has no limit; how much one gets depends on diligence. Whoever does not play loses nothing.
- Maps (`lib/walk/lands.js`): the town and three maps of the forest. One system for all lands; the other seven come later as data. Everything on a map is checked to be reachable, and the way north is open with every gate shut.
- Fights (`lib/walk/fight.js`, pure): strength comes from `winParts` of the idle hunt (power, stance, relics, abilities), so there is no second set of numbers. The line shows who acts when, every monster tells its next move, shields break by weak points, a break lets a friend act at once, four states and eight joint moves, mana shared by the team. Timing taps help and are never needed. Simulated: ordinary packs are won by any bot, the boss at even strength by 12% of those who only strike and by 92% of those who guard and heal.
- Even fights (default): a team much stronger than the land is held near it, same drops, EXP x1.5. Full strength can be chosen; a pack three times weaker falls in one stroke from behind.
- Drops: the tables of the idle hunt through the same function, without gold shards. EXP per kill 50% for the first 60 a day, 25% to 150, then 10%. A tireless bot makes 86 to 101 kills an hour in the forest (packs come back after 25 to 35 minutes, boss 40).
- Crafts (17, six makers): nearly all are used up out there, cannot be sold or taken apart. 60 to 100% success; a miss eats a quarter to half of common materials only, +15 points, the fourth try works. Three-day things go through the one ceiling of `econFx`.
- Quest book (17 quests and the town works): the walking town and the ordinary pages show the same list and call the same function. No FIAT, no GOLD: a few equipment shards, hearts and field things. Old quests (story, weekly, merchant, guild contract) appear in the same list with their own rules.
- Saving (`lib/walk/receipts.js`): everything paid or taken is one receipt with an id. Two devices that hunted apart keep both hunts, the same pack is paid once, a craft both together cannot pay is undone as a whole. 4,000 random stories of three devices agree.
- He who stands before the boss himself holds it back from the idle team for that time.
- Pictures: houses, landmarks, plants, icons by GPT in the style of the game; ground, trees and people were there. PixelLab 0.
- Two devices, also for the idle hunt: bag and stall of equipment merge piece by piece (`mergeGear`): gone on either is gone, found on either stays, a piece one device moved or worked on is as that one left it. Before, the newer device's whole bag won.
- The full screen of the idle hunt is now called "ดูทีมล่าเต็มจอ", so it is not mistaken for the hunt by hand.

## 130. The fight by hand, second round: four commands, moves of their own, monsters that think (30 Dec 2026, the owner: "เวลาถึงเทิร์นใคร คนนั้นก็จะมี Attack Defend Skill Item", "ปรับเมคานิกการคิดคำนวณให้มอนฉลาดขึ้น", "มอนแต่ละตัวก็ควรจะมีสกิลเฉพาะตัว … คอยปั่นป่วนเรา", "ลอง 1 กับ 2 และ Merge Deploy ก่อน")
- Commands: ATTACK, SKILL, DEFEND, ITEM at one fixed place, below them wait, same again, stance, retreat. A finger resting on a command shows the line of turns as it would be (`preview`). Things from the bag still cost no turn, two a fight.
- 32 skills (16 new), learned at level 1, 3, 5, 8, 12; one carries 3, from level 4 four, from 8 five. Own mechanics: courage (hero), a song that lasts until she is hurt (Luna), changing the element (Pyre), one trap (Finn). DEFEND is half damage and a gift of his own, not twice in a row. What protects never multiplies: the best one counts.
- Habits (`points` in fight.js): beast, pack, sly, commander. Points, then chance in proportion, so nothing is sure. The target is always shown; the sly ones hide their move until ten of them were beaten, a scouting arrow or the notebook.
- 15 moves that are only theirs, each with an answer told on the screen. Being slowed twice before a turn hardly counts; nobody loses two turns.
- Team finish once a fight: two monsters open at once, or a lone elite or boss broken for the second time. The relay can be kept as two mana.
- Balance: monsters got a little more life for the new tools. Boss at even strength, simulated without timing: strikes only about 5%, the strongest blow every turn about 30%, guarding and healing about 70%, looking one step ahead nearly always; defending all the time wins nothing. Drops, EXP, kills an hour (about 100 at most) unchanged.
- Not in it, planned third: elements against weak sides, the other seven lands. PixelLab 0, icons by GPT.

## 131. The fight felt in the thumb, ways out one can see, eight lands, and sounds for the whole app (30 Dec 2026, the owner: "เอาแบบนี้แหละ", "ควรทำมินิแมพวงกลมไว้ด้านบนขวา", "ผมไม่รู้จุดวาร์ปไปอีกฉากอยู่ตรงไหน", "ตอนสู้เสร็จควรมีท่าดีใจ … และเพลงฉลอง", "ทำ Sound ขึ้นมาใช้ในหลาย ๆ Action ของแอป", "ทำแมพที่เหลือกับมอนที่เหลือมาได้เลย", glowing ones at night "ใช่ครับมันเก่งขึ้น")
- **Why he could not leave a map:** the way out was a strip of 46 px under a header of 52 px (or 12 px behind the HP bar), and nothing marked it. Now: the camera keeps clear of both bars, every way out has arrows on the ground and a board with the name of the next place (grey with the reason while it is closed), a tap on the board walks there, the strip is wider, and the round map (`radar.js`) shows it as a wedge on its rim. `MAP` opens the place in large.
- **The beat** (`beat.jsx`): during a blow the lower panel becomes one big button and any place of the screen counts. Three grades: late or none, GOOD (+10% / 25% less hurt), PERFECT (+20% / 40% less). Wind-up, hit stop, flash, camera leaning in; heavy moves wind up longer. Two real faults mended: the late half of the window never counted, and the ring sat on the monster under the thumb. Wider or off in Bag → ความยาก; a training post in the town costs nothing.
- **After a won fight** the four cheer in poses of their own (our own pictures) to our own short tune; a tap goes on.
- **Eight lands, 24 maps** (`worlds.js`), 120 monsters with moves of their own (`monsWorld.js`, written with Codex): flying, digging, mirrors, screens, shared pain, gathered strength, riddles (four bosses ask for commands in an order), six ailments, three elements against weak sides. Mud slows, wind pushes, ice slides, vents warn before they blow, shadow doors jump. World: west meadow → desert, north forest → swamp → castle, east mine → snow → volcano.
- **Glowing ones** appear at night with the same odds as in the idle hunt, cards that call them included, elites and bosses too. Everyday monsters: 25% more HP, 12% more attack, a thicker shield (×1.2). Elites and bosses are strong already: 12% HP, 5% attack, the same shield (a shield of their own when they announce their great move). Drops of a glowing one as before.
- **Balance, careful player without taps:** packs 87–100%, bosses 45–95%; with 70% good taps bosses 92–100%; strikes only at most 28%. Drops, EXP steps, no gold shards: unchanged.
- **Things that use the new loot:** 12 recipes (oils, soup, whetstone, boots, veil, cloak, ration, two cloaks, survey, firefly lantern, the lantern of eight lands) and 15 quests, all without money. A quest or recipe shows once its land is open.
- **Sounds** (`sfx.js`, `appSounds.js`): one place listens to what he himself records, ticks, pays, trades, throws away or gets refused; one sound for one act; a sync or an automatic record is silent; not inside a game; one switch in Settings. The earlier rule (money pages silent until he turns sound on) is replaced by his words of today.
- PixelLab 0. About 180 new pictures by GPT from our own reference sheets, tiles recoloured from our own.

## 132. While he hunts himself the idle hunt and the camp wait (30 Dec 2026, the owner: "ผมเข้าไปล่าไม่ได้ เพราะมันกดตั้งแคมป์ไว้ พอปลดตั้งแคมป์ Idle มันก็ออกล่าทันที", "ถ้าผมเข้าไปเล่นเอง ระบบล่า idle ต้องไม่ทำงานสิครับ")
- **One party, one place.** The four who walk with him are the same four, so nothing else moves meanwhile: `farm.walk.on` is a lease of 30 minutes, renewed by the page, 3 minutes once the page is hidden, ended at the door (`lib/walk/lease.js`). When it ends the clocks of the idle hunt, the rest and the jobs of the camp are moved on by the time away: nothing is made up for, nothing is lost. A crashed phone costs at most the 3 (30) minutes.
- **The camp no longer closes the door.** Breaking camp was never needed, so nothing starts to hunt by itself. On the Hunt page one card says what the party does while he is away: Idle or camp. A third state ("neither") was proposed by Codex and left out: it would be a camp without its good sides.
- **Bosses and elites come by count, shared with idle.** Boss after 30 wins of the land (as ever). Elites used to come back after 25–40 minutes only, now after 15 wins as well (not sooner than 10 minutes). What is left stands under the round map.
- **"เก็บบอสไว้ให้ผม"**: idle leaves up to 2 woken bosses per land for him and takes the third. On by itself once he has fought by hand, a switch turns it off. Nothing is lost: gold shards fall from every monster alike.

## 133. Costumes: 24 sets for the whole party, looks only (30 Dec 2026, the owner: "ทำชุดคอสตูม … ไม่มี Status อะไร … ให้ทุกคนในตี้เป็นธีมเดียวกัน ใช้ขยะหรือของที่ดรอปจากมอน … พร้อม Fiat", "ทำให้ครบ 24 เซ็ท", "เอาพวกที่ดัง ๆ มาเป็นแรงบันดาลใจ")
- **Own designs, kinds of story as inspiration.** No name, character, badge or look of an existing work; everybody is drawn grown up, the beach set is modest. A school of magic and star knights were redrawn once because the hero's glasses and scarf looked like somebody known.
- **No numbers.** `lib/costumes.js` is read by pictures, sounds and talk only; `tests/check-costumes.mjs` fails if a rule of fights or money reads it. The bonus of an outfit bought with GOLD stays while a costume is worn over it.
- **Price per piece** by land: everyday / elite / boss trophies, two materials, FIAT. Meadow 21/2/1, 6 each, 120 … shadow 42/4/2, 12 each, 420. A whole team in the meadow is about 270 wins, in the castle about 520, all 96 pieces about 9,700 wins and 23,160 FIAT; idle wins count as well. Three sets per land with different materials, so no trophy is waste. No GOLD, no chance of failure, no source of FIAT.
- **Paying** is one receipt per piece (`cos:<set>:<who>`), things and FIAT together: the same piece on two devices is paid once, and when both spent the same things one piece is undone with its money. Trophies leave one by one from the largest pile, the last of a kind goes last.
- **Worn everywhere** through one resolver (`heroStage.js`: `heroSheet`, `sitSheet`, `bigPic`): strips with the frame counts of the usual ones, so no scene had to learn anything. The Digital Gate keeps clothes of its own.
- **All who fight in one set** and win by hand: a call and one of six short tunes of our own (`team_*`).
- Pictures: GPT from our own four figures, 16 poses a sheet, cut to 64×64 with a palette of its own per person. PixelLab 0.

## 134. Things fall to the ground, EXP runs into the bars, and the walked maps live (30 Dec 2026, the owner: "ตอนมอนตายอยากให้ไอเทมตกพื้นและเราเดินไปเก็บเอง … เดินชนมันก็เด้งเข้ากระเป๋า", "ควรมีฉากสรุปรายละเอียด EXP", "มันดูไร้ชีวิต เพราะไม่มีบรรยากาศใด ๆ", "งั้นเริ่มทำทั้งหมดเลยครับ")
- **Paid first, shown after.** The receipt is written at the moment of the win, before the cheer; what lies on the ground is the show of it (`components/walk/loot.js`). A closed page loses nothing, what still lies there when he leaves the map comes along with one line. Pieces land only where he can walk to, never under his feet, and are drawn over the colour of the hour so that they are seen in the evening grass. Rare ones keep bouncing and have a sound of their own.
- **EXP:** lights run from where the monsters stood into the four, the bars in the lower panel fill during VICTORY, level by level. Everyday packs have no window any more, not even for a card or equipment (a golden line instead). An elite or a boss gets a page: EXP of each, turns, PERFECT, shields broken, hardest blow and by whom, quests that moved, what fell; the things pour out after it. Achievements wait until fight and page are over.
- **The hour** (`lib/walk/sky.js`): the clock of the whole app, four looks that flow into one another over 20 minutes, also while he walks. Before, the walked maps knew night or not night only, read once at the door.
- **Weather** comes from the clock alone, so it is the same on every device and nothing is saved: rain now and then in the town, meadow, forest and swamp, snow in the mountains, embers and ash in the volcano, drops in the mine.
- **Life** (`components/walk/life.js`): light on the water, waves of wind, smoke, clouds, mist, rays, warm light under lamps, windows and flames that shine through the dark, and 20 to 94 creatures a map that go about their day by the hour and flee when he comes near. Townsfolk take a few steps and hum. Quiet sounds of the place. The pictures of the creatures were there already, in the idle scenes only.
- **Looks only.** No rule reads the hour of a map or its weather (`tests/check-sky.mjs`). Glowing monsters at night as before.
- **Cost:** all light is drawn in two small pictures of 2×2 art px and laid over once each, creatures sleep outside the picture, a slow phone drops rays and half of the flakes by itself. Without a graphics chip at phone density a frame takes about as long as before this change.
- **Creatures move their legs and wings** (31 Dec): 20 strips of four pictures each (`wl_*`, 40×40), painted from our own creatures. The two mills have a body without sails and a cross of sails that turns round its hub, faster in a gust; with quiet motion the old still picture stays.
- **After two reviews:** the walk's lease is shared safely between two devices, camp cannot be changed while he is out, the clock of the idle hunt is moved once only, leaders are counted from one shared number, tailor receipts are never forgotten and FIAT of an undone receipt comes back, loot is picked up only by walking near it.
- **Two devices, closing check:** a worker's clock always comes from the device whose work was kept; the last eight ended walks are remembered; of two ends of the same walk the device that heard of him last is right. Before two copies are merged the clocks of each are brought to the walks both know, then the clock that is further on counts (idle, rest, every worker), so nothing done and paid is done again. 5,500 random stories in `tests/check-lease.mjs`: never early, nothing lost, half an hour late at most when he starts again on a device that had not heard yet.

## 135. The press is felt, the walk can be zoomed, HP and fires count, one menu for the walk (31 Dec 2026, the owner: "ตอนกดให้ตรงจังหวะ มันดูไม่ออก … อยากให้มันรู้สึกอะไรสักอย่าง", "ซูมออก ซูมเข้า", "HP มันกลับมาเต็ม … ยาไม่มีประโยชน์", "กองไฟ … อยู่แค่ 3 นาที", "กระเป๋าไอเทม ของสวมใส่ อัพสเตตัส ยังไม่ได้ออกแบบ"; tried out in chat, "ลุยได้เลยครับ")
- **Press** (`beat.jsx` told, Stamp, kick): the grade is shown the moment he presses, at the thumb: gold and a hard knock of the screen, green and a light one, red with "too early" or "too late", the marks frozen where he pressed, a sound of its own each. It lasts 520 ms, outlives the pad and never holds up the fight. PERFECT and GOOD over the monsters are gone. Quiet motion: no knock. Android shakes in the hand, iPhone browsers cannot.
- **Zoom** (`stage.js` steps, nearer): far, middle, near; the middle is new and the default, near is the old one. Two fingers, wheel, + and -, two buttons under the round map; kept on the device (`wk_zoom`). Fights frame themselves.
- **HP** (`lib/walk/hurt.js`): the 12% after each win are gone. Measured before: they were not the main reason; mana is new in every fight and Luna heals for free, so a careful player stood at 90% anyway. Now a part of the blows taken (28% meadow to 5% volcano) stays as a wound that skills cannot heal, only food, medicine and fire. A careful player needs a rest after 7 to 8 packs in the first three lands and 4 to 5 in the later ones (simulation, `tests/check-hurt.mjs`). A wound counts from the next fight on, so the balance inside a fight, bosses too, is as it was.
- **Never stuck:** the town heals free, an hour away from the walk heals too, they get up with half of their HP after a defeat. Running away heals nobody any more (it lifted everybody to 10%).
- **Fires:** three minutes, first time on a map free, again for 2 wood or 3 everyday remains of the land, paid by a receipt together with the healing. Out: still the place to travel to and to wake at; to travel away the fire must burn (else the free trip to town and back would make it worthless).
- **Menu** (`Menu.jsx`): Bag (healing shown before use, choose who, three quick slots, materials and what they are for), Gear (best gear for all with a list first, slots, compare, the gear bag of the Party), Growth (stat points, skills), Battle (moves, beat, difficulty). A better find shows a line with "wear it". Sheets of the rest of the game open above the walk.
- Drops, odds, prices, idle hunt: unchanged.
- **After the first review:** the outside door does not bring the hurt to town (he goes on where he stands), a fight that is closed half way keeps its wounds, an hour with the phone locked counts as rest, a fire whose fuel two devices could not both pay is out, a piece of equipment that two devices gave to two of the four is worn by one, medicine is not used up on the well, the frozen marks stand where the press was graded.
- **Two devices, on purpose:** when both spent the same fuel without having met, the unpaid fire goes out but the health it gave stays. It is worth two pieces of wood once; taking it back could eat a medicine used since. Place, HP and wounds come whole from the device that walked last.

## 136. The Homestead: his own land replaces the garden page and the pond (31 Dec 2026)
Owner: he does not enjoy the garden and the fishing as pages. Since there are maps now, he wants to buy land beside the town and do it all himself. His three answers: selling stays inside the weekly ceilings; from round 2 on only shadow soldiers outside the hunting slots will work; the old pages are replaced. Genre only: own map, art, names and rules.
- **Rules** `src/lib/land/` (pure), state `farm.land`: squares he has touched (`c`), what stands (`b`), goods (`g`), numbers that only grow (`n`), receipts of picked plants and orders (`rc`), orders (`o`), gifts of the day, level of the house. One deed function (`deeds.js`) for the view and the save. Materials, herbs and dishes of the game's other bags go through the receipts of the walk (`ld:` class).
- **Crops:** 12 vegetables (3 minutes to 3 hours, three of them bear more than once) and the 50 herbs (their old hours were kept in the first draft; since #137 they grow like the vegetables). Dry soil grows at half pace, rain wets for an hour, nothing dies. Two wishes while growing, compost and a companion beside it make the quality: 1, 2 or 3 pieces.
- **Income:** vegetables count into the 90 FIAT a week of the herbs, fish 80 as before. Orders give materials, seeds, compost and every third time a heart, never FIAT, without a limit (15 minutes of rest for each neighbour).
- **Kitchen:** 12 dishes go into the bag of the walk (they heal wounds and mana), made from crops and fresh fish; no failing.
- **Fishing** on the spot: three shadows, cast in front of one, strike when the float dives, hold to pull, let go while it runs; a warning half a breath before a run. No daily number of casts any more. Which fish may bite is the same draw as before (`herbFish.js`), 50 kinds in 5 waters; the learning EXP and tokens keep their weekly caps. A new kind or a record goes into the box, the rest becomes fresh fish for the kitchen. Also in the town and five lands (`fish` in `walk/lands.js`, `walk/worlds.js`).
- **Moving in (first draft, replaced by #137):** plants of the old plots move with the hours they still need and the yield they had earned (`activities/garden.js` is kept for exactly that and compared with the old engine: 1,000 plots, no difference). Fish, tanks, flowers, books, upgrades, magic bait and rare seeds are the old ones. Whoever had fish or flowers finds the tank house and the greenhouse standing.
- **Two devices:** a square, a thing, an order belongs to the later hand. Every deed that moves goods or FIAT is one receipt of the walk (`ld:` + what and where), counted whole or not at all when two devices meet: what it takes, what it gives, the money. What it had put on the ground goes with it (`land/merge.js`): an unpaid building, a floor, a plant from a seed that was gone. A sale beyond the week's ceiling does not count and the goods come back; one fish is sold, filleted once; one building of a kind is paid once. 700 stories of two devices balance the books in `tests/check-land.mjs`.
- **After the first review:** the first visit keeps what he had brought home from the walk, two first visits are one, a clock set back opens no ceiling and no gift, broken or newer saves are read without a crash, a book over the fishing has the keys.
- **Gone:** GardenV3, GardenHand, FishV3, Pier, their tests and pictures. `openAct('garden' | 'fish')` opens the land. The idle hunt goes on while he works.
- Drops, odds and prices of the hunt, FIAT and GOLD sources: unchanged.
- **After the second review:** sales under a ceiling are remembered beyond their week, the oldest receipts are forgotten only after the land has read them, a receipt of the shared copy that was undone is taken out of FIAT and ceiling too, a sack given back needs the sack that was spread, a fish back in the box needs the fresh fish it was made of, a daily gift is known by the day's record, an order counts when one of its tries counts. A phone still running the app of before: what it picks in the old garden is not picked again on the land, what it sows there later comes as a seed. 1,500 stories of three devices and a server.
- **On purpose:** a practice plot of the old garden (it gave nothing) gives one herb, once, when it moves in; there are no practice plots on the land, and at most three such plants exist.

## 137. The living Homestead: herbs as crops, animals, pond, den, barracks, Collection, warp stones (31 Dec 2026)
Owner (12:37 to 12:42): herbs are to be grown exactly like the vegetables, what still grew in the old garden is not wanted any more; then the animal houses, the soldiers' house, the monster den, the fish pond and one Collection; and a stone on every map to warp between them, awake after the first visit ("just exploring it once counts").
- **Herbs:** 5 minutes to 4 hours (common 5–20 min, uncommon 25–60, rare 90–150, epic 180–240), own pictures for four ages of all 50, companions, cares, compost and stars like vegetables. One list of 62 seeds opens by the number of pieces picked. The weekly ceiling (90 FIAT, vegetables and herbs together) and the three herbs a day in the hunt are unchanged, a seed never costs less than one poor piece sells for. Plots of the old garden are cleared at the first visit, also when an old app sows one later; herbs in the bag, books, fish, tanks and upgrades stay.
- **Animals** (`land/herd.js`): hen, duck, sheep, cow; fed, then ready after 1 to 3 hours, collected, hungry again. Strokes and collecting raise hearts, hearts give two or three pieces. Nobody falls ill or dies. Eggs, milk and wool are never sold for money: dishes, orders, feed and cloth (2 wool = 1 cloth).
- **Garden pond:** up to 16 fish of the box swim outside, they are not used up; fed, they give fresh fish every two hours. The aquarium stays as it is.
- **Den:** up to three monsters of the Monster Arena live on the land; once a day each of them may be cared for with a sack of feed: bond +3, the same hearts the arena uses.
- **Barracks** (`land/crew.js`): only soldiers outside the hunting slots and missions. One deed each every 45 seconds, whether he looks on or not, at most eight hours at a time; 3, 5 or 8 of them by the size of the house. They water, pick, sow the same again (buying seed only when he allows it), feed, collect, clear ground. They give no care, so his own hands bring the better harvest. Hours in which a soldier fought are not worked afterwards: the shift is written down before a slot or a mission changes.
- **Collection** (`land/book.js`): fish 50, vegetables 12, herbs 50, animals 4, dishes 24. A third, two thirds and the whole of a page give compost, feed, seeds, rare seeds and one statue that cannot be made or bought. No FIAT, no GOLD.
- **Kitchen:** 24 dishes, twelve new ones with certain herbs, eggs and milk. Herb tea had done nothing in #136; fixed.
- **Warp stones** (`walk/warps.js`): 26, one a map with the town and the Homestead. Awake after the first arrival (older saves: a camp fire, a beaten pack or something found there tells). Free, without a limit; the level a land asks for still counts. Warping into the town or home heals like walking there.
- **An order does not change under his hands:** what a neighbour may ask for is fixed when the last wish ends (`knows`).
- **Two devices:** each sheet of the soldiers is one receipt with everything it used, fed, picked and found. When the server already has sheets this device does not know, those count and go first, and the ones worked out here fall away as a whole: goods, marks on the ground, finds of the day; one long sheet (he was away) is worked again. Else this device's count, up to the first that the goods of both cannot pay or that lived on something refused. A bed sown by a soldier here and by hand there is paid once. While he looks on, two steps (90 seconds) are one sheet; 240 sheets are remembered, six hours of looking on without meeting the server. An animal and the pond are fed once and collected once a round (`r`), whoever does it. A deed by hand that a counting sheet had done first is undone. 900 stories of three devices balance the books; every plant, meal and egg must have been paid for (in 4 of 4,000 one seed or meal differs; never FIAT).
- **After the first review of this part:** what the pond gives is settled at the feeding; a fish lives in one place (the tank goes before the pond); the den remembers the day of care when a monster comes and goes; finds of a day belong to that day's hours; a new order to the soldiers does not change the hours before it; nothing can be done while the party is between two stones.
- **On purpose:** soldiers collecting do not raise an animal's hearts, only his own hands do.
- **Indirect income, said plainly:** orders and the soldiers bring materials, and materials can be sold at their old prices in the bag as before. Each neighbour rests 15 minutes between two orders. No new source of FIAT or GOLD.
- Drops, odds and prices of the hunt: unchanged. Pictures: OpenAI (15 orders), PixelLab none.

## 138. Eight repairs of the money pages (31 Dec 2026)
The owner agreed to the audit of 29 Dec ("แก้ให้เรียบร้อย", 31 Dec 16:22). No record is changed by the update; old answers are asked about, not overwritten.
- **Tax, parents:** their number (`parentCount`) and their health premium (`parentsPremium`) are two fields. An old value of 1 to 4 stays the number; a larger one counts for nothing until he says what it is.
- **Tax, what is left:** life and own health share 100,000, and the saving is the difference of two whole calculations, bracket by bracket. It says that the lines cannot be added up.
- **Tax, whose insurance:** a health premium of a parent goes to the parents' line, a life premium of theirs deducts nothing. The table shows all eight steps.
- **Regular payments:** a dollar payment waits until this device has a real rate, then it is written by itself. The chosen day is kept (`day`), so the 31st goes to 28 Feb and back to 31 Mar; the 30-day line follows. A payment that has already slipped to the 28th stays there until he picks the day again.
- **Portfolio, today:** a lot bought during the day counts from the price paid, one bought after the price was made counts nothing yet. The day is New York's for what is traded there.
- **Hidden balances:** dollar amounts, brackets, typed fields.
- **Social security:** the ceiling is 10,500 from tax year 2569 on (wage ceiling 17,500), 9,000 before (his yes, 31 Dec 17:14).
- Tests: `tests/check-money.mjs`, `tests/money-pages-ui.py`.

## 139. One world: the town grows, true maps, games at people, the land joined, the hunt by hand deeper (31 Dec 2026)
Owner (16:22): the minimap and the map look poor, the land must be joined with the old world, the activities can be played at people of the town, and what matters most: "when I raise Land the town should really change"; also his land and the hunt by hand deeper. Yes to all five rounds, one release (17:14).
- **The town** (`walk/town.js`, `townArt.js`): 60×52, one lasting layout with 18 plots, the hall, makers and places of play; only what is around them changes from Land 1 to 5 (dirt and wood; stone road, wheat, mill; walls, gates, banners; canal, bridges, clock, boats; crystal lamps, white stone, airship). What he built stands on its plot in its level and is built and raised there; raising Land is a scene of a few seconds. Prices, buffs and limits are those of the Town page. An old place in the town falls back to the square.
- **Maps** (`mappic.js`, `radar.js`, `MapSheet.jsx`): painted once from the real ground and the real things, kept (fourteen of them); round map, big map to drag and zoom with pins that show the way, and the island of all lands.
- **Games at places** (`PLACES`, `PLAY_WITH`): thirteen places and the makers open every game of the Games page over the walk; the walk sleeps meanwhile and he stands where he stood. The Games page stays. No place needs a building or a hired hand.
- **The land joined:** eight plants and two animals come from the lands he hunts in by hand (`farFinds`: 16 of 100 packs, then 8, always from an elite or boss; the same on every device), three seasons by the calendar (a fifth faster, never slower, the season of sowing stays with a plant), a workshop of five machines, eight more dishes, a contest every day in the town with four rosettes, selling at the merchant, the oven of the bakery, orders handed over in person, neighbours who come over and wait, two more who ask from Land 3 and 5.
- **The hunt by hand:** a marked quarry a day in every land by three tracks (24 names), old stones with a riddle a day (only one order fits, 24 pages of story), two parts to break off every elite and boss, six paired moves (TEAM fills by combos, relays and broken parts), 24 evenings at the fire (two of them then strike 5 to 15% harder together), riding the monsters of the arena with a saddle sewn from yarn and hide.
- **Money:** no new source of FIAT or GOLD. Workshop goods, prizes and quarries pay materials, seeds, things of the field and hearts. Weekly ceilings 90 and 80 as before. A quarry pays like one more pack of its kind. Idle hunt, odds and drops unchanged.
- **Two devices:** a batch taken out belongs to the batch filled in, a medal to an entry that counts (every medal once a day), a tracked quarry and a gate to their own day, houses built apart both stand and both cost, a demolition that does not count gives nothing (`townMerge.js`).
- **After two reviews of Codex** (7 and 9 findings, all repaired with tests): also a fight that runs over midnight pays what was fought, he steps aside when a house goes up where he stands, a dodged paired move answers no riddle.
- Tests: `check-town-walk`, `check-land-town`, `check-deep`, more in `check-land`. Pictures: OpenAI, PixelLab none.

**After the third look (31 Dec, evening).** The third review ended early at the reviewer's usage limit. It had found two points about the money of a town plot when two devices meet: a house could stand for free when its payment met a farm sale, and the check read the saved adjustment as if it were the balance. Both are repaired: the money of plots is taken out of both sides, settled once per plot, and put back (`plotMoney` in `townMerge.js`). Tested, not reviewed again.

**Two faults found in play.** (1) Holding a button over a monster that parts in two (ice slime, lava slime and others) broke the page: the look ahead named the new half on the turn line before it stood on the field. The look ahead now names only who is there, and the line skips a stranger. (2) On a wide screen the picture followed the hero while a finger drew a row of path stones, so the row ended one square short. The picture now stands still during a drag.

## 140. One account for every house of the town (31 Dec 2026)

Codex's closing check of #139 found two more ways in which two devices could disagree about the money of town plots: the same house pulled down on two devices could give its stones back twice (the log of the demolition was lost at the meeting before), and two houses built and pulled down again on two devices were paid once. Reason: the money was worked out from the change since the shared copy, and a plot that is empty again shows no change.

Now every building has a number (`u`) and one account. While it stands the account is on the plot (`f`, `g`); pulled down, it is closed and kept in `town.gone`. Two closings of one house are one closing. Pulled down on one device and raised on the other means pulled down, and the raising is not charged. Two houses on one plot: the later one stands, the other was never built and costs nothing (`v`). No rule asks which device is newer, so the order of the meetings does not matter. Prices, the 30% that comes back and the limits are unchanged. An app from before is understood (its log says what was pulled down).

Tests: `tests/check-town-plots.mjs`, 4,000 random stories of two to four devices, also with answers of the server that get lost.

Codex's look at this: the two stories are settled; three more, all with one device still on the app of PR #154 (live for about two hours). One is repaired (a closed house left standing by the older app is paid as it stands). Two stay as known limits, because the older app does not write what is needed to tell: both devices raise **and** pull down the same house, one of them on the older app (the raising is charged twice); and a house built on the older app whose upload lost its answer and which is pulled down before the next meeting (it may come back). Both end as soon as every device has opened the app once.

## 141. Letters that can be read in every theme (31 Dec 2026)

His report, with a picture: in the house of his land the names of the skills were dark on dark cards. Reason: the windows of the land and the walk are always cream with dark letters, and the skill cards are borrowed from the game pages, which turn dark in the night theme. The night theme can come by itself in the evening; the windows had only been looked at in the day theme.

- The skill cards stay in daylight on the land (`keep-day`).
- `tests/contrast.py` reads the real pixels behind every text, on light and on dark ground, through the whole length of a window. The older check only looked for light patches, so dark on dark passed. All windows of the land, the walked town, field and fight, every page of the game and the money pages were read with it at night, the game also in the day and minimal themes, the land and the walk also at 1920.
- Also repaired: white letters on pale green and amber labels, choices not taken that faded too far (`is-off`), ways out on the big map that lay under the pins, the button of the Collection in the house.
- Rule: a new window is looked at in the night theme as well. `tests/land-contrast-ui.py` is the lasting test for the land.

## 142. Languages: one place that really teaches, from zero (1 Jan 2027)

Owner's wish of 1 January 2027: usable for real learning, as easy as for somebody who starts from zero, helpers that can be turned off, a level he can choose, an exam that tells whether he is ready for the next step, no speaking (devices differ too much), listening with the voices of his own device.

- One full-screen place (`src/components/learn`) in place of the sheet with four tabs. The first page has one button: the sitting of today (3, 15 or 30 minutes). The sitting holds old words that are due, letters, a new part, the ear, sentences and the mistakes. The old free practice stays behind one tile.
- Beginning: from zero (five minutes that teach before they ask), a short placement (at most 20 questions, "I do not know" allowed, answers that can be guessed by yes or no come last), or a step he picks. Chosen and proved are kept apart: choosing a step marks nothing as passed.
- A lesson is four short parts. Nothing is asked that was not shown before. The next day a check of five questions; 70% gives the lesson and its EXP once, as before.
- When a word comes back is worked out with FSRS-4.5 (own code in `memory.js`, compared with the published package, the weights are theirs). The old boxes are kept beside it and never rise faster than before, because GOLD for 100 learnt words hangs on them.
- The exam of a step: 32 questions that stand in no lesson (8 each of ear, reading, words, sentences), 26 right and at least 6 of 8 on every side. Three papers without a repeated question. A choice counts only after "next". Passing opens the next step without EXP. Failing takes nothing away and offers ten minutes for the weakest side. After seven days 12 questions ask whether it stayed. Simulated: a guesser never passes, somebody at 60% in fewer than 1 of 100, at 90% in 85 of 100.
- Without a voice for the language, listening becomes reading, the exam has 24 questions and says that the ear was not measured. The same way out stands under every listening question for the moment when he cannot listen (on a train, or nothing is heard); it lasts until he says that he can listen again. The exam lets him try the sound before it begins.
- Exam questions (1,536), 64 stories and 2,151 example sentences were written by GPT to our order, checked by machine (form, one key, every sign with its reading, no sentence from a lesson) and read in samples. No native teacher has read them. The texts never claim a CEFR, JLPT, HSK or TOPIK level.
- Two devices that both learned something are now merged (`learn/merge.js`): before, the later one won and the other's words were lost. The lessons are saved only over the copy they were merged with, like the game; a word of his own that he throws away leaves its id (`gone`), so it does not come back from the other device.
- The phone's back button walks back inside the place. Two taps in quick succession do not run into the next button.
- The academic names stay as prizes of the town; the texts say so.
- Listening is measured only after the device was heard to begin to speak; when it refuses in the middle of an exam, the ear leaves the paper.
- Tests: `tests/check-learn.mjs` (116,000 checks with simulated learners), `tests/check-vocab-sync.mjs` (the saving itself, a server and three devices), `tests/learn-ui.py` (the whole walk with every screen read by the pixel).

## 143. Reading a fight and playing with one hand (1 Jan 2027)

- The owner assigned this branch to GPT, including edits, with the release script to merge and deploy after checks. The even cap, EXP multiplier, full power and one-stroke win stay as they were. No new difficulty badge.
- Each leader and boss has a protective target and a faster way to finish. Aimed blows deal 65% to the body. A lit part takes ×1.5. Breaking it in time interrupts the move, pushes the turn back and opens one +30% hit. A phase move can be interrupted once and returns weaker. Breaks queue their follow-up blows behind phases. A shield lost with a part still opens a relay. Cuts follow the original sprites through their poses. The same 32 pixel icons appear on the buttons, monster sheet and shelf.
- Six pairs share signs. Other packs rotate the lead and favour missing stamps so every species can be read. DEFEND stays available when the sign asks for it, even on a relay. A correct answer gives one mana or one +25% hit. Two other actions separate signatures. The sphinx allows five commands.
- Wins record keepsakes and up to three distinct answers per species. Both books merge by union, including saves from older clients. They give no prizes or power.
- Read above the controls, hold to preview, choose targets on the field or by button. Short landscape screens put commands to one side. The device remembers the chosen hand. The timing bar replaces the sign at the measured top of the field. Summons get space for their HP bars beside the leader. The caller starts under the sign with its target selected. Letters match the turn order, HP bars and buttons. The available answer is highlighted.
- Across 412 packs on 24 maps, basic attacks left 46.5% HP, rising to 52.1% without signatures. Careful play kept 77.5% HP and won 95.6% of packs and 90.6% of bosses. Reading signs kept 85.6% HP. Safety first gained 9.9 win points. Median commands matched main at 22 basic and 17 careful, an estimated 24.9 and 20.8 seconds at double speed.
- The part check in `check-deep` now verifies changed moves without the old stat penalties. The notebook check in `check-walk` samples four seeds because the new opener sometimes leaves only two wolf actions. Its accuracy threshold stays the same. `fight-hud-ui.py` checks both hands and themes at four sizes.

## 144. Pet pickup on the walk (1 Jan 2027, 21:54)

- Use the equipped pet and its existing growth pictures. Forage missions reserve a pet for the mission board only. Its walking role continues. Pickup starts on and the device remembers the switch.
- Training raises speed, carrying capacity from one to four pieces, and reach for nearby gathering nodes. Use the same gather action and cooldown. Chests, seedlings and discoveries still need a press.
- The win already put the drops in the bag. The hero and pet share one list of pictures. The pet takes the nearest first, saves rare pieces for last and skips the run under reduced motion. Leaving never pays again.
- The existing screen walk switches pickup off to keep testing manual collection. The new walk checks the default, a trained cat, the run and return, the bag and reduced motion. No reward or test threshold changed.
- Keep the pet to one side of the party’s trail and route both legs around obstacles. Wait for the nearest ordinary piece if it lands later. Path checks cover six directions and all 96 gathering sites.
- The first medal hid the entire pickup on both screens. Use the existing board signal to queue celebrations through delivery, the count and the open bag. The screen walk checks the medal still appears afterwards.
- Keep the pet clear of trees at the south edge. The bag icon marks the delivery point. A visible exit carries its own direction arrow and its tap area moves with the label to clear the hero.

## 145. Walk review after the screen tests (1 Jan 2027)

- A fatal counter ends the monster’s action before any follow-up effect. A stopped phase retries its own move with the current part damage. A relay can answer a guard step in the Sphinx trial. The ambush message uses the first turn on the line.
- On first sync and clean pulls, keep the permanent pages from every available copy. Repair missing pages through the existing revision check. The rest of a clean pull stays exactly as the server sent it.
- Use the bag’s rarity for drops. Show each pickup count before the equipment offer, merging matching pieces. The offer gets its full time when visible. Tests cover all seven reports without changing any balance thresholds.

## 146. Closing after victory and reading the next move (2 Jan 2027)

- Flush a pending local save on hidden or pagehide. Both use the usual write for all items. A second event with no pending save does nothing.
- Two different wins can record the same first break. Keep both receipts and one entry on the shelf.
- Toad King waits two actions after a stopped call. A broken claw or horn weakens an open trial too. Refresh the answer after a stance or item change. Use the fight's move order for the next line on the HUD.
- Added regressions for all six reports, including canvas text at four sizes. No balance thresholds changed.

## 147. Walk lint and screen edges (2 Jan 2027)

- Phone screenshots showed a clipped weakness label at victory and a message over the Red Ring exit. Keep hit text within the field and measure the message with the existing observer so the exit and its tap area move together.

## 148. First sync and the last blow (2 Jan 2027)

- On first contact, reconcile unmatched hunt and gather receipts and their rewards. Keep the existing save choice for everything else. Write a win and the party’s condition before playing the last hit, including one-stroke wins.
- A trial keeps five commands. If one attack type is gone, use the remaining basic attack for unanswered steps. A skeleton’s return replaces its shield, so the blow that felled it still answers the original shield. Draw the extra shield on glowing monsters.
- Keep the pet’s unfinished deliveries in the pickup queue through a fight or map change. Common gear goes with ordinary drops. Use the requested pitchfork sentence in the book and a short version during combat.
- Restored the original lint configuration. Bind browser APIs in the walk modules that use them. Added regressions for the eight reports, including a screen check during the last boss hit.
