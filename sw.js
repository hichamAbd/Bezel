/* ============================================================
   Bezel — service worker. Makes the launcher work offline once it
   has been opened, and lets "Check updates" pull a fresh copy.
   Strategy: cache-first for the app shell, revalidate in the
   background (stale-while-revalidate). The cache name carries the
   version so a bumped build replaces the old cache cleanly.
   ============================================================ */

const CACHE = 'bezel-v0.2.0';
const DEVICES = ['xbox','switch2','shield','ps5','ps4','appletv','firetv','chromecast',
                 'bluray','pc','receiver','retro','cable','generic'];
const PICTURES = DEVICES.flatMap(k => [`./img/devices/${k}.webp`, `./img/devices/${k}-bg.webp`]);
const SHELL = [
  ...PICTURES,
  './',
  './index.html',
  './css/bezel.css',
  './js/app.js',
  './js/nav.js',
  './js/storage.js',
  './js/capabilities.js',
  './js/icons.js',
  './js/themes.js',
  './js/update.js',
  './js/version.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './version.json',
];

self.addEventListener('install', (e)=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})));
});

self.addEventListener('activate', (e)=>{
  e.waitUntil((async ()=>{
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('bezel-') && k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e)=>{
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;  // never touch outside origins

  // version.json always tries network first so update checks are accurate
  if(url.pathname.endsWith('version.json')){
    e.respondWith(fetch(req).catch(()=>caches.match(req)));
    return;
  }

  e.respondWith((async ()=>{
    const cached = await caches.match(req);
    const network = fetch(req).then(res=>{
      if(res && res.ok){ caches.open(CACHE).then(c=>c.put(req, res.clone())); }
      return res;
    }).catch(()=>null);
    return cached || network || new Response('', {status:504});
  })());
});
