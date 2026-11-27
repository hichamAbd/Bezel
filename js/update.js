/* ============================================================
   Bezel — update check against your own GitHub.
   The UI is served from GitHub Pages and cached for offline, so an
   "update" = your newest files are already deployed; applying just
   clears the cache and reloads to pull them. No PC, no reinstall.

   We only ever fetch same-origin ./version.json, which keeps the
   Content-Security-Policy tight (connect-src 'self'). That file lives
   next to the app on your Pages site, i.e. on GitHub.
   ============================================================ */

import { BEZEL_VERSION } from './version.js';

function cmp(a, b){
  const pa = String(a).split('.').map(n=>parseInt(n,10)||0);
  const pb = String(b).split('.').map(n=>parseInt(n,10)||0);
  for(let i=0;i<3;i++){ if((pa[i]||0) > (pb[i]||0)) return 1; if((pa[i]||0) < (pb[i]||0)) return -1; }
  return 0;
}

export const Updater = {
  local: BEZEL_VERSION,

  async check(){
    if(typeof navigator !== 'undefined' && navigator.onLine === false){
      return { status:'offline', local:this.local };
    }
    try{
      const res = await fetch('./version.json?ts=' + Date.now(), { cache:'no-store' });
      if(!res.ok) throw new Error('http '+res.status);
      const data = await res.json();
      const remote = data.version || '0.0.0';
      const newer = cmp(remote, this.local) > 0;
      return {
        status: newer ? 'available' : 'current',
        local: this.local,
        remote,
        notes: Array.isArray(data.notes) ? data.notes : [],
        date: data.date || null,
      };
    }catch(e){
      return { status:'error', local:this.local, error:String(e) };
    }
  },

  // Clear caches so the service worker refetches the newest files, then reload.
  async apply(){
    try{
      if('caches' in window){
        const keys = await caches.keys();
        await Promise.all(keys.filter(k=>k.startsWith('bezel-')).map(k=>caches.delete(k)));
      }
      if('serviceWorker' in navigator){
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r=>r.update().catch(()=>{})));
      }
    }catch(e){ /* best effort */ }
    location.reload();
  },
};
