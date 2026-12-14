# Activities V3.1 — decision log

Every number or rule that differs from the spec, or that the spec left open, is recorded here with the reason. Nothing is tuned silently.

| # | Date | Area | Decision | Why / who |
|---|---|---|---|---|
| 1 | 14 Dec 2026 | release | All 10 games ship together in one Merge Deploy; per-game flags exist for development and rollback | Owner |
| 2 | 14 Dec 2026 | economy | Follow the spec guardrails: merchant premium 100 FIAT/week shared, trail max 6 tickets, siege medals by HP share (gold ≥80%, silver ≥50%) | Owner chose ก |
| 3 | 14 Dec 2026 | layout | No forced rotation; every board works in portrait and landscape and keeps its state when the device turns. The old 960×540 rotating GameBoard is not used by V3 boards | Owner; spec §18.2 |
| 4 | 14 Dec 2026 | order | Phase order from spec §16 (fish, garden, craft first) | Owner left it to Claude |
| 5 | 14 Dec 2026 | baseline | V2 rules are implemented directly from the appendix together with V3 (the repo has only V1 engines) | Audit finding |
