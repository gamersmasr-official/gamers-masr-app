/* جيمرز مصر — بوابة الدخول: هوم ← اختيار اللعبة ← شرح بالصوت والكروت ← جاهز */
(function(){
'use strict';
var shell = document.getElementById('shell');
var root = document.getElementById('funnel');
if(!root) return;

var GAMES = {
  metkato: {
    name:'الميركاتو', tag:'لعبة كروت الكورة', silent:16,
    audio:['audio/metkato-v2.mp3','audio/metkato-v2.ogg'], dur:70.8,
    beats:[
      {t:0,    cap:'أهلاً بيك في جيمرز مصر'},
      {t:1.7,  cap:'اللعبة اسمها الميركاتو'},
      {t:4.3,  cap:'كروت من اختراعنا، مش نسخة'},
      {t:8.0,  cap:'الفكرة بسيطة: أنت مدير نادي'},
      {t:10.7, cap:'٣ جولات، كل جولة ٥ دقايق'},
      {t:15.0, cap:'بتسحب ٥ كروت وتبني تشكيلتك'},
      {t:19.4, cap:'كل لاعب له مركز وقيمة'},
      {t:21.7, cap:'والقيمة دي هي نقطك'},
      {t:23.5, cap:'وفي دورك أنت بتختار'},
      {t:26.0, cap:'ديك اللعيبة تقوّي التشكيلة'},
      {t:28.2, cap:'أو ديك الدعم'},
      {t:30.2, cap:'راعي رسمي · عقد بث'},
      {t:32.8, cap:'تخطف لاعب، أو ترمي عقوبة'},
      {t:37.2, cap:'وكومة تالتة سودة'},
      {t:41.2, cap:'يا نجم عالمي بيدخل نقط كتير'},
      {t:43.4, cap:'يا غرامة كبيرة بتخصم منك'},
      {t:45.9, cap:'والسحبة دي اختيارك أنت'},
      {t:47.9, cap:'كروت بتقلب الجولة كلها'},
      {t:50.3, cap:'ريتيرن بيمسح الترابيزة'},
      {t:52.3, cap:'ويرجع كل حاجة من الأول'},
      {t:53.8, cap:'وقفل السوق'},
      {t:55.1, cap:'بيقفل الجولة على طول'},
      {t:58.1, cap:'والوقت هو الحكم'},
      {t:60.2, cap:'أول ما الـ٥ دقايق تخلص'},
      {t:61.4, cap:'الجولة بتتحسب على الترابيزة'},
      {t:64.2, cap:'وبعديها جولة تانية وتالتة'},
      {t:66.1, cap:'اللي جمع أكتر يكسب الميركاتو'}
    ]
  },
  quiz: {
    name:'تمريرة', tag:'تحدي أسئلة الكورة', silent:13,
    audio:['audio/tamrera.mp3','audio/tamrera.ogg'], dur:29.44,
    beats:[
      {t:0,    cap:'ودي تمريرة'},
      {t:1.7,  cap:'لوحة فيها ٩ ألوان، وكل لون عليه سؤال كورة'},
      {t:5.0,  cap:'كل لون له صعوبة وله نقط'},
      {t:8.0,  cap:'سهل ١ · متوسط ٢ · صعب ٣'},
      {t:11.8, cap:'صاحب الدور بيختار اللون'},
      {t:13.2, cap:'والسؤال بيظهر للكل'},
      {t:16.0, cap:'جاوبت صح = نقط اللون'},
      {t:17.7, cap:'جاوبت في نص الوقت = +١ سرعة'},
      {t:20.8, cap:'غلط أو الوقت خلص = صفر'},
      {t:25.0, cap:'اللي معاه أكتر نقط يكسب'}
    ]
  }
};

var ST = {screen:'home', game:null, startAt:0, audio:null, raf:0, ready:false, done:false, durEff:0};

/* بوابة التحميل: تظهر على أندرويد بس، ولينك عادي للملف — المتصفح هو اللي ينزّله */
var IS_ANDROID = /android/i.test(navigator.userAgent || '');
var APK_HREF = 'https://github.com/gamersmasr-official/gamers-masr-app/releases/latest/download/GamersMasr.apk';
var APK_ICON = '<svg class="fapkico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path fill="currentColor" fill-rule="evenodd" d="M7.7 8.3 6.2 5.9a.55.55 0 0 1 .93-.6l1.55 2.47A8.4 8.4 0 0 1 12 7.4c.47 0 .93.03 1.32.1l1.55-2.47a.55.55 0 0 1 .93.6L16.3 8.3A7.5 7.5 0 0 1 19.6 14H4.4a7.5 7.5 0 0 1 3.3-5.7Z' +
  'M9.4 10.85a1.05 1.05 0 1 0 0 2.1 1.05 1.05 0 0 0 0-2.1Z' +
  'M14.6 10.85a1.05 1.05 0 1 0 0 2.1 1.05 1.05 0 0 0 0-2.1Z"/></svg>';
var APK_LINK = IS_ANDROID
  ? '<a class="fapk" href="' + APK_HREF + '" download rel="noopener">' + APK_ICON + '<span>حمّل التطبيق</span></a>'
  : '';

function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function show(){
  shell.classList.add('funnel-on');
  root.classList.add('on');
  render();
}
function hide(){
  shell.classList.remove('funnel-on');
  root.classList.remove('on');
  root.innerHTML='';
  stopIntro();
}
function go(screen){ stopAllAudio(); ST.screen=screen; render(); }

/* مفيش شرح بدون لعبة معروفة: أي حالة غلط توقف اللعب وتقول سببها بدل ما تتحول للميركاتو */
function stopAllAudio(){
  var els = document.querySelectorAll('audio');
  for(var i=0;i<els.length;i++){
    try{ els[i].pause(); }catch(e){}
    try{ els[i].remove(); }catch(e){}
  }
  ST.audio = null;
}

function showError(msg){
  stopAllAudio();
  if(ST.raf){ cancelAnimationFrame(ST.raf); ST.raf=0; }
  ST.screen = 'error';
  root.innerHTML = '<div class="ferr"><div class="ferrt">وقفت هنا</div>' +
    '<div class="ferrm">'+esc(msg)+'</div>' +
    '<button class="fbtn" data-f="home">رجوع</button></div>';
  bind();
}

function render(){
  if(ST.screen==='home') root.innerHTML = homeHTML();
  else if(ST.screen==='choose') root.innerHTML = chooseHTML();
  else if(ST.screen==='intro'){
    if(!GAMES[ST.game]) return showError('مفيش لعبة اسمها ' + ST.game);
    root.innerHTML = introHTML();
  }
  else if(ST.screen!=='error') return showError('شاشة مش معروفة');
  if(ST.screen==='error') return;
  bind();
}

function homeHTML(){
  return '<div class="fhome">' +
    '<div class="fglow"></div>' +
    '<img class="flockup" src="lockup.png" alt="Gamers Masr">' +
    '<div class="fsub">ألعاب كورة من اختراعنا</div>' +
    '<div class="fwelcome">أهلاً بيك يا بطل</div>' +
    '<button class="fbtn" data-f="start">ابدأ</button>' +
    APK_LINK +
    '<div class="ffoot">موبايل واحد · بيعدّي بين اللاعيبة</div>' +
  '</div>';
}

function chooseHTML(){
  return '<div class="fchoose">' +
    '<div class="fchead">اختار لعبتك</div>' +
    '<button class="fgame mk" data-f="pick" data-g="metkato">' +
      '<span class="fgicon">🃏</span><span class="fgname">الميركاتو</span>' +
      '<span class="fgtag">كروت · لاعبين · عقوبات</span>' +
    '</button>' +
    '<button class="fgame qz" data-f="pick" data-g="quiz">' +
      '<span class="fgicon">⚽</span><span class="fgname">تمريرة</span>' +
      '<span class="fgtag">أسئلة كورة بالألوان</span>' +
    '</button>' +
    '<button class="fgame on" data-f="online">' +
      '<span class="fgicon">🌐</span><span class="fgname">قعدة أونلاين</span>' +
      '<span class="fgtag">مع أصحابك بكود · من ٢ لـ ٤</span>' +
    '</button>' +
    '<button class="fback" data-f="home">رجوع</button>' +
  '</div>';
}

function introHTML(){
  var g = GAMES[ST.game];
  if(!g) return '';
  return '<div class="fintro">' +
    '<div class="fitop"><span class="fname">'+esc(g.name)+'</span>' +
      '<button class="fskip" data-f="skip">تخطي</button></div>' +
    (ST.game==='quiz'
      ? '<div class="fstage fq" id="fstage">' +
          '<div class="fqgrid" id="fqgrid"></div>' +
          '<div class="fqline" id="fqline"></div>' +
        '</div>'
      : '<div class="fstage" id="fstage">' +
          '<div class="frow opp" id="fopp"></div>' +
          '<div class="frow mine" id="fmine"></div>' +
          '<div class="fdeck" id="fdeck"><i></i><i></i><i></i></div>' +
        '</div>') +
    '<div class="fcap" id="fcap">'+esc(g.beats[0].cap)+'</div>' +
    '<div class="fbar"><i id="fprog"></i></div>' +
    '<button class="fbtn ready" id="fready" data-f="ready" disabled>جاهز؟</button>' +
  '</div>';
}

function bind(){
  root.querySelectorAll('[data-f]').forEach(function(b){
    b.onclick = function(){
      var f = b.getAttribute('data-f');
      if(f==='start'){ go('choose'); }
      else if(f==='home'){ go('home'); }
      else if(f==='pick'){
        var key = b.getAttribute('data-g');
        if(!GAMES[key]){ showError('الزرار ده مش مربوط بلعبة: ' + key); return; }
        ST.game = key; ST.screen='intro'; render(); startIntro(key);
      }
      else if(f==='online'){ if(window.ONLINE){ stopAllAudio(); hide(); ONLINE.open(); } }
      else if(f==='skip'){ showReady(); }
      else if(f==='ready'){ enterGame(); }
    };
  });
}

/* ---------- الشرح: صوت + كروت ---------- */
function failAudio(){
  var g = GAMES[ST.game];
  ST.audio = null;
  ST.durEff = (g && g.silent) || 15;
}

function startIntro(key){
  var g = GAMES[key || ST.game];
  if(!g){ return showError('مفيش لعبة اسمها ' + (key || ST.game)); }
  ST.game = key || ST.game;
  stopAllAudio();                     /* مفيش صوت قديم يفضل شغال تحت الشرح الجديد */
  PAINTED = -1;
  ST.startAt = Date.now(); ST.ready=false; ST.durEff = g.dur;
  var a = document.createElement('audio');
  a.preload='auto';
  a.setAttribute('playsinline','');
  var srcs = g.audio || [];
  srcs.forEach(function(src, i){
    var so = document.createElement('source');
    so.src = src;
    so.type = /\.mp3$/.test(src) ? 'audio/mpeg' : 'audio/ogg';
    if(i === srcs.length-1) so.addEventListener('error', function(){ failAudio(); });
    a.appendChild(so);
  });
  setTimeout(function(){
    if(a && a.networkState === 3) failAudio();          /* NETWORK_NO_SOURCE: every source failed */
    else if(a && a.readyState === 0 && !a.currentSrc) failAudio();
  }, 2500);
  a.load();
  setTimeout(function(){
    if(ST.audio && ST.audio.currentTime === 0 && (ST.audio.readyState < 2 || ST.audio.paused)) failAudio();
  }, 4000);
  a.style.cssText='position:absolute;width:0;height:0;opacity:0;pointer-events:none';
  a.setAttribute('aria-hidden','true');
  try{ document.body.appendChild(a); }catch(e){}
  ST.audio = a;
  a.onerror = function(){ failAudio(); };
  a.onended = function(){ showReady(); };
  try { a.play().catch(function(){ ST.audio = null; }); } catch(e){ ST.audio = null; }
  paintStage(0);
  loop();
}

function elapsed(){
  /* طول ما في صوت، الساعة هي ساعة الصوت نفسها — مفيش عدّ بالساعة يسبق الكلام */
  if(ST.audio){
    if(ST.audio.currentTime > 0) return ST.audio.currentTime;
    return 0;
  }
  return (Date.now() - ST.startAt)/1000;
}

function stopIntro(){
  if(ST.raf) cancelAnimationFrame(ST.raf);
  ST.raf=0;
  if(ST.audio){ try{ ST.audio.pause(); }catch(e){} try{ ST.audio.remove(); }catch(e){} ST.audio=null; }
}

function loop(){
  var g = GAMES[ST.game];
  if(!g){ return showError('مفيش لعبة اسمها ' + ST.game); }
  var e = elapsed();
  var durEff = ST.durEff || g.dur;
  var p = Math.min(1, e / durEff);
  var te = p * g.dur;
  var idx = 0;
  for(var i=0;i<g.beats.length;i++) if(te >= g.beats[i].t) idx=i;
  paintStage(idx);
  var cap = document.getElementById('fcap');
  if(cap && cap.textContent !== g.beats[idx].cap) cap.textContent = g.beats[idx].cap;
  var pr = document.getElementById('fprog');
  if(pr) pr.style.width = (p*100) + '%';
  if(p >= 1) { showReady(); return; }
  ST.raf = requestAnimationFrame(loop);
}

var PAINTED = -1;
function paintStage(idx){
  if(PAINTED===idx) return;
  PAINTED = idx;
  if(ST.game==='quiz') return paintQuiz(idx);
  return paintMetkato(idx);
}

/* شرح تمريرة: ٩ ألوان، صعوباتها ونقطها، والسؤال اللي بيظهر للكل */
function paintQuiz(idx){
  var grid = document.getElementById('fqgrid');
  if(!grid) return;
  var lvl = ['e1','e1','e1','e2','e2','e2','e3','e3','e3'];
  var pts = ['١','١','١','٢','٢','٢','٣','٣','٣'];
  var html = '';
  for(var i=0;i<9;i++){
    var cls = 'fqt';
    if(idx>=1) cls += ' on';
    if(idx>=3) cls += ' ' + lvl[i];
    if(idx>=4 && i===4) cls += ' pick';
    html += '<i class="'+cls+'"><b>'+(idx>=3?pts[i]:'')+'</b></i>';
  }
  grid.innerHTML = html;
  var line = document.getElementById('fqline');
  if(line){
    var txt = '';
    if(idx>=9) txt = '🏆 اللي معاه أكتر نقط';
    else if(idx>=8) txt = 'صفر · الدور يعدّي';
    else if(idx>=7) txt = '+١ سرعة';
    else if(idx>=6) txt = '+٢ نقط';
    else if(idx>=5) txt = 'سؤال كورة للكل';
    line.innerHTML = txt ? '<span class="fqc'+(idx>=8?' bad':(idx>=6?' ok':''))+'">'+txt+'</span>' : '';
  }
}

function paintMetkato(idx){
  var mine = document.getElementById('fmine');
  var opp = document.getElementById('fopp');
  var deck = document.getElementById('fdeck');
  if(!mine) return;
  function mini(kind, label, val){
    return '<div class="fcard '+kind+'"><span class="fk">'+label+'</span><span class="fv">'+val+'</span></div>';
  }
  var hand = '', oppRow = '', deckCls = '';
  if(idx>=0) hand = mini('p','هجوم','12★')+mini('p','وسط','9★')+mini('s','دعم','+6')+mini('x','عقوبة','−8')+mini('k','حركة','×2');
  if(idx>=3) hand = mini('p','وسط','7★')+mini('p','هجوم','12★')+mini('s','دعم','+6')+mini('x','عقوبة','−8');
  if(idx>=4) oppRow = mini('p','هجوم','10★')+mini('p','دفاع','3★');
  if(idx>=1) deckCls = 'deal';
  if(idx>=2) deckCls = 'draw';
  mine.innerHTML = hand;
  opp.innerHTML = oppRow;
  deck.className = 'fdeck ' + deckCls;
  mine.classList.toggle('landed', idx>=3);
  opp.classList.toggle('hit', idx>=4);
}

function showReady(){
  if(ST.ready) return;
  ST.ready = true;
  if(ST.raf){ cancelAnimationFrame(ST.raf); ST.raf=0; }
  var b = document.getElementById('fready');
  if(b){ b.disabled=false; b.classList.add('on'); }
  var pr = document.getElementById('fprog');
  if(pr) pr.style.width='100%';
  var cap = document.getElementById('fcap');
  if(cap) cap.textContent = 'جاهز؟';
}

function enterGame(){
  var key = ST.game;
  if(!GAMES[key]){ return showError('مفيش لعبة اسمها ' + key); }
  stopIntro(); stopAllAudio(); hide();
  var want = (key==='quiz') ? 'quiz' : 'metkato';
  goSection(want);
  setTimeout(function(){
    var on = document.querySelector('.tab.on');
    if(!on || on.getAttribute('data-sec')!==want){
      goSection(want);
      var on2 = document.querySelector('.tab.on');
      if(!on2 || on2.getAttribute('data-sec')!==want) showError('المتصفح مارضيش يفتح ' + want);
    }
  }, 120);
}

/* فتح القسم مباشرة، بدل ما نعتمد على ضغطة على تاب وحدث hashchange */
function goSection(want){
  var done = false;
  if(window.APP && typeof window.APP.setSection === 'function'){
    try{ window.APP.setSection(want); done = true; }catch(e){}
  }
  if(!done){
    var tab = document.querySelector('[data-sec="'+want+'"]');
    if(tab) tab.click();
  }
  try{ if(location.hash.slice(1)!==want) location.hash = want; }catch(e){}
}

window.FUNNEL = {show:show, go:go, state:ST};
show();
})();
