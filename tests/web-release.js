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

test('the live checker catches a stale route, a missing file and a worker served as text', async t=>{
  const {checkPages,pagesUrl}=require('../tools/verify-pages');
  assert.equal(pagesUrl(),'https://markjrogers92.github.io/call-sheet/');
  assert.equal(pagesUrl('spring.2'),pagesUrl()+'preview/spring.2/');
  for (const name of ['','../x','a/b','?x']) assert.throws(()=>pagesUrl(name));

  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pages-check-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'battle'));
  const files={'index.html':'Home','battle/index.html':'Battle','sw.js':'// worker','logo 1.png':Buffer.from([0,128,255])};
  for (const [file,content] of Object.entries(files)) fs.writeFileSync(path.join(dir,file),content);

  let fault;
  const seen=new Set();
  const server=require('node:http').createServer((req,res)=>{
    const route=req.url.slice('/call-sheet/'.length);
    seen.add(req.url);
    const file=decodeURIComponent(route)+(route===''||route==='battle/'?'index.html':'');
    res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=UTF-8':
      file==='sw.js'&&fault!=='worker'?'application/javascript':'text/plain');
    if (fault==='missing'&&file==='logo 1.png')res.writeHead(404);
    res.end(fault==='old'&&route==='battle/'?'Previous release':files[file]);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}/call-sheet/`;
  assert.equal(await checkPages(dir,base),4);
  assert.deepEqual([...seen].sort(),['','battle/','battle/index.html','index.html','logo%201.png','sw.js'].map(s=>'/call-sheet/'+s));
  fault='old';await assert.rejects(checkPages(dir,base),/battle\/.*differ/);
  fault='missing';await assert.rejects(checkPages(dir,base),/logo%201.png.*404/);
  fault='worker';await assert.rejects(checkPages(dir,base),/sw\.js.*text\/plain/);
});
