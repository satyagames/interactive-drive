# 14 — Share package and handover (Claude Code prompt pack)

Goal: turn the offline share package (`pursuit-arena-share.zip`) from a stale, unchecked artefact into a trustworthy,
repeatable hand-over: always today's build, safe to give to reviewers, tested the way a recipient will use it, and
documented. No new gameplay features.

> **Status, 2026-11-30: done** (S0–S6; S6's human rows are in the QA checklist §8). **Budgets:** where this doc says
> "project rules: 5 MB, < 100 draw calls", the owner's decision of 2026-11-28 applies instead: CLAUDE.md rule 5 is the
> only source (< 10 MB first load, < 150 draw calls, < 250k triangles; `docs/memory/decisions.md`). Index: [README.md](README.md).

Written 2026-11-28 from a read of the repo (`scripts/package-share.mjs`, `scripts/launchers/*`, the `pursuit-arena-share/`
folder, README, AGENTS.md, QA-checklist §8, CHANGELOG Phase 11, docs/memory) and project docs 09–13.
Numbering note: the repo calls the reference-features pack `11-…`, the claude.ai project calls it `12-…`. Q1 of doc 13
fixes that; until then refer to files by name, not number.

## Findings this pack responds to
1. **The folder in the repo root is six weeks old.** `pursuit-arena-share/` (untracked, 9.5 MB) is an unzipped copy of the
   Phase 11 package (25 Oct, bundle `index-C5zLSVTT.js`). It is byte-identical to the git-ignored `share/`. It has none of
   the 2D-site content (`content/` holds only `placeholder.svg`), none of LD-C, rosters, R0–R3. `dist.zip` and
   `pursuit-arena-share.zip` are stale in the same way. `dist/` itself is from 13 Nov, before R3.
2. **A fresh package will be about 2.3x bigger.** `dist/` is 22 MB (content 13 MB: 19 PDFs 11 MB + 44 WebP 2.1 MB).
   The checklist's "9.3 MB / 4.9 MB zip" no longer describes the product.
3. **The bundled servers don't know the new file types.** `serve.py` and `serve.mjs` map only html/js/css/json/wasm/glb/
   png/jpg/svg/md. The build now ships `.webp` and `.pdf` (and later `.ktx2`, audio files). Node falls back to
   `application/octet-stream`; a PDF served that way downloads instead of opening. Unverified, so S0 tests it.
4. **Minor server defects:** `serve.mjs` calls `decodeURIComponent` outside its `try`, so a malformed `%` in a URL throws and
   can kill the server; neither server supports `HEAD`/`Range` (audio seeking, PDF viewers) or sets cache headers.
5. **Privacy is unresolved and the package would carry it.** The runtime seed holds 11 distinct mailboxes (two look
   personal: `aboora@`, `ricsaxena@`), `content/docs/` has 19 internal PDFs (two contain emails), and all 103 names and
   designations are in the arena. The consent boxes (doc 13 Q6) are unticked, and the repo's remote is a personal GitHub.
6. **The packager has no gate.** It runs `npm run build` and zips whatever results. It does not run `content:check`,
   `probe:feel` or any privacy scan; it does not stamp which commit or date the build is from; it does not test that the
   result runs; the zip has no top-level folder (unzip-here scatters files); nested `.DS_Store` files are not stripped;
   recipients get no README.
7. **`pursuit-arena-share/` shows as `??` in `git status`** and is not git-ignored, so one `git add .` puts a stale build in
   history.
8. **QA-checklist §8 is stale.** Header says "Phase 11 (2026-10-25)"; it quotes 40 placeholders (now 23), a first-load
   budget of 10 MB and 150 draw calls (project rules: 5 MB, < 100). "Runs offline" evidence is for the old package.
   Mac launcher, Safari and iOS remain untested.

## Audience assumption (state it in S0, ask me only if it changes)
The zip goes to **internal Pursuits COE reviewers only** until S4 is signed off. Wider distribution (other teams,
clients, public hosting) is out of scope and needs my explicit approval.

## Model and effort
| Phase | Model | Effort | Reason |
|---|---|---|---|
| S0 Audit | Sonnet 5.5 | Medium | Measuring and reporting |
| S1 Housekeeping | Sonnet 5.5 | Low–Medium | Mechanical |
| S2 Server hardening | Sonnet 5.5 | Medium | Small code, needs tests |
| S3 Packager v2 | Opus 5.5 | High | Gate logic, smoke test, cross-platform zip |
| S4 Privacy gate | Opus 5.5 | High | Judgement about what leaves the building |
| S5 Docs and QA | Sonnet 5.5 | Medium | Writing and checking |
| S6 Hand-over rehearsal | Sonnet 5.5 | Medium | Run and record |
Raise to Max only if a phase reports done without running the checks. Plan mode first, one phase per session, `/clear` between.

---

## MASTER PROMPT (paste first, every session)
```
You are the release engineer on Pursuit Arena (this repo). Mission: make the offline share package correct, current,
safe to hand to reviewers, and proven to run on a clean computer. Do NOT add game features.

Read in order: CLAUDE.md, AGENTS.md, docs/memory/*, newest CHANGELOG entry, README "Sharing without hosting",
docs/content-editing-guide.md §6, docs/pursuit-arena/QA-checklist.md §8, scripts/package-share.mjs,
scripts/launchers/*, and this file. Treat every statement in the docs as unverified until you have run the command.

Rules:
1. Evidence first: quote the command output that proves a thing works. For anything involving a recipient's computer,
   test from an UNZIPPED copy in a fresh folder outside the repo, not from dist/ or share/.
2. The servers stay dependency-free (Python 3 stdlib / Node built-ins), bound to 127.0.0.1, no network access.
3. Driving feel is frozen: `npm run probe:feel` must still pass. content:check and build stay green.
4. Never push to a remote, never upload the zip anywhere, never email it. Commit per phase, local only.
5. Privacy: do not add or remove colleague data without listing it for my approval first (see S4).
6. Delete nothing outside git-ignored build outputs without asking. Stale artefacts: list them, then act on my answer.
7. One phase per session. End with: what changed, evidence, what I must check by hand (Mac, phone).
Wait for "go S0".
```

## S0 — Ground-truth audit (no changes)
```
Measure and report; write the results to docs/memory/progress.md under "Share baseline 2026-11-28".
1. State of the repo: git log -5, git status, the dates of dist/, share/, pursuit-arena-share/, both zips, and which commit
   each corresponds to (compare bundle hashes with a fresh build in a temp dir). Confirm which of R0–R3 are in dist/.
2. Build a package from HEAD into a temp location WITHOUT touching the repo's share/ (run the packager's steps by hand or
   with an env override). Record: raw size, zip size, per-folder sizes, file count, file types.
3. Unzip it into an empty temp folder outside the repo. For each server (serve.py via python/py -3, serve.mjs via node):
   start it, then fetch every file type present with curl -I and record the Content-Type. Table: ext, python, node, correct?
   Specifically test .webp and .pdf. Open a PDF link in a headless browser and record whether it displays or downloads.
4. Server robustness: GET /%E0%A4%A, GET /../x, GET / with HEAD, a Range request on a .glb, 50 parallel requests,
   a path with spaces and non-ASCII characters in the install folder. Record which crash or misbehave.
5. Headless Chrome/Edge against the unzipped package with every off-machine request blocked: boot, press Start, drive
   10 s, open 5 station panels (one per content type: roster, PDF list, gallery, feed, metrics). Record console errors and
   off-machine requests (must be 0). Record time-to-interactive from localhost.
6. Privacy scan of the package: grep every file (including text inside the PDFs via pdftotext) for emails, phone
   numbers, and the personal-name list in docs/content-backup (people.json is local only). Output counts, file names, and
   which are mailboxes vs personal addresses. Print no more than the first 3 characters of any personal address.
7. Doc check: list every claim in README, content-editing-guide §6 and QA-checklist §8 that the audit contradicts.
Output: a ranked defect list (blocker / major / minor) with file references. No fixes.
```

## S1 — Housekeeping and one source of truth
```
After my answer on the stale artefacts listed in S0 (I decide delete vs keep):
- Add `pursuit-arena-share/`, `*.zip` and any other generated hand-over folder to .gitignore; confirm `git status` is clean.
- Make `share/` the only generated folder; `dist.zip` and the stale unzipped copy go (move to _to_delete/ if deletion is
  not permitted; tell me).
- Add `npm run package:clean` that removes share/ and the zip.
- Decide the zip's final name pattern and apply it everywhere: `pursuit-arena-share-<yyyymmdd>-<shortsha>.zip`, plus a
  stable copy named `pursuit-arena-share.zip`? (Pick one, explain in two lines, update README and the guide.)
Acceptance: git status clean after a full package run; one command reproduces the artefacts; README, AGENTS.md and the
editing guide use the same names.
```

## S2 — Server hardening (both servers, same behaviour)
```
Fix every defect from S0 in scripts/launchers/serve.py and serve.mjs. Keep them dependency-free and keep their output quiet.
- One shared MIME table in both (identical content): add .webp .pdf .woff .woff2 .ktx2 .basis .ogg .mp3 .wav .webm .mp4
  .txt .ico .map, plus `X-Content-Type-Options: nosniff` and `Cache-Control: no-cache` (a stale reload must never serve an
  old build).
- Safe URL handling: malformed percent-encoding returns 400, never throws; traversal returns 403/404; directories without
  index.html return 404 (no listing).
- HEAD, and single-range requests (206) so audio, PDFs and large GLBs behave.
- Never listen on anything but 127.0.0.1; pick a free port; if the browser can't be opened, print the URL clearly.
- A `--selftest` flag on each server that starts, requests every MIME type with sample bytes, checks status and
  Content-Type, then exits 0/1. Add `tests/serve-parity.mjs` that runs both and diffs the tables.
Acceptance: the S0 tables are all correct for both servers; parity test passes; probe:feel and build untouched.
```

## S3 — Packager v2 (gate, stamp, smoke test)
```
Rewrite scripts/package-share.mjs so a package cannot be produced unless it is correct and runs. Order:
1. Preflight (fail fast, print a one-line reason): clean git tree (or `--allow-dirty` with a loud banner and a "DIRTY" stamp),
   `content:check`, `probe:feel`, build, the S4 privacy scan.
2. Assemble: copy dist/, strip every .DS_Store/Thumbs.db recursively, add the launchers and servers (LF/CRLF rules kept).
3. Stamp: `BUILD-INFO.txt` (version, date, short commit, dirty flag, file count, size, SHA-256 of every file in
   `MANIFEST.sha256`) and show "build <sha> <date>" in the Menu footer from a generated `build-info.json` (no code change
   beyond reading that file; if the app has no footer, put it under the existing credits screen).
4. `READ ME FIRST.txt` for recipients (plain text, one screen): unzip, double-click which file on Windows/Mac, what to do if
   Python/Node is missing, Gatekeeper right-click → Open, how to stop, what the browser should show, whom to tell about
   problems, "internal review build, please don't forward".
5. Zip with ONE top-level folder (`PursuitArena/…`), deflate, UTF-8 names, Unix modes preserved. Verify by reading the zip
   back with an independent reader (python zipfile) and checking every entry's CRC and mode.
6. Variants via flags: full (default), `--lite` (no PDFs, no Intelligence Update issues; panels degrade to "ask the team"),
   and report both sizes. Aim: lite zip under 8 MB.
7. Smoke test (mandatory, automatic): unzip to a temp dir, run each server's --selftest, then run headless Chrome with all
   off-machine requests blocked: boot, Start, drive 10 s, open the five station panels from S0 step 5, open one PDF.
   Fail the package on any console error, off-machine request or wrong Content-Type.
8. Report table: sizes, SHA of the zip, preflight results, smoke results. Nothing is uploaded or sent.
Acceptance: one command makes the zip; deliberately breaking each gate (dirty tree, bad content, an email in a PDF, a wrong
MIME) makes it fail with a clear message; the smoke test passes from the unzipped copy.
```

## S4 — Privacy and consent gate for what is packaged
```
This is a data decision, not a coding task. Coordinate with doc 13 Q6 (do not duplicate; reuse its checklist).
1. Produce docs/memory/privacy-status.md: every runtime file that carries a name, designation, photo, mailbox or internal
   document; the audience it is cleared for (this build: internal reviewers); the basis (consent, role, business contact);
   and what is still blocked on the Pursuits team (rosters, birthdays, Decade Drive years, Percy, name-plate hunt).
2. Propose, and list for my approval BEFORE changing any data:
   a. Which mailboxes stay (team distribution lists) and which go (the two personal-looking addresses).
   b. Which PDFs stay in the full package, which are excluded from `--lite`, and which contain emails or personal details
      (propose redaction or exclusion).
   c. Whether the 103-name rosters ship in this build or are replaced by counts until consent is confirmed.
3. Implement the privacy scan as `tools/privacy-scan.mjs` (used by S3): fails on any email not on an allow-list file,
   any phone-number pattern, and any name from the local people list that appears outside approved files. The allow-list is
   committed; the people list stays git-ignored. The scan reads PDFs through pdftotext/pdfjs.
4. Mark the package "INTERNAL" in BUILD-INFO and READ ME FIRST.txt.
Acceptance: privacy-status.md exists and names open owners; the scan fails on a planted email and passes on the approved
set; I have approved every data change in writing in this session.
```

## S5 — Docs and QA records
```
- Rewrite QA-checklist §8 with today's numbers and evidence from S3/S6; fix the stale header, placeholder count and budget
  lines (use the project rules: ≤ 5 MB first load, < 100 draw calls; show current vs limit, even where it fails).
- Update README "Sharing without hosting", the content-editing-guide §6 (the publish step now runs gates and writes a
  versioned zip; what to do when a gate fails), AGENTS.md (one line) and CHANGELOG ("Share package v2").
- Add docs/memory entries: decisions (why gates, why lite variant, why internal-only), learnings (MIME gotchas, zip root folder),
  progress. Document that the R3 work (commit `3282788`) and its checks are in the package, if S0 confirmed it.
Acceptance: every number in the docs came from a command run this week; no doc names a file that doesn't exist.
```

## S6 — Hand-over rehearsal (clean machine)
```
1. On this Windows machine: extract the zip with Explorer into a path with spaces (C:\Users\<me>\Test Folder\) and double-click
   the .bat. Test with (a) Python only on PATH, (b) Node only, (c) neither (the message must be clear), (d) the Microsoft
   Store python stub. Record the browser result for each, plus the window's text.
2. List the human checks for me: Mac (unsigned .command, Safari), Firefox. State plainly in READ ME FIRST that phones
   cannot open the package (the server is local-only by design); phone testing uses the hosted/dev route instead.
3. Time a cold start from double-click to first interactive frame on this machine and record it.
4. Produce the hand-over message (3 short paragraphs, plain language) for the Pursuits team: what it is, how to run it,
   what to look at, how to give feedback, the "internal review, please don't forward" line. Do not send it.
Acceptance: every row in QA §8 has evidence or a named owner; the hand-over message is ready for me to send.
```

## Suggested order
1. Document R3 and run doc 13 Q0–Q1 (they change what "today's build" is).
2. S0 → S1 → S2 now (independent of rendering work, safe to do in any order with Q-phases).
3. **Wait with S3's lite-size target until doc 13 Q3** (KTX2/meshopt will shrink textures and models), then S3.
4. S4 before any package leaves this machine, even to one reviewer.
5. S5, S6 last; re-run S3 and S6 after the WebGPU migration (Q5), because the launchers and servers must still work with the new bundle.
