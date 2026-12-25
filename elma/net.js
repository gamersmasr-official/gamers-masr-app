/* net.js — طبقة النقل بتاعة اللعب الأونلاين.
   اللعبة كلها بتتكلم مع window.NET وبس. النهاردة اللي تحت بيشتغل بـ PeerJS
   وسيرفر الإشارة المجاني بتاعهم. لو احتجنا نسيبهم (السيرفر وقع، أو اللعبة كبرت)،
   اللي بيتغير الملف ده وحده — نفس الدوال ونفس الأحداث، من غير ما نلمس اللعبة.

   العقد (contract):
     NET.supported()                     -> bool
     NET.makeCode(n)                     -> كود من حروف مش متلخبطة
     NET.host({code, onOpen, onJoin(peerId), onLeave(peerId), onData(peerId,msg), onError(type), onClose})
         -> {code, kind:'host', send(peerId,msg), sendAll(msg), close(), ready}
     NET.join({code, onOpen, onData(msg), onClose(), onError(type)})
         -> {code, kind:'client', send(msg), close()}
*/
(function(){
'use strict';

var PREFIX = 'gmasr-elma-';
var CODE_ABC = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789';   /* مفيش 0/O/1/I — الكود بيتقرا بالتليفون */
var CODE_LEN = 5;

/* ---------- سيرفرات الاتصال ----------
   STUN: بيقول للجهاز عنوانه الحقيقي على النت — كفاية لو الشبكة مفتوحة.
   RELAY (TURN): بيعدّي اللعب من سيرفر لما الاتصال المباشر يفشل، وده اللي
   محتاجينه على شبكات الموبايل اللي ورا NAT.
   عشان تحط relay: ضيف عنصر في RELAY بنفس الشكل ده وبس — مفيش أي حاجة
   تانية في اللعبة بتتغير:
     {urls:['turn:HOST:3478','turns:HOST:443'], username:'USER', credential:'PASS'}
   وتقدر تجربه من غير نشر بـ ?turn=USER:PASS@HOST:PORT في اللينك. */
var STUN = [
  {urls:'stun:stun.l.google.com:19302'},
  {urls:'stun:stun1.l.google.com:19302'}
];

/* relay شغال — حساب Metered المجاني (500 ميجا/شهر).
   ملاحظة مهمة: الكريدنشل دي مكتوبة في الملف، يعني أي حد يفتح اللعبة يقدر يقراها.
   الحماية الوحيدة هي حد الـ500 ميجا. لو الحساب كبر، الحل الصح سيرفر صغير بيطلع
   كريدنشل مؤقتة (REST API بتاع Metered) بدل ما نحطها هنا. */
var RELAY = [
  {
    urls: [
      'turn:global.relay.metered.ca:80',
      'turn:global.relay.metered.ca:443',
      'turn:global.relay.metered.ca:80?transport=tcp',
      'turns:global.relay.metered.ca:443?transport=tcp'
    ],
    username: 'd0df4144acc83fd2aecb3574',
    credential: 'xBuRWkCANxOiR8vc'
  }
];

function turnFromUrl(){
  var m = /[?&]turn=([^&]+)/.exec(location.search || '');
  if(!m) return null;
  var v = decodeURIComponent(m[1]);
  var at = v.lastIndexOf('@');
  var host = at >= 0 ? v.slice(at+1) : v;
  var cred = at >= 0 ? v.slice(0, at) : '';
  var ci = cred.indexOf(':');
  var user = ci >= 0 ? cred.slice(0, ci) : cred;
  var pass = ci >= 0 ? cred.slice(ci+1) : '';
  var urls = host.split(',').map(function(h){ return /^(turn|turns):/.test(h) ? h : 'turn:' + h; });
  return {urls: urls, username: user, credential: pass};
}

/* relay بيطلب بياناته وقت اللعب — كده الكريدنشل اللي في اللينك عمرها قصير،
   ومفيش باسورد ثابت محفوظ في الصفحة. لو الطلب فشل، اللعبة بتكمل بـSTUN عادي. */
var RELAY_FETCH = '';   /* مثال: https://APPNAME.metered.live/api/v1/turn/credentials?apiKey=KEY */
var relayCache = null;

function fetchRelay(cb){
  if(!RELAY_FETCH) return cb(null);
  if(relayCache) return cb(relayCache);
  var done = false;
  var finish = function(list){
    if(done) return;
    done = true;
    if(list && list.length){ relayCache = list; cb(list); }
    else cb(null);
  };
  var to = setTimeout(function(){ finish(null); }, 4000);
  try{
    fetch(RELAY_FETCH, {cache: 'no-store'})
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(list){ clearTimeout(to); finish(list); })
      .catch(function(){ clearTimeout(to); finish(null); });
  }catch(e){ clearTimeout(to); finish(null); }
}

function iceConfig(fetched){
  var extra = [];
  if(window.ELMA_RELAY && window.ELMA_RELAY.length) extra = extra.concat(window.ELMA_RELAY);
  if(fetched && fetched.length) extra = extra.concat(fetched);
  var fromUrl = turnFromUrl();
  if(fromUrl) extra.push(fromUrl);
  var cfg = {iceServers: STUN.concat(RELAY, extra)};
  /* ?ice=relay = نجبر الاتصال يعدّي من الـrelay بس (اختبار، أو تشخيص شبكة مقفولة) */
  if(/[?&]ice=relay\b/.test(location.search || '')) cfg.iceTransportPolicy = 'relay';
  return cfg;
}

function peerId(code){ return PREFIX + String(code||'').toUpperCase(); }

function makeCode(n){
  n = n || CODE_LEN;
  var s = '';
  for(var i=0;i<n;i++) s += CODE_ABC.charAt(Math.floor(Math.random()*CODE_ABC.length));
  return s;
}

function normCode(c){
  return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,CODE_LEN+1);
}

function supported(){
  return !!(window.Peer && window.RTCPeerConnection);
}

function host(opts){
  opts = opts || {};
  var code = normCode(opts.code) || makeCode();
  var peer = null, conns = {}, closed = false, ready = false;

  var api = {
    code: code, kind: 'host',
    get ready(){ return ready; },
    send: send, sendAll: sendAll, close: close, kick: kick, has: function(id){ return !!conns[id]; },
    pcs: []
  };

  function send(id, msg){
    var c = conns[id];
    if(!c || !c.open) return false;
    try{ c.send(msg); return true; }catch(e){ return false; }
  }
  function sendAll(msg){
    var n = 0;
    for(var id in conns){ if(conns[id].open){ try{ conns[id].send(msg); n++; }catch(e){} } }
    return n;
  }
  function kick(id){
    var c = conns[id];
    if(!c) return;
    try{ c.close(); }catch(e){}
    delete conns[id];
  }
  function close(){
    closed = true;
    for(var id in conns){ try{ conns[id].close(); }catch(e){} }
    conns = {};
    try{ peer.destroy(); }catch(e){}
    peer = null;
  }

  function boot(){
    fetchRelay(function(fetched){
      startPeer(iceConfig(fetched));
    });
  }

  function startPeer(cfg){
    try{
      peer = new Peer(peerId(code), {config: cfg, debug: 0});
    }catch(e){
      opts.onError && opts.onError('init');
      return;
    }
    peer.on('open', function(){
      ready = true;
      opts.onOpen && opts.onOpen(code);
    });
    peer.on('connection', function(conn){
      conns[conn.peer] = conn;
      conn.on('open', function(){
        if(conn.peerConnection && api.pcs.indexOf(conn.peerConnection) < 0) api.pcs.push(conn.peerConnection);
        opts.onJoin && opts.onJoin(conn.peer);
      });
      conn.on('data', function(msg){
        opts.onData && opts.onData(conn.peer, msg);
      });
      conn.on('close', function(){
        if(conns[conn.peer] === conn) delete conns[conn.peer];
        opts.onLeave && opts.onLeave(conn.peer);
      });
      conn.on('error', function(){
        if(conns[conn.peer] === conn) delete conns[conn.peer];
        opts.onLeave && opts.onLeave(conn.peer);
      });
    });
    peer.on('disconnected', function(){
      /* قناة الإشارة وقعت — الاتصالات القايمة بتفضل شغالة، بس بنحاول نرجعها */
      if(closed) return;
      try{ peer.reconnect(); }catch(e){}
    });
    peer.on('error', function(e){
      var t = (e && e.type) || 'error';
      if(t === 'peer-unavailable') return;   /* حد جرب يدخل ومش لاقي — مش مشكلة المضيف */
      opts.onError && opts.onError(t, e);
    });
  }

  boot();
  return api;
}

function join(opts){
  opts = opts || {};
  var code = normCode(opts.code);
  var peer = null, conn = null, closed = false, open = false;

  var api = {
    code: code, kind: 'client',
    get ready(){ return open; },
    pcs: [],
    send: function(msg){
      if(!conn || !conn.open) return false;
      try{ conn.send(msg); return true; }catch(e){ return false; }
    },
    close: function(){
      closed = true;
      try{ conn && conn.close(); }catch(e){}
      try{ peer && peer.destroy(); }catch(e){}
      conn = null; peer = null;
    }
  };

  function startPeer(cfg){
    try{
      peer = new Peer(null, {config: cfg, debug: 0});
    }catch(e){
      setTimeout(function(){ opts.onError && opts.onError('init'); }, 0);
      return;
    }
    peer.on('open', function(){
      if(closed) return;
      conn = peer.connect(peerId(code), {reliable: true, serialization: 'json'});
      conn.on('open', function(){
        open = true;
        if(conn.peerConnection && api.pcs.indexOf(conn.peerConnection) < 0) api.pcs.push(conn.peerConnection);
        opts.onOpen && opts.onOpen();
      });
      conn.on('data', function(msg){ opts.onData && opts.onData(msg); });
      conn.on('close', function(){
        open = false;
        if(!closed) opts.onClose && opts.onClose();
      });
      conn.on('error', function(e){
        open = false;
        if(!closed) opts.onError && opts.onError((e && e.type) || 'conn', e);
      });
    });
    peer.on('error', function(e){
      var t = (e && e.type) || 'error';
      if(closed) return;
      if(t === 'peer-unavailable'){
        open = false;
        opts.onError && opts.onError('no-room', e);
        return;
      }
      opts.onError && opts.onError(t, e);
    });
  }

  fetchRelay(function(fetched){ startPeer(iceConfig(fetched)); });

  return api;
}

window.NET = {
  supported: supported,
  iceConfig: iceConfig,
  stun: STUN,
  relay: RELAY,
  makeCode: makeCode,
  normCode: normCode,
  host: host,
  join: join,
  peerId: peerId
};
})();
