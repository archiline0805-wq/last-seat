(()=>{
// CORE START — 짝 맞추기 규칙(전통 놀이 콘센트레이션 그대로, sim/memory.test.js가 이 구간을 읽는다)
// 봇 기억: see=뒤집힌 카드를 알아챌 확률, fade=차례가 지날 때마다 한 장을 잊을 확률. deny=새 카드 대신 아는 카드를 둘째로 뒤집어 정보 안 주기
const MM_BOT={greedy:{see:.85,fade:.1,deny:0},safe:{see:.85,fade:.08,deny:.8},calc:{see:.92,fade:.06,deny:.3},bluff:{see:.82,fade:.12,deny:0},
  loyal:{see:.88,fade:.08,deny:0},fox:{see:.88,fade:.08,deny:.9},coward:{see:.82,fade:.1,deny:.5},
  avg:{see:.85,fade:.1,deny:0},good:{see:.92,fade:.06,deny:0},sharp:{see:.95,fade:.04,deny:0},perfect:{see:1,fade:0,deny:0},none:{see:0,fade:1,deny:0}}; // 마지막 다섯은 시험용 사람 모형
const mmSize=n=>n<=2?{r:4,c:4}:{r:5,c:4};
function mmNew(R,players){
  if(players.length<2||players.length>4)throw new Error('짝 맞추기는 2~4명');
  const{r,c}=mmSize(players.length),k=r*c/2;
  return{R,r,c,turn:Math.floor(R()*players.length),moves:0,cards:shuffle(Array.from({length:k*2},(x,i)=>i>>1),R),gone:Array(k*2).fill(false),
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,pairs:0,miss:0,mem:new Map()}))};
}
const mmCur=S=>S.P[S.turn];
const mmLeft=S=>S.gone.filter(g=>!g).length;
// 뒤집힌 카드를 모두가 본다(봇은 성격별 확률로 기억)
function mmSee(S,i){for(const p of S.P){const m=MM_BOT[p.type]||MM_BOT.calc;if(S.R()<m.see)p.mem.set(i,S.cards[i])}}
// 두 장 결과: 같으면 가져가고 한 번 더, 다르면 다음 사람
function mmPair(S,i,j){
  const p=mmCur(S);
  if(i===j||S.gone[i]||S.gone[j]||!(i>=0&&i<S.cards.length&&j>=0&&j<S.cards.length))throw new Error('잘못된 카드');
  S.moves++;
  const ok=S.cards[i]===S.cards[j];
  if(ok){S.gone[i]=S.gone[j]=true;p.pairs++;for(const q of S.P){q.mem.delete(i);q.mem.delete(j)}}
  else{p.miss++;S.turn=(S.turn+1)%S.P.length}
  for(const q of S.P){const f=(MM_BOT[q.type]||MM_BOT.calc).fade;for(const k of[...q.mem.keys()])if(S.R()<f)q.mem.delete(k)}
  return{ok,end:mmLeft(S)===0};
}
// 봇이 고를 첫 장/둘째 장
function mmKnownPair(S,p){const by={};for(const[i,s]of p.mem){if(S.gone[i])continue;if(by[s]!=null&&by[s]!==i)return[by[s],i];by[s]=i}return null}
function mmPick1(S,p){
  const kp=mmKnownPair(S,p);if(kp)return kp[0];
  const un=S.cards.map((x,i)=>i).filter(i=>!S.gone[i]&&!p.mem.has(i));
  const pool=un.length?un:S.cards.map((x,i)=>i).filter(i=>!S.gone[i]);
  return pool[Math.floor(S.R()*pool.length)];
}
function mmPick2(S,p,a){
  const kp=mmKnownPair(S,p);if(kp&&kp.includes(a))return kp[0]===a?kp[1]:kp[0];
  const s=S.cards[a];for(const[i,x]of p.mem)if(i!==a&&!S.gone[i]&&x===s)return i;
  const all=S.cards.map((x,i)=>i).filter(i=>i!==a&&!S.gone[i]),un=all.filter(i=>!p.mem.has(i)),kn=all.filter(i=>p.mem.has(i));
  const m=MM_BOT[p.type]||MM_BOT.calc,pool=kn.length&&(S.R()<m.deny||!un.length)?kn:un.length?un:all;
  return pool[Math.floor(S.R()*pool.length)];
}
// 봇 한 차례(짝을 맞히면 이어서): sim과 시험용
function mmBotTurn(S){const p=mmCur(S);let r;do{const a=mmPick1(S,p);mmSee(S,a);const b=mmPick2(S,p,a);mmSee(S,b);r=mmPair(S,a,b)}while(r.ok&&!r.end&&mmCur(S)===p);return r}
function mmRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.pairs-a.pairs||a.miss-b.miss).map(p=>p.id)}
function mmSim(R,players){const S=mmNew(R,players);let r;do r=mmBotTurn(S);while(!r.end);const score={};for(const p of S.P)score[p.id]=p.pairs;return{order:mmRank(S),score}}
const EXPORT={MM_BOT,mmSize,mmNew,mmCur,mmLeft,mmSee,mmPair,mmPick1,mmPick2,mmBotTurn,mmRank,mmSim};
// CORE END

const SYM=[['★','#e3b84a'],['●','#e0566f'],['▲','#64c98f'],['■','#7fbcd0'],['◆','#a291f2'],['♥','#ee8c5a'],['✚','#d23a48'],['♠','#cfc8b8'],['☾','#ecd29a'],['♣','#5bbf8a']];
const FACE=k=>`<b style="color:${SYM[k][1]}">${SYM[k][0]}</b>`;
const HIT={greedy:'하나 더 가져간다!',safe:'확실한 것만요.',calc:'기억대로입니다.',bluff:'다 외우고 있었지.',loyal:'찾았어요!',fox:'방금 네가 보여 줬잖아.',coward:'어, 맞았다…!'};
const MISS={greedy:'쳇, 다음엔 다 가져간다.',safe:'괜찮아요, 봐 둔 게 있어요.',calc:'위치는 기억해 두겠습니다.',bluff:'일부러 틀린 거야.',loyal:'다음엔 꼭 찾을게요.',fox:'후후, 너도 봤겠지?',coward:'어, 어디였더라…'};

LS.register({
  id:'memory',title:'짝 맞추기',cat:'cliff',players:2,range:[2,4],sim:mmSim,
  desc:'뒤집힌 카드를 기억해 짝을 찾는 전통 놀이. 봇마다 기억력이 달라요.',
  rules:`<ol><li>뒤집힌 카드 16장(3~4명이면 20장)에 같은 그림이 두 장씩 있어요.</li>
<li>내 차례에 카드 <b>두 장</b>을 뒤집어요. 같은 그림이면 가져가고 <b>한 번 더</b> 해요.</li>
<li>다르면 다시 덮고 다음 사람 차례예요. 뒤집힌 카드는 모두가 봐요.</li>
<li>봇마다 기억력이 달라요. 금방 잊는 봇도, 오래 기억하는 봇도 있어요.</li>
<li>카드가 다 없어지면 짝을 가장 많이 모은 사람이 1위. 같으면 헛뒤집기가 적은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 06',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 06</div><div class="tt serif">짝 맞추기</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 여섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="memory-g memory-demo">${Array.from({length:16},(x,i)=>`<span class="memory-cd" style="animation-delay:${i*40}ms"></span>`).join('')}</div>`,
     line:'뒤집힌 카드 열여섯 장. 같은 그림이 두 장씩 숨어 있습니다.',memo:'세 명 이상이면 스무 장입니다.'},
    {art:`<div class="memory-row"><span class="memory-cd memory-up">${FACE(0)}</span><span class="memory-cd memory-up">${FACE(0)}</span><span class="memory-ok">짝!</span></div>`,
     line:'자기 차례에 카드 두 장을 뒤집습니다. 같은 그림이면 가져가고, 한 번 더 뒤집습니다.'},
    {art:`<div class="memory-row"><span class="memory-cd memory-up">${FACE(1)}</span><span class="memory-cd memory-up">${FACE(3)}</span><span class="memory-no">다시 덮기</span></div>`,
     line:'그림이 다르면 다시 덮고, 다음 사람 차례입니다.',memo:'남이 뒤집은 카드도 잘 봐 두십시오.'},
    {art:`<div class="tlw"><div class="castrow">${['calc','gold','rabbit'].map(id=>mono(BOTS.find(b=>b.id===id))).join('')}</div><div class="tlb">기억력은 저마다 다릅니다</div></div>`,
     line:'참가자마다 기억력이 다릅니다. 금방 잊는 사람도, 끝까지 기억하는 사람도 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>짝 5</span>›<span>짝 3</span></div><div class="tlb">짝이 많은 사람이 1위</div></div>`,
     line:'카드가 모두 사라지면, 짝을 가장 많이 모은 사람이 1위입니다.',memo:'동점이면 헛뒤집기가 적은 쪽이 이깁니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">CLIFF</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.memory-ps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}
.memory-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 4px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:center;background:rgba(255,255,255,.02);position:relative}
.memory-p .mono{grid-row:span 2}
.memory-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.memory-p span{font-size:11px;color:var(--mu);white-space:nowrap}.memory-p span em{font-style:normal;color:var(--gold2);font-weight:800}
.memory-p.memory-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.memory-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.memory-cd{height:60px;border:1px solid var(--line);border-radius:10px;display:grid;place-items:center;font-size:26px;line-height:1;padding:0;
  background:repeating-linear-gradient(135deg,#17151c 0 6px,#1c1a23 6px 12px);transition:transform .25s,opacity .3s,border-color .2s}
.memory-cd b{font-weight:400}
.memory-cd.memory-up{background:radial-gradient(circle at 50% 40%,#2c2833,#18161d);border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25);animation:memory-flip .25s}
.memory-cd.memory-gone{background:transparent;border-style:dashed;border-color:rgba(255,255,255,.08);opacity:.5}
.memory-cd.memory-gone b{opacity:.35}
.memory-cd.memory-hit{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.45)}
.memory-cd.memory-bad{border-color:var(--red);animation:memory-no .45s}
@keyframes memory-no{25%{transform:translateY(-3px)}75%{transform:translateY(3px)}} /* 옆으로 흔들면 오른쪽 끝 칸이 화면 밖으로 나간다 */
.memory-cd:disabled{cursor:default}
.memory-demo{grid-template-columns:repeat(4,44px);gap:7px}.memory-demo .memory-cd{height:52px;animation:fin .4s backwards}
.memory-row{display:flex;align-items:center;gap:12px}.memory-row .memory-cd{width:64px;height:80px;font-size:34px}
.memory-ok,.memory-no{font-weight:900;font-size:15px;color:var(--grn)}.memory-no{color:var(--red)}
@keyframes memory-flip{from{transform:rotateY(90deg)}to{transform:none}}
@media (max-height:740px){.memory-cd{height:52px;font-size:23px}.memory-g.memory-five .memory-cd{height:47px}}
@media (min-height:741px){.memory-g.memory-five .memory-cd{height:58px}}`,
  async play(ctx){
    const S=mmNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),total=S.cards.length/2;
    ctx.body.innerHTML=`<div class="memory-ps"></div><div class="memory-g${S.r>4?' memory-five':''}"></div>`;
    ctx.body.appendChild(ctx.talk);
    const ps=ctx.body.querySelector('.memory-ps'),g=ctx.body.querySelector('.memory-g'),up=new Set();
    g.innerHTML=S.cards.map((x,i)=>`<button class="memory-cd" data-i="${i}" aria-label="카드 ${i+1}"></button>`).join('');
    const btn=i=>g.children[i];
    const drawCard=i=>{const b=btn(i),gone=S.gone[i],u=up.has(i)||gone;
      b.className='memory-cd'+(gone?' memory-gone':u?' memory-up':'');b.innerHTML=u?FACE(S.cards[i]):'';b.disabled=gone||up.has(i);
      b.setAttribute('aria-label',u?`카드 ${i+1}: ${SYM[S.cards[i]][0]}`+(gone?' (가져감)':''):`카드 ${i+1}`)};
    const drawPs=()=>{ps.innerHTML=S.P.map((p,i)=>{const q=info(p.id);return`<div class="memory-p${i===S.turn&&mmLeft(S)?' memory-turn':''}">${mono(q,1)}<b>${esc(q.name)}</b><span>짝 <em>${p.pairs}</em></span></div>`}).join('')};
    const flip=i=>{up.add(i);drawCard(i);mmSee(S,i)};
    const think=(id,lo,hi)=>ctx.think(id,lo+Math.floor(ctx.R()*(hi-lo))); // 봇이 카드를 고르는 시간(차례 띠에 '생각 중…')
    const pickMe=(first)=>ctx.input(res=>{
      ctx.hint(first==null?'카드 두 장을 뒤집으십시오.':'한 장 더 뒤집으십시오.');
      g.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=+b.dataset.i;if(!(i>=0&&i<S.cards.length)||S.gone[i]||up.has(i))return;g.onclick=null;res(i)};
    });
    drawPs();
    ctx.card({kick:'CLIFF 06',big:'짝 맞추기',sm:`카드 ${S.cards.length}장 · 짝 ${total}개`});
    await ctx.wait(1900);
    let last=null,told=false;
    while(mmLeft(S)>0){
      const p=mmCur(S),q=info(p.id),mine=p.me&&!ctx.auto;
      ctx.pill(`짝 ${total-mmLeft(S)/2}/${total}`);drawPs();
      if(last!==p.id&&!p.me)ctx.say(null,`${q.name}의 차례입니다.`);
      if(last!==p.id&&p.me){ctx.say(null,mine&&!told?'당신 차례입니다. 카드 두 장을 눌러 뒤집으십시오.':'당신의 차례입니다.');if(mine)told=true}
      last=p.id;
      let a,b;
      if(mine){a=await pickMe(null);flip(a);b=await pickMe(a);flip(b);ctx.hint('')}
      else{await(p.me?ctx.wait(150):think(p.id,800,1600));a=mmPick1(S,p);flip(a);await(p.me?ctx.wait(150):think(p.id,600,1100));b=mmPick2(S,p,a);flip(b)}
      const r=mmPair(S,a,b);
      if(r.ok){
        btn(a).classList.add('memory-hit');btn(b).classList.add('memory-hit');
        if(p.me&&mmLeft(S))ctx.flash('짝!','good','한 번 더');
        if(p.me)ctx.say(null,mmLeft(S)?'짝입니다! 한 번 더 하십시오.':'짝입니다!');else if(ctx.R()<.45)ctx.say(p.id,HIT[p.type]||'찾았다.');else ctx.say(null,`${jo(q.name,'이','가')} 짝을 찾았습니다.`);
        await ctx.wait(1000);up.delete(a);up.delete(b);drawCard(a);drawCard(b);
      }else{
        btn(a).classList.add('memory-bad');btn(b).classList.add('memory-bad');
        if(!p.me&&ctx.R()<.35)ctx.say(p.id,MISS[p.type]||'…');
        await ctx.wait(mine?1300:1600);up.delete(a);up.delete(b);drawCard(a);drawCard(b); // 남이 뒤집은 카드는 외울 시간을 조금 더
      }
      drawPs();
    }
    ctx.pill(`짝 ${total}/${total}`);
    const order=mmRank(S),score={};for(const p of S.P)score[p.id]=p.pairs;
    const pos=order.indexOf(me.id)+1;
    ctx.say(null,`카드가 모두 사라졌습니다. ${jo(info(order[0]).name,'이','가')} 1위입니다.`);
    ctx.turn(null,`${info(order[0]).name} 1위`);
    ctx.flash(S.P.length>2?`최종 ${pos}위`:pos===1?'최종 승리':'최종 패배',pos===1?'good':'bad',`찾은 짝 ${me.pairs}개`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,score,unit:'짝',mine:[['찾은 짝',me.pairs],['헛뒤집기',me.miss],['전체 짝',total]]});
  }
});
})();
