(()=>{
// CORE START — 가짜 칩 저울 규칙(화면과 상관없음). sim/scale.test.js가 이 구간을 읽는다
// 고전 '가짜 동전' 퍼즐. 칩 중 하나만 무게가 다르고, 양팔 저울을 정해진 횟수만 써서 찾는다. 판마다 칩 수·가짜·무거움/가벼움이 바뀐다
const SC_T=180,SC_ODDS=.55; // 두 단계 합쳐 3분, 봇이 풀 확률
// 1단계: 칩 8~9개, 무거운지 가벼운지 알려 줌, 저울 2번(셋으로 나누는 요령이 있어야 함)
// 2단계: 칩 10~12개, 어느 쪽인지 모름, 저울 4번(처음 기운 쪽으로 '무거울 수 있는 칩·가벼울 수 있는 칩'을 나눠 따라가야 함)
const SC_ST=[{ns:[8,9],known:true,w:2},{ns:[10,11,12],known:false,w:4}];
function scStage(R,st){const n=st.ns[Math.floor(R()*st.ns.length)],fd=R()<.5?1:-1;
  return{n,known:st.known,dir:st.known?fd:0,w:st.w,fake:Math.floor(R()*n),fd,log:[]}}
function scNew(R){return{st:SC_ST.map(st=>scStage(R,st)),k:0,miss:0}}
// 저울 달기: 양쪽 같은 수(1개 이상), 겹침·범위 밖 없음, 남은 횟수 안. 1=왼쪽이 무거움, -1=오른쪽이 무거움, 0=평형. 잘못이면 null
function scWeigh(P,L,Rt){
  if(!Array.isArray(L)||!Array.isArray(Rt)||!L.length||L.length!==Rt.length||P.log.length>=P.w)return null;
  const all=[...L,...Rt];if(!all.every(i=>Number.isInteger(i)&&i>=0&&i<P.n)||new Set(all).size!==all.length)return null;
  const r=L.includes(P.fake)?P.fd:Rt.includes(P.fake)?-P.fd:0;P.log.push({L:L.slice(),R:Rt.slice(),r});return r}
// 지금까지 결과와 맞는 '가짜 후보'(칩 번호, 무거울 수 있나 h, 가벼울 수 있나 l)
function scCands(P){const out=[];
  for(let i=0;i<P.n;i++){const ok=d=>P.log.every(x=>(x.L.includes(i)?d:x.R.includes(i)?-d:0)===x.r);
    const h=(P.dir>=0)&&ok(1),l=(P.dir<=0)&&ok(-1);if(h||l)out.push({i,h,l})}
  return out}
const scCheck=(P,i)=>i===P.fake;
// 풀이기: 후보를 '양쪽 다 가능 u · 무거울 수만 h · 가벼울 수만 l · 진짜 g' 칸 수로 보고, k번 안에 반드시 찾는지
const SC_MEMO=new Map();
function scSplits(u,h,l,g){const out=[];
  for(let u1=0;u1<=u;u1++)for(let u2=0;u1+u2<=u;u2++)for(let h1=0;h1<=h;h1++)for(let h2=0;h1+h2<=h;h2++)for(let l1=0;l1<=l;l1++)for(let l2=0;l1+l2<=l;l2++){
    const a=u1+h1+l1,b=u2+h2+l2;
    for(let g1=0;g1<=g;g1++){const g2=a+g1-b;if(g2<0||g1+g2>g||a+g1===0)continue;out.push([u1,h1,l1,g1,u2,h2,l2,g2])}}
  return out}
function scNext(s,x){const[u,h,l,g]=s,[u1,h1,l1,,u2,h2,l2]=x,N=u+h+l+g,f=(a,b,c)=>[a,b,c,N-a-b-c];
  return[f(0,u1+h1,u2+l2),f(0,u2+h2,u1+l1),f(u-u1-u2,h-h1-h2,l-l1-l2)]} // 왼쪽 무거움 / 오른쪽 무거움 / 평형
function scOk(s,k){const c=s[0]+s[1]+s[2];if(c<=1)return true;if(k<=0)return false;
  const key=s.join()+'|'+k;if(SC_MEMO.has(key))return SC_MEMO.get(key);
  let ok=false;for(const x of scSplits(...s))if(scNext(s,x).every(t=>scOk(t,k-1))){ok=true;break}
  SC_MEMO.set(key,ok);return ok}
function scState(P){const C=scCands(P),u=C.filter(c=>c.h&&c.l),h=C.filter(c=>c.h&&!c.l),l=C.filter(c=>!c.h&&c.l),cs=new Set(C.map(c=>c.i)),g=[...Array(P.n).keys()].filter(i=>!cs.has(i));
  return{C,cls:[u.map(c=>c.i),h.map(c=>c.i),l.map(c=>c.i),g],s:[u.length,h.length,l.length,g.length]}}
// 반드시 찾는 다음 저울(없으면 null). R을 주면 같은 값의 수 가운데 무작위
function scBest(P,R){const{cls,s}=scState(P),k=P.w-P.log.length;if(s[0]+s[1]+s[2]<=1||k<=0)return null;
  const good=scSplits(...s).filter(x=>scNext(s,x).every(t=>scOk(t,k-1)));if(!good.length)return null;
  const x=good[R?Math.floor(R()*good.length):0],L=[],Rt=[],pool=cls.map(a=>R?shuffle(a.slice(),R):a.slice());
  for(let c=0;c<4;c++){for(let j=0;j<x[c];j++)L.push(pool[c].shift());for(let j=0;j<x[4+c];j++)Rt.push(pool[c].shift())}
  return{L,R:Rt}}
const scSim=R=>({solved:R()<SC_ODDS});
const EXPORT={SC_T,SC_ODDS,SC_ST,scStage,scNew,scWeigh,scCands,scCheck,scSplits,scNext,scOk,scState,scBest,scSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const SC_RES={1:'왼쪽이 무겁습니다',[-1]:'오른쪽이 무겁습니다',0:'평형입니다'};
const SC_SYM={1:'&gt;',[-1]:'&lt;',0:'='};
const scDirTx=P=>P.known?(P.dir>0?'가짜는 더 무거움':'가짜는 더 가벼움'):'무거운지 가벼운지 모름';
// 저울 그림: L·R=올린 칩 번호 목록, r=기운 방향(1 왼쪽 아래, -1 오른쪽 아래, 0/null 수평)
function scSvg(L,R,r){const a=r===1?-8:r===-1?8:0,dy=Math.round(110*Math.sin(a*Math.PI/180)),tx=a=>a.length?a.map(i=>i+1).join(' '):'';
  const pan=(x,y,t,cls)=>`<g class="scale-pan" style="transform:translateY(${y}px)"><line x1="${x}" y1="40" x2="${x-38}" y2="84"/><line x1="${x}" y1="40" x2="${x+38}" y2="84"/><path d="M${x-46} 84 h92 a46 14 0 0 1 -92 0z" class="${cls}"/><text x="${x}" y="78" text-anchor="middle">${t}</text></g>`;
  return`<svg viewBox="0 0 300 132" class="scale-svg" role="img" aria-label="저울: 왼쪽 ${tx(L)||'비어 있음'}, 오른쪽 ${tx(R)||'비어 있음'}${r!=null&&(L.length||R.length)?', '+SC_RES[r]:''}">
<path d="M150 40 V118 M118 122 h64" class="scale-post"/>
${pan(40,-dy,tx(L),'scale-pl')}${pan(260,dy,tx(R),'scale-pr')}
<g class="scale-beam" style="transform:rotate(${a}deg)"><line x1="40" y1="40" x2="260" y2="40"/><circle cx="150" cy="40" r="6"/></g></svg>`}

LS.register({
  id:'scale',title:'가짜 칩 저울',cat:'puzzle',players:1,range:[1,1],
  sim:scSim,
  desc:'칩 가운데 딱 하나가 가짜. 양팔 저울을 정해진 횟수만 써서 찾아내요. 판마다 칩 수와 가짜가 바뀝니다.',
  goal:"가짜 칩 하나 찾기",core:["칩 하나만 무게가 달라요.","칩을 눌러 양쪽 접시에 올리고 저울을 달아요. 횟수가 정해져 있어요.","찾았으면 \"답하기\". 틀리면 실패예요."],
  rules:`<ol><li>칩 가운데 <b>딱 하나가 가짜</b>예요. 무게가 조금 달라요.</li>
<li>칩을 누를 때마다 <b>왼쪽 → 오른쪽 → 내려놓기</b>. 양쪽 칩 수가 같아야 저울을 달 수 있어요.</li>
<li>1단계: 칩 8~9개, 저울 2번(가짜가 무거운지 가벼운지 알려 줘요). 2단계: 칩 10~12개, 저울 4번(어느 쪽인지 몰라요).</li>
<li>찾았으면 <b>답하기</b> → 칩 고르기. 답은 단계마다 한 번, 틀리면 실패예요.</li>
<li>두 단계를 <b>3분</b> 안에 풀면 성공. 힌트는 한 번(아직 가짜일 수 있는 칩만 남겨 보여 줘요).</li></ol>`,
  intro:{kick:'PUZZLE 07',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">가짜 칩 저울</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방입니다. 이번 퍼즐은 가짜 칩 저울입니다.'},
    {art:`<div class="scale-demo">${scSvg([],[],0)}<div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i>${i}</i>`).join('')}</div></div>`,line:'칩 가운데 딱 하나가 가짜입니다. 무게가 조금 다릅니다.',memo:'눈으로는 구별할 수 없습니다. 양팔 저울만 쓸 수 있습니다.'},
    {art:`<div class="scale-demo">${scSvg([0,1,2],[3,4,5],1)}<div class="scale-rec"><span>①</span><b>1 2 3</b><em>&gt;</em><b>4 5 6</b></div></div>`,line:'양쪽에 같은 수의 칩을 올리면 무거운 쪽으로 기웁니다.',memo:'칩을 한 번 누르면 왼쪽, 두 번 누르면 오른쪽, 세 번 누르면 내려옵니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 칩 8~9개 · 저울 2번</span>›<span>2단계 칩 10~12개 · 저울 4번</span></div><div class="tlb">제한 3분 · 답은 한 번 · 힌트 1회</div></div>`,line:'두 단계를 3분 안에 찾으면 재도전 성공입니다.',memo:'1단계는 가짜가 무거운지 가벼운지 알려 드립니다. 2단계는 알려 드리지 않습니다.'},
    {art:`<div class="scale-demo"><div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i class="${i<4?'':'scale-dk'}">${i}</i>`).join('')}</div></div>`,line:'답은 단계마다 한 번뿐입니다. 틀리면 실패입니다.',memo:'힌트를 누르면 아직 가짜일 수 있는 칩만 남겨 보여 드립니다.'},
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">셋으로 나눠라</div><div class="ts">기울면 그쪽 · 평형이면 남은 쪽</div><div class="ln2"></div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.scale-demo{display:flex;flex-direction:column;align-items:center;gap:10px;width:min(300px,100%)}
.scale-dchips{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;width:100%}
.scale-dchips i{aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:13px;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c)}
.scale-dchips i.scale-dk{opacity:.22}
.scale-st{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 2px 2px}
.scale-lv{font-size:12.5px;color:var(--mu);font-weight:700;white-space:nowrap}
.scale-tg{font-size:13px;color:var(--mu);font-weight:700;white-space:nowrap}.scale-tg b{font-size:18px;color:var(--gold2);margin:0 2px}
.scale-dir{text-align:center;font-size:12.5px;font-weight:800;color:var(--gold2);letter-spacing:.02em}
.scale-svg{display:block;width:100%;max-width:300px;margin:0 auto;overflow:visible}
.scale-svg line,.scale-post{stroke:#8a7a5a;stroke-width:2;fill:none}
.scale-beam line{stroke:var(--gold2);stroke-width:5;stroke-linecap:round}.scale-beam circle{fill:var(--gold)}
.scale-beam,.scale-pan{transform-origin:150px 40px;transition:transform .7s cubic-bezier(.3,1.4,.5,1)}
.scale-pan path{fill:#211c13;stroke:var(--gold);stroke-width:1.5}.scale-pan path.scale-pr{stroke:#e0566f}
.scale-pan text{fill:var(--gold2);font-size:13px;font-weight:900}
.scale-res{text-align:center;font-size:13px;font-weight:800;min-height:18px;color:var(--mu)}.scale-res b{color:var(--gold2)}
.scale-chips{display:grid;grid-template-columns:repeat(6,minmax(0,46px));gap:6px;justify-content:center;margin-top:6px}
.scale-c{aspect-ratio:1;min-width:0;padding:0;border-radius:50%;border:2px solid transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;font-size:16px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c);position:relative;box-shadow:0 2px 0 rgba(0,0,0,.4)}
.scale-c small{font-size:11px;font-weight:900;padding:0 3px;border-radius:4px;background:#111;color:var(--gold2);line-height:1.3}
.scale-c.scale-l{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.scale-c.scale-r{border-color:#e0566f;box-shadow:0 0 0 2px rgba(224,86,111,.35)}.scale-c.scale-r small{color:#e0566f}
.scale-c.scale-dk{opacity:.25}
.scale-c.scale-pick{border-color:var(--grn);box-shadow:0 0 0 3px var(--grn)}
.scale-recs{display:flex;flex-direction:column;gap:3px;margin-top:8px;min-height:18px}
.scale-rec{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mu)}
.scale-rec span{flex:none;color:var(--gold)}.scale-rec b{font-weight:800;color:#d8ceb8}.scale-rec em{font-style:normal;font-weight:900;color:var(--gold2);font-size:14px}
.scale-talk{margin-top:8px}.scale-talk .talk{height:auto;min-height:50px;justify-content:center}.scale-talk .ln:not(:last-child){display:none}
.scale-clear .scale-c.scale-pick{animation:scale-glow 1s 2}
.scale-hot{border-radius:12px;animation:scale-hot 1s infinite}
@keyframes scale-glow{50%{box-shadow:0 0 0 5px var(--grn),0 0 18px var(--grn)}}
@keyframes scale-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}`,
  async play(ctx){
    const S=scNew(ctx.R),N=S.st.length;let left=SC_T,hints=1,showC=false,lock=true,over=false,fin=null,pos=[],mode='weigh',pick=-1,last=null;
    ctx.body.innerHTML=`<div class="scale-st"><span class="scale-lv"></span><span class="scale-tg"></span></div><div class="scale-dir"></div><div class="scale-box"></div><div class="scale-res"></div><div class="scale-chips"></div><div class="scale-recs"></div><div class="scale-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),chips=q('.scale-chips');
    q('.scale-talk').appendChild(ctx.talk);
    const P=()=>S.st[Math.min(S.k,N-1)];
    const tick=()=>ctx.pill(`${Math.min(S.k+1,N)}/${N} · ${mmss(Math.max(0,left))}`);
    const side=c=>pos.map((v,i)=>v===c?i:-1).filter(i=>i>=0);
    const draw=()=>{const p=P(),L=side(1),R=side(2),cur=L.length||R.length,cand=showC?new Map(scCands(p).map(c=>[c.i,c])):null;
      const k=p.w-p.log.length;q('.scale-lv').textContent=`${S.k+1}단계 · 칩 ${p.n}개`;q('.scale-tg').innerHTML=k?`저울 <b>${k}</b>번 남음`:'저울 끝';q('.scale-dir').textContent=scDirTx(p);
      q('.scale-box').innerHTML=cur||!last?scSvg(L,R,null):scSvg(last.L,last.R,last.r);
      q('.scale-res').innerHTML=mode==='ans'?'가짜라고 생각하는 칩을 누르세요':cur?`왼쪽 ${L.length}개 · 오른쪽 ${R.length}개`:last?`<b>${SC_RES[last.r]}</b>`:'칩을 눌러 저울에 올리세요';
      chips.innerHTML=Array.from({length:p.n},(x,i)=>{const c=cand&&cand.get(i),dk=cand&&!c,mark=pos[i]===1?'왼':pos[i]===2?'오':c&&!p.known?(c.h&&c.l?'':c.h?'↑':'↓'):'';
        return`<button class="scale-c${pos[i]===1?' scale-l':pos[i]===2?' scale-r':''}${dk?' scale-dk':''}${i===pick?' scale-pick':''}" data-i="${i}" aria-label="${i+1}번 칩${pos[i]===1?' 왼쪽':pos[i]===2?' 오른쪽':''}${dk?' 진짜':''}">${i+1}${mark?`<small>${mark}</small>`:''}</button>`}).join('');
      q('.scale-recs').innerHTML=p.log.map((x,j)=>`<div class="scale-rec"><span>${'①②③④'[j]}</span><b>${x.L.map(i=>i+1).join(' ')}</b><em>${SC_SYM[x.r]}</em><b>${x.R.map(i=>i+1).join(' ')}</b></div>`).join('');
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);
      if(mode==='ans'){b('no').disabled=lock;b('ok').disabled=lock||pick<0;b('ok').textContent=pick<0?'칩을 고르세요':`${pick+1}번이 가짜`}
      else{b('hint').disabled=lock||!hints;b('hint').textContent=hints?'힌트 1':'힌트 끝';b('ans').disabled=lock;
        b('go').disabled=lock||!k||!L.length||L.length!==R.length}};
    const barW=()=>{mode='weigh';pick=-1;ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="ans">답하기</button><button class="btn" data-a="go">저울 달기</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('hint').onclick=useHint;b('ans').onclick=toAns;b('go').onclick=weigh;draw()};
    const barA=()=>{mode='ans';pick=-1;ctx.bar.innerHTML='<button class="btn ghost" data-a="no">취소</button><button class="btn" data-a="ok">칩을 고르세요</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('no').onclick=barW;b('ok').onclick=answer;draw()};
    const tap=i=>{if(lock)return;if(mode==='ans'){pick=i;draw();return}pos[i]=((pos[i]||0)+1)%3;draw()};
    const weigh=()=>{const p=P(),L=side(1),R=side(2);if(lock)return;
      if(!L.length||L.length!==R.length){ctx.say(null,'양쪽에 같은 수의 칩을 올리십시오.');return}
      const r=scWeigh(p,L,R);if(r==null)return;last=p.log[p.log.length-1];pos=[];draw();
      const k=p.w-p.log.length;ctx.say(null,`${SC_RES[r]}.${k?` 저울은 ${k}번 남았습니다.`:' 저울을 다 썼습니다. 답하기를 누르십시오.'}`)};
    const toAns=()=>{if(lock)return;pos=[];barA();ctx.say(null,'가짜라고 생각하는 칩을 누르고, 아래 단추로 정하십시오.')};
    const useHint=()=>{if(lock||!hints)return;hints=0;showC=true;draw();
      const c=scCands(P()).length;ctx.say(null,`힌트입니다. 아직 가짜일 수 있는 칩은 ${c}개입니다. 흐린 칩은 진짜입니다.`)};
    const answer=async()=>{const p=P();if(lock||pick<0)return;lock=true;draw();
      if(!scCheck(p,pick)){S.miss++;over=true;ctx.say(null,`아닙니다. 가짜는 ${p.fake+1}번이었습니다.`);fin(false);return}
      chips.classList.add('scale-clear');
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?`${pick+1}번이 가짜 · 다음은 칩 ${S.st[1].n}개`:`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,`정답입니다. ${pick+1}번이 가짜입니다.`);
      await ctx.wait(1700);chips.classList.remove('scale-clear');S.k++;
      if(S.k<N){pos=[];last=null;showC=false;lock=false;tick();barW();stageSay()}else{over=true;fin(true)}};
    const stageSay=()=>{const p=P();ctx.say(null,`${S.k+1}단계, 칩 ${p.n}개입니다. ${p.known?(p.dir>0?'가짜는 더 무겁습니다':'가짜는 더 가볍습니다'):'가짜가 무거운지 가벼운지는 모릅니다'}. 저울은 ${p.w}번입니다.`)};
    chips.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tap(+t.dataset.i)};
    barW();tick();
    ctx.card({kick:'PUZZLE 07',big:'가짜 칩 저울',sm:'두 단계 · 제한 3분'});
    await ctx.wait(1900);
    lock=false;draw();stageSay();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.wait(1000);if(over)return;left--;tick();
        if(left===10){chips.classList.add('scale-hot');ctx.say(null,'10초 남았습니다.')}
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 1단계는 수가 다른 저울을 먼저 눌러 본 뒤 최선 수로, 2단계는 힌트를 쓰고 최선 수로 푼다
        const step=()=>ctx.wait(250);
        await step();tap(0);tap(1);tap(1);tap(2);await step();weigh();await step();tap(0);tap(0);tap(1);tap(2);tap(2); // 왼쪽은 두 번, 오른쪽은 한 번 더 누르면 내려옴
        for(let k=0;k<N&&!over;k++){while(lock&&!over)await ctx.wait(200);if(over)break;
          if(S.k===1){await step();useHint()}
          for(let b;(b=scBest(P(),ctx.R));){for(const i of b.L){await step();tap(i)}for(const i of b.R){await step();tap(i);tap(i)}await step();weigh()}
          await step();toAns();await step();tap(scCands(P())[0].i);await step();await answer()}
      })();
    });
    ctx.bar.innerHTML='';chips.classList.remove('scale-hot');
    const why=S.miss?'답이 틀렸습니다':'시간이 다 됐습니다';
    if(!ok)ctx.flash('실패','bad',why);
    if(ok)ctx.say(null,'두 단계를 모두 풀었습니다. 재도전 성공입니다.');else if(!S.miss)ctx.say(null,why+'.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?Math.max(0,left):0},unit:'초',
      mine:[['푼 단계',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?Math.max(0,left):0}초`],['쓴 저울',`${S.st.reduce((a,p)=>a+p.log.length,0)}번`],['힌트',hints?'안 씀':'1회']],
      note:ok?'':S.k?`${Math.min(S.k,N)}단계까지 풀었습니다. 다음엔 풀 수 있습니다.`:why+'. 다음엔 풀 수 있습니다.'});
  }
});
})();
