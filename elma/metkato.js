/* الميركاتو — لعبة كروت من اختراعنا
   كل لاعب بيدير نادي: بيجيب لاعبين (نقط)، دعم (زيادة)، عقوبات (نقص أو تفويت دور)،
   وانتقالات (تخطف لاعب من خصمك أو ترمي عليه عقوبة). 3 جولات واللي معاه أعلى مجموع يكسب.
   كل الحالة في M، والـ AI بيقيّم كل كارت في إيده ويلعب الأعلى قيمة. */
(function(){
'use strict';

var ROUND_SECS = 300;   // ٥ دقايق للجولة

var TYPES = {
  p: {cls:'cp', label:'لاعب',  ring:'#e0b650'},
  s: {cls:'cs', label:'دعم',   ring:'#35c46f'},
  x: {cls:'cx', label:'عقوبة', ring:'#e2333f'},
  d: {cls:'cd', label:'انتقال', ring:'#4678d2'},
  k: {cls:'ck', label:'حركة',  ring:'#8f5cf6'}
};

function card(t, v, name, eff){
  return {t:t, v:v, name:name, eff:eff||null, doubled:false, id:(Math.random()*1e9|0)};
}

function pl(v, name, pos, ab){
  var c = card('p', v, name);
  c.pos = pos; c.ab = ab || null;
  return c;
}

function playerBase(){
  /* ٤٦ لاعب حقيقي، الاسم والمركز بس — مفيش نادي ولا جنسية ولا صورة.
     المركز اللي جنب كل اسم هو المركز اللي اللاعب معروف بيه، والقيم هي أرقام اللعبة. */
  var L = [
    [5,'محمد الشناوي','حارس',null],
    [6,'أليسون بيكر','حارس',null],
    [1,'ياسر إبراهيم','دفاع',null],
    [2,'محمد هاني','دفاع',null],
    [2,'كريم حافظ','دفاع',null],
    [3,'محمد عبد المنعم','دفاع',null],
    [4,'أشرف حكيمي','دفاع','freeDouble'],
    [6,'رودري','وسط',null],
    [6,'جود بيلينغهام','وسط',null],
    [7,'كيفن دي بروين','وسط',null],
    [8,'ديكلان رايس','وسط','extraDraw'],
    [9,'يوزوا كيميش','وسط',null],
    [8,'محمد صلاح','هجوم',null],
    [9,'فينيسيوس جونيور','هجوم',null],
    [10,'لامين يامال','هجوم','cleanse'],
    [11,'هاري كين','هجوم',null],
    [12,'كيليان مبابي','هجوم',null],
    [3,'إمام عاشور','وسط','trapFine'],
    [4,'عمر مرموش','هجوم','trapFine'],

    [5,'تيبو كورتوا','حارس',null],
    [6,'إيدرسون مورايس','حارس',null],
    [1,'محمود حمدي الونش','دفاع',null],
    [2,'أحمد حجازي','دفاع',null],
    [2,'علي جبر','دفاع',null],
    [3,'وليم صليبا','دفاع',null],
    [4,'ألفونسو ديفيز','دفاع','freeDouble'],
    [6,'فيديريكو فالفيردي','وسط',null],
    [6,'فرينكي دي يونغ','وسط',null],
    [7,'نيكولو باريلا','وسط',null],
    [8,'حسين الشحات','وسط','extraDraw'],
    [9,'أكرم توفيق','وسط',null],
    [8,'إيرلينغ هالاند','هجوم',null],
    [9,'بوكايو ساكا','هجوم',null],
    [10,'رافائيل لياو','هجوم','cleanse'],
    [11,'فيكتور أوسيمين','هجوم',null],
    [12,'روبرت ليفاندوفسكي','هجوم',null],
    [3,'نبيل عماد','وسط','trapFine'],
    [4,'محمد قدوس','هجوم','trapFine'],

    [5,'جانلويجي دوناروما','حارس',null],
    [6,'إيميليانو مارتينيز','حارس',null],
    [1,'روبن دياز','دفاع',null],
    [2,'أنطونيو روديغر','دفاع',null],
    [2,'يوشكو غفارديول','دفاع',null],
    [3,'أليساندرو باستوني','دفاع',null],
    [4,'ترنت ألكسندر-أرنولد','دفاع','freeDouble'],
    [6,'رمضان صبحي','وسط',null]
  ];
  return L.map(function(x){ return pl(x[0],x[1],x[2],x[3]); });
}

function copyCard(c){
  return {t:c.t, v:c.v, name:c.name, eff:c.eff||null, pos:c.pos||null, ab:c.ab||null,
          doubled:false, id:(Math.random()*1e9|0), src:(c.src||c.id)};
}

function playerPile(n){
  var base = playerBase();
  var need = Math.round(11.5 * n);
  var d = [];
  for(var i=0;i<need && i<base.length;i++) d.push(copyCard(base[i]));
  return shuffle(d);
}

function supportBase(){
  /* ٣٦ كارت دعم/انتقال/عقوبة/حركة، كل واحد باسمه. نفس القيم ونفس التأثيرات بالحرف
     زي الديك القديم — اللي اتغير الأسماء بس، فالتوازن ما اتحركش. */
  var L = [
    ['s',4,'راعي رسمي',null],
    ['s',5,'عقد بث',null],
    ['s',6,'مستثمر جديد',null],
    ['s',7,'حقوق تسمية',null],
    ['s',8,'بترولجي جديد',null],
    ['s',2,'هيلب','help'],
    ['s',4,'التميز','edge'],
    ['x',5,'غرامة اتحاد','fine'],
    ['x',5,'غرامة تأخير','fine'],
    ['x',4,'إيقاف إداري','skip'],
    ['x',4,'كارت أحمر','skip'],
    ['x',8,'تحقيق مالي','fine'],
    ['d',0,'خطف لاعب','steal'],
    ['d',0,'ضم مفاجئ','steal'],
    ['d',0,'إعارة','loan'],
    ['d',0,'فحص طبي','med'],
    ['d',0,'شرط جزائي','clause'],
    ['d',0,'إنذار','warn'],
    ['d',0,'إعارة ثقيلة','dump'],
    ['d',0,'تسريح فوري','dump'],
    ['k',0,'بند جزاء','double'],
    ['k',0,'مراجعة','cancel'],
    ['k',0,'كشف أوراق','peek'],
    ['k',0,'لف وارجع','tempo'],

    ['s',4,'راعي قميص',null],
    ['s',5,'بث خارجي',null],
    ['s',6,'صندوق استثمار',null],
    ['s',7,'اسم الاستاد',null],
    ['s',8,'شركة مقاولات',null],
    ['s',2,'دعم جمهور','help'],
    ['s',4,'مكافأة إدارة','edge'],
    ['x',5,'غرامة جماهير','fine'],
    ['x',5,'غرامة رعاية','fine'],
    ['x',4,'إيقاف لاعب','skip'],
    ['x',4,'شطب قيد','skip'],
    ['x',8,'مخالفة سقف','fine']
  ];
  return L.map(function(x){ return card(x[0], x[1], x[2], x[3]); });
}

function supportPile(n){
  var base = supportBase();
  var need = Math.round(9 * n);
  var d = [];
  for(var i=0;i<need && i<base.length;i++) d.push(copyCard(base[i]));
  return shuffle(d);
}

function blackPile(){
  var b = [];
  // ٥ هدايا
  b.push(pl(12,'نجم عالمي','هجوم'));
  b.push(pl(12,'نجم طائر','هجوم'));
  b.push(card('s',8,'صفقة العمر'));
  b.push(card('s',8,'صفقة الموسم'));
  b.push(card('k',0,'بند جزاء مجاني','double'));
  // ٧ كوارث
  b.push(card('x',8,'غرامة سودا','fine'));
  b.push(card('x',8,'جزاء سودا','fine'));
  b.push(card('x',8,'عقوبة سودا','fine'));
  b.push(card('x',0,'تفويت دور','skip'));
  b.push(card('x',0,'طرد مباشر','skip'));
  var curse1 = pl(2,'صفقة كارثية','هجوم'); curse1.ab='curse';
  var curse2 = pl(2,'صفقة فاشلة','هجوم'); curse2.ab='curse';
  b.push(curse1); b.push(curse2);
  // كارتين خاصين: ريتيرن (للي ورا) وقفل السوق (للي قدام)
  b.push(card('k',0,'ريتيرن','return'));
  b.push(card('k',0,'قفل السوق','close'));
  return shuffle(b);
}

var M = {
  screen:'setup',
  mode:'solo',        // solo | group
  diff:'normal',      // easy | normal | hard — مستوى الكمبيوتر
  count:2,
  names:['','','',''],
  cpu:[false,false,false,false],
  players:[],
  turn:0, round:1, deck:[], turnsLeft:0, log:[], closing:false, finalTurns:0, black:[], blackOpen:false, sdeck:[],
  pdiscard:[], sdiscard:[], endsAt:0,
  gate:false,         // محتاج يضغط عشان يشوف كروته
  discard:false,      // وضع رمي كارت
  pending:null,       // {kind:'steal'|'x'|'peek'|'dump', cardIdx:n}
  peek:null,          // {name, cards:[]}
  busy:false,
  roundResult:null,
  matchDone:false,
  rules:false,
  howto:false,        // شاشة «إزاي تلعب»
  viewer:0,           // اللاعب اللي الطربيزة بتتعرض من ناحيته
  anim:null           // {id, kind, until} — حركة لكارت واحد بس
};

var app = document.getElementById('app');
function ar(n){ return String(n); }
function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
function esc(s){ return String(s).replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

var AC=null;
function tone(f,dur,type,gain){
  try{
    if(!AC) AC = new (window.AudioContext||window.webkitAudioContext)();
    var o=AC.createOscillator(), g=AC.createGain();
    o.type=type||'sine'; o.frequency.value=f; g.gain.value=gain||0.05;
    o.connect(g); g.connect(AC.destination);
    var t=AC.currentTime; g.gain.setValueAtTime(g.gain.value,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
function sfx(kind){
  if(!window.SND) return;
  if(kind==='play') SND.playPlayer();
  else if(kind==='bad') SND.punishOnMe();
  else if(kind==='draw') SND.draw();
  else if(kind==='win') SND.win();
  else SND.btn();
}
function buzz(ms){ if(navigator.vibrate){ try{ navigator.vibrate(ms); }catch(e){} } }

/* ---------- الحسابات ---------- */
function tableScore(p){
  var s=0;
  p.table.players.forEach(function(c){ s += c.v * (c.doubled?2:1); });
  p.table.support.forEach(function(c){ s += c.v; });
  p.table.punish.forEach(function(c){ s -= Math.abs(c.v); });
  s += (p.bonus||0);
  return s;
}
function handPenalty(p){
  var s=0;
  p.hand.forEach(function(c){ if(c.t==='x') s += Math.abs(c.v); });
  return s;
}
function roundScore(p){ return tableScore(p) - handPenalty(p); }
function totalScore(p){ return p.total + roundScore(p); }

/* ---------- بدء اللعب ---------- */
function newPlayer(name, cpu){
  return {name:name, cpu:!!cpu, hand:[], table:{players:[],support:[],punish:[]},
          total:0, wins:0, skip:false, last:'', bonus:0, noDraw:false};
}
function startMatch(){
  M.players = [];
  if(M.mode==='solo'){
    M.players.push(newPlayer('إنت', false));
    M.players.push(newPlayer('الكمبيوتر', true));
  } else {
    for(var i=0;i<M.count;i++){
      var nm = (M.names[i]||'').trim() || ('لاعب '+ar(i+1));
      M.players.push(newPlayer(nm, !!M.cpu[i]));
    }
  }
  M.round=1; M.matchDone=false; M.roundResult=null;
  startRound();
}
function startRound(){
  M.deck = playerPile(M.players.length);
  M.sdeck = supportPile(M.players.length);
  M.players.forEach(function(p){
    p.hand=[]; p.table={players:[],support:[],punish:[]}; p.skip=false; p.last=''; p.bonus=0; p.noDraw=false;
    for(var i=0;i<5;i++) if(M.deck.length) p.hand.push(M.deck.pop());
  });
  M.black = blackPile();
  M.pdiscard=[]; M.sdiscard=[]; M.closing=false; M.finalTurns=0;
  M.endsAt = Date.now() + ROUND_SECS*1000;
  M.turn = 0; M.log=[]; M.pending=null; M.peek=null; M.blackOpen=false; M.gate = humanCount()>1;
  M.viewer = cur().cpu ? firstHuman() : 0;
  M.turnsLeft = 0; M.closing = false; M.finalTurns = 0;
  M.screen='table';
  log('بدأت الجولة ' + ar(M.round) + ' — ديك اللعيبة ' + ar(M.deck.length) + ' وديك الدعم ' + ar(M.sdeck.length) + ' والسودا ' + ar(M.black.length));
  render();
  setTimeout(maybeCpu, 700);
}
function humanCount(){ return M.players.filter(function(p){ return !p.cpu; }).length; }
function firstHuman(){ for(var i=0;i<M.players.length;i++) if(!M.players[i].cpu) return i; return 0; }
function cur(){ return M.players[M.turn]; }
function log(msg){ M.log.unshift(msg); if(M.log.length>6) M.log.pop(); }

/* ---------- حركة اللعب ---------- */
function endTurn(){
  M.pending=null; M.peek=null; M.discard=false;
  if(M.endsAt && Date.now() >= M.endsAt){ endRound(); return; }
  var n = M.players.length;
  for(var g=0; g<n; g++){
    M.turn = (M.turn+1) % n;
    if(M.players[M.turn].skip){
      M.players[M.turn].skip = false;
      log(esc(M.players[M.turn].name) + ' فوّت دوره (إيقاف)');
      continue;
    }
    break;
  }
  if(!cur().cpu) M.viewer = M.turn;
  M.gate = humanCount()>1 && !cur().cpu;
  render();
  setTimeout(maybeCpu, 800);
}

function playCard(pi, ci, target){
  var p = M.players[pi], c = p.hand[ci];
  if(!c) return;
  var tn = (target!=null) ? M.players[target] : null;

  if(c.t==='p' && p.table.players.length>=5){ toast('التشكيلة كاملة — لازم تستغنى عن لاعب'); return; }
  if(c.t==='s' && p.table.support.length>=2){ toast('عندك كارتين دعم خلاص'); return; }
  if(c.t==='x' && !tn) return;
  if(c.t==='d' && (c.eff==='steal' || c.eff==='loan' || c.eff==='clause')){
    if(!tn || !tn.table.players.length) return;
    if(p.table.players.length>=5){ toast('التشكيلة كاملة — مش هتعرف تستقبل لاعب'); return; }
  }
  if(c.t==='d' && c.eff==='med'){
    if(!tn || !tn.table.players.length) return;
  }
  if(c.t==='d' && c.eff==='warn' && !tn) return;
  if(c.t==='d' && c.eff==='dump'){
    if(!tn) return;
    var hasPun = p.table.punish.length>0 || p.hand.some(function(x){ return x.t==='x'; });
    if(!hasPun){ toast('مفيش عقوبة عندك ترميها'); return; }
  }
  if(c.t==='k' && c.eff==='double'){
    var canDbl = p.table.players.some(function(x){ return !x.doubled; });
    if(!canDbl){ toast('مفيش لاعب تقدر تضاعفه'); return; }
  }
  if(c.t==='k' && c.eff==='cancel' && !p.table.punish.length){ toast('مفيش عقوبة عليك تلغيها'); return; }
  if(c.t==='k' && c.eff==='peek' && !tn) return;

  if(window.SND){
    if(c.t==='p') SND.playPlayer();
    else if(c.t==='s') SND.support();
    else if(c.t==='x'){ if(tn && !tn.cpu) SND.punishOnMe(); else SND.punishOnOther(); }
    else if(c.t==='d') SND.punishOnOther();
  }
  p.hand.splice(ci,1);
  /* الكارت نفسه بيتنقل، مش صورة منه — عشان الاسم ما يتكررش أبدًا */
  if(c.t!=='p') M.sdiscard.push(c);
  p.last = c.name;

  M.anim = {id:c.id, kind:'land', until:Date.now()+320};
  if(c.t==='p'){ p.table.players.push(c); applyAbility(p, c); }
  else if(c.t==='s'){
    if(c.eff==='edge'){
      var others2 = M.players.filter(function(o){ return o!==p; });
      var top2 = 0;
      others2.forEach(function(o){ top2 = Math.max(top2, tableScore(o)); });
      c.v = (tableScore(p) > top2) ? 4 : 0;
      log('«التميز»: '+(c.v ? '+4 لأنك قدام' : 'صفر — إنت مش قدام'));
    }
    if(c.eff==='help'){
      var others = M.players.filter(function(o){ return o!==p; });
      var lead = 0;
      others.forEach(function(o){ lead = Math.max(lead, tableScore(o)); });
      c.v = (lead - tableScore(p) >= 3) ? 2 : 0;
      log('«هيلب»: '+(c.v ? '+2 لأنك ورا' : 'صفر — إنت مش ورا'));
    }
    p.table.support.push(c);
  }
  else if(c.t==='x'){
    tn.table.punish.push(c);
    if(c.eff==='skip') tn.skip = true;
  }
  else if(c.t==='d' && (c.eff==='loan' || c.eff==='clause')){
    var li=0;
    for(var i2=1;i2<tn.table.players.length;i2++) if(tn.table.players[i2].v>tn.table.players[li].v) li=i2;
    var got = tn.table.players.splice(li,1)[0];
    got.doubled = false;
    p.table.players.push(got);
    if(c.eff==='clause'){
      p.table.punish.push(card('x',got.v,'شرط جزائي','fine'));
      log('«شرط جزائي»: خدت '+esc(got.name)+' ودفعت قيمته '+ar(got.v)+' من نقطك');
    } else {
      log('«إعارة»: خدت '+esc(got.name)+' من '+esc(tn.name)+' للآخر الجولة');
    }
  }
  else if(c.t==='d' && c.eff==='med'){
    var gone2 = tn.table.players.pop();
    log('«فحص طبي»: '+esc(gone2.name)+' خرج من طربيزة '+esc(tn.name));
  }
  else if(c.t==='d' && c.eff==='steal'){
    var bi=0;
    for(var i=1;i<tn.table.players.length;i++) if(tn.table.players[i].v>tn.table.players[bi].v) bi=i;
    var stolen = tn.table.players.splice(bi,1)[0];
    stolen.doubled = false;
    p.table.players.push(stolen);
  }
  else if(c.t==='d' && c.eff==='dump'){
    var pun = null;
    if(p.table.punish.length){
      pun = p.table.punish.slice().sort(function(a,b){ return Math.abs(b.v)-Math.abs(a.v); })[0];
      p.table.punish.splice(p.table.punish.indexOf(pun),1);
    } else {
      pun = p.hand.filter(function(x){ return x.t==='x'; })[0];
      p.hand.splice(p.hand.indexOf(pun),1);
    }
    tn.table.punish.push(pun);
    if(pun.eff==='skip') tn.skip = true;
  }
  else if(c.t==='k' && c.eff==='double'){
    var bidx=-1, bv=-1;
    for(var j=0;j<p.table.players.length;j++){
      if(!p.table.players[j].doubled && p.table.players[j].v>bv){ bv=p.table.players[j].v; bidx=j; }
    }
    p.table.players[bidx].doubled = true;
  }
  else if(c.t==='k' && c.eff==='cancel'){
    var widx=0, wv=0;
    for(var k=0;k<p.table.punish.length;k++){
      if(Math.abs(p.table.punish[k].v)>wv){ wv=Math.abs(p.table.punish[k].v); widx=k; }
    }
    var gonePun = p.table.punish.splice(widx,1)[0];
    if(gonePun) M.sdiscard.push(gonePun);
  }
  else if(c.t==='k' && c.eff==='tempo'){
    p.bonus += 2;
    log(esc(p.name)+' لعب «لف وارجع» — +2 من غير لاعب');
  }
  else if(c.t==='d' && c.eff==='warn'){
    tn.noDraw = true;
    log(esc(p.name)+' حط إنذار على '+esc(tn.name)+' — مش هيسحب دوره الجاي');
  }
  else if(c.t==='k' && c.eff==='peek'){
    M.peek = {name:tn.name, cards:tn.hand.slice()};
  }

  sfx(c.t==='x'?'bad':'play'); buzz(12);
  var extra = (tn && (c.t==='x' || c.t==='d')) ? ' على '+esc(tn.name) : '';
  log(esc(p.name)+' لعب «'+esc(c.name)+'»'+extra);
  endTurn();
}

function applyAbility(p, c){
  if(!c.ab) return;
  if(c.ab==='freeDouble'){
    p.hand.push(card('k',0,'بند جزاء '+c.name,'double'));   // باسم صاحب الكارت — مفيش اسم بيتكرر
    log('«'+esc(c.name)+'» جابلك «بند جزاء» في إيدك');
  } else if(c.ab==='extraDraw'){
    if(M.deck.length){ p.hand.push(M.deck.pop()); log('«'+esc(c.name)+'» سحب لك كارت زيادة'); }
  } else if(c.ab==='cleanse'){
    if(p.table.punish.length){
      var worst=0;
      for(var i=0;i<p.table.punish.length;i++) if(Math.abs(p.table.punish[i].v)>Math.abs(p.table.punish[worst].v)) worst=i;
      var gone = p.table.punish.splice(worst,1)[0];
      if(gone) M.sdiscard.push(gone);
      log('«'+esc(c.name)+'» شال عنك «'+esc(gone.name)+'»');
    }
  } else if(c.ab==='trapFine'){
    p.hand.push(card('x',5,'غرامة '+c.name,'fine'));   // كل غرامة باسم صاحبها — مفيش اسم بيتكرر
    log('«'+esc(c.name)+'» لبّسك غرامة −5 في إيدك');
  }
}

function addPlayer(p, c){
  if(p.table.players.length>=5){
    var wi=0;
    for(var i=1;i<p.table.players.length;i++) if(p.table.players[i].v<p.table.players[wi].v) wi=i;
    var out = p.table.players.splice(wi,1)[0];
    M.pdiscard.push(out);
    p.table.players.push(c);
    log('«'+esc(out.name)+'» خرج عشان «'+esc(c.name)+'»');
  } else {
    p.table.players.push(c);
  }
}

function resetRound(pi){
  /* ريتيرن: كل الكروت اللي في اللعب بترجع للديك تاني — مفيش نسخ جديدة، فالاسم ما يتكررش */
  var keep = M.black.slice(), round = M.round;
  var allP = [], allS = [];
  M.deck.forEach(function(c){ allP.push(c); });
  M.pdiscard.forEach(function(c){ allP.push(c); });
  M.sdeck.forEach(function(c){ allS.push(c); });
  M.sdiscard.forEach(function(c){ allS.push(c); });
  M.players.forEach(function(p){
    (p.hand||[]).forEach(function(c){ (c.t==='p' ? allP : allS).push(c); });
    (p.table.players||[]).forEach(function(c){ allP.push(c); });
    (p.table.support||[]).concat(p.table.punish||[]).forEach(function(c){ allS.push(c); });
    p.hand=[]; p.table={players:[],support:[],punish:[]}; p.skip=false; p.bonus=0;
  });
  M.deck = shuffle(allP); M.pdiscard = [];
  M.sdeck = shuffle(allS); M.sdiscard = [];
  M.players.forEach(function(p){
    for(var i=0;i<5;i++) if(M.deck.length) p.hand.push(M.deck.pop());
  });
  M.black = keep; M.round = round;
  M.closing=false; M.finalTurns=0; M.pending=null; M.peek=null; M.discard=false; M.blackOpen=false;
  M.turn = pi;
  M.gate = humanCount()>1 && !M.players[pi].cpu;
  M.screen='table';
  log('ريتيرن! الجولة اتعادت من الأول — كل الطربيزات اتمسحت والسوق اتخلط تاني');
  sfx('win'); buzz(40);
  render();
  setTimeout(maybeCpu, 800);
}

function drawBlack(pi){
  var p = M.players[pi];
  if(!M.black.length){ toast('الكومة السودا فضيت'); return; }
  var c = M.black.pop();
  p.last = c.name;
  M.blackOpen = false;
  if(window.SND){ SND.hbStop(); if(c.eff==='return'||c.eff==='close') SND.boom(); else if(c.t==='x'||c.ab==='curse') SND.punishOnMe(); }
  if(c.eff==='return'){ resetRound(pi); return; }
  if(c.eff==='close'){
    log('قفل السوق! الجولة خلصت على النقط اللي على الطربيزة');
    sfx('win'); buzz(40);
    endRound(); return;
  }
  if(c.t==='p' && c.ab==='curse'){
    addPlayer(p, c);
    p.table.punish.push(card('x',6,'غرامة '+c.name,'fine'));
    sfx('bad'); buzz(30);
    log(esc(p.name)+' سحب «'+esc(c.name)+'» — لاعب 2★ ومعاه غرامة −6');
  } else if(c.t==='p'){
    addPlayer(p, c);
    sfx('win');
    log(esc(p.name)+' سحب «'+esc(c.name)+'» +'+ar(c.v)+'★ على الطربيزة');
  } else if(c.t==='s'){
    p.bonus += c.v;
    sfx('win');
    log(esc(p.name)+' سحب «'+esc(c.name)+'» +'+ar(c.v)+' نقطة على طول');
  } else if(c.t==='k'){
    var idx=-1, bv=-1;
    p.table.players.forEach(function(x,i){ if(!x.doubled && x.v>bv){ bv=x.v; idx=i; } });
    if(idx>=0){ p.table.players[idx].doubled=true; sfx('win'); log(esc(p.name)+' سحب «'+esc(c.name)+'» — ضاعف «'+esc(p.table.players[idx].name)+'»'); }
    else { p.hand.push(card('k',0,'بند جزاء '+c.name,'double')); log(esc(p.name)+' سحب «'+esc(c.name)+'» — محفوظالك في إيدك'); }
  } else if(c.t==='x'){
    p.table.punish.push(c);
    if(c.eff==='skip') p.skip = true;
    sfx('bad'); buzz(30);
    log(esc(p.name)+' سحب «'+esc(c.name)+'» — نزلت عليه على طول');
  }
  endTurn();
}

function reshuffle(pileName){
  if(pileName==='p' && !M.deck.length && M.pdiscard.length){
    M.deck = shuffle(M.pdiscard); M.pdiscard = [];
    log('خلص ديك اللعيبة — اتعاد خلط المرمي');
  }
  if(pileName==='s' && !M.sdeck.length && M.sdiscard.length){
    M.sdeck = shuffle(M.sdiscard); M.sdiscard = [];
    log('خلص ديك الدعم — اتعاد خلط المرمي');
  }
}

function drawFrom(pi, pile, label, key){
  var p = M.players[pi];
  if(p.noDraw){
    p.noDraw = false;
    log(esc(p.name)+' كان عليه إنذار — ضاع عليه السحب');
    endTurn(); return;
  }
  if(!pile.length){ reshuffle(key); pile = (key==='p' ? M.deck : M.sdeck); }
  if(!pile.length){ toast('الديك ده فاضى'); return; }
  if(p.hand.length>=7){ toast('إيدك مليانة — لازم تلعب كارت'); return; }
  var drawn = pile.pop();
  if(!drawn){ toast('الديك ده فاضى'); return; }
  p.hand.push(drawn);
  /* الديك فضى؟ المرمي بيرجع مكانه على طول — الجولة بتكمل لحد ما الوقت يخلص */
  if(!pile.length) reshuffle(key);
  M.anim = {id:drawn.id, kind:'draw', until:Date.now()+320};
  p.last = 'سحب من ' + label;
  sfx('draw');
  log(esc(p.name)+' سحب من ' + label);
  endTurn();
}

function drawCard(pi){ if(window.SND) SND.draw(); drawFrom(pi, M.deck, 'ديك اللعيبة', 'p'); }
function drawSupport(pi){ if(window.SND) SND.draw(); drawFrom(pi, M.sdeck, 'ديك الدعم', 's'); }

/* ---------- نهاية الجولة والنتيجة ---------- */
function endRound(){
  var rows = M.players.map(function(p,i){
    return {i:i, name:p.name, cpu:p.cpu, table:tableScore(p), hand:-handPenalty(p), total:roundScore(p)};
  });
  var best = Math.max.apply(null, rows.map(function(r){ return r.total; }));
  var winners = rows.filter(function(r){ return r.total===best; });
  winners.forEach(function(w){ M.players[w.i].wins++; });
  M.players.forEach(function(p){ p.total += roundScore(p); });
  M.endsAt = 0;
  M.roundResult = {rows:rows, winners:winners.map(function(w){ return w.name; }), round:M.round};
  M.screen='roundend';
  if(window.SND) SND.whistle();
  render();
}

/* ---------- الكمبيوتر ---------- */
function maybeCpu(){
  if(M.screen!=='table') return;
  var p = cur();
  if(!p.cpu || M.busy) return;
  M.busy = true;
  setTimeout(function(){ M.busy=false; if(M.screen==='table' && cur().cpu) cpuPlay(); }, 650);
}

/* سهل: بيلعب بأعلى قيمة على الوش، من غير تخطيط ومن غير تصويب على حد */
function easyPlan(p){
  var best=null, bestVal=-1e9;
  p.hand.forEach(function(c, ci){
    if(!canPlay(p,c)) return;
    var v;
    if(c.t==='p') v = p.table.players.length>=5 ? -1 : c.v;
    else if(c.t==='s') v = p.table.support.length>=2 ? -1 : c.v;
    else if(c.t==='x') v = Math.abs(c.v)*0.9;
    else if(c.t==='d') v = 1.2;
    else v = 0.8;
    if(v>bestVal){ bestVal=v; best={ci:ci, val:v, target:null, why:'easy'}; }
  });
  var drawVal = (M.deck.length + M.sdeck.length) ? 1.0 : -9;
  if(M.endsAt && (M.endsAt-Date.now())/1000 <= 45) drawVal = -9;
  if(!best || best.val < drawVal) return {action:'draw'};
  return {action:'play', move:best};
}

/* صعب: بيختار الديك على أساس وضع الخصم مش على أساس الناقص في إيده */
function hardPile(p){
  var opps = M.players.filter(function(o){ return o!==p; });
  if(!opps.length) return 'deck';
  var myScore = tableScore(p);
  var bestOpp = Math.max.apply(null, opps.map(tableScore));
  var deficit = bestOpp - myScore;
  var oppPlayers = Math.max.apply(null, opps.map(function(o){ return o.table.players.length; }));
  var oppSupport = Math.max.apply(null, opps.map(function(o){ return o.table.support.length; }));
  var tLeft = M.endsAt ? (M.endsAt - Date.now())/1000 : 999;
  if(deficit > 6 && tLeft > 60 && M.deck.length) return 'deck';           // محتاج نقط بسرعة
  if(oppSupport >= 2 && p.table.support.length < 2 && M.sdeck.length) return 'sdeck';  // يطابق دعمه
  if(oppPlayers >= 5 && p.table.players.length < 5 && M.deck.length) return 'deck';
  if(p.table.support.length < 2 && M.sdeck.length) return 'sdeck';
  return M.deck.length ? 'deck' : 'sdeck';
}

function cpuPlan(p){
  if((M.diff||'normal')==='easy') return easyPlan(p);
  var pi = M.players.indexOf(p);
  var opps = M.players.map(function(o,i){ return {p:o, i:i}; }).filter(function(o){ return o.i!==pi; });
  var myScore = tableScore(p);
  var leader = opps.slice().sort(function(a,b){ return tableScore(b.p)-tableScore(a.p); })[0];
  var behindBy = (leader ? tableScore(leader.p) : 0) - myScore;
  var aheadOfAll = opps.length > 0 && opps.every(function(o){ return myScore > tableScore(o.p); });
  var squadFull = p.table.players.length >= 5;
  var supFull = p.table.support.length >= 2;
  var weakestOwn = p.table.players.length ? Math.min.apply(null, p.table.players.map(function(c){ return c.v; })) : 0;
  var weakestSup = p.table.support.length ? Math.min.apply(null, p.table.support.map(function(c){ return c.v; })) : 0;
  var bestOwn = p.table.players.length ? Math.max.apply(null, p.table.players.map(function(c){ return c.v; })) : 0;
  var worstOwnPun = p.table.punish.length ? Math.max.apply(null, p.table.punish.map(function(c){ return Math.abs(c.v); })) : 0;
  var deckLow = M.deck.length <= 5;
  function bestOf(o){ return o.p.table.players.length ? Math.max.apply(null, o.p.table.players.map(function(x){ return x.v; })) : 0; }
  function lastOf(o){ return o.p.table.players.length ? o.p.table.players[o.p.table.players.length-1].v : 0; }
  var byBest = opps.slice().sort(function(a,b){ return bestOf(b)-bestOf(a); })[0];
  var HARD = (M.diff||'normal')==='hard';
  var byLast = opps.slice().sort(function(a,b){ return lastOf(b)-lastOf(a); })[0];
  var bestHandVal = 0;
  p.hand.forEach(function(c){
    if(c.t==='p' && (!squadFull || c.v > weakestOwn)) bestHandVal = Math.max(bestHandVal, c.v);
    if(c.t==='s' && c.eff!=='help' && c.eff!=='edge' && (!supFull || c.v > weakestSup)) bestHandVal = Math.max(bestHandVal, c.v*0.8);
  });
  var moves = [];

  p.hand.forEach(function(c, ci){
    if(c.t==='p'){
      var val = squadFull ? (c.v > weakestOwn ? (c.v - weakestOwn) + 0.8 : -1) : c.v;
      moves.push({ci:ci, val:val, target:null, why:'player'});
    } else if(c.t==='s' && c.eff==='help'){
      moves.push({ci:ci, val: (!supFull && behindBy >= 3) ? 2 : -0.5, target:null, why:'help'});
    } else if(c.t==='s' && c.eff==='edge'){
      moves.push({ci:ci, val: (!supFull && aheadOfAll) ? 4 : -0.5, target:null, why:'edge'});
    } else if(c.t==='s'){
      var sv;
      if(!supFull) sv = c.v * 0.85;
      else sv = (c.v > weakestSup) ? (c.v - weakestSup) * 0.8 : -1;
      moves.push({ci:ci, val:sv, target:null, why:'support'});
    } else if(c.t==='x'){
      var xv = Math.abs(c.v) * 1.05;
      if(HARD) xv += 0.6;
      if(c.eff==='skip') xv += 1.2;
      if(deckLow) xv += 2.4;
      moves.push({ci:ci, val:xv, target:leader?leader.i:null, why:'punish'});
    } else if(c.t==='d' && c.eff==='warn'){
      moves.push({ci:ci, val: M.deck.length > 12 ? 4.5 : 1.2, target:leader?leader.i:null, why:'warn'});
    } else if(c.t==='d' && (c.eff==='loan' || c.eff==='clause')){
      if(!byBest || !bestOf(byBest) || squadFull){ moves.push({ci:ci, val:-1, target:null, why:'gotcha'}); }
      else {
        var gv = bestOf(byBest) * (c.eff==='clause' ? 0.55 : 0.95);
        if(deckLow) gv -= 1.2;
        moves.push({ci:ci, val:gv, target:byBest.i, why:'gotcha'});
      }
    } else if(c.t==='d' && c.eff==='med'){
      if(!byLast || !lastOf(byLast)){ moves.push({ci:ci, val:-1, target:null, why:'med'}); }
      else moves.push({ci:ci, val: lastOf(byLast)*0.95, target:byLast.i, why:'med'});
    } else if(c.t==='d' && c.eff==='steal'){
      if(!byBest || !bestOf(byBest) || squadFull){ moves.push({ci:ci, val:-1, target:null, why:'steal'}); }
      else {
        var sval = bestOf(byBest) * 1.45;
        if(deckLow) sval -= 1.2;
        moves.push({ci:ci, val:sval, target:byBest.i, why:'steal'});
      }
    } else if(c.t==='d' && c.eff==='dump'){
      var handPun = p.hand.filter(function(x){ return x.t==='x'; }).map(function(x){ return Math.abs(x.v); });
      var dval = worstOwnPun || (handPun.length?Math.max.apply(null,handPun):0);
      moves.push({ci:ci, val:dval*1.1 - 0.2, target:leader?leader.i:null, why:'dump'});
    } else if(c.t==='k' && c.eff==='tempo'){
      moves.push({ci:ci, val: bestHandVal >= 4 ? 0.6 : 2.2, target:null, why:'tempo'});
    } else if(c.t==='k' && c.eff==='double'){
      moves.push({ci:ci, val: bestOwn>=2 ? bestOwn*0.95 : -1, target:null, why:'double'});
    } else if(c.t==='k' && c.eff==='cancel'){
      moves.push({ci:ci, val: worstOwnPun*1.05 - 0.3, target:null, why:'cancel'});
    } else if(c.t==='k' && c.eff==='peek'){
      moves.push({ci:ci, val: 0.5, target: leader?leader.i:null, why:'peek'});
    }
  });

  moves.sort(function(a,b){ return b.val-a.val; });
  var best = moves[0];
  var timeLeft = M.endsAt ? (M.endsAt - Date.now())/1000 : 999;
  var drawVal = (M.deck.length + M.sdeck.length) ? 1.15 : -9;
  if(timeLeft <= 45) drawVal = -9;   // الوقت بيخلص — مفيش سحب
  if(p.hand.length>=7) drawVal = -9;
  if(!best) return {action:'draw'};
  if(best.val < drawVal) return {action:'draw'};
  return {action:'play', move:best};
}

function cpuPlay(){
  var p = cur();
  var D = M.diff || 'normal';
  if(D!=='easy' && M.black.length && p.hand.length<=4){
    var lead = 0;
    M.players.forEach(function(o){ if(o!==p) lead = Math.max(lead, tableScore(o)); });
    var gap = lead - tableScore(p);
    if(gap > (D==='hard' ? 10 : 8) && Math.random() < (D==='hard' ? 0.5 : 0.4)){ drawBlack(M.turn); return; }
  }
  var plan = cpuPlan(p);
  if(plan.action==='draw'){
    if(D==='hard'){
      var pile = hardPile(p);
      if(pile==='deck' && M.deck.length){ drawCard(M.turn); return; }
      if(M.sdeck.length){ drawSupport(M.turn); return; }
      if(M.deck.length){ drawCard(M.turn); return; }
      endTurn(); return;
    }
    var needPlayer = (p.table.players.length < 5) || p.hand.some(function(c){ return c.t==='p'; });
    if((M.deck.length && needPlayer) || !M.sdeck.length){ if(!M.deck.length){ endTurn(); return; } drawCard(M.turn); }
    else { drawSupport(M.turn); }
    return;
  }
  var mv = plan.move;
  var picked = p.hand[mv.ci];
  if(picked && picked.t==='p' && p.table.players.length>=5){
    var wi=0;
    for(var q=1;q<p.table.players.length;q++) if(p.table.players[q].v<p.table.players[wi].v) wi=q;
    var swapped = p.table.players.splice(wi,1)[0];
    if(swapped) M.pdiscard.push(swapped);
  }
  if(picked && picked.t==='s' && p.table.support.length>=2){
    var sj=0;
    for(var q2=1;q2<p.table.support.length;q2++) if(p.table.support[q2].v<p.table.support[sj].v) sj=q2;
    var swappedS = p.table.support.splice(sj,1)[0];
    if(swappedS) M.sdiscard.push(swappedS);
  }
  if(mv.target==null && (p.hand[mv.ci].t==='x' || p.hand[mv.ci].t==='d' || p.hand[mv.ci].t==='k' && p.hand[mv.ci].eff==='peek')){
    // لو محتاج هدف ومفيش، خد أي خصم
    var others = M.players.map(function(o,i){ return i; }).filter(function(i){ return i!==M.turn; });
    mv.target = others[0];
  }
  var before = p.hand.length;
  playCard(M.turn, mv.ci, mv.target);
  if(p.hand.length===before && M.screen==='table' && M.turn===M.players.indexOf(p)) endTurn();
}

/* ---------- واجهة ---------- */
var toastT=null;
function toast(msg){
  var t = document.getElementById('mktoast');
  if(!t){
    t = document.createElement('div');
    t.id='mktoast'; t.className='mktoast';
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(function(){ t.classList.remove('on'); }, 1600);
}

function canPlay(p, c){
  if(!c) return false;
  if(c.t==='p' || c.t==='s' || c.t==='x') return true;
  if(c.t==='d' && (c.eff==='steal' || c.eff==='loan' || c.eff==='clause' || c.eff==='med' || c.eff==='warn'))
    return M.players.some(function(o){ return o!==p && o.table.players.length>0; });
  if(c.t==='d' && c.eff==='dump') return p.table.punish.length>0 || p.hand.some(function(x){ return x.t==='x'; });
  if(c.t==='k' && c.eff==='double') return p.table.players.some(function(x){ return !x.doubled; });
  if(c.t==='k' && c.eff==='cancel') return p.table.punish.length>0;
  if(c.t==='k' && c.eff==='peek') return M.players.length>1;
  return false;
}

var POSCOL = {'حارس':'#3cb478','دفاع':'#4678d2','وسط':'#e0b650','هجوم':'#e2333f'};
function posColour(c){ return POSCOL[c.pos] || '#e0b650'; }
var AV_ID = 0;
function avatarSVG(c){
  var col = posColour(c), v = ar(c.v*(c.doubled?2:1)), id = 'av'+(++AV_ID);
  return '<svg class="cavatar" viewBox="0 0 100 100" aria-hidden="true">' +
    '<defs><clipPath id="'+id+'"><circle cx="50" cy="50" r="47"/></clipPath></defs>' +
    '<circle cx="50" cy="50" r="47" fill="#111829" stroke="'+col+'" stroke-width="3.5"/>' +
    '<g clip-path="url(#'+id+')">' +
      '<path d="M20 100 v-9 a30 30 0 0 1 60 0 v9 z" fill="'+col+'"/>' +
      '<rect x="45.5" y="50" width="9" height="13" fill="#e2c4a6"/>' +
      '<ellipse cx="50" cy="40" rx="13.5" ry="15.5" fill="#e8caac"/>' +
      '<path d="M36.5 39 a13.5 15.5 0 0 1 27 0 a13.5 13.5 0 0 0 -27 0 z" fill="#26201e"/>' +
    '</g>' +
    '<text x="50" y="90" text-anchor="middle" font-family="Cairo, system-ui, sans-serif" font-weight="900" font-size="23" fill="#0e1422">'+v+'</text>' +
  '</svg>';
}

function cardHTML(c, opts){
  opts = opts || {};
  var cls = TYPES[c.t].cls + (opts.mini?' mini':(opts.small?' sm':'')) + (opts.dim?' dim':'') + ' ringed';
  var ringCol = (c.t==='p') ? posColour(c) : (TYPES[c.t].ring || '#3a4560');
  var val = '';
  if(c.t==='p') val = ar(c.v*(c.doubled?2:1)) + '★';
  else if(c.t==='s') val = '+' + ar(c.v);
  else if(c.t==='x') val = (c.v===0 ? '⛔' : '−' + ar(Math.abs(c.v)));
  else if(c.t==='d') val = c.eff==='steal' ? '🤝' : c.eff==='loan' ? '↔' : c.eff==='med' ? '🩺' : c.eff==='clause' ? '⚖️' : '↩';
  else if(c.t==='s' && c.eff==='help') val = '+' + ar(c.v);
  else if(c.t==='s' && c.eff==='edge') val = '+' + ar(c.v);
  else if(c.t==='k' && c.eff==='tempo') val = '+2';
  else if(c.t==='d' && c.eff==='warn') val = '🚫';
  else val = c.eff==='double' ? '×2' : (c.eff==='cancel' ? '↺' : (c.eff==='return' ? '🔁' : (c.eff==='close' ? '🔒' : '👁')));
  var tag = opts.tag ? '<span class="ctag">'+esc(opts.tag)+'</span>' : '';
  var typeLabel = (c.t==='p' && c.pos) ? c.pos : TYPES[c.t].label;
  var abTxt = c.eff==='help' ? '+2 لو ورا بـ3'
            : c.eff==='edge' ? '+4 لو إنت قدام'
            : c.eff==='tempo' ? 'من غير لاعب'
            : c.eff==='warn' ? 'بيلغي سحبه'
            : c.eff==='loan' ? 'لاعب من الخصم'
            : c.eff==='med' ? 'بيلغي آخر لاعب'
            : c.eff==='clause' ? 'بتدفع قيمته'
            : c.ab==='freeDouble' ? '🎁 بند جزاء'
            : c.ab==='extraDraw' ? '🃏 كارت زيادة'
            : c.ab==='cleanse' ? '🛡 يشيل عقوبة'
            : c.ab==='trapFine' ? '⚠️ غرامة −5' : '';
  var ty = opts.mini ? '' : '<span class="ctype">'+esc(typeLabel)+'</span>';
  var abHTML = abTxt ? (opts.mini
      ? '<span class="cabdot">'+(c.ab==='trapFine'?'⚠️':'★')+'</span>'
      : '<span class="cab'+(c.ab==='trapFine'?' bad':'')+'">'+abTxt+'</span>') : '';
  if(M.anim && M.anim.id===c.id && Date.now() < M.anim.until) cls += ' anim-'+M.anim.kind;
  var inner;
  if(c.t==='p' && !opts.mini){
    inner = ty + '<span class="cav">'+avatarSVG(c)+'</span><span class="cname">'+esc(c.name)+'</span>' + abHTML + tag;
    if(!opts.dim) cls += ' pcard';
  } else {
    inner = ty + '<span class="cval">'+val+'</span><span class="cname">'+esc(c.name)+'</span>' + abHTML + tag;
  }
  if(opts.act) return '<button class="mcard '+cls+'" style="--ring:'+ringCol+'" data-mk="'+opts.act+'" data-i="'+opts.i+'" data-ci="'+(opts.ci==null?'':opts.ci)+'">'+inner+'</button>';
  return '<div class="mcard '+cls+'" style="--ring:'+ringCol+'">'+inner+'</div>';
}

/* صف مضغوط للخصوم لما يبقوا ٣ — النقط وعدد اللاعبين والتشكيلة في لمحة */
function oppCompact(p, i){
  var isTurn = i===M.turn, dots = '';
  for(var k=0;k<5;k++){
    var c = p.table.players[k];
    dots += '<i class="pd'+(c?' on':'')+'"'+(c?' style="background:'+posColour(c)+'"':'')+'></i>';
  }
  return '<div class="oppcard compact'+(isTurn?' now':'')+'">' +
    '<div class="oppname">'+(p.cpu?'🤖 ':'')+esc(p.name)+'</div>' +
    '<div class="oppscore">'+ar(tableScore(p))+'</div>' +
    '<div class="pdots">'+dots+'</div>' +
    '<div class="opline">' +
      '<span class="opnum">'+ar(p.table.players.length)+'/5</span>' +
      (p.table.support.length ? '<span class="opnum sup">+'+ar(p.table.support.length)+'</span>' : '') +
      (p.table.punish.length ? '<span class="opnum bad">−'+ar(p.table.punish.length)+'</span>' : '') +
      '<span class="opnum hand">إيد '+ar(p.hand.length)+'</span>' +
    '</div>' +
  '</div>';
}

function oppHTML(p, i){
  if(M.players.length >= 4) return oppCompact(p, i);
  var isTurn = i===M.turn;
  var pl = p.table.players.map(function(c){ return cardHTML(c,{mini:true}); }).join('');
  var sp = p.table.support.map(function(c){ return cardHTML(c,{mini:true}); }).join('');
  var pu = p.table.punish.map(function(c){ return cardHTML(c,{mini:true}); }).join('');
  var rows = '';
  if(pl) rows += '<div class="zrow minirow">'+pl+'</div>';
  if(sp) rows += '<div class="zrow minirow">'+sp+'</div>';
  if(pu) rows += '<div class="zrow minirow">'+pu+'</div>';
  return '<div class="oppcard'+(isTurn?' now':'')+'">' +
    '<div class="opptop"><span class="oppname">'+(p.cpu?'🤖 ':'')+esc(p.name)+'</span>' +
      '<span class="oppscore">'+ar(tableScore(p))+'<small>نقطة</small></span></div>' +
    (rows || '<div class="oppline dimtxt">لسه مفيش لاعبين</div>') +
    '<div class="oppline">إيد '+ar(p.hand.length)+' كارت'+(p.skip?' · موقوف ⛔':'')+'</div>' +
  '</div>';
}

function tableHTML(){
  var p = cur();
  var me = M.players[M.viewer];
  var opponents = M.players.map(function(o,i){ return {o:o,i:i}; }).filter(function(x){ return x.i!==M.viewer; });
  var sumP=0, sumS=0, sumX=0;
  me.table.players.forEach(function(c){ sumP += c.v*(c.doubled?2:1); });
  me.table.support.forEach(function(c){ sumS += c.v; });
  me.table.punish.forEach(function(c){ sumX += Math.abs(c.v); });
  var myPlayers = me.table.players.map(function(c){ return cardHTML(c,{small:true}); }).join('');
  var mySlots = '';
  for(var sl=0; sl<5; sl++){
    mySlots += (sl < me.table.players.length)
      ? cardHTML(me.table.players[sl],{small:true})
      : '<div class="mcard slot"></div>';
  }
  var mySup = me.table.support.map(function(c){ return cardHTML(c,{small:true}); }).join('');
  var myPun = me.table.punish.map(function(c){ return cardHTML(c,{small:true}); }).join('');
  var myTurn = M.turn===M.viewer && !M.gate;

  var hand = me.hand.map(function(c,i){
    var ok = canPlay(me, c);
    return cardHTML(c,{act: (myTurn && ok)?'play':null, i:i, ci:i, dim: !ok || M.discard});
  }).join('');

  var bar='';
  if(M.gate){
    bar = '<div class="mkbar"><div class="barlbl">دور '+esc(p.name)+' — مرر الموبايل</div>' +
      '<button class="btn primary" data-mk="gate">اضغط تشوف كروتك</button></div>';
  } else if(myTurn){
    bar = '<div class="mkbar">' +
      '<div class="barlbl">'+(M.discard?'اختار كارت ترميه':'دورك — العب كارت أو اسحب')+'</div>' +
      '<div class="barrow">' +
      (M.deck.length ? '<button class="btn primary" data-mk="draw">لعيبة ('+ar(M.deck.length)+')</button>'
        : '<button class="btn primary" data-mk="pass">ديك اللعيبة قفل — فوّت</button>') +
      (M.sdeck.length ? '<button class="btn ghost sm" data-mk="sdraw">دعم ('+ar(M.sdeck.length)+')</button>' : '') +
      '<button class="btn ghost sm" data-mk="discard">'+(M.discard?'إلغاء':'ارمِ كارت')+'</button>' +
      '</div></div>';
  } else {
    bar = '<div class="mkbar"><div class="barlbl">دور '+esc(p.name)+'…</div>' +
      '<button class="btn ghost" disabled>استنى دورك</button></div>';
  }

  var handTitle = M.gate ? 'كروتك — مستخبية لحد ما تدوس' : (M.turn===M.viewer ? 'كروتك ('+ar(me.hand.length)+')' : 'كروتك — مستنية دورك');
  var handRow = M.gate ? '<div class="hand hide"></div>' : '<div class="hand">'+hand+'</div>';

  return '<div class="sec mksec">' +
    '<div class="mkhead">' +
      '<span class="pill">جولة <b>'+ar(M.round)+'</b>/3</span>' +
      '<span class="pill clock" id="mkclock">'+clockText()+'</span>' +
      '<span class="pill'+(M.deck.length<=6?' hot':'')+'">لعيبة <b>'+ar(M.deck.length)+'</b></span>' +
      '<span class="pill">دعم <b>'+ar(M.sdeck.length)+'</b></span>' +
      (M.closing ? '<span class="pill hot">آخر لفة</span>' : '') +
      '<button class="pillbtn blk" data-mk="blacksheet">🖤 السودا ('+ar(M.black.length)+')</button>' +
      '<button class="pillbtn snd" data-mk="mute" aria-label="الصوت">'+((window.SND&&SND.isMuted())?'🔇':'🔊')+'</button>' +
      '<button class="pillbtn q" data-mk="howto" aria-label="إزاي تلعب">؟</button>' +
    '</div>' +
    '<div class="zonecap">'+(opponents.length>1?'الخصوم — ده اللي عندهم':'الخصم — ده اللي عنده')+'</div>' +
    '<div class="opps">'+opponents.map(function(x){ return oppHTML(x.o, x.i); }).join('')+'</div>' +
    '<div class="myzone">' +
      '<div class="zhead"><span class="zlabel">تشكيلتك إنت <span class="cap">'+ar(me.table.players.length)+'/'+ar(5)+' لاعبين</span></span>' +
        '<span class="zscore">'+ar(tableScore(me))+'<small>نقطة</small></span></div>' +
      '<div class="zrow">'+mySlots+'</div>' +
      (mySup? '<div class="zrow small">'+mySup+'</div>' : '') +
      (myPun? '<div class="zrow small">'+myPun+'</div>' : '') +
      '<div class="zbreak">لاعبين '+ar(sumP)+' + دعم '+ar(sumS)+' − عقوبات '+ar(sumX)+' = <b>'+ar(tableScore(me))+'</b>' +
        (handPenalty(me)? ' · وعقوبة سايبها في إيدك −'+ar(handPenalty(me)) : '') + '</div>' +
    '</div>' +
    '<div class="handwrap"><div class="zlabel">'+handTitle+'</div>'+handRow+'</div>' +
    bar +
    '<div class="mklog">'+M.log.slice(0,1).map(function(l){ return '<div>'+l+'</div>'; }).join('')+'</div>' +
    (M.pending && M.pending.kind? swapSheet() : (M.pending? targetSheet() : '')) +
    (M.peek? peekSheet() : '') +
    (M.rules? rulesSheet() : '') +
    (M.blackOpen? blackSheet() : '') +
    (M.howto? howtoHTML() : '') +
  '</div>';
}

function blackSheet(){
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">🖤 الكومة السودا</div>' +
    '<div class="ansline">بدل السحب العادي تقدر تسحب من هنا. اللي بيطلع منها بيحصلك على طول — مفيش كارت في إيدك تتحكم فيه، ومفيش ضمان.</div>' +
    '<div class="ansline" style="font-size:12.5px;color:#9db3a7">فاضل في الكومة '+ar(M.black.length)+' كارت. اللي جواها مش معلن — تسحب وتشوف.</div>' +
    '<button class="btn primary" data-mk="blackdraw">اسحب من السودا</button>' +
    '<button class="btn ghost" data-mk="blackclose">أرجع للسوق العادي</button>' +
  '</div></div>';
}

function howtoHTML(){
  return '<div class="sheet mkhowto"><div class="sheetIn">' +
    '<div class="verdict">إزاي تلعب الميركاتو</div>' +
    '<ol class="howlist">' +
      '<li><b>إيدك 5 كروت مستخبية</b><span>في دورك: نزّل كارت قدامك، أو اسحب كارت من السوق.</span></li>' +
      '<li><b>الكارت الأزرق لاعب</b><span>بيقعد قدامك لحد آخر الجولة، وهو اللي بيجيب النقط. أقصى 5 لاعبين.</span></li>' +
      '<li><b>الدهبي بياخد من خصمك، والأحمر بينزل عليه</b><span>الانتقال بيخطف لاعب من عنده ويحطه عندك. العقوبة بتنقص من نقطه أو تفوّته دوره — ولو سبتها في إيدك بتنقص منك إنت.</span></li>' +
      '<li><b>الأخضر والأرجواني بيظبطوا الطربيزة</b><span>الدعم بيزيدك، والحركة بتضاعف لاعب عندك أو تلغي عقوبة عليك أو تكشف إيد خصمك.</span></li>' +
    '</ol>' +
    '<div class="howfoot">3 جولات · مجموعك = لاعبينك + الدعم − العقوبات · اللي مجموعه أعلى يكسب</div>' +
    '<button class="btn primary" data-mk="closehowto">فهمت، يلا نلعب</button>' +
    '<button class="btn ghost" data-mk="rules">القواعد كلها بالتفصيل</button>' +
  '</div></div>';
}

function swapSheet(){
  var pend = M.pending;
  var me = M.players[M.viewer];
  var list = pend.kind==='swapP' ? me.table.players : me.table.support;
  var c = me.hand[pend.cardIdx];
  var body = list.map(function(x,i){
    var val = x.t==='p' ? ar(x.v)+'★' : '+'+ar(x.v);
    return '<button class="target" data-mk="swap" data-i="'+i+'"><span class="tname">'+esc(x.name)+' · '+val+'</span>' +
      '<span class="tsub">تستغنى عنه وتنزل «'+esc(c?c.name:'')+'» بداله</span></button>';
  }).join('');
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">التشكيلة كاملة</div>' +
    '<div class="ansline">استغنى عن مين عشان تنزل «'+esc(c?c.name:'')+'»؟</div>' + body +
    '<button class="btn ghost" data-mk="cancelpend">إلغاء</button>' +
  '</div></div>';
}

function targetSheet(){
  var pend = M.pending;
  var c = M.players[M.viewer].hand[pend.cardIdx];
  var title = 'على مين؟';
  var body = M.players.map(function(o,i){
    if(i===M.viewer) return '';
    var extra = '';
    if(c && c.t==='d' && (c.eff==='steal'||c.eff==='loan'||c.eff==='clause')){
      extra = o.table.players.length
        ? '<span class="tsub">'+o.table.players.map(function(x){ return esc(x.name)+' '+ar(x.v)+'★'; }).join(' · ')+'</span>'
        : '<span class="tsub dimtxt">مفيش لاعبين</span>';
    } else {
      extra = '<span class="tsub">مجموع الطربيزة '+ar(tableScore(o))+'</span>';
    }
    return '<button class="target" data-mk="target" data-i="'+i+'"><span class="tname">'+esc(o.name)+'</span>'+extra+'</button>';
  }).join('');
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">'+esc(c?c.name:'')+'</div>' +
    '<div class="ansline">اختار الخصم</div>' + body +
    '<button class="btn ghost" data-mk="cancelpend">إلغاء</button>' +
  '</div></div>';
}

function peekSheet(){
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">👁 كروت '+esc(M.peek.name)+'</div>' +
    '<div class="zrow">'+M.peek.cards.map(function(c){ return cardHTML(c,{small:true}); }).join('')+'</div>' +
    '<button class="btn primary" data-mk="clospeek">تمام</button>' +
  '</div></div>';
}

function rulesSheet(){
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">إزاي نلعب الميركاتو</div>' +
    '<div class="ansline" style="line-height:1.95">' +
      '١ · كل واحد بيبدأ بـ5 كروت في إيده، والسوق في النص.<br>' +
      '٢ · دورك: تلعب كارت، أو تسحب كارت من السوق.<br>' +
      '٣ · كارت اللاعب بينزل قصادك وبيجيب نقط (★). أقصى 5 لاعبين في التشكيلة.<br>' +
      '٤ · كارت الدعم بيزود نقطك (+)، وأقصى كارتين دعم.<br>' +
      '٥ · كارت العقوبة بينزل على خصمك وينقص نقطه (−)، والإيقاف بيخليه يفوت دوره.<br>' +
      '٦ · الانتقالات: «خطف لاعب» بياخد أقوى لاعب من خصمك، و«إعارة ثقيلة» بترمي عقوبة من عندك عليه.<br>' +
      '٧ · الحركات: «بند جزاء» بيضاعف لاعب عندك، و«مراجعة» بتلغي عقوبة عليك، و«كشف أوراق» بيوريك إيد خصم.<br>' +
      '٨ · الجولة بتخلص لما السوق يفضى، وكل واحد بياخد دور أخير. أي عقوبة سايبة في إيدك بتنقص منك.<br>' +
      '٩ · اللاعبين مراكز: حارس +5، دفاع +1 لـ+4، وسط +6 لـ+10، هجوم +8 لـ+12.<br>' +
      '١٠ · بعض اللاعبين معاهم حاجة: 🎁 بند جزاء، 🃏 كارت زيادة، 🛡 يشيل عقوبة — وفيه صفقات رخيصة ⚠️ بتلبسك غرامة −5.<br>' +
      '١١ · 🖤 الكومة السودا: ديك تاني فيه ١٤ كارت، وعدد الكروت اللي فاضلة فيه ظاهر. اللي جواه مش معلن — تسحب وتشوف، وكل اللي بيطلع منها بيحصلك على طول من غير ما يعدي على إيدك. مخاطرة، ومش مضمونة.<br>' +
      '١٢ · مجموعك = نقط اللاعيبة + الدعم − العقوبات. أعلى مجموع يكسب الجولة، و3 جولات = الماتش.' +
    '</div>' +
    '<button class="btn primary" data-mk="closerules">تمام</button>' +
  '</div></div>';
}

function roundEndHTML(){
  var r = M.roundResult;
  var rows = r.rows.slice().sort(function(a,b){ return b.total-a.total; });
  var last = r.round>=3;
  return '<div class="sec">' +
    '<div class="rtop">' +
      '<div class="trophy">'+(r.winners.length>1?'🤝':'🏆')+'</div>' +
      '<div class="winner">'+(r.winners.length>1?'تعادل: '+esc(r.winners.join(' و ')):esc(r.winners[0])) +
        '<small>كسب الجولة '+ar(r.round)+'</small></div>' +
      '<div class="ranklist">' + rows.map(function(x,k){
        return '<div class="rank'+(k===0?' first':'')+'">' +
          '<span class="pos">'+ar(k+1)+'</span>' +
          '<span class="who"><span class="nm">'+(x.cpu?'🤖 ':'')+esc(x.name)+'</span>' +
            '<span class="sub">تشكيلة '+ar(x.table)+' · إيد '+ar(x.hand)+'</span></span>' +
          '<span class="sc">'+ar(x.total)+'</span></div>';
      }).join('') + '</div>' +
      '<div class="foot">المجموع الكلي: ' + M.players.map(function(p){ return esc(p.name)+' '+ar(p.total); }).join(' · ') + '</div>' +
    '</div>' +
    (last
      ? '<button class="btn primary" data-mk="matchend">شوف نتيجة الماتش</button>'
      : '<button class="btn primary" data-mk="nextround">الجولة اللي بعدها</button>') +
    '<button class="btn ghost" data-mk="newmatch">لعبة جديدة</button>' +
  '</div>';
}

function matchEndHTML(){
  var rows = M.players.map(function(p){ return {name:p.name, cpu:p.cpu, total:p.total, wins:p.wins}; })
    .sort(function(a,b){ return b.total-a.total; });
  var top = rows[0].total, tie = rows.filter(function(r){ return r.total===top; });
  return '<div class="sec">' +
    '<div class="rtop">' +
      '<div class="trophy">🏆</div>' +
      '<div class="winner">'+(tie.length>1?'تعادل!':esc(rows[0].name)) +
        '<small>'+(tie.length>1? 'الكل '+ar(top)+' نقطة' : 'كسب الماتش بـ '+ar(top)+' نقطة')+'</small></div>' +
      '<div class="ranklist">' + rows.map(function(x,k){
        return '<div class="rank'+(k===0?' first':'')+'">' +
          '<span class="pos">'+ar(k+1)+'</span>' +
          '<span class="who"><span class="nm">'+(x.cpu?'🤖 ':'')+esc(x.name)+'</span>' +
            '<span class="sub">'+ar(x.wins)+' جولات مكسوبة</span></span>' +
          '<span class="sc">'+ar(x.total)+'</span></div>';
      }).join('') + '</div>' +
    '</div>' +
    '<button class="btn primary" data-mk="newmatch">العب تاني</button>' +
  '</div>';
}

function setupHTML(){
  var chips = '';
  var opts = [{k:'solo', n:'لوحدي'}].concat([2,3,4].map(function(n){ return {k:'group', n:ar(n)}; }));
  chips = opts.map(function(o){
    var on = (o.k==='solo' && M.mode==='solo') || (o.k==='group' && M.mode==='group' && M.count===+o.n);
    return '<button class="chip'+(on?' on':'')+'" data-mk="mode" data-mode="'+o.k+'" data-n="'+(o.n||2)+'">'+o.n+'</button>';
  }).join('');

  var rows='';
  if(M.mode==='group'){
    for(var i=0;i<M.count;i++){
      rows += '<div class="nameRow"><button class="who-btn'+(M.cpu[i]?' cpu':'')+'" data-mk="toggle" data-i="'+i+'">'+(M.cpu[i]?'🤖':'👤')+'</button>' +
        '<input data-mk="name" data-i="'+i+'" value="'+esc(M.names[i]||'')+'" placeholder="لاعب '+ar(i+1)+'" maxlength="14" autocomplete="off"></div>';
    }
  }

  var diffs = [{k:'easy',n:'سهل'},{k:'normal',n:'عادي'},{k:'hard',n:'صعب'}];
  var dchips = diffs.map(function(d){
    return '<button class="chip'+((M.diff||'normal')===d.k?' on':'')+'" data-mk="diff" data-d="'+d.k+'">'+d.n+'</button>';
  }).join('');

  return '<div class="sec">' +
    '<div class="sechead"><h2>الميركاتو</h2><span class="soonpill">جديد</span></div>' +
    '<p class="lead">كل واحد بيدير نادي. اجمع لاعبين بنقط، دعم يزودك، وارمي عقوبات على خصمك. الجولة بتخلص لما السوق يفضى — واللي معاه أعلى مجموع يكسب.</p>' +
    '<div class="label" style="margin-top:14px">مين بيلعب؟</div>' +
    '<div class="row">'+chips+'</div>' +
    (M.mode==='group' ? '<div class="label">الأسماء (واضغط على 👤 لو عايز تخليه 🤖)</div><div class="names">'+rows+'</div>' : '') +
    '<div class="label" style="margin-top:12px">مستوى الكمبيوتر</div>' +
    '<div class="row">'+dchips+'</div>' +
    '<div class="spacer"></div>' +
    '<button class="btn primary" data-mk="start">يلا نلعب</button>' +
    '<button class="btn ghost" data-mk="rules">القواعد</button>' +
    '<div class="foot">موبايل واحد بيعدّي بين اللاعيبة · 3 جولات</div>' +
    (M.rules? rulesSheet() : '') +
    (M.howto? howtoHTML() : '') +
  '</div>';
}

function clockText(){
  if(!M.endsAt) return '5:00';
  var left = Math.max(0, Math.ceil((M.endsAt - Date.now())/1000));
  var m = Math.floor(left/60), sec = left%60;
  return ar(m)+':'+(sec<10?'0':'')+ar(sec);
}

var lastTickSec = -1;
function tickClock(){
  if(M.screen!=='table' || !M.endsAt) return;
  var left = M.endsAt - Date.now();
  var el = document.getElementById('mkclock');
  if(el){
    var secs = Math.max(0, Math.ceil(left/1000));
    var m = Math.floor(secs/60), sec = secs%60;
    el.textContent = ar(m)+':'+(sec<10?'0':'')+ar(sec);
    el.classList.toggle('low', secs <= 45);
  }
  if(el && secs <= 45 && secs > 0 && secs !== lastTickSec){ lastTickSec = secs; if(window.SND) SND.tick(); }
  if(left <= 0){ endRound(); }
}
setInterval(tickClock, 250);

var howtoChecked=false;
function view(){
  if(!howtoChecked){
    howtoChecked=true;
    try{ if(!localStorage.getItem('mk_howto')) M.howto=true; }catch(e){ M.howto=true; }
  }
  if(M.screen==='setup') return setupHTML();
  if(M.screen==='table') return tableHTML();
  if(M.screen==='roundend') return roundEndHTML();
  if(M.screen==='matchend') return matchEndHTML();
  return setupHTML();
}

function render(){ if(!window.MK_ACTIVE) return; app.innerHTML = view(); }

/* ---------- الأحداث ---------- */
function click(ev){
  var t = ev.target.closest('[data-mk]');
  if(!t) return;
  var act = t.getAttribute('data-mk');
  if(act!=='mute' && window.SND) SND.btn();

  if(act==='mute'){ if(window.SND) SND.toggle(); render(); return; }
  if(act==='name') return;
  if(act==='mode'){ M.mode = t.getAttribute('data-mode'); if(M.mode==='group') M.count = +t.getAttribute('data-n'); sfx('tap'); render(); return; }
  if(act==='diff'){ M.diff = t.getAttribute('data-d') || 'normal'; sfx('tap'); render(); return; }
  if(act==='toggle'){ var i=+t.getAttribute('data-i'); M.cpu[i]=!M.cpu[i]; sfx('tap'); render(); return; }
  if(act==='start'){ sfx('tap'); startMatch(); return; }
  if(act==='rules'){ M.rules=true; M.howto=false; render(); return; }
  if(act==='howto'){ M.howto=true; sfx('tap'); render(); return; }
  if(act==='closehowto'){ M.howto=false; try{ localStorage.setItem('mk_howto','1'); }catch(e){} sfx('tap'); render(); return; }
  if(act==='closerules'){ M.rules=false; render(); return; }
  if(act==='gate'){ M.gate=false; M.viewer=M.turn; sfx('tap'); render(); return; }
  if(act==='draw'){ if(cur().cpu) return; drawCard(M.turn); return; }
  if(act==='sdraw'){ if(cur().cpu) return; drawSupport(M.turn); return; }
  if(act==='pass'){ if(cur().cpu) return; endTurn(); return; }
  if(act==='blacksheet'){ M.blackOpen=true; if(window.SND){ SND.blackRise(); SND.hbStart(); } render(); return; }
  if(act==='blackclose'){ M.blackOpen=false; if(window.SND) SND.hbStop(); render(); return; }
  if(act==='blackdraw'){ if(cur().cpu || M.turn!==M.viewer || M.gate) return; drawBlack(M.viewer); return; }
  if(act==='nextround'){ M.round++; M.screen='table'; startRound(); return; }
  if(act==='matchend'){ M.screen='matchend';
    if(window.SND){ var humanWon = M.players.some(function(p){ return !p.cpu && p.total === Math.max.apply(null, M.players.map(function(x){return x.total;})); });
      if(humanWon) SND.win(); }
    render(); return; }
  if(act==='newmatch'){ M.screen='setup'; render(); return; }
  if(act==='clospeek'){ M.peek=null; render(); return; }
  if(act==='discard'){ M.discard=!M.discard; sfx('tap'); render(); return; }
  if(act==='cancelpend'){ M.pending=null; render(); return; }
  if(act==='swap'){
    var si = +t.getAttribute('data-i');
    var pend2 = M.pending; if(!pend2) return;
    var me2 = M.players[M.viewer];
    var list2 = pend2.kind==='swapP' ? me2.table.players : me2.table.support;
    list2.splice(si,1);
    M.pending=null;
    if(pend2.then==='target'){ M.pending={cardIdx:pend2.cardIdx}; render(); return; }
    playCard(M.viewer, pend2.cardIdx, null);
    return;
  }
  if(act==='target'){
    var ti = +t.getAttribute('data-i');
    var pend = M.pending; if(!pend) return;
    M.pending=null;
    playCard(M.viewer, pend.cardIdx, ti);
    return;
  }
  if(act==='play'){
    if(M.turn!==M.viewer || M.gate) return;
    var ci = +t.getAttribute('data-ci');
    var c = M.players[M.viewer].hand[ci];
    if(!c) return;
    if(M.discard){
      M.players[M.viewer].hand.splice(ci,1);
      log(esc(M.players[M.viewer].name)+' رمى كارت');
      sfx('tap'); endTurn(); return;
    }
    if(c.t==='p' && M.players[M.viewer].table.players.length>=5){ M.pending={cardIdx:ci,kind:'swapP'}; render(); return; }
    if(c.t==='d' && (c.eff==='steal'||c.eff==='loan'||c.eff==='clause') && M.players[M.viewer].table.players.length>=5){ M.pending={cardIdx:ci,kind:'swapP',then:'target'}; render(); return; }
    if(c.t==='s' && M.players[M.viewer].table.support.length>=2){ M.pending={cardIdx:ci,kind:'swapS'}; render(); return; }
    if(c.t==='x' || (c.t==='d') || (c.t==='k' && c.eff==='peek')){
      if(M.players.length<2) return;
      M.pending = {cardIdx:ci};
      sfx('tap'); render(); return;
    }
    playCard(M.viewer, ci, null);
    return;
  }
}

document.addEventListener('input', function(ev){
  var t = ev.target;
  if(t && t.getAttribute && t.getAttribute('data-mk')==='name'){
    M.names[+t.getAttribute('data-i')] = t.value;
  }
});

window.MK = {
  view:view, click:click, render:render, resume:maybeCpu, state:M,
  /* المحرك نفسه مكشوف للأونلاين: نفس القواعد بالحرف، مفيش نسخة تانية */
  engine:{
    startMatch:startMatch, startRound:startRound, playCard:playCard,
    drawCard:drawCard, drawSupport:drawSupport, drawBlack:drawBlack,
    endTurn:endTurn, endRound:endRound, resetRound:resetRound
  },
  ui:{
    cardHTML:cardHTML, canPlay:canPlay, tableScore:tableScore, handPenalty:handPenalty,
    roundScore:roundScore, rulesSheet:rulesSheet, howtoHTML:howtoHTML, blackSheet:blackSheet,
    clockText:clockText, posColour:posColour, TYPES:TYPES, ROUND_SECS:ROUND_SECS, log:log
  }
};
})();
