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
