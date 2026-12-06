(()=>{
// CORE START — 틀린 그림 찾기 규칙(화면과 상관없음, sim/spot.test.js가 이 구간을 읽는다)
// 그림은 240×150 좌표의 SVG 글자로 만든다(문서 안 씀). 대결장 방: 벽 소품 3개, 조명, 의자 2개, 테이블과 그 위 소품 3개, 화분
const SP_W=240,SP_H=150,SP_N=5,SP_T=180,SP_PEN=5,SP_BOT=.65,SP_PAD=6,SP_MIN=17; // 다른 곳 5, 제한 3분, 틀리면 5초 감점, 누르는 곳 최소 34×34
const SP_PAL={lamp:['#c9a45c','#d23a48','#4f9e6e','#4f86c6'],frame:['#8a6a3a','#c9a45c','#8a2a38','#3a6a9a'],clock:['#c9a45c','#d23a48','#4f86c6','#4f9e6e'],
  plaque:['#c9a45c','#e8e2d0','#e0574d','#7fbcd0'],table:['#1f5a3a','#6a1f2e','#1f3d66'],chair:['#9a6a32','#d23a48','#4f86c6','#4f9e6e'],
  chips:['#d23a48','#4f86c6','#c9a45c','#4f9e6e'],glass:['#b0303f','#e0b050','#7fbcd0'],plant:['#9a5a3a','#4f86c6','#c9a45c','#d8d0c0']};
const SP_SUIT=['♠︎','♥︎','♣︎','♦︎'],SP_PIC=['moon','sun','none'];
const SP_KIND={lamp:['color','gone'],frame:['pic','color'],clock:['time','color'],plaque:['num','color'],table:['color'],chair:['color','gone'],
  chips:['count','color','gone'],card:['suit','gone'],glass:['color','gone'],plant:['count','color','gone']};
const SP_BG='<rect width="240" height="150" fill="#1c1820"/><path d="M60 0V90M180 0V90" stroke="#241f29" stroke-width="2"/><rect y="90" width="240" height="6" fill="#2e2619"/><rect y="96" width="240" height="54" fill="#2a2018"/><path d="M0 112H240M0 130H240" stroke="#32271d"/><ellipse cx="120" cy="134" rx="78" ry="12" fill="#3a1d26" stroke="#5a2d38"/>';
// 시드로 방 꾸미기(그리는 차례대로)
function spScene(R){
  const pick=k=>SP_PAL[k][Math.floor(R()*SP_PAL[k].length)];
  const big=shuffle([[40,46],[206,50]],R),small=shuffle([big[1],[172,26]],R),tx=shuffle([100,120,140],R),chairC=pick('chair');
  return[
    {k:'frame',x:big[0][0],y:big[0][1],c:pick('frame'),pic:SP_PIC[Math.floor(R()*3)]},
    {k:'clock',x:small[0][0],y:small[0][1],c:pick('clock'),h:Math.floor(R()*12),m:Math.floor(R()*12)},
    {k:'plaque',x:small[1][0],y:small[1][1],c:pick('plaque'),n:1+Math.floor(R()*9)},
    {k:'lamp',x:112+Math.floor(R()*17),c:pick('lamp')},
    {k:'chair',x:62,side:-1,c:chairC},{k:'chair',x:178,side:1,c:chairC},
    {k:'table',c:pick('table')},
    {k:'chips',x:tx[0],y:110,c:pick('chips'),n:2+Math.floor(R()*3)},
    {k:'card',x:tx[1],y:111,s:Math.floor(R()*4)},
    {k:'glass',x:tx[2],y:110,c:pick('glass')},
    {k:'plant',x:R()<.5?18:222,c:pick('plant'),n:3+Math.floor(R()*3)},
  ];
}
function spBox(o){const{x,y}=o;return{lamp:[x-15,0,x+15,31],frame:[x-18,y-14,x+18,y+14],clock:[x-13,y-13,x+13,y+13],plaque:[x-14,y-8,x+14,y+8],
  table:[80,103,160,142],chair:[x-12,86,x+12,134],chips:[x-7,y-16,x+7,y+3],card:[x-6,y-15,x+6,y+1],glass:[x-5,y-16,x+5,y],plant:[x-16,97,x+16,140]}[o.k]}
// 누르는 칸: 그림 상자에 여유를 더하고, 너무 작으면 최소 크기로
function spHitBox(o){const b=spBox(o),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,w=Math.max((b[2]-b[0])/2+SP_PAD,SP_MIN),h=Math.max((b[3]-b[1])/2+SP_PAD,SP_MIN);return[cx-w,cy-h,cx+w,cy+h]}
const spOvl=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
function spDiff(o,R){
  const d={...o},ty=SP_KIND[o.k],t=ty[Math.floor(R()*ty.length)],other=(a,v)=>{const b=a.filter(x=>x!==v);return b[Math.floor(R()*b.length)]};
  if(t==='gone')d.gone=1;else if(t==='color')d.c=other(SP_PAL[o.k],o.c);else if(t==='pic')d.pic=other(SP_PIC,o.pic);
  else if(t==='time')d.h=(o.h+3+Math.floor(R()*7))%12;else if(t==='num')d.n=other([1,2,3,4,5,6,7,8,9],o.n);
  else if(t==='suit')d.s=(o.s+1)%4;else if(t==='count')d.n=o.n+(o.n<=(o.k==='chips'?3:4)?2:-2);
  return[d,t];
}
// 위 그림 A, 아래 그림 B(다른 곳 5개). 다른 곳끼리 누르는 칸이 겹치지 않게 고른다
function spNew(R){
  const A=spScene(R),diffs=[];
  for(const i of shuffle([...A.keys()],R)){if(diffs.length===SP_N)break;const box=spHitBox(A[i]);if(!diffs.some(d=>spOvl(d.box,box)))diffs.push({i,box})}
  const B=A.map(o=>({...o}));
  for(const d of diffs){const[o,t]=spDiff(A[d.i],R);B[d.i]=o;d.t=t;d.cx=(d.box[0]+d.box[2])/2;d.cy=(d.box[1]+d.box[3])/2}
  return{A,B,diffs,found:[]};
}
// 누르기(그림 좌표): hit(새로 찾음) · again(이미 찾은 곳) · miss(같은 곳, 감점) · bad(그림 밖)
function spTap(P,x,y){
  if(!(x>=0&&x<=SP_W&&y>=0&&y<=SP_H))return{r:'bad'};
  const inb=d=>x>=d.box[0]&&x<=d.box[2]&&y>=d.box[1]&&y<=d.box[3];
  const j=P.diffs.findIndex((d,k)=>!P.found.includes(k)&&inb(d));
  if(j>=0){P.found.push(j);return{r:'hit',j}}
  return{r:P.diffs.some(inb)?'again':'miss'};
}
function spObj(o){if(o.gone)return'';const{x,y,c}=o;switch(o.k){
  case'lamp':return`<path d="M${x} 0V14" stroke="#8a7a5a"/><path d="M${x-14} 29L${x-30} 62H${x+30}L${x+14} 29Z" fill="#fff3c4" opacity=".045"/><path d="M${x-14} 29L${x-6} 14H${x+6}L${x+14} 29Z" fill="${c}"/><ellipse cx="${x}" cy="29.5" rx="6" ry="2.5" fill="#fff3c4"/>`;
  case'frame':return`<rect x="${x-18}" y="${y-14}" width="36" height="28" rx="1.5" fill="${c}"/><rect x="${x-14}" y="${y-10}" width="28" height="20" fill="#1a2733"/>${o.pic==='moon'?`<circle cx="${x+6}" cy="${y-4}" r="3.5" fill="#f3e6b0"/>`:o.pic==='sun'?`<circle cx="${x-5}" cy="${y-3}" r="4.5" fill="#ee8c5a"/>`:''}<path d="M${x-14} ${y+10}L${x-6} ${y+2}L${x} ${y+6}L${x+7} ${y}L${x+14} ${y+7}V${y+10}Z" fill="#35574a"/>`;
  case'clock':{const a=(v,l)=>[x+l*Math.sin(v*Math.PI/6),y-l*Math.cos(v*Math.PI/6)].map(n=>n.toFixed(1)),[hx,hy]=a(o.h+o.m/12,6),[mx,my]=a(o.m,9);
    return`<circle cx="${x}" cy="${y}" r="12" fill="#efe6cf" stroke="${c}" stroke-width="2.5"/><path d="M${x} ${y}L${hx} ${hy}" stroke="#222" stroke-width="2.2" stroke-linecap="round"/><path d="M${x} ${y}L${mx} ${my}" stroke="#222" stroke-width="1.2" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="1.3" fill="#222"/>`}
  case'plaque':return`<rect x="${x-14}" y="${y-8}" width="28" height="16" rx="2" fill="#15130f" stroke="${c}" stroke-width="1.5"/><text x="${x}" y="${y+3.5}" text-anchor="middle" font-size="10" font-weight="700" font-family="sans-serif" fill="${c}">No.${o.n}</text>`;
  case'table':return`<path d="M92 114V138M148 114V138M106 118V142M134 118V142" stroke="#3a2a1a" stroke-width="3"/><ellipse cx="120" cy="112" rx="40" ry="9" fill="${c}" stroke="#8a6a32" stroke-width="2.5"/>`;
  case'chair':return`<path d="M${x-10} 115V134M${x+10} 115V134" stroke="${c}" stroke-width="2.5"/><rect x="${o.side<0?x-12:x+7}" y="86" width="5" height="29" rx="2" fill="${c}"/><rect x="${x-12}" y="110" width="24" height="5" rx="1.5" fill="${c}"/>`;
  case'chips':return Array.from({length:o.n},(_,i)=>`<ellipse cx="${x}" cy="${(y-i*3.2).toFixed(1)}" rx="7" ry="2.6" fill="${c}" stroke="#fff" stroke-width=".7" stroke-dasharray="2 2"/>`).join('');
  case'card':return`<rect x="${x-6}" y="${y-15}" width="12" height="16" rx="1.5" fill="#f4efe2"/><text x="${x}" y="${y-3.5}" text-anchor="middle" font-size="10" font-family="sans-serif" fill="${o.s%2?'#d23a48':'#1a1a1a'}">${SP_SUIT[o.s]}</text>`;
  case'glass':return`<path d="M${x-4.3} ${y-9}H${x+4.3}L${x+3.5} ${y}H${x-3.5}Z" fill="${c}"/><path d="M${x-5} ${y-16}H${x+5}L${x+3.5} ${y}H${x-3.5}Z" fill="#ffffff18" stroke="#d8d4cc" stroke-width=".8"/>`;
  case'plant':{let s='';for(let i=0;i<o.n;i++){const a=-55+i*110/(o.n-1),r=a*Math.PI/180,cx=(x+Math.sin(r)*9).toFixed(1),cy=(116-Math.cos(r)*9).toFixed(1);
      s+=`<ellipse cx="${cx}" cy="${cy}" rx="3" ry="9" transform="rotate(${a.toFixed(0)} ${cx} ${cy})" fill="#3f8a55"/>`}
    return s+`<path d="M${x-8} 124H${x+8}L${x+6} 140H${x-6}Z" fill="${c}"/>`}
}return''}
const spSim=R=>({solved:R()<SP_BOT}); // 봇이 혼자 풀 확률
const EXPORT={SP_W,SP_H,SP_N,SP_T,SP_PEN,SP_BOT,SP_MIN,spScene,spBox,spHitBox,spOvl,spDiff,spNew,spTap,spObj,spSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const ring=(d,col,cls='')=>`<ellipse cx="${d.cx}" cy="${d.cy}" rx="${(d.box[2]-d.box[0])/2-2}" ry="${(d.box[3]-d.box[1])/2-2}" fill="none" stroke="${col}" stroke-width="2.5"${cls?` class="${cls}"`:''}/>`;
const cross=([x,y])=>`<path d="M${x-6} ${y-6}L${x+6} ${y+6}M${x+6} ${y-6}L${x-6} ${y+6}" stroke="#e0574d" stroke-width="3" stroke-linecap="round"/>`;
const scene=(O,mk='')=>`<svg viewBox="0 0 ${SP_W} ${SP_H}" aria-hidden="true">${SP_BG}${O.map(spObj).join('')}<g class="spot-mk">${mk}</g></svg>`;
const DEMO=spNew(rng(20261206));

LS.register({
  id:'spot',title:'틀린 그림 찾기',cat:'puzzle',players:1,range:[1,1],
  sim:spSim,
  desc:'대결장 그림 두 장에서 다른 곳 다섯 군데 찾기.',
  rules:`<ol><li>위아래 그림은 거의 같지만 <b>다른 곳이 5군데</b> 있어요.</li>
<li>다른 곳을 찾으면 위든 아래든 그 자리를 눌러요. 초록 동그라미가 그려져요.</li>
<li>같은 곳을 누르면 <b>5초가 깎여요</b>.</li>
<li><b>3분</b> 안에 5군데를 모두 찾으면 성공이에요.</li>
<li>힌트는 한 번, 다른 곳 하나를 잠깐 비춰 줘요.</li></ol>`,
  intro:{kick:'PUZZLE 06',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 06</div><div class="tt serif">틀린 그림 찾기</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 여섯 번째 퍼즐을 소개하겠습니다.'},
    {art:`<div class="spot-iart">${scene(DEMO.A)}${scene(DEMO.B)}</div>`,line:'두 그림은 거의 같습니다. 다른 곳이 다섯 군데 있습니다.',memo:'위 그림이든 아래 그림이든 눌러도 됩니다.'},
    {art:`<div class="spot-iart">${scene(DEMO.B,ring(DEMO.diffs[0],'#5bbf8a')+cross([DEMO.A.find(o=>o.k==='plant').x<120?220:20,128]))}<div class="tl"><span style="color:var(--grn)">찾음 ○</span><span style="color:var(--red)">헛손질 −5초</span></div></div>`,line:'다른 곳을 누르면 동그라미가 그려집니다.',memo:'같은 곳을 누르면 5초가 깎입니다. 넉넉히 눌러도 됩니다.'},
    {art:`<div class="tlw"><div class="tl"><span>제한 3분</span><span>힌트 1회</span></div><div class="tlb">다섯 곳을 모두 찾으면 성공</div></div>`,line:'3분 안에 다섯 곳을 모두 찾으면 재도전 성공입니다.',memo:'힌트는 한 번, 다른 곳 하나를 잠깐 비춰 드립니다.'},
    {art:`<div class="tlw"><div class="spot-dots spot-big">${'<i></i>'.repeat(5)}</div><div class="kick">FIND 5</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.spot-iart{display:grid;gap:8px;justify-items:center}
.spot-iart svg{display:block;width:210px;height:auto;border:1px solid var(--line);border-radius:8px}
.spot-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:2px 2px 8px;min-height:22px}
.spot-msg{font-size:13px;font-weight:700;color:var(--gold2);min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spot-msg.spot-bad{color:var(--red)}
.spot-dots{display:flex;gap:5px;flex:none}
.spot-dots i{width:12px;height:12px;border-radius:50%;border:1.5px solid var(--gold)}
.spot-dots i.spot-got{background:var(--grn);border-color:var(--grn)}
.spot-dots.spot-big i{width:22px;height:22px;animation:fin .4s backwards}
.spot-pic{display:block;width:100%;max-width:calc((100vh - 214px)*.8);margin:0 auto 8px;padding:0;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#000;line-height:0;cursor:crosshair}
.spot-pic svg{display:block;width:100%;height:auto}
.spot-done .spot-pic{border-color:var(--grn)}
.spot-hot .spot-pic{animation:spot-hot 1s infinite}
@keyframes spot-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red)}}
.spot-hint{animation:spot-blink .45s infinite alternate}
@keyframes spot-blink{to{opacity:.15}}`,
  async play(ctx){
    const P=spNew(ctx.R);let left=SP_T,hints=1,lock=true,over=false,fin=null,hintJ=-1,wrong=0;const xs=[];
    ctx.body.innerHTML=`<div class="spot-hd"><span class="spot-msg"></span><span class="spot-dots"></span></div><div class="spot-pics">${[P.A,P.B].map((O,p)=>`<button class="spot-pic" aria-label="${p?'아래':'위'} 그림">${scene(O)}</button>`).join('')}</div>`;
    const q=s=>ctx.body.querySelector(s),mk=[...ctx.body.querySelectorAll('.spot-mk')];
    // 마지막 10초는 그림 테두리가 빨갛게 깜빡임(헛손질 −5초로 들어와도)
    const tick=()=>{ctx.pill(`${P.found.length}/${SP_N} · ${mmss(left)}`);const h=left<=10&&!over,pics=q('.spot-pics');
      if(h&&!pics.classList.contains('spot-hot')&&left>0)msg('10초 남았습니다.',1);pics.classList.toggle('spot-hot',h)};
    const msg=(t,bad)=>{const m=q('.spot-msg');m.textContent=t;m.classList.toggle('spot-bad',!!bad)};
    const draw=()=>{q('.spot-dots').innerHTML=P.diffs.map((d,j)=>`<i class="${P.found.includes(j)?'spot-got':''}"></i>`).join('');
      const s=P.found.map(j=>ring(P.diffs[j],'#5bbf8a')).join('')+(hintJ>=0&&!P.found.includes(hintJ)?ring(P.diffs[hintJ],'#ecd29a','spot-hint'):'')+xs.map(cross).join('');
      for(const g of mk)g.innerHTML=s;
      const hb=ctx.bar.firstChild;if(hb){hb.disabled=lock||!hints;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const lose=()=>{if(over)return;over=true;lock=true;tick();draw();ctx.flash('실패','bad','시간이 다 됐습니다');fin(false)};
    const tapAt=async(x,y)=>{if(lock)return;const t=spTap(P,x,y);
      if(t.r==='hit'){if(t.j===hintJ)hintJ=-1;tick();draw();
        if(P.found.length===SP_N){lock=true;over=true;tick();q('.spot-pics').classList.add('spot-done');draw();msg('다섯 곳을 모두 찾았습니다!');ctx.flash('성공','good',`${mmss(left)} 남기고 찾았습니다`);fin(true)}
        else msg(`찾았습니다. ${SP_N-P.found.length}곳 남았습니다.`)}
      else if(t.r==='miss'){wrong++;left=Math.max(0,left-SP_PEN);tick();xs.push([x,y]);draw();msg(`거기는 같습니다. ${SP_PEN}초 감점.`,1);
        if(left<=0)return lose();
        await ctx.wait(700);xs.shift();if(!over)draw()}};
    const useHint=async()=>{if(lock||!hints)return;hints=0;hintJ=P.diffs.findIndex((d,j)=>!P.found.includes(j));draw();msg('힌트입니다. 빛나는 곳을 보십시오.');
      await ctx.wait(3000);hintJ=-1;if(!over)draw()};
    q('.spot-pics').onclick=e=>{const b=e.target.closest('.spot-pic');if(!b)return;const r=b.querySelector('svg').getBoundingClientRect();
      if(r.width>0)tapAt((e.clientX-r.left)/r.width*SP_W,(e.clientY-r.top)/r.height*SP_H)};
    ctx.bar.innerHTML='<button class="btn ghost">힌트 1</button>';ctx.bar.firstChild.onclick=useHint;
    draw();tick();msg('다른 곳을 찾아 누르십시오.');
    ctx.card({kick:'PUZZLE 06',big:'틀린 그림 찾기',sm:'다른 곳 5군데 · 제한 3분'});
    await ctx.wait(1900);
    lock=false;draw();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.wait(1000);if(over)return;left--;tick();if(left<=0)lose()}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 같은 곳을 한 번 눌러 감점을 보고, 힌트를 쓴 뒤 다섯 곳을 차례로 누른다
        const st=()=>ctx.wait(400);let px=5,py=5;
        find:for(let y=5;y<SP_H;y+=10)for(let x=5;x<SP_W;x+=10)if(!P.diffs.some(d=>x>=d.box[0]&&x<=d.box[2]&&y>=d.box[1]&&y<=d.box[3])){px=x;py=y;break find}
        await st();tapAt(px,py);await st();useHint();
        for(const d of P.diffs){if(over)break;await st();tapAt(d.cx,d.cy)}
      })();
    });
    ctx.bar.innerHTML='';if(!ok)msg('시간이 다 됐습니다.',1);
    await ctx.wait(1500);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['찾은 곳',`${P.found.length}/${SP_N}`],['헛손질',`${wrong}번`],['남은 시간',`${ok?left:0}초`],['힌트',hints?'안 씀':'1회']],
      note:ok?'':P.found.length?`${P.found.length}곳까지 찾았습니다. 다음엔 풀 수 있습니다.`:'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();
