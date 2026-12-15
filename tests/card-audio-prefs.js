'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
function harness({fail=false,reject=false,stored=null}={}){
 const writes=[],contexts=[];
 class Audio {
  constructor(){if(fail)throw Error('no device');this.state='suspended';this.sampleRate=8;this.currentTime=0;this.destination={};contexts.push(this)}
  createGain(){return {gain:{value:0},connect(){}}}
  createBuffer(_c,n){return {getChannelData(){return new Float32Array(n)}}}
  createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},connect(){}}}
  resume(){if(reject)return Promise.reject(Error('device unavailable'));this.state='running';return Promise.resolve()}
 }
 const win={AudioContext:Audio},sandbox={window:win,localStorage:{getItem:()=>stored,setItem:(_k,v)=>writes.push(JSON.parse(v))},navigator:{webdriver:false},console};
 vm.runInNewContext(read('sound.js'),sandbox);
 vm.runInNewContext(read('forks/call-sheet/slice/fx.js'),sandbox);
 return {sound:win.DynastySound,fx:win.SliceFX.sfx,writes,contexts};
}
test('a saved mute and volume apply to both engines without writing on bind',()=>{
 const h=harness({stored:'{"enabled":false,"volume":0.25}'});
 h.fx.bindSound(h.sound);h.fx.init();
 assert.equal(h.fx.on,false);assert.equal(h.fx.master.gain.value,0);assert.equal(h.writes.length,0);
 h.sound.setVolume(.8);assert.equal(h.fx.master.gain.value,0);
 h.sound.setEnabled(true);assert.equal(h.fx.on,true);assert.equal(h.fx.master.gain.value,.8);
 h.fx.setEnabled(false);assert.equal(h.sound.enabled,false);assert.equal(h.fx.master.gain.value,0);
 h.fx.bindSound(null);h.sound.setEnabled(true);assert.equal(h.fx.on,false);
});
test('standalone game settings do not change the Dynasty preference',()=>{
 const h=harness();h.fx.setEnabled(false);h.fx.init();
 assert.equal(h.fx.master.gain.value,0);assert.equal(h.sound.enabled,true);assert.equal(h.writes.length,0);
});
test('missing audio devices and rejected resume promises do not break play',async()=>{
 const a=harness({fail:true});assert.doesNotThrow(()=>a.fx.init());assert.equal(a.sound.play('click'),false);
 const b=harness({reject:true});assert.doesNotThrow(()=>b.fx.init());b.sound.play('click');
 await new Promise(r=>setImmediate(r));
});
