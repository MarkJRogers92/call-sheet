'use strict';
// A long dynasty in the real desktop shell on a disposable profile. Not part of the normal matrix: the save is
// too large to commit. Needs a display (xvfb-run -a on Linux).
//
//   SEED=7 SEASONS=20 SAVE_OUT=/path/save.json node tools/facilities-soak.js   (makes the save)
//   LONG_SAVE=/path/save.json xvfb-run -a node tests/long-save-desktop.js      (this test)
//
// Imports the packed save, saves it to native storage (chunked archives, the 256 MB core limit), reports what was
// written to disk, quits, relaunches, continues, and checks the facility plan, Game Day and the Program page.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {_electron: electron} = require('playwright-core');
const {launchMacBundle} = require('./helpers/launch-mac-bundle');
const {startNewDynasty} = require('./helpers/start-new-dynasty');
const SAVE = process.env.LONG_SAVE;
if (!SAVE || !fs.existsSync(SAVE)) { console.log('SKIP long-save desktop test: set LONG_SAVE to a packed save (see the header).'); process.exit(0); }
const root = path.join(__dirname, '..'), electronPath = require('electron');
const dirBytes = dir => { let n = 0, files = 0; for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const p = path.join(dir, e.name); if (e.isDirectory()) { const r = dirBytes(p); n += r.bytes; files += r.files; } else { n += fs.statSync(p).size; files++; } } return {bytes: n, files}; };
const mb = n => +(n / 1048576).toFixed(1);
const TAB_GROUP = {program: 'program', gamelab: 'season'};
const goTab = (page, id) => page.evaluate(({id, group}) => { const g = document.querySelector(`.tab-groups button[data-group="${group}"]`); if (g && !g.classList.contains('active')) g.click(); document.querySelector(`.tabs button[data-tab="${id}"]`)?.click(); }, {id, group: TAB_GROUP[id]});

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dynasty-lab-long-desktop-')), profile = path.join(dir, 'profile');
  const errors = [], report = {file: path.basename(SAVE), saveMB: mb(fs.statSync(SAVE).size)};
  async function launch() {
    if (process.platform === 'darwin') {
      return launchMacBundle(path.resolve(electronPath, '../../..'), profile, [root]);
    }
    const running = await electron.launch({executablePath: electronPath, args: [`--user-data-dir=${profile}`, root], cwd: root});
    return {page: await running.firstWindow(), close: () => running.close()};
  }
  const watch = page => { page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('dialog', d => d.accept()); };
  const status = (page, pattern, timeout = 600000) => page.waitForFunction(source => new RegExp(source).test(document.querySelector('#saveStatus')?.textContent || ''), pattern, {timeout});
  let app;
  try {
    app = await launch();
    let page = app.page; watch(page);
    await page.waitForFunction(() => document.querySelector('#titleTeam')?.options.length > 0, {timeout: 60000});
    await startNewDynasty(page, {beginSeason: false, cardGame: true});
    let t0 = Date.now();
    if (process.platform === 'darwin') {
      // Playwright treats a CDP connection as remote and caps transferred
      // files at 50 MB. The native app runs on this same Mac, so tell
      // Chromium to open the fixture on disk through its actual file input.
      const cdp = await page.context().newCDPSession(page);
      try {
        const {root: document} = await cdp.send('DOM.getDocument');
        const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: document.nodeId, selector: '#importFile'});
        assert.ok(nodeId, 'import picker exists in native app');
        await cdp.send('DOM.setFileInputFiles', {nodeId, files: [path.resolve(SAVE)]});
      } finally {
        await cdp.detach();
      }
    } else {
      await page.locator('#importFile').setInputFiles(SAVE);
    }
    await status(page, '^Imported'); report.importSec = (Date.now() - t0) / 1000;
    t0 = Date.now();
    await page.locator('#saveBrowser').evaluate(b => b.click());
    await page.waitForFunction(() => /^(Saved|Could not|Save failed|This save)/.test(document.querySelector('#saveStatus')?.textContent || ''), null, {timeout: 600000});
    report.saveSec = (Date.now() - t0) / 1000;
    const saveText = await page.locator('#saveStatus').textContent();
    assert.match(saveText, /^Saved /, `native save succeeded: ${saveText}`);
    const saves = path.join(profile, 'Saves'), disk = dirBytes(saves);
    report.onDiskMB = mb(disk.bytes); report.files = disk.files;
    const wrapperPath = path.join(saves, 'Dynasty 1', 'dynasty.json');
    assert.ok(fs.existsSync(wrapperPath), 'the save is committed to the profile');
    report.coreMB = mb(fs.statSync(wrapperPath).size);
    assert.ok(fs.statSync(wrapperPath).size < 256 * 1024 * 1024, 'the core stays under the 256 MB limit');
    await app.close(); app = null;

    app = await launch(); page = app.page; watch(page);
    await page.waitForFunction(() => !document.querySelector('#titleContinue')?.disabled, {timeout: 120000});
    t0 = Date.now(); await page.click('#titleContinue'); await page.locator('#app').waitFor({state: 'visible', timeout: 600000}); report.loadSec = (Date.now() - t0) / 1000;
    // Exercise the actual production renderer. Its test-only API is off.
    const savedPlan = () => {
      const {core} = JSON.parse(fs.readFileSync(wrapperPath, 'utf8'));
      const plan = core.universe.teams.find(team => team.name === core.userTeam).facilityPlan;
      return {team: core.userTeam, savedYear: core.universe.year, levels: plan.levels, goodwill: plan.goodwill};
    };
    const world = {...savedPlan(), year: await page.locator('#weekLine').innerText()};
    assert.equal(await page.locator('#userTeam').inputValue(), world.team);
    assert.ok(world.year.includes(String(world.savedYear)));
    const expectedYear = process.env.LONG_SAVE_YEAR ? new RegExp(`\\b${Number(process.env.LONG_SAVE_YEAR)}\\b`) : /20(4[5-9])/;
    assert.match(world.year, expectedYear, `the restored dynasty is at the end of a long run (${world.year})`);
    assert.ok(world.levels && Object.values(world.levels).reduce((a, b) => a + b, 0) >= 10, `the facility plan survived the restart: ${JSON.stringify(world)}`);
    // Resolve actual desk decisions before starting a game.
    await page.evaluate(() => {
      for (let i = 0; i < 20; i++) {
        const buttons = [...document.querySelectorAll('#weeklyDecisions button[data-decision]:enabled')];
        if (!buttons.length) return;
        (buttons.find(b => b.textContent.includes('Staff pick')) || buttons[0]).click();
      }
      throw new Error('Weekly decisions did not clear');
    });
    await goTab(page, 'program'); await page.waitForSelector('#facilitiesBoosters .fb-track', {timeout: 60000});
    const tracks = await page.locator('#facilitiesBoosters .fb-track').evaluateAll(rows => Object.fromEntries(rows.map(row => [
      row.dataset.fbTrack, Number(row.querySelector('.fb-pips').ariaLabel.match(/^Level (\d+) of/)[1]),
    ])));
    assert.deepEqual(tracks, world.levels, 'the program page displays every saved facility level');
    await goTab(page, 'gamelab');
    const classic = page.locator('#v2InteractiveGameDay [data-v2-gameday-start]');
    if (await classic.isVisible()) {
      await classic.click();
      await page.waitForSelector('#v2InteractiveGameDay .v2-gameday-conditions', {timeout: 60000});
      report.game = 'classic';
    } else {
      if (!await page.locator('#cardGameDay').count()) {
        await page.click('#gamelab [data-coach-cards]', {timeout: 60000});
      }
      const frame = await (await page.waitForSelector('#cardGameDay iframe')).contentFrame();
      await frame.waitForSelector('#gotIt:visible, #skipWalkout:visible, #snapBtn:visible', {timeout: 60000});
      if (await frame.locator('#gotIt').isVisible()) await frame.click('#gotIt');
      await frame.waitForSelector('#skipWalkout:visible, #snapBtn:visible', {timeout: 60000});
      if (await frame.locator('#skipWalkout').isVisible()) await frame.click('#skipWalkout');
      await frame.waitForSelector('#snapBtn', {timeout: 60000});
      await frame.click('#battleSettings');
      await frame.click('#saveAndLeave');
      await page.waitForSelector('#cardGameDay', {state: 'detached'});
      await page.click('#clientRail [data-client-tab="deckroom"]');
      assert.equal(await page.locator('#cardProgram [data-coach-cards]').innerText(), 'Resume Battle');
      report.game = 'cards';
    }
    // Save again and prove a second commit also works on a large dynasty (the replace-and-backup path).
    t0 = Date.now(); await page.locator('#saveBrowser').evaluate(b => b.click());
    await page.waitForFunction(() => /^(Saved|Could not|Save failed|This save)/.test(document.querySelector('#saveStatus')?.textContent || ''), null, {timeout: 600000});
    report.resaveSec = (Date.now() - t0) / 1000; report.afterResaveMB = mb(dirBytes(path.join(profile, 'Saves')).bytes);
    assert.match(await page.locator('#saveStatus').textContent(), /^Saved /);
    if (report.game === 'cards') {
      const updated = JSON.parse(fs.readFileSync(wrapperPath, 'utf8'));
      assert.ok(updated.core.universe.callSheet.activeBattle, 'the live card game reached disk');
    }
    report.plan = world.levels; report.goodwill = world.goodwill;
    assert.deepEqual(errors, [], `renderer errors: ${errors.slice(0, 3).join(' | ')}`);
    console.log('PASS long-save desktop: ' + JSON.stringify(report));
  } finally {
    if (app) await app.close().catch(() => {});
    fs.rmSync(dir, {recursive: true, force: true, maxRetries: 10, retryDelay: 250});
  }
})().catch(err => { console.error(err); process.exit(1); });
