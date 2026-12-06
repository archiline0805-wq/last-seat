(()=>{
// CORE START — 마감 장터 규칙(화면과 상관없음, sim/market.test.js가 이 구간을 읽는다)
// 물건 3종, 물건마다 손님 수가 공개된다. 각자 상자 3개까지 어느 물건에 몇 칩(1~6)에 낼지 몰래 정한다.
// 상자마다 원가 1칩을 먼저 낸다. 물건마다 싼 상자부터 손님 수만큼 팔려 값만큼 받는다.
// 같은 값이 남은 손님보다 많으면 그 값끼리 매출을 나눈다(버림). 안 팔린 상자는 원가만 날린다
const MK_ROUNDS=5,MK_START=10,MK_BOX=3,MK_PMAX=6,MK_G=3;
function mkNew(R,players){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:MK_START,sold:0,unsold:0,earn:0,home:null,mood:(R()-.5)*1.6}));
  return{R,n:P.length,round:0,P,cust:[],hist:[]};
}
// 이번 라운드 손님 수(물건마다 인원의 15~100%, 최소 1). 물건마다 차이가 커야 값 눈치가 산다
function mkDeal(S){S.cust=Array.from({length:MK_G},()=>Math.max(1,Math.round(S.n*(.15+.85*S.R()))));return S.cust}
// 입력 검사: 상자 3개까지(가진 칩보다 많이는 못 냄), 물건 0~2, 값 1~6 정수
function mkFix(list,chips=MK_BOX){
  const out=[];for(const b of Array.isArray(list)?list:[]){if(out.length>=Math.min(MK_BOX,chips))break;const g=+b.g,p=+b.p;
    if(Number.isInteger(g)&&g>=0&&g<MK_G&&Number.isInteger(p)&&p>=1&&p<=MK_PMAX)out.push({g,p})}
  return out;
}
const mkCl=(v,a,b)=>Math.max(a,Math.min(b,v));
const mkLead=S=>S.P.reduce((a,b)=>b.chips>a.chips?b:a);
// 이 물건이 얼마까지 팔릴지 어림: 손님이 많을수록 비싸게. 지난 라운드 마감가가 있으면 반쯤 섞는다
function mkGuess(S,g){const f=.6+4.5*S.cust[g]/S.n,last=S.hist[S.hist.length-1];return last&&last.cut[g]?(f+last.cut[g]+(S.cust[g]-last.cust[g])*.5)/2:f}
// 봇 상자: 성격별 상자 수·물건 고르기·값. 의리는 늘 같은 물건 같은 값(약속 가격), 여우는 1등이 판 물건에 1칩 싸게 끼어든다
const MK_OFF={greedy:.8,safe:-.9,calc:-.2,bluff:0,loyal:0,fox:.1,coward:-.8};
function mkBot(S,p){
  const R=S.R,t=p.type,c=S.cust,last=S.hist[S.hist.length-1],tot=c.reduce((a,b)=>a+b,0);
  const nb=t==='coward'?2:t==='safe'?2+(R()<.4?1:0):t==='calc'?(tot>=S.n*1.5?3:2):t==='loyal'?mkCl(c[p.home!=null?p.home:0]-1,2,3):3;
  const out=[];
  for(let i=0;i<nb;i++){
    let g,pr;
    if(t==='loyal'){g=p.home!=null?p.home:c.indexOf(Math.max(...c));pr=Math.round(mkGuess(S,g)+p.mood)} // 늘 같은 물건(단골)
    else if(t==='fox'&&last&&R()<.3&&mkLead(S)!==p&&(last.box[mkLead(S).id]||[]).length){
      const lb=last.box[mkLead(S).id],b=lb[Math.floor(R()*lb.length)];g=b.g;pr=b.p-1}
    else{
      const w=c.map((x,j)=>t==='greedy'||t==='safe'?x*x:t==='bluff'?1:t==='calc'?x/(1+(last?last.box_n[j]:S.n*.8)/Math.max(1,x)):x);
      g=pickW(w.map((x,j)=>out.some(b=>b.g===j)?x*.35:x),R); // 이미 낸 물건은 덜 고른다(나눠 내기)
      pr=Math.round(mkGuess(S,g)+(MK_OFF[t]||0)+p.mood+(R()-.5)*(t==='bluff'?4:1.2));
    }
    out.push({g,p:mkCl(pr|0,t==='coward'||t==='safe'?2:1,MK_PMAX)});
  }
  return out;
}
function mkPlay(S,boxes){
  const res={cust:S.cust.slice(),cut:Array(MK_G).fill(0),box:{},box_n:Array(MK_G).fill(0),lines:Array.from({length:MK_G},()=>[]),gain:{}};
  const all=[];for(const p of S.P){const b=mkFix(boxes[p.id],p.chips);res.box[p.id]=b;p.chips-=b.length;res.gain[p.id]=-b.length||0;for(const x of b){all.push({id:p.id,...x});res.box_n[x.g]++}}
  for(let g=0;g<MK_G;g++){
    const arr=all.filter(x=>x.g===g).sort((a,b)=>a.p-b.p);let slots=S.cust[g];
    for(let i=0;i<arr.length;){
      const pr=arr[i].p,grp=arr.filter(x=>x.p===pr),k=grp.length;i+=k;
      for(const x of grp){
        x.got=k<=slots?pr:slots>0?Math.floor(pr*slots/k):-1;x.sh=k>slots&&slots>0; // got −1 = 안 팔림, sh = 매출 나눔
        if(x.got>=0)res.cut[g]=pr;
      }
      slots=Math.max(0,slots-k);
    }
    res.lines[g]=arr;
  }
  const P=id=>S.P.find(q=>q.id===id);
  for(const x of all)if(x.got>=0){const p=P(x.id);p.chips+=x.got;p.earn+=x.got;p.sold++;res.gain[p.id]+=x.got}
  for(const x of all)if(x.got<0)P(x.id).unsold++;
  for(const p of S.P){const b=res.box[p.id];if(p.home==null&&b.length)p.home=b[0].g;
    // 봇의 기분: 다 팔리면 다음엔 조금 비싸게, 절반 넘게 남으면 싸게
    if(b.length){const ok=all.filter(x=>x.id===p.id&&x.got>=0).length;p.mood=mkCl(p.mood+(ok===b.length?.35:ok*2<b.length?-.5:0),-2,2)}}
  S.hist.push(res);S.round++;return res;
}
const mkRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.sold-a.sold).map(p=>p.id);
function mkSim(R,players){const S=mkNew(R,players);while(S.round<MK_ROUNDS){mkDeal(S);const b={};for(const p of S.P)b[p.id]=mkBot(S,p);mkPlay(S,b)}return S}
const EXPORT={MK_ROUNDS,MK_START,MK_BOX,MK_PMAX,MK_G,mkNew,mkDeal,mkFix,mkBot,mkPlay,mkRank,mkSim};
// CORE END

const MK_NAME=['양초','찻잎','목도리'],MK_IC=['🕯️','🍵','🧣'];
const MK_SAY={greedy:'비싸게 팔아야 장사지.',safe:'싸게, 확실하게.',calc:'손님 수 대비 상자 수를 보면…',bluff:'난 전부 제일 비싸게 낼 거야!',loyal:'늘 파는 그 물건이에요. 단골이 있거든요.',fox:'1등 가게 옆에 자리를 펴야지.',coward:'저, 제일 싸게만 낼게요…'};

LS.register({
  id:'market',title:'마감 장터',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=mkSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;return{order:mkRank(S),score}},
  desc:'싼 상자부터 손님 수만큼 팔리는 가격 눈치.',
  rules:`<ol><li>모두 칩 ${MK_START}개로 시작해요. ${MK_ROUNDS}라운드 동안 물건 3가지를 팔아요.</li>
<li>라운드마다 물건별 <b>손님 수</b>가 공개돼요.</li>
<li>상자를 <b>${MK_BOX}개까지</b>, 어느 물건을 몇 칩(1~${MK_PMAX})에 팔지 몰래 정해요. 상자 하나에 <b>원가 1칩</b>이 들어요.</li>
<li>물건마다 <b>싼 상자부터 손님 수만큼</b> 팔려요. 팔린 상자는 값만큼 받아요.</li>
<li>같은 값 상자가 남은 손님보다 많으면, 그 값끼리 <b>매출을 똑같이 나눠요</b>(나머지는 버림). 안 팔린 상자는 원가만 날려요.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요.</li></ol>`,
  intro:{kick:'GAME 12',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 12</div><div class="tt serif">마감 장터</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="market-demo">${MK_NAME.map((n,i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>${MK_IC[i]}</span><b>${n}</b><i>손님 ${[5,2,3][i]}</i></div>`).join('')}</div>`,
     line:'장이 서면 물건 세 가지와 물건마다 손님 수가 공개됩니다.',memo:`모두 칩 ${MK_START}개로 시작해 ${MK_ROUNDS}라운드를 겨룹니다.`},
    {art:`<div class="market-demo">${[[0,4],[0,2],[2,3]].map(([g,v],i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>📦</span><b>${MK_NAME[g]}</b><i>${v}칩에</i></div>`).join('')}</div>`,
     line:`각자 상자를 세 개까지, 어느 물건을 몇 칩에 팔지 몰래 정합니다.`,memo:`값은 1~${MK_PMAX}칩. 상자 하나를 내는 데 원가 1칩이 듭니다.`},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[0]} 양초 · 손님 3</div><div class="market-lr">${[1,2,2,4,5,6].map((v,i)=>`<span class="${i<3?'market-ok':'market-no'}">${v}</span>`).join('')}</div></div>`,
     line:'물건마다 싼 상자부터 손님 수만큼 팔립니다. 팔린 상자는 값만큼 받습니다.',memo:'비싸게 내면 많이 벌지만, 안 팔릴 수 있습니다.'},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[1]} 찻잎 · 손님 2</div><div class="market-lr">${[2,3,3,3].map((v,i)=>`<span class="${i<1?'market-ok':'market-sh'}">${v}</span>`).join('')}</div><div class="tlb">3칩 상자 3개가 남은 손님 1명을 나눔 → 1칩씩</div></div>`,
     line:'같은 값 상자가 남은 손님보다 많으면, 그 값끼리 매출을 똑같이 나눕니다.',memo:'안 팔린 상자는 원가만 날립니다.'},
    {art:`<div class="tlw"><div class="tl"><span>시작 ${MK_START}칩</span>›<span>${MK_ROUNDS}라운드</span></div><div class="tlb">칩이 가장 많은 사람 = 1위</div></div>`,
     line:'다섯 라운드 뒤 칩이 가장 많은 사람이 1위입니다.',memo:'남들이 어디에, 얼마에 낼지 읽으십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.market-ps{display:flex;gap:4px;justify-content:space-between;margin:2px 0 8px}
.market-pp{flex:1 1 0;min-width:0;text-align:center;font-size:11.5px;color:var(--mu);line-height:1.25;position:relative;padding-top:2px}
.market-pp .mono{margin:0 auto 1px}
.market-pp b{display:block;color:var(--tx);font-size:12.5px}
.market-pp.market-me b{color:var(--gold2)}
.market-pp i{display:block;font-style:normal;font-size:10.5px;font-weight:900;line-height:13px;min-height:13px;color:var(--grn)}
.market-pp i.market-m{color:var(--red)}
.market-info{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--mu);margin:0 2px 4px}
.market-info b{color:var(--gold2);font-size:14px}
.market-g{margin-bottom:7px}
.market-gh{display:flex;align-items:baseline;gap:6px;font-size:12.5px;margin:0 2px 3px}
.market-gh b{font-size:13.5px}.market-gh .market-c{color:var(--gold2);font-weight:800}.market-gh .market-cut{margin-left:auto;color:var(--mu);font-size:11.5px}
.market-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}
.market-cell{position:relative;min-height:42px;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);color:var(--gold2);font-size:16px;font-weight:900;padding:2px 0;display:grid;place-items:center;line-height:1.05;width:100%}
.market-cell small{display:block;font-size:9.5px;font-weight:700;color:var(--mu)}
.market-cell.market-mine{border-color:var(--gold2);background:rgba(236,210,154,.14);box-shadow:0 0 0 1px rgba(236,210,154,.4)}
.market-cell .market-n{position:absolute;top:-6px;right:-3px;font-size:10px;font-weight:900;border-radius:5px;padding:0 4px;line-height:15px;background:var(--gold2);color:#1a140a}
.market-cell.market-ok{border-color:var(--grn)}.market-cell.market-ok small{color:var(--grn)}
.market-cell.market-sh{border-color:var(--gold)}.market-cell.market-sh small{color:var(--gold2)}
.market-cell.market-no{border-color:rgba(224,87,77,.6);opacity:.75}.market-cell.market-no small{color:var(--red)}
.market-cell.market-off{opacity:.35}
.market-demo{display:flex;gap:12px;justify-content:center}
.market-dg{display:grid;justify-items:center;gap:2px;border:1px solid var(--line);border-radius:12px;padding:10px 8px;min-width:76px;background:linear-gradient(180deg,#18181e,#0f0f13);animation:fin .4s backwards}
.market-dg span{font-size:26px}.market-dg b{font-size:15px;color:var(--gold2)}.market-dg i{font-style:normal;font-size:12px;color:var(--mu)}
.market-line{display:grid;gap:8px;justify-items:center}
.market-lh{font-size:14px;font-weight:800;color:var(--gold2)}
.market-lr{display:flex;gap:6px}
.market-lr span{width:38px;height:42px;border:1px solid var(--line);border-radius:9px;display:grid;place-items:center;font-weight:900;font-size:17px;color:var(--gold2)}
.market-lr .market-ok{border-color:var(--grn);background:rgba(91,191,138,.12)}.market-lr .market-no{border-color:var(--red);opacity:.6}.market-lr .market-sh{border-color:var(--gold);background:rgba(201,164,92,.14)}
@media (max-height:740px){.market-cell{min-height:40px}.market-g{margin-bottom:5px}.market-ps{margin-bottom:6px}}`,
  async play(ctx){
    const S=mkNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="market-ps"></div><div class="market-info"></div><div class="market-gs"></div>`;
    ctx.body.appendChild(ctx.talk);
    const ps=ctx.body.querySelector('.market-ps'),inf=ctx.body.querySelector('.market-info'),gs=ctx.body.querySelector('.market-gs');
    const drawPs=gain=>{ps.innerHTML=S.P.map(p=>{const g=gain&&gain[p.id];
      return`<div class="market-pp${p.me?' market-me':''}">${mono(info(p.id),1)}<b>${p.chips}</b><i class="${g<0?'market-m':''}">${g?(g>0?'+'+g:'−'+(-g)):''}</i></div>`}).join('')};
    // mine: 내 상자 {g*10+p: 개수}, res: 결과(있으면 칸마다 팔림/안 팔림), pick: 고르는 중
    const drawG=(mine,res,pick)=>{gs.innerHTML=MK_NAME.map((n,g)=>{
      const head=`<div class="market-gh"><span>${MK_IC[g]}</span><b>${n}</b><span>손님 <span class="market-c">${S.cust[g]}</span></span>${res?`<span class="market-cut">${res.cut[g]?`마감가 ${res.cut[g]}칩`:'하나도 안 팔림'}</span>`:''}</div>`;
      const cells=Array.from({length:MK_PMAX},(_,i)=>{const pr=i+1,k=g*10+pr,m=mine[k]||0;let cls='market-cell'+(m?' market-mine':''),sub='';
        if(res){const ln=res.lines[g].filter(x=>x.p===pr);if(ln.length){const x=ln[0];cls+=x.got<0?' market-no':x.sh?' market-sh':' market-ok';sub=`<small>${ln.length}개${x.got<0?'':x.sh?' 나눔':' 팔림'}</small>`}else cls+=' market-off'}
        const inner=`${m?`<span class="market-n">${m}</span>`:''}${pr}${sub}`;
        return pick?`<button class="${cls}" data-m="${k}" aria-label="${n} ${pr}칩에 상자">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('');
      return`<div class="market-g">${head}<div class="market-row">${cells}</div></div>`}).join('')};
    const toBoxes=mine=>Object.entries(mine).flatMap(([k,m])=>Array.from({length:m},()=>({g:Math.floor(k/10),p:k%10})));
    const fromBoxes=b=>{const m={};for(const x of b)m[x.g*10+x.p]=(m[x.g*10+x.p]||0)+1;return m};
    drawPs();
    ctx.card({kick:'GAME 12',big:'마감 장터',sm:`${MK_ROUNDS}라운드 · 칩 ${MK_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<MK_ROUNDS){
      const k=S.round+1;mkDeal(S);
      ctx.pill(`${k}/${MK_ROUNDS} 라운드`);drawPs();drawG({});
      inf.innerHTML=`<span>손님 수를 보고 값을 정하십시오</span>`;
      ctx.say(null,`${k}라운드 장이 섰습니다. 손님: ${MK_NAME.map((n,g)=>n+' '+S.cust[g]).join(', ')}.`);
      const t=S.P.filter(p=>!p.me),tk=t[Math.floor(S.R()*t.length)];
      await ctx.wait(500);ctx.say(tk.id,MK_SAY[tk.type]);
      const max=Math.min(MK_BOX,me.chips);let mine;
      if(ctx.auto){await ctx.wait(100);mine=mkBot(S,me)}
      else mine=await ctx.input(res=>{
        const m={};const cnt=()=>Object.values(m).reduce((a,b)=>a+b,0);
        const redraw=()=>{drawG(m,null,true);inf.innerHTML=`<span>내 상자 <b>${cnt()}</b>/${max} · 원가 ${cnt()}칩</span><span>칸을 누르면 상자</span>`};
        gs.onclick=e=>{const b=e.target.closest('button[data-m]');if(!b)return;const key=+b.dataset.m;
          if(cnt()<max)m[key]=(m[key]||0)+1;else if(m[key]){m[key]--;if(!m[key])delete m[key]}redraw()};
        ctx.hint('같은 칸을 여러 번 눌러 상자를 겹쳐 낼 수도 있어요. 상자를 안 내도 돼요.');
        ctx.bar.innerHTML='<button class="btn ghost">다시</button><button class="btn">내놓기</button>';
        ctx.bar.children[0].onclick=()=>{for(const key in m)delete m[key];redraw()};
        ctx.bar.children[1].onclick=()=>res(toBoxes(m));
        redraw();
      });
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      const b={};for(const p of S.P)b[p.id]=p.me?mine:mkBot(S,p);
      const r=mkPlay(S,b);
      drawPs(r.gain);drawG(fromBoxes(r.box.me),r);
      const myGain=r.gain.me,myBox=r.box.me.length;
      inf.innerHTML=`<span>내 상자 ${myBox}개 · ${myBox?`팔림 ${r.lines.flat().filter(x=>x.id==='me'&&x.got>=0).length}개`:'쉼'}</span><span>이번 <b>${myGain>0?'+'+myGain:myGain}</b>칩</span>`;
      await ctx.wait(300);
      ctx.say(null,'마감가: '+MK_NAME.map((n,g)=>`${n} ${r.cut[g]?r.cut[g]+'칩':'안 팔림'}`).join(' · '));
      const top=S.P.reduce((a,p)=>r.gain[p.id]>r.gain[a.id]?p:a);
      await ctx.wait(400);
      if(r.gain[top.id]>0)ctx.say(null,`이번에 가장 많이 번 사람은 ${top.me?'당신':info(top.id).name}, ${fmt(r.gain[top.id])}칩입니다.`);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<MK_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order:mkRank(S),score,unit:'칩',mine:[['칩',me.chips],['팔린 상자',me.sold+'개'],['안 팔림',me.unsold+'개'],['매출',me.earn]]});
  }
});
})();
