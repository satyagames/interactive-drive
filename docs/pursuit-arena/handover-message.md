# Hand-over message (draft)

Draft for the release owner to send with the share package (doc 14 S6 / doc 15 F0, 2026-11-28). **Not sent.**
Attach the full zip (`pursuit-arena-share-<date>-<sha>.zip`, about 17 MB) or the lite zip (about 7 MB, no PDFs) if
mail limits bite. Rebuild the zip from HEAD before sending so the build line matches.

---

**Subject:** Pursuit Arena: internal review build (please don't forward)

Hi all, attached is an early review build of Pursuit Arena, the drive-around 3D world we're making for the Pursuits
COE's 10th anniversary. You drive a small cart around an arena and visit the Pursuits HQ, the team territories and
the five pillar districts; each stop opens a panel with our people, numbers and stories. Some panels are still
marked "placeholder" where we're waiting on content from the team. This is for internal review only, so please
don't forward the file or the zip.

To run it: unzip the whole file first (right-click → Extract All on Windows; double-click on a Mac), open the
PursuitArena folder and double-click "Start Pursuit Arena" (.bat on Windows, .command on a Mac). A small window
opens and your browser shows the game; press Start, drive with W A S D or the arrow keys, and press Esc for the menu.
It needs Python 3 or Node.js on your computer, runs only on that computer and makes no internet requests; phones
can't open this copy. "READ ME FIRST.txt" in the folder covers the usual snags.

What would help most: does it run first time, does driving feel good, can you find each district without help, and
is anything in the panels wrong, out of date or not ok to show. Please reply to me with what you noticed and quote
the "Build" line from the top of READ ME FIRST.txt (it's also on the Credits screen).
