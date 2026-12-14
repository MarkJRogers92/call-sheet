// The desktop update notice reads the release list itself, because every build is a prerelease and GitHub's
// /releases/latest ignores prereleases.
const test=require('node:test'),assert=require('node:assert/strict');
const {newestRelease,versionParts}=require('../desktop/releases.js');

test('the newest published version wins, prereleases included, drafts and odd tags skipped',()=>{
 const list=[
  {tag_name:'v0.16.0',html_url:'https://github.com/MarkJRogers92/call-sheet/releases/tag/v0.16.0',prerelease:true},
  {tag_name:'v0.18.0',draft:true},
  {tag_name:'nightly'},
  {tag_name:'v0.17.0',html_url:'https://github.com/MarkJRogers92/call-sheet/releases/tag/v0.17.0',prerelease:true},
  {tag_name:'v0.9.55',prerelease:true}
 ];
 assert.deepEqual(newestRelease(list),{tag:'v0.17.0',url:'https://github.com/MarkJRogers92/call-sheet/releases/tag/v0.17.0',prerelease:true});
 assert.deepEqual(versionParts('v0.10.2'),[0,10,2],'versions compare numerically, so 0.10 is newer than 0.9');
 assert.equal(newestRelease([{tag_name:'v0.10.0'},{tag_name:'v0.9.99'}]).tag,'v0.10.0');
 assert.equal(newestRelease([]),null);assert.equal(newestRelease({message:'Not Found'}),null);
});

test('the desktop update feed, download links and issue button stay with Call Sheet',()=>{
 const {RELEASES_PATH,isProjectLink}=require('../desktop/releases.js');
 assert.equal(RELEASES_PATH,'/repos/MarkJRogers92/call-sheet/releases?per_page=15');
 const repo='https://github.com/MarkJRogers92/call-sheet';
 assert.equal(isProjectLink(repo+'/releases/tag/v1.0.0'),true);
 assert.equal(isProjectLink(repo+'/issues/new'),true);
 assert.equal(isProjectLink('https://markjrogers92.github.io/call-sheet/'),true);
 assert.equal(isProjectLink('https://github.com/MarkJRogers92/Football/releases'),false);
 assert.equal(isProjectLink('https://markjrogers92.github.io/Football/'),false);
 assert.equal(isProjectLink(repo+'-other'),false);
 assert.equal(isProjectLink('invalid'),false);
});

test('the desktop bundle and Forge output use a dedicated product identity',()=>{
 const pkg=require('../package.json'),forge=require('../forge.config.js');
 assert.equal(pkg.name,'call-sheet');
 assert.equal(pkg.productName,'Call Sheet');
 assert.equal(forge.packagerConfig.appBundleId,'io.github.markjrogers92.callsheet');
 for(const ext of ['ico','icns'])assert.ok(require('node:fs').existsSync(forge.packagerConfig.icon+'.'+ext));
});

test('the desktop package includes the game and artwork while excluding development and personal files',()=>{
  const {runtimeFiles}=require('../tools/verify-desktop-archive');
  const ignore=require('../forge.config').packagerConfig.ignore;
  const included=file=>!ignore('/'+file);
  for(const file of runtimeFiles())assert.ok(included(file),file);
  for(const file of ['assets','assets/fonts','desktop'])assert.ok(included(file),file);
  for(const file of ['scratch.json','docs/notes.md','app.js','tests/fixture.json','desktop/sample.json',
    'desktop/call-sheet.icns','out/game.zip','assets/.DS_Store','assets/untracked.webp','.git/config','tools/build.js']) {
    assert.equal(included(file),false,file);
  }
});

test('every local module required by the packaged desktop runtime ships in the archive',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const {runtimeFiles}=require('../tools/verify-desktop-archive');
  const root=path.resolve(__dirname,'..'),files=new Set(runtimeFiles());
  for(const file of files){
    if(!file.endsWith('.js'))continue;
    const source=fs.readFileSync(path.join(root,file),'utf8');
    for(const [,request] of source.matchAll(/\brequire\(\s*['"](\.[^'"]+)['"]\s*\)/g)){
      const target=require.resolve(path.resolve(root,path.dirname(file),request));
      const dependency=path.relative(root,target).split(path.sep).join('/');
      assert.ok(files.has(dependency),file+' needs '+dependency+' in the archive');
    }
  }
});

test('archive verification keeps native Windows separators when opening nested files',()=>{
  const {verifyArchive,runtimeFiles}=require('../tools/verify-desktop-archive');
  const fs=require('node:fs'),path=require('node:path');
  const files=runtimeFiles();
  const nativeNames=new Set(files.map(file=>path.win32.normalize(file)));
  const reader={
    listPackage:()=>['\\assets','\\assets\\awards',...Array.from(nativeNames,name=>'\\'+name)],
    statFile(_,name){
      assert.ok(!name.includes('/'),'ASAR directory lookup must use the native separator for '+name);
      if(name==='assets'||name==='assets\\awards')return {files:{}};
      assert.ok(nativeNames.has(name),name);
      return {};
    },
    extractFile(_,name){
      assert.ok(nativeNames.has(name),name);
      return fs.readFileSync(path.resolve(__dirname,'..',...name.split('\\')));
    },
  };
  assert.equal(verifyArchive('app.asar',reader).files,files.length);
});

test('Windows smoke accepts both ZIP layouts and rejects an ambiguous executable',t=>{
  const {windowsBundle}=require('../tools/verify-desktop-archive');
  const fs=require('node:fs'),path=require('node:path');
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'call-sheet-zip-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const nested=path.join(dir,'Call Sheet-win32-x64');
  fs.mkdirSync(nested);
  assert.throws(()=>windowsBundle(dir),/exactly one Windows bundle/);
  const exe=path.join(dir,'Call Sheet.exe'),child=path.join(nested,'Call Sheet.exe');
  fs.writeFileSync(exe,'fixture');
  assert.equal(windowsBundle(dir),dir);
  fs.renameSync(exe,child);
  assert.equal(windowsBundle(dir),nested);
  fs.writeFileSync(exe,'fixture');
  assert.throws(()=>windowsBundle(dir),/exactly one Windows bundle/);
});
