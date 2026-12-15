const CACHE = 'veta-profunda-campamento-1';
const ESSENTIAL = ['./index.html','./valley.css','./valley.mjs','./valley-render.mjs','./world.mjs','./camp.mjs','./landscape.mjs','./campsite-view.mjs','./assets/valley-models.json','./assets/camp-models.json','./pwa.js','./manifest.webmanifest','./assets/app-192.png'];
const CLASSIC = ['./classic.html','./style.css','./game.js','./engine.mjs',...['mine.webp','mine-copper.webp','mine-silver.webp','mine-crystal.webp','mine-geode.webp','ore-copper.webp','ore-silver.webp','ore-crystal.webp','ore-geode.webp','cart.webp','drill.webp','elevator.webp','app-180.png','app-512.png','app-maskable.png'].map(x=>'./assets/'+x)];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache=await caches.open(CACHE);
    await cache.addAll(ESSENTIAL);
    await Promise.allSettled(CLASSIC.map(path=>cache.add(path)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('veta-profunda-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const path=new URL(request.url).pathname;
    const loc='./'+path.slice(new URL(self.registration.scope).pathname.length);
    if(request.mode!=='navigate'&&ESSENTIAL.includes(loc))return await cache.match(loc)||fetch(request);
    if(request.mode==='navigate'){
      const classic=path.endsWith('/classic.html');
      try{
        const response=await fetch(request,{cache:'no-cache'});
        if(response.ok)await cache.put(classic?'./classic.html':'./index.html',response.clone());
        return response;
      }catch{return await cache.match(classic?'./classic.html':'./index.html')||Response.error()}
    }
    const cached=await cache.match(request);if(cached)return cached;
    try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response}
    catch{return Response.error()}
  })());
});
