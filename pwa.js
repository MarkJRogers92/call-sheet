// v0.22 — installable, offline web build. On the web (http or https, never the desktop app or a file opened from
// disk) this registers the service worker that keeps the game and its art available without a connection. The game
// itself makes no network requests, so once it is cached it plays offline; saves were always on the device.
(function(){
  'use strict';
  if(typeof navigator==='undefined'||!('serviceWorker' in navigator))return;
  if(!/^https?:$/.test(location.protocol)||globalThis.DynastyDesktopShell?.isDesktop)return;
  let dismissed=false,reloading=false;
  function showUpdateBanner(worker){
    if(!worker||dismissed||typeof document==='undefined'||!document.body)return;
    if(document.getElementById('pwaUpdateBanner'))return;
    const banner=document.createElement('div');
    banner.id='pwaUpdateBanner';
    banner.className='pwa-update-banner';
    banner.setAttribute('role','status');
    banner.setAttribute('aria-live','polite');
    const text=document.createElement('span');
    text.textContent='A new Call Sheet update is ready.';
    const actions=document.createElement('div');
    actions.className='pwa-update-actions';
    const reload=document.createElement('button');
    reload.type='button';
    reload.className='pwa-update-reload';
    reload.textContent='Reload to update';
    reload.addEventListener('click',()=>{
      reload.disabled=true;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(reloading)return;
        reloading=true;
        location.reload();
      },{once:true});
      worker.postMessage({type:'SKIP_WAITING'});
    });
    const later=document.createElement('button');
    later.type='button';
    later.className='pwa-update-later';
    later.textContent='Later';
    later.addEventListener('click',()=>{
      dismissed=true;
      banner.remove();
    });
    actions.append(reload,later);
    banner.append(text,actions);
    document.body.append(banner);
  }
  function watchRegistration(reg){
    if(!reg)return;
    if(reg.waiting&&navigator.serviceWorker.controller)showUpdateBanner(reg.waiting);
    reg.addEventListener('updatefound',()=>{
      const worker=reg.installing;
      if(!worker)return;
      worker.addEventListener('statechange',()=>{
        if(worker.state==='installed'&&navigator.serviceWorker.controller){
          showUpdateBanner(reg.waiting||worker);
        }
      });
    });
  }
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').then(watchRegistration).catch(()=>{});
  });
})();
