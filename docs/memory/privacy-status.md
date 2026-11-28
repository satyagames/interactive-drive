# Privacy status: what personal and internal data ships, and to whom

Written 2026-11-28 (S4 of `docs/pursuit-arena/14-share-handover-prompt.md`). Measured on HEAD `7035e6d`
(bundle `index-CGnMvj6d.js`) with `npm run privacy:scan` and a read of `content/arena.seed.json` and
`docs/content-backup/data/people.csv` (local only, git-ignored). Doc 13 Q6's checklist is not in this repo: when
it arrives, merge it here rather than keeping two lists.

**Cleared audience for this build: internal Pursuits COE reviewers only.** Nothing below is approved for any
other audience (other teams, clients, public hosting). Approvals are the release owner's, recorded in the table at
the end with a date; `tools/privacy/allowlist.json` mirrors them (`"status": "approved"`), and
`npm run privacy:scan` fails on anything else.

## Already outside this machine
The branch `arena/phase-11` is pushed to `origin` (a personal GitHub account). Its last pushed commit already
holds the seed with every name and designation below, the two personal addresses, all 19 PDFs and the event
photos. **Release owner, 2026-11-28 (doc 15 decision 2): the repository is private and its history does not need
cleaning.** (Stated by the owner; not checked from here.) Nothing in S4 or F0 pushes anything.

## Inventory (runtime files only: what `npm run build` puts in `dist/`)
| Data | Where (seed path → built file) | Count | Content status | Basis today | Open owner |
|---|---|---|---|---|---|
| Names + designations, territory rosters | `territories[].stations[].roles` → `assets/index-*.js`; drawn on the People of Pursuits walls | 102 names, 10 stations | `placeholder` ("Roster awaiting confirmation") | reconstructed from the internal 2D site; **0 of 103 `team_confirmed`, 0 of 103 `show_in_arena_consent`** in people.csv | COE content: confirm teams and consent |
| Names + designations, leadership | `hq.stations[hq_leadership].roles` | 5 | `final` | role (leadership), as on the 2D site | COE content: confirm |
| Names, Innovate to Evolve contacts | `pillars[].stations[innovation_4].roles` | 4 | `final` | business contact | COE content |
| HQ leader name + title | `hq.leader` | 1 (photo is the placeholder SVG) | `placeholder` | role | COE content: welcome text and approved photo |
| Champion names (Deloitte Chronicles plates) | `exhibits.champions.names` | 20 (2 on the people list) | generated from the backup | published in the internal newsletter | COE content |
| Names in station text | `pillars[].stations[].body`, `hq.stations[].body` | 8 mentions | mixed | as published on the 2D site | COE content |
| Birthday feed | `feeds.birthdays` | 1 entry, a sample name, day/month only | `placeholder` | none needed (sample) | COE content: real feed needs consent per person |
| Service awards, events | `feeds.serviceAwards`, `feeds.events` | 0 | — | — | COE content |
| Team mailboxes | `toolkit_3` links, Toolkit signposts → bundle | 8 | `final` | team distribution lists | release owner: approve |
| **Personal addresses** (removed 2026-11-28, A) | `innovation_4` link "Contact the Innovate to Evolve team" (`abo…`), `toolkit_4` "Site contact" (`ric…`) → bundle | 2 | `final` | business contact, but a personal mailbox | release owner: decide (proposal A) |
| Event and group photos (identifiable colleagues) | `public/content/site/culture-3-*`, `culture-4-*` (15), `hq-leadership-leadership-visit`, `lnd-1-leadership-visit`, `rnr-2-*` → `content/site/*.webp` | 22 of 44 images (two checked by eye; the rest by file name) | imported | shown on the internal 2D site | COE content: confirm photos may be reused |
| Internal PDFs | `public/content/docs/*.pdf` → `content/docs/` | 19 (11 MB) | linked from stations | internal documents | release owner + COE (proposal B) |
| ↳ personal addresses in PDF links | 13 Intelligence Updates (2024-06 to 2025-06): `smo…`, `abo…` (13 each), `kum…` (7), `kas…` (3) | 4 people | as published | internal newsletter contacts | proposal B |
| ↳ function mailboxes in PDFs | `usofficeofgenerativeai@` (13 PDFs), `expensecompliance@`, `timecompliance@` (T&E guide), `usicmglearning@` (PY27 guidelines) | 4 | as published | function mailboxes | release owner: approve |
| ↳ people-list names in PDF text | 7 Intelligence Updates (1–2 each), `pcoe-guidance-sep-2026.pdf` (2) | 9 PDFs | as published | as published | proposal B |
| Phone numbers | — | 0 | — | — | — |

Not in the runtime (git only, local): `docs/content-backup/data/people.{csv,json}` and `02-people-directory.md`
are git-ignored. The rest of `docs/content-backup/` is tracked and was checked by the import, not by this scan.

## Still blocked on the Pursuits team (no change until they answer)
1. **Rosters**: which inferred teams are right (`tools/site-export/teams.py` `CONFIRMED_TEAMS` is empty), the 9
   low-confidence placements, the Israel Catalyst roster, and per-person consent to appear in the arena.
2. **Birthdays and service awards**: the real feeds need each person's consent; only a sample entry ships.
3. **Decade Drive**: all 10 timeline years are `placeholder`; no dates or achievements may be invented.
4. **Percy**: the mascot banner and voice come from the 2D site; brand approval of the character is open (Brand).
5. **Name-plate hunt**: not built (no data in `gamification`); it would put names on collectibles, so it needs the
   same consent as the rosters before it is designed.
6. **Leader welcome and photo**: placeholder until an approved photo and text are supplied.

## Proposals awaiting approval (no data has been changed)
**A. Mailboxes.** Keep the 12 function and team mailboxes (8 in the bundle, 4 inside PDFs). Remove the two
personal addresses from the seed and show those two links as "Contact address coming soon (team to supply a team
mailbox)", marked placeholder. The team supplies a shared mailbox for each.

**B. PDFs.** Full package (internal reviewers): ship all 19 as published, because they are internal documents for
this same audience and the four personal contacts are newsletter contacts. `--lite` and anything wider: leave out
the 13 Intelligence Updates (they hold all the personal addresses and most of the names, and 7.2 MB). Keep the
other six (guides and templates, function mailboxes only). No redaction: editing someone else's published document
is riskier than leaving it out.

**C. Rosters.** For this internal review build, ship the 103 names and designations as they are now: marked
"awaiting confirmation", the same people and audience as the internal 2D site, and the reviewers are the people
who have to confirm them. For any wider audience, ship counts only ("12 designers") until consent is recorded.
The alternative is counts only now, which hides the very rosters the reviewers are asked to check.

**D. Photos.** Ship the event photos to internal reviewers as on the 2D site; any wider audience needs the COE's
confirmation first.

## Approvals log
All four approved as proposed, in writing in the S4 session (Claude Code, 2026-11-28). Audience: internal Pursuits
COE reviewers; anything wider needs a new entry here first.

| Date | Item | Decision | By | Done |
|---|---|---|---|---|
| 2026-11-28 | A. Mailboxes | Keep the 12 team/function mailboxes; remove the two personal addresses | release owner | seed: `innovation_4` and `toolkit_4` links removed, body says "Contact address coming soon: the team will supply a shared mailbox."; importer drops any mailto to someone on the people list (`PERSONAL_CONTACT_NOTE`); allow-list `approved` |
| 2026-11-28 | B. PDFs | Full package ships all 19 as published; `--lite` and anything wider leaves out the 13 Intelligence Updates; no redaction | release owner | allow-list `approved` for the full build; S3: `npm run package:share:lite` leaves them out (`LITE_EXCLUDE`), their links read "not included in this copy" |
| 2026-11-28 | B, follow-up | Lite leaves out all 19 PDFs (the six guides too), to meet the 8 MB aim | release owner | `LITE_EXCLUDE` matches every `content/docs/*.pdf` |
| 2026-11-28 | C. Rosters | Names and designations stay for internal reviewers, marked "awaiting confirmation"; any wider audience gets counts only until consent is recorded | release owner | no change for this build; a counts-only mode is needed before any wider build |
| 2026-11-28 | D. Photos | Event and group photos ship to internal reviewers only; wider needs the COE's confirmation | release owner | no change for this build |

S3 (2026-11-28): every package is stamped INTERNAL in `BUILD-INFO.txt` and `READ ME FIRST.txt` ("please don't
forward"), and the packager refuses to run unless the allow-list's `audience` is `internal`.

Still open after these: the COE supplies shared mailboxes for `innovation_4` and `toolkit_4` (whose body still says
"click here" with no link until then); consent and team confirmation for all 103 people. Repository visibility and history: settled 2026-11-28
(private, no cleaning; see "Already outside this machine").
