// The installed web game can update at the main menu. Never reload a game
// automatically when another tab takes an update.
(function(){
  'use strict';
  if(typeof navigator==='undefined'||!('serviceWorker' in navigator))return;
  if(!/^https?:$/.test(location.protocol)||globalThis.DynastyDesktopShell?.isDesktop)return;
  const sw=navigator.serviceWorker;
  function watchRegistration(reg){
    const menu=document.getElementById('titleMainMenu');
    if(!menu)return;
    let dismissed=null,requested=null,timer;
    const banner=document.createElement('div');
    banner.id='pwaUpdateBanner';
    banner.className='pwa-update-banner';
    const text=document.createElement('span');
    text.setAttribute('role','status');
    const actions=document.createElement('div');
    actions.className='pwa-update-actions';
    const reload=document.createElement('button');
    reload.type='button';
    reload.className='pwa-update-reload';
    reload.textContent='Reload to update';
    const later=document.createElement('button');
    later.type='button';
    later.className='pwa-update-later';
    later.textContent='Later';
    actions.append(reload,later);
    banner.append(text,actions);

    function safeToReload(){
      return !menu.hidden&&!document.getElementById('titleScreen')?.hidden
        &&!document.querySelector('dialog[open],#cardGameDay')
        &&window.DynastySessionStatus?.canReload()===true;
    }
    function reset(){
      clearTimeout(timer);
      requested=null;
      reload.disabled=false;
    }
    function refresh(){
      if(requested)return;
      if(!reg.waiting||reg.waiting===dismissed||!sw.controller){banner.remove();return}
      text.textContent='A Call Sheet update is ready.';
      if(!banner.isConnected)menu.append(banner);
    }
    function retry(){
      reset();
      refresh();
      text.textContent='Update delayed. Try again or reopen the game later.';
    }
    reload.addEventListener('click',()=>{
      if(!safeToReload()){
        text.textContent='Finish saving your dynasty before updating.';
        return;
      }
      requested=reg.waiting;
      if(!requested){refresh();return}
      reload.disabled=true;
      text.textContent='Updating Call Sheet…';
      timer=setTimeout(retry,10000);
      try{requested.postMessage({type:'SKIP_WAITING'})}catch{retry()}
    });
    later.addEventListener('click',()=>{
      dismissed=reg.waiting;
      reset();
      banner.remove();
      menu.querySelector('button:not([hidden]):enabled')?.focus();
    });
    window.addEventListener('dynasty:save-status',event=>{
      if(banner.isConnected&&event.detail?.state==='saved')refresh();
    });
    sw.addEventListener('controllerchange',()=>{
      const accepted=requested&&sw.controller===requested;
      reset();
      if(accepted&&safeToReload())location.reload();
      else refresh();
    });
    // Registration can resolve while a download is already in progress.
    function watchInstall(){
      reg.installing?.addEventListener('statechange',refresh);
      refresh();
    }
    reg.addEventListener('updatefound',watchInstall);
    watchInstall();
  }
  window.addEventListener('load',()=>{
    sw.register('sw.js').then(watchRegistration).catch(()=>{});
  });
})();
