'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {stage,preview} = require('../tools/web-release');
const root = path.resolve(__dirname,'..');

test('web staging includes both builds, licensed assets and the exact offline release',async t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'web-site-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const dir=stage(path.join(tmp,'release'));
  assert.deepEqual(fs.readdirSync(dir).sort(),['assets','battle','index.html','manifest.webmanifest','sw.js']);
  assert.throws(()=>stage(dir),{code:'EEXIST'});
  const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
  const version=fs.readFileSync(path.join(root,'VERSION.txt'),'utf8').trim();
  const home=read('index.html'),battle=read('battle/index.html'),worker=read('sw.js');
  const buildId=html=>html.match(/name="call-sheet-build" content="([a-f0-9]{12})"/)?.[1];
  assert.ok(home.includes(`<title>Call Sheet v${version}</title>`));
  assert.ok(buildId(home));assert.equal(buildId(home),buildId(battle));
  assert.ok(battle.includes('href="../manifest.webmanifest"'),'direct Quick Battle links install the shared game');
  assert.ok(worker.includes(`const VERSION='${version}'`));
  const precache=JSON.parse(worker.match(/const ASSETS=(\[.*?\]);/)[1]);
  assert.ok(precache.length>0);
  for(const src of precache) assert.ok(fs.statSync(path.join(dir,src)).isFile(),src);
  const assets=path.join(root,'assets');
  const originals=fs.readdirSync(assets,{recursive:true}).filter(f=>fs.statSync(path.join(assets,f)).isFile()&&!f.split(path.sep).some(segment=>segment.startsWith('.')));
  for(const file of originals)assert.ok(fs.readFileSync(path.join(assets,file)).equals(fs.readFileSync(path.join(dir,'assets',file))),file);

  const server=preview(dir);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  assert.equal(await (await fetch(base+'/?from=test')).text(),home);
  assert.equal(await (await fetch(base+'/battle')).text(),battle);
  for(const route of ['/package.json','/.git/config','/assets/%2e%2e/app.js','/tests/desktop-smoke.js']){
    assert.equal((await fetch(base+route)).status,404,route);
  }
});

test('updating one Pages site retires only its own tracked assets', t=>{
  const {updatePages}=require('../tools/web-release');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'call-sheet-pages-test-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const git=(...args)=>require('node:child_process').execFileSync('git',['-C',tmp,...args],{stdio:'pipe'});
  git('init','-q');
  const old=['assets/old.webp','preview/test/assets/old.webp','preview/other/assets/old.webp','CNAME'];
  for(const file of old){
    fs.mkdirSync(path.dirname(path.join(tmp,file)),{recursive:true});
    fs.writeFileSync(path.join(tmp,file),'previously published');
  }
  git('add','.');
  git('-c','user.name=Local Test','-c','user.email=local@example.invalid','commit','-qm','fixture');
  fs.writeFileSync(path.join(tmp,'assets','local-only.txt'),'keep');
  const exists=file=>fs.existsSync(path.join(tmp,file));
  assert.throws(()=>updatePages(tmp,path.dirname(tmp)),/Invalid Pages target/);
  updatePages(tmp,path.join(tmp,'preview','test'));
  assert.deepEqual(old.map(exists),[true,false,true,true]);
  assert.ok(exists('preview/test/battle/index.html'));
  updatePages(tmp,tmp);
  assert.deepEqual(old.map(exists),[false,false,true,true]);
  assert.ok(exists('assets/local-only.txt'));
  assert.ok(exists('preview/test/index.html'));
  assert.ok(exists('battle/index.html'));
});
