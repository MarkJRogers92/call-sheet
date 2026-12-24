const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

// One type scale, two fonts, no coloured side stripes. Every page used to pick its own; this keeps the
// shared tokens in forks/call-sheet/core/film.css the only place where they are chosen.
const ROOT=path.join(__dirname,'..');
const sheets=fs.readdirSync(ROOT).filter(name=>name.endsWith('.css')).concat('forks/call-sheet/core/film.css')
 .map(name=>({name,css:fs.readFileSync(path.join(ROOT,name),'utf8').replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).replace(/@font-face\s*\{[^}]*\}/g,'')}));
const at=(sheet,index)=>`${sheet.name}:${sheet.css.slice(0,index).split('\n').length}`;
const find=(pattern,keep)=>sheets.flatMap(sheet=>[...sheet.css.matchAll(pattern)].filter(m=>keep(m,sheet)).map(m=>`${at(sheet,m.index)} ${m[0].trim().slice(0,90)}`));

test('the scan reads the real stylesheets',()=>{
 assert.ok(sheets.length>60,`only ${sheets.length} stylesheets found`);
 assert.match(sheets.at(-1).css,/--fs-1:/);
});
test('reading sizes come from the shared scale',()=>{
 const raw=find(/(?:^|[;{\s])font(?:-size)?:([^;}]*)/g,m=>/(?<![\w.(-])(?:\d|1\d)(?:\.\d+)?px(?=[/\s!]|$)/.test(m[1].trim()));
 assert.deepEqual(raw,[],'use var(--fs-1) to var(--fs-6)');
});
test('no second set of size names hides raw sizes from the check above',()=>{
 const used=new Set(sheets.flatMap(sheet=>[...sheet.css.matchAll(/(?:^|[;{\s])font(?:-size)?:[^;}]*?var\((--[\w-]+)/g)].map(m=>m[1])));
 const raw=find(/(--[\w-]+):\s*\d+(?:\.\d+)?px\s*(?=[;}])/g,m=>used.has(m[1])&&!/^--fs-[1-6]$/.test(m[1]));
 assert.deepEqual(raw,[],'point the name at a --fs token');
});
test('text uses the body font or the display font, never a third',()=>{
 assert.deepEqual(find(/(?:^|[;{\s])font-family:([^;}]*)/g,m=>!/^\s*(?:var\(|inherit)/.test(m[1])),[]);
 assert.deepEqual(find(/(?:^|[;{\s])font:([^;}]*)/g,m=>!/var\(--|inherit/.test(m[1])),[]);
});
test('cards do not carry a coloured stripe down one side',()=>{
 const stripes=find(/border-(?:left|right|inline-start|inline-end):\s*(\d+)px\s+solid[^;}]*/g,(m,sheet)=>{
  const selector=sheet.css.slice(sheet.css.lastIndexOf('}',m.index)+1,m.index);
  // A school's own colour on its row, and the triangles drawn with borders, are not decoration.
  return Number(m[1])>2&&!/league-school-row/.test(selector)&&!/solid transparent/.test(sheet.css.slice(sheet.css.lastIndexOf('{',m.index),sheet.css.indexOf('}',m.index)));
 });
 assert.deepEqual(stripes,[]);
 // The same stripe drawn with a pseudo-element.
 const drawn=find(/::(?:before|after)\s*\{([^}]*)\}/g,m=>/position:\s*absolute/.test(m[1])&&/(?:^|;)\s*(?:left|right):\s*0/.test(m[1])&&/top:/.test(m[1])&&/bottom:/.test(m[1])&&/(?:^|;)\s*width:\s*[2-6]px/.test(m[1]));
 assert.deepEqual(drawn,[]);
});
