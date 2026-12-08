// 효과음·소리 설정(12-08). 소리 파일 없이 WebAudio로 짧게 합성한다. 다른 파일은 window.SND?.play('이름')만 부른다.
// 이름: tap(단추) turn(내 차례) hurry(시간 얼마 안 남음) win lose out(탈락) survive(살아남음)
window.SND=(()=>{
const KEY='ls_snd',DEF={on:true,vol:.5};
// 저장값은 늘 검사해서 읽는다: on은 참/거짓만, vol은 숫자면 0~1로 자르고 아니면 기본값
function norm(o){o=o&&typeof o==='object'?o:{};const v=typeof o.vol==='number'&&isFinite(o.vol)?Math.min(1,Math.max(0,o.vol)):DEF.vol;return{on:typeof o.on==='boolean'?o.on:DEF.on,vol:v}}
function load(){try{return norm(JSON.parse(localStorage.getItem(KEY)))}catch(e){return norm(null)}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}
let cfg=load(),ac=null,bus=null;const last={};
// 같은 소리는 이 간격(ms) 안에 다시 안 낸다(겹쳐 시끄럽지 않게). 결과류 넷(이김·짐·탈락·생존)은 한 묶음: 탈락하자마자 판이 끝나도 하나만
const GAP={tap:70,turn:1200,hurry:3000,big:1500},GRP={win:'big',lose:'big',out:'big',survive:'big'};

// 휴대폰·사파리는 사람이 누른 뒤에만 소리를 낼 수 있다 → 첫 누름에 만들고, 멈춰 있으면 다시 깨운다
function wake(){if(!cfg.on)return;
  if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A||navigator.userActivation&&!navigator.userActivation.isActive)return;
    try{ac=new A()}catch(e){return}
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3200;bus=ac.createGain();bus.connect(lp).connect(ac.destination);
    const b=ac.createBufferSource();b.buffer=ac.createBuffer(1,1,22050);b.connect(ac.destination);b.start(0)} // iOS: 무음 한 칸을 틀어야 풀림
  if(ac.state!=='running')ac.resume().catch(()=>{})}
for(const t of['pointerdown','pointerup','touchend','keydown','click'])addEventListener(t,wake,true);

// 짧은 음 하나: 부드럽게 올라갔다 사라짐(f2가 있으면 그 높이로 미끄러짐)
function tone(t,f,dur,g,type='triangle',f2){const o=ac.createOscillator(),e=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+.012);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(e).connect(bus);o.start(t);o.stop(t+dur+.03)}
const FX={
  tap:t=>tone(t,1250,.05,.22,'sine',950),
  turn:t=>{tone(t,660,.2,.4);tone(t+.11,990,.3,.34)},
  hurry:t=>{tone(t,880,.07,.32);tone(t+.17,880,.07,.32)},
  win:t=>[523,659,784,1047].forEach((f,i)=>tone(t+i*.1,f,i<3?.3:.65,.34)),
  lose:t=>{tone(t,440,.3,.3);tone(t+.2,330,.5,.28)},
  out:t=>tone(t,330,.75,.4,'sine',150),
  survive:t=>{tone(t,587,.22,.34);tone(t+.14,880,.45,.34)}};
function play(n,force){const f=FX[n];if(!f||!cfg.on||cfg.vol<=0||document.hidden||!ac)return;
  // 아직 못 깨웠으면 쌓아 두지 않고 넘긴다(누르는 순간이면 곧 깨어나니 그대로 낸다)
  if(ac.state!=='running'){ac.resume().catch(()=>{});if(!navigator.userActivation?.isActive)return}
  const k=GRP[n]||n,now=performance.now();if(!force&&now-(last[k]??-1e9)<GAP[k])return;last[k]=now;
  bus.gain.value=cfg.vol*cfg.vol*.5; // 막대 느낌이 고르게 제곱
  try{f(ac.currentTime+.01)}catch(e){}}

// 단추를 누르면 작은 딸깍(소리 스위치 자체는 켜고 끄는 소리를 따로 낸다)
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&!b.disabled&&b.id!=='sndOn')play('tap')},true);
// 시간 얼마 안 남음: 게임들이 마지막 몇 초에 붙이는 빨강 표시(타이머 상자의 -hot, 마지막 의자 .hurry)가 새로 붙는 순간
// shortcut: 시간용 -hot 이름을 목록으로 둠(칼라·뒤집기의 -hot은 강조라 뺌), 새 제한 시간 게임은 여기 추가
const HOT=/^(link|fence|linkduel|tangram|magic|spot|knight|skyline|pixel|recall|buzzer|memcalc|liar|scale)-hot$|^hurry$/;
new MutationObserver(ms=>{for(const m of ms){const was=(m.oldValue||'').split(/\s+/);
  if([...m.target.classList].some(c=>HOT.test(c)&&!was.includes(c))){play('hurry');return}}})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});

// 설정 창: 로비 오른쪽 위 톱니
document.head.insertAdjacentHTML('beforeend',`<style>
.hero>.sgear{position:absolute;top:8px;right:0;z-index:2;display:grid;place-items:center;padding:0;cursor:pointer}
.sgear svg{width:20px;height:20px;filter:none}
.sndsw{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 0;border:0;background:none;color:var(--tx);font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sndsw>span{flex:1;min-width:0}.sndsw b{display:block;font-size:14.5px;font-weight:800}.sndsw small{display:block;margin-top:2px;font-size:12px;line-height:1.4;color:var(--mu)}
.sndsw i{position:relative;flex:none;width:52px;height:32px;border-radius:16px;background-color:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1.5px rgba(203,165,94,.42);transition:background-color .2s}
.sndsw i::after{content:"";position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background-color:#857d6e;transform:scale(.667);transition:transform .2s,background-color .2s}
.sndsw[aria-checked=true] i{background-color:#d6b26a}.sndsw[aria-checked=true] i::after{background-color:#1b1407;transform:translateX(20px)}
.sndsw:focus-visible{outline:2px solid var(--gold2);outline-offset:2px}
.sndv{display:flex;justify-content:space-between;align-items:baseline;margin-top:12px;font-size:14.5px;font-weight:800}
.sndv output{color:var(--gold2);font-variant-numeric:tabular-nums}
#sndVol{display:block;width:100%;height:32px;margin:2px 0 6px;accent-color:#d6b26a;cursor:pointer}
#sndVol:disabled{opacity:.4;cursor:default}
.sndm{margin:0 0 14px;font-size:12px;line-height:1.45}
</style>`);
$('#lobby .hero').insertAdjacentHTML('afterbegin',`<button class="ib sgear" id="sndBtn" type="button" aria-label="소리 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-dasharray="3.14 3.14"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`);
function openSet(){const pct=Math.round(cfg.vol*100);
  openDlg(`<div class="kick">SETTINGS</div><h3>소리 설정</h3>
<button class="sndsw" id="sndOn" type="button" role="switch" aria-checked="${cfg.on}"><span><b>효과음</b><small>단추·내 차례·남은 시간·결과 소리</small></span><i aria-hidden="true"></i></button>
<div class="sndv"><label for="sndVol">소리 크기</label><output id="sndVt" for="sndVol">${pct}%</output></div>
<input type="range" id="sndVol" min="0" max="100" step="5" value="${pct}"${cfg.on?'':' disabled'}>
<p class="mu sndm">휴대폰이 무음 모드면 소리가 나지 않을 수 있어요.</p>
<button class="btn" data-close>닫기</button>`);
  const sw=$('#sndOn'),vr=$('#sndVol');
  sw.onclick=()=>{cfg.on=!cfg.on;save();sw.setAttribute('aria-checked',cfg.on);vr.disabled=!cfg.on;if(cfg.on){wake();play('turn',1)}};
  vr.oninput=()=>{cfg.vol=Math.min(1,Math.max(0,(+vr.value||0)/100));$('#sndVt').textContent=Math.round(cfg.vol*100)+'%'};
  vr.onchange=()=>{save();play('turn',1)}}
$('#sndBtn').onclick=openSet;
return{play,get on(){return cfg.on},get vol(){return cfg.vol},norm};
})();
