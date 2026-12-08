/* ┌─────────────────────────────────────────────────────────
   │ 부스 게임 4종 대전 (001 할 일 피하기 · 002 스트레스 뿅망치 · 003 쿵야 온 더 스테이지 · 004 기묘한 양파실험)
   │ 게임 본체는 부스 버전 그대로 (src/booth/booth.js = BOOTH, make_booth.py 로 가져옴)
   │ · 4명이 같은 게임을 동시에 각자 플레이 → 개인 점수 순위 (빈 자리 · 연결 끊김은 AI)
   │ · 내 게임은 내 기기에서 바로 돌아감 (인터넷 지연 없음) → 프레임별 입력 기록을 방장에게 보냄
   │ · 다른 사람 게임은 같은 시드 + 받은 입력 기록으로 그대로 재생 (BT.DELAY 프레임 늦게) → 관전 화면도 같음
   │ · 화면: 플레이어 = 왼쪽 내 게임 크게(플레이어 색 테두리) · 오른쪽 위 내 상태 · 오른쪽 아래 다른 3명 작게
   │        관전(큰 화면 · 진행 제어) = 화면 가득 4명을 같은 크기로 나란히 + 아래에 실시간 순위 · 점수
   │ · 게임 전 연습: 플레이어마다 자기 기기에서만 도는 연습 게임 (시드 · 기록 안 보냄 · 점수 안 들어감) → 방장 · 진행 제어가 시작하면 버림
   └───────────────────────────────────────────────────────── */
/* 조절값: DELAY 다른 사람 게임 재생 지연(프레임) · SEND 입력 보내는 간격(프레임) · KEEP 한 번에 다시 보내는 최근 프레임 수(빠진 메시지 보충)
   GRACE 방장이 기다리는 여유(초, 제한 시간 뒤에도 안 끝난 기기) · STALL 기록이 빠진 채 이만큼(ms) 멈춰 있으면 다시 요청 · ASK 다시 요청 간격(ms) */
const BT={DELAY:8,SEND:6,KEEP:60,GRACE:12,STALL:1500,ASK:4000};
/* 키 → 부스 버튼 (부스와 같은 배치): 방향키 · WASD 이동 · Z X C V(또는 J K L ;) = 노랑 · 초록 · 파랑 · 빨강 · Enter = START */
const BT_KEY={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
  KeyZ:'a',KeyJ:'a',Space:'a',KeyX:'b',KeyK:'b',KeyC:'c',KeyL:'c',KeyV:'d',Semicolon:'d',Enter:'start',NumpadEnter:'start'};
const BT_KB={};
addEventListener('keydown',e=>{if(BT_KEY[e.code]){BT_KB[e.code]=1;if(typeof screen!=='undefined'&&screen==='game'&&GDEF&&GDEF.booth&&/^Key[XCV]$|^Semicolon$/.test(e.code))e.preventDefault();}if(typeof BOOTH!=='undefined')BOOTH.sfxInit();});
addEventListener('keyup',e=>{delete BT_KB[e.code];});
addEventListener('blur',()=>{for(const k in BT_KB)delete BT_KB[k];});
/* 지금 누르고 있는 버튼 (키보드 + 패드 + 터치 십자 · A) */
function btHeld(){const h={};for(const c in BT_KB)h[BT_KEY[c]]=1;
  for(const P of [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean)){const b=k=>P.buttons[k]&&P.buttons[k].pressed,ax=P.axes||[];
    if(b(12)||ax[1]<-.5)h.up=1;if(b(13)||ax[1]>.5)h.down=1;if(b(14)||ax[0]<-.5)h.left=1;if(b(15)||ax[0]>.5)h.right=1;
    if(b(0))h.a=1;if(b(1))h.b=1;if(b(3)||b(4)||b(6))h.c=1;if(b(2)||b(5)||b(7))h.d=1;if(b(9))h.start=1;}   /* 오락실 패드: 7 · 8번 버튼도 C · D */
  if(document.body.classList.contains('touch')){if(held.has(1))h.up=1;if(held.has(3))h.down=1;if(held.has(4))h.left=1;if(held.has(2))h.right=1;if($('abtn').classList.contains('on'))h.a=1;}
  return h;}
/* ---------- 방장: 진행 · 점수 모으기 · 입력 기록 중계 ---------- */
class BoothSim{
  constructor(gid,slots,ctx){this.gid=gid;this.slots=slots;this.local=ctx.local;this.f=0;this.ph='cd';this.t=CD_F;this.ev=[];this.done=false;
    this.seed=(Math.random()*1e9)|0;this.ps=[0,0,0,0];this.dn=[0,0,0,0];this.ln=['','','',''];this.p0=0;
    this.sec=BOOTH.SEC[gid];this.tm=this.sec*60;this.pd=btView();this.pd.host=this;}
  input(){}
  /* 플레이어 i 의 입력 기록 · 점수 받기 (방장 자신 · AI 는 바로, 다른 기기는 'gm' 메시지로) */
  rep(i,o){const P=this.pd;btMerge(P,i,o);if(this.fz)return;if(o.sc!=null)this.ps[i]=o.sc|0;if(o.dn)this.dn[i]=1;if(o.ln!=null)this.ln[i]=String(o.ln).slice(0,40);}
  step(){this.f++;
    if(this.ph==='cd'){if(this.t%60===0&&this.t>0)this.ev.push('beep');if(--this.t<=0){this.ph='play';this.p0=this.f;this.ev.push('go');}return;}
    if(this.ph==='end'){if(--this.t<=0)this.done=true;return;}
    const el=this.f-this.p0;this.tm=Math.max(0,this.sec*60-el);
    this.slots.forEach((s,i)=>{if(s.left)this.dn[i]=1;});   /* 연결이 끊긴 자리: 지금 점수로 끝 */
    if(this.dn.every(Boolean)||el>(this.sec+BT.GRACE)*60){this.ph='end';this.t=150;this.ev.push('win');}}
  snap(net){const S={f:this.f,ph:this.ph,t:this.t,tm:this.tm,fz:this.fz?1:0,pz:this.pz?1:0,pzc:this.pzc|0,ps:this.ps.slice(),dn:this.dn.slice(),seed:this.seed,tag:this.dn.map(v=>v?'FINISH':'')};
    if(net)S.B=this.pd.L.map((L,i)=>btPack(this.pd,i,Math.max(0,L.length-BT.KEEP)));
    return S;}
  /* 처음부터의 기록 전부 (게임 중에 들어온 관전 · 기록이 빠진 기기용) */
  full(){return{seed:this.seed,B:this.pd.L.map((L,i)=>btPack(this.pd,i,0))};}
  result(){return{ps:this.ps.slice(),lines:this.ln.slice()};}}
/* ---------- 기기마다: 게임 4개(내 것 · AI · 다른 사람 재생) ---------- */
function btView(){return{L:[[],[],[],[]],T:[[],[],[],[]],E:[null,null,null,null],acc:0,last:0,sent:0,cv:{}};}
/* 입력 기록 묶기: f0 프레임부터 · k = 입력(빠진 프레임은 null), tt = 003 시간 (앞 프레임과의 차이 · 앞이 비면 "절대값" 문자열) — t 는 메시지 종류라 쓰면 안 됨 */
function btPack(P,i,f0){const L=P.L[i],T=P.T[i],o={f0,k:L.slice(f0).map(v=>v==null?null:v)};
  if(T.length){const a=[];let pv=null;for(let j=f0;j<L.length;j++){const v=T[j];if(v==null){a.push(null);pv=null;}else{a.push(pv==null?String(v):v-pv);pv=v;}}o.tt=a;}return o;}
/* 받은 입력 기록 합치기 (프레임 번호 자리에 그대로 · 빠진 프레임(null)은 있던 값을 지우지 않음) */
function btMerge(P,i,o){if(!o||!o.k)return;const L=P.L[i],T=P.T[i];let pv=null;
  for(let j=0;j<o.k.length;j++){const f=o.f0+j;if(o.k[j]!=null)L[f]=o.k[j];
    if(o.tt){const e=o.tt[j];if(e==null){pv=null;continue;}const v=typeof e==='string'?+e:pv==null?null:pv+e;if(v!=null){T[f]=v;pv=v;}}}}
/* 자리마다 할 일: own = 내 게임 · bot = AI(방장 기기만) · ghost = 다른 사람 게임 재생 */
function btKind(i,me){const s=GAME&&GAME.slots[i];if(i===me)return'own';if(GAME&&GAME.host&&s&&s.bot&&!s.left)return'bot';return'ghost';}
function btEnsure(P,S,me){if(S.seed==null)return;if(P.seed==null)P.seed=GAME.seed!=null?GAME.seed:S.seed;if(S.seed!==P.seed)return;for(let i=0;i<4;i++){if(P.E[i])continue;const s=GAME.slots[i]||{},k=btKind(i,me);
    const quiet=k==='own'&&P.rejoin&&GAME.gid==='dance';   /* 003 에 다시 들어온 경우: 곡 없이 (곡 시계를 중간부터 맞출 수 없음) */
    P.E[i]=BOOTH.make(GAME.gid,S.seed+i*7919,{own:k==='own'&&!quiet,ch:s.ch,hi:()=>P.hi||0});P.E[i].kind=k;P.E[i].slot=i;
    if(k==='own'&&GAME.gid==='dance'&&!quiet)BOOTH.setGame(P.E[i].g);}}
/* 60분의 1초마다: 내 게임 · AI 진행 + 기록 / 다른 사람 게임은 받은 만큼 재생 */
function btTick(P,S,me){const H=GAME.host?P.host:null;
  for(let i=0;i<4;i++){const B=P.E[i];if(!B)continue;
    if(B.kind==='own'||B.kind==='bot'){
      if(B.stop||S.fz)continue;if(B.gid==='dodge'&&BOOTH.done(B)){B.stop=true;continue;}
      if(B.kind==='own'&&P.rejoin){const L=P.L[i],T=P.T[i];let n=0;   /* 다시 들어옴: 끊기기 전까지의 내 기록을 빨리 감아 재생한 뒤 이어서 플레이 */
        while(n<40&&B.f<L.length){BOOTH.step(B,L[B.f]||0,T[B.f]!=null?T[B.f]:BOOTH.clock(B));n++;}if(B.f<L.length)continue;P.rejoin=0;}
      if(S.pz)continue;   /* 일시정지: 내 게임 · AI 멈춤 (다시 들어온 기기의 빨리 감기는 그대로) */   /* S.fz: 진행자가 끝낸 판은 그 자리에서 멈춤 */   /* 001: 끝나면 멈춤 (002 · 003 · 004 는 끝 화면 움직임을 이어서) */
      const m=(B.kind==='own'?BOOTH.mask(btHeld()):BOOTH.bot(B))|BOOTH.flags(B),t=BOOTH.clock(B);
      P.L[i][B.f]=m;if(B.gid==='dance')P.T[i][B.f]=t;BOOTH.step(B,m,t);}
    else{const L=P.L[i],T=P.T[i];let n=0;const lag=L.length-BT.DELAY-B.f,max=lag>60?8:lag>20?3:1;   /* 늦어지면 빨리 감아서 따라잡음 */
      while(n<max&&B.f<L.length-BT.DELAY&&L[B.f]!=null&&(B.gid!=='dance'||T[B.f]!=null)){BOOTH.step(B,L[B.f],T[B.f]);n++;}
      btStall(P,B,i);}}
  /* 점수 · 끝 알림 · 입력 기록 보내기 */
  if(++P.sent%BT.SEND)return;
  for(let i=0;i<4;i++){const B=P.E[i];if(!B||(B.kind!=='own'&&B.kind!=='bot'))continue;
    const o=Object.assign(btPack(P,i,Math.max(0,P.L[i].length-BT.KEEP)),{sc:BOOTH.score(B),dn:BOOTH.done(B)?1:0,ln:BOOTH.line(B)});
    if(H)H.rep(i,o);else if(B.kind==='own'&&NET.role==='player')NET.send(Object.assign({t:'gm',g:GAME.gid,i,sd:P.seed},o),NET.hostId);}}
/* 기록이 중간에 빠져 재생이 멈췄으면(뒤 기록은 와 있음) 다시 요청: 방장 → 그 플레이어 기기 / 다른 기기 → 방장(전체 기록을 다시 보냄) */
function btStall(P,B,i){const L=P.L[i],hole=L[B.f]==null&&L.length>B.f+BT.DELAY+6,now=performance.now();
  if(!hole){B.hole=0;return;}if(!B.hole)B.hole=now;if(now-B.hole<BT.STALL||now-(B.ask||0)<BT.ASK||GAME.local)return;B.ask=now;
  const s=GAME.slots[i];if(GAME.host){if(s&&!s.bot&&!s.left)NET.send({t:'gm',g:GAME.gid,need:B.f},s.id);}else NET.send({t:'gm',g:GAME.gid,need:-1},NET.hostId);}
/* ---------- 그리기 ---------- */
/* 부스 게임 한 판을 자기 캔버스(224x288 x N배)에 그린 뒤 (x,y,w,h) 칸에 맞춰 옮김 */
function btBlit(P,key,B,x,y,w,h){const N=Math.max(1,Math.ceil(w/BOOTH.W*CS)),W=BOOTH.W*N,Hh=BOOTH.H*N;let c=P.cv[key];
  if(!c||c.width!==W||c.height!==Hh){c=P.cv[key]=document.createElement('canvas');c.width=W;c.height=Hh;}
  const x2=c.getContext('2d');x2.setTransform(1,0,0,1,0,0);x2.clearRect(0,0,W,Hh);x2.setTransform(N,0,0,N,0,0);x2.imageSmoothingEnabled=false;
  try{B.g.draw(x2);}catch(e){console.error(e);}
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(c,x,y,w,h);g.restore();}
/* 화면 배치 (도트 480x270) · 플레이어: 내 게임 크게(BIG) + 내 상태(ME) + 다른 3명(SM) / 관전: 4명 나란히(SPEC) */
const BT_BIG={x:7,y:7,w:200,h:257},BT_ME={x:220,y:7,w:254,h:56},BT_SM={x:220,y:72,w:82,gap:4,band:16},BT_SPEC={x:6,y:30,w:114,gap:4,band:18};
/* WAITING 점: 1 → 2 → 3 → 2 → 1 … (늘었다 줄었다) */
const btDots=f=>'.'.repeat([1,2,3,2][(f/18|0)%4]);
/* 칸에 맞는 이름 (16도트 글씨 기준, 넘치면 끝을 줄임) */
function btName(s,w){s=String(s||'');const F=pxFont(8,true,s);let t=s;while(t.length>1&&textBmp(t,F[0],F[1],'#fff').tw>w)t=t.slice(0,-1);return t.length<s.length?t.slice(0,-1)+'..':t;}
/* 자리 상태: off 연결 끊김 · fin 끝남 */
function btSt(S,i){const s=GAME.slots[i]||{};return s.left?'off':(S.dn&&S.dn[i])||S.ph==='end'?'fin':'';}
function boothDraw(gx,S,pd,me,f){const P=pd;if(!S||!GAME)return;cdBanner(S);P.hi=Math.max(0,...(S.ps||[0]));
  R(0,0,GW,GH,'#0f2a3e');
  if(GAME.host&&!P.host)P.host=GAME.sim;
  btEnsure(P,S,myIndex());
  if(GAME.gid==='dance'&&myIndex()<0&&S.ph==='play'&&!P.song&&!(GAME.intro>0)&&(P.songTry=(P.songTry||0)+1)<90)P.song=BT_SONG.on=BOOTH.watchSong();   /* 관전: 곡도 같이 (시작 1.5초 안에 준비되면) */
  /* 시작 신호 뒤부터 진행 (설명창 중 · 카운트다운 중에는 멈춘 첫 화면) */
  const now=performance.now();if(!P.last)P.last=now;const dt=Math.min(100,now-P.last);P.last=now;
  if(!(GAME.intro>0)&&(S.ph==='play'||S.ph==='end')){P.acc+=dt;while(P.acc>=1000/60){P.acc-=1000/60;btTick(P,S,myIndex());}}else P.acc=0;
  const prac=GAME.intro>0&&me>=0&&me===myIndex();   /* 연습 시간 (내 자리가 있는 플레이어만) */
  if(prac){P.pacc=(P.pacc||0)+dt;while(P.pacc>=1000/60){P.pacc-=1000/60;btPracStep(P,me);}}else{P.pacc=0;if(P.prac)btPracEnd(P,me);}
  if(me<0){btSpecDraw(P,S,f);return;}
  /* 내 게임: 크게 + 플레이어 색 3도트 테두리 (안팎 검은 선) */
  {const b=BT_BIG,c=PCOL[me],B=P.E[me];R(b.x-5,b.y-5,b.w+10,b.h+10,'#061624');R(b.x-4,b.y-4,b.w+8,b.h+8,c);R(b.x-1,b.y-1,b.w+2,b.h+2,'#061624');
    if(prac&&P.prac)btBlit(P,'big',P.prac,b.x,b.y,b.w,b.h);   /* 연습 게임 (안내는 오른쪽 설명 창 맨 위 · 게임 화면은 가리지 않음) */
    else if(B){btBlit(P,'big',B,b.x,b.y,b.w,b.h);if(BOOTH.out(B))R(b.x,b.y,b.w,b.h,'rgba(4,10,20,.6)');}else R(b.x,b.y,b.w,b.h,'#000');}   /* 001 이른 탈락: 멈춘 화면 + 딤드 */
  /* 내 상태: 이름표 + YOU · 다 끝났으면 FINISH! WAITING... (게임 화면은 가리지 않음) */
  {const o=BT_ME,c=PCOL[me],s=GAME.slots[me]||{},st=btSt(S,me);R(o.x,o.y,o.w,o.h,'rgba(6,22,36,.85)');R(o.x,o.y,4,o.h,c);
    txt((me+1)+'P',o.x+12,o.y+6,c,'left',8);K(btName(s.name,o.w-110),o.x+40,o.y+6,'#fff','left',8);
    R(o.x+o.w-46,o.y+6,40,16,MAP.yellow);txt('YOU',o.x+o.w-26,o.y+6,MAP.ink,'center',8);
    const y=o.y+32;if(S.ph==='end')txt('FINISH!',o.x+12,y,'#fff419','left',8);
    else if(st==='fin'){txt('FINISH!',o.x+12,y,'#fff419','left',8);txt('WAITING'+btDots(f),o.x+100,y,'#ffffff','left',8);}
    else if(S.ph==='play')K('플레이 중',o.x+12,y,'#7fe0ff','left',8);}
  /* 다른 3명: 이름 띠 + 게임 + 점수 (끝난 사람은 점수 아래 FINISH · 화면은 그대로 보임) */
  [0,1,2,3].filter(i=>i!==me).forEach((i,k)=>{const c=BT_SM,x=c.x+k*(c.w+c.gap);btCard(P,S,i,'s'+k,x,c.y,c.w,c.band,f);});}
/* 작은 칸 하나: 이름 띠 · 게임 · 점수 · 상태 */
function btCard(P,S,i,key,x,y,w,band,f,bare){const s=GAME.slots[i]||{},gh=Math.round(w*BOOTH.H/BOOTH.W),st=btSt(S,i);
  R(x,y,w,band,MAP.ink);R(x,y+band-2,w,2,PCOL[i]);K(btName(s.name,w-6),x+w/2,y+(band-16)/2-1,PCOL[i],'center',8);
  const B=P.E[i];if(B){btBlit(P,key,B,x,y+band,w,gh);if(BOOTH.out(B))R(x,y+band,w,gh,'rgba(4,10,20,.6)');}else R(x,y+band,w,gh,'#000');
  if(bare)return;   /* 관전 칸은 순위 · 점수를 따로 그림 */
  txt(String(S.ps?(S.ps[i]|0).toLocaleString():0),x+w/2,y+band+gh+3,'#fff','center',8);
  if(st)K(st==='off'?'연결 끊김':'FINISH',x+w/2,y+band+gh+20,st==='off'?'#ff8a8a':'#fff419','center',8);}
/* 연습 게임: 내 기기에서만 (입력 = 지금 누르는 버튼) · 끝나면 잠깐 뒤 새 판 */
function btPracStep(P,me){let B=P.prac;const now=performance.now();
  if(B&&BOOTH.done(B)){if(!B.doneAt)B.doneAt=now;if(now-B.doneAt>1800)B=null;else if(B.gid==='dodge')return;}
  if(!B){const s=GAME.slots[me]||{};B=P.prac=BOOTH.make(GAME.gid,(Math.random()*1e9)|0,{own:true,prac:true,ch:s.ch,hi:()=>0});if(GAME.gid==='dance'){BOOTH.stopSong();BOOTH.setGame(B.g);}}
  BOOTH.step(B,BOOTH.mask(btHeld())|BOOTH.flags(B),BOOTH.clock(B));}
/* 연습 끝 (본게임 시작): 연습 판을 버리고 003 곡 감시를 본게임으로 */
function btPracEnd(P,me){P.prac=null;delete P.cv.big;if(GAME.gid==='dance'){BOOTH.stopSong();const E=P.E[me];BOOTH.setGame(E?E.g:null);}}
/* 관전(큰 화면): 맨 위 게임 이름 (오른쪽 위는 진행 제어 · 메인 버튼) → 4명 나란히 (이름 띠 · 게임) → 실시간 순위 · 점수 → 맨 아래 게임 순서 · 남은 시간 */
function btSpecDraw(P,S,f){const M=GAME.match,ps=S.ps||[0,0,0,0];
  if(!(GAME.intro>0))K(BT_INFO_T[GAME.gid]||'',8,6,'#fff419','left',8);   /* 설명창 동안은 설명창 제목이 있고, 위 줄은 진행 제어 버튼 자리 */
  {const sec=Math.max(0,Math.ceil((S.tm||0)/60)),tm=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`,warn=S.ph==='play'&&sec<=10&&(f>>4)&1;
    K((M?`게임 ${M.i+1} / ${M.n}  ·  `:'')+'남은 시간 '+tm,GW/2,250,warn?'#ff8a8a':'#ffffff','center',8);}
  for(let i=0;i<4;i++){const c=BT_SPEC,x=c.x+i*(c.w+c.gap),gh=Math.round(c.w*BOOTH.H/BOOTH.W),y=c.y+c.band+gh+4,rk=1+ps.filter(v=>v>(ps[i]|0)).length,st=btSt(S,i);
    btCard(P,S,i,'v'+i,x,c.y,c.w,c.band,f,true);
    R(x,y,c.w,36,MAP.ink);R(x,y,c.w,2,PCOL[i]);
    txt(rk+'위',x+5,y+3,rk===1&&ps[i]>0?'#fff419':'#ffffff','left',16,true);
    if(st){K(st==='off'?'연결 끊김':'FINISH',x+c.w-5,y+2,st==='off'?'#ff8a8a':'#fff419','right',8);txt((ps[i]|0).toLocaleString(),x+c.w-5,y+18,'#ffffff','right',8);}   /* 상태는 칸 안 (맨 아래 줄과 겹치지 않게) */
    else txt((ps[i]|0).toLocaleString(),x+c.w-5,y+12,'#ffffff','right',8);}}
/* 게임마다 설명 — 설명창: [게임 방법] 조작 · 승리조건 · 주의 / [기믹] 그림 · 이름 · 하는 일 (부스 게임 코드 · 밸런스 표 값 그대로)
   same: false = "어떤 쿵야를 골라도 히트박스 · 능력은 모두 같아요" 를 넣지 않음 (고른 쿵야가 나오지 않는 게임) · ic = 부스 도트 그림(BOOTH.icon) */
const BT_INFO={
  dodge:{title:'할 일 피하기',ctrl:['<b>◀ ▶</b> 좌우 이동','<b>아무 버튼</b> = 대시 (보는 쪽으로 휙)'],win:'60초 동안 점수 1위!',
    caution:['목숨 3개 · 다 닳으면 그 자리에서 끝 (그때 점수로 순위)'],
    gim:[{ic:'bag',n:'크고 작은 할 일',d:'맞으면 목숨 -1 · 큰 할 일(자루)은 폭이 넓음 · 오래 버틸수록 점수가 계속 오름'},
      {n:'SPEED UP',d:'7초마다 더 빨리 · 더 많이 떨어짐 (30초부터는 그대로)'},
      {ic:'drop',n:'긴급 (빨강)',d:'! 예고 뒤 그 자리로 아주 빠르게 떨어짐'},
      {ic:'zig',n:'카톡 (노랑)',d:'좌우로 흔들리며 떨어짐'},
      {n:'할 일 비',d:'가로 한 줄로 쏟아짐 · 빈칸 하나로 빠져나가기'},
      {ic:'storm',n:'업무 폭탄 경보',d:'24초마다 사이렌 → 3초 동안 쏟아짐 → 끝나면 "퇴근!" +1000'},
      {ic:'snack',n:'간식',d:'먹으면 +500'},
      {ic:'umb',n:'휴가 파라솔',d:'3초 무적 · 머리 위에서 튕겨 낸 할 일마다 +200'},
      {ic:'soju',n:'쏘즙',d:'목숨 +1 (최대 4개)'},
      {n:'아슬 콤보',d:'아슬아슬하게 피할수록 보너스 ↑ · 10번 연속이면 "신들린 회피!" +2000'},
      {n:'마지막 목숨',d:'목숨이 1개 남으면 점수 2배'}],
    hint:'<span class="kk">◀</span><span class="kk">▶</span> 이동 · 아무 버튼 = 대시'},
  whack:{title:'스트레스 뿅망치',same:false,ctrl:['<b>Z</b> 위 · <b>X</b> 오른쪽 · <b>C</b> 왼쪽 · <b>V</b> 아래','가운데는 <b>Z + X</b> 같이!'],win:'60초 동안 점수 1위!',
    caution:['헛방 · 놓치면 콤보가 끊김'],
    gim:[{ic:'yk',n:'양파쿵야',d:'+100 · 가운데 냄비는 2배 · 연속으로 잡을수록(콤보) 최대 2배'},
      {ic:'gold',n:'황금 쿵야',d:'+500 · 금방 숨으니 빨리!'},
      {ic:'clock',n:'슬로우 쿵야 (시계)',d:'잡으면 3초 동안 슬로모션 — 쿵야가 천천히 나오고 천천히 숨음'},
      {ic:'fake',n:'가짜 양파 (보라 잎)',d:'때리면 -300 · 0.5초 동안 못 때림'},
      {n:'쿵야 러시',d:'25초부터 5초 동안 두 마리씩 · 황금 쿵야가 자주 나옴'},
      {ic:'yk',n:'대왕 쿵야',d:'50초에 등장 · 5초 안에 아무 버튼 50번 연타 → +3000 (못 하면 점수 없이 도망)'},
      {n:'마지막 10초',d:'점수 2배 (대왕 쿵야도 2배)'},
      {n:'STRESS 게이지',d:'잡을수록 내려가는 연출 (점수와 상관없음)'}],
    hint:'<span class="kk">Z</span> 위 <span class="kk">X</span> 오른쪽 <span class="kk">C</span> 왼쪽 <span class="kk">V</span> 아래 · 가운데 Z+X'},
  dance:{title:'쿵야 온 더 스테이지',ctrl:['<b>Z X C V</b> 커맨드를 <b>왼쪽부터 순서대로</b>','게이지가 끝까지 차기 전에 입력!'],win:'곡이 끝날 때 점수 1위!',
    caution:['하트가 다 닳으면 그 자리에서 끝 (그때 점수로 순위)'],
    gim:[{ic:'btn',n:'판정',d:'게이지가 덜 찼을 때 끝낼수록 PERFECT → GREAT → COOL · 다 못 넣으면 MISS'},
      {ic:'btnD',n:'틀리면',d:'그 마디 커맨드를 처음부터 다시 · 2번 이상 틀리면 BAD'},
      {n:'연속 보너스',d:'PERFECT 연속(x2, x3 ...) · COOL 이상 연속(콤보)일수록 점수 ↑ · 커맨드가 길수록 점수 ↑'},
      {n:'CHANCE',d:'8마디마다 · 커맨드 1개 더 · 점수 2배'},
      {n:'FREE STYLE',d:'곡 중간 2마디 · 아무 버튼이나 연타 = 보너스 (실패 없음)'},
      {n:'FINISH',d:'마지막 마디 · 가장 긴 커맨드 · PERFECT/GREAT 면 +5000'},
      {n:'하트 게이지',d:'MISS · BAD 에 줄고, 맞는 버튼을 누를 때마다 조금씩 참'}],
    hint:'<span class="kk">Z</span><span class="kk">X</span><span class="kk">C</span><span class="kk">V</span> 커맨드를 순서대로'},
  grow:{title:'기묘한 양파실험',same:false,ctrl:['<b>Z X</b> 번갈아 마구 연타!','같은 버튼을 연속으로 누르면 안 쳐줌'],win:'30초 동안 귀를 가장 높이 키운 사람 1위! (점수 = 높이)',
    caution:[],
    gim:[{ic:'onion',n:'좋은말',d:'번갈아 누를 때마다 귀가 자라고 높이(m)가 올라감'},
      {n:'나쁜말 모드',d:'약 6초마다 3초 동안 · 귀는 안 자라고 아래 반박 게이지가 계속 밀림 → 연타로 밀어내기'},
      {n:'밀리면',d:'게이지가 나쁜말 쪽이면 귀가 줄어듦 · 끝까지 밀어내면 "반박!" 보너스'},
      {n:'불꽃 연타',d:'1초에 14번 이상 번갈아 누르면 1.5배로 자람'},
      {n:'마지막 10초',d:'2배로 자람'},
      {n:'높이',d:'텃밭 → 하늘 → 구름 위 → 성층권 → 우주 · 랜드마크를 지날 때마다 "돌파!"'}],
    hint:'<span class="kk">Z</span><span class="kk">X</span> 번갈아 연타'}};
const BT_INFO_T={};for(const k in BT_INFO)BT_INFO_T[k]=BT_INFO[k].title;
['dodge','whack','dance','grow'].forEach((id,n)=>{const I=BT_INFO[id];
  regGame({id,title:I.title,icon:'①②③④'[n],booth:true,ctrl:I.ctrl,gim:I.gim,same:I.same,caution:I.caution,win:I.win,desc:I.win,
    controls:{dir:'hold',a:true,label:'부스 버튼',hint:I.hint},   /* 터치 기기: 십자 패드 + A 버튼 (입력은 btHeld 가 직접 읽음) */
    bgm:id!=='dance',   /* 003 은 게임 곡 */
    newSim:(s,c)=>new BoothSim(id,s,c),newView:btView,
    applyDelta(P,S){if(S&&S.seed!=null&&P.seed!=null&&S.seed!==P.seed)return;if(S&&S.B)S.B.forEach((o,i)=>{if(i!==myIndex()||P.rejoin)btMerge(P,i,o);});},   /* 내 기록은 내 것이 원본 (다시 들어온 직후만 방장 기록을 받음) */
    full:true,applyFull(P,F){if(F&&F.seed!=null&&P.seed!=null&&F.seed!==P.seed)return;if(F&&F.B)F.B.forEach((o,i)=>{if(i!==myIndex()||P.rejoin)btMerge(P,i,o);});},
    prep:()=>null,   /* 무대용 코어의 입력 전송은 쓰지 않음 */
    /* 'gm' 메시지: 방장 = 플레이어 기록 받기 · 전체 기록 다시 요청(need -1) 받으면 F 로 다시 보냄 / 플레이어 = 방장이 빠진 부분(need 프레임부터)을 요청하면 다시 보냄 */
    onMsg(o,sim){if(o.sd!=null&&GAME.seed!=null&&o.sd!==GAME.seed)return;   /* 다시 시작하기 전 판의 메시지 */
      if(sim){if(o.need!=null){const now=performance.now();if(now-(sim.fullAt||0)>2000){sim.fullAt=now;sendFull();}return;}
        const i=o.i|0,s=sim.slots[i];if(!s||s.bot||s.id!==o.from)return;sim.rep(i,o);return;}
      const me=myIndex(),P=GAME.pd,B=P&&P.E[me];if(o.need==null||o.need<0||o.from!==NET.hostId||!B||B.kind!=='own')return;
      NET.send(Object.assign({t:'gm',g:GAME.gid,i:me,sd:P.seed},btPack(P,me,Math.max(0,Math.min(o.need,P.L[me].length)))),NET.hostId);},
    draw:boothDraw});});
/* 게임 화면을 떠나면 003 곡 정지 (내 게임 곡은 DN_SND 감시가, 관전 곡은 여기서) */
const BT_SONG={on:false};
setInterval(()=>{if(typeof BOOTH==='undefined')return;const on=screen==='game'&&GAME&&GDEF&&GDEF.booth&&GAME.gid==='dance';if(!on){BOOTH.setGame(null);if(BT_SONG.on){BT_SONG.on=false;BOOTH.stopSong();}}},300);
