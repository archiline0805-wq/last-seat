(()=>{
// CORE START — 정면 승부 규칙(화면과 상관없음, sim/chicken.test.js가 이 구간을 읽는다)
const CK_ROUNDS=6,CK_START=20,CK_STAKE=[1,2,3],CK_CRASH=8,CK_TURNS=3;
// 대진표: 2명은 같은 짝 6번, 3명은 세 짝을 두 바퀴(한 명은 쉼), 4명은 두 짝씩 세 판을 두 바퀴
function ckPairs(n){
  const lap={2:[[[0,1]]],3:[[[0,1]],[[0,2]],[[1,2]]],4:[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]]}[n];
  if(!lap)throw new Error('정면 승부는 2~4명');
  return Array.from({length:CK_ROUNDS},(x,i)=>lap[i%lap.length]);
}
function ckNew(R,players){
  return{R,round:0,bank:0,pairs:ckPairs(players.length),
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:CK_START,win:0,lose:0,crash:0,acts:0,holds:0,late:0,lateHold:0,peace:{},meanW:{}}))};
}
const ckW=R=>1+Math.floor(R()*5); // 차 무게 1~5, 나만 안다
function ckMatch(S,a,b){return{a,b,w:{[a.id]:ckW(S.R),[b.id]:ckW(S.R)},t:0,log:[],res:null}}
// 한 턴: ha/hb = 버티면 true. 끝나면 결과를, 둘 다 버텨 한 칸 가까워지면 null
function ckStep(S,M,ha,hb){
  if(M.res)throw new Error('이미 끝난 승부');
  const{a,b}=M,k=M.t;ha=!!ha;hb=!!hb;
  for(const[p,h]of[[a,ha],[b,hb]]){p.acts++;if(h)p.holds++;if(k===CK_TURNS-1){p.late++;if(h)p.lateHold++}}
  M.log.push([ha,hb]);
  if(ha&&hb&&k<CK_TURNS-1){M.t++;return null}
  let res;
  if(ha&&hb){
    const wa=M.w[a.id],wb=M.w[b.id];
    a.crash++;b.crash++;
    if(wa===wb){const x=ckPay(S,a,CK_CRASH/2)+ckPay(S,b,CK_CRASH/2);res={kind:'crash',winner:null,loser:null,lost:x}}
    else{const L=wa<wb?a:b,W=L===a?b:a;W.win++;L.lose++;res={kind:'crash',winner:W.id,loser:L.id,lost:ckPay(S,L,CK_CRASH)}}
  }else if(!ha&&!hb){res={kind:'both',winner:null,loser:null};a.peace[b.id]=b.peace[a.id]=k===0}
  else{const W=ha?a:b,L=ha?b:a,amt=Math.min(CK_STAKE[k],L.chips);L.chips-=amt;W.chips+=amt;W.win++;L.lose++;res={kind:'swerve',winner:W.id,loser:L.id,amt}}
  // 끝난 뒤 두 차 무게 공개 → 상대가 어떤 무게로 버텼는지 기억(허세 읽기)
  for(const[p,o,i]of[[a,b,1],[b,a,0]]){const held=M.log.filter(x=>x[i]).length;if(held>=2){const m=p.meanW[o.id]||{n:0,s:0};m.n++;m.s+=M.w[o.id];p.meanW[o.id]=m}}
  res.t=k;M.res=res;return res;
}
function ckPay(S,p,x){const v=Math.min(x,p.chips);p.chips-=v;S.bank+=v;return v}
// 봇: 내 무게가 턴별 문턱 이상이면 버틴다. 성격마다 문턱·허세·겁이 다르고, 계산·여우·의리는 상대를 읽는다
const CK_TH={greedy:[1,2,2],safe:[3,3,4],calc:[2,3,3],bluff:[1,1,3],loyal:[2,3,3],fox:[2,3,3],coward:[4,4,4]};
function ckBot(S,M,p){
  const o=M.a.id===p.id?M.b:M.a,w=M.w[p.id],k=M.t,R=S.R,t=CK_TH[p.type]?p.type:'calc';
  let th=CK_TH[t][k];
  const hr=o.acts>=3?o.holds/o.acts:.6,lr=o.late>=2?o.lateHold/o.late:.6,mw=p.meanW[o.id];
  // 늘 버티는 상대에겐 가벼운 차로 처음부터 피하고, 무거우면 끝까지 간다(겁쟁이는 더 겁낸다)
  if(o.acts>=4&&hr>.85&&t!=='bluff')return w>=(t==='coward'?4:3);
  if(t==='calc'){if(hr<.45)th--;if(k===2&&lr>.75)th++;if(mw&&mw.n>=2&&mw.s/mw.n<2.8)th--}
  if(t==='fox'){if(lr<.5&&k===2&&R()<.7)return true;if(hr>.8)th++}
  if(t==='loyal'&&k===0&&(w<=2||p.peace[o.id]))return w>=4; // 말한 대로: 가벼우면 처음에 피하고, 함께 피해 준 상대에겐 먼저 양보
  if(t==='bluff'&&k===2&&R()<.35)return true;
  if(t==='greedy'&&R()<.12)return true;
  if(t==='coward'&&R()<.12)return false;
  return R()<.1?R()<.5:w>=th;
}
// 같은 판의 다른 짝(봇끼리)은 끝까지 한 번에
function ckAuto(S,M,f){let r=null;while(!r)r=ckStep(S,M,f(M.a),f(M.b));return r}
function ckRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.win-a.win).map(p=>p.id)}
function ckSim(R,players){
  const S=ckNew(R,players);
  for(const pr of S.pairs){for(const[x,y]of pr){const M=ckMatch(S,S.P[x],S.P[y]);ckAuto(S,M,p=>ckBot(S,M,p))}S.round++}
  const score={};for(const p of S.P)score[p.id]=p.chips;return{order:ckRank(S),score};
}
const EXPORT={CK_ROUNDS,CK_START,CK_STAKE,CK_CRASH,CK_TURNS,ckPairs,ckNew,ckMatch,ckStep,ckBot,ckAuto,ckRank,ckSim};
// CORE END

const CAR=c=>`<svg viewBox="0 0 44 22" aria-hidden="true"><path d="M2 16v-4.5l6-1.5 6-6h13l8 6 7 1.5v4.5z" fill="${c}"/><path d="M15.5 6h5v4h-9zM22.5 6h4l5 4h-9z" fill="#0d0d11" opacity=".55"/><circle cx="12" cy="17" r="3.4" fill="#0d0d11" stroke="${c}" stroke-width="1.4"/><circle cx="33" cy="17" r="3.4" fill="#0d0d11" stroke="${c}" stroke-width="1.4"/></svg>`;
const PIPS=w=>`<span class="chicken-pip">${[1,2,3,4,5].map(i=>`<i class="${i<=w?'chicken-f':''}"></i>`).join('')}</span>`;
// 승부 전 봇 한마디(의리는 무게를 정직하게, 허풍선은 늘 무겁다고, 여우는 반반)
function ckLine(p,w,R){
  switch(p.type){
    case'greedy':return'비켜. 난 안 피해.';
    case'safe':return w>=4?'오늘은 차가 좀 묵직하네요.':'조심히 갑시다.';
    case'bluff':return R()<.5?'내 차는 탱크야. 무게 5!':'끝까지 밟는다!';
    case'loyal':return w>=4?'제 차 무거워요. 피하세요.':w<=2?'제 차 가벼워요. 같이 피해요.':'보통 무게예요. 정직하게 갈게요.';
    case'fox':return R()<.5?'가벼운 차야… 믿어?':'이번엔 무거운 차지.';
    case'coward':return w>=4?'…이번엔 안 피할지도 몰라요.':'저, 저는 피할 거예요…';
    default:return'확률대로 갑니다.';
  }
}
const WIN={greedy:'역시 내가 이긴다.',safe:'이 정도면 충분해요.',calc:'예상대로입니다.',bluff:'봤지? 탱크라니까.',loyal:'정직하게 이겼어요.',fox:'속았지?',coward:'어, 어쩌다 이겼네요…'};
const POS=[0,.2,.38,.47]; // 차 가운데가 길 양끝에서 안쪽으로 들어오는 비율

LS.register({
  id:'chicken',title:'정면 승부',cat:'cliff',players:2,range:[2,4],sim:ckSim,
  desc:'마주 달리다 피할지 버틸지. 둘 다 버티면 가벼운 차가 크게 잃어요.',
  rules:`<ol><li>둘이 마주 달리며 매 턴 <b>버티기/피하기</b>를 몰래 골라 동시에 공개해요. 한 승부는 최대 3턴.</li>
<li>한 명만 피하면 피한 사람이 <b>판돈</b>을 상대에게 줘요. 1턴 1칩 · 2턴 2칩 · 3턴 3칩.</li>
<li>둘 다 피하면 주고받는 게 없어요.</li>
<li>3턴에도 둘 다 버티면 <b>충돌</b>: 수리비 8칩을 <b>가벼운 차</b>가 다 내요. 무게가 같으면 4칩씩.</li>
<li>차 무게(1~5)는 승부마다 새로 뽑고 내 것만 보여요. 승부가 끝나면 공개돼요.</li>
<li>모두 칩 20개로 승부 6번. 여럿이면 짝을 바꿔 가며 해요. 칩이 가장 많은 사람이 1위예요.</li></ol>`,
  intro:{kick:'CLIFF 01',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 01</div><div class="tt serif">정면 승부</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 첫 번째 게임을 소개하겠습니다.'},
    {art:`<div class="chicken-demo"><div class="chicken-dcar">${CAR('#e3b84a')}</div><div class="chicken-dd"><b>3</b>칸</div><div class="chicken-dcar chicken-flip">${CAR('#e0566f')}</div></div>`,
     line:'두 대의 차가 마주 보고 달립니다. 매 턴, 버틸지 피할지 몰래 고릅니다.',memo:'두 사람의 선택은 동시에 공개됩니다.'},
    {art:`<div class="chicken-stk chicken-big">${[1,2,3].map(k=>`<div class="chicken-sb" style="animation-delay:${k*90}ms"><small>${k}턴</small><b>${k}</b></div>`).join('')}</div>`,
     line:'먼저 피한 사람은 판돈을 상대에게 줍니다. 늦게 피할수록 판돈이 커집니다.',memo:'둘 다 피하면 주고받는 칩이 없습니다.'},
    {art:`<div class="chicken-demo"><div class="chicken-dcar">${CAR('#e3b84a')}<small>무게 4</small></div><div class="chicken-bang">충돌</div><div class="chicken-dcar chicken-flip">${CAR('#e0566f')}<small>무게 2</small></div></div>`,
     line:'셋째 턴에도 둘 다 버티면 충돌입니다. 수리비 8칩은 가벼운 차가 모두 냅니다.',memo:'무게가 같으면 4칩씩 나눠 냅니다.'},
    {art:`<div class="tlw">${PIPS(3)}<div class="tlb">내 차 무게 3 · 상대 차 ?</div></div>`,
     line:'차 무게는 1에서 5까지. 승부마다 새로 뽑고, 자기 차 무게만 보입니다.',memo:'승부가 끝나면 두 차의 무게를 공개합니다. 누가 가벼운 차로 버텼는지 기억해 두십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>칩 20</span>›<span>승부 6번</span></div><div class="tlb">여럿이면 짝을 바꿔 가며</div></div>`,
     line:'모두 칩 스무 개로 승부 여섯 번. 칩이 가장 많은 사람이 1위입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">CLIFF</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.chicken-ps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}
.chicken-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 4px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:center;background:rgba(255,255,255,.02);opacity:.55;transition:opacity .2s,border-color .2s}
.chicken-p .mono{grid-row:span 2}
.chicken-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chicken-p span{font-size:11px;color:var(--mu);white-space:nowrap}.chicken-p span em{font-style:normal;color:var(--gold2);font-weight:800}
.chicken-p.chicken-on{opacity:1;border-color:var(--line)}.chicken-p.chicken-me{border-color:rgba(236,210,154,.4)}
.chicken-road{position:relative;height:100px;border-radius:12px;border:1px solid var(--line);background:linear-gradient(180deg,#121217,#0c0c10);overflow:hidden;margin-bottom:8px}
.chicken-road::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:2px dashed rgba(224,193,128,.22)}
.chicken-car{position:absolute;top:50%;transform:translate(-50%,-50%);width:66px;text-align:center;transition:left .55s ease,transform .5s ease,opacity .5s}
.chicken-car svg{width:44px;height:22px;display:block;margin:0 auto}
.chicken-car.chicken-r svg{transform:scaleX(-1)}
.chicken-car small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;line-height:1.3}
.chicken-car small b{color:var(--tx)}
.chicken-car .chicken-tag{display:inline-block;font-size:11px;font-weight:900;border-radius:6px;padding:0 6px;line-height:17px;height:17px;white-space:nowrap;color:#1a140a;background:var(--gold2)}
.chicken-car .chicken-tag:empty{visibility:hidden}
.chicken-car .chicken-tag.chicken-no{background:#3a3a44;color:var(--tx)}
.chicken-car.chicken-l.chicken-sw{transform:translate(-50%,-68%) rotate(-14deg);opacity:.5}
.chicken-car.chicken-r.chicken-sw{transform:translate(-50%,-32%) rotate(14deg);opacity:.5}
.chicken-boom{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.3);opacity:0;font-weight:900;font-size:20px;color:#fff;background:var(--crim);border-radius:10px;padding:2px 10px;transition:transform .3s,opacity .3s;z-index:2}
.chicken-boom.chicken-go{transform:translate(-50%,-50%) scale(1);opacity:1}
.chicken-stk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.chicken-sb{border:1px solid var(--line);border-radius:9px;text-align:center;padding:3px 2px;opacity:.45}
.chicken-sb small{display:block;font-size:11px;color:var(--mu)}.chicken-sb b{font-size:16px;color:var(--gold2);line-height:1.2}
.chicken-sb.chicken-now{opacity:1;border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.chicken-sb.chicken-x b{color:var(--red)}
.chicken-stk.chicken-big{grid-template-columns:repeat(3,64px);gap:10px}.chicken-big .chicken-sb{opacity:1;padding:8px 2px;animation:fin .4s backwards}.chicken-big .chicken-sb b{font-size:24px}
.chicken-pip{display:inline-flex;gap:3px;vertical-align:-1px}.chicken-pip i{width:7px;height:9px;border-radius:2px;background:rgba(255,255,255,.14)}.chicken-pip i.chicken-f{background:var(--gold2)}
.tlw .chicken-pip{gap:6px}.tlw .chicken-pip i{width:18px;height:24px;border-radius:4px}
.chicken-demo{display:flex;align-items:center;gap:14px}
.chicken-dcar{text-align:center}.chicken-dcar svg{width:84px;height:42px;display:block}.chicken-dcar small{font-size:12px;color:var(--mu)}
.chicken-flip svg{transform:scaleX(-1)}
.chicken-dd{font-size:12px;color:var(--mu)}.chicken-dd b{font-size:24px;color:var(--gold2);margin-right:2px}
.chicken-bang{font-weight:900;color:#fff;background:var(--crim);border-radius:10px;padding:3px 10px;animation:thud .5s}
@media (max-height:740px){.chicken-road{height:94px}}`,
  async play(ctx){
    const S=ckNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=p=>info(p.id).name,who=id=>id===me.id?'당신':info(id).name;
    ctx.body.innerHTML=`<div class="chicken-ps"></div><div class="chicken-road"><div class="chicken-car chicken-l"></div><div class="chicken-car chicken-r"></div><div class="chicken-boom">충돌!</div></div><div class="chicken-stk"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.chicken-ps'),cl=q('.chicken-l'),cr=q('.chicken-r'),boom=q('.chicken-boom'),stk=q('.chicken-stk');
    let hot=[];
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간(0.9초 + 글자당 0.04초)
    const think=id=>ctx.think(id,700+ctx.R()*900); // 봇 생각 0.7~1.6초(차례 띠에 '생각 중…')
    const pick=(id,n)=>{ctx.picked(id);if(S.P.length>2)ctx.turn(null,`${n}/2명 골랐어요`)}; // 3~4명이면 이 승부의 두 명만 센다
    const drawPs=()=>{ps.innerHTML=S.P.map(p=>`<div class="chicken-p${p.me?' chicken-me':''}${hot.includes(p.id)?' chicken-on':''}">${mono(info(p.id),1)}<b>${esc(nm(p))}</b><span>칩 <em>${p.chips}</em> · ${p.win}승</span></div>`).join('')};
    const car=(el,p,M,open)=>{const w=M.w[p.id];el.innerHTML=`<span class="chicken-tag"></span>${CAR(info(p.id).c)}<small><b>${esc(nm(p))}</b></small><small>무게 ${p.me||open?`<b>${w}</b>`:'?'}</small>`};
    const drawStk=(k,res)=>{stk.innerHTML=[1,2,3].map(i=>`<div class="chicken-sb${!res&&i-1===k?' chicken-now':''}"><small>${i}턴 판돈</small><b>${i}</b></div>`).join('')+`<div class="chicken-sb chicken-x${res&&res.kind==='crash'?' chicken-now':''}"><small>충돌 수리비</small><b>${CK_CRASH}</b></div>`};
    const place=(k)=>{cl.style.left=`calc(40px + (100% - 80px) * ${POS[k]})`;cr.style.left=`calc(100% - 40px - (100% - 80px) * ${POS[k]})`}; // 40px: 꺾여 기울어도 길 밖으로 안 나감
    const tag=(el,h)=>{const t=el.querySelector('.chicken-tag');t.className='chicken-tag'+(h?'':' chicken-no');t.textContent=h?'버팀':'피함'};
    drawPs();place(0); // 첫 승부 전에도 차 자리를 잡아 둔다(안 잡으면 길 왼쪽 밖에 걸침)
    ctx.card({kick:'CLIFF 01',big:'정면 승부',sm:`승부 ${CK_ROUNDS}번 · 칩 ${CK_START}개로 시작`});
    await ctx.wait(1900);
    for(let r=0;r<CK_ROUNDS;r++){
      ctx.pill(`${r+1}/${CK_ROUNDS} 승부`);
      const pairs=S.pairs[r].map(([x,y])=>[S.P[x],S.P[y]]),mine=pairs.find(pr=>pr.includes(me)),showP=mine||pairs[0];
      const[a,b]=showP[1]===me?[me,showP[0]]:showP,M=ckMatch(S,a,b);
      hot=[a.id,b.id];drawPs();
      cl.className='chicken-car chicken-l';cr.className='chicken-car chicken-r';boom.classList.remove('chicken-go');
      car(cl,a,M,false);car(cr,b,M,false);place(0);drawStk(0);
      await line(null,mine?`${r+1}번째 승부, 상대는 ${nm(b)}입니다.`:`${r+1}번째 승부는 ${nm(a)} 대 ${nm(b)}. 이번엔 쉬십시오.`);
      const bt=mine?b:ctx.R()<.5?a:b,taunt=ckLine(bt,M.w[bt.id],ctx.R);
      if(mine&&r===0){await line(bt.id,taunt);ctx.say(null,`당신 차 무게는 ${M.w[me.id]}입니다. 피할지 버틸지 고르십시오.`)}
      else if(mine||ctx.R()<.5)ctx.say(bt.id,taunt);
      let res=null;
      while(!res){
        const k=M.t;drawStk(k);ctx.picked(null);
        let ha;
        if(a.me&&!ctx.auto){
          ha=await ctx.input(done=>{
            ctx.hint(`피할지 버틸지 고르십시오. 내 차 무게 ${M.w[me.id]}, 지금 피하면 상대에게 ${CK_STAKE[k]}칩.`);
            ctx.bar.innerHTML='<button class="btn ghost">피하기</button><button class="btn">버티기</button>';
            const[x,y]=ctx.bar.children;x.onclick=()=>done(false);y.onclick=()=>done(true);
          });
          ctx.bar.innerHTML='';ctx.hint('');
        }else{await(a.me?ctx.wait(150):think(a.id));ha=ckBot(S,M,a.me?{...a,type:a.type||'calc'}:a)}
        pick(a.id,1);
        await think(b.id);const hb=ckBot(S,M,b);pick(b.id,2); // 상대도 몰래 고른 뒤 함께 공개
        res=ckStep(S,M,ha,hb);
        tag(cl,ha);tag(cr,hb);
        if(!res){place(M.t);drawStk(M.t);await line(null,`둘 다 버팁니다. 거리 ${3-M.t}칸.`);continue}
        if(res.kind==='crash'){place(3);await ctx.wait(450);boom.classList.add('chicken-go')}
        else{if(!ha)cl.classList.add('chicken-sw');if(!hb)cr.classList.add('chicken-sw')}
      }
      car(cl,a,M,true);car(cr,b,M,true);tag(cl,M.log.at(-1)[0]);tag(cr,M.log.at(-1)[1]);drawStk(M.t,res);
      const W=res.winner&&info(res.winner),Lo=res.loser&&info(res.loser);
      await ctx.wait(600);
      // 결과 알림: 결과 한 줄 + (이긴 봇 한마디 또는 옆 승부) — 합쳐 3줄 이하
      const side=pairs.filter(pr=>pr!==showP);
      // 내 승부의 승패는 화면 가운데에 크게(한 승부에 한 번)
      if(mine&&res.kind!=='both')ctx.flash(!W?'무승부':W.id===me.id?'승리':'패배',W&&W.id===me.id?'good':'bad',
        res.kind==='swerve'?`판돈 ${res.amt}칩`:!W?'충돌 · 무게가 같습니다':W.id===me.id?'충돌 · 상대 차가 더 가벼웠습니다':'충돌 · 내 차가 더 가벼웠습니다');
      if(res.kind==='both')await line(null,`둘 다 피했습니다. 주고받는 칩은 없습니다.`);
      else if(res.kind==='swerve')await line(null,`${jo(who(Lo.id),'이','가')} 피했습니다. 판돈 ${res.amt}칩은 ${who(W.id)}에게 갑니다.`);
      else if(W)await line(null,`충돌! 무게 ${M.w[res.winner]} 대 ${M.w[res.loser]}. ${jo(who(Lo.id),'이','가')} 수리비 ${res.lost}칩을 냅니다.`);
      else await line(null,`충돌! 무게가 같아 둘 다 수리비 ${CK_CRASH/2}칩을 냅니다.`);
      if(W&&W.id!==me.id&&!side.length){const wb=S.P.find(p=>p.id===W.id);await line(wb.id,WIN[wb.type]||'…')}
      for(const[x,y]of side){
        const M2=ckMatch(S,x,y),r2=ckAuto(S,M2,p=>ckBot(S,M2,p));
        await line(null,`옆 승부 ${nm(x)} 대 ${nm(y)}: `+(r2.kind==='both'?'둘 다 피함':r2.kind==='swerve'?`${nm(S.P.find(p=>p.id===r2.loser))} ${r2.t+1}턴에 피함`:r2.winner?`충돌, ${nm(S.P.find(p=>p.id===r2.loser))} 수리비 ${r2.lost}칩`:'충돌, 무게 같음'));
      }
      S.round++;drawPs();
      if(ctx.auto)await ctx.wait(150);
      else if(r+1<CK_ROUNDS)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">다음 승부</button>';ctx.bar.firstChild.onclick=()=>done()});
      ctx.bar.innerHTML='';
    }
    const order=ckRank(S),score={};for(const p of S.P)score[p.id]=p.chips;
    const pos=order.indexOf(me.id)+1,top=info(order[0]);
    ctx.turn(null,`${top.name} 1위`);
    ctx.flash(S.P.length>2?`최종 ${pos}위`:pos===1?'최종 승리':'최종 패배',pos===1?'good':'bad',`남은 칩 ${me.chips}개`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>done()});
    ctx.bar.innerHTML='';
    ctx.done({order,score,unit:'칩',mine:[['남은 칩',me.chips],['이긴 승부',me.win],['진 승부',me.lose],['충돌',me.crash]]});
  }
});
})();
