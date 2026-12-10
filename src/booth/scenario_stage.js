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
      /* 이전 (진행 제어 [◀ 이전] · 12/10): 한 장면 앞으로 (전환 중이면 지금 장면을 처음부터) */
      prev(){if(!el||el.hidden||out)return false;this.jump(tr?i:Math.max(0,i-1));return true;},
      /* n 번 장면으로 바로 (전환 · 빛 효과를 걷고) · 오르골 BGM 은 그 장면에 맞춤 (오락실 문 빛(glow) 뒤 장면은 BGM 없음) */
      jump(n){if(!el||el.hidden||out)return;n=Math.max(0,Math.min(SCN.length-1,n));const gl=m=>SCN.slice(0,m).some(s=>s.out==='glow'),was=!(tr&&tr.k==='glow')&&!gl(i);
        tr=null;const f=q('scnFade').style;f.background='';f.opacity=0;q('scnRows').style.opacity='';for(const m of q('scnBg').children){m.style.filter='';m.style.transform='';}
        go(n,1);if(gl(n))ScnBgm.stop(.3);else if(!was)ScnBgm.start();},
      /* 방장 장면(n · full · end)에 맞춤: 바로 다음 장면이면 똑같이 전환 · 많이 어긋났으면 그 장면으로 바로 (전환 중이면 끝난 뒤 다시) */
      sync(n,full,end){if(!el||el.hidden||out||tr)return;
        if(end||n>=SCN.length){if(i<SCN.length-1)go(SCN.length-1,1);if(typing())showAll();next();return;}   /* 마지막 장면을 넘김 → 깜깜해진 뒤 타이틀 */
        if(n===i){if(full&&typing())showAll();return;}
        if(n===i+1){if(typing())showAll();next();return;}
        this.jump(n);if(full)showAll();}},   /* 앞 · 뒤 어느 쪽이든 (이전 포함) */
