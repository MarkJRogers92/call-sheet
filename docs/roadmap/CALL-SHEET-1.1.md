# Call Sheet 1.1 · One More Game

Started December 14, 2026. Integration branch `work/call-sheet-1.1` starts at `b1c3493`. Both public addresses serve 1.0 until the release checks pass. The original ChatGPT Site uses a mode picker, a self-contained Quick Battle at /battle/ and a full install at /dynasty/ with an identical offline battle. Pages serves Dynasty at the root.

## Goal

Let a new coach enjoy Saturday quickly. Let returning coaches handle every decision, review real outcomes and play every snap. Keep the same underlying football, budgets, saves and ownership rules. Never resolve a decision from a render or change a player's plan without a clear action.

## Shared checklist

- [x] Inspect the actual release, source and remote tips. Key Moments, staff policy, quick calls, opening guidance, AI tendencies and setup combos exist. Improve those features in place.
- [x] **Calling plays.** Make three legal choices understandable at a glance, surface public reads and setups, and teach through the result. Keep Full Sheet, defensive play, tactics, fog of war and Command.
- [x] **Weekly home.** Prioritize outstanding decisions, opponent, recruiting and one real player story. Make playing or resuming obvious. Preserve preseason, bye, career and postseason gates.
- [x] **Coaching.** Head Coach, Play Caller and Total Control. Mix and change responsibilities. Persist only explicit settings. Reuse the staff policies, recruiting and prep.
- [x] **Key Moments.** Make the pace and takeover choices visible, explain why play paused and summarize staff possessions. Check resume and full-game control.
- [x] **Player stories.** Show opportunities, turning points and individual achievements grounded in the current school and season. Keep the details optional.
- [x] **Rewards.** Offer quick opening, meaningful choices and earned card distinctions. Preserve reward ownership, capacity and once-only claims.
- [x] **Learning and polish.** Contextual and skippable tips, phone and desktop checks, keyboard and motion preferences. Keep an expert path.
- [ ] **Validation and publication.** Run targeted tests during development, broad validation once stable, review each integrated diff, verify the committed build, publish both addresses and verify in fresh browser profiles.

## Integration notes

The integration owner handles the weekly desk, play calls, onboarding, build files, reviews and releases. Isolated checkouts cs11-stories, cs11-moments and cs11-rewards have scoped changes. The bridge lacks team_task and denied repository access. Native implementation workers are isolated and offline. Integrate individual tested changes here before publishing. Use the Git log and this file on resume.

- **Calling plays.** Added a third distinct option for thin hands when available. Each quick card explains the read, the forecast pick and Hint agree, and the live guide can be left at any time. The 53 mechanics tests and 81 related UI, replay and coaching tests passed. Played a snap at 390, 320 and 1280 pixels. A 320px check caught a play name wrapping one character per line. The action row now has its own space, with a regression assertion for the name.

- **Rewards.** Quick Battle and the Dynasty locker share an optional instant reveal. Every preview reads actual active and stored copies, upgrade locations and remaining slots. School and rare-card treatments use the existing identity. Passed 24 focused tests and played both reveal paths plus bank, reload, dismiss and claim once on phone. The first browser fixture lacked a selected program. Selecting a team via the same path as a player fixed the fixture.

- **Key Moments.** Pace can change on a live snap with either sheet and is preserved in the current game. Challenges, archived drives and the guide keep their rules. Routine staff snaps move by quickly even in a batch containing your own play, with expandable staff summaries on resume. Reviewed phone images and fixed a lost stylesheet and a second row of buttons. Passed 27 battle, 13 drive and 57 coaching and display tests. Browser checks covered Quick Battle, Dynasty saves with autosave on and off, write failure, formations, immediate reload and a complete recorded result.

- **Player stories.** Added a season-scoped spotlight for trial results, recruiting payoffs, reunions, relationships and big jumps from three prior games. Missing appearances never count as zero. The museum opens single-game records in their original Game Center. Passed the story fixtures, 43 related tests, 12 museum tests and browser checks including a saved eight-year-old final after a school rename. The home spotlight is connected in the next milestone. Independent reviews of calls, packs and pace reported no gameplay defects. One secondary browser run saw a WebAudio device error after the pause/save checks. The integration run was clean. Recheck audio during full validation.

- **Coaching.** Added Head Coach, Play Caller and Total Control, plus four independent duties. A preview never spends a choice. Explicit staff prep respects a coach’s existing plan. Passed 34 focused checks and the coaching browser path through a real game, pack, next week, standalone prep refresh and another kickoff with manual prep intact. An idle Mac audio endpoint also failed on a blank WebAudio page. Local Chrome used its silent audio driver, which kept the clock running. Standard CI browser checks remain enabled.

- **Weekly home.** Connected the current player, game, recruiting priority and staff handoff to the existing week. Confirmed desktop and narrow phone layouts, profile entry, review, autosave and reload. Weekly desk, personnel, default card mode and coaching browser tests passed.

- **Learning and polish.** Quick Battle opens with the next unearned drive. Pick a school and kick off or scout. One-drive links work offline and return to the normal season URL on exit. Verified the guide, reduced motion, keyboard menu, saved-game isolation, optional standings, card explanations, instant packs and pace at 320, 390 and 1280px. A second row of challenge controls now fits on one line. Lint, build/version and offline browser checks passed.

- **Release rehearsal.** The first production run stopped safely at a documentation check. Restored the required source marker and ran all four consistency checks successfully. The staged site passed Chromium, Firefox and WebKit install, 105 cached file checks, offline resume and a played snap. The original ChatGPT Site preview kept both mode links and a change to Play Caller through an offline reload. Its owner and public address were verified before editing.
- **Drive feedback.** In Need Six the recommended plays ran out of time at normal tempo. The same seed and recommendations produced a touchdown with seven seconds left after switching to hurry-up. Added that rematch option when time expires and a next-drive button for an unearned sticker. The regression first failed at the missing action, then completed both drives, checked the actual clock setting and confirmed one award. The clock, forecasts and football rules are unchanged. The duplicate button concern from review proved false. The two menus are mutually exclusive, and both launch from a unique control.

- **Two-week phone playtest.** Tested the web build with automation hooks disabled in WebKit. The staff handoff, first-start note, two games, reward choices, a deferred evolution and the offline Week 3 return worked. A staff-managed rotation was labeled as the player's own decision. Stopped publication before deployment, preserved staff attribution in the game and player records, and clarified zero trust change and singular counts. New regression checks failed against the previous build before the fix. The revised game is being validated for both public destinations.

- **Standings accessibility.** A check of the expanded Quick Battle standings found an unnamed rank column. Confirmed it was missing from the accessibility tree, added a visible number sign and an accessible Rank heading, and verified all 14 tested layouts with no reported axe issues, duplicate visible IDs or horizontal overflow. The browser suite now checks the column by its accessible name.

- **Hard Count and championship checks.** The production run for `04125ca` stopped before publishing. The isolated false-start test lacked the staff replay position present in the game. Reproduced the error, added that starting state and kept the selection checks. New assertions verify that the penalty is included and the next snap is ready. The touch playthrough also exposed repeated stage numbers and incorrect singular counts in the Gauntlet recap. Fixed both, then passed all 43 focused tests, all 303 tests in the final card group and lint. The football engine and seeded outcomes are unchanged.
