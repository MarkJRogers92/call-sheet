# Call Sheet

Call plays with a deck of cards or coach one of 120 fictional college football
programs. Recruit players, develop a roster and follow your coaching rivals
across seasons. The web game also runs offline after installation. The
optional Electron desktop builds are alphas.

Current version: **1.6.2** (see `VERSION.txt`). `CHANGELOG.md` has the
version-by-version record.

[Play Call Sheet](https://markjrogers92.github.io/call-sheet/) · [One drive](https://markjrogers92.github.io/call-sheet/battle/?mode=drive) · [Quick Battle on GitHub Pages](https://markjrogers92.github.io/call-sheet/battle/) · [Release results](docs/roadmap/RELEASE-EVIDENCE.md)

For offline play, open the game while connected and let the first download finish. Keep using the same site, browser and profile for a career. Each site has separate storage. If you started a career on the [original site](https://call-sheet-playtest-mark.markjrogers92.chatgpt.site/), keep playing there or use Export Save there and Import Save on the new site. Ironman careers stay on the original site and cannot be exported. Choose **Reload to update** on the main menu when offered. If your version lacks the prompt, save your progress, close all Call Sheet tabs and reopen the game.

## What to try

- On a coached snap, follow both card totals through Gate, Key and Finish. Use Match Hub → Film Room to try another call without replaying the real game.
- Play the [Saturday Gauntlet](https://markjrogers92.github.io/call-sheet/battle/?mode=gauntlet). Copy the code beside your playbook. A friend can paste it under Join a shared challenge to play the same five situations.
- In Dynasty, look for visitors, playing time promises and halftime adjustments. Before departures, choose an NIL deal or promise four games. In spring, coach a position battle and name a starter or leave the decision for opening week.

## Play locally

Open [index.html](index.html) with its adjacent assets folder. To try both
web routes and offline installation, run `npm run play` with Node 24. Open
[Call Sheet](http://127.0.0.1:4610/) or [Quick Battle](http://127.0.0.1:4610/battle/).
Press Ctrl+C to stop the preview. Use the same address and browser profile
each time to continue a career.

## Your first Saturday

- **Play one drive** starts with 72 seconds to go. You’re down four at the other team’s 38. Your offense starts in hurry-up to save time between snaps. You can change the tempo under Clock. Pick a play and tap Snap. A touchdown earns a helmet sticker.
- **Quick Battle** puts you in an eight-team league. Kick off immediately or scout your opponent. In Key Moments, the staff handles routine plays. You can switch to Every Snap on your turn.
- **New Dynasty** puts you in charge of a college program. On This Week, choose Play Caller to hand off weekly work or Total Control to handle it yourself. Head Coach splits the duties. Change any duty whenever you like.
- **Practice Field** gives you a single snap with feedback. Watch who wins protection, whether the route opens and how the play finishes.

If you’re unsure what to call, tap Hint to preview the coach’s pick. You can change your mind until you snap. For formations, audibles and tactics, open Full Call Sheet.

Try an underused receiver in a new role, then check his actual snaps in the notebook. In Recruiting, open Needs & races to see which prospects are slipping away. In Deck Room, pick a formation, practice a play or build an upgrade. Open Program to manage campus construction, negotiate a contract or revisit your trophies.

For a different start, choose a challenge or customize the league in New Dynasty. Ironman is optional. It follows a single local timeline and requires confirmation before replacement. Standard careers keep their own slots. The desktop and browser versions use separate storage.

See the [1.1 tracker](docs/roadmap/CALL-SHEET-1.1.md) for this release and the [1.0 tracker](docs/roadmap/CODEX-PROGRESS.md) for the original roadmap.

## Source layout

`index.html` and `sw.js` are **generated** by `npm run build` -- never hand-edit them, and commit both after a
version bump or a change under `assets/`.

| Path | Role |
| --- | --- |
| `app.js` + `app/*.js` | Engine and UI core, split into ordered parts (`app/manifest.json`) that the build splices back into one closure. Source of truth. |
| `*.js` / `*.css` feature modules | Feature extensions (recruiting, scouting, game-engine-v2, weekly coaching, presentation, guidance, etc.). `tools/build.js` injects them into `app.js` (engine extensions) or appends them after it (presentation modules) in a fixed, dependency-ordered list. A new module must be added to that list. |
| `schools-data.js` | The 120 fictional programs every new universe starts from (`DynastySchools`). |
| `mascots.js` | A nickname for each program, keyed by school id (`DynastyMascots`). |
| `crash-guard.js` | Loaded first: records uncaught errors on the device and shows the crash screen. |
| `phone-a11y.css` | Loaded last: the 44px control and 12px text floors at phone width. |
| `manifest.webmanifest`, `pwa.js`, `sw.js` | The installable, offline web build. `sw.js` is **generated** by `npm run build` from `tools/sw-template.js`. |
| `storage.js` | Browser IndexedDB archive persistence (`DynastyStorage`). |
| `body.html`, `styles.css` | Page markup and base stylesheet. |
| `portraits/` | Frozen deterministic Portrait V1 renderer. |
| `assets/`, `team-colors.json` | Logos, helmets and program colors. |
| `desktop/` | Electron shell (`main.js`, `preload.js`, `storage.js`); packaged with Electron Forge (`forge.config.js`). |
| `tests/` | Node unit tests, browser (Playwright) tests, desktop tests. |
| `tools/` | Build, publish, audit, long-run and release-guard scripts; `harness.js` runs the engine in Node behind a DOM shim. |

## Build and test

```bash
npm ci
npm run build                 # generate index.html and sw.js
npm test                      # version check, smoke, and Node unit suites
npm run test:one-more-saturday # payoff, personal history and real persistence regressions
npm run test:one-more-saturday-browser # real weekly loop and cold re-entry at desktop/phone widths
npm run test:browser          # Chromium UI/visual suites
npm run test:browser-storage  # browser save/load and storage
npm run audit                 # engine balance/consistency audit
npm run longrun               # multi-season (12) stability run
npm run test:accessibility    # axe-core on every screen, plus the phone touch and text floors
npm run measure:long-save     # 30 seasons: plain and compressed backup size and write time
npm run verify:release        # release-source and build-currentness checks
node tools/verify-pages.js    # compare the public game with a staged copy
npm run validate:full         # build, verify, unit and browser suites, storage and audit
npm run stage:web -- ../call-sheet-web  # new directory only, no upload
```

Browser tests locate Chromium through `tests/helpers/chromium-path.js`. Set
`CHROMIUM_PATH` to choose a specific binary. On a busy machine, use
`TEST_CONCURRENCY=3 npm run validate:full` to limit parallel Node tests.
This still runs every file.

### Desktop alpha

```bash
npm run desktop:dev           # build and launch in Electron
npm run desktop:make          # macOS universal zip (Apple silicon + Intel)
npm run desktop:make:windows  # Windows x64 zip
```

Other targeted suites are listed in `package.json` (`test:guidance`,
`test:game-engine-v2`, `test:development`, `test:desktop-storage`, ...).

## Version policy

`VERSION.txt` is the single release-version source. `APP_VERSION` in `app.js`
and `version` in `package.json` must match it; `tools/build.js` and
`tests/version.js` fail on a mismatch. Bump all three together.

## CI

`.github/workflows/validate.yml` runs on pull requests and pushes (except
`gh-pages`) using `npm ci`: build, release verification and the unit suite on
every push; browser and audit jobs follow the validation cadence (full on
pull requests, manual runs, `[full-ci]`/`[release-ci]` commits and periodically).
Desktop packaging jobs (macOS, Windows) run only when desktop-related files
change, a commit contains `[release-ci]` or `[desktop-ci]`, or on manual dispatch.

## Publishing

The manual **Publish Call Sheet** workflow (`.github/workflows/publish.yml`)
validates and then publishes the build to the `gh-pages` branch: choose `preview`
plus a name, or `production` and confirm with `PUBLISH`. Local equivalents:

```bash
npm run publish                     # production (/)
npm run publish:preview -- <name>   # /preview/<name>/
node tools/publish.js --list        # what is published
node tools/publish.js --remove <name>
```

The [Pages guide](docs/roadmap/PUBLISHING.md) explains how to check the
deployment after publication. Keep source changes on a normal branch. The
`gh-pages` branch holds deployment output. Previews and production share
browser storage, so use a separate browser profile for testing previews.

## Docs

- `CHANGELOG.md` -- release history.
- `STORAGE.md` -- save format and persistence contract; read before changing save behavior.
- `VISUAL_IDENTITY.md` -- visual identity rules.
- `IDEAS.md` -- idea backlog.
- `docs/RELEASE_GAMEPLAN_2026-11-11.md` -- the review and plan toward 1.0, with what has shipped and what is left.
- `docs/` -- milestone checkpoints, validation policy, release notes, `docs/roadmap/`.
- `docs/archive/` -- historical root-level handoffs, worklog and roadmaps (may be out of date).
- `agent_docs/` -- working context for coding agents.
