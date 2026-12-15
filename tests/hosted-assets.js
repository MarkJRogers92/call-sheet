'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {bundle}=require('../forks/call-sheet/tools/bundle');
const root=path.resolve(__dirname,'..');
const buildId=html=>html.match(/name="call-sheet-build" content="([a-f0-9]{12})"/)?.[1];

test('hosted frame and portable battle share a build ID and the same media',()=>{
  const hosted=bundle({document:true,hosted:true});
  const portable=bundle({document:true});
  const battle=bundle({document:true,webEntry:true});
  assert.ok(buildId(hosted));assert.equal(buildId(hosted),buildId(portable));
  assert.equal(buildId(hosted),buildId(battle));
  const urls=[...hosted.matchAll(/(?:url\('([^']+)'\)|(?:src|href)="(assets\/[^"\n]+)")/g)]
    .map(m=>m[1]||m[2]).filter(url=>url.startsWith('assets/'));
  assert.ok(urls.includes('assets/card-art/game-night.webp'));
  assert.ok(hosted.includes("--cs-pack-image:url('data:image/webp;base64,"),'local-file reward masks remain usable');
  assert.ok(urls.includes('assets/turntables/rivalry-lantern.webp'));
  assert.ok(urls.includes('assets/fonts/barlow-condensed-800.woff2'));
  for(const url of new Set(urls)){
    const bytes=fs.readFileSync(path.join(root,url));
    assert.ok(portable.includes(bytes.toString('base64')),`portable media differs: ${url}`);
  }
  assert.match(hosted,/data:video\/mp4;base64,/,'walkout stays offline-safe');
  assert.match(portable,/--film-a:url\('data:image\/webp;base64,/);
  assert.match(battle,/--film-a:url\('data:image\/webp;base64,/);
  assert.match(battle,/href="\.\.\/manifest.webmanifest"/);
  assert.ok(hosted.length<portable.length,'hosted frame should avoid inline artwork');
});

test('hosted assets resolve from the parent document across install and preview paths',()=>{
  const hosted=bundle({document:true,hosted:true});
  const urls=[...new Set([...hosted.matchAll(/(?:url\('(assets\/[^']+)'\)|(?:src|href)="(assets\/[^"\n]+)")/g)].map(m=>m[1]||m[2]))];
  for(const base of ['file:///Users/player/Call%20Sheet/index.html','http://localhost:4610/',
    'https://example.invalid/call-sheet/preview/test/index.html','https://example.invalid/dynasty/']){
    const prefix=new URL('./',base).href;
    for(const url of urls)assert.equal(new URL(url,base).href,prefix+url);
  }
  assert.ok(urls.length>=8);
});

test('build identity hashes the portable content and icon bytes',()=>{
  const doc=bundle({document:true}),id=buildId(doc);
  const style=doc.match(/<style>([\s\S]*?)<\/style>/)[1];
  const body=doc.match(/<body>([\s\S]*?)<\/body>/)[1]
    .replace(`<small data-battle-build>Battle build ${id}</small>`,'<small data-battle-build hidden></small>');
  const hash=crypto.createHash('sha256').update(style).update(body)
    .update(fs.readFileSync(path.join(root,'assets/call-sheet-icon-192.png')));
  for(const file of ['card-gameday.js','game-engine-v2-attribution.js','game-engine-v2-lab-integration.js'])
    hash.update(fs.readFileSync(path.join(root,file)));
  assert.equal(hash.digest('hex').slice(0,12),id);
});
