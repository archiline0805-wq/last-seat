(()=>{
// CORE START — 눈치 경매 규칙(화면과 상관없음, sim/auction.test.js가 이 구간을 읽는다)
const AU_ROUNDS=6,AU_START=15;
function auNew(R,players){
  const boxes=Array.from({length:AU_ROUNDS},()=>3+Math.floor(R()*10)); // 보물 3~12
  return{R,round:0,boxes,carry:0,P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:AU_START,tre:0,won:0,got2:0}))};
}
const auValue=S=>S.boxes[S.round]+S.carry;
const auLeft=S=>AU_ROUNDS-S.round;
// 봇 입찰: 상자 값의 일정 비율(성격) + 흔들림. 계산·여우는 가끔 '2등 자리'를 노려 어중간하게 낸다
const AU_F={greedy:.95,safe:.45,calc:.7,bluff:.8,loyal:.6,fox:.65,coward:.35};
function auBotBid(S,p){
  const V=auValue(S),R=S.R,f=AU_F[p.type]||.6;
  let b=V*f*(.6+.8*R());
  if((p.type==='calc'||p.type==='fox')&&R()<.35)b=V*.5*(.8+.4*R());
  if(p.type==='bluff'&&R()<.25)b=V*1.3;
  const cap=auLeft(S)===1?p.chips:Math.ceil(p.chips*.6); // 마지막 상자 전엔 다 걸지 않는다
  return Math.max(0,Math.min(p.chips,cap,Math.round(b)));
}
function auPlay(S,bids){
  const V=auValue(S);
  const arr=S.P.map(p=>({p,b:Math.max(0,Math.min(p.chips,Math.floor(+bids[p.id]||0)))})).sort((a,b)=>b.b-a.b);
  const top=arr[0].b,tops=arr.filter(x=>x.b===top);
  const res={V,bids:arr.map(x=>({id:x.p.id,b:x.b})),winner:null,pay:0,to:[],each:0,carry:false};
  if(top===0||tops.length>1){S.carry=V;res.carry=true}
  else{
    const w=arr[0],rest=arr.slice(1),sec=rest.length?rest[0].b:0,secs=sec>0?rest.filter(x=>x.b===sec):[];
    w.p.chips-=w.b;w.p.tre+=V;w.p.won++;S.carry=0;res.winner=w.p.id;res.pay=w.b;
    if(secs.length){const each=Math.floor(w.b/secs.length);for(const x of secs){x.p.chips+=each;x.p.got2+=each}res.to=secs.map(x=>x.p.id);res.each=each}
  }
  S.round++;return res;
}
const auScore=p=>p.tre+p.chips;
function auRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>auScore(b)-auScore(a)||b.tre-a.tre).map(p=>p.id)}
const EXPORT={AU_ROUNDS,AU_START,auNew,auValue,auBotBid,auPlay,auScore,auRank};
// CORE END

const LINES={greedy:'이번 상자는 내가 가져간다.',safe:'저는 조금만 걸게요.',calc:'2등 자리가 제일 남는 장사죠.',bluff:'전부 건다! …아마도.',loyal:'값만큼만 정직하게 낼게요.',fox:'누가 1등 하든 난 상관없어.',coward:'저, 저는 조금만요…'};
const BOX=v=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16v10H4zM3 6h18v3H3zM12 6v13M9 6c-2-3 1-4 3 0M15 6c2-3-1-4-3 0" fill="none" stroke="#e0c180" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

LS.register({
  id:'auction',title:'눈치 경매',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=auNew(R,players);while(S.round<AU_ROUNDS){const b={};for(const p of S.P)b[p.id]=auBotBid(S,p);auPlay(S,b)}
    const score={};for(const p of S.P)score[p.id]=auScore(p);return{order:auRank(S),score}},
  desc:'보물 상자를 몰래 입찰. 1등이 갖고, 1등이 낸 칩은 2등에게.',
  rules:`<ol><li>상자 6개가 차례로 나옵니다. 상자 숫자가 보물 점수예요.</li>
<li>모두 칩 15개로 시작해 <b>몰래</b> 입찰해요(0칩도 됨).</li>
<li>가장 많이 낸 사람이 상자를 가져가고, 낸 칩은 <b>2등에게</b> 넘어가요. 2등이 여럿이면 똑같이 나눠요.</li>
<li>1등이 동점이면 아무도 못 가져가고 보물은 <b>다음 상자에 더해져요</b>.</li>
<li>끝나면 <b>보물 + 남은 칩</b>이 가장 많은 사람이 1위예요.</li></ol>`,
  intro:{kick:'GAME 02',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 02</div><div class="tt serif">눈치 경매</div><div class="ts">MAIN MATCH · 참가자 8인</div><div class="ln2"></div></div>`,line:'두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="auction-strip big">${[7,4,11,5,9,3].map((v,i)=>`<div class="auction-bx" style="animation-delay:${i*80}ms">${BOX()}<b>+${v}</b></div>`).join('')}</div>`,
     line:'상자 여섯 개가 차례로 경매에 오릅니다. 모두 칩 15개로 시작합니다.',memo:'상자의 숫자만큼 보물 점수를 받습니다.'},
    {art:`<div class="auction-demo">${['gold','fox','salt'].map(id=>{const p=BOTS.find(b=>b.id===id);return`<div>${mono(p)}<span class="auction-env">?</span></div>`}).join('')}</div>`,
     line:'모두 몰래 입찰합니다. 가장 많이 낸 사람이 상자를 가져갑니다.',memo:'0칩을 내도 됩니다.'},
    {art:`<div class="auction-flow">${mono(BOTS.find(b=>b.id==='gold'))}<div><b>9칩</b><span>1등 → 2등</span></div>${mono(BOTS.find(b=>b.id==='fox'))}</div>`,
     line:'1등이 낸 칩은 은행이 아니라 2등에게 넘어갑니다.',memo:'2등이 여럿이면 똑같이 나눕니다. 1등을 노릴지, 2등을 노릴지.'},
    {art:`<div class="auction-carry"><div class="auction-bx dim"><b>+7</b><i>동점</i></div><div class="auction-arrow">→</div><div class="auction-bx on"><b>+11</b><i>7 + 4</i></div></div>`,
     line:'1등이 동점이면 아무도 못 가져가고, 보물은 다음 상자에 더해집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>보물</span>+<span>남은 칩</span></div><div class="tlb">= 내 점수</div></div>`,
     line:'끝나면 보물과 남은 칩을 더해, 가장 많은 사람이 1위입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.auction-strip{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin:4px 0 10px}
.auction-strip.big{grid-template-columns:repeat(3,64px);gap:10px}
.auction-bx{border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#18181e,#0f0f13);padding:6px 2px 5px;text-align:center;min-height:62px;animation:fin .4s backwards;position:relative}
.auction-bx svg{width:18px;height:18px;display:block;margin:0 auto 1px;opacity:.8}
.auction-bx b{display:block;font-size:17px;font-weight:900;color:var(--gold2);line-height:1.2}
.auction-bx i{display:block;font-style:normal;font-size:10.5px;color:var(--mu);min-height:14px}
.auction-bx.on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3),0 0 18px rgba(201,164,92,.3)}
.auction-bx.dim{opacity:.45}
.auction-bx .mono{margin:1px auto 0}
.auction-carry{display:flex;align-items:center;gap:12px}.auction-carry .auction-bx{width:78px}.auction-arrow{color:var(--gold);font-weight:900;font-size:20px}
.auction-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px}
.auction-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:6px 3px;text-align:center;background:rgba(255,255,255,.02);position:relative;transition:border-color .2s}
.auction-p .mono{margin:0 auto 2px}
.auction-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.auction-p .st{font-size:11px;color:var(--mu);line-height:1.35}
.auction-p .st b{color:var(--gold2)}
.auction-p .bd{position:absolute;top:-7px;right:3px;font-size:10.5px;font-weight:900;background:var(--mu);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.auction-p.win{border-color:var(--grn)}.auction-p.win .bd{background:var(--grn)}
.auction-p.two{border-color:var(--gold)}.auction-p.two .bd{background:var(--gold2)}
.auction-p.me{border-color:rgba(236,210,154,.35)}
.auction-bid{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:10px}
.auction-pm{width:52px;height:52px;border-radius:50%;border:1px solid var(--line);background:#15151a;color:var(--gold2);font-size:24px;font-weight:800}
.auction-pm:disabled{opacity:.3}
.auction-v{display:block;font-size:34px;font-weight:900;color:var(--gold2);text-align:center;min-width:64px;line-height:1.1}
.auction-bid small{display:block;font-size:11.5px;color:var(--mu);text-align:center}
.auction-q{display:flex;gap:6px;justify-content:center;margin-top:8px}
.auction-q button{border:1px solid var(--line);background:transparent;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;color:var(--gold2);min-height:36px}
.auction-demo{display:flex;gap:22px}
.auction-demo>div{display:grid;gap:8px;justify-items:center}
.auction-env{width:46px;height:32px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;font-weight:900;color:#b9a0f5;background:#15151a}
.auction-flow{display:flex;align-items:center;gap:14px}
.auction-flow .mono{width:46px;height:46px;font-size:18px}
.auction-flow div{text-align:center}.auction-flow b{display:block;font-size:22px;color:var(--gold2)}.auction-flow span{font-size:12px;color:var(--mu)}
@media (max-height:740px){.auction-bx svg{display:none}.auction-bx{min-height:46px}.auction-pm{width:46px;height:46px}.auction-v{font-size:30px}}`,
  async play(ctx){
    const S=auNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="auction-strip"></div><div class="auction-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const bidBox=document.createElement('div');ctx.body.appendChild(bidBox);
    const strip=ctx.body.querySelector('.auction-strip'),ps=ctx.body.querySelector('.auction-ps');
    const hist=[];
    const drawStrip=()=>{strip.innerHTML=S.boxes.map((v,i)=>{const h=hist[i];let cls='auction-bx',sub='';
      if(i===S.round&&!h)cls+=' on';else if(i>S.round)cls+=' dim';
      if(h){sub=h.carry?'<i>이월</i>':mono(info(h.winner),1)}else if(i===S.round&&S.carry)sub=`<i>+${S.carry} 이월</i>`;else sub='<i></i>';
      return`<div class="${cls}">${BOX()}<b>+${v}</b>${sub}</div>`}).join('')};
    const drawPs=(r)=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id);let cls='auction-p'+(p.me?' me':''),bd='';
      if(r){const b=r.bids.find(x=>x.id===p.id).b;bd=`<span class="bd">${b}</span>`;if(r.winner===p.id)cls+=' win';else if(r.to.includes(p.id))cls+=' two'}
      return`<div class="${cls}">${bd}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">칩 <b>${p.chips}</b><br>보물 <b>${p.tre}</b></div></div>`}).join('')};
    drawStrip();drawPs();
    ctx.card({kick:'GAME 02',big:'눈치 경매',sm:`상자 ${AU_ROUNDS}개 · 칩 ${AU_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<AU_ROUNDS){
      const V=auValue(S),k=S.round+1;
      ctx.pill(`${k}/${AU_ROUNDS} 상자`);drawStrip();drawPs();
      ctx.say(null,`${k}번째 상자, 보물 ${V}개입니다.`+(S.carry?` (이월 ${S.carry} 포함)`:''));
      const talkers=shuffle(S.P.filter(p=>!p.me),S.R).slice(0,S.R()<.5?1:2);
      for(const t of talkers){await ctx.wait(500);ctx.say(t.id,LINES[t.type]||'…')}
      let mine;
      if(ctx.auto){await ctx.wait(100);mine=auBotBid(S,{...me,type:'calc'})}
      else mine=await ctx.input(res=>{
        let b=Math.min(me.chips,Math.round(V*.5));
        bidBox.innerHTML=`<div class="auction-bid"><button class="auction-pm" data-d="-1" aria-label="1칩 빼기">−</button><div><b class="auction-v"></b><small>칩 입찰 / 가진 칩 ${me.chips}</small></div><button class="auction-pm" data-d="1" aria-label="1칩 더하기">+</button></div><div class="auction-q"><button data-q="0">0칩</button><button data-q="h">절반</button><button data-q="a">전부</button></div>`;
        const draw=()=>{bidBox.querySelector('.auction-v').textContent=b;const [m,p]=bidBox.querySelectorAll('.auction-pm');m.disabled=b<=0;p.disabled=b>=me.chips};
        bidBox.onclick=e=>{const t=e.target.closest('button');if(!t)return;
          if(t.dataset.d)b+=+t.dataset.d;else if(t.dataset.q)b=t.dataset.q==='0'?0:t.dataset.q==='h'?Math.floor(me.chips/2):me.chips;
          b=Math.max(0,Math.min(me.chips,b|0));draw()};
        draw();ctx.hint('얼마를 걸지 정하고 입찰하세요. 아무도 내 입찰을 못 봐요.');
        ctx.bar.innerHTML='<button class="btn">입찰하기</button>';ctx.bar.firstChild.onclick=()=>res(b);
      });
      bidBox.innerHTML='';ctx.hint('');ctx.bar.innerHTML='';
      const bids={me:mine};for(const p of S.P)if(!p.me)bids[p.id]=auBotBid(S,p);
      const r=auPlay(S,bids);hist.push(r);
      drawStrip();drawPs(r);
      await ctx.wait(300);
      if(r.carry)ctx.say(null,r.bids[0].b===0?'아무도 입찰하지 않았습니다. 보물은 다음 상자로 넘어갑니다.':`1등 동점(${r.bids[0].b}칩)입니다. 보물 ${r.V}개는 다음 상자로 넘어갑니다.`);
      else{
        const w=info(r.winner);ctx.say(null,`${w.id==='me'?'당신이':jo(w.name,'이','가')} ${r.pay}칩으로 상자를 가져갑니다. +${r.V}`);
        await ctx.wait(500);
        if(r.to.length)ctx.say(null,`${r.pay}칩은 2등 ${r.to.map(id=>info(id).name).join(', ')}에게. (${r.each}칩씩)`);
        else ctx.say(null,'2등이 없어 칩은 금고로 들어갑니다.');
      }
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<AU_ROUNDS?'다음 상자':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const order=auRank(S),score={};for(const p of S.P)score[p.id]=auScore(p);
    ctx.done({order,score,unit:'점',mine:[['보물',me.tre],['남은 칩',me.chips],['낙찰',me.won+'번'],['2등 수입',me.got2]]});
  }
});
})();
