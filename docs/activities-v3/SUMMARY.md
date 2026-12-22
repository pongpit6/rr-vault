# Activities V3.1: release summary (Phase 7, 14 Dec 2026)

All ten activities ship together behind `ACT_RELEASED` (owner decision 1). Each game has three parts:
- a pure engine in `src/lib/activities/`;
- a board in `src/components/activity/`;
- store actions in `src/lib/rpg.js`.

It also has its own checks (`tests/check-act-*.mjs`, in CI) and a play-through script (`tests/act-*-ui.py`). Old runs, medals and paid keys are kept. A run started on the old rules finishes on them.

**Limit:** this was tested with browser emulation only, at 390, 360, 320, 844×390, 1280 and 1440. It has not been tested on real Android or iOS devices.

## Game by game

| Game | Engine checks | Simulation / proof | Key decisions |
|---|---|---|---|
| Fishing | check-act-fish (348) | Skilled, novice and assisted players all land ~100%. Random input lands 0.8–35% at rank 0. | #6, #7 |
| Garden | check-act-garden (466) | Casual starter play reaches Fine+ 90.7%; maxed upgrades reach 100%. Yield stays 2–3; the nursery yields 0. | #8, #9 |
| Craft | check-act-craft (232) | Exhaustive DP over 108 order × client pairs: a medal is always reachable, gold in ≥60% of material sequences. | #10–#13 |
| Siege | check-act-siege (208) | Beam search over 12 campaigns × 3 difficulties × 3 rotations: gold is reachable everywhere. An idle player gets bronze on Normal and loses on Hard. | #15–#18 |
| Monthly boss | check-act-boss (32) | Mid power reaches a strategic clear in a median of 17 days (target 16–24); full gear takes 10. The cap keeps every clear ≥7 days. | #19–#22 |
| Tourney | check-act-tourney (28) | Challenger clear rates: novice 13%, tell-based player 57% (target 35–70%). Every NPC can be beaten. | #23–#27 |
| Trail | check-act-trail (548) | All 72 map × objective pairs have ≥3 variants that BFS proves solvable (≤10 AP, no upgrades, no pet). | #28–#30 |
| Board | check-act-board (24) | Goal-play succeeds ~95%, and risk is never strictly dominant. An idle scout misses its goal. | #31–#34 |
| Card puzzle | check-act-cp (148) | All 60 stages have a Classic gold witness that replays. The 24 original IDs keep their spec numbers. | #35–#38 |
| Merchant | check-act-merchant (439) | Over 1,000 weeks × level × stock × strategy, the premium never goes above 100 a week. | #39–#42 |

## Economy guardrails

- **Tickets:** the 30 a week hard cap (`addTickets`) is unchanged. Strategic V1 play already reached ~32 a week before the cap (`baseline.json`). V3 changes how a player earns, not the ceiling.
- **Currencies:** no new FIAT sources. GOLD and drop rates are unchanged.
- **Merchant premium:** capped at 100 FIAT a week, shared by negotiation, the V3 shop and the old Lv10 shop (+15%).
- **Trail:** the best realistic reward is 6 tickets on day 2.
- **Siege:** medals go by the share of HP left (gold ≥80%, silver ≥50%).
- **Mastery:** XP and tokens use the weekly caps in `progress.js` (PAY). They buy upgrades only, never currency.

## Real-time games (22 Dec 2026)

Each activity opens a real-time game before its result (decisions #66–#69). Skipping gives the result described above; playing well adds a small, capped bonus. Practice is unlimited and pays nothing.

They are played with one thumb since 22 Dec 2026 (#70), and each activity opens on its own table.

## Not done / backlog

- Arena player passives (slots at mastery 10/20) and multi-item negotiation were added on 15 Dec 2026 (decisions #43–44), so no spec item is deferred.
- The art is a playable fallback everywhere; per-game gaps are listed in `ASSETS.md`.
