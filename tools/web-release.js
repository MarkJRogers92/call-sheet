'use strict';

// The same allowlist feeds the local ZIP, the loopback preview and Pages.
// Never copy the checkout, source maps, test fixtures or working profiles.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const {bundle} = require('../forks/call-sheet/tools/bundle');
const root = path.resolve(__dirname, '..');
const files = ['index.html', 'sw.js', 'manifest.webmanifest'];
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.webmanifest':'application/manifest+json', '.woff2':'font/woff2',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.mp4':'video/mp4',
  '.txt':'text/plain; charset=utf-8', '.md':'text/plain; charset=utf-8'
};

function writeSite(target) {
  fs.mkdirSync(target, {recursive:true});
  for (const file of files) fs.copyFileSync(path.join(root,file), path.join(target,file));
  fs.cpSync(path.join(root,'assets'), path.join(target,'assets'), {
    recursive:true,
    filter:src=>{
      const entry = fs.lstatSync(src);
      if (entry.isSymbolicLink()) throw Error('Unexpected link in release assets: '+src);
      return !path.basename(src).startsWith('.') && (entry.isDirectory() || Object.hasOwn(types,path.extname(src)));
    }
  });
  const battle = path.join(target, 'battle');
  fs.mkdirSync(battle, {recursive:true});
  fs.writeFileSync(path.join(battle,'index.html'), bundle({document:true}));
}

// Local staging always gets a new directory. The Pages publisher owns its
// existing worktree and uses writeSite directly to retain other previews.
function stage(target) {
  const dest = path.resolve(target);
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  fs.mkdirSync(dest);
  try { writeSite(dest); }
  catch (error) { fs.rmSync(dest,{recursive:true,force:true}); throw error; }
  return dest;
}

function preview(dir) {
  const links = new Map([['/','index.html'],['/battle/','battle/index.html']]);
  for (const file of fs.readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (!file.isFile()) continue;
    const rel = path.relative(dir,path.join(file.parentPath,file.name)).split(path.sep).join('/');
    if (files.includes(rel) || rel==='battle/index.html' || rel.startsWith('assets/')) links.set('/'+rel,rel);
  }
  return http.createServer((req,res)=>{
    let route;
    try { route = decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
    catch { res.writeHead(400); res.end(); return; }
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    if (route==='/battle') { res.writeHead(308,{Location:'/battle/'}); res.end(); return; }
    const file = links.get(route);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache'});
    if (req.method==='HEAD') { res.end(); return; }
    fs.createReadStream(path.join(dir,file)).on('error',()=>res.destroy()).pipe(res);
  });
}

module.exports = {writeSite, stage, preview};
if (require.main === module) {
  const [target,...extra] = process.argv.slice(2);
  if (!target || extra.length) throw Error('Usage: node tools/web-release.js NEW_DIRECTORY or --play');
  if (target==='--play') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'call-sheet-preview-'));
    process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
    for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>process.exit(0));
    writeSite(dir);
    const port = Number(process.env.PORT || 4610);
    const server = preview(dir);
    server.listen(port,'127.0.0.1',()=>{
      console.log(`Call Sheet is ready at http://127.0.0.1:${server.address().port}/  •  Ctrl+C to stop`);
    });
  } else {
    if (target.startsWith('-')) throw Error('Expected a new directory.');
    console.log('Staged Call Sheet at '+stage(target));
  }
}
