'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {render}=require('../venue-panorama.js');
const sample={id:102,prefix:'venueA',colors:['#b12830','#f8d860'],night:false,level:1,capacity:35200,weather:'clear'};
test('a stable, offline, layered venue with a distinct school, lighting, crowd and weather',()=>{
 const art=render(sample);
 assert.equal(art,render({...sample}));
 assert.match(art,/<svg[^>]*viewBox="0 0 900 260"/);
 assert.match(art,/preserveAspectRatio="xMidYMid slice"/);
 assert.match(art,/#b12830/i);
 assert.ok(art.length<65000);
 for(const variation of [{id:206},{level:4,capacity:86000},{night:true},{weather:'snow'},{weather:'rain'},{rivalry:true},{postseason:true}])
  assert.notEqual(art,render({...sample,...variation}),JSON.stringify(variation));
});
test('references work alongside a second view and reject injected markup',()=>{
 const a=render(sample),b=render({...sample,prefix:'venueB'});
 const ids=html=>new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 for(const id of ids(a))assert.ok(!ids(b).has(id));
 for(const match of a.matchAll(/(?:url\(#|href="#)([\w-]+)/g))assert.ok(ids(a).has(match[1]));
 const bad='"><script>alert(1)</script><image onload="x';
 const html=render({colors:[bad,bad],prefix:bad,id:bad,weather:bad,level:NaN,capacity:Infinity});
 assert.doesNotMatch(html,/script|onload|foreignObject|<image|NaN|Infinity|undefined|href="https?:/i);
});

test('two versions of a stadium mounted together have separate paint definitions',()=>{
 const ids=options=>[...render(options).matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 const noon=ids({id:4}),night=ids({id:4,night:true});
 assert.ok(noon.length>0&&night.length>0);
 assert.equal(noon.filter(id=>night.includes(id)).length,0);
});
