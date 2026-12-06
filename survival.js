// 서바이벌 「여섯 밤」: 아침 잭팟 → 낮 메인 게임 → 밤 지목 1:1 벼랑 끝 → 탈락(나는 재도전 한 번) → 둘 남으면 결승 3판 2선승
// index.html의 공용 값·함수(BOTS, CAST, GAMES, PLAN, INTRO, startGame, openIntro, titleCard, openDlg, sayTo, mono, esc …)를 쓴다.
// index.html 본 스크립트보다 먼저 읽히므로, 읽힐 때는 함수만 만들고 아무것도 부르지 않는다.

// CORE START — 화면과 상관없는 규칙(시험 sim/survival.test.js가 이 구간을 읽는다). 공용: rng, shuffle, BOTS
const SV_START=5,SV_JP=2,SV_SHIELD=6,SV_BET=2,SV_REWARD=[4,2,1];
const SV_JP_P={loyal:.9,coward:.7,calc:.5,bluff:.5,greedy:.35,fox:.3,safe:.25};
const SV_BUY_P={coward:.8,safe:.6,calc:.5,loyal:.3};
const svIds=()=>['me',...BOTS.map(b=>b.id)];
const svType=id=>(BOTS.find(b=>b.id===id)||{}).type||'calc';
function svNew(){return{v:1,day:1,phase:'day',ps:svIds().map(id=>({id,chips:SV_START,alive:true,out:0,shield:false,firsts:0})),outs:[],retry:false,back:false,used:{main:[],cliff:[]},seen:[],grudge:{}}}
const svP=(st,id)=>st.ps.find(p=>p.id===id);
const svAlive=st=>st.ps.filter(p=>p.alive);
// 아침 잭팟: 넣은 사람이 절반 이상이면 (넣은 칩×3)을 모두가 똑같이 나눔, 모자라면 넣은 칩은 사라짐
function svJackpot(st,puts){
  const al=svAlive(st),n=al.length,need=Math.ceil(n/2),ok=puts.length>=need,each=ok?Math.floor(puts.length*SV_JP*3/n):0;
  for(const id of puts)svP(st,id).chips-=SV_JP;
  if(ok)for(const p of al)p.chips+=each;
  return{ok,need,each,n};
}
function svJpBot(st,id,R){return svP(st,id).chips>=SV_JP&&R()<(SV_JP_P[svType(id)]||.5)}
// 잭팟이 깨지면, 넣었던 의리·여우는 안 넣은 사람 하나를 기억했다가 밤에 지목한다
function svGrudge(st,puts,ok,R){if(ok)return;const free=svAlive(st).map(p=>p.id).filter(id=>!puts.includes(id));
  for(const id of puts)if(id!=='me'&&['loyal','fox'].includes(svType(id))&&free.length)st.grudge[id]=free[Math.floor(R()*free.length)]}
// 낮 메인 게임 순위 → 칩(1·2·3등 +4·+2·+1, 꼴찌는 0), 1등은 오늘 밤 방패
function svMain(st,order){const gains={};
  order.forEach((id,i)=>{const g=i===order.length-1?0:(SV_REWARD[i]||0);svP(st,id).chips+=g;gains[id]=g});
  const f=svP(st,order[0]);f.shield=true;f.firsts++;return gains}
// 방패 사기: 칩 6개. 사고 나서도 지목당할 수 있는 사람이 한 명은 남아야 한다
function svCanBuy(st,nom,id){const p=svP(st,id);return p.alive&&id!==nom&&!p.shield&&p.chips>=SV_SHIELD&&svAlive(st).some(q=>q.id!==nom&&q.id!==id&&!q.shield)}
function svBuy(st,id){const p=svP(st,id);p.chips-=SV_SHIELD;p.shield=true}
function svBuyBot(st,nom,id,order,R){if(!svCanBuy(st,nom,id))return false;const low=order.indexOf(id)>=order.length/2;return R()<(SV_BUY_P[svType(id)]||.2)*(low?1:.3)}
function svCands(st,nom){return svAlive(st).filter(p=>p.id!==nom&&!p.shield).map(p=>p.id)}
// 봇 지목: 원한 먼저, 아니면 성격대로(욕심=칩 많은 사람, 계산=오늘 꼴찌 바로 위, 여우=가장 위협적인 사람, 짠돌이·의리=칩 적은 사람, 나머지=무작위)
function svNominate(st,nom,order,R){
  const c=svCands(st,nom),g=st.grudge[nom];
  if(g&&c.includes(g)&&R()<.7)return g;
  const lo=f=>c.slice().sort((a,b)=>f(a)-f(b))[0],ch=id=>svP(st,id).chips;
  switch(svType(nom)){
    case'greedy':return lo(id=>-ch(id));
    case'calc':return lo(id=>-order.indexOf(id));
    case'fox':return lo(id=>-(ch(id)+svP(st,id).firsts*3));
    case'safe':case'loyal':return lo(ch);
    default:return c[Math.floor(R()*c.length)];
  }
}
function svOut(st,id){const p=svP(st,id);p.alive=false;p.out=st.day;st.outs.push(id);for(const q of st.ps)q.shield=false}
// 화면 없이 하루: mainFn(ids)→순위 배열, duelFn(a,b)→이긴 id
function svSimDay(st,R,mainFn,duelFn){
  const ids=svAlive(st).map(p=>p.id),puts=ids.filter(id=>svJpBot(st,id,R)),jp=svJackpot(st,puts);svGrudge(st,puts,jp.ok,R);
  const order=mainFn(ids);svMain(st,order);const nom=order[order.length-1];
  for(const id of shuffle(ids.slice(),R))if(svBuyBot(st,nom,id,order,R))svBuy(st,id);
  const t=svNominate(st,nom,order,R),w=duelFn(nom,t);svOut(st,w===nom?t:nom);st.day++;
  return{order,nom,t,w};
}
// 결승: 먼저 2승(비긴 판은 세지 않음, 최대 5판). 그래도 같으면 칩 많은 쪽
function svFinal(st,a,b,gameFn){let wa=0,wb=0;
  for(let k=0;k<5&&wa<2&&wb<2;k++){const w=gameFn(k);if(w===a)wa++;else if(w===b)wb++}
  return wa!==wb?(wa>wb?a:b):(svP(st,a).chips>=svP(st,b).chips?a:b)}
function svRanking(st){return[...svAlive(st).map(p=>p.id),...st.outs.slice().reverse()]}
const EXPORT={SV_START,SV_JP,SV_SHIELD,svNew,svP,svAlive,svJackpot,svJpBot,svGrudge,svMain,svCanBuy,svBuy,svBuyBot,svCands,svNominate,svOut,svSimDay,svFinal,svRanking};
// CORE END

const SURV=(()=>{
const KEY='lastseat_surv',RKEY='lastseat_surv_rec';
let st=null,run={dead:true},el=null;
const info=id=>CAST.find(c=>c.id===id);
const nm=id=>info(id).name;
const who=id=>id==='me'?'당신':nm(id);
const PL=id=>{const c=info(id);return{id,name:c.name,c:c.c,type:c.type||null,me:id==='me'}};
const alive=()=>svAlive(st);
const q=s=>el.querySelector(s);
const ms=n=>AUTO?(SLOW?250:20):n;

// ── 저장(하루 아침과 결승 시작 때). 읽을 때는 늘 검사 ──
function load(){try{
  const o=JSON.parse(localStorage.getItem(KEY)||'null'),ids=svIds(),gid=PLAN.map(x=>x.id),isN=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  if(!o||o.v!==1||!isN(o.day,1,30)||!['day','final'].includes(o.phase)||!Array.isArray(o.ps)||o.ps.length!==ids.length)return null;
  const ps=o.ps.map((p,i)=>p&&p.id===ids[i]&&isN(p.chips,0,999)&&typeof p.alive==='boolean'&&isN(p.out,0,30)&&isN(p.firsts,0,30)?{id:p.id,chips:p.chips,alive:p.alive,out:p.out,shield:false,firsts:p.firsts}:null);
  if(ps.includes(null)||!ps[0].alive||ps.filter(p=>p.alive).length<2)return null;
  const outs=(Array.isArray(o.outs)?o.outs:[]).filter((id,i,a)=>ids.includes(id)&&a.indexOf(id)===i&&!ps.find(p=>p.id===id).alive);
  if(outs.length!==ps.filter(p=>!p.alive).length)return null;
  const L=a=>(Array.isArray(a)?a:[]).filter(id=>gid.includes(id)).slice(-30);
  const grudge={};if(o.grudge&&typeof o.grudge==='object')for(const[k,v]of Object.entries(o.grudge))if(ids.includes(k)&&ids.includes(v))grudge[k]=v;
  return{v:1,day:o.day,phase:o.phase,ps,outs,retry:o.retry===true,back:false,used:{main:L(o.used&&o.used.main),cliff:L(o.used&&o.used.cliff)},seen:L(o.seen),grudge};
}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}}
function clear(){try{localStorage.removeItem(KEY)}catch(e){}}
function rec(){try{const r=JSON.parse(localStorage.getItem(RKEY)||'{}'),ok=v=>Number.isInteger(v)&&v>=0&&v<1e6;
  return{p:ok(r.p)?r.p:0,w:ok(r.w)?r.w:0,b:ok(r.b)&&r.b<=8?r.b:0}}catch(e){return{p:0,w:0,b:0}}}

// ── 로비 카드(로비에 올 때마다 다시 그림; 진행 중이던 흐름은 여기서 멈추고 저장된 아침부터 이어 함) ──
function card(){
  run.dead=true;
  const box=document.getElementById('svcard');if(!box)return;css();
  const s=load(),r=rec();
  box.innerHTML=`<div class="gm feat"><div class="t"><span class="no">SURVIVAL</span><b>여섯 밤의 서바이벌</b>
<div class="d">아침엔 공동 금고, 낮엔 메인 게임, 밤엔 꼴찌가 지목한 1:1 벼랑 끝 승부. 마지막 둘은 결승 세 판.</div>
${r.p?`<div class="d">내 기록 ${r.p}판 · 우승 ${r.w}번 · 최고 ${r.b}위</div>`:''}</div>
<div class="sv-btns">${s?`<button class="btn" data-sv="resume">이어 하기 · ${s.phase==='final'?'결승':s.day+'일째 아침'}</button><button class="btn ghost" data-sv="new">새로 시작</button>`:`<button class="btn" data-sv="new">서바이벌 시작</button>`}</div></div>`;
}

// ── 화면 ──
const CSS=`.sv-btns{display:flex;gap:8px}.sv-btns .btn{flex:1;font-size:15px;padding:13px 8px}
.sv-tl{display:flex;gap:4px;margin-top:10px}.sv-st{flex:1;text-align:center;font-size:12px;padding:5px 2px;border:1px solid var(--line);border-radius:8px;color:var(--mu);line-height:1.3}
.sv-st small{display:block;font-size:10px;letter-spacing:.08em}.sv-st.on{color:#1a140a;background:linear-gradient(180deg,#e6c47f,#b38a45);border-color:transparent;font-weight:800}
.sv-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0}
.sv-p{position:relative;border:1px solid var(--line);border-radius:10px;padding:7px 2px 5px;text-align:center;font-size:11.5px;background:var(--card);min-width:0}
.sv-p b{display:block;font-size:12px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sv-p span{color:var(--gold2)}
.sv-p .mono{margin:0 auto}.sv-talk{height:auto;min-height:112px}.sv-p.me{border-color:var(--gold)}.sv-p.out{opacity:.38}.sv-p.out span{color:var(--red)}.sv-sh{position:absolute;top:2px;right:3px;font-style:normal;font-size:12px}
.box .sv-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.box .sv-opts .btn{margin-top:0;padding:10px 6px}
.sv-sub{display:block;font-size:11px;font-weight:600;opacity:.75;margin-top:2px}.box .sv-ms{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}
.sv-big{font-size:30px;font-weight:900;color:var(--gold2);text-align:center;margin:8px 0}.box .row b.sv-g{color:var(--gold2)}
@media (max-height:700px){.sv-grid{gap:4px;margin:8px 0}.sv-p{padding:5px 2px 4px}.sv-tl{margin-top:8px}}`;
let cssOn=false;
function css(){if(cssOn)return;cssOn=true;const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s)}
function dom(){
  css();if(el)return;
  el=document.createElement('section');el.id='surv';el.className='screen';el.hidden=true;
  el.innerHTML=`<div class="top"><button class="ib" data-sv="quit" aria-label="나가기">←</button><div class="ttl">여섯 밤의 서바이벌</div><span class="pill sv-pill"></span><button class="ib" data-sv="rules" aria-label="규칙">?</button></div>
<div class="sv-tl"></div><div class="sv-grid"></div><div class="talk sv-talk" aria-live="polite"></div><div class="hint sv-hint"></div><div class="bar sv-bar"></div>`;
  document.querySelector('main').appendChild(el);
}
const STEPS=[['jp','아침','잭팟'],['main','낮','메인 게임'],['night','밤','지목'],['cliff','밤','벼랑 끝']];
let STEP='jp';
function render(step){
  if(step)STEP=step;
  const fin=st.phase==='final';
  q('.sv-pill').textContent=fin?'결승':`DAY ${st.day} · ${alive().length}명`;
  q('.sv-tl').innerHTML=fin?`<div class="sv-st on"><small>FINAL</small>결승 · 세 판 중 두 판</div>`:STEPS.map(([k,a,b])=>`<div class="sv-st${k===STEP?' on':''}"><small>${a}</small>${b}</div>`).join('');
  q('.sv-grid').innerHTML=st.ps.map(p=>{const c=info(p.id);
    return`<div class="sv-p${p.alive?'':' out'}${p.id==='me'?' me':''}">${mono(c)}<b>${esc(c.name)}</b><span>${p.alive?p.chips+'칩':'OUT '+p.out+'일'}</span>${p.alive&&p.shield?'<i class="sv-sh" title="방패">🛡</i>':''}</div>`}).join('');
}
function say(id,t){if(!run.dead)sayTo(q('.sv-talk'),st.ps.map(p=>PL(p.id)),id,t)}
function wait(n){const R=run;return new Promise(r=>setTimeout(()=>{if(!R.dead)r()},ms(n)))}
// 아래 단추 하나 누를 때까지(자동 시험은 알아서 누름)
function next(label,hint){const R=run;return new Promise(res=>{if(R.dead)return;
  show('surv');const b=document.createElement('button');b.className='btn';b.textContent=label;q('.sv-hint').textContent=hint||'';
  b.onclick=()=>{q('.sv-bar').innerHTML='';q('.sv-hint').textContent='';if(!R.dead)res()};
  q('.sv-bar').replaceChildren(b);if(AUTO)setTimeout(()=>b.click(),ms(0))})}
// 고르는 창: opts=[{t,v,sub,ghost}] 중 하나의 v. auto=자동 시험 때 고를 v
function ask(html,opts,auto,cls){const R=run;return new Promise(res=>{if(R.dead)return;
  const bs=opts.map((o,i)=>`<button class="btn${o.ghost?' ghost':''}" data-svo="${i}">${esc(o.t)}${o.sub?`<small class="sv-sub">${esc(o.sub)}</small>`:''}</button>`).join('');
  openDlg(html+(opts.length>3?`<div class="sv-opts">${bs}</div>`:bs),cls);
  const btns=[...document.querySelectorAll('#box [data-svo]')];
  btns.forEach(b=>b.onclick=()=>{closeDlg();if(!R.dead)res(opts[+b.dataset.svo].v)});
  if(AUTO)setTimeout(()=>{const i=opts.findIndex(o=>o.v===auto);btns[Math.max(0,i)].click()},SLOW?900:20)})}
const ok1=(t='계속')=>[{t,v:1}];
const ms1=ids=>`<div class="sv-ms">${ids.map(id=>mono(info(id),1)).join('')||'<span class="mu">없음</span>'}</div>`;

// ── 게임 돌리기 ──
function fits(g,n){const r=Array.isArray(g.range)?g.range:[g.players,g.players];return n>=r[0]&&n<=r[1]}
const T=id=>GAMES[id]?GAMES[id].title:PLAN.find(x=>x.id===id).t;
// 마지막 의자(chair)는 GAMES가 아니라 index.html의 start()로 돈다: 3~8명이면 한 바퀴(세 라운드)를 메인 게임으로
function pick(cat,n){
  const okIds=PLAN.filter(x=>x.cat===cat&&(x.id==='chair'?n>=3&&n<=8:GAMES[x.id]&&fits(GAMES[x.id],n))).map(x=>x.id);if(!okIds.length)return null;
  const u=st.used[cat]||(st.used[cat]=[]);let c=okIds.filter(id=>!u.includes(id));if(!c.length){c=okIds;u.length=0}
  const id=c[Math.floor(Math.random()*c.length)];u.push(id);return id}
function norm(order,ids){const o=(Array.isArray(order)?order:[]).filter((id,i,a)=>ids.includes(id)&&a.indexOf(id)===i);for(const id of ids)if(!o.includes(id))o.push(id);return o}
// 내가 하는 판: 이번 서바이벌에서 처음 나온 게임이면 딜러 소개부터
function play(id,ids){const R=run;return new Promise(res=>{
  const then=r=>{if(!R.dead)res(r||{})},go=()=>{if(R.dead)return;if(id==='chair')start({ids,then});else startGame(id,{players:['me',...ids.filter(x=>x!=='me')].map(PL),then})};
  if(AUTO||st.seen.includes(id)||!INTRO[id])go();else{st.seen.push(id);openIntro('start',id,go)}})}
// 봇끼리 하는 판: 게임의 sim으로
// 마지막 의자 한 바퀴를 봇끼리(index.html CORE 함수)
function simChair(ids){const S=newGame(Math.random,null,ids);for(let r=0;r<ROUNDS;r++){startRound(S);playRound(S)}
  return shuffle(S.P.slice(),Math.random).sort((a,b)=>b.stage-a.stage).map(p=>p.id)}
// 봇끼리 하는 판: 게임의 sim으로 {order, draw}
function simRes(id,ids){if(id==='chair')return{order:simChair(ids)};
  try{const r=GAMES[id].sim(Math.random,ids.map(x=>({id:x,type:svType(x)})));return{order:norm(r&&r.order,ids),draw:!!(r&&r.draw)}}
  catch(e){console.error('sim 실패',id,e);return{order:shuffle(ids.slice(),Math.random)}}}
const simGame=(id,ids)=>simRes(id,ids).order;
const coin=(a,b)=>Math.random()<.5?a:b;
function duelId(){return pick('cliff',2)||pick('final',2)}
function finals(){const f=shuffle(PLAN.filter(x=>x.cat==='final'&&GAMES[x.id]&&fits(GAMES[x.id],2)).map(x=>x.id),Math.random);
  return f.length?f:shuffle(PLAN.filter(x=>x.cat==='cliff'&&GAMES[x.id]&&fits(GAMES[x.id],2)).map(x=>x.id),Math.random)}

// ── 하루 ──
function comeback(){if(!st.back)return;const m=svP(st,'me');m.alive=true;m.out=0;st.outs=st.outs.filter(id=>id!=='me');st.back=false;
  say(null,'재도전에 성공한 당신의 의자가 다시 놓였습니다.')}
const JP_LINE={loyal:()=>'다 같이 넣어요. 저는 넣습니다.',fox:()=>'저도 넣을게요. 믿으세요.',greedy:p=>p?'이번만 넣어 준다.':'남 좋은 일은 안 해.',
  safe:()=>'칩은 아껴야죠.',calc:()=>'절반만 넘으면 모두 이득입니다.',bluff:()=>'난 무조건 넣어!',coward:p=>p?'넣을게요… 다들 넣는 거죠?':'저, 저는 이번엔…'};
async function jackpot(){
  const R=run,al=alive(),n=al.length,need=Math.ceil(n/2),me=svP(st,'me');render('jp');
  say(null,`공동 금고입니다. ${need}명 이상이 칩 ${SV_JP}개씩 넣으면 금고가 세 배가 되어 모두가 나눠 갖습니다.`);
  const plan={};for(const p of al)if(p.id!=='me')plan[p.id]=svJpBot(st,p.id,Math.random);
  for(const p of shuffle(al.filter(p=>p.id!=='me'),Math.random).slice(0,3)){await wait(600);say(p.id,JP_LINE[svType(p.id)](plan[p.id]))}
  await wait(500);
  const mine=me.chips>=SV_JP?await ask(`<div class="kick">MORNING · JACKPOT</div><h3>공동 금고에 넣을까요?</h3>
<p class="mu">넣은 사람이 <b>${need}명 이상</b>이면 (넣은 칩 × 3)을 ${n}명이 똑같이 나눕니다. 안 넣은 사람도 받습니다.<br>모자라면 넣은 칩은 사라집니다. 지금 ${me.chips}칩.</p>`,
    [{t:`넣는다 (칩 ${SV_JP}개)`,v:1},{t:'안 넣는다',v:0,ghost:1}],Math.random()<.5?1:0):0;
  if(R.dead)return;
  const puts=al.map(p=>p.id).filter(id=>id==='me'?mine:plan[id]),jp=svJackpot(st,puts);svGrudge(st,puts,jp.ok,Math.random);render('jp');
  const liars=al.filter(p=>p.id!=='me'&&['fox','bluff'].includes(svType(p.id))&&!plan[p.id]).map(p=>p.id);
  await ask(`<div class="kick">JACKPOT</div><h3>${jp.ok?'금고가 세 배가 되었습니다':'금고가 깨졌습니다'}</h3>
<div class="mu">넣은 사람 ${puts.length}명 / 필요 ${need}명</div>${ms1(puts)}
<div class="sv-big">${jp.ok?`모두 +${jp.each}칩`:`넣은 칩 사라짐`}</div>
${liars.length?`<div class="mu" style="font-size:12.5px">넣겠다던 ${liars.map(nm).join(', ')}의 칩은 금고에 없었습니다.</div>`:''}`,ok1('낮으로'),1);
  say(null,jp.ok?`잭팟 성공. 모두 ${jp.each}칩씩 받았습니다.`:`잭팟 실패. 넣은 사람만 칩을 잃었습니다.`);
}
async function mainGame(){
  const R=run,ids=alive().map(p=>p.id),n=ids.length,id=pick('main',n);render('main');
  let order;
  if(!id){order=shuffle(ids.slice(),Math.random);say(null,'오늘은 메인 게임 대신 추첨으로 순위를 정합니다.');await wait(900)}
  else{say(null,`오늘의 메인 게임은 「${T(id)}」입니다. 1등은 오늘 밤 방패를 받습니다.`);
    await next('메인 게임 시작',`${T(id)} · ${n}명`);if(R.dead)return;
    const r=await play(id,ids);if(R.dead)return;order=norm(r.order,ids)}
  const gains=svMain(st,order);show('surv');render('main');
  const nom=order[order.length-1];
  await ask(`<div class="kick">MAIN MATCH · RESULT</div><h3>${id?esc(T(id)):'추첨'} 결과</h3><div class="rows">${order.map((x,i)=>
    `<div class="row">${i+1}. ${mono(info(x),1)}<span class="n">${esc(nm(x))}${i===0?' 🛡':''}</span><b class="sv-g">${gains[x]?'+'+gains[x]+'칩':''}</b></div>`).join('')}</div>
<div class="mu" style="font-size:12.5px">1등 ${esc(jo(who(order[0]),'은','는'))} 오늘 밤 지목되지 않습니다. 꼴찌 ${esc(jo(who(nom),'이','가'))} 1:1 상대를 지목합니다.</div>`,ok1('밤으로'),1);
  return order;
}
const NOM_LINE={greedy:t=>`${t}, 칩 좀 내놔 봐.`,calc:t=>`확률상 ${t} 쪽이 해볼 만합니다.`,fox:t=>`미안해, ${t}. 네가 제일 무서워.`,
  safe:t=>`${t}… 미안해요.`,loyal:t=>`${t}, 정정당당하게 해요.`,bluff:t=>`${t}! 나와! 한 방이면 끝나.`,coward:t=>`저, 저는… ${t}… 고를게요.`};
const BYE2={me:'다음엔 꼭 마지막 의자에.'};
async function night(order){
  const R=run,nom=order[order.length-1],me=svP(st,'me');render('night');
  titleCard({kick:'NIGHT',big:'지목의 밤',sm:`${who(nom)}의 지목 · 1:1 벼랑 끝`});
  say(null,`밤이 되었습니다. 꼴찌 ${jo(who(nom),'이','가')} 방패 없는 한 사람을 지목합니다.`);
  await wait(1900);
  if(me.alive&&svCanBuy(st,nom,'me')){
    const b=await ask(`<div class="kick">NIGHT · SHIELD</div><h3>방패를 살까요?</h3><p class="mu">칩 ${SV_SHIELD}개를 내면 오늘 밤 지목되지 않습니다. 지금 ${me.chips}칩.</p>`,
      [{t:`산다 (칩 ${SV_SHIELD}개)`,v:1},{t:'안 산다',v:0,ghost:1}],0);
    if(R.dead)return;if(b){svBuy(st,'me');say('me','방패를 사겠습니다.');render()}
  }
  for(const p of shuffle(alive().filter(p=>p.id!=='me'),Math.random))if(svBuyBot(st,nom,p.id,order,Math.random)){svBuy(st,p.id);render();say(p.id,'방패, 제가 사겠습니다.');await wait(500)}
  let t;
  if(nom==='me'){const c=svCands(st,'me');
    t=await ask(`<div class="kick">NIGHT · NOMINATE</div><h3>누구와 붙을까요?</h3><p class="mu">이긴 사람은 남고 진 사람의 의자가 치워집니다. 방패가 있는 사람은 고를 수 없습니다.</p>`,
      c.map(id=>({t:nm(id),sub:`${svP(st,id).chips}칩`,v:id})),svNominate(st,'me',order,Math.random));
    if(R.dead)return;say('me',`${nm(t)}, 나와 주세요.`);
  }else{t=svNominate(st,nom,order,Math.random);await wait(500);say(nom,NOM_LINE[svType(nom)](who(t)))}
  await wait(700);
  const gid=duelId();render('cliff');
  say(null,`${jo(who(nom),'과','와')} ${who(t)}, 1:1 벼랑 끝 승부입니다.${gid?` 게임은 「${GAMES[gid].title}」.`:''}`);
  let w;
  if(nom==='me'||t==='me'){const opp=nom==='me'?t:nom;
    await next('벼랑 끝 승부 시작',`나 vs ${nm(opp)}${gid?' · '+GAMES[gid].title:''}`);if(R.dead)return;
    if(gid){const r=await play(gid,['me',opp]);if(R.dead)return;w=norm(r.order,['me',opp])[0]}else w=coin('me',opp);
    show('surv');render('cliff');
  }else{
    let bet=null;
    if(me.alive&&me.chips>=SV_BET){bet=await ask(`<div class="kick">LOUNGE · BET</div><h3>누가 이길까요?</h3><p class="mu">라운지에서 칩 ${SV_BET}개를 걸 수 있습니다. 맞히면 +${SV_BET}, 틀리면 −${SV_BET}.</p>`,
      [{t:nm(nom),sub:'지목한 사람',v:nom},{t:nm(t),sub:'지목당한 사람',v:t},{t:'걸지 않기',v:0,ghost:1}],Math.random()<.5?nom:0);if(R.dead)return}
    say(null,'라운지에서 승부를 지켜봅니다…');await wait(1600);
    w=gid?simGame(gid,[nom,t])[0]:coin(nom,t);
    if(bet){const hit=bet===w;me.chips+=hit?SV_BET:-SV_BET;render();say('me',hit?`맞혔다! +${SV_BET}칩`:`틀렸네… −${SV_BET}칩`)}
  }
  const lo=w===nom?t:nom;svOut(st,lo);render('cliff');
  const c=info(lo);
  await ask(`<div class="kick">ELIMINATED</div><div class="elav" style="--c:${c.c}">${esc(c.name[0])}</div>
<h3 class="serif">${lo==='me'?'당신의 의자가 치워졌습니다':esc(c.name)+' 탈락'}</h3><div class="sub">${esc(jo(who(w),'이','가'))} 벼랑 끝 승부에서 이겼습니다 · 남은 의자 ${alive().length}개</div>
${lo==='me'?'':`<p class="say">“${esc(BYE[lo]||BYE2.me)}”</p>`}`,ok1(lo==='me'?'계속':'다음으로'),1,'el');
  if(R.dead)return;
  if(lo==='me'&&!(await retryRoom()))return'over';
  return'ok';
}
async function retryRoom(){
  const R=run;if(st.retry)return false;
  const id=pick('puzzle',1);if(!id)return false;
  const go=await ask(`<div class="kick">RETRY ROOM</div><h3>재도전 방</h3><p class="mu">「${esc(GAMES[id].title)}」을 제한 시간 안에 풀면 다음 날 아침 다시 돌아옵니다. 서바이벌에서 단 한 번뿐입니다.</p>`,
    [{t:'도전하기',v:1},{t:'포기하기',v:0,ghost:1}],1);
  if(R.dead||!go)return false;st.retry=true;
  const r=await play(id,['me']);if(R.dead)return false;show('surv');render();
  if(r.solved){st.back=true;await ask(`<div class="kick">CLEAR</div><h3>재도전 성공</h3><p class="mu">다음 날 아침, 당신의 의자가 다시 놓입니다.</p>`,ok1('다음 날로'),1);return!R.dead}
  await ask(`<div class="kick">FAILED</div><h3>재도전 실패</h3><p class="mu">남은 승부는 라운지 밖에서 지켜봅니다.</p>`,ok1('결과까지 보기'),1);
  return false;
}
// 내가 빠진 뒤: 남은 날과 결승을 봇끼리 빠르게
function finishRest(){
  while(alive().length>2)svSimDay(st,Math.random,ids=>{const id=pick('main',ids.length);return id?simGame(id,ids):shuffle(ids.slice(),Math.random)},
    (a,b)=>{const id=duelId();return id?simGame(id,[a,b])[0]:coin(a,b)});
  const[a,b]=alive().map(p=>p.id),fs=finals(),ch=svFinal(st,a,b,k=>{if(!fs.length)return coin(a,b);const r=simRes(fs[k%fs.length],[a,b]);return r.draw?null:r.order[0]});
  svOut(st,ch===a?b:a);result();
}
async function final(){
  const R=run;comeback();st.phase='final';save();show('surv');render();
  const[a,b]=alive().map(p=>p.id),opp=a==='me'?b:a,fs=finals();
  titleCard({fin:1,kick:'FINAL',big:'결승',sm:`${who(a)} vs ${who(b)} · 세 판 중 두 판`});
  say(null,`결승입니다. ${jo(who(a),'과','와')} ${who(b)}, 세 판 중 두 판을 먼저 이기면 우승입니다.`);
  await wait(1400);
  let wa=0,wb=0;
  for(let k=0;k<5&&wa<2&&wb<2;k++){const id=fs.length?fs[k%fs.length]:null;
    await next(`결승 ${k+1}판 시작`,id?GAMES[id].title:'');if(R.dead)return;
    let w=null;
    if(id){const r=await play(id,['me',opp]);if(R.dead)return;w=r.draw?null:norm(r.order,['me',opp])[0]}else w=coin('me',opp);
    if(w===a)wa++;else if(w===b)wb++;show('surv');render();
    await ask(`<div class="kick">FINAL · ${k+1}판</div><h3>${w?esc(jo(who(w),'이','가'))+' 이겼습니다':'비겼습니다'}</h3>
<div class="sv-big">${esc(nm(a))} ${wa} : ${wb} ${esc(nm(b))}</div>`,ok1(wa>=2||wb>=2||k===4?'결과 보기':'다음 판'),1);if(R.dead)return;
    say(null,`${nm(a)} ${wa} : ${wb} ${nm(b)}`);
  }
  const ch=wa!==wb?(wa>wb?a:b):(svP(st,a).chips>=svP(st,b).chips?a:b);
  svOut(st,ch===a?b:a);result();
}
function result(){
  clear();run.dead=true;LASTID='survival';
  const rk=svRanking(st),pos=rk.indexOf('me')+1,me=svP(st,'me'),r=rec();
  r.p++;if(pos===1)r.w++;if(!r.b||pos<r.b)r.b=pos;try{localStorage.setItem(RKEY,JSON.stringify(r))}catch(e){}
  $('#rk').innerHTML=pos===1?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">WINNER</div><div class="w serif" style="margin-top:6px">LAST SEAT</div><div class="mu" style="margin-top:8px">여섯 밤을 버틴 단 한 사람, 당신입니다.</div>`:
    `<div class="kick">SURVIVAL OVER</div><div class="r serif">${pos}위</div><div class="mu">${esc(jo(nm(rk[0]),'이','가'))} 마지막 의자에 앉았습니다.</div>`;
  $('#final').innerHTML=rk.map((id,i)=>`<div class="row">${i+1}. ${mono(info(id))}<span class="n">${esc(nm(id))}</span><b${i===0?' style="color:var(--gold2)"':''}>${i===0?'우승':i===1?'결승':svP(st,id).out+'일째 탈락'}</b></div>`).join('');
  $('#mystats').innerHTML=`<div><b>${pos<=2?'결승':me.out+'일'}</b><span>버틴 날</span></div><div><b>${me.chips}</b><span>남은 칩</span></div><div><b>${me.firsts}</b><span>메인 1등</span></div><div><b>${st.retry?'씀':'안 씀'}</b><span>재도전</span></div>`;
  show('result');
}
async function day(){
  const R=run;comeback();st.phase='day';save();show('surv');q('.sv-talk').innerHTML='';q('.sv-bar').innerHTML='';
  const n=alive().length;render('jp');
  titleCard({kick:'DAY '+st.day,big:st.day+'일째',sm:`남은 사람 ${n}명 · 오늘 밤 한 명이 떠납니다`});
  say(null,`${st.day}일째 아침입니다. 남은 참가자는 ${n}명입니다.`);
  await wait(1500);
  await jackpot();if(R.dead)return;
  const order=await mainGame();if(R.dead)return;
  const r=await night(order);if(R.dead)return;
  if(r==='over'){st.day++;say(null,'남은 승부를 진행합니다…');await wait(900);if(!R.dead)finishRest();return}
  st.day++;
  if(alive().length+(st.back?1:0)<=2)return final();
  return day();
}

const INTRO_SV=()=>({kick:'SURVIVAL',slides:[
  {art:`<div class="tcard"><div class="kick">SURVIVAL</div><div class="tt serif">여섯 밤</div><div class="ts">SURVIVAL · 참가자 8인</div><div class="ln2"></div></div>`,
   line:'지금부터 여섯 밤의 서바이벌을 시작합니다.'},
  {art:`<div class="tlw"><div class="tl"><span>아침</span>›<span>낮</span>›<span>밤</span></div><div class="tlb">= 하루 · 매일 밤 한 명이 떠납니다</div></div>`,
   line:'하루는 아침, 낮, 밤으로 나뉩니다.',memo:'밤마다 한 사람의 의자가 치워집니다.'},
  {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,6).map(p=>mono(p)).join('')}</div><div class="tlb">칩 ${SV_JP}개씩 → 금고 × 3 → 모두 똑같이</div></div>`,
   line:'아침에는 공동 금고에 칩을 넣을지 몰래 정합니다.',memo:'절반 이상이 넣으면 세 배가 되어 모두 나눠 갖습니다. 모자라면 넣은 칩은 사라집니다.'},
  {art:`<div class="tlw"><div class="kick">MAIN MATCH</div><div class="tlb">1등 🛡 방패 · 칩 +4 / +2 / +1</div></div>`,
   line:'낮에는 모두가 메인 게임을 합니다. 1등은 그날 밤 지켜 주는 방패를 받습니다.'},
  {art:`<div class="tlw"><div class="tl"><span>꼴찌</span>›<span>지목</span>›<span>1:1</span></div><div class="tlb">진 사람의 의자가 치워집니다</div></div>`,
   line:'밤에는 꼴찌가 방패 없는 한 사람을 지목해 1:1 벼랑 끝 승부를 합니다.',memo:`칩 ${SV_SHIELD}개로 방패를 살 수도 있습니다. 라운지에서는 승부에 칩을 걸 수 있습니다.`},
  {art:`<div class="win1"><div class="bc">${CHAIR}</div><div class="kick">FINAL · 세 판 중 두 판</div></div>`,
   line:'마지막 두 사람은 결승에서 세 판 중 두 판을 먼저 이기면 우승입니다.',memo:'탈락해도 한 번은 재도전 방의 퍼즐을 풀고 돌아올 수 있습니다.'},
  {art:`<div class="tlw"><div class="castrow">${CAST.map((p,i)=>mono(p).replace('">',`;animation-delay:${i*80}ms">`)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,
   line:'그럼, 서바이벌을 시작하겠습니다.'},
]});
function rules(){openDlg(`<h3>서바이벌 규칙</h3><ol>
<li>모두 칩 ${SV_START}개로 시작합니다. 하루는 아침·낮·밤입니다.</li>
<li><b>아침 잭팟</b>: 칩 ${SV_JP}개를 공동 금고에 넣을지 몰래 정합니다. 절반 이상이 넣으면 (넣은 칩×3)을 모두가 똑같이 나눕니다. 모자라면 넣은 칩은 사라집니다.</li>
<li><b>낮 메인 게임</b>: 1·2·3등은 칩 +4·+2·+1, 1등은 그날 밤 <b>방패</b>.</li>
<li><b>밤 지목</b>: 꼴찌가 방패 없는 한 사람을 지목해 1:1 벼랑 끝 승부. 진 사람이 탈락합니다. 칩 ${SV_SHIELD}개로 방패를 살 수 있고, 라운지에서는 칩 ${SV_BET}개를 걸 수 있습니다.</li>
<li>탈락하면 <b>재도전 방</b>에서 퍼즐을 한 번 풀 수 있습니다. 성공하면 다음 날 돌아옵니다.</li>
<li>둘이 남으면 <b>결승</b>: 세 판 중 두 판을 먼저 이기면 우승, <b>LAST SEAT</b>.</li></ol>
<button class="btn" data-close>알겠어요</button><button class="btn ghost" data-intro="survival" style="margin-top:8px">딜러 설명 다시 보기</button>`)}
async function begin(resume){
  await GREADY;
  const s=resume?load():null;st=s||svNew();if(!s)clear();
  run={dead:false};const R=run;INTRO.survival=INTRO.survival||INTRO_SV();
  dom();q('.sv-talk').innerHTML='';
  if(!s&&!AUTO)await new Promise(r=>openIntro('start','survival',r));
  if(R.dead)return;
  return st.phase==='final'?final():day();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(!b)return;const k=b.dataset.sv;
  if(k==='new'){if(load()&&!confirm('저장된 서바이벌이 지워집니다. 새로 시작할까요?'))return;begin(false)}
  else if(k==='resume')begin(true);
  else if(k==='quit'){if(confirm('서바이벌을 멈추고 로비로 갈까요? 오늘 아침부터 이어 할 수 있어요.'))lobby()}
  else if(k==='rules')rules();
});
return{card,start:begin};
})();
