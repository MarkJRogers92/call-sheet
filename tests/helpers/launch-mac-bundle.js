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
  await waitForEndpoint(`${endpoint}/json/version`, true);
  const browser = await chromium.connectOverCDP(endpoint);
  const page = browser.contexts().flatMap(context => context.pages())[0];
  assert.ok(page, 'packaged app must expose its renderer page');
  const listenerPid = Number(execFileSync('lsof', [
    '-n', '-P', `-iTCP:${port}`, '-sTCP:LISTEN', '-t',
  ], {encoding: 'utf8'}).trim().split('\n')[0]);
  assert.ok(Number.isInteger(listenerPid) && listenerPid > 1,
    'the desktop app process must own its debugging endpoint');
  return {
    page,
    close: async () => {
      await browser.close().catch(() => {});
      try { process.kill(listenerPid, 'SIGTERM'); } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
      await waitForEndpoint(`${endpoint}/json/version`, false);
    },
  };
}

module.exports = {launchMacBundle};
