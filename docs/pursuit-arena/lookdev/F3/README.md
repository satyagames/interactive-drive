# F3: One verification gate

Doc 15 F3, branch `arena/phase-11`, base `06d0470` (F2). `npm run verify` is in `tools/verify.mjs`, and its thresholds are in `verify.config.json`.

Files here:
- **The gate:** `verify-full.txt` and `report-full.json` (the full gate), `verify-quick.txt` (the quick gate).
- **Deliberate breaks:** `fail-*.txt`.

## Today (full gate)
**PASS in 3 min 54 s**, all 21 rows:
- content, docs, test:privacy, test:serve, probe:feel, build;
- privacy:scan 70 / 0 / 0;
- JS at first paint 1.3 KB gzip (the boot chunk; `index` 330.6 KB, `rapier` 1052.2 KB, `ui` 5 KB);
- nav 86/86, audio 23/23, badges 22/22;
- draw calls 140 at the worst view (PACE), triangles 144,878 (L&D);
- hover pick 0.01 ms;
- soak of 10 game-minutes: geometries +0, textures +0, heap +0.2 MB;
- console 0;
- first load 9.66 MB;
- probe:colliders.

The quick gate (the pre-push hook) passes in 54 s; it skips the badges, the soak and the collider probe.

## Proving it fails
Each of these exits 1 with the right row:

| Break | Row |
|---|---|
| a markdown file with a broken link | `docs:check` FAIL |
| `drawCalls.max` 100 in a copy of the config | `Draw calls 129 (pace) ≤ 100` FAIL |
| `--leak` (one undisposed geometry per soak stop) | `geometries growth 110 ≤ 0` FAIL |
| the pre-push hook with `VERIFY_CONFIG=<strict config>` | blocks, "nothing was pushed" |

## Found while building it
- **Collider probe, intermittent.** The first full run failed: the car stuck at `landmark_audit_ledger_2` (90°, 8 m/s), unable to get 1 m clear in 8 tries. The next two runs passed. The probe starts from props that settled in real time, so a borderline wedge comes and goes with where they lie.
  - Verify now retries the probe once and shows **WARN**, naming the first failure, if the retry passes.
  - The wedge is an open item for Dev in the QA checklist.
- **Nav `D:control`** failed when the view sweep ran first. The flicker control is planted "in the start view", so the tests now run from the spawn, before anything moves the car.

## Hand checks
- Push once through the hook, at a time you choose: it runs the quick gate (~1 min) before anything leaves the machine.
- Before the next hand-over: run `npm run verify` (full), then `npm run package:share`.
