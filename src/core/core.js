/* ┌─────────────────────────────────────────────────────────
   │ 미니게임 배틀 공통 틀 (core)
   │ 메인(닉네임 · 비밀번호) → 캐릭터 선택(중복 불가) → 대기방(개인전 4칸: 닉네임 · 캐릭터 · READY/START)
   │ → 게임마다 [설명창 → 3초 카운트다운 → 플레이 → 결과 점수창] 등록된 게임 순서대로 연속(지금은 부스 게임 4종) + 개인 점수표 → 최종 결과 → 대기방 · 설정
   │ 게임은 games/*.js 가 regGame({...}) 로 등록합니다 (규칙은 games/README 참고).
   └───────────────────────────────────────────────────────── */
/* GAMES · regGame 은 core/registry.js (게임 파일보다 먼저 로드) */
const GW=480,GH=270;   // 모든 게임 공통 캔버스 도트 크기 (4K 6배 · 1080p 3배)
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem('kyb_'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('kyb_'+k,JSON.stringify(v));}catch(e){}}};
/* 방 연결: Supabase Realtime (KY_Arcade 프로젝트). 바꿀 일이 있으면 이 두 줄만 수정 · 공개용(publishable) 키라 페이지에 넣어도 되는 키 */
const SB_URL='https://bocghvafjcxhgxuwwrts.supabase.co',SB_KEY='sb_publishable_0rgqKtLgUIosom5C8j_SBw_MsgdLSDb';
const SNAP_EVERY=6;   /* 방장 화면 전송 간격(프레임): 6 = 초당 10번 (무료 플랜 초당 메시지 한도 안쪽) */
if(!LS.get('uid',''))LS.set('uid',Math.random().toString(36).slice(2,12));const MY_UID=String(LS.get('uid',''));   /* 기기 ID: 튕겼다 다시 들어온 플레이어를 원래 자리로 (이름 + 기기 ID 가 같아야) */
const CFG={char:LS.get('char','yk'),filter:LS.get('filter2',false),sound:LS.get('sound',true),name:LS.get('name','')};
/* 개인전: 1P~4P 고유 색 (캐릭터 테두리 · 점수표 · 대기방 칸) */
const PCOL=['#00ccf3','#fff419','#ff5ad0','#58d838'];
/* 맵 색: 진한 색 = 포인트, 연한 색 = 바탕 (logo_yellow · logo_blue · restaurant_floor01/02 · restaurant_wall) */
const MAP={yellow:'#fff419',blue:'#00ccf3',mint:'#a3e4d5',green:'#f6fef3',cream:'#fefcdd',shade:'#f0edc7',hi:'#fffef0',ink:'#2a3a48'};
/* 캐릭터: big = 비율 조정한 원본 그림 (선택 화면 · 게임 속 모두 이 그림 하나) */
const CHARS=[{id:'yk',name:'양파쿵야',short:'양',big:'big_yk'},{id:'jm',name:'주먹밥쿵야',short:'주',big:'big_jm'},
  {id:'sk',name:'샐러리쿵야',short:'샐',big:'big_sk'},{id:'mk',name:'무시쿵야',short:'무',big:'big_mk'},{id:'bk',name:'반계쿵야',short:'반',big:'big_bk'}];
const charOf=id=>CHARS.find(c=>c.id===id)||CHARS[0];
/* ---------- 화면 맞춤: 무대 1280x720, 게임 캔버스 960x540 (도트 480x270 → 4K 6배 · 1080p 3배) ---------- */
let CS=4,FS=1;const gc=$('gc');let g=gc.getContext('2d');
/* 화면 맞춤: 항상 화면을 꽉 채움. 표준 해상도(1080p · 1440p · 4K 전체 화면)에서는 배율이 정확히 맞아 도트가 정사각형,
   그 밖의 크기(창 모드 등)는 꽉 채우는 것을 우선 — 3% 이내 차이일 때만 정수 배율로 맞춤 */
let SC=1;
function fit(){const port=document.body.classList.contains('opc')&&innerHeight>innerWidth;document.body.classList.toggle('port',port);   /* 진행자 컨트롤러: 세로로 든 휴대폰 · 태블릿은 세로 화면(720x1280) */
  const dpr=devicePixelRatio||1,raw=Math.min(innerWidth/(port?720:1280),innerHeight/(port?1280:720))*dpr,q=Math.floor(raw*2)/2,use=(q>=.5&&raw-q<=raw*.03)?q:raw;SC=use/dpr;
  $('stage').style.transform=`translate(-50%,-50%) scale(${SC})`;CS=Math.max(1,Math.ceil(gcW()/GW*use-1e-6));gc.width=GW*CS;gc.height=GH*CS;g=gc.getContext('2d');g.imageSmoothingEnabled=false;document.body.classList.add('rdy');if(typeof OP!=='undefined'&&OP)opSize();}   /* rdy: 불러오는 동안은 검은 화면 */
const gcW=()=>document.body.classList.contains('specwide')?1256:960;   /* 게임 화면 너비(CSS px): 관전(부스 게임)은 화면 가득 */
addEventListener('resize',fit);
$('stage').addEventListener('scroll',e=>{e.target.scrollLeft=0;e.target.scrollTop=0;});addEventListener('scroll',()=>{if(scrollX||scrollY)scrollTo(0,0);});document.addEventListener('scroll',e=>{const t=e.target;if(t&&t.scrollLeft!=null&&t!==document&&(t.scrollLeft||t.scrollTop)&&!/INPUT|TEXTAREA/.test(t.tagName)){t.scrollLeft=0;t.scrollTop=0;}},true);   /* 포커스 이동으로 화면이 밀리는 것 방지 */
function applyFilter(){$('stage').classList.toggle('nofilter',!CFG.filter);}
/* ---------- 캔버스 글자 ---------- */
function R(x,y,w,h,c){const X=Math.round(x),Y=Math.round(y);g.fillStyle=c;g.fillRect(X,Y,Math.round(x+w)-X,Math.round(y+h)-Y);}   /* 모든 사각형을 도트 격자에 맞춤 */
/* 픽셀 폰트: Neo둥근모 하나로 통일 (한글 16x16 · 영문 8x16 도트) → 16px · 32px 만 사용해서 글자 도트도 정사각
   sz = 예전 크기 표기(작은 글씨 8~12 · 큰 글씨 14 이상) → 14 미만은 16px, 14 이상은 32px */
const FONT='NeoDunggeunmo';
function pxFont(sz,kr,str){const n=sz>=14?32:16;return[n+'px '+FONT,n];}
/* 글씨 도트 그림: 글자를 8배 크기로 그린 뒤 도트 한 칸마다 가운데 한 점만 읽어 칠함/안 칠함을 정함 → 1:1 정사각 도트 · 획이 빠지지 않음
   (브라우저는 픽셀 폰트도 가장자리를 반투명하게 그려서, 1배로 그려 자르면 획이 지워짐) · 폰트마다 도트 격자 위치는 처음 한 번 자동으로 맞춤
   + 검정 테두리 1도트 → 캔버스 정수 배율로 찍어서 어느 화면에서도 깨짐 없음 · 같은 글씨는 저장해 두고 다시 씀 */
const TXC=new Map(),PXC=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),TXS=8,TXPH={};
function pxRGB(c){PXC.fillStyle='#000';PXC.fillStyle=c;const v=PXC.fillStyle;if(v[0]==='#')return[parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)];const m=v.match(/[\d.]+/g)||[0,0,0];return[+m[0],+m[1],+m[2]];}
const bigFont=(font,n)=>font.replace(n+'px',n*TXS+'px');
function txBig(s,font,n){PXC.font=font;const tw=Math.max(1,Math.ceil(PXC.measureText(s).width)),W=tw+4,H=n+Math.ceil(n/2)+4;
  const cv=document.createElement('canvas');cv.width=W*TXS;cv.height=H*TXS;const x=cv.getContext('2d',{willReadFrequently:true});x.font=bigFont(font,n);x.textBaseline='top';x.fillStyle='#fff';x.fillText(s,2*TXS,2*TXS);
  return{tw,W,H,a:x.getImageData(0,0,cv.width,cv.height).data,BW:cv.width};}
/* 도트 격자 위치(칸 안 어느 점을 읽을지): 읽은 값이 반투명인 경우가 가장 적은 위치 */
function txPhase(font,n){if(TXPH[font])return TXPH[font];const T=txBig('맨 아래 틀리면 ABC 12?',font,n);let best=[TXS>>1,TXS>>1],bc=1e9;
  for(let py=0;py<TXS;py++)for(let px=0;px<TXS;px++){let c=0;for(let y=0;y<T.H;y++)for(let x=0;x<T.W;x++){const v=T.a[((y*TXS+py)*T.BW+x*TXS+px)*4+3];if(v>40&&v<215)c++;}if(c<bc){bc=c;best=[px,py];}}
  if(!document.fonts||document.fonts.check(font))TXPH[font]=best;return best;}
function textBmp(s,font,n,col,ol=true){const key=font+'|'+col+'|'+(ol?1:0)+'|'+s,hit=TXC.get(key);if(hit)return hit;
  const T=txBig(s,font,n),[px,py]=txPhase(font,n),W=T.W,H=T.H,M=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)M[y*W+x]=T.a[((y*TXS+py)*T.BW+x*TXS+px)*4+3]>=128?1:0;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),D=x.createImageData(W,H),a=D.data,[r,gg,b]=pxRGB(col);
  for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){const i=yy*W+xx,o=i*4;
    if(M[i]){a[o]=r;a[o+1]=gg;a[o+2]=b;a[o+3]=255;}
    else if(ol&&((xx>0&&M[i-1])||(xx<W-1&&M[i+1])||(yy>0&&M[i-W])||(yy<H-1&&M[i+W]))){a[o+3]=255;}}
  x.putImageData(D,0,0);cv.tw=T.tw;if(!document.fonts||document.fonts.check(font)){if(TXC.size>4000)TXC.clear();TXC.set(key,cv);}return cv;}   /* 폰트가 다 불러와진 뒤에만 저장 */
function txt(s,x,y,c='#fff',al='left',sz=8,kr){s=String(s);const[f,n]=pxFont(sz,kr,s),b=textBmp(s,f,n,c),w=b.tw;
  const X=Math.round(al==='center'?x-w/2:al==='right'?x-w:x),Y=Math.round(y);g.drawImage(b,X-2,Y-2);}   /* 가운데 정렬도 정수 위치 */
/* 딤드 안내 창: 글자 크기에 맞춰 상자 크기를 정함 · lines = [[글, 색, 크기, 한글?(기본 true)], …] · (cx, cy) 가 가운데 */
function banner(lines,cx=240,cy=135){const B=lines.map(([t,c,sz,kr=true])=>{t=String(t);const[f,n]=pxFont(sz,kr,t);return{t,c,sz,kr,n,w:textBmp(t,f,n,c).tw};});
  const gap=6,px=14,py=10,w=Math.max(...B.map(b=>b.w))+px*2,h=B.reduce((a,b)=>a+b.n,0)+gap*(B.length-1)+py*2,x0=Math.round(cx-w/2);let y=Math.round(cy-h/2);
  pxBox(x0,y,w,h,'rgba(30,44,58,.94)',MAP.ink);R(x0+2,y+1,w-4,1,'rgba(255,255,255,.16)');y+=py;for(const b of B){txt(b.t,cx,y,b.c,'center',b.sz,b.kr);y+=b.n+gap;}}
/* 도트 상자: 모서리 1도트 깎기 + 1도트 테두리 + 아래 2도트 그림자 (UI 창과 같은 모양) */
function pxBox(x,y,w,h,fill,line){R(x+1,y+h+1,w-2,2,'rgba(0,20,40,.3)');R(x+1,y-1,w-2,1,line);R(x+1,y+h,w-2,1,line);R(x-1,y+1,1,h-2,line);R(x+w,y+1,1,h-2,line);
  R(x,y,1,1,line);R(x+w-1,y,1,1,line);R(x,y+h-1,1,1,line);R(x+w-1,y+h-1,1,1,line);R(x+1,y,w-2,h,fill);R(x,y+1,1,h-2,fill);R(x+w-1,y+1,1,h-2,fill);}
/* 시작 표시 (3종 공통): 3 → 2 → 1 → START! 만 · 카운트다운은 프레임 0~180, START! 는 시작 뒤 0.75초 */
const CD_F=180;
let CD_SHOW='';   /* 게임 화면 가운데 큰 도트 글자(대기방 카운트다운과 같은 모양 · #gCd) · 게임마다 그릴 때 정함 */
function cdBanner(S){CD_SHOW=S.ph==='cd'?String(Math.max(1,Math.ceil(S.t/60))):S.ph==='play'&&S.f-CD_F<45?'START!':'';}
/* DOM 에 쓰는 큰 도트 글자(대기방 빈 자리 ? · 시작 카운트다운): Neo둥근모 16도트로 그린 그림을 정수배로 확대한 이미지 → 눌림 · 번짐 없음 */
const GLY={};
function glyphImg(t,k,col){const F='16px '+FONT,key=t+'|'+k+'|'+col;let G=GLY[key];
  if(!G){const b=textBmp(String(t),F,16,col,false);G={u:b.toDataURL(),w:b.width,h:b.height-2};if(!document.fonts||document.fonts.check(F))GLY[key]=G;}   /* 테두리 없이 (획 사이 1도트 틈이 메워지지 않게) */
  const sh=Math.max(4,Math.round(k*.75));   /* 대신 딱딱한 그림자 (번짐 0) */
  return `<img class="pxg" src="${G.u}" style="width:${G.w*k}px;height:${G.h*k}px;filter:drop-shadow(${sh}px ${sh}px 0 rgba(0,20,40,.6))" alt="${esc(t)}">`;}
/* 폰트를 다 불러오면 저장해 둔 글씨를 지우고 다시 그림 */
if(document.fonts)Promise.all(['16px '+FONT,'32px '+FONT].map(f=>document.fonts.load(f))).then(()=>{TXC.clear();for(const k in TXPH)delete TXPH[k];for(const k in GLY)delete GLY[k];if(typeof screen!=='undefined'&&screen==='lobby')renderLobby();}).catch(()=>{});
const K=(s,x,y,c,al,sz=12)=>txt(s,x,y,c,al,sz,true);
/* ---------- 소리 ---------- */
const AU=(()=>{let ac=null,master=null,bgmG=null,bgmS=null,want=false;const BUF={};
  function init(){if(ac){if(ac.state==='suspended')ac.resume();return;}try{ac=new(window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=CFG.sound&&!OPC_MUTE?.5:0;master.connect(ac.destination);
    bgmG=ac.createGain();bgmG.gain.value=.35;bgmG.connect(master);
    for(const k in SND){const b=Uint8Array.from(atob(SND[k]),c=>c.charCodeAt(0)).buffer;ac.decodeAudioData(b).then(x=>{BUF[k]=x;if(k==='bgm'&&want)bgm(true);}).catch(()=>{});}}catch(e){}}
  function bgm(on){if(on&&want&&bgmS)return;   /* 이미 나오는 중이면 그대로 (처음부터 다시 틀지 않음) */want=on;if(bgmS){try{bgmS.stop();}catch(e){}bgmS=null;}if(!on||!ac||!BUF.bgm)return;bgmS=ac.createBufferSource();bgmS.buffer=BUF.bgm;bgmS.loop=true;bgmS.connect(bgmG);bgmS.start();}
  function tone(f,d,type='square',v=.06,f2){if(!ac)return;const o=ac.createOscillator(),gg=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.linearRampToValueAtTime(f2,t+d);
    gg.gain.setValueAtTime(v*1.2,t);gg.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gg);gg.connect(master);o.start(t);o.stop(t+d);}
  function noise(d,v=.15,hp=800){if(!ac)return;const n=ac.sampleRate*d,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);
    const s=ac.createBufferSource(),f=ac.createBiquadFilter(),gg=ac.createGain();f.type='highpass';f.frequency.value=hp;gg.gain.value=v*1.2;s.buffer=b;s.connect(f);f.connect(gg);gg.connect(master);s.start();}   /* 12/11: 효과음 1.2배 */
  let waka=0;
  /* 게임에서 쓰는 소리 이름: 필요하면 여기에 추가 */
  const S={pickup(){waka^=1;tone(waka?520:390,.07,'square',.035);},power(){tone(300,.4,'square',.05,900);},combo(){[600,800,1000,1300].forEach((f,i)=>setTimeout(()=>tone(f,.08),i*50));},
    move(){tone(700,.04,'square',.03);},ok(){tone(880,.08);setTimeout(()=>tone(1320,.1),70);},start(){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.12),i*110));},
    beep(){tone(660,.12);},go(){tone(990,.3);},end(){[784,659,523,392].forEach((f,i)=>setTimeout(()=>tone(f,.15,'triangle',.08),i*140));},
    hit(){noise(.06,.18,1200);tone(180,.06,'square',.06,90);},big(){noise(.25,.3,300);tone(120,.25,'sawtooth',.1,40);},tap(){tone(1100,.03,'square',.025);},roll(){for(let i=0;i<36;i++)setTimeout(()=>{noise(.045,.05+i*.004,180);tone(95+i*2,.04,'triangle',.05);},i*68);},win(){[523,659,784,1046,1318].forEach((f,i)=>setTimeout(()=>tone(f,.14),i*90));}};
  return{init,bgm,sfx:n=>{if(S[n])S[n]();},vol(){if(master)master.gain.value=CFG.sound&&!OPC_MUTE?.5:0;}};})();
/* ---------- 입력: 방향(누르고 있는 마지막 방향) + A 버튼(누를 때마다) ---------- */
/* 키 한정: 화면에 표기된 단축키만 받음 (키보드 · 마우스 기준)
   방향키 ← ↑ → ↓ · Enter · Z 결정(상호작용) · Esc · X 뒤로(설정 닫기 · 캐릭터 선택창 나가기) · 게임 중 Z X C V = 노랑 초록 파랑 빨강 · 관전 Tab = 진행 버튼
   그 밖의 키(WASD · Space · 숫자 …)와 마우스 오른쪽 메뉴는 무시 · 입력칸에 글자 입력은 그대로 */
const DIRK={ArrowUp:1,ArrowRight:2,ArrowDown:3,ArrowLeft:4};
const AKEYS=new Set(['KeyZ']);
const held=new Set();
function curDir(){let d=0;for(const k of held)d=k;return d;}
addEventListener('keydown',e=>{AU.init();const inInput=e.target&&e.target.tagName==='INPUT';
  if(e.code==='Tab'){e.preventDefault();if(!e.repeat&&NET.on&&NET.role==='spectator'&&!NET.op){specNext();return;}if(!e.repeat&&ctlOn()){const c=ctlPri();if(c&&ctlReady(c)){AU.sfx('ok');sendCtl(c);}}return;}   /* 관전 Tab = 지금 단계의 진행 버튼 (다음 쪽 · 시작 · 누적 점수 · 다음 게임 …) */   /* Tab 으로 포커스가 옮겨 가지 않게 */
  if(DIRK[e.code]){held.delete(DIRK[e.code]);held.add(DIRK[e.code]);if(!e.repeat)onDir(DIRK[e.code]);if(!inInput)e.preventDefault();}
  if(e.repeat)return;
  if(!OSK&&!inInput&&screen!=='game'&&AKEYS.has(e.code)){e.preventDefault();onOK();return;}   /* 게임 밖: Z = Enter 와 같은 상호작용 (패드 노랑과 같음 · 입력칸에서는 글자) */
  if(!OSK&&!inInput&&screen!=='game'&&e.code==='KeyX'){e.preventDefault();onBack();return;}   /* 게임 밖: X = Esc 와 같은 뒤로 (패드 초록과 같음) */
  if(OSK){e.preventDefault();if(e.code==='KeyZ')oskPick();else if(e.code==='KeyX'||e.code==='Backspace')oskDel();else if(e.code==='Enter'||e.code==='Escape')oskClose();return;}   /* 글자판이 열려 있으면 글자판만 (패드와 같음): Z 입력 · X 지우기 · Enter(START) · Esc(SELECT) 완료 */
  if(screen==='game'&&AKEYS.has(e.code)){e.preventDefault();sendA();return;}
  if(e.code==='Enter'){e.preventDefault();if(inInput&&screen==='main')act('enter');else if(inInput&&screen==='settings')act('code');else onOK();}   /* 입력칸에서 Enter = 바로 입장 */
  else if(e.code==='Escape'){e.preventDefault();onBack();}});
addEventListener('keyup',e=>{if(DIRK[e.code]){held.delete(DIRK[e.code]);dirUp();}});
addEventListener('contextmenu',e=>e.preventDefault());   /* 마우스 오른쪽 메뉴 막기 */
addEventListener('blur',()=>{held.clear();});
/* 조이패드 읽기 (방식 자동 구분): 브라우저가 표준(XInput)으로 잡으면 X 2 · Y 3 · A 0 · B 1, 표준이 아닌 패드(DirectInput)는 X 0 · A 1 · B 2 · Y 3
   → 노랑 X · 초록 Y · 파랑 A · 빨강 B 로 맞춤 · START 9 · SELECT 8 · 방향 = 십자 버튼(12~15) · 스틱 · 레버(hat, axes[9]) */
function padRead(gp){const b=k=>!!(gp.buttons[k]&&gp.buttons[k].pressed),ax=gp.axes||[],I=gp.mapping==='standard'?{X:2,Y:3,A:0,B:1}:{X:0,A:1,B:2,Y:3};
  const o={up:ax[1]<-.5,dn:ax[1]>.5,lf:ax[0]<-.5,rt:ax[0]>.5,a:b(I.X),b:b(I.Y),c:b(I.A),d:b(I.B),start:b(9),sel:b(8)};
  if(gp.mapping==='standard'){if(b(12))o.up=true;if(b(13))o.dn=true;if(b(14))o.lf=true;if(b(15))o.rt=true;}
  else{const h=ax[9];if(h!=null&&h>=-1.05&&h<=1.05){const s=Math.round((h+1)*3.5)&7;if(s===7||s<=1)o.up=true;if(s>=1&&s<=3)o.rt=true;if(s>=3&&s<=5)o.dn=true;if(s>=5&&s<=7)o.lf=true;}}   /* hat: 위 -1 → 시계 방향 · 손 뗌 = 1.28 */
  return o;}
let padPrev={};
function pollPad(){const PS=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);if(!PS.length&&!padPrev.on)return;
  /* 오락실 조이패드: 좌상 노랑 = X(□) 2번 · 우상 초록 = Y(△) 3번 · 좌하 파랑 = A(✕) 0번 · 우하 빨강 = B(○) 1번 · SELECT 8 · START 9
     게임 밖: 노랑 = 상호작용(결정) · START = 노랑과 같음 · 초록 · SELECT = 뒤로(닫기 · 나가기 · 글자판: 초록 지우기 · SELECT 닫기) · 파랑 · 빨강은 게임 안에서만 */
  const now={on:PS.length>0};for(const P of PS){const R=padRead(P),o={u:R.up,d:R.dn,l:R.lf,r:R.rt,a:R.a,b:R.b,sl:R.sel,s:R.start};for(const k in o)if(o[k])now[k]=true;}   /* 연결된 패드는 모두 같은 사람 */
  const map={u:1,r:2,d:3,l:4};
  for(const k in map){if(now[k]&&!padPrev[k]){held.delete(map[k]);held.add(map[k]);onDir(map[k]);AU.init();}if(!now[k]&&padPrev[k]){held.delete(map[k]);dirUp();}}
  if(now.a&&!padPrev.a){AU.init();if(screen==='game')sendA();else onOK('pad');}
  if(now.s&&!padPrev.s){if(OSK)oskClose();else if(screen==='game'){if(isSpec())onOK('pad');else if(!introGo()&&!pzGo())gameOK();}else onOK('pad');}   /* START = Enter 와 같음 (일시정지 이어서 포함) */
  if(now.b&&!padPrev.b)onBack('pad');   /* 초록 = 뒤로 (글자판에서는 한 글자 지우기) */
  if(now.sl&&!padPrev.sl){if(OSK)oskClose();else onBack('pad');}   /* SELECT = 뒤로 (글자판에서는 닫기) */
  padPrev=now;}
/* 터치: 십자 패드 · A 버튼 · 스와이프 */
if('ontouchstart' in window||navigator.maxTouchPoints>0)document.body.classList.add('touch');
document.querySelectorAll('#pad div').forEach(el=>{const d=+el.dataset.d;
  const on=e=>{e.preventDefault();AU.init();held.delete(d);held.add(d);el.classList.add('on');onDir(d);},off=e=>{e.preventDefault();held.delete(d);el.classList.remove('on');dirUp();};
  el.addEventListener('touchstart',on,{passive:false});el.addEventListener('touchend',off,{passive:false});el.addEventListener('touchcancel',off,{passive:false});
  el.addEventListener('mousedown',on);el.addEventListener('mouseup',off);el.addEventListener('mouseleave',off);});
{const A=$('abtn');const on=e=>{e.preventDefault();AU.init();A.classList.add('on');sendA();},off=e=>{e.preventDefault();A.classList.remove('on');};
  A.addEventListener('touchstart',on,{passive:false});A.addEventListener('touchend',off,{passive:false});A.addEventListener('mousedown',on);A.addEventListener('mouseup',off);}
let sw=null;
gc.addEventListener('touchstart',e=>{const t=e.touches[0];sw={x:t.clientX,y:t.clientY};},{passive:true});
gc.addEventListener('touchend',()=>{sw=null;if(GDEF&&GDEF.controls.dir==='hold'){held.clear();dirUp();}},{passive:true});
gc.addEventListener('touchmove',e=>{if(!sw||!GDEF||!GDEF.controls.dir||GDEF.controls.dir==='bits')return;const t=e.touches[0],dx=t.clientX-sw.x,dy=t.clientY-sw.y;if(Math.hypot(dx,dy)>24){const d=Math.abs(dx)>Math.abs(dy)?(dx>0?2:4):(dy>0?3:1);held.clear();held.add(d);onDir(d);sw={x:t.clientX,y:t.clientY};}},{passive:true});
/* ---------- 서버 연결 ---------- */
/* 방 = Realtime 채널 'kyb-room-코드'
   · 접속자 목록: Presence (먼저 들어온 플레이어가 방장)
   · 방장 → 모두: 채널 Broadcast (화면 상태 초당 10번)
   · 참가자 → 방장: 'kyb-in-코드' 채널에 REST로 보냄 (방장만 받음 → 메시지 수 절약) */
let SBC=null;
function rt(){if(window.__FAKE_RT)return window.__FAKE_RT;if(!SBC)SBC=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:40}}});return SBC;}
/* ---------- 버전 (12/11 현장) · 방에 더 새 버전 기기가 들어오면 이 기기는 경기 중이 아닐 때 저절로 새로고침 → 같은 역할로 다시 입장 ----------
   · 고칠 때마다 APP_VER 를 올림 (숫자가 클수록 새 버전) · 예전 버전(v 없음 = 0) 기기는 진행자 화면에 '예전 버전 기기 n대' 로 보임
   · 실행.bat 처럼 예전 파일을 직접 연 기기는 새로고침해도 그대로 → 한 번만 시도하고 안내 (무한 새로고침 없음) */
const APP_VER=2026121104;
function verCheck(){if(!NET.on)return;const nv=Math.max(0,...NET.members.map(m=>m.v||0));if(nv<=APP_VER)return;
  if(GAME||!['main','lobby','char','settings'].includes(screen))return;   /* 경기 중 · 결과 화면에서는 끝난 뒤 */
  let done=0;try{done=+sessionStorage.getItem('kyb_rl')||0;}catch(e){}
  if(done>=nv){const n=performance.now();if(n-(verCheck.t||0)>20000){verCheck.t=n;toast('이 기기는 예전 버전 파일입니다 · 배포 주소(최신)로 다시 열어 주세요',5000,true);}return;}
  try{sessionStorage.setItem('kyb_rl',String(nv));sessionStorage.setItem('kyb_auto',NET.op?'op':NET.role);}catch(e){}
  NET.auto=false;NET.close();location.reload();}
setInterval(verCheck,1500);
const NET={ch:null,inCh:null,inSend:null,id:'',hostId:'',room:'',role:'player',members:[],on:false,
  connect(room,role,mode){return new Promise((res,rej)=>{this.close();this.room=room;this.role=role;this.id=Math.random().toString(36).slice(2,10);this.h=0;this.t0=Date.now();
    let c;try{c=rt();}catch(e){return rej('url');}
    const ch=c.channel('kyb-room-'+room,{config:{broadcast:{self:false,ack:false},presence:{key:this.id}}});this.ch=ch;let done=false;
    const fail=code=>{if(done)return;done=true;clearTimeout(to);this.close();rej(code);};
    const to=setTimeout(()=>fail('timeout'),9000);
    ch.on('broadcast',{event:'m'},({payload})=>{if(!this.on||!payload)return;if(payload.to&&payload.to!==this.id)return;onNet(payload);});
    ch.on('presence',{event:'sync'},()=>{const L=this.readMembers();
      if(!done){if(!L.some(m=>m.id===this.id))return;const others=L.filter(m=>m.id!==this.id);
        if(mode==='create'&&others.length)return fail('exists');
        if(mode==='join'&&!others.length)return fail('noroom');
        if(L.length>12)return fail('full');
        done=true;clearTimeout(to);this.on=true;this.inSend=c.channel('kyb-in-'+room);this.applyMembers(L);res();return;}
      if(this.on)this.applyMembers(L);});
    ch.subscribe(st=>{if(st==='SUBSCRIBED'){ch.track(this.meta());}
      else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED'){if(!done)fail('closed');else if(this.on&&this.ch===ch){this.on=false;onNetLost();}}});});},
  readMembers(){const st=this.ch?this.ch.presenceState():{},L=[];
    for(const k in st){const p=st[k]&&st[k][0];if(p)L.push({id:k,name:badName(p.name)?'PLAYER':String(p.name||'PLAYER').slice(0,10),   /* 다른 기기에서 걸러지지 않은 이름도 방에선 PLAYER 로 */role:p.role==='spectator'?'spectator':'player',t:+p.t||0,uid:String(p.uid||'').slice(0,16),h:p.h?1:0,op:p.role==='spectator'&&p.op?1:0,v:+p.v||0});}
    return L.sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1));},
  applyMembers(L){const was=this.hostId;this.members=L.map(({id,name,role,uid,op,v})=>({id,name,role,uid,op,v}));
    const h=L.find(m=>m.h)||L.find(m=>!m.op)||L[0];this.hostId=h?h.id:'';   /* 방장 = 방장 표시(h)를 단 기기 중 먼저 들어온 기기: 관전(송출) PC (대기방에서 맡음) · 경기 중 방장을 이어받은 기기 (keep · 경기 끝날 때까지) → 게임 도중에는 방장이 바뀌지 않음 · 없으면 가장 먼저 들어온 기기(진행자 기기는 되도록 제외)
       → 관전 PC 가 방장이면 플레이어가 튕겨도 경기가 이어짐 · 관전 PC 를 새로고침해도 대기방에서 다시 방장 */
    if(this.isHost&&!this.inCh){this.inCh=rt().channel('kyb-in-'+this.room,{config:{broadcast:{self:false}}});this.inCh.on('broadcast',{event:'in'},({payload})=>{if(this.on&&payload)onNet(payload);}).subscribe();}
    onMembers(was);},
  send(o,to){if(!this.on)return;o.from=this.id;if(to)o.to=to;
    try{if(to&&to===this.hostId&&!this.isHost)this.inSend.httpSend('in',o).catch(()=>{});   /* 방장에게만: REST */
      else this.ch.send({type:'broadcast',event:'m',payload:o});}catch(e){}},
  close(){const c=SBC||window.__FAKE_RT;[this.ch,this.inCh].forEach(x=>{if(x)try{x.unsubscribe();c&&c.removeChannel&&c.removeChannel(x);}catch(e){}});this.ch=this.inCh=this.inSend=null;this.on=false;this.members=[];this.hostId='';},
  meta(){return{name:this.role==='spectator'?(this.op?'진행':'관전'):CFG.name||'PLAYER',role:this.role,t:this.t0,uid:MY_UID,h:this.h,op:this.op?1:0,v:APP_VER};},
  /* 관전 PC: 대기방에 있을 때 방장 맡기 (접속 정보에 표시 → 모두에게 다시 확인 요청) */
  claim(){if(this.h||!this.on||this.role!=='spectator'||this.op||GAME)return;   /* 진행자 기기는 방장을 맡지 않음 (끊기거나 새로고침해도 경기 · 송출에 영향 없게) */
    this.h=1;try{this.ch.track(this.meta());}catch(e){}
    setTimeout(()=>{if(!this.on)return;this.send({t:'hc'});this.applyMembers(this.readMembers());},600);},
  /* 경기 중 방장을 이어받은 기기(플레이어 · 진행자): 표시를 남겨 경기가 끝날 때까지 방장 유지 (나중에 들어온 기기가 진행 상황 없이 방장을 가져가지 않게) */
  keep(){if(this.h||!this.on)return;this.h=2;try{this.ch.track(this.meta());}catch(e){}},
  unkeep(){if(this.h!==2||!this.on)return;this.h=0;try{this.ch.track(this.meta());}catch(e){}},   /* 경기가 끝나 대기방으로 → 표시 내림 (관전 PC 가 다시 방장을 맡을 수 있게) */
  get isHost(){return !!this.id&&this.id===this.hostId;}};
/* ---------- 화면 전환 · 메뉴 ---------- */
let screen='main',sel=0;
/* 송출 화면(기존 비밀번호 [관전] · 진행자 아님): 버튼 · 상태 글자 · 알림 · 마우스 커서 없이 화면만 (app.css body.bcast) */
const bcastUpd=()=>document.body.classList.toggle('bcast',!!(NET.on&&NET.role==='spectator'&&!NET.op&&screen!=='main'));
function show(s){screen=s;document.body.dataset.scr=s;bcastUpd();if(s!=='game'){document.body.classList.remove('specwide');document.body.classList.remove('intro');}if(s!=='result')document.body.classList.remove('specfin');document.body.classList.toggle('ingame',s==='game');document.querySelectorAll('.scr').forEach(el=>el.classList.toggle('on',el.id==='scr-'+s));sel=0;paintSel();
  const f=document.querySelector('#scr-'+s+' input[autofocus]');if(f&&!document.body.classList.contains('touch'))setTimeout(()=>f.focus(),30);else document.activeElement&&document.activeElement.blur&&document.activeElement.blur();}
/* 화면에 보이는 버튼 위치를 기준으로 상하좌우 가장 가까운 버튼으로 이동 */
function spatialMove(d){CTL_MV=true;const L=btns();if(!L.length)return;const cur=L[sel]||L[0],c=cur.getBoundingClientRect(),cx=c.left+c.width/2,cy=c.top+c.height/2;let best=-1,bs=1e9;
  L.forEach((b,i)=>{if(i===sel)return;const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,dx=x-cx,dy=y-cy;
    const ok=d===1?dy<-4:d===3?dy>4:d===2?dx>4:dx<-4;if(!ok)return;const along=d===1||d===3?Math.abs(dy):Math.abs(dx),side=d===1||d===3?Math.abs(dx):Math.abs(dy);if(side>along*2.5&&(d===2||d===4))return;   /* 좌우는 대각선 너머로 튀지 않게 */
    const sc=along+side*2.2;if(sc<bs){bs=sc;best=i;}});
  if(best<0&&(d===1||d===3)){best=(sel+(d===3?1:-1)+L.length)%L.length;}   /* 세로로 더 갈 곳이 없으면 순서대로 */
  if(best>=0){sel=best;paintSel();AU.sfx('move');const f=document.querySelector('#scr-'+screen+' input:focus');if(f)f.blur();
    const fi=L[sel].querySelector('input');if(fi&&!document.body.classList.contains('touch'))fi.focus();}}   /* 입력칸을 고르면 키보드로 바로 입력 */
/* 고를 수 있는 버튼: 지금 화면 + 관전 진행 제어 + 오른쪽 위 메인으로 */
function btns(){return[...document.querySelectorAll('#scr-'+screen+' .btn:not([hidden])')].concat(ctlOn()?[...document.querySelectorAll('#ctlBtns .btn')]:[],$('homeBtn').hidden?[]:[$('homeBtn')]);}
function paintSel(){const pl=screen==='game'&&!isSpec();btns().forEach((b,i)=>b.classList.toggle('sel',i===sel&&!pl));}   /* 게임 중 플레이어는 메뉴 선택 표시 없음 */
function toast(m,ms=2200,ctl){if(!ctl&&screen==='game'&&isSpec())return;   /* 관전(송출) 게임 화면엔 알림을 띄우지 않음 — 끊김 · 재입장은 PAUSE 창과 순위 칸이 보여 줌 · 진행 제어 확인(ctl)만 예외 */const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',ms);}
/* 버튼 누름 효과 (마우스 · 터치 · Enter 모두): 2px 눌렸다가 돌아옴 */
let PRESS=['',0];
function pressFx(b){PRESS=[b.dataset.act,performance.now()];b.classList.remove('press');void b.offsetWidth;b.classList.add('press');clearTimeout(b._pt);b._pt=setTimeout(()=>b.classList.remove('press'),160);}
document.addEventListener('click',e=>{const k=e.target.closest('#oskG b');if(k&&OSK){OSK.cur=+k.dataset.k;oskPick();return;}
  const b=e.target.closest('.btn');if(!b)return;AU.init();const L=btns();sel=Math.max(0,L.indexOf(b));paintSel();if(e.target.tagName==='INPUT')return;pressFx(b);act(b.dataset.act);});
function onOK(src){if(OSK){oskPick();return;}
  if(NET.on&&NET.role==='spectator'&&!NET.op){specNext();return;}   /* 12/11: 송출 화면도 진행 가능 — Enter · Z · 패드 START = 진행자의 [다음] 버튼 하나만 (대기방으로 · 다시 하기 같은 버튼은 누르지 않음) */
  if(ctlOn()&&!CTL_MV&&src!=='click'){const c=opcNext();if(c&&ctlReady(c)){const b=document.querySelector(`[data-act="ctl:${c}"]`);AU.sfx('ok');if(b)pressFx(b);sendCtl(c);}return;}   /* 관전: 커서를 직접 옮기지 않았으면 Enter = 진행 버튼만 (게임 중 연타로 [이 판 다시] 가 눌리지 않게) */if(screen==='game'&&!isSpec()){if(!introGo()&&!pzGo())gameOK();return;}if(screen==='op'&&!ctlOn()){opPress(false);return;}if(resultGo())return;   /* 오프닝: 플레이어 버튼 (혼자 연습만 넘김) · 관전은 위의 진행 버튼 · 고른 버튼 */const b=btns()[sel];if(b){AU.sfx('ok');pressFx(b);act(b.dataset.act,src);}}   /* 관전은 게임 중에도 진행 제어 버튼 */
function onBack(src){if(OSK){oskDel();return;}if(screen==='op'){opPress(true);return;}   /* 오프닝: Esc · X · SELECT = 건너뛰기 (관전은 두 번) */if(screen==='settings'){AU.sfx('move');closeSettings();}else if(screen==='char')askLeave();}   /* Esc · X · 패드 초록 · SELECT = 설정 닫기 · 캐릭터 선택창에서 나가기(두 번) */
function onDir(d){if(OSK){oskDir(d);return;}if(ctlOn()){if(d===4){if(ctlList().includes('pp'))sendCtl('pp');}else if(d===2)onOK('key');return;}   /* 진행자 컨트롤러: ← 이전 · → 다음 */if(screen==='game'){if(isSpec()){spatialMove(d);return;}if(GDEF&&GDEF.controls.dir==='bits'){sendBits();return;}if(GDEF&&GDEF.controls.dir)sendDir(d,GDEF.controls.dir==='tap');return;}
  spatialMove(d);}
/* 방에서 나가기: 실수로 눌러도 바로 나가지 않게 2.5초 안에 한 번 더 */
let LEAVE_AT=0;
function askLeave(){const n=performance.now();if(n-LEAVE_AT<2500){LEAVE_AT=0;AU.sfx('move');NET.auto=false;leaveToMain();return;}LEAVE_AT=n;toast('한 번 더 누르면 메인으로 나갑니다',2500);}
/* ---------- 패드용 글자판 (메인 화면 ID · PW): 칸에서 패드 버튼을 누르면 열림 (키보드는 입력칸에 바로 입력) ---------- */
/* 패드 글자판 (12/11: 크리에이터 명은 한글도 · [한/영] 칸으로 바꿈 · 자음 · 모음을 차례로 고르면 글자로 모임 — 부스 랭킹 이름 입력과 같은 방식) */
const OSK_EN='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.'.split(''),OSK_COL=10,
  OSK_KO='ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉ'.split('').concat('ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ'.split(''));
const HG_CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',HG_JUNG='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',
  HG_JONG=['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'],
  HG_VV={'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ'},
  HG_CC={'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
/* 자모 → 글자 (부스 hgCompose 그대로) */
function hgCompose(seq){let out='',c=null,v=null,jp=[];
  const syl=()=>c!=null&&v!=null?String.fromCharCode(0xAC00+(HG_CHO.indexOf(c)*21+HG_JUNG.indexOf(v))*28+HG_JONG.indexOf(jp.length===2?HG_CC[jp[0]+jp[1]]:jp[0]||'')):(c!=null?c:'')+(v!=null?v:'');
  const flush=()=>{out+=syl();c=v=null;jp=[];};
  for(const t of seq){
    if(!HG_JUNG.includes(t)){if(c!=null&&v!=null){if(!jp.length&&HG_JONG.includes(t)){jp=[t];continue;}if(jp.length===1&&HG_CC[jp[0]+t]){jp.push(t);continue;}}flush();c=t;continue;}
    if(c!=null&&v!=null&&jp.length){const nc=jp.pop();flush();c=nc;v=t;continue;}   /* 받침이 다음 글자 첫소리로 */
    if(v!=null&&!jp.length&&HG_VV[v+t]){v=HG_VV[v+t];continue;}
    if(c!=null&&v==null){v=t;continue;}
    flush();v=t;}
  flush();return out;}
let OSK=null;   /* {id, cur, kb:'ko'|'en', pre: 확정된 글자, jam: 모으는 중인 자모} */
const oskHan=()=>!!OSK&&OSK.id==='nameIn';   /* 한글은 크리에이터 명만 (코드는 영문 · 숫자) */
const oskCh=()=>(oskHan()&&OSK.kb==='ko'?OSK_KO:OSK_EN).concat(oskHan()?['한/영','←','OK']:['←','OK']);
const oskMax=()=>+$(OSK.id).maxLength>0?+$(OSK.id).maxLength:12;
function oskOpen(id){if(id==='passIn')$(id).value='';OSK={id,cur:0,kb:id==='nameIn'?'ko':'en',pre:$(id).value,jam:[]};$('oskT').textContent=id==='nameIn'?'ID (크리에이터 명)':'코드';const f=$(id);if(f)f.blur();renderOsk();$('osk').hidden=false;}
function renderOsk(){if(!OSK)return;const v=$(OSK.id).value;$('oskV').textContent=(OSK.id==='passIn'?'*'.repeat(v.length):v)||'\u00a0';
  $('oskG').innerHTML=oskCh().map((c,i)=>`<b class="${i===OSK.cur?'on':''}${c.length>1?' wd':''}" data-k="${i}">${c}</b>`).join('');}
function oskClose(){if(!OSK)return;const id=OSK.id;OSK=null;$('osk').hidden=true;AU.sfx('ok');if(id==='nameIn')CFG.name=$('nameIn').value;}
function oskDir(d){const n=oskCh().length,rows=Math.ceil(n/OSK_COL);let r=Math.floor(OSK.cur/OSK_COL),q=OSK.cur%OSK_COL;
  if(d===4)q=(q+OSK_COL-1)%OSK_COL;if(d===2)q=(q+1)%OSK_COL;if(d===1)r=(r+rows-1)%rows;if(d===3)r=(r+1)%rows;OSK.cur=Math.min(n-1,r*OSK_COL+q);AU.sfx('move');renderOsk();}
function oskSet(v){$(OSK.id).value=v;renderOsk();}
function oskPick(){const c=oskCh()[OSK.cur],el=$(OSK.id);if(c==='←'){oskDel();return;}if(c==='OK'){oskClose();return;}
  if(c==='한/영'){OSK.pre=el.value;OSK.jam=[];OSK.kb=OSK.kb==='ko'?'en':'ko';OSK.cur=oskCh().length-3;AU.sfx('select');renderOsk();return;}   /* 판을 바꿔도 커서는 [한/영] 칸에 */
  if(HG_CHO.includes(c)||HG_JUNG.includes(c)){const j=OSK.jam.concat([c]),v=OSK.pre+hgCompose(j);if([...v].length>oskMax()){AU.sfx('move');return;}OSK.jam=j;AU.sfx('tap');oskSet(v);return;}
  OSK.pre=el.value;OSK.jam=[];if([...el.value].length>=oskMax()){AU.sfx('move');return;}OSK.pre=el.value+c;AU.sfx('tap');oskSet(OSK.pre);}
function oskDel(){const el=$(OSK.id);if(OSK.jam.length){OSK.jam.pop();AU.sfx('move');oskSet(OSK.pre+hgCompose(OSK.jam));return;}   /* 모으는 중이면 자모 하나씩 */
  OSK.pre=[...el.value].slice(0,-1).join('');AU.sfx('move');oskSet(OSK.pre);}
function act(a,src){if(a&&a.startsWith('char:')){pickChar(a.slice(5));return;}
  if(a&&a.startsWith('kb:')){const id=a.slice(3);if(src==='pad')oskOpen(id);else $(id).focus();return;}   /* 패드 → 글자판 · 키보드 · 마우스 → 입력칸 */
  if(a&&a.startsWith('ctl:')){sendCtl(a.slice(4));return;}
  switch(a){
  case 'home2':askLeave();break;
  case 'enter':enterRoom('player');break;
  case 'code':enterCode();break;
  case 'fs':try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();}catch(e){}break;
  case 'settings':openSettings();break;
  case 'back':closeSettings();break;
  case 'ready':lobbyReady();break;
  case 'home':NET.auto=false;leaveToMain();break;
  case 'flt':CFG.filter=!CFG.filter;LS.set('filter2',CFG.filter);applyFilter();openSettings(true);break;
  case 'snd':CFG.sound=!CFG.sound;LS.set('sound',CFG.sound);AU.vol();openSettings(true);break;
}}
/* 욕설 방지: 닉네임에 아래 단어가 들어 있으면 사용 불가 (추가는 이 목록에 그대로 적으면 됨)
   공백 · 숫자 · 기호를 빼고 비교 → "씨 1 발", "f.u.c.k" 도 걸러짐 · 영문은 0→o 1→i 3→e 4→a 5→s @→a $→s 로 바꿔서도 비교 */
const BAD_WORDS=['시발','씨발','씨바','씨빨','씨팔','시팔','십팔','쓰발','쓰바','씹','ㅅㅂ','ㅆㅂ','ㅅ발','ㅆ발','시벌','씨벌','싀발',
  '병신','븅신','빙신','병쉰','ㅂㅅ','ㅄ','좆','좃','존나','졸라','존내','ㅈㄴ','개새','개색','개세','개쉐','새끼','새키','섀키','쌔끼','ㅅㄲ',
  '니미','니애미','느금','느개비','ㄴㄱㅁ','애미','애비','에미','엠창','앰창','염병','지랄','ㅈㄹ','미친','미췬','ㅁㅊ','또라이','돌아이','등신','썅','쌍놈','쌍년',
  '걸레','창녀','창년','보지','자지','섹스','야동','딸딸','꼴리','닥쳐','꺼져','엿먹','호로새','호로자','호래자','후장','빠구리','븅','찐따','한남','김치녀','된장녀','일베','메갈','틀딱','짱깨','쪽바리',
  'fuck','fuk','fck','fxck','shit','bitch','biatch','asshole','dick','pussy','cunt','nigger','nigga','faggot','bastard','slut','whore','porn','sex','penis','vagina','wtf','stfu','damn'];
function badName(s){s=String(s||'').toLowerCase();const a=s.replace(/[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g,''),b=s.replace(/[0134@$5]/g,c=>({'0':'o','1':'i','3':'e','4':'a','@':'a','$':'s','5':'s'}[c])).replace(/[^a-z]/g,'');
  return BAD_WORDS.some(w=>a.includes(w)||(/^[a-z]+$/.test(w)&&b.includes(w)));}
function needName(){const n=$('nameIn').value.trim().slice(0,10);if(!n){toast('ID(크리에이터 명)를 입력해 주세요');$('nameIn').focus();return false;}
  if(badName(n)){toast('사용할 수 없는 단어가 들어 있어요. 다른 ID를 입력해 주세요',3000);$('nameIn').value='';$('nameIn').focus();return false;}CFG.name=n;LS.set('name',n);return true;}
/* 크리에이터 무대 무대용: 고정 비밀번호 = 고정 방. 비밀번호가 맞으면 방 코드 없이 모두 같은 방(대기방)으로 바로 입장
   (화면에는 방 코드를 표시하지 않음 — 큰 화면 관전으로 비밀번호가 노출되지 않게) */
const STAGE_PASS='YCC1211',STAGE_ROOM='YCC1211T';   /* 12/11 16:50 임시 테스트 채널 (송출 PC 예전 버전과 분리) · 테스트 끝나면 'YCC1211' 로 되돌림 */
/* 진행자 코드: 비밀번호 칸에 이 코드를 넣으면 ([플레이어] · [관전] 어느 쪽이든) 진행자 기기 (진행 제어 버튼 · 키보드 · 마우스로 진행) · 같은 방 · 최대 OP_MAX 대 (주 기기 + 예비)
   · 기존 비밀번호로 [관전] = 송출 화면 (진행 제어 UI 없음 · 눌러도 진행되지 않음) */
const OP_PASS='MC1211',OP_MAX=Infinity;   /* 12/11: 진행자 기기 수 제한 없음 (코드만 맞으면 몇 대든 입장) */
/* 12/10: 플레이어 = 메인에서 크리에이터 명만 넣고 [입장하기] (비밀번호 없음) · 관전(송출) · 진행자 = 설정 화면 [코드] 칸에 코드 → [코드로 입장] */
function enterCode(){const p=$('passIn').value.trim().toUpperCase();if(p!==STAGE_PASS&&p!==OP_PASS){toast(p?'코드가 맞지 않습니다':'코드를 입력해 주세요');$('passIn').value='';$('passIn').focus();return;}
  LS.set('pass',p);enterRoom(p===OP_PASS?'op':'spectator');}   /* 맞으면 이 기기에 기억 (다음부터 [코드로 입장] 만) */
async function enterRoom(role){const op=role==='op';if(op)role='spectator';
  if(role==='player'&&!needName())return;   /* 관전 · 진행자는 닉네임 없이 */toast('입장하는 중…',8000);
  NET.op=op?1:0;NET.rj=0;NET.auto=role==='spectator';   /* auto: 관전 · 진행자는 끊기면 저절로 다시 들어감 (직접 나가면 끔) */
  try{await NET.connect(STAGE_ROOM,role,'any');$('toast').style.display='none';initLobby();}catch(e){toast(netErr(e),4000);}}
/* 진행자는 먼저 들어온 OP_MAX 대만: 접속자 목록이 바뀔 때마다 확인 → 넘치면 이 기기는 나감 (on 을 먼저 꺼서 자동 재접속도 안 함) */
function opOver(){if(!NET.on||!NET.op)return false;
  const ops=NET.readMembers().filter(m=>m.op),L=ops.filter(m=>!ops.some(x=>x.uid&&x.uid===m.uid&&x.t>m.t)),i=L.findIndex(m=>m.id===NET.id);if(i<OP_MAX)return false;   /* 같은 기기(uid)의 예전 접속(새로고침 · 재입장 전 · 아직 서버에 남은 것)은 세지 않음 → 진행자 기기가 다시 들어와도 자리가 있음 */
  NET.on=false;NET.auto=false;NET.close();leaveToMain();toast(`진행자 기기는 ${OP_MAX}대까지 접속할 수 있습니다`,4000);return true;}
function netErr(e){return{full:'방이 가득 찼습니다',timeout:'서버 응답이 없습니다. 잠시 후 다시 시도해 주세요',url:'서버 주소 설정 오류',closed:'서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요'}[e]||'연결 오류: '+e;}
function closeSettings(){show('main');}   /* 설정은 메인에서만 */
function openSettings(keep){$('setFlt').textContent='화면 필터: '+(CFG.filter?'켬':'끔');$('setSnd').textContent='사운드: '+(CFG.sound?'켬':'끔');if(!keep)show('settings');}
/* ---------- 대기방 (개인전) · 1P~4P 네 칸 · 칸마다 위에서부터 닉네임 / 캐릭터 / READY
   · 캐릭터는 입장 직후 캐릭터 선택창에서 각자 고름 (다른 사람이 고른 캐릭터는 선택 불가 · 방장이 확정)
   · 진행 제어 [START] (12/11: 들어온 플레이어 1~4명 · READY 안 해도) (관전 PC 만 · 플레이어는 시작 못 함) → 시나리오 · 타이틀 → 등록된 게임 연속 시작 (빈 자리는 AI, 남은 캐릭터 랜덤)
   · 혼자 연습(LOBBY.local)만 방장 START 로 바로 시작
   · 온라인(방장이 관리) / 연습(LOBBY.local, 서버 없이 AI와) ---------- */
/* ★ 테스트 기간 스위치 ★ TEST_AI = true  → 1명부터 READY 하면 시작 · 빈 자리는 AI가 채움 (테스트 2주 동안, 혼자서도 테스트 가능)
                         TEST_AI = false → 사람 4명이 모두 들어와 READY 해야 시작 · AI 없음 (실제 행사)
   (행사 때 false 로 바꾸면 혼자 실수로 READY 눌러도 시작되지 않음) */
const TEST_AI=true;
const MIN_HUMANS=TEST_AI?1:4;
const needHumans=()=>isLocal()?1:MIN_HUMANS;
let LOBBY=null;
const isLocal=()=>!!(LOBBY&&LOBBY.local);
const myId=()=>isLocal()?'local':NET.id;
const amHost=()=>isLocal()||NET.isHost;
/* 플레이어 버튼으로 진행(시작 · 다음 · 이어서)할 수 있는 방 = 혼자 연습(테스트)만 · 온라인 방은 진행 제어(관전 PC)로만 → 플레이어가 임의로 시작하지 못함 */
const plCtl=()=>isLocal();
/* 입장 → 플레이어는 캐릭터 선택창 먼저 (관전은 바로 대기방)
   · 방장이 아닌 플레이어는 대기방 정보를 받은 뒤에 선택창 (내 자리에 캐릭터가 없을 때만) → 게임 중에 다시 들어온 플레이어는 선택창 없이 바로 게임 */
function initLobby(){if(NET.isHost){LOBBY={slots:[null,null,null,null]};syncSlots();}else LOBBY=null;
  if(NET.role==='player'&&NET.isHost)openChar();else{show('lobby');renderLobby();focusMain();}if(NET.isHost)pushLobby();if(NET.isHost&&!NET.rj)NET.claim();else if(!NET.isHost)lobbyAsk();}   /* 재접속(rj)은 방장을 바로 맡지 않음 — 접속 직후엔 다른 기기 목록이 덜 들어와 내가 방장으로 보일 수 있음 → 대기방 정보(busy)를 받고 판단 */
/* 대기방 정보 요청: 들어오는 순간 방장이 보낸 대기방을 놓쳤으면 (접속이 끝나기 전에 온 메시지) 받을 때까지 다시 요청 */
function lobbyAsk(n=0){if(!NET.on||NET.isHost||GAME||(LOBBY&&n)||n>5)return;NET.send({t:'lq'},NET.hostId);setTimeout(()=>lobbyAsk(n+1),1500);}
/* ---------- 캐릭터 선택창: 카드 5장 · 다른 사람이 고른 캐릭터는 어둡게(선택 불가) · 고르면 방장이 확인 후 대기방으로 ---------- */
const mySlot=()=>LOBBY&&LOBBY.slots.find(s=>s&&s.id===myId());
function openChar(){show('char');renderChar();}
function renderChar(){if(screen!=='char')return;const L=LOBBY,taken={};if(L)L.slots.forEach((s,i)=>{if(s&&s.ch&&s.id!==myId())taken[s.ch]=i;});
  const cur=btns()[sel],curAct=cur&&cur.dataset.act;
  $('charList').innerHTML=CHARS.map(c=>{const B=CHS['card_'+c.id],t=taken[c.id],tk=t!=null;
    return `<div class="ch ${tk?'taken fr':'btn fr-item'}"${tk?'':` data-act="char:${c.id}"`}><div class="chimg"><img src="${B.src}" style="width:${B.w*3}px;height:${B.h*3}px"></div>`+
      `<b class="ol2">${esc(c.name)}</b><small>${tk?`<i style="color:${PCOL[t]}">${t+1}P</i> ${esc(L.slots[t].name)}`:'&nbsp;'}</small></div>`;}).join('');
  const B2=btns();let i=B2.findIndex(b=>b.dataset.act===curAct);if(i<0)i=Math.min(sel,B2.length-1);sel=Math.max(0,i);paintSel();}
function pickChar(ch){if(isLocal()||NET.isHost){hostPick(myId(),ch);return;}
  const s=mySlot();if(!s){toast('자리를 준비하는 중입니다. 잠시 후 다시 골라 주세요');return;}NET.send({t:'pick',ch},NET.hostId);
  if(!LOBBY.slots.some(o=>o&&o!==s&&o.ch===ch)){PICK_P={ch,at:performance.now()};s.ch=ch;s.ready=false;lobbyUpd();}}   /* 고르면 바로 대기방 (방장이 거절하면 선택창으로 돌아옴) */
let PICK_P=null;
/* 방장: 캐릭터 확정 (다른 칸이 이미 골랐으면 거절) */
function hostPick(id,ch){const s=LOBBY&&LOBBY.slots.find(s=>s&&s.id===id);if(!s||!CHARS.some(c=>c.id===ch))return;
  if(LOBBY.slots.some(o=>o&&o!==s&&o.ch===ch)){const m='이미 선택된 캐릭터입니다';if(id===myId())toast(m);else NET.send({t:'msg',m},id);pushLobby();return;}
  s.ch=ch;s.ready=false;pushLobby();}
/* 대기방 정보가 바뀌면: 캐릭터 선택창에서 내 캐릭터가 확정됐으면 대기방으로 · 대기방인데 내 캐릭터가 없으면(게임 중 입장 등) 선택창으로 */
function lobbyUpd(){const s=mySlot(),amP=isLocal()||NET.role==='player';
  if(screen==='char'){if(!amP||s&&s.ch){show('lobby');renderLobby();focusMain();}else renderChar();}
  else if(screen==='lobby'){if(amP&&s&&!s.ch)openChar();else renderLobby();}}
function players(){return NET.members.filter(m=>m.role==='player');}
/* 남은 캐릭터 중 랜덤 (다 쓰였으면 전체 중 랜덤) */
function randChar(used){const all=CHARS.map(c=>c.id),free=all.filter(c=>!used.has(c)),L=free.length?free:all;return L[Math.floor(Math.random()*L.length)];}
function syncSlots(){if(!LOBBY||isLocal())return;const ids=new Set(players().map(m=>m.id));
  LOBBY.slots=LOBBY.slots.map(s=>s&&!s.bot&&!ids.has(s.id)?null:s);
  for(const m of players()){if(LOBBY.slots.some(s=>s&&s.id===m.id))continue;const i=LOBBY.slots.findIndex(s=>!s);
    if(i>=0)LOBBY.slots[i]={id:m.id,uid:m.uid,name:m.name,ready:false,bot:false,ch:null};else NET.send({t:'full'},m.id);}}   /* 캐릭터는 각자 선택창에서 고름 */
function pushLobby(){if(!isLocal()&&NET.isHost)NET.send({t:'lobby',L:LOBBY,busy:MATCH||OP||GAME?1:0});lobbyUpd();}
function charImg(id,k=2){const B=CHS[charOf(id).big];return `<img src="${B.src}" style="width:${B.w*k}px;height:${B.h*k}px">`;}
function renderLobby(){const L=LOBBY,amP=isLocal()||NET.role==='player';
  for(let i=0;i<4;i++){const el=$('slot'+i),s=L&&L.slots[i],mine=!!(s&&s.id===myId()),hs=isLocal()&&!!(s&&s.id===hostSid()),rl=s&&s.ready?(hs?'START!':'READY!'):'',ch=s&&s.ch;
    el.className='pslot fr'+(mine?' me':'')+(s?'':' empty');el.style.setProperty('--pc',PCOL[i]);
    el.innerHTML=`<div class="pn"><span class="pp" style="background:${PCOL[i]}">${i+1}P</span><b class="ol2">${s?esc(s.name):'빈 자리'}</b></div>`+
      `<div class="pc"><img class="arw${mine&&amP?'':' off'}" src="${CHS.ui_arrow}">${ch?charImg(ch):'<span class="q">'+glyphImg('?',4,'#7fe0ff')+'</span>'}<div class="pcn">${ch?esc(charOf(ch).name):s?'캐릭터 선택 중':'입장 대기 중'}</div></div>`+   /* 화살표 · 캐릭터 · 이름을 한 묶음으로 칸 세로 가운데 (화살표 자리는 모든 칸에 비워 둬서 높이를 맞춤) */
      (mine&&amP&&ch?`<div class="btn rdy ${s.ready?'fr-on on':'fr-item'}" data-act="ready">${rl||(hs?'START':'READY')}</div>`:`<div class="rst fr${rl?' on':''}">${s?rl||(ch?'대기 중':'선택 중'):'&nbsp;'}</div>`);}
  document.querySelectorAll('#scr-lobby .pn b').forEach(b=>fitText(b,32,16));   /* 긴 닉네임은 칸에 맞춰 16px */
  {const rb=document.querySelector('#scr-lobby [data-act=ready]');if(rb&&PRESS[0]==='ready'&&performance.now()-PRESS[1]<120)rb.classList.add('press'),setTimeout(()=>rb.classList.remove('press'),120);}   /* 다시 그려진 READY 버튼에도 누름 효과 이어서 */
  if(!btns()[sel])sel=0;paintSel();}
/* 처음 대기방에 들어오면 내 READY 버튼에 커서 */
function focusMain(){const L=btns(),i=L.findIndex(b=>b.dataset.act==='ready');sel=i<0?0:i;paintSel();}
function lobbyReady(){if(!LOBBY||!(isLocal()||NET.role==='player'))return;if(amHost())hostReady(myId());else NET.send({t:'ready'},NET.hostId);}
/* 혼자 연습: 방장 칸 = START (다른 사람이 모두 READY 일 때만 눌림) · 온라인은 모두 READY 만 → 시작은 진행 제어 */
const hostSid=()=>isLocal()?'local':NET.hostId;
function hostReady(id){const s=LOBBY.slots.find(s=>s&&s.id===id);if(!s||!s.ch)return;   /* 캐릭터를 골라야 READY */
  if(isLocal()&&id===hostSid()&&!s.ready){const hum=LOBBY.slots.filter(h=>h&&!h.bot);if(hum.length<needHumans()||hum.some(h=>h!==s&&!h.ready)){toast('모두 READY 해야 시작할 수 있습니다');return;}}
  s.ready=!s.ready;pushLobby();}
/* 혼자 연습: 모두 READY + 방장 START 인지 매 프레임 확인 → 바로 게임 시작 (누가 READY 를 풀면 방장 START 도 풀림) */
function lobbyTick(){if(screen!=='lobby'||!LOBBY||GAME||!amHost()||!plCtl())return;   /* 온라인: 시작은 진행 제어 [START] 로만 (방장 플레이어도 READY 만) */const hum=LOBBY.slots.filter(s=>s&&!s.bot),all=hum.length>=needHumans()&&hum.every(s=>s.ready),now=performance.now();
  if(!all){const h=hum.find(s=>s.id===hostSid());if(h&&h.ready){h.ready=false;pushLobby();}return;}
  lobbyStart();}   /* 카운트다운은 게임 화면에서 3초 */
/* 경기 = 미니게임 연속 (GAMES 순서 · 지금 4판) → 모두 끝나면 최종 결과 (판마다 받은 점수를 그대로 더한 누적 점수 순) */
let MATCH=null;
function lobbyStart(){if(!amHost())return;const used=new Set(LOBBY.slots.filter(s=>s&&s.ch).map(s=>s.ch));
  const slots=LOBBY.slots.map((s,i)=>{if(s){if(s.ch)return{...s};const ch=randChar(used);used.add(ch);return{...s,ch};}const ch=randChar(used);used.add(ch);return{id:0,name:'AI '+(i+1),bot:true,ready:true,ch};});AU.sfx('start');
  MATCH={order:GAMES.map(G=>G.id),i:0,res:[],slots};opStart();}   /* 오프닝(시나리오 → 타이틀) 뒤 첫 게임 */
const placePts=ps=>ps.map(v=>4-ps.filter(w=>w>v).length);   /* 1위 4점 … 4위 1점 · 같은 점수는 같은 순위 */
function standings(res){const tot=[0,0,0,0],first=[0,0,0,0];res.forEach(R=>placePts(R.ps).forEach((v,i)=>{tot[i]+=v;if(v===4&&R.ps[i]>0)first[i]++;}));return{tot,first};}
const totals=res=>{const t=[0,0,0,0];res.forEach(R=>R.ps.forEach((v,i)=>{t[i]+=v|0;}));return t;};   /* 누적 점수 */
function matchInfo(){return{i:MATCH.i,n:MATCH.order.length};}   /* 설명창의 "게임 n / 3" */
function startMatchGame(){const gid=MATCH.order[MATCH.i],slots=MATCH.i>0&&GAME&&GAME.slots?GAME.slots.map(s=>({...s})):MATCH.slots;
  startHost(gid,slots,isLocal());GAME.match=matchInfo();GAME.seed=GAME.sim.seed;if(!isLocal()){NET.send({t:'start',slots:GAME.slots,gid,M:GAME.match,seed:GAME.seed,MT:MATCH});sendFull();
    NET.send({t:'s',g:GAME.gid,S:GAME.sim.snap(true),ev:[],ai:GAME.slots.map(s=>s.left?2:0)});}toGame();}   /* 첫 장면 한 장: 다른 기기의 설명창 뒤 화면 */
function toLobby(){opHide();NET.unkeep();FIN_F=null;GAME=null;RES_AT=0;FIN_T.forEach(clearTimeout);FIN_T=[];$('resFx').hidden=true;
  if(isLocal()){LOBBY.slots.forEach(s=>{if(s)s.ready=false;});show('lobby');renderLobby();focusMain();return;}
  if(NET.isHost){if(!LOBBY)LOBBY={slots:[null,null,null,null]};LOBBY.slots=LOBBY.slots.map(s=>s&&s.bot?null:s);LOBBY.slots.forEach(s=>{if(s)s.ready=false;});syncSlots();pushLobby();}show('lobby');lobbyUpd();focusMain();}
function backToRoom(){if(isLocal()){toLobby();return;}if(!NET.isHost)return;NET.send({t:'tolobby'});toLobby();}
function leaveToMain(){opHide();FIN_F=null;NET.close();GAME=null;LOBBY=null;MATCH=null;RES_AT=0;OSK=null;$('osk').hidden=true;FIN_T.forEach(clearTimeout);FIN_T=[];$('resFx').hidden=true;show('main');}
function onMembers(wasHost){
  if(opOver())return;
  if(wasHost===NET.id&&!NET.isHost&&!GAME&&!OP){LOBBY=null;lobbyAsk();}   /* 잠깐 방장으로 보였다가 아님 (재접속 직후) → 진짜 방장에게 지금 진행 상황을 받음 */
  if(wasHost&&wasHost!==NET.hostId&&NET.isHost)hostTakeover();   /* 방장(관전 PC 등)이 끊김 → 이 기기가 이어받아 그대로 진행 (대기방으로 돌아가지 않음) · 다른 기기는 새 방장 화면을 그대로 따라감 */
  if(NET.isHost&&(GAME||OP||screen==='result'))NET.keep();   /* 경기 중 방장 → 그대로 유지 표시 */
  if(NET.isHost){if(!LOBBY)LOBBY={slots:[null,null,null,null]};
    if(GAME&&GAME.host){let drop=0;for(const s of GAME.slots)if(s.human&&!s.left&&!NET.members.some(m=>m.id===s.id)){s.bot=true;s.left=true;drop=1;toast(`${s.name} 님 연결이 끊겼습니다 · 같은 ID로 다시 들어오면 이어서 플레이`,3000);}
      if(drop)pzOn();   /* 플레이 중이면 모두 멈추고 재접속을 기다림 (재개는 진행 제어로만) */
      /* 튕긴 플레이어가 같은 ID로 다시 들어오면 원래 자리로 (게임 · 대기방 자리 모두) */
      for(const m of players()){if(GAME.slots.some(s=>s.id===m.id))continue;const i=GAME.slots.findIndex(s=>s.human&&s.left&&s.name===m.name&&(!s.uid||!m.uid||s.uid===m.uid));if(i<0)continue;const s=GAME.slots[i],old=s.id;
        s.id=m.id;s.left=false;s.bot=false;if(GAME.sim.dn&&!GAME.ended)GAME.sim.dn[i]=0;const ls=LOBBY&&LOBBY.slots.find(x=>x&&x.id===old);if(ls)ls.id=m.id;
        toast(`${s.name} 님이 다시 들어왔습니다`,2500);NET.send({t:'msg',m:`${s.name} 님이 다시 들어왔습니다`});}
      sendFull();}
    else{syncSlots();pushLobby();return;}}
  lobbyUpd();}
function onNetLost(){const spec=NET.role==='spectator';toast('서버 연결이 끊겼습니다',4000);if(!(GAME&&GAME.local))leaveToMain();if(spec)specRejoin(0);}
/* 관전 PC: 연결이 끊기면 저절로 다시 관전으로 들어감 (2초마다 · 약 1분) → 들어오자마자 방장이 지금 단계(오프닝 · 설명 · 플레이 · 결과 · 최종)를 보내 줌 */
/* 12/10: 진행자는 시도 횟수 제한 없음 (관전은 약 1분) · 한 번에 하나만 (화면이 다시 보일 때 등 여러 곳에서 불러도 겹치지 않게) · 직접 나간 기기(auto 꺼짐)는 다시 들어가지 않음 */
let RJ_T=0,RJ_BUSY=false;
function specRejoin(n){if(NET.on||!NET.auto||screen!=='main'||RJ_BUSY||(!NET.op&&n>30))return;clearTimeout(RJ_T);toast(NET.op?'진행자 기기 다시 연결하는 중…':'관전 화면 다시 연결하는 중…',2500);
  RJ_T=setTimeout(async()=>{if(NET.on||!NET.auto||screen!=='main'||RJ_BUSY)return;RJ_BUSY=true;
    try{await NET.connect(STAGE_ROOM,'spectator','any');RJ_BUSY=false;NET.rj=1;$('toast').style.display='none';initLobby();}catch(e){RJ_BUSY=false;specRejoin(n+1);}},n?2000:300);}
/* 연결 확인 (12/10): 휴대폰 화면이 꺼졌다 켜지거나 와이파이가 잠깐 끊기면, 연결이 죽었는데도 한동안(30초~1분) 모름 → 컨트롤러를 눌러도 아무 일도 안 일어남
   → 2초마다 · 화면이 다시 보일 때 · 진행자 버튼을 누를 때 확인해서, 죽어 있으면 바로 끊김 처리 → 관전 · 진행자는 곧바로 다시 들어감 (진행 상황은 방장이 보내 줌)
   · 플레이어는 여기서 끊지 않음 (서버 쪽 자동 재연결에 맡김 · 끊기면 기존처럼 메인 → 같은 ID 로 다시 들어오면 제자리) */
function netAlive(){if(!NET.on||!NET.ch)return false;if(window.__FAKE_RT)return NET.ch.joined!==false;
  try{const r=SBC&&SBC.realtime;return(!r||!r.isConnected||r.isConnected())&&(NET.ch.state==null||NET.ch.state==='joined');}catch(e){return true;}}
let NET_BAD=0;
function netCheck(now){if(!NET.on||NET.role!=='spectator')return true;if(netAlive()){NET_BAD=0;return true;}if(!now&&++NET_BAD<2)return true;   /* 잠깐(2초 미만) 다시 붙는 중이면 기다림 */
  NET_BAD=0;NET.on=false;NET.close();onNetLost();return false;}
setInterval(()=>netCheck(false),2000);
for(const ev of['visibilitychange','online','pageshow','focus'])addEventListener(ev,()=>{if(document.visibilityState!=='visible')return;netCheck(true);if(!NET.on)specRejoin(0);});
/* 방장 이어받기: 받아 둔 화면 상태(마지막 장면) · 입력 기록 · 경기 기록(MATCH)으로 방장 계산을 이어서 맡음
   · AI 자리: 받아 둔 기록 끝까지 재생한 뒤 이 기기가 AI 입력을 만듦 · 사람 자리: 플레이어가 새 방장에게 기록을 보냄 */
function hostTakeover(){if(!GAME||GAME.host||GAME.local||screen==='result')return;   /* 최종 결과 중: 게임은 이어받지 않음 (FIN_F 로 결과 화면 · 진행 제어 [대기방으로] 만) */
  const G=GAME,S=LASTS||viewState(),sim=GDEF.newSim(G.slots.map(s=>({...s})),{local:false});
  sim.seed=G.seed;sim.slots=G.slots;sim.pd=G.pd;G.pd.host=sim;G.pd.seed=G.seed;
  if(S&&(S.f>0||S.ph!=='cd')){sim.f=S.f|0;sim.ph=S.ph;sim.t=S.t|0;sim.tm=S.tm|0;sim.ps=(S.ps||[0,0,0,0]).slice();sim.dn=(S.dn||[0,0,0,0]).slice();sim.fz=S.fz?1:0;sim.pzm=S.pzm|0;if(S.ph==='play')sim.p0=sim.f-(sim.sec*60-sim.tm);}
  G.slots.forEach((s,i)=>{const B=G.pd.E[i],L=G.pd.L[i],T=G.pd.T[i];if(!s.bot||s.left)return;   /* AI 기록의 빈 곳은 채워 둠 (보낼 방장이 없음) */
    for(let f=0;f<L.length;f++){if(L[f]==null)L[f]=0;if(GAME.gid==='dance'&&T[f]==null)T[f]=f?T[f-1]+166667/1000:0;}if(B)B.tobot=1;});
  G.sim=sim;G.host=true;G.buf=[];
  if(S&&S.pz){G.pz={cd:0};sim.pz=1;}
  if(G.gresG){G.R={ps:G.gresG.ps.slice(),lines:(G.gresG.lines||[]).slice()};G.ended=true;G.endAt=0;}else if(S&&S.ph==='end'){G.ended=true;G.endAt=performance.now();sim.done=true;}
  if(!MATCH)MATCH={order:GAMES.map(x=>x.id),i:G.match?G.match.i:0,res:[],slots:G.slots};}

function onNet(o){switch(o.t){
  case 'lq':if(NET.isHost){if(screen==='result'&&FIN_F)NET.send({t:'final',F:FIN_F,n:FIN_N},o.from);else if(GAME&&GAME.host)sendFull();else if(OP)opSend(true);else if(LOBBY)pushLobby();}break;   /* 늦게 들어온 기기: 지금 단계 (최종 결과 · 게임 · 오프닝 · 대기방) */   /* 늦게 들어온 기기가 요청: 대기방 정보 · 게임 중이면 전체 상태 (튕겼다 돌아온 플레이어는 설명창 중에도 바로 자리로) */
  case 'hc':if(NET.on)NET.applyMembers(NET.readMembers());break;   /* 관전 PC 가 방장을 맡음 */
  case 'lobby':if(o.from===NET.hostId){if(NET.role==='spectator'&&!GAME&&!OP&&!o.busy&&screen==='lobby')NET.claim();   /* 관전 PC 는 경기가 없을 때만 방장을 맡음 (진행 중 다시 들어와도 이어받은 방장 그대로) */const first=!LOBBY;LOBBY=o.L;
    if(PICK_P){const s=mySlot();if(s&&!s.ch&&performance.now()-PICK_P.at<2500&&!LOBBY.slots.some(x=>x&&x!==s&&x.ch===PICK_P.ch))s.ch=PICK_P.ch;else PICK_P=null;}   /* 방장이 아직 처리 전인 대기방 정보: 고른 캐릭터 유지 */if(LOBBY.slots.some(s=>s&&s.id===NET.id))NET.role='player';const was=screen;lobbyUpd();if(screen==='lobby'&&(first||was!=='lobby'))focusMain();}break;
  case 'ready':if(NET.isHost&&!GAME&&LOBBY)hostReady(o.from);break;
  case 'pick':if(NET.isHost&&!GAME&&LOBBY)hostPick(o.from,o.ch);break;
  case 'full':if(NET.role!=='spectator')toast('자리가 꽉 차서 관전으로 들어갑니다',3000);NET.role='spectator';lobbyUpd();break;
  case 'msg':toast(o.m);break;
  case 'start':if(o.from===NET.hostId){HOST_OP=0;startView(o.gid,o.slots);GAME.match=o.M;GAME.seed=o.seed;if(o.MT)MATCH=o.MT;toGame();}break;
  case 'F':{if(o.from!==NET.hostId)break;const sd=o.F&&o.F.seed;
    if(GAME&&!GAME.host&&o.gid&&(o.gid!==GAME.gid||sd!=null&&GAME.seed!=null&&sd!==GAME.seed)&&screen!=='result'){startView(o.gid,o.slots);GAME.seed=sd;toGame();}   /* 시작 알림을 놓쳤으면 여기서 따라감 (같은 게임을 다시 시작한 경우 포함) */
    if(GAME&&!GAME.host){if(GAME.seed==null)GAME.seed=sd;if(o.slots)GAME.slots=o.slots;if(GDEF.applyFull&&(sd==null||sd===GAME.seed))GDEF.applyFull(GAME.pd,o.F);}
    else if(!GAME&&o.slots&&o.gid&&screen!=='result'&&(NET.role==='spectator'||o.slots.some(s=>s.id===NET.id&&!s.left))){startView(o.gid,o.slots);GAME.seed=sd;if(o.M)GAME.match=o.M;   /* 게임 중에 들어온 관전 · 튕겼다가 다시 들어온 플레이어 */
      if(myIndex()>=0){GAME.pd.rejoin=1;toast(`환영합니다 ${CFG.name} 님!`,2500);}if(GDEF.applyFull)GDEF.applyFull(GAME.pd,o.F);
      const I=o.I||{};if(!I.intro)GAME.intro=0;INTRO_PG=I.pg|0;toGame();if(I.G){showGres(I.G);if(I.acc&&!I.G.first)showAcc();}}   /* 설명창 · 결과창 · 누적 공개까지 지금 단계 그대로 */
    if(o.MT&&!NET.isHost)MATCH=o.MT;break;}   /* 경기 기록 (방장을 이어받을 때 씀) */
  case 's':if(GAME&&!GAME.host&&o.g===GAME.gid){if(GAME.intro>0&&o.S&&o.S.f>0)endIntro();recvSnap(o);}
    else if(!GAME&&(NET.role==='spectator'||screen==='char'||screen==='lobby')&&o.g&&screen!=='result'){const n=performance.now();if(n-(onNet.askF||0)>3000){onNet.askF=n;NET.send({t:'gm',g:o.g,need:-1},NET.hostId);}}break;   /* 게임 중에 들어온 관전: 방장에게 전체 상태(F) 요청 */   /* 다른 게임의 화면은 무시 · 'go' 를 놓쳤어도 화면이 움직이면 설명창 닫음 */
  case 'go':if(GAME&&!GAME.host)endIntro();break;
  case 'op':if(o.from===NET.hostId&&!NET.isHost){if(o.MT)MATCH=o.MT;hostOpRecv(o);opRecv(o);}break;   /* 오프닝 장면 (방장 기준) · 12/11: 지금 버전은 오프닝이 없으므로 이 신호 = 방장이 예전 버전 (hostOpRecv) */
  case 'ipg':if(GAME&&GAME.intro>0&&o.g===GAME.gid){INTRO_PG=o.p|0;renderIntro();}break;   /* 진행자가 넘긴 설명 페이지 → 송출 · 플레이어 · 다른 진행자 모두 */
  case 'gacc':if(o.from===NET.hostId&&GAME&&!GAME.host&&o.g===GAME.gid)showAcc();break;   /* 누적 점수 공개 */
  case 'gres':if(o.from===NET.hostId&&GAME&&!GAME.host&&o.G&&o.G.gid===GAME.gid)showGres(o.G);break;
  case 'in':if(GAME&&GAME.host){const i=GAME.slots.findIndex(s=>!s.bot&&s.id===o.from);if(i>=0)hostInput(i,o.e);}break;
  case 'gm':if(GAME&&o.g===GAME.gid&&GDEF.onMsg)GDEF.onMsg(o,GAME.host?GAME.sim:null);break;   /* 게임이 직접 주고받는 메시지 (부스 게임: 입력 기록 · 점수) */
  case 'final':if(o.from===NET.hostId)showFinal(o.F,o.n|0);break;   /* 늦게 들어온 관전도 (그 기기에만 · n = 이미 공개한 단계) */
  case 'fstep':if(o.from===NET.hostId&&screen==='result'&&FIN_F)finStep(o.n|0);break;   /* 최종 결과 순위 공개 단계 */
  case 'ctl':if(NET.isHost){const m=NET.members.find(x=>x.id===o.from);if(m&&(m.op||m.role==='spectator'&&!['lobby','restart','sk'].includes(o.c))&&!ctlDup(o.c,o.from))hostCtl(o.c,o.from);}break;   /* 진행자 · 관전 PC([다음] 만) → 방장이 실행 */   /* 진행자(진행 제어) → 방장이 실행 */
  case 'tolobby':if(o.from===NET.hostId)toLobby();break;}}
/* ---------- 오프닝: 대기방 START → 시나리오(부스와 같은 장면) → 타이틀(부스와 같은 화면) → 진행 제어 [게임 시작] → 첫 게임 설명창 ----------
   · 화면 · 그림 · 소리는 부스 그대로 (BOOTH.op = 부스 scenario.js · cutscene.js · make_booth.py 가 가져옴)
   · 저절로 넘어가지 않음: 진행 제어(관전 PC) [다음] [건너뛰기] [게임 시작] · 관전은 Enter · Tab · 마우스(화면 클릭 = 다음 · SKIP = 건너뛰기, 두 번)
   · 플레이어 버튼 · 키보드 · 마우스는 혼자 연습에서만 (온라인은 진행 제어로만)
   · 방장 = 기준: 장면 번호를 바뀔 때마다 · 1초마다 보냄 → 다른 기기는 같은 장면으로 맞춤 (늦게 들어온 기기 · 빠진 메시지도 따라옴) */
let OP=null,OP_ACC=0,OP_TOAST=0;   /* OP = {ph:'scn' 시나리오 | 'title' 타이틀, W: 방장 장면 {i,full,end}, k: 타이틀 캔버스 배율, sk · st: 마지막으로 보낸 내용 · 시각} */
const opOK=()=>typeof BOOTH!=='undefined'&&!!BOOTH.op;
function opMount(){if($('scn'))return;const O=BOOTH.op,st=document.createElement('style');st.textContent=O.css;document.head.appendChild(st);
  $('stage').insertAdjacentHTML('beforeend',O.html+'<img id="logo" alt="" hidden>');$('logo').src=LOGO;   /* 타이틀의 게임기 화면 로고 = 부스와 같은 그림 */
  $('stage').addEventListener('pointerdown',e=>{if(!OP||!e.target.closest('#scn,#cut'))return;e.stopPropagation();AU.init();BOOTH.sfxInit();opPress(e.target.id==='scnSkip');},true);}   /* 부스 시나리오가 직접 받던 클릭은 막고 여기서 처리 */
/* 방장: 대기방 START 뒤 (MATCH 를 만든 다음) */
function opStart(){OP=null;AU.sfx('start');if(!isLocal())MATCH.slots.forEach(s=>{if(!s.bot&&!NET.members.some(m=>m.id===s.id)){s.human=true;s.bot=true;s.left=true;}});startMatchGame();}   /* 12/11: 시나리오 · 타이틀 모두 뺌 → 대기방 START 뒤 바로 첫 게임 설명창 (예전 opEnd 의 나간 자리 처리만 남김) */
function opShow(ph){opMount();const O=BOOTH.op;if(!OP)OP={ph:''};show('op');BOOTH.sfxInit();
  opTitle();}   /* 12/11: 시나리오 장면 모두 뺌 → 언제나 타이틀 (부스 scenario.js 는 무대용에 넣지 않음 · make_booth.py) */
/* 시나리오가 끝남 (마지막 장면 · 건너뛰기) → 타이틀 */
function opScnDone(){if(!OP)return;opTitle();if(amHost())opSend(true);}
function opTitle(){if(!OP||OP.ph==='title')return;const O=BOOTH.op;OP.ph='title';O.setMode('title');O.Title.start();opSize();$('cut').hidden=false;$('ttl').hidden=false;$('ttl').classList.remove('ready');
  $('ttl').querySelector('.ttlPress').textContent=plCtl()||NET.op?'PRESS ANY BUTTON':'GET READY!';AU.bgm(true);CTL_KEY='';renderCtl();}   /* 플레이어 · 송출 화면: 누를 버튼이 없으므로 GET READY! */
/* 타이틀 캔버스: 화면 픽셀에 맞춘 정수 배율 (부스와 같은 구도 TTL_VIEW) */
function opSize(){if(!OP||OP.ph!=='title')return;const O=BOOTH.op,k=Math.max(1,Math.round(1280*SC*(devicePixelRatio||1)/O.W));OP.k=k;
  for(const c of [$('cutCv'),$('cutFg')]){c.width=O.W*k;c.height=O.H*k;const x=c.getContext('2d');x.imageSmoothingEnabled=false;}}
function opDraw(){const O=BOOTH.op,V=O.V,k=OP.k,cg=$('cutCv').getContext('2d'),cf=$('cutFg').getContext('2d');cg.setTransform(k,0,0,k,-V.x*k,-V.y*k);
  cf.setTransform(1,0,0,1,0,0);cf.clearRect(0,0,$('cutFg').width,$('cutFg').height);cf.setTransform(k,0,0,k,-V.x*k,-V.y*k);O.Title.draw(cg,cf);$('ttl').classList.toggle('ready',O.Title.t>=OP_LOCK);}
const OP_LOCK=70;   /* 타이틀이 뜬 뒤 약 1초는 [게임 시작] 을 받지 않음 (부스 TITLE_LOCK 과 같음 · 연타로 바로 넘어가지 않게) */
/* 방장이 실행: sn 다음 · sk 건너뛰기 · go 게임 시작 (타이틀에서) */
function opAct(c,say=toast){if(!OP||!amHost())return;const O=BOOTH.op;
  if(OP.ph==='scn'){if(c==='sk')O.Scn.stage.skip();else if(c==='sn')O.Scn.stage.adv();else if(c==='pp')O.Scn.stage.prev();else say('시나리오가 끝난 뒤 시작할 수 있습니다');opSend(true);return;}
  if(OP.ph==='title'){if(c==='sk'||c==='pp')return;   /* 12/11: 시나리오가 없으므로 타이틀에서 되돌아갈 곳 없음 */if(O.Title.t<OP_LOCK)return;opEnd();}}
/* 타이틀에서 [◀ 이전]: 시나리오 n 번 장면으로 되돌아감 (모든 기기) */
function opBackScn(n){if(!OP)return;const O=BOOTH.op;OP.ph='scn';OP.W=null;$('cut').hidden=true;AU.bgm(false);O.Scn.start(opScnDone);O.Scn.stage.jump(n);CTL_KEY='';renderCtl();}
/* 지금 시나리오 장면 번호 (진행 제어 [◀ 이전] 표시용) */
function opScnI(){try{return OP&&OP.ph==='scn'&&screen==='op'?BOOTH.op.Scn.stage.st().i:0;}catch(e){return 0;}}
/* 타이틀 → 첫 게임 (그사이 나간 플레이어 자리는 연결 끊김으로 → 다시 들어오면 그 자리로) */
function opEnd(){if(!OP||!MATCH)return;AU.sfx('start');if(!isLocal())MATCH.slots.forEach(s=>{if(!s.bot&&!NET.members.some(m=>m.id===s.id)){s.human=true;s.bot=true;s.left=true;}});opHide();startMatchGame();}
/* 화면 클릭 · 버튼: 관전 = 진행 제어와 같음 · 혼자 연습 = 바로 · 온라인 플레이어 = 안내만 */
function opPress(skip){if(!OP)return;const c=skip?'sk':OP.ph==='title'?'go':'sn';
  if(NET.on&&NET.role==='spectator'){if(!NET.op)return;if(c==='go'&&!ctlReady('go'))return;sendCtl(c);return;}   /* 송출 화면: 눌러도 아무 일 없음 */
  if(plCtl()){opAct(c);return;}
  const n=performance.now();if(n-OP_TOAST>3000){OP_TOAST=n;toast('진행자가 넘겨 줍니다',1800);}}
/* 방장: 장면이 바뀌었으면(또는 1초마다) 모두에게 */
function opSend(force){if(!OP||!NET.on||isLocal()||!NET.isHost)return;const s=OP.ph==='scn'?BOOTH.op.Scn.stage.st():{},k=OP.ph+s.i+s.full+s.end,n=performance.now();
  if(!force&&k===OP.sk&&n-(OP.st||0)<1000)return;OP.sk=k;OP.st=n;NET.send({t:'op',ph:OP.ph,i:s.i,full:s.full?1:0,end:s.end?1:0,MT:MATCH});}   /* MT: 경기 기록도 같이 (방장이 나가도 남은 기기가 첫 게임을 시작할 수 있게) */
/* 다른 기기: 방장 오프닝 상태 받기 */
function opRecv(o){return;   /* 12/11: 오프닝(타이틀) 없음 → 무시 */if(GAME||screen==='result')return;
  if(!OP||screen!=='op'){OP={ph:''};opShow('title');return;}   /* 12/11: 시나리오 없음 → 처음 받으면 바로 타이틀 */
}   /* 이미 타이틀이면 그대로 (예전 시나리오 장면 맞추기 · [◀ 이전] 은 없앰) */
/* 12/11: 방장(관전 PC)이 예전 버전(타이틀 있음)일 때 — 방장은 타이틀에서 [게임 시작](go)을 기다리는데, 지금 버전 기기는 오프닝 신호를 무시해 대기방에 남아
   [START] 만 보여서 눌러도 아무 일도 없던 것 (관전 PC 가 실행.bat 로 예전 index.html 을 연 경우 등)
   → 방장이 오프닝 신호를 보내는 동안(1초마다)은 진행자 [다음] = [게임 시작] → 방장이 첫 게임 시작 · 진행자 · 관전 기기에 새로고침 안내 */
let HOST_OP=0,HOST_OP_T=0;
const hostOp=()=>!!HOST_OP&&!GAME&&screen==='lobby'&&performance.now()-HOST_OP<3000;
function hostOpRecv(o){if(GAME||screen==='result'||o.ph!=='title'){HOST_OP=0;return;}const was=hostOp();HOST_OP=performance.now();if(!was){CTL_KEY='';renderCtl();}
  if(NET.op&&HOST_OP-HOST_OP_T>15000){HOST_OP_T=HOST_OP;toast('방장 기기(관전 PC)가 예전 버전입니다 · [게임 시작] 으로 넘기고, 쉬는 시간에 관전 PC 를 최신 버전으로 새로고침해 주세요',5000,true);}}
setInterval(()=>{if(HOST_OP&&!hostOp()){HOST_OP=0;CTL_KEY='';renderCtl();}},500);   /* 신호가 끊기면(방장이 첫 게임을 시작 · 나감) 원래 [START] 로 */
/* 매 프레임 (60분의 1초 단위로 진행) */
function opTick(dt){if(!OP||screen!=='op')return;const O=BOOTH.op;OP_ACC+=dt;
  while(OP_ACC>=1000/60){OP_ACC-=1000/60;if(OP.ph==='scn'){O.Scn.update();if(!amHost()&&OP.W)O.Scn.stage.sync(OP.W.i,OP.W.full,OP.W.end);}else if(OP.ph==='title')O.Title.update();}
  if(amHost())opSend(false);if(OP&&OP.ph==='title')opDraw();}
/* 오프닝 닫기 (게임 시작 · 대기방 · 메인으로) */
function opHide(){OP=null;OP_ACC=0;if(!opOK()||!$('scn'))return;const O=BOOTH.op;O.setMode('');O.ScnBgm.stop(.3);O.fxOff();   /* 시나리오 효과음(웅성웅성 · 반짝)도 끔 */$('scn').hidden=true;$('scn').classList.remove('blink');$('cut').hidden=true;}
/* ---------- 진행자 컨트롤러: 진행자 기기(MC 코드)는 게임 화면 대신 큰 버튼만 (송출 화면을 보며 진행) ----------
   [◀ 이전] 설명 페이지 앞으로 · [다음 ▶] 지금 단계의 진행 (START · 다음 장면 · 게임 시작 · 결과 보기 · 누적 점수 · 다음 게임 · 최종 결과 · 이어서 진행)
   아래 줄 = 그 밖의 버튼 (건너뛰기 · 일시정지 · 이 판 다시 · 대기방으로 — 되돌릴 수 없는 것은 두 번) · 왼쪽 위 [메인으로]
   키보드: Enter · Tab · → = 다음 · ← = 이전 · Esc = 시나리오 건너뛰기 · 이 기기는 소리 끔 (소리는 송출 PC 에서) */
let OPC_MUTE=false,OPC_KEY='';
const OPC_NX={start:'게임 시작',sn:'다음 장면',np:'다음 설명',go:'게임 시작',res:'결과 보기',acc:'누적 점수',next:'다음 게임',last:'최종 결과',resume:'이어서 진행',fn:'순위 공개'};
const opcNxName=c=>c==='fn'?finLabel():OPC_NX[c]||'';   /* 최종 결과: 4위 공개 → 3위 공개 → … → 1위 공개 */
const opcNext=()=>{const c=ctlPri();return OPC_NX[c]?c:'';};   /* 일시정지 · 대기방은 [다음] 이 아님 (아래 줄 버튼) */
function opcStat(){const old=NET.members.filter(m=>(m.v||0)<APP_VER).length;if(old&&screen==='lobby')return `예전 버전 기기 ${old}대 · 그 기기를 새로고침해 주세요`;if(screen==='lobby'&&hostOp())return '관전 PC 메인 타이틀 (예전 버전)';if(screen==='lobby'){const S=LOBBY?LOBBY.slots.filter(s=>s&&!s.bot):[];return `대기방 · READY ${S.filter(s=>s.ready).length} / ${S.length}`;}
  if(screen==='op'){if(!OP)return '';return '메인 타이틀';}
  if(screen==='result')return '최종 결과'+(FIN_F&&!FIN_F.local&&FIN_G.length?` · 공개 ${FIN_N} / ${FIN_G.length}`:'');if(!GAME||!GDEF)return '';const nm=GDEF.title||'';
  if(GAME.gresAt)return nm+(GAME.gacc&&!GAME.gresLast?' · 누적 점수':' · 결과');   /* 마지막 판은 누적 단계 없음 */if(GAME.intro>0)return `${nm} · 설명`;
  const S=LASTS;return nm+(!S?'':S.pz?' · 일시정지':S.ph==='end'?' · 끝':S.ph==='play'?' · 플레이 중':'');}
function opcRender(){const on=ctlOn();if(document.body.classList.contains('opc')!==on){document.body.classList.toggle('opc',on);fit();}   /* 세로 · 가로 화면 다시 맞춤 */if(on!==OPC_MUTE){OPC_MUTE=on;AU.vol();}$('opc').hidden=!on;if(!on){OPC_KEY='';return;}
  $('opcSt').textContent=opcStat();
  const L=ctlList(),nx=opcNext(),pv=L.includes('pp'),sub=L.filter(c=>c!==nx&&c!=='pp'&&c!=='np'),k=[nx,opcNxName(nx),pv,sub.join()].join('|');if(k===OPC_KEY)return;OPC_KEY=k;
  const P=$('opcPrev'),N=$('opcNext');P.dataset.act=pv?'ctl:pp':'';P.classList.toggle('off',!pv);
  N.dataset.act=nx?'ctl:'+nx:'';N.classList.toggle('off',!nx);N.querySelector('small').textContent=nx?opcNxName(nx):LASTS&&LASTS.ph==='play'&&!(GAME&&GAME.gresAt)?'플레이 중':'';
  $('opcSub').innerHTML=sub.map(c=>`<div class="btn fr-item" data-act="ctl:${c}">${CTL_SVG[c]||''}<span>${CTL_NAME[c].replace(/ ?▶/,'')}</span></div>`).join('');}
/* ---------- 게임 실행 ---------- */
/* 연결이 끊긴 자리는 그 판이 끝날 때까지 AI가 대신 플레이 */
let GAME=null,GDEF=null,LASTS=null;
/* 게임마다: 연습 + 설명(진행 제어 [게임 시작]을 누를 때까지) → 3초 카운트다운 → 플레이 → 끝 화면 → 진행 제어 [결과 보기] → 결과 점수창 → [누적 점수] → [다음 게임]
   → 다음 게임 … → 최종 결과(누적 점수 → 두구두구 → 순위 공개) → 진행 제어 [대기방으로] → 대기방
   · 혼자 연습만 방장 START 로 진행 (끝 화면은 END_SEC 초 뒤 결과 점수창)
   · 넘어가는 카운트다운은 모두 3초 이하 (자동으로 길게 기다리는 곳 없음) */
const END_SEC=2;   /* 혼자 연습: 모두 끝난 뒤 끝 화면 1초(게임 쪽 ph 'end') + 2초 = 약 3초 뒤 결과 점수창 */
const gdef=id=>GAMES.find(G=>G.id===id)||GAMES[0];
function startHost(gid,slots,local){GDEF=gdef(gid);const sim=GDEF.newSim(slots.map(s=>({...s,human:s.human!=null?s.human:!s.bot})),{local});   /* 다음 게임: 끊긴 사람 자리도 사람 자리로 (다시 들어오면 그 자리로) */GAME={host:true,local,sim,slots:sim.slots||slots,gid:GDEF.id,intro:1};}
function hostInput(i,e){GAME.sim.input(i,e);}
function startView(gid,slots){GDEF=gdef(gid);GAME={host:false,slots,gid:GDEF.id,pd:GDEF.newView?GDEF.newView():{},buf:[],intro:1};}
/* 게임 시작 전: 플레이어는 왼쪽 큰 화면에서 혼자 연습(점수 안 들어감 · 다른 기기와 안 맞춤) + 오른쪽에 설명 · 주의사항
   관전(큰 화면)은 설명창 · 진행 제어 [게임 시작] (혼자 연습은 방장 START) → 모두에게 'go' → 3초 카운트다운 → 본게임 */
/* 설명창: 플레이어 · 관전 모두 [게임 방법 | 기믹] 두 칸 한 화면 (12/10: 1페이지) · 왼쪽 큰 화면 = 플레이어는 연습 게임 · 관전은 부스 데모(자동 플레이) */
let INTRO_PG=0,INTRO_N=1;
function showIntro(){GAME.introAt=performance.now();$('intro').hidden=false;document.body.classList.add('intro');INTRO_PG=0;renderIntro();
  $('introF').innerHTML=isSpec()?'':plCtl()?'<b>START</b> 버튼을 누르면 3초 뒤 본게임 시작':'진행자가 시작하면 3초 뒤 본게임';}
function renderIntro(){if(!GAME||!GDEF)return;const M=GAME.match,G=GDEF,P=howParts(G),spec=isSpec(),
    head=`<div class="intro-h"><h3 class="ol">${esc(G.title)}</h3>`+(M&&!spec?`<span class="intro-m">연습 시간</span>`:'')+'</div>';
  INTRO_N=1;INTRO_PG=0;   /* 한 페이지 (기믹은 게임마다 6개 이하) */
  $('introBody').innerHTML=head+`<div class="intro-cols"><div class="ic-l">${P.how}</div>`+(P.gim.length?`<div class="ic-r"><div class="hw"><b>기믹</b><ul class="gml">${P.gim.join('')}</ul></div></div>`:'')+'</div>';
  CTL_KEY='';renderCtl();}
function introFlip(d){if(!GAME||!(GAME.intro>0)||INTRO_N<2)return;const n=clamp(INTRO_PG+d,0,INTRO_N-1);if(n===INTRO_PG)return;INTRO_PG=n;AU.sfx('move');renderIntro();
  if(NET.on)NET.send({t:'ipg',g:GAME.gid,p:n});}   /* 관전이 넘긴 페이지 → 모든 플레이어 설명창도 같이 */
/* 방장: 연습 중 START → 본게임 (연습 화면이 뜨자마자 누른 것은 무시) */
function introGo(){if(!GAME||!GAME.host||!plCtl()||!(GAME.intro>0)||performance.now()-GAME.introAt<800)return false;AU.sfx('ok');endIntro();return true;}
function endIntro(){if(!GAME||!(GAME.intro>0))return;GAME.intro=0;$('intro').hidden=true;document.body.classList.remove('intro');if(isSpec()&&GDEF.booth&&!document.body.classList.contains('specwide')){document.body.classList.add('specwide');fit();}   /* 관전: 설명창이 끝나면 4명 나란히 화면 */
  if(GAME.host&&!GAME.local)NET.send({t:'go'});}
/* 게임별 결과 점수창: 끝 화면 뒤 · 이번 게임 점수 순위 + 누적 점수 (확인 버튼을 누를 때까지) · 방장이 계산해 모두에게 보냄 */
function gresHost(now){const R=GAME.sim.result();R.gid=GAME.gid;GAME.R=R;
  const G={gid:GAME.gid,ps:R.ps,lines:R.lines||[],tot:totals(MATCH.res.concat([R])),last:MATCH.i>=MATCH.order.length-1,first:MATCH.i===0};   /* 첫 판은 누적 = 이번 판 → 누적 단계 없음 */
  if(!GAME.local)NET.send({t:'gres',G});showGres(G);}
/* 결과창: ① 이번 게임 점수 순위만 → ② 진행 제어 [누적 점수] (관전 Tab · 혼자 연습은 방장 START) → 모든 기기에서 점수가 누적 점수로 올라가며 누적 순위로 자리 바꿈 → ③ [다음 게임] */
function gresNextTxt(G){const nx=G.last?'최종 결과로':'다음 게임으로',acc=GAME.gacc;   /* 점수창 아래 안내 문구 없음 (진행은 진행 제어가 함) · 혼자 연습만 버튼 안내 */
  $('gresNext').innerHTML=plCtl()?(acc?`<i class="kp kp-a">X</i> 버튼을 누르면 ${nx}`:'<i class="kp kp-a">X</i> 버튼을 누르면 누적 점수'):'';}
function showGres(G){if(!GAME)return;GAME.gresAt=performance.now();GAME.gresLast=!!G.last;GAME.gresG=G;GAME.gacc=G.first||G.last?1:0;AU.sfx('end');   /* 첫 판(누적 = 이번 판) · 마지막 판(바로 최종 결과 · 12/10)은 누적 단계 없음 */const pl=placePts(G.ps),order=[0,1,2,3].sort((a,b)=>G.ps[b]-G.ps[a]||a-b);
  $('gresTitle').textContent=gdef(G.gid).title+' 결과';$('gresSec').hidden=true;$('gresNext').parentElement.classList.add('wait');gresNextTxt(G);
  $('gresBox').innerHTML=order.map(i=>{const s=GAME.slots[i]||{},rk=5-pl[i];
    return `<div class="rrow${rk===1&&G.ps[i]>0?' win':''}" data-i="${i}"><b class="rk">${rk}</b><i class="sw" style="background:${PCOL[i]}"></i><span class="ci">${s.ch?charImg(s.ch,1):''}</span>`+
      `<span class="nmw"><span class="nm" style="color:${PCOL[i]}">${esc(s.name||'')}</span><span class="gs">${esc(G.lines[i]||'')}</span></span><b class="sc"><small>이번 판</small><span>${G.ps[i].toLocaleString()}</span></b></div>`;}).join('');
  $('gres').hidden=false;document.querySelectorAll('#gresBox .nm').forEach(b=>fitText(b,32,16));CTL_KEY='';renderCtl();}
/* 방장: 누적 점수 → 이번 판 점수로 되돌리기 (진행 제어 [◀ 이전]) */
function gresBack(){if(!GAME||!GAME.host||!GAME.gresG||!GAME.gacc||GAME.fin)return false;const G=GAME.gresG;if(G.first||G.last)return false;if(!GAME.local)NET.send({t:'gres',G});showGres(G);return true;}
/* 방장: 누적 점수 공개 → 모두에게 */
function gresAcc(force){if(!GAME||!GAME.host||!GAME.R||GAME.gacc||GAME.fin)return false;if(!force&&performance.now()-GAME.gresAt<1500)return true;if(!GAME.local)NET.send({t:'gacc',g:GAME.gid});showAcc();return true;}
/* 작은 폭죽: el(위치 기준 상자) 안 (x, y) 에서 도트 조각이 퍼졌다 사라짐 · 글자 뒤에 깔림 (z-index 0) */
/* rw · rh = 시작 테두리 반지름 (숫자 뒤에서 터질 때: 숫자 바깥 테두리에서 시작해 글자 획 사이로 비치지 않게) */
function fwBurst(el,x,y,cols,n=12,R=56,rw=0,rh=0){for(let k=0;k<n;k++){const p=document.createElement('i'),a=k/n*Math.PI*2+Math.random()*.5,r=R*(.55+Math.random()*.45),cx=Math.cos(a),cy=Math.sin(a);
  p.className='fw-p';p.style.cssText=`left:${x}px;top:${y}px;--c:${cols[k%cols.length]};--sx:${Math.round(cx*rw)}px;--sy:${Math.round(cy*rh)}px;--dx:${Math.round(cx*(rw+r))}px;--dy:${Math.round(cy*(rh+r*.6))}px;animation-delay:${Math.random()*80|0}ms`;
  el.appendChild(p);setTimeout(()=>p.remove(),1100);}}
/* 누적 점수 공개: ① 이번 판 점수 → 누적 점수로 숫자가 드르륵 올라감 → ② 누적 점수 등장: 숫자가 커졌다 돌아오고 뒤에 작은 폭죽 → ③ 누적 순위대로 자리 바꿈
   ('누적' 글자는 숫자 위 줄에 따로 있어서 숫자가 커져도 가리지 않음) */
function showAcc(){const G=GAME&&GAME.gresG;if(!G||GAME.gacc)return;GAME.gacc=1;$('gresTitle').textContent=gdef(G.gid).title+' 결과 · 누적 점수';gresNextTxt(G);CTL_KEY='';renderCtl();
  const box=$('gresBox'),rows=[...box.children],t0=performance.now(),D=1300;let tick=0;
  rows.forEach(r=>{const sc=r.querySelector('.sc');sc.classList.add('acc');sc.querySelector('small').textContent='누적';});
  (function up(){if(!GAME||GAME.gresG!==G)return;const now=performance.now(),k=clamp((now-t0)/D,0,1),e=1-Math.pow(1-k,2);   /* ① 드르륵 */
    rows.forEach(r=>{const i=+r.dataset.i,v=Math.round(G.ps[i]+(G.tot[i]-G.ps[i])*e);r.querySelector('.sc span').textContent=v.toLocaleString();});
    if(now-tick>55&&k<1){tick=now;AU.sfx('tap');}
    if(k<1){requestAnimationFrame(up);return;}
    AU.sfx('power');   /* ② 누적 점수 등장 */
    rows.forEach(r=>{const i=+r.dataset.i,sc=r.querySelector('.sc'),sp=sc.querySelector('span');sp.classList.remove('pop');void sp.offsetWidth;sp.classList.add('pop');
      fwBurst(sc,sp.offsetLeft+sp.offsetWidth/2,sp.offsetTop+sp.offsetHeight/2,['#fff419',PCOL[i]],10,30,sp.offsetWidth/2+14,sp.offsetHeight/2+6);});
    setTimeout(()=>{if(!GAME||GAME.gresG!==G)return;   /* ③ 누적 순위로 자리 바꾸기 (미끄러지듯) */
      const top=new Map(rows.map(r=>[r,r.getBoundingClientRect().top])),pl=placePts(G.tot),order=rows.slice().sort((a,b)=>G.tot[+b.dataset.i]-G.tot[+a.dataset.i]||(+a.dataset.i)-(+b.dataset.i));
      order.forEach(r=>{const i=+r.dataset.i,rk=5-pl[i];box.appendChild(r);r.querySelector('.rk').textContent=rk;r.classList.toggle('win',rk===1&&G.tot[i]>0);});
      const zk=box.getBoundingClientRect().height/(box.offsetHeight||1)||1;   /* 관전 화면은 결과창을 키워서 보여 줌 → 화면 거리를 칸 거리로 */
      order.forEach(r=>{const d=(top.get(r)-r.getBoundingClientRect().top)/zk;r.style.transition='none';r.style.transform=`translateY(${d}px)`;});void box.offsetWidth;
      order.forEach(r=>{r.style.transition='transform .7s cubic-bezier(.2,.8,.3,1.1)';r.style.transform='';});AU.sfx('ok');},900);})();}
/* 게임 설명: [조작] [기믹] [승리조건] 세 칸만, 한눈에 */
/* 설명 내용: how = 조작 · 승리조건 · 주의 / gim = 기믹 한 줄씩 (그림 + 이름 + 하는 일) */
function howParts(G){const cau=(G.same===false?[]:['모든 쿵야의 히트박스 크기는 동일']).concat(G.caution||[]),
    chips=a=>a.map(t=>`<span class="chip">${t}</span>`).join(''),row=(lb,c,body)=>`<div class="hr ${c}"><b class="hl">${lb}</b><div class="hb">${body}</div></div>`,
    ic=n=>{const I=n&&typeof BOOTH!=='undefined'&&BOOTH.icon?BOOTH.icon(n):null;if(!I)return'';   /* 도트 그림: 칸에 맞춰 정수배로 키움 (칸보다 크면 줄임) */
      const[bw,bh,mx]=[34,30,2],f=Math.min(bw/I.w,bh/I.h),k=f>=1?Math.min(mx,Math.floor(f)):f;return`<img src="${I.u}" style="width:${Math.round(I.w*k)}px;height:${Math.round(I.h*k)}px" alt="">`;};
  return{how:row('목표','goal',G.win||'')+row('조작','ctl',chips(G.ctrl||[]))+((G.tip||[]).length?row('점수 UP','tip',chips(G.tip)):'')+(cau.length?row('주의','cau',chips(cau)):''),
    gim:(G.gim||[]).map(x=>`<li class="gm${G.gtxt?' tx':''}">${G.gtxt?'':`<span class="gi">${ic(x.ic)}</span>`}<span class="gt"><b>${x.n}</b><i>${x.d}</i></span></li>`)};}
function sendFull(){if(!GAME||!GAME.host||GAME.local)return;NET.send({t:'F',F:GDEF.full?GAME.sim.full():null,slots:GAME.slots,gid:GAME.gid,M:GAME.match,MT:MATCH,
    I:{intro:GAME.intro>0?1:0,pg:INTRO_PG,G:GAME.gresG||null,acc:GAME.gacc?1:0}});   /* I = 지금 단계 (설명창 · 쪽 · 결과창 · 누적 공개) → 늦게 들어온 기기가 바로 그 화면으로 */
  NET.send({t:'s',g:GAME.gid,S:GAME.sim.snap(true),ev:[],ai:GAME.slots.map(s=>s.left?2:0)});}   /* 화면 한 장도 바로 (끝난 판 · 결과창에서도 배경이 보이게) */
function myIndex(){if(!GAME)return-1;return GAME.slots.findIndex(s=>(s.human||!s.bot)&&(GAME.local?s.id==='local':s.id===NET.id));}
/* 관전 시점: 관전자는 ←→ (패드 · 화면 위 ◀▶ · 게임 화면 탭)로 볼 플레이어를 바꿈
   → 그 플레이어가 "나"처럼 표시됨 (YOU 표시 · 강조 칸 · 점수표 강조) · 입력은 보내지 않음 */
let SPEC_I=0;
const isSpec=()=>!!GAME&&!GAME.local&&myIndex()<0;   /* 관전 = 자리가 없는 기기 (방장인 관전 PC 포함) */
function viewIndex(){const me=myIndex();return me>=0?me:isSpec()&&!(GDEF&&GDEF.booth)?SPEC_I:-1;}
function specSet(i){if(!isSpec())return;SPEC_I=(i+4)%4;AU.sfx('move');BOARD_T=0;renderSpec();}
function renderSpec(){const el=$('gSpec'),on=isSpec()&&!(GDEF&&GDEF.booth);el.hidden=!on;if(!on)return;const s=GAME.slots[SPEC_I],n=$('gSpecN');
  n.textContent=`${SPEC_I+1}P ${s?s.name:''} 시점`;n.style.color=PCOL[SPEC_I];}
$('gSpec').addEventListener('click',e=>{const b=e.target.closest('[data-sd]');if(b){AU.init();specSet(SPEC_I+(+b.dataset.sd));}});
gc.addEventListener('click',()=>{if(isSpec()&&!(GDEF&&GDEF.booth))specSet(SPEC_I+1);});
/* 입력 보내기: 게임이 prep 을 두면 "내가 본 화면" 기준으로 먼저 판정해서 보냄 (타이밍 게임의 지연 보정) */
function sendInput(e){if(!GAME||screen!=='game'||GAME.intro>0||GAME.gresAt)return;const me=myIndex();if(me<0)return;if(GDEF.prep){e=GDEF.prep(e,LASTS,me,GAME.host?GAME.sim:GAME.pd);if(!e)return;}
  if(GAME.host)hostInput(me,e);else if(NET.role==='player')NET.send({t:'in',e},NET.hostId);}
function sendDir(d,tap){sendInput(tap?{d,tap:1}:{d});}
function dirUp(){if(screen==='game'&&GDEF&&GDEF.controls.dir==='hold')sendInput({d:curDir()});if(screen==='game'&&GDEF&&GDEF.controls.dir==='bits')sendBits();}
/* 동시에 누르는 키 상태: ◀=1 ▶=2 ↑=4 ↓=8 */
function sendBits(){let m=0;if(held.has(4))m|=1;if(held.has(2))m|=2;if(held.has(1))m|=4;if(held.has(3))m|=8;sendInput({m});}
function sendA(){if(screen==='game'&&isSpec()){onOK();return;}if(pzGo()||gameOK())return;   /* 노랑 = START: 일시정지 이어서 · 결과창 넘기기 (관전이 없는 방의 방장) */if(GDEF&&GDEF.controls.a)sendInput({a:1});}
/* 게임별 결과창에서 확인 버튼: 방장 기기 → 다음 게임 (다른 플레이어 기기는 진행자 확인을 기다림) */
function gameOK(){if(!GAME||!GAME.gresAt)return false;if(plCtl()){if(!GAME.gacc)gresAcc(false);else confirmNext(false);}return true;}   /* 방장 START: 누적 점수 공개 → 다음 게임 (관전 PC 가 있으면 플레이어는 못 넘김 · 진행 제어로만) */
/* 다음 게임으로: 결과창이 뜬 뒤 1.5초 지나야 받음 (연타 중이던 버튼으로 바로 넘어가지 않게) · force = 진행 제어 */
function confirmNext(force){if(!GAME||!GAME.host||!GAME.R||GAME.fin)return false;if(!force&&performance.now()-GAME.gresAt<1500)return false;GAME.fin=1;AU.sfx('ok');finishHost();return true;}
/* 이 판 바로 끝내기 (진행 제어): 지금 점수로 끝 → 결과창 */
/* ---------- 관전 = 진행 제어 (큰 화면 · 진행자 PC): 버튼을 누르면 방장 기기에 요청 → 방장이 실행 ---------- */
/* 진행 제어 버튼 = 도트 아이콘 (이름은 고른 버튼 옆 글자 · 두 번 누르기 안내에) */
const CTL_SVG=(()=>{const P=b=>`<svg viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" fill="currentColor" stroke="currentColor">${b}</svg>`;
  return{start:P('<polygon points="3,1 11,6 3,11" stroke="none"/>'),go:P('<polygon points="3,1 11,6 3,11" stroke="none"/>'),
    pp:P('<polyline points="8,1.5 3.5,6 8,10.5" fill="none" stroke-width="2.2"/>'),sn:P('<polyline points="4,1.5 8.5,6 4,10.5" fill="none" stroke-width="2.2"/>'),np:P('<polyline points="4,1.5 8.5,6 4,10.5" fill="none" stroke-width="2.2"/>'),
    end:P('<rect x="2" y="2" width="8" height="8" stroke="none"/>'),
    restart:P('<path d="M9.6 7.2A4 4 0 1 1 7.6 2.4" fill="none" stroke-width="2"/><polygon points="6,0 11,2.6 6.6,5.4" stroke="none"/>'),
    lobby:P('<polygon points="6,0.5 11.5,6 0.5,6" stroke="none"/><rect x="2" y="6" width="8" height="5.5" stroke="none"/><rect x="5" y="8" width="2" height="3.5" fill="#000" stroke="none" opacity=".55"/>'),
    next:P('<polygon points="1.5,1 8,6 1.5,11" stroke="none"/><rect x="8.5" y="1" width="2.5" height="10" stroke="none"/>'),
    res:P('<polygon points="3,1 11,6 3,11" stroke="none"/>'),sk:P('<polygon points="0.5,1 5.5,6 0.5,11" stroke="none"/><polygon points="5.5,1 10.5,6 5.5,11" stroke="none"/><rect x="10.5" y="1" width="1.5" height="10" stroke="none"/>'),
    pause:P('<rect x="2" y="1.5" width="3" height="9" stroke="none"/><rect x="7" y="1.5" width="3" height="9" stroke="none"/>'),
    acc:P('<polyline points="10,1.5 2,1.5 6.5,6 2,10.5 10,10.5" fill="none" stroke-width="2"/>'),
    resume:P('<rect x="1" y="1" width="2.2" height="10" stroke="none"/><polygon points="5,1 11.5,6 5,11" stroke="none"/>'),
    last:P('<rect x="2" y="0.5" width="1.8" height="11" stroke="none"/><polygon points="3.8,1 11,3.5 3.8,6.5" stroke="none"/>'),
    fn:P('<rect x="1" y="7" width="3" height="4" stroke="none"/><rect x="4.5" y="2" width="3" height="9" stroke="none"/><rect x="8" y="5" width="3" height="6" stroke="none"/>')};})();
const CTL_NAME={res:'결과 보기 ▶',sn:'다음 ▶',sk:'건너뛰기',pause:'일시정지',acc:'누적 점수 ▶',resume:'이어서 진행 ▶',pp:'◀ 이전',np:'다음 ▶',start:'게임 시작',go:'게임 시작 ▶',restart:'이 판 다시',lobby:'대기방으로',next:'다음 게임 ▶',last:'최종 결과 ▶',fn:'순위 공개 ▶'};
const ctlOn=()=>NET.on&&NET.role==='spectator'&&NET.op&&['lobby','op','game','result'].includes(screen);
/* 12/11: 관전(송출) PC 에서 [다음] — 진행자 기기와 같은 순서 · 같은 대기 시간 */
let SPEC_AT=0;
function specNext(){if(!NET.on||!['lobby','game','result'].includes(screen))return;const n=performance.now();if(n-SPEC_AT<500)return;
  const o=NET.op;NET.op=1;let c='';try{c=opcNext();}finally{NET.op=o;}if(!c||!ctlReady(c))return;SPEC_AT=n;AU.sfx('ok');
  if(NET.isHost){hostCtl(c==='last'?'next':c,NET.id);return;}if(!NET.hostId){toast('방에 플레이어가 없습니다');return;}NET.send({t:'ctl',c:c==='last'?'next':c},NET.hostId);toast(`[${CTL_NAME[c]}] 요청`,1200);}
function ctlList(){if(!ctlOn())return[];if(screen==='lobby')return hostOp()?['go','lobby']:['start'];   /* 12/11: 방장이 예전 버전이라 타이틀에서 기다리는 중 → [게임 시작] */if(screen==='op')return OP&&OP.ph==='title'?['go','lobby']:['lobby'];   /* 오프닝: 시나리오 = [다음] [◀ 이전] [건너뛰기] · 타이틀 = [게임 시작] [◀ 이전 = 마지막 장면] */
  if(screen==='result'){const st=FIN_F&&!FIN_F.local;return(st&&FIN_N<FIN_G.length?['fn']:[]).concat(st&&FIN_N>0?['pp']:[],['lobby']);}   /* 최종 결과: [순위 공개] 한 번에 한 순위씩 · [◀ 이전] 마지막 공개 되돌리기 */if(!GAME)return['lobby'];
  if(GAME.gresAt){const G=GAME.gresG||{};return[GAME.gacc?(GAME.gresLast?'last':'next'):'acc'].concat(GAME.gacc&&!G.first&&!G.last?['pp']:[],['restart','lobby']);}   /* 누적 점수 → [◀ 이전] 이번 판 점수 */return(GAME.intro>0?[INTRO_PG<INTRO_N-1?'np':'go'].concat(INTRO_PG>0?['pp']:[]):LASTS&&LASTS.ph==='end'?['res']:LASTS&&LASTS.pz?(LASTS.pzc?[]:['resume']):LASTS&&LASTS.ph==='play'&&!GAME.gresAt?['pause']:[]).concat(['restart','lobby']);}   /* [이 판 끝내기] 버튼은 없앰 (판은 시간이 다 되면 끝남) */
let CTL_KEY='',CTL_ASK='',CTL_AT=0,CTL_PRI='',CTL_MV=false,CTL_PAT=0;
/* 진행 버튼이 바뀐 직후 Enter · Tab 은 잠깐 무시 (앞 단계에서 한 번 더 누른 것이 넘어가지 않게 · 일시정지는 1.5초) */
const ctlReady=c=>performance.now()-CTL_PAT>=(c==='pause'?1500:500);
/* 진행 버튼 (단계마다 맨 앞 하나): Enter · Tab 만 계속 누르면 한 단계씩 진행 */
const CTL_P=new Set(['start','res','sn','np','go','pause','resume','acc','next','last','fn']);
const ctlPri=()=>{const c=ctlList()[0];return CTL_P.has(c)||screen==='result'&&c==='lobby'?c:'';};   /* 최종 결과에서는 [대기방] 이 진행 버튼 (두 번 눌러야 함) */
function renderCtl(){opcRender();const L=ctlList(),k=L.join(),box=$('ctl');box.hidden=!L.length;if(k===CTL_KEY)return;const cur=btns()[sel],ca=cur&&cur.dataset.act;CTL_KEY=k;
  $('ctlBtns').innerHTML=L.map(c=>`<div class="btn fr-item tb ic${CTL_P.has(c)||screen==='result'&&c==='lobby'?' pri':''}" data-act="ctl:${c}" title="${CTL_NAME[c]}">${c==='start'?'START!':CTL_SVG[c]||CTL_NAME[c]}</div>`).join('');
  const B=btns(),pri=ctlPri();if(pri!==CTL_PRI){CTL_MV=false;CTL_PAT=performance.now();}let i=pri&&pri!==CTL_PRI?-1:B.findIndex(b=>b.dataset.act===ca);CTL_PRI=pri;if(i<0)i=B.findIndex(b=>b.dataset.act&&b.dataset.act.startsWith('ctl:'));   /* 새 진행 버튼이 나오면 커서를 그 버튼으로 */if(i>=0&&(screen!=='lobby'||NET.role==='spectator')){sel=i;}paintSel();}
function sendCtl(c){if(c==='np'||c==='pp'&&screen==='game'&&GAME&&GAME.intro>0){introFlip(c==='np'?1:-1);return;}   /* 설명 넘기기: 이 화면에서만 (그 밖의 [◀ 이전] 은 방장이 실행) */
  if(NET.op&&NET.on&&!netCheck(true))return;   /* 연결이 죽어 있으면 조용히 무시하지 않고 바로 다시 연결 (안내 문구) */
  if(!NET.on||!NET.op)return;if(!NET.hostId){toast('방에 플레이어가 없습니다');return;}
  if(['restart','lobby','sk'].includes(c)){const n=performance.now();if(CTL_ASK!==c||n-CTL_AT>2500){CTL_ASK=c;CTL_AT=n;toast(`한 번 더 누르면 [${CTL_NAME[c]}]`,2500,true);return;}CTL_ASK='';}   /* 되돌릴 수 없는 것은 두 번 */
  if(NET.isHost){if(!ctlDup(c==='last'?'next':c,NET.id))hostCtl(c==='last'?'next':c,NET.id);return;}   /* 진행자 기기가 방장이면 (송출 · 플레이어가 없을 때) 바로 실행 */
  NET.send({t:'ctl',c:c==='last'?'next':c},NET.hostId);toast(`[${CTL_NAME[c]}] 요청`,1200);}
/* (12/11 전: 진행자 2대가 같은 버튼을 0.8초 안에 누르면 한 번만) */
let CTL_LAST={c:'',from:'',at:0};
function ctlDup(c,from){CTL_LAST={c,from,at:performance.now()};return false;}   /* 12/11: 진행자 기기마다 누를 때마다 한 번씩 그대로 실행 (예전: 다른 기기가 0.8초 안에 같은 버튼을 누르면 한 번만) */
function hostCtl(c,from){const say=m=>from===NET.id?toast(m):NET.send({t:'msg',m},from);
  if(c==='start'){if((screen==='lobby'||screen==='char')&&LOBBY&&!GAME&&!OP){const hum=LOBBY.slots.filter(s=>s&&!s.bot);if(!hum.length){say('입장한 플레이어가 없습니다');return;}
      const n=hum.filter(s=>!s.ready).length;lobbyStart();if(n)say(`READY 전 플레이어 ${n}명도 함께 시작 (캐릭터를 안 고른 자리는 랜덤)`);}
    else if(!OP)say(screen==='lobby'||screen==='char'?'방장 기기가 아직 대기방 정보를 받는 중입니다 · 잠시 후 다시':'이미 경기 중입니다');return;}   /* 12/11 현장: 진행자 START = 들어온 플레이어(1~4명)로 바로 시작 · READY 안 해도 · 방장 플레이어가 캐릭터 선택창에 있어도 (예전: 모두 READY 해야 · 방장이 선택창이면 아무 반응 없음) · 빈 자리는 AI */
  if(OP&&['start','sn','sk','go'].includes(c)){opEnd();return;}   /* 12/11: 오프닝이 남아 있으면(있어서는 안 되지만) 어느 진행 버튼이든 바로 첫 게임으로 — 멈춘 채로 두지 않음 */   /* 오프닝: 다음 · 이전 · 건너뛰기 · 게임 시작 */
  if(c==='lobby'){if(GAME||OP||screen==='result'){NET.send({t:'msg',m:'진행자가 대기방으로 돌렸습니다'});toast('진행자가 대기방으로 돌렸습니다');backToRoom();}return;}
  if(screen==='result'){if((c==='fn'||c==='pp')&&FIN_F&&!FIN_F.local){const n=FIN_N+(c==='fn'?1:-1);if(n<0||n>FIN_G.length)return;finStep(n);NET.send({t:'fstep',n});}return;}   /* 최종 결과: 순위 공개 한 단계씩 (모든 기기 같은 단계) */
  if(c==='pp'){if(!gresBack())say('되돌릴 단계가 없습니다');return;}
  if(!GAME||!GAME.host||!MATCH)return;
  if(c==='go'){if(GAME.intro>0)endIntro();}
  else if(c==='res'){if(LASTS&&LASTS.ph==='end'||GAME.ended)GAME.resReq=1;else say('게임이 끝난 뒤 볼 수 있습니다');}   /* 끝 화면 → 결과창 (판이 완전히 끝나면 바로) */
  else if(c==='pause'){if(GAME.pz)say('이미 멈춰 있습니다');else{pzOn(true);if(!GAME.pz)say('지금은 멈출 수 없습니다');}}
  else if(c==='acc'){if(!gresAcc(true))say('결과창에서만 공개할 수 있습니다');}
  else if(c==='resume'){if(!pzResume())say('멈춘 상태가 아닙니다');}
  else if(c==='next'){if(GAME.R&&!GAME.gacc)gresAcc(true);if(!confirmNext(true))say('결과창에서만 넘길 수 있습니다');}
  else if(c==='restart'){NET.send({t:'msg',m:'진행자가 이 판을 다시 시작합니다'});toast('진행자가 이 판을 다시 시작합니다');startMatchGame();}}
/* ---------- 일시정지: 플레이 중 플레이어 연결이 끊기면 방장이 모든 기기의 게임을 멈춤 (남은 시간 · 각자 게임 · 003 곡 모두)
   → 재접속을 기다림 (자동으로 다시 시작하지 않음) → 진행 제어 [이어서 진행] → 3초 카운트다운 → 이어서
   · 그때까지 안 돌아온 자리는 지금 점수로 끝난 채 진행 (연결 끊김) · 방장 = 관전 PC 를 먼저 켜 두면 방장이 튕기는 일이 거의 없음 */
function pzOn(manual){if(!GAME||!GAME.host||GAME.local||GAME.ended||GAME.intro>0||!GAME.sim||GAME.sim.ph==='end'||manual&&GAME.sim.ph!=='play')return;GAME.sim.pzm=manual?1:GAME.pz?GAME.sim.pzm|0:0;GAME.pz={cd:0};GAME.sim.pz=1;GAME.sim.pzc=0;GAME.pzS=0;}   /* manual = 진행 제어 [일시정지] */
function pzResume(){if(!GAME||!GAME.host||!GAME.pz||GAME.pz.cd)return false;GAME.pz.cd=performance.now()+(GAME.sim.ph==='cd'?0:3000);AU.sfx('ok');return true;}   /* 시작 카운트다운 중에 멈췄으면 그 카운트다운을 이어서 (3초를 두 번 세지 않게) */
/* 방장 START: 혼자 연습에서만 재개 · 멈춘 동안 다른 버튼은 무시 */
function pzGo(){if(!GAME||!GAME.host||!GAME.pz)return false;if(plCtl())pzResume();return true;}
function pzTick(now){const sim=GAME.sim,P=GAME.pz,ev=[];
  if(P.cd){const n=Math.ceil((P.cd-now)/1000);if(n<=0){GAME.pz=null;sim.pz=0;sim.pzc=0;ev.push('go');}else if(n!==sim.pzc){sim.pzc=n;ev.push('beep');}}
  ev.forEach(fx);if(!GAME.local&&(ev.length||now-(GAME.pzS||0)>100)){GAME.pzS=now;NET.send({t:'s',g:GAME.gid,S:sim.snap(true),ev,ai:GAME.slots.map(s=>s.left?2:0)});}}
function pzDraw(S){g.setTransform(CS,0,0,CS,0,0);R(0,0,GW,GH,'rgba(4,10,20,.6)');if(S.pzc){CD_SHOW=String(S.pzc);return;}
  const off=GAME.slots.filter(s=>s&&s.left).map(s=>s.name),solo=plCtl();
  banner([['PAUSE','#fff419',16],[off.length?`${off.join(', ')} 님 연결 끊김 · 다시 들어오길 기다리는 중`:S.pzm?'진행자가 잠시 멈췄습니다':'재입장 완료','#ffffff',8],
    [solo?'노랑(X) 버튼을 누르면 3초 카운트다운 후 시작됩니다':'3초 카운트다운 후 시작됩니다','#7fe0ff',8]],GW/2,GH/2);}
function recvSnap(o){if(o.S&&o.S.seed!=null){if(GAME.seed==null)GAME.seed=o.S.seed;else if(o.S.seed!==GAME.seed)return;}   /* 다시 시작하기 전 판의 늦은 화면은 버림 */
  if(o.ai)o.ai.forEach((v,i)=>{const s=GAME.slots[i];if(s)s.left=v===2;});if(GDEF.applyDelta)GDEF.applyDelta(GAME.pd,o.S);for(const e of o.ev||[])fx(e);o.S._at=performance.now();GAME.buf.push(o.S);if(GAME.buf.length>6)GAME.buf.shift();}
function viewState(){const b=GAME.buf;if(!b.length)return null;if(!GDEF.lerp)return b[b.length-1];const rtm=performance.now()-150;let a=b[0],c=b[b.length-1];
  for(let i=0;i<b.length-1;i++)if(b[i]._at<=rtm&&b[i+1]._at>=rtm){a=b[i];c=b[i+1];break;}
  return GDEF.lerp(a,c,c._at>a._at?clamp((rtm-a._at)/(c._at-a._at),0,1):1);}
/* 효과: 'shake:세기' 'flash' 그 밖에는 소리 이름 */
let SHAKE=0,FLASH=0;
function fx(e){if(e.startsWith('shake')){const[v,who]=e.slice(6).split('@');if(who!=null&&!who.split(',').includes(String(viewIndex())))return;SHAKE=Math.max(SHAKE,+(v||4));return;}   /* '@번호' 가 붙으면 그 플레이어 화면만 흔들림 */if(e==='flash')return;AU.sfx(e);}   /* 섬광 효과는 쓰지 않음 */
function toGame(){opHide();document.body.classList.toggle('specwide',isSpec()&&!!GDEF.booth&&!(GAME.intro>0));show('game');fit();$('gres').hidden=true;if(GAME.intro>0)showIntro();else{$('intro').hidden=true;document.body.classList.remove('intro');}AU.bgm(GDEF.bgm!==false);$('gTitle').textContent='';$('gRoom').textContent=GAME&&GAME.local?'연습 모드':'';$('gHint').innerHTML='';   /* 플레이 화면 아래 조작 안내 없음 (설명창에 있음) · 남은 시간은 왼쪽 위 0:59 만 */
  document.body.classList.toggle('needA',!!GDEF.controls.a);document.body.classList.toggle('needDir',!!GDEF.controls.dir);buildBoard();
  if(isSpec())$('gHint').innerHTML=GDEF.booth?(NET.op?'진행자 · 위쪽 <b>진행 제어</b> 버튼: 방향키로 고르고 Enter':''):'<span class="kk">←</span><span class="kk">→</span> 시점 전환';renderSpec();CTL_KEY='';renderCtl();}
/* ---------- 개인 점수표 (게임 화면 옆): 위에서부터 남은 시간 · 실시간 개인 순위 ---------- */
/* 점수 자릿수가 늘어 칸을 넘으면 글자를 16의 배수(Neo둥근모 도트 크기)로 줄임 */
function fitText(el,max,min){let z=max;el.style.fontSize=z+'px';while(z>min&&el.scrollWidth>el.clientWidth+1){z=Math.max(min,z-16);el.style.fontSize=z+'px';}}   /* 16의 배수로만 */
let BOARD_T=0;
function buildBoard(){$('bdRows').innerHTML=[0,1,2,3].map(i=>`<div class="bd-row" id="bd${i}" style="transform:translateY(${i*62}px)"><b class="rk">${i+1}</b><span class="sw" style="background:${PCOL[i]}"></span><span class="nm">${esc(GAME&&GAME.slots[i]?GAME.slots[i].name:"")}</span><span class="tg"></span><span class="pt"></span></div>`).join('');}
function updBoard(S){if(!S||!S.ps)return;const now=performance.now();if(now-BOARD_T<100)return;BOARD_T=now;const me=viewIndex();
  const order=[0,1,2,3].sort((a,b)=>S.ps[b]-S.ps[a]||a-b);
  order.forEach((i,r)=>{const el=$('bd'+i),s=GAME.slots[i];el.style.transform=`translateY(${r*62}px)`;el.classList.toggle('me',i===me);el.classList.toggle('top',r===0&&S.ps[i]>0);
    const sub=s&&s.left?'연결 끊김':S.tag?S.tag[i]||'':'';el.classList.toggle('ai',!!(s&&s.left));
    el.querySelector('.rk').textContent=r+1;el.querySelector('.nm').textContent=s?s.name:'';el.querySelector('.tg').textContent=sub;
    const pt=el.querySelector('.pt'),v=S.ps[i];if(pt.dataset.v!==String(v)){pt.dataset.v=v;pt.textContent=v.toLocaleString();fitText(pt,16,16);el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');}});
  const sec=Math.max(0,Math.ceil((S.tm||0)/60));$('bdTime').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;}
/* ---------- 결과 ---------- */
let RES_AT=0;
function finishHost(){const R=GAME.R||GAME.sim.result();R.gid=GAME.gid;MATCH.res.push(R);
  if(MATCH.i<MATCH.order.length-1){MATCH.i++;startMatchGame();return;}   /* 다음 게임 (시작 전 설명창에 현재 순위 점수 표시) */
  const F=finalResult();if(!isLocal())NET.send({t:'final',F});showFinal(F);}
/* 최종 결과: 판마다 받은 점수를 그대로 더한 누적 점수 → 같으면 1위 횟수 → 마지막 게임 점수 */
function finalResult(){const tot=totals(MATCH.res),{first}=standings(MATCH.res),games=MATCH.res.map(R=>({gid:R.gid,ps:R.ps,pl:placePts(R.ps)})),last=games[games.length-1];
  const order=[0,1,2,3].sort((a,b)=>tot[b]-tot[a]||first[b]-first[a]||last.ps[b]-last.ps[a]||a-b);
  return{games,tot,first,order,slots:GAME.slots.map(s=>({name:s.name,ch:s.ch,bot:!s.human})),local:isLocal()};}
/* 최종 결과 연출 (모든 기기가 같은 시간표):
   ① 제목 없이 4칸이 순위 자리에 가려진 채로 (4위 ~ 1위 글자만)
   ② 꼴찌부터 한 칸씩 공개: 캐릭터 · 이름 · 게임별 점수 · 누적 점수(드르륵)
   ③ 가려진 1위 칸이 두구두구 소리와 함께 흔들림 (문구 없음) → ④ "축하합니다!" 1위 공개 + 폭죽 · 제목 "OOO 최종 우승!" · 게임별 1위
   → 방장 버튼 · 진행 제어 [대기방으로] → 대기방 (공동 순위는 같이 공개) */
let FIN_T=[],FIN_F=null,FIN_G=[],FIN_N=0;const FIN_H=82;   /* FIN_F = 지금 보여 주는 최종 결과 (늦게 들어온 관전에게 다시 보냄) · FIN_G = 공개 묶음(아래 순위부터) · FIN_N = 공개한 묶음 수 */
/* 공개 순서: 순위 묶음(공동 순위는 함께)을 아래부터 · 1위 묶음이 맨 마지막 */
function finGroups(F){const rk=finRanks(F),G=[];F.order.slice().reverse().forEach(i=>{const g=G.find(x=>x.r===rk[i]);if(g)g.l.push(i);else G.push({r:rk[i],l:[i]});});
  G.forEach(g=>g.w=g.l.slice());   /* w = 이 묶음에서 우승(1위) 칸 */
  if(G.length>=2){const top=G.pop(),sec=G.pop();G.push({r:sec.r,top:1,l:sec.l.concat(top.l),w:top.l,lb:`${top.r}·${sec.r}위`});}   /* 12/11: 1위 · 2위를 한 번에 (두구두구 + 좌우 떨림 → 같이 공개) */
  else G.forEach(g=>{if(g.r===1)g.top=1;});return G;}
const finLabel=()=>{const g=FIN_G[FIN_N];return g?(g.lb||g.r+'위')+' 공개':'';};
function finRanks(F){const rk=[0,0,0,0];let prev=null,rank=0;F.order.forEach((i,r)=>{const key=F.tot[i]+'/'+F.first[i];if(key!==prev){rank=r+1;prev=key;}rk[i]=rank;});return rk;}
function showFinal(F,n){FIN_F=F;FIN_G=finGroups(F);FIN_N=0;show('result');document.body.classList.toggle('specfin',NET.on&&NET.role==='spectator');   /* 관전(송출) 최종 결과: 크게 */
  {const h=document.querySelector('#scr-result [data-act=home]');if(h)h.parentElement.style.display=F.local?'':'none';}   /* 온라인은 메인으로 버튼 없음 (12/10 · 대기방은 진행 제어로) */FIN_T.forEach(clearTimeout);FIN_T=[];RES_AT=0;const fx=$('resFx');fx.hidden=true;fx.className='';
  $('resTitle').innerHTML='&nbsp;';   /* 발표 문구 없음 (1위 공개 때 "OOO 최종 우승!" 만) */$('resGame').textContent=`${F.games.length}개 게임 누적 점수`;$('resPs').innerHTML='';$('resNote').innerHTML='&nbsp;';
  const rk=finRanks(F),box=$('resBox');box.classList.add('fin');box.style.height=(4*FIN_H-8)+'px';
  box.innerHTML=F.order.map((i,r)=>`<div class="rrow hid" id="fr${i}" style="transform:translateY(${r*FIN_H}px)"><b class="rk">${rk[i]}위</b><i class="sw" style="background:${PCOL[i]}"></i><span class="ci">${charImg(F.slots[i].ch,1)}</span><span class="nm">? ? ?</span>`+
    `<span class="gs">${F.games.map((g,n)=>`<span style="white-space:nowrap">${String(n+1).padStart(3,'0')} <b>${(g.ps[i]|0).toLocaleString()}</b></span>`).join(' · ')}</span><b class="pt">???</b></div>`).join('');
  AU.sfx('end');
  if(F.local){const groups=FIN_G.slice(),top=groups.pop();let t=1300;   /* 혼자 연습: 저절로 공개 (아래 순위부터 1.5초마다 → 두구두구 → 1위) */
    groups.forEach(g=>{FIN_T.push(setTimeout(()=>finOpen(F,g.l,false),t));t+=1500;});
    FIN_T.push(setTimeout(()=>{if(screen!=='result')return;top.l.forEach(i=>{const el=$('fr'+i);if(el)el.classList.add('shk');});AU.sfx('roll');},t));   /* 두구두구: 가려진 1위 칸만 흔들림 (문구 없음) */
    FIN_T.push(setTimeout(()=>finalReveal(F,top.l,top.w),t+2600));}
  else if(n)finStep(n,true);   /* 온라인: 진행 제어 [순위 공개] 를 누를 때마다 한 순위씩 (늦게 들어온 기기는 공개된 단계까지 바로) */
  if(GAME&&GAME.local)GAME=null;MATCH=null;CTL_KEY='';renderCtl();}
/* 최종 결과 공개 단계 맞추기: n = 공개할 묶음 수 · 1위 묶음은 두구두구(2.6초) 뒤 공개 (quick = 늦게 들어옴: 바로) · 줄이면 마지막 공개를 되돌림 */
function finStep(n,quick){const F=FIN_F;if(!F||screen!=='result')return;n=clamp(n,0,FIN_G.length);if(n===FIN_N)return;FIN_T.forEach(clearTimeout);FIN_T=[];
  if(n<FIN_N){while(FIN_N>n){FIN_N--;finHide(F,FIN_G[FIN_N].l,FIN_N===FIN_G.length-1);}}
  else while(FIN_N<n){const g=FIN_G[FIN_N++],top=FIN_N===FIN_G.length;
    if(!top)finOpen(F,g.l,false);
    else if(quick)finalReveal(F,g.l,g.w);
    else{g.l.forEach(i=>{const el=$('fr'+i);if(el)el.classList.add('shk');});AU.sfx('roll');FIN_T.push(setTimeout(()=>finalReveal(F,g.l,g.w),2600));}}   /* 두구두구: 가려진 1위 · 2위 칸이 함께 좌우로 떨림 */
  CTL_KEY='';renderCtl();}
/* 공개 되돌리기 (진행 제어 [◀ 이전]): 다시 가림 · 1위면 제목 · 게임별 1위도 지움 */
function finHide(F,L,top){L.forEach(i=>{const el=$('fr'+i);if(!el)return;el.classList.remove('open','win','shk');el.classList.add('hid');
    const nm=el.querySelector('.nm');nm.classList.remove('mq-on');nm.textContent='? ? ?';nm.style.color='';nm.style.fontSize='';const pt=el.querySelector('.pt');pt.classList.remove('pop');pt.textContent='???';});
  if(top){$('resFx').hidden=true;$('resTitle').innerHTML='&nbsp;';$('resTitle').classList.remove('pop');$('resGame').textContent=`${F.games.length}개 게임 누적 점수`;$('resPs').innerHTML='';$('resNote').innerHTML='&nbsp;';RES_AT=0;}
  AU.sfx('move');}
/* 긴 이름: 칸 너비 안에서 좌우로 천천히 흘러감 (글자 크기는 그대로) */
function finName(nm,s){nm.innerHTML=`<span class="mq">${esc(s)}</span>`;nm.style.fontSize='';nm.classList.remove('mq-on');const sp=nm.firstChild,d=sp.offsetWidth-nm.clientWidth;
  if(d>2){nm.style.setProperty('--d',-(d+4)+'px');nm.style.setProperty('--t',Math.max(3,(d+4)/40+2).toFixed(1)+'s');nm.classList.add('mq-on');}}
/* 한 칸(공동이면 여러 칸) 공개: 가림 벗기기 + 이름 + 누적 점수 드르륵 */
function finOpen(F,L,win){if(screen!=='result')return;AU.sfx(win?'win':'big');
  L.forEach(i=>{const el=$('fr'+i);if(!el)return;el.classList.remove('hid','shk');el.classList.add('open');el.classList.toggle('win',win);
    const nm=el.querySelector('.nm');nm.style.color=PCOL[i];finName(nm,F.slots[i].name);
    const pt=el.querySelector('.pt'),t0=performance.now();let tk=0;
    (function up(){if(screen!=='result'||el.classList.contains('hid'))return;   /* 공개를 되돌렸으면 멈춤 */const now=performance.now(),k=clamp((now-t0)/900,0,1);pt.textContent=Math.round(F.tot[i]*(1-Math.pow(1-k,2))).toLocaleString();
      if(now-tk>60&&k<1){tk=now;AU.sfx('tap');}if(k<1)requestAnimationFrame(up);else{pt.classList.remove('pop');void pt.offsetWidth;pt.classList.add('pop');}})();});}
function finalReveal(F,A,L){if(screen!=='result')return;$('resFx').hidden=true;   /* 두구두구 뒤 1위 · 2위 칸을 같이 공개 (A = 이번에 여는 칸 전부 · L = 그중 1위) */
  L=L||A;const sec=A.filter(i=>!L.includes(i));if(sec.length)finOpen(F,sec,false);finOpen(F,L,true);const ti=$('resTitle');ti.classList.remove('pop');void ti.offsetWidth;ti.classList.add('pop');
  const nm=L.map(i=>`<span style="color:${PCOL[i]}">${esc(F.slots[i].name)}</span>`).join(' · ');
  $('resTitle').innerHTML=`${nm} ${L.length>1?'공동 우승!':'최종 우승!'}`;$('resGame').textContent=`${F.games.length}개 게임 누적 점수 · 모두 수고하셨습니다!`;
  /* 우승 칸 주변 폭죽 (세 번) */
  const box=$('resBox');[0,350,700].forEach((d,n)=>FIN_T.push(setTimeout(()=>{if(screen!=='result')return;L.forEach(i=>{if(!$('fr'+i)||$('fr'+i).classList.contains('hid'))return;const el=$('fr'+i);if(!el)return;const y=el.offsetTop+parseFloat((el.style.transform.match(/-?[\d.]+/)||[0])[0])+37,w=box.clientWidth;
    fwBurst(box,[w*.12,w*.88,w*.5][n],y,['#fff419','#ffffff','#ff5ad0','#00ccf3'],16,90);});},d)));
  $('resPs').innerHTML=F.games.map(g=>{const t=[0,1,2,3].sort((a,b)=>g.ps[b]-g.ps[a])[0];return g.ps[t]>0?`<span><i style="background:${PCOL[t]}"></i>${esc(gdef(g.gid).title)} 1위 ${esc(F.slots[t].name)}</span>`:'';}).join('');
  RES_AT=performance.now();$('resNote').innerHTML=NET.on&&NET.role==='spectator'?'&nbsp;':plCtl()?'<i class="kp kp-a">X</i> 버튼을 누르면 대기방으로':'&nbsp;';}
/* 최종 결과 → 대기방: 방장(혼자 연습 포함)이 버튼을 누를 때 (순위 공개 1.5초 뒤부터) */
function resultGo(){if(screen!=='result'||!amHost()||NET.on&&NET.role==='spectator')return false;if(!plCtl())return true;   /* 온라인 방장 플레이어: 진행 제어를 기다림 (버튼은 무시) */if(RES_AT&&performance.now()-RES_AT>1500){RES_AT=0;AU.sfx('ok');backToRoom();}return true;}
/* ---------- 메인 루프 ---------- */
let acc=0,lastT=performance.now(),FR=0;
function loop(now){requestAnimationFrame(loop);pollPad();if(typeof BOOTH!=='undefined'&&BOOTH.pause)BOOTH.pause(!!(screen==='game'&&GAME&&LASTS&&LASTS.pz));   /* 일시정지: 003 곡 · 곡 시계도 멈춤 */const dt=Math.min(100,now-lastT);lastT=now;lobbyTick();opTick(dt);if(screen!=='game'||!GAME)return;
  let S;
  if(GAME.intro>0){   /* 연습 · 설명: 방장 START · 진행 제어를 기다림 · 본게임은 첫 장면에 멈춘 채로 (연습 게임은 부스 게임 그리기에서 따로 돌림) */
    const S0=GAME.host?GAME.sim.snap(false):viewState()||{f:0,ph:'cd',t:CD_F,tm:0,ps:[0,0,0,0],dn:[0,0,0,0],seed:GAME.seed,tag:['','','','']};   /* 설명창 중엔 방장이 화면을 보내지 않음 → 설명창 중에 다시 들어온 기기도 첫 장면 · 연습 게임을 바로 그림 */if(S0){LASTS=S0;draw(S0,GAME.host?(GAME.sim.pd||GAME.sim):GAME.pd);updBoard(S0);}else{g.setTransform(CS,0,0,CS,0,0);R(0,0,GW,GH,MAP.ink);}return;}
  if(GAME.host&&GAME.ended){S=GAME.sim.snap(false);LASTS=S;draw(S,GAME.sim.pd||GAME.sim);updBoard(S);   /* 끝 화면 END_SEC 초 → 결과 점수창 → 확인 버튼 → 다음 게임 */
    if(!GAME.fin&&!GAME.R&&(plCtl()?now-GAME.endAt>=END_SEC*1000:GAME.resReq))gresHost(now);return;}   /* 결과창: 진행 제어 [결과 보기] (혼자 연습은 END_SEC 초 뒤) */   /* 결과창은 확인 버튼(방장 · 진행 제어)을 누를 때까지 */
  if(GAME.host){if(GAME.pz){acc=0;pzTick(now);}else acc+=dt;while(acc>=1000/60){acc-=1000/60;
      const sim=GAME.sim;sim.step();const ev=sim.ev||[];for(const e of ev)fx(e);
      if(!GAME.local){GAME.evq=(GAME.evq||[]).concat(ev);if(++FR%SNAP_EVERY===0){NET.send({t:'s',g:GAME.gid,S:sim.snap(true),ev:GAME.evq,ai:GAME.slots.map(s=>s.left?2:0)});GAME.evq=[];}}
      if(sim.ev)sim.ev.length=0;
      if(sim.done){GAME.ended=true;GAME.endAt=now;acc=0;if(!GAME.local)NET.send({t:'s',g:GAME.gid,S:sim.snap(true),ev:GAME.evq||[],ai:GAME.slots.map(s=>s.left?2:0)});GAME.evq=[];return;}}
    S=GAME.sim.snap(false);LASTS=S;draw(S,GAME.sim.pd||GAME.sim);}
  else{S=viewState();if(S){LASTS=S;draw(S,GAME.pd);}else{g.setTransform(CS,0,0,CS,0,0);R(0,0,GW,GH,'#000');K('방장의 화면을 받는 중…',GW/2,GH/2,'#fff','center',12);}}
  updBoard(S);}
function draw(S,pd){const f=performance.now()/16.67|0;g.setTransform(CS,0,0,CS,0,0);g.imageSmoothingEnabled=false;
  if(SHAKE>0){g.translate(Math.round((Math.random()*2-1)*SHAKE),Math.round((Math.random()*2-1)*SHAKE));SHAKE=SHAKE>.5?SHAKE*.82:0;}
  CD_SHOW='';GDEF.draw(g,S,pd,viewIndex(),f);if(GAME&&GAME.intro>0)CD_SHOW='';   /* 설명창 중에는 3 숨김 */if(S&&S.pz&&GAME&&!(GAME.intro>0))pzDraw(S);
  const el=$('gCd');if(el.dataset.v!==CD_SHOW){el.dataset.v=CD_SHOW;el.hidden=!CD_SHOW;if(CD_SHOW)el.innerHTML=glyphImg(CD_SHOW,CD_SHOW.length>2?7:9,'#fff419');}}   /* 3 · 2 · 1 · START! */
/* ---------- 시작 ---------- */
$('logoImg').src=LOGO;$('nameIn').value=CFG.name;$('passIn').value=LS.get('pass','');
/* 비밀번호 칸: 기억해 둔 비밀번호(*** 로 보임)에 이어 치면 틀린 값이 됨 → 칸을 누르면 전체 선택 (새로 치는 글자로 바로 바뀜) · 패드 글자판은 빈 칸부터 */
{const pi=$('passIn');let pf=0;pi.addEventListener('focus',()=>{pi.select();pf=1;});pi.addEventListener('mouseup',e=>{if(pf){e.preventDefault();pf=0;}});}
applyFilter();fit();show('main');requestAnimationFrame(loop);AU.init();
{let r='';try{r=sessionStorage.getItem('kyb_auto')||'';sessionStorage.removeItem('kyb_auto');}catch(e){}if(r)setTimeout(()=>enterRoom(r==='player'&&!CFG.name?'spectator':r),400);}   /* 버전 새로고침 뒤: 같은 역할로 다시 입장 (플레이어는 같은 이름 · 기기 ID → 원래 자리) */   /* 오디오 미리 준비: 자동재생 허용(실행.bat) 크롬이면 입력 없이도 바로 소리 · 아니면 첫 입력 때 켜짐 */
setInterval(()=>{bcastUpd();$('netst').textContent=NET.on?(NET.role==='spectator'?(NET.op?'진행자':'관전 중'):'ONLINE'):isLocal()&&screen==='lobby'?'연습 모드':'';},500);
/* 오른쪽 위 메인으로 (캐릭터 선택 · 대기방 · 게임) · 관전 진행 제어 버튼 */
/* 메인 BGM (12/10): 시나리오(오르골 BGM) · 003 게임(설명창 연습 · 플레이 = 게임 곡) 밖은 어디서나 — 메인 · 캐릭터 선택 · 대기방 · 타이틀 · 설명창 · 게임 · 결과 · 최종 결과 */
function bgmWant(){if(screen==='op')return!(OP&&OP.ph==='scn');if(screen==='game'&&GAME&&GDEF&&GDEF.bgm===false)return!!GAME.gresAt;return true;}
setInterval(()=>{AU.bgm(bgmWant()&&!(typeof BOOTH!=='undefined'&&BOOTH.songOn&&BOOTH.songOn()));   /* 12/11: 003 곡이 나오는 동안은 어떤 화면이든 메인 BGM 끔 (겹침 방지) */const on=['char','lobby','game'].includes(screen)&&isLocal();   /* 온라인 플레이어는 [메인으로] 없음 (12/10 · 진행자는 컨트롤러 왼쪽 위) */if($('homeBtn').hidden===on){$('homeBtn').hidden=!on;document.body.classList.toggle('hashome',on);paintSel();}renderCtl();},200);
