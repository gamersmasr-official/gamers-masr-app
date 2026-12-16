/* online.js — اللمة أونلاين: قعدة بكود، لاعب واحد مضيف بيحكم، والباقي بيلعبوا معاه.
   كل اللعبة بتتكلم مع NET (طبقة النقل) — مفيش PeerJS هنا خالص.
   المضيف بس هو اللي عنده الحالة الكاملة. اللاعيبة بتبعت أفعال وبتستقبل حالتها هي بس. */
(function(){
'use strict';

var VER      = 1;
var GRACE_MS = 45000;   /* مهلة الرجوع لنفس المقعد */
var AUTO_MS  = 8000;    /* دوره ومش موجود؟ نلعب عنه بدل ما القعدة تقف */
var PING_MS  = 3000;
var DEAD_MS  = 14000;   /* سكوت أطول من كده = الاتصال وقع */
var MAXP     = 4;

var U = {
  screen: 'home',       /* home | hostsetup | join | room | game | end */
  role: null,           /* host | client */
  code: '',
  me: {seat:-1, token:'', name:''},
  game: null,           /* metkato | quiz */
  st: null,             /* آخر snapshot */
  net: null,
  err: '',
  note: '',
  skew: 0,              /* Date.now() - ساعة المضيف */
  ui: {sheet:null, ci:-1, target:false, swap:null},
  busy: false,
  waiting: '',
  lastPing: 0,
  pong: 0,
  pings: 0,
  seen: 0
};

var H = {
  code: '', game: 'quiz',
  players: [],          /* {seat,name,token,peer,conn,connected,cpu,goneAt,autoAt} */
  phase: 'lobby',       /* lobby | play | end */
  loop: null,
  sig: '',
  peekFor: -1,
  qz: null,             /* حالة تمريرة على المضيف */
  booted: false
};

var app = null, root = null, timerId = null, pingId = null, drawId = null;

function $(id){ return document.getElementById(id); }
function esc(s){
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function now(){ return Date.now(); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
function num(n){
  /* نفس أرقام اللعبة الأصلية (1 2 3) — العربي-هندي في اللعبة كان بيتلخبط: ٥ بتتقرا ٠ */
  return String(n);
}
function sfx(kind){
  try{
    if(!window.SND) return;
    if(kind==='tap') SND.btn();
    else if(kind==='good') SND.support();
    else if(kind==='bad') SND.punishOnMe();
    else if(kind==='win') SND.win();
    else if(kind==='tick') SND.tick();
  }catch(e){}
}

/* ---------- التوكن بتاع المقعد: بيخلي اللاعب يرجع لمقعده ---------- */
function tokKey(code){ return 'elma_seat_' + code; }
function saveSeat(code, seat, token, name){
  try{ localStorage.setItem(tokKey(code), JSON.stringify({seat:seat, token:token, name:name})); }catch(e){}
}
function loadSeat(code){
  try{
    var raw = localStorage.getItem(tokKey(code));
    if(!raw) return null;
    var o = JSON.parse(raw);
    return (o && o.token) ? o : null;
  }catch(e){ return null; }
}
function newToken(){
  var s = '';
  for(var i=0;i<10;i++) s += 'abcdefghjkmnpqrstuvwxyz23456789'.charAt(Math.floor(Math.random()*31));
  return s;
}

/* ---------- الشاشة ---------- */
function overlay(){
  if(root) return root;
  root = document.createElement('div');
  root.id = 'online';
  root.className = 'onl';
  document.body.appendChild(root);
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  return root;
}
function openOverlay(){
  overlay().classList.add('on');
  window.MK_ACTIVE = false;            /* عشان محرك الميركاتو ما يرسمش تحت */
  document.getElementById('shell').classList.add('onl-on');
}
function closeOverlay(){
  if(root) root.classList.remove('on');
  document.getElementById('shell').classList.remove('onl-on');
  try{ history.replaceState(null,'',location.pathname + location.search); }catch(e){}
}
function paint(){
  if(!root) return;
  var a = document.activeElement, keep = (a && a.id && root.contains(a)) ? a.id : '';
  var pos = null;
  if(keep){ try{ pos = a.selectionStart; }catch(e){} }
  root.innerHTML = view();
  if(keep){
    var n = document.getElementById(keep);
    if(n){ try{ n.focus(); if(pos != null) n.setSelectionRange(pos,pos); }catch(e){} }
  }
}
function go(screen){
  U.screen = screen;
  U.err = '';
  paint();
}

/* ---------- واجهات القعدة ---------- */
function view(){
  if(U.screen==='home')      return homeView();
  if(U.screen==='hostsetup') return hostSetupView();
  if(U.screen==='join')      return joinView();
  if(U.screen==='room')      return roomView();
  if(U.screen==='game')      return gameView();
  if(U.screen==='end')       return endView();
  if(U.screen==='lost')      return lostView();
  if(U.screen==='hostgone')  return hostGoneView();
  return homeView();
}

function head(title, back){
  return '<div class="onlbar">' +
    (back ? '<button class="onlback" data-o="back">‹</button>' : '<span class="onlback ghost"></span>') +
    '<span class="onltitle">'+esc(title)+'</span>' +
    '<span class="onlback ghost"></span></div>';
}

function homeView(){
  return '<div class="onlwrap">' +
    '<div class="onlhero"><span class="onlmark">اللمة</span>' +
      '<span class="onlsub">قعدة أونلاين · من ٢ لـ ٤ لاعبين</span></div>' +
    '<div class="onlcard">' +
      '<div class="onlh">افتح قعدة</div>' +
      '<div class="onlp">هتاخد كود قصير، ابعته لأصحابك، وهم يدخلوا بيه من موبايلاتهم.</div>' +
      '<button class="btn primary" data-o="host">افتح قعدة</button>' +
    '</div>' +
    '<div class="onlcard">' +
      '<div class="onlh">ادخل بكود</div>' +
      '<input class="onlinput code" id="onlcode" inputmode="latin" autocapitalize="characters" ' +
        'autocomplete="off" spellcheck="false" maxlength="5" placeholder="اكتب الكود">' +
      '<button class="btn ghost" data-o="join">ادخل القعدة</button>' +
    '</div>' +
    (U.err ? '<div class="onlerr">'+esc(U.err)+'</div>' : '') +
    '<div class="onlfoot">من غير حساب ولا تسجيل. اللعب بين الموبايلات على طول.</div>' +
  '</div>';
}

function hostSetupView(){
  var name = U.me.name || '';
  return '<div class="onlwrap">' + head('قعدة جديدة', true) +
    '<div class="onlcard">' +
      '<div class="onlh">اسمك</div>' +
      '<input class="onlinput" id="onlname" maxlength="14" autocomplete="off" placeholder="اسمك" value="'+esc(name)+'">' +
    '</div>' +
    '<div class="onlcard">' +
      '<div class="onlh">اختار اللعبة</div>' +
      '<button class="onlgame mk" data-o="pick" data-g="metkato"><span>🃏</span><b>الميركاتو</b><i>كروت · ٣ جولات · ٥ دقايق</i></button>' +
      '<button class="onlgame qz" data-o="pick" data-g="quiz"><span>⚽</span><b>تمريرة</b><i>٩ ألوان · ٩ أسئلة</i></button>' +
    '</div>' +
    (U.err ? '<div class="onlerr">'+esc(U.err)+'</div>' : '') +
  '</div>';
}

function joinView(){
  var code = U.code || '';
  return '<div class="onlwrap">' + head('ادخل قعدة', true) +
    '<div class="onlcard">' +
      '<div class="onlh">الكود</div>' +
      '<input class="onlinput code" id="onlcode" inputmode="latin" autocapitalize="characters" ' +
        'autocomplete="off" spellcheck="false" maxlength="5" placeholder="مثال: K7M2Q" value="'+esc(code)+'">' +
      '<div class="onlh" style="margin-top:14px">اسمك</div>' +
      '<input class="onlinput" id="onlname" maxlength="14" autocomplete="off" placeholder="اسمك" value="'+esc(U.me.name||'')+'">' +
      '<button class="btn primary" data-o="dojoin">ادخل</button>' +
    '</div>' +
    (U.err ? '<div class="onlerr">'+esc(U.err)+'</div>' : '') +
    '<div class="onlfoot">الكود ٥ حروف. لو مش معاك، اسأل اللي فتح القعدة.</div>' +
  '</div>';
}

function seatDots(p){
  return '<i class="onldot'+(p.connected?' on':'')+(p.cpu?' cpu':'')+'"></i>';
}

function roomView(){
  var isHost = U.role === 'host';
  var players = U.room ? U.room.players : [];
  var canStart = isHost && players.filter(function(p){ return p.connected && !p.cpu; }).length >= 2;
  var list = players.map(function(p){
    var me = p.seat === U.me.seat;
    return '<div class="onlseat'+(me?' me':'')+'">' +
      '<span class="onlnum">'+num(p.seat+1)+'</span>' +
      '<span class="onlnm">'+esc(p.name)+'</span>' +
      (p.host ? '<span class="onlcrown">👑</span>' : '') +
      (p.cpu ? '<span class="onltag">كمبيوتر</span>' : (p.connected ? '' : '<span class="onltag wait">بيحاول يرجع</span>')) +
      seatDots(p) + '</div>';
  }).join('');
  var gameName = U.game === 'metkato' ? 'الميركاتو' : 'تمريرة';
  return '<div class="onlwrap">' + head('القعدة', false) +
    '<div class="onlcode">' +
      '<div class="onlcodelbl">كود القعدة — '+esc(gameName)+'</div>' +
      '<div class="onlcodeval">'+esc(U.code)+'</div>' +
      '<div class="onlcoderow">' +
        '<button class="btn ghost sm" data-o="copy">انسخ اللينك</button>' +
        '<button class="btn ghost sm" data-o="share">شارك</button>' +
      '</div>' +
    '</div>' +
    '<div class="onlcard">' +
      '<div class="onlh">اللاعيبة ('+num(players.length)+'/'+num(MAXP)+')</div>' +
      '<div class="onlseats">'+list+'</div>' +
    '</div>' +
    '<div class="onlcard">' +
      '<div class="onlh">اسمك في القعدة</div>' +
      '<input class="onlinput" id="onlname" maxlength="14" autocomplete="off" value="'+esc(U.me.name||'')+'">' +
    '</div>' +
    (isHost
      ? '<button class="btn primary" data-o="start"'+(canStart?'':' disabled')+'>ابدأ الماتش</button>' +
        (canStart ? '' : '<div class="onlfoot">محتاج لاعب تاني على الأقل.</div>')
      : '<div class="onlwait">استنى المضيف يبدأ…</div>') +
    '<div class="onltest">' +
      '<button class="onltestbtn" data-o="ping">اختبار الاتصال</button>' +
      '<span class="onltestout">'+(U.pings ? 'وصل '+num(U.pings)+' رسالة · آخر رد '+num(U.pong)+'ms' : 'لسه مفيش رسايل')+'</span>' +
    '</div>' +
    (U.err ? '<div class="onlerr">'+esc(U.err)+'</div>' : '') +
  '</div>';
}

/* ---------- المشاركة ---------- */
function shareLink(){
  return location.origin + location.pathname + '#online=' + U.code;
}
function doCopy(){
  var link = shareLink();
  var done = function(){ U.note = 'اللينك اتنسخ'; paint(); setTimeout(function(){ U.note=''; paint(); }, 1600); };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(link).then(done, function(){ fallbackCopy(link, done); });
  } else fallbackCopy(link, done);
}
function fallbackCopy(text, done){
  try{
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  }catch(e){ U.note = text; paint(); }
}
function doShare(){
  var link = shareLink();
  if(navigator.share){
    navigator.share({title:'اللمة', text:'قعدة اللمة — الكود ' + U.code, url: link}).catch(function(){});
  } else doCopy();
}

/* =========================================================
   المضيف — هو اللي بيمسك الحالة الكاملة ويبعت لكل واحد حالته
   ========================================================= */
function errText(t){
  if(t==='no-room') return 'مفيش قعدة بالكود ده. اتأكد من الحروف.';
  if(t==='unavailable-id') return 'الكود اتحجز في نفس اللحظة. بنجرب كود تاني.';
  if(t==='network' || t==='server-error' || t==='socket-error') return 'سيرفر التوصيل مش راضي يرد. جرب تاني بعد شوية.';
  if(t==='browser-incompatible') return 'المتصفح ده مش بيدعم اللعب أونلاين.';
  if(t==='init') return 'المتصفح مش قادر يفتح اتصال.';
  return 'حصلت مشكلة في الاتصال. جرب تاني.';
}

function startHost(game){
  U.game = game;
  U.role = 'host';
  U.me.seat = 0;
  U.me.token = newToken();
  U.st = null; U.room = null; U.err = '';
  H.game = game; H.players = []; H.phase = 'lobby'; H.qz = null; H.sig = ''; H.peekFor = -1;
  var nm = (U.me.name||'').trim() || 'المضيف';
  U.me.name = nm;
  H.players.push({seat:0,name:nm,token:U.me.token,peer:null,connected:true,cpu:false,goneAt:0,autoAt:0});

  function attempt(n){
    U.waiting = 'بنفتح القعدة…';
    go('room');
    var code = NET.makeCode();
    U.code = code;
    U.net = NET.host({
      code: code,
      onOpen: function(c){
        U.waiting = '';
        U.code = c;
        saveSeat(c, 0, U.me.token, U.me.name);
        U.room = lobbyRoom();
        paint();
        startHostLoop();
      },
      onJoin: function(){ /* بنستنى hello عشان نعرف المقعد */ },
      onLeave: function(id){ hostPeerLeft(id); },
      onData: function(id,msg){ hostData(id,msg); },
      onError: function(t){
        if(t==='unavailable-id' && n<3){
          try{ U.net.close(); }catch(e){}
          setTimeout(function(){ attempt(n+1); }, 400);
          return;
        }
        U.err = errText(t); paint();
      },
      onClose: function(){}
    });
  }
  attempt(0);
}

function seatOfPeer(id){
  for(var i=0;i<H.players.length;i++) if(H.players[i].peer === id) return H.players[i];
  return null;
}
function hostPlayer(seat){
  for(var i=0;i<H.players.length;i++) if(H.players[i].seat === seat) return H.players[i];
  return null;
}
function lobbyRoom(){
  return {
    code: U.code, game: H.game,
    players: H.players.map(function(p){
      return {seat:p.seat, name:p.name, host:p.seat===0, connected:p.connected, cpu:p.cpu};
    })
  };
}

function hostData(peer, msg){
  if(!msg || !msg.t) return;
  if(msg.t === 'hello'){
    hostHello(peer, msg);
    return;
  }
  var p = seatOfPeer(peer);
  if(!p) return;
  if(msg.t === 'ping'){ U.net.send(peer, {t:'pong', ts: msg.ts}); return; }
  if(msg.t === 'pong'){ U.pong = now() - (msg.ts||now()); U.pings++; paint(); return; }
  if(msg.t === 'name'){
    var nm = String(msg.name||'').trim().slice(0,14);
    if(nm) p.name = nm;
    if(p.seat === 0) U.me.name = nm;
    return;
  }
  if(msg.t === 'act'){ hostAct(p.seat, msg.a || {}); return; }
  if(msg.t === 'bye'){ p.connected = false; p.peer = null; p.goneAt = now(); }
}

function hostAct(seat, a){
  if(H.game === 'metkato') mkHostAct(seat, a);
  else qzHostAct(seat, a);
  hostPush(true);
}

function hostHello(peer, msg){
  var token = String(msg.token||'');
  var nm = String(msg.name||'').trim().slice(0,14);
  var p = null;
  for(var i=0;i<H.players.length;i++) if(token && H.players[i].token === token) p = H.players[i];

  if(p){
    /* رجع لنفس مقعده */
    if(p.peer && p.peer !== peer) U.net.kick(p.peer);
    p.peer = peer; p.connected = true; p.cpu = false; p.goneAt = 0; p.autoAt = 0;
    if(nm && !p.cpu) p.name = nm;
  } else {
    if(H.phase !== 'lobby'){ U.net.send(peer, {t:'deny', reason:'running'}); U.net.kick(peer); return; }
    if(H.players.length >= MAXP){ U.net.send(peer, {t:'deny', reason:'full'}); U.net.kick(peer); return; }
    var used = {}, seat = 0;
    H.players.forEach(function(x){ used[x.seat] = 1; });
    while(used[seat]) seat++;
    p = {seat:seat, name: nm || ('لاعب ' + (H.players.length+1)), token: token || newToken(),
         peer: peer, connected: true, cpu: false, goneAt: 0, autoAt: 0};
    H.players.push(p);
    H.players.sort(function(a,b){ return a.seat - b.seat; });
  }
  U.net.send(peer, {t:'welcome', seat:p.seat, token:p.token, code:U.code, game:H.game, ver:VER});
  hostPush(true);
}

function hostPeerLeft(peer){
  var p = seatOfPeer(peer);
  if(!p) return;
  p.connected = false; p.peer = null; p.goneAt = now(); p.autoAt = 0;
  if(H.phase === 'lobby'){
    /* في اللوبي، اللي خرج بنشيل مقعده خلاص */
    H.players = H.players.filter(function(x){ return x.seat !== p.seat || x.seat === 0; });
  }
  hostPush(true);
}

/* ---------- نبض القعدة: مين لسه معانا ومين دوره ---------- */
function startHostLoop(){
  if(H.loop) clearInterval(H.loop);
  H.loop = setInterval(function(){
    if(H.phase === 'play' && H.game === 'metakto') {}
    if(H.phase === 'play' && H.game === 'metkato' && window.MK && MK.resume) MK.resume();
    hostGrace();
    hostPush(false);
  }, 350);
}

function hostGrace(){
  if(H.phase !== 'play') return;
  var t = now();
  H.players.forEach(function(p){
    if(p.connected || p.cpu) return;
    if(p.goneAt && t - p.goneAt > GRACE_MS){
      p.cpu = true;                      /* المقعد اتحول للكمبيوتر بدل ما القعدة تقف */
      p.autoAt = 0;
    }
  });
  /* دور حد مش موجود: نلعب عنه بدل ما نستنى */
  var turn = currentTurnSeat();
  if(turn < 0) return;
  var p = hostPlayer(turn);
  if(!p || p.connected || p.cpu){ if(p) p.autoAt = 0; return; }
  if(!p.autoAt) p.autoAt = t;
  if(t - p.autoAt > AUTO_MS){ p.autoAt = 0; autoPlayFor(turn); }
}

function currentTurnSeat(){
  if(H.game === 'metkato') return (window.MK && MK.state && MK.state.screen === 'table') ? MK.state.turn : -1;
  return H.qz ? H.qz.turn : -1;
}

/* ---------- بعت الحالة ---------- */
function sigOf(s){
  if(!s) return '';
  var c = {};
  for(var k in s) if(k !== 'now') c[k] = s[k];
  return JSON.stringify(c);
}

function hostPush(force){
  if(!U.net) return;
  var snap = hostSnapshot();
  var sig = sigOf(snap);
  if(!force && sig === H.sig) return;
  H.sig = sig;
  /* المضيف عنده نفس الحالة اللي بيبعتها — هو لاعب برضه */
  if(U.role === 'host'){
    U.st = hostViewFor(snap, U.me.seat);
    U.skew = 0;
    routeFromState();
    paint();
  }
  if(H.phase === 'lobby'){
    var room = lobbyRoom();
    if(JSON.stringify(room) !== JSON.stringify(U.room)){ U.room = room; paint(); }
  }
  var t = now();
  H.players.forEach(function(p){
    if(!p.connected || !p.peer) return;
    var view = hostViewFor(snap, p.seat);
    U.net.send(p.peer, {t:'st', s: view, now: t});
  });
}

function hostSnapshot(){
  if(H.phase === 'lobby') return {phase:'lobby', game:H.game, room:lobbyRoom(), now:now()};
  if(H.game === 'metkato') return mkFull();
  return qzFull();
}

function hostViewFor(snap, seat){
  if(snap.phase === 'lobby') return snap;
  if(snap.game === 'metkato') return mkView(snap, seat);
  return qzView(snap, seat);
}

/* =========================================================
   اللاعب — بيبعت أفعال وبيستقبل حالته
   ========================================================= */
function joinRoom(code, name){
  code = NET.normCode(code);
  if(!code || code.length < 4){ U.err = 'الكود ناقص. اكتب الـ٥ حروف كلهم.'; go('join'); return; }
  U.role = 'client';
  U.code = code;
  U.me.name = (name||'').trim().slice(0,14);
  var saved = loadSeat(code);
  U.me.token = saved && saved.token ? saved.token : newToken();
  U.me.seat = saved ? saved.seat : -1;
  U.st = null; U.room = null; U.err = ''; U.seen = now();
  go('room');
  connectClient();
}

function connectClient(){
  var settled = false;
  var t0 = now();
  U.net = NET.join({
    code: U.code,
    onOpen: function(){
      settled = true;
      U.waiting = '';
      U.net.send({t:'hello', token:U.me.token, name:U.me.name, ver:VER});
      paint();
    },
    onData: clientData,
    onClose: function(){ if(settled) clientLost('closed'); },
    onError: function(t){
      if(t==='no-room'){
        settled = true;
        U.err = 'مفيش قعدة بالكود ده. اتأكد من الحروف.';
        U.screen = 'join'; paint();
        return;
      }
      if(settled) clientLost(t);
    }
  });
  setTimeout(function(){
    if(!settled && U.screen === 'room' && !U.st){
      U.err = 'مفيش رد من القعدة. اتأكد من الكود ومن النت.';
      paint();
    }
  }, 13000);
  startPing();
}

function clientData(m){
  if(!m || !m.t) return;
  U.seen = now();
  if(m.t === 'welcome'){
    U.me.seat = m.seat;
    U.me.token = m.token;
    U.game = m.game;
    U.code = m.code || U.code;
    saveSeat(U.code, m.seat, m.token, U.me.name);
    U.waiting = '';
    return;
  }
  if(m.t === 'st'){
    U.skew = now() - (m.now || now());
    var sig = sigOf(m.s);
    if(sig !== U.lastSig){
      U.lastSig = sig;
      U.st = m.s;
      if(m.s && m.s.you && typeof m.s.you.seat === 'number') U.me.seat = m.s.you.seat;
      routeFromState();
      paint();
    }
    return;
  }
  if(m.t === 'pong'){ U.pong = now() - (m.ts||now()); U.pings++; paint(); return; }
  if(m.t === 'ping'){ if(U.net) U.net.send({t:'pong', ts:m.ts}); return; }
  if(m.t === 'deny'){
    U.err = m.reason === 'full' ? 'القعدة مليانة (٤ لاعبين).' : 'القعدة بدأت خلاص — استنى ماتش جديد.';
    U.screen = 'home'; paint();
    return;
  }
  if(m.t === 'toast'){ toast(m.msg); return; }
  if(m.t === 'hostgone'){ hostGone(); return; }
}

function routeFromState(){
  var s = U.st;
  if(!s) return;
  U.room = s.room || U.room;
  if(s.phase === 'lobby'){ U.screen = 'room'; return; }
  if(s.phase === 'play'){ U.screen = 'game'; return; }
  if(s.phase === 'end'){ U.screen = 'end'; return; }
}

function startPing(){
  if(pingId) clearInterval(pingId);
  pingId = setInterval(function(){
    if(U.role !== 'client' || !U.net) return;
    try{ U.net.send({t:'ping', ts: now()}); }catch(e){}
    if(now() - U.seen > DEAD_MS) clientLost('silent');
  }, PING_MS);
}

var lostTimer = null;
function clientLost(reason){
  if(U.role !== 'client') return;
  if(U.screen === 'lost' || U.screen === 'hostgone') return;
  U.screen = 'lost';
  U.lostFinal = false;
  U.err = reason === 'silent' ? 'الشبكة قطعت.' : 'الاتصال بالقعدة وقع.';
  paint();
  attemptRejoin();
}

function attemptRejoin(){
  if(lostTimer) clearTimeout(lostTimer);
  var t0 = now();
  var tries = 0;
  var tick = function(){
    if(U.screen !== 'lost') return;
    if(now() - t0 > 22000){ lostFinal(); return; }
    tries++;
    U.err = 'بنحاول نرجعك للقعدة… (' + tries + ')';
    paint();
    try{ U.net && U.net.close(); }catch(e){}
    U.net = NET.join({
      code: U.code,
      onOpen: function(){ U.net.send({t:'hello', token:U.me.token, name:U.me.name, ver:VER}); },
      onData: function(m){
        if(m && m.t === 'st'){
          clientData(m);
          if(U.screen === 'lost' || U.screen === 'game'){ routeFromState(); paint(); }
        } else clientData(m);
      },
      onClose: function(){ setTimeout(tick, 1500); },
      onError: function(){ setTimeout(tick, 1500); }
    });
  };
  setTimeout(tick, 1200);
}

function hostGone(){
  if(U.role === 'client' && U.screen === 'hostgone') return;
  U.screen = 'hostgone';
  U.err = '';
  try{ U.net && U.net.close(); }catch(e){}
  paint();
}

/* المضيف لما يخرج: اللاعيبة بتشوف رسالة واضحة، مش شاشة واقفة */
function hostQuit(){
  if(U.net && H.players){
    H.players.forEach(function(p){
      if(p.seat !== 0 && p.peer) U.net.send(p.peer, {t:'hostgone'});
    });
  }
  setTimeout(function(){ try{ U.net && U.net.close(); }catch(e){} }, 250);
  if(H.loop) clearInterval(H.loop);
  H.loop = null;
  if(pingId) clearInterval(pingId);
  H.phase = 'lobby';
  H.players = [];
  U.role = null; U.code = ''; U.st = null; U.room = null; U.game = null;
  U.screen = 'home';
  paint();
}

function autoPlayFor(seat){
  if(H.game === 'metkato') mkAuto(seat);
  else qzAuto(seat);
}

/* =========================================================
   تمريرة أونلاين — نفس اللوحة والقواعد، والمضيف هو اللي بيحسب
   ========================================================= */
var QZ = null;

function qzBuild(){
  var used = {};
  function pickQ(d, n){
    var pool = (window.QUESTIONS||[]).filter(function(q){ return q.d===d && !used[q.q]; });
    shuffle(pool);
    var out = pool.slice(0,n);
    out.forEach(function(q){ used[q.q]=1; });
    return out;
  }
  var byD = {1:pickQ(1,3), 2:pickQ(2,3), 3:pickQ(3,3)};
  var tiles = [];
  var COLS = [
    {name:'أصفر',hex:'#f0c04b',hex2:'#c9962a',dark:true,d:1},
    {name:'تركواز',hex:'#2bc9c4',hex2:'#1a9c99',dark:false,d:1},
    {name:'أخضر',hex:'#35c46f',hex2:'#219353',dark:false,d:1},
    {name:'أزرق',hex:'#3f7bf5',hex2:'#2857bd',dark:false,d:2},
    {name:'برتقالي',hex:'#f28a2e',hex2:'#c16515',dark:false,d:2},
    {name:'وردي',hex:'#ec4899',hex2:'#b52d72',dark:false,d:2},
    {name:'أحمر',hex:'#e8473f',hex2:'#b02a24',dark:false,d:3},
    {name:'بنفسجي',hex:'#8f5cf6',hex2:'#6636c4',dark:false,d:3},
    {name:'فضي',hex:'#cfd8e3',hex2:'#9aa8b8',dark:true,d:3}
  ];
  var PTS = {1:1,2:2,3:3};
  COLS.forEach(function(c){
    var q = byD[c.d].pop();
    if(!q) return;
    var opts = q.a.slice();
    shuffle(opts);
    tiles.push({name:c.name, hex:c.hex, hex2:c.hex2, dark:c.dark, d:c.d,
      pts:PTS[c.d], used:false,
      q:{text:q.q, opts:opts, correct:opts.indexOf(q.a[0]), f:q.f||''}});
  });
  return shuffle(tiles);
}

var TIME = {1:20, 2:25, 3:30};

function qzStart(){
  QZ = {
    screen:'board', turn:0, cur:null,
    players: H.players.map(function(p){ return {seat:p.seat, name:p.name, score:0, right:0, asked:0}; }),
    board: qzBuild()
  };
  H.phase = 'play';
  H.sig = '';
  hostPush(true);
}

function qzTurnPlayer(){
  if(!QZ) return null;
  for(var i=0;i<QZ.players.length;i++) if(QZ.players[i].seat === QZ.turn) return QZ.players[i];
  return null;
}

function qzStartQuestion(seat, ti){
  if(!QZ || QZ.screen !== 'board') return;
  if(seat !== QZ.turn) return;
  var tile = QZ.board[ti];
  if(!tile || tile.used) return;
  QZ.cur = {ti:ti, deadline: now() + TIME[tile.d]*1000, chosen:-1, result:'', by:seat, tt:TIME[tile.d]};
  QZ.screen = 'question';
  sfx('tap');
  hostPush(true);
}

function qzAnswer(seat, i){
  if(!QZ || QZ.screen !== 'question' || !QZ.cur) return;
  if(seat !== QZ.turn || QZ.cur.result) return;
  var tile = QZ.board[QZ.cur.ti];
  var ok = (i === tile.q.correct);
  var left = Math.max(0, (QZ.cur.deadline - now())/1000);
  var bonus = ok && left > QZ.cur.tt/2;
  var p = qzTurnPlayer();
  QZ.cur.chosen = i;
  QZ.cur.result = ok ? 'good' : 'bad';
  QZ.cur.bonus = bonus;
  p.asked++;
  if(ok){ p.score += tile.pts + (bonus?1:0); p.right++; }
  QZ.screen = 'result';
  hostPush(true);
}

function qzTimeUp(){
  if(!QZ || QZ.screen !== 'question' || !QZ.cur || QZ.cur.result) return;
  var p = qzTurnPlayer();
  QZ.cur.chosen = -1;
  QZ.cur.result = 'bad';
  QZ.cur.bonus = false;
  if(p) p.asked++;
  QZ.screen = 'result';
  hostPush(true);
}

function qzNext(seat){
  if(!QZ || QZ.screen !== 'result') return;
  var tile = QZ.board[QZ.cur.ti];
  tile.used = true;
  QZ.cur = null;
  var done = QZ.board.every(function(t){ return t.used; });
  if(done){ QZ.screen = 'end'; H.phase = 'end'; hostPush(true); return; }
  /* الدور بيروح للي بعده — ولو مش موجود بيعدي */
  var n = QZ.players.length;
  for(var g=0; g<n; g++){
    QZ.turn = (QZ.turn + 1) % n;
    var pl = qzTurnPlayer();
    var room = hostPlayer(pl.seat);
    if(!room || room.connected || room.cpu) break;
  }
  QZ.screen = 'board';
  hostPush(true);
}

function qzAuto(seat){
  if(!QZ) return;
  if(QZ.screen === 'question' && QZ.turn === seat){ qzTimeUp(); return; }
  if(QZ.screen === 'board' && QZ.turn === seat){
    var free = [];
    QZ.board.forEach(function(t,i){ if(!t.used) free.push(i); });
    if(free.length) qzStartQuestion(seat, pick(free));
  }
}

function qzFull(){
  return {phase: H.phase, game:'quiz', room: lobbyRoom(), now: now(), qz:{
    screen: QZ ? QZ.screen : 'board',
    turn: QZ ? QZ.turn : 0,
    players: QZ ? QZ.players : [],
    board: QZ ? QZ.board : [],
    cur: QZ ? QZ.cur : null
  }};
}

function qzView(snap, seat){
  var out = {phase:snap.phase, game:snap.game, room:snap.room, now:snap.now, you:{seat:seat}, qz:{
    screen:snap.qz.screen, turn:snap.qz.turn, players:snap.qz.players,
    board: snap.qz.board.map(function(t){
      return {name:t.name,hex:t.hex,hex2:t.hex2,dark:t.dark,d:t.d,pts:t.pts,used:t.used};
    }),
    cur: null
  }};
  var c = snap.qz.cur;
  if(c){
    var tile = snap.qz.board[c.ti];
    var revealed = c.result === 'good' || c.result === 'bad';
    out.qz.cur = {
      ti:c.ti, deadline:c.deadline, tt:c.tt, chosen: revealed ? c.chosen : -1,
      result:c.result, bonus:!!c.bonus,
      q:{text:tile.q.text, opts:tile.q.opts, correct: revealed ? tile.q.correct : -1, f: revealed ? tile.q.f : ''}
    };
  }
  return out;
}

function qzHostAct(seat, a){
  if(a.k === 'pick') qzStartQuestion(seat, +a.i);
  else if(a.k === 'answer') qzAnswer(seat, +a.i);
  else if(a.k === 'next') qzNext(seat);
  else if(a.k === 'again' && seat === 0){ if(H.game==='quiz'){ qzStart(); } }
}

/* ---------- شاشة تمريرة ---------- */
function qzClockLeft(cur){
  if(!cur) return 0;
  return Math.max(0, (cur.deadline - (now() - U.skew)) / 1000);
}

function qzGameView(){
  var s = U.st, q = s.qz;
  var mine = q.players.filter(function(p){ return p.seat === U.me.seat; })[0];
  var turnP = q.players.filter(function(p){ return p.seat === q.turn; })[0];
  var myTurn = (q.turn === U.me.seat);
  var scores = '<div class="scores">' + q.players.map(function(p){
    return '<div class="pcard'+(p.seat===q.turn?' now':'')+'">' +
      '<div class="pname">'+esc(p.name)+'</div>' +
      '<div class="pval">'+num(p.score)+'</div></div>';
  }).join('') + '</div>';

  if(q.screen === 'end') return qzEndView(q);

  var tiles = q.board.map(function(t,i){
    if(t.used) return '<div class="tile gone">تم ✔</div>';
    return '<button class="tile'+(t.dark?' dark':'')+'" data-o="pick" data-i="'+i+'"'+(myTurn?'':' disabled')+' ' +
      'style="background:linear-gradient(165deg,'+t.hex+','+t.hex2+')">' +
      '<span class="cname">'+esc(t.name)+'</span>' +
      '<span class="cpts">'+num(t.pts)+'</span>' +
      '<span class="cdiff">'+({1:'سهل',2:'متوسط',3:'صعب'})[t.d]+'</span></button>';
  }).join('');

  if(q.screen === 'board'){
    return '<div class="onlscreen">' + scores +
      '<div class="head" style="margin-top:6px"><div class="turnline">دور <b>'+esc(turnP?turnP.name:'')+'</b></div>' +
      '<button class="pillbtn q" data-o="leave" aria-label="خروج">✕</button></div>' +
      (myTurn ? '<div class="turnline" style="font-size:12.5px;margin-top:-4px">اختار لون — السؤال بيظهر للكل</div>'
              : '<div class="turnline" style="font-size:12.5px;margin-top:-4px">استنى '+esc(turnP?turnP.name:'')+' يختار لون</div>') +
      '<div class="board">'+tiles+'</div>' +
      '<div class="foot">اللوحة فيها '+num(q.board.filter(function(t){return !t.used;}).length)+' ألوان فاضلة</div>' +
      onlineFoot() + '</div>';
  }

  /* سؤال أو نتيجة */
  var cur = q.cur, tile = q.board[cur.ti];
  var left = qzClockLeft(cur);
  var opts = cur.q.opts.map(function(o,i){
    var cls = 'opt';
    if(cur.result){
      if(i === cur.q.correct) cls += ' right';
      else if(i === cur.chosen) cls += ' wrong';
      else cls += ' dim';
    }
    return '<button class="'+cls+'" data-o="answer" data-i="'+i+'"'+(cur.result||!myTurn?' disabled':'')+'>' +
      '<span class="k">'+['1','2','3','4'][i]+'</span><span>'+esc(o)+'</span></button>';
  }).join('');
  var sheet = '';
  if(cur.result){
    var good = cur.result === 'good';
    sheet = '<div class="sheet"><div class="sheetIn">' +
      '<div class="verdict '+(good?'good':'bad')+'">' +
        (good ? 'صح ✅' : (cur.chosen < 0 ? 'الوقت خلص ⏰' : 'غلط ❌')) +
        '<span class="pts">'+(good ? '+'+num(tile.pts + (cur.bonus?1:0)) : '+٠')+'</span></div>' +
      '<div class="ansline">الإجابة الصح: <b>'+esc(cur.q.opts[cur.q.correct])+'</b></div>' +
      (cur.q.f ? '<div class="fact">'+esc(cur.q.f)+'</div>' : '') +
      '<button class="btn primary" data-o="next">'+(q.board.filter(function(t){return !t.used;}).length<=1?'شوف النتيجة':'كمّل')+'</button>' +
      '</div></div>';
  }
  return '<div class="onlscreen">' + scores +
    '<div class="qhead">' +
      '<span class="pill">لون <b>'+esc(tile.name)+'</b> · <b>'+num(tile.pts)+'</b> نقطة</span>' +
      '<div class="timerwrap'+(left<=5?' warn':'')+'"><svg class="ring" viewBox="0 0 56 56">' +
        '<circle class="bg" cx="28" cy="28" r="19"></circle>' +
        '<circle class="fg" cx="28" cy="28" r="19" style="stroke-dasharray:119.4;stroke-dashoffset:'+(119.4*(1-left/cur.tt)).toFixed(1)+'"></circle>' +
      '</svg><div class="tnum">'+num(Math.ceil(left))+'</div></div>' +
    '</div>' +
    '<div class="qcard"><span>'+esc(cur.q.text)+'</span></div>' +
    '<div class="opts">'+opts+'</div>' +
    '<div class="turnline" style="justify-content:center;padding-top:6px">' +
      (myTurn ? 'دورك — جاوب' : 'دور <b>'+esc(turnP?turnP.name:'')+'</b>') + '</div>' +
    onlineFoot() + sheet + '</div>';
}

function qzEndView(q){
  var ranked = q.players.slice().sort(function(a,b){ return b.score - a.score || b.right - a.right; });
  var top = ranked[0] ? ranked[0].score : 0;
  var tie = ranked.filter(function(r){ return r.score === top; });
  var head = tie.length > 1
    ? '<div class="winner">تعادل!<small>'+tie.map(function(r){return esc(r.name);}).join(' و ')+' — كل واحد '+num(top)+' نقطة</small></div>'
    : '<div class="winner">'+esc(ranked[0] ? ranked[0].name : '')+'<small>كسب الماتش بـ '+num(top)+' نقطة</small></div>';
  var rows = ranked.map(function(r,k){
    return '<div class="rank'+(k===0?' first':'')+'">' +
      '<span class="pos">'+num(k+1)+'</span>' +
      '<span class="who"><span class="nm">'+esc(r.name)+'</span>' +
        '<span class="sub">'+num(r.right)+' صح من '+num(r.asked)+'</span></span>' +
      '<span class="sc">'+num(r.score)+'</span></div>';
  }).join('');
  return '<div class="onlscreen">' +
    '<div class="rtop"><div class="trophy">🏆</div>'+head+'<div class="ranklist">'+rows+'</div>' +
    '<div class="foot" style="margin-top:2px">اللوحة خلصت · ٩ أسئلة</div></div>' +
    (U.me.seat === 0
      ? '<button class="btn primary" data-o="again">العب تاني — نفس القعدة</button>'
      : '<div class="onlwait">استنى المضيف يبدأ ماتش جديد…</div>') +
    '<button class="btn ghost" data-o="leave">اقفل القعدة</button>' +
    onlineFoot() + '</div>';
}

function onlineFoot(){
  return '<div class="onlmini">قعدة '+esc(U.code)+' · '+
    (U.role==='host' ? 'إنت المضيف' : 'المضيف هو اللي بيبدأ') +
    (U.pong ? ' · '+num(U.pong)+'ms' : '') + '</div>';
}

/* =========================================================
   الميركاتو أونلاين — نفس محرك اللعبة بتاع الموبايل الواحد
   المضيف بيمسك الحالة، كل لاعب بياخد نسخة من غير إيد غيره
   ========================================================= */
function mkHostStart(){
  var M = MK.state;
  /* المقاعد بقت من ٠ لـ ن-١ بالترتيب عشان المحرك يقرا الأسماء صح */
  H.players.sort(function(a,b){ return a.seat - b.seat; });
  H.players.forEach(function(p,i){ p.seat = i; });
  M.mode = 'group';
  M.count = H.players.length;
  M.diff = 'normal';
  M.names = H.players.map(function(p){ return p.name; });
  M.cpu = H.players.map(function(){ return false; });
  M.matchDone = false;
  M.roundResult = null;
  MK.engine.startMatch();
  M.gate = false;
  M.viewer = 0;
  H.phase = 'play';
  H.peekFor = -1;
  H.sig = '';
  hostPush(true);
}

function hostCpu(seat){
  var p = hostPlayer(seat);
  return !!(p && p.cpu);
}

function mkFull(){
  var M = MK.state;
  return {
    phase: H.phase, game:'metkato', room: lobbyRoom(), now: now(),
    mk: {
      screen: M.screen, round: M.round, endsAt: M.endsAt,
      deck: M.deck.length, sdeck: M.sdeck.length, black: M.black.length,
      closing: !!M.closing, turn: M.turn, log: M.log.slice(0,2),
      peek: M.peek, peekFor: H.peekFor,
      players: M.players.map(function(p,i){
        return {
          seat:i, name:p.name, cpu:!!p.cpu, score:MK.ui.tableScore(p),
          handN:p.hand.length, hand:p.hand, skip:!!p.skip,
          table:{players:p.table.players, support:p.table.support, punish:p.table.punish}
        };
      }),
      result: M.roundResult,
      match: M.screen === 'matchend' ? mkMatchRows() : null
    }
  };
}

function mkMatchRows(){
  var M = MK.state;
  var rows = M.players.map(function(p){
    return {name:p.name, cpu:!!p.cpu, total:p.total, wins:p.wins};
  }).sort(function(a,b){ return b.total - a.total; });
  return {rows:rows, top:rows.length ? rows[0].total : 0};
}

function mkView(snap, seat){
  var out = JSON.parse(JSON.stringify(snap));
  out.you = {seat: seat};
  var mk = out.mk;
  if(!mk) return out;
  mk.players.forEach(function(p){
    if(p.seat !== seat) delete p.hand;
  });
  if(mk.peekFor !== seat) mk.peek = null;
  mk.peekFor = undefined;
  return out;
}

function mkHostAct(seat, a){
  var M = MK.state;
  var p = M.players[seat];
  if(!p) return;
  if(H.peekFor >= 0 && H.peekFor !== seat && a.k !== 'ping') { /* كشف الأوراق بيتقفل بعد الحركة */ }

  if(a.k === 'again'){
    if(seat !== 0) return;
    mkHostStart();
    return;
  }
  if(M.screen === 'roundend'){
    if(a.k === 'next'){ M.round++; M.screen = 'table'; MK.engine.startRound(); M.gate = false; hostPush(true); return; }
    if(a.k === 'endmatch'){ M.screen = 'matchend'; hostPush(true); return; }
    return;
  }
  if(M.screen === 'matchend') return;
  if(M.screen !== 'table') return;
  if(seat !== M.turn){ U.net.send(hostPlayer(seat).peer, {t:'toast', msg:'مش دورك دلوقتي'}); return; }

  var err = function(msg){
    var rp = hostPlayer(seat);
    if(rp && rp.peer) U.net.send(rp.peer, {t:'toast', msg: msg});
  };

  if(a.k === 'draw'){
    if(a.pile === 's') MK.engine.drawSupport(seat);
    else MK.engine.drawCard(seat);
    M.gate = false; H.peekFor = -1; hostPush(true);
    return;
  }
  if(a.k === 'black'){
    if(!M.black.length){ err('الكومة السودا فضيت'); return; }
    MK.engine.drawBlack(seat);
    M.gate = false; H.peekFor = -1; hostPush(true);
    return;
  }
  if(a.k === 'discard'){
    var ci0 = +a.ci;
    if(!p.hand[ci0]) return;
    p.hand.splice(ci0,1);
    MK.ui.log(esc(p.name) + ' رمى كارت');
    MK.engine.endTurn();
    M.gate = false; H.peekFor = -1; hostPush(true);
    return;
  }
  if(a.k === 'play'){
    var ci = +a.ci;
    var c = p.hand[ci];
    if(!c){ err('الكارت مش في إيدك'); return; }
    /* لو التشكيلة كاملة والكارت لاعب: لازم يقول نستغنى عن مين */
    if(c.t === 'p' && p.table.players.length >= 5){
      if(!a.swap){ err('التشكيلة كاملة — اختار مين يخرج'); return; }
      var wi = +a.swap.i;
      if(isNaN(wi) || !p.table.players[wi]) return;
      var out = p.table.players.splice(wi,1)[0];
      if(out) MK.state.pdiscard.push(out);
    }
    if(c.t === 's' && p.table.support.length >= 2){
      if(!a.swap){ err('عندك كارتين دعم خلاص — اختار مين يخرج'); return; }
      var si = +a.swap.i;
      if(isNaN(si) || !p.table.support[si]) return;
      var outS = p.table.support.splice(si,1)[0];
      if(outS) MK.state.sdiscard.push(outS);
    }
    if(c.t === 'd' && (c.eff==='steal'||c.eff==='loan'||c.eff==='clause') && p.table.players.length >= 5){
      if(!a.swap){ err('التشكيلة كاملة — مش هتعرف تستقبل لاعب'); return; }
      var wi2 = +a.swap.i;
      if(isNaN(wi2) || !p.table.players[wi2]) return;
      var out2 = p.table.players.splice(wi2,1)[0];
      if(out2) MK.state.pdiscard.push(out2);
    }
    var target = (a.target == null || a.target === '') ? null : +a.target;
    if(target != null && (target === seat || !M.players[target])){ err('اختار خصم'); return; }
    if((c.t === 'x' || c.t === 'd' || (c.t === 'k' && c.eff === 'peek')) && target == null){
      err('اختار الخصم الأول'); return;
    }
    if(!MK.ui.canPlay(p, c) && c.t !== 'p' && c.t !== 's' && c.t !== 'x'){ err('الكارت ده مش بيتلعب دلوقتي'); return; }
    var before = M.peek;
    MK.engine.playCard(seat, ci, target);
    if(M.peek && !before) H.peekFor = seat;
    M.gate = false;
    hostPush(true);
    return;
  }
}

function mkAuto(seat){
  var M = MK.state;
  if(M.screen !== 'table' || M.turn !== seat) return;
  if(M.deck.length) MK.engine.drawCard(seat);
  else MK.engine.endTurn();
  M.gate = false;
  hostPush(true);
}

/* ---------- شاشة الميركاتو ---------- */
function mkClockLeft(mk){
  if(!mk.endsAt) return 0;
  return Math.max(0, (mk.endsAt - (now() - U.skew)) / 1000);
}
function mkClockText(mk){
  if(!mk || !mk.endsAt) return '٥:٠٠';
  var left = Math.ceil(mkClockLeft(mk));
  var m = Math.floor(left/60), sec = left%60;
  return num(m)+':'+(sec<10?'٠':'')+num(sec);
}

function mkDots(p){
  var dots = '';
  for(var k=0;k<5;k++){
    var c = p.table.players[k];
    dots += '<i class="pd'+(c?' on':'')+'"'+(c?' style="background:'+MK.ui.posColour(c)+'"':'')+'"></i>';
  }
  return dots;
}

function mkOpp(p, isTurn){
  var pl = p.table.players.map(function(c){ return MK.ui.cardHTML(c,{mini:true}); }).join('');
  var sp = p.table.support.map(function(c){ return MK.ui.cardHTML(c,{mini:true}); }).join('');
  var pu = p.table.punish.map(function(c){ return MK.ui.cardHTML(c,{mini:true}); }).join('');
  var rows = '';
  if(pl) rows += '<div class="zrow minirow">'+pl+'</div>';
  if(sp) rows += '<div class="zrow minirow">'+sp+'</div>';
  if(pu) rows += '<div class="zrow minirow">'+pu+'</div>';
  return '<div class="oppcard'+(isTurn?' now':'')+'">' +
    '<div class="opptop"><span class="oppname">'+(p.cpu?'🤖 ':'')+esc(p.name)+'</span>' +
      '<span class="oppscore">'+num(p.score)+'<small>نقطة</small></span></div>' +
    (rows || '<div class="oppline dimtxt">لسه مفيش لاعبين</div>') +
    '<div class="oppline">إيد '+num(p.handN)+' كارت'+(p.skip?' · موقوف ⛔':'')+'</div>' +
  '</div>';
}

function mkMeView(mk, me){
  var sumP=0, sumS=0, sumX=0;
  me.table.players.forEach(function(c){ sumP += c.v*(c.doubled?2:1); });
  me.table.support.forEach(function(c){ sumS += c.v; });
  me.table.punish.forEach(function(c){ sumX += Math.abs(c.v); });
  var slots = '';
  for(var sl=0; sl<5; sl++){
    slots += (sl < me.table.players.length)
      ? MK.ui.cardHTML(me.table.players[sl],{small:true})
      : '<div class="mcard slot"></div>';
  }
  var sup = me.table.support.map(function(c){ return MK.ui.cardHTML(c,{small:true}); }).join('');
  var pun = me.table.punish.map(function(c){ return MK.ui.cardHTML(c,{small:true}); }).join('');
  var handPen = 0;
  (me.hand||[]).forEach(function(c){ if(c.t==='x') handPen += Math.abs(c.v); });
  return '<div class="myzone">' +
    '<div class="zhead"><span class="zlabel">تشكيلتك إنت <span class="cap">'+num(me.table.players.length)+'/'+num(5)+' لاعبين</span></span>' +
      '<span class="zscore">'+num(me.score)+'<small>نقطة</small></span></div>' +
    '<div class="zrow">'+slots+'</div>' +
    (sup? '<div class="zrow small">'+sup+'</div>' : '') +
    (pun? '<div class="zrow small">'+pun+'</div>' : '') +
    '<div class="zbreak">لاعبين '+num(sumP)+' + دعم '+num(sumS)+' − عقوبات '+num(sumX)+' = <b>'+num(me.score)+'</b>' +
      (handPen ? ' · وعقوبة سايبها في إيدك −'+num(handPen) : '') + '</div>' +
  '</div>';
}

function mkGameView(){
  var s = U.st, mk = s.mk, seat = U.me.seat;
  if(!mk || !mk.players || !mk.players.length) return '<div class="onlwrap"><div class="onlwait">بنجهز الطربيزة…</div></div>';
  var me = mk.players[seat] || mk.players[0];
  var myTurn = mk.turn === seat && mk.screen === 'table';
  var turnP = mk.players[mk.turn];

  if(mk.screen === 'roundend' || mk.screen === 'matchend') return mkEndView(mk, me);

  var opps = mk.players.filter(function(p){ return p.seat !== seat; })
    .map(function(p){ return mkOpp(p, p.seat === mk.turn); }).join('');

  var hand = (me.hand||[]).map(function(c,i){
    var ok = MK.ui.canPlay(me, c);
    return MK.ui.cardHTML(c, {act: myTurn ? 'play' : null, i:i, ci:i, dim: !ok});
  }).join('');

  var bar;
  if(myTurn){
    bar = '<div class="mkbar">' +
      '<div class="barlbl">دورك — العب كارت أو اسحب</div>' +
      '<div class="barrow">' +
      (mk.deck ? '<button class="btn primary" data-o="draw" data-p="p">لعيبة ('+num(mk.deck)+')</button>'
               : '<button class="btn primary" data-o="pass">ديك اللعيبة قفل — فوّت</button>') +
      (mk.sdeck ? '<button class="btn ghost sm" data-o="draw" data-p="s">دعم ('+num(mk.sdeck)+')</button>' : '') +
      '<button class="btn ghost sm" data-o="discard">ارمِ كارت</button>' +
      '</div></div>';
  } else {
    bar = '<div class="mkbar"><div class="barlbl">دور '+esc(turnP?turnP.name:'')+'…</div>' +
      '<button class="btn ghost" disabled>استنى دورك</button></div>';
  }

  var sheets = '';
  if(U.ui.sheet === 'rules' && MK.ui.rulesSheet) sheets += MK.ui.rulesSheet();
  if(U.ui.sheet === 'howto' && MK.ui.howtoHTML) sheets += MK.ui.howtoHTML();
  if(U.ui.sheet === 'black' && MK.ui.blackSheet) sheets += MK.ui.blackSheet();
  if(U.ui.sheet === 'target') sheets += mkTargetSheet(mk);
  if(U.ui.sheet === 'swap') sheets += mkSwapSheet(mk, me);
  if(mk.peek) sheets += '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">👁 كروت '+esc(mk.peek.name)+'</div>' +
    '<div class="zrow">'+(mk.peek.cards||[]).map(function(c){ return MK.ui.cardHTML(c,{small:true}); }).join('')+'</div>' +
    '<button class="btn primary" data-o="clospeek">تمام</button></div></div>';

  return '<div class="onlscreen">' +
    '<div class="mkhead">' +
      '<span class="pill">ج<b>'+num(mk.round)+'</b>/٣</span>' +
      '<span class="pill clock" id="onlclock">'+mkClockText(mk)+'</span>' +
      '<span class="pill'+(mk.deck<=6?' hot':'')+'">🃏 <b>'+num(mk.deck)+'</b></span>' +
      '<span class="pill">🎁 <b>'+num(mk.sdeck)+'</b></span>' +
      (mk.closing ? '<span class="pill hot">آخر لفة</span>' : '') +
      '<button class="pillbtn blk" data-o="black">🖤 '+num(mk.black)+'</button>' +
      '<button class="pillbtn q" data-o="rules">؟</button>' +
      '<button class="pillbtn q" data-o="leave" aria-label="خروج">✕</button>' +
    '</div>' +
    '<div class="zonecap">'+(mk.players.length>2?'الخصوم — ده اللي عندهم':'الخصم — ده اللي عنده')+'</div>' +
    '<div class="opps">'+opps+'</div>' +
    mkMeView(mk, me) +
    '<div class="handwrap"><div class="zlabel">كروتك ('+num((me.hand||[]).length)+')</div>' +
      '<div class="hand">'+hand+'</div></div>' +
    bar +
    '<div class="mklog">'+mk.log.map(function(l){ return '<div>'+l+'</div>'; }).join('')+'</div>' +
    onlineFoot() + sheets +
  '</div>';
}

function mkTargetSheet(mk){
  var c = null, me = mk.players[U.me.seat];
  if(me && me.hand) c = me.hand[U.ui.ci];
  var body = mk.players.map(function(p){
    if(p.seat === U.me.seat) return '';
    var extra = '';
    if(c && c.t==='d' && (c.eff==='steal'||c.eff==='loan'||c.eff==='clause')){
      extra = p.table.players.length
        ? '<span class="tsub">'+p.table.players.map(function(x){ return esc(x.name)+' '+num(x.v)+'★'; }).join(' · ')+'</span>'
        : '<span class="tsub dimtxt">مفيش لاعبين</span>';
    } else {
      extra = '<span class="tsub">مجموع الطربيزة '+num(p.score)+'</span>';
    }
    return '<button class="target" data-o="tgt" data-i="'+p.seat+'"><span class="tname">'+esc(p.name)+'</span>'+extra+'</button>';
  }).join('');
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">'+esc(c?c.name:'')+'</div>' +
    '<div class="ansline">اختار الخصم</div>' + body +
    '<button class="btn ghost" data-o="cancelsheet">إلغاء</button></div></div>';
}

function mkSwapSheet(mk, me){
  var c = me.hand ? me.hand[U.ui.ci] : null;
  var kind = U.ui.swap || 'p';
  var list = kind === 'p' ? me.table.players : me.table.support;
  var body = list.map(function(x,i){
    var val = x.t==='p' ? num(x.v)+'★' : '+'+num(x.v);
    return '<button class="target" data-o="swap" data-i="'+i+'"><span class="tname">'+esc(x.name)+' · '+val+'</span>' +
      '<span class="tsub">تستغنى عنه وتنزل «'+esc(c?c.name:'')+'» بداله</span></button>';
  }).join('');
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">التشكيلة كاملة</div>' +
    '<div class="ansline">استغنى عن مين عشان تنزل «'+esc(c?c.name:'')+'»؟</div>' + body +
    '<button class="btn ghost" data-o="cancelsheet">إلغاء</button></div></div>';
}

function mkEndView(mk, me){
  var isMatch = mk.screen === 'matchend';
  var rows, head, sub;
  if(isMatch && mk.match){
    rows = mk.match.rows;
    var tie = rows.filter(function(r){ return r.total === mk.match.top; });
    head = tie.length > 1 ? 'تعادل!' : esc(rows[0].name);
    sub = tie.length > 1 ? 'الكل '+num(mk.match.top)+' نقطة' : 'كسب الماتش بـ '+num(mk.match.top)+' نقطة';
  } else if(mk.result){
    rows = mk.result.rows.slice().sort(function(a,b){ return b.total - a.total; });
    head = mk.result.winners.length > 1 ? 'تعادل: '+esc(mk.result.winners.join(' و ')) : esc(mk.result.winners[0]);
    sub = 'كسب الجولة '+num(mk.result.round);
  } else {
    return '<div class="onlwrap"><div class="onlwait">…</div></div>';
  }
  var list = rows.map(function(x,k){
    return '<div class="rank'+(k===0?' first':'')+'">' +
      '<span class="pos">'+num(k+1)+'</span>' +
      '<span class="who"><span class="nm">'+(x.cpu?'🤖 ':'')+esc(x.name)+'</span>' +
        '<span class="sub">'+(isMatch ? num(x.wins||0)+' جولات مكسوبة' : 'تشكيلة '+num(x.table||0)+' · إيد '+num(x.hand||0))+'</span></span>' +
      '<span class="sc">'+num(isMatch ? x.total : x.total)+'</span></div>';
  }).join('');
  var totals = isMatch ? '' :
    '<div class="foot">المجموع الكلي: ' + (mk.players||[]).map(function(p){ return esc(p.name)+' '+num(p.score); }).join(' · ') + '</div>';
  var acts = '';
  if(U.me.seat === 0){
    if(isMatch) acts = '<button class="btn primary" data-o="again">العب تاني — نفس القعدة</button>';
    else if((mk.result.round||0) >= 3) acts = '<button class="btn primary" data-o="endmatch">شوف نتيجة الماتش</button>';
    else acts = '<button class="btn primary" data-o="next">الجولة اللي بعدها</button>' +
                '<button class="btn ghost" data-o="endmatch">شوف نتيجة الماتش</button>';
  } else {
    acts = '<div class="onlwait">'+(isMatch ? 'استنى المضيف يبدأ ماتش جديد…' :
      ((mk.result.round||0) >= 3 ? 'استنى المضيف يشوف نتيجة الماتش…' : 'استنى المضيف يفتح الجولة اللي بعدها…'))+'</div>';
  }
  return '<div class="onlscreen">' +
    '<div class="rtop"><div class="trophy">'+(isMatch?'🏆':'🎯')+'</div>' +
      '<div class="winner">'+head+'<small>'+sub+'</small></div>' +
      '<div class="ranklist">'+list+'</div>' + totals + '</div>' +
    acts +
    '<button class="btn ghost" data-o="leave">اقفل القعدة</button>' +
    onlineFoot() + '</div>';
}

/* ---------- الشاشات اللي مالهاش لعبة ---------- */
function gameView(){
  if(!U.st) return '<div class="onlwrap"><div class="onlwait">بندخل القعدة…</div></div>';
  if(U.st.game === 'metkato') return mkGameView();
  return qzGameView();
}
function endView(){ return gameView(); }

function lostView(){
  if(U.lostFinal){
    return '<div class="onlwrap onlcenter">' +
      '<div class="onlbig">📶</div>' +
      '<div class="onlh2">مش قادرين نوصل بالقعدة</div>' +
      '<div class="onlp">حاولنا نرجعك لنفس مقعدك ومقدرناش. لو اللي فتح القعدة لسه موجود، جرّب تاني.</div>' +
      '<button class="btn primary" data-o="retry">حاول تاني</button>' +
      '<button class="btn ghost" data-o="newroom">افتح قعدة جديدة</button>' +
      '<button class="btn ghost" data-o="leave">رجوع</button></div>';
  }
  return '<div class="onlwrap onlcenter">' +
    '<div class="onlbig">📶</div>' +
    '<div class="onlh2">الاتصال وقع</div>' +
    '<div class="onlp">'+esc(U.err || 'الشبكة قطعت.')+'</div>' +
    '<div class="onlp dim">بنحاول نرجعك لنفس مقعدك في القعدة… سيب الصفحة مفتوحة.</div>' +
    '<button class="btn ghost" data-o="leave">اقفل القعدة</button></div>';
}

function lostFinal(){
  U.lostFinal = true;
  U.screen = 'lost';
  U.err = '';
  paint();
}

function hostGoneView(){
  return '<div class="onlwrap onlcenter">' +
    '<div class="onlbig">🚪</div>' +
    '<div class="onlh2">المضيف خرج من القعدة</div>' +
    '<div class="onlp">القعدة خلصت هنا — اللي فتحها قفلها، ومفيش حد تاني بيحكم اللعبة من غيرها.</div>' +
    '<button class="btn primary" data-o="newroom">افتح قعدة جديدة</button>' +
    '<button class="btn ghost" data-o="leave">رجوع</button></div>';
}

/* ---------- الأحداث ---------- */
function toast(msg){
  var t = document.getElementById('onltoast');
  if(!t){
    t = document.createElement('div');
    t.id = 'onltoast'; t.className = 'onltoast';
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._t);
  t._t = setTimeout(function(){ t.classList.remove('on'); }, 1800);
}

function send(a){
  if(U.role === 'host'){
    if(H.game === 'metkato') mkHostAct(U.me.seat, a);
    else qzHostAct(U.me.seat, a);
    hostPush(true);
    return;
  }
  if(U.net) U.net.send({t:'act', a:a});
}

function tapCard(ci){
  var mk = U.st && U.st.mk;
  if(!mk) return;
  var me = mk.players[U.me.seat];
  if(!me || mk.turn !== U.me.seat || mk.screen !== 'table') return;
  if(U.ui.discard){ U.ui.discard = false; send({k:'discard', ci:ci}); paint(); return; }
  var c = me.hand[ci];
  if(!c) return;
  U.ui.ci = ci;
  if(c.t === 'p' && me.table.players.length >= 5){ U.ui.sheet='swap'; U.ui.swap='p'; paint(); return; }
  if(c.t === 's' && me.table.support.length >= 2){ U.ui.sheet='swap'; U.ui.swap='s'; paint(); return; }
  if(c.t === 'd' && (c.eff==='steal'||c.eff==='loan'||c.eff==='clause') && me.table.players.length >= 5){
    U.ui.sheet='swap'; U.ui.swap='p'; U.ui.then='target'; paint(); return;
  }
  if(c.t === 'x' || c.t === 'd' || (c.t === 'k' && c.eff === 'peek')){
    if(mk.players.length < 2) return;
    U.ui.sheet='target'; paint(); return;
  }
  send({k:'play', ci:ci});
  U.ui.sheet = null;
  paint();
}

function onClick(ev){
  var t = ev.target.closest('[data-o],[data-mk]');
  if(!t) return;
  var act = t.getAttribute('data-o');
  if(!act){
    var mkAct = t.getAttribute('data-mk');
    if(mkAct === 'play'){ sfx('tap'); tapCard(+t.getAttribute('data-ci')); return; }
    if(mkAct === 'closerules' || mkAct === 'closehowto'){ U.ui.sheet = null; paint(); return; }
    if(mkAct === 'rules' || mkAct === 'howto'){ U.ui.sheet = 'rules'; paint(); return; }
    if(mkAct === 'blackdraw'){ U.ui.sheet = null; send({k:'black'}); paint(); return; }
    if(mkAct === 'blackclose'){ U.ui.sheet = null; paint(); return; }
    return;
  }
  if(act === 'back'){ leaveRoom(true); return; }
  if(act === 'host'){ U.me.name = (U.me.name||''); go('hostsetup'); return; }
  if(act === 'join'){ go('join'); return; }
  if(act === 'dojoin'){
    var codeEl = $('onlcode'), nmEl = $('onlname');
    joinRoom(codeEl ? codeEl.value : U.code, nmEl ? nmEl.value : U.me.name);
    return;
  }
  if(act === 'pick'){
    if(t.getAttribute('data-g')){ startHost(t.getAttribute('data-g')); return; }
    if(U.st && U.st.game === 'quiz'){ send({k:'pick', i:+t.getAttribute('data-i')}); return; }
  }
  if(act === 'start'){
    var live = H.players.filter(function(p){ return p.connected; });
    if(live.length < 2){ toast('محتاج لاعب تاني على الأقل'); return; }
    H.players.forEach(function(p){ var r = hostPlayer(p.seat); });
    if(H.game === 'quiz') qzStart(); else mkHostStart();
    return;
  }
  if(act === 'copy'){ doCopy(); return; }
  if(act === 'share'){ doShare(); return; }
  if(act === 'ping'){
    if(!U.net) return;
    if(U.role === 'host') U.net.sendAll({t:'ping', ts: now()});
    else U.net.send({t:'ping', ts: now()});
    return;
  }
  if(act === 'draw'){ send({k:'draw', pile: t.getAttribute('data-p') || 'p'}); return; }
  if(act === 'pass'){ send({k:'discard', ci:-1}); return; }
  if(act === 'discard'){ U.ui.discard = !U.ui.discard; toast(U.ui.discard?'اختار الكارت اللي هترميه':'تمام'); paint(); return; }
  if(act === 'black'){ U.ui.sheet = 'black'; paint(); return; }
  if(act === 'rules'){ U.ui.sheet = 'rules'; paint(); return; }
  if(act === 'cancelsheet'){ U.ui.sheet = null; U.ui.then = null; paint(); return; }
  if(act === 'clospeek'){ paint(); return; }
  if(act === 'tgt'){
    var tg = +t.getAttribute('data-i');
    var sw = U.ui.pendingSwap || null;
    send({k:'play', ci:U.ui.ci, target:tg, swap:sw});
    U.ui.sheet = null; U.ui.pendingSwap = null; U.ui.then = null; paint();
    return;
  }
  if(act === 'swap'){
    var si = +t.getAttribute('data-i');
    if(U.ui.then === 'target'){ U.ui.pendingSwap = {i:si}; U.ui.sheet = 'target'; U.ui.then = null; paint(); return; }
    send({k:'play', ci:U.ui.ci, swap:{i:si}});
    U.ui.sheet = null; paint();
    return;
  }
  if(act === 'answer'){ send({k:'answer', i:+t.getAttribute('data-i')}); return; }
  if(act === 'next'){ send({k:'next'}); return; }
  if(act === 'endmatch'){ send({k:'endmatch'}); return; }
  if(act === 'again'){ send({k:'again'}); return; }
  if(act === 'newroom'){
    var g = U.game || 'quiz';
    U.screen = 'hostsetup'; U.st = null; U.room = null;
    startHost(g);
    return;
  }
  if(act === 'retry'){ U.lostFinal = false; U.screen = 'lost'; U.err = 'بنحاول تاني…'; paint(); attemptRejoin(); return; }
  if(act === 'leave'){ leaveRoom(false); return; }
}

function onInput(ev){
  var t = ev.target;
  if(!t || !t.id) return;
  if(t.id === 'onlname'){
    U.me.name = t.value.slice(0,14);
    if(U.role === 'host'){
      var p = hostPlayer(0);
      if(p){ p.name = U.me.name || 'المضيف'; }
      hostPush(true);
    } else if(U.net){
      U.net.send({t:'name', name:U.me.name});
    }
  }
  if(t.id === 'onlcode'){ U.code = NET.normCode(t.value); }
}

function leaveRoom(silent){
  if(U.role === 'host'){ hostQuit(); return; }
  try{ if(U.net){ U.net.send({t:'bye'}); U.net.close(); } }catch(e){}
  if(pingId) clearInterval(pingId);
  pingId = null;
  U.role = null; U.st = null; U.room = null; U.game = null; U.code = '';
  U.lastSig = '';
  U.screen = 'home';
  if(silent){ closeOverlay(); return; }
  paint();
}

/* ---------- الساعة على الشاشة ---------- */
function tick(){
  if(U.screen !== 'game' || !U.st) return;
  if(U.st.game === 'metkato' && U.st.mk && U.st.mk.endsAt){
    var el = $('onlclock');
    if(el) el.textContent = mkClockText(U.st.mk);
  }
  if(U.st.game === 'quiz' && U.st.qz && U.st.qz.cur){
    var tn = document.querySelector('#online .tnum');
    if(tn) tn.textContent = num(Math.ceil(qzClockLeft(U.st.qz.cur)));
  }
  if(U.role === 'host' && U.st.game === 'quiz' && QZ && QZ.screen === 'question' && QZ.cur && !QZ.cur.result){
    if(now() > QZ.cur.deadline) qzTimeUp();
  }
}

/* ---------- التشغيل ---------- */
function boot(){
  overlay();
  if(!timerId) timerId = setInterval(tick, 250);
  var m = /#online=([A-Za-z0-9]+)/.exec(location.hash || '');
  if(m){
    U.code = NET.normCode(m[1]);
    openOverlay();
    go('join');
  }
}

window.ONLINE = {
  open: function(){
    openOverlay();
    U.screen = 'home';
    U.err = '';
    paint();
  },
  close: function(){ leaveRoom(true); },
  boot: boot,
  state: U,
  host: H
};

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();
