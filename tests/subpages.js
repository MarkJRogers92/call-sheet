const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const pages=read('subpages.js'),blocks=pages.slice(pages.indexOf('const BLOCKS='),pages.indexOf('const ALWAYS='));
const files=['body.html',...fs.readdirSync(path.join(root,'app')).filter(f=>f.endsWith('.js')).map(f=>'app/'+f),
 ...fs.readdirSync(root).filter(f=>f.endsWith('.js')&&!['sw.js','subpages.js'].includes(f))];
const source=files.map(read).join('\n');
// Class names put together from a side at run time in roster-depth-experience.js.
const BUILT=new Set(['rd-offense','rd-defense']);

test('every block named in a page rule exists somewhere in the app',()=>{
 const names=[...new Set([...blocks.matchAll(/[#.]([a-zA-Z][\w-]+)/g)].map(m=>m[1]))];
 assert.ok(names.length>60,'the scan reads the real rules');
 assert.deepEqual(names.filter(n=>!BUILT.has(n)&&!new RegExp(`(?<![\\w-])${n}(?![\\w-])`).test(source)),[]);
});
test('every page rule belongs to a page in the sidebar',()=>{
 const nav=new Set([...pages.slice(0,pages.indexOf('const BLOCKS=')).matchAll(/\['(\w+)','(\w+)','[^']+'\]/g)].map(m=>m[1]+'/'+m[2]));
 assert.ok(nav.size>50);
 const BLOCKS=new Function(blocks+';return BLOCKS')();
 for(const [tab,rule] of Object.entries(BLOCKS)){
  for(const view of [...Object.keys(rule.views),...Object.values(rule.both||{}).flat()])assert.ok(nav.has(tab+'/'+view),`${tab}/${view} is a page`);
 }
});
test('each kind of news that names a page names a real one',()=>{
 const hub=read('app/14-weekly-decisions.js').match(/const HUB_VIEWS=(\{[^}]*\})/)[1];
 const views=new Set([...pages.matchAll(/\['\w+','(\w+)','[^']+'\]/g)].map(m=>m[1]));
 for(const [kicker,view] of Object.entries(new Function('return '+hub)()))assert.ok(views.has(view),`${kicker} opens ${view}`);
});
test('every link written in the code opens a real page',()=>{
 const nav=new Set([...pages.slice(0,pages.indexOf('const BLOCKS=')).matchAll(/\['(\w+)','(\w+)','[^']+'\]/g)].map(m=>m[1]+'/'+m[2]));
 const links=[...source.matchAll(/(?:goToTab|DynastySubpages\??\.(?:show|open))\('(\w+)', ?'(\w+)'\)|tab:'(\w+)',view:'(\w+)'/g)].map(m=>(m[1]||m[3])+'/'+(m[2]||m[4]));
 assert.ok(links.length>=10,'the scan finds the links');
 assert.deepEqual(links.filter(link=>!nav.has(link)),[]);
});
