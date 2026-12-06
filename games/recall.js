(()=>{
// CORE START — 순간 기억 규칙(화면과 상관없음, sim/recall.test.js가 이 구간을 읽는다)
const RC_SYM=[['♠︎','#e8e2d0'],['♥︎','#e0574d'],['♦︎','#ee8c5a'],['♣︎','#5bbf8a'],['★','#ecd29a'],['●','#7fbcd0']];
const RC_LEN=[5,6,7],RC_SHOW=[3000,3500,4500],RC_LIVES=2,RC_T=120,RC_BOT=.6; // 단계별 길이·보여 주는 시간, 목숨, 제한 2분(8개는 보통 사람 기억 폭 7개 안팎을 넘어 7개까지)
// 같은 기호가 세 번 연달아 나오지 않게 뽑는다
function rcSeq(R,len){const s=[];while(s.length<len){const k=Math.floor(R()*RC_SYM.length);if(s.length>1&&s[s.length-1]===k&&s[s.length-2]===k)continue;s.push(k)}return s}
function rcNew(R){return{R,stage:0,lives:RC_LIVES,seq:rcSeq(R,RC_LEN[0]),pos:0}}
// 누르기 결과: ok(다음 칸) · stage(단계 통과) · clear(다 풂) · miss(목숨 하나 쓰고 새 순서) · fail · bad(무시)
function rcTap(S,k){
  if(!Number.isInteger(k)||k<0||k>=RC_SYM.length||S.stage>=RC_LEN.length||S.lives<0)return'bad';
  if(S.seq[S.pos]!==k){S.lives--;if(S.lives<0)return'fail';S.seq=rcSeq(S.R,RC_LEN[S.stage]);S.pos=0;return'miss'}
  S.pos++;if(S.pos<S.seq.length)return'ok';
  S.stage++;if(S.stage>=RC_LEN.length)return'clear';S.seq=rcSeq(S.R,RC_LEN[S.stage]);S.pos=0;return'stage';
}
const rcSim=R=>({solved:R()<RC_BOT}); // 봇이 혼자 풀 확률
const EXPORT={RC_SYM,RC_LEN,RC_SHOW,RC_LIVES,RC_T,RC_BOT,rcSeq,rcNew,rcTap,rcSim};
// CORE END

const sym=k=>`<span style="color:${RC_SYM[k][1]}">${RC_SYM[k][0]}</span>`,mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 칸 줄: anim이면 하나씩 나타남(보여 줄 때만), fit이면 좁은 화면에서 줄어듦
const row=(ks,cls=[],anim=1,fit)=>`<div class="recall-slots${anim?' recall-anim':''}" style="grid-template-columns:repeat(${ks.length},${fit?'minmax(0,40px)':'40px'})">${ks.map((k,i)=>`<i class="${cls[i]||''}"${anim?` style="animation-delay:${i*90}ms"`:''}>${k==null?'':sym(k)}</i>`).join('')}</div>`;

LS.register({
  id:'recall',title:'순간 기억',cat:'puzzle',players:1,range:[1,1],
  sim:rcSim,
  desc:'잠깐 보인 기호 순서를 그대로 누르기. 세 단계.',
  rules:`<ol><li>기호 몇 개가 <b>잠깐</b>(3~4.5초) 보였다가 사라져요.</li>
<li>본 순서 그대로 아래 단추를 눌러요.</li>
<li>5개 → 6개 → 7개, 세 단계를 다 맞히면 성공이에요.</li>
<li>틀리면 <b>목숨</b> 하나를 쓰고 그 단계를 새 순서로 다시 해요. 목숨은 2개, 없을 때 틀리면 실패.</li>
<li>제한 시간 <b>2분</b>. '다시 보기'(힌트)는 한 번 쓸 수 있어요.</li></ol>`,
  intro:{kick:'PUZZLE 07',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">순간 기억</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 일곱 번째 퍼즐을 소개하겠습니다.'},
    {art:row([4,1,1,3,0]),line:'기호 몇 개가 잠깐 나타납니다. 순서를 기억하십시오.',memo:'보여 주는 시간은 3초 남짓입니다.'},
    {art:`<div class="tlw">${row([4,1,null,null,null],['recall-good','recall-good','recall-now'])}<div class="recall-mpad">${[0,1,2,3,4,5].map(sym).map(s=>`<i>${s}</i>`).join('')}</div></div>`,line:'기호가 사라지면 본 순서대로 누르십시오.',memo:'아래 여섯 단추 중에서 고릅니다.'},
    {art:`<div class="tlw"><div class="tl"><span>5개</span>›<span>6개</span>›<span>7개</span></div><div class="tlb">목숨 2 · 다시 보기 1회 · 제한 2분</div></div>`,line:'세 단계로 길어집니다. 틀리면 그 단계를 새 순서로 다시 합니다.',memo:'틀릴 때마다 목숨이 하나 줄고, 목숨 없이 틀리면 실패입니다.'},
    {art:row([0,1,2,3,4,5]),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.recall-hd{display:flex;justify-content:space-between;align-items:center;margin:4px 2px 8px;font-size:12.5px;color:var(--mu);font-weight:700}
.recall-hd b{color:var(--gold2);font-size:15px}
.recall-lf{display:inline-block;width:11px;height:11px;border-radius:50%;background:var(--red);margin-left:5px;vertical-align:-1px;box-shadow:0 0 6px var(--red)}
.recall-lf.recall-off{background:transparent;border:1px solid #5a5650;box-shadow:none}
.recall-last{color:var(--red);animation:recall-blink 1s infinite}
.recall-pad.recall-hot{border-radius:14px;animation:recall-hot 1s infinite}
@keyframes recall-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes recall-blink{50%{opacity:.45}}
.recall-msg{text-align:center;font-size:14px;font-weight:800;color:var(--gold2);height:20px}
.recall-tm{height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin:6px 24px 12px;overflow:hidden}
.recall-tm i{display:block;height:100%;background:var(--gold);transform-origin:left;animation:recall-shrink linear forwards}
.recall-slots{display:grid;gap:5px;justify-content:center;margin-bottom:14px}
.recall-slots i{height:50px;border-radius:10px;border:1px solid var(--line);background:#121216;display:grid;place-items:center;font-style:normal;font-size:26px;line-height:1;min-width:0}
.recall-anim i{animation:fin .3s backwards}
.recall-slots i.recall-now{border:2px solid var(--gold2)}
.recall-slots i.recall-good{border-color:rgba(91,191,138,.7)}
.recall-slots i.recall-bad{border:2px solid var(--red);animation:shake .4s}
.recall-slots i.recall-dim{opacity:.4}
.recall-pad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.recall-pad button{height:58px;border-radius:12px;border:1px solid var(--line);background:linear-gradient(180deg,#1a1a20,#111115);font-size:30px;line-height:1;padding:0}
.recall-pad button:disabled{opacity:.35}
.recall-pad button:not(:disabled):active{transform:scale(.96)}
.recall-mpad{display:grid;grid-template-columns:repeat(3,52px);gap:6px}
.recall-mpad i{height:42px;border-radius:10px;border:1px solid var(--line);display:grid;place-items:center;font-style:normal;font-size:22px}
.recall-talk{margin-top:12px}.recall-talk .talk{height:auto;min-height:56px;justify-content:center}.recall-talk .ln:not(:last-child){display:none}
@keyframes recall-shrink{to{transform:scaleX(0)}}`,
  async play(ctx){
    const S=rcNew(ctx.R),NS=RC_LEN.length;let left=RC_T,hints=1,phase='wait',over=false,rsv=null,miss=null,showMs=0,tried=false;
    ctx.body.innerHTML=`<div class="recall-hd"><span class="recall-lv"></span><span class="recall-lives"></span></div><div class="recall-msg"></div><div class="recall-tm"></div><div class="recall-row"></div><div class="recall-pad">${RC_SYM.map((s,k)=>`<button data-s="${k}" aria-label="${['스페이드','하트','다이아','클로버','별','동그라미'][k]}">${sym(k)}</button>`).join('')}</div><div class="recall-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),pad=q('.recall-pad');
    q('.recall-talk').appendChild(ctx.talk);
    const tick=()=>ctx.pill(`${Math.min(S.stage+1,NS)}/${NS} · ${mmss(left)}`);
    const draw=()=>{const st=Math.min(S.stage,NS-1);tick();
      q('.recall-lv').innerHTML=`<b>${st+1}</b>/${NS}단계 · ${RC_LEN[st]}개`;
      q('.recall-lives').innerHTML=(S.lives?'목숨':'<span class="recall-last">마지막 기회</span>')+Array.from({length:RC_LIVES},(_,i)=>`<i class="recall-lf${i<S.lives?'':' recall-off'}"></i>`).join('');
      let ks,cls;
      if(miss){ks=miss.seq;cls=ks.map((k,i)=>i<miss.pos?'recall-good':i===miss.pos?'recall-bad':'recall-dim');if(miss.pos<ks.length)ks=ks.map((k,i)=>i===miss.pos?miss.k:k)}
      else if(phase==='show'||phase==='peek'){ks=S.seq;cls=[]}
      else{ks=S.seq.map((k,i)=>i<S.pos?k:null);cls=ks.map((k,i)=>i<S.pos?'recall-good':i===S.pos&&phase==='in'?'recall-now':'')}
      q('.recall-row').innerHTML=row(ks,cls,phase==='show',1);
      q('.recall-msg').textContent=phase==='show'?'외우십시오':phase==='peek'?'다시 보기':phase==='in'?`순서대로 누르십시오 (${S.pos}/${S.seq.length})`:'';
      q('.recall-tm').innerHTML=phase==='show'||phase==='peek'?`<i style="animation-duration:${showMs}ms"></i>`:'';
      for(const b of pad.children)b.disabled=phase!=='in';
      const hb=ctx.bar.firstChild;if(hb){hb.disabled=phase!=='in'||!hints;hb.textContent=hints?'다시 보기 1':'다시 보기 끝'}
    };
    const tap=k=>{if(phase!=='in')return;const old={seq:S.seq.slice(),pos:S.pos},r=rcTap(S,k);
      if(r==='bad')return;if(r==='ok'){draw();return}
      phase='wait';miss=r==='miss'||r==='fail'?{...old,k}:{seq:old.seq,pos:old.seq.length};draw();if(rsv)rsv(r)};
    const useHint=async()=>{if(phase!=='in'||!hints)return;hints=0;phase='peek';showMs=1500;draw();ctx.say(null,'한 번 더 보여 드립니다.');
      await ctx.wait(1500);if(phase==='peek'){phase='in';draw()}};
    pad.onclick=e=>{const t=e.target.closest('button[data-s]');if(t)tap(+t.dataset.s)};
    ctx.bar.innerHTML='<button class="btn ghost">다시 보기 1</button>';ctx.bar.firstChild.onclick=useHint;
    draw();tick();
    ctx.card({kick:'PUZZLE 07',big:'순간 기억',sm:'5개 → 6개 → 7개 · 제한 2분'});
    await ctx.wait(1900);
    (async()=>{while(!over){await ctx.wait(1000);if(over)return;left--;tick();
      if(left===10){pad.classList.add('recall-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 단추 판이 빨갛게 깜빡임
      if(left<=0){over=true;phase='wait';draw();if(rsv)rsv('time')}}})();
    const autoStage=async()=>{ // 자동 시험: 1단계 첫 판은 세 번째에서 일부러 틀리고, 2단계는 중간에 다시 보기를 쓴다
      const s=S.stage,first=!tried;tried=true;
      for(let i=0;!over&&phase==='in';i++){await ctx.wait(220);if(phase!=='in')break;
        if(s===0&&first&&i===2){tap((S.seq[S.pos]+1)%RC_SYM.length);break}
        if(s===1&&i===2&&hints){await useHint();continue}
        tap(S.seq[S.pos])}
    };
    let r='time';
    while(!over){
      ctx.say(null,`${S.stage+1}단계, 기호 ${S.seq.length}개입니다. 잘 보십시오.`);
      phase='show';showMs=RC_SHOW[S.stage];draw();
      await ctx.wait(showMs);if(over)break;
      phase='in';draw();
      if(ctx.auto)autoStage();
      r=await new Promise(res=>rsv=res);rsv=null;
      if(r!=='miss'&&r!=='stage')break;
      ctx.flash(r==='miss'?'틀렸습니다':'정답',r==='miss'?'bad':'good',r==='miss'?(S.lives?`남은 목숨 ${S.lives}개`:'이제 마지막 기회'):`${S.stage+1}단계로`);
      ctx.say(null,r==='miss'?'틀렸습니다. 목숨 하나를 쓰고 새 순서로 다시 합니다.':'정답입니다! 다음 단계로 갑니다.');
      await ctx.wait(r==='miss'?2000:1600);miss=null; // 다음 장면이 대사를 덮기 전 읽을 틈(0.9초+글자당 0.04초)
    }
    over=true;const ok=r==='clear';pad.classList.remove('recall-hot');
    ctx.flash(ok?'성공':'실패',ok?'good':'bad',ok?`${mmss(left)} 남기고 풀었습니다`:r==='fail'?'목숨을 다 썼습니다':'시간이 다 됐습니다');
    ctx.say(null,ok?'세 단계를 모두 맞혔습니다. 재도전 성공입니다.':r==='fail'?'목숨을 다 썼습니다.':'시간이 다 됐습니다.');
    ctx.bar.innerHTML='';
    await ctx.wait(1500);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['통과 단계',`${Math.min(S.stage,NS)}/${NS}`],['남은 목숨',Math.max(0,S.lives)],['남은 시간',`${ok?left:0}초`],['다시 보기',hints?'안 씀':'1회']],
      note:ok?'':r==='fail'?'목숨을 다 썼습니다. 다음엔 풀 수 있습니다.':'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();
