'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('scoutingPanelHTML renders fog-honest 0-100 uncertainty range tracks without revealing true ratings', () => {
  const src = fs.readFileSync(path.join(ROOT, 'app/02-players-scouting.js'), 'utf8');
  const fnLine = src.split('\n').find(l => l.startsWith('function scoutingPanelHTML(')) || '';
  assert.match(fnLine, /class="scouting-domain sd-\$\{cls\}"/);
  assert.match(fnLine, /class="sd-track"/);
  assert.match(fnLine, /left:\$\{x\.low\}%;width:\$\{Math\.max\(4,x\.high-x\.low\)\}%/);
  assert.doesNotMatch(fnLine, /scoutingTruth/);
});

test('recruiting-battles.js renders NCAA stage stepper, Top 5 team-color bars, and interest sparkline', () => {
  const src = fs.readFileSync(path.join(ROOT, 'recruiting-battles.js'), 'utf8');
  assert.match(src, /function stageStepperHTML\(r\)/);
  assert.match(src, /rc-stage-track/);
  assert.match(src, /function sparklineHTML\(hist\)/);
  assert.match(src, /rc-sparkline/);
  assert.match(src, /rc-race-bars/);
});

test('recruit-presentation.css and recruit-presentation.js expand Scouting Center modal to 2-column dashboard', () => {
  const css = fs.readFileSync(path.join(ROOT, 'recruit-presentation.css'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'recruit-presentation.js'), 'utf8');
  assert.match(css, /#recruitDialog\.sports-recruit-dialog\{width:min\(1240px/);
  assert.match(css, /\.rc-modal-grid\{display:grid/);
  assert.match(js, /function organizeRecruitModal\(/);
  assert.match(js, /rc-modal-toolbar/);
});

test('recruiting-workspace.js and css support Popup Board mode and Scout popup trigger', () => {
  const js = fs.readFileSync(path.join(ROOT, 'recruiting-workspace.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'recruiting-workspace.css'), 'utf8');
  assert.match(js, /data-rw-popup-toggle/);
  assert.match(js, /data-rw-open-popup/);
  assert.match(js, /is-popup-mode/);
  assert.match(css, /\.recruit-workspace\.is-popup-mode/);
  assert.match(css, /\.rw-interest-bar/);
});
