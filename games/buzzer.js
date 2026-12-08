(()=>{
// CORE START — 숫자 조합 버저 규칙(화면과 상관없음, sim/buzzer.test.js가 이 구간을 읽는다)
const BZ_ROUNDS=7,BZ_W=4,BZ_LIMIT=20000,BZ_PEN=2; // 틀리면 −2(빨리 누르고 대충 확인하는 버릇이 이기지 않게)
// 봇 반응: t=[가장 빠름, 가장 느림] ms(폰으로 칸을 찾아 누르는 사람 속도에 맞춤), err=틀린 칸으로 누를 확률
// aim=사람을 따라갈 때 노리는 속도 보정(bzPlan): 욕심·허세는 앞지르려 하고, 의리·신중·겁쟁이는 한발 뒤에서 따라간다
const BZ_BOT={greedy:{t:[5800,11000],err:.2,aim:-.05},safe:{t:[7600,13600],err:.04,aim:.1},calc:{t:[6800,12000],err:.07,aim:0},bluff:{t:[5600,12600],err:.22,aim:-.05},
  loyal:{t:[7200,12600],err:.07,aim:.05},fox:{t:[6400,12600],err:.12,aim:0},coward:{t:[8200,14600],err:.04,aim:.15}};
const bzAdj=(i,j)=>{const a=i/BZ_W|0,b=j/BZ_W|0;return Math.abs(a-b)+Math.abs(i%BZ_W-j%BZ_W)===1};
// 이어진 칸 묶음(2칸, 또는 가운데 칸이 양옆과 붙은 3칸)
function bzChain(cells){
  const n=BZ_W*BZ_W;if(!Array.isArray(cells)||cells.length<2||cells.length>3||new Set(cells).size!==cells.length||cells.some(i=>!(Number.isInteger(i)&&i>=0&&i<n)))return false;
  if(cells.length===2)return bzAdj(cells[0],cells[1]);
  return cells.some(m=>cells.filter(x=>x!==m).every(x=>bzAdj(m,x)));
}
const BZ_CH=(()=>{const o=[],seen=new Set(),n=BZ_W*BZ_W,add=x=>{const k=x.slice().sort((p,q)=>p-q).join();if(!seen.has(k)){seen.add(k);o.push(x)}};
  for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(bzAdj(a,b)){add([a,b]);for(let c=0;c<n;c++)if(c!==a&&bzAdj(b,c))add([a,b,c])}return o})();
const bzSum=(b,cells)=>cells.reduce((s,i)=>s+b[i],0);
// 새 판: 1~9 숫자판 + 답이 2~4개인 목표(8~20)
function bzBoard(R){
  for(;;){
    const b=Array.from({length:BZ_W*BZ_W},()=>1+Math.floor(R()*9)),cnt={};
    for(const ch of BZ_CH){const s=bzSum(b,ch);cnt[s]=(cnt[s]||0)+1}
    const ok=Object.keys(cnt).map(Number).filter(t=>t>=8&&t<=20&&cnt[t]>=2&&cnt[t]<=4);
    if(ok.length){const t=ok[Math.floor(R()*ok.length)];return{b,t,n:cnt[t],sol:BZ_CH.filter(ch=>bzSum(b,ch)===t)}}
  }
}
function bzNew(R,players){
  if(players.length<2||players.length>4)throw new Error('숫자 조합 버저는 2~4명');
  return{R,round:0,cur:null,seen:[],hist:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,score:0,right:0,wrong:0,out:false}))};
}
function bzStart(S){S.cur=bzBoard(S.R);S.cur.ev=[];for(const p of S.P)p.out=false;return S.cur}
const bzOk=(S,cells)=>bzChain(cells)&&bzSum(S.cur.b,cells)===S.cur.t;
// 버저: 맞으면 +1 판 끝, 틀리면 −2 이번 판 더 못 누름. t=누른 시각(ms, 봇이 보는 '나'의 기록 S.seen에 남김)
// S.seen: 내가 맞힘 +시각, 남이 먼저 맞힘 −시각(나는 그보다 느렸다), 내가 틀림 ∞(서두를 필요 없음). 시각은 문제 어려움으로 나눈 값
function bzBuzz(S,id,cells,t){
  const p=S.P.find(x=>x.id===id);if(!p||p.out||!S.cur)throw new Error('누를 수 없음');
  S.cur.ev.push({id,cells:Array.isArray(cells)?cells.slice():[],t,ok:bzOk(S,cells)}); // 판 기록용(규칙과 상관없음)
  if(bzOk(S,cells)){p.score++;p.right++;if(t>0&&isFinite(t))S.seen.push((p.me?1:-1)*t/bzEase(S.cur));return true}
  p.score-=BZ_PEN;p.wrong++;p.out=true;if(p.me)S.seen.push(Infinity);return false;
}
function bzEnd(S){S.hist.push(S.cur);S.round++;S.cur=null}
// 문제 어려움: 두 칸 답이 있으면 빨리(사람도 두 칸부터 본다), 답이 적을수록 느리게
const bzEase=c=>(c.sol.some(x=>x.length===2)?.8:1.15)*(1+.1*(4-c.n));
// 봇이 어림한 '나'의 속도: 최근 4문제 기록 중 가장 느린 값(내가 그사이 한 번도 못 맞혔거나 틀렸으면 Infinity = 안 따라감)
function bzPace(S){const r=S.seen.slice(-4);return r.some(v=>v>0)?Math.max(...r.map(Math.abs)):Infinity}
// 봇이 이번 판에 누를 시각과 고를 칸. 시간 안에 못 찾으면 t=Infinity
// 따라오기(필승법 막기): 점수가 나보다 많지 않은 봇은 내 속도 × (1:1 .92, 4명 1.05 + 성격 aim, 내가 8~10초면 +0~.1)를 노려 빨라진다. 평소보다 느려지진 않고 평소의 절반보다 빨라지지도 않음
function bzPlan(S,p){
  const m=BZ_BOT[p.type]||BZ_BOT.calc,R=S.R,c=S.cur,me=S.P.find(q=>q.me),pace=bzPace(S);
  let sc=1;
  if(!p.me&&me&&p.score<=me.score&&pace<Infinity){const a=.92+.065*(S.P.length-2)+m.aim+.1*Math.min(1,Math.max(0,(pace-8000)/2000));sc=Math.max(.5,Math.min(1,a*pace/((m.t[0]+m.t[1])/2)))}
  const t=(m.t[0]+(m.t[1]-m.t[0])*R())*sc*bzEase(c);
  if(t>BZ_LIMIT)return{t:Infinity,cells:null};
  if(R()>=m.err)return{t,cells:c.sol[Math.floor(R()*c.sol.length)]};
  const no=BZ_CH.filter(ch=>bzSum(c.b,ch)!==c.t),near=no.filter(ch=>Math.abs(bzSum(c.b,ch)-c.t)<=2),bad=near.length?near:no; // 아깝게 틀린 칸
  return{t,cells:bad[Math.floor(R()*bad.length)]};
}
// 한 판을 시간 순서대로 끝까지(사람 없이)
function bzAuto(S,f=bzPlan){ // f(S,p): 사람 모형을 끼울 수 있다
  bzStart(S);const pl=Object.fromEntries(S.P.map(p=>[p.id,f(S,p)])),ev=[];
  for(const p of S.P.slice().sort((a,b)=>pl[a.id].t-pl[b.id].t)){const x=pl[p.id];if(!isFinite(x.t))break;const ok=bzBuzz(S,p.id,x.cells,x.t);ev.push({id:p.id,ok});if(ok)break}
  bzEnd(S);return ev;
}
function bzRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||a.wrong-b.wrong).map(p=>p.id)}
function bzSim(R,players){const S=bzNew(R,players);while(S.round<BZ_ROUNDS)bzAuto(S);const score={};for(const p of S.P)score[p.id]=p.score;return{order:bzRank(S),score}}
// 판 기록: 문제마다 모든 정답(판 도중엔 맞힌 하나만 보임)과 누가 몇 초에 무엇을 눌렀는지. N(id)=보일 이름
function bzReview(S,N){
  const o=['문제마다 정답 전부 · 버저 기록(○ 맞힘 ✕ 틀림)'];
  S.hist.forEach((c,k)=>{const v=cs=>cs.map(i=>c.b[i]).join('+');
    const n={};for(const ch of c.sol){const x=ch.map(i=>c.b[i]).sort((p,q)=>p-q).join('+');n[x]=(n[x]||0)+1} // 같은 숫자 조합은 자리만 달라도 한 번(몇 곳인지)
    o.push(`${k+1}번 목표 ${c.t} · 답 ${Object.entries(n).map(([x,m])=>m>1?`${x}(${m}곳)`:x).join(' / ')}`);
    const ev=c.ev.map(e=>`${N(e.id)} ${(e.t/1000||0).toFixed(1)}초 ${e.ok?'○':'✕ '+v(e.cells)}`);
    if(!ev.length)o.push('   아무도 못 맞힘');for(let i=0;i<ev.length;i+=2)o.push('   '+ev.slice(i,i+2).join(' · '))});
  return o;
}
const EXPORT={bzReview,bzSim,bzEase,bzPace,BZ_PEN,BZ_ROUNDS,BZ_W,BZ_LIMIT,BZ_BOT,BZ_CH,bzAdj,bzChain,bzSum,bzBoard,bzNew,bzStart,bzOk,bzBuzz,bzEnd,bzPlan,bzAuto,bzRank};
// CORE END

const HIT={greedy:'내가 제일 빠르지!',safe:'천천히, 정확하게요.',calc:'계산 끝.',bluff:'눈 감고도 맞혀.',loyal:'찾았어요!',fox:'먼저 실례할게.',coward:'어, 맞았어요…?'};
const BAD={greedy:'쳇, 너무 서둘렀나.',safe:'제가 틀릴 줄은…',calc:'계산 실수입니다.',bluff:'일부러 틀려 준 거야.',loyal:'아, 잘못 봤어요.',fox:'이번엔 봐준다.',coward:'죄, 죄송해요…'};
const DEMO=[3,7,2,5,8,1,6,4,2,9,3,7,5,4,8,1];

LS.register({
  id:'buzzer',title:'숫자 조합 버저',cat:'cliff',players:3,range:[2,4],sim:bzSim,
  desc:'붙은 칸 2~3개로 목표 수를 먼저 만드는 계산 속도전. 틀리면 감점.',
  goal:"문제를 가장 많이 맞히기",core:["숫자판에서 붙은 칸 2~3개를 골라 더해서 목표 수를 만들어요.","가장 먼저 버저를 눌러 맞힌 사람이 +1점.","틀리면 감점이고 그 문제는 더 못 눌러요."],
  rules:`<ol><li>4×4 숫자판(1~9)과 <b>목표 수</b>가 나와요.</li>
<li>가로·세로로 <b>붙은 칸 2~3개</b>를 이어 골라, 더해서 목표 수를 만들어요. ㄱ자로 꺾여도 되고 대각선은 안 돼요.</li>
<li>칸을 고르고 <b>버저</b>! 가장 먼저 맞힌 사람이 +1점. 고른 칸의 합은 판 위에 보여요.</li>
<li>틀리면 <b>−${BZ_PEN}점</b>이고 그 문제는 더 못 눌러요. 20초 안에 아무도 못 맞히면 넘어가요.</li>
<li>${BZ_ROUNDS}문제 뒤 점수가 가장 높은 사람이 1위. 같으면 틀린 횟수가 적은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 04',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 04</div><div class="tt serif">숫자 조합 버저</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="buzzer-demo"><div class="buzzer-tg"><small>목표</small><b>14</b></div><div class="buzzer-g buzzer-sm">${DEMO.map((v,i)=>`<span class="buzzer-c" style="animation-delay:${i*30}ms">${v}</span>`).join('')}</div></div>`,
     line:'숫자판과 목표 수가 나옵니다.',memo:'숫자는 1부터 9까지입니다. 문제마다 판이 바뀝니다.'},
    {art:`<div class="buzzer-g buzzer-sm">${DEMO.map((v,i)=>`<span class="buzzer-c${[1,5,6].includes(i)?' buzzer-on':''}">${v}</span>`).join('')}</div>`,
     line:'가로나 세로로 붙은 칸을 두세 개 이어 골라, 더해서 목표 수를 만드십시오.',memo:'7 + 1 + 6 = 14. ㄱ자로 꺾여도 되지만, 대각선은 안 됩니다.'},
    {art:`<div class="buzzer-bz">버저!</div>`,
     line:'찾았다면 버저를 누르십시오. 가장 먼저 맞힌 사람이 1점을 얻습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>맞힘 +1</span><span>틀림 −${BZ_PEN}</span></div><div class="tlb">틀리면 그 문제는 더 못 누릅니다</div></div>`,
     line:'틀리면 2점을 잃고, 그 문제는 더 누를 수 없습니다.',memo:'서두르기보다 확실할 때 누르십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>${BZ_ROUNDS}문제</span>›<span>점수</span></div><div class="tlb">점수가 높은 사람이 1위</div></div>`,
     line:'일곱 문제가 끝나면 점수가 가장 높은 사람이 1위입니다.',memo:'동점이면 틀린 횟수가 적은 쪽이 이깁니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">CLIFF</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.buzzer-ps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}
.buzzer-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 4px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:center;background:rgba(255,255,255,.02);transition:border-color .2s}
.buzzer-p .mono{grid-row:span 2}
.buzzer-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.buzzer-p span{font-size:11px;color:var(--mu);white-space:nowrap}.buzzer-p span em{font-style:normal;color:var(--gold2);font-weight:800}
.buzzer-p.buzzer-me{border-color:rgba(236,210,154,.4)}.buzzer-p.buzzer-out{opacity:.45}.buzzer-p.buzzer-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.35)}
.buzzer-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.buzzer-tg{flex:none;width:72px;border:1px solid var(--gold2);border-radius:10px;text-align:center;padding:3px 0;background:linear-gradient(180deg,#221d12,#121014)}
.buzzer-tg small{display:block;font-size:11px;color:var(--mu)}.buzzer-tg b{font-size:28px;font-weight:900;color:var(--gold2);line-height:1.1}
.buzzer-tm{flex:1;min-width:0}.buzzer-tm small{font-size:11.5px;color:var(--mu)}
.buzzer-bar{height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:5px}
.buzzer-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--gold2));transition:width .12s linear}
.buzzer-tm.buzzer-hot small{color:var(--red);font-weight:800}.buzzer-tm.buzzer-hot .buzzer-bar i{background:var(--red)}
.buzzer-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.buzzer-c{height:56px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:24px;font-weight:900;color:var(--tx);display:grid;place-items:center;padding:0;transition:background .15s,border-color .15s}
.buzzer-c.buzzer-on{background:#3a2f16;border-color:var(--gold2);color:var(--gold2)}
.buzzer-c.buzzer-win{background:rgba(91,191,138,.22);border-color:var(--grn);color:#fff}
.buzzer-c.buzzer-bad{border-color:var(--red);animation:buzzer-no .45s}
@keyframes buzzer-no{25%{transform:translateY(-3px)}75%{transform:translateY(3px)}} /* 옆으로 흔들면 오른쪽 끝 칸이 화면 밖으로 나간다 */
.buzzer-c:disabled{cursor:default}
.buzzer-sm{grid-template-columns:repeat(4,44px)}.buzzer-sm .buzzer-c{height:44px;font-size:19px;animation:fin .4s backwards}
.buzzer-demo{display:grid;gap:12px;justify-items:center}
.buzzer-bz{width:120px;height:120px;border-radius:50%;display:grid;place-items:center;font-size:24px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 40% 35%,#f6dc9f,#b38a45);box-shadow:0 6px 0 #6e5428,0 0 40px rgba(201,164,92,.5);animation:thud .5s}
@media (max-height:740px){.buzzer-c{height:50px}}`,
  async play(ctx){
    const S=bzNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const TICK=ctx.auto?1000:100; // 자동 시험에선 한 번 기다릴 때 1초씩 흐른 것으로 친다
    ctx.body.innerHTML=`<div class="buzzer-ps"></div><div class="buzzer-top"><div class="buzzer-tg"><small>목표</small><b>-</b></div><div class="buzzer-tm"><small></small><div class="buzzer-bar"><i style="width:100%"></i></div></div></div><div class="buzzer-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.buzzer-ps'),g=q('.buzzer-g'),tg=q('.buzzer-tg b'),tm=q('.buzzer-tm small'),bar=q('.buzzer-bar i'),tmBox=q('.buzzer-tm');
    const race=()=>ctx.turn(me.out?null:'me',me.out?'이번 문제는 더 못 누릅니다':'모두 동시에 · 먼저 맞히면 1점');
    let ok=null;
    const drawPs=()=>{ps.innerHTML=S.P.map(p=>{const i=info(p.id);return`<div class="buzzer-p${p.me?' buzzer-me':''}${p.out?' buzzer-out':''}${ok===p.id?' buzzer-ok':''}">${mono(i,1)}<b>${esc(i.name)}</b><span><em>${p.score}</em>점${p.out?' · ✕':''}</span></div>`}).join('')};
    let sel=[];
    const drawG=(cls={})=>{g.innerHTML=S.cur.b.map((v,i)=>`<button class="buzzer-c${sel.includes(i)?' buzzer-on':''}${cls[i]?' '+cls[i]:''}" data-i="${i}" aria-label="${i/BZ_W|0}행 ${i%BZ_W+1}열 ${v}"${me.out||ok?' disabled':''}>${v}</button>`).join('')};
    const mark=(cells,c)=>{for(const i of cells)g.children[i]?.classList.add(c)};
    let left=BZ_LIMIT;
    const tmDraw=()=>{tm.textContent=(sel.length?`고른 칸 합 ${bzSum(S.cur.b,sel)}`:me.out?'이번 문제는 끝':'붙은 칸 2~3개 → 버저')+` · ${Math.ceil(left/1000)}초`};
    drawPs();
    ctx.card({kick:'CLIFF 04',big:'숫자 조합 버저',sm:`${BZ_ROUNDS}문제 · 맞히면 +1, 틀리면 −${BZ_PEN}`});
    await ctx.wait(1900);
    while(S.round<BZ_ROUNDS){
      const k=S.round+1,cur=bzStart(S);ok=null;sel=[];
      const plan={};for(const p of S.P)plan[p.id]=bzPlan(S,p.me?{...p,type:p.type||'calc'}:p);
      ctx.pill(`${k}/${BZ_ROUNDS}문제`);tg.textContent=cur.t;drawG();drawPs();
      ctx.say(null,`${k}번째 문제. 목표는 ${cur.t}입니다.`);
      let t=0,myBuzz=null,fl=false;left=BZ_LIMIT;bar.style.width='100%';tmDraw();race();
      if(!ctx.auto){
        ctx.hint('붙은 칸을 골라 버저를 누르십시오. 2~3칸을 이어 고릅니다.');
        ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">버저!</button>';
        const[clr,bz]=ctx.bar.children;
        const sync=()=>{bz.disabled=me.out||!!ok||sel.length<2;clr.disabled=!sel.length||me.out||!!ok};
        g.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||me.out||ok)return;const i=+b.dataset.i;if(!(i>=0&&i<cur.b.length))return;
          const at=sel.indexOf(i);
          if(at>=0)sel=sel.slice(0,at);                                   // 고른 칸을 다시 누르면 거기까지 지움
          else if(sel.length&&sel.length<3&&bzAdj(sel[sel.length-1],i))sel.push(i);
          else sel=[i];                                                    // 안 붙은 칸이면 새로 시작
          drawG();sync();tmDraw()};
        clr.onclick=()=>{sel=[];drawG();sync();tmDraw()};
        bz.onclick=()=>{if(sel.length>=2&&!me.out&&!ok)myBuzz=sel.slice()};
        sync();
      }
      while(!ok&&t<BZ_LIMIT&&S.P.some(p=>!p.out)){
        await ctx.wait(TICK);t+=TICK;
        left=Math.max(0,BZ_LIMIT-t);bar.style.width=(100*left/BZ_LIMIT)+'%';tmDraw();tmBox.classList.toggle('buzzer-hot',left<=5000); // 마지막 5초는 빨강
        const due=[];
        if(myBuzz)due.push([me,myBuzz,-1]);
        for(const p of S.P)if((!p.me||ctx.auto)&&!p.out&&plan[p.id].t<=t)due.push([p,plan[p.id].cells,plan[p.id].t]);
        due.sort((a,b)=>a[2]-b[2]);
        for(const[p,cells]of due){
          if(ok||p.out)continue;
          const good=bzBuzz(S,p.id,cells,t),nm=p.me?'당신':info(p.id).name;
          if(p.me)myBuzz=null;else plan[p.id].t=Infinity;
          ctx.turn(p.id,`${nm}의 버저!`);
          // 화면 가운데 큰 알림은 한 문제에 한 번: 맞힌 순간, 또는 내가 틀린 순간
          if(!fl&&(good||p.me)){fl=true;ctx.flash(good?(p.me?'정답!':`${nm} 정답`):'오답',good&&p.me?'good':'bad',good?(p.me?'1점을 얻습니다':''):`${BZ_PEN}점 감점`)}
          if(good){ok=p.id;sel=[];drawG();mark(cells,'buzzer-win');ctx.say(null,`${jo(nm,'이','가')} 맞혔습니다! ${cells.map(i=>cur.b[i]).join(' + ')} = ${cur.t}`);if(!p.me&&ctx.R()<.5)ctx.say(p.id,HIT[p.type]||'맞혔다.')}
          else{if(p.me)sel=[];drawG();mark(cells,'buzzer-bad');ctx.say(null,`${jo(nm,'이','가')} 틀렸습니다. ${cells.map(i=>cur.b[i]).join(' + ')} = ${bzSum(cur.b,cells)}, ${BZ_PEN}점 감점.`);if(!p.me&&ctx.R()<.4)ctx.say(p.id,BAD[p.type]||'…');race()}
          drawPs();
          if(!ctx.auto){const[clr,bz]=ctx.bar.children;if(bz){bz.disabled=me.out||!!ok||sel.length<2;clr.disabled=true}if(p.me&&!good)ctx.hint('틀려서 이번 문제는 더 못 누릅니다.')}
        }
      }
      g.onclick=null;ctx.bar.innerHTML='';ctx.hint('');tm.textContent=`${k}번 문제 끝`;tmBox.classList.remove('buzzer-hot');
      if(!ok){const s0=cur.sol[0];drawG();mark(s0,'buzzer-win');ctx.turn(null,'아무도 못 맞혔습니다');ctx.say(null,`${t>=BZ_LIMIT?'시간이 끝났습니다':'모두 틀렸습니다'}. 한 가지 답은 ${s0.map(i=>cur.b[i]).join(' + ')} = ${cur.t}입니다.`)}
      bzEnd(S);
      if(ctx.auto)await ctx.wait(400);
      else if(S.round<BZ_ROUNDS)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 문제</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const order=bzRank(S),score={};for(const p of S.P)score[p.id]=p.score;
    const pos=order.indexOf(me.id)+1;
    await ctx.wait(1900); // 마지막 문제 알림(1.5초)과 대사를 읽은 뒤 최종 결과
    ctx.turn(null,`${info(order[0]).name} 1위`);
    ctx.flash(S.P.length>2?`최종 ${pos}위`:pos===1?'최종 승리':'최종 패배',pos===1?'good':'bad',`내 점수 ${me.score}점`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,score,unit:'점',mine:[['점수',me.score],['맞힘',me.right],['틀림',me.wrong]],review:bzReview(S,id=>id===me.id?'나':info(id).name)});
  }
});
})();
