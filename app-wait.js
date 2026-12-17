'use strict';
// 12-13 대표: 생산 라인을 「생산 중」과 「대기 목록」으로 나눈다.
//  · 대기 목록 = 아이디어·자료조사 단계 + 잠시 내려 둔 카드(contents.on_hold). 내려 둔 카드는 단계를 그대로 기억한다.
//  · 생산 중 = 그 외 진행 카드. 아이디어 칸은 칸반에서 빠진다.
//  · KJ_LINES_OFF(kj-lines.js)에 적힌 라인은 탭·이동 버튼에서 숨긴다(12-13 대표: 웰니스박스 당분간 끔).
(function () {
  if (window.__kjWait) return; window.__kjWait = true;
  // 12-14 03:00 대표: 옛날식 김제조 사이트(주소로 직접 열기) 닫음 — 외부 로그인 필요 없어짐. NPK 웍스 「김제조운영」 안에서만 연다.
  if (!window.KJ_NB && location.hostname !== 'kjtest.local') {
    try { sb.auth.signOut({ scope: 'local' }); } catch (e) {}   // 12-17 global 이면 웍스 안 김제조 로그인까지 끊긴다
    // 12-17 대표: 막힘 화면에서 멈추지 말고 웍스 「김제조운영」으로 바로 넘긴다(알림 링크 ?rv=카드, v=화면 유지)
    const _q = new URLSearchParams(location.search), _h = new URLSearchParams(location.hash.slice(1));
    const _rv = _q.get('rv') || _h.get('rv'), _v = _q.get('v') || _h.get('v');
    const _to = 'https://works.npksol.space/#/newbiz' + (_rv ? '?rv=' + encodeURIComponent(_rv) : _v ? '?v=' + encodeURIComponent(_v) : '');
    if (window.top === window) setTimeout(() => { try { location.replace(_to); } catch (e) {} }, 300);
    const st = document.createElement('style'); st.textContent = 'body>*:not(#kj-closed){display:none!important}#kj-closed{display:flex!important}'; document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'kj-closed';
    d.style.cssText = 'position:fixed;inset:0;align-items:center;justify-content:center;background:#f6f7f9;font:16px/1.7 -apple-system,"Malgun Gothic",sans-serif;color:#1d2330;padding:24px;text-align:center;z-index:99999';
    d.innerHTML = '<div><div style="font-size:40px">🔒</div><h2 style="margin:8px 0">김제조 웍스는 이 주소로 열지 않습니다</h2><p style="color:#6a7180;margin:0 0 18px">NPK 웍스에 로그인한 뒤 「🚀 김제조운영」 메뉴에서 이용해 주세요. 잠시 뒤 자동으로 넘어갑니다.</p><a href="' + _to + '" style="display:inline-block;background:#0b2a5b;color:#fff;border-radius:999px;padding:10px 20px;text-decoration:none;font-weight:700">NPK 웍스 김제조운영으로 가기</a></div>';
    (document.body || document.documentElement).appendChild(d);
    return;
  }
  const OFF = Array.isArray(window.KJ_LINES_OFF) ? window.KJ_LINES_OFF : [];
  OFF.forEach(t => { const i = TEAM_TAGS.indexOf(t); if (i >= 0) TEAM_TAGS.splice(i, 1); });
  const _lo = lineOf;
  lineOf = function () { const v = _lo(); if (!TEAM_TAGS.includes(v)) { curLine = TEAM_TAGS.includes('솔') ? '솔' : TEAM_TAGS[0]; } return curLine; };

  // 12-13 23:45 대표: 웰니스박스 기능 완전히 안 보이게 — 후보의 「웰니스박스로」 버튼, 방 이름, 담당자 선택지의 외부 파트너
  let hidePartners = () => {};
  if (OFF.includes('웰')) {
    try { CD_ROOMS.forEach(r => { if (r[1] === '웰니스박스') r[1] = '인스타연구소'; }); } catch (e) {}
    const st = document.createElement('style'); st.textContent = '[data-cdmv="웰"]{display:none!important}'; document.head.appendChild(st);
    hidePartners = () => { try {
      const ids = (team || []).filter(t => t.role === 'partner').map(t => t.id);
      let s = document.getElementById('kj-off-partner');
      if (!s) { s = document.createElement('style'); s.id = 'kj-off-partner'; document.head.appendChild(s); }
      s.textContent = ids.length ? ids.map(i => '#f-owners label:has(input[value="' + i + '"])').join(',') + '{display:none!important}' : '';
    } catch (e) {} };
  }

  // 12-13 23:59 대표: 인스타연구소 방 안 씀 — 콘텐츠 후보는 신사업부 방 하나로
  try { const i = CD_ROOMS.findIndex(r => r[0] === 'iglab'); if (i >= 0) CD_ROOMS.splice(i, 1); cdRoom = 'newbiz'; } catch (e) {}

  // 12-14 대표: 운영관리의 「🎓 파마브로스 학습」 링크 숨김(다른 곳에 들어감)
  // 12-14 대표: 「드랍함」은 김제조운영 상단 「드랍」과 겹침 → 숨김
  { const st = document.createElement('style'); st.textContent = '#chip-drops{display:none!important}a.ops-ext[href*="/pca/"]{display:none!important}'; document.head.appendChild(st); }

  // 12-14 「Empty or invalid json」 고침: 글자 수로 자를 때 이모지(서로게이트 쌍) 반쪽이 남으면 서버가 JSON을 거부한다.
  const cut = (t, n) => { t = String(t == null ? '' : t); if (t.length <= n) return t; t = t.slice(0, n); return /[\ud800-\udbff]$/.test(t) ? t.slice(0, -1) : t; };
  window.kjCut = cut;
  try {
    cdMove = async function (c, team) {
      const fb = '인스타 레퍼런스' + (c.account ? ' · ' + c.account : c.shortcode ? ' · ' + c.shortcode : '');
      const title = cut((c.title || (c.caption || '').split('\n').find(x => x.trim()) || fb).replace(/\s+/g, ' ').trim(), 60);
      const { data, error } = await sb.from('contents').insert({ title, stage: IDEA, team_tag: team, reference_url: c.url, ref_video: c.video || null, ref_thumb: c.thumb || null,
        next_action: cut(`콘텐츠 후보(${cdRoomRow(cdRoomOf(c))[2]})에서 넘어옴 · ${c.account || ''}${c.note ? ' · 메모: ' + c.note : ''}`, 500) }).select('id').single();
      if (error) return uiAlert(cleanErr(error.message));
      if (await cdSet(c, { status: 'moved', team_tag: team, content_id: data.id })) { await refresh(); poToast(`생산 라인(${TEAM_LABEL[team]}) 아이디어로 넘겼습니다.`); }
    };
  } catch (e) {}
  try {
    const _kh = khAdd;
    khAdd = function (o) { o = Object.assign({}, o); if (o.title) o.title = cut(o.title, 120); if (o.caption) o.caption = cut(o.caption, 4000); if (o.note) o.note = cut(o.note, 1000); return _kh(o); };
  } catch (e) {}

  // 12-14 대표: 콘텐츠 후보·운영노하우·분석 대상·생산 라인 어디서든 SNS 영상은 새 창 대신 작은 팝업으로.
  //  · 받아 둔 영상 사본이 있으면 팝업에서 바로 재생(인스타 접속 없음).
  //  · 유튜브·틱톡은 팝업 안 임베드로 재생.
  //  · 인스타·쓰레드인데 사본이 없으면 AI 컴퓨터에 요청(kj_vid_req) → 레퍼런스 계정 API로 받아 사본으로 재생(브라우저는 인스타를 부르지 않음).
  //  · Ctrl/Cmd/Shift+클릭은 예전처럼 새 탭.
  { const st = document.createElement('style');
    st.textContent = '.kj-ref-player{width:min(400px,calc(100vw - 20px))}.kj-ref-screen iframe,.kj-ref-screen video{height:min(620px,calc(100dvh - 170px))}.kj-pop-th{display:block;width:100%;max-height:min(560px,calc(100dvh - 220px));object-fit:contain;background:#000}.kj-pop-go{display:inline-block;margin:8px 0;padding:6px 12px;border:1px solid #ccd;border-radius:999px;text-decoration:none;font-weight:700}';
    document.head.appendChild(st); }
  const SNS = /^https?:\/\/([\w-]+\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|threads\.net|threads\.com)\//i;
  try {
    const _src = kjReferenceSource;
    kjReferenceSource = function (raw) {
      const r = _src(raw); if (r) return r;
      try { const u = new URL(raw); const m = /(^|\.)tiktok\.com$/i.test(u.hostname) && u.pathname.match(/\/video\/(\d+)/);
        if (m) return { kind: 'iframe', src: 'https://www.tiktok.com/embed/v2/' + m[1], provider: 'TikTok' }; } catch (e) {}
      return null;
    };
  } catch (e) {}
  function kjPop(raw, title, video, thumb, acct) {
    const ig = /instagram\.com|threads\.(net|com)/i.test(raw || '');
    if (video || !ig) { try { return kjOpenProductionReference(raw, title, video || ''); } catch (e) { return window.open(raw, '_blank', 'noopener'); } }
    document.querySelector('#kj-reference-player')?.close();
    const d = document.createElement('dialog'); d.id = 'kj-reference-player'; d.className = 'kj-ref-player';
    d.innerHTML = `<div class="kj-ref-head"><b>${esc(title || '레퍼런스 영상')}</b><button class="chip sm" data-ref-close aria-label="닫기">닫기 ✕</button></div>
      <div class="kj-ref-screen">${thumb ? `<img class="kj-pop-th" src="${esc(thumb)}" alt="">` : ''}</div>
      <p class="kj-ref-note"><span class="kj-pop-st">⏳ 레퍼런스 계정(API)으로 영상을 가져오는 중… 보통 1분 안에 여기서 바로 재생됩니다.</span><br><a class="kj-pop-go" data-kjnew href="${esc(raw)}" target="_blank" rel="noopener">인스타에서 열기 ↗</a></p>`;
    let alive = true;
    d.querySelector('[data-ref-close]').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { alive = false; d.remove(); }, { once: true });
    document.body.appendChild(d); d.showModal();
    // 12-14 대표: 사본이 없으면 AI 컴퓨터에 요청 → kjs_ref API(안 되면 Apify)로 받아 사본으로 재생. 브라우저는 인스타를 부르지 않는다.
    const sc = (String(raw).match(/\/(?:reel|reels|p|tv)\/([\w-]+)/) || [])[1];
    const st = d.querySelector('.kj-pop-st');
    if (!sc) { st.textContent = '이 링크는 영상 번호를 읽지 못했습니다.'; return; }
    (async () => {
      let rid = null;
      try { const { data, error } = await sb.from('kj_vid_req').insert({ sc, url: raw, account: acct || null }).select('id').single(); if (error) throw error; rid = data.id; }
      catch (e) { st.textContent = '요청을 넣지 못했습니다: ' + cleanErr(e.message || String(e)); return; }
      const t0 = Date.now();
      while (alive && Date.now() - t0 < 180000) {
        await new Promise(r => setTimeout(r, 3000));
        const { data: x } = await sb.from('kj_vid_req').select('status,video,thumb').eq('id', rid).single();
        if (!x || x.status === 'wait' || x.status === 'work') { st.textContent = '⏳ 영상을 가져오는 중… ' + Math.round((Date.now() - t0) / 1000) + '초'; continue; }
        if (!alive) return;
        if (x.status === 'done' && x.video) { d.close(); return kjOpenProductionReference(raw, title, x.video); }
        if (x.status === 'photo') { st.textContent = '사진 게시물입니다(영상 없음).'; if (x.thumb && !d.querySelector('.kj-pop-th')) d.querySelector('.kj-ref-screen').innerHTML = `<img class="kj-pop-th" src="${esc(x.thumb)}" alt="">`; return; }
        st.textContent = '영상을 가져오지 못했습니다(개인 계정·삭제·비공개일 수 있음). 아래 버튼으로 인스타에서 보세요.'; return;
      }
      if (alive) st.textContent = '아직 준비되지 않았습니다. 잠시 뒤 다시 눌러 주세요.';
    })();
  }
  window.kjPop = kjPop;
  const near = el => el.closest('.kj-ref-inline, .cd-card, .card, tr, li, .kh-item, [data-cdid], [data-khid], .an-card') || el.parentElement;
  window.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const t = e.target; if (!t || !t.closest || t.closest('#kj-reference-player')) return;
    let raw = '', title = '', video = '', thumb = '', acct = '';
    const lazy = t.closest('.kj-ig-lazy');
    const a = lazy ? null : t.closest('a[href]');
    if (lazy) {
      raw = (lazy.dataset.kjsrc || '').replace(/embed\/?(captioned\/?)?(\?.*)?$/, '');
      title = lazy.dataset.kjtitle || '';
      const m = (lazy.getAttribute('style') || '').match(/url\(["']?([^"')]+)/); thumb = m ? m[1] : '';
    } else if (a && SNS.test(a.href) && !a.hasAttribute('data-kjnew')) {
      raw = a.href; title = a.dataset.refTitle || ''; video = a.dataset.refVideo || '';
    } else return;
    if (!raw) return;
    const box = near(lazy || a);
    if (box) {
      const v = box.querySelector('video[data-kjv]');
      if (!video && v && v.getAttribute('src')) { video = v.getAttribute('src'); thumb = thumb || v.getAttribute('poster') || ''; }
      if (!thumb) { const im = box.querySelector('img'); if (im) thumb = im.src; }
      if (!title) { const h = box.querySelector('.cd-ti, h4, b, .kh-ti, .an-ti'); if (h) title = h.textContent.trim().slice(0, 60); }
      const am = (box.textContent || '').match(/@([A-Za-z0-9._]{2,30})/); if (am) acct = '@' + am[1];
    }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (video) return kjPop(raw, title, video, thumb, acct);
    findCopy(raw).then(x => kjPop(raw, title || (x && x.title) || '', (x && x.video) || '', thumb || (x && x.thumb) || '', acct));
  }, true);
  // 화면에 영상 사본이 안 그려져 있어도(접힌 항목 등) 같은 영상의 사본을 찾아 쓴다
  async function findCopy(raw) {
    const sc = (String(raw).match(/\/(?:reel|reels|p|tv|video)\/([\w-]+)/) || [])[1]; if (!sc) return null;
    const hit = r => r && r.video ? { video: r.video, thumb: r.thumb || r.ref_thumb || '', title: r.title || '' } : null;
    const mem = [].concat(typeof KH !== 'undefined' ? KH : [], typeof CANDS !== 'undefined' ? CANDS : []);
    for (const r of mem) if (String(r.url || '').includes(sc) && r.video) return hit(r);
    try { for (const c of (cards || [])) if (String(c.reference_url || '').includes(sc) && c.ref_video) return { video: c.ref_video, thumb: c.ref_thumb || '', title: c.title }; } catch (e) {}
    const qs = [['kj_candidates', 'video,thumb,title', 'shortcode', sc, 'eq'], ['kj_knowhow', 'video,thumb,title', 'url', '%' + sc + '%', 'ilike'], ['kj_tposts', 'video,thumb', 'permalink', '%' + sc + '%', 'ilike']];
    for (const [t, cols, f, v, op] of qs) {
      try { const { data } = await sb.from(t).select(cols)[op](f, v).not('video', 'is', null).limit(1); if (data && data[0]) return hit(data[0]); } catch (e) {}
    }
    return null;
  }

  // 12-14 대표: AI 대본 쓰기 업그레이드 — 레퍼런스 영상을 AI 컴퓨터가 직접 읽는다(말 받아쓰기·화면 글자·형식 분석).
  //   창을 열 때 링크가 있고 내용 칸이 비어 있으면 자동으로 읽기 시작, 「🎧 영상 읽기」로 다시 읽기. 결과는 칸에 채우고 사람이 고칠 수 있다.
  try {
    const _ai = aiScript;
    aiScript = async function (card) {
      const r = await _ai.apply(this, arguments);
      const bg = [...document.querySelectorAll('.aiw-bg')].pop(); if (!bg) return r;
      const url = bg.querySelector('#aw-url'), ref = bg.querySelector('#aw-reftext'), fmt = bg.querySelector('#aw-fmttext');
      if (!url || !ref) return r;
      const hint = ref.previousElementSibling && ref.previousElementSibling.querySelector('.aiw-hint');
      if (hint) hint.textContent = '영상 자막·캡션·기사 본문. 인스타·유튜브·틱톡 링크는 🎧 영상 읽기로 말·화면 글자를 자동으로 채웁니다';
      const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0 2px;flex-wrap:wrap';
      bar.innerHTML = '<button type="button" class="btn sm" id="aw-read">🎧 영상 읽기</button><span id="aw-rst" class="u-sm2">링크의 영상에서 말(받아쓰기)·화면 글자·형식(초 단위 구성)을 읽어 아래 칸을 채웁니다</span>';
      url.insertAdjacentElement('afterend', bar);
      const rst = bar.querySelector('#aw-rst'), rb = bar.querySelector('#aw-read');
      let alive = true; const mo = new MutationObserver(() => { if (!bg.isConnected) { alive = false; mo.disconnect(); } }); mo.observe(document.body, { childList: true });
      const ok = u => /instagram\.com\/(?:[^\/]+\/)?(?:p|reel|reels|tv)\/|youtube\.com|youtu\.be|tiktok\.com|\.(mp4|mov|webm)(\?|$)/i.test(u || '');
      async function read(force) {
        const u = url.value.trim();
        if (!ok(u)) { rst.textContent = '인스타·유튜브·틱톡 영상 링크를 넣어 주세요.'; return; }
        rb.disabled = true; rst.textContent = '⏳ 영상 읽기 요청 중…';
        let rid;
        try { const { data, error } = await sb.from('kj_ref_read').insert({ url: u }).select('id').single(); if (error) throw error; rid = data.id; }
        catch (e) { rb.disabled = false; rst.textContent = '요청을 넣지 못했습니다: ' + cleanErr(e.message || String(e)); return; }
        const t0 = Date.now();
        while (alive && Date.now() - t0 < 300000) {
          await new Promise(res => setTimeout(res, 3000));
          const { data: x } = await sb.from('kj_ref_read').select('status,spoken,screen,format,meta,err').eq('id', rid).single();
          const sec = Math.round((Date.now() - t0) / 1000);
          if (!x || x.status === 'wait') { rst.textContent = '⏳ 차례를 기다리는 중… ' + sec + '초'; continue; }
          if (x.status === 'work') { rst.textContent = '🎧 받아쓰고 화면을 읽는 중… ' + sec + '초 (보통 30~90초)'; continue; }
          rb.disabled = false;
          if (x.status === 'fail') { rst.textContent = '⚠ 읽지 못했습니다: ' + (x.err || '') + ' — 내용을 직접 붙여 주세요.'; return; }
          const m = x.meta || {};
          const txt = [x.spoken ? '[영상에서 한 말]\n' + x.spoken : '[영상에서 한 말]\n(말 없음 — 음악·자막만)', x.screen ? '[화면 글자]\n' + x.screen : ''].filter(Boolean).join('\n\n');
          if (force || !ref.value.trim()) ref.value = txt; else ref.value = ref.value.trim() + '\n\n' + txt;
          if (fmt && x.format && (force || !fmt.value.trim())) fmt.value = (m.type ? '[유형] ' + m.type + '\n' : '') + (m.hook ? '[훅] ' + m.hook + '\n' : '') + x.format;
          rst.textContent = '✅ 읽기 완료' + (m.dur ? ' · ' + m.dur + '초 영상' : '') + (m.lang && m.lang !== 'ko' ? ' · 원어 ' + m.lang + '(번역 포함)' : '') + ' — 내용·형식 칸을 확인하고 고쳐 쓰세요.';
          return;
        }
        rb.disabled = false; if (alive) rst.textContent = '아직 끝나지 않았습니다. 잠시 뒤 🎧 영상 읽기를 다시 눌러 주세요(이미 읽은 영상은 바로 나옵니다).';
      }
      rb.onclick = async () => read(!!ref.value.trim() && await uiConfirm('내용·형식 칸을 영상 읽은 결과로 바꿀까요? (취소하면 아래에 덧붙입니다)', { ok: '바꾸기' }));
      if (ok(url.value.trim()) && !ref.value.trim()) read(false);
      return r;
    };
  } catch (e) {}

  let pool = 'prod'; try { pool = localStorage.getItem('kj_pool') || 'prod'; } catch (e) {}
  const IDEA_ST = ['아이디어', '자료조사'];
  const isWait = c => c.stage !== DONE && c.stage !== DROP && (c.on_hold === true || IDEA_ST.includes(c.stage));
  window.kjIsWait = isWait;

  const _vis = visible;
  visible = function () { return _vis().filter(c => !isWait(c)); };
  const waitList = () => cards.filter(c => isWait(c) && teamTag(c) === lineOf()
    && (!onlyMine || (c.owner_ids || []).includes(me.id))
    && (!bdQ || ((c.title || '') + ' ' + (c.next_action || '')).toLowerCase().includes(bdQ.toLowerCase())));

  function chips() {
    let box = document.getElementById('pool-chips');
    if (!box) {
      const tb = document.querySelector('#view-board .toolbar'); if (!tb) return;
      box = document.createElement('span'); box.id = 'pool-chips';
      box.style.cssText = 'display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap';
      tb.insertBefore(box, tb.firstChild);
      const sp = document.createElement('div'); sp.className = 'sep'; tb.insertBefore(sp, box.nextSibling);
    }
    const nP = visible().length, nW = waitList().length;
    box.innerHTML = `<button class="chip ${pool === 'wait' ? 'on' : ''}" data-pool="wait" title="아이디어·자료조사 단계와, 생산 라인에서 내려 둔 카드">💡 아이디어 <b>${nW}</b></button>`
      + `<button class="chip ${pool === 'prod' ? 'on' : ''}" data-pool="prod" title="지금 만들고 있는 카드">▶ 생산 중 <b>${nP}</b></button>`;
    box.querySelectorAll('[data-pool]').forEach(b => b.onclick = () => {
      if (pool === b.dataset.pool) return;
      pool = b.dataset.pool; try { localStorage.setItem('kj_pool', pool); } catch (e) {}
      renderBoard();
    });
  }

  async function hold(id, on) {
    const c = cards.find(x => x.id === id); if (!c) return;
    const prev = { on_hold: c.on_hold === true, held_at: c.held_at || null, stage: c.stage };
    const patch = on ? { on_hold: true, held_at: new Date().toISOString() }
      : Object.assign({ on_hold: false, held_at: null }, IDEA_ST.includes(c.stage) ? { stage: '대본' } : {});
    const { error } = await sb.from('contents').update(patch).eq('id', id);
    if (error) return uiAlert(cleanErr(error.message));
    await refresh();
    uiToast((on ? '아이디어로 내렸습니다: ' : '생산 라인으로 올렸습니다: ') + (c.title || '').slice(0, 24), { action: { label: '되돌리기', run: async () => {
      const { error: e2 } = await sb.from('contents').update(prev).eq('id', id);
      if (e2) return uiAlert(cleanErr(e2.message));
      await refresh();
    } } });
  }
  window.kjHold = hold;

  // 12-14 대표: 아이디어에서 여러 개 골라 한 번에 생산으로·드랍·삭제
  const wsel = new Set(); let wLast = null, wLim = 40;   // 12-14 속도: 처음엔 40줄만 그리고 「더 보기」
  { const st = document.createElement('style'); st.textContent = '#line tr.wsel td{background:#eef4ff}#line .wsel-bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#13213f;color:#fff;border-radius:10px;padding:8px 12px;margin:0 0 10px}#line .wsel-bar b{font-size:14px}#line .wsel-bar button{border:0;border-radius:8px;padding:6px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;background:#2b3a5e;color:#fff}#line .wsel-bar button.up{background:#2f6fed}#line .wsel-bar button.del{background:#c92a2a}#line input[data-wsel],#line input[data-wall]{width:17px;height:17px;cursor:pointer}'; document.head.appendChild(st); }
  async function bulk(op) {
    const ids = [...wsel].filter(id => cards.some(x => x.id === id)); if (!ids.length) return;
    const list = ids.map(id => cards.find(x => x.id === id));
    if (op === 'del') { if (!await uiConfirm(ids.length + '개 카드를 완전히 삭제합니다. 되돌릴 수 없습니다.\n보관만 원하시면 \'드랍\'을 쓰세요.', { ok: ids.length + '개 완전히 삭제', danger: true })) return;
      const { error } = await sb.from('contents').delete().in('id', ids); if (error) return uiAlert(cleanErr(error.message));
      wsel.clear(); await refresh(); return poToast(ids.length + '개 삭제했습니다.', 2500); }
    const prev = list.map(x => ({ id: x.id, on_hold: x.on_hold === true, held_at: x.held_at || null, stage: x.stage }));
    const now = new Date().toISOString();
    if (op === 'drop') { const { error } = await sb.from('contents').update({ stage: DROP, updated_at: now }).in('id', ids); if (error) return uiAlert(cleanErr(error.message)); }
    else { const idea = list.filter(x => IDEA_ST.includes(x.stage)).map(x => x.id), rest = list.filter(x => !IDEA_ST.includes(x.stage)).map(x => x.id);
      if (idea.length) { const { error } = await sb.from('contents').update({ on_hold: false, held_at: null, stage: '대본' }).in('id', idea); if (error) return uiAlert(cleanErr(error.message)); }
      if (rest.length) { const { error } = await sb.from('contents').update({ on_hold: false, held_at: null }).in('id', rest); if (error) return uiAlert(cleanErr(error.message)); } }
    wsel.clear(); await refresh();
    uiToast((op === 'drop' ? ids.length + '개 드랍했습니다(드랍 게시판에 보관)' : ids.length + '개를 생산 라인으로 올렸습니다'), { action: { label: '되돌리기', run: async () => {
      for (const p of prev) { const { error } = await sb.from('contents').update({ on_hold: p.on_hold, held_at: p.held_at, stage: p.stage }).eq('id', p.id); if (error) return uiAlert(cleanErr(error.message)); }
      await refresh(); } } });
  }
  function renderWait() {
    const line = document.getElementById('line'), tb = document.getElementById('board-table');
    line.classList.remove('hide'); if (tb) tb.classList.add('hide');
    ['col-vis', 'stage-bar'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hide'); });
    const DAY = 864e5, now = Date.now();
    const rows = waitList().sort((a, b) => ((b.on_hold === true) - (a.on_hold === true)) || (b.updated_at || '').localeCompare(a.updated_at || ''));
    line.innerHTML = `<div class="wrap" style="width:100%;padding-top:4px">
      <p class="lede" style="margin:0 0 10px">아이디어 — 아이디어·자료조사 단계와, 생산 라인에서 잠시 내려 둔 카드입니다. 만들기로 정한 것만 「생산으로」를 눌러 올리세요. 내려 둔 카드는 원래 단계 그대로 돌아갑니다.</p>
      ${rows.length ? `${(() => { [...wsel].forEach(id => { if (!rows.some(r => r.id === id)) wsel.delete(id); }); return wsel.size ? `<div class="wsel-bar"><b>${wsel.size}개 선택</b><button class="up" data-wb="up">▶ 생산으로</button><button data-wb="drop">드랍</button>${isAdmin() ? '<button class="del" data-wb="del">삭제</button>' : ''}<span style="flex:1"></span><button data-wb="none">선택 해제</button></div>` : ''; })()}<table><tr><th style="width:30px"><input type="checkbox" data-wall title="전체 선택" ${rows.length && rows.every(r => wsel.has(r.id)) ? 'checked' : ''}></th><th>콘텐츠</th><th>단계</th><th>담당</th><th>마지막 움직임</th><th></th></tr>${rows.slice(0, wLim).map(c => `<tr class="${wsel.has(c.id) ? 'wsel' : ''}"><td><input type="checkbox" data-wsel="${c.id}" ${wsel.has(c.id) ? 'checked' : ''} title="선택 (Shift: 범위)"></td>
        <td data-wopen="${c.id}" style="cursor:pointer">${tagHTML(c)}<b>${esc(c.title)}</b>${c.on_hold === true ? ' <span class="badge" title="생산 중이던 카드를 내려 둔 것">내려 둠</span>' : ''}${c.next_action ? `<br><span class="u-sm">${esc(c.next_action)}</span>` : ''}</td>
        <td style="white-space:nowrap;font-size:12.5px">${esc(stageKo(c.stage))}</td>
        <td style="font-size:12.5px">${esc(ownerNames(c.owner_ids))}</td>
        <td style="font-size:12.5px;white-space:nowrap">${c.updated_at ? Math.floor((now - new Date(c.updated_at)) / DAY) + '일 전' : '—'}</td>
        <td class="u-nowrap">${c.reference_url ? `<a class="btn sm ghost" href="${esc(c.reference_url)}" target="_blank" rel="noopener" title="${esc(c.reference_url)}">🔗 레퍼런스</a><button class="btn sm ghost" data-wref="${c.id}" title="레퍼런스 링크 바꾸기" style="padding:0 6px">✎</button>` : `<button class="btn sm ghost" data-wref="${c.id}" title="참고 영상·자료 링크를 붙입니다">🔗 링크 연결</button>`}
          <button class="btn sm" data-wup="${c.id}">생산으로</button> <button class="btn sm ghost" data-wdrop="${c.id}">드랍</button>${isAdmin() ? ` <button class="btn sm ghost" data-wdel="${c.id}" title="카드를 완전히 지웁니다(되돌릴 수 없음)" style="color:#c92a2a">삭제</button>` : ''}</td></tr>`).join('')}</table>`
      : '<div class="empty">아이디어가 비어 있습니다.</div>'}</div>`;
    line.querySelectorAll('[data-wopen]').forEach(el => el.onclick = () => openCard(cards.find(c => c.id === el.dataset.wopen)));
    const order = rows.map(r => r.id);
    if (rows.length > wLim && !line.querySelector('[data-wmore]')) { const tb2 = line.querySelector('table'); if (tb2) { const d = document.createElement('div'); d.style.cssText = 'text-align:center;margin:10px 0'; d.innerHTML = `<button class="btn sm ghost" data-wmore>더 보기 (${rows.length - wLim}개 남음)</button>`; tb2.after(d); d.querySelector('button').onclick = () => { wLim += 80; renderWait(); }; } }
    line.querySelectorAll('[data-wsel]').forEach(cb => cb.onclick = e => { const id = cb.dataset.wsel;
      if (e.shiftKey && wLast && order.includes(wLast)) { const a = order.indexOf(wLast), b = order.indexOf(id); order.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => cb.checked ? wsel.add(x) : wsel.delete(x)); }
      else { cb.checked ? wsel.add(id) : wsel.delete(id); }
      wLast = id; renderWait(); });
    const all = line.querySelector('[data-wall]'); if (all) all.onclick = () => { if (all.checked) order.forEach(x => wsel.add(x)); else wsel.clear(); renderWait(); };
    line.querySelectorAll('[data-wb]').forEach(b => b.onclick = () => { const op = b.dataset.wb; if (op === 'none') { wsel.clear(); return renderWait(); } bulk(op); });
    line.querySelectorAll('[data-wup]').forEach(b => b.onclick = () => hold(b.dataset.wup, false));
    line.querySelectorAll('[data-wdrop]').forEach(b => b.onclick = () => dropNow(b.dataset.wdrop));
    // 12-14 대표: 대기 목록에서 바로 레퍼런스 링크 연결·삭제
    line.querySelectorAll('[data-wref]').forEach(b => b.onclick = async () => {
      const x = cards.find(k => k.id === b.dataset.wref); if (!x) return;
      const hint = x.reference_url || (((x.next_action || '') + ' ' + (x.memo || '')).match(/https?:\/\/\S+/) || [''])[0];
      const u = await uiPrompt('레퍼런스 링크 (릴스·유튜브·틱톡·자료 주소). 비우면 연결을 뺍니다.', hint);
      if (u == null) return;
      const v = u.trim();
      if (v && !/^https?:\/\//i.test(v)) return uiAlert('http:// 또는 https:// 로 시작하는 주소를 넣어 주세요.');
      const prev = x.reference_url || null;
      const { error } = await sb.from('contents').update({ reference_url: v || null }).eq('id', x.id);
      if (error) return uiAlert(cleanErr(error.message));
      await refresh();
      uiToast(v ? '레퍼런스를 연결했습니다.' : '레퍼런스 연결을 뺐습니다.', { action: { label: '되돌리기', run: async () => {
        const { error: e2 } = await sb.from('contents').update({ reference_url: prev }).eq('id', x.id);
        if (e2) return uiAlert(cleanErr(e2.message)); await refresh(); } } });
    });
    line.querySelectorAll('[data-wdel]').forEach(b => b.onclick = async () => {
      const x = cards.find(k => k.id === b.dataset.wdel); if (!x) return;
      if (!await uiConfirm(`"${x.title}" 카드를 완전히 삭제합니다. 되돌릴 수 없습니다.\n보관만 원하시면 '드랍'을 쓰세요.`, { ok: '완전히 삭제', danger: true })) return;
      const { error } = await sb.from('contents').delete().eq('id', x.id);
      if (error) return uiAlert(cleanErr(error.message));
      await refresh(); poToast('삭제했습니다.', 2500);
    });
  }

  const _rb = renderBoard;
  renderBoard = function () {
    hidePartners();
    const v = document.getElementById('view-board'); if (!v || v.classList.contains('hide')) return;
    _rb(); chips();
    if (pool === 'wait') return renderWait();
    const first = document.querySelector('#line > .col[data-stages="아이디어|자료조사"]');
    if (first) { first.remove(); try { kbAutoCols(); } catch (e) {} }
    const cv = document.querySelector('#col-vis [data-cv="아이디어·자료조사"]'); if (cv) cv.remove();
    document.querySelectorAll('#line .card .cardmv').forEach(m => {
      if (m.querySelector('[data-hold]')) return;
      const id = m.closest('.card').dataset.id;
      const b = document.createElement('button');
      b.className = 'mvtoggle'; b.dataset.hold = id; b.textContent = '💡 아이디어로'; b.style.marginLeft = '6px';
      b.title = '생산 라인에서 내려 아이디어에 둡니다(단계는 그대로 기억)';
      b.onclick = e => { e.stopPropagation(); hold(id, true); };
      m.appendChild(b);
    });
  };
})();
