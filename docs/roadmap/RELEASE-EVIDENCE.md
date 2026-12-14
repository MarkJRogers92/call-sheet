# Call Sheet 1.1 release report

[Play Call Sheet](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/) · [One drive](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/battle/?mode=drive) · [GitHub Pages](https://markjrogers92.github.io/call-sheet/) · [Source 9bc3d7c](https://github.com/MarkJRogers92/call-sheet/tree/9bc3d7c1ace4bce508a38e45d5798c092145736e)

## One More Game

**Getting started.** The first drive puts you down 24–20 on the opponent’s 38 with 1:12 left. Pick a card and snap. If time expires, the rematch can change the tempo. A win offers the next unearned drive. In a season, you can leave scouting for later and go straight to kickoff.

**The clock changed the result.** Two attempts at Need Six used the same seed, the coach’s recommendation on every play and no manual timeouts or tactics. Sideline Out gained 16 on both attempts. After RB Screen gained nothing, normal tempo left 31 seconds and hurry-up left 52. Time expired on the first attempt. The second converted fourth and one with Deep Cross and scored with Outside Zone. The extra point made it 27–24 with seven seconds left.

**One career by touch.** In an automated WebKit session at 390 × 844 with game test hooks disabled, Chicago Metropolitan lost its opener 37–28. The Week 2 briefing recognized Brock Kennedy’s first start with 213 yards from scrimmage and three touchdowns. After a reload, the coach set a game plan and switched back to Play Caller. Staff kept that plan and gave Dillon McBride a chance in the slot. Chicago won 51–3. After taking the reward and deferring an evolution, the coach reopened Week 3 offline. The staff rotation showed 56 snaps, seven targets and a one-point trust gain.

The two-week rehearsal and pace comparison used [04125ca](https://github.com/MarkJRogers92/call-sheet/tree/04125cae71a2987b8d5b61b5d2ca61e7b3402f87). The final change in the game corrects the Gauntlet recap’s stage numbering, snap counts and combo labels. The engine and coaching logic match the rehearsal revision.

## How much play calling does Key Moments save?

Each row covers all 56 ordered matchups of the eight Quick Battle schools. Both modes started with the same fresh rosters, decks and game seed per matchup, clear weather and the default headset settings. These figures count requests to call a snap. The averages exclude fourth-down decisions, halftime adjustments and menu taps.

| Sides coached | How plays were chosen | Key Moments | Every Snap | Fewer calls |
| --- | --- | ---: | ---: | ---: |
| Offense | Staff call | 33.30 | 76.20 | 56.3% |
| Both | Staff call | 64.30 | 154.66 | 58.4% |
| Offense | Hint | 31.91 | 78.55 | 59.4% |
| Both | Hint | 63.88 | 162.61 | 60.7% |

All 112 pairs that always accepted the staff call had identical play-by-play event logs and scores. With Hint, the coach used the public forecast pick only when asked. Staff handled the other snaps, so the play calls and scores could diverge. Every run followed the fourth-down recommendation. No optional timeouts, tactics, extra possessions or halftime adjustments were selected.

The 448 simulated games finished with valid game states. The 37,263 calls in this sample each offered three distinct legal cards, a short reason for each and additional legal options in Full Call Sheet. There were 111,789 quick cards in all. Custom decks, unusual hands and the last seconds of a game can leave fewer options. These are counts of decisions. Measuring time saved and enjoyment would require human playtests.

## Release checks and public delivery

- [Validation](https://github.com/MarkJRogers92/call-sheet/actions/runs/49281942171) and [production](https://github.com/MarkJRogers92/call-sheet/actions/runs/49281941361) passed. The main test group passed all 1,243 tests. The card test groups passed 28, 139 and 303 tests. The production suite ran 16 regular and 75 extended browser scripts, the storage checks and the simulation audit. The production workflow verified the committed build before and after the full tests. The [Pages build](https://github.com/MarkJRogers92/call-sheet/actions/runs/49288812947) ran on [the published commit](https://github.com/MarkJRogers92/call-sheet/commit/e51279ee11a42bfc978a0baa2aea18c34c74e710). Both public routes and all 140 web files matched the release.
- The existing public ChatGPT Site kept its address and audience. Site version 38 came from Site source `abb99e3`. All 142 public paths passed comparison. The 138 static files matched byte for byte. The four HTML pages differed only by the hosting script. A WebKit touch session earned all five helmet stickers, including the overtime championship, and kept them after reloading.
- Chrome, Firefox and WebKit started Quick Battle, saved a career, resumed it offline and resolved an offline snap on the staged release. All 105 cached responses matched the intended files. Fresh browser profiles saved and resumed a career on each service. Profiles with real 1.0 installations updated to 1.1, closed the old tab and reopened both game modes offline. Each had 105 cache entries and had retired the prior release.
- On live GitHub Pages, a fresh WebKit touch session played two games, chose both rewards and preserved a manual game plan. We cut that browser’s connection to the site. After two refused reconnection attempts it reopened Week 3 with Play Caller still assigned. WebKit’s simulated offline switch had produced an internal reload error on both the local copy and the public site. Both worked when we interrupted their connections directly.
- Layout checks covered 14 combinations of screen and width from 320 to 1280 pixels. After labeling the Quick Battle rank column, the checked regions had no axe violations, duplicate visible IDs or horizontal overflow.

**Limits.** The browser checks used automation. Physical phones, Safari itself, assistive technology and human play are unverified. The Mac’s audio device also failed on an empty Web Audio page, so local Chrome used a silent output. Audible quality remains unverified. The separate desktop alphas are still version 1.0.

---

# Call Sheet 1.0 release report

[Play Call Sheet](https://markjrogers92.github.io/call-sheet/) · [Quick Battle](https://markjrogers92.github.io/call-sheet/battle/) · [Source 666811f](https://github.com/MarkJRogers92/call-sheet/tree/666811f75214509e57481d2f519a628ef330bf64) · [Pages f29cf95](https://github.com/MarkJRogers92/call-sheet/commit/f29cf9583af5fa96e9dbaddaa2650878168eca7b)

## What shipped

The web game has 120 fictional programs, a one-snap Practice Field, Drive Challenges, Quick Battle and a full coaching career. To start quickly, choose **Practice Field**. In **New Dynasty**, a Week 2 decision lets you promise a receiver more work. Check his snaps and targets after the game to see whether you kept your word.

**Web delivery.** The [production workflow](https://github.com/MarkJRogers92/call-sheet/actions/runs/49243549151) reran the full validation before publishing the game files. The [Pages build and deployment](https://github.com/MarkJRogers92/call-sheet/actions/runs/49251337796) started automatically and finished on December 14, 2026 at 09:10 UTC. The public game and Quick Battle both served build `f7dc04cc4ca7`. Every one of the 140 staged files matched the production branch and the public server byte for byte. Both game routes also matched at their normal directory URLs.

**Live play.** Chromium completed Week 1 as a card game and advanced to Week 2 with the developer test hooks disabled. A separate clean session saved a career at phone width, resumed that career offline at desktop width and resolved a Quick Battle snap. Starting directly in Quick Battle installed both routes. All 105 items in the offline cache matched the release. A browser that had installed 0.45 from the public site switched to 1.0 after the last game tab closed. It then reopened both games offline after a browser restart.

**Checks before publication.** All eight jobs in the [release run](https://github.com/MarkJRogers92/call-sheet/actions/runs/49243508413) passed. This included 1,238 main tests, three card groups of 28, 138 and 298 tests, 53 smoke checks, 15 standard and 74 extended browser suites, browser storage checks, simulation audits and both desktop packages. An automated accessibility check found no serious or critical issues on 16 screens at two widths. Staged tests in Firefox 155 and WebKit 26.6 used touch input at a phone width, saved Week 1, then resumed and played a snap with the server shut down.

**One career by touch.** On a 390 × 844 WebKit screen, Chicago Metropolitan lost its opener 37–21. The coach pinned Dylan Steele, promised him 12 snaps and reloaded the career. With number 83 in the slot, an audible to Inside Zone gained four yards. The staff finished the 29–10 road win. In Week 3 the notebook and box score agreed on the promise. Steele played 76 snaps, caught seven of nine targets for 76 yards and a touchdown, and gained five trust points. This is one staged playthrough. Actual rosters and results vary.

**Desktop alphas.** The [packaging and verification update](https://github.com/MarkJRogers92/call-sheet/actions/runs/49248276204) produced the same web files and added a regression test for stale releases. All 1,239 main tests passed on that revision. Its Windows x64 and universal Mac jobs launched the packaged game and exercised both ordinary and Ironman careers. The downloaded archives matched their GitHub artifact hashes. Each contained all 146 expected runtime files. Windows generated build `f90fb7694fa2` because the checkout used different line endings. The Mac and web markers match. The Mac package also passed an independent build and launch on macOS 26 with both x86_64 and arm64 present. The development dependency audit went from nine advisories to zero. The production audit was clear throughout.

## What changed on the field

The deep passing deck won **115 of 180** equal-roster games in 0.46 and **95 of 180** with the 1.0 rules. Its average advantage fell from **7.37** points to **0.45**. Deep throws still work. Two deep safeties make winning the route matchup important, and the coordinator can return to a favorite call once the defense has seen other plays.

Two things deserve continued observation. The card game still leans heavily toward passing. Fewer schools won championships on average across the 20-season careers. The results below separate standard league simulation from the card engine.

## League simulation

Each build played 12 independent 20-season careers, starting in 2027. The same seeds rotated through Chicago Metropolitan, Red Dirt University, Alaska Pacific and Texas Republic University. That gives **185,129** games in 0.46 and **185,089** on the 1.0 rules. All 120 programs participated.

Distributions show **median / 90th percentile / 99th percentile / maximum**. Each game contributes two observations for points, plays and turnovers, one for each team. The winning margin counts once.

| Measure | 0.46 | 1.0 |
| :--- | ---: | ---: |
| Team points | 20 / 34 / 44 / 67 | 21 / 34 / 44 / 64 |
| Winning margin | 11 / 27 / 41 / 64 | 11 / 27 / 41 / 64 |
| Team plays | 60 / 66 / 70 / 72 | 60 / 66 / 70 / 72 |
| Team turnovers | 1 / 2 / 3 / 3 | 1 / 2 / 3 / 3 |
| Returning player rating change | 2 / 4 / 7 / 11 | 1 / 4 / 7 / 11 |
| Transfers per season | 217 / 238 / 249 / 264 | 216 / 240 / 255 / 268 |
| Mean points | 21.51 | 21.54 |
| Lower-prestige school won | 38.31% | 38.21% |
| Teams scoring at least 100 | 0 | 0 |
| Margins of at least 100 | 0 | 0 |

A 1.0 scoring high came in 2035 in seed 19, when Texas Republic University and Fort Worth State finished 64–3. No score ceiling was added. The upset measure compares the winner’s preseason prestige with the opponent’s and uses all games as its denominator. Rating changes use returning players on the same team. A transfer follows the player’s stable ID.

### Where the yards went

| Yards per team per game | 0.46 | 1.0 |
| :--- | ---: | ---: |
| QB passing | 183.8 | 183.9 |
| QB rushing | 10.0 | 10.2 |
| RB rushing | 101.2 | 101.1 |
| RB receiving | 29.4 | 29.3 |
| WR receiving | 83.5 | 83.2 |
| TE receiving | 70.9 | 71.3 |

A player contributes under his listed position in the archived box score. Each row divides that group’s total production by all team games.

### Careers, recruiting and competitive balance

| Measure | 0.46 | 1.0 |
| :--- | ---: | ---: |
| Transfers per season | 206.68 | 206.60 |
| Head coach changes per team-season | 3.51% | 5.26% |
| Share of blue chips at top five schools | 21.88% | 20.32% |
| Top school’s share of commitments | 1.03% | 1.03% |
| New entrants to prestige top 20 at year 15 | 3.33 | 3.67 |
| Mean absolute prestige shift at year 15 | 4.30 | 4.32 |
| Different champions in 20 years | 12.17 | 11.42 |
| Title concentration index | 0.105 | 0.132 |

The index sums the squared shares of championships in each league and averages across the 12 leagues. Twenty different winners yield 0.05. One school winning every year yields 1. The strongest run in this sample was Georgia Commonwealth with 7 of 20 titles in seed 109. Across the release sample, leagues had 8 to 14 different winners. Twelve leagues help flag concentration, but the sample cannot establish a permanent trend.

## Card battles

Seed 53116, identical rosters, four legal strategies and all six pairings. Each pairing used 30 seeds with home and away reversed, for 360 games on each build. Each strategy played 180 games. Margin is the average difference between points scored and points allowed across all games.

| Deck | 0.46 wins | Margin | 1.0 wins | Margin |
| :--- | ---: | ---: | ---: | ---: |
| Ground pressure | 92 / 180 | -0.36 | 96 / 180 | +1.65 |
| Tempo spread | 75 / 180 | -2.70 | 84 / 180 | +0.06 |
| Vertical strike | 115 / 180 | +7.37 | 95 / 180 | +0.45 |
| Multiple control | 78 / 180 | -4.31 | 85 / 180 | -2.16 |

### How the deep passing deck played

| Build and safeties deep | Calls | Yards per call | Gains of 20+ yards |
| :--- | ---: | ---: | ---: |
| 0.46 · one | 3,265 | 9.28 | 21.19% |
| 0.46 · two | 1,198 | 7.44 | 16.19% |
| 1.0 · one | 2,559 | 9.45 | 22.39% |
| 1.0 · two | 1,282 | 5.83 | 13.65% |

These rows pool Vertical Shot, Four Verts, Deep Cross and Out-and-Up calls by the vertical deck against one or two deep safeties. The deck gained 5.83 yards per call against two deep safeties in 1.0, down from 7.44. Against one deep safety it still gained 9.45 yards per call. The coverage and play choices emerged during games, so these splits describe outcomes and cannot isolate a single rule change.

### Card game distributions

| Median / p90 / p99 / max | 0.46 | 1.0 |
| :--- | ---: | ---: |
| Team points | 28 / 44 / 59 / 70 | 31 / 45 / 56 / 79 |
| Team possessions | 14 / 16 / 18 / 19 | 13 / 16 / 17 / 19 |
| Scrimmage snaps | 75 / 86 / 94 / 102 | 74 / 84 / 90 / 104 |
| Team turnovers | 1 / 3 / 4 / 5 | 1 / 3 / 4 / 5 |
| Rushing yards | 53 / 109 / 168 / 228 | 70 / 119 / 170 / 201 |
| Passing yards | 378 / 496 / 595 / 647 | 388 / 491 / 579 / 632 |
| Explosive plays | 6 / 9 / 12 / 13 | 6 / 10 / 12 / 14 |
| Winning margin | 10 / 28 / 49 / 55 | 10 / 25 / 41 / 51 |
| Overtime games | 13 | 7 |

The fourth-down conversion rate rose from 550 of 1,119 (49.15%) to 526 of 957 (54.96%). Attempts fell. These are card box scores. The standard archive lacks reliable fourth-down counts. Possessions come from the event summary and can be approximate around recoveries and overtime. In 1.0, teams averaged 391.5 passing yards and 69.5 rushing yards.

The biggest margin came in a 79–28 regulation game. The winner produced 598 passing yards, 131 rushing yards, 12 explosive plays and no turnovers. The investigation found completed drives and accounted-for scoring. To reproduce, use seed 53116 with equal rosters, vertical strike versus multiple control, pairing 19 with sides reversed.

In a separate 12-week Chicago Metropolitan career, the card engine produced 1,711 tagged events. All 12 game records and player attributions matched. No fallback to standard simulation occurred.

## Timing and storage

Two three-season careers on each build used seeds 211 and 307 with the build order alternated. Each contributes 36 weekly advances. The longer matrix ran beside other workloads, so its tail times also reflect host contention. Milliseconds below use median / p90 / p99 / maximum.

| Weekly advance, ms | 0.46 | 1.0 |
| :--- | ---: | ---: |
| Alternating runs, 72 weeks | 195.8 / 333.1 / 628.5 / 728.7 | 191.7 / 364.2 / 414.7 / 557.3 |
| Long matrix, 2,880 weeks | 394.4 / 4,782.5 / 19,037.0 / 181,617.2 | 467.4 / 1,139.0 / 3,974.5 / 33,557.8 |

Local Chromium ran four alternating pairs at each viewport. Title time ends when the Practice control and fonts are ready. Practice time ends when the first play choices appear. The frame column is the median of the individual runs’ 95th-percentile frame intervals.

| Viewport | Build | Title ms | Practice ms | Frame ms | Practice heap MiB |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 390 px | 0.46.0 | 206.7 | 500.5 | 16.8 | 42.7 |
| 390 px | 1.0.0 | 206.3 | 509.0 | 16.8 | 43.8 |
| 1280 px | 0.46.0 | 190.9 | 480.5 | 16.8 | 42.6 |
| 1280 px | 1.0.0 | 202.8 | 499.0 | 16.8 | 43.8 |

The Dynasty page grew from 6.66 to 7.11 MB. With gzip it grew from 2.93 to 3.07 MB. These are short local measurements. They do not establish a speedup, measure mobile hardware or include downloading from GitHub Pages.

### Long careers

| League snapshots, MiB | Year 20 median | Year 20 max | Mean growth since year 1 |
| :--- | ---: | ---: | ---: |
| 0.46 | 204.1 | 204.5 | 165.7 |
| 1.0 | 209.0 | 209.4 | 170.3 |

Snapshots are complete serialized leagues before compression. A normal checkpoint splits out game and player history. Each longevity run below closed and reopened storage at intervals, saved again before loading deferred history and compared the ordered game and player IDs. The native rows use the file adapter in Node. Browser runs used fresh IndexedDB profiles. These timings exclude drawing the game screen.

| Backend | Years | Job changes | Games | Players | Save ms | Load ms | History ms |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.46 native | 35 | 5 | 27,001 | 80,750 | 10,102 | 530 | 2,765 |
| 1.0 native | 35 | 5 | 26,977 | 80,859 | 6,564 | 1,293 | 3,024 |
| 1.0 Chromium · 211 | 35 | 3 | 26,997 | 80,958 | 6,281 | 884 | 3,533 |
| 1.0 Chromium · 307 | 40 | 1 | 30,870 | 92,430 | 4,278 | 612 | 2,817 |
| 1.0 WebKit · 211 | 35 | 4 | 27,022 | 80,959 | 3,925 | 366 | 1,606 |

WebKit 26.6 ran the same career probe as Chromium against a locally served copy of the release. Both runs used seed 211 and closed the page after the first season, then every fifth season. Each checked the exact ordered game and alumni IDs after reopening. The simulator delegates decisions, so the same starting world can lead to different careers.

The 35-season native release snapshot was 326.0 MiB as JSON and 37.2 MiB compressed. A separate full-runtime Node career reached the 2062 preseason after 27,018 games and 19 distinct champions.

For a 20-year program with all three facilities fully upgraded, Chromium reopened the 219.6 MiB test league in 0.80 seconds at desktop width and 0.90 seconds at phone width. The macOS development shell took 6.55 seconds to import, 18.56 seconds for the first save, 4.46 seconds to reopen and 3.59 seconds to save again. Large careers can take several seconds to save. Wait for confirmation before closing the game.

## Limits and reproduction

- One early Chromium run stopped at the 2059 postseason. The exact cause remains unconfirmed. Later clean runs advanced past that point. To investigate, run `SEED=211 SEASONS=35 node tools/browser-career.js` from a built checkout. Watch the phase trace after week 12 in 2059. The original career had moved from Chicago Metropolitan to Alabama Commonwealth. Offers and staff may vary across new runs.
- A separate depleted-roster error on Out-and-Up was reproduced and fixed. When a boundary corner is absent, the game skips that matchup. The clean 35-season Chromium run treated console errors as failures.
- All career samples used generated data. This study excludes migration of existing personal saves. Desktop builds are unsigned alphas. The automated viewport, keyboard and accessibility checks do not substitute for a physical iPhone, Safari, a screen reader or a human playtest.
- The simulation seeds support comparison across the two versions. Changes in choices, staff, random draws and postseason participation can produce different schedules and outcomes. Card battles use identical legal starting rosters. The two simulation modes measure different things.

## Reproduce the measurements

Use Node 24 and separate checkouts of [0.46.0](https://github.com/MarkJRogers92/call-sheet/tree/f5f0a0b43aa67c1c58d3afa510ed3b44531d3b7d) and [1.0.0](https://github.com/MarkJRogers92/call-sheet/tree/666811f75214509e57481d2f519a628ef330bf64). Install with `npm ci` and build with `npm run build` in each checkout. Copy just the 1.0 sampling tools `tools/dynasty-matrix.js` and `tools/card-sample.js` to the same paths in the 0.46 test copy. Each version uses its own engine and harness.

Run each league for 20 seasons. For example, `SEED=7 SEASONS=20 TEAM="Chicago Metropolitan" node tools/dynasty-matrix.js > 7.jsonl`. Keep one directory of JSONL files per build. The 12 starting combinations were the same for both versions.

| Starting program | Seeds |
| :--- | ---: |
| Chicago Metropolitan | 7, 53, 97 |
| Red Dirt University | 19, 67, 109 |
| Alaska Pacific | 31, 79, 127 |
| Texas Republic University | 41, 83, 149 |

- **League results.** From the 1.0 checkout, run `node tools/summarize-matrix.js BASELINE_DIR CANDIDATE_DIR` with the two output directories.
- **Card results.** Run `SEED=53116 WEEKS=12 GAMES=30 SAME_ROSTER=1 node tools/card-sample.js > cards.json` in each checkout. Compare the files with `node tools/summarize-cards.js BASELINE_JSON CANDIDATE_JSON`.
- **Presentation.** In 1.0, run `ROUNDS=4 WIDTH=390 node tools/measure-presentation.js BASELINE_CHECKOUT CANDIDATE_CHECKOUT` with the two source directories. Repeat at `WIDTH=1280`.
- **Long careers.** In 1.0, run `SEED=211 SEASONS=35 node tools/browser-career.js` for Chromium. Repeat with seed 307 and 40 seasons. The WebKit comparison used the same probe with Playwright WebKit and a local HTTP preview.
