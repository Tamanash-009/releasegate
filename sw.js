const cacheName='releasegate-shell-v1';
const assets=['./','./index.html','./styles.css','./app.js','./lib/checks.mjs','./manifest.webmanifest','./icons/logo.svg','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('releasegate-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
  if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return}
  if(!assets.some(a=>new URL(a,self.registration.scope).href===req.url))return;
  event.respondWith(caches.match(req).then(c=>c||fetch(req)));
});
