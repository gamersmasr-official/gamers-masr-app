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

/* STUN عام بس — مفيش TURN، يعني شبكات مقفولة قوي ممكن ما تعرفش توصل */
var ICE = {iceServers:[
  {urls:'stun:stun.l.google.com:19302'},
  {urls:'stun:stun1.l.google.com:19302'}
]};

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
    send: send, sendAll: sendAll, close: close, kick: kick, has: function(id){ return !!conns[id]; }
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
    try{
      peer = new Peer(peerId(code), {config: ICE, debug: 0});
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

  try{
    peer = new Peer(null, {config: ICE, debug: 0});
  }catch(e){
    setTimeout(function(){ opts.onError && opts.onError('init'); }, 0);
    return api;
  }

  peer.on('open', function(){
    if(closed) return;
    conn = peer.connect(peerId(code), {reliable: true, serialization: 'json'});
    conn.on('open', function(){
      open = true;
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

  return api;
}

window.NET = {
  supported: supported,
  makeCode: makeCode,
  normCode: normCode,
  host: host,
  join: join,
  peerId: peerId
};
})();
