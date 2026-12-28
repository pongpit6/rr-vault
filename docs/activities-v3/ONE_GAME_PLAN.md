# One game, one door (approved by the owner 28 Dec 2026, 18:35)

The owner sees "games inside games": Games → Tower Defense → Siege (its own board with its own upgrades) → Tower Defense opens again on top.
Goal: a weekly or monthly activity is a MODE of its game. One card on the game's page, one tap, the real game, back to the card.

## A. Five activities become modes (rewards, caps, tickets, medals, weekly locks unchanged)
Engines in `src/lib/activities/*` keep their replay (`state(run, actions, today)`), so runs that are open today go on. Each gets ONE new action a day, written by the result of the real game:

| Mode | Game | New action | Rule |
|---|---|---|---|
| Siege | fort (keep.js) | `{ d, a:'night', hp, q, x }` | the gate IS the city: starts with the HP left yesterday, what is left goes on to the next night. A fallen gate costs 45% of max and the campaign goes on while HP > 0. Army of the week = a law of keep.js. Medal by HP left as before (80% / 50%) |
| Monthly Boss | brawl raid | `{ d, fight:q, base, tr }` | one fight a day, damage to the month's HP = base × K × f(q) × weapon, under the same cap; milestones 25/50/75/100 as before; the 12 profiles become traits/laws of the fight; phase by month HP |
| Tournament | brawl match | `{ k, rt }` (exists) | only the ladder and the real-time match remain, the turn-based board goes; an interrupted match can be started once more |
| Treasure Trail | delve | `{ d, a:'dive', q, won }`, `{ d, a:'door', door, won, q }` | a dive a day, up to 5 days. A won dive finds a clue (grade A: two); every clue closes one wrong door of four. Any day he may go for a door instead: right door + won = treasure (medal and tickets by day as before), wrong door = that day is gone and the door is closed |
| Craft Orders | blade | `{ d, a:'piece', q, sharp, life }` | an order = 3 blades, one a day (rush: 4 days shown, gold needs delivery one day early). The customer's wish is a condition on the blade. Medal by pieces that please: 3 gold, 2 silver, 1 bronze |

- "Let the team do it" on every card: a fixed, modest result without playing (as skipping gave before).
- A missed day is resolved as before (siege: auto loss; trail: nothing found; craft: nothing made; tourney: forfeit).
- Calibration: medal and damage distribution for bots of three skills must stay close to the old ones (simulated before/after).
- The five boards (SiegeV3, BossV3, TourneyV3 + TourneyStrike, TrailV3 + DigHand, CraftV3) are deleted. Their upgrade tracks move into UPGRADES on the game's page with new true texts (each track changes something in the game); flags, medals and books into one RECORDS fold.

## B. What was never part of its game moves out
- Herb Garden → Town. Mission Board → Adventure. Merchant is already in the town.
- They no longer open a game on top. The help stays: today's best Potion Pot run (any mode) feeds the garden and the merchant's customers; today's best Kart Rush run rides ahead of the next mission.

## C. Doors
- Today and "Waiting for you": tiles carry the GAME's name and picture with a badge of the job; a tap opens the game's page at that card.
- Hunt page: one button only (step into the hunt). Swarm becomes a card in Games. Town Raid moves to Town.
- Old links (`actOpen: 'siege'` …) still work.

## D. Not touched
Drop odds, FIAT/GOLD sources, ticket caps, Crystal Duel rules, money pages, saved records.
