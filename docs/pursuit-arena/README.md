# Pursuit Arena docs: index

The numbered docs are the project's design references and its Claude Code prompt packs, in the order they were written.
Status is as of 2026-11-30 (doc 15 F2). `npm run docs:check` keeps this index, the H1s and every relative link true.

**Numbering:** the claude.ai project numbers some of these differently. This repo keeps its own numbers and file names,
because code comments and the CHANGELOG cite them ("doc 11 R1").

| No. | Doc | What it is | Status |
|---|---|---|---|
| 01 | [Reference analysis](01-reference-analysis.md) | 2019.bruno-simon.com deconstructed: the vehicle and camera spec to match | Reference |
| 02 | [Story and arena map](02-story-and-map.md) | Story, layout with coordinates, territories, static and dynamic objects | Reference |
| 03 | [Gameplay and gamification](03-gameplay-gamification.md) | Loops, passport, collectibles, time trial, achievements | Reference; built in Phase 6 |
| 04 | [Blender pipeline](04-blender-pipeline.md) | Blender 5.x modelling, export rules, asset list, budgets | Reference |
| 05 | [VFX, SFX, UI](05-vfx-sfx-ui.md) | VFX, SFX, IxD, UI, IA, visual language | Reference |
| 06 | [Phased prompts](06-phased-prompts.md) | The original build plan, Phases 0–11 | **Done** (CHANGELOG Phase 0–11) |
| 07 | [Feel targets](07-feel-targets.md) | Measured driving feel; `npm run probe:feel` checks it | Reference (frozen) |
| 08 | [Reference deep dive](08-reference-deep-dive.md) | Every micro-feature of the 2019 site and our parity per row | Living: parity table verified in V8 |
| 09 | [Codebase audit](09-codebase-audit.md) | Stack and look audit at `b053a12` (2026-10-28) | Historical |
| 10 | [AAA look-dev](10-aaa-lookdev-prompt.md) | Look-dev phases LD0–LD11 (WebGPU/TSL, UI stack) | **Pending**: doc 15 F9 orders it; doc 16 did much of the look in WebGL |
| 11 | [Reference features](11-reference-features-prompt.md) | R0–R7: finish, harden, verify the reference features | R0–R3 done; R4's start label done (V6), tiles pending; R5's look done in V1 (WebGL); R6 pending; R7 covered by V8 |
| 12 | (none in this repo) | The claude.ai project calls doc 11 "12" | Same doc as 11 |
| 13 | (none in this repo) | Quality hardening Q0–Q7, kept only in the claude.ai project | **Superseded** by doc 15 F1–F4 (doc 15 replaces it) |
| 14 | [Share and hand-over](14-share-handover-prompt.md) | The offline share package S0–S6 | **Done**; S6's human checks are in the QA checklist |
| 15 | [Finish line](15-finish-line-prompt.md) | One ordered plan for all pending work, F0–F9 | F0, F1, F2 done; **next: F3** (see its status block) |
| 16 | [Visual polish](16-visual-polish-prompt.md) | Reference look, grand entry, clean world, V0–V8 | **Done** (V0–V8 + follow-up, 2026-11-30) |

Also here:
- [QA checklist](QA-checklist.md): run before every hand-over; status per row.
- [Hand-over message](handover-message.md): a draft for the internal reviewers.
- `lookdev/`: evidence per phase (frames, data, scripts), one folder each.
  - Boards: [LD baseline](lookdev/LD-baseline/), [R1](lookdev/R1/), V0–V8 (for example [V8](lookdev/V8/README.md), whose `scripts/` is the current test harness).

## Reading order for a new agent
1. The repo-root files:
   - `AGENTS.md`: how to work here, and where things stand;
   - `CLAUDE.md` (= `GEMINI.md`): the project brief and the hard rules.
2. The memory files, `docs/memory/`:
   - `progress.md` ("Next" at the end);
   - `decisions.md`;
   - `learnings.md`;
   - `privacy-status.md`.
3. The newest CHANGELOG entry, then this index. The prompt pack in progress is marked **next** above.
4. Before touching a system, its reference doc. Before claiming parity, doc 08. Before a hand-over, the QA checklist.
