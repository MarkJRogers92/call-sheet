'use strict';

// Exercise the production worker under a nested Pages-style scope. The tiny
// origin lets us fail only the next battle download and observe both versions.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createServer} = require('node:http');
const {join} = require('node:path');
const {once} = require('node:events');
const {chromium} = require('playwright-core');
const {chromiumPath} = require('./helpers/chromium-path');
const template = readFileSync(join(__dirname, '../tools/sw-template.js'), 'utf8');
const scope = '/call-sheet/';
const oldVersion = '0.45.0', nextVersion = '1.0.0';

(async () => {
  let version = oldVersion, unavailable = false, slowDelayMs = 0;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://local');
    const path = url.pathname;
    if (path.endsWith('/sw.js')) {
      res.writeHead(200, {'Content-Type':'text/javascript', 'Cache-Control':'no-store'});
      // Use the prior public build's cache namespace for the first install.
      const code = version === oldVersion ? template.replaceAll('call-sheet-', 'dynasty-lab-') : template;
      res.end(code.replace('__VERSION__', version).replace('__ASSETS__', '["mark.txt"]'));
      return;
    }
    if (unavailable && path.endsWith('/battle/')) { res.writeHead(503); res.end(); return; }
    const send = () => {
      res.writeHead(200, {'Content-Type':'text/plain', 'Cache-Control':'public, max-age=3600, immutable'});
      res.end(url.searchParams.has('stalled') ? 'late network response' : path + version);
    };
    if (slowDelayMs > 0 && path.startsWith(scope) && !path.endsWith('.txt')) {
      setTimeout(() => { if (!res.writableEnded) send(); }, slowDelayMs);
      return;
    }
    send();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  let browser;
  try {
    browser = await chromium.launch({executablePath:chromiumPath(),args:['--no-sandbox']});
    const context = await browser.newContext();
    const base = `http://127.0.0.1:${server.address().port}`;
    // The control page sits outside the worker scope, so a waiting worker can activate.
    const control = await context.newPage();
    await control.goto(base+'/control');
    const install = (suffix, target = scope) => control.evaluate(async ({suffix, target}) => {
      const reg = await navigator.serviceWorker.register(target+'sw.js?'+suffix, {scope:target});
      const worker = reg.installing || reg.waiting || reg.active;
      const settled = () => ['activated','redundant','installed'].includes(worker.state);
      if (!settled()) await new Promise(resolve => worker.addEventListener('statechange', () => {
        if (settled()) resolve();
      }));
      return worker.state;
    }, {suffix, target});
    const activated = (suffix, target = scope) => control.evaluate(async ({suffix, target}) => {
      const reg = await navigator.serviceWorker.getRegistration(target);
      const worker = [reg.active, reg.waiting, reg.installing].find(w => w?.scriptURL.endsWith('/sw.js?'+suffix));
      if (!worker) throw Error('No worker found for '+suffix);
      if (worker.state === 'activated') return;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Timed out activating '+suffix)), 30000);
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated') { clearTimeout(timer); resolve(); }
          if (worker.state === 'redundant') { clearTimeout(timer); reject(Error('Failed to activate '+suffix)); }
        });
      });
    }, {suffix, target});
    const keys = () => control.evaluate(() => caches.keys());
    const read = (name, url) => control.evaluate(async ({name, url}) =>
      (await caches.match(url,{cacheName:name}))?.text(), {name,url});
    const old = 'dynasty-lab-'+oldVersion, current = 'call-sheet-'+nextVersion;
    const sibling = 'call-sheet-preview-a-b-'+oldVersion;
    const neighbor = 'dynasty-lab-0.44.0';
    await install('initial');
    await activated('initial');
    for (const path of [scope, scope+'battle/']) assert.equal(await read(old, path), path+oldVersion);
    // These entries are present on the origin when the upgrade starts.
    await control.evaluate(names => Promise.all(names.map(async name => {
      const cache = await caches.open(name);
      await cache.put('/sentinel', new Response(name));
    })), [sibling, neighbor, 'unrelated-application', 'call-sheet-preview-a-'+oldVersion]);
    version = nextVersion;
    unavailable = true;
    assert.equal(await install('partial'), 'redundant', 'an incomplete update must leave its predecessor active');
    assert.ok((await keys()).includes(old));
    await context.setOffline(true);
    const game = await context.newPage();
    for (const path of [scope, scope+'battle/']) {
      await game.goto(base+path+'?offline=1');
      assert.equal(await game.locator('body').innerText(), path+oldVersion);
    }
    await context.setOffline(false);
    unavailable = false;
    assert.equal(await install('complete'), 'installed');
    assert.equal(await read(old, scope+'mark.txt'), scope+'mark.txt'+oldVersion);
    await game.close();
    await activated('complete');
    const live = await keys();
    assert.ok(!live.includes(old), 'stable cache after update: '+live.join(', '));
    for (const path of [scope, scope+'battle/', scope+'mark.txt']) assert.equal(await read(current, path), path+nextVersion);
    const preview = scope+'preview/a/';
    const visiting = await context.newPage();
    await visiting.goto(base+preview);
    assert.equal(await read(current, preview), undefined, 'a first preview visit cannot enter the production cache');
    await visiting.close();
    await install('preview', preview);
    await activated('preview', preview);
    assert.ok(!(await keys()).includes('call-sheet-preview-a-'+oldVersion));
    assert.equal(await read('call-sheet-preview-a-'+nextVersion, preview), preview+nextVersion);
    for (const name of [sibling,neighbor,'unrelated-application']) assert.equal(await read(name,'/sentinel'), name);
    await context.setOffline(true);
    const offline = await context.newPage();
    for (const path of [scope, scope+'battle/', preview, preview+'battle/']) {
      await offline.goto(base+path+'index.html?launch=2');
      assert.equal(await offline.locator('body').innerText(), path+nextVersion);
    }
    await offline.close();

    // Navigation timeout falls back to the cached offline copy on a stalled network.
    await context.setOffline(false);
    slowDelayMs = 4200;
    const stalled = await context.newPage();
    for (const route of [scope, scope+'battle/']) {
      await stalled.goto(base + route + '?stalled=1', {timeout: 15000});
      assert.equal(await stalled.locator('body').innerText(), route + nextVersion, 'the cached page beats a late network response');
    }
    await control.evaluate(async({current,scope})=>{await (await caches.open(current)).delete(scope)},{current,scope});
    await stalled.goto(base+scope+'?stalled=evicted',{timeout:15000});
    assert.equal(await stalled.locator('body').innerText(),'late network response','without a cached page a slow network still works');
    slowDelayMs = 0;

    // Explicit SKIP_WAITING activates a waiting worker without closing the open tab.
    version = '1.0.1';
    assert.equal(await install('optin'), 'installed');
    await control.evaluate(async target => {
      const reg = await navigator.serviceWorker.getRegistration(target);
      reg.waiting.postMessage({type: 'SKIP_WAITING'});
    }, scope);
    await activated('optin');
    assert.ok((await keys()).includes('call-sheet-1.0.1'));
    await stalled.close();
    console.log('PWA upgrade passed: incomplete download, waiting session, fresh install, stable and sibling preview isolation, offline relaunch, nav timeout fallback, and SKIP_WAITING.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
