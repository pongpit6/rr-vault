# Activities V3.1 — Phase 0 audit (14 Dec 2026)

- **Spec:** `LifeQuest_Activities_V3_1_Claude_Handoff.md`. It was uploaded by the owner and is not in the repo.
- **Baseline in the spec:** `7c10d08`.
- **Branch base:** `main` @ `dca50e7`. That is PR #88 and includes:
  - the 8-tab menu (#85);
  - the card dragon split and icons (#86);
  - buff countdowns (#87);
  - one Bangkok clock (#88).

## 1. What runs today (V1, not V2)
The spec says "use V2 §x" for every game. The repo never got V2: every engine below is the first version. Phase 2–6 therefore build the V2 rules from the appendix and the V3 additions together.

| Game | Engine today | UI today | Save keys (under `rpg.data.farm`) |
|---|---|---|---|
| siege | `campaigns.js` `siegeWave/siegeState` — 3 days, one placement + one wall a day, hidden strength roll | `CampaignBoards.jsx` `SiegeBoard` (GameBoard 960×540) | `camps.siege`, `campLast.siege`, `campLog` |
| boss | `campaigns.js` `bossDay/bossState` — 3 tactics, 70% truthful tell, HP 100 | `BossBoard` | `camps.boss` (`paid`, `gotTk`) |
| trail | `campaigns.js` `trailState` + `minigames.js` `huntCase/huntClues` — open a clue or guess a monster | `TrailBoard` | `camps.trail` |
| cp | `games2.js` `CP_STAGES` (24 = 8 maps × 3), `cpPlay`, album cards, 3 tries/day | `ActivitiesUI.jsx` `CardPuzzleBoard` | `cpFight`, `cpTries`, `cpuz` (medals) |
| tourney | `campaigns.js` `tourneyMatch` — rock-paper-scissors ×3 rounds, coin flip on ties | `TourneyBoard` | `camps.tourney`, `champ` |
| craft | `campaigns.js` `craftState` — shape/polish/fine, 60% random fine | `CraftBoard` | `camps.craft` |
| board | `missions.js` `KINDS` forage/caravan/trade, `EVENTS`, `resultOf` | `MissionBoardBoard` | `missions`, `msLog` |
| garden | `herbFish.js` `plotState`, `careCard` quiz (one question a day) | `HerbFishUI.jsx` `HerbGarden` | `herb` (`plots`, `inv`, `found`, `sold`, `equip`) |
| fish | `herbFish.js` `pondCast` + `judgeCast` — one swinging-marker tap | `HerbFishUI.jsx` `FishPond` | `pond` (`fish`, `dex`, `pity`, `day`, `tank`, `pen`, `nursery`, `sold`, `cooked`, `pts`) |
| merchant | `merchant.js` XP Lv0–10 + `rpg.shopSell` (Lv10: 20 of one trophy at +15%, once a day) | `CampaignsUI.jsx` `MerchantScene` | `merchant` (`xp`, `shopDay`) |

**Shared pieces:**
- **Tickets:** `missions.addTickets` (30/week).
- **Seeding:** the same FNV+murmur `hash/rnd` is in `missions.js` and `campaigns.js`.
- **Weekly period:** `town.weekKey` (Monday 00:00 Bangkok since PR #88).
- **Daily period:** `bkkDate.todayBkk`.
- **Saving:**
  - All writes go through `rpg.saveFarm(f)`, which saves the whole `rpg` item.
  - The store is local-first (IndexedDB) and syncs to Supabase by item revision.
  - There is no server authority. Receipts protect against double taps and reloads, not against edited local data.

**Legacy one-sitting games** in `games2.js` (`wsRun`, `ceRun`, `kdRun`) and `minigames.js` are no longer in the hub. They must not pay again.

## 2. Presentation today
- **`GameBoard.jsx`:** a fixed 960×540 field scaled to the screen. On a portrait phone it **rotates 90°**, which the owner has now ruled out ("เล่นได้ทั้งแนวตั้งและแนวนอน", no forced rotation).
  - Text and buttons shrink with the scale; on a 390 px phone the board is ~0.4×.
- **`GameStage.jsx`:** a responsive scene with a panel. Portrait and landscape both work, but the scene is decoration only.
- **Hub:** `ActivitiesUI.jsx` `ActivitiesHub` has 12 tiles; `PLAY_GROUPS` filters them by the กิจกรรม sub-tabs.
- **Crystal Duel:** uses its own `DuelBoard` and is not touched.

## 3. Art available (public/sprites, 1,081 files)
- **Party:** `hero` (knight), `healer`, `mage`, `ranger`, plus outfits.
- **NPCs:** 13 — alchemist, apprentice, baker, banker, bard, farmer, fisher, guard, guild, merchant, shopgirl, smith, teacher.
- **Buyers:** `buyer_0..7`.
- **Monsters:** `mon_<id>`, 15 per map × 8 maps + core.
- **Backdrops:**
  - `map_*` ×8 maps with morning/evening/night variants;
  - `bt_0..4` battle backdrops with variants;
  - `ws_*` workshops (cook, farm, garden, mine, pray, smith, study) with variants;
  - `stage_fish`, `stage_garden`, `stage_siege`.
- **Props, icons and pets:**
  - props from `propArt.js` / `WorldFx.js` (town);
  - the icon atlas `icons-px.png` (`PxIcon`);
  - pets `pet_*`, shadows `sh_*`.

Gaps per game are listed in `ASSETS.md` (built from the manifest check).

## 4. Migration plan
- **Runs started before the switch finish on V1:**
  - A V1 run is recognised by having no `v` field. The V1 resolver and reward run until it is claimed.
  - This covers V1 campaign runs, V1 card-puzzle fights, missions, garden plots and the pond day counter.
  - The new state lives under `farm.act` and is versioned. It never rewrites `camps`, `cpuz`, `herb`, `pond`, `missions` or `merchant`.
- **Existing records keep counting:**
  - V1 medals in `cpuz` count as paid medals (positive difference only, as V2 §5.4 says).
  - Herb, fish, dex, pity, tank, breeding and merchant XP are read in place.
- **Progress (V3):**
  - Stored at `farm.act.progress[gameId]`: `{ xp, tokens, tracks, masteryByContent, unlocks, lifetimeStats, paid, best }`.
  - Plus `farm.act.week[gameId] = { wk, xp, tokens }` for the weekly caps.
- **Feature flags:**
  - `ACT_FLAGS` in `src/lib/activities/core.js` controls every game separately.
  - During development a game can be switched on with `?act=fish,garden` or `localStorage['vault:act']`.
  - The owner decided on one combined Merge Deploy, so all ten flags are turned on in the final PR.

## 5. Conflicts recorded (see DECISION_LOG.md)
1. The board rotation is replaced by a responsive shell (owner 14 Dec 2026).
2. The V2 baseline is not in the code, so V2 rules and V3 additions are built together (one migration, not two).
3. Economy guardrails follow the spec (owner chose ก on 14 Dec 2026):
   - merchant premium 100 FIAT/week;
   - trail top reward 6 tickets;
   - siege medals by HP share.
4. The legacy fish timing is a single tap. V2 replaces it with cast→hook→reel. Pond pity, odds and species selection (`pondCast`) stay as they are.
5. The legacy garden care quiz is replaced by care actions (V2 §9). The old quiz state is ignored for new plants; plots planted under it finish under it.
