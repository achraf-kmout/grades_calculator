const CACHE = 'calculatrice-notes-shell-v9';
const ASSETS = ['./','./index.html','./style.css?v=9','./app.js?v=9','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url,{cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('calculatrice-notes-shell-') && k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
 const r=event.request;
 if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 if(r.mode==='navigate'){
  event.respondWith(caches.open(CACHE).then(async cache=>{
   try {const response=await fetch(r,{cache:'no-cache'}); if(response.ok)return response;}catch{}
   return (await cache.match('./index.html')) || Response.error();
  }));return;
 }
 event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(r))||fetch(r)));
});
