"use strict";
const release="3.2.1b";
const prefix="ember-night-visitor-",bucket=prefix+release;
const root=new URL("./",self.registration.scope),partPrefix=new URL("road-",root).pathname;
self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
async function savedHome(){
  const all=(await caches.keys()).filter(n=>n.startsWith(prefix)&&n!==bucket).reverse();
  for(const name of [bucket,...all]){
    const ready=await caches.match(root.href,{cacheName:name});
    if(ready)return ready;
  }
}
async function home(request){
  const cached=await savedHome().catch(()=>null);
  const net=fetch(request,{cache:"no-cache"}).then(r=>r.ok?r:(cached||r)).catch(()=>cached||Response.error());
  if(!cached)return net;
  return Promise.race([net,new Promise(resolve=>setTimeout(()=>resolve(cached),3500))]);
}
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==root.origin)return;
 if(url.pathname===root.pathname||url.pathname===root.pathname+"index.html"){
   event.respondWith(home(req));return;
 }
 // Earlier clients did not read the cache directly. Keep them working while
 // a new release is being installed, without ever mixing encrypted versions.
 if(!url.pathname.startsWith(partPrefix)||req.cache==="reload")return;
 const id=/^([a-z0-9.-]+)-[0-9]+\.bin$/.exec(url.pathname.slice(partPrefix.length));
 if(id)event.respondWith(caches.match(url.href,{cacheName:prefix+id[1]}).then(hit=>hit||fetch(req)).catch(()=>fetch(req)));
});
