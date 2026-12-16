/* الأصوات — Web Audio، مولّدة، مفيش ملفات. كل حاجة بتتحسب من أول لمسة. */
(function(){
'use strict';
var AC=null, master=null, muted=false, hb=null, hbTimer=null;
try{ muted = localStorage.getItem('mk_mute')==='1'; }catch(e){}

function ensure(){
  if(AC) { if(AC.state==='suspended'){ try{ AC.resume(); }catch(e){} } return AC; }
  try{
    AC = new (window.AudioContext||window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = muted ? 0 : 0.16;
    master.connect(AC.destination);
  }catch(e){ AC=null; }
  return AC;
}
function on(){ return AC && !muted; }
function now(){ return AC.currentTime; }
function osc(f1,f2,dur,type,gain,delay){
  if(!on()) return;
  try{
    var t=now()+(delay||0), o=AC.createOscillator(), g=AC.createGain();
    o.type=type||'sine'; o.frequency.setValueAtTime(f1,t);
    if(f2&&f2!==f1) o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(gain||0.06,t+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
function noise(dur,band,gain,delay,type){
  if(!on()) return;
  try{
    var t=now()+(delay||0), n=Math.floor(AC.sampleRate*dur), buf=AC.createBuffer(1,n,AC.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
    var s=AC.createBufferSource(); s.buffer=buf;
    var f=AC.createBiquadFilter(); f.type=type||'bandpass'; f.frequency.value=band||1400; f.Q.value=1.2;
    var g=AC.createGain(); g.gain.setValueAtTime(gain||0.08,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }catch(e){}
}
var SND={
  ensure:ensure,
  isMuted:function(){ return muted; },
  setMuted:function(m){
    muted=!!m;
    try{ localStorage.setItem('mk_mute', muted?'1':'0'); }catch(e){}
    if(master) master.gain.value = muted ? 0 : 0.16;
    if(muted) SND.hbStop();
  },
  toggle:function(){ SND.setMuted(!muted); return muted; },
  btn:function(){ osc(920,760,0.035,'square',0.035); },
  draw:function(){ noise(0.16,1500,0.07); osc(520,300,0.12,'sine',0.03); },
  playPlayer:function(){ osc(150,55,0.14,'sine',0.10); noise(0.05,900,0.05); osc(1200,900,0.03,'square',0.03,0.02); },
  support:function(){ osc(660,660,0.10,'triangle',0.055); osc(990,990,0.12,'triangle',0.05,0.09); },
  punishOnMe:function(){ osc(220,80,0.30,'sawtooth',0.075); },
  punishOnOther:function(){ osc(760,260,0.13,'square',0.055); },
  blackRise:function(){ osc(170,430,0.55,'sine',0.06); osc(255,645,0.55,'sine',0.03); },
  boom:function(){ osc(90,36,0.65,'sine',0.16); noise(0.35,260,0.10,'lowpass'); },
  tick:function(){ osc(1250,1100,0.03,'square',0.028); },
  whistle:function(){ noise(0.13,2600,0.09); noise(0.15,2500,0.09,0.20); },
  win:function(){ [523,659,784,1047].forEach(function(f,i){ osc(f,f,0.16,'triangle',0.06,i*0.13); }); },
  hbStart:function(){
    if(!on()||hb) return;
    function beat(){
      osc(62,48,0.16,'sine',0.10); osc(58,44,0.13,'sine',0.07,0.20);
    }
    beat(); hb=setInterval(beat,1150);
  },
  hbStop:function(){ if(hb){ clearInterval(hb); hb=null; } }
};
window.SND=SND;
/* مفيش صوت قبل أول لمسة */
function first(){ ensure(); window.removeEventListener('pointerdown',first,true); window.removeEventListener('keydown',first,true); }
window.addEventListener('pointerdown',first,true);
window.addEventListener('keydown',first,true);
})();
