(()=>{
// CORE START — 블랙잭 테이블 규칙(화면과 상관없음, sim/blackjack.test.js가 이 구간을 읽는다)
// 카드: 0~51 정수. 숫자 = (c>>2)+2 (2~14, 14=A), 무늬 = c&3 (♠♥♦♣)
const BJ_HANDS=6,BJ_START=30,BJ_BETS=[2,4,6,8,10];
const bjR=c=>(c>>2)+2;
const bjShoe=R=>shuffle(Array.from({length:104},(x,i)=>i%52),R); // 카드 두 벌을 판마다 새로 섞는다
function bjVal(cs){let t=0,a=0;for(const c of cs){const r=bjR(c);t+=r===14?1:Math.min(10,r);if(r===14)a++}
  const soft=a>0&&t+10<=21;return{t:soft?t+10:t,soft}}
const bjNat=cs=>cs.length===2&&bjVal(cs).t===21;
function bjNew(R,players){return{R,hand:0,shoe:[],D:[],dNat:false,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:BJ_START,bet:0,cards:[],done:true,res:'',net:0,wins:0,bjs:0,top:0}))}}
const bjIn=S=>S.P.filter(p=>p.bet>0);
const bjCanPlay=S=>S.hand<BJ_HANDS&&S.P.some(p=>p.chips>=BJ_BETS[0]);
// 건 칩 검사: 2~10 짝수 중 가진 칩 안에서 가장 가까운 아래 값. 칩이 2 미만이면 0(이번 판 쉼)
function bjClamp(p,b){const ok=BJ_BETS.filter(x=>x<=p.chips);if(!ok.length)return 0;b=Math.floor(+b)||0;return ok.filter(x=>x<=b).pop()||ok[0]}
function bjDeal(S,bets){
  S.shoe=bjShoe(S.R);S.D=[];
  for(const p of S.P){p.bet=bjClamp(p,bets[p.id]);p.cards=[];p.res='';p.net=0;p.done=!p.bet;p.top=Math.max(p.top,p.bet)}
  for(let k=0;k<2;k++){for(const p of bjIn(S))p.cards.push(S.shoe.pop());S.D.push(S.shoe.pop())}
  S.dNat=bjNat(S.D); // 딜러가 블랙잭이면 바로 공개하고 정산(아무도 고르지 않음)
  for(const p of bjIn(S))if(S.dNat||bjNat(p.cards))p.done=true;
}
const bjCanDouble=p=>!p.done&&p.cards.length===2&&p.chips>=p.bet*2;
function bjMove(S,p,m){ // m: 'h' 히트, 's' 스탠드, 'd' 더블
  if(p.done)return;
  if(m==='d'&&!bjCanDouble(p))m='h';
  if(m!=='h'&&m!=='d'){p.done=true;return}
  if(m==='d')p.bet*=2;
  p.cards.push(S.shoe.pop());
  if(m==='d'||bjVal(p.cards).t>=21)p.done=true;
}
// 딜러: 16 이하면 받고 17 이상(소프트 17 포함)이면 멈춤. 살아 있는 손이 없으면 뽑지 않는다
const bjDealerNeeds=S=>!S.dNat&&bjIn(S).some(p=>bjVal(p.cards).t<=21&&!bjNat(p.cards))&&bjVal(S.D).t<17;
function bjDealerHit(S){if(!bjDealerNeeds(S))return false;S.D.push(S.shoe.pop());return true}
function bjSettle(S){
  const d=bjVal(S.D).t;
  for(const p of bjIn(S)){const t=bjVal(p.cards).t,nat=bjNat(p.cards);let net,res;
    if(S.dNat){net=nat?0:-p.bet;res=nat?'push':'lose'}
    else if(nat){net=p.bet*3/2;res='bj'}
    else if(t>21){net=-p.bet;res='bust'}
    else if(d>21||t>d){net=p.bet;res='win'}
    else if(t===d){net=0;res='push'}
    else{net=-p.bet;res='lose'}
    p.chips+=net;p.net=net;p.res=res;if(net>0)p.wins++;if(res==='bj')p.bjs++}
  S.hand++;
}
// 기본 전략(딜러 17 멈춤, 스플릿 없음)
function bjBasic(p,up){
  const{t,soft}=bjVal(p.cards),r=bjR(up),u=r===14?11:Math.min(10,r),dd=m=>bjCanDouble(p)?'d':m;
  if(soft){
    if(t>=19)return's';
    if(t===18)return u>=3&&u<=6?dd('s'):u<=8?'s':'h';
    if(t===17)return u>=3&&u<=6?dd('h'):'h';
    if(t>=15)return u>=4&&u<=6?dd('h'):'h';
    return t>=13&&u>=5&&u<=6?dd('h'):'h';
  }
  if(t>=17)return's';
  if(t>=13)return u<=6?'s':'h';
  if(t===12)return u>=4&&u<=6?'s':'h';
  if(t===11)return u<=10?dd('h'):'h';
  if(t===10)return u<=9?dd('h'):'h';
  if(t===9)return u>=3&&u<=6?dd('h'):'h';
  return'h';
}
// 성격별 고르기: 계산·여우=기본 전략, 의리=딜러 따라 17까지, 욕심=18까지+더블, 짠돌이·겁쟁이=절대 안 넘김, 허세=감
function bjBotMove(S,p){
  const{t,soft}=bjVal(p.cards),R=S.R,ty=p.type,can=bjCanDouble(p);
  if(ty==='calc'||ty==='fox')return bjBasic(p,S.D[0]);
  if(ty==='loyal')return t<17?'h':'s';
  if(ty==='greedy')return(t===10||t===11)&&can?'d':t<18?'h':'s';
  if(ty==='safe')return soft?(t<18?'h':'s'):t===11&&can&&R()<.5?'d':t<12?'h':'s';
  if(ty==='coward')return soft?(t<17?'h':'s'):t<12?'h':'s';
  if(can&&t>=9&&t<=11&&R()<.45)return'd';
  return t<15+Math.floor(R()*4)?'h':'s';
}
// 성격별 걸기. 계산·여우는 막판에 앞서면 작게, 뒤지면 크게
function bjBotBet(S,p){
  const R=S.R,left=BJ_HANDS-S.hand,o=S.P.filter(q=>q!==p).map(q=>q.chips),lead=p.chips-(o.length?Math.max(...o):0);
  let b={greedy:8+2*Math.floor(R()*2),safe:2+2*Math.floor(R()*2),coward:2,loyal:6,calc:4,fox:lead>=0?4:8,bluff:2+2*Math.floor(R()*5)}[p.type]||4;
  if((p.type==='calc'||p.type==='fox')&&left<=2)b=lead>0?2:10;
  return bjClamp(p,b);
}
function bjOrder(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips).map(p=>p.id)}
function bjSim(R,players){
  const S=bjNew(R,players);
  while(bjCanPlay(S)){const b={};for(const p of S.P)b[p.id]=bjBotBet(S,p);bjDeal(S,b);
    for(const p of bjIn(S))while(!p.done)bjMove(S,p,bjBotMove(S,p));
    while(bjDealerHit(S));bjSettle(S)}
  return S;
}
const EXPORT={BJ_HANDS,BJ_START,BJ_BETS,bjR,bjVal,bjNat,bjNew,bjIn,bjCanPlay,bjClamp,bjDeal,bjCanDouble,bjMove,bjDealerNeeds,bjDealerHit,bjSettle,bjBasic,bjBotMove,bjBotBet,bjOrder,bjSim};
// CORE END

const SU='♠♥♦♣',SN=['스페이드','하트','다이아','클로버'];
const RK=r=>r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r);
const CARD=(c,sm,nw)=>{const r=bjR(c),s=c&3;return`<span class="blackjack-c${s===1||s===2?' blackjack-red':''}${sm?' blackjack-sm':''}${nw?' blackjack-nw':''}" role="img" aria-label="${SN[s]} ${RK(r)}"><b>${RK(r)}</b><i>${SU[s]}</i></span>`};
const BACK=sm=>`<span class="blackjack-c blackjack-bk${sm?' blackjack-sm':''}" role="img" aria-label="엎은 카드"></span>`;
const C=(r,s)=>(r-2)*4+s; // 소개 그림용
const LINES={
  bet:{greedy:'크게 간다. 10칩!',safe:'조금만 걸게요.',calc:'확률대로 갑니다.',bluff:'느낌이 와. 이번 판이야.',loyal:'늘 걸던 만큼만.',fox:'다들 얼마 거나 보고.',coward:'2칩만요…'},
  h:{greedy:'한 장 더!',safe:'넘지 않을 만큼만요.',calc:'히트.',bluff:'감이 왔어, 히트!',loyal:'딜러처럼 17까지.',fox:'한 장 더 볼까.',coward:'조, 조심히 한 장…'},
  s:{greedy:'여기서 끊어 주지.',safe:'여기서 멈출게요.',calc:'스탠드.',bluff:'이 정도면 충분해.',loyal:'17 넘었으니 멈춥니다.',fox:'난 여기까지.',coward:'더 받으면 넘을 것 같아요…'},
  d:{greedy:'두 배로 간다!',safe:'이번만 두 배로요.',calc:'지금이 더블 자리입니다.',bluff:'더블! 겁 안 나.',loyal:'두 배로 갈게요.',fox:'두 배. 놀랐지?',coward:'으, 두 배…'},
};
const RES={bj:['블랙잭','w'],win:['승','w'],push:['무',''],lose:['패','l'],bust:['버스트','l']};

LS.register({
  id:'blackjack',title:'블랙잭 테이블',cat:'cliff',players:3,range:[2,4],
  sim(R,players){const S=bjSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;return{order:bjOrder(S),score}},
  desc:'전통 블랙잭. 딜러를 상대로 여섯 판, 칩이 가장 많이 남은 사람이 이겨요.',
  rules:`<ol><li>카드 합을 <b>21에 가깝게</b> 만들어요. 21을 넘으면(버스트) 바로 져요. A는 1 또는 11, J·Q·K는 10.</li>
<li>모두 칩 ${BJ_START}개로 시작. 매 판 <b>2~10칩</b>을 걸어요.</li>
<li>내 차례에 <b>히트</b>(한 장 더), <b>스탠드</b>(멈춤), <b>더블</b>(칩 두 배, 딱 한 장만) 중 골라요.</li>
<li>딜러는 16 이하면 받고 <b>17 이상이면 멈춰요</b>. 딜러보다 21에 가까우면 건 만큼 받고, 같으면 무승부.</li>
<li>처음 두 장이 21이면 <b>블랙잭</b>: 건 칩의 1.5배. 딜러가 블랙잭이면 바로 정산해요.</li>
<li>이번 판엔 카드 나누기(스플릿)·보험은 없어요. ${BJ_HANDS}판 뒤 <b>칩이 가장 많은 사람</b>이 1위.</li></ol>`,
  intro:{kick:'CLIFF 03',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 03</div><div class="tt serif">블랙잭 테이블</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임을 소개하겠습니다.'},
    {art:`<div class="blackjack-ix"><div class="blackjack-ih"><div class="blackjack-cs">${CARD(C(14,0))}${CARD(C(13,1))}</div><em>21</em></div><div class="blackjack-ih blackjack-bad"><div class="blackjack-cs">${CARD(C(9,2))}${CARD(C(7,3))}${CARD(C(8,0))}</div><em>24 · 버스트</em></div></div>`,
     line:'카드 합을 21에 가깝게 만드는 게임입니다. 21을 넘으면 그 자리에서 집니다.',memo:'A는 1 또는 11, J·Q·K는 10으로 셉니다.'},
    {art:`<div class="blackjack-bet">${BJ_BETS.map((b,i)=>`<span class="blackjack-chip" style="animation:fin .4s ${i*80}ms backwards">${b}</span>`).join('')}</div>`,
     line:'매 판 시작 전에 칩을 겁니다. 2칩에서 10칩까지입니다.',memo:`모두 칩 ${BJ_START}개로 시작합니다. 이기면 건 만큼 받고, 지면 건 만큼 잃습니다.`},
    {art:`<div class="blackjack-acts"><div><b>히트</b><span>한 장 더</span></div><div><b>스탠드</b><span>여기서 멈춤</span></div><div><b>더블</b><span>칩 두 배 · 한 장만</span></div></div>`,
     line:'차례가 오면 히트, 스탠드, 더블 가운데 하나를 고르십시오.',memo:'카드 나누기(스플릿)와 보험은 없습니다.'},
    {art:`<div class="blackjack-ix"><div class="blackjack-ih"><div class="blackjack-cs">${CARD(C(10,3))}${CARD(C(6,1))}</div><em>16 → 받습니다</em></div><div class="blackjack-ih"><div class="blackjack-cs">${CARD(C(10,3))}${CARD(C(6,1))}${CARD(C(2,0))}</div><em>18 → 멈춥니다</em></div></div>`,
     line:'딜러는 16 이하면 반드시 받고, 17 이상이면 멈춥니다.',memo:'처음 두 장이 21이면 블랙잭. 건 칩의 1.5배를 받습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>${BJ_HANDS}판</span>›<span>남은 칩</span></div><div class="tlb">가장 많은 사람이 1위</div></div>`,
     line:`${BJ_HANDS}판이 끝났을 때 칩이 가장 많은 사람이 이깁니다.`,memo:'칩이 2개보다 적으면 남은 판은 쉬어야 합니다.'},
    {art:`<div class="blackjack-fan">${[C(14,0),C(13,1),C(12,2),C(11,3)].map(c=>CARD(c)).join('')}</div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.blackjack-c{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;flex:none;width:40px;height:56px;border-radius:6px;background:linear-gradient(180deg,#fbf6ea,#e4d9c2);color:#16161b;font-weight:900;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.55)}
.blackjack-nw{animation:fin .35s backwards}
.blackjack-c b{font-size:18px;letter-spacing:-.04em}
.blackjack-c i{font-style:normal;font-size:17px;margin-top:3px}
.blackjack-red{color:#c42c3a}
.blackjack-bk{background:repeating-linear-gradient(45deg,#2e2412 0 4px,#3f3017 4px 8px);border:1px solid rgba(224,193,128,.6)}
.blackjack-sm{width:26px;height:37px;border-radius:4px}.blackjack-sm b{font-size:13px}.blackjack-sm i{font-size:11px;margin-top:1px}
.blackjack-cs{display:flex;justify-content:center;min-height:56px}
.blackjack-cs .blackjack-c+.blackjack-c{margin-left:-8px}
.blackjack-cs.blackjack-s{min-height:37px}.blackjack-cs.blackjack-s .blackjack-c+.blackjack-c{margin-left:-6px}.blackjack-cs.blackjack-many .blackjack-c+.blackjack-c{margin-left:-15px}
.blackjack-dl{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:7px 10px;margin:10px 0 8px;background:radial-gradient(ellipse at 50% 0,#22212a,#111116 80%)}
.blackjack-dl .blackjack-cs{justify-content:flex-start;flex:1}
.blackjack-tag{flex:none;width:58px;text-align:center}
.blackjack-tag span{display:inline-block;font-size:11px;font-weight:900;letter-spacing:.1em;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}
.blackjack-tag b{display:block;font-size:22px;color:var(--gold2);line-height:1.2;margin-top:2px}
.blackjack-ps{display:grid;gap:6px}
.blackjack-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-width:0;transition:border-color .2s}
.blackjack-hd{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;margin-bottom:3px}
.blackjack-st{font-size:11px;color:var(--mu);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.blackjack-st b{color:var(--gold2)}
.blackjack-sv{font-size:15px;font-weight:900;color:var(--gold2);line-height:1.2;margin-top:3px;min-height:18px}
.blackjack-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.blackjack-bd{position:absolute;top:-8px;right:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:var(--mu);color:#1a140a;white-space:nowrap}
.blackjack-bd.blackjack-w{background:var(--grn)}.blackjack-bd.blackjack-l{background:var(--red);color:#fff}
.blackjack-me{display:flex;align-items:center;gap:10px;margin:8px 0;padding:7px 10px;text-align:left;border-color:rgba(236,210,154,.35)}
.blackjack-me .blackjack-cs{justify-content:flex-start;flex:1;min-width:0}
.blackjack-me .blackjack-hd{justify-content:flex-start;font-size:12.5px}
.blackjack-hd span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.blackjack-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px}
.blackjack-me .blackjack-st{font-size:12px}
.blackjack-mi{flex:none;width:96px}
.blackjack-mi .blackjack-sum{font-size:24px;font-weight:900;color:var(--gold2);line-height:1.1}
.blackjack-bet{display:flex;justify-content:center;gap:6px;margin-top:8px}
.blackjack-chip{width:48px;height:48px;border-radius:50%;border:2px dashed rgba(224,193,128,.55);background:#1b1710;color:var(--gold2);font-weight:900;font-size:16px;display:grid;place-items:center;flex:none}
.blackjack-chip[aria-pressed="true"]{background:var(--gold2);color:#1a140a;border-style:solid}
.blackjack-chip:disabled{opacity:.3}
.blackjack-ix{display:grid;gap:16px;justify-items:center}
.blackjack-ih{display:grid;gap:6px;justify-items:center}
.blackjack-ih em{font-style:normal;font-weight:900;color:var(--gold2);font-size:15px}
.blackjack-bad em{color:var(--red)}
.blackjack-acts{display:grid;gap:8px;width:220px}
.blackjack-acts div{display:flex;justify-content:space-between;align-items:center;border:1px solid var(--line);border-radius:10px;padding:9px 14px;animation:fin .4s backwards}
.blackjack-acts div:nth-child(2){animation-delay:.15s}.blackjack-acts div:nth-child(3){animation-delay:.3s}
.blackjack-acts b{color:var(--gold2)}.blackjack-acts span{font-size:12.5px;color:var(--mu)}
.blackjack-fan{display:flex;justify-content:center;padding:10px 0}
.blackjack-fan .blackjack-c{width:56px;height:78px;margin:0 -8px}.blackjack-fan b{font-size:24px}.blackjack-fan i{font-size:22px}
.blackjack-fan .blackjack-c:nth-child(1){transform:rotate(-15deg) translateY(8px)}.blackjack-fan .blackjack-c:nth-child(2){transform:rotate(-5deg)}
.blackjack-fan .blackjack-c:nth-child(3){transform:rotate(5deg)}.blackjack-fan .blackjack-c:nth-child(4){transform:rotate(15deg) translateY(8px)}
@media (max-height:740px){.blackjack-dl{margin:8px 0 6px;padding:5px 10px}.blackjack-me{margin:6px 0;padding:5px 10px}.blackjack-chip{width:46px;height:46px}}`,
  async play(ctx){
    const S=bjNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const others=S.P.filter(p=>!p.me),NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    ctx.body.innerHTML=`<div class="blackjack-dl"></div><div class="blackjack-ps" style="grid-template-columns:repeat(${others.length},minmax(0,1fr))"></div><div class="blackjack-p blackjack-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const betBox=document.createElement('div');ctx.body.appendChild(betBox);
    const dl=ctx.body.querySelector('.blackjack-dl'),ps=ctx.body.querySelector('.blackjack-ps'),mb=ctx.body.querySelector('.blackjack-me');
    let hide=true,turn=null,fast=false;
    const seen=new Set(),nw=k=>!seen.has(k)&&!!seen.add(k); // 새로 받은 카드만 움직인다
    const W=ms=>fast?null:ctx.wait(ms);
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간, 봇은 0.7~2초 고민
    let read=0;const say=(id,t)=>{ctx.say(id,t);read=900+40*t.length};
    const think=(span=1300,id)=>{if(fast)return null;const w=Math.max(read,700+Math.floor(ctx.R()*span));read=0;return id?ctx.think(id,w):ctx.wait(w)};
    const line=(id,t)=>{if(fast)return null;say(id,t);return think(0)};
    const sum=p=>{if(!p.cards.length)return'';const v=bjVal(p.cards);return v.t>21?'버스트':bjNat(p.cards)?'블랙잭':String(v.t)};
    const badge=p=>{if(!p.res)return'';const[t,c]=RES[p.res];return`<span class="blackjack-bd${c?' blackjack-'+c:''}">${t}${p.net?' '+fmt(p.net):''}</span>`};
    const draw=()=>{
      const dv=hide&&S.D.length?bjVal([S.D[0]]).t+'+?':S.D.length?(bjVal(S.D).t>21?'버스트':String(bjVal(S.D).t)):'';
      dl.innerHTML=`<div class="blackjack-tag"><span>딜러</span><b>${dv||'–'}</b></div><div class="blackjack-cs">${S.D.map((c,i)=>hide&&i===1?BACK():CARD(c,0,nw('D'+i))).join('')}</div>`;
      ps.innerHTML=others.map(p=>{const q=info(p.id);
        return`<div class="blackjack-p${turn===p?' blackjack-turn':''}">${badge(p)}<div class="blackjack-hd">${mono(q,1)}<span>${esc(q.name)}</span></div><div class="blackjack-cs blackjack-s${p.cards.length>4?' blackjack-many':''}">${p.cards.map((c,i)=>CARD(c,1,nw(p.id+i))).join('')}</div><div class="blackjack-sv">${sum(p)}</div><div class="blackjack-st">칩 <b>${p.chips}</b>${p.bet?` · 걸기 ${p.bet}`:''}</div></div>`}).join('');
      mb.className='blackjack-p blackjack-me'+(turn===me?' blackjack-turn':'');
      mb.innerHTML=`${badge(me)}<div class="blackjack-mi"><div class="blackjack-hd">${mono(info('me'),1)}<span>${esc(info('me').name)}</span></div><div class="blackjack-sum">${sum(me)||'–'}</div><div class="blackjack-st">칩 <b>${me.chips}</b>${me.bet?` · 걸기 ${me.bet}`:''}</div></div><div class="blackjack-cs">${me.cards.map((c,i)=>CARD(c,0,nw('me'+i))).join('')}</div>`;
    };
    draw();
    ctx.card({kick:'CLIFF 03',big:'블랙잭 테이블',sm:`${BJ_HANDS}판 · 칩 ${BJ_START}개로 시작`});
    await ctx.wait(1900);
    while(bjCanPlay(S)){
      const k=S.hand+1;ctx.pill(`${k}/${BJ_HANDS} 판`);hide=true;turn=null;
      for(const p of S.P){p.cards=[];p.res='';p.bet=0}S.D=[];seen.clear();draw();ctx.picked(null);
      for(const p of S.P)if(p.chips<BJ_BETS[0])ctx.out(p.id);
      // 봇 걸기는 내 걸기를 보기 전에 정한다
      const bets={};for(const p of others)bets[p.id]=bjBotBet(S,p);
      if(me.chips<BJ_BETS[0]){await line(null,'칩이 2개보다 적어 남은 판은 쉽니다. 빠르게 진행합니다.');fast=true}
      else if(ctx.auto){await ctx.wait(100);bets.me=bjBotBet(S,{...me,type:me.type||'calc'})}
      else{
        ctx.say(null,`${k}번째 판입니다. 칩을 거십시오.`);
        bets.me=await ctx.input(res=>{
          let b=bjClamp(me,4);
          const paint=()=>{betBox.innerHTML=`<div class="blackjack-bet">${BJ_BETS.map(x=>`<button class="blackjack-chip" data-bet="${x}" aria-pressed="${x===b}"${x>me.chips?' disabled':''} aria-label="${x}칩 걸기">${x}</button>`).join('')}</div>`;
            betBox.insertAdjacentHTML('beforeend',`<div class="blackjack-tip">이기면 건 만큼 받고 지면 잃어요 · ${BJ_HANDS}판 뒤 칩 1위</div>`);
            ctx.bar.innerHTML=`<button class="btn">${b}칩 걸기</button>`;ctx.bar.firstChild.onclick=()=>res(b)};
          betBox.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;b=bjClamp(me,+t.dataset.bet);paint()};
          paint();ctx.hint(`걸 칩을 고르세요. 가진 칩 ${me.chips}개, 2~10칩.`);
        });
        betBox.innerHTML='';ctx.bar.innerHTML='';ctx.hint('');
      }
      // 남은 봇이 한 명씩 거는 모습 → 모두 걸면 카드를 나눈다
      if(bets.me)ctx.picked('me');
      if(!fast)for(const p of shuffle(others.filter(p=>bets[p.id]>0),ctx.R)){await ctx.think(p.id,600+ctx.R()*400);ctx.picked(p.id)}
      bjDeal(S,bets);ctx.turn(null,'');draw();
      const talker=others.filter(p=>p.bet)[Math.floor(S.R()*others.length)];
      if(talker)await line(talker.id,LINES.bet[talker.type]||'…');else await W(700);
      if(S.dNat){hide=false;draw();await line(null,'딜러 블랙잭입니다. 바로 정산합니다.')}
      else for(const p of bjIn(S)){
        if(p.done)continue;turn=p;draw();
        while(!p.done){
          let m;
          if(p.me&&!ctx.auto){
            const v=bjVal(p.cards);
            m=await ctx.input(res=>{
              ctx.bar.innerHTML=`<button class="btn ghost" data-m="s">스탠드</button><button class="btn" data-m="h">히트</button><button class="btn ghost" data-m="d"${bjCanDouble(p)?'':' disabled'}>더블</button>`;
              ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled&&t.dataset.m)res(t.dataset.m)};
              betBox.innerHTML='<div class="blackjack-tip">히트는 한 장 더 · 스탠드는 멈춤 · 더블은 칩 두 배에 한 장만</div>';
              ctx.hint(`히트·스탠드·더블 중 고르세요. 내 합 ${v.t}${v.soft?'(A를 11로)':''} · 딜러 ${RK(bjR(S.D[0]))}.`);
            });
            ctx.bar.innerHTML='';ctx.bar.onclick=null;ctx.hint('');betBox.innerHTML='';
          }else{await(p.me?W(150):think(1300,p.id));m=bjBotMove(S,p)}
          const was=p.bet;bjMove(S,p,m);
          if(p.me){if(m==='d'&&!fast)say('me','더블! 두 배로 갑니다.')}
          else if(!fast)say(p.id,m==='d'&&p.bet>was?LINES.d[p.type]:(LINES[m]||LINES.s)[p.type]||'…');
          draw();
          if(bjVal(p.cards).t>21)await line(null,`${jo(NM(p.id),'이','가')} 21을 넘었습니다.`);
        }
      }
      turn=null;await think(0);if(!fast)ctx.turn(null,'딜러가 카드를 엽니다');hide=false;draw();await W(700);
      while(bjDealerHit(S)){draw();await W(700)}
      const d=bjVal(S.D).t;
      bjSettle(S);draw();
      if(!fast){
        if(!S.dNat)await line(null,d>21?`딜러 ${d}, 버스트입니다.`:`딜러는 ${d}에서 멈춥니다.`);
        if(me.bet){const[t,c]=RES[me.res];ctx.flash(me.res==='win'?'승리':me.res==='lose'?'패배':me.res==='push'?'무승부':t,c==='w'?'good':c==='l'?'bad':'',me.net?`칩 ${fmt(me.net)}`:'건 칩은 그대로');
          await line(null,{bj:`블랙잭! 칩 ${me.net}개를 받습니다.`,win:`이기셨습니다. 칩 ${me.net}개를 받습니다.`,push:'무승부입니다. 건 칩은 돌려받습니다.',lose:`지셨습니다. 칩 ${-me.net}개를 잃습니다.`,bust:`21을 넘어 칩 ${-me.net}개를 잃습니다.`}[me.res])}
        const big=others.filter(p=>p.res==='bj'||p.net>=8)[0];if(big)await line(big.id,big.type==='coward'?'어, 어쩌다 이겼어요…':big.type==='greedy'?'역시 크게 걸어야지.':'좋아요.');
      }
      if(fast||ctx.auto)await W(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${bjCanPlay(S)?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const order=bjOrder(S),score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,score,unit:'칩',mine:[['남은 칩',me.chips],['이긴 판',me.wins+'번'],['블랙잭',me.bjs+'번'],['최대 걸기',me.top]]});
  }
});
})();
