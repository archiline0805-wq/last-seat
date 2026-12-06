(()=>{
// CORE START — 비밀 금고 규칙(화면과 상관없음, sim/vault.test.js가 이 구간을 읽는다)
// 전통 숫자 야구(불스 앤드 카우즈): 0~9 중 서로 다른 숫자 3개. ● 숫자와 자리 모두 맞음, ○ 숫자는 있는데 자리가 다름.
// 여럿이 서로의 금고를 노린다. 누가 어느 금고에 무슨 번호를 넣었는지, 힌트까지 모두 공개.
const VA_ROUNDS=10,VA_START=10,VA_TAKE=6,VA_KEEP=4;
const VA_CODES=[];for(let x=0;x<10;x++)for(let y=0;y<10;y++)for(let z=0;z<10;z++)if(x!==y&&y!==z&&x!==z)VA_CODES.push(''+x+y+z);
const VN=VA_CODES.length; // 720
const vaHint=(code,g)=>{let s=0,b=0;for(let k=0;k<3;k++){if(g[k]===code[k])s++;else if(code.includes(g[k]))b++}return[s,b]};
let VA_HT=null; // 번호 쌍마다 힌트(●×4+○)를 미리 계산(처음 쓸 때 한 번)
const vaH=(a,b)=>{if(!VA_HT){VA_HT=new Uint8Array(VN*VN);for(let i=0;i<VN;i++)for(let j=0;j<VN;j++){const[s,o]=vaHint(VA_CODES[i],VA_CODES[j]);VA_HT[i*VN+j]=s*4+o}}return VA_HT[a*VN+b]};
const vaOk=g=>typeof g==='string'&&/^\d{3}$/.test(g)&&new Set(g).size===3;
const VA_MEM={calc:99,fox:99,safe:4,greedy:3,loyal:3,coward:2,bluff:2}; // 기억하는 최근 시도 수(추리 실력)
function vaNew(R,players,codes={}){
  const all=[...Array(VN).keys()];
  const first=Math.floor(R()*players.length);
  return{R,n:players.length,round:1,turn:first,first,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,code:VA_CODES.indexOf(vaOk(codes[p.id])?codes[p.id]:VA_CODES[Math.floor(R()*VN)]),
      chips:VA_START,open:0,by:-1,cracks:0,tries:[],cand:all.slice(),aim:-1}))};
}
const vaTargets=(S,i)=>S.P.map((p,j)=>j).filter(j=>j!==i&&!S.P[j].open);
const vaClosed=S=>S.P.filter(p=>!p.open).length;
const vaOver=S=>vaClosed(S)<=1||S.round>VA_ROUNDS;
// i가 t 금고에 넣어 볼 번호: 다 기억하면 남은 후보 중에서, 아니면 최근 m번과만 맞는 번호
function vaGuess(S,i,t,mem){
  const p=S.P[i],v=S.P[t],R=S.R,m=mem!=null?mem:VA_MEM[p.type]||3;
  if(p.type==='bluff'&&mem==null&&R()<.25)return Math.floor(R()*VN);
  if(m>=v.tries.length)return v.cand[Math.floor(R()*v.cand.length)];
  const last=v.tries.slice(-m);
  for(let k=0;k<3000;k++){const g=Math.floor(R()*VN);if(last.every(x=>vaH(v.code,x.g)===vaH(g,x.g)))return g}
  return v.cand[Math.floor(R()*v.cand.length)];
}
// 어느 금고를 노릴지(성격별)
function vaAim(S,i){
  const p=S.P[i],R=S.R,ts=shuffle(vaTargets(S,i),R),few=ts.slice().sort((a,b)=>S.P[a].cand.length-S.P[b].cand.length)[0];
  const rich=ts.slice().sort((a,b)=>S.P[b].chips-S.P[a].chips)[0];
  let t;
  switch(p.type){
    case'fox':t=S.P[few].cand.length<=4?few:rich;break;               // 남이 거의 푼 금고를 낚아채고, 아니면 1등을 노린다
    case'greedy':t=R()<.4?rich:few;break;
    case'loyal':t=ts.includes(p.aim)?p.aim:few;break;                    // 한 금고만 끝까지
    case'coward':t=ts.slice().sort((a,b)=>S.P[a].tries.length-S.P[b].tries.length)[0];break; // 사람 안 몰린 곳
    case'bluff':t=ts[0];break;
    default:t=few;
  }
  p.aim=t;return t;
}
function vaTry(S,i,t,g){
  const v=S.P[t],h=vaH(v.code,g),s=h>>2,b=h&3;
  v.tries.push({by:i,g,s,b});v.cand=v.cand.filter(c=>vaH(c,g)===h);
  if(s===3){v.open=S.round;v.by=i;v.chips-=VA_TAKE;S.P[i].chips+=VA_TAKE;S.P[i].cracks++}
  return{s,b,open:s===3};
}
function vaNext(S){S.turn=(S.turn+1)%S.n;if(S.turn===S.first)S.round++}
function vaEnd(S){for(const p of S.P)if(!p.open)p.chips+=VA_KEEP} // 끝까지 버틴 금고
const vaRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.cracks-a.cracks).map(p=>p.id);
function vaTurn(S,i){const t=vaAim(S,i),g=vaGuess(S,i,t);return{t,g,...vaTry(S,i,t,g)}}
const EXPORT={VA_ROUNDS,VA_START,VA_TAKE,VA_KEEP,VA_CODES,vaHint,vaOk,vaNew,vaTargets,vaOver,vaGuess,vaAim,vaTry,vaNext,vaEnd,vaRank,vaTurn,vaH};
// CORE END

const TRYL={greedy:'한 방에 간다.',safe:'하나씩 지워 볼게요.',calc:'후보가 줄고 있습니다.',bluff:'이 번호, 냄새가 나.',loyal:'저는 이 금고만 팝니다.',fox:'남이 풀어 놓은 걸 주워 갈게.',coward:'아무도 안 건드린 데로…'};
const CRK={greedy:'열렸다! 칩은 내 거.',safe:'조용히 챙기겠습니다.',calc:'예상대로입니다.',bluff:'봤지? 감이야, 감.',loyal:'미안해요, 이것도 게임이라.',fox:'고마워, 힌트 잘 썼어.',coward:'어, 어? 열렸어요!'};
const LOST={greedy:'내 칩을…!',safe:'아껴 둔 건데요.',calc:'언젠간 열릴 금고였죠.',bluff:'일부러 열어 준 거야.',loyal:'괜찮아요, 축하해요.',fox:'다음엔 내가 털 차례야.',coward:'아, 안 돼…'};
const hintEl=(s,b)=>s+b?'<b>'+'●'.repeat(s)+'</b>'+'○'.repeat(b):'<i>없음</i>';
const digs=g=>[...g].map(d=>`<span>${d}</span>`).join('');
const LOCK=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2" fill="none" stroke="#e0c180" stroke-width="1.4"/><circle cx="12" cy="12" r="4" fill="none" stroke="#e0c180" stroke-width="1.4"/><path d="M12 8v1.6M12 14.4V16M8 12h1.6M14.4 12H16" stroke="#e0c180" stroke-width="1.2"/></svg>`;

LS.register({
  id:'vault',title:'비밀 금고',cat:'main',players:4,range:[3,6],
  sim(R,players){const S=vaNew(R,players);while(!vaOver(S)){vaTurn(S,S.turn);vaNext(S)}vaEnd(S);
    return{order:vaRank(S),score:Object.fromEntries(S.P.map(p=>[p.id,p.chips]))}},
  desc:'숫자 3개 비밀번호를 서로 노리는 추리 대결. 남이 넣어 본 번호도 다 보여요.',
  rules:`<ol><li>모두 <b>서로 다른 숫자 3개</b>(0~9)로 내 금고를 잠가요. 칩 ${VA_START}개로 시작해요.</li>
<li>내 차례에 남의 금고 하나를 골라 번호를 넣어 봐요. 힌트: <b>●</b> 숫자·자리 모두 맞음, <b>○</b> 숫자만 맞고 자리가 다름.</li>
<li>누가 어느 금고에 무엇을 넣었는지, 힌트까지 <b>모두에게 공개</b>돼요. 남의 힌트로 내가 열 수도 있어요.</li>
<li>금고를 열면 주인에게서 <b>칩 ${VA_TAKE}개</b>를 가져와요. 열린 사람도 계속 남의 금고를 노려요.</li>
<li>${VA_ROUNDS}바퀴가 지나거나 닫힌 금고가 하나만 남으면 끝. 끝까지 버틴 금고는 칩 <b>+${VA_KEEP}</b>. 칩이 가장 많은 사람이 1위예요.</li></ol>`,
  intro:{kick:'GAME 07',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 07</div><div class="tt serif">비밀 금고</div><div class="ts">MAIN MATCH · 참가자 4인</div><div class="ln2"></div></div>`,line:'일곱 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw"><div class="vault-big">${LOCK}</div><div class="vault-dg">${digs('417')}</div></div>`,
     line:'모두 숫자 세 개로 자기 금고를 잠급니다. 0부터 9까지, 같은 숫자는 두 번 쓸 수 없습니다.',memo:`모두 칩 ${VA_START}개로 시작합니다.`},
    {art:`<div class="tlw"><div class="vault-ex"><span class="mu">비밀</span><div class="vault-dg">${digs('417')}</div><span class="mu">넣은 번호</span><div class="vault-dg">${digs('472')}</div></div><div class="vault-hb">${hintEl(1,1)}</div></div>`,
     line:'남의 금고에 번호를 넣어 보면 힌트가 나옵니다. ●는 숫자와 자리가 모두 맞고, ○는 숫자만 맞습니다.',memo:'4는 자리까지 맞아 ●, 7은 자리가 달라 ○, 2는 없습니다.'},
    {art:`<div class="vault-pub">${['fox','gold','salt'].map((id,k)=>{const p=BOTS.find(b=>b.id===id);return`<div>${mono(p,1)}<div class="vault-dg">${digs(['102','478','714'][k])}</div><span class="vault-hb">${hintEl(...[[0,1],[1,1],[1,2]][k])}</span></div>`}).join('')}</div>`,
     line:'누가 어느 금고에 무엇을 넣었는지, 힌트까지 모두에게 공개됩니다.',memo:'남이 얻은 힌트로 내가 먼저 열 수도 있습니다.'},
    {art:`<div class="vault-flow">${mono(BOTS.find(b=>b.id==='calc'))}<div><b>칩 ${VA_TAKE}개</b><span>주인 → 연 사람</span></div>${mono(BOTS.find(b=>b.id==='fox'))}</div>`,
     line:`금고를 열면 그 주인에게서 칩 ${VA_TAKE}개를 가져옵니다.`,memo:'금고가 열린 사람도 계속 남의 금고를 노립니다.'},
    {art:`<div class="tlw"><div class="tl"><span>${VA_ROUNDS}바퀴</span>또는<span>금고 하나 남음</span></div><div class="tlb">끝까지 버틴 금고 +${VA_KEEP} · 칩 1위가 승리</div></div>`,
     line:`${VA_ROUNDS}바퀴가 지나거나 닫힌 금고가 하나만 남으면 끝납니다. 칩이 가장 많은 사람이 1위입니다.`},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 4</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.vault-big svg{width:72px;height:72px;filter:drop-shadow(0 0 18px rgba(224,193,128,.45))}
.vault-dg{display:inline-flex;gap:4px}
.vault-dg span{display:inline-grid;place-items:center;line-height:1;width:30px;height:36px;border:1px solid var(--line);border-radius:7px;background:#15151a;font-size:20px;font-weight:900;color:var(--gold2);font-variant-numeric:tabular-nums}
.vault-ex{display:grid;grid-template-columns:auto auto;gap:8px 12px;align-items:center}
.vault-hb{font-size:20px;letter-spacing:.12em;color:var(--tx)}.vault-hb b{color:var(--gold2)}.vault-hb i{font-style:normal;font-size:12px;color:var(--mu);letter-spacing:0}
.vault-pub{display:grid;gap:10px}.vault-pub>div{display:flex;align-items:center;gap:10px}
.vault-pub .vault-dg span{width:24px;height:28px;font-size:16px}
.vault-flow{display:flex;align-items:center;justify-content:center;gap:14px}
.vault-flow .mono{width:46px;height:46px;font-size:18px}
.vault-flow div{text-align:center}.vault-flow b{display:block;font-size:22px;color:var(--gold2)}.vault-flow span{font-size:12px;color:var(--mu)}
.vault-vs{display:grid;gap:5px;margin-bottom:6px}
.vault-v{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 2px;text-align:center;background:rgba(255,255,255,.02);min-height:40px;min-width:0;color:var(--tx);position:relative}
.vault-v .mono{margin:0 auto 1px}
.vault-v .nm{display:block;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vault-v .st{display:block;font-size:10.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vault-v .st b{color:var(--gold2)}
.vault-v.vault-view{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.vault-v.vault-turn::after{content:"";position:absolute;top:4px;right:4px;width:6px;height:6px;border-radius:50%;background:var(--gold2)}
.vault-v.vault-open{opacity:.6}.vault-v.vault-open .st{color:var(--red)}
.vault-v.vault-mine{border-color:rgba(236,210,154,.35)}
.vault-log{border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:6px 8px;height:104px;overflow:auto;font-size:12.5px}
.vault-lh{display:flex;justify-content:space-between;gap:6px;font-size:12px;color:var(--mu);margin-bottom:3px;white-space:nowrap}
.vault-lh b{color:var(--gold2)}
.vault-row{display:flex;align-items:center;gap:6px;line-height:22px}
.vault-row .vault-dg span{width:20px;height:20px;font-size:13px;border-radius:5px}
.vault-row .mono{line-height:1}
.vault-row .vault-hb{font-size:14px;letter-spacing:.08em}
.vault-row .nm{flex:1;min-width:0;display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;color:var(--mu)}
.vault-in{margin-top:8px}
.vault-sl{display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px}
.vault-sl .vault-dg span{width:38px;height:42px;font-size:24px}
.vault-sl .vault-dg span.vault-e{color:var(--mu);border-style:dashed}
.vault-sl small{font-size:11.5px;color:var(--mu);max-width:96px;line-height:1.3}
.vault-bk{width:44px;height:42px;border:1px solid var(--line);border-radius:9px;background:transparent;color:var(--gold2);font-size:17px}
.vault-kp{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.vault-kp button{height:42px;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);color:var(--gold2);font-size:19px;font-weight:800}
.vault-kp button:disabled,.vault-bk:disabled{opacity:.3;cursor:default}
@media (max-height:740px){.vault-log{height:92px}.vault-kp button{height:40px}.vault-sl .vault-dg span{height:40px}.vault-sl{margin-bottom:5px}}`,
  async play(ctx){
    const S=vaNew(ctx.R,ctx.players),n=S.n,me=S.P.findIndex(p=>p.me),M=S.P[me];
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>info(i).name;
    const ga=i=>i===me?'내가':jo(nm(i),'이','가'); // 나는 '나가' 대신 '내가'
    ctx.body.innerHTML=`<div class="vault-vs" style="grid-template-columns:repeat(${n>4?3:n},minmax(0,1fr))"></div><div class="vault-log"></div>`;
    ctx.body.appendChild(ctx.talk);
    const inp=document.createElement('div');inp.className='vault-in';ctx.body.appendChild(inp);
    const vs=ctx.body.querySelector('.vault-vs'),lg=ctx.body.querySelector('.vault-log');
    // ui: view=로그를 보는 금고, dg=입력 중인 숫자, mode=null|'set'(내 번호 정하기)|'try'
    const ui={view:me,dg:'',mode:null,cb:null};
    const drawVs=()=>{vs.innerHTML=S.P.map((p,j)=>{const q=info(j),cls='vault-v'+(j===ui.view?' vault-view':'')+(p.open?' vault-open':'')+(p.me?' vault-mine':'')+(S.turn===j&&!vaOver(S)&&ui.mode!=='set'?' vault-turn':'');
      const st=p.open?'열림':p.me&&ui.mode!=='set'?`내 금고 ${VA_CODES[p.code]}`:`시도 ${p.tries.length}`;
      return`<button class="${cls}" data-v="${j}" aria-label="${esc(q.name)} 금고">${mono(q,1)}<span class="nm">${esc(q.name)} <b style="color:var(--gold2)">${p.chips}</b></span><span class="st">${st}</span></button>`}).join('')};
    const drawLog=()=>{const v=S.P[ui.view],mine=ui.view===me;
      const head=`<div class="vault-lh"><span>${mine?'내 금고':esc(nm(ui.view))+'의 금고'}${v.open?` · <b>${VA_CODES[v.code]}</b> 열림`:''}</span>${!v.open&&!mine?`<span>남은 후보 <b>${v.cand.length}</b>개</span>`:''}</div>`;
      lg.innerHTML=head+(v.tries.length?v.tries.slice().reverse().map(x=>`<div class="vault-row"><span class="nm">${mono(info(x.by),1)} ${esc(nm(x.by))}</span><span class="vault-dg">${digs(VA_CODES[x.g])}</span><span class="vault-hb">${hintEl(x.s,x.b)}</span></div>`).join(''):'<div class="mu">아직 아무도 넣어 보지 않았습니다.</div>')};
    const drawIn=()=>{const on=!!ui.mode,full=ui.dg.length===3,can=ui.mode==='set'||(ui.mode==='try'&&ui.view!==me&&!S.P[ui.view].open);
      const tip=ui.mode==='set'?'내 금고 번호':ui.mode==='try'?(can?esc(nm(ui.view))+' 금고에 넣을 번호':'위에서 노릴 금고를 누르세요'):'다른 사람 차례';
      inp.innerHTML=`<div class="vault-sl"><small>${tip}</small><span class="vault-dg">${[0,1,2].map(k=>ui.dg[k]!=null?`<span>${ui.dg[k]}</span>`:'<span class="vault-e">·</span>').join('')}</span><button class="vault-bk" aria-label="한 칸 지우기"${on&&ui.dg?'':' disabled'}>⌫</button></div>`+
        `<div class="vault-kp">${[1,2,3,4,5,6,7,8,9,0].map(d=>`<button data-d="${d}"${on&&!full&&!ui.dg.includes(d)?'':' disabled'}>${d}</button>`).join('')}</div>`;
      if(!ui.mode)return;
      const go=ctx.bar.querySelector('.btn:last-child');if(go)go.disabled=!(full&&can)};
    const draw=()=>{drawVs();drawLog();drawIn()};
    ctx.body.onclick=e=>{const t=e.target.closest('button');if(!t)return;
      if(t.dataset.v!=null){ui.view=+t.dataset.v;draw();return}
      if(!ui.mode)return;
      if(t.dataset.d!=null&&ui.dg.length<3&&!ui.dg.includes(t.dataset.d))ui.dg+=t.dataset.d;
      else if(t.classList.contains('vault-bk'))ui.dg=ui.dg.slice(0,-1);
      else return;
      drawIn()};
    const input=mode=>ctx.input(res=>{ui.mode=mode;ui.dg='';
      if(mode==='try'&&(ui.view===me||S.P[ui.view].open)){const ts=vaTargets(S,me);ui.view=ts.includes(M.aim)?M.aim:ts[0]}
      ctx.bar.innerHTML=mode==='set'?'<button class="btn ghost">아무거나</button><button class="btn">이 번호로 잠그기</button>':'<button class="btn">넣어 보기</button>';
      const bs=ctx.bar.querySelectorAll('.btn');
      if(mode==='set')bs[0].onclick=()=>{ui.dg=shuffle([...'0123456789'],Math.random).slice(0,3).join('');drawIn()};
      bs[bs.length-1].onclick=()=>{if(ui.dg.length===3&&(mode==='set'||(ui.view!==me&&!S.P[ui.view].open))){const v={g:ui.dg,t:ui.view};ui.mode=null;ui.dg='';ctx.bar.innerHTML='';res(v)}};
      draw()});
    // 1) 내 금고 번호 정하기
    ctx.card({kick:'GAME 07',big:'비밀 금고',sm:`숫자 3개 · 참가자 ${n}명 · 칩 ${VA_START}개로 시작`});
    draw();
    await ctx.wait(1900);
    ctx.pill('번호 정하기');ctx.say(null,'먼저 내 금고 번호를 정하십시오. 같은 숫자는 쓸 수 없습니다.');
    if(!ctx.auto){const r=await input('set');if(vaOk(r.g))M.code=VA_CODES.indexOf(r.g)}
    ctx.say('me',`잠갔습니다. ${VA_CODES[M.code]}.`);
    ctx.say(null,'모든 금고가 잠겼습니다. 시작합니다.');
    draw();await ctx.wait(700);
    // 2) 차례대로 남의 금고에 번호 넣기
    while(!vaOver(S)){
      const i=S.turn,p=S.P[i];ctx.pill(`${S.round}/${VA_ROUNDS} 바퀴`);
      let t,g;
      if(i===me){
        if(ctx.auto){await ctx.wait(100);t=vaAim(S,me);g=vaGuess(S,me,t)}
        else{ctx.say(null,'당신 차례입니다. 노릴 금고를 고르고 번호를 넣으십시오.');const r=await input('try');t=r.t;g=VA_CODES.indexOf(r.g)}
        M.aim=t;
      }else{
        drawVs();await ctx.wait(450);
        t=vaAim(S,i);g=vaGuess(S,i,t);
        if(S.R()<.3)ctx.say(p.id,TRYL[p.type]||'…');
      }
      ui.view=t;
      const r=vaTry(S,i,t,g);draw();
      ctx.say(null,`${ga(i)} ${t===me?'내':nm(t)+'의'} 금고에 ${VA_CODES[g]}: ${r.open?'●●● 열렸습니다!':r.s+r.b?'●'.repeat(r.s)+'○'.repeat(r.b):'하나도 없습니다.'}`);
      if(r.open){await ctx.wait(500);ctx.say(p.id,i===me?'열었다!':CRK[p.type]||'열었다.');
        if(t!==me)ctx.say(S.P[t].id,LOST[S.P[t].type]||'…');
        ctx.say(null,`${ga(i)} ${t===me?'내':nm(t)+'의'} 칩 ${VA_TAKE}개를 가져갑니다.`)}
      await ctx.wait(r.open?900:600);
      vaNext(S);
    }
    vaEnd(S);draw();
    const kept=S.P.map((p,j)=>j).filter(j=>!S.P[j].open);
    ctx.say(null,kept.length?`끝까지 버틴 금고: ${kept.map(nm).join(', ')} (+${VA_KEEP}칩)`:'모든 금고가 열렸습니다.');
    if(ctx.auto)await ctx.wait(100);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order:vaRank(S),score:Object.fromEntries(S.P.map(p=>[p.id,p.chips])),unit:'칩',
      mine:[['칩',M.chips],['연 금고',M.cracks+'개'],['내 금고',M.open?'열림':'버팀'],['넣어 본 번호',S.P.reduce((a,v)=>a+v.tries.filter(x=>x.by===me).length,0)+'번']]});
  }
});
})();
