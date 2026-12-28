"use strict";
const release="3.2.1b", bucket="ember-night-visitor-"+release;
const root=new URL("./",self.registration.scope), pathStart=new URL("road-"+release+"-",root).pathname;
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const store=await caches.open(bucket);
 const page=await fetch(root,{cache:"reload",credentials:"omit"});
 if(!page.ok||!(await page.clone().text()).includes("release-"+release))throw Error("version");
 await store.put(root,page);
 await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 await self.clients.claim();
 const all=await caches.keys();
 await Promise.all(all.filter(n=>n.startsWith("ember-night-visitor-")&&n!==bucket).map(n=>caches.delete(n)));
})()));
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==root.origin)return;
 if(url.pathname.startsWith(pathStart)&&/^\d+\.bin$/.test(url.pathname.slice(pathStart.length))) {
   const payload=new URL(url.pathname,root);
   event.respondWith((async()=>{
    const c=await caches.open(bucket);
    const stored=await c.match(payload);
    if(stored&&event.request.cache!=="reload")return stored;
    const response=await fetch(event.request);
    if(response.ok)await c.put(payload,response.clone()).catch(()=>{});
    return response;
   })());
 }else if(url.pathname===root.pathname||url.pathname===root.pathname+"index.html"){
   event.respondWith((async()=>{
    const c=await caches.open(bucket);
    try{return await fetch(event.request,{cache:"no-cache",signal:AbortSignal.timeout(4500)}).then(r=>{if(!r.ok)throw Error("offline");return r})}
    catch{return await c.match(root)||Response.error()}
   })());
 }
});
