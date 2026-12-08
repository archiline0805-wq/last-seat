// 효과음·배경음악·소리 설정(12-08). 소리 파일 없이 WebAudio로 합성한다. 다른 파일은 window.SND?.play('이름')만 부른다.
// 이름: tap(단추) turn(내 차례) hurry(시간 얼마 안 남음) win lose out(탈락) survive(살아남음)
// 서바이벌 방송 '느낌'만 빌린다(심장박동 베이스·째깍 타이머·빨라지는 박자·북 굴림 뒤 쿵·낮게 떨어지는 탈락음·밝은 생존 화음). 특정 방송 곡·징글은 흉내 내지 않는다.
window.SND=(()=>{
const KEY='ls_snd',DEF={on:true,vol:.5,bgm:true,bvol:.3};
// 저장값은 늘 검사해서 읽는다: 켜기는 참/거짓만, 크기는 숫자면 0~1로 자르고 아니면 기본값
function norm(o){o=o&&typeof o==='object'?o:{};const b=(v,d)=>typeof v==='boolean'?v:d,n=(v,d)=>typeof v==='number'&&isFinite(v)?Math.min(1,Math.max(0,v)):d;
  return{on:b(o.on,DEF.on),vol:n(o.vol,DEF.vol),bgm:b(o.bgm,DEF.bgm),bvol:n(o.bvol,DEF.bvol)}}
function load(){try{return norm(JSON.parse(localStorage.getItem(KEY)))}catch(e){return norm(null)}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}
let cfg=load(),ac=null,fxBus,muBus,muLP,noiseBuf;const last={},LOG=[];
// 같은 소리는 이 간격(ms) 안에 다시 안 낸다. 결과류 넷(이김·짐·탈락·생존)은 한 묶음: 탈락하자마자 판이 끝나도 하나만
const GAP={tap:70,turn:1200,hurry:3000,big:1500},GRP={win:'big',lose:'big',out:'big',survive:'big'};
const fxGain=()=>cfg.vol*cfg.vol*.55,muGain=()=>cfg.bgm?cfg.bvol*cfg.bvol*.8:0; // 막대 느낌이 고르게 제곱

// 휴대폰·사파리는 사람이 누른 뒤에만 소리를 낼 수 있다 → 첫 누름에 만들고, 멈춰 있으면 다시 깨운다. 음악도 이때 시작
function wake(){if(!cfg.on&&!cfg.bgm)return;
  if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A||navigator.userActivation&&!navigator.userActivation.isActive)return;
    try{ac=new A()}catch(e){return}
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=4;comp.connect(ac.destination); // 효과음과 음악이 겹쳐도 안 찢어지게
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=5000;lp.connect(comp);
    fxBus=ac.createGain();fxBus.connect(lp);muBus=ac.createGain();muBus.gain.value=muGain();muBus.connect(comp);
    muLP=ac.createBiquadFilter();muLP.type='lowpass';muLP.frequency.value=1400;muLP.connect(muBus);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const b=ac.createBufferSource();b.buffer=ac.createBuffer(1,1,22050);b.connect(ac.destination);b.start(0)} // iOS: 무음 한 칸을 틀어야 풀림
  if(ac.state!=='running'&&!document.hidden)ac.resume().catch(()=>{});
  if(cfg.bgm&&!mu.id)music()} // 누를 때마다 음악 크기를 건드리면 결과 소리 때 낮춘 것이 풀리니 처음 한 번만
for(const t of['pointerdown','pointerup','touchend','keydown','click'])addEventListener(t,wake,true);
// 탭을 바꾸거나 화면이 숨으면 통째로 멈추고, 돌아오면 다시
document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else{ac.resume().catch(()=>{});music()}});

// 소리 재료: 음 하나(부드럽게 올라갔다 사라짐, f2가 있으면 그 높이로 미끄러짐), 잡음(북·바람), 쿵
function tone(t,f,dur,g,type='triangle',f2,to=fxBus,att=.012){const o=ac.createOscillator(),e=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+att);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(e).connect(to);o.start(t);o.stop(t+dur+.03)}
function noise(t,dur,g,type='bandpass',f=1800,to=fxBus){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),e=ac.createGain();
  s.buffer=noiseBuf;fl.type=type;fl.frequency.value=f;e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(fl).connect(e).connect(to);s.start(t,Math.random()*.5);s.stop(t+dur+.02)}
const boom=(t,g=.7)=>{tone(t,120,.6,g,'sine',36);noise(t,.18,g*.5,'lowpass',260)};
const beat=(t,g,to)=>tone(t,110,.17,g,'triangle',52,to); // 심장박동 한 번(폰 스피커에도 들리게 세모파로 높게 시작)
const tick=(t,f,g,to)=>{tone(t,f,.03,g,'sine',f*.85,to,.002);noise(t,.02,g*.5,'highpass',5000,to)};
const roll=(t,len,g)=>{for(let i=0,n=Math.round(len/.034);i<n;i++)noise(t+i*.034,.03,g*(.25+.75*i/n),'bandpass',1500+400*(i%2))};
const chord=(t,fs,dur,g,step=0,to,att)=>fs.forEach((f,i)=>tone(t+i*step,f,dur,g,'triangle',null,to,att));
const FX={
  tap:t=>tick(t,1700,.1),
  turn:t=>{beat(t,.55);beat(t+.19,.38);tone(t+.08,659,.22,.12,'sine');tone(t+.2,880,.34,.12,'sine')},
  hurry:t=>[0,.32,.56,.74,.88].forEach((d,i)=>tick(t+d,i%2?1500:1950,.2)), // 째깍째깍 빨라짐
  win:t=>{roll(t,.55,.22);tone(t,220,.55,.08,'sine',660);boom(t+.58);chord(t+.6,[440,554,659,880],1.1,.15,.04);tone(t+.62,1760,.8,.04,'sine')},
  lose:t=>{roll(t,.4,.18);boom(t+.43,.6);chord(t+.45,[220,262,330],.9,.13);tone(t+.45,165,1,.1,'triangle',140)},
  out:t=>{boom(t,.75);tone(t+.05,330,1.3,.22,'triangle',62);tone(t+.05,165,1.3,.16,'sine',40);noise(t,.9,.06,'lowpass',500)},
  survive:t=>{chord(t,[587,740,880,1175],.6,.26,.05);tone(t+.2,2349,.45,.05,'sine')}};
function play(n,force){const f=FX[n];if(!f||!cfg.on||cfg.vol<=0||document.hidden||!ac)return;
  // 아직 못 깨웠으면 쌓아 두지 않고 넘긴다(누르는 순간이면 곧 깨어나니 그대로 낸다)
  if(ac.state!=='running'){ac.resume().catch(()=>{});if(!navigator.userActivation?.isActive)return}
  const k=GRP[n]||n,now=performance.now();if(!force&&now-(last[k]??-1e9)<GAP[k])return;last[k]=now;
  fxBus.gain.value=fxGain();const t=ac.currentTime+.01;
  if(k==='big'){const g=muBus.gain,b=muGain();g.cancelScheduledValues(t);g.setValueAtTime(b*.25,t);g.setValueAtTime(b*.25,t+1.6);g.linearRampToValueAtTime(b,t+2.6)} // 결과 소리 동안 음악을 낮춤
  try{f(t);LOG.push(n);if(LOG.length>30)LOG.shift()}catch(e){}}

// 배경음악: 4마디를 되풀이. 로비=차분한 단조 화음 + 느린 심장박동, 게임 중=반음 긴장 화음 + 잦은 박동 + 째깍 타이머. 시간 얼마 안 남으면 1.6배 빠르게
const CH={lobby:[[220,262,330],[175,220,262],[147,175,220],[165,208,247]],game:[[220,262,330],[233,294,349],[220,262,330],[165,208,247]]},STEP={lobby:.39,game:.31};
// 시간 얼마 안 남음: 게임들이 마지막 몇 초에 붙이는 빨강 표시(타이머 상자의 -hot, 마지막 의자 .hurry)
// shortcut: 시간용 -hot 이름을 목록으로 둠(칼라·뒤집기의 -hot은 강조라 뺌), 새 제한 시간 게임은 여기 추가
const HOTS=['link','fence','linkduel','tangram','magic','spot','knight','skyline','pixel','recall','buzzer','memcalc','liar','scale'],
  HOT=new RegExp(`^(${HOTS.join('|')})-hot$|^hurry$`),HOTSEL=HOTS.map(x=>`.${x}-hot`).join(',')+',.hurry';
const mu={id:0,next:0,step:0,trk:'',fast:false};
function scene(){const s=[...document.querySelectorAll('.screen')].find(e=>!e.hidden);return!s||/^(lobby|rank|result)$/.test(s.id)?'lobby':'game'}
function musStep(t,i,trk,fast){const bar=i>>3&3,s=i&7,c=CH[trk][bar],lob=trk==='lobby',d=STEP[trk]/(fast?1.6:1);
  if(s===0)chord(t,c,8*d+.4,lob?.07:.055,0,muLP,.3); // 마디 첫 박에 화음 깔기
  if(lob?s===0||s===1:s%4<2||fast&&s%2===0)beat(t,s%4===0?.45:.3,muLP); // 심장박동: 로비는 마디에 한 번(쿵-쿵), 게임은 두 번, 빠를 땐 더 자주
  if(!lob)tick(t,s%2?1400:1900,s%2?.05:fast?.12:.08,muBus);
  if(lob&&s===6&&bar%2)tone(t,c[2]*4,1.4,.035,'sine',null,muBus,.02)}
function musTick(){if(!ac||ac.state!=='running')return;
  const trk=scene();if(trk!==mu.trk){mu.trk=trk;mu.step=0}
  mu.fast=trk==='game'&&[...document.querySelectorAll(HOTSEL)].some(e=>e.getClientRects().length);
  if(mu.next<ac.currentTime)mu.next=ac.currentTime+.05; // 멈췄다 돌아와도 밀린 음을 한꺼번에 내지 않음
  while(mu.next<ac.currentTime+.3){musStep(mu.next,mu.step,trk,mu.fast);mu.next+=STEP[trk]/(mu.fast?1.6:1);mu.step++}}
function music(){if(!ac)return;muBus.gain.cancelScheduledValues(ac.currentTime);muBus.gain.value=muGain();
  if(cfg.bgm&&!mu.id){mu.next=0;mu.id=setInterval(musTick,100);musTick()}else if(!cfg.bgm&&mu.id){clearInterval(mu.id);mu.id=0}}

// 단추를 누르면 작은 딸깍(소리 스위치 자체는 켤 때 미리 듣기를 따로 낸다)
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&!b.disabled&&!b.classList.contains('sndsw'))play('tap')},true);
// 빨강 표시가 새로 붙는 순간 째깍 소리 한 번(박자가 빨라지는 건 음악 쪽)
new MutationObserver(ms=>{for(const m of ms){const was=(m.oldValue||'').split(/\s+/);
  if([...m.target.classList].some(c=>HOT.test(c)&&!was.includes(c))){play('hurry');return}}})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});

// 설정 창: 로비 오른쪽 위 톱니. 효과음·배경음악을 따로 켜고 끄고 크기도 따로
document.head.insertAdjacentHTML('beforeend',`<style>
.hero>.sgear{position:absolute;top:8px;right:0;z-index:2;display:grid;place-items:center;padding:0;cursor:pointer}
.sgear svg{width:20px;height:20px;filter:none}
.sndsw{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:8px 0;border:0;background:none;color:var(--tx);font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sndsw>span{flex:1;min-width:0}.sndsw b{display:block;font-size:14.5px;font-weight:800}.sndsw small{display:block;margin-top:2px;font-size:12px;line-height:1.4;color:var(--mu)}
.sndsw i{position:relative;flex:none;width:52px;height:32px;border-radius:16px;background-color:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1.5px rgba(203,165,94,.42);transition:background-color .2s}
.sndsw i::after{content:"";position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background-color:#857d6e;transform:scale(.667);transition:transform .2s,background-color .2s}
.sndsw[aria-checked=true] i{background-color:#d6b26a}.sndsw[aria-checked=true] i::after{background-color:#1b1407;transform:translateX(20px)}
.sndsw:focus-visible{outline:2px solid var(--gold2);outline-offset:2px}
.sndg+.sndg{border-top:1px solid rgba(203,165,94,.14);margin-top:4px;padding-top:4px}
.sndv{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;font-weight:700;color:var(--mu)}
.sndv output{color:var(--gold2);font-weight:800;font-variant-numeric:tabular-nums}
.sndr{display:block;width:100%;height:32px;margin:0 0 4px;accent-color:#d6b26a;cursor:pointer}
.sndr:disabled{opacity:.4;cursor:default}
.sndm{margin:6px 0 14px;font-size:12px;line-height:1.45}
</style>`);
$('#lobby .hero').insertAdjacentHTML('afterbegin',`<button class="ib sgear" id="sndBtn" type="button" aria-label="소리 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-dasharray="3.14 3.14"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`);
// [켜기 칸, 크기 칸, 스위치 id, 막대 id, 이름, 설명]
const ROWS=[['on','vol','sndOn','sndVol','효과음','단추·내 차례·남은 시간·결과 소리'],['bgm','bvol','bgmOn','bgmVol','배경음악','로비와 게임 중에 흐르는 음악']];
function openSet(){
  openDlg(`<div class="kick">SETTINGS</div><h3>소리 설정</h3>${ROWS.map(([k,v,s,r,t,d])=>{const p=Math.round(cfg[v]*100);return`<div class="sndg">
<button class="sndsw" id="${s}" type="button" role="switch" aria-checked="${cfg[k]}"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true"></i></button>
<div class="sndv"><label for="${r}">${t} 크기</label><output id="${r}T" for="${r}">${p}%</output></div>
<input class="sndr" type="range" id="${r}" min="0" max="100" step="5" value="${p}"${cfg[k]?'':' disabled'}></div>`}).join('')}
<p class="mu sndm">휴대폰이 무음 모드면 소리가 나지 않을 수 있어요.</p>
<button class="btn" data-close>닫기</button>`);
  for(const [k,v,s,r] of ROWS){const sw=$('#'+s),vr=$('#'+r);
    sw.onclick=()=>{cfg[k]=!cfg[k];save();sw.setAttribute('aria-checked',cfg[k]);vr.disabled=!cfg[k];wake();music();if(k==='on'&&cfg.on)play('survive',1)};
    vr.oninput=()=>{cfg[v]=Math.min(1,Math.max(0,(+vr.value||0)/100));$('#'+r+'T').textContent=Math.round(cfg[v]*100)+'%';if(k==='bgm')music()};
    vr.onchange=()=>{save();if(k==='on')play('survive',1)}}}
$('#sndBtn').onclick=openSet;
return{play,norm,get on(){return cfg.on},get vol(){return cfg.vol},get bgm(){return cfg.bgm},get bvol(){return cfg.bvol},
  get state(){return ac?ac.state:'none'},get music(){return mu.id&&ac&&ac.state==='running'?mu.trk+(mu.fast?'+fast':''):''},get log(){return LOG.slice()}};
})();
