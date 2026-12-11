/* ┌─────────────────────────────────────────────────────────
   │ 무대용 게임별 밸런스 표 (부스 difficulty.js 대신 이 파일을 씀 · make_booth.py) — 부스 난이도를 고쳐도 무대용은 그대로 — 숫자만 고치면 바로 반영됨
   │ 배율 값: 1 = 기본 밸런스, 1보다 크면 강해짐(빨라짐·많아짐), 작으면 약해짐
   │ g_ 로 시작하는 키 = 기믹 스위치·설정값. 표에 없으면 0(꺼짐)
   └───────────────────────────────────────────────────────── */
const DIFF_TABLE={
  // 새 게임을 넣으면 여기에 게임 id 별로 값을 추가 (예: game1:{lives:3, enemySpd:1.2})
  // 점수 배율은 core/score.js 의 SCORE_MUL 한곳에서 관리
  dodge:{lives:3, fallSpd:1.15, levelSec:5.5, spawnRate:1.4, respawnInv:120, stormSec:14, umbrellaSec:18, extra:.45},   // 001 할 일 피하기 (12/11 저녁: 캐릭터 위가 아닌 곳에 45% 확률로 하나 더 · 12/11 오후: 난이도↑ 낙하 1.05→1.15 · SPEED UP 7→5.5초 · 개수 1.25→1.4 · 12/11: 30초 · 떨어지는 빈도 .85 → 1.25 · 업무 폭탄 24 → 14 = 15초에 사이렌 → 16.5초부터 3초 쏟아짐 · 한 판에 한 번)
    // fallSpd 낙하 속도 배율 · levelSec 몇 초마다 SPEED UP · spawnRate 떨어지는 개수 배율 · respawnInv 맞은 뒤 무적(프레임, 60=1초)
    // stormSec 업무 폭탄 경보 간격(초) · umbrellaSec 휴가 파라솔이 나오는 간격(초)
  whack:{time:30, missPen:0, upTime:.82, spawnRate:1.6, fakeRate:2, goldRate:1.2, bossTaps:40, bossSec:5, centerWin:14},   // 002 스트레스 뿅망치 (12/11 17시: 보라 가짜 양파 1.6 → 2 · 12/11 저녁: 35초 → 30초 · 보라 가짜 양파 .9 → 1.6 · 12/11: 60초 → 35초 · 등장 1.5 → 1.6 · v1.7: 가짜↓ 황금↑ 보스 연타↓ 냄비 판정 넓게 · 12/09: 등장 빈도 1.12→1.5 · 평소 동시 2마리)
    // time 제한 시간(초) · missPen 헛방 감점(무대용 0 = 감점 없음 · 12/10) · upTime 쿵야가 나와 있는 시간 배율(작을수록 빨리 숨음) · 올라오기/들어가기는 3프레임(휙) · spawnRate 튀어나오는 빈도 배율
    // fakeRate 가짜 양파(때리면 감점) 빈도 배율 · goldRate 황금 쿵야 빈도 배율
    // bossTaps 대왕 양파쿵야를 쓰러뜨리는 연타 수 · bossSec 대왕 양파쿵야 제한 시간(초, 못 잡으면 점수 없이 도망)
    // centerWin 가운데 냄비(위 줄 노랑+초록 · 아래 줄 파랑+빨강): 같은 줄 두 버튼을 이 프레임 안에 함께 누르면 인정 (60=1초)
    // 이벤트 시점(25초 러시 · 50초 보스)은 제한 시간에 맞춰 같은 비율로 조정됨
  dance:{bpm:100, turns:15, a0:2, a1:5, win:1.8, drain:.45},   // 003 집 보내줘 댄스 (12/11: 커맨드 15개 · 12/10: 커맨드 25개 · v1.7: 곡 빠르기 그대로 · 판정 넓게 · 최대 버튼 6→5 · 에너지 덜 깎임)
    // bpm 곡 빠르기 · turns 커맨드 마디 수(마지막 = FINISH) · a0→a1 버튼 개수(처음→끝, 4마디마다 +1 보너스 마디)
    // win 판정 폭 배율(클수록 너그러움) · drain MISS·BAD 에너지 감소 배율
  grow:{time:30, badEvery:6, badLen:3, badPush:1.15, tapPower:1, shrink:1.2, fever:14},   // 004 기묘한 양파실험
    // time 제한 시간(초) · badEvery 나쁜말 모드 간격(초) · badLen 나쁜말 모드 길이(초) · badPush 나쁜말이 게이지를 미는 힘
    // tapPower 연타 1번의 힘(귀 성장·게이지) · shrink 나쁜말에 밀릴 때 귀가 줄어드는 속도 · fever 1초에 이만큼 연타하면 불꽃 연타(1.5배)
};
/* 게임 코드에서 사용: DV('game1','enemySpd') → 표의 값. 표에 없는 키: lives=DIFF.lives, g_ 기믹 키=0(꺼짐), 그 외=1 */
function DV(game,key){const T=DIFF_TABLE[game];return T&&key in T?T[key]:(key==='lives'?DIFF.lives:key.startsWith('g_')?0:1);}
/* 기믹 값 읽기: 데모(메뉴 화면 자동 플레이)에서는 항상 0 → 실제 플레이에서만 켜짐 */
function GV(game,key,demo){return demo?0:DV(game,key);}
