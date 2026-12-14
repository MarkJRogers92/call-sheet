'use strict';
const assert = require('assert/strict');
const {execFileSync} = require('child_process');
const net = require('net');
const {chromium} = require('playwright-core');

function availablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const {port} = server.address();
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForEndpoint(url, wanted, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    let available = false;
    try {
      const response = await fetch(url);
      available = response.ok;
    } catch {}
    if (available === wanted) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for packaged app endpoint to ${wanted ? 'open' : 'close'}: ${url}`);
}

async function launchMacBundle(bundle, profile, applicationArgs = []) {
  const port = await availablePort();
  const endpoint = `http://127.0.0.1:${port}`;
  execFileSync('open', [
    '-n', bundle, '--args', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`,
    ...applicationArgs,
  ]);
  // LaunchServices may still be verifying a freshly extracted universal app.
  // The debugging endpoint opens before Electron has created its window.
  await waitForEndpoint(`${endpoint}/json/version`, true, 60000);
  const listenerPid = Number(execFileSync('lsof', [
    '-n', '-P', `-iTCP:${port}`, '-sTCP:LISTEN', '-t',
  ], {encoding: 'utf8'}).trim().split('\n')[0]);
  assert.ok(Number.isInteger(listenerPid) && listenerPid > 1,
    'the desktop app process must own its debugging endpoint');
  const command = execFileSync('ps', ['-ww', '-p', String(listenerPid), '-o', 'command='], {encoding:'utf8'});
  assert.ok(command.includes(`--user-data-dir=${profile}`) && command.includes(`--remote-debugging-port=${port}`),
    'only close the app launched with this disposable profile');
  let browser;
  async function close() {
    await browser?.close().catch(() => {});
    try { process.kill(listenerPid, 'SIGTERM'); } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
    await waitForEndpoint(`${endpoint}/json/version`, false);
  }
  try {
    browser = await chromium.connectOverCDP(endpoint);
    const [context] = browser.contexts();
    assert.ok(context, 'packaged app must expose its renderer context');
    const page = context.pages()[0] || await context.waitForEvent('page', {timeout:15000});
    await page.waitForURL(url => url.protocol === 'file:', {timeout:15000, waitUntil:'commit'});
    return {page, close};
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = {launchMacBundle};
