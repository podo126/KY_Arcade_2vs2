#!/usr/bin/env python3
"""부스 게임 4종 가져오기:  python3 make_booth.py   →  booth.js 생성 (그다음 ../build.py 로 index.html 빌드)

부스 버전(KY_Arcade/KY_Arcade/index.html)의 공용 코드 + 게임 4종(001 할 일 피하기 · 002 스트레스 뿅망치 ·
003 쿵야 온 더 스테이지 · 004 기묘한 양파실험)을 그대로 잘라 와서 함수 하나(BOOTH)로 감쌉니다.
 · 부스 쪽 이름(R · K · CHS · GAMES …)이 무대용 코어와 섞이지 않음 → 부스 게임을 고친 뒤 이 스크립트만 다시 돌리면 그대로 반영
 · 부스 셸에만 있던 것(AU · VOL · game)은 아래 HEAD 에서 대신 만들어 줌
 · 끝에 TAIL(대전 연결부)을 붙여 무대용 games/booth.js 가 쓰는 함수만 밖으로 내보냄
부스 파일 위치가 다르면:  python3 make_booth.py <부스 index.html 경로>"""
import os, re, sys
D = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(D, '..', '..', '..', 'KY_Arcade', 'KY_Arcade', 'index.html'))
html = open(SRC, encoding='utf-8').read()
BLOCKS = ['core/util.js', 'core/pixart.js', 'difficulty.js', 'core/score.js', 'assets/characters.js', 'assets/stage_bg.js',
          'core/juice.js', 'games/dodge.js', 'games/dance.js', 'games/whack.js', 'games/sprout.js']
def block(name):
    m = re.search(r'<script data-src="' + re.escape(name) + r'">\n?(.*?)</script>', html, re.S)
    if not m: sys.exit('부스 파일에 블록이 없습니다: ' + name)
    return m.group(1)
# 부스 셸의 효과음 표(S)와 tone · noise 를 그대로 가져옴 (BGM 은 무대용 셸 것을 씀)
shell = block('shell.js')
tone = re.search(r'\n(  function tone\(f1,f2,d.*?\n)', shell, re.S).group(1)
noise = re.search(r'\n(  function noise\(d,v=\.2,f=1200\).*?gn\.connect\(sfxG\);s\.start\(\);\}\n)', shell, re.S).group(1)
stab = re.search(r'\n(  const S=\{move:.*?beep:\(\)=>\{.*?\},\};\n)', shell, re.S).group(1)

HEAD = '''/* ┌─────────────────────────────────────────────────────────
   │ 자동 생성 파일 — 직접 고치지 말고 부스 버전을 고친 뒤 src/booth/make_booth.py 를 다시 실행
   │ 부스 버전(KY_Arcade)의 공용 코드 + 게임 4종을 BOOTH 하나로 감쌈 (이름이 무대용 코어와 섞이지 않음)
   └───────────────────────────────────────────────────────── */
const BOOTH=(function(){
/* 부스 셸에만 있던 것 대신: 소리 켬/끔은 무대용 설정(CFG.sound) · 볼륨 100% · 셸 BGM 은 무대용 셸이 관리 */
const VOL={bgm:1,sfx:1};
const AU={get on(){return typeof CFG==='undefined'||!!CFG.sound;},bgm(){}};
let game=null;   /* 003 곡 감시(DN_SND): 지금 내 화면에서 도는 003 게임 — 다른 게임이면 곡을 멈춤 */
'''
SFX = '''/* 효과음: 부스 셸의 효과음 표 그대로 (내 게임만 소리를 냄) */
const SFX=(()=>{let ac=null,sfxG=null;const on=true;
  function init(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();sfxG=ac.createGain();sfxG.gain.value=.5;sfxG.connect(ac.destination);}catch(e){}}if(ac&&ac.state==='suspended')ac.resume();}
''' + tone + noise + stab + '''  return{init,play(n){if(!AU.on||!ac)return;if(S[n])S[n]();}};})();
'''
TAIL = open(os.path.join(D, 'battle_tail.js'), encoding='utf-8').read()
out = HEAD + '\n'.join(f'/* ===== {b} ===== */\n' + block(b) for b in BLOCKS) + '\n' + SFX + TAIL + '\n})();\n'
open(os.path.join(D, 'booth.js'), 'w', encoding='utf-8').write(out)
print('완료: booth.js', f'({len(out.encode()) // 1024} KB)', '← ' + SRC)
