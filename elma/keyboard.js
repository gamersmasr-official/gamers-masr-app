/* keyboard + in-game step-by-step back + home button (Gamers Masr) */
(function(){
  function vis(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0&&!el.disabled}
  function pick(sel){return Array.prototype.filter.call(document.querySelectorAll(sel),vis)}
  function goHome(){
    if(window.parent&&window.parent!==window){try{window.parent.postMessage({gmBack:1},'*')}catch(e){}}
    else if(history.length>1){history.back()}
  }
  function clickNth(list,n){if(list[n]){list[n].click();return true}return false}

  /* ---- step-by-step back stack ---- */
  var STACK=[], SUPPRESS=false;
  function snap(){
    return {
      sec: (window.APP&&APP.section)?APP.section():'quiz',
      q:   (window.APP&&APP.screen)?APP.screen():'',
      m:   (window.MK&&MK.state&&MK.state.screen)||''
    };
  }
  function same(a,b){return !!a&&!!b&&a.sec===b.sec&&a.q===b.q&&a.m===b.m}
  function pushHist(){try{history.pushState({gm:STACK.length},'')}catch(e){}}
  function track(){
    if(SUPPRESS)return;
    var c=snap();
    if(!STACK.length){STACK.push(c);pushHist();return}
    if(!same(STACK[STACK.length-1],c)){STACK.push(c);pushHist()}
  }
  function apply(t){
    SUPPRESS=true;
    try{
      if(t.sec==='metkato'){
        if(window.APP&&APP.section()!=='metkato')APP.setSection('metkato');
        if(window.MK&&MK.state&&t.m&&MK.state.screen!==t.m){MK.state.screen=t.m;MK.render()}
      }else{
        if(window.APP&&APP.section()!=='quiz')APP.setSection('quiz');
        if(window.APP&&t.q)APP.setScreen(t.q==='question'?'board':t.q);
      }
    }catch(e){}
    SUPPRESS=false;
  }
  function back(){
    if(STACK.length>1){
      STACK.pop();
      apply(STACK[STACK.length-1]);
      return true;
    }
    goHome();
    return false;
  }
  window.GMBACK=back;
  function observe(){
    var el=document.getElementById('app');
    if(!el||el.__gmo)return;
    el.__gmo=1;
    try{
      var mo=new MutationObserver(function(){try{track()}catch(e){}});
      mo.observe(el,{childList:true,subtree:false});
    }catch(e){}
  }
  observe();
  window.addEventListener('popstate',function(){
    if(STACK.length>1){
      STACK.pop();
      apply(STACK[STACK.length-1]);
    }else{
      pushHist();
      if(window.parent&&window.parent!==window){try{window.parent.postMessage({gmBack:1},'*')}catch(e){}}
    }
  });

  document.addEventListener('keydown',function(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    var k=e.key;
    if(k==='Escape'){e.preventDefault();back();return}
    if(/^[1-9]$/.test(k)){
      var cards=pick('button.mcard');
      if(clickNth(cards,parseInt(k,10)-1)){e.preventDefault();return}
      var btns=pick('button.btn');
      if(clickNth(btns,parseInt(k,10)-1)){e.preventDefault();return}
    }
    if(k==='Enter'||k===' '){
      var prim=pick('button.btn.primary');
      if(prim.length){e.preventDefault();prim[0].click()}
    }
    if(k==='ArrowRight'||k==='ArrowLeft'){
      var tabs=pick('nav.tabs button.tab'); if(!tabs.length)return;
      var i=tabs.findIndex(function(t){return t.classList.contains('on')});
      if(i<0)i=0;
      var n=(k==='ArrowRight')?(i+1)%tabs.length:(i-1+tabs.length)%tabs.length;
      e.preventDefault();tabs[n].click();
    }
    if(k==='m'||k==='M'){var mu=document.querySelector('[data-mk="mute"]');if(mu)mu.click()}
  },true);

  function mount(){
    if(document.getElementById('gmhome'))return;
    var st=document.createElement('style');
    st.textContent='#gmback{position:fixed;top:10px;left:10px;z-index:9998;border:1px solid rgba(255,255,255,.22);background:rgba(9,15,29,.82);color:#f4f7ff;font:700 13px/1 Cairo,system-ui,sans-serif;padding:9px 12px;border-radius:999px;display:inline-flex;align-items:center;gap:6px;backdrop-filter:blur(6px);cursor:pointer}#gmback:active{transform:scale(.96)}';
    document.head.appendChild(st);
    var b=document.createElement('button');
    b.id='gmback';b.type='button';b.title='رجوع خطوة';b.setAttribute('aria-label','رجوع خطوة');
    b.textContent='‹ رجوع';
    b.addEventListener('click',function(){back()});
    document.body.appendChild(b);
    var h=document.createElement('button');
    h.id='gmhome';h.type='button';h.title='رجوع للتطبيق';h.setAttribute('aria-label','رجوع للتطبيق');
    h.textContent='⌂';h.addEventListener('click',goHome);
    document.body.appendChild(h);
    observe();
    try{track()}catch(e){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
