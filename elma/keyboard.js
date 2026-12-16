/* keyboard + home button (Gamers Masr) */
(function(){
  function vis(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0&&!el.disabled}
  function pick(sel){return Array.prototype.filter.call(document.querySelectorAll(sel),vis)}
  function goHome(){
    if(window.parent&&window.parent!==window){try{window.parent.postMessage({gmBack:1},'*')}catch(e){}}
    else if(history.length>1){history.back()}
  }
  function clickNth(list,n){if(list[n]){list[n].click();return true}return false}
  document.addEventListener('keydown',function(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    var k=e.key;
    if(k==='Escape'){e.preventDefault();goHome();return}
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
    var b=document.createElement('button');
    b.id='gmhome';b.type='button';b.title='رجوع للتطبيق';b.setAttribute('aria-label','رجوع');
    b.textContent='⌂';b.addEventListener('click',goHome);
    document.body.appendChild(b);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
