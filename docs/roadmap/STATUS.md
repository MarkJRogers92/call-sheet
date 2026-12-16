# Call Sheet 1.3.2 · Safer updates and smaller saves

Last reconciled: 2026-12-15, source `6fb8700` (`v1.3.2`).

Release branch `work/call-sheet-1.4-upgrades`.

**In validation.** The release keeps the existing public addresses and the current save slots. It adds a main-menu update prompt and protects desktop archive retries. [Storage notes](../../STORAGE.md) cover older desktop builds and browser permission behavior.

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
