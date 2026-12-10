    /* ── 무대용 (make_booth.py 가 부스 시나리오 안에 끼워 넣음 · 부스 파일은 그대로) ──
       무대용은 저절로 넘어가지 않음(SCN_WAIT=Infinity) · 화면 클릭 · 버튼은 무대용 진행 제어가 받아서 아래 함수로 넘김
       방장 기기 = 기준: adv() · skip() 뒤 st() 를 모두에게 보냄 → 다른 기기는 sync() 로 같은 장면에 맞춤 */
    stage:{
      /* 지금 상태: i = 장면 번호(전환 중이면 다음 장면) · full = 글자가 다 나옴 · out = 끝나는 중(타이틀로) · end = 마지막 장면을 넘김 */
      st:()=>({n:SCN.length,i:tr?tr.to:i,full:!tr&&!typing(),out:!!out,end:!!blinkEnd}),
      /* 다음: 글자가 나오는 중이면 한 번에 다 보여 주고, 다 나왔으면 다음 장면 (전환 · 시작 직후 · 끝나는 중에는 무시) */
      adv(){if(!el||el.hidden||out||tr||lock>0)return false;if(typing())showAll();else next();return true;},
      /* 건너뛰기: 바로 타이틀로 (부스 SKIP 과 같음) */
      skip(){if(!el||el.hidden||out)return;AU.sfx('select');if(tr){tr=null;q('scnFade').style.background='';}leave(18);},
      /* 방장 장면(n · full · end)에 맞춤: 바로 다음 장면이면 똑같이 전환 · 많이 어긋났으면 그 장면으로 바로 (전환 중이면 끝난 뒤 다시) */
      sync(n,full,end){if(!el||el.hidden||out||tr)return;
        if(end||n>=SCN.length){if(i<SCN.length-1)go(SCN.length-1,1);if(typing())showAll();next();return;}   /* 마지막 장면을 넘김 → 깜깜해진 뒤 타이틀 */
        if(n===i){if(full&&typing())showAll();return;}
        if(n===i+1){if(typing())showAll();next();return;}
        q('scnFade').style.background='';q('scnFade').style.opacity=0;go(n,1);if(SCN.slice(0,n).some(s=>s.out==='glow'))ScnBgm.stop(.6);if(full)showAll();}},
