'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

test('SliceFX v0.42.0 audio upgrades are safe without AudioContext and under skipping/muted', () => {
  const src = fs.readFileSync(path.join(ROOT, 'forks/call-sheet/slice/fx.js'), 'utf8');
  const ctx = {
    globalThis: {},
    performance: { now: () => 0 },
    requestAnimationFrame: () => {},
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: () => {}
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx);
  const FX = ctx.SliceFX;
  assert.ok(FX && FX.sfx);
  for (const fn of ['brass', 'cardDeal', 'bigHit', 'fanfare', 'clash', 'crowd', 'whistle', 'cardSelect']) {
    assert.equal(typeof FX.sfx[fn], 'function', `missing sfx.${fn}`);
    FX.sfx[fn]();
  }
  FX.skipping = true;
  FX.sfx.bigHit();
  FX.sfx.cardDeal(2);
  FX.sfx.on = false;
  FX.sfx.fanfare();
});

test('slice/index.html and slice/slice.js consolidate #matchHubBtn and Quick Call Sheet density', () => {
  const html = fs.readFileSync(path.join(ROOT, 'forks/call-sheet/slice/index.html'), 'utf8');
  const slice = fs.readFileSync(path.join(ROOT, 'forks/call-sheet/slice/slice.js'), 'utf8');
  assert.match(html, /id="matchHubBtn"/);
  assert.doesNotMatch(html, /id="visitorsBtn"[^>]*aria-haspopup/);
  assert.doesNotMatch(html, /id="comboBookBtn"/);
  assert.doesNotMatch(html, /id="goalsBtn"/);
  assert.match(html, /\.quick-read-strip/);
  assert.match(html, /\.quick-brief-fold/);
  assert.match(html, /\.quick-pips/);
  assert.match(html, /\.stage-impact/);
  assert.match(slice, /function openMatchHub\(/);
  assert.match(slice, /quick-read-strip/);
  assert.match(slice, /quick-brief-fold/);
  assert.match(slice, /quick-pips/);
  assert.match(slice, /impactPulse/);
});

test('setupProgramEmblemHTML renders 128px Meshy helmet + 32px native logo crest, no 74px stretch', () => {
  const setupJs = fs.readFileSync(path.join(ROOT, 'new-dynasty-setup.js'), 'utf8');
  const setupCss = fs.readFileSync(path.join(ROOT, 'new-dynasty-setup.css'), 'utf8');
  assert.match(setupJs, /function setupProgramEmblemHTML\(school\)/);
  assert.match(setupJs, /teamLogoHTML\(id,32,'setup-program-logo'\)/);
  assert.doesNotMatch(setupJs, /teamLogoHTML\([^,]+,(74|76|84),'setup-program-logo'\)/);
  assert.match(setupCss, /\.setup-program-medallion/);
  assert.doesNotMatch(setupCss, /Georgia/);
});

test('client-shell.js and brand-identity.css unify Call Sheet Front Office with an accessible Call Sheet logo', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'client-shell.js'), 'utf8');
  const brand = fs.readFileSync(path.join(ROOT, 'brand-identity.css'), 'utf8');
  assert.match(shell, /src="assets\/call-sheet-icon-192\.png" alt="Call Sheet"/);
  assert.doesNotMatch(shell, /alt="Dynasty Lab"/);
  assert.match(shell, /Call Sheet · Front Office/);
  assert.doesNotMatch(brand, /content:"CS"/, 'one logo, not a drawn monogram behind it');
});

test('card-gameday.js adds Quick Saturday Huddle (.cpn-quick-week) with canonical delegation', () => {
  const gd = fs.readFileSync(path.join(ROOT, 'card-gameday.js'), 'utf8');
  assert.match(gd, /function quickWeekSummary\(/);
  assert.match(gd, /function quickSaturdayBarHTML\(/);
  assert.match(gd, /data-quick-delegate-decisions/);
  assert.match(gd, /data-quick-delegate-prep/);
  assert.match(gd, /data-quick-advance/);
  assert.match(gd, /delegatedWeeklyOption/);
  assert.match(gd, /v0102DelegateWeeklyPrep/);
});
