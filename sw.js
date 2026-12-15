const CACHE='amalona-universal-v6563-exchange-reconciliation',ASSETS=["./browser.js","./workspace-registry.js","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest","./vendor/local-crypto.js","./vendor/local-crypto-LICENSE.txt","./vendor/fflate-LICENSE.txt","./vendor/fflate.js","./vendor/pdf.mjs","./vendor/pdf.worker.mjs","./vendor/pdfjs-dist-LICENSE.txt"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 // All app files are available before this update takes control.
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('amalona-universal-')&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);
 if(u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope)||u.pathname.startsWith('/__/'))return;
 if(e.request.mode==='navigate'){
  // Check for a new worker on online navigation without mixing a new HTML
  // document with old JavaScript assets. The next launch uses the new cache.
  e.waitUntil(self.registration.update().catch(()=>{}));
  e.respondWith(caches.open(CACHE).then(c=>c.match('./index.html')).then(r=>r||fetch(e.request)));
  return;
 }
 const rel='./'+u.href.slice(self.registration.scope.length);
 if(ASSETS.includes(rel))e.respondWith(caches.open(CACHE).then(c=>c.match(rel)).then(r=>r||fetch(e.request)));
});
