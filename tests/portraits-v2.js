'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const v1=require('../portraits/renderer-v1.js');
const art=require('../portraits/renderer-v2.js');

const player=Object.freeze({id:'p1',portraitSeed:'saved-quarterback',portraitVersion:1,pos:'QB',
  height:75,weight:215,jerseyNumber:7,year:'JR',eligibilityUsed:2});
const team={primary:'#213654',secondary:'#f9c86d'};

test('v2 draws the same frozen player identity across transfers, class changes and old saves',()=>{
  assert.equal(art.RENDERER_VERSION,2);
  assert.equal(art.VERSION,v1.VERSION);
  const old=v1.prepare(player,team);
  assert.deepEqual(art.prepare(player,team),old);
  const transfer=art.prepare({...player,jerseyNumber:12,eligibilityUsed:3},{primary:'#ac4123'});
  assert.deepEqual(transfer.identity,old.identity);
  assert.equal(transfer.number,'12');
  assert.equal(transfer.primary,'#ac4123');
  assert.equal(transfer.age,21);
  assert.equal(art.prepare({id:'archived'}).identity.seed,'archived');
});

test('class and eligibility supply the age when records lack an explicit age',()=>{
  const recruit={portraitSeed:player.portraitSeed,year:'FR',number:0};
  const freshman=art.prepare(recruit);
  assert.equal(freshman.age,18);
  assert.equal(freshman.number,'0');
  const senior=art.prepare({...recruit,year:4});
  assert.equal(senior.age,21);
  assert.deepEqual(senior.identity,freshman.identity);
  assert.ok(senior.neck>freshman.neck);
  assert.equal(art.prepare({...recruit,redshirtUsed:true}).age,19);
  assert.equal(art.prepare({...player,age:23}).age,23);
  assert.notEqual(art.getCacheKey(recruit,team),art.getCacheKey({...recruit,year:'SR'},team));
  assert.notEqual(art.getCacheKey(player,team),art.getCacheKey({...player,jerseyNumber:0},team));
  assert.notEqual(art.getCacheKey(player,team),art.getCacheKey(player,team,{frame:'icon'}));
});

// Record the canvas operations without depending on Chrome antialiasing or launching a browser in the unit suite.
function render(person,options={}) {
  const log=[];
  class Path2D {
    constructor(path) {
      assert.doesNotMatch(path,/NaN|undefined|Infinity/);
      this.path=path;
    }
  }
  const window={DynastyPortraits:v1};
  const context=vm.createContext({window,Path2D});
  vm.runInContext(fs.readFileSync(require.resolve('../portraits/renderer-v2.js'),'utf8'),context);
  const ctx={};
  for(const method of ['beginPath','ellipse','arc','moveTo','rect','fillRect','fill','stroke','clip','save','restore','scale','translate','rotate','setTransform']){
    ctx[method]=(...args)=>log.push([method,...args,ctx.fillStyle,ctx.strokeStyle]);
  }
  ctx.createRadialGradient=ctx.createLinearGradient=(...args)=>({
    stops:[],args,addColorStop(t,color){this.stops.push([t,color])}
  });
  const canvas={getContext:()=>ctx};
  window.DynastyPortraits.renderPlayerPortrait(person,team,canvas,{size:96,pixelRatio:2,...options});
  assert.equal(canvas.width,192);
  assert.equal(canvas.height,192);
  return JSON.stringify(log);
}

test('the canvas drawing is deterministic, varies by player and covers every saved cut',()=>{
  const a=render(player);
  assert.equal(a,render({...player}));
  assert.notEqual(a,render({...player,portraitSeed:'new-player'}));
  assert.notEqual(a,render({...player,jerseyNumber:99}));
  for(let i=0;i<v1.HAIR.length;i++){
    render(player,{overrides:{hair:i,skin:i%10,beard:i%7,rareTraitStyle:i%9,
      headbandStyle:i%3,earringStyle:i%4,eyeBlackStyle:i%4}});
  }
});

test('the Call Sheet card passes the same class, seed and uniform to the renderer',()=>{
  let appearance;
  const window={CallSheet:{data:{DIAGRAMS:{tracks:{}}}},DynastyPortraits:{
    renderPlayerPortrait(person,school){appearance=art.prepare(person,school)}
  }};
  vm.runInNewContext(fs.readFileSync(require.resolve('../forks/call-sheet/slice/cards.js'),'utf8'),{window});
  const card={portraitSeed:player.portraitSeed,number:0,year:3,pos:'TE',height:76,weight:235};
  assert.equal(window.SliceCards.paintPortrait({style:{}},card,[team.primary,team.secondary]),true);
  assert.deepEqual(appearance,art.prepare(card,team));
});
