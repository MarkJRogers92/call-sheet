# Call Sheet 1.6.2 · One Drive comeback

Prepared December 24, 2026 for [GitHub Pages](https://markjrogers92.github.io/call-sheet/).

The featured comeback opens in hurry-up and explains the clock. The challenge list keeps its normal start. Play descriptions leave room for keyboard shortcuts. The README links to the published game, One Drive and Saturday Gauntlet.

## Previous release · 1.6.1 · Desk fixes

Last reconciled: 2026-12-24, source `64a4043` (`v1.6.1`).

- **Desk:** A lone weekly decision shows its title, and a finished game returns to Desk, where the next-week button is.
- **Checks:** Ten browser tests that no suite ran are now part of `test:browser-extended`, which every publish runs.

## Previous release · 1.6.0 · One job per page, one inked look

Last reconciled: 2026-12-24, source `c471a3e` (`v1.6.0`).

- **Pages:** 14 sidebar items in five groups, each with a short row of single-purpose pages. News items open the page they are about.
- **Text:** Explanations sit behind **?** buttons; repeated cards and labels are removed.
- **Look:** One type scale, one colour set and one inked art style, including 120 new team logos and matching helmets.
- **Unchanged:** Simulation, card odds, saves and existing careers.

## Previous release · 1.5.0 · Snappier playcalling, 7-hub Dynasty shell and daily Gauntlet

Last reconciled: 2026-12-23, source `1060e75` (`v1.5.0`).

**1.5.0** on `main` · [Play Call Sheet](https://markjrogers92.github.io/call-sheet/) · [Quick Battle](https://markjrogers92.github.io/call-sheet/battle/)

- **Live snap pacing & drama:** Compact `#speedToggle` (`1×` / `2×` / `⚡`), tighter clash timings, non-blocking `#duelRibbon` on routine snaps, 1-decimal live clash math (2-decimal Film Room), and `Key moments` replay default for new Dynasty careers.
- **Pre-snap UX & field reads:** Deduplicated forecast text, double-click & `1`/`2`/`3` + `Space` quick snapping, on-demand `Coach's pick`, and SVG field read-zone highlights on hover/focus.
- **7-hub Dynasty shell:** Consolidated the 17-item rail into 7 hubs with `#clientHubSubnav` sub-tabs and moved Coach's Notebook into the top status bar.
- **Front door, Gauntlet & bridge:** Promoted **Play One Drive** and **Today's Gauntlet** (`#N` + daily streak) on the title screen, added `&beat=N` friend target links/verdicts, and added **Take over in Dynasty →** scheme bridging.
- **Milestones & League Workshop:** Added read-only mid-game player milestone / Heisman Watch badges and Step 1 / Step 5 custom league `.json` import buttons.
- **Accessibility:** Fixed empty Hall of Fame list markup on the Legacy page (`ul.lg-hof`).

## Previous release · 1.4.1 · Matchup and dynasty fixes

Last reconciled: 2026-12-23, source `0af4059` (`v1.4.1`).

**1.4.1 is live on GitHub Pages.** [Play Call Sheet](https://markjrogers92.github.io/call-sheet/) · [Quick Battle](https://markjrogers92.github.io/call-sheet/battle/)

[Pages 6480bae](https://github.com/MarkJRogers92/call-sheet/commit/6480bae61bd67b0eee8422556d7198c6b13e8ed8) was published from the [release source](https://github.com/MarkJRogers92/call-sheet/tree/0af405918ce19c3262a24a6738a40b2ffc4a4b68). [Pull request 9](https://github.com/MarkJRogers92/call-sheet/pull/9) merged that source to `main`. This release did not update the ChatGPT Site or the installed Mac app.

- **Dynasty:** Training Center recoveries reach The Wire in the week they happen, and camp payoffs are saved with the career. A recruit who flips moves the Recruiting H2H win to the new school. Pressure the QB now carries the Staff pick tag, so delegated weeks follow it.
- **Live game day:** The pregame view clears the same recovered players as the recorded game.
- **Quick Battle:** The road crowd cue shows on third down only. Results copied from the website include a link to the same Saturday Gauntlet. The daily challenge follows the local date.
- **Existing careers:** H2H totals already counted twice by an earlier flip stay as saved.
- **Release checks:** [Validation](https://github.com/MarkJRogers92/call-sheet/actions/runs/51327539151), [publication](https://github.com/MarkJRogers92/call-sheet/actions/runs/51328083647) and [Pages deployment](https://github.com/MarkJRogers92/call-sheet/actions/runs/51340715109) passed. The two Pages routes and all 140 files matched the release.
- **Live checks:** In a fresh Chromium browser, the Dynasty page opened, a shared Saturday Gauntlet link started challenge `CS1-FOLD21-4`, and both routes reopened offline after 106 files were cached. Updating a saved 1.4.0 career on the live site and playing in Safari were not checked.

## Previous release · 1.4.0 · Matchup stakes and connected dynasty

Last reconciled: 2026-12-16, source `cf6e058` (`v1.4.0`).

**1.4.0** on `work/call-sheet-1.4-upgrades` · [Play Call Sheet](https://markjrogers92.github.io/call-sheet/) · [Quick Battle](https://markjrogers92.github.io/call-sheet/battle/)

- **Card Game Day:** Added one-tap Saturday Gauntlet result sharing (`Copy result` + clipboard fallback), halftime weather-shift callouts with heavy-personnel suggestions, and stadium-capacity / rivalry road crowd noise cues on third down.
- **Connected Dynasty:** Connected Saturday weather forecasts to staff gameplan advice, Leader captains and active pro alumni to campus visit hosting, Training & Performance Center levels to deterministic injury recovery, named camp payoffs, and Card Game Day mastery, and rivalry series to recruiting H2H tracking and pitch nudges.
- **Balance review:** Retained established 1.3.1/1.3.2 card odds after a 960-game `card-sample.js` comparison (`SAME_ROSTER=1 SEED=874109 WEEKS=1 GAMES=80`) showed an experimental deck-balance rule (`Balanced call sheet` + `quick_out`) lifted `ground-pressure` to 56.04% and widened the deck spread from 6.7 to 11.25 points.

## Previous release · 1.3.2 · Safer updates and smaller saves

Last reconciled: 2026-12-15, source `ef8c9cd` (`v1.3.2`).

**1.3.2 is live.** [Play Call Sheet](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/) · [Open Dynasty](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/dynasty/) · [GitHub Pages](https://markjrogers92.github.io/call-sheet/)

ChatGPT Site version 41 and [Pages 63a7637](https://github.com/MarkJRogers92/call-sheet/commit/63a7637169de82e8c919fbf6eef3668638b7065d) serve the same game. The [release source](https://github.com/MarkJRogers92/call-sheet/tree/ef8c9cd4a1c77cc78028b752662a8b6ded771fb0) is on `work/call-sheet-1.4-upgrades`. The Site was packaged from `6fb8700`. Only this tracker changed in `ef8c9cd`. The battle build stays at `895b437131b8` because the card rules and odds are unchanged. Each website keeps its own saves.

- [Validation](https://github.com/MarkJRogers92/call-sheet/actions/runs/49697458269), [publication](https://github.com/MarkJRogers92/call-sheet/actions/runs/49697457221) and [Pages deployment](https://github.com/MarkJRogers92/call-sheet/actions/runs/49704389383) passed. The release passed 1,764 automated tests, six browser save scenarios and the extended browser checks.
- The two Pages routes and all 140 files matched the release. On the Site, all 138 assets matched byte for byte. All four HTML pages retained the original game content with one script added by the hosting provider.
- On each public host, a 1.3.1 career reopened offline after accepting the main-menu update to 1.3.2. On the Site, a restart before the download finished reopened 1.3.1 offline. The completed update cached 106 entries on each host.
- Saturday Gauntlet code `CS1-FOLD21-4` produced identical five-drive summaries on both hosts. Automatic calls, recommended fourth downs and the first draft option produced 30 snaps and three clears.
- In Play one drive at 320, 390 and 1,280 pixels, the opening matchup reached 8.3 against 8.2 before WIN appeared. Film Room practice left the checkpoint unchanged. These checks used Chromium at simulated screen widths.
- The [storage notes](../../STORAGE.md) explain browser storage protection and compressed desktop histories. The desktop package checks passed on the same game code. This web release left the installed Mac app at 1.3.1.

## 1.3.2 balance review

The RPO Bubble and QB Draw changes helped Tempo in the original 240 games. A second schedule of 960 games showed a cost to Control. Air Raid also uses RPO Bubble. The release keeps the 1.3.1 card values and the on-screen odds.

| Card values | Power | Tempo | Air Raid | Control | Highest minus lowest |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1.3.1 | 51.9% | 46.9% | 53.5% | 47.7% | 6.7 points |
| Both changes | 49.2% | 50.6% | 56.9% | 43.3% | 13.5 points |
| QB Draw only | 49.2% | 52.3% | 54.4% | 44.2% | 10.2 points |

Each deck played 480 times with equal rosters. Each matchup used the same seeds with home and away reversed. The QB Draw comparison reused the 480 games between decks without that card. Spreads use unrounded wins. These simulations measure the automatic coach on this schedule, so they cannot predict every player's results.

To reproduce the release sample, run `SAME_ROSTER=1 SEED=874109 WEEKS=1 GAMES=80 node tools/card-sample.js`. The faster regression test uses 120 games per deck. Both checks compare team passing and rushing totals.

## Previous release · 1.3.1

[Play Call Sheet](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/) · [One drive](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/battle/?mode=drive) · [Saturday Gauntlet](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/battle/?mode=gauntlet) · [Dynasty](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/dynasty/) · [GitHub Pages](https://markjrogers92.github.io/call-sheet/)

**1.3.1** shipped as ChatGPT Site version 40. [Pages 473b66e](https://github.com/MarkJRogers92/call-sheet/commit/473b66e024a7c3f284f16875a7a9b0feed0c7c6c) was published from [source e453a46](https://github.com/MarkJRogers92/call-sheet/tree/e453a46a405ed2a2bbf82041b061ef8b78e85951) on `work/call-sheet-1.3`. At release, the two sites and the installed universal Mac app used build `895b437131b8`. Each site and the Mac app keep separate saves.

- [Roadmap](CALL-SHEET-1.3.md) covers 1.1.1 through 1.3.1.
- [Release report](RELEASE-EVIDENCE.md) covers live play, a five-drive comparison, 1,080 matched games per release, the calibration and the offline checks.
- [Validation](https://github.com/MarkJRogers92/call-sheet/actions/runs/49533730550), [publication](https://github.com/MarkJRogers92/call-sheet/actions/runs/49533735756) and [Pages deployment](https://github.com/MarkJRogers92/call-sheet/actions/runs/49541095571) passed.

## Previous release · 1.1

[Play Call Sheet](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/) · [Play one drive](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/battle/?mode=drive) · [Dynasty on GitHub Pages](https://markjrogers92.github.io/call-sheet/)

**One More Game is live.** The [source](https://github.com/MarkJRogers92/call-sheet/tree/9bc3d7c1ace4bce508a38e45d5798c092145736e) is on `work/call-sheet-1.1`. ChatGPT Site version 38 and [Pages e51279e](https://github.com/MarkJRogers92/call-sheet/commit/e51279ee11a42bfc978a0baa2aea18c34c74e710) serve game build `a7cd48130059`. The ChatGPT Site opens the game menu. The Pages home page opens Dynasty.

- [1.1 tracker](CALL-SHEET-1.1.md) records the design decisions, implementation, reviews and release.
- [Results](RELEASE-EVIDENCE.md) cover play calls, the clock, two weeks of coaching, release tests and offline updates.
- [Publishing instructions](PUBLISHING.md) cover GitHub Pages and public verification.
- [Changelog](../../CHANGELOG.md) lists the changes by version.

## Previous release · 1.0

The [original roadmap](CODEX-PROGRESS.md) shipped at [Pages f29cf95](https://github.com/MarkJRogers92/call-sheet/commit/f29cf9583af5fa96e9dbaddaa2650878168eca7b), built from [source 666811f](https://github.com/MarkJRogers92/call-sheet/tree/666811f75214509e57481d2f519a628ef330bf64). The [tooling update](https://github.com/MarkJRogers92/call-sheet/tree/04c50b8389cf833f571377155c1ce9443692bd72) added the live checker and refreshed desktop packaging checks. The Mac and Windows packages remain unsigned 1.0 alphas.
