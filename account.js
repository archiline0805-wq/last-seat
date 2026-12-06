// 계정: 아이디·비밀번호로 가입·로그인하면 내 기록(전적·게임별·서바이벌)을 계정 saves/{uid}에 올려 폰·PC에서 이어 한다.
// 손님은 지금처럼 이 기기에만 저장. github.io 주소나 ?fb 붙인 주소에서만 켠다(파일로 여는 화면 시험엔 안 뜬다)

// CORE START
const ACC_KEYS=['lastseat_rec','lastseat_games','lastseat_surv_rec','lastseat_surv'];
// 이 기기 기록 L과 계정 기록 R({키:저장 글}) 합치기. R은 바깥에서 온 값이라 하나하나 검사한다.
// 판·우승 수는 큰 쪽, 최고 순위는 작은 쪽(0=없음): 같은 기록이 두 번 더해지지 않는다. 하던 서바이벌은 이 기기 것이 없을 때만 가져온다
function accMerge(L,R,gameIds){
  const obj=s=>{try{const o=JSON.parse(s);return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}};
  const n=v=>Number.isInteger(v)&&v>=0&&v<1e6?v:0;
  const mx=(a,b,ks,best)=>Object.fromEntries(ks.map(k=>{const x=n(a&&a[k]),y=n(b&&b[k]);return[k,k===best?(x&&y?Math.min(x,y):x||y):Math.max(x,y)]}));
  const A=obj(L.lastseat_games),B=obj(R.lastseat_games),g={};
  for(const id of new Set([...Object.keys(A),...Object.keys(B)]))if(gameIds.includes(id))g[id]=mx(A[id],B[id],['p','w','b'],'b');
  const sv=typeof L.lastseat_surv==='string'&&L.lastseat_surv!=='null'?L.lastseat_surv:typeof R.lastseat_surv==='string'&&R.lastseat_surv.length<15000?R.lastseat_surv:null;
  return{lastseat_rec:JSON.stringify(mx(obj(L.lastseat_rec),obj(R.lastseat_rec),['plays','wins','best'],'best')),
    lastseat_games:JSON.stringify(g),
    lastseat_surv_rec:JSON.stringify(mx(obj(L.lastseat_surv_rec),obj(R.lastseat_surv_rec),['p','w','b'],'b')),
    lastseat_surv:sv};
}
// CORE END

(()=>{
if(!/github\.io$/.test(location.hostname)&&!/[?&]fb\b/.test(location.search))return;
// apiKey는 비밀번호가 아니라 이 프로젝트 이름표(누구나 볼 수 있음). 읽고 쓰는 권한은 Firestore 보안 규칙(firestore.rules)이 막는다
const FB={apiKey:'AIzaSyDmCfjMQlzAbezrb6C77NvJK617oOwbCb4',authDomain:'last-seat-dd243.firebaseapp.com',projectId:'last-seat-dd243',storageBucket:'last-seat-dd243.firebasestorage.app',messagingSenderId:'122487906860',appId:'1:122487906860:web:6b672eafc0944da624a789'};
// 아이디는 메일 모양으로 바꿔 Firebase 비밀번호 로그인에 쓴다. 비밀번호는 Firebase가 보관하고 이 게임엔 남지 않는다
const ID_RE=/^[a-z0-9]{4,12}$/,idMail=id=>id+'@last-seat-dd243.firebaseapp.com';
let fa=null,db=null,uid='',me='',sent='',mode='in';
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const local=()=>Object.fromEntries(ACC_KEYS.map(k=>[k,get(k)]));
const accErr=e=>{const c=e&&e.code||'';return /already-in-use/.test(c)?'이미 있는 아이디예요. 다른 아이디를 쓰거나 로그인해 주세요'
  :/invalid-credential|invalid-login|wrong-password|user-not-found|invalid-email/.test(c)?'아이디나 비밀번호가 맞지 않아요'
  :/weak-password|password-does-not-meet/.test(c)?'비밀번호는 6자 이상으로 해 주세요'
  :/too-many-requests/.test(c)?'여러 번 틀려서 잠시 막혔어요. 조금 뒤 다시 해 주세요'
  :/network/.test(c)?'인터넷 연결을 확인해 주세요':'지금은 안 돼요. 조금 뒤 다시 해 주세요'};

document.head.insertAdjacentHTML('beforeend',`<style>
.acct{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);font-size:13px;color:var(--mu)}
.acct .btn{flex:none;padding:8px 12px;font-size:13px}
.acf label{display:block;margin-top:10px;font-size:13px;color:var(--mu)}
.acf input{display:block;width:100%;margin-top:4px;padding:11px 12px;border-radius:10px;border:1px solid var(--line);background:#0b0b0f;color:var(--tx);font-size:16px}
.acf input:focus{outline:2px solid var(--gold);outline-offset:1px}
.acf small{display:block;margin-top:8px;font-size:12px;line-height:1.5;color:var(--mu)}.acf .err{color:var(--red)}
.box .acx .btn{margin-top:0}</style>`);
$('#lobby .hero').insertAdjacentHTML('afterend','<div class="acct"><span id="acTx" role="status"></span><button class="btn ghost" id="acBtn" type="button">로그인 · 가입</button></div>');
function ui(msg){$('#acTx').textContent=msg||(uid?`아이디 ${me} · 기록이 계정에 저장돼요`:'손님 · 기록이 이 기기에만 저장돼요');$('#acBtn').textContent=uid?'내 계정':'로그인 · 가입'}

// 바뀐 기록만 계정에 쓴다(15초마다·화면을 떠날 때). 같은 글이면 안 쓴다 → 무료 한도 아낌
function push(){
  const d=JSON.stringify(local());
  if(!uid||d===sent||d.length>20000)return Promise.resolve();// shortcut: 2만 자 넘으면 안 올림, 기록 종류가 늘면 나눠 저장
  sent=d;return db.doc('saves/'+uid).set({d,t:firebase.firestore.FieldValue.serverTimestamp()}).catch(()=>{sent=''});
}
// 로그인되면 계정 기록을 먼저 읽어 합친 뒤에만 올린다. 못 읽으면 덮어쓰지 않게 연결하지 않는다
async function useAcc(u){
  uid='';sent='';
  if(!u||u.isAnonymous){me='';return ui()}
  me=(u.email||'').split('@')[0];ui('계정 기록을 불러오는 중…');
  try{
    const s=await db.doc('saves/'+u.uid).get(),r=s.exists&&typeof s.data().d==='string'?JSON.parse(s.data().d):{};
    const m=accMerge(local(),r&&typeof r==='object'?r:{},PLAN.map(x=>x.id));for(const k of ACC_KEYS)put(k,m[k]);
  }catch(e){return ui('계정에 연결하지 못했어요 · 이 기기에만 저장돼요 · 다시 열면 연결돼요')}
  uid=u.uid;ui();push();
  if(!$('#lobby').hidden)lobby();
}
function open(m){
  mode=m;
  if(m==='me')return openDlg(`<h3>내 계정</h3><p class="mu">아이디 <b>${esc(me)}</b>로 로그인 중이에요. 다른 기기에서 이 아이디로 로그인하면 기록이 이어져요.</p><button class="btn" data-close>닫기</button><div class="two acx"><button class="btn ghost" data-ac="out">로그아웃</button><button class="btn ghost" data-ac="del">계정 삭제</button></div>`);
  if(m==='del')return openDlg(`<h3>계정을 지울까요?</h3><p class="mu">계정과 계정에 저장된 기록이 지워지고 되돌릴 수 없어요. 이 기기의 기록은 남아요.</p><button class="btn" data-ac="del2">계정 지우기</button><button class="btn ghost" data-close style="margin-top:8px">그만두기</button>`);
  const up=m==='up';
  openDlg(`<h3>${up?'가입하기':'로그인'}</h3><p class="mu">${up?'지금 이 기기의 기록이 그대로 계정에 올라가요.':'로그인하면 이 기기 기록과 합쳐서 폰과 PC 어디서든 이어져요.'}</p>
<form class="acf" novalidate><label>아이디<input name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="12" placeholder="영어 소문자·숫자 4~12자"></label>
<label>비밀번호<input name="password" type="password" autocomplete="${up?'new-password':'current-password'}" maxlength="64" placeholder="6자 이상"></label>
${up?'<small>비밀번호를 잊으면 찾을 수 없어요. 게임에 남는 건 아이디와 게임 기록뿐이고, 비밀번호는 구글 Firebase가 암호로 보관해요.</small>':''}<small class="err" role="alert"></small>
<button class="btn" type="submit">${up?'가입하기':'로그인'}</button></form>
<div class="two acx"><button class="btn ghost" data-ac="${up?'in':'up'}">${up?'계정 있어요':'처음이에요'}</button><button class="btn ghost" data-close>닫기</button></div>`);
  $('#box input').focus();
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('#acBtn,[data-ac]');if(!t)return;const a=t.dataset.ac;
  if(t.id==='acBtn'){if(fa)open(uid?'me':'in');return}
  if(a==='in'||a==='up'||a==='del')return open(a);
  t.disabled=true;
  if(a==='out'){
    // 마지막 기록을 계정에 쓰고 끊은 뒤, 이 기기는 손님 기록(0)부터. 다음 사람이 로그인해도 섞이지 않게
    await push();uid='';try{await fa.signOut()}catch(x){}
    for(const k of ACC_KEYS)put(k,null);closeDlg();lobby();
  }else if(a==='del2'){
    const u=fa.currentUser,keep=uid;uid='';
    try{await db.doc('saves/'+u.uid).delete();await u.delete();closeDlg()}
    catch(x){uid=keep;sent='';openDlg(`<h3>지금은 못 지웠어요</h3><p class="mu">${/recent-login/.test(x&&x.code)?'보안을 위해 로그아웃한 뒤 다시 로그인하고 지워 주세요.':'인터넷 연결을 확인하고 다시 해 주세요.'}</p><button class="btn" data-close>확인</button>`)}
  }
});
document.addEventListener('submit',async e=>{
  const f=e.target.closest('.acf');if(!f)return;e.preventDefault();
  // 바깥에서 들어오는 글이라 모양을 먼저 검사한다
  const id=f.querySelector('[name=username]').value.trim().toLowerCase(),pw=f.querySelector('[name=password]').value,b=f.querySelector('[type=submit]'),err=s=>{f.querySelector('.err').textContent=s};
  if(!ID_RE.test(id))return err('아이디는 영어 소문자·숫자 4~12자로 해 주세요');
  if(pw.length<6||pw.length>64)return err('비밀번호는 6~64자로 해 주세요');
  if(!fa)return err('아직 연결 중이에요. 잠시 뒤 다시 눌러 주세요');
  b.disabled=true;b.textContent='잠시만요…';err('');
  try{await(mode==='up'?fa.createUserWithEmailAndPassword(idMail(id),pw):fa.signInWithEmailAndPassword(idMail(id),pw));closeDlg()}
  catch(x){err(accErr(x));b.disabled=false;b.textContent=mode==='up'?'가입하기':'로그인'}
});
ui();
const V='https://www.gstatic.com/firebasejs/12.6.0/',ld=u=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=V+u;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
(async()=>{try{
  await ld('firebase-app-compat.js');await Promise.all([ld('firebase-auth-compat.js'),ld('firebase-firestore-compat.js')]);
  const app=firebase.initializeApp(FB);fa=app.auth();db=app.firestore();fa.onAuthStateChanged(useAcc);
  setInterval(push,15000);document.addEventListener('visibilitychange',()=>{if(document.hidden)push()});
}catch(e){ui('계정에 연결하지 못했어요 · 이 기기에만 저장돼요');$('#acBtn').hidden=true}})();
})();
