# Activities V3 — asset manifest and gaps

Status per game: what the scene uses today, and what is missing. Missing art has a playable fallback. Each gap is also added to backlog §5 when the game is finished.

## fish (Phase 2, done 14 Dec 2026)

| Role | Source used | Status |
|---|---|---|
| Backdrop, 5 waters | `stage_fish` + per-zone colour tint (as the old pond) | reused; 5 own backdrops still missing |
| Hero / fisher NPC | `hero`, `npc_fisher` on the pier | reused |
| Rod | SVG line; colour by rod tier (brown → blue → purple → gold + tip glow) | fallback (code); a pixel rod sprite ×4 tiers is missing |
| Line | SVG curve; thicker with line rank; sag from the real tension | code (fine as is) |
| Bobber | CSS red/white float; glow at float rank 3+ | fallback; a pixel bobber sprite is missing |
| Ripples, bite bounce | CSS keyframes (off with reduced motion) | code |
| Fish shadow | dark ellipse following the real tension (no species shown) | fallback; shadow sizes are missing |
| Caught fish | name, rarity, weight text (50 species have no sprites yet) | **gap: 50 fish sprites** (already in backlog §5) |
| Behaviour icons ×10 | emoji 🐟💨🪨🌀⬇️⬆️🔄⏳⚡👑 | fallback; 10 pixel icons are missing |
| Clutch badge | text chip "🛡️ เบรกรอก" | fallback |

New PixelLab needs from fishing: rod ×4 tiers, bobber ×2 (plain/glow), fish shadow ×3 sizes, behaviour icons ×10. That is about 6 generations as grids.

## garden (Phase 2, done 14 Dec 2026)

| Role | Source used | Status |
|---|---|---|
| Backdrop | `stage_garden` | reused |
| Farmer NPC | `npc_farmer` | reused |
| Beds | CSS soil mounds over the art's planters; the nursery is lighter soil | fallback; a pixel soil-bed sprite ×2 is missing |
| Plants, 4 growth stages | emoji 🫘🌱🌿🪴 (sized by stage) | **gap: 4 growth stages × 4 plant forms** (already in backlog §5) |
| Water / pest indicators | 💧 count, 🐛 | fallback |
| Weather | chip with ☀️☁️🌧️🔥 | fallback; 4 weather overlays are missing |
| Upgrades in the scene | greenhouse glass arc (rank 2+), irrigation pipe with drops (rank 3+), nursery beds | CSS fallback; greenhouse and sprinkler props are missing |
| 50 herb icons | names only | **gap: 50 herb icons** (already in backlog §5) |

## craft (Phase 2, done 14 Dec 2026)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Workshop per family | Family backdrop from the old camp (`F.prop`) + `camp_anvil.png` | 5 benches: forge, wood bench, leather table, jeweller's desk, rune table (≈5 gens) |
| Workpiece 18 orders × 4 stages | Emoji with grey→colour filter by stage, heat glow by CSS | 18 pieces × rough/shaped/finished strips (≈18 gens) |
| Commands | Emoji icons 🔥🔨🔍💨✨🛠️ | 6 tool icons for the atlas (1 grid) |
| Anvil upgrade tiers | Glow colour by tier | Anvil r0/r2/r4 sprites (1 grid) |
| Smith actions | Existing NPC `atk` frame | Hammer swing / quench animations (later) |

## siege (Phase 3)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Town on the left by city rank | `bld_tower_1/2/3.png` + castle gate in `stage_siege` | Castle 3 tiers with flags/stone (1 grid) |
| Builds on lanes | Emoji 🧱🪤🗼⛺ | Wall ×2 levels, trap, tower, medic tent props (1 grid) |
| Enemy groups | Real monsters of an open map + S/W/B/F/C/E badge | — (kept on purpose) |
| Clash FX | CSS pop + Actor `atk` frame | Arrow/spell/ward projectile sprites (1 grid) |

## boss (Phase 3)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Arena | `bt_1..4` battle backdrops by the boss map tier, phase tint by CSS | — |
| Boss + party | Real boss sprite of an open map, party idle/atk frames | — |
| Stance icons / intent bubble | Emoji 🛡️😡🔮👥💚 | 5 stance icons for the atlas (1 grid) |
| Break shatter, mark, poison FX | CSS pop | Break shatter ring, mark reticle, poison bubbles (1 grid) |

## tourney (Phase 3)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Arena | `bt_1` town battle backdrop | Town arena with stands/flags (1 backdrop) |
| 6 new NPCs | assassin `npc_guild` (hue), priest `healer`, archer `ranger`, wanderer `hero2` (sepia), ice mage `mage`, dark knight `hero4` (dark filter) | 6 NPC sprites with idle/attack (≈6 gens + animate) |
| Move FX | CSS pose shift + floating numbers | Quick slash, heavy arc, guard shield, dodge blur, counter flash, focus glow, ultimate rune (1 grid) |

## trail (Phase 4)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Map per family | Existing map backdrops under a parchment wash + SVG paths | 12 parchment map illustrations matching each graph (≈12 gens) |
| Node icons | Emoji ⛺❓◇☀️🌙⭐🗿🏛️🕳️✖️ | Camp, clue, candidate, seals ×3, altar, hall, lair, dug-hole icons (1 grid) |
| Objective props | Emoji 🏺🐾 | Relic pieces ×3, monster footprints (1 grid) |

## board (Phase 4)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Guild hall + routes | `map_meadow` + lane strips | Guild hall interior with route board (1 backdrop), desk→banner→hall by capacity rank (1 grid) |
| Avatars | Pet sprites; 🐪 / 🛒 emoji for caravans/trade | Shadow caravan + trade cart sprites (1 grid) |
| 36 event cards | Hazard emoji + text | 6 hazard icons (1 grid) |
| 6 kits | Emoji 🗺️🪢🥖💊🛡️🔧 | Kit icons (1 grid) |

## cp (Phase 5)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Card frames per type (atk/block/heal/mark/break/ally/energy/library) | CSS colour frames | Card frame set + back (1 grid) |
| Card art (12 loaners/basics + 9 library) | Text only | 21 small card illustrations (≈2 grids) |
| Chapters 9–12 backdrops | `bt_1..4` | Crystal fort, wind tower, shadow sea, final throne (4 backdrops) |

## merchant (Phase 6)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| Market counter | `ws_cook` backdrop + CSS counter | Stall → small shop → town shop → large shop → guild (5 tiers, 1 grid) |
| 12 buyers | Existing NPC/hero sprites (curator `npc_guild`, innkeeper `npc_baker`, agent `npc_shopgirl`) | 7 new buyer sprites (≈7 gens) |
| Scenario banners | Emoji 📈📦🎉🧭🏺🌙 | 6 banner icons (1 grid) |

## arcade, aquarium, books (22 Dec 2026)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| 50 fish | drawn in code (`aqua/art.js`); add ids to `HAS` when `fish_<id>.png` exists | 50 fish, 48×30 (≈13 gens) |
| 50 herbs | drawn in code; `herb_<id>.png` | 50 herbs, 28×32 (≈13 gens) |
| 24 crossed flowers | drawn in code | 8 colours × 3 petal forms (≈6 gens) |
| Hero in the games | idle and attack sheets, code motion | roll, guard, jump, hurt, faint sheets (≈15–25 gens) |
| Boss and lane monsters | idle strip, code motion | attack and hurt poses for the 8 bosses first (≈15–25 gens) |
| Siege | `bld_tower_2`, `ps_crates` | barricade in 3 damage states, spike trap (≈3 gens) |
| Dungeon | code tiles, `cr_bonearch` | wall and floor tiles for 6 map themes (≈6 gens) |
| Tanks | code sand and weeds, town props as decor | 5 tank backdrops, 12 underwater decorations (≈9 gens) |

## UX rework (22 Dec 2026)
| Use | Now (fallback) | Wanted (PixelLab) |
|---|---|---|
| 53 monster drops | the monster's portrait | 32×32 icons for the atlas (≈16 gens), list in `src/lib/dropFit.js` |
| 3 drops with the wrong part | bee wing, spider legs, owlbear head | stinger, silk, claw (≈1 gen) |
| Boss statues in town | the monster sprite in grey or gold by code | none needed |
