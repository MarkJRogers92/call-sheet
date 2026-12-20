// v0.12.10 — environment honesty for the shell: what the saves actually cost on
// this device, and whether a newer desktop release exists. It never
// touches save state, gameplay RNG or the archive.
(function(){
  'use strict';
  const fmt=n=>{if(!Number.isFinite(n)||n<=0)return '—';const mb=n/1048576;return mb>=1024?`${(mb/1024).toFixed(1)} GB`:`${mb>=10?mb.toFixed(0):mb.toFixed(1)} MB`};
  const shell=globalThis.DynastyDesktopShell;

  // ---- Save storage usage, shown in Options ----
  function paintStorage(){
    const panel=document.querySelector('#titleOptionsPanel');
    if(!panel)return;
    let line=panel.querySelector('#storageUsage');
    if(!line){
      line=document.createElement('div');
      line.id='storageUsage';line.className='storage-usage';
      const anchor=panel.querySelector('.title-settings-actions');
      if(anchor)anchor.insertAdjacentElement('beforebegin',line);else panel.append(line);
    }
    return fillUsage(line);
  }
  // v0.18: the same line where saves are made, so the size of a dynasty is seen before it is a problem.
  function paintSaveMenu(){
    const host=document.querySelector('.client-utility-host');
    if(!host)return;
    let line=host.querySelector('#saveMenuUsage');
    if(!line){line=document.createElement('p');line.id='saveMenuUsage';line.className='storage-usage';line.setAttribute('role','status');host.append(line)}
    return fillUsage(line);
  }
  async function fillUsage(line){
    line.textContent='Checking save storage…';
    if(shell?.isDesktop){
      const usage=await shell.saveUsage?.().catch(()=>null);
      const bytes=usage?.bytes;
      if(Number.isFinite(bytes)){
        if(bytes<=0){line.dataset.level='ok';line.textContent='No dynasty is saved on this computer yet.';return}
        line.dataset.level=bytes>=2*1024*1024*1024?'warn':'ok';
        line.textContent=`Dynasty saves on this computer use ${fmt(bytes)}.`
          + (bytes>=2*1024*1024*1024?' Export a JSON backup — this install is getting large.':' Export a JSON backup before replacing the app.');
        return;
      }
      line.textContent='Save storage estimate is not available in this build.';
      return;
    }
    try{
      let est;
      try{est=await navigator.storage?.estimate?.()}catch{}
      const persisted=typeof navigator.storage?.persisted==='function'
        ?await navigator.storage.persisted().catch(()=>persistGranted)
        :persistGranted;
      const persistNote=persisted===true
        ?' Persistent browser storage is active.'
        :persisted===false
          ?' Browser storage is best-effort and can be cleared if disk space runs low.'
          :'';
      if(!Number.isFinite(est?.usage)){
        line.textContent='Save storage estimate is not available in this build.'+persistNote;
        return;
      }
      const quota=est.quota?` of about ${fmt(est.quota)} available`:'';
      const pct=est.quota?Math.round(est.usage/est.quota*100):0;
      line.dataset.level=pct>=70?'warn':'ok';
      line.textContent=`This site uses ${fmt(est.usage)}${quota} in browser storage, including saves and offline files.`
        + (pct>=70?' This site is close to its storage limit. Export a backup now.':' Export a JSON backup before switching builds.')
        + persistNote;
    }catch{line.textContent='Save storage estimate is not available in this build.'}
  }
  document.addEventListener('click',event=>{
    if(event.target.closest?.('#titleOptions'))setTimeout(paintStorage,60);
  });
  document.addEventListener('toggle',event=>{
    if(event.target?.matches?.('.client-utilities')&&event.target.open)paintSaveMenu();
  },true);
  // Request persistent browser storage after the first completed save so long careers are not silently evicted.
  let persistAttempted=false,persistGranted=null;
  async function requestPersistentStorage(){
    if(shell?.isDesktop||persistAttempted||typeof navigator==='undefined')return;
    persistAttempted=true;
    try{
      if(typeof navigator.storage?.persisted==='function'){
        const already=await navigator.storage.persisted();
        if(already){persistGranted=true;return true}
      }
      if(typeof navigator.storage?.persist==='function'){
        persistGranted=!!(await navigator.storage.persist());
      }
    }catch{}
    return persistGranted;
  }
  // Warn once per session, while there is still room to export, rather than after a save has failed.
  let warned=false;
  async function warnIfNearlyFull(){
    if(warned||shell?.isDesktop)return;
    try{
      const est=await navigator.storage?.estimate?.();
      if(!est?.quota||!Number.isFinite(est.usage)||est.usage/est.quota<.8)return;
      warned=true;
      const status=document.querySelector('#saveStatus');
      if(status)status.textContent=`Browser storage for this site is nearly full (${fmt(est.usage)} of ${fmt(est.quota)}). Export a backup from Dynasty & Saves now.`;
    }catch{}
  }
  // Loading a checkpoint also reports "saved". Only ask for permission after a write.
  let writing=false;
  window.addEventListener('dynasty:save-status',event=>{
    const state=event.detail?.state;
    if(state==='saved'){
      if(writing)requestPersistentStorage();
      setTimeout(warnIfNearlyFull,400);
    }
    writing=state==='saving';
  });

  // ---- Desktop update notice (Electron shell only) ----
  if(!shell?.isDesktop)return;
  const parts=value=>String(value||'').replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0);
  const isNewer=(a,b)=>{for(let i=0;i<3;i++){if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0)}return false};
  async function check(){
    let current='';
    // APP_VERSION lives inside the app closure and is never visible here; the build stamps the version into the page.
    try{current=document.querySelector('[data-title-version]')?.textContent||''}catch{}
    if(!/^\d+\./.test(String(current).replace(/^v/i,'')))return;
    try{
      // The shell performs the request in the main process; a blocked update check
      // must never surface as a renderer console error.
      const data=await shell.latestRelease?.().catch(()=>null);
      const tag=data?.tag;
      if(!tag||!isNewer(parts(tag),parts(current)))return;
      const host=document.querySelector('#titleScreen');
      if(!host)return;
      let line=host.querySelector('#desktopUpdate');
      if(!line){
        line=document.createElement('p');line.id='desktopUpdate';line.className='desktop-update';
        const anchor=host.querySelector('[data-title-version]');
        (anchor?.parentElement||host).append(line);
      }
      line.replaceChildren();
      const button=document.createElement('button');
      button.type='button';button.className='desktop-update-link';
      button.textContent=`Call Sheet ${tag} is available — download`;
      button.addEventListener('click',()=>shell.openExternal(data.url||`https://github.com/MarkJRogers92/call-sheet/releases/tag/${tag}`));
      line.append(button);
    }catch{}
  }
  setTimeout(check,1200);
})();
