(()=>{
// CORE START — 오목 규칙(화면과 상관없음, sim/omok.test.js가 이 구간을 읽는다)
// 판: 13×13 교차점, 칸 번호 i = 행*13 + 열. 돌 0=빈칸 1=흑 2=백. 자유 오목(다섯 이상 이으면 승, 금수 없음)
const OM_N=13,OM_NN=OM_N*OM_N,OM_MID=(OM_N>>1)*OM_N+(OM_N>>1),OM_DIRS=[[0,1],[1,0],[1,1],[1,-1]];
// 다섯 칸 묶음(창) 전부, 칸마다 자기를 품은 창 목록, 칸마다 둘레 2칸 이웃
const OM_W=[],OM_CW=Array.from({length:OM_NN},()=>[]),OM_NB=Array.from({length:OM_NN},()=>[]);
for(const[dr,dc]of OM_DIRS)for(let r=0;r<OM_N;r++)for(let c=0;c<OM_N;c++){
  if(r+4*dr>=OM_N||c+4*dc<0||c+4*dc>=OM_N)continue;
  const w=[0,1,2,3,4].map(k=>(r+k*dr)*OM_N+c+k*dc);for(const i of w)OM_CW[i].push(OM_W.length);OM_W.push(w);
}
for(let i=0;i<OM_NN;i++){const r=i/OM_N|0,c=i%OM_N;
  for(let y=r-2;y<=r+2;y++)for(let x=c-2;x<=c+2;x++)if((y!==r||x!==c)&&y>=0&&y<OM_N&&x>=0&&x<OM_N)OM_NB[i].push(y*OM_N+x)}
const OM_WN=OM_W.length;
// 봇 실력: 3=강함(수읽기 5수) 2=보통(한 수 점수) 1=약함(점수 + 흔들림·실수)
const OM_LV={calc:3,fox:3,greedy:2,bluff:2,loyal:2,safe:1,coward:1};
const OM_LVN=['','약함','보통','강함'];
// 성격별 공격·수비 기울기
const OM_K={greedy:[1.35,1],safe:[.8,1.25],calc:[1,1],bluff:[1.2,.9],loyal:[1,1.1],fox:[1.15,1],coward:[.7,1.3]};
const omColor=(S,i)=>i===S.first?1:2;
function omNew(R,players){
  const first=R()<.5?0:1;
  return{R,b:new Int8Array(OM_NN),nb:new Int16Array(OM_NN),w:[null,new Int8Array(OM_WN),new Int8Array(OM_WN)],
    first,turn:first,moves:[],win:null,line:null,P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me}))};
}
function omPut(S,i,c){S.b[i]=c;const W=S.w[c];for(const w of OM_CW[i])W[w]++;for(const j of OM_NB[i])S.nb[j]++}
function omTake(S,i,c){S.b[i]=0;const W=S.w[c];for(const w of OM_CW[i])W[w]--;for(const j of OM_NB[i])S.nb[j]--}
// 빈칸 i에 c를 두면 다섯(이상)이 되는가
function omFive(S,i,c){const M=S.w[c],T=S.w[3-c];for(const w of OM_CW[i])if(M[w]===4&&!T[w])return true;return false}
const omFiveAt=(S,i,c)=>OM_CW[i].some(w=>S.w[c][w]===5);
// i를 지나는 c의 줄이 다섯 이상이면 그 칸들
function omLine(b,i,c){const r=i/OM_N|0,x=i%OM_N;
  for(const[dr,dc]of OM_DIRS){const L=[i];
    for(const s of[1,-1]){let y=r+dr*s,z=x+dc*s;while(y>=0&&y<OM_N&&z>=0&&z<OM_N&&b[y*OM_N+z]===c){L.push(y*OM_N+z);y+=dr*s;z+=dc*s}}
    if(L.length>=5)return L.sort((a,b)=>a-b)}
  return null}
function omPlay(S,i){
  if(S.win!=null||!Number.isInteger(i)||i<0||i>=OM_NN||S.b[i])return false;
  const c=omColor(S,S.turn);omPut(S,i,c);S.moves.push(i);
  const L=omLine(S.b,i,c);
  if(L){S.win=S.turn;S.line=L}else if(S.moves.length===OM_NN)S.win=-1;else S.turn^=1;
  return true;
}
// 둘 만한 자리: 돌 둘레 2칸 안의 빈칸
function omCands(S){const r=[];for(let i=0;i<OM_NN;i++)if(!S.b[i]&&S.nb[i])r.push(i);
  if(r.length||S.b[OM_MID])return r;
  return[OM_MID]} // 빈 판이면 가운데
// 자리 점수(다섯 칸 창 점수 합): 내 돌만 있는 창은 공격, 상대 돌만 있는 창은 수비
const OM_A=[7,35,800,15000,800000],OM_D=[7,15,400,1800,100000];
function omCell(S,i,c,ka=1,kd=1){const M=S.w[c],T=S.w[3-c];let s=0;
  for(const w of OM_CW[i]){const m=M[w],t=T[w];if(m&&t)continue;s+=m?OM_A[m]*ka:t?OM_D[t]*kd:7}return s}
function omTop(S,c,K,R){return omCands(S).map(i=>[i,omCell(S,i,c)*(R?.95+.1*R():1)]).sort((a,b)=>b[1]-a[1]).slice(0,K).map(x=>x[0])}
// 판 평가(c 차례): 내가 넷이면 곧 이김, 상대가 막을 수 없는 넷 둘이면 짐
const OM_V=[0,1,12,150,1500];
function omEval(S,c){const M=S.w[c],T=S.w[3-c];let s=0,f=-1,ff=false;
  for(let w=0;w<OM_WN;w++){const m=M[w],t=T[w];
    if(!t){if(m===4)return 1e7;s+=OM_V[m]}
    else if(!m){if(t===4){const e=OM_W[w].find(j=>!S.b[j]);if(f<0)f=e;else if(e!==f)ff=true}s-=OM_V[t]*1.15}}
  return ff?-1e7:s}
function omNega(S,c,d,a,bt,K){
  if(d===0||++S.nodes>OM_NODES)return omEval(S,c); // 노드 한도: 폰에서도 한 수 1초 안
  const cs=omTop(S,c,K);if(!cs.length)return 0;
  let best=-Infinity;
  for(const i of cs){omPut(S,i,c);const v=omFiveAt(S,i,c)?1e8+d:-omNega(S,3-c,d-1,-bt,-a,K);omTake(S,i,c);
    if(v>best){best=v;if(v>a){a=v;if(a>=bt)break}}}
  return best}
const OM_DEPTH=5,OM_BR=10,OM_NODES=2500; // 보통 한 수에 수백~1400 노드
function omBot(S,type){
  const R=S.R,c=omColor(S,S.turn),o=3-c,lv=OM_LV[type]||2,[ka,kd]=OM_K[type]||[1,1];
  if(!S.moves.length){if(lv===3)return OM_MID;const r=(OM_N>>1)+Math.floor(R()*3)-1,x=(OM_N>>1)+Math.floor(R()*3)-1;return r*OM_N+x}
  const cs=omCands(S);
  for(const i of cs)if(omFive(S,i,c))return i;           // 바로 이기기
  const bl=cs.find(i=>omFive(S,i,o));if(bl!=null)return bl; // 바로 지는 자리 막기
  if(lv===3){
    const top=omTop(S,c,OM_BR,R);let best=top[0],a=-Infinity;S.nodes=0;
    for(const i of top){omPut(S,i,c);const v=-omNega(S,o,OM_DEPTH-1,-Infinity,-a,OM_BR);omTake(S,i,c);if(v>a){a=v;best=i}}
    return best}
  const sc=cs.map(i=>[i,omCell(S,i,c,ka,kd)*(lv===1?.7+.6*R():.97+.06*R())]).sort((a,b)=>b[1]-a[1]);
  if(lv===1&&R()<.25)return sc[Math.floor(R()*Math.min(4,sc.length))][0]; // 약한 봇의 실수
  return sc[0][0];
}
// 결과: 무승부(판이 다 참)는 후수(백) 승으로 친다
function omResult(S){const w=S.win>=0?S.win:S.first^1,score={};score[S.P[w].id]=1;score[S.P[w^1].id]=0;
  return{order:[S.P[w].id,S.P[w^1].id],score}}
// c 돌로 다섯을 만들 수 있는 빈칸들(넷 경고용)
function omThreats(S,c){const r=[];for(let i=0;i<OM_NN;i++)if(!S.b[i]&&omFive(S,i,c))r.push(i);return r}
const EXPORT={OM_N,OM_NN,OM_MID,OM_W,OM_LV,omNew,omPlay,omColor,omLine,omFive,omCands,omCell,omEval,omBot,omResult,omThreats};
// CORE END

const TALK={
  greedy:{hi:'판 전체가 내 밭이야.',atk:'자, 막아 봐!',def:'어딜 감히.',win:'역시 다섯은 내 거지.',lose:'다음 판은 다 가져간다.'},
  safe:{hi:'천천히, 막으면서 두겠습니다.',atk:'어, 이어졌네요.',def:'그 줄은 막아 둘게요.',win:'조심한 보람이 있네요.',lose:'막을 곳이 너무 많았어요.'},
  calc:{hi:'다섯 수 앞까지 읽겠습니다.',atk:'계산대로입니다.',def:'예상한 자리입니다.',win:'오차 없음.',lose:'…변수가 있었군요.'},
  bluff:{hi:'난 눈 감고도 이겨.',atk:'봤지? 이게 실력이야.',def:'일부러 거기 둔 거지?',win:'말했잖아, 눈 감고도 된다고.',lose:'봐준 거야, 진짜로.'},
  loyal:{hi:'정정당당하게 두겠습니다.',atk:'이 줄은 끝까지 갑니다.',def:'거기는 막겠습니다.',win:'좋은 승부였습니다.',lose:'졌습니다. 잘 두셨어요.'},
  fox:{hi:'어디 둘지 다 보여.',atk:'함정인 줄 몰랐지?',def:'그 수, 뻔해.',win:'처음부터 이 그림이었어.',lose:'이번엔 내가 걸렸네.'},
  coward:{hi:'저, 저는 막기만 할게요…',atk:'어? 이어졌어요!',def:'으, 겨우 막았다…',win:'제, 제가 이겼어요?',lose:'역시 무서웠어요…'},
};
const ST=k=>`<span class="omok-st omok-${k}"></span>`;
// 소개용 작은 판(가로 n, 세로 o.h): st=[[행,열,'b'|'w',표시('*'=승리 줄, '!'=마지막 수, 숫자)]], o.pre=[행,열] 미리보기 돌, o.x=[[행,열]] 빨간 X
const MINI=(n,st,o={})=>{const h=o.h||n;let g='';for(let k=0;k<h;k++)g+=`M.5 ${k+.5}H${n-.5}`;for(let k=0;k<n;k++)g+=`M${k+.5} .5V${h-.5}`;
  const stone=([r,c,k,t])=>`<circle cx="${c+.5}" cy="${r+.5}" r=".44" fill="${k==='b'?'#141414':'#f1ede3'}" stroke="${k==='b'?'#000':'#8f8774'}" stroke-width=".04"/>`+
    (t==='*'?`<circle cx="${c+.5}" cy="${r+.5}" r=".5" fill="none" stroke="#ecd29a" stroke-width=".08"/>`:t==='!'?`<circle cx="${c+.5}" cy="${r+.5}" r=".13" fill="#d23a48"/>`:
     t?`<text x="${c+.5}" y="${r+.66}" font-size=".44" font-weight="800" text-anchor="middle" fill="${k==='b'?'#eee':'#222'}">${t}</text>`:'');
  return`<svg class="omok-mini" viewBox="-.15 -.15 ${n+.3} ${h+.3}" style="width:${o.w||170}px" aria-hidden="true"><rect x="-.15" y="-.15" width="${n+.3}" height="${h+.3}" rx=".35" fill="#c99f62"/><path d="${g}" stroke="#3a2812" stroke-width=".05" fill="none"/>`+
    st.map(stone).join('')+(o.pre?`<circle cx="${o.pre[1]+.5}" cy="${o.pre[0]+.5}" r=".44" fill="#141414" opacity=".6"/><circle cx="${o.pre[1]+.5}" cy="${o.pre[0]+.5}" r=".47" fill="none" stroke="#ecd29a" stroke-width=".08"/>`:'')+
    (o.x||[]).map(([r,c])=>`<path d="M${c+.25} ${r+.25}l.5 .5M${c+.75} ${r+.25}l-.5 .5" stroke="#d23a48" stroke-width=".12" stroke-linecap="round"/>`).join('')+`</svg>`};

LS.register({
  id:'omok',title:'오목',cat:'final',players:2,range:[2,2],
  sim(R,players){const S=omNew(R,players);while(S.win==null)omPlay(S,omBot(S,S.P[S.turn].type));return omResult(S)},
  desc:'흑과 백이 번갈아 두어 다섯 개를 먼저 한 줄로.',
  rules:`<ol><li>13×13 판의 교차점에 흑과 백이 번갈아 돌을 하나씩 놓아요. <b>흑이 먼저</b> 두고, 누가 흑을 쥘지는 무작위예요.</li>
<li>가로·세로·대각선으로 <b>다섯 개를 먼저 이으면</b> 이겨요.</li>
<li><b>자유 오목</b>이에요. 여섯 개 이상 이어도 이기고, 금지된 수(3·3, 4·4 같은)는 없어요.</li>
<li>자리를 누르면 돌이 흐리게 보여요. <b>한 번 더 누르거나 '여기 두기'</b>를 누르면 놓여요.</li>
<li>빨간 점은 마지막에 놓인 돌이에요. 판이 다 차도 승부가 안 나면 후수(백)가 이긴 것으로 쳐요.</li>
<li>상대 실력은 성격 따라 달라요. 계산기·여우는 강함, 황금손·허풍선·의리는 보통, 짠물·토끼는 약함.</li></ol>`,
  intro:{kick:'FINAL 04',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 04</div><div class="tt serif">오목</div><div class="ts">FINAL · 1:1 대결</div><div class="ln2"></div></div>`,line:'결승 네 번째 보드, 오목을 소개하겠습니다.'},
    {art:MINI(7,[[3,3,'b','1'],[2,4,'w','2'],[3,4,'b','3'],[3,2,'w','4'],[2,3,'b','5']]),
     line:'흑과 백이 번갈아 교차점에 돌을 하나씩 놓습니다. 흑이 먼저 둡니다.',memo:'누가 흑을 쥘지는 무작위로 정합니다.'},
    {art:`<div class="tlw">${MINI(7,[[1,1,'b','*'],[2,2,'b','*'],[3,3,'b','*'],[4,4,'b','*'],[5,5,'b','*'],[2,3,'w'],[3,4,'w'],[4,3,'w'],[1,2,'w']],{w:150})}<div class="tlb">가로 · 세로 · 대각선 다섯</div></div>`,
     line:'가로, 세로, 대각선 어느 쪽이든 다섯 개를 먼저 잇는 쪽이 이깁니다.',memo:'자유 오목입니다. 여섯 개 이상도 승리이고, 금지된 수는 없습니다.'},
    {art:`<div class="tlw">${MINI(7,[[3,3,'b'],[2,4,'w'],[3,4,'b'],[4,2,'w','!']],{pre:[2,2],w:150})}<span class="omok-mock">여기 두기</span></div>`,
     line:'자리를 누르면 돌이 흐리게 먼저 보입니다. 한 번 더 누르면 놓입니다.',memo:'아래 \'여기 두기\' 단추를 눌러도 됩니다. 빨간 점은 마지막 수입니다.'},
    {art:`<div class="tlw">${MINI(7,[[1,1,'w'],[1,2,'w'],[1,3,'w'],[1,4,'w'],[0,3,'b'],[2,2,'b']],{h:3,x:[[1,0],[1,5]],w:210})}<div class="tlb">양쪽이 열린 넷 — 한쪽만 막을 수 있습니다</div></div>`,
     line:'양쪽이 열린 넷은 막을 수 없습니다. 상대의 열린 셋을 미리 막으십시오.',memo:'상대가 넷을 만들면 딜러가 알려 드립니다.'},
    {art:`<div class="tlw"><div class="omok-duo">${ST('b')}<b>VS</b>${ST('w')}</div><div class="kick">BLACK · WHITE</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.omok-mini{display:block;height:auto;max-width:100%}
.omok-mock{display:inline-block;border-radius:10px;padding:8px 18px;font-weight:800;font-size:13px;color:#1a140a;background:linear-gradient(180deg,#e6c47f,#b38a45)}
.omok-duo{display:flex;align-items:center;gap:16px}.omok-duo .omok-st{width:54px;height:54px}.omok-duo b{color:var(--gold);letter-spacing:.2em}
.omok-hd{display:flex;align-items:center;gap:6px;margin:8px 0}
.omok-pl{flex:1;display:flex;align-items:center;gap:7px;min-width:0;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 7px;transition:border-color .2s,box-shadow .2s}
.omok-pl>div{min-width:0}
.omok-pl.omok-on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.omok-nm{font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.omok-pl small{display:flex;align-items:center;gap:4px;font-size:10.5px;color:var(--mu);white-space:nowrap}
.omok-pl small .omok-st{width:11px;height:11px}
.omok-vs{flex:none;font-size:10.5px;color:var(--gold);font-weight:900;letter-spacing:.1em}
.omok-st{flex:none;display:inline-block;width:18px;height:18px;border-radius:50%}
.omok-b{background:radial-gradient(circle at 34% 30%,#6b6b6b,#161616 55%,#000);box-shadow:0 1px 2px rgba(0,0,0,.6)}
.omok-w{background:radial-gradient(circle at 34% 30%,#fff,#e8e3d6 55%,#b3ab98);box-shadow:0 1px 2px rgba(0,0,0,.5)}
.omok-bd{position:relative;width:min(100%,calc(100vh - 320px));aspect-ratio:1;margin:0 auto 8px;border-radius:6px;background:linear-gradient(135deg,#d0a66a,#b5874b);box-shadow:0 0 0 3px #3b2a14,0 0 0 4px rgba(224,193,128,.35),0 12px 30px -10px #000}
.omok-bd svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.omok-g{position:absolute;inset:0;display:grid;grid-template-columns:repeat(13,minmax(0,1fr));grid-template-rows:repeat(13,minmax(0,1fr))}
.omok-pt{border:0;background:none;padding:0;position:relative;min-width:0;min-height:0;border-radius:50%}
.omok-pt:focus-visible{outline-offset:-2px}
.omok-pt i{display:none;position:absolute;inset:6%;border-radius:50%}
.omok-pt i.omok-b,.omok-pt i.omok-w{display:block}
.omok-pt.omok-new i{animation:omok-drop .25s}
.omok-pt.omok-last i::after{content:"";position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:var(--crim)}
.omok-pt.omok-pre i{opacity:.62;box-shadow:0 0 0 2px var(--gold2)}
.omok-pt.omok-wl i{box-shadow:0 0 0 2px var(--gold2),0 0 12px 2px rgba(236,210,154,.8)}
@keyframes omok-drop{from{transform:scale(.55);opacity:.3}to{transform:none;opacity:1}}`,
  async play(ctx){
    const me=ctx.players.find(p=>p.me)||ctx.players[0],op=ctx.players.find(p=>p!==me);
    const S=omNew(ctx.R,[me,op]),myC=omColor(S,0),opC=3-myC,lv=OM_LV[op.type]||2,T=TALK[op.type]||TALK.calc;
    const K=c=>c===1?'b':'w',cn=c=>c===1?'흑':'백';
    const chip=(p,c,sub)=>`<div class="omok-pl">${mono(p)}<div><div class="omok-nm">${esc(p.name)}</div><small>${ST(K(c))}${cn(c)}${c===1?' · 선':''}${sub?' · '+sub:''}</small></div></div>`;
    let lines='';for(let k=0;k<OM_N;k++)lines+=`M.5 ${k+.5}H${OM_N-.5}M${k+.5} .5V${OM_N-.5}`;
    const stars=[[3,3],[3,9],[9,3],[9,9],[6,6]].map(([r,c])=>`<circle cx="${c+.5}" cy="${r+.5}" r=".1" fill="#3a2812"/>`).join('');
    ctx.body.innerHTML=`<div class="omok-hd">${chip(me,myC)}<span class="omok-vs">VS</span>${chip(op,opC,'실력 '+OM_LVN[lv])}</div>
      <div class="omok-bd"><svg viewBox="0 0 ${OM_N} ${OM_N}" aria-hidden="true"><path d="${lines}" stroke="#3a2812" stroke-width=".045" fill="none"/>${stars}</svg>
      <div class="omok-g" role="grid" aria-label="오목판 13×13">${Array.from({length:OM_NN},(x,i)=>`<button class="omok-pt" data-i="${i}"><i></i></button>`).join('')}</div></div>`;
    ctx.body.appendChild(ctx.talk);
    const grid=ctx.body.querySelector('.omok-g'),pts=[...grid.children],chips=ctx.body.querySelectorAll('.omok-pl');
    const draw=(pre=-1)=>{const last=S.moves[S.moves.length-1],wl=S.line||[];
      for(let i=0;i<OM_NN;i++){const v=S.b[i],b=pts[i],k=v?K(v):i===pre?K(myC):'';
        b.className='omok-pt'+(i===last?' omok-last omok-new':'')+(wl.includes(i)?' omok-wl':'')+(i===pre?' omok-pre':'');
        if(b.firstChild.className!==(k?'omok-'+k:''))b.firstChild.className=k?'omok-'+k:'';
        b.setAttribute('aria-label',`${(i/OM_N|0)+1}행 ${i%OM_N+1}열${v?' '+cn(v)+'돌':i===pre?' 미리보기':''}`)}
      chips[0].classList.toggle('omok-on',S.win==null&&S.turn===0);chips[1].classList.toggle('omok-on',S.win==null&&S.turn===1);
      ctx.pill(S.win==null?`${S.moves.length+1}수째`:'끝')};
    draw();
    ctx.card({kick:'FINAL 04',big:'오목',sm:`${myC===1?'내가 흑 · 먼저 둡니다':op.name+'(흑)이 먼저 둡니다'} · 다섯을 먼저 잇기`});
    await ctx.wait(1900);
    ctx.say(null,`${myC===1?'참가자가 흑입니다. 먼저 두십시오.':jo(op.name,'이','가')+' 흑입니다. 먼저 둡니다.'}`);
    await ctx.wait(500);ctx.say(op.id,T.hi);
    const human=()=>ctx.input(res=>{
      let sel=-1;
      ctx.bar.innerHTML='<button class="btn" disabled>여기 두기</button>';const ok=ctx.bar.firstChild;
      ctx.hint('놓을 자리를 누르세요. 같은 자리를 한 번 더 누르면 바로 둡니다.');
      const fin=k=>{grid.onclick=null;ctx.bar.innerHTML='';ctx.hint('');res(k)};
      grid.onclick=e=>{const t=e.target.closest('.omok-pt');if(!t)return;const k=+t.dataset.i;
        if(!Number.isInteger(k)||k<0||k>=OM_NN||S.b[k])return;
        if(k===sel)return fin(k);
        sel=k;draw(sel);ok.disabled=false};
      ok.onclick=()=>{if(sel>=0&&!S.b[sel])fin(sel)};
    });
    let spoke=0;
    while(S.win==null){
      const who=S.turn,c=omColor(S,who),mine=who===0;
      let mv;
      if(mine&&!ctx.auto)mv=await human();
      else{await ctx.wait(mine?150:450);mv=omBot(S,mine?'calc':op.type)}
      const oppThreat=omThreats(S,3-c).length;
      omPlay(S,mv);draw();
      if(S.win!=null)break;
      const th=omThreats(S,c).length;
      if(!mine){
        if(th)ctx.say(null,th>1?`${cn(c)}이 다섯 자리를 둘 만들었습니다.`:`${cn(c)}이 넷을 이었습니다. 막으십시오!`);
        if(S.moves.length-spoke>5&&ctx.R()<.5&&(th||oppThreat)){spoke=S.moves.length;await ctx.wait(250);ctx.say(op.id,th?T.atk:T.def)}
      }else if(th&&!ctx.auto)ctx.say(null,'넷입니다. 상대가 막아야 합니다.');
      await ctx.wait(mine?120:200);
    }
    const w=S.win>=0?S.win:S.first^1,iWin=w===0;
    if(S.win<0)ctx.say(null,'판이 다 찼습니다. 후수(백)의 승리입니다.');
    else ctx.say(null,`다섯 줄 완성! ${iWin?'참가자':op.name}의 승리입니다.`);
    await ctx.wait(500);ctx.say(op.id,iWin?T.lose:T.win);
    if(ctx.auto)await ctx.wait(300);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const r=omResult(S),mineN=S.moves.filter((x,k)=>(k%2===0)===(S.first===0)).length;
    ctx.done({...r,unit:'승',mine:[['결과',iWin?'승리':'패배'],['내 돌',cn(myC)+(myC===1?' · 선':' · 후')],['둔 수',mineN+'수'],['상대 실력',OM_LVN[lv]]],
      note:iWin?'다섯을 먼저 이었습니다.':'상대가 먼저 다섯을 이었습니다.'});
  }
});
})();
