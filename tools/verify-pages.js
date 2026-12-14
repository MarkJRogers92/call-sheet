'use strict';
// Read-only check of the public URLs a player actually opens. The publish
// workflow and GitHub's Pages deployment can finish at different times.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {stage} = require('./web-release');

function pagesUrl(preview) {
  const site = 'https://markjrogers92.github.io/call-sheet/';
  if (preview === undefined) return site;
  if (!/^[a-z0-9][a-z0-9._-]{0,39}$/i.test(preview)) throw Error('Invalid preview name');
  return site+'preview/'+preview+'/';
}

async function checkPages(dir,base) {
  const routes = [['','index.html'],['battle/','battle/index.html']];
  for (const entry of fs.readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (!entry.isFile()) continue;
    const file = path.relative(dir,path.join(entry.parentPath,entry.name));
    routes.push([file.split(path.sep).map(encodeURIComponent).join('/'),file]);
  }
  const check = async ([route,file])=>{
    const url = new URL(route,base);
    const response = await fetch(url,{cache:'no-cache',redirect:'manual',signal:AbortSignal.timeout(30000)})
      .catch(error=>{throw Error(`${url} ${error.message}`,{cause:error});});
    if (response.status!==200) {
      await response.body?.cancel();
      throw Error(`${url} returned HTTP ${response.status}`);
    }
    const type = (response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if ((file.endsWith('.html') && type!=='text/html') ||
        (file==='sw.js' && !/^(application|text)\/(x-)?(java|ecma)script$/.test(type))) {
      await response.body?.cancel();
      throw Error(`${url} has unexpected content type ${type || '(missing)'}`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.equals(fs.readFileSync(path.join(dir,file)))) throw Error(`${url} differs from the staged build`);
  };
  for (let i=0;i<routes.length;i+=4) {
    const batch = await Promise.allSettled(routes.slice(i,i+4).map(check));
    const failure = batch.find(result=>result.status==='rejected');
    if (failure) throw failure.reason;
  }
  return routes.length-2;
}

module.exports = {checkPages,pagesUrl};
if (require.main===module) {
  (async()=>{
    if (process.argv.length>3) throw Error('Usage: node tools/verify-pages.js [preview-name]');
    const base = pagesUrl(process.argv[2]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'call-sheet-live-'));
    try {
      const count = await checkPages(stage(path.join(tmp,'Web')),base);
      console.log(`${base} matches both game routes and all ${count} staged files.`);
    } finally {
      fs.rmSync(tmp,{recursive:true,force:true});
    }
  })().catch(error=>{console.error(error.message);process.exitCode=1;});
}
