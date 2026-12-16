(function(){
'use strict';

var COLORS = [
  {name:'أصفر',    hex:'#f0c04b', hex2:'#c9962a', dark:true,  d:1},
  {name:'تركواز',  hex:'#2bc9c4', hex2:'#1a9c99', dark:false, d:1},
  {name:'أخضر',    hex:'#35c46f', hex2:'#219353', dark:false, d:1},
  {name:'أزرق',    hex:'#3f7bf5', hex2:'#2857bd', dark:false, d:2},
  {name:'برتقالي', hex:'#f28a2e', hex2:'#c16515', dark:false, d:2},
  {name:'وردي',    hex:'#ec4899', hex2:'#b52d72', dark:false, d:2},
  {name:'أحمر',    hex:'#e8473f', hex2:'#b02a24', dark:false, d:3},
  {name:'بنفسجي',  hex:'#8f5cf6', hex2:'#6636c4', dark:false, d:3},
  {name:'فضي',     hex:'#cfd8e3', hex2:'#9aa8b8', dark:true,  d:3}
];
var PTS  = {1:1, 2:2, 3:3};
var TIME = {1:20, 2:25, 3:30};
var DIFF = {1:'سهل', 2:'متوسط', 3:'صعب'};
var LETTERS = ['1','2','3','4'];

var S = {
  screen:'intro', cat:'all', count:2, names:['','','',''],
  players:[], turn:0, board:[], used:{},
  q:null, tl:0, tt:0, raf:0, last:0, chosen:-1, result:null, bonus:false,
  sheet:null
};

var app = document.getElementById('app');
var tabs = document.getElementById('tabs');
var SEC = 'metkato';

function ar(n){ return String(n); }
function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function esc(s){
  return String(s).replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function ptsWord(n){ return n===1 ? 'نقطة' : (n===2 ? 'نقطتين' : 'نقاط'); }
function el(html){ var d=document.createElement('div'); d.innerHTML=html.trim(); return d.firstChild; }

var AC=null;
function tone(freq, dur, type, gain){
  try{
    if(!AC) AC = new (window.AudioContext||window.webkitAudioContext)();
    var o=AC.createOscillator(), g=AC.createGain();
    o.type=type||'sine'; o.frequency.value=freq;
    g.gain.value=gain||0.06;
    o.connect(g); g.connect(AC.destination);
    var t=AC.currentTime;
    g.gain.setValueAtTime(g.gain.value,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
function sfx(kind){
  if(kind==='good'){ tone(660,0.12,'triangle',0.07); setTimeout(function(){tone(990,0.16,'triangle',0.06);},110); }
  else if(kind==='bad'){ tone(200,0.22,'sawtooth',0.05); setTimeout(function(){tone(150,0.26,'sawtooth',0.045);},130); }
  else if(kind==='tick'){ tone(880,0.05,'square',0.03); }
  else if(kind==='tap'){ tone(420,0.04,'sine',0.035); }
}
function buzz(ms){ if(navigator.vibrate){ try{ navigator.vibrate(ms); }catch(e){} } }

function inCat(q){ return S.cat==='all' || q.c===S.cat; }
function catName(){
  if(S.cat==='all') return 'كل الأقسام';
  for(var i=0;i<CATS.length;i++) if(CATS[i].id===S.cat) return CATS[i].name;
  return 'كل الأقسام';
}
function catCount(id){
  return QUESTIONS.filter(function(q){ return id==='all' || q.c===id; }).length;
}
function pickQuestions(d, n){
  var pool = QUESTIONS.filter(function(q){ return q.d===d && inCat(q) && !S.used[q.q]; });
  shuffle(pool);
  var out = pool.slice(0,n);
  if(out.length < n){
    var all = QUESTIONS.filter(function(q){ return q.d===d && inCat(q) && out.indexOf(q)<0; });
    shuffle(all);
    out = out.concat(all.slice(0, n-out.length));
  }
  out.forEach(function(q){ S.used[q.q]=1; });
  return out;
}

function buildBoard(){
  var byD = {1:pickQuestions(1,3), 2:pickQuestions(2,3), 3:pickQuestions(3,3)};
  S.board = COLORS.map(function(c){
    return {name:c.name, hex:c.hex, hex2:c.hex2, dark:c.dark, d:c.d, pts:PTS[c.d], used:false, q:byD[c.d].pop()};
  });
  shuffle(S.board);
}

function startGame(){
  S.players = [];
  for(var i=0;i<S.count;i++){
    var nm = (S.names[i]||'').trim() || ('لاعب ' + ar(i+1));
    S.players.push({name:nm, score:0, right:0, asked:0});
  }
  S.turn=0; S.used={};
  buildBoard();
  go('board');
}

function go(screen){
  cancelAnimationFrame(S.raf);
  S.screen=screen; S.sheet=null;
  render();
}

function scoresHTML(){
  return '<div class="scores">' + S.players.map(function(p,i){
    return '<div class="pcard'+(i===S.turn?' now':'')+'">' +
      '<div class="pname">'+esc(p.name)+'</div>' +
      '<div class="pval">'+ar(p.score)+'</div></div>';
  }).join('') + '</div>';
}

function introHTML(){
  return '<div class="screen intro">' +
    '<div class="kicker">تحدي كورة</div>' +
    '<h1 class="brand">تمريرة</h1>' +
    '<p class="tag">٩ ألوان… ٩ أسئلة. اختار لون، جاوب قبل ما الوقت يخلص، واجمع أكتر نقاط.</p>' +
    '<div class="badges"><span class="badge">⚽ أسئلة كورة</span><span class="badge">⏱ مؤقت</span><span class="badge">👥 من ١ لـ ٤</span></div>' +
    '<div class="dots">' + COLORS.map(function(c){ return '<i style="background:'+c.hex+'"></i>'; }).join('') + '</div>' +
    '<div class="spacer"></div>' +
    '<div class="catpick">' +
      '<div class="catlabel">اختار القسم</div>' +
      '<div class="cats">' +
        '<button class="catchip'+(S.cat==='all'?' on':'')+'" data-act="cat" data-c="all">كل الأقسام<span>'+ar(catCount('all'))+'</span></button>' +
        CATS.map(function(c){
          return '<button class="catchip'+(S.cat===c.id?' on':'')+'" data-act="cat" data-c="'+c.id+'">'+c.icon+' '+c.name+'<span>'+ar(catCount(c.id))+'</span></button>';
        }).join('') +
      '</div>' +
    '</div>' +
    '<button class="btn primary" data-act="setup">يلا نلعب</button>' +
    '<button class="btn ghost" data-act="rules">القواعد</button>' +
    '<div class="foot">لعبة للقعدة — موبايل واحد بيعدّي بين اللاعيبة</div>' +
  '</div>';
}

function setupHTML(){
  var chips='';
  for(var n=1;n<=4;n++) chips += '<button class="chip'+(S.count===n?' on':'')+'" data-act="count" data-n="'+n+'">'+ar(n)+'</button>';
  var rows='';
  for(var i=0;i<S.count;i++){
    rows += '<div class="nameRow"><span class="dot" style="background:'+COLORS[i*2].hex+'"></span>' +
      '<input data-act="name" data-i="'+i+'" value="'+esc(S.names[i]||'')+'" placeholder="لاعب '+ar(i+1)+'" maxlength="14" autocomplete="off"></div>';
  }
  return '<div class="screen">' +
    '<div class="head"><h2>مين بيلعب؟</h2><button class="iconbtn" data-act="home">✕</button></div>' +
    '<div class="label">عدد اللاعيبة</div>' +
    '<div class="row">'+chips+'</div>' +
    '<div class="label">الأسماء (اختياري)</div>' +
    '<div class="names">'+rows+'</div>' +
    '<div class="spacer"></div>' +
    '<button class="btn primary" data-act="start">ابدأ الماتش</button>' +
  '</div>';
}

function boardHTML(){
  var left = S.board.filter(function(t){ return !t.used; }).length;
  var tiles = S.board.map(function(t,i){
    if(t.used) return '<div class="tile gone">تم ✔</div>';
    return '<button class="tile'+(t.dark?' dark':'')+'" data-act="pick" data-i="'+i+'" ' +
      'style="background:linear-gradient(165deg,'+t.hex+','+t.hex2+')">' +
      '<span class="cname">'+t.name+'</span>' +
      '<span class="cpts">'+ar(t.pts)+'</span>' +
      '<span class="cdiff">'+DIFF[t.d]+'</span></button>';
  }).join('');
  return '<div class="screen">' +
    scoresHTML() +
    '<div class="head" style="margin-top:6px">' +
      '<div class="turnline">دور <b>'+esc(S.players[S.turn].name)+'</b></div>' +
      '<button class="pillbtn" data-act="rules">القواعد</button>' +
    '</div>' +
    '<div class="turnline" style="font-size:12.5px;margin-top:-4px">فاضل '+ar(left)+' ألوان · '+esc(catName())+'</div>' +
    '<div class="board">'+tiles+'</div>' +
    '<div class="foot">اختار لون من اللوحة، والسؤال بيظهر للكل</div>' +
  '</div>';
}

function questionHTML(){
  var q=S.q;
  var opts = q.opts.map(function(o,i){
    var cls='opt';
    if(S.result){
      if(i===q.correct) cls+=' right';
      else if(i===S.chosen) cls+=' wrong';
      else cls+=' dim';
    }
    return '<button class="'+cls+'" data-act="opt" data-i="'+i+'"'+(S.result?' disabled':'')+'>' +
      '<span class="k">'+LETTERS[i]+'</span><span>'+esc(o)+'</span></button>';
  }).join('');
  return '<div class="screen">' +
    '<div class="qhead">' +
      '<span class="pill">لون <b>'+q.tile.name+'</b> · '+DIFF[q.d]+' · <b>'+ar(q.tile.pts)+'</b> '+ptsWord(q.tile.pts)+'</span>' +
      '<div class="timerwrap"><svg class="ring" viewBox="0 0 56 56">' +
        '<circle class="bg" cx="28" cy="28" r="19"></circle>' +
        '<circle class="fg" cx="28" cy="28" r="19" style="stroke-dasharray:119.4;stroke-dashoffset:0"></circle>' +
      '</svg><div class="tnum">'+ar(Math.ceil(S.tl))+'</div></div>' +
    '</div>' +
    '<div class="qcard"><span>'+esc(q.text)+'</span></div>' +
    '<div class="opts">'+opts+'</div>' +
    '<div class="turnline" style="justify-content:center;padding-top:6px">دور <b>'+esc(S.players[S.turn].name)+'</b></div>' +
  '</div>';
}

function resultsHTML(){
  var ranked = S.players.map(function(p,i){ return {p:p, i:i}; }).sort(function(a,b){
    return b.p.score - a.p.score || b.p.right - a.p.right;
  });
  var top = ranked[0].p.score, tie = ranked.filter(function(r){ return r.p.score===top; });
  var head;
  if(S.players.length===1){
    head = '<div class="winner">'+esc(ranked[0].p.name)+'<small>خلّصت الماتش بـ '+ar(top)+' نقطة</small></div>';
  } else if(tie.length>1){
    head = '<div class="winner">تعادل!<small>'+tie.map(function(r){return esc(r.p.name);}).join(' و ')+' — كل واحد '+ar(top)+' نقطة</small></div>';
  } else {
    head = '<div class="winner">'+esc(ranked[0].p.name)+'<small>كسب الماتش بـ '+ar(top)+' نقطة</small></div>';
  }
  var rows = ranked.map(function(r,k){
    return '<div class="rank'+(k===0?' first':'')+'">' +
      '<span class="pos">'+ar(k+1)+'</span>' +
      '<span class="who"><span class="nm">'+esc(r.p.name)+'</span>' +
        '<span class="sub">'+ar(r.p.right)+' صح من '+ar(r.p.asked)+'</span></span>' +
      '<span class="sc">'+ar(r.p.score)+'</span></div>';
  }).join('');
  return '<div class="screen result">' +
    '<div class="rtop">' +
      '<div class="trophy">🏆</div>' + head +
      '<div class="ranklist">'+rows+'</div>' +
      '<div class="foot" style="margin-top:2px">اللوحة خلصت · 9 أسئلة</div>' +
    '</div>' +
    '<button class="btn primary" data-act="again">العب تاني</button>' +
    '<button class="btn ghost" data-act="setup">لاعيبة جدد</button>' +
  '</div>';
}

function rulesHTML(){
  return '<div class="sheet"><div class="sheetIn">' +
    '<div class="verdict">إزاي نلعب</div>' +
    '<div class="ansline" style="line-height:2">' +
      '١ · اللوحة فيها ٩ ألوان، وكل لون عليه صعوبة ونقاط: سهل <b>١</b> · متوسط <b>٢</b> · صعب <b>٣</b>.<br>' +
      '٢ · صاحب الدور يختار لون، والسؤال بيظهر للكل على الشاشة.<br>' +
      '٣ · جاوب صح؟ تاخد نقاط اللون.<br>' +
      '٤ · جاوبت في نص الوقت؟ <b>+١</b> بونص سرعة.<br>' +
      '٥ · غلط أو الوقت خلص؟ صفر، والدور بيروح للي بعدك.<br>' +
      '٦ · اللوحة خلصت؟ اللي معاه أكتر نقاط يكسب الماتش.' +
    '</div>' +
    '<button class="btn primary" data-act="closesheet">تمام</button>' +
    '<button class="btn ghost" data-act="home" style="margin-top:8px">الرئيسية</button>' +
  '</div></div>';
}

function syncTabs(){
  var btns = tabs.querySelectorAll('.tab');
  for(var i=0;i<btns.length;i++){
    var on = btns[i].getAttribute('data-sec')===SEC;
    btns[i].classList.toggle('on', on);
  }
}

function setSection(sec){
  if(sec!==SEC){
    if(SEC==='quiz' && S.screen==='question' && !S.result) cancelAnimationFrame(S.raf);
    SEC = sec;
  }
  render();
  if(SEC==='quiz' && S.screen==='question' && !S.result && !S.sheet) startTimer();
  if(SEC==='metkato' && window.MK && MK.resume) MK.resume();
}

function render(){
  syncTabs();
  window.MK_ACTIVE = (SEC==='metkato');
  if(SEC==='metkato'){ if(window.MK) app.innerHTML = MK.view(); return; }
  if(S.screen==='intro') app.innerHTML = introHTML();
  else if(S.screen==='setup') app.innerHTML = setupHTML();
  else if(S.screen==='board') app.innerHTML = boardHTML();
  else if(S.screen==='question'){ app.innerHTML = questionHTML(); paintTimer(); }
  else if(S.screen==='results') app.innerHTML = resultsHTML();
  if(S.sheet==='rules') app.appendChild(el(rulesHTML()));
  if(S.sheet==='answer') app.appendChild(el(answerSheetHTML()));
}

function timerStep(now){
  S.tl = Math.max(0, (S.deadline - now)/1000);
  var c = Math.ceil(S.tl);
  if(c<=5 && c!==S.ticked){ S.ticked=c; if(c>0) sfx('tick'); }
  paintTimer();
  if(S.tl<=0){ timeUp(); return; }
  S.raf = requestAnimationFrame(timerStep);
}

function startTimer(){
  cancelAnimationFrame(S.raf);
  S.ticked = 0;
  S.deadline = performance.now() + S.tl*1000;
  S.raf = requestAnimationFrame(timerStep);
}

// لو اللاعب طلع من الشاشة (مكالمة أو رسالة) الوقت بيقف وي كمّل من مكانه
document.addEventListener('visibilitychange', function(){
  if(SEC!=='quiz' || S.screen!=='question' || S.result) return;
  if(document.hidden){ cancelAnimationFrame(S.raf); }
  else { S.ticked = 0; S.deadline = performance.now() + S.tl*1000; S.raf = requestAnimationFrame(timerStep); }
});

function paintTimer(){
  var tn = app.querySelector('.tnum');
  var fg = app.querySelector('.ring .fg');
  var wrap = app.querySelector('.timerwrap');
  if(!tn) return;
  tn.textContent = ar(Math.ceil(S.tl));
  if(fg) fg.style.strokeDashoffset = String(119.4 * (1 - (S.tl/S.tt)));
  if(wrap){ if(S.tl<=5) wrap.classList.add('warn'); else wrap.classList.remove('warn'); }
}

function startQuestion(idx){
  var tile = S.board[idx];
  var opts = tile.q.a.slice();
  shuffle(opts);
  S.q = {tile:tile, text:tile.q.q, opts:opts, correct:opts.indexOf(tile.q.a[0]), f:tile.q.f, d:tile.d};
  S.chosen=-1; S.result=null; S.bonus=false;
  S.tt = TIME[tile.d]; S.tl = S.tt;
  go('question');
  startTimer();
}

function answer(i){
  if(S.result) return;
  cancelAnimationFrame(S.raf);
  var ok = (i === S.q.correct);
  S.chosen = i; S.result = ok ? 'good' : 'bad';
  S.bonus = ok && (S.tl > S.tt/2);
  var p = S.players[S.turn];
  p.asked++;
  if(ok){ p.score += S.q.tile.pts + (S.bonus?1:0); p.right++; }
  sfx(ok?'good':'bad'); buzz(ok?18:[12,60,12]);
  S.sheet='answer';
  render();
}

function timeUp(){
  if(S.result) return;
  cancelAnimationFrame(S.raf);
  S.chosen=-1; S.result='bad'; S.bonus=false;
  S.players[S.turn].asked++;
  sfx('bad'); buzz([10,50,10]);
  S.sheet='answer';
  render();
}

function answerSheetHTML(){
  var q=S.q, tile=q.tile, good = S.result==='good';
  var gained = good ? (tile.pts + (S.bonus?1:0)) : 0;
  var head = good
    ? '<div class="verdict good">صح ✅<span class="pts">+'+ar(gained)+(S.bonus?' (منهم +1 سرعة)':'')+'</span></div>'
    : '<div class="verdict bad">'+(S.chosen<0?'الوقت خلص ⏰':'غلط ❌')+'<span class="pts">+٠</span></div>';
  return '<div class="sheet"><div class="sheetIn">' +
    head +
    '<div class="ansline">الإجابة الصح: <b>'+esc(q.opts[q.correct])+'</b></div>' +
    (q.f ? '<div class="fact">'+esc(q.f)+'</div>' : '') +
    '<button class="btn primary" data-act="next">'+(nextIsLast()?'شوف النتيجة':'كمّل')+'</button>' +
  '</div></div>';
}

function nextIsLast(){
  var used = S.board.filter(function(t){ return t.used; }).length;
  return used >= S.board.length-1;
}

function next(){
  S.q.tile.used = true;
  S.sheet=null;
  var done = S.board.every(function(t){ return t.used; });
  S.q = null;
  if(done){ go('results'); return; }
  S.turn = (S.turn+1) % S.players.length;
  go('board');
}

app.addEventListener('click', function(ev){
  if(SEC==='metkato'){ if(window.MK) MK.click(ev); return; }
  var t = ev.target.closest('[data-act]');
  if(!t) return;
  var act = t.getAttribute('data-act');
  if(act==='name') return;

  if(act==='setup'){ sfx('tap'); go('setup'); }
  else if(act==='home'){ sfx('tap'); go('intro'); }
  else if(act==='cat'){ S.cat = t.getAttribute('data-c'); sfx('tap'); render(); }
  else if(act==='count'){ S.count = +t.getAttribute('data-n'); sfx('tap'); render(); }
  else if(act==='start'){ sfx('tap'); startGame(); }
  else if(act==='pick'){ sfx('tap'); startQuestion(+t.getAttribute('data-i')); }
  else if(act==='opt'){ answer(+t.getAttribute('data-i')); }
  else if(act==='next'){ sfx('tap'); next(); }
  else if(act==='rules'){ S.sheet='rules'; render(); }
  else if(act==='closesheet'){ S.sheet=null; render(); }
  else if(act==='again'){ sfx('tap'); startGame(); }
});

app.addEventListener('input', function(ev){
  var t = ev.target;
  if(t && t.getAttribute && t.getAttribute('data-act')==='name'){
    S.names[+t.getAttribute('data-i')] = t.value;
  }
});

tabs.addEventListener('click', function(ev){
  var b = ev.target.closest('[data-sec]');
  if(!b) return;
  var sec = b.getAttribute('data-sec');
  sfx('tap');
  if(location.hash.slice(1)!==sec) location.hash = sec; else setSection(sec);
});

function fromHash(){
  var h = (location.hash||'').replace('#','');
  setSection(h==='quiz' ? 'quiz' : 'metkato');
}
window.addEventListener('hashchange', fromHash);

document.addEventListener('dblclick', function(e){ e.preventDefault(); }, {passive:false});
document.addEventListener('gesturestart', function(e){ e.preventDefault(); }, {passive:false});

fromHash();

/* البوابة بتفتح القسم اللي اتبنى عليه الاختيار، مش بالضبط على تاب */
window.APP = { setSection: setSection, section: function(){ return SEC; }, screen: function(){ return S.screen; }, setScreen: function(x){ S.screen=x; S.sheet=null; render(); }, render: render };
})();
