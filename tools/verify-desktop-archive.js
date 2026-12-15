'use strict';
// Check the actual shipped ASAR, including Windows cross-builds on a Mac.
// Do not accept a bundle containing unrelated local files or an older game.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const asar = require('@electron/asar');
const root = path.resolve(__dirname, '..');

function runtimeFiles() {
  const assets = execFileSync('git', ['ls-files','-z','--','assets'], {cwd:root, encoding:'utf8'}).split('\0').filter(file=>file && !file.split('/').some(segment=>segment.startsWith('.')));
  assert.ok(assets.length && assets.includes('assets/fonts/OFL-barlow-condensed.txt'), 'missing artwork or font license');
  return ['package.json','VERSION.txt','index.html','manifest.webmanifest','storage.js',
    ...['main','preload','releases','staging','storage'].map(name=>'desktop/'+name+'.js'),...assets].sort();
}
function desktopFilter() {
  // Electron passes root-relative names with a leading slash. Retain
  // directories on the path to files, never unrelated siblings.
  const keep=new Set(['','/']);
  for (const file of runtimeFiles()) {
    const parts=file.split('/');
    while(parts.length){keep.add('/'+parts.join('/'));parts.pop()}
  }
  return name=>!keep.has(name.replaceAll('\\','/'));
}
function windowsBundle(extracted) {
  // Windows archives the files at the root. Cross-zip on a Mac keeps
  // Forge's containing directory. Never guess between duplicate payloads.
  const candidates=[extracted,path.join(extracted,'Call Sheet-win32-x64')]
    .filter(dir=>fs.existsSync(path.join(dir,'Call Sheet.exe')));
  assert.equal(candidates.length,1,'expected exactly one Windows bundle');
  return candidates[0];
}
function verifyArchive(file, reader=asar) {
  const expected=runtimeFiles();
  // ASAR looks up directories by splitting on the host's path separator.
  // Preserve the listed names for reads. Normalize only for source comparisons.
  const entries=reader.listPackage(file).map(entry=>entry.replace(/^[\\/]/,''))
    .filter(entry=>!reader.statFile(file,entry,false).files)
    .map(entry=>({entry,name:entry.replaceAll('\\','/')}));
  const actual=entries.map(({name})=>name).sort();
  assert.deepEqual(actual,expected,'packaged files must match the runtime list exactly');
  for (const {entry,name} of entries) {
    const info=reader.statFile(file,entry,false);
    assert.ok(!info.link && !info.unpacked,'external archive entry: '+name);
    const bytes=reader.extractFile(file,entry,false);
    if(name==='package.json'){
      const metadata=JSON.parse(bytes.toString('utf8')),source=require('../package.json');
      for(const key of ['name','productName','version','main'])assert.equal(metadata[key],source[key],key);
    } else {
      assert.ok(bytes.equals(fs.readFileSync(path.join(root,name))),'bundle differs from source: '+name);
    }
  }
  const version=require('../package.json').version;
  assert.equal(reader.extractFile(file,'VERSION.txt').toString('utf8').trim(),version);
  assert.ok(reader.extractFile(file,'index.html').includes(`<title>Call Sheet v${version}</title>`),'stale game version in ASAR');
  return {version,files:actual.length};
}
module.exports={runtimeFiles,desktopFilter,windowsBundle,verifyArchive};
if(require.main===module)console.log(JSON.stringify(verifyArchive(path.resolve(process.argv[2]))));
