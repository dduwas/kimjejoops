'use strict';
/* 12-17 대본 검토함 (대표: "검수자가 들어가서 봐야만 아는 문제 개선 → 검토함을 게시판 메뉴로 따로")
   · 상단 메뉴 「📝 대본 검토함」 + 대기 건수 배지(바깥 솔루션즈 웍스 메뉴에도 같은 숫자)
   · 탭: 검수 대기 / 수정요청 / 승인 완료 — 요청자·요청 시각·기다린 시간·담당·코멘트 수
   · 검수자(김주성·채진병, DB review_cfg)는 목록에서 바로 ✅ 승인(→촬영) / ↩ 수정요청(사유가 코멘트로 남음)
   · 검수 요청·승인·수정요청 순간 DB 트리거(kj_review_after)가 웍스 앱 알림을 보낸다. 알림을 누르면 ?rv=<카드 id> 로 이 메뉴의 그 대본이 열린다.
   DB: contents.review_state('요청'|'다시'|'통과')·review_by·reviewer_id·review_at, review_log, review_cfg, card_notes */
(function () {
  if (window.__kjScripts) return; window.__kjScripts = 1;
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nm = id => { try { const t = (team || []).find(x => x.id === id); return t ? (t.name || t.email) : ''; } catch (_) { return ''; } };
  const when = s => { if (!s) return ''; const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const ago = s => { if (!s) return ''; const m = Math.max(0, (Date.now() - new Date(s)) / 60000); return m < 60 ? Math.round(m) + '분' : m < 1440 ? Math.round(m / 60) + '시간' : Math.round(m / 1440) + '일'; };
  const toast = m => { try { uiAlert(m); } catch (_) {} };
  const live = c => c && c.stage !== '드랍' && !c.dropped_at;
  let tab = 'wait', reviewers = [], notes = {}, lastBy = {}, pendRv = null;
  try { tab = localStorage.getItem('kj_sctab') || 'wait'; } catch (_) {}
  const amReviewer = () => !!(me && reviewers.indexOf(me.id) >= 0);
  const list = t => (cards || []).filter(c => live(c) && (t === 'wait' ? c.review_state === '요청' : t === 'back' ? c.review_state === '다시' : c.review_state === '통과'))
    .sort((a, b) => t === 'wait' ? String(a.review_at || '').localeCompare(String(b.review_at || '')) : String(b.review_at || '').localeCompare(String(a.review_at || '')));

  /* ---------- 메뉴·화면 붙이기 ---------- */
  function mountShell() {
    const nav = document.querySelector('header nav'); const ref = document.getElementById('view-review');
    if (!nav || !ref) return false;
    if (!nav.querySelector('[data-view="scripts"]')) {
      const b = document.createElement('button'); b.dataset.view = 'scripts';
      b.innerHTML = '📝 대본 검토함<span class="nbadge hide" id="sr-badge"></span>';
      const at = nav.querySelector('[data-view="review"]'); nav.insertBefore(b, at || null);
      b.addEventListener('click', go);
    }
    if (!document.getElementById('view-scripts')) {
      const s = document.createElement('section'); s.id = 'view-scripts'; s.className = 'hide wrap';
      s.innerHTML = `<h3>📝 대본 검토함</h3>
        <p class="lede">대본 카드에서 <b>🔎 검수 요청</b>을 누르면 여기로 모이고, 검수자(<span id="sr-who">김주성·채진병</span>)에게 웍스 앱 알림이 바로 갑니다.
          한 사람이 승인하거나 수정요청하면 끝 — 결과는 요청한 사람과 카드 담당자에게 다시 알림이 갑니다.</p>
        <div class="toolbar" style="padding:0 0 10px">
          <button class="chip sr-t" data-t="wait">검수 대기 <b class="sr-n" data-n="wait"></b></button>
          <button class="chip sr-t" data-t="back">수정요청 <b class="sr-n" data-n="back"></b></button>
          <button class="chip sr-t" data-t="ok">승인 완료 <b class="sr-n" data-n="ok"></b></button>
        </div>
        <div id="sr-list"></div>`;
      ref.parentNode.insertBefore(s, ref);
      s.querySelectorAll('.sr-t').forEach(b => b.onclick = () => { tab = b.dataset.t; try { localStorage.setItem('kj_sctab', tab); } catch (_) {} paint(); });
    }
    return true;
  }
  // 다른 메뉴를 누르면 이 화면을 숨긴다(앱 메뉴 목록에 'scripts' 가 없을 때를 대비)
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('header nav button[data-view]'); if (!b || b.dataset.view === 'scripts') return;
    const s = document.getElementById('view-scripts'); if (s) s.classList.add('hide');
  }, true);
  async function go() {
    if (window.__drawerGuard) { await window.__drawerGuard(); if (document.getElementById('drawer-root').innerHTML) return; }
    document.querySelectorAll('header nav button').forEach(x => x.classList.toggle('on', x.dataset.view === 'scripts'));
    document.querySelectorAll('main > section, body > div > section, section[id^="view-"]').forEach(x => { if (x.id && x.id.indexOf('view-') === 0) x.classList.toggle('hide', x.id !== 'view-scripts'); });
    try { localStorage.setItem('kj_lastview', 'scripts'); } catch (_) {}
    await loadAux(); paint();
  }

  /* ---------- 데이터: 검수자 목록·코멘트 수·마지막 처리자 ---------- */
  async function loadAux() {
    try {
      const [cf, cn, lg] = await Promise.all([
        sb.from('review_cfg').select('reviewers').eq('id', 1).maybeSingle(),
        sb.from('card_notes').select('content_id').eq('resolved', false).is('parent_id', null),
        sb.from('review_log').select('content_id,state,actor,at').order('at', { ascending: false }).limit(400)]);
      if (cf && cf.data && cf.data.reviewers) reviewers = cf.data.reviewers;
      notes = {}; ((cn && cn.data) || []).forEach(x => { notes[x.content_id] = (notes[x.content_id] || 0) + 1; });
      lastBy = {}; ((lg && lg.data) || []).forEach(x => { if (!lastBy[x.content_id]) lastBy[x.content_id] = x; });
    } catch (_) {}
  }

  /* ---------- 그리기 ---------- */
  function badge() {
    const n = list('wait').length, b = document.getElementById('sr-badge');
    if (b) { b.textContent = n; b.classList.toggle('hide', !n); }
  }
  function paint() {
    badge();
    const v = document.getElementById('view-scripts'); if (!v || v.classList.contains('hide')) return;
    const w = document.getElementById('sr-who'); if (w && reviewers.length) w.textContent = reviewers.map(nm).filter(Boolean).join('·');
    v.querySelectorAll('.sr-t').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    v.querySelectorAll('.sr-n').forEach(b => { const n = list(b.dataset.n).length; b.textContent = n || ''; });
    const rows = list(tab), can = amReviewer();
    const head = tab === 'wait' ? '요청' : tab === 'back' ? '수정요청' : '승인';
    document.getElementById('sr-list').innerHTML = rows.length ? `<table class="sr-tb"><thead><tr><th>번호</th><th>제목</th><th>담당</th><th>요청자</th><th>${head}</th>${tab === 'wait' ? '<th>기다림</th>' : '<th>처리</th>'}<th>💬</th><th></th></tr></thead><tbody>${rows.map(c => {
      const lb = lastBy[c.id]; const by = tab === 'wait' ? '' : nm((lb && lb.state === c.review_state && lb.actor) || c.reviewer_id);
      const late = tab === 'wait' && c.review_at && Date.now() - new Date(c.review_at) > 864e5;
      return `<tr data-id="${c.id}">
        <td><span class="kjr-tag code">${e(c.code || '')}</span></td>
        <td class="sr-ti"><span class="sr-link" role="button" tabindex="0" data-o="${c.id}">${e(c.title || '(제목 없음)')}</span></td>
        <td>${e((c.owner_ids || []).map(nm).filter(Boolean).join(', '))}</td>
        <td>${e(nm(c.review_by) || '')}</td>
        <td>${when(c.review_at)}</td>
        <td>${tab === 'wait' ? `<span class="${late ? 'sr-late' : ''}">${ago(c.review_at)}</span>` : e(by)}</td>
        <td>${notes[c.id] ? `<span class="kjr-tag nt">${notes[c.id]}</span>` : ''}</td>
        <td class="sr-act">${tab === 'wait' && can ? `<button class="btn sm" data-ok="${c.id}" style="background:#1d8f5a;border-color:#1d8f5a">✅ 승인</button><button class="btn sm ghost" data-bk="${c.id}">↩ 수정요청</button>`
          : `<button class="btn sm ghost" data-o="${c.id}">대본 열기</button>`}</td></tr>`; }).join('')}</tbody></table>`
      : `<div class="u-muted" style="padding:24px 4px">${tab === 'wait' ? '검수를 기다리는 대본이 없습니다.' : tab === 'back' ? '수정요청된 대본이 없습니다.' : '승인된 대본이 없습니다.'}</div>`;
    const L = document.getElementById('sr-list');
    // 12-17 <a href> 는 app-card.js 가 새 탭(김제조 주소)으로 열어 버려서 쓰지 않는다. 줄 어디를 눌러도 그 대본이 열림
    L.querySelectorAll('[data-o]').forEach(a => a.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); open(a.dataset.o); });
    L.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('button,[data-o]')) return; open(tr.dataset.id); });
    L.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => decide(b.dataset.ok, true));
    L.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => decide(b.dataset.bk, false));
  }
  function open(id) { const c = (cards || []).find(x => x.id === id); if (c) { try { openCard(c); } catch (err) { toast('대본을 열지 못했습니다: ' + err.message); } } else toast('그 대본을 찾지 못했습니다(드랍·삭제됐을 수 있음).'); }
  async function decide(id, ok) {
    const c = (cards || []).find(x => x.id === id); if (!c) return;
    let why = null;
    if (!ok) { why = await uiPrompt(`「${c.title}」 수정요청 — 무엇을 고치면 될까요? (작성자에게 코멘트로 남습니다)`, '', { ok: '수정요청 보내기', placeholder: '예: 2문단 효능 표현을 일반 기능성 문구로' }); if (why == null) return; }
    if (why && why.trim()) { const r = await sb.from('card_notes').insert({ content_id: id, body: '↩ 수정요청: ' + why.trim() }); if (r.error) return toast('코멘트를 남기지 못했습니다: ' + r.error.message); }
    const patch = ok ? { review_state: '통과', stage: '촬영' } : { review_state: '다시' };
    Object.assign(patch, { reviewer_id: me.id, review_at: new Date().toISOString() });
    const { error } = await sb.from('contents').update(patch).eq('id', id);
    if (error) return toast('저장하지 못했습니다: ' + error.message);
    Object.assign(c, patch); lastBy[id] = { state: patch.review_state, actor: me.id };
    toast(ok ? '승인 — 촬영 단계로 옮겼습니다. 작성자에게 알림이 갑니다.' : '수정요청을 보냈습니다. 작성자에게 알림이 갑니다.');
    paint(); try { refresh(); } catch (_) {}
  }

  /* ---------- 앱이 다시 그릴 때 같이 ---------- */
  const hook = () => {
    if (typeof window.render !== 'function' || window.render.__sr) return typeof window.render === 'function';
    const o = window.render; window.render = function () { const r = o.apply(this, arguments); try { mountShell(); paint(); if (pendRv) jump(); } catch (_) {} return r; }; window.render.__sr = 1; return true;
  };
  /* ---------- 알림 링크: ?rv=<id> 또는 바깥 웍스가 보낸 {kjnb:'rv'} ---------- */
  try { const p = new URLSearchParams(location.search); pendRv = p.get('rv') || new URLSearchParams(location.hash.slice(1)).get('rv'); } catch (_) {}
  addEventListener('message', ev => {
    if (ev.origin !== 'https://works.npksol.space' || !ev.data || ev.data.kjnb !== 'rv') return;
    pendRv = String(ev.data.id || ''); jump();
  });
  function jump() {
    if (!pendRv || !(cards || []).length) return;
    const id = pendRv; pendRv = null;
    go().then(() => { const c = cards.find(x => x.id === id); if (c) { tab = c.review_state === '다시' ? 'back' : c.review_state === '통과' ? 'ok' : 'wait'; paint(); open(id); } });
  }
  let tries = 0;
  const boot = () => {
    if (!mountShell() || !hook()) { if (++tries < 100) setTimeout(boot, 200); return; }
    loadAux().then(() => { paint(); try { if (localStorage.getItem('kj_lastview') === 'scripts' && !pendRv) go(); } catch (_) {} });
    const iv = setInterval(() => { if ((cards || []).length) { clearInterval(iv); jump(); badge(); } }, 300); setTimeout(() => clearInterval(iv), 30000);
    setInterval(() => { loadAux().then(paint); }, 90000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  const css = document.createElement('style');
  css.textContent = `
  .sr-tb{width:100%;border-collapse:collapse;font-size:13px;background:#fff}
  .sr-tb th{text-align:left;font-weight:600;color:#6b7a90;font-size:12px;padding:6px 8px;border-bottom:1px solid #e3e7ee;white-space:nowrap}
  .sr-tb td{padding:8px;border-bottom:1px solid #f0f2f6;vertical-align:middle}
  .sr-tb tr:hover td{background:#fafbfd}
  .sr-tb tbody tr{cursor:pointer}.sr-link{font-weight:600;cursor:pointer}.sr-link:hover{text-decoration:underline}
  .sr-act{white-space:nowrap;text-align:right}.sr-act .btn{margin-left:4px}
  .sr-late{color:#c0392b;font-weight:700}
  .sr-n{margin-left:3px;color:#e8590c}
  @media (max-width:720px){.sr-tb th:nth-child(3),.sr-tb td:nth-child(3),.sr-tb th:nth-child(4),.sr-tb td:nth-child(4){display:none}}`;
  document.head.appendChild(css);
})();
