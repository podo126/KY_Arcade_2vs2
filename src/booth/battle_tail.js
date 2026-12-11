/* ===== 무대용 대전 연결부 (make_booth.py 가 BOOTH 끝에 붙임 · 이 파일은 직접 고쳐도 됨) =====
   한 게임 인스턴스 = B {gid, g(부스 게임), rng(시드 난수), f(진행한 프레임 수), own(내 게임: 소리 · 곡)}
   · 모든 기기에서 같은 시드 + 같은 프레임별 입력 → 같은 화면 (다른 사람 게임은 입력 기록을 받아 그대로 재생)
   · 게임 안의 Math.random 은 update 동안만 시드 난수로 바꿔 끼움 (그리기의 반짝이 같은 장식은 그냥 난수) */
const BAT_CLS={dodge:Dodge,whack:Whack,dance:Dance,grow:Sprout};
/* 무대용: 플레이 중 위 띠의 HI(하이스코어) 숨김 — 부스 hudBar 는 hi 가 null 이면 HI 를 그리지 않음 */
{const hb=hudBar;hudBar=(g,W,o)=>hb(g,W,Object.assign({},o,{hi:null}));}/* 한 판 길이(초): 001 은 대전용 제한 시간 · 002 · 004 는 게임 안 제한 시간 · 003 은 곡 길이 */
/* 003 무대용 곡 길이: 29마디(120 BPM → 58초 · 12/10) — 곡 파일은 44마디 그대로, 29마디째에서 끝냄 (커맨드 25마디 = 29 - 카운트 2 - 여운 2 · 난이도 표 turns 와 같음) */
DN_SONG.bars=19;   /* 12/11: 커맨드 15마디 = 19 - 카운트 2 - 여운 2 (38초) */
const BAT_SEC={dodge:30,   /* 12/11: 001 60초 → 30초 */
  whack:DV('whack','time'),grow:DV('grow','time'),dance:Math.ceil(DN_SONG.bars*4*60/DN_SONG.bpm)};
function batRng(seed){let s=seed|0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
/* 진짜 난수: 소리(효과음 잡음 · 곡) 같은 내 기기에서만 하는 일은 시드 난수를 쓰면 안 됨 → 다른 기기 재생과 난수 순서가 어긋나 장애물이 달라짐 */
const BAT_RAND=Math.random;
function realRand(fn){const r=Math.random;Math.random=BAT_RAND;try{return fn();}finally{Math.random=r;}}
/* 003 곡 · 효과음(DN_SND)도 내 기기에서만 → 진짜 난수로 */
for(const k of Object.keys(DN_SND))if(typeof DN_SND[k]==='function'){const f=DN_SND[k];DN_SND[k]=function(...a){return realRand(()=>f.apply(this,a));};}
function seeded(B,fn){const r=Math.random;Math.random=B.rng;try{return fn();}finally{Math.random=r;}}
/* 입력 한 프레임 = 9비트 (KEYS 순서: 위 아래 왼 오 a b c d start) + BAT_SONG(003 이 곡을 트는 중: 시간이 튀어도 보정 안 함) */
const BAT_SONG=512;
function batMask(h){let m=0;for(let i=0;i<KEYS.length;i++)if(h&&h[KEYS[i]])m|=1<<i;return m;}
function batHeld(m){const h={};for(let i=0;i<KEYS.length;i++)if(m>>i&1)h[KEYS[i]]=1;return h;}
/* 게임 만들기: o = {own 내 게임(소리 · 003 곡), ch 캐릭터, hi() HUD 의 HI 값} → 설명창 · READY 없이 바로 시작 전 화면 */
function batMake(gid,seed,o){const B={gid,rng:batRng(seed),f:0,started:false,own:!!o.own,prac:!!o.prac,I:mkIn()};
  if(o.demo){B.demo=true;const G=B.g=new BAT_CLS[gid]({hi:()=>0,bgmRate:()=>{},sfx:()=>{},mouse:null},true,{ch:o.ch||'yk'});if(gid==='dance')G.drawHelp=()=>{};return B;}   /* 관전 설명창: 부스 메인 미리보기(데모 · 자동 플레이 · 소리 없음) 그대로 */
  if(gid==='dance')try{DN_SND.init();}catch(e){}   /* 소리 장치는 시드 밖에서 먼저 (처음 한 번 쓰는 난수가 기기마다 달라지지 않게) */
  const api={hi:o.hi||(()=>0),bgmRate:()=>{},sfx:B.own?n=>realRand(()=>SFX.play(n)):o.watch?n=>realRand(()=>batWSfx(n)):()=>{},mouse:null};   /* watch = 관전 화면: 4명 효과음을 작게 */
  const G=B.g=seeded(B,()=>new BAT_CLS[gid](api,false,{ch:o.ch||'yk'}));
  if(gid==='dance'){if(!B.own)G.snd=false;B.now0=Dance.prototype.now.bind(G);G.drawHelp=()=>{};}   /* 003: 시작 전에는 무대만 (설명창 없음) */
  else{G.state='play';if(gid==='dodge'){G.ban={t:0,txt:''};G.cheer.go=()=>{};}   /* 001: 응원 캐릭터 없음 (무대용 · 화면을 가려서) */if(gid==='grow')G.earFx=true;}   /* 004: 귀를 타고 오르는 하얀 빛 (무대용만) */   /* 001 · 002 · 004: 시작 신호 전에는 멈춘 플레이 화면 */
  if(o.prac){if(gid==='dodge'){const hit=G.hit.bind(G);G.hit=(p,ob)=>{p.lives=G.P.lives+1;hit(p,ob);};}   /* 연습: 목숨 없이 (맞아도 목숨 그대로 · 아웃 없음) */
    if(gid==='dance')G.P.drain=0;}   /* 연습: 하트가 줄지 않음 */
  return B;}
/* 설명창 기믹 그림 (부스 도트 그대로 → 그림 주소) */
const BAT_IC={bag:()=>dgBagImg('숙제','norm',false),drop:()=>dgBagImg('긴급','drop',false),zig:()=>dgBagImg('카톡','zig',false),big:()=>dgBagImg('야근','norm',true),
  snack:()=>CHI.bit0,soju:()=>dgImg('soju'),umb:()=>dgSpr().umb.r,storm:()=>dgImg('cloud_dark'),
  yk:()=>CHI.ykL,gold:()=>wkVar('gold'),fake:()=>wkVar('fake'),clock:()=>wkClock(),btn:()=>dnBtnSpr().a.r,btnD:()=>dnBtnSpr().d.r,heart:()=>emoSpr('heart'),note:()=>emoSpr('note'),onion:()=>spBald()};
const BAT_ICU={};
function batIcon(n){if(BAT_ICU[n])return BAT_ICU[n];try{const im=BAT_IC[n]&&BAT_IC[n]();if(!im||!im.width)return null;const c=mkCanvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);return BAT_ICU[n]={u:c.toDataURL(),w:im.width,h:im.height};}catch(e){return null;}}   /* {u 그림 주소, w · h 도트 크기} */
/* 003 시간: 내 게임은 곡 시계(0.1ms 단위로 맞춤), AI 는 프레임 시계 → 기록해서 다른 기기도 같은 값으로 재생 */
function batClock(B){if(B.gid!=='dance')return 0;return Math.round(B.now0()*1e4);}
/* 한 프레임 진행: m = 입력, t = 003 시간(batClock 값) */
function batStep(B,m,t){const G=B.g;feed(B.I,batHeld(m));
  if(B.gid==='dance'){const tt=t/1e4;G.now=()=>tt;if(m&BAT_SONG)G.lastN=null;}   /* 곡을 트는 003 은 멈춤 보정을 안 함 → 재생하는 쪽도 똑같이 */
  seeded(B,()=>{if(!B.started){B.started=true;batStart(B);}G.update([B.I]);});B.f++;
  if(B.prac&&G.left!=null&&G.state==='play')G.left=Math.round(G.P.time*60);}   /* 연습: 002 · 004 제한 시간이 줄지 않음 (시간 제한 없음 · 12/10) */
/* 관전 설명창 데모: 게임이 스스로 자동 플레이 (입력 없음) */
function batDemo(B){try{B.g.update([B.I]);}catch(e){}}
function batStart(B){const G=B.g;
  if(B.gid==='dance'){G.spb=60/DN_SONG.bpm;G.P.turns=Math.min(Math.round(DV('dance','turns')),Math.max(4,DN_SONG.bars-DN.COUNT_M-DN.END_M));if(!B.own)G.useSong=false;G.begin(0);G.api.sfx('start');}   /* 모두 곡과 같은 빠르기 · 길이 */
  else G.api.sfx('start');}
/* 끝났는지: 목숨이 다 닳음 · 클리어 · 제한 시간 끝 (001 은 대전 제한 시간 BAT_SEC) */
function batDone(B){const G=B.g;return!!(G.over||G.cleared||G.state==='end'||G.state==='fail'||(B.gid==='dodge'&&!B.prac&&B.f>=BAT_SEC.dodge*60));}   /* 연습은 001 제한 시간 없음 */
/* 이른 탈락 = GAME OVER: 001 목숨이 다 닳음 · 003 하트가 다 닳음 (제한 시간 · 곡이 끝나기 전) */
function batOut(B){const G=B.g;return B.gid==='dodge'?!!G.over:B.gid==='dance'?(G.state==='fail'||!!G.over&&G.endTitle==='GAME OVER'):false;}
function batScore(B){return B.g.score()|0;}
/* 결과 점수창 한 줄 */
function batLine(B){const G=B.g;try{
  if(B.gid==='dodge')return 'LV '+(G.lv+1)+(G.over?' · 아웃':'');
  if(B.gid==='whack')return G.hits+'마리'+(G.bossWin?' · 대왕 격파':'');
  if(B.gid==='dance')return 'PERFECT '+G.cnt.perfect+' · GREAT '+G.cnt.great;   /* 12/10: 랭크 표시 없음 */
  if(B.gid==='grow')return '높이 '+spM(G.alt());}catch(e){}return '';}
/* AI 입력 (방장 기기에서만 · 시드 난수 밖에서 부름): 부스 데모용 자동 플레이를 일부러 서툴게 → 사람(크리에이터) 순위에 지장이 없게
   ok = 데모 봇이 고른 입력을 그대로 쓰는 비율 · bad = 엉뚱한 버튼을 누르는 비율 (나머지는 그냥 놓침)
   001 은 매 프레임 피하는 게임이라 판단을 re 프레임마다 한 번만 (반응이 굼뜸 · 그 사이엔 하던 대로) */
const BAT_AI={dodge:{re:[20,40],ok:.25,bad:.4},whack:{gap:[24,48],ok:.3,bad:.25},dance:{ok:.2,bad:.2},grow:{ok:.22,bad:0}};
const BAT_AI_DIR=[1<<2,1<<3],BAT_AI_BTN=[1<<4,1<<5,1<<6,1<<7];   /* ← → · 노랑 초록 파랑 빨강 (KEYS 순서) */
const batPick=a=>a[Math.floor(Math.random()*a.length)];
function batBot(B){let m=0;try{m=batMask(B.g.bot());}catch(e){return 0;}const P=BAT_AI[B.gid];if(!P)return m;const r=Math.random();
  if(P.re){const A=B.ai||(B.ai={m:0,h:0});if(A.h-->0)return A.m;A.h=P.re[0]+Math.floor(Math.random()*(P.re[1]-P.re[0]));A.m=r<P.ok?m:r<P.ok+P.bad?batPick(BAT_AI_DIR):0;return A.m;}
  if(P.gap){const A=B.ai||(B.ai={h:0});if(A.h>0){A.h--;return 0;}if(!m)return 0;A.h=P.gap[0]+Math.floor(Math.random()*(P.gap[1]-P.gap[0]));}   /* 002: 한 번 판단하면 gap 프레임 쉼 (매 프레임 다시 노리면 결국 다 맞힘) */
  if(!m)return 0;return r<P.ok?m:r<P.ok+P.bad?batPick(BAT_AI_BTN):0;}
/* 관전 효과음: 4명 게임 소리를 한 번에 → 같은 소리가 겹치면(80ms 안) 한 번만 · 전체 볼륨은 SFX.watch 로 작게 */
const BAT_WS={};
function batWSfx(n){const t=performance.now();if(t-(BAT_WS[n]||0)<80)return;BAT_WS[n]=t;SFX.play(n);}
/* 내 게임 입력에 붙이는 표시 */
function batFlags(B){return B.gid==='dance'&&B.g.useSong===true?BAT_SONG:0;}
/* 일시정지 (무대용 연결 끊김): 003 곡 · 곡 시계(소리 장치 시간)를 같이 멈춤 · 같은 값이면 아무것도 안 함 */
let batPz=false;
function batPause(on){on=!!on;if(on===batPz)return;batPz=on;try{if(!DN_SND.ac)return;if(on){DN_SND.hold=true;DN_SND.ac.suspend();}else{DN_SND.hold=false;if(DN_SND.ac.state!=='running')DN_SND.ac.resume();}}catch(e){}}
return{W:224,H:288,SEC:BAT_SEC,pause:batPause,KEYS,out:batOut,demo:batDemo,watchVol:v=>SFX.watch(v),dnInit:()=>{try{DN_SND.init();}catch(e){}},icon:batIcon,make:batMake,step:batStep,clock:batClock,done:batDone,score:batScore,line:batLine,bot:batBot,flags:batFlags,mask:batMask,
  sfxInit:()=>SFX.init(),setGame:x=>{game=x;},
  /* 오프닝 시나리오 · 타이틀 (부스 그대로 · core.js 의 OP 가 진행): mode = 부스 화면 상태 ('scn' 시나리오 · 'title' 타이틀 → 눈 깜빡임이 타이틀 위에서만 돎) */
  op:{Scn,Title,ScnBgm,fxOff:()=>SFX.play('scnFxOff'),css:OP_CSS,html:OP_HTML,W:CUT_W,H:CUT_H,V:TTL_VIEW,setMode:v=>{mode=v;}},stopSong:()=>{try{DN_SND.stop();}catch(e){}},songOn:()=>{try{return!!DN_SND.src;}catch(e){return false;}},
  /* 관전 화면(큰 화면)용 003 곡: 시작 신호에 맞춰 처음부터 (곡이 아직 준비 안 됐으면 false) */
  watchSong(){try{if(!DN_SND.init())return false;DN_SND.loadSong();if(!DN_SND.songReady()||!AU.on)return false;if(DN_SND.ac.state!=='running')DN_SND.ac.resume();DN_SND.play(DN_SND.ac.currentTime+.12,DN_SND.song.offset,null);return true;}catch(e){return false;}}};
