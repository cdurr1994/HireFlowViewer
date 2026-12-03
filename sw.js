/* Cache only viewer program assets; never imported snapshots or arbitrary URLs. */
'use strict';
const CACHE='hireflow-viewer-0.1.0';
const FILES=['./','./index.html','./style.css','./viewer.js','./snapshot.js','./manifest.webmanifest','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png'];
const allowed=new Set(FILES.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES.map(x=>new Request(new URL(x,self.registration.scope),{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('hireflow-viewer-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const {request}=event;
 if(request.method!=='GET'||!allowed.has(request.url)){event.respondWith(new Response('Offline viewer: network request denied.',{status:403}));return;}
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(request,{ignoreVary:true})||new Response('Viewer asset unavailable. Reinstall from the approved host.',{status:503});})());
});
