/* Gamers Masr offline service worker */
var CACHE="gm-v3-23";
var SHELL=["./","./index.html","./v.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./offline.html","./data/covers.json"];
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL).catch(function(){})}).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){if(k!==CACHE)return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  var req=e.request;
  if(req.method!=="GET")return;
  var url=new URL(req.url);
  if(url.origin!==location.origin)return;                 /* never touch third-party (fonts, firebase) */
  if(/firebase-messaging-sw|\.mp4$/.test(url.pathname))return;
  if(req.mode==="navigate"){
    e.respondWith(fetch(req).then(function(r){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(req,cp)});return r})
      .catch(function(){return caches.match(req).then(function(m){return m||caches.match("./index.html").then(function(i){return i||caches.match("./offline.html")})})}));
    return;
  }
  if(/\/data\/.*\.json$/.test(url.pathname)||/\/covers\//.test(url.pathname)||/\.(webp|jpg|png|css|js)$/.test(url.pathname)){
    e.respondWith(caches.match(req).then(function(m){
      var net=fetch(req).then(function(r){if(r&&r.status===200){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(req,cp)})}return r}).catch(function(){return m});
      return m||net;
    }));
  }
});
