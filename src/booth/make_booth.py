#!/usr/bin/env python3
"""부스 게임 4종 가져오기:  python3 make_booth.py   →  booth.js 생성 (그다음 ../build.py 로 index.html 빌드)

부스 버전(KY_Arcade/KY_Arcade/index.html)의 공용 코드 + 게임 4종(001 할 일 피하기 · 002 스트레스 뿅망치 ·
003 집 보내줘 댄스 · 004 기묘한 양파실험)을 그대로 잘라 와서 함수 하나(BOOTH)로 감쌉니다.
 · 부스 쪽 이름(R · K · CHS · GAMES …)이 무대용 코어와 섞이지 않음 → 부스 게임을 고친 뒤 이 스크립트만 다시 돌리면 그대로 반영
 · 부스 셸에만 있던 것(AU · VOL · game)은 아래 HEAD 에서 대신 만들어 줌
 · 끝에 TAIL(대전 연결부)을 붙여 무대용 games/booth.js 가 쓰는 함수만 밖으로 내보냄
부스 파일 위치가 다르면:  python3 make_booth.py <부스 index.html 경로>"""
import os, re, sys, json
D = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(D, '..', '..', '..', 'KY_Arcade', 'KY_Arcade', 'index.html'))
html = open(SRC, encoding='utf-8').read()
BLOCKS = ['core/util.js', 'core/pixart.js', 'difficulty.js', 'core/score.js', 'assets/characters.js', 'assets/stage_bg.js',
          'core/juice.js', 'games/dodge.js', 'games/dance.js', 'games/whack.js', 'games/sprout.js', 'cutscene.js', 'scenario.js']
# cutscene.js = 타이틀 화면 · scenario.js = 오프닝 시나리오 (무대용: 대기방 START 뒤 모두에게 같이 재생 · 진행 제어로만 넘김)
def block(name):
    if name == 'difficulty.js':   # 무대용 난이도는 따로 (부스 난이도를 올려도 무대용은 그대로) → difficulty_stage.js
        return open(os.path.join(D, 'difficulty_stage.js'), encoding='utf-8').read()
    m = re.search(r'<script data-src="' + re.escape(name) + r'">\n?(.*?)</script>', html, re.S)
    if not m: sys.exit('부스 파일에 블록이 없습니다: ' + name)
    return m.group(1)
# 부스 셸의 효과음 표(S)와 tone · noise 를 그대로 가져옴 (BGM 은 무대용 셸 것을 씀)
shell = block('shell.js')
tone = re.search(r'\n(  function tone\(f1,f2,d.*?\n)', shell, re.S).group(1)
noise = re.search(r'\n(  function noise\(d,v=\.2,f=1200\).*?gn\.connect\(sfxG\);s\.start\(\);\}\n)', shell, re.S).group(1)
stab = re.search(r'\n(  const S=\{move:.*?beep:\(\)=>\{.*?\},\};\n)', shell, re.S).group(1)
def need(pat, txt, what):
    m = re.search(pat, txt, re.S)
    if not m: sys.exit('부스 파일에서 찾지 못했습니다: ' + what)
    return m
sscn = need(r'\n(  Object\.assign\(S,\{\n.*?\n  \}\);\n)', shell, '시나리오 소리').group(1)   # 시나리오 소리 (빨려들어감 · 타자 · 휙 · 샤랄라)
# 시나리오 · 타이틀 화면 틀(HTML)과 모양(CSS): 부스 그대로 → 무대용에서 #stage 안에 붙임
OP_HTML = need(r'(<div id="cut" hidden>.*?<div id="scnFade"></div></div>)', html, '시나리오 HTML').group(1)
css = need(r'<style>(.*?)</style>', html, 'CSS').group(1)
OP_CSS = need(r'\n(#cut\{position:absolute.*?#ttl\.ready \.ttlPress\{visibility:visible\})', css, '시나리오 CSS').group(1) + '\n.ttlPress{font-size:32px}\n@keyframes blink{50%{opacity:0}}\n'
# 무대용 시나리오: 저절로 넘어가지 않음(진행 제어로만) + 기기끼리 장면을 맞추는 함수(stage)를 끼워 넣음 (scenario_stage.js)
STAGE_API = open(os.path.join(D, 'scenario_stage.js'), encoding='utf-8').read()
def scenario(src):
    src, n1 = re.subn(r'SCN_WAIT=150;', 'SCN_WAIT=Infinity;', src)
    src, n2 = re.subn(r"\n  return\{\n    ok:\(\)=>typeof SCN_IMG!=='undefined',", lambda m: '\n  return{\n' + STAGE_API.rstrip('\n') + "\n    ok:()=>typeof SCN_IMG!=='undefined',", src)
    if n1 != 1 or n2 != 1: sys.exit('부스 시나리오 코드 모양이 바뀌어 무대용 연결을 끼울 수 없습니다 (SCN_WAIT / return{ok:)')
    # 무대용 연출: 3-2컷(오락실 앞)은 문에서 빛이 번지는 동안에도 대화박스 유지 (부스는 빛이 시작될 때 내림) · 1컷 대화박스 동시 등장은 부스 코드 그대로
    src, n4 = re.subn(r"q\('scnBub'\)\.classList\.remove\('on'\);q\('scnDlg'\)\.classList\.remove\('on'\);\}", lambda m: "q('scnBub').classList.remove('on');}   /* 무대용: 대화박스는 빛이 화면을 덮을 때까지 유지 */", src)
    if n4 != 1: sys.exit('부스 시나리오 코드 모양이 바뀌어 무대용 연출을 끼울 수 없습니다 (3-2컷 대화박스)')
    return src

HEAD = '''/* ┌─────────────────────────────────────────────────────────
   │ 자동 생성 파일 — 직접 고치지 말고 부스 버전을 고친 뒤 src/booth/make_booth.py 를 다시 실행
   │ 부스 버전(KY_Arcade)의 공용 코드 + 게임 4종을 BOOTH 하나로 감쌈 (이름이 무대용 코어와 섞이지 않음)
   └───────────────────────────────────────────────────────── */
const BOOTH=(function(){
/* 부스 셸에만 있던 것 대신: 소리 켬/끔은 무대용 설정(CFG.sound) · 볼륨 100% · 셸 BGM 은 무대용 셸이 관리 */
const VOL={bgm:1,sfx:1};
const AU={get on(){return(typeof CFG==='undefined'||!!CFG.sound)&&!(typeof OPC_MUTE!=='undefined'&&OPC_MUTE);},bgm(){},sfx:n=>SFX.play(n),ctx:()=>SFX.ctx(),bgmBus:()=>SFX.bus()};   /* sfx · ctx · bgmBus: 시나리오 (효과음 · 오르골 BGM) */
/* 시나리오 · 타이틀이 부스 셸에서 쓰던 것 대신 (입력은 무대용 진행 제어가 따로 처리 → 비워 둠) */
let mode='',escP=false;const PIN=[{p:{}}];function applyFilter(){}
let game=null;   /* 003 곡 감시(DN_SND): 지금 내 화면에서 도는 003 게임 — 다른 게임이면 곡을 멈춤 */
'''
SFX = '''/* 효과음: 부스 셸의 효과음 표 그대로 (내 게임만 소리를 냄) */
const SFX=(()=>{let ac=null,sfxG=null,bgmG=null;const on=true;
  function init(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();sfxG=ac.createGain();sfxG.gain.value=.5;sfxG.connect(ac.destination);bgmG=ac.createGain();bgmG.gain.value=.2;bgmG.connect(ac.destination);}catch(e){}}if(ac&&ac.state==='suspended')ac.resume();}
''' + tone + noise + stab + sscn + '''  return{init,play(n){if(!ac||!AU.on&&!/Off$/.test(n))return;if(S[n])S[n]();},ctx:()=>ac,bus(){if(bgmG)bgmG.gain.value=AU.on?.2:0;return bgmG;}};})();   /* bus = 시나리오 오르골 BGM (소리 끔이면 0) */
const OP_CSS=''' + json.dumps(OP_CSS, ensure_ascii=False) + ''',OP_HTML=''' + json.dumps(OP_HTML, ensure_ascii=False) + ''';   /* 시나리오 · 타이틀 화면 (부스 그대로) */
'''
TAIL = open(os.path.join(D, 'battle_tail.js'), encoding='utf-8').read()
out = HEAD + '\n'.join(f'/* ===== {b} ===== */\n' + (scenario(block(b)) if b == 'scenario.js' else block(b)) for b in BLOCKS) + '\n' + SFX + TAIL + '\n})();\n'
# 무대용: 게임 화면 안 "버튼을 누르면 계속 / 시작!" 안내 글자는 그리지 않음 (진행은 진행자가 모두 통제 · 방송 화면에 나가지 않게) — 003 · 004 결과 화면 · 공통 설명 창
out, n5 = re.subn(r"K9\(g,'버튼을 누르면 (계속|시작!)',", "void(g,", out)
if n5 != 3: sys.exit(f'부스 게임의 "버튼을 누르면 계속/시작" 글자 수가 바뀌었습니다 ({n5}곳) — make_booth.py 확인')
open(os.path.join(D, 'booth.js'), 'w', encoding='utf-8').write(out)
print('완료: booth.js', f'({len(out.encode()) // 1024} KB)', '← ' + SRC)
