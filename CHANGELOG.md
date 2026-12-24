# Changelog

## v1.6.2 — One Drive comeback

- **Play one drive** opens the 72-second comeback in hurry-up. The hint follows your tempo changes, and you can keep hurry-up on a retry.
- Keyboard shortcuts have their own space beside each play, so the numbers no longer cover the play descriptions.

## v1.6.1 — Desk fixes

- When only one weekly decision is waiting, its card says what the decision is again.
- After a game you started from the **Game** page, you return to **Desk**, where the button for the next week is.

## v1.6.0 — One job per page, one inked look

- **Shorter pages:** The seven hubs are now 14 sidebar items in five groups (Week, Team, Build, Program, League). Each opens to a short row of pages with one job each, instead of one long scrolling page. A page with nothing on it yet stays out of the row.
- **Less text:** Explanations moved behind small **?** buttons, repeated cards and labels are gone, and each page has one name everywhere it appears. Ratings, costs, odds and warnings stay on screen.
- **One type and colour scale:** Six text sizes, two typefaces and one set of colours across the Dynasty pages. Coloured stripes, glows and gradient text are gone.
- **One art style:** Photographs, 3D renders and flat icons are replaced by inked, detailed cartoon art for the title screen, cards, trophies, stadiums, walkouts and story icons.
- **New team logos:** All 120 programs have a newly drawn mark that matches the nickname and team colours, worn on matching inked helmets.
- **News opens the right page:** Items in The Wire open the page they are about, such as Locker room, Boosters or Rankings.
- **Changed:** Game Prep replaces the Game Day shortcut that started a battle. Use **Coach with Cards** there to play the week's game. Trophies and the championship ring are drawings instead of rotating models.

## v1.5.0 — Snappier playcalling, 7-hub Dynasty shell and daily Gauntlet

- **Live snap pacing & drama:** Added a compact scoreboard speed toggle (`1×` / `2×` / `⚡`), tightened clash timings, simplified live clash math to 1 decimal while keeping Film Room at full 2-decimal precision, added a non-blocking `GATE / KEY / FINISH` duel ribbon on routine snaps, and defaulted new Dynasty careers to `Key moments` replays.
- **Pre-snap cleanup & visual reads:** Deduplicated repeated `"Unconfirmed look"` forecast text, added double-click and `1`/`2`/`3` + `Space` quick snapping, scoped automatic `Coach's pick` badges to guided drives, challenges, Gauntlet, Drive 1 and Hint requests, and added SVG field read-zone highlights on card hover/focus.
- **7-hub Dynasty navigation:** Consolidated the 17-item sidebar into 7 hubs (`This Week`, `Game Day`, `Playbook`, `Team`, `Recruiting`, `Program`, `League`) with a sub-tab bar for multi-view hubs and moved Coach's Notebook into the top status bar.
- **Unified front door & Dynasty bridge:** Promoted **Play One Drive** and **Today's Gauntlet** (`#N` with daily streak tracking) directly on the title screen, added **Take over in Dynasty →** after One Drive wins and Gauntlet finishes, and added `&beat=N` friend target links and verdicts to shared Saturday Gauntlets.
- **Mid-game player milestones & League Workshop import:** Surfaced real season milestone and top-5 Heisman Watch badges on field spotlights, tooltips and live callouts, and added prominent custom league JSON import controls in New Dynasty Setup Step 1 and Step 5.
- **Accessibility:** Fixed Hall of Fame empty-state list markup on the Legacy page (`ul.lg-hof`).

## v1.4.1 — Matchup and dynasty fixes

- See Training Center recoveries in The Wire the week they happen. Spring and fall camp payoffs appear there too, including after a reload.
- The pregame view of a game you coach live now clears the same recovered players as the real game.
- When your staff recommends Pressure the QB, that plan carries the Staff pick tag. Delegated weeks now follow the recommendation.
- Recruiting H2H follows a recruit who flips. The win moves to the new school instead of giving each rival one.
- The road crowd cue shows on third down only, which is when the crowd affects the play.
- A Saturday Gauntlet result copied from the website includes a link that opens the same challenge. The daily challenge now changes at your midnight.
- Training Center text states the weekly chance that an injured player returns a week sooner.
- Tidied This Week tiles, the deciding-snap link, Latest Results and the Staff page wording. Unranked opponents say Unranked.

## v1.4.0 — Matchup stakes and connected dynasty

- Copy a Wordle-style Saturday Gauntlet result summary (`Copy result`) beside your challenge code at the end of a run, with a selectable fallback when clipboard access is unavailable.
- See second-half weather shifts directly in the Halftime Adjustment dialog (with heavy-personnel suggestions when rain or snow moves in) and feel loud or hostile road crowds on third downs in large stadiums and rivalry games.
- Staff gameplan recommendations now account for Saturday's weather forecast when harsh wind or heavy rain/snow limits the deep passing game.
- Leader captains and active pro or Pro Bowl positional alumni now host visiting recruits, adding a labeled pitch boost and naming the host on the visit receipt and booking preview.
- Training & Performance Center upgrades accelerate multi-week injury recovery, log named recovery and camp development payoffs in The Wire and Program view, and boost Card Game Day play mastery.
- Rivalry wins add a bounded recruiting pitch edge when both rivals contend for a prospect, and head-to-head signings track Recruiting H2H in the rivalry series and Rival Watch.
- Retained the established 1.3.1/1.3.2 card odds after a 960-game equal-roster comparison showed an experimental deck-balance rule widened the spread from 6.7 to 11.25 points.

## v1.3.2 — Safer updates and smaller saves

- Take an update from the main menu when your dynasty is saved, or choose Later. An update in another tab leaves your game open.
- A slow connection falls back to the offline game after three seconds when a cached copy is available. Android installs use the Call Sheet arrow.
- The browser can request persistent storage after a successful save. Check Options to see if your browser granted it.
- The desktop app compresses large player and game histories and keeps existing careers readable. It protects against interrupted writes and tells you when a save needs a newer version.
- Card values and matchup odds stay at 1.3.1. The balance report now compares team yardage and deck win rates over the same schedule.

## v1.3.1 — Fourth down with a purpose

- In touchdown challenges the staff recommends going for it on fourth down and explains why. You can still choose to kick.
- In Four-Minute Offense the staff recommends keeping the ball until a kick can use up the remaining clock. Ordinary games use the same field-position rules as before.

## v1.3.0 — Build a Dynasty

- Play three spring reps with two candidates against the same opposition, review the matchups and choose a starter. You can finish a comparison later.
- Decide who to keep before departures. Offer NIL or promise four appearances next year. Your staff tracks the commitment during games.
- Take a coordinator to your next job if the new program can afford it. When an old assistant faces you, see which parts of the previous system still apply.
- Open Film Room from the last call or Match Hub. Watch a play, review both card totals and try another legal call. Practice leaves the score, rewards and next draw intact.
- Share a Saturday Gauntlet code. Your friend starts with the same playbook and five opening situations, then makes their own calls and drafts.
- Dynasty reuses installed artwork. Browsers compress large, compatible history chunks and the Mac app avoids measuring the same archive twice.
- A combo now pays out when the play reaches the matchup it affects. A sack before the Key leaves a Key bonus available for another attempt. On a two-down plan, the staff puts more weight on avoiding a sack and setting up a short fourth.

## v1.2.0 — Win the Matchup

- Watch each bonus land on the card total, see who won each duel and understand an upset. New coaches see all coached snaps. Your replay choice, motion and skip controls still apply.
- Use tempo and timeouts beside the score, act on first-half film and choose when to double a dangerous receiver. A defensive read has a cost when the offense counters.
- Go back to play action after two strong runs in five snaps or two runs in a row. Both paths share a single Establish the Run reward.
- Track visiting recruits and early role promises during the game. Staff prep follows the actual opponent through conference titles, bowls and every playoff round.

## v1.1.1 — Trust and polish

- Keep a chosen reward in view and see its name before deciding where it goes. Each school has its own crest in Quick Battle.
- See consistent scouting confidence across a hand, even when different defensive looks predict the same yardage. Balanced coaches mix calls according to what they just ran.
- Find Program under My team and see starter competitions on the weekly desk. The Quarters diagram shows four deep zones.
- Carry Dynasty volume and mute into Card Game Day. Standalone Quick Battle keeps its own preference.

## v1.1.0 — One More Game

- See a reason for each quick call and compare the coach’s pick with your own read. The optional first drive teaches the next action on the field. Full Sheet and manual tactics stay available.

- Jump into a single possession from Quick Battle. The next challenge rotates as you earn helmet stickers. Start a season with a kickoff or scout your opponent first.
- Run out of time in Need Six and you can retry in hurry-up. Clear a drive and jump straight to the next unearned sticker.
- Switch between Key Moments and Every Snap during a game, see why the staff handed you the headset and review what happened while they coached.
- Choose Head Coach, Play Caller or Total Control in This Week. Mix responsibilities, review the staff’s choices and keep any prep you’ve set yourself.
- Follow a player’s progress from the weekly desk. Open a school record in the museum to revisit the game where it happened.
- Open a pack instantly or skip the remaining reveals. See what you own and how the card would fit before you take it.

## v1.0.0 — Call Sheet

- Make a promise to a player, follow his actual snaps and see how your decisions affect trust, development and transfers.
- Recruit across several classes, answer rival pitches and choose where a shared NIL budget will have the biggest impact.
- Scout returning opponents, follow the coaching carousel and see the league change through the Saturday Desk and season archives.
- Build a formation deck, call an audible or practice a new play. Two deep safeties can take away a covered route. Coordinators adjust to recent calls without abandoning a staple all game.
- See your team in illustrated player cards, home uniforms and stadiums. Relive a signing class or a championship, or skip straight to the next choice.
- Fund campus projects, negotiate a contract and fill the school museum. Start a challenge, share a league template or commit to one Ironman timeline.
- Install both game modes together for offline play. The desktop alpha uses a separate Call Sheet identity and local profile. Start a fresh career for this release.

## v0.53.0 — Career challenges and League Workshop

- Choose Fallen Giant, Death Penalty, Mercenary or Underdog in New Dynasty. Track the rules and your progress on This Week.
- Generate a league by seed, edit schools, colors, conferences and rivals, then export a validated template. Ten or twelve conferences share the 120-school calendar and 16-team playoff.
- Opt into Ironman for one continuing local checkpoint, separate from the three regular saves. Resume even during a card decision. A new run requires confirmation before replacing an existing one.
- Preserve deferred history when copying a dynasty to another slot. Keep active decisions consistent through rapid autosaves, including pregame package changes.

## v0.52.0 — Build the program

- Fund a stadium, training facilities or football operations. Choose staff retention, recruiting time or player support from the same campus budget, and decide which booster pledges you can keep.
- Design school colors, helmet, sleeves and crowd treatments. Open the school museum to revisit a season, opponent, coach, star or archived championship game.
- Earn better offers, negotiate guarantees and exit clauses, and see the cost of a move. Coach specialties travel with you. School collections, facilities and accounts stay behind.

## v0.51.0 — Saturday in the stands

- Carry familiar illustrated faces from the roster into a player’s dossier. Home venues reflect the school, light and weather.
- Follow live drives with a clearer score, ball camera and jersey numbers. See different card finishes in the hand and in packs.
- Reopen the Signing Day desk after a save and skip the remaining announcements or celebrations.

## v0.50.0 — Call it at the line

- Build formation-specific wristbands with actual eligible players. Rotate tired receivers and keep a starter in when needed.
- Spend one Command to check a call against the same defensive look. Save and return to the decision without a new hand or clock change.
- Craft three reserve play variants, learn coaching specialties and review the matchup that swung a play.

## v0.49.0 — Saturday Desk and familiar rivals

- Watch one optional weekly report with advance picks, a changing playoff picture and highlights linked to recorded box scores.
- Check program trends, track an interim head coach through the offseason and see which assistants carry a playbook to their next job.
- Returning opponents can prepare for a favorite play or formation. Change personnel or call a different concept to exploit the adjustment.

## v0.48.0 — Signing Day

- Set the staff’s recruiting focus and decide who can reserve NIL. Renegotiate from a prospect’s dossier and see how a rival responds. A shared pool pays for recruiting, retention and transfers.
- Follow three dated junior reports through enrollment. Pipeline gains reward playing time, graduating contributors and a continuing staff. Watch contested commitments or skip to the recap.

## v0.47.0 — An opening in the slot

- In Week 2, decide whether a reserve receiver has earned 12 snaps. Trust follows the actual rotation. See snaps, targets and your quarterback’s timing in the player file and pin the player for later.
- Follow competition, mentorship, breakouts and slumps. Open the box scores behind player milestones. Card battles credit the players on the field, including reserves.

## v0.46.0 — Coach’s Notebook

- Track the season, open completed box scores and find recruiting needs by position. Pin players or prospects to a team’s save. Pins carry into enrollment and begin measuring staff grades instead of recruiting interest.
- Browse numbered team jerseys, filter the roster by pins or availability, open coaching profiles from the staff cards and set individual training directly from any player file.
- Schedule and Stats open directly even when a game is ready to play. Use section shortcuts on longer pages. Development holds the camp charts until results arrive.
- Watch the last coached scrimmage play at three speeds. A separate replay field uses the recorded personnel, routes and outcome. Moving the scrubber has no effect on the game.

## v0.45.0 — Game day cards

- The weekly dashboard puts the next matchup, the next decision and any saved drive up front. Team tools and league history have separate navigation groups.
- Quick calls now pair football photos with route diagrams, expected yards and conversion odds. Identical copies stack on the full sheet.
- Numbered player cards show the formation. The featured player changes with your call. Hover, tap or use the arrow keys to inspect any player.
- The camera follows the ball during coached snaps. Staff simulation and reduced motion keep the wide view.

## v0.44.0 — Saturday school

- New illustrated title, program and game screens, faster weekly navigation and help for the page you are on.
- Play six practice situations, ask for an explanation before a snap, or try eight new offense and defense cards.
- Use weekly practice to learn a specialty play or improve an existing call. Preview a deck change before you save.
- Find position needs and close races, compare roster roles, and choose when to spend your head coach’s follow-up. Campus visits now check the right priorities.

## v0.43.2 — Postseason simulation fix

- Card games finish when a team has no available quarterback. Team totals still record passes and sacks, with individual statistics credited to players who took the snap.

## v0.43.1 — Battle saves, collection repair, and coaching advice

- Save & return to Dynasty waits for the checkpoint to finish, works with autosave off, and keeps the battle open if the save fails.
- Old playbooks repair each base sheet to four different calls with a free option. Displaced owned copies go to reserve, and player signatures, mastery, and Ring of Honor history are preserved.
- Defense advice counts loaded boxes, the third-and-seven report refreshes when an equipped signature changes, and fourth-down advice uses the actual score and field position.

## v0.43.0 — NCAA-style Recruiting visual overhaul & expanded Scouting Center popup

- **Expanded 2-column Scouting Center modal (`#recruitDialog`):** Expanded the recruit popup to `min(1240px, calc(100vw - 28px))` and `92dvh` with a sticky team-colored hero header, a 1-click `.rc-modal-toolbar` (`Add to Board` / `On Board`, `Quick Film`, `Full Evaluation`), and a 2-column dashboard layout (`.rc-modal-grid`) pairing Scouting/Identity on the left with Recruiting Battle/Pitch/War Room on the right.
- **NCAA-style charts & visual bars:** Added fog-honest `0–100` uncertainty range tracks (`.sd-track`) on Scouting Domains, a 5-step Recruiting Stage Stepper (`Open` → `Top 5` → `Top 3` → `Finalist` → `Committed`), a Top 5 team-colored horizontal bar chart with school crests and `YOU` badge, an inline SVG weekly interest sparkline (`.rc-sparkline`), and diverging pitch grade bars (`A+`–`D` pills) in `Your Pitch`.
- **Popup-first Board mode & prospect card cues:** Added a `Popup Board` toggle (`[data-rw-popup-toggle]`) in Recruiting Mode that expands the prospect list into a 2-column card grid and opens the expanded Scouting Center popup on click; added 1-click `Scout ↗` buttons (`.rw-open-popup`) on desktop cards, visual interest bars (`.rw-interest-bar`), position pills, and a bold `Open Scouting Center ↗` dossier CTA.

## v0.42.0 — HUD compression, stadium audio & impact, unified branding, logo medallions, and Quick Saturday Huddle

- **Battle HUD & Quick Call Sheet compression:** Consolidated `#visitorsBtn`, `#comboBookBtn`, and `#goalsBtn` into a single `#matchHubBtn` opening a tabbed **Match Hub** dialog (`Combos`, `Game Card`, `Visitors`); merged pre-snap Quick Call Sheet text clutter into a single `.quick-read-strip` (`#quickClue` + confirmed look chips) plus a collapsible `Coach's notes` drawer (`.quick-brief-fold`); streamlined Quick Call cards into a 4-tier layout (title/CMD, chalkboard SVG, unified `.quick-pips` row, actor/1-line aim/forecast + compact mastery bar) with card-deal stagger animations.
- **Upgraded stadium Web Audio & impact feel:** Added `DynamicsCompressorNode` mastering, warm detuned filtered brass synthesis (`S.brass`), 3-band stadium crowd swells (`S.crowd`), dual-tone warble whistle (`S.whistle`), tactile card select/deal cues (`S.cardSelect`, `S.cardDeal`), and `S.bigHit()` + `.stage-impact` micro-zoom pulse on sacks, turnovers, and 20+ yard explosives (strictly respecting `FX.reduce` and `prefers-reduced-motion`).
- **Call Sheet × Front Office visual unification:** Unified `client-shell.js` rail branding (`CS` shield, `Call Sheet · Front Office` sub-brand, `Call Sheet vX.Y.Z` footer while preserving `alt="Dynasty Lab"`), switched `new-dynasty-setup.css` display headlines from Georgia serif to `Barlow Condensed`, and harmonized `card-gameday.js` Deck Room / Collection / Card Settings surfaces to Midnight & Brass tokens.
- **Crisper large school logo medallions:** Replaced upscaled 74px–84px sprites in `new-dynasty-setup.js` with `.setup-program-medallion` combining the 128px Meshy 3D helmet atlas with a native-scale 32px school crest badge, plus crisp medallion framing on `.masthead-mark`.
- **15-second "Next Saturday" weekly loop:** Added `.cpn-quick-week` (`Quick Huddle`) inside `#cardDeskLink` on `This Week` with 1-click canonical staff delegation for pending weekly decisions and prep plus direct `Kickoff vs ... →` / `Next Saturday →` progression.

## v0.41.0 — Recruiting showcase visits, holographic cards, prep badges, and Game Ball honors

- **Recruiting ↔ Gameplay showcase bridge:** Uncommitted recruits visiting for a home game now appear on your sideline (`★ Visitors` HUD pill + portrait modal), highlight matching plays on your Call Sheet (`★ WATCHING`), trigger live `★ RECRUIT IMPRESSED!` arcade callouts when executed, and earn real postgame recruiting interest (`+1.5` to `+3.0`) on return to Dynasty.
- **Prospect chalkboard fit & sticky Recruiting Board:** Prospect dossiers and cards now display miniature chalkboard route/coverage thumbnails for the plays a recruit supercharges in your active playbook, a Playbook Fit Grade pill, and `★ Visiting Wk X` tags; the Recruiting Board dossier now stays pinned and scrollable beside the prospect list at `1440×900`.
- **3D holographic card craft & mastery bars:** Added interactive pointer-driven 3D tilt and specular foil glare (`wireCardTilt`) on Rare, Legendary, Evolved, Signature, Legacy, Foil, and Gold cards (honoring `prefers-reduced-motion` and hover capability), plus compact evolution mastery progress bars (`masteryBarHTML`) on Quick Call cards and Deck Room/Collection cards.
- **Broadcast momentum bar, prep edge badges & Game Ball honors:** Added a live team-colored momentum tug-of-war bar below the scorebar (`momentumShare`), surfaced labeled Weekly Prep/Scheme/Era badges (`PREP +1`, `SCHEME +1`, `ERA +0.5`) directly on Quick Call cards (`cardProgramEdges`), upgraded pack reveals with `★ Fits a targeted recruit` callouts, and overhauled the postgame screen into a **Game Ball & Honors** ceremony with MVP portrait, duel record, Game Card objective progress, and Recruiting Buzz.

## v0.40.0 — Chalkboard cards, Combo Radar, Game Card objectives, and Saturday Gauntlet

- **Chalkboard card art & battle juice:** Shared mini chalkboard route, coverage, and tactic SVG diagrams across Quick Call cards, Deck Room, Collection, and reward packs; live Drive Heat pill and hot-stage border; post-play field chalk trail; ascending combo chain audio/spark payoffs (`COMBO ×N`); and immediate `#ticker` feedback on snap.
- **Combo Radar, Combo Book & 4 new combos:** Expanded combos to 16 (`Goal-Line Boot`, `Two-Minute Dagger`, `Double-Move Trap`, `Coverage Sack`), added live `comboRadar` (`ready` + `oneAway`) with an interactive Combo Book modal in battle and a Deck Combos & Synergies strip in Deck Room.
- **Coach's Game Card & Saturday Gauntlet:** Added 3 seeded per-game objectives (`Goals` HUD modal) that unlock a `+1 Bonus Pack Choice` on completion of 2+, plus the replayable 5-drive seeded **Saturday Gauntlet** championship mode with 4 playbook archetypes, between-drive borrowed tactic drafts, and Mastery Stars.
- **Quick Tactics, two-way control & bug fixes:** Surfaced playable Quick Tactics chips directly under Quick Call cards, added live `Control` switching (`Offense only` / `Both sides` / `Defense only`) in Game Settings, tightened uncoached staff drive pacing with a 1-click `Coach this drive` button, fixed dead-ball pre-snap penalty Command/tendency leaks, split 4th-down punt reasons (`< 40` vs `>= 40`), clarified scheme install attribution, fixed Setup Stepper and topbar Sound/Date overlaps, fixed Full Call Sheet sticky tray clearance, and labeled away Week 1 walkouts as `Season Opener`.

## v0.39.3 — Playbook repair, battle pause, 4th-down reasons, and 390px polish

- **Playbook repair & safe resume:** Invalid or legacy base calls in saved playbooks repair from default base calls instead of wiping collection, reserve, mastery, or Ring of Honor; failed battle resumes clear corrupt active-battle state and report the recovery instead of leaving the title or Dynasty screen stuck.
- **Mid-game pause & 4th-down clarity:** Added "Save & return to Dynasty" in Game Settings during live Dynasty card battles, added plain-language 4th-down recommendation reasons (`fourthRequest.reason`), and validated `fourth` choices before clearing pending state.
- **Deck editor & battle accessibility:** `deckAdvice` now computes defensive identity on the Defense tab, caches 3rd-and-7 hand simulations across edits, and shows unsaved-changes state; battle overlay marks `#app` inert with `aria-modal="true"` and returns focus on close; Escape on `#driveEnd` no longer silently commits "Back to Key Moments".
- **Touch & 390px mobile polish:** Fixed touch-device player tooltips, added dash patterns and screen-reader matchup notes to field glows, switched `#look` on ≤600px full sheets to single-row horizontal scroll, raised skip/redraw/auto tap targets to 44px, scaled weather canvas for Retina DPR, and added `font-display: swap`.

## v0.39.2 — Quick sheet tradeoffs, matchup swaps, isolated previews, and AI diversity

- **Quick Call Sheet tradeoffs & tactic tips:** Comparative tradeoff badges (`Best odds`, `Best stop odds`, `Higher ceiling`, `Limits gain`, `Saves Command`, `Safer call`), `~` prefix on unconfirmed looks, 1-line tactic tips, and Full Sheet goal-to-go gain display.
- **Turning-point film payoff & reversible pregame swap:** Install practice shows the `+6` payoff summary in both This Week and Deck Room, preview-only turning-point film links straight to Practice this week, and Game Day offers a reversible one-click pregame matchup swap.
- **AI coordinator diversity & walkout polish:** Coordinator call selection adds repeat decay and scheme identity bonuses; stadium walkouts frame event stakes and accessibility polish (Equipped badges, lock descriptions, reward pack focus outlines).
- **PWA & preview isolation:** Scoped service worker caches and IndexedDB/`localStorage` keys for `/preview/<name>/` builds, isolated `/` vs `/battle/` navigation caching, and added `card-browser` CI coverage.

## v0.39.1 — Deck selection and postgame practice

- Deck editing shows owned copies and live team and card-type limits. The fourth signature slot can be used when facilities unlock it.
- Program packs honor the chosen destination. Collection shows where the latest pick is and opens the editor on that card.
- Turning-point film shows the recorded quarter and suggests calls for the controlled side. Practice from the postgame film earns six mastery reps on advancement for an eligible card in the deck.
- This Week puts deck and pack shortcuts above the rundown on phones.

## v0.39.0 — Signature sculptures, stadium walkouts, honest reads, and drive film

- **3D signature art, equipment & foil packs:** Position signature sculptures with team-color tinting across cards, Deck Room, and Ring of Honor; equipment illustrations on tactics and weekly drills; interactive peel-open foil reward packs.
- **Stadium walkout intros:** Postseason, rivalry, and home-opener tunnel walkouts with skip and reduced-motion support.
- **Honest pre-snap uncertainty & smoother duels:** Unconfirmed defensive looks show yardage/conversion ranges until scouted; extreme duel stacks and second-half blowouts taper smoothly with earlier backup rotation (`+24` Q3 / `+21` Q4).
- **Saturday rundown & turning-point drive film:** One-tap This Week rundown strip, postgame/Deck Room turning-point snaps with practice reps, and meaningful visit pitch focuses.
- **Integrity & mobile polish:** Fixed Drive Challenges title click-through, camp/preseason depth preservation, takeover regular-season goal tracking, and compact 390px Full Call Sheet layout.

## v0.38.0 — Recruiting weekends and midseason takeover

- Choose a home date for up to three priority recruits. Position pairings and rivalry games can strengthen the pitch, and the recap shows the observed interest change.
- Advance to rivalry week, a scheduled five-star visit, or the next redshirt decision and get a recap of the weeks covered.
- Compare a backup and incumbent over matched practice snaps in Recruiting Outlook, then select the starter.
- Card Game Day brings back verified recruiting battles with opposing starters and lets you bracket an eligible receiver.
- Take the Vermont State interim job at 2–5 in Week 8. Win three of the final five to earn the permanent job.

## v0.37.0 — Dynasty decisions

- Recruiting Outlook identifies departing starters, returning understudies, recruiting options, and spring progress.
- The Season tab shows conference title paths, games to follow, and how the playoff field is shaping up.
- Standout seasons can earn head coaching invitations, and schools can counter outside offers for their coordinators.
- New Dynasty adds the Next Man Up and Conference Crown scenarios.
- The Coach’s Desk follows up on last week’s choices and surfaces the next required decision.

## v0.36.0 — Players of the Week and retired numbers

- **National Players of the Week.** After every regular-season week the best offensive and defensive performances in the country are named from the box scores. This Week shows last week's winners, and when one is yours The Wire says so (and counts how many he has this season).
- **Retired numbers.** A former player with a national award or a first-round draft result who finished at your program can have his number retired from the Program page: one a season, twelve in all. No newcomer is given a retired number; a player already wearing it keeps it until he leaves. The Wire reports the ceremony.

Saves carry over.

## v0.35.0 — The board, the stadium and the long view

- **A bet with the administration.** Before the first game the board offers three optional promises beyond its expectations (more wins, a higher finish, the conference, the rival or the title). A promise joins your season goals as a Wager: deliver it for +8 confidence and +2 booster goodwill in the season review, miss it and lose 6. No bet changes nothing, and the staff never bet for you.
- **Home streaks.** Every program's run of home wins is counted. This Week names yours from four straight and warns about the other program's from five; long runs get a name (Home cooking, The Fortress, Untouchable). The Wire reports reaching 10 or 20 straight, and ending someone else's run of eight or more. Streaks start counting with this version.
- **Program traditions.** Long runs earn a named tradition: The Fortress (10 straight home wins), Owning the rivalry (5 straight), Winning tradition (5 straight winning seasons) and Bowl tradition (5 straight bowls). While it lasts, each adds +1 fan support every offseason (up to +3) for your program; The Wire reports when one begins or ends, and the Program page shows the living ones and the ones you are building.
- **Your dynasty in one page.** History now opens with your whole career: seasons, record and posts, the current program by decade, your best team, the award winners and first-round picks you coached, and your rival, nemesis and favourite opponent.
- **Smaller saves.** Players who left without a pro deal no longer get a draft-history row (about half of draft history). They keep their draft result on their own record, and older saves drop the rows when loaded.

Saves carry over.

## v0.34.0 — Rivals, goodbyes and hardware

- **Coaching rivals.** The game keeps your record against every opposing head coach, following him by id across schools (and you across yours). A coach you cannot beat (three or more meetings, three or more losses, a third or fewer won) becomes your **nemesis**; one you always beat becomes your **favourite opponent**. This Week says how it has gone before you meet a coach again, and the Program page lists the coaches you have faced most. Older saves are filled in once from the game archive.
- **Senior Day.** In the week before the last regular-season home game, This Week lists the seniors playing their last home game, with career starts, best numbers, honours and how each one arrived.
- **Pro alumni come home to coach.** A former player of your program who finished a pro career of three or more seasons may apply for your coordinator, strength or recruiting jobs (on his side of the ball). His card shows his draft and pro career; he is loyal, asks a little less and his name helps recruiting. AI programs' hiring is unchanged.
- **Trophy case.** A Program page section with every national and conference title, bowl win, the rivalry trophy (and who holds it), national awards, Coach of the Year and pro Hall of Famers. Empty shelves stay visible.
- **Season card.** The Season in Review has a "Save season card" button: one 1200×630 image of the year in your colours (outcome, record, ranking, the season game by game, the defining win, leaders and awards), saved to the device as a PNG. Nothing is uploaded.
- **Trap games and statement wins.** This Week warns when your ranked team plays an unranked .500-or-better opponent right before a top-15 opponent or your rival, or right after a top-10 win. Beating a top-10 team while unranked (or ten places lower) goes in The Wire as a statement win.
- **"You saw him first."** When a player you signed as a three-star or lower (or with a modest staff grade) goes in the first three rounds or wins a national award, The Wire says so and quotes his scouting receipt from signing day.
- **Thin and deep draft classes are explained.** The draft board on the Records page says how many underclassmen declared early against the classes before it.
- **Legacy travels with your backups.** Achievements, cross-save records, the Legacy hall of fame and challenges were kept only on the device, so an export or a move between the web and desktop builds lost them. Exports now carry them, and an import merges them in without erasing what the device already has.
- **Faster weeks.** The recruiting funnel reuses each program's scholarship limit within a week instead of recounting it for every prospect: about 25% less time per season, with identical results for a fixed seed.

Saves carry over. The coaching-rival ledger adds about 1 KB a season; nothing else new is stored.

## v0.33.1 — Honest NFL outlooks and a harder Hall of Fame

- **The NFL outlook no longer reveals true ratings.** The outlook in a draft-eligible player's career chronology printed his true ability, true NFL traits and true room to grow, on any team's roster, which bypassed scouting. It is now built only from your staff's scouting ranges for current ability and upside (the same ranges the profile shows) and gives a projected round range, a grade range and a ceiling range. Better scouting narrows it. The pro scouts' hidden read stays out. The real draft still uses the true grade.
- **The Pro Football Hall of Fame takes sustained greatness.** Eight Pro Bowls alone, or six plus two rings, no longer qualifies. Induction now takes five All-Pro seasons, nine Pro Bowls with two All-Pro seasons, or seven Pro Bowls with three All-Pro seasons and a ring, after the real five-year wait (was three). Measured on 15 draft classes from five-season runs: about 2.2 inductees per class (0–4), down from 3.6 (0–7). Ten-season runs read higher (2.0 and 4.1 a class on seeds 7 and 11, against 3.5 and 6.1 before); see `docs/DYNASTY_WORLD_MEASUREMENTS.md`.
- **A marquee home game no longer hides the week's result.** Since v0.32.0 the booster payout message replaced the "Week N final" status line, so the result never showed and the win or loss sound never played. The payout is now added after the result. This also fixes an intermittent failure in `tests/season-features-browser.js`.

Saves carry over. Careers are derived, so existing alumni are re-judged under the new rule; anyone previously shown as a Hall of Famer who no longer qualifies stops being listed.

## v0.33.0 — World follow-ups and the pro pipeline

- Current locker-room and pro milestones appear in the existing Wire and short briefing; resolved incidents replace their original flashpoint.
- AI programs weigh media gains, travel, rivalry and competition before accepting a conference invitation. A declined offer can move to another eligible program.
- Earned pro Hall of Fame inductions receive a restrained Ring of Honor ceremony. Alumni survive program renames; profiles show only completed pro seasons.
- Early draft entry checks the completed college clock correctly, including redshirt years. Ordinary sophomores cannot leave after just two seasons; juniors are considered.
- Recruiting narrowing warnings offer a legal next action using disclosed information and explain when there is no useful immediate response.
- Build checks catch unassigned tests and inconsistent full/fast/slow lists. Current documentation distinguishes source changes from publication.

### Pro pipeline

- **Every prospect has an NFL grade.** The draft grade is built from how a player's game translates: true ability, the traits the NFL pays for at his position (processing and accuracy for a quarterback, speed for a corner, power for a guard), college production, room still to grow, durability and injuries, how his style translates (a Long-Frame Project grades lower now with a higher ceiling; an Island Protector is ready now), exposure from his program, and a scouts' read that is fixed for each player. The draft board adds the value of his position, so a quarterback, edge rusher or tackle goes before an equally good guard or back, and kickers and punters no longer fill the first round. Early declarations read the same grade.
- **Every pro career is followed.** After the draft each player's career plays out a season a year: how far he develops toward his ceiling, boom or bust, the chances his draft slot buys him, how long he lasts at his position, seasons starting, Pro Bowls, All-Pro teams, rings and the Pro Football Hall of Fame. About a third of first-rounders make a Pro Bowl, late picks rarely do (but a few late bloomers become stars), and most undrafted players never make a roster.
- **Pros pay the program back.** A national pipeline ranking gives programs that produce pros up to +4 in every recruiting pitch (shown in the pitch breakdown as "Pro pipeline"), and up to +1.5 more with recruits at positions where recent alumni are active pros. It builds over a few seasons. Alumni with active Pro Bowlers give one or two units a season to the booster fund.
- **See it.** A Pro Pipeline card on the Program page (pros produced, active pros, Pro Bowlers, rings, Hall of Famers, national rank, notable alumni with Steal and Bust tags), a pro career section in every drafted player's career chronology, an NFL outlook (grade, ceiling and what drives them) for draft-eligible players still in college, and your alumni's first Pro Bowls, rings, retirements and Hall of Fame elections in the news.
- **Cheap by design.** Careers are never stored: they are worked out from the draft record and a hash of the player's id, so the same record always gives the same career. Each drafted player's record gains two numbers (grade and ceiling), as does an undrafted player with a real chance to stick. Measured over six seasons: about 20 KB a season with every undrafted player included, less after that trim, against roughly 10 MB a season of total save growth; offseason time unchanged.

Saves carry over. Players drafted before this version have no stored grade; their careers are read from their draft score.

## v0.32.0 — A world that changes, a locker room and your own schedule

- **Conferences realign.** Every fourth offseason the conferences renegotiate their media deals. A conference's media value is the average brand of its members (prestige, fan support, facilities), and membership follows the money: the best brand in a weaker conference trades places with the weakest in the conference above, at most two swaps per window. Distance counts against a move (a point of appeal per 250 miles), every conference keeps twelve members, and rivalries split by a move are recorded and re-paired inside the new conference. Media rank pays every member 0-4 units into the booster fund each offseason.
- **Your program can be invited, or dropped.** An invitation is announced on This Week with the payout, schedule and rivalry it would change; the Next button stops once for it, and no answer by the preseason keeps you where you are. Being dropped is not a choice, but the new conference card on the Program page shows your media rank, payout, brand standing and whether you are invitation-likely or at risk long before the window opens.
- **The locker room.** Every player has a personality (Leader, Competitor, Steady, Quiet or Volatile) and a leadership score. Each team names four captains before Week 1; the staff pick two a side and you can change them on the Roster page. Chemistry moves every week with the captains' leadership, the core's morale, recent results, unhappy Volatile players and contented Leaders. It is worth up to +1.0, or costs up to -1.5, on offense and defense for every program, and a strong or broken room moves morale. A captain is less likely to transfer in his year.
- **Flashpoints.** An unhappy Volatile player can blow up at practice. Discipline him, back him, or leave it to the captains (who take it if you play the next week without answering). Two straight losses with a Leader captain can bring a players-only meeting instead.
- **Build your nonconference slate.** On the Season page, trade up to two nonconference dates a season, for games more than a week away: a marquee opponent for the rankings, a buy game for a likely win (one booster unit for the guarantee check), or a regional draw. The opponent swaps with another nonconference game that week on the same side, so home and away counts and every schedule rule hold. A marquee home game pays the boosters goodwill and the crowd when it is played. The card shows your nonconference strength of schedule against all 120 programs.

Saves carry over: realignment starts its four-season cycle from the season an older save is first played in, and chemistry starts neutral.

## v0.31.1 — Faster weeks

- **Weeks simulate faster.** The weekly recruiting pass did the same work for every program and recruit over and over; it now remembers what cannot change during the pass. A season simulates about a quarter faster. Results are identical: the same seed produces the same dynasty, down to the byte.
- **Engineering.** The Node test suite runs one worker per core; with the faster pass, the full suite takes about 25% less time.

Saves carry over. No storage schema change.

## v0.31.0 — Know when a recruit is narrowing his list

- **A warning before you miss a cut.** When a prospect on your board is close to naming his Top 5 or his finalists and your standing would not keep you in (no offer from you, or his interest below 65), his card, his board badge and the weekly reminder say so. It never shows a week or a number. The reminder stays quiet when the staff run recruiting.
- **Two features that never appeared now do.** The offseason reminder to choose featured development plans, and the development tendency clue in the development view, could not see the systems behind them. They work now.
- **Older games take less space.** Other programs' regular-season games more than eight seasons old keep the score, team statistics and their passing, rushing and receiving leaders. Your games, rivalry games and the postseason are untouched, and each player's season totals, records and injury history are kept on his record. From season nine this slows game-archive growth by about 16%.
- **Engineering.** `npm run lint` runs an errors-only ESLint over the built game and the Node scripts; it found the two features above.

Saves carry over. No storage schema change.

## v0.30.1 — Staff finish the week's decisions

- When the staff handle the week, they now work through every open decision. Before, one choice they could not apply stopped them, and because the optional game plan was handled first, a refused game plan could leave the required decisions open and keep the week's game from starting.
- A game plan you already chose for the opponent now counts as that week's preparation decision.
- If the staff's first choice is no longer possible (for example, the recruit they would prioritize already has a visit booked), they take another safe option. They still never make a promise, grant a role, approve a position change or give an injured starter a full workload on your behalf.

Saves carry over. No storage schema change.

## v0.30.0 — A national timeline

- **History has a national timeline.** Each archived season under the champion now opens to its award winners, its biggest upsets (a top-10 team beaten by an unranked team or one at least 12 places lower, using both rankings at kickoff) and the national season records set that year that still stand. Every entry opens the player's profile or the game's box score. Older browser saves can load past games from the timeline to see upsets.
- **Smaller archives for new departures.** Players archived from now on no longer carry an internal transfer-pressure note that only active players use, and their home coordinates are kept to about 11 metres. Nothing visible changes; existing archived players are untouched.
- **Engineering.** The 570 KB `app.js` core is split into 18 ordered parts under `app/`, spliced back into one closure at build time; the built game is unchanged apart from comments. A ten-season recruiting soak comparing v0.28.1 and v0.29.1 is recorded in `docs/RECRUITING_TIMELINES.md`.

Saves carry over. No storage schema change.

## v0.29.1 — Recruiting timeline fixes

- A prospect you never pursued no longer cuts you from his list. In v0.29.0 every prospect who published a Top 5 without you cut you, even if you had never contacted him, and a cut blocks all recruiting actions on him.
- Arrive late with an offer and strong interest and he can still add you to his Top 5 before he names his finalists. The card now says when you are off his list or not a finalist.
- Public decision dates never fall after the last recruiting week. A recruit who would postpone past it says he will decide on signing day, and a date already saved past the season comes due in week 12.

Saves carry over. No storage schema change.

## v0.29.0 — Recruiting on their own timeline

- Most recruits keep their decision timing private. Relationships provide clues, and a minority publicly announce a week with occasional explained changes.
- School fit, competition, completed visits, personality and seeded uncertainty shape readiness. Adding a prospect to the board no longer switches him to a fixed countdown.
- Top 5 and Top 3 cuts no longer reveal upcoming dates. Signing periods, scholarship rules and commitment flips remain in place.
- Existing saves keep their offers, lists, cuts and commitments. Midseason transitions are staggered, with no new storage schema.

Saves carry over. Timing changes apply when advancing recruiting; back up a dynasty before switching builds.

## v0.28.1 — New Dynasty Lab identity

- The approved wide logo now appears on the title screen, new-dynasty setup and navigation rail. The stacked alternate appears in About.
- Setup progress has its own row on phones, and both logos remain available offline.
- Desktop, 390px and 320px browser checks cover the new branding and setup re-entry.

Saves carry over. No simulation or save-format changes.

## v0.28.0 — Decide in the offseason, watch the live game

- **The offseason stops hold the decision, not just the news.** Before departures, the card lists the players closest to leaving with an NIL offer beside each. Offer a deal and the player's risk drops on the spot; release it and the money comes back. Before signing, a class that is over the limit lists its commitments lowest-rated first with a Release button, until it fits. Before the portal, the card shows the transfers who fit your program best: pursue them, put more attention on one, or drop one. When you move on, the portal's rounds play out, so the players you chased answer before the portal closes. The full screens are still a button away for everything else (promises, portal NIL, the whole list).
- **The live game has a field you can watch.** Coach It Live and Coach big moments now show the angled 3D field from the game replay instead of the flat strip. Each new play is acted out (the last four, if you advance several at once), then the field holds on the next snap with the line of scrimmage and the first-down line marked. The ball carrier is named. When a decision is waiting for you it comes first, under the score, and the field sits below it, so the score and the whole decision fit on the screen. With reduced motion the field shows the new formation without the animation. Before kickoff the strip is still there.
- **Pictures in Around Your Program.** Each item in the home dashboard's short briefing now has a small picture, like The Wire: a pennant for the next game, a rosette for a familiar face, binoculars for someone you follow, a jersey for your team and a globe for news from around the league. The binoculars and globe are new, modelled in Blender (about 16 KB).

Saves carry over.

## v0.27.0 — Trophies that turn, honors and art everywhere

- **Every rivalry trophy has its own art.** Rivalry trophies named after an axe, jug, barrel, anvil, spade, bucket or cannon now show that trophy in Rival Watch and the rivalry ceremony; before, they all borrowed the shield. The seven new pieces were modelled and rendered in Blender (`tools/blender/rivalry_trophies.py`), about 70 KB.
- **More stories in The Wire have a picture.** A hard hat when a facility level opens, a compass when a recruit goes elsewhere (lost, cut or flipped), a dumbbell when a player's development pays off, a mile marker for career milestones, and a podium for record chases and broken records. New coaches and recruiting fallout use the headset and the envelope. Also modelled in Blender (`tools/blender/props.py`), about 50 KB.
- **Season stories have pictures.** The season story cards on the home dashboard now carry art like The Wire does: the conference crown for the conference race, scales for a role battle, a seedling for an emerging player, a cornerstone for a cornerstone player, a dumbbell for development, a gold star for a breakout, and the existing first aid kit, locker room, megaphone, envelope and contract.
- **Every card heading has art,** except the four stat leader cards, which already show medals: offensive and defensive identity, the coaching tree, schedule and results, training plans, camp risers, position battles, development candidates, the transfer log, program records, the player archive and the game archive among them.
- **Rivalry trophies turn.** Winning a rivalry game shows the trophy turning slowly on the ceremony card, like the championship ring does, for all ten trophies and the shield. With reduced motion it stays still.
- **A ceremony for national awards.** When your players win a national award (Player of the Year, the position awards, Freshman of the Year) or you are Coach of the Year, a ceremony names them, with the Player of the Year statue turning above. It comes after the rivalry ceremony and before signing day.
- Six more Blender pieces for these: scales, a chalkboard play, a bonsai coaching tree, a seedling, a cornerstone with a trowel and a file cabinet (about 60 KB).

Saves carry over.

## v0.26.0 — Portal day, real quarter scores

- **Portal day.** When the transfer portal closes, the Next button stops before spring practice and announces every move that touches your program, one at a time: your players leaving first, then anyone who found no landing spot, then your new arrivals. "Announce the rest" shows them all, and the card ends with how many joined and how many left. Every move was already made when the portal was resolved; announcing them changes nothing.
- **Real quarter-by-quarter scores.** Games played from this version record the quarter of every score. The Game Day recap and the game summary show a line score by quarter (and overtime), and each scoring play says which quarter it came in. Games played before this version, and any game whose scores cannot be matched to quarters, still say that quarter scores were not recorded rather than guessing.
- **More art in play.** A coin toss on the live Game Day card, goalposts on fourth-down decisions, a money bag on Facilities & Boosters, the locker room on Transfer Watch, and a championship ring that turns beneath the trophy when you win the national title.

Saves carry over.

## v0.25.0 — Art on every screen

- **Every main screen has header art.** Roster, Roles & Packages, Game Day, Season, Newsletter, Statistics, Your Program, Player Development, the Offseason Lab, the Transfer Portal and History now each open with a small piece of art like Staff, Recruiting, Awards and Legacy already did. On a phone the art sits beside the title instead of above it, on those four screens too.
- **The Wire marks each story.** Each item in the weekly briefing has a small picture for its kind of story: a first aid kit for injuries, an envelope for recruiting, a contract for signing day, a duffel bag for transfers, a pennant for rivalries, a film reel for the next opponent and so on.
- **Medals for the top three.** The passing, rushing, receiving and defensive leader boards show gold, silver and bronze medals beside the top three.
- **Offseason stops and Draft Night have art**: a graduation cap before departures, a contract before signing, a duffel bag before the portal, and a helmet on Draft Night.
- **Card headings with art** on sixteen cards, including Season Goals, Top 15, Coaching Staff, Key Matchups, the drive log, Conference Standings, Camp Results, Awards Watch and the record books.
- **New milestone art**: a championship ring for a national title, a gold football statue for back-to-back titles, a gold star for a perfect season, a trophy cup for ten wins and a key for holding three posts.
- 38 new pieces in all, about 390 KB, kept for offline play. Thirty-four were generated with Meshy; the ring, pylon, football statue and key were modelled in code (`tools/procedural-art`).

Saves carry over.

## v0.24.0 — Signing day where you decide

- **Signing day is announced in the offseason.** When recruits committed to you are being pushed by a rival, or you are pushing someone else's commit, the Next button stops before the class enrolls and announces those decisions one at a time, yours first. "Announce the rest" shows them all. The card then says how many you kept or won and what is left of your class before you enroll it. Every decision was already made when the season ended; announcing them changes nothing about who signs where.
- The full signing day board, including programs other than yours, is still on the Recruiting screen.

Saves carry over.

## v0.23.0 — Timeouts, award art and a cleaner release build

- **Timeouts.** In a fully coached game, the last two minutes of each half now offer a timeout after a play that runs the clock, when your side has one left and a reason to stop it. A timeout keeps the time between plays, so only the play itself runs off. Your staff recommend when to use one and when to save it. Coach big moments, simulated games and live games saved before this release are unchanged.
- **Award and facility art.** Sixteen pieces from the November 11 art pack are now in the game: the four rivalry trophies (bell, boot, lantern and shield, matched to each rivalry's trophy name) on Rival Watch and the rivalry ceremony; the conference crown, bowl laurel and signing day cap on their ceremonies; the stadium, strength room and practice building on the three facility upgrades; trophies and game balls on career milestones (greyed until reached); and small header art on Staff, Recruiting, Awards and Legacy. All 16 add about 280 KB and are kept for offline play. The 3D models stay in the release as source files.
- **No test tools in the game you play.** The hooks the automated tests use are now only present under test automation. A player's browser and the desktop app no longer have them.
- **The offline cache skips art the game no longer uses**, saving a 520 KB download.
- **A fast test set.** `npm run test:fast` runs 550 unit tests in about 80 seconds; `npm run test:slow` runs the 32 slow simulation files. `npm test` still runs everything.

Saves carry over.

## v0.22.0 — Install it, play it offline, report a problem

- **The web game installs like an app.** In Chrome, Edge or Safari, use "Install" or "Add to Home Screen" and Dynasty Lab opens in its own window with its own icon.
- **It plays without a connection.** After one visit the game and its art are kept on your device. Open it on a plane and your saved dynasty is there. A new release still appears as soon as you are back online.
- **A stated security policy.** The game makes no network requests and loads nothing from another site, and the page now says so to the browser, which blocks anything that tries.
- **Report a problem.** About Dynasty Lab has "Copy problem details" (version, browser and the last errors recorded on your device) and a link to open an issue. Nothing is sent automatically and your dynasty is not included.
- **Credits.** About now credits the display typeface (Barlow Condensed, SIL Open Font License) and says how the trophy and helmets were made.

Not in this release: signed Mac and Windows installers (the builds still show the one-time install warning) and a licence file. Saves carry over.

## v0.21.0 — Phones and accessibility

- **Every control on a phone is a full-size touch target.** At phone width all buttons, dropdowns, tabs, disclosure rows and tappable names are at least 44 pixels tall. Before this, each screen had between 22 and 60 controls smaller than that. The four icon buttons in the top bar are 40 pixels so the program, record and week still fit beside them.
- **No more tiny text on a phone.** Text is at least 12 pixels at phone width; a handful of labels sit at 11 and nothing is smaller. Some labels had been 8 pixels.
- **Dropdowns say what they are.** The roster position filter, the depth-chart role pickers, each player's training focus, the position-change pickers and the statistics scope now have names for screen readers. Career milestone progress bars and facility levels are named too.
- **The schedule strip can be reached with the keyboard**, and the prospect list announces which prospect is selected in a valid way.
- **An automated accessibility check now runs with the browser tests.** It checks the title screen and all fifteen game screens at desktop and phone width and reports no serious or critical issues.
- **Recruiting keeps its first prospect high on a phone.** The two header controls share a row so the taller buttons do not push the list down.

Desktop layout is unchanged. Not done in this release: testing on a real iPhone, Safari and Firefox, a pass with a screen reader, and watching new players through their first hour.

## v0.20.0 — A world you care about

- **Every program has a nickname.** All 120 programs now have one of their own: the Chicago Metropolitan Skyliners, the Alabama Commonwealth Vulcans, the Montana Commonwealth Copper Kings. Each was invented for this game from local history, industry or wildlife. Nicknames appear on This Week, when you choose a program, on Game Day, in the end zones of the live field and on the final. Older dynasties get them too.
- **The offseason stops where there is a decision.** Pressing Next used to run the whole offseason. It now stops once before each of three stages and tells you what is at stake: players close to leaving before departures are processed, open scholarships before the class enrolls, and the transfer portal before it is resolved. Each stop offers the way to act and the way to move on. A stage with nothing to decide does not stop.
- **Your staff recruit until you take over.** A new dynasty starts with "Staff handle recruiting" on, so a coach who has not found the recruiting board yet still builds a class. This Week says so. Turn it off on the Recruiting Board whenever you like.
- **A new coach starts with the administration behind him.** Confidence begins at 60 (Backed) or the program's usual level if that is higher. Quick Start used to begin one bad season from the hot seat.
- **The season review adds up.** It read "8-5 against 8 expected — confidence 38 (Hot seat)", which looked like a pass. It now says what moved confidence: "8-5 met the 8-win target; season goals cost 4 (2 missed). Confidence 45 to 41 (Watched)."

Saves carry over. Program names are unchanged; only nicknames were added.

## v0.19.0 — Game Day worth coaching

- **Call every drive.** When you coach a game live, each of your possessions starts with a call: stay balanced, run the ball, quick passes or take shots. Each one trades something. Running protects the ball and the clock and gives up big plays; taking shots gains more per completion and costs sacks and interceptions. Your staff say which they would choose and why (the score, the clock, the weather or the matchup), and the card marks what you called last drive.
- **Call the big defensive downs.** On third downs inside your 30, in a one-score fourth quarter, or in the two-minute drill before the half, you choose to play it straight, bring pressure, drop into coverage or load the box. The call covers that one snap.
- **See what your call led to.** After each call the screen shows the next play and how the win chance moved because of it.
- **A field on the live screen.** The ball, the direction of the drive and the first-down line are drawn on a field under the scoreboard.
- **A live game takes the screen.** Scouting, preparation and last week's result step aside until the final, so the scoreboard, the field and the decision fit one screen on a desktop and on a phone. "Show scouting and prep" brings them back.
- **Coach It Live sits under the matchup**, not under a page of preparation.
- **A coached game is now about 15 to 22 decisions** (it was about 7). "Coach big moments" is unchanged and still stops only for fourth downs, late conversions, halftime and the final minutes.
- **Plain words in the play-by-play.** The feed says "Drive call · Run the ball" and the archived log says the coach "chooses to run the ball".

Measured over 480 simulated games with one call used every drive: win rate 49% to 53% for all four calls, so none is simply the best. Points scored ranged from 19.2 a game (run the ball) to 22.2 (take shots), with points allowed moving the same way. Simulated games and Coach big moments do not use the new calls and play exactly as before. A live game saved in v0.18 resumes without them.

## v0.18.0 — A dynasty that lasts

- **Backups are a ninth of the size.** Export now writes a compressed backup (`.json.gz`). A 30-season dynasty that exported at about 299 MB is about 35 MB; a first-season backup is under 4 MB. Import takes the compressed file as it is, and still takes older plain `.json` backups.
- **Exporting a long dynasty no longer builds one enormous block of text in memory.** The backup is written in small pieces, which is what made very long dynasties fail to export on devices with little memory.
- **A crash screen instead of a frozen one.** If the game hits an error it says so, tells you your last saved checkpoint is not affected, and offers a reload. "Copy details" gives you a short report to paste into a bug report. Nothing is sent anywhere; the record stays on your device.
- **Save size where you save.** Dynasty & Saves shows how much storage your saves use, and the game warns you once when the browser is nearly out of room, while there is still space to export.
- **A damaged backup is refused, not half-loaded.** A compressed file that is cut short gives a clear message.

Saves carry over. Measured in Node over 30 seasons (`npm run measure:long-save`); export on a phone is not yet measured. See `STORAGE.md`.

## v0.17.2 — Visible fixes on Game Day

- **The postgame panel fits the screen.** On wide screens the final was cut off on the right, hiding the home team, its score and part of the player leaders. Everything is now on screen at every width.
- **Staff no longer recommend kicks that cannot be made.** A 59-yard field goal on 4th and 9 in the rain was the staff's advice, because "in range" meant "past the opponent's 42". The range now follows the odds of making the kick, so wind and rain shorten it. Kicks past about 55 yards are not tried in simulated games or recommended in coached ones, and nobody is offered one past about 62. Too far to kick and too close to punt well, teams keep the ball on 4th and 5 or less.
- **Long field goals are harder.** The odds fall away past 52 yards: about 43% from 55 and 24% from 59 on a calm day. Games coached or simulated on Game Day score about half a point less in total as a result.
- **One week number everywhere.** The header said "Week 3" while the briefing and Game Day said "Week 4". Every screen, the save line and the title screen now name the week you are preparing.
- **Scoring flow names the play.** Each score lists the play that produced it, such as "A. Rhodes runs for 12 yards".
- **One final per screen.** After a coached game the Quick Box steps aside for the full recap instead of repeating the score.
- **No apology on simulated games.** "Drive detail unavailable for this archived game" is gone from the last-game card.
- **"1 sack", not "1 sacks".** Stat lines use the singular where it applies.
- **Phone notices stay out of the way.** They appear under the header instead of over the bottom navigation and the main action.

Saves carry over. Game Engine 2 calibration was re-measured on 480 games (was 120) and three limits were widened to fit the field-goal change; see `tests/game-engine-v2-calibration-report.js`.

## v0.17.1 — Mac downloads for every Mac

- **One Mac download for Apple silicon and Intel.** The desktop alpha is now a universal app, so it runs on every Mac that supports it; it was Apple silicon only.
- **Update notices work.** The desktop app checks for a newer version on the title screen, but it asked GitHub only for full releases and every desktop build is a prerelease, so the notice never appeared. It now sees prereleases too. (Players on v0.17.0 or earlier need to download this version once by hand.)
- **Install steps on every release page,** including the one-time step to open the unnotarised Mac app (Open Anyway in System Settings → Privacy & Security, or Control-click → Open on macOS 14 and earlier) and the Windows SmartScreen step.
- **The web game links to the desktop app** from About Dynasty Lab.

No gameplay changes; saves carry over.

## v0.17.0 — Real football results, a living league and recruiting that rewards effort

### Fixes
- A live game could be played to the final whistle and then never count: with a Coach's Desk decision pending, the lower **Coach It Live** and **Coach big moments** buttons still started a game that could not be recorded. Both are disabled until the decisions are made.
- Live win chance now accounts for team strength (about one point of margin per rating point, fading as the clock runs).
- League games simulated in the background now have the same mix of close games and blowouts as coached games (mean margin about 14, roughly one game in ten decided by 28 or more). They used to be far tighter (9 points, almost no blowouts), so your games felt like a different sport.
- The desktop formation view shows full names and role labels; the kickoff splash no longer clips long team names.

### A league that stays a league
- **Elite programs stay elite.** Recruits now choose among the programs that suit them best rather than a random handful, strong programs hold scholarships for the prospects they want, and leftover blue-chips go to programs on their list. The talent gap between the top and bottom of the league holds over decades instead of collapsing within five seasons.
- **Rankings carry preseason expectations early.** A top-ten team that loses its opener falls into the twenties, not the eighties; from week ten on the poll, conference title races and the playoff field are computed exactly as before.

### Recruiting effort matters
- Prospects commit only to programs that recruit them. A program that recruits nobody fills its class on signing day with two-star late additions; an unoffered recruit can no longer flip to you on signing day.
- **Staff handle recruiting** (and Sim Season) now builds a board as well as working it, signing roughly what a comparable program signs. Building your own board can do better.

### Players and games
- Play-by-play names the players: "B. Flores pass complete to A. Holt for 13 yards, tackled by B. Nakamura." Live, in the archived game and in postseason games, matching the box score.
- Live games pause only for real fourth-down dilemmas (about 3.5 a game instead of 6). Routine punts and short field goals use the staff call.
- About 48,000 possible names instead of 1,368: no duplicate names on a roster and no "Cole Cole". Every player's jersey number is unique on his side of the ball, by position band; existing saves are repaired on load.
- New dynasties start with realistic class years and redshirt freshmen, so departures no longer swing between 6 and 26 a year.

### Polish
- One **Coach It Live** button per screen; the game-week path shows a single current stage; the season review and departures steps autosave; the Full Setup card has its own button.

Existing saves load unchanged apart from jersey repairs. Live games saved mid-game before this version replay under the rules they started with. No save-schema version bump.

## v0.16.0 — Deeper football, facilities and first-Saturday coaching

### Weekly choices, player history and the first Saturday

- Delegated weekly choices apply the same real effects as manual choices and record who made them. Missing targets or unsupported options stop advancement rather than marking a decision complete. Staff do not invent new promises or in-season position changes.
- Staff territory suggestions preserve learning when the same coach keeps the same region. School-record and redshirt stories use recorded school/year production and the actual redshirt season.
- A homegrown first college start becomes a permanent factual entry in the player profile and school history, linked to its recorded game. Failed game transactions roll the milestone back; reloads and later weeks do not duplicate it.
- The opening briefing introduces two real players. The optional first-Saturday tour has three stops and opens collapsed content before introducing it; the original full desk tour remains available.
- Staff Assignments saves a conservative medical instruction for delegated worn-starter decisions: limit their role or rest them. A coach's manual choice takes precedence.
- **Coach big moments** advances between the existing coaching decisions. Paused games preserve the mode and explicit actions and rebuild the exact same session after reloading; old saves keep manual navigation.
- Preparation buttons expose selection and point-budget context to assistive technology. The yearbook contains keyboard focus and restores its opener when closed.
- Existing saves and archives are retained. No save-schema version bump or destructive migration is required.

### The game plays more like football

Coached and recorded games (Game Engine 2) have a richer play model. Quick-simulated games elsewhere in the league are unchanged.

- **Penalties.** About 9% of snaps end in a flag, in eleven kinds: false start, delay of game, offensive holding, ineligible receiver, offside, encroachment, defensive holding, pass interference, roughing the passer, unnecessary roughness and face mask. The team that was fouled takes the flag or the play, whichever is better for it, so a holding call wipes out a long gain and is declined after a sack. Fouls are enforced from the line of scrimmage with the half-the-distance rule, automatic first downs where they apply, and the down replayed otherwise. A foul never ends a quarter by itself. Flags land on real players and fill the `penalties` stat that has existed since v0.9 and was never written. A loud stadium rattles the visiting line and a sloppy team is flagged more. About 5.4 flags and 41 yards per team per game.
- **Weather and stadiums.** Every game has a roof and a sky derived from the home program's location and the calendar: about one program in ten plays indoors, the mountain west plays at altitude, the north gets cold and snow late in the year, the Gulf and the Pacific Northwest get rain. Wind makes long field goals less certain and deep passes harder, a wet or frozen ball is fumbled more, thin air lets kicks carry, a dome helps the passing game. A calm afternoon changes nothing. Conditions are shown on the matchup card and This Week before the game (the forecast), on the Game Day scoreboard with what they mean, and in the archived box score. They never draw from the gameplay random stream.
- **Returns.** Kickoffs are no longer always touchbacks: about 60% are, the rest are returned (23 yards on average). Punts are fair caught, downed deep or returned, with weather and altitude changing the distance. Returns can go the distance, rarely (about one in twenty games). The depth chart's Kick Returner and Punt Returner get the credit, and returns are in the box score.
- **Pressure.** A pass that is not a sack can still be a hurry. A hurried quarterback completes fewer passes, scrambles (as a real quarterback carry), or throws the ball away, and the rusher is credited with a pressure and the line with one allowed. The box score shows pressures allowed.
- **The replay and the books.** Flags, returns, scrambles and pressure appear in the play-by-play, the drive archive, the compact play log and the Game Cast replay. Team stats gain penalties and yards, pressures allowed and return yards, and the player box score gains Returns and Penalties tables. Attribution reconciles flags, pressures and returns to the team totals in every game. An archived drive that ended on downs now says so instead of "END".
- **Balance.** Measured against the legacy simulation over the same 120 real matchups: scoring 41.3 vs 42.5 points (it was 40.9), yards within 3 (it was 26 over), plays 115 vs 121. Bad weather lowers scoring by about three points, a dome raises it by under a point. `docs/v0100-CALIBRATION.json` was regenerated.
- **Saves.** A game carries its rules, so a live game saved in an earlier version rebuilds under the rules it was started with, and a game without rules plays exactly as before (checked against the v0.15.2 engine over hundreds of seeds). New player stat keys `returns`, `returnYds`, `returnTD`; archived games gain `conditions` and the extra team totals. Old games, saves and box scores load unchanged.

### Facilities and boosters

Facilities was one number that only rose by one when the board was thrilled. It is now something you build, on the Program page.

- **Booster goodwill and a fund.** Boosters give money each offseason, more when goodwill is high, the stadium is bigger and the crowd is loud. Goodwill follows wins against expectation and titles. You can also run up to three campaigns a season: a **Booster Dinner** is a steady gift, a **Major Gift Ask** is large when the base is happy and costs goodwill when it is not. Results come from a hash of the program, season and campaign, not a random draw, so reloading never changes them. The odds of an ask are shown on its button, and the page warns when the base is too unhappy for it to be worth trying.
- **Three build tracks, five levels each.** **Stadium & Game Day** (+2 fan support a level, so a bigger home-field edge, and bigger gifts), **Training & Performance Center** (+1 development at levels 2 and 4) and **Football Operations Building** (+2 recruiting hours a week a level). Each level also raises the facilities rating. A project is paid for out of the fund (4, 7, 11, 16 and 22 units), then takes one to three seasons to build. Two at a time. A project that is not yet fully funded can be shelved for a full refund.
- **The NIL trade-off.** A campaign's gift goes to the facilities fund or to this season's NIL budget, and unspent NIL can be redirected into the fund. Holding the starter and finishing the stadium are the same money.
- **Upkeep and diminishing returns.** Each level costs 0.9 units a season out of the gifts, so a program with large gifts keeps more buildings than a poor one, and a finished level adds +1 to the rating (not +2) once it is 90 or more. Gifts are shown net of upkeep.
- **The other programs build too.** Every program has a plan, on the same gifts, prices and upkeep. They spend by a fixed rule at the season rollover (finish what is underway, then break ground on their weakest track, one project at a time), with no campaigns, no NIL trade, no randomness and nothing in the news. Over twenty seasons the league averages about 7.6 of 15 levels (top programs 8.8, bottom 5.7); an engaged player reaches 12 to 13 with an empty fund.
- **Everywhere else.** The weekly hub announces a building that opens and money left idle in the offseason. Saves without a plan get one at the next rollover.

### Desktop

- **Saving a very large dynasty for the first time no longer takes minutes.** Importing or migrating a 20-season dynasty into the desktop app and saving it took 6 to 13 minutes, because the whole archive and core crossed the preload bridge as one enormous message. A large save is now sent as small staged messages and committed once (still all or nothing, nothing written until the commit); the same save takes 13 seconds. Ordinary autosaves are unchanged.
- Electron 44.10.2, clearing a high-severity advisory.

### Tests

New `tests/game-conditions.js`, `tests/play-model.js`, `tests/facilities-boosters.js` and `tests/facilities-boosters-browser.js`, `tools/facilities-soak.js` (a 20-season full-runtime soak; results in `docs/SOAK_FACILITIES_2026-11-08.md`), and `tests/long-save-browser.js` and `tests/long-save-desktop.js` (a 20-season save in real Chromium and the real desktop shell; they need a save made by the soak and skip without one). The attribution digest test now proves the original guarantee on the legacy rules. The smoke test's player stat-key count is 36.

## v0.15.2 — Portal commitments, weekly playbooks and first starts

- Resolving the portal honors announced commitments before placing undecided players. Finalizing commitments manually still works. A player who returns to his original school occupies a real roster spot.
- The coordinator recommends candidates for a real roster need using the grades your staff can see. Pursue an individual or hand the shortlist to staff. Phone scouting rows expand on demand, and desktop scouting supports side-by-side comparison.
- Successful recruiting, portal, staff assignment and playbook changes queue an autosave, so the desk can be your stopping point between weeks or rounds.
- A custom situational playbook applies to the controlled team's game when advancing a week or simulating the regular season. Other schools keep the fast simulation.
- Class reports include archived alumni after reopening a save and use recorded appearances and starts, including the current season.
- A postgame recap can recognize a homegrown player's first college start with a detail from his recruitment.

## v0.15.1 — Portal Desk, player arcs, staff assignments, situational playbook, guided tour and long-dynasty speed

- **Recruiting news on This Week.** The week's recruiting results now appear in the weekly list: **LOST** (a target chose another program, with the reason in plain terms: you were not on his final list, you were on it but never made him an offer, none of his finalists had room, or he simply chose someone else), **CUT** (a target cut you from his Top 5 or Top 3, with who made his list) and **FLIPPED** (a commitment left for a rival). Commitments to you keep their existing item.
- **The season review tells the desk's year.** A Recruiting Desk block shows hours spent against the budget, how many targets chose you, went elsewhere or cut you, your biggest win and loss (with why), how many recruits had you on a final list and never got an offer, commitments that flipped away, and rival moves answered.
- **Staff now offer to anyone who has put you on his list.** A recruit cannot choose you without an offer, and in staff-run play 7 to 11 recruits a season had you on a final list and never got one. Staff-run blue chips are unchanged within noise; targets landed by top programs doubled.
- **Portal Desk.** The transfer portal now has a desk like recruiting's. Each round you get 10 to 16 **portal hours** (from your recruiting coordinator and head coach) to spend on the players you are chasing: **Call** (1h, +2 interest, once a round), **Pitch playing time** (2h, once a round), **Host visit** (4h, +6, once per portal, for targeted players) and **Head coach visit** (6h, +5 plus up to 4 more from his best relationship with your staff, once per portal). The playing-time pitch shows an honest read before you spend it (Strong to Risky), from the ratings your staff can see: it pays when he would start for you or your room at his position is short, and costs you when your room is ahead of him. Each target's card shows where you stand among his finalists and **your real odds if he decided now** (the engine's own decision rule), and the chance he decides this round. When you get within 8 points of the leader on a player you worked, that program may **counter** (a visit or an NIL offer worth 5 points to it); every round it stays unanswered costs you 3 interest, and answering (a host visit or your head coach for a visit, an NIL offer or your head coach for NIL) takes its gain back. Counters are decided by a hash, so a portal you never work resolves exactly as before. A **Roster needs** line lists positions below their designed depth, cards flag players who fill a need or would start, and **Staff handle the portal** spends unused hours before each round (answers first, then calls, then pitches rated Good or better; they never book visits except to answer a counter).
- **Player arcs.** The players you recruit now carry the story of how you won them. When a recruit commits to you, the game keeps a short note of the work behind it (hours spent, the topic you pitched most, campus or in-home visits, the program you beat on his final list), and his profile opens with a **Player Arc**: "Signed in 2027 as a ★★★ OG out of the Great Lakes with Chicago Metropolitan. You won him over Ohio Western with an in-home visit and pitches on Development (16 hours)." followed by what he became (starter, honors, first-round pick). The Program screen adds **Recruiting classes** report cards for your last six classes: signees, average stars, how many are still with you or transferred out, starters, honored players and draft picks, the best player, a steal (a three-star or lower who earned honors) and a miss (a blue chip who never played). Once a class has had two years it gets a grade against every program's class from the same year (A is the top 15%). When a player you recruited earns an award, a **PAYOFF** item on This Week finishes the story ("the ★★★ WR you beat Rival State for in 2027").
- **Staff assignments.** Every coach now takes one of ten **recruiting territories**, and the head coach, coordinators and strength coach each take a **position group** to develop (the recruiting coordinator recruits only; coordinators coach their own side; specialists can go to anyone). Each territory and room gets one coach. Every call, pitch or visit that gains interest with a recruit from a coach's territory gains more: (recruiting rating − 50) / 20, up to 2 points, once the coach has had two weeks to learn a new territory. A player in a coach's room grows faster at camp: (development rating − 50) / 200 added to his growth modifier, up to 0.2. When a coach leaves, his territory and room are open until you reassign them, and This Week says so. "Let the staff suggest" puts your best recruiters where your board is and your best developers where your roster is thinnest. Only your program has assignments, so the rest of the league is unchanged, and a save without assignments plays exactly as before.
- **Situational playbook.** A card on Game Day sets how your staff call **fourth downs** (Standard, Conservative, Aggressive), **two-point tries** (Always kick, or Use the chart: in the second half, go for two at margins −10, −5, −2, +1, +5 and +12 after the touchdown) and the **late clock** (Standard, or Manage: leading in the fourth quarter, runs and completions take 6 more seconds; trailing in the last five minutes, save 8). Late in the fourth quarter and behind, every non-standard setting keeps the ball on fourth down unless a field goal ties or takes the lead. It applies to the games you sim or watch, and when you Coach It Live the staff recommendation (and "Delegate to staff") follows it. The rules live in Game Engine 2, use the same one random draw as before, and do nothing without a playbook, so the default game and its calibration are unchanged. Measured over 600 evenly matched games each: Aggressive +2 to +3 points of win rate, Conservative −2 to −4, the chart and the clock within about a point each, all three together about +4. The card shows this season's fourth-down and two-point tries.
- **Guided tour.** A new dynasty's first weeks offer a short tour on This Week: seven steps spotlighting This Week, recruiting hours, the Recruiting Desk, staff assignments, the playbook, class report cards and the Portal Desk. Escape or End tour closes it at any step, and it is not offered again once finished or dismissed.
- **Long dynasties stay quick.** Each postseason stage (conference championships, bowls, playoff) used to copy the entire dynasty, including every archived player and game, as a safety snapshot, so the postseason got slower every season (1.8 s to 8.1 s over twelve seasons). The archives only grow during a stage, so the snapshot now records their length and a rollback trims back to it. After eight seasons the postseason takes 2.8 s, not 5.9 s, and a failed stage still restores the dynasty exactly.
- **The core save grows half as fast.** Events were the one part of the core save that grew without limit (about 2 MB a season, 80% of it two kinds of story written for every player in the league). From three seasons back, a career-ended story is dropped unless the player was at a program you have coached: his archived record already says when, where and why his career ended, and his career timeline now draws the line from there. Old breakout stories keep their id, season, week, school, player, game, story id and summary, and drop metadata that only repeats the summary. Old seasons' camp reports drop zero deltas. After eight seasons the event ledger is 9.7 MB, not 15.3 MB, and the core save grows about 1.6 MB a season, not 3. Played games and player careers are unchanged. The compaction manifest records how many stories were slimmed and dropped.
- **Tooling.** `npm run calibrate:recruiting` (`tools/recruiting-calibrate.js`) plays full seasons with scripted policies against the pre-desk behavior and prints the table every desk constant was tuned from, with `--tune` to try a candidate value without editing the file. `npm run soak:recruiting` (`tools/recruiting-soak.js`) plays many seasons with the desk on and checks save growth, stuck funnels, bad numbers, class-count drift and leftovers from old classes. Both are covered by tests and documented in `docs/RECRUITING_CALIBRATION.md`.

## v0.15.0 — Recruiting Desk

Recruiting is now something you do each week, not a list you maintain. Scouting hours still tell you
how good a prospect is; **recruiting hours** are how you win him.

- **Weekly recruiting hours** (30–60, from your recruiting coordinator, head coach and resources), separate from evaluation hours. Unused hours do not carry over.
- **Five actions per recruit**, each with a cost: Call (2h), Pitch (3h), Offer (2h), Campus Visit (5h) and In-Home Visit (8h; needs an offer, an interested recruit and week 5). Calls and repeated pitches fade within a week, so one recruit cannot soak up the budget.
- **Pitching is a decision.** Pick which of ten topics to sell. A pitch pays when it matches what he cares about and your program can actually back it up; selling a weak topic costs you interest. The menu shows an honest read (Strong, Good, Modest, Flat, Risky) for every topic.
- **No offer, no commit.** A target can only commit to you once you have offered him (up to about 1.6× your class size outstanding). Offers and in-home visits also give a standing edge against rival programs. A "Ready to commit — needs an offer" flag appears when he is waiting on you.
- **Hidden motivations and dealbreakers.** Beyond the priority on his card, every recruit has a second priority (worth 70% as much when you pitch it) and about three in ten have a **dealbreaker**: an area where, if your program is below 50, he will not commit to you and your whole pitch to him drags. None of it is shown up front. Two contacts uncover the second priority, four settle whether he has a dealbreaker, a campus or in-home visit shows you both at once, and pitching a hidden topic uncovers it. A pitch on a hidden second priority lands better than the menu said. Once he has told you about a dealbreaker you cannot clear, the board flags it and he stops showing as ready for an offer; staff do not spend offers on him. Derived from a hash of the recruit, so no gameplay randomness is drawn. Saves from before the desk have no hidden motives.
- **Rival reactions.** Programs close to winning a recruit you are working react to what you do: they offer, then host him, then visit the family (more often when you have taken the same step). An unanswered move knocks a few points off his interest every week while it is live, adds to that program's pitch for him, and fades over about three weeks. Your own offer answers their offer, a visit or in-home answers their visit, and only an in-home answers their in-home, so answering is a spending decision against the same hours. Moves show in a Rival Watch list on the desk, as a flag on the prospect's card, as a list in the sidebar, and as a This Week reminder; the buttons that would answer a move are highlighted. Staff answer rival offers on their own (sooner than an ordinary offer) but leave visits and in-homes to you. Only recruits you have worked get rival activity, it is decided from a hash of (recruit, week, program), and it draws no gameplay randomness.
- **Decision funnel.** Every recruit on your board has a decision week, fixed for the season: week 5 to 10, one week later for blue chips. Three weeks before it he cuts his list to a **Top 5**, one week before it to a **Top 3**, and at the date he picks the best finalist who has room for him. You only count as a finalist if you have offered him and cleared any dealbreaker; a program he likes (65%+ interest) that has offered keeps a place on his list even when its pitch ranks lower. If none of his finalists has room he takes the best program that does. A program that is not on his list at a cut is out for the season: its actions on him close, his offer stops counting against your limit, and staff stop working him. Your standing with him is your program's pitch plus the work you have put in (his interest above 55% counts for you, below it against you). Between cuts he no longer commits on the weekly roll. The desk shows when he decides, who is on his list and where you rank against the next cut, a card badge shows his decision week or that he cut you, the sidebar lists recruits deciding soon, and a This Week reminder flags decisions within a week, with a warning for any without your offer. Recruits off your board behave as before.
- **Flip defense.** From week 5, rivals work on recruits who have committed to you too. A **Check-in** (2h) on a commitment answers every move aimed at him and strengthens the commitment against flips for two weeks. The commitment panel replaces the board actions for recruits who have committed to you, and staff check in on any commitment with a rival circling before they do anything else.
- **Neglect cools.** A target gets a grace week, then slows down, then cools if nobody works him. Idle boards land a little less than before; boards worked well land clearly more.
- **Staff can handle it.** A "Staff handle recruiting" switch has the staff spend any hours you leave unused before every week plays (calls for everyone in rank order, ripe offers, up to three good pitches). They never book visits or in-homes, and you can always act first. Simulating the season uses the same staff plan. "Work the board now" does one pass on demand.
- **Where it lives.** The Recruiting Desk is in the Workspace dossier and the full recruit profile, the hours and staff controls are in the Workspace sidebar (and a strip in Table mode), the table's Visit button now costs hours, and a This Week reminder appears when nobody has been worked.
- **Saves.** Existing saves keep every current target committing as before (they are treated as already offered). New field `universe.recruitingActions` (`auto` is the staff switch), per-recruit `recruitingActions`, and `team.recruitingWeek` / `recruitingLastWeek`. Seeded recruiting draws are unchanged apart from the new effort model.
- **Balance.** Measured over full seasons (9 seeds, three program tiers, a board of the 25 most winnable prospects, blue chips per class against the old behavior): low programs 1.6 before; idle 0.7, casual 0.6, staff 1.0, skilled 2.4. Mid programs 2.2 before; idle 1.8, casual 2.0, staff 2.9, skilled 4.0. Top programs 3.6 before; every policy 3.3 to 3.6, because their classes fill from natural commits. So skilled play beats the old behavior at every tier below the top, staff-run play matches or beats it for mid programs, and **low-prestige programs that neither play skilfully nor hand it to staff land somewhat below the old behavior**: the funnel makes a recruit's decision depend on where you stand with him. Rival classes are unchanged (league average 2.81–2.82 stars).

## v0.14.5 — Locked-in games and a calmer desk

- **Coached games are locked in.** A Coach It Live game records itself at the final whistle. Advancing the week, simming the season, Sim Instantly or Watch while a live game is unfinished lets your staff finish that same game and records it, instead of simulating a different one. An unfinished live game is kept in the save and rebuilt exactly after a reload. Restart Game is gone.
- **Decision Room.** Required decisions (a player asking for more playing time, a starter under pressure) open in their own window: the players involved side by side with depth, staff grade, role, games, morale and transfer risk, the players ahead of him on the depth chart, the staff pick, and what each choice does.
- **Setup reminders.** A short, optional "Worth doing this week" list on This Week flags an empty or thin recruiting board, unused scouting hours, a training focus not set this season, and open featured development plans before spring. Each opens the right screen or snoozes; none blocks advancing.
- **Calmer screens.** Game Day's hero is just the matchup, the plan and edges appear once, inner panels no longer draw boxes inside boxes, empty and duplicate panels are hidden, and coordinator advice is folded away. A single required decision reads as one item. Game Day shows about 40% fewer words.

## v0.14.4 — Long-save fixes and the full season story

Fixes the defects confirmed by the 30-season long-save soak and makes the
postseason and offseason read as part of the season. No balance, difficulty or archive-retention
changes.

- **Reloading is now deterministic (soak D1).** Lazy academic defaults no longer draw from the gameplay random stream when a save loads, so a reloaded session produces the same results as one that never stopped.
- **Desktop saves stop leaking disk (soak D2).** Archive chunk generations that neither the current save nor a retained backup reference are removed after each save. At season 20 this was 65% of game-chunk bytes (113 MB). Existing orphans are cleaned on the next save; backups keep everything they need.
- **Honest size message (soak D3).** A desktop save past 256 MB now says it is too large and that the previous save is safe, instead of calling valid data "not valid JSON".
- **Faster late dynasties (soak P1).** Duplicate-story checks use an incremental index instead of scanning the whole event log for every player in every game and every graduate.
- **Flaky recruiting search test (soak H1)** asserts the pool's real match count instead of a five-row cap that about 6% of dynasties exceed.
- **Postseason on the Season card.** Last result and streak include title games, bowls and playoff rounds, and the card says what comes next (championship weekend, bowl season, playoff, season complete, national champions) instead of "No remaining regular-season game".
- **Week strip continues past Week 12** with CCG, BOWL, R16, QF, SF and TITLE chips; a won title is gold. On phones the strip centres the next game, or the latest result once the regular season is over.
- **Postseason finals are announced.** Your conference title game, bowl and playoff results reach the ticker, toast and win/loss sting ("National champions!").
- **The status bar names the stage**: Conference championships, Bowl season, Playoff, Season complete and Offseason replace "Week 12" after the regular season. The rank arrow resets at a new season instead of comparing the preseason poll with last year's final poll.
- **History.** The tracked record counts a finished season before the offseason review instead of reading 0–0 beside it, and a new **Dynasty Arc** charts every archived season's win share with titles and top-10 finishes.
- **Transfer portal paging.** The portal table shows 40 players at a time (targets and your commitments always visible) with a Show more row.

## v0.14.3 — One More Saturday

- Fresh save scopes open All Recruits so an empty target board cannot hide the prospect pool; matching saved My Board preferences still restore.
- Includes the previously unreleased v0.14.2 living-world, recruiting-desk and Midnight & Brass integration below.
- Scouting budget displays no longer rewrite weekly scouting data after rollback; actual evaluations still reset and spend the current week’s hours.
- Distinct weekly desk, recruiting sheet, Game Day scoreboard and history almanac; tighter headers and quieter routine motion. Earned milestone ceremonies remain.
- Natural football labels, including This Week, Game Day, Player Development and Finish Game. Routine finals use the persistent recap rather than a full-screen splash.
- Compact factual postgame payoff: one standout, recorded consequence, next opponent and stopping point. Secondary highlights remain optional; no extra advancement gate.
- Separate truthful persistence status and retry, management/completed-game checkpoints, scoped view/filter/prospect recovery, and a shorter welcome-back threshold. No save-format or simulation-balance change; unfinished live games are not persisted.
- Optional personal history within History: recorded signing classes, returning players and recent rivalry meetings, with canonical links and explicit deferred/partial records.

## v0.14.2 — Living world and Midnight & Brass

Presentation only: no simulation, balance, save-shape or randomness changes. See `VISUAL_IDENTITY.md`.

- **Living world, first pass.** A short optional weekly briefing, follow controls for players/coaches, meaningful situation updates and familiar faces on the next opponent. Detailed Rival Watch and highlights sit in the existing weekly disclosure. Following is stored on this device and never blocks advancement.
- **History accuracy.** National titles use recorded championship history; completed seasons count once; old bowl results cannot become new-year milestones. Earlier unreliable Legacy totals are retained separately while accurate totals are rebuilt. Briefing profile links use the correct player identity.

- **Recruiting desk package** from the 2026-11-06 handoff: pitch explanation parity, a shorter weekly desk, win-bar and Game Cast accuracy repairs, recruiting search/count clarity, the phone dossier, peer class views, roster outlook and the flat Current / Rising / Outlook / Map / Shortlist / Class summary / History strip.
- **A visual identity.** The title screen's brass carried through the game: condensed athletic display type (bundled, works offline), brass for "what matters now", team colour for "who you are", a chalk play diagram behind the program banner.
- **Pictures and graphs.** Your helmet and a season strip with every opponent's helmet, result and score on the dashboard; a helmet face-off for the next matchup; a program radar, confidence gauge, goals ring and win pace in Program Lab; leader bars in Stats; player portraits and estimate-range bars on roster cards.
- **One menu language.** Underlined page tabs; one brass segmented track for every in-page view switcher.
- **Motion** that respects reduced-motion: tab entrances, chart draw-ins, a sweep on primary buttons, a pulse on the next game.
- **Less clutter.** No zero-stat defensive leaders, a slimmer required-decision header, and the recruiting mode explainer reduced to its toggle.
- **One navigation map.** The page tabs now use the sidebar's five sections (Home, Program, Recruiting, Season, World) and the phone bar's order; the strip names its section and tab labels match the sidebar.
- **Faces everywhere.** Decision cards show the players involved (starter vs challenger), and stat leaders show portraits.
- **One news channel.** The save-status line no longer repeats what the ticker and toast already say.
- **Plain-language subtitles** replace developer notes under each page title.
- **"How to read this" keys** in Roster, Recruiting and Program explain grade ranges, interest, "% sure", evaluation hours and admin confidence bands where they appear.
- **Coach It Live.** The interactive Game Day (fourth downs, two-point tries, halftime, late-game tempo) is now the headline action on the dashboard and in Game Lab, with a live win-chance estimate and graph that marks your calls and every score. The estimate is presentation only.
- **Rival Watch.** Your rival's head coach as a character: an archetype from the coach's strongest rating (The Closer, The Schemer, The Builder, The Talent Scout), traits from ambition, loyalty and age, the series, the next meeting, and pressure lines tied to real facts (which of your targets they lead, the last result, streaks). Other coaches leading your recruiting races are listed too.
- **Ceremonies.** National title, conference title and bowl wins get a trophy or helmet presentation with confetti; a completed Signing Day shows the class; Draft Night lists your players going pro. They play only for milestones earned while playing, never on load.
- **Sound.** Every cue is synthesized in code (no audio files, works offline): a fight-song sting on wins, a muted tone on losses, a whistle on each live Game Day decision, a crowd swell or groan on scores, a crowd bed during live games, a drumline on Signing Day and a fanfare for ceremonies. Sound on/off sits in the top bar; volume is in Options.
- **Storylines.** "Players to follow" picks arcs from evidence, never at random: school record chases, award contenders, low-star recruits who lead their position room, redshirt payoffs, per-game breakouts, injury comebacks, transfers making an impact, big development climbs, national leaders by position and freshmen leading their room. Each card shows its proof and, for your players, a season-by-season timeline. "Around the league" does the same for every other program, and the award race tracks the top five with week-over-week movement.
- **Legacy.** A new World › Legacy page keeps achievements (16), records across saves, a hall of fame (award winners and first-round picks) and opt-in challenges (Turn It Around, Win Now, Own the Rivalry, Perfect Season) with progress and deadlines. It is stored on this device outside any save, so it carries across dynasties.
- **Rivalry Week.** When your rival is next, the program banner gets a Rivalry Week ribbon and Rival Watch turns up; winning the game plays a trophy ceremony ("stays with" or "comes home to").
- **Highlights.** A last-game card with the player of the game and top performers from the box score, the biggest plays when a replay exists, and a Watch highlights button that opens the replay in key-plays mode.
- **Season Yearbook.** A printable season summary (record, conference finish, rank, bowl, rivalry, top performers, honors, signing class, draft) once the season is complete.

## v0.14.1 — Visual pass

From a review of the Game Day screens and a second look at every tab. Presentation only: no simulation, balance or save-shape changes.

- **Game Center.** The Watch view needed 998 px inside an 810 px dialog (630 px on a 700 px laptop), which put the playback controls below the fold; they now stay pinned to the bottom of the dialog, the field follows the viewport height on short screens, and the Watch tab drops a meta line that repeated the header. On a phone the scoreboard went from about 330 px to about 110 px (two columns, no stacked cards), the tab strip is one scrolling row instead of two uneven ones, and the Watch title takes two lines. The scoreboard no longer repeats the home team in the venue line ("Regular season · Chicago Metropolitan · Chicago" is now "Regular season · Chicago"). The recap limits read as plain language ("Quarter-by-quarter scores, attendance and the game clock are not recorded for this game"). Quarter scores themselves need the engine to record the quarter per scoring drive; the Watch view's clock labels are reconstructed, so they were not used.
- **Dashboard says why Sim Week is locked.** The hero showed a dimmed *Sim Week* with the reason only in a tooltip and the *Resolve required decision* button far below the fold. It now shows the reason, the *Sim Regular Season and your staff will decide* alternative, and a *Go to decisions* button (the same note Game Lab got in v0.13.1, now one shared renderer).
- **Program Lab.** In Dynasty Mode the edit form is hidden (it showed editable-looking fields above a disabled *Apply Program Changes*); the attributes are six read-only tiles, and the form appears only in Commissioner Mode. A new *Season by season* chart draws wins against the administration's expectation with confidence as a line, from the tenure records the game already keeps. Two leftover version labels are gone ("Conference (fixed in v0.4)", "Tracking began at v0.9.33"); the browser test now checks every tab for a `vN.N.N` label.
- **Navigation icons** in the sidebar and the phone bottom bar.
- **Staff tab text** is no longer 7 to 9 px (labels and metadata are 10 to 11 px).
- **Phone ticker** is one still headline instead of a scrolling marquee, and pauses for keyboard focus too (hover pause and reduced-motion handling already existed).
- **Roles & Depth on a phone** folds the dense role cards (7,700 px) behind *Show all N role controls*; desktop is unchanged.
- **Phone training rows** no longer wrap their *Current read* cells into overlapping boxes (checked programmatically: 22 overlaps before, none after).
- **Tooling.** `tests/ui-upgrades.js` (trend chart) and `tests/ui-upgrades-browser.js` (desktop and phone, including a 700 px-tall viewport for the pinned controls).
- **Not done:** real quarter scores, and History's index on a phone (about 3,700 px).

## v0.14.0 — A contested rising class

v0.13.0 added next year's top prospects as a read-only list. They are now something you scout and something rivals can take.

- **Scout watched prospects.** A watched rising prospect shows the staff verdict with its evidence level (Preliminary, Film reviewed, Full evaluation) and the same *Quick Film · 1h* and *Full Evaluation · 3h* actions as the current class. They spend the weekly evaluation hours, which are shared with your current class, so scouting a junior costs scouting a senior. Film Reviewed / Full Evaluation completion carries across the class rollover (those flags are season-scoped; the intel itself already carried).
- **Rivals pursue them early.** At rollover, the top 150 rising prospects (3-star and up) can commit to their best rival before the season starts: 5-stars 35%, 4-stars 22%, 3-stars 8% (`applyEarlyCommitments`). About 33 prospects lock early per rollover, 1.2% of the class. They commit at week 0 like any other commitment, count against the rival's scholarship room, and can still be flipped later by the existing in-season race.
- **Watching protects you, if you can compete.** A watched prospect is mostly protected (chance x0.25) only while your projected pitch (a target's +10 and the relationship head start included) is within 4 of the leading rival. A watched prospect you are trailing is as exposed as an unwatched one. Measured over 40 rollovers: for a prestige-92 program, watched top-15 prospects were locked early 9% of the time against 28% unwatched; for a weak program watching barely helped (29%), because it cannot out-pitch the leaders.
- **The card tells you where you stand.** Each watched row shows the leading rival and *Holding* (green) or *Trailing* (amber) with the gap, the shared evaluation hours, and, after a rollover, how many watched prospects are still available and which ones went elsewhere.
- **Balance.** Over 10 seasons on three seeds, prestige spread, talent and save size match v0.13.1 (prestige sd 14.5 / 14.6 / 14.4, trueNow 65.5 / 65.7 / 65.8, save about 125 MB at season 10). Same seeds give different universes than v0.13.1 (the offseason draws extra random numbers).
- **Tooling.** `tests/rising-class.js` grows to nine tests (protection is checked statistically, plus pool bounds, class counts and a full offseason); the browser test covers scouting, hours and standings on desktop and phone. The harness exports the scouting helpers when `loadEngine({ fullRuntime: true })`.
- **Not done:** AI programs still do not pursue the rising class during the season (only at rollover), and there is no visit action for rising prospects.

## v0.13.1 — Playthrough polish

Found by playing six weeks in a browser and sweeping every tab at desktop and phone width.

- **Game Lab says why it is locked.** *Watch My Next Game* and *Sim Instantly* are disabled until the week's Coach's Desk decisions are made, which is true at the start of every week, and nothing said so. A note now reads "Resolve the Coach's Desk decisions before playing this week." with a *Go to decisions* button, and the disabled buttons carry the reason as a tooltip. The page intro is plain language instead of "the richer roster-driven drive/play engine while the rest of the country fast-sims".
- **Shorter Development page.** The Individual Training Plans table (one row per player) was about 80% of the page. `table-folding.js` shows the first 12 rows and folds the rest behind *Show all N players*; every row stays in the DOM and every focus control stays reachable. Desktop 10,586 px to 3,597 px, phone 22,459 px to 6,447 px.
- **No version labels in the UI.** "V0.10.1 Interactive Game Day", "V0.10.2 Weekly Coaching" and "the v0.10.1 kickoff profile" were showing to players; they are gone, and a browser test fails if a `vN.N.N` label appears in the Game Lab or Command Center text again.
- **Quieter ticker.** Routine "Decision recorded: …" confirmations no longer scroll as headlines.
- **Tooling.** `tests/review-polish-browser.js` (desktop and phone) covers all of the above.
- No simulation, balance or save-shape changes: same seeds give the same results as v0.13.0.
- **Known, not fixed:** in a phone training-plan row the *Current read* bar overlaps its text.

## v0.13.0 — Multi-year recruiting

- **Rising class.** Next year's best prospects now exist this year. Every season the game also generates the top 600 of the class that arrives after this one (`universe.risingClass`, about +460 KB on a 25 MB universe and ~75 ms per rollover). A new *Rising prospects* card on the Recruiting tab lists them read-only (stars, position, school, a rounded staff grade) with a position filter and a *Watching only* toggle.
- **Watchlist.** Watch up to 15 rising prospects. When the class rolls over they join your board already targeted, with a relationship (+12) and interest (+8) head start, so a pitch can span two seasons. The other 2,200 of the new class are drawn from the bottom of a fresh sample, which keeps the star distribution of a normal class (covered by a test).
- **Recruiting counts speak in pool terms.** The Workspace said "220 prospects" and "All Recruits 220", the display cap, not the 2,800-recruit pool. It now says "Showing 30 of 2,800 prospects" and "All Recruits 2,800", renders 30 cards with *Show more*, and explains how to reach the rest.
- **State filter and pool-wide search.** Recruiting filters gain a home-state dropdown and a name/school/city search. Both run over the whole pool before the 220-row display cap, so a prospect outside the top 220 can be found (the Workspace search only ever searched the rows on screen).
- **Fix: the filter strip was at the bottom of the page.** A v0.12.28 CSS `order` rule gave the Workspace and table `order:2` and everything else `order:6`, which pushed the board tabs and filters below the class summary and the map. They now sit above the board; the redundant board tabs are hidden in Workspace mode.
- **Season tab copy.** "2027 · regular · Week 0" is now "2027 · Regular season · Opening week" in both the heading and the pulse card (`seasonStageLabel`); playoff phases read as copy as well.
- **Quieter toasts.** One toast at a time (they used to stack up to three), 3 s instead of 4 s, no toast for the routine "Season begun. Week 1 is ready.", and on phones they sit above the nav bar instead of over the content.
- **Shorter Roster page.** The full sortable table is folded behind a *Show full roster table* button and, on a phone, only the first position group starts open: the phone Roster page goes from 32,032 px to about 2,000 px, desktop from 9,112 px to about 2,200 px. The table stays in the DOM, so selection and search keep working.
- **Correction to v0.12.29:** specialist recruits are capped at three stars (raw rating 71). Drawn from the ordinary distribution, a kicker could rank #2 nationally and count as a blue chip.
- **Tooling.** `tools/longrun.js` takes a new post when the controlled coach is fired, so a long run no longer stalls the first time the hot seat ends a tenure (it stopped after 2034 on every seed that fired the user), and accepts `SEED`.
- **Seeds change.** Class generation draws differently, so the same seed produces a different universe than v0.12.29.
- **Measured, not changed.** Prestige spread narrows over a decade on the v0.12.28 base as well (sd 16.8 to 14.5-14.8 over 10 seasons on three seeds); v0.12.29 added about 0.4 more. Left alone; see `agent_docs/latest_session_work.md`.

## v0.12.29 — Fuller recruiting classes

- **Late market.** About half of every recruit pool is never signed, and it is not the weak half (an unsigned class averages the same trueNow as the signed one, 5-stars included). The yearly walk-on top-up now draws on those named prospects first: best scouted grade at the needed position, with the controlled program's own board targets ahead of the rest. K and P still fall back to anonymous walk-ons because the pool never generates them. `universe.lateMarket` records `{year,pool,placed}`; late additions are flagged `lateAddition` and carry an "Unsigned N-star prospect from ... · late addition" origin. `recruitOriginLabel`, `playerFromRecruit` and `takeLatePlayer` share one recruit-to-player conversion with signing-day enrollment.
- **Specialist recruits.** The pool now contains kickers and punters (one K and one P per 31 prospects, capped at four stars). Before this the pool held no K or P at all, so every specialist on a roster came from the anonymous walk-on top-up; K/P walk-ons fall by roughly 60 to 80% and the late market has real positions to fill.
- **Smoother class sizes.** `scholarshipCapacity` followed how many seniors a roster happened to hold, so cohorts echoed: league-mean classes ran 12.7, 22.7, 23.0, 12.4, 18.7, 15.5, 21.4. Capacity is now blended halfway toward a steady-state class of 20 with a floor of 14 (was 12). Over eight measured cycles classes ran 15.7 to 23.0; the three-year echo is narrower, not gone.
- **Elite placement.** Commitments fill first-come, so in small-class years 4- and 5-stars were left unsigned (about 148 in the first measured cycle, as good as the ones who signed). Signing day (`placeUnsignedElites`) now places each unsigned 4-5 star at a program that wants him, displacing that program's weakest commit only if it is at least two stars lower, at most three displacements per program, never the controlled program's commits or anyone on the signing-day board. Class sizes are unchanged; displaced prospects join the late market. Over eight measured cycles zero 4-5 stars were left unsigned.
- **Recruiting board.** The filter strip now says how big the pool is and how much of it is open: "Pool 2,800 · 1,559 committed · 1,241 uncommitted" (after signing day, "unsigned"). Filters and sorting always searched the whole pool; the table still shows the first 220 matches.
- **Seeds change.** The recruit pool now draws different positions and capacity differs, so the same seed produces a different universe than v0.12.28. Existing saves are unaffected until their next recruiting cycle.
- No save-shape changes beyond the additive `universe.lateMarket`, `recruitCycle.elites` and a `lateAddition` flag on affected players. Balance: trueNow mean, prestige and save size track the v0.12.28 baseline over a 7-season long run; prestige spread narrows slightly faster (sd 14.7 vs 15.3 at season 8, one seed).

## v0.12.28 — Calmer Command Center

- **Dashboard views.** The Command Center splits into *This week*, *Players & goals* and *League* (`dashboard-views.js`). The weekly view is about 40% shorter; the other cards are one click away rather than gone. Agenda rows that point at a decision panel just below collapse to one line each.
- **Game Lab.** One matchup header instead of three. The Game Day hero carries the teams, ratings, plan and availability; the duplicate card behind it is hidden and "Game Day Intelligence" is now a matchup breakdown.
- **Recruiting.** The board (Workspace or Table) now comes straight after the mode switch; class summary, map and staff tools follow it.
- **Fix: surfaces stuck mid-animation.** `interaction-polish.js` replayed a surface's reveal whenever its own reveal class changed, so the Game Day hero, season pulse and other watched surfaces restarted every frame and sat near 55% opacity (dim team names). The class change is now ignored.
- **Quieter status.** The opening week reads "Opening week" instead of "Week 0" and no longer fires a "NOW ENTERING WEEK 0" banner; the ticker skips routine confirmations and repeats.
- **Copy.** New dynasties see a "Year one" History instead of empty zeros; two developer-facing messages ("v0.9.2 and later", "not backfilled") are in plain language.
- **Recruiting cards.** The Workspace list shows each prospect's portrait and a staff-confidence bar, fixes the doubled `#1#1` rank and the run-together hometown, and opens on All Recruits when My Board is still empty.
- **Game settings** (Program Lab, `game-settings.js`). Three per-dynasty dials, saved as `universe.settings`: administration patience (softens losing seasons only), injury rate (league-wide) and a recruiting edge for your program's pitch. Every default is neutral, so existing saves and Standard play exactly as before.
- **Career milestones** (Program Lab, `career-milestones.js`). Thirteen milestones (first win, ten-win season, rival slayer, conference and national titles, back-to-back, 50/100/250 wins, a decade, three posts) read from the tenure record. Reaching one stores the season in `universe.milestones` and posts a hub item that season. Season reviews now carry `champ`/`confChamp`, and a closed post keeps a digest of its titles so milestones survive a job change.
- Presentation plus the two additive features above; defaults leave simulation and balance unchanged (same seeds, same results).

## v0.12.27 — Smooth trophy turn

- The title trophy now turns continuously instead of stepping: 192 frames (1.875° apart, `assets/trophy-turn-v4.webp`) and a small driver (`title-trophy.js`) that crossfades each frame into the next on every animation frame. One full turn every 30 seconds.
- Off screen the turn pauses; under reduced motion it holds the front view and the float stops, as before.
- Retires `assets/trophy-turn-v3.webp`. `tests/trophy-turn-browser.js` now checks the 12x16 layout, that both layers sit on whole frames, and that the turn crossfades rather than steps.
- Presentation only.

## v0.12.26 — New title trophy, slow turntable

- The title-screen trophy is the new Meshy image-to-3D model (football cradled on gold arms over a black marble base with gold relief panels), rendered with its own PBR textures instead of being re-shaded.
- It now turns slowly: 96 frames (3.75° apart) packed into a 12x8 sheet (`assets/trophy-turn-v3.webp`), one full turn every 24 seconds. Two stepped transforms (row reel + column sheet) keep every step on an exact frame; the float and reduced-motion stop are unchanged.
- Season Review's champion trophy uses the matching still (`assets/trophy-still-v3.png`). Retires `trophy-turn-v2.webp` and `trophy-still-v2.png`.
- Tooling: `tools/render-meshy-trophy.py` gains `--keep-materials`, `--engine CYCLES` (runs under the `bpy` pip module, no Blender install) and `--yaw`; new `tools/build-trophy-sheet.py` packs frames into the sheet.
- `tests/trophy-turn-browser.js` now checks the 12x8 layout and that every sampled step lands on a whole frame.
- Presentation only: no simulation, save-shape or balance changes.

## v0.12.25 — Trophy turntable

- The title-screen trophy is now a **real 360-degree turntable**: a new symmetric Meshy model (football resting on a gold cup), re-shaded to gold metal, lit as a studio product shot in Blender and pre-rendered to 36 frames (`assets/trophy-turn-v2.webp`, 373 KB sprite strip). It spins once every 12 seconds, keeps the slow float, and stops under reduced motion.
- The Season Review champion trophy uses a matching high-resolution still (`assets/trophy-still-v2.png`).
- New tooling: `tools/render-meshy-trophy.py` imports the GLB, re-shades it (the Meshy material ships grey), splits the plinth, lights it and renders stills or a turntable.
- Retires `assets/title-trophy-v1.png` and the earlier asymmetric model, whose football sat in front of the cup and could not rotate.
- New test: `tests/trophy-turn-browser.js` asserts the sheet, size, spin and reduced-motion behaviour on desktop and iPad widths.
- Presentation only: no simulation, save-shape or balance changes.

## v0.12.24 — Championship trophy and team helmets

- **Title screen.** A championship trophy (Meshy-generated 3D model rendered to a sprite) sits in the tunnel light beside the menu. It floats slowly, stops under reduced motion, and is hidden under 900px wide.
- **Game Lab matchup.** Each team now appears as a helmet in its own colors with its real logo as the side decal; the home helmet is mirrored so the two face each other. The helmets come from `assets/team-helmets-meshy-atlas-128.webp` (120 cells, row-major by team id, like the logo atlas), built by `tools/build-helmet-atlas.py` from `team-colors.json`. The decal reuses the existing logo atlas.
- **Season Review.** National champions see the trophy beside the header.
- Presentation only: no simulation, save-shape or balance changes. New assets are `assets/title-trophy-v1.png` and the helmet atlas.
- Tests: helmet and mirroring checks in the Game Day presentation browser suite; trophy-for-champions check in `tests/season-review.js`.

## v0.12.23 — Dynasty persistence, first measured step

- Prestige now carries more weight in a recruit pitch (0.32 → 0.42 of program standing, priority bonus 0.18 → 0.22), so standing converts into talent instead of being decorative.
- Measured over ten seasons, seed 7: titles won by a preseason top-10 prestige program rose from 2 of 10 to 5 of 10, back-to-back titles from 1 to 2, distinct champions 9 → 8. Seed 11 moved less (4 of 10 unchanged, back-to-back 0 → 1, distinct champions 9 → 8), so this is a partial shift, not a solved problem.
- Adds dynasty-persistence reporting to `tools/league-health.js`: distinct champions, most titles by one program, back-to-back titles, titles by preseason top-10 prestige programs, and year-to-year top-10 prestige retention.
- No save-shape change; prestige stays derived from existing fields.

## v0.12.22 — Portal failure modes, roster needs, long-dynasty soak

- **Portal entrants can fail to find a home.** A program now needs two open slots at the position and a player competitive with its current room; a prior relationship can still open a door. Unplaced players return to their school (65%, morale and trust cost) or leave football (35%, archived as "No landing spot"). Measured 29.6% and 31.5% unplaced over three seasons on two seeds, matching the ~30% real-world D-I figure. Known limitation: the rate skews high in the first offseason.
- **Recruiting tab shows roster needs.** A read-only card compares returning players plus commitments against the engine roster shape, with no save fields, simulation or randomness.
- **Twenty-season soak tool.** `tools/save-size.js` now drives the interactive offseason (career choices, camps) and fails loudly if a season does not advance; the old loop silently froze at season eleven.
- **Notarisation documented, not shipped.** No Developer ID certificate or App Store Connect key exists on this machine, so signed/notarised builds are blocked on Apple account setup (docs/NOTARIZATION.md).

## v0.12.21 — Kicking-game repair

- Yearly roster top-up now repairs critical depth instead of picking positions at random. A program missing a kicker or punter swaps out a surplus walk-on and signs one; quarterbacks are held to a floor of two.
- Measured over three seasons on two seeds: thin kicker/punter team-seasons fell from 36 and 47 to 0 and 0. The previous run left 11–22 programs a season without a second kicker or punter. Soft depth deficits (safety, linebacker) are unchanged by design — they are not unplayable.
- Adds `tests/roster-repair.js`: a gutted kicking game is rebuilt, the whole league is repaired, and the result stays deterministic for a seed.
- The smoke soak now drives the interactive offseason phase by phase (career choices, camps) instead of assuming one `runOffseason()` advances a year, which it does not when the calendar waits on a decision.
- No tuning of recruit quality, transfer rates or awards.

## v0.12.20 — League-health metrics and the archive rollup verdict

- `tools/league-health.js` now reports portal churn, positional shortages, walk-on dependence and blue-chip concentration on top of titles, prestige, rosters and Hall of Fame output.
- Three seasons on two seeds: 466 transfers, no unplaced portal entrants, 45–58 thin team-seasons (almost all kicker/punter), ~82% of rosters never signed through a class, and only ~16% of blue chips going to the ten strongest classes. Findings in docs/LEAGUE_HEALTH_2026-10-25.md.
- `tools/save-size.js` reports archive bytes by field. Measured verdict on the playerArchive rollup: don't. Season rows run 3.8 per career with real per-season production, and only ~2.9 MB of 114 MB belongs to statless careers. Documented in docs/SAVE_SIZE_MEASUREMENT.md.
- No simulation, save-shape or balance changes.

## v0.12.19 — Hall of Fame browsing and repository hygiene

- The Hall of Fame shows a count (`Showing 24 of 64 inductees`), filters by players or coaches, and offers `Show all`. Stricter induction in v0.12.17 made dynasties longer than the 24-row cap, so most inductees were unreachable. Covered on desktop and mobile.
- Local evidence runs (`.session-artifacts/`) are ignored instead of showing as untracked work, and the session handoff no longer opens with v0.12.11 notes.
- No simulation, save-shape or induction-threshold changes.

## v0.12.18 — History accuracy and offseason clarity

- Championship history records actual finalists and champion records, stable school IDs and season-specific conference membership. Historical links survive renames; standings compare both teams correctly. Missing legacy facts remain unknown or explicitly estimated.
- Compact player archives preserve recorded recruitment, seasons, camps, evaluations, transfers, injuries and coaching relationships even without game appearances. Previously discarded history cannot be recovered.
- Dashboard adds a running offseason roster ledger: eligibility exits, early draft declarations, portal out/in, signees, walk-ons and cuts. The completed recap survives the next season opening and highlights staff-evaluated losses/additions, camp risers, battles and the next screen.
- Desktop/mobile regressions cover save/reload, replay protection, all-program roster balance, floor/cap accounting, renamed schools, legacy warnings and imported-field escaping.
- Ten-season seed-7 portable save: 114.1 MiB versus 108.2 MiB previously (~5.5% larger), primarily to preserve factual off-field history. No simulation balance changes.

## v0.12.17 — League health pass

- Adds `tools/league-health.js`: ten seasons of title, conference, playoff, award, prestige, roster, class-size, injury and Hall-of-Fame output in one run, driving the interactive offseason the way the interface does.
- Ten-season findings are recorded in `docs/LEAGUE_HEALTH_2026-10-25.md`. Titles, prestige, roster size, injuries and recruiting measured healthy on two independent seeds.
- Hall of Fame induction tightened. Before: 254–268 inductees after ten seasons (about 25 a season). A single award season no longer qualifies a player — it takes two major awards, or one plus a first-round draft result, or a strong first-round career. Coaches need a national title, five conference titles or three Coach of the Year awards.

## v0.12.16 — Lean archive records

- Measured the archive on a ten-season dynasty: careers with no games were 30.5% of archived players and 27.9% of the archive's bytes (10.6 MB at season ten), and their scouting trails, coach relationships and empty season rows described nothing that happened.
- A career with no recorded games is now archived as a summary record — identity, observed reads, draft result, awards, career totals and exit reason. Played careers are archived exactly as before, and existing saves are untouched.
- Adds `ANALYZE=1` archive composition to `tools/save-size.js` and `tests/archive-summary.js`.

## v0.12.15 — Conference history

- History adds final conference standings for any archived season: league record, overall record and points for every member, ordered by league record (the conference title game result is not archived, and the panel says so).
- Choosing a program opens the existing read-only program card.
- Derived from the season records the save already keeps — no new save field, no simulation or RNG change.

## v0.12.14 — Hall of Fame

- History adds a Hall of Fame. Retired players are inducted for major awards, a first-round draft result and career production; coaches for national titles, conference titles and Coach of the Year awards. Every inductee lists the reasons and opens the existing player or coach profile.
- Induction is deterministic and derived on every read from the archive the dynasty already holds — no hidden rating, no new save field, no simulation change.
- The list says plainly when nobody qualifies yet.

## v0.12.13 — History index

- History now lists every coach the dynasty has recorded — role, program, career record and seasons tracked — with search by name, program or role and the existing coach profile behind each row.
- Adds the national champion timeline for archived seasons, with the runner-up where it was recorded; a champion opens the read-only program card.
- Reads only what the dynasty already stores: no save shape, simulation or gameplay-RNG change.

## v0.12.12 — Search stays read-only

- Playbook search no longer changes the controlled program. Opening another program shows a read-only program card (record, ranking, prestige, head coach) and leaves Dynasty Mode's program lock intact. The previous build could bypass the disabled selector and switch control, which a save records as "stepped away".
- Entity results are capped at six across the whole list instead of five per kind, so a two-letter query no longer buries section navigation, and the scan is cached while the highlight moves.
- Desktop: the save-usage walk runs asynchronously (opening Options no longer blocks on a long dynasty's save tree), a fresh install reports "No dynasty is saved on this computer yet" instead of a dash, and the external-link allowlist is anchored to exact paths.
- Tests: the browser check now opens a second program and proves the controlled team does not change; a unit test proves search never mutates the universe.

## v0.12.11 — Release hygiene

- Options reports the desktop Alpha's actual save-folder size instead of a browser storage estimate that said nothing about native saves.
- Adds `tests/docs-consistency.js`: `VERSION.txt`, `CHANGELOG.md`, `README.md`, the agent context and the roadmap must name the same release, and the roadmap's recorded commit must exist and sit behind HEAD.

## v0.12.10 — Search, storage honesty and release plumbing

- The Playbook now searches programs, coaches and players as well as sections. Two characters list matching teams, staff members and players with their program, role or position, and the same Enter opens the program, the coach profile or the player dossier. It reads only collections the dynasty already holds and never loads a deferred archive.
- Options now reports how much storage the dynasty's saves actually use, warns at 70% of the browser quota, and points at the JSON export.
- The desktop Alpha shows a download link when a newer release exists, and records renderer crashes, preload failures and console errors in `dynasty-lab-errors.log` inside the app's data folder. External links from the desktop build are restricted to this project's GitHub page and releases.
- Ships the desktop packages for the 0.12.8 range-aware recruit comparison and the 0.12.9 Game HUD, which had reached the web build only.
- Adds `tools/save-size.js` (per-component save growth) and `tests/encyclopedia-search.js`; reconciles `agent_docs/` and `docs/roadmap/STATUS.md` with the shipped state.

## v0.12.9 — Game HUD

- Adds the Playbook (Cmd/Ctrl+K or /): one command menu for every screen, grouped by area, with number keys switching groups and a sliding indicator tracking the active group.
- Adds a pause menu (Esc) showing program, record, rank and week, with Save, Load, Export and Title Screen actions and arrow-key navigation.
- Toasts now mirror the save-status line with success and failure styling; week finals and newly taken jobs get a result splash, and a broadcast ticker carries the session's latest headlines.
- Adds a kickoff intro card with both teams' logos and names on the first snap of a watched game, an animated record flash, a rank-movement badge (up/down with places gained or lost) and a "now entering" card on week change.
- Presentation only: the HUD navigates existing tabs and never reads or writes save state. It honours reduced-motion preferences and keeps keyboard focus inside its menus.

## v0.12.8 — Range-aware recruit comparison

- Recruit Compare now lines up the selected recruits' scouted attribute ranges in one table, so two prospects with similar verdicts are no longer presented as interchangeable.
- A prospect leads an attribute only when their staff low estimate clears every other recruit's high estimate; otherwise the row stays indeterminate rather than implying an order the scouting data has not established.
- Shows a per-row confidence and a header count ("N of M comparable attributes separate the group"), and highlights the decisive leader.
- Uses staff scouting estimates only — hidden player ability is never read.

## v0.12.7 — Player development and career stories

- Adds focus-based camp results with recorded coach support, clearer scouting estimate history, staff perspectives, player milestones, career chronology and position-group stat trends.
- Carries forward Game Cast, recruiting map, season review and first-season coaching flow improvements from v0.12.6.

## v0.12.6 — 3D Watch replay

- Replaces the Watch view with a 3D replay for your games this season: an angled broadcast view of the field in team colours, with both teams lined up at the line of scrimmage, the first-down line, pass arcs, handoffs, sacks, interceptions, fumbles, punts and field goals at the uprights, plus banners for touchdowns, turnovers and other big plays. Older games and games advanced with Sim Week keep the drive-by-drive Watch view.
- Watch My Next Game opens straight into the replay and starts playing. A Watch Replay button sits on the Game Lab result card and in the Quick Box, and Game Cast links to it.
- The controls sit directly under the field: play/pause, previous and next play, previous and next drive, a jump-to-drive picker, 1x, 4x or key plays only (a whole game in under 30 seconds), restart and a scrubber. Keyboard: Space plays or pauses, ← → step a play, Shift + ← → change drive. A drive strip under the play text jumps to any snap.
- Saves a compact play log for every game your team plays in Game Lab, Game Day or the postseason (about 18 KB a game, about 230 KB a season). Logs are kept for the current season and cleared at rollover.
- Records who threw, caught, ran, tackled, sacked or intercepted on each play without changing any stat line: same-seed box scores are byte-identical to v0.12.5.
- A rolled-back Detailed Game leaves no play log behind, and older saves load with an empty play-log map.

## v0.12.5 — Game Cast, recruiting map and season review

- Adds Game Cast to the Game Center for games with recorded play-by-play: a win-probability chart rebuilt from the real clock, score, possession and field position, a field replay that moves the ball to its recorded yard line, and a scoring-plays table.
- Adds a recruiting map of every recruit's hometown, with commits arcing to campus, targets, rival commits and distance rings, filterable by stars and linked to recruit profiles.
- Adds a Season in Review dashboard panel after the postseason, a board confidence meter with an in-season projection that matches the administration review, and weekly headlines in the newsletter and dashboard feed.
- Keeps redshirted players on the depth chart with a redshirt designation, and gives every screen the same role labels (redshirt, out, limited, fills in).
- Fixes stale postseason displays (last result, briefing titles, settled season goals), the weekly briefing label and the per-week status line.
- Simulates seasons about 3.4 times faster with byte-identical same-seed results, and runs unit tests on every push and 23 more browser suites in CI.

## v0.12.4 — First-season coaching flow

- Adds a Week Opening briefing that carries forward the actual previous result, existing Game Engine v2 game-plan feedback, the current opponent, required work, and factual player-story context.
- Groups the Coaching Agenda into Required, Recommended, and Optional work while preserving the existing authoritative guidance meanings, snooze/restore state, and advancement gates.
- Adds a five-stage Game Week path through opponent review, real weekly decisions, optional preparation, personnel review, and Game Day without duplicating controls or inventing blockers.
- Keeps Weeks 1–2 explicit, condenses familiar non-required explanation text in Weeks 3–4, and returns to the normal coaching view afterward.
- Keeps the feature derived and deterministic: no new gameplay RNG, save authority, simulation effects, or parallel checklist state.


## v0.12.3 — Postgame box-score access

- Promotes a direct View Box Score action from the Command Center and Game Lab postgame displays, while retaining the complete Game Center entry point.
- Moves the Quick Box above secondary postgame analysis so the score, team production, turnovers, drives, and key performers are easier to find.
- Adds player-team and statistical-category filters, visible sortable column controls, and leader-first default ordering to full box scores.
- Clarifies the sidebar by naming the current-week workspace Game Lab and reserving Game Center for an individual completed game.
- Preserves existing simulation, save, archive, and gameplay-RNG behavior while sharing the same interface improvements across web and desktop builds.

## v0.12.2 — Guided preseason

- Preserves the seven-screen Take the Job setup before a new dynasty is created, including draft recovery and the final contract confirmation.
- Adds one state-derived Coaching Agenda that distinguishes required decisions, decisions due soon, staff recommendations, and monitoring without turning the career into a linear tutorial.
- Adds a truthful Advance Forecast and Current Plan so coaches can see what will happen next, what can wait, and whether advancing is safe.
- Adds team-scoped familiarity, optional snooze/restore controls, and a save-aware welcome-back summary without changing simulation outcomes or gameplay RNG.
- Keeps the true 2027 preseason checkpoint saveable and blocks gameplay until Begin Season unlocks Week 1.

## v0.12.1 — Take the Job and cross-platform desktop Alpha

- Adds a seven-screen New Dynasty setup that establishes the coach, program, schemes, development focus, control mode, inherited-program briefing, and final contract before entering the Command Center.
- Creates one durable save only after the contract is accepted, restores interrupted setup drafts after refresh, and keeps completed and legacy dynasties migration-safe.
- Opens new careers at the true 2027 preseason checkpoint with Week 1 locked until Begin Season.
- Adds native Windows x64 and macOS Apple-silicon Alpha packages with packaged launch, save, replacement, and restore verification.
- Runs engine, browser, IndexedDB, audit, Windows, and macOS validation in parallel release lanes.

## v0.11.9 — Options and About menu polish

- Reworks the title-screen Options panel into a clearer Game & Presentation settings screen while preserving the existing motion and Watch Mode pace preferences.
- Adds device-default and local-preference guidance plus Restore Defaults without changing simulation behavior or dynasty save data.
- Adds an About Dynasty Lab screen with the current version, game identity, Dynasty/Commissioner mode descriptions, and browser/JSON save model.
- Adds dedicated desktop and iPhone browser coverage for menu navigation, version display, preference persistence/reset, viewport fit, and console errors.

## v0.11.8 — Source integrity and portal activation

- Reconciles the live v0.11.7 ID-based postseason and champion resolution back into source with a byte-identical rebuild.
- Refuses publication unless the exact source commit is reachable from a pushed remote source branch, and makes every publish run full release validation.
- Recentres transfer risk against the measured current morale distribution and pins league-wide portal participation with a broken-promise entry regression.
- Removes obsolete branch-pinned workflows and the confirmed-unused weekly postgame prototype.

## v0.11.7 — Save integrity and postseason consistency

- Rejects unsafe object keys in imported saves and safely escapes pipeline labels in recruiting views.
- Reconnects saved conference champions to live teams, freezes the playoff field before bowls, and preserves that bracket across reloads.
- Applies academic eligibility progression once at a consistent weekly boundary in Quick, Detailed and Interactive games.
- Keeps recruiting scholarship counts correct after program renames and retains saved recruit work/development traits during enrollment.

## v0.11.4 — Weekly advance and save-safety hotfix

- Restores the Command Center's regular-season Next Action button so it advances the scheduled week instead of reopening the current tab.
- Rejects unsafe markup in edited program names and imported save text before it can reach HTML-rendered game surfaces.
- Adds a committed dependency lockfile so clean validation and release installs are reproducible with `npm ci`.

## v0.9.55 — Staff, Recruiting Battles and Development Plans

- Gives coaching staffs durable scouting identities with deterministic evaluation specialties tied to coach identity.
- Adds a Staff Evaluation Ledger that grades settled recruiting reads from observed player outcomes without exposing hidden ratings or growth curves.
- Makes recruiting races more legible with race position, leader gaps, momentum, decision pressure, challenged commitments and bounded battle history.
- Adds three weekly Priority Pushes, each worth a modest +4 pitch boost, so attention can matter without overwhelming the existing recruiting model.
- Adds up to five Featured Development Plans per offseason. Plans concentrate existing training effects and preserve the underlying hidden-potential ceiling rather than creating guaranteed growth.
- Adds spring/fall development-plan receipts and keeps the new systems additive to existing saves.

## v0.9.54 — Recruiting Intelligence

- Makes Staff Shortlist materially faster with exact branch-and-bound pruning: identical top-eight recommendations with an average 85.7% reduction in Staff Verdict calls across five generated 2,800-recruit universes.
- Adds Recruiting Class History so signing-day staff beliefs can mature into Diamonds, Hits, Busts, Misses, As Scouted and provisional watch states using only later observed evidence.
- Adds a Recruit Evaluation Trail showing how Quick Film and Full Evaluation changed confidence, range width and Staff Verdict.
- Adds Recruiting Board filters for position, evaluation stage, Staff Verdict and targeted-only status across the full recruit pool before the 220-row display cap.
- Keeps the full scouting feedback loop uncertainty-safe: hidden true ratings, hidden upside, hidden development curve/volatility and hidden traits never drive player-facing verdicts, filters or historical grades.

## v0.9.53 — Recruiting and development polish

- Gives all 69 player archetypes clear, save-safe identities without changing their simulation keys.
- Adds detailed Spring and Fall development receipts, a visual Results Center, group summaries and observed growth-pattern clues.
- Adds a persistent Next Action navigator built on the existing weekly plan.
- Adds bounded recruit evaluations, fallible staff verdicts, three-player comparison and a roster-needs shortlist.
- Preserves staff-visible signing beliefs and later grades them as scouting receipts without exposing hidden ratings or growth curves.
- Adds focused regressions for uncertainty, hidden-information independence, extension startup, browser presentation and persistence.

## v0.9.52 — Program goals polish
- Expands season-goal variety while keeping the primary win expectation tied to the existing administration model.
- Adds Critical / Important / Bonus weighting and live Complete / On track / At risk / Failed status.
- Adds a Program Overview card with board confidence, expectations, rivalry and goal health.
- Tightens Program Lab layout and restores the dashboard Season Goals render hook when absent.

## v0.9.51 — Season Goals
- Adds persistent, context-generated preseason objectives for the controlled program.
- Goals include a primary win target, rivalry and recruiting objectives, plus a stature-based stretch goal.
- Live progress appears on the dashboard and Program Lab and is introduced in the preseason briefing.
- Secondary/stretch results now feed the year-end administration review without replacing the existing wins-against-expectation model.
- Adds headless regression coverage for goal generation, persistence, and administration consequences.

## v0.9.49 — Named saves, autosave and long-dynasty protection

- Adds three independently revisioned browser save slots, editable slot names, and lightweight metadata for program, season, phase, record, version, checkpoint type and approximate size. The legacy `main` save becomes Dynasty 1 without moving or deleting its archive chunks.
- Autosaves only after completed week, postseason, signing, portal, camp and preseason actions. User-triggered Save/Load operations outrank background checkpoints, and a failed autosave leaves the in-memory dynasty playable.
- Measures actual growth before compacting it: per-game player deltas were 87.9% of `gameArchive`, while routine drive detail was 0.0%. Routine AI-versus-AI games older than three seasons now retain score, context, team statistics, injuries, and statistical leaders while dropping non-contributing individual lines. Controlled-team, rivalry, title, bowl, playoff and watched Game Lab games remain untouched.
- Runs compaction automatically at the season boundary. Because historical game chunks were previously append-only, a compacted archive is explicitly rewritten once; otherwise the browser database would keep the large pre-compaction rows even though memory looked smaller.

Measured at season five: `gameArchive` shrank 36.0% and the whole portable save 14.3%, with every game ID preserved. The evidence-based target is no more than 10 MB growth per season over twelve seasons, down from 11.9 MB.

## v0.9.48 — Schedule rotation and protected rivalries

Implements `docs/roadmap/04-v0948-scheduling-rivalries.md`. Commit 1 added a pure `validateSchedule()` and pointed it at the existing scheduler, which turned up three defects that had been live in production the whole time:

- **Home and away were badly broken.** 83 of 120 teams fell outside 5–7 home games, ranging from 2 to 11. The real damage was in conference play, where teams came out **0/8 or 8/8** — half the league played every conference game on the road and the other half never left home. Nonconference was skewed too, by conference-index parity.
- **Every season's schedule was identical.** `circlePair` was called with the same fixed rounds each year, so a twelve-season dynasty played the same opponents at the same venues twelve times.
- **Three conference opponents were unreachable in any season, ever.** A 12-team conference has 11 possible opponents; the scheduler used 8 and the union across seasons was still 8.

The fixes:

- **Rivalry identity no longer depends on the schedule.** `deriveRivalries` used to consider only opponents already on the slate — which is why six teams had no rival at all, and why the rival was an accident of rotation. Designation is now geographic, mutual and permanent, made *before* the schedule exists. Existing saves keep their derived rival wherever both sides agree.
- **The rivalry game is structural, not patched in.** Each conference is ordered so the circle method's round 0 pairs exactly the protected rivals, so that round is guaranteed every season and the other seven rotate through rounds 1–10.
- **Home and away are decided after the pairings exist**, never inside them: fewer home dates hosts, an even split reverses the previous meeting's venue, and a convergent repair pass flips any game whose host holds two more home dates than its guest.
- **Rival IDs are stored as an array** (`protectedRivalIds`), so adding a second protected rivalry later is a data change rather than a schema rewrite.
- **Rivalry history now tracks** the trophy holder, the largest win in the series and any postseason meetings, the last bounded at 12 entries so a long dynasty cannot grow the save.

Measured: validator problems **83 → 0**. Home games **2–11 with 83 teams outside the bound → every team inside it**, 90 at exactly 6. Teams playing 0/8 or 8/8 of conference games at home → none. Conference opponents reachable **8 of 11 forever → 11 of 11**. Twelve seasons produced valid schedules every year, full conference coverage, the protected rival in all twelve, and no nonconference opponent played more than three times.

**A note for anyone writing multi-season tests.** The audit initially reported "only 6 distinct slates" — which was not a scheduling fault at all. Three separate things stop a headless season rollover, none of which error: `runOffseason` advances a *single* phase of v0.9.46's calendar; the camps must run *when the calendar reaches them* (running them earlier leaves the phase flag unset and it blocks forever); and a pending job offer deliberately halts everything until `acceptPost` answers it (v0.9.28). A fixed call order silently stopped advancing after six seasons, so the test was quietly running half of what it claimed. `tests/scheduling.js` now drives the calendar by phase and throws if a season fails to advance.

Save format is additive (`universe.scheduleRotation`, `t.protectedRivalIds`, and `holderId`/`bestWin`/`postseason` on the rivalry series), backfilled in `normalizeUniverse`. IndexedDB stays at schema 3.

## v0.9.47 — The interactive transfer portal

Implements `docs/roadmap/03-v0947-transfer-portal.md` in the five commits the packet specifies. Transfers were already simulated; this makes them something the controlled program competes for, using the systems that already existed rather than a parallel set built for the portal.

- **State and identity.** `universe.portalCycle` holds the year, round, status, targets, resolutions and a capped event log. Every entry gets a stable per-season `candidateId`, minted where the entry is created rather than in a later normalize pass — a candidate should not exist without identity. Old saves migrate without the entry ever losing the player record it already owns; the portal entry keeps owning `entry.p`, nothing is cloned.
- **A field, not a free-for-all.** Opening the portal narrows each candidate to a bounded set of finalists once, then tracks only those (plus anyone the user targets). Recomputing all 120 schools every round would be both slow and false to how a portal actually narrows.
- **Attention is a fixed pool.** Chasing one player costs you another: 10 units across at most 8 targets, capped at 4 per player. The per-candidate cap binds before the pool does, which is why no single player can absorb the whole budget.
- **The decision model is the one that already existed.** Interest is built from `transferFit()`, which already exposed exactly the explainable categories the packet asks for (prior relationship, opportunity, scheme fit, coach relationship, proximity, prestige, pipeline). Resolution reuses the same bounded weighted choice as `chooseTransferDestination()` — never a deterministic highest-score winner. A test runs one resolution 200 times to hold that line.
- **NIL and promises spend the budgets that already exist.** NIL offers go through `signNilDeal`, so the portal cannot overspend what the recruiting board already committed. A promise is recorded as an *offer* on the entry and only written onto the player once he lands — which is precisely what keeps it attached to the destination rather than the school he was leaving, since `placeTransfer` releases origin promises on the way out.
- **`placeTransfer` now accepts a chosen destination.** The portal and the automatic path share one code path for history, promise release, the roster move and the event, instead of the portal reimplementing any of it.
- **A full roster simply does not land the player.** He stays in `universe.transferPortal` for the existing automatic fallback, which is why the audit still reports `pending=0`.
- **The Portal subview** lives on the Offseason tab with roster/NIL/attention panels and filters for position, class, former conference, sort and target status. Rows link to the existing player profile via `data-player`; there is deliberately no second profile implementation.

Validation: 196/196 Node, 169/169 browser. The subview was driven in Chromium at 1280px and 390px through a full season, departures, three portal rounds and finalization — 51 and 48 transfers landed, the profile opens from a portal row with its portrait intact, no console errors, no horizontal overflow. Distribution checks confirm commitments spread across the league rather than piling onto one program, that working the portal is never worse than ignoring it on identical seeds, that a live cycle survives save/load mid-round, and that three consecutive interactive seasons leave rosters bounded with no player on two rosters.

Twelve-season soak (2027–2038) completed without an exception: prestige mean held at 66.5, mean ability 64.4–66.5, and eleven different programs won the national title across twelve seasons — no runaway dynasty. Prestige standard deviation narrowed 16.7 → 14.0, matching the pre-existing long-run behavior recorded for v0.9.46 rather than anything this packet introduced. Save growth remains ~11.5 MB/season (36.0 MB after one season, 162.9 MB after twelve), which is the known v0.9.49 storage concern and unchanged by the portal.

Save format is additive (`universe.portalCycle`, plus `candidateId`/`finalists`/`interest`/`exposure`/`decision`/`promiseOffer`/`placed` on portal entries), all backfilled in `normalizeUniverse`. IndexedDB stays at schema 3.

## v0.9.44 — Conference identity and game-day presentation

- Adds ten canonical conference crests, palettes and identity lines without changing universe or save data.
- Brings conference identity into the controlled-program masthead, Season standings, conference-championship results and championship Game Center scoreboards.
- Rebuilds the Game Lab preview around facts the engine already knows: real logos, ranks, records, conferences, venue city, rivalry trophy/series, home-field note, grades, availability, opponent tendency, active plan and staff recommendation.
- Keeps the presentation layer honest: no invented stadium, weather, betting line, kickoff time or broadcast data.
- Adds focused registry, structured-data and build-order regression coverage.

## v0.9.42 — Complete team-logo coverage

- Completes the locked 120-program real-logo presentation pass across Game Lab, app header, dashboard matchups, recruiting, stats, records, history and coaching surfaces.
- Replaces remaining legacy initials marks while preserving numeric `teamId` atlas mapping.
- Presentation-only; no simulation or save-format changes.
- Release validation: 155/155 Node, 109/109 core browser UI, 26/26 logo/visual and 21/21 recruiting visual checks passed.

## v0.9.41 — Team branding: the 384×320 logo atlas, wired into six surfaces

Implements `TEAM_BRANDING_V1_ASSET_HANDOFF.md` from `codex/team-branding-v1-assets`: a locked, real-logo atlas for all 120 programs, addressed only by numeric `teamId` (never by school name), with a graceful fallback for anything invalid.

- **`assets/team-logos-atlas-32.png`** — 384×320, 12×10 grid of 32px cells, row-major by `teamId` (id 1 → row 0/col 0, id 120 → row 9/col 11). Reconstructed from the handoff's staged base64 chunks via `team-branding-v1/unpack_assets.py`; SHA-256 and dimensions verified against the spec exactly. `tools/publish.js` already copies the whole `assets/` directory to every publish target, so no publish-tooling change was needed.
- **`teamLogoHTML(teamId, size, extraClass)`** (`app.js`) is the one place the sprite math lives: `background-position`/`background-size` computed from `id-1` mod/div 12. An invalid id (out of 1–120, non-integer, `NaN`, `null`) renders a distinct styled fallback box instead of ever pointing at a broken cell.
- **Wired into six surfaces**: the dashboard masthead (48px, replacing the old initials mark), Top 15 rankings and conference standings (20px inline), latest results and team schedule (18px inline), and the Game Center matchup header (48px, both the live "watching" state and the completed-game scoreboard).
- **Game Center needed one more fix to actually show it.** `sports-presentation.js`'s pre-existing scoreboard enhancement visually clips the raw `#gameDialogName` markup to 1px once a completed game's score is parsed out of it, and replaces it with its own initials-only badge — so the real logo was in the DOM but never seen. It now lifts the actual `.team-logo` element straight out of the (clipped) name and reuses it in the visible scoreboard slot instead of generating a separate initials mark.
- **Found and fixed in passing, while checking Game Center at mobile widths as the handoff requires:** an unrelated pre-existing CSS bug. `polish.css` had an unconditional `.scoreboard{grid-template-columns:...}` rule *after* the `max-width:720px` block that set the mobile single-column layout — at equal specificity, source order meant the desktop 3-column layout always won, so the mobile scoreboard layout had never actually applied at any width. Fixed by scoping the desktop rule to `min-width:721px`.
- Deliberately deferred (not part of the six required surfaces): recruiting board school-interest/commitment text, dedicated conference-page views (standings above already cover the conference surface the handoff names), postseason bracket/history. The pre-existing `.sports-mark` initials badge in Top 15 and the Game Lab "next matchup" preview card still show alongside/instead of the new logo in a couple of spots — cosmetic redundancy, not broken, left alone as out of scope for this pass.
- `tests/teambranding.js` (4 new tests): every id 1–120 resolves to a distinct real cell; the handoff's exact spot-check ids (1, 12, 13, 24, 45, 48, 49, 73, 85, 97, 109, 120) land on the cell the spec formula predicts; every invalid id shape produces the fallback and never references the atlas; size scaling keeps the same cell visible.
- 152/152 Node, 144/144 browser. Visually verified at desktop (1280px) and iPhone (390px) widths on all six wired surfaces plus the Game Center fix, via a throwaway Playwright script (not committed).
- No save-format change. Atlas art is presentation-only; nothing about simulation or gameplay changed.

## v0.9.37 — Merging two parallel v0.9.36 releases

GPT and this branch both built on v0.9.35 and both published as 0.9.36. Mine landed second and overwrote theirs in production. Nothing was lost — theirs remained in `gh-pages` history at `5e293d2` — and this release is the actual merge of the two, with GPT's work taken as the base because it is the better of the two designs.

**What GPT's v0.9.36 added, kept in full:**
- **Directional gameplan prep replaces the intensity slider.** The card no longer offers scout/balance/standard; it offers *what to prepare against* — Stop the Run (front +6, coverage −4), Protect Against the Pass (front −4, coverage +6), Pressure the QB (coverage −3, pressure +.035) — plus balanced and standard. Each trades one strength for another, so none is strictly best. This is a better answer to "why wouldn't you always full scout" than v0.9.35's cost fix was, and it supersedes it as the primary mechanic.
- **Prep wear is deferred to game time.** `applyGameplanDecision` now records `wearPending`/`wearApplied` and `applyGameplanWear()` charges it when the game is actually played — so answering the card for a game you never play costs nothing, and the same game can never be charged twice. Strictly better than v0.9.35 charging it at decision time.
- `gameProfiles`, `gameplanSnapshot`, `coachingReportHTML`, `loadTitleDynasty`.
- The per-opponent idempotency guard on `applyGameplanDecision`.

**What this branch's v0.9.36 added, rebased on top:** the Game Lab freshness fix (stamping `lastDetailedGame` with season/week, and clearing it when the dashboard's fast engine plays your own game). All three of its edit sites existed verbatim in GPT's `app.js`, so it rebased with no conflicts.

**Three of this branch's gameplan tests were rewritten**, not because anything regressed but because they asserted v0.9.35's contract: the card offers 5 directional options rather than 3 intensity levels, a second decision for the same opponent is now refused by design, and wear lands at game time rather than decision time. The rewritten wear test asserts the new contract directly — nothing charged on answering, charged once when the game runs, never twice.

- 148/148 Node, 144/144 browser on the merged tree, with GPT's build verified byte-identical before the rebase.

## v0.9.36 — The Game Lab stops showing a game from three weeks ago

Reported directly: sim from the Dashboard, see the new score there, then open the Game Lab and it still shows the last game run through *its* buttons. The cause was that `universe.lastDetailedGame` is written in exactly one place — `simulateUserDetailed()`, the Game Lab's own "Watch My Next Game" / "Sim Instantly" — and `simWeek()` never touched it. So the top of the tab (next-game card, key matchups) was always current while the bottom (Detailed Box, Drive/Play Log) was frozen at whenever you last used a Game Lab button, with **no week or season label anywhere** to signal it was historical. Half-live, half-stale, unlabelled.

- **A dashboard sim of your own game now clears the stale detail.** The Game Lab then reads "no detailed game" for the current week rather than showing an unrelated one. Nothing is lost: that game is permanently in the archive and the box already links to it in Game Center.
- **A game played *through* the Game Lab keeps its detail.** `simWeek` skips already-played games, so the clear only fires when the fast engine actually plays your game — the distinction the fix turns on, and the case most likely to be broken by a careless version of it.
- **The detailed box is stamped with its season and week**, so it can never read as ambiguous again. Saves made before this version have no stamp and simply omit the line rather than guessing.

Worth keeping in mind for anyone touching this area: the two engines produce genuinely different records. A dashboard-simmed game has a box score but `drives: []` and no play-by-play; only the detailed engine produces drives and a play log. The Game Lab is not redundant with Game Center — it is the only way to generate that detail — the presentation was just lying about *when*.

- 4 new tests in `tests/gamelab.js`. No new stored fields (`season`/`week` ride along on the existing `lastDetailedGame` object). Still schema 3.

## v0.9.35 — Reconciling v0.9.34 (title screen), and a real cost for full scout

**Reconciliation.** GPT shipped v0.9.34 (a title screen — New/Continue/Load Dynasty, Options, How to Play) directly to `gh-pages` while this branch was at v0.9.33; same situation as the v0.9.29-32 reconciliation, resolved the same way: extracted the changed source files (`app.js`, `body.html`, `sports-presentation.js`, `polish.css`) out of the live build byte-for-byte and verified the rebuild against production before touching anything.

**Two real problems found and fixed as part of reconciling it, not GPT's fault to fix, but blocking:**
- The title screen references `assets/title-stadium-v1.jpg` — an external image, uploaded to `gh-pages` by the publish process but never committed to the repository. Every local build and test was silently missing it (a 404 that only a browser test catches, which is exactly what happened). Pulled the actual file from `gh-pages` into `assets/` and committed it, so a fresh clone builds correctly again. Worth noting for future work: this is the project's first departure from "always a single self-contained HTML file" — a real trade-off, not a regression, but one that should be a deliberate decision going forward rather than an accident of who published last.
- All four browser test files loaded the page and waited on `#userTeam`, which no longer exists until a dynasty is actually started from the new title screen. Added a shared `startNewDynasty()` helper (New Dynasty → Start Dynasty, which defaults to Chicago Metropolitan) to each file.

**Full scout now has a real, unconditional cost.** Reported directly by a player: full-scouting the upcoming opponent had a real cost only while a program was mid-scheme-installation, and no cost at all otherwise — which is nearly always, so there was no reason not to always pick it. `GAMEPLAN_TIERS` now also costs starter wear (`wearCost`: 3 for full scout, 1 for balanced, 0 for standard), applied to the team's top 5 `importantStarters` regardless of scheme state. Wear was already load-bearing — it feeds `conditionRating`, which decides roster ordering, and the `INJURED_STARTER` decision's own threshold — so this is a real cost, not a cosmetic one. The scheme-familiarity cost during an active installation is unchanged and stacks with it.

- 1 new test (`tests/gameplan.js`) asserting the wear cost applies with or without an active scheme transition, and that it measurably affects `conditionRating`.
- 144/144 browser checks, actually verified end to end through the new title screen — not assumed from a background process that silently died.

## v0.9.33 — Program history, and a real weekly gameplan

**Program history.** No program had an all-time record — `t.w`/`t.l` reset every season and nothing archived it. Tracking begins now, additively, for all 120 programs: `t.allTimeRecord` accrues wins, losses, conference titles and national titles once per season, captured at the same point `runOffseason` already knows the final record. Coaching lineage — every stint any known coach has held at a given school — was already derivable from the coaching-tree data (v0.9.27) and needed no new state; it now renders on the Program tab for whichever program is selected, not just the controlled one. Pre-v0.9.33 seasons are not retroactively known, and the card says so.

**Weekly gameplan.** The last mechanic on `IDEAS.md`: a Coach's Desk card offering to scout the upcoming opponent. Full scout gives the bigger in-game edge (offense +1.2, defense +1.8 that week only) but costs real scheme-installation progress if the program is mid-transition (`schemeTransition`); a fully-installed program pays nothing, which is the honest state of that system rather than an invented penalty. Balanced and standard prep scale down accordingly. The edge is applied inside `gameSim` itself, keyed to the exact opponent and week, so it can never leak into a different matchup or linger past the game it was for.

Caught by the browser suite before this shipped: a scheduled game exists almost every week, unlike every other Coach's Desk decision, which is situational — so wiring this one to block the calendar the same way every other decision does would have turned an occasional ritual into a mandatory one every single week. It stays real and fully choosable, and still applies its effect when resolved, but an unresolved gameplan card alone never blocks `simWeek`/`simSeason`/the detailed-game path. Every other decision type is unaffected.

- 9 new tests across `tests/programhistory.js` and `tests/gameplan.js`.
- Storage additive: `t.allTimeRecord`, `t.gameplan`. IndexedDB stays at schema 3.

## v0.9.29-32 — Reconciled: GPT's Game Center drive replay / watch mode

Between this branch's v0.9.28 and this commit, a parallel GPT/codex session shipped four
versions (v0.9.29-32) straight to `gh-pages` production without ever pushing source — the
work existed only inside the built `index.html` on the `gh-pages` branch, in no branch or PR.

Reconciled by exact extraction rather than reverse-engineering: `tools/build.js` concatenates
named source files with known separators, so each unchanged file (`renderer-v1.js`, `storage.js`,
`visual-identity.js`, `recruit-presentation.js`, most CSS) was locatable verbatim inside the
live bundle, and the changed ones (`app.js`, `sports-presentation.js`, `body.html`,
`sports-presentation.css`, `polish.css`) were sliced out using those as anchors. Rebuilding from
the extracted files reproduces the live `index.html` **byte-for-byte** — confirmed, not assumed.

What it added: a Game Center drive-by-drive replay / watch mode (`driveReplay`, `gameWatchHTML`,
`watchGame`, `watchUserDetailed`, `animateNumber`, `detailedDriveCount`), plus drive counts that
now vary per game rather than following a fixed pattern.

One stale test fixed: `tests/games.js` asserted an exact drive count (24) for a fixed seed; that
number is no longer stable now that drive count varies by design, so the assertion was updated
to the current value with the real invariant (drive-points-sum-to-score) left in place and
re-verified. 133/133 Node tests, 144/144 browser checks pass on the reconciled tree.

No feature changes of this branch's own in this entry — this is the merge point. New work
continues from here as v0.9.33+.

## v0.9.28 — Fix: an ignored job offer froze career progression forever

Found by a headless multi-season soak test, not by hand-play. If a closed tenure's job offers were never resolved — a player who ignored the CAREER wire tile, or a script that never called `acceptPost` — the season kept simulating normally (games, recruiting, rosters, the wire) while the program's own `careerHistory`, `adminConfidence` and tenure record silently froze at whatever they were the moment the tenure closed, forever. Not a crash: a stuck state that looked like nothing was wrong.

Fixed the same way the Coach's Desk already blocks the calendar on unresolved decisions: `simWeek`, `simSeason` and `simulateUserDetailed` now refuse to advance while `universe.jobOffers` is non-empty, via a new `hasPendingCareerChoice()` check, with a status message telling the player why. Unlike a Coach's Desk decision there is no "delegate" option — picking your next job **is** the decision — so the check is unconditional rather than skippable the way weekly decisions are during a fast-forwarded season.

**The check that mattered most:** `simSeason`'s fast-forward loop (`while(universe.phase==='regular')...`) would otherwise spin forever re-checking a week that can never advance, since a blocked `simWeek` returns without changing anything. The guard sits at the top of `simSeason` itself, before the loop starts, not just inside `simWeek` — and there's a test asserting `simSeason` returns in under two seconds rather than hanging.

- 4 new tests in `tests/careerblock.js`, including the infinite-loop check.
- No storage or engine-state change — this only changes when three existing functions are willing to run.

## v0.9.27 — The coaching tree, a cache fix, and roadmap B measured

**Coaching tree.** Coach career stints and the coach archive already recorded everything needed; nothing showed where the people who worked for you ended up. The Staff tab now has a Coaching Tree card listing every former staffer who moved on, head coaches first, with their career record. Producing a head coach is worth up to two prestige points a season, credited **once per coach** so a long-tenured branch does not pay out forever, and capped by `program_ceiling`.

The definition is the careful part: a branch is someone who worked here and *then* took a job elsewhere. A coach who was a head coach somewhere else before joining your staff is not something your program produced, and there is a test for exactly that case.

**Cache fix.** The built page now carries `<meta http-equiv="Cache-Control" content="no-cache, must-revalidate">`. GitHub Pages serves HTML with `max-age=600`, so a freshly published build could show the previous version for up to ten minutes. Browsers now revalidate instead.

**Roadmap B measured, not built.** Six seasons of one league, measured per component — written up in `docs/SAVE_SIZE_MEASUREMENT.md`. The roadmap's stated assumption was wrong in every particular:

- Growth is **11.4 MB/season**, not the ~4 MB recorded.
- `universe.events`, named as one of the two drivers, is **2.0% of the save**.
- `seasonHistory`, the other named driver, grows +0.33 MB/season.
- The real drivers are `gameArchive` (+5.83 MB/season, 41.8%) and `playerArchive` (+3.50 MB/season, 22.9%) — **80% of all growth between them**, and neither was named.

No optimisation shipped, deliberately: those are portable-export numbers, and browser storage already defers `playerArchive` into chunks, so the next step is measuring what IndexedDB actually holds rather than optimising a shape that is not what gets stored.

- 5 new tests in `tests/coachtree.js`. Storage additive: `t.coachTreeCredited`.

## v0.9.26 — Five groups instead of fourteen tabs (roadmap milestone C)

Fourteen flat tabs was the last thing roadmap milestone C flagged, and the tab strip had grown to 1387px of content in a 390px viewport — a sideways-scrolling row nobody could see the end of. Tabs are now organised into five groups:

- **Program** — Dashboard, Program Lab, History
- **Team** — Roster, Roles & Depth, Development & Camp
- **Recruiting**
- **Games** — Game Lab, Season, Stats, Newsletter
- **Staff & Offseason** — Staff & Schemes, Offseason, Awards & Records

Selecting a group reveals its tabs and opens the first one. **The tab buttons themselves are untouched** — same markup, same `data-tab` values — so every `go()` call, hub tile, weekly-plan step and existing selector still resolves.

The one thing that had to be right: any programmatic jump into a tab (a wire tile, the weekly plan, `go()`) must bring its group with it, or the tab would open with the wrong group highlighted and its siblings hidden. `setActiveTab()` now syncs the group on every activation regardless of what triggered it, and there is a browser check that clicks a tab directly and asserts the group follows.

- Horizontal scrolling in the tab strip is gone: 0px overflow at both 1280px and 390px, down from 997px of hidden content on mobile.
- 5 new browser checks per viewport (10 total). Navigation in the browser suites now goes through a `goTab()` helper that selects the group first — the IA changed, so the way a test reaches a tab changed with it.
- No engine or storage change.

## v0.9.25 — Academic eligibility

`t.academics` was a recruiting weight and nothing else, so a 3-star at a 90-academics school was mechanically identical to one at a 55. Every player now carries an academic standing that drifts each week toward what his program and his own head can sustain, and falling through the floor costs you the player.

- `academicTarget()` blends program support, the player's `iq` and the wear of a heavy season. Standing moves 12% of the way toward it each week with a point of steady drag, so equilibrium sits about eight below target. A good student at a strong program settles around 91; a weak one carrying a heavy load at a thin-support program settles in the twenties — under the floor of 30.
- Below the floor he is **ineligible for two weeks**, enforced through `gameAvailable()` — the single gate every selection path already runs through, so no depth chart, rotation or game sim can field him. The hold expires and returns him just above the floor rather than into an instant relapse.
- **A new Coach's Desk card where every branch costs something.** Study table is six points of standing a week and six points of scheme familiarity; splitting the week is two and two; keeping him at practice buys nothing academically and lets the drift continue. This is the trade-off the desk was missing — most of its other cards have an option that is simply correct.
- The wire escalates: ACADEMIC WATCH at importance 56 while he is close, ACADEMICS at 74 once he is actually lost. The Roster board gains an Academics column colour-coded like health.

**Tuning note worth recording.** The first pass put targets in a range where the floor was mathematically almost unreachable — the feature would have shipped inert. The tests caught it as two failures that looked like test bugs and were not. The published curve is the retuned one.

- 6 new tests in `tests/academics.js`. Storage additive: `p.academicStanding`, `p.academicPlan`, `p.academicHold`. IndexedDB stays at schema 3.

## v0.9.24 — Signing day, one name at a time

Wavering commitments carried a `challenger` and a `pressure` score all season, and then survived to signing day untouched — the drama the engine had already modelled simply evaporated. Contested commitments now get one last resolution, and the player watches it land one name at a time.

- `buildSigningDay()` takes the twelve most contested commitments, sorted by pressure, and resolves each one. Odds come from the pressure already on the board, softened by the recruit's relationship with his recruiter and by a signed promise, bounded 2–62%.
- **Everything is decided up front and stored; revealing is pure presentation.** Re-rolling on reveal would make the outcome depend on how fast somebody clicks. `revealNextSigning()` and `revealAllSigning()` only move a counter, and there is a test asserting the board is byte-identical before and after a full reveal.
- A flip genuinely moves the recruit and is written to the decommit log with both `from` and `to`, so it reads as a flip rather than an unexplained decommit. If the challenger cannot actually take him, the original school keeps him.
- The Recruiting tab gains the signing-day board, colour-coded from the controlled program's point of view, with "Announce the next name" and "Announce the rest". The wire carries it at importance 84 until every name is in.

**Bug fixed at the source, found by the new tests.** `r.challenger` was never cleared when a recruit committed, so a recruit who flipped *to* his challenger kept naming that school as the one challenging him — the board showed him WAVERING against his own program. `commitRecruit` now clears `challenger` and `pressure`, which `advanceRecruiting` recomputes each cycle anyway. This also fixes the pre-existing WAVERING pill and the weekly plan's "Hold X" step, both of which could fire on a recruit nobody was chasing.

- 5 new tests in `tests/signingday.js`. Storage additive: `universe.signingDay`. IndexedDB stays at schema 3.

## v0.9.23 — Bowl season, and a fanbase that answers to results

**Bowl season.** The phase machine ran `regular → confReady → playoffReady → complete`, so roughly 112 of 120 programs simply stopped playing once the regular season ended. There is now a `bowlReady` phase between the conference round and the playoff: every team with six wins that is not in the playoff field gets one more game, paired best-against-best down the rankings. That gives a mediocre team something to chase in weeks nine through twelve, which is the real point — the wire carries a BOWL WATCH tile naming exactly how many more wins are needed while they can still be got.

- `simPlayoff()` deliberately tolerates being called straight from `bowlReady` and plays the bowls first. Bowls therefore cannot be skipped, and every existing caller — thirteen test files among them — keeps working without change.
- Each eligible team plays exactly one bowl; a win is worth fan support and is recorded on the team and the event ledger.

**Fan support answers to results.** `t.fan_support` was a static number feeding exactly one recruiting pitch. It now moves once a season toward a target set by wins against expectation, a conference title, a national title and a bowl win — and decays back toward the program's own `fanBaseline`, so one good year is not permanent and one bad year is not fatal.

- It feeds home-field advantage, which was a flat `ha=2.2` for all 120 programs regardless of who was in the stadium. It is now `2.2 + (fan_support-60)*0.03`, bounded to 0.8–3.4 — an average fanbase keeps exactly the old value, so the change is a spread around today's behaviour rather than a shift in it.
- Together with the rivalry result from v0.9.21, fan support is now a genuine feedback loop: results move the fanbase, the fanbase moves home field and recruiting, and those move results.

- 6 new tests in `tests/bowls.js`. Storage additive: `universe.bowls`, `t.bowlResult`, `t.fanBaseline`. IndexedDB stays at schema 3.

## v0.9.22 — The career arc

v0.9.21 gave the hot seat an ending and nowhere to go. A dynasty that can only end is worse than one that never ends, so a closed tenure is now a line on a résumé and the résumé is what the next job market reads.

- **Closing a tenure** archives it to `universe.careerHistory` with the school, its prestige, the years, the record and why it ended. Closing twice is a no-op.
- **The job market reads the résumé.** `hiringCeiling()` blends the best prestige you have held (72%), your career win percentage (up to 46 points) and your longevity (up to 10), clamped to 18–96. Up to three programs at or below that ceiling are offered, best first; the school that let you go is never among them. A good record at a weak program still counts for something, and a bad one genuinely costs you.
- **Taking a post** starts a fresh tenure at zero while the career record carries forward, seeds the new employer's confidence from *its own* `admin_patience` rather than your old school's, and writes a `TENURE_STARTED` event.
- **Two guards that matter.** A closed tenure stops accruing seasons until a post is taken, so a run cannot silently continue at a school that already let you go. And switching the controlled program by hand is treated as a new post ("stepped away") rather than a continuation of the old record.
- The wire carries a CAREER tile at importance 95 — above everything else, including a national record — while offers are open, and the Program tab gains a Coaching Career card, a career line in Institutional DNA, and the offer card itself.
- 5 new tests in `tests/career.js`. Storage additive only: `universe.careerHistory`, `universe.jobOffers`, and `closed` on `universe.tenure`. IndexedDB stays at schema 3.

## v0.9.21 — Stakes: rivalries, the administration, and NIL you have to spend

Three features from the new `IDEAS.md` backlog, all built on data the game already stored.

**Rivalries.** Every program's rival is derived, never authored: the nearest school in its own conference *that is actually on the schedule*. That last clause matters — the conference round-robin plays eight of eleven opponents, so the geographically nearest school is not necessarily one you ever meet, and a rivalry you play only two years in three is not a rivalry. Pairing takes the globally closest eligible pair first; taking each team in turn strands the last two in a conference. 114 of 120 programs get a rival; the remainder genuinely have no unpaired conference opponent they play. Each pair shares a trophy, an all-time series and a streak that persists across seasons, and the result moves both fanbases. The wire flags rivalry week before the game and the outcome after.

**The administration.** `carousel()` has always fired AI head coaches on `admin_patience` while explicitly skipping the controlled team, so every program in the world lived with consequences except the player's. The board now sets a preseason expectation on the same formula the AI is judged by — `clamp(Math.round((prestige-30)/8),4,10)` — and reviews the season against it. Confidence moves on wins against that number, the rivalry result, and conference and national titles, at a speed set by `admin_patience`: an impatient board (25) swings roughly twice as hard as a patient one (90). Sustained confidence buys resources and facilities; sustained failure costs them, states a mandate for next season, and ultimately ends the tenure. The wire warns while the season is still winnable rather than delivering the verdict in the offseason.

**NIL as a budget.** `t.nil` was a static number that only tilted `recruitPitch`. It is now a finite per-season budget (derived from `nil` and `resources`) that you allocate: a deal on a rostered player is real retention pressure against everything `transferRisk` sums, and a deal on a recruit improves your pitch — and only yours, since deals record the school that paid. Deals are reversible within the season they were signed and clear at the new year. Holding a disgruntled starter and signing a blue-chip come out of the same pool, which is the decision.

- New Roster column for NIL offers, new Program tab rows for rivalry, series, expectation, confidence, mandate and NIL.
- 13 new tests across `tests/rivalries.js`, `tests/adminconfidence.js` and `tests/nil.js`.
- Storage: additive only (`t.rivalry`, `t.adminConfidence`, `t.mandate`, `t.nilSpent`, `universe.tenure`, `nilDeal` on players and recruits), backfilled in `normalizeUniverse`. IndexedDB stays at schema 3.
- Also adds `IDEAS.md`, a twelve-item backlog grounded in what the code actually does, with these three specced.

## v0.9.20 — The story surface

- **Record chase on the wire.** `recordChaseHubItems` compares every rostered player's live season stats against the standing school and national single-season records and puts the ones in reach on the wire. Passing a mark reads as NATIONAL RECORD (importance 88) or SCHOOL RECORD (72); sitting inside 80% of one reads as RECORD WATCH (60 national / 50 school), naming the number and who holds it. One tile per player so a quarterback cannot take the whole wire on passing yards and passing touchdowns at once, two tiles total.
- Season records are only rewritten at year end by `finalizeSeasonHonors`, so through a season these are genuinely last year's marks being chased rather than the current leader compared against himself. Season one has no standing records and so produces no tiles, and the player who already holds a mark is never told he is chasing himself.
- **Career chronology.** The player profile's Season Timeline is now a Career Chronology: signing (stars and region), every archived season, honors, transfers with their reason, injuries with weeks missed, and the draft result, merged into one list ordered newest year first. All of it was already stored — `recruitingMemory`, `seasonHistory`, `awards`, `transferHistory`, `injuryHistory`, `draftResult` — and none of it was previously readable in one place.
- Two new tests in `tests/weeklyplan.js`: one plants standing marks and checks reach, ranking, self-chase and the no-records case; one asserts the chronology's ordering and its empty state.
- Completes roadmap milestone A (part 1, the hub priority sort, shipped in v0.9.19). No save-format change — every field read here already existed.

## v0.9.19 — The wire ranks by importance

- `buildWeeklyHub` used to keep the first nine tiles in insertion order, so on a busy week the items pushed last (a wavering commit, the top target, a flip) were the ones that fell off regardless of how much they mattered. It now stable-sorts by `importance` before taking nine; ties keep their original order, and the CSS `order` grouping by tile type in `polish.css` is unchanged.
- Only some tiles actually carried an `importance` (the coach-fallout and familiar-face items). The inline FINAL / RANKINGS / MEDICAL / COMMITMENT / NEXT UP / LOCKER ROOM / DECOMMIT / FLIP / WAVERING / TOP TARGET tiles now carry one on the same 0–100 scale `universe.events` uses (a loss outranks a win, a 5★ commitment outranks a 3★, transfer risk uses its own score), and OFFER PULLED / PROMISE BROKEN pass the underlying event's importance through; COACHING SEARCH gets a fixed 62. A missing value falls back to 40 rather than producing a `NaN` comparison.
- One new test in `tests/weeklyplan.js` walks a full regular season checking every tile is numerically ranked and the wire stays sorted, then plants a deliberately trivial promise event (which `buildWeeklyHub` inserts first) and confirms it no longer leads the wire.
- No save-format change; `importance` is an additive field on hub tiles, which are rebuilt every week anyway.

## v0.9.18 — Reconciling the Coach's Desk, Player Agency and Scouting Intelligence

- Rebases three GPT/codex feature branches (v0.9.14–v0.9.16, previously only in their own previews, never merged) onto the commercial polish pass (v0.9.17). See the three entries below for what each brings; this release is the reconciliation.
- Four real merge conflicts in `app.js` (the recruit profile, the player profile, and the recruiting board row/handler) were resolved by hand: the polish pass's `profile-sections` layout and styling classes were kept, with the scouting-intelligence panels, history and behavioral additions (`ensureScoutingIntel`, `scoutingPanelHTML`, `scoutingHistoryHTML`, `firstRecruitEvaluation`) woven in at the same points the original branch put them.
- One deliberate design call in that merge: the player profile's raw Speed/Power/Technique/IQ grades (present since v0.8, absent from the v0.9.16 branch) were **not** restored. Scouting Intelligence's whole premise is that those numbers are uncertain and staff-estimated; showing the exact figure next to a fuzzy confidence range next to it would have undermined the feature it was reconciled with.
- Version bumped from 0.9.17 straight to 0.9.18 (the codex branches' own 0.9.14–0.9.16 numbers were retired on rebase, since none of them had reached production).
- No new simulation logic beyond what each of the three branches already validated; the added surface here is entirely the merge itself, verified with the full suite plus a direct visual pass of the merged recruit profile, player profile and dashboard decision cards.

## v0.9.17 — Commercial polish pass (presentation only)

- Dashboard: one program masthead (identity, record, rank, week, grades, sim actions); command center splits into weekly plan and "the wire"; hub tiles ordered by urgency; tiles already promoted into the broadcast strip collapse to one-line links; Game Center button on the last result; Top 15 shows team marks and highlights the controlled program.
- Design system: `polish.css` adds type/spacing/surface tokens, flat card variants, button and status-chip families, table density/hover/selected rules, portrait frames, grouped tab separators and a compact 390px header.
- Profiles: player body grouped into Season / Development / Health / Career; recruit profile framed as a dossier with Close pinned to the corner.
- Recruiting board: commit/wavering chips, gold stars, weighted rank and interest, targeted-row edge, columns fit a 1280px viewport.
- Game Center: scoreboard with marks, records, ranks and winner emphasis; segmented section control.
- Fixed in review: the Signing Class card's "of 30 slots" was a leftover from before v0.9.11 introduced dynamic scholarship capacity; it now reads the real per-program number, and the memoized re-render that was silently dropping the correct value now keys on capacity too.
- No simulation, storage, schema or save-format changes beyond the fix above. Audit and continuation notes in `docs/`.

## v0.9.16 — Scouting Intelligence

- Recruit and active-player profiles now show five position-specific scouting domains as ranges with confidence labels. The domains derive from attributes already in the simulation; hidden true ratings remain hidden.
- Confidence responds to staff evaluation, recruiting exposure and visits, camps, appearances, starts, snaps, class, coach familiarity and transfer experience. Public player styles and existing development profiles shape uncertainty without revealing private development labels.
- Staff belief is preserved at meaningful checkpoints: first recruiting evaluation, signing day, first fall camp, the end of a freshman season and later major revisions. Snapshots retain the ranges the staff saw at the time instead of rewriting history.
- Scouting state uses additive player/recruit fields and the existing save/export paths. Old saves initialize lazily and idempotently with no IndexedDB schema change.

## v0.9.15 — Player Agency / Locker Room

- Players can now initiate five focused Coach's Desk conversations: playing-time complaints, transfer concerns, role requests, redshirt discussions and position-change requests. Every trigger comes from existing morale, promises, relationships, usage, depth, transfer risk, redshirt eligibility or role/scheme fit.
- Responses feed bounded changes back into the existing morale, staff-trust, promise, redshirt, rotation and position systems. Position requests use the established familiarity path and player-requested promise handling; no ratings or hidden personality values are exposed.
- Player requests share `universe.weeklyDecisions`, the existing cards and the event ledger. A per-player cooldown, alternate-week cadence and rolling cap of three interactions per four weeks keep the locker room from becoming a constant interruption.
- Old decisions normalize additively as staff-originated. Browser/portable persistence remains on the existing schema, and Sim Regular Season can continue by delegating conversations to staff.

## v0.9.14 — The Coach's Desk

- The Weekly Command Center can now open up to three state-backed coaching decisions in a controlled-team week: a compromised starter's workload, a player nearing the four-game redshirt threshold, a meaningful playing-time concern, or a choice between two recruiting priorities.
- Decisions reuse the systems already underneath the game. Injury choices change weekly availability and workload risk, redshirt choices use the existing protection flag and promises, playing-time answers adjust the real rotation/morale/trust/promise state, and recruiting priorities schedule an existing visit.
- Resolutions persist in `universe.weeklyDecisions` and write a `WEEKLY_DECISION_RESOLVED` entry to the existing event ledger. A short cooldown prevents the same player or recruiting pair from becoming a constant interruption.
- The existing Weekly Plan remains intact below the decision cards. Single-week controls wait for an answer; Sim Regular Season explicitly delegates choices to the staff.

## v0.9.13 — The weekly plan

- The Dashboard now suggests what is worth doing right now. It leads with the single step that moves the calendar, then real blockers (an open coaching search, being over the scholarship limit), then available recruiting and locker-room work.
- The offseason sequence — spring development, fall camp, finalize — is shown as an explicit checklist. Steps you have cleared are marked done and sink to the bottom, so the progression is visible instead of something you discover by getting stuck.
- Every suggestion routes to the tab where the work happens, and the list is capped so it stays short enough to act on.

## v0.9.12 — Box scores stop rewriting themselves

- Permanent box scores now live in their own append-only chunks instead of the core save row. An ordinary save appends only the games just played; a twelve-season dynasty no longer rewrites ~75 MB of history it never touched. Measured at three seasons: a save writes 29 MB instead of 53 MB, and the gap widens every year.
- Game history is hydrated on demand, the same way archived careers already were. Opening the Game Center, the newsletter or school history loads it; exporting a dynasty hydrates it first, so portable JSON remains a complete save with every game ID intact. Nothing is ever pruned.
- Browser storage moves to schema 3. An existing save keeps working and splits its history out on the next save, exactly as the v0.9.0 career-archive upgrade did.
- The recruiting board sorts by any column header. Click to sort, click again to reverse; columns where the interesting end is the top (stars, scout grade, interest, trend) open descending. Sorting orders the entire pool before the visible slice is taken, so it surfaces the real leaders rather than reordering the first 220 rows.

## v0.9.11 — Scholarship scarcity and pulled offers

- Recruiting classes are bounded by the room the roster actually leaves instead of a flat cap of 30. Capacity derives from the 85-man limit against projected returning players, held inside a realistic signing-class band, so a heavy graduating year gives you room and a thin one squeezes you.
- Attrition is now a recruiting resource: transfers out, early declarations and graduations are what buy your next class.
- Some programs over-sign on purpose, betting on attrition they cannot name yet. Appetite is a stable trait — impatient, high-profile programs push the limit — and signing day settles the bet by pulling the weakest commitments. Roughly a third of the league has to pull an offer in a given year.
- You can pull an offer yourself. It is never free: the recruit reopens his recruitment, will not consider your program again, and the pipeline he came from takes a hit. The Weekly Hub reports it.
- The Recruiting tab shows scholarships committed against capacity, spots remaining, and a warning when you are over the limit.

## v0.9.10 — Scheme installation and position-change agency

- Coordinators now run a system of their own. Hiring an OC or DC who prefers a different scheme replaces yours and starts an installation, so the coaching market is a strategic choice rather than a pick-the-highest-rating exercise. Candidate cards say up front what a coach runs and warn when hiring him will change your system.
- Installing a scheme costs fit, never ratings. Year one bites hardest; spring and fall camp install it, and the drag fades over roughly three seasons. Players who suited the old system pay the steepest transitional price and settle below where they were — they are square pegs now, not worse players.
- A roster that no longer fits its system is likelier to leave: scheme mismatch feeds transfer risk, and only for the side of the ball that actually changed.
- The Staff tab shows what is being installed, from what, and how far along it is.
- Position changes are now a conversation. Players weigh body fit, playing time, staff trust, versatility and any standing Position Lock promise, landing on Eager / Open to it / Reluctant / Refuses. A refusal blocks the move; forcing a reluctant player through it costs morale and staff trust. The preview tells you which you are dealing with before you commit.
- Old saves keep the system they already run — migration never invents an installation, and inherited coordinators are recorded as running what their program runs.

## v0.9.9 — Game recaps and the weekly newsletter

- Every archived game now writes its own recap paragraph: who won and by how much, how they won it (yardage, turnover margin, ground vs. air, sacks, shutouts), the star lines, and colour like a player facing his former school or a multi-week injury.
- Recaps are derived from the stored box score on demand and never saved, so they appear immediately for every game already in an existing dynasty and add nothing to save size.
- Wording is drawn from a stream seeded by the game ID: a saved game always reads the same way, and generating recaps never touches the simulation RNG, so reading history can never change what happens next.
- Recaps state only what the box score supports. With no clock or quarters in the model, the prose never invents timing, attendance or late-game drama — a test enforces this.
- New Newsletter tab: pick a week and a coverage level (your program, your conference, or national). It leads with the most newsworthy game in scope — ranked matchups, upsets, one-score finishes, title games — then lists the rest, with a line tracking your own record.
- The Game Center Summary now opens with the same recap.

## v0.9.8 — Recruit Portrait Integration

- Extended the frozen deterministic Portrait V1 renderer to recruits without changing face identity generation.
- Added recruit portrait thumbnails to the Recruiting board, portrait-led signing cards, commitment/flip spotlight art and a full Recruit Profile portrait.
- Uncommitted prospects use a neutral scouting uniform; committed prospects switch presentation to the committed school's colors while keeping the same face.
- Reused the recruit portrait seed already preserved into the signed player object, so recruit → roster continuity remains deterministic.
- Added lazy near-viewport painting for recruiting-board portraits to avoid eagerly rendering the entire 220-row board on mobile.
- Added desktop and iPhone-layout browser checks for recruit list, signing-card and profile portrait painting. No IndexedDB schema change.

## v0.9.7 — Visual Identity V1

- Added a presentation-only visual identity layer on top of the validated v0.9.6 game: darker broadcast-style shell, stronger information hierarchy, elevated cards/tables, refined tabs/buttons and more polished profile dialogs.
- Added deterministic controlled-school branding and monograms without adding brand fields to universe/save data.
- Added sports-network presentation for the Dashboard and Game Lab plus a larger portrait-led Player Profile while preserving existing game mechanics and data sources.
- Added a Recruiting Signing Class board, collectible-style commitment cards, commitment/flip spotlight and Recruit Profile hero treatment, all progressively enhanced from already-rendered recruiting data.
- Fixed narrow-screen regressions discovered during release validation, including Game Center header width, Signing Class decoration containment, recruit hero layout and mobile recruiting control overflow.
- No simulation rules, recruiting/coaching mechanics, player portrait identity logic, save migrations or IndexedDB schema changed in this release.

## v0.9.6 — Coaching Market

- Firing, retiring or losing a coach on the controlled team no longer auto-fills the slot: it opens a search. A weaker interim coach holds the role (staff ratings docked ~18%, half salary) until the user acts, so leaving a search unfilled has a real, visible cost. AI-controlled teams are unaffected and keep resolving vacancies instantly, exactly as before.
- Each opening gets a candidate market: two freshly generated candidates, up to two poachable coordinators/HCs from other programs (ambition-gated, fit-scored), and — for Head Coach openings only — the team's own OC/DC as internal-promotion candidates.
- A candidate must be interviewed before an offer can be made. Offers set salary, contract years and play-calling authority (full vs. shared); acceptance chance depends on fit, how the offer compares to their ask, and whether they were interviewed. A new per-team athletic department budget (derived from resources/prestige, matching the existing salary formula) caps what can be offered.
- Hiring an external coach closes their old stint at their old program (which then auto-fills its own vacancy, same as any AI departure) and opens a new one at the new program under the same coach identity — no duplicate coach objects. Promoting internally opens a follow-on search for the slot they vacated rather than leaving it silently unfilled.
- Declined offers mark the candidate and leave the opening searchable; accepted offers are final and clear the interim tag. Openings and the candidate market are core, portable universe state — old saves migrate additively, no IndexedDB schema change.

## v0.9.5 — Coaches take relationships with them (preview batch)

- Recruits now keep a stable primary-recruiter coach ID plus coach-specific relationship values separate from school interest.
- When a coach changes schools, the same relationship follows the coach: the old school loses that relationship boost and the new school gains recruiting/transfer pressure. Commitments are never auto-flipped by coach movement.
- Current players with strong ties to a departing recruiter receive a bounded transfer-risk bump; the coach's new school receives extra destination weight. Firing/retirement can create fallout without a destination.
- The offseason carousel now runs before portal decisions and can produce a capped number of real coordinator-to-coordinator moves, allowing players to react in the same offseason without building the full hiring market.
- Weekly/Preseason Hub surfaces recruiting fallout. Old saves infer existing recorded recruiter relationships additively from recruiting memory; no IndexedDB schema change.

## v0.9.4 — Persistent coaching careers (preview batch)

- Coaches now keep one durable identity across jobs, role changes and retirement, with persistent career stints and season-by-season team records.
- The existing offseason carousel records each staff season before turnover, preserves fired/departed/retired coaches, and can make a bounded internal coordinator-to-HC promotion without introducing the full hiring market.
- Staff names open a Coach Profile with descriptive specialties/traits, tracked record, titles, recent seasons and a career timeline. Former coaches remain visible from the selected program. Hidden personality numbers are not exposed.
- Coach movement/retirement events use stable coach IDs; existing player/recruit coach references continue to resolve. Old saves receive additive legacy career stints without fabricated historical wins or titles.
- Full interviews, competing offers, salary negotiation, staff budgets and relationship portability remain intentionally deferred to later v0.9 slices.

## v0.9.3 — Portrait V1 and release hardening

- Frozen deterministic Portrait V1 is integrated into roster and player profiles; identity survives recruiting-to-signing, saves, transfers and player archive.
- School jersey colors are deterministic and portrait rendering is cached.
- `VERSION.txt` is the single release-version source checked against the app/package at build/test time.
- GitHub Pages publishing now lives entirely in the Football repo, with production at `markjrogers92.github.io/Football/`.

## v0.9.2 — Permanent Game Center (preview batch)

- Stable game IDs and historical school/rank/record snapshots for every new game.
- Permanent team/player box scores, injuries, game leaders and detailed drive
  outcomes. Summary / Box Score / Drives / Play-by-Play sections; no invented
  quarters or clocks. Existing unlogged score adjustments are disclosed.
- Schedule, results, Weekly Hub, Game Lab and season-filtered school History
  reopen saved results. Game/championship events and former-player links use IDs.
- Core archive format 1 survives rollover, IndexedDB and JSON import/export;
  unknown future formats are rejected. About 6.6 MB per full 745-game season.
  Full play logs remain temporary; permanent boxes/drives are never pruned.
- Validation: 52 engine checks, 16 Node groups, 59 desktop/mobile-layout browser
  checks and six browser persistence scenarios. Actual iPhone Safari untested.

## v0.9.1 — Transfer destinations and memory (preview batch)

- Transfer destinations now weigh recruiting finalists/known offers, playing
  opportunity, scheme, geography, prestige, pipelines and retained coach ties.
  A weighted choice preserves variation; full rosters and the current school
  are excluded. No destination causes the player to remain in a saved portal queue.
- Moves preserve the same player, eligibility/redshirt record, injury history,
  hidden development profile, promises and career history. Season totals reset
  after archival, fixing transfer statistics being counted again the next year.
- Persistent transfer records and events retain origin/destination IDs and names,
  year, reason and coach references. Profiles show transfer history; the Weekly
  Hub flags upcoming matchups involving former players without claiming a start.
- Uncompleted obligations are explicitly released on roster cuts/portal departures.
  Existing broken promise history remains intact.
- Checks: 52 engine checks, 14 storage/promise/transfer test groups, 45 browser
  checks and five browser persistence scenarios. Three-season audit: 55/45/59
  transfers, zero unplaced players, bounded rosters; final recruiting flips 4.3%.
  Actual iPhone Safari testing remains outstanding.

## v0.9.0 — Promises Become Debts (preview batch)

- Recruiting offers now retain school and recruiter identity; signed players carry
  first-season obligations. A rival signing never inherits another school's offer.
- Early Role uses actual appearances (eight, reduced by recorded injury weeks);
  No Redshirt respects major injury exceptions; Position Lock remembers forced
  changes; Development Plan requires actual Technique training in both camps.
  NIL Priority is recorded passively.
- One-time offseason audits change morale, staff trust and transfer risk, append
  structured events, and retain results in active/archived profiles and exports.
  Significant breaches appear in the Weekly Hub. Transfer penalties follow the
  original school for one subsequent season, not the player's destination.
- Existing coach IDs remain stable; missing IDs are assigned once and departing
  coaches are archived. Legacy promise labels are retained without invented terms
  or retroactive penalties. IndexedDB remains schema 2.
- Checks: 52 engine checks, 12 persistence/promise test groups, 45 browser checks,
  five browser persistence scenarios. Recruiting audit: 15–30 signees per school,
  mean 23.3, flips 4.8%. Actual iPhone Safari remains untested.

## v0.8.1 — archive persistence continuation (unreleased)

- Browser saves separate archived careers from the main dynasty record, loading
  history only when required. Existing careers are written once; later saves
  append new departures. Every career and portable JSON export is retained.
- Save and archive writes commit atomically; stale loaded tabs cannot overwrite
  newer saves. Blocked upgrades, failed writes and missing archive chunks are
  reported instead of silently losing data. Invalid imports preserve the open game.
- IndexedDB schema advances to 2; game version remains 0.8.1. See `STORAGE.md`
  for migration and rollback details. No production deployment is included.
- Recruiting audits now use final per-team signee counts recorded before pool
  rollover. The previous origin-string count included veteran roster players.
- The harness now tests actual `packUniverse()` sparse serialization. Added
  storage failure tests, engine persistence integration, and a real-browser
  save/load/history/export/import test. Storage tests are part of `npm test`.
- The generated standalone includes `storage.js`; new universes carry the
  current app version instead of the stale 0.8 value.

## v0.8.1 — review pass

Behaviour-preserving where possible; every change below is either a defect fix,
a measured performance win, or a bounded simulation correction. v0.7 and v0.8
saves continue to load through `normalizeUniverse()`.

### Fixed

- **Rushing yardage inflation.** Role shares were not merged, so a back who was
  both `RB1` and `3DRB` — true on 112 of 120 teams — was credited each role's
  yards separately. League rushing leaders were ~5,500 yards; they are now
  ~1,600. Shares are now merged and capped so no player can exceed a plausible
  single-player workload.
- **Scouting-confidence precedence.** `p.stats?.games || 0 > 6` parses as
  `games || (0 > 6)`, so the experienced-player bonus applied to anyone who had
  ever taken a snap.
- **Run-first quarterback carries.** `scheme.qb.includes('Run-First')` compared
  against whole style names (`'Run-First Weapon'`) and was never true.
- **Schedule desync after a JSON save round-trip.** The league schedule and each
  team's schedule shared objects in memory but became independent copies through
  JSON. Results recorded on one were invisible to the other. They are relinked
  on load.
- **Specialists recorded nothing.** Kickers and punters accrued wear and
  injuries but never a statistic. Field goals, attempts, punts and punt yards
  are now tracked.
- **Duplicated offensive-line snaps** when an injury pushed one lineman into two
  spots.
- **Contradictory ranking display.** The dashboard read "Unranked" while the
  command centre beside it reported the team's exact ranking.
- **Upside range could sit below the current range**, which reads as a defect
  rather than as uncertainty.
- **Stale version strings.** Export wrote `version: '0.7'`; the header and the
  ready message disagreed with the title.

### Simulation

- **Rotation.** Backups now take real snaps: second-string running backs,
  receivers, defensive line and secondary, plus the backup quarterback in
  blowouts. Players recording an appearance rose from 23% of all rosters to
  ~40%, so depth and four-year careers can produce a statistical record.
- **Development produces visible careers.** The hidden growth curves added in
  v0.8 were statistically invisible: growth was ~0.8 raw points per phase
  against noise of standard deviation ~1.4, then rounded to an integer, so the
  signal was destroyed. Over a full career, late bloomers averaged +4.1 and
  early bloomers +4.9 — a difference of less than one rating point. The
  fractional remainder now carries between phases instead of being rounded
  away, the base magnitude is scaled to the headroom players actually have, and
  prospects with high development grades carry more of it.

  | Four-year arc (n=3,124) | v0.8 | v0.8.1 |
  | --- | --- | --- |
  | Median growth | +4 | +9 |
  | 95th percentile | +10 | +18 |
  | Breakouts (+15 or more) | 0% | 15% |
  | Busts (+2 or less) | 32% | 11% |
  | Share of upside realised | 35% | 57% |
  | Spread across hidden profiles | 2.2–4.9 | 4.4–10.3 |

  As a side effect the title race gains texture: a twelve-season run produced
  twelve different champions before, and eight after, with the strongest
  programs repeating.

- **Recruit star ratings mean something.** The generic `stars()` thresholds
  were applied to a recruit pool centred at 58, so the median recruit sat
  exactly on the one-star/two-star boundary: 49% of every class was one star and
  the entire country produced seven five-stars. There was nothing to fight over.
  Recruit bands are now calibrated against the generator's own distribution.

  | Recruit pool (n=2,800) | v0.8 | v0.8.1 |
  | --- | --- | --- |
  | 5-star | 7 | 27 |
  | 4-star | 58 | 320 |
  | 3-star | 390 | 1,342 |
  | 2-star | 975 | 895 |
  | 1-star | 1,370 | 216 |

  Blue-chip signings now stratify the way the design intends: the top twenty
  programs by prestige sign 4.3 four- and five-stars per class against 0.1 for
  the bottom twenty, where before it was 0.6 against 0.0.

- **Prestige no longer deflates.** Expected wins were anchored at prestige 50
  while the league averages 66, so a typical program lost prestige every year
  and the universe drifted down ~0.4 prestige per season indefinitely. The
  baseline is now the league's own centre; mean prestige is flat across a
  twelve-season run and the spread between elite and weak programs survives.

### Performance

Measured in Chromium at iPhone viewport, first season, median of three runs:

| Action | v0.8 | v0.8.1 |
| --- | --- | --- |
| Sim one week | 734 ms | 306 ms |
| Sim rest of season | 6,384 ms | 2,066 ms |
| Twelve-season save | 162 MB | 74 MB |
| Save growth per season | 11.7 MB | 4.3 MB |

- `ranked()` and `confStand()` called `rankingScore()` — which profiles an
  entire roster — from inside a sort comparator, evaluating it about thirteen
  times per team per sort. Score once, then sort.
- `gameSim` recomputed both team profiles inside `recordGame`.
- `render()` rebuilt the innerHTML of all thirteen tabs on every call; it now
  renders the visible tab plus the shared chrome.
- Recruiting shuffled all 120 teams with `sort(() => Math.random() - .5)` for
  every recruit every week, and re-derived positional need each time.
- `makeRoleDepth()` re-rated every player on every comparison, across
  twenty-four roles per team.
- `recruitDistance()` recomputed a great-circle distance between fixed
  coordinates for every team a recruit considered, every week, twice.
- Archive rows were full player clones. They now keep only the fields the
  archive and records screens read, and stat blocks serialize sparsely.

### Interface

- The roster table stacks into per-player cards below 700px. Six of eleven
  columns were previously off-screen behind a horizontal scroll on a phone.
- The tab strip fades at its right edge so the off-screen tabs are discoverable.

### Infrastructure

- `index.html` is generated from `app.js`, `styles.css` and `body.html` by
  `tools/build.js`, reproducing the shipped v0.8 file byte for byte.
- `tools/harness.js` runs the engine headless in Node behind a DOM shim.
- `tests/smoke.js` — 46 engine checks. `tests/browser.js` — 43 Chromium checks
  across desktop and iPhone viewports. Both pass.

### Follow-through on the review's own work list

Everything below is additive to v0.8.1; `APP_VERSION` is unchanged and no
existing save needs anything beyond the migration path `normalizeUniverse()`
already provides.

- **Mobile cards extended to Recruiting and Development.** Same treatment
  the roster table got in the review pass: `stacked-table` + `data-label`
  per cell. The Stats tab needed nothing — its leaderboards were already
  stacked `div` rows, not a `<table>`.
- **The Weekly Command Center is clickable.** Every hub item that names a
  screen (a result, a ranking move, an injury, a commitment, the next
  opponent, a transfer-risk flag, a hot target) now jumps to that tab and,
  where relevant, opens the player or recruit dialog, through a new
  `goToTab()` helper. Older saves' stored hub items simply have no
  destination and render as plain cards.
- **Decommits and flips.** The single largest gap the review named:
  `r.committed` was permanent. Committed recruits are now re-pressured every
  week against the field; a sustained pitch advantage from a challenger
  gives a small, tuned weekly chance of a flip. Measured at 4–5% of
  in-season commits per cycle (`npm run audit`) — a story beat, not churn.
  The user's attention (target/relationship/visits/promise) both defends a
  commit and wins a flip; the AI never flips a recruit to the user
  unprompted. New `universe.decommitLog` (capped at 80) and
  `universe.recruitCycle` back the hub alerts and the audit line.
- **`T()` and `findPlayer()` are now Map-indexed** instead of scanning the
  team list / every roster / the archive on every call, as the review's
  performance section recommended. Self-validating rather than
  instrumented at every mutation site: a hit is checked against the
  universe's current shape, and a miss triggers exactly one rebuild.
  Measured: `findPlayer` on a live player, 2000 lookups, 218ms → 5ms; on an
  archived player, 500 lookups, 121ms → 2ms; `T()`, 20000 lookups,
  19ms → 1ms.

Not attempted: moving `playerArchive` into its own IndexedDB store. It is
the highest-value remaining item from the review's save section but the
riskiest, since it touches save/export/import directly — see
`DYNASTY_LAB_GPT_HANDOFF.md` for what it needs.
