(()=>{
// CORE START — 숫자 결투 규칙(화면과 상관없음, sim/duel9.test.js가 이 구간을 읽는다). 전통 카드놀이 GOPS + 우리 규칙(카드 비공개, 3판마다 1장 공개)
const D9_N=9,D9_SHOW=3;
function d9New(R,players){
  if(players.length!==2)throw new Error('숫자 결투는 2명');
  return{R,round:0,carry:0,lost:0,hist:[],prizes:shuffle([1,2,3,4,5,6,7,8,9],R),
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,hand:[1,2,3,4,5,6,7,8,9],used:[],known:[],score:0,won:0}))};
}
const d9Val=S=>S.prizes[S.round]+S.carry;
// 한 판: a=P[0]의 카드, b=P[1]의 카드. 큰 수가 상금, 같으면 다음 판으로 이월(마지막 판이면 사라짐)
function d9Play(S,ca,cb){
  if(S.round>=D9_N)throw new Error('이미 끝남');
  const[a,b]=S.P,V=d9Val(S);
  for(const[p,c]of[[a,ca],[b,cb]]){const i=p.hand.indexOf(c);if(i<0)throw new Error(p.id+' 없는 카드 '+c);p.hand.splice(i,1);p.used.push(c)}
  const w=ca>cb?a:cb>ca?b:null;
  if(w){w.score+=V;w.won++;S.carry=0}else{S.carry=V;a.known.push(ca);b.known.push(cb)} // 같은 수면 서로 무엇을 냈는지 안다
  S.round++;
  if(!w&&S.round===D9_N){S.lost=S.carry;S.carry=0}
  let rev=null;
  if(S.round%D9_SHOW===0&&S.round<D9_N){rev={};for(const p of S.P){const c=p.used.filter(x=>!p.known.includes(x));if(c.length){const x=c[Math.floor(S.R()*c.length)];p.known.push(x);rev[p.id]=x}}}
  const r={round:S.round,V,prize:S.prizes[S.round-1],cards:{[a.id]:ca,[b.id]:cb},winner:w?w.id:null,rev};
  S.hist.push(r);return r;
}
// 남은 상금 중 이번 상금의 순위만큼 내 패에서 같은 순위 카드(이월이 있으면 한두 칸 위)
function d9RankCard(S,p){
  const rest=S.prizes.slice(S.round).sort((x,y)=>x-y),h=p.hand.slice().sort((x,y)=>x-y);
  let r=rest.indexOf(S.prizes[S.round]);if(S.carry)r+=Math.ceil(S.carry/3);
  return h[Math.min(h.length-1,r)];
}
function d9Bot(S,p){
  const R=S.R,h=p.hand.slice().sort((x,y)=>x-y),V=d9Val(S),lo=h[0],hi=h[h.length-1],rk=d9RankCard(S,p);
  const nb=d=>h[Math.max(0,Math.min(h.length-1,h.indexOf(rk)+d))];
  switch(p.type){
    case'greedy':return V>=7?hi:R()<.5?nb(-1):rk;                       // 큰 상금엔 무조건 최고 카드
    case'safe':return V<=3?lo:R()<.15?nb(-1):rk;                          // 작은 상금은 버리는 카드로
    case'bluff':if(V<=3&&R()<.35)return h[Math.max(0,h.length-2)];if(V>=7&&R()<.3)return lo;return rk; // 작은 상금에 큰 수
    case'loyal':return h.find(x=>x>=Math.min(9,V))??hi;                  // 상금 숫자 그대로(뻔하지만 정직)
    case'fox':{const o=S.P.find(x=>x.id!==p.id),C=[1,2,3,4,5,6,7,8,9].filter(x=>!o.known.includes(x)),
      rest=S.prizes.slice(S.round).sort((x,y)=>x-y),g=C[Math.round(rest.indexOf(S.prizes[S.round])*(C.length-1)/Math.max(1,rest.length-1))];
      if(V>=5&&R()<.75){const up=h.find(x=>x>g);if(up!=null)return up}return V>=5?rk:lo} // 상대 수를 읽고 한 끗 위
    case'coward':return R()<.2?h[Math.floor(R()*h.length)]:V>=8?hi:lo;    // 아끼다가 큰 상금에만
    default:return R()<.25?nb(R()<.5?-1:1):rk;
  }
}
function d9Rank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||b.won-a.won).map(p=>p.id)}
function d9Sim(R,players){const S=d9New(R,players);while(S.round<D9_N)d9Play(S,d9Bot(S,S.P[0]),d9Bot(S,S.P[1]));const score={};for(const p of S.P)score[p.id]=p.score;return{order:d9Rank(S),score}}
const EXPORT={D9_N,D9_SHOW,d9New,d9Val,d9Play,d9RankCard,d9Bot,d9Rank,d9Sim};
// CORE END

const LINES={greedy:['큰 상금은 내 거야.','다 이길 거야.'],safe:['작은 건 양보할게요.','아껴 두는 중이에요.'],calc:['남은 카드를 세고 있습니다.','순서대로 갑니다.'],
  bluff:['이번엔 9 낸다!','내 손에 9가 몇 장인 줄 알아?'],loyal:['상금 숫자만큼 낼게요.','정직하게 갑니다.'],fox:['네가 뭘 낼지 알 것 같은데.','한 끗 차이로 가져갈게.'],coward:['저, 이번엔 작은 거…','큰 건 무서워요…']};
const CARD=(v,c='')=>`<span class="duel9-cd ${c}">${v}</span>`;

LS.register({
  id:'duel9',title:'숫자 결투',cat:'cliff',players:2,range:[2,2],sim:d9Sim,
  desc:'1~9 카드를 몰래 내 상금 카드를 따는 1:1 수읽기. 낸 카드는 승패만 공개.',
  rules:`<ol><li>둘 다 1~9 숫자 카드를 한 벌씩 가져요. 상금 카드 1~9도 섞어서 한 장씩 펼쳐요.</li>
<li>매 판 몰래 카드 한 장을 내요. <b>큰 수</b>를 낸 사람이 상금 점수를 가져가요. 낸 카드는 다시 못 써요.</li>
<li>같은 수면 아무도 못 가져가고 상금은 <b>다음 판에 더해져요</b>(마지막 판이면 사라져요).</li>
<li>낸 카드는 <b>공개하지 않고</b> 승패만 알려 줘요.</li>
<li><b>3판마다</b> 상대가 이미 쓴 카드 1장을 보여 줘요.</li>
<li>9판 뒤 상금 합이 큰 사람이 1위. 같으면 이긴 판이 많은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 02',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 02</div><div class="tt serif">숫자 결투</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="duel9-fan">${[1,2,3,4,5,6,7,8,9].map((v,i)=>`<span class="duel9-cd" style="animation-delay:${i*60}ms">${v}</span>`).join('')}</div>`,
     line:'두 분 모두 1부터 9까지 숫자 카드를 한 벌씩 가집니다.',memo:'한 번 낸 카드는 다시 쓸 수 없습니다.'},
    {art:`<div class="duel9-demo"><span class="duel9-cd duel9-back">?</span><div class="duel9-pz"><small>상금</small><b>7</b></div><span class="duel9-cd duel9-back">?</span></div>`,
     line:'가운데에 상금 카드가 한 장씩 펼쳐집니다. 몰래 한 장씩 내서, 큰 수를 낸 쪽이 상금을 가져갑니다.',memo:'같은 수면 상금은 다음 판에 더해집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 5</span>vs<span>상대 ?</span></div><div class="tlb">→ 패배</div></div>`,
     line:'낸 카드는 공개하지 않습니다. 이겼는지 졌는지만 알려 드립니다.',memo:'내 5가 졌다면, 상대는 6 이상을 냈다는 뜻입니다.'},
    {art:`<div class="duel9-fan">${[1,2,3,4,5,6,7,8,9].map(v=>CARD(v,v===8?'duel9-x':'duel9-dim')).join('')}</div>`,
     line:'세 판마다, 상대가 이미 쓴 카드 한 장을 보여 드립니다.',memo:'남은 카드를 추리하는 단서로 쓰십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>9판</span>›<span>상금 합</span></div><div class="tlb">많이 모은 사람이 1위</div></div>`,
     line:'아홉 판이 끝나면 상금 합이 큰 사람이 이깁니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="duel9-vs">VS</span>${mono(CAST[6])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.duel9-sc{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin-bottom:8px}
.duel9-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 8px;min-width:0}
.duel9-pl.duel9-me{border-color:rgba(236,210,154,.4)}
.duel9-pl div{min-width:0;line-height:1.25}.duel9-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.duel9-pl span{font-size:11px;color:var(--mu)}.duel9-pl em{font-style:normal;font-size:18px;font-weight:900;color:var(--gold2);margin-left:auto}
.duel9-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.duel9-mid{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.duel9-pz{flex:none;width:64px;height:76px;border:1px solid var(--gold2);border-radius:10px;display:grid;place-items:center;align-content:center;background:linear-gradient(180deg,#221d12,#121014);box-shadow:0 0 18px rgba(201,164,92,.25)}
.duel9-pz small{font-size:10.5px;color:var(--mu)}.duel9-pz b{font-size:30px;font-weight:900;color:var(--gold2);line-height:1.1}.duel9-pz i{font-style:normal;font-size:10px;color:var(--gold)}
.duel9-hs{flex:1;min-width:0;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:3px}
.duel9-h{border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;padding:3px 0;font-size:12px;font-weight:800;color:var(--mu);line-height:1.3;min-height:38px}
.duel9-h small{display:block;font-size:9.5px;font-weight:700}
.duel9-h.duel9-w{border-color:var(--grn);color:var(--grn)}.duel9-h.duel9-l{border-color:var(--red);color:var(--red)}.duel9-h.duel9-t{border-color:var(--gold);color:var(--gold)}
.duel9-h.duel9-now{border-color:var(--gold2);color:var(--gold2)}
.duel9-op{display:flex;align-items:center;gap:6px;margin-bottom:8px;font-size:11.5px;color:var(--mu)}
.duel9-op>span:first-child{flex:none;white-space:nowrap;line-height:1.25;max-width:76px;overflow:hidden;text-overflow:ellipsis}.duel9-op small{display:block;font-size:10px}
.duel9-oc{flex:1;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:3px}
.duel9-cd{display:grid;place-items:center;height:26px;border:1px solid var(--line);border-radius:6px;font-weight:900;font-size:13px;color:var(--gold2);background:#15151a;animation:fin .4s backwards}
.duel9-cd.duel9-x{color:var(--red);text-decoration:line-through;border-color:rgba(224,87,77,.5);background:#1a1012}
.duel9-cd.duel9-dim{opacity:.35}
.duel9-hand{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:8px}
.duel9-c{min-height:44px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:20px;font-weight:900;color:var(--gold2);position:relative}
.duel9-c:disabled{opacity:.6;cursor:default}.duel9-c.duel9-used{opacity:.16}
.duel9-c[aria-pressed="true"]{border-color:var(--gold2);background:#2a2314;box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.duel9-c.duel9-seen::after{content:"공개";position:absolute;top:1px;right:3px;font-size:8.5px;color:var(--red);font-weight:800}
.duel9-fan{display:grid;grid-template-columns:repeat(9,30px);gap:5px}.duel9-fan .duel9-cd{height:42px;font-size:17px}
.duel9-demo{display:flex;align-items:center;gap:16px}.duel9-demo .duel9-cd{width:46px;height:62px;font-size:22px}
.duel9-back{color:#b9a0f5!important;background:repeating-linear-gradient(45deg,#17151f,#17151f 4px,#1d1a27 4px,#1d1a27 8px)!important}
@media (max-width:359px){.duel9-fan{grid-template-columns:repeat(9,26px);gap:4px}}`,
  async play(ctx){
    const S=d9New(ctx.R,ctx.players),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),oi=ctx.players.find(p=>p.id===op.id),mi=ctx.players.find(p=>p.me);
    ctx.body.innerHTML=`<div class="duel9-sc"></div><div class="duel9-mid"><div class="duel9-pz"></div><div class="duel9-hs"></div></div><div class="duel9-op"><span>${esc(oi.name)}<small></small></span><div class="duel9-oc"></div></div>`;
    ctx.body.appendChild(ctx.talk);
    const hand=document.createElement('div');hand.className='duel9-hand';ctx.body.appendChild(hand);
    const q=s=>ctx.body.querySelector(s);
    const drawSc=()=>{q('.duel9-sc').innerHTML=[me,null,op].map(p=>p?`<div class="duel9-pl${p.me?' duel9-me':''}">${mono(p.me?mi:oi,1)}<div><b>${esc((p.me?mi:oi).name)}</b><span>${p.won}승</span></div><em>${p.score}</em></div>`:'<span class="duel9-vs">VS</span>').join('')};
    const drawMid=()=>{
      const done=S.round>=D9_N;
      q('.duel9-pz').innerHTML=done?'<small>끝</small><b>—</b>':`<small>${S.round+1}판 상금</small><b>${d9Val(S)}</b>${S.carry?`<i>이월 +${S.carry}</i>`:'<i>&nbsp;</i>'}`;
      q('.duel9-hs').innerHTML=Array.from({length:D9_N},(x,i)=>{const h=S.hist[i];
        if(h)return`<div class="duel9-h ${h.winner===me.id?'duel9-w':h.winner?'duel9-l':'duel9-t'}">${h.V}<small>${h.winner===me.id?'승':h.winner?'패':'무'}</small></div>`;
        return`<div class="duel9-h${i===S.round?' duel9-now':''}">${i===S.round?S.prizes[i]:'·'}<small>${i===S.round?'지금':''}</small></div>`}).join('');
      q('.duel9-op small').textContent=`쓴 카드 ${op.used.length}장`;
      q('.duel9-oc').innerHTML=[1,2,3,4,5,6,7,8,9].map(v=>CARD(v,op.known.includes(v)?'duel9-x':'')).join('');
    };
    let sel=null;
    const drawHand=(on)=>{hand.innerHTML=[1,2,3,4,5,6,7,8,9].map(v=>`<button class="duel9-c${me.hand.includes(v)?'':' duel9-used'}${me.known.includes(v)?' duel9-seen':''}" data-v="${v}" aria-pressed="${sel===v}"${!on||!me.hand.includes(v)?' disabled':''} aria-label="${v} 카드">${v}</button>`).join('')};
    drawSc();drawMid();drawHand(false);
    ctx.card({kick:'CLIFF 02',big:'숫자 결투',sm:`${D9_N}판 · 큰 수가 상금을 가져갑니다`});
    await ctx.wait(1900);
    while(S.round<D9_N){
      const V=d9Val(S),k=S.round+1;
      ctx.pill(`${k}/${D9_N}판`);drawMid();
      ctx.say(null,`${k}번째 상금은 ${S.prizes[S.round]}입니다.`+(S.carry?` 이월까지 ${V}.`:''));
      if(ctx.R()<.4){await ctx.wait(450);const L=LINES[op.type]||LINES.calc;ctx.say(op.id,L[Math.floor(ctx.R()*L.length)])}
      let mine;
      if(ctx.auto){await ctx.wait(150);mine=d9Bot(S,{...me,type:'calc'})}
      else{
        sel=null;
        mine=await ctx.input(res=>{
          drawHand(true);ctx.hint('낼 카드를 고르세요. 상대는 승패만 압니다.');
          ctx.bar.innerHTML='<button class="btn" disabled>카드를 고르세요</button>';const go=ctx.bar.firstChild;
          hand.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;const v=+t.dataset.v;if(!me.hand.includes(v))return;
            sel=v;drawHand(true);go.disabled=false;go.textContent=`${v} 내기`};
          go.onclick=()=>{if(sel!=null&&me.hand.includes(sel))res(sel)};
        });
        hand.onclick=null;ctx.bar.innerHTML='';ctx.hint('');
      }
      const r=d9Play(S,mine,d9Bot(S,op));
      sel=null;drawHand(false);drawSc();drawMid();
      await ctx.wait(300);
      if(r.winner===me.id)ctx.say(null,`내 카드 ${mine}, 당신의 승리입니다. 상금 +${r.V}`);
      else if(r.winner)ctx.say(null,`내 카드 ${mine}, ${oi.name}의 승리입니다. 상금 +${r.V}`);
      else ctx.say(null,`같은 수 ${mine}! 상금은 ${S.round<D9_N?'다음 판으로 넘어갑니다':'사라집니다'}.`);
      if(r.rev){await ctx.wait(600);
        if(r.rev[op.id]!=null)ctx.say(null,`공개: ${jo(oi.name,'이','가')} 쓴 카드 중 ${r.rev[op.id]}.`);
        if(r.rev[me.id]!=null){await ctx.wait(300);ctx.say(null,`${oi.name}에게도 내 카드 하나가 공개됩니다: ${r.rev[me.id]}.`)}
        drawMid();drawHand(false);
      }
      if(ctx.auto)await ctx.wait(120);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<D9_N?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const order=d9Rank(S),score={};for(const p of S.P)score[p.id]=p.score;
    ctx.done({order,score,unit:'점',mine:[['상금',me.score],['이긴 판',me.won+'판'],['상대 상금',op.score]],note:`${oi.name}의 카드: ${op.used.join(' · ')}`});
  }
});
})();
