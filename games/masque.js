(()=>{
// CORE START — 가면 무도회 규칙(화면과 상관없음, sim/masque.test.js가 이 구간을 읽는다)
// 숨은 역할: 도둑 1·탐정 1·나머지 손님. 매 라운드 모두 한 명을 몰래 찾아간다. 대화 없이 행동만으로 추리
const MQ_ROUNDS=6,MQ_START=5,MQ_FALSE=3,MQ_DET=1,MQ_VOTE=[3,6];
function mqNew(R,players){
  const n=players.length,ix=shuffle([...Array(n).keys()],R);
  const P=players.map((p,i)=>({id:p.id,type:p.type||'calc',me:!!p.me,role:i===ix[0]?'thief':i===ix[1]?'det':'guest',
    chips:MQ_START,pouch:0,out:false,clear:false,pairs:0,robbed:0,got:0}));
  const sus={},know={},book={};
  for(const a of P){sus[a.id]={};know[a.id]={};book[a.id]={};for(const b of P){sus[a.id][b.id]=0;book[a.id][b.id]=0}}
  return{R,n,round:0,P,sus,know,book,last:{},partner:{},cnt:{},hit:{},prev:{}};
}
const mqAct=S=>S.P.filter(p=>!p.out);
const mqById=(S,id)=>S.P.find(p=>p.id===id);
const mqVoteNow=S=>MQ_VOTE.includes(S.round); // 이 라운드가 끝난 뒤 고발 투표
const mqOver=S=>S.round>=MQ_ROUNDS||!S.P.some(p=>p.role==='thief'&&!p.out); // 도둑이 잡히면 바로 끝
const mqOthers=(S,p)=>mqAct(S).filter(q=>q!==p);
// p가 보기에 도둑일 수 없는 사람: 억울한 고발로 공개 확인됐거나 탐정이 확인
const mqSafe=(S,p,q)=>q.clear||S.know[p.id][q.id]==='ok';
const mqThiefKnown=(S,p)=>{const k=Object.keys(S.know[p.id]).find(id=>S.know[p.id][id]==='thief');return k&&!mqById(S,k).out?k:null};
const mqTop=(arr,f)=>arr.reduce((a,b)=>f(b)>f(a)?b:a,arr[0]);
// 도둑 봇이 이번에 훔칠지(안 훔치면 손님처럼 맞방문을 노려 섞인다)
const MQ_STEAL={greedy:.9,bluff:.75,fox:.7,calc:.6,loyal:.5,safe:.45,coward:.4};
const mqBotSteal=(S,p)=>S.R()<(MQ_STEAL[p.type]||.6)*(MQ_VOTE.includes(S.round+1)&&p.type==='calc'?.6:1)*(S.n<=6?.7:1); // 적은 인원에선 더 조심
const MQ_PA={loyal:5,safe:4,calc:4,greedy:3,coward:3,bluff:2,fox:2};
// 봇이 찾아갈 사람(steal: 도둑이 이번에 훔치는지)
function mqBotVisit(S,p,steal){
  const R=S.R,T=mqOthers(S,p),t=p.type;
  if(p.role==='thief'&&steal){ // 누구를 털까: 욕심=부자, 계산·여우=손님이 몰리는 사람 틈에 숨기, 털었던 사람은 피한다
    const w=T.map(q=>{let x=1+(t==='greedy'?q.chips*.3:0)+((t==='calc'||t==='fox')?(S.cnt[q.id]||0)*1.2:0);
      if(S.hit[q.id])x*=t==='bluff'?1:.35;if(t==='coward'&&S.sus[q.id][p.id]>0)x*=.2;return x});
    return T[pickW(w,R)].id;
  }
  if(p.role==='det'&&!mqThiefKnown(S,p)&&(t!=='coward'||R()<.6)){ // 아직 모르면 의심스러운 사람을 확인하러 간다
    const unk=T.filter(q=>!mqSafe(S,p,q));
    if(unk.length)return mqTop(shuffle(unk,R),q=>S.sus[p.id][q.id]+R()*.5).id;
  }
  // 손님(과 숨는 도둑): 맞방문을 노린다. 지난 짝, 지난번 나를 찾아온 사람, 자주 찾아온 사람
  const pa=S.partner[p.id],came=S.last[p.id]||[];
  if(t==='bluff'&&R()<.5)return T[Math.floor(R()*T.length)].id;
  if(t==='fox'&&pa&&R()<.35){const o=T.filter(q=>q.id!==pa);if(o.length)return o[Math.floor(R()*o.length)].id} // 짝을 버리고 딴 데로
  // 찾아온 사람에게 답방하는 무게는 짝 무게보다 한참 낮게(예전 2~2.5면 한 사람만 줄곧 찾아가도 금방 짝이 돼 그게 필승법이었다 → 2026-12-06)
  const sc=q=>(q.id===pa?MQ_PA[t]||3:0)+(q.id===S.prev[p.id]?(t==='bluff'||t==='fox'?.5:1.5):0)+(came.includes(q.id)?(t==='greedy'||t==='coward'?1.8:1.4):0)
    +S.book[p.id][q.id]*(t==='calc'?.6:.3)+(mqSafe(S,p,q)?(t==='safe'?1.5:.5):0)-S.sus[p.id][q.id]*(t==='calc'?2:1)+R()*(t==='calc'?.6:1.2);
  return mqTop(shuffle(T,R),sc).id;
}
// 한 라운드 결과. steal: 도둑이 이번에 훔치는지(훔치면 그 방문은 맞방문이 되지 않는다)
function mqPlay(S,visits,steal){
  const act=mqAct(S),th=act.find(p=>p.role==='thief'&&steal),vis={},res={pairs:[],rob:null,cnt:{},det:null};
  for(const p of act){let t=visits[p.id];if(!act.some(q=>q.id===t&&q!==p))t=mqOthers(S,p)[0].id;visits[p.id]=t;vis[p.id]=[]}
  for(const p of act){vis[visits[p.id]].push(p.id);S.prev[p.id]=visits[p.id]}
  for(const p of act){res.cnt[p.id]=vis[p.id].length;for(const v of vis[p.id])S.book[p.id][v]++;S.last[p.id]=vis[p.id]}
  S.cnt=res.cnt;
  for(const a of act)for(const b of act)if(a.id<b.id&&a!==th&&b!==th&&visits[a.id]===b.id&&visits[b.id]===a.id){
    a.chips++;b.chips++;a.pairs++;b.pairs++;S.partner[a.id]=b.id;S.partner[b.id]=a.id;res.pairs.push([a.id,b.id])}
  const paired=id=>res.pairs.some(x=>x.includes(id));
  for(const p of act)if(S.partner[p.id]&&!paired(p.id))delete S.partner[p.id];
  if(th){const v=mqById(S,visits[th.id]);S.hit[v.id]=(S.hit[v.id]||0)+1;
    if(v.chips>0){v.chips--;th.pouch++;v.robbed++;res.rob=v.id;
      // 털린 사람만 안다: 이번에 나를 찾아온 사람 중 맞방문하지 않은 누군가가 도둑
      const cand=vis[v.id].filter(id=>!paired(id)&&!mqSafe(S,v,mqById(S,id)));for(const id of cand)S.sus[v.id][id]+=1/cand.length;
      if(cand.length===1)S.know[v.id][cand[0]]='thief'; // 용의자가 하나뿐이면 털린 사람은 확실히 안다(12-08 벌주기)
      // 모두가 안다: 이번에 맞방문한 사람은 이번 도둑질을 하지 않았다
      for(const o of act){if(o===v)continue;const c2=act.filter(q=>q!==o&&!paired(q.id)&&!mqSafe(S,o,q));for(const q of c2)S.sus[o.id][q.id]+=.15/c2.length}}}
  const d=act.find(p=>p.role==='det');
  if(d){const q=mqById(S,visits[d.id]);S.know[d.id][q.id]=q.role==='thief'?'thief':'ok';res.det={id:q.id,thief:q.role==='thief'}}
  (S.log=S.log||[]).push({k:S.round+1,v:{...visits},steal:th?th.id:null,rob:res.rob});
  S.round++;return res;
}
// 투표 전 한마디(공개): 손님은 가장 의심하는 사람, 탐정은 아는 도둑, 도둑은 남을 민다. 없으면 null
function mqClaims(S){
  const R=S.R,out={},act=mqAct(S);
  for(const p of act){if(p.me)continue;const T=mqOthers(S,p).filter(q=>!mqSafe(S,p,q));if(!T.length){out[p.id]=null;continue}
    if(p.role==='thief'){out[p.id]=(p.type==='coward'&&R()<.5)?null:mqTop(shuffle(T,R),q=>(q.robbed?0:.5)+S.cnt[q.id]*.2+R()).id;continue}
    const k=p.role==='det'&&mqThiefKnown(S,p);
    if(k){out[p.id]=R()<(S.n<=6?.25:.6)?k:null;continue} // 탐정은 들킬까 봐 말을 아낀다(적은 인원일수록)
    if(p.type==='bluff'&&R()<.4){out[p.id]=T[Math.floor(R()*T.length)].id;continue}
    const best=mqTop(shuffle(T,R),q=>S.sus[p.id][q.id]);out[p.id]=S.sus[p.id][best.id]>0?best.id:null}
  return out;
}
// 봇 투표: 자기 의심 + 남의 한마디(겁쟁이·의리는 잘 따라간다). 확인된 사람은 안 찍는다
const MQ_FOLLOW={greedy:.2,safe:.3,calc:.25,bluff:.1,loyal:.4,fox:.1,coward:.6};
function mqVote(S,p,claims){
  const R=S.R,T=mqOthers(S,p),k=mqThiefKnown(S,p);
  if(k&&p.role!=='thief')return k; // 확실히 아는 도둑은 성격과 상관없이 찍는다(12-08: 여우가 잘나가는 사람을 찍어 83%였다)
  const sus=T.filter(q=>!mqSafe(S,p,q)),pool=sus.length?sus:T,said=id=>Object.entries(claims).filter(([a,b])=>b===id&&a!==p.id).length;
  if(p.role==='thief')return mqTop(shuffle(pool,R),q=>said(q.id)+R()).id;
  if(p.type==='fox'&&R()<.3)return mqTop(shuffle(pool,R),q=>q.chips).id; // 수상한 사람보다 잘나가는 사람
  return mqTop(shuffle(pool,R),q=>(p.type==='loyal'&&S.partner[p.id]===q.id?-9:0)+S.sus[p.id][q.id]*2+said(q.id)*(MQ_FOLLOW[p.type]||.6)+R()*1.2).id;
}
function mqAccuse(S,votes){
  const act=mqAct(S),cnt={};for(const p of act){const t=votes[p.id];if(t&&t!==p.id&&act.some(q=>q.id===t))cnt[t]=(cnt[t]||0)+1}
  const max=Math.max(0,...Object.values(cnt)),tops=Object.keys(cnt).filter(id=>cnt[id]===max),res={cnt,who:null,thief:false,share:0,to:[]};
  if(tops.length!==1||max<=act.length/2)return res; // 절반 넘게 같은 사람을 찍어야 고발된다
  const q=mqById(S,tops[0]);res.who=q.id;
  if(q.role==='thief'){ // 나머지 모두가 도둑의 칩(가진 칩 + 훔친 칩)을 똑같이 나눈다(나머지는 버림)
    const to=act.filter(p=>p!==q),all=q.chips+q.pouch,each=to.length?Math.floor(all/to.length):0;
    for(const p of to){p.chips+=each;p.got+=each}q.chips=0;q.pouch=0;q.out=true;res.thief=true;res.share=each;res.to=to.map(p=>p.id);
    const d=act.find(p=>p.role==='det');if(d){d.chips+=MQ_DET;res.det=d.id} // 탐정 보너스
    for(const p of S.P)S.know[p.id][q.id]='thief';
  }else{q.chips+=MQ_FALSE;q.clear=true}
  (S.log=S.log||[]).push({vote:1,k:S.round,v:{...votes},who:res.who,thief:res.thief});
  return res;
}
const mqScore=p=>p.chips+(p.role==='thief'&&!p.out?p.pouch*2:0); // 끝까지 안 잡힌 도둑은 훔친 칩을 2배로
const mqRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>mqScore(b)-mqScore(a)).map(p=>p.id);
function mqSim(R,players){
  const S=mqNew(R,players);
  while(!mqOver(S)){const th=mqAct(S).find(p=>p.role==='thief'),st=!!th&&mqBotSteal(S,th),v={};for(const p of mqAct(S))v[p.id]=mqBotVisit(S,p,st);mqPlay(S,v,st);
    if(mqVoteNow(S)){const c=mqClaims(S),vt={};for(const p of mqAct(S))vt[p.id]=mqVote(S,p,c);mqAccuse(S,vt)}}
  return S;
}
// 판 기록(12-08): 가면, 라운드마다 누가 누구를 몰래 찾아갔는지(도둑이 훔친 방문 표시), 고발 때 누가 누구를 찍었는지. nm(id)=부를 이름
const mqWrap=(head,items)=>{const L=[];let cur=head;for(const it of items){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur);return L};
function mqReview(S,nm){
  const th=S.P.find(p=>p.role==='thief'),d=S.P.find(p=>p.role==='det'),L=[`도둑 ${nm(th.id)} · 탐정 ${nm(d.id)} · 나머지 손님`];
  for(const x of S.log||[])L.push(...(x.vote?mqWrap(`${x.k}R 고발`,[...Object.entries(x.v).filter(([,t])=>t).map(([a,t])=>`${nm(a)}→${nm(t)}`),`⇒ ${x.who?nm(x.who)+(x.thief?' 도둑':' 손님'):'표 갈림'}`])
    :mqWrap(`${x.k}R`,Object.entries(x.v).map(([a,t])=>`${nm(a)}→${nm(t)}${a===x.steal&&x.rob?'(훔침)':''}`))));
  return L.length>40?[...L.slice(0,39),`(뒤 ${L.length-39}줄 생략)`]:L;
}
const EXPORT={mqReview,mqOver,mqBotSteal,MQ_ROUNDS,MQ_START,MQ_FALSE,MQ_DET,MQ_VOTE,mqNew,mqAct,mqOthers,mqBotVisit,mqPlay,mqClaims,mqVote,mqAccuse,mqVoteNow,mqScore,mqRank,mqSim,mqSafe};
// CORE END

const MQ_ROLE={thief:'도둑',det:'탐정',guest:'손님'};
const MQ_TIP={thief:'찾아간 사람의 칩 1개를 훔칩니다. 훔치지 않고 손님인 척해도 됩니다.',det:'찾아간 사람의 정체를 봅니다. 도둑을 찾아내십시오.',guest:'서로 찾아가면 둘 다 칩 1개. 도둑을 찾아 고발하십시오.'};
const MQ_SAY={greedy:n=>`${n}, 딱 봐도 수상해.`,safe:n=>`${n} 쪽이 좀 걸려요.`,calc:n=>`확률상 ${n}입니다.`,bluff:n=>`범인은 ${n}! 감이 와.`,loyal:n=>`${n}, 솔직히 말해 봐요.`,fox:n=>`글쎄, ${n} 아닐까?`,coward:n=>`저, ${jo(n,'이','가')} 무서워요…`};
const MQ_IDK={greedy:'아직 모르겠군.',safe:'섣불리 말 안 할래요.',calc:'정보가 부족합니다.',bluff:'난 다 알지만 비밀이야.',loyal:'아무도 의심하고 싶지 않아요.',fox:'다들 수상한데?',coward:'저, 저는 모르겠어요…'};
const MQ_MASK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8c3-2 6-2 9 0 3-2 6-2 9 0-.5 5-3 8-6 8-1.6 0-2.4-1.5-3-3-.6 1.5-1.4 3-3 3-3 0-5.5-3-6-8z" fill="none" stroke="#e0c180" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="10.5" r="1.4" fill="#e0c180"/><circle cx="16" cy="10.5" r="1.4" fill="#e0c180"/></svg>';

LS.register({
  id:'masque',title:'가면 무도회',cat:'main',players:8,range:[5,8],
  sim(R,players){const S=mqSim(R,players),score={};for(const p of S.P)score[p.id]=mqScore(p);return{order:mqRank(S),score}},
  desc:'숨은 도둑과 탐정. 방문과 고발로 정체를 밝혀요.',
  goal:"칩을 가장 많이(도둑은 끝까지 숨기)",core:["몰래 도둑 1명·탐정 1명, 나머지는 손님이에요.","매 라운드 한 사람을 찾아가요. 서로 찾아가면 둘 다 +1, 도둑이 오면 −1.","3라운드마다 고발 투표. 도둑을 잡으면 도둑 칩을 나눠요."],
  rules:`<ol><li>몰래 <b>도둑 1</b>, <b>탐정 1</b>, 나머지는 <b>손님</b>이에요. 모두 칩 ${MQ_START}개로 시작해요.</li>
<li>매 라운드 모두 한 사람을 <b>몰래 찾아가요</b>. 서로 찾아가면 둘 다 칩 1개를 받아요.</li>
<li>도둑이 찾아간 사람은 <b>칩 1개를 도둑맞아요</b>. 도둑은 안 훔치고 손님인 척해도 돼요. 털린 사람은 그 라운드에 누가 찾아왔는지 알아요.</li>
<li>탐정은 찾아간 사람이 도둑인지 봐요.</li>
<li>3라운드마다 <b>고발 투표</b>. 절반 넘게 같은 사람을 찍으면 고발돼요. 도둑이면 도둑의 칩을 모두 나누고(탐정은 ${MQ_DET}개 더) 게임이 끝나요. 아니면 억울한 사람이 칩 ${MQ_FALSE}개를 받아요.</li>
<li>${MQ_ROUNDS}라운드 뒤 칩이 가장 많은 사람이 1위. 끝까지 안 잡힌 도둑은 훔친 칩을 <b>2배</b>로 세요.</li></ol>`,
  intro:{kick:'GAME 11',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 11</div><div class="tt serif">가면 무도회</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열한 번째 게임을 소개하겠습니다.'},
    {art:`<div class="masque-demo">${[['도둑',1,'thief'],['탐정',1,'det'],['손님','나머지','guest']].map(([t,n,c],i)=>`<div class="masque-dm masque-${c}" style="animation-delay:${i*120}ms">${MQ_MASK}<b>${t}</b><i>${n}${typeof n==='number'?'명':''}</i></div>`).join('')}</div>`,
     line:'가면 속 정체는 도둑 한 명, 탐정 한 명, 나머지는 손님입니다.',memo:'자기 정체는 자기만 압니다. 모두 칩 다섯 개로 시작합니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='salt'))}<div><b>⇄</b><span>맞방문 +1씩</span></div>${mono(BOTS.find(b=>b.id==='loyal'))}</div>`,
     line:'매 라운드 한 사람을 몰래 찾아갑니다. 서로 찾아가면 둘 다 칩 한 개를 받습니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='fox'))}<div><b>→</b><span>1칩 훔침</span></div>${mono(BOTS.find(b=>b.id==='rabbit'))}</div>`,
     line:'도둑이 찾아간 사람은 칩 한 개를 도둑맞습니다. 도둑은 훔치지 않고 손님인 척할 수도 있습니다.',memo:'털린 사람은 그 라운드에 누가 찾아왔는지 압니다.'},
    {art:`<div class="masque-demo"><div class="masque-dm masque-det">${MQ_MASK}<b>탐정</b><i>찾아간 사람의 정체를 봄</i></div></div>`,
     line:'탐정은 찾아간 사람이 도둑인지 아닌지 봅니다.',memo:'라운드 중엔 말이 없습니다. 누가 누구를 찾아갔는지와 칩의 흐름으로 추리하십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>3라운드</span>›<span>고발 투표</span></div><div class="tlb">절반 넘게 찍으면 고발</div><div class="tl"><span>도둑</span>→<span>칩을 모두 나눔 · 끝</span></div><div class="tl"><span>억울한 손님</span>→<span>+${MQ_FALSE}칩</span></div></div>`,
     line:'세 라운드마다 고발 투표를 합니다. 도둑이 잡히면 도둑의 칩을 모두 나누고 게임이 끝납니다.',memo:'끝까지 안 잡힌 도둑은 훔친 칩을 두 배로 셉니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.masque-role{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;margin:2px 0 8px;font-size:12px;line-height:1.35;color:var(--mu)}
.masque-role svg{width:26px;height:26px;flex:none}
.masque-role b{display:block;font-size:14px;color:var(--gold2)}
.masque-role.masque-thief{border-color:rgba(224,87,77,.5)}.masque-role.masque-thief b{color:var(--red)}
.masque-role.masque-det b{color:#9fc7ff}
.masque-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.masque-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:7px 2px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-height:86px;width:100%;color:inherit;font:inherit}
button.masque-p{border-color:var(--line);background:linear-gradient(180deg,#18181e,#0f0f13)}
button.masque-p[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35),0 0 18px rgba(201,164,92,.3)}
.masque-p .mono{margin:0 auto 2px}
.masque-p .masque-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.masque-p .masque-c{font-size:11px;color:var(--mu)}.masque-p .masque-c b{color:var(--tx)}
.masque-p .masque-tg{display:flex;gap:2px;justify-content:center;flex-wrap:wrap;min-height:15px;margin-top:2px}
.masque-tg i{font-style:normal;font-size:11px;font-weight:800;border-radius:4px;padding:0 3px;line-height:14px;background:#2a2a30;color:var(--mu)}
.masque-tg i.masque-bad{background:var(--red);color:#fff}.masque-tg i.masque-ok{background:var(--grn);color:#1a140a}.masque-tg i.masque-gd{background:var(--gold2);color:#1a140a}
.masque-p .masque-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:16px;background:var(--grn);color:#1a140a}
.masque-p .masque-bd.masque-bad{background:var(--red);color:#fff}
.masque-p .masque-bd.masque-v{background:var(--gold2)}
.masque-p.masque-me{border-color:rgba(236,210,154,.45)}
.masque-p.masque-out{opacity:.45}
.masque-demo{display:flex;gap:12px;justify-content:center}
.masque-dm{display:grid;justify-items:center;gap:3px;border:1px solid var(--line);border-radius:12px;padding:10px 10px 8px;min-width:78px;animation:fin .4s backwards;background:linear-gradient(180deg,#18181e,#0f0f13)}
.masque-dm svg{width:34px;height:34px}
.masque-dm b{font-size:16px;color:var(--gold2)}.masque-dm i{font-style:normal;font-size:11.5px;color:var(--mu)}
.masque-dm.masque-thief b{color:var(--red)}.masque-dm.masque-det b{color:#9fc7ff}
.masque-flow{display:flex;align-items:center;gap:16px}
.masque-flow .mono{width:46px;height:46px;font-size:18px}
.masque-flow div{text-align:center}.masque-flow b{display:block;font-size:26px;color:var(--gold2)}.masque-flow span{font-size:12px;color:var(--mu)}
@media (max-height:740px){.masque-p{min-height:0;padding:5px 2px 3px}.masque-role{padding:4px 10px;margin-bottom:6px}}`,
  async play(ctx){
    const S=mqNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=id=>info(id).name,dn=id=>{const n=nm(id);return n==='나'?'당신':n}; // dn: 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="masque-role masque-${me.role}">${MQ_MASK}<div><b></b><span></span></div></div><div class="masque-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const roleBox=ctx.body.querySelector('.masque-role'),ps=ctx.body.querySelector('.masque-ps');
    const hot={}; // 내가 털린 라운드에 나를 찾아온 횟수(내 의심 메모)
    const role=()=>{roleBox.querySelector('b').textContent=`당신은 ${MQ_ROLE[me.role]}`+(me.role==='thief'?` · 훔친 칩 ${me.pouch}`:'');
      roleBox.querySelector('span').textContent=MQ_TIP[me.role]};
    // marks: {id:[글, 색]} 위 오른쪽 표시, pick: 고를 수 있으면 선택한 id(없으면 '')
    const draw=(marks={},pick=null,reveal=false)=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id),k=S.know.me[p.id],tg=[];
      if(reveal||p.me&&p.role!=='guest')tg.push([MQ_ROLE[p.role],p.role==='thief'?'masque-bad':p.role==='det'?'masque-gd':'']);
      else if(p.out)tg.push(['잡힌 도둑','masque-bad']);
      else if(!p.me){if(k)tg.push([k==='thief'?'도둑!':'손님 확인',k==='thief'?'masque-bad':'masque-ok']);else if(p.clear)tg.push(['손님 확인','masque-ok']);
        if(S.book.me[p.id])tg.push(['왔음 '+S.book.me[p.id],'']);if(hot[p.id])tg.push(['의심 '+hot[p.id],'masque-bad'])}
      const m=marks[p.id],inner=`${m?`<span class="masque-bd ${m[1]||''}">${m[0]}</span>`:''}${mono(q,1)}<div class="masque-nm">${esc(nm(p.id))}</div><div class="masque-c">칩 <b>${p.chips}</b></div><div class="masque-tg">${tg.map(([t,c])=>`<i class="${c}">${t}</i>`).join('')}</div>`;
      const cls='masque-p'+(p.me?' masque-me':'')+(p.out?' masque-out':'');
      return pick!==null&&!p.me&&!p.out?`<button class="${cls}" data-id="${p.id}" aria-pressed="${pick===p.id}">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('')};
    // 카드 하나 고르기 → 단추(들) 중 하나 누르기. btns: [[글, 값, ghost]]
    const choose=(hint,btns)=>ctx.input(res=>{let sel='';
      const set=()=>{draw({},sel);ctx.bar.querySelectorAll('button').forEach(b=>b.disabled=!sel)};
      ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
      ctx.hint(hint);ctx.bar.innerHTML=btns.map(([t,,g])=>`<button class="btn${g?' ghost':''}">${t}</button>`).join('');
      [...ctx.bar.children].forEach((b,i)=>b.onclick=()=>{if(sel)res([sel,btns[i][1]])});set()});
    const next=async label=>{if(ctx.auto)await ctx.wait(100);else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${label}</button>`;ctx.bar.firstChild.onclick=()=>res()});ctx.bar.innerHTML=''};
    role();draw();
    ctx.card({kick:'당신의 가면',big:MQ_ROLE[me.role],sm:MQ_TIP[me.role]});
    await ctx.wait(1900);
    while(!mqOver(S)){
      const k=S.round+1,th=mqAct(S).find(p=>p.role==='thief');
      ctx.pill(`${k}/${MQ_ROUNDS} 라운드`);role();draw();ctx.picked(null);
      ctx.say(null,k===1?`1라운드. 찾아갈 사람을 몰래 고르십시오. 서로 찾아가면 둘 다 칩 1개를 받습니다.`:`${k}라운드. 찾아갈 사람을 몰래 고르십시오.`);
      let mine,st=th&&!th.me?mqBotSteal(S,th):false;
      if(ctx.auto){await ctx.wait(100);if(th&&th.me)st=mqBotSteal(S,th);mine=mqBotVisit(S,me,st)}
      else{const[id,v]=await choose(me.role==='thief'?'한 명을 고르세요. 찾아가서 훔칠지, 손님인 척 그냥 찾아갈지도 골라요.':'한 명을 고르세요. 그 사람을 찾아가요. 누가 누구를 골랐는지는 아무도 미리 못 봐요.',
        me.role==='thief'?[['그냥 방문',false,1],['훔치기',true]]:[['찾아가기',0]]);mine=id;if(me.role==='thief')st=v}
      ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      // 몰래 고르기: 나부터 ✓, 남은 사람은 한 명씩 → 모두 고르면 공개
      ctx.picked('me');for(const p of mqAct(S))if(!p.me){await ctx.think(p.id,600+ctx.R()*400);ctx.picked(p.id)}
      ctx.turn(null,'방문 공개');
      const v={};for(const p of mqAct(S))v[p.id]=p.me?mine:mqBotVisit(S,p,st);
      const came=[]; // 이번 라운드 나를 찾아온 사람(결과 전에 v로 계산)
      for(const p of mqAct(S))if(v[p.id]==='me')came.push(p.id);
      const r=mqPlay(S,v,st),marks={};
      for(const[a,b]of r.pairs){marks[a]=marks[b]=['+1']}
      if(r.rob){marks[r.rob]=['−1','masque-bad'];if(r.rob==='me')for(const id of came)if(!r.pairs.some(x=>x.includes(id)))hot[id]=(hot[id]||0)+1}
      draw(marks);role();
      // 결과는 한 줄로(이 라운드 대사 3줄까지: 안내·결과·내 메모)
      if(r.rob==='me')ctx.flash('도둑맞음','bad','칩 1개를 잃었습니다');
      await line(null,(r.pairs.length?`서로 찾아간 짝: ${r.pairs.map(([a,b])=>dn(a)+'·'+dn(b)).join(', ')}(칩 1개씩). `:'서로 찾아간 짝은 없습니다. ')+(r.rob?`${jo(dn(r.rob),'이','가')} 칩 1개를 도둑맞았습니다.`:'아무도 도둑맞지 않았습니다.'));
      if(me.role==='det'&&r.det)await line('me',`(탐정 수첩) ${nm(r.det.id)}: ${r.det.thief?'도둑입니다!':'손님입니다.'}`);
      else if(r.rob==='me')await line('me',came.length?`(내 메모) 나를 찾아온 사람: ${came.map(nm).join(', ')}`:'(내 메모) 아무도 안 왔는데…?');
      if(mqVoteNow(S)&&!mqOver(S)){
        await next('고발 투표로');
        ctx.pill(`${S.round}/${MQ_ROUNDS} 고발`);
        ctx.say(null,'고발 투표입니다. 절반 넘게 같은 사람을 찍어야 고발됩니다.');
        const c=mqClaims(S),said={};for(const id in c)if(c[id])said[c[id]]=(said[c[id]]||0)+1;
        const talkers=shuffle(Object.keys(c),S.R).slice(0,2);
        await ctx.wait(900);
        for(const id of talkers){const p=S.P.find(x=>x.id===id);await line(id,c[id]?MQ_SAY[p.type](nm(c[id])):MQ_IDK[p.type])}
        const sm={};for(const id in said)sm[id]=['지목 '+said[id],'masque-v'];draw(sm);
        let myV;
        if(ctx.auto){await ctx.wait(100);myV=mqVote(S,me,c)}
        else{ps.onclick=null;const[id]=await ctx.input(res=>{let sel='';
          const set=()=>{draw(sm,sel);ctx.bar.firstChild.disabled=!sel};
          ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
          ctx.hint('도둑을 찍으세요. 지목 숫자는 다른 사람들이 의심한 수예요.');ctx.bar.innerHTML='<button class="btn">고발하기</button>';
          ctx.bar.firstChild.onclick=()=>{if(sel)res([sel])};set()});myV=id}
        ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
        ctx.picked(null);ctx.picked('me');for(const p of mqAct(S))if(!p.me){await ctx.think(p.id,600+ctx.R()*400);ctx.picked(p.id)}
        const vt={};for(const p of mqAct(S))vt[p.id]=p.me?myV:mqVote(S,p,c);
        const a=mqAccuse(S,vt),vm={};for(const id in a.cnt)vm[id]=[a.cnt[id]+'표','masque-v'];
        draw(vm);role();ctx.turn(null,'투표 공개');ctx.picked(null);
        if(a.who)ctx.flash(a.thief?'도둑 검거':'헛짚음',a.thief===(me.role!=='thief')?'good':'bad',`${dn(a.who)} · ${a.thief?'도둑':'손님'}`);
        if(a.who&&a.thief)ctx.out(a.who);
        if(!a.who)await line(null,'표가 갈렸습니다. 아무도 고발되지 않았습니다.');
        else if(a.thief){await line(null,`${jo(dn(a.who),'은','는')} 도둑이었습니다! 도둑의 칩을 ${a.share}개씩 나눕니다.`);if(a.who!=='me')await line(a.who,'…가면이 벗겨졌네.')}
        else await line(null,`${jo(dn(a.who),'은','는')} 손님이었습니다. 억울한 ${dn(a.who)}에게 칩 ${MQ_FALSE}개를 드립니다.`);
      }
      if(!mqOver(S))await next('다음 라운드');
    }
    const thief=S.P.find(p=>p.role==='thief');
    draw({},null,true);
    await line(null,thief.out?'도둑이 잡혀 무도회가 끝났습니다.':`끝까지 숨은 도둑은 ${jo(dn(thief.id),'이었','였')}습니다. 훔친 칩 ${thief.pouch}개를 2배로 셉니다.`);
    await next('결과 보기');
    const score={};for(const p of S.P)score[p.id]=mqScore(p);
    ctx.done({order:mqRank(S),score,unit:'칩',mine:[['칩',mqScore(me)],['내 가면',MQ_ROLE[me.role]],['맞방문',me.pairs+'번'],['도둑맞음',me.robbed+'번']],review:mqReview(S,id=>id==='me'?'나':nm(id))});
  }
});
})();
