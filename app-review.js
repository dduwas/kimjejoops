'use strict';
/* 12-15 대본 피드백·검수 (대표: "대본을 수정하거나 코멘트 다는 게 자유로워야")
   · 카드 편집창 대본 칸 아래: 코멘트(고른 부분 인용·답글·해결), 고친 기록(판별 빨강/초록 비교·되돌리기), 검수 요청 → 통과하면 촬영 단계
   · 카드에 번호(KR-0512)·안 읽은 코멘트 수 표시, 상단 「🔎 검수함」
   · 「카드 골라 Word로」는 고른 순서대로 묶는다
   DB: card_notes, script_revs(대본 저장 때 자동 판), contents.review_state/reviewer_id/review_at */
(function () {
  if (window.__kjReview) return; window.__kjReview = 1;
  const DEF_REVIEWER = 'ca399f3f-0a01-4b50-85ef-169a5387f104';   // 채진병 약사(기본 검수자, 카드마다 바꿀 수 있음)
  const RS = { '요청': '검수 요청됨', '다시': '고쳐서 다시', '통과': '검수 통과' };   // 없음(null) = 검토 중
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const who = id => { try { const t = (team || []).find(x => x.id === id); return t ? (t.name || t.email) : (id ? '알 수 없음' : 'AI'); } catch (_) { return id ? '' : 'AI'; } };
  const when = s => { if (!s) return ''; const d = new Date(s); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const toast = (m, t) => { try { poToast(m, t || 2500); } catch (_) {} };
  const alertx = m => { try { return uiAlert(m); } catch (_) { alert(m); } };
  let cur = null, noteCnt = {};

  /* ---------- 카드 열기 가로채기: 지금 열린 카드 기억 ---------- */
  const wrapOpen = () => {
    if (typeof window.openCard !== 'function' || window.openCard.__kjr) return false;
    const orig = window.openCard;
    window.openCard = function (c) { cur = c ? (cards.find(x => x.id === c.id) || c) : null; const r = orig.apply(this, arguments); setTimeout(mount, 0); return r; };
    window.openCard.__kjr = 1; return true;
  };
  if (!wrapOpen()) { const iv = setInterval(() => { if (wrapOpen()) clearInterval(iv); }, 300); setTimeout(() => clearInterval(iv), 20000); }

  /* ---------- 편집창 패널 ---------- */
  function mount() {
    const ta = document.getElementById('f-script');
    if (!ta || !cur || !cur.id || document.getElementById('kjr-box')) return;
    const h2 = document.querySelector('#drawer-root .drawer h2');
    if (h2 && cur.code && !h2.querySelector('.kjr-code')) h2.insertAdjacentHTML('afterbegin', `<span class="kjr-code">${e(cur.code)}</span> `);
    const box = document.createElement('div'); box.id = 'kjr-box'; box.className = 'kjr-box';
    ta.closest('.field').after(box);
    ta.style.minHeight = '260px';
    // 12-15 대표: 게시 링크·조회·좋아요·댓글·저장·공유는 AI가 하루 3번(06·14·21시) 자동으로 찾아 채운다
    ['f-s', 'f-sh', 'f-v', 'f-lk', 'f-cm'].forEach(id => { const l = document.getElementById(id) && document.getElementById(id).closest('.field').querySelector('label'); if (l) l.innerHTML = l.innerHTML.replace(/<span[^>]*>.*<\/span>/, '') + ' <span style="color:var(--blue)">· AI 자동</span>'; });
    const ul = document.getElementById('f-url'); if (ul) { const l = ul.closest('.field').querySelector('label'); if (l && !/AI/.test(l.textContent)) l.insertAdjacentHTML('beforeend', ' <span style="color:var(--blue)">· 비어 있으면 AI가 올라간 게시물을 찾아 채움</span>'); }
    document.querySelectorAll('#drawer-root p.note').forEach(n => { if (/계정 소유자만 볼 수 있는 값/.test(n.textContent)) n.textContent = '조회·좋아요·댓글·저장·공유는 AI가 인스타(공식 연결)·유튜브에서 하루 3번 자동으로 채웁니다. 링크 클릭만 직접 입력.'; });
    // 12-15 대표: 레퍼런스 링크를 대본 위로
    const rf = document.getElementById('f-ref'); const rff = rf && rf.closest('.field'); const sf = ta.closest('.field');
    if (rff && sf && sf.parentNode) { sf.parentNode.insertBefore(rff, sf); const pv = rff.nextElementSibling; if (pv && pv.querySelector && pv.querySelector('label') && /미리보기/.test(pv.querySelector('label').textContent)) sf.parentNode.insertBefore(pv, sf); }
    paint(box, ta);
  }

  async function paint(box, ta) {
    const id = cur.id;
    const [n, r, fl] = await Promise.all([
      sb.from('card_notes').select('*').eq('content_id', id).order('created_at', { ascending: true }),
      sb.from('script_revs').select('id,author,at').eq('content_id', id).order('at', { ascending: false }).limit(50),
      sb.from('kj_files').select('path,kind,mb').eq('content_id', id).order('path')]);
    if (!cur || cur.id !== id) return;
    const notes = n.data || [], revs = r.data || [];
    const files = (fl && fl.data) || [];
    const KK = { '마스터': '완성본', '클린': '클린본(자막 없음)', 'CN': '중국어', 'EN': '영어' };
    const c = cards.find(x => x.id === id) || cur;
    const st = c.review_state, rv = c.reviewer_id || DEF_REVIEWER;
    const open = notes.filter(x => !x.resolved && !x.parent_id), done = notes.filter(x => x.resolved && !x.parent_id);
    const kids = p => notes.filter(x => x.parent_id === p.id);
    const one = x => `<div class="kjr-n ${x.resolved ? 'ok' : ''}" data-nid="${x.id}">
        ${x.quote ? `<div class="kjr-q" data-q="${e(x.quote)}" title="눌러서 대본에서 찾기">“${e(x.quote.length > 120 ? x.quote.slice(0, 120) + '…' : x.quote)}”</div>` : ''}
        <div class="kjr-b">${e(x.body).replace(/\n/g, '<br>')}</div>
        <div class="kjr-m"><b>${e(who(x.author))}</b> ${when(x.created_at)}
          <button class="kjr-l" data-rep="${x.id}">답글</button>
          <button class="kjr-l" data-res="${x.id}">${x.resolved ? '다시 열기' : '✔ 해결'}</button>
          ${(x.author === (me && me.id)) ? `<button class="kjr-l" data-del="${x.id}">지우기</button>` : ''}</div>
        ${kids(x).map(k => `<div class="kjr-r"><b>${e(who(k.author))}</b> ${when(k.created_at)}<div>${e(k.body).replace(/\n/g, '<br>')}</div></div>`).join('')}
      </div>`;
    box.innerHTML = `
      <div class="kjr-bar">
        <button type="button" class="btn sm" id="kjr-ai" style="background:#6B3FA0;border-color:#6B3FA0">🤖 AI 대본 쓰기</button>
        <button type="button" class="chip" id="kjr-hist">🕘 고친 기록 ${revs.length ? revs.length + '판' : ''}</button>
        <button type="button" class="chip" id="kjr-word">📄 Word로</button>
        <span class="kjr-st ${st ? 'st-' + st : ''}">${st ? `${RS[st]} · ${e(who(rv))} ${when(c.review_at)}` : '검토 중'}</span>
      </div>
      ${files.length ? `<details class="kjr-files" open><summary>🎬 NAS 완성 영상 ${files.length}개</summary>${files.map(f => `<div class="kjr-f"><span class="kjr-tag code">${e(KK[f.kind] || f.kind || '')}</span> <span class="kjr-fp" title="${e(f.path)}">${e(f.path.split('\\').pop())}</span> <span class="u-muted">${f.mb ? Math.round(f.mb) + 'MB' : ''}</span> <button type="button" class="kjr-l" data-cp="${e(f.path)}">경로 복사</button></div>`).join('')}<div class="u-muted" style="font-size:11.5px">경로를 복사해 탐색기 주소창에 붙이면 바로 열립니다.</div></details>` : ''}
      <div class="kjr-rev">
        <label>검수자 <select id="kjr-rv">${(team || []).filter(t => t.status === 'approved').map(t => `<option value="${t.id}" ${t.id === rv ? 'selected' : ''}>${e(t.name || t.email)}</option>`).join('')}</select></label>
        ${st !== '요청' ? '<button type="button" class="btn sm" id="kjr-ask">🔎 검수 요청</button>' : ''}
        ${st ? '<button type="button" class="btn sm ghost" id="kjr-undo" title="검수 요청·통과·반려를 취소하고 다시 검토 중으로">↩ 검토로 되돌리기</button>' : ''}
        ${st === '요청' ? '<button type="button" class="btn sm" id="kjr-pass" style="background:#1d8f5a;border-color:#1d8f5a">✅ 통과 → 촬영</button><button type="button" class="btn sm ghost" id="kjr-back">↩ 고쳐서 다시</button>' : ''}
      </div>
      <div class="kjr-h">💬 코멘트 ${open.length ? `<span class="kjr-cnt">${open.length}</span>` : ''} <span class="u-muted" style="font-weight:400">— 대본에서 글자를 드래그한 뒤 쓰면 그 부분에 달립니다. 대본은 누구나 바로 고쳐도 됩니다(판이 자동 저장).</span></div>
      <div id="kjr-list">${open.map(one).join('') || '<div class="u-muted" style="padding:6px 0">아직 코멘트가 없습니다.</div>'}</div>
      ${done.length ? `<details class="kjr-done"><summary>해결된 코멘트 ${done.length}</summary>${done.map(one).join('')}</details>` : ''}
      <div class="kjr-in"><div id="kjr-quote" class="kjr-q hide"></div>
        <textarea id="kjr-txt" rows="2" placeholder="코멘트 쓰기 (Ctrl+Enter로 남기기)"></textarea>
        <button type="button" class="btn sm" id="kjr-send">남기기</button></div>`;

    let quote = '', parent = null;
    const qbox = box.querySelector('#kjr-quote');
    const grab = () => { const s = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim(); if (s) { quote = s; parent = null; qbox.textContent = '“' + (s.length > 120 ? s.slice(0, 120) + '…' : s) + '” 에 코멘트'; qbox.classList.remove('hide'); } };
    ta.onmouseup = grab; ta.onkeyup = ev => { if (ev.shiftKey) grab(); };
    const send = async () => {
      const t = box.querySelector('#kjr-txt').value.trim(); if (!t) return;
      const { error } = await sb.from('card_notes').insert({ content_id: id, body: t, quote: parent ? null : (quote || null), parent_id: parent });
      if (error) return alertx('코멘트를 남기지 못했습니다: ' + error.message);
      quote = ''; parent = null; noteCnt[id] = (noteCnt[id] || 0) + 1; paint(box, ta);
    };
    box.querySelector('#kjr-send').onclick = send;
    box.querySelector('#kjr-txt').onkeydown = ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); send(); } };
    box.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => { parent = b.dataset.rep; quote = ''; qbox.textContent = '답글 쓰는 중'; qbox.classList.remove('hide'); box.querySelector('#kjr-txt').focus(); });
    box.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => {
      const x = notes.find(y => y.id === b.dataset.res);
      await sb.from('card_notes').update({ resolved: !x.resolved, resolved_by: x.resolved ? null : me.id }).eq('id', x.id); paint(box, ta);
    });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await sb.from('card_notes').delete().eq('id', b.dataset.del); paint(box, ta); });
    box.querySelectorAll('.kjr-q[data-q]').forEach(q => q.onclick = () => {
      const i = ta.value.indexOf(q.dataset.q); if (i < 0) return toast('대본에서 그 글을 찾지 못했습니다(이미 고쳐졌을 수 있음).');
      ta.focus(); ta.setSelectionRange(i, i + q.dataset.q.length);
    });
    box.querySelectorAll('[data-cp]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.cp); b.textContent = '복사함 ✓'; } catch (_) { prompt('복사하세요', b.dataset.cp); } });
    box.querySelector('#kjr-ai').onclick = () => { try { aiScript(cards.find(x => x.id === id) || c); } catch (err) { alertx('AI 대본 창을 열지 못했습니다: ' + err.message); } };
    box.querySelector('#kjr-hist').onclick = () => showHistory(id, ta);
    box.querySelector('#kjr-word').onclick = () => { const cc = Object.assign({}, c, { script: ta.value }); try { scriptDownload([cc]); } catch (err) { alertx('Word를 만들지 못했습니다: ' + err.message); } };
    const saveScript = async () => {   // 편집창의 고친 대본을 먼저 저장(검수자가 최신 판을 보게)
      if ((ta.value || '') === (c.script || '')) return true;
      const { error } = await sb.from('contents').update({ script: ta.value || null }).eq('id', id);
      if (error) { alertx('대본 저장 실패: ' + error.message); return false; }
      c.script = ta.value; return true;
    };
    const setRv = async (patch, msg) => {
      if (!await saveScript()) return;
      const { error } = await sb.from('contents').update(Object.assign({ reviewer_id: box.querySelector('#kjr-rv').value, review_at: new Date().toISOString() }, patch)).eq('id', id);
      if (error) return alertx(error.message);
      Object.assign(c, patch, { reviewer_id: box.querySelector('#kjr-rv').value, review_at: new Date().toISOString() });
      // 12-18: 단계가 바뀌면 열려 있는 편집창의 단계 칸도 같이 바꾼다(안 바꾸면 편집창 저장 때 옛 단계로 되돌아감 — KR-0440 사고)
      if (patch.stage) { const fs = document.getElementById('f-stage'); if (fs) { fs.value = patch.stage; document.querySelectorAll('#f-stage-g button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === patch.stage)); } }
      toast(msg); paint(box, ta); try { refresh(); } catch (_) {}
    };
    const isMasterNow = () => { try { return typeof profile !== 'undefined' && profile && profile.role === 'master'; } catch (_) { return false; } };
    const ask = box.querySelector('#kjr-ask'); if (ask) ask.onclick = () => setRv({ review_state: '요청' }, `대본 검토함에 넣고 검수자에게 앱 알림을 보냈습니다.`);
    const ps = box.querySelector('#kjr-pass'); if (ps) ps.onclick = () => {
      const pre = ['아이디어', '자료조사', '대본'].includes(c.stage || '대본');
      if (!pre) return setRv({ review_state: '통과' }, '검수 통과로 표시했습니다.');
      if (isMasterNow()) return setRv({ review_state: '통과', stage: '촬영', shoot_ok_at: new Date().toISOString(), shoot_ok_by: (typeof me !== 'undefined' && me && me.id) || null }, '검수 통과 · 촬영 승인 — 촬영 단계로 옮겼습니다.');
      return setRv({ review_state: '통과' }, '검수 통과로 표시했습니다. 촬영으로 넘기는 것은 김주성 대표 승인이 필요합니다 — 오른쪽 대화창에서 「촬영 승인 요청」을 눌러 주세요.');
    };
    const ud = box.querySelector('#kjr-undo'); if (ud) ud.onclick = () => setRv(Object.assign({ review_state: null }, (st === '통과' && c.stage === '촬영') ? { stage: '대본' } : {}), st === '통과' && c.stage === '촬영' ? '검토 중으로 되돌렸습니다 — 카드도 대본 단계로 돌아갔습니다.' : '검토 중으로 되돌렸습니다.');
    const bk = box.querySelector('#kjr-back'); if (bk) bk.onclick = () => setRv({ review_state: '다시' }, '고쳐서 다시 — 작성자에게 돌려보냈습니다. 코멘트로 이유를 남겨 주세요.');
    box.querySelector('#kjr-rv').onchange = async ev => { await sb.from('contents').update({ reviewer_id: ev.target.value }).eq('id', id); c.reviewer_id = ev.target.value; };
  }

  /* ---------- 고친 기록: 판별 비교 ---------- */
  function diff(a, b) {   // 낱말 단위 LCS
    const A = (a || '').split(/(\s+)/), B = (b || '').split(/(\s+)/);
    if (A.length * B.length > 4e6) return '<i>대본이 너무 길어 비교 대신 새 판만 보여 줍니다.</i><br>' + e(b).replace(/\n/g, '<br>');
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, o = '';
    while (i < n && j < m) {
      if (A[i] === B[j]) { o += e(A[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) { o += `<del>${e(A[i])}</del>`; i++; }
      else { o += `<ins>${e(B[j])}</ins>`; j++; }
    }
    while (i < n) o += `<del>${e(A[i++])}</del>`; while (j < m) o += `<ins>${e(B[j++])}</ins>`;
    return o.replace(/\n/g, '<br>');
  }
  async function showHistory(id, ta) {
    const { data, error } = await sb.from('script_revs').select('*').eq('content_id', id).order('at', { ascending: false }).limit(50);
    if (error) return alertx(error.message);
    const revs = data || [];
    const dlg = document.createElement('dialog'); dlg.className = 'kjr-dlg';
    dlg.innerHTML = `<div class="kjr-dh"><b>🕘 고친 기록 — ${e((cur && cur.title) || '')}</b><button class="chip sm" data-x>닫기 ✕</button></div>
      <div class="kjr-dw"><div class="kjr-vl">${revs.map((r, k) => `<button class="kjr-v ${k ? '' : 'on'}" data-k="${k}">${revs.length - k}판 · ${e(who(r.author))}<br><span>${when(r.at)}</span></button>`).join('') || '<p>아직 기록이 없습니다. 대본을 저장하면 판이 쌓입니다.</p>'}</div>
      <div class="kjr-vb"><div class="kjr-legend"><del>지운 글</del> <ins>넣은 글</ins> — 바로 앞 판과 비교</div><div id="kjr-diff"></div>
      <button class="btn sm ghost" id="kjr-restore">이 판으로 되돌리기(편집창에 넣기, 저장은 직접)</button></div></div>`;
    document.body.appendChild(dlg); dlg.showModal();
    let sel = 0;
    const show = k => { sel = k; dlg.querySelectorAll('.kjr-v').forEach(b => b.classList.toggle('on', +b.dataset.k === k)); const r = revs[k], p = revs[k + 1]; dlg.querySelector('#kjr-diff').innerHTML = r ? diff(p ? p.script : '', r.script) : ''; };
    dlg.querySelectorAll('.kjr-v').forEach(b => b.onclick = () => show(+b.dataset.k)); if (revs.length) show(0);
    dlg.querySelector('#kjr-restore').onclick = () => { if (!revs[sel]) return; ta.value = revs[sel].script || ''; ta.dispatchEvent(new Event('input', { bubbles: true })); dlg.close(); toast('편집창에 넣었습니다. 저장을 눌러야 반영됩니다.', 3500); };
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.addEventListener('close', () => dlg.remove());
  }

  /* ---------- 카드 위 번호·코멘트 수·검수 표시 ---------- */
  async function loadCounts() {
    const { data } = await sb.from('card_notes').select('content_id').eq('resolved', false).is('parent_id', null);
    noteCnt = {}; (data || []).forEach(x => { noteCnt[x.content_id] = (noteCnt[x.content_id] || 0) + 1; }); decorate();
  }
  function decorate() {
    document.querySelectorAll('.card[data-id]').forEach(el => {
      const c = cards.find(x => x.id === el.dataset.id); if (!c) return;
      const sig = [c.code, noteCnt[c.id] || 0, c.review_state || ''].join('|');
      if (el.dataset.kjr === sig) return; el.dataset.kjr = sig;
      el.querySelectorAll('.kjr-tag').forEach(x => x.remove());
      const tags = (c.code ? `<span class="kjr-tag code">${e(c.code)}</span>` : '')
        + (noteCnt[c.id] ? `<span class="kjr-tag nt">💬${noteCnt[c.id]}</span>` : '')
        + (c.review_state ? `<span class="kjr-tag st-${c.review_state}">${e(RS[c.review_state])}</span>` : '');
      if (tags) el.insertAdjacentHTML('afterbegin', `<div class="kjr-tag" style="all:unset;display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px">${tags}</div>`);
    });
    const n = cards.filter(c => c.review_state === '요청' && (c.reviewer_id || DEF_REVIEWER) === (me && me.id)).length;
    const btn = document.getElementById('kjr-inbox'); if (btn) btn.innerHTML = `🔎 검수함${n ? ` <b>${n}</b>` : ''}`;
  }
  new MutationObserver(() => { clearTimeout(decorate._t); decorate._t = setTimeout(decorate, 120); }).observe(document.body, { childList: true, subtree: true });
  setTimeout(loadCounts, 1500); setInterval(loadCounts, 90000);

  /* ---------- 검수함 ---------- */
  function inbox() {
    const mine = cards.filter(c => c.review_state === '요청').sort((a, b) => ((b.reviewer_id || DEF_REVIEWER) === me.id) - ((a.reviewer_id || DEF_REVIEWER) === me.id));
    const dlg = document.createElement('dialog'); dlg.className = 'kjr-dlg';
    dlg.innerHTML = `<div class="kjr-dh"><b>🔎 검수 요청된 대본 ${mine.length}</b><button class="chip sm" data-x>닫기 ✕</button></div>
      <div style="padding:10px 14px;max-height:70vh;overflow:auto">${mine.map(c => `<div style="display:flex;gap:6px;align-items:center"><button class="kjr-row" style="flex:1" data-o="${c.id}"><span class="kjr-tag code">${e(c.code || '')}</span> ${e(c.title)}<span class="u-muted"> · 검수자 ${e(who(c.reviewer_id || DEF_REVIEWER))} · ${when(c.review_at)}${noteCnt[c.id] ? ' · 💬' + noteCnt[c.id] : ''}</span></button><button class="chip sm" data-ub="${c.id}" title="검수 요청 취소 — 검토 중으로">↩ 검토로</button></div>`).join('') || '<p>검수할 대본이 없습니다.</p>'}</div>`;
    document.body.appendChild(dlg); dlg.showModal();
    dlg.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { dlg.close(); openCard(cards.find(x => x.id === b.dataset.o)); });
    dlg.querySelectorAll('[data-ub]').forEach(b => b.onclick = async () => { const { error } = await sb.from('contents').update({ review_state: null, review_at: new Date().toISOString() }).eq('id', b.dataset.ub); if (error) return alertx(error.message); const cc = cards.find(x => x.id === b.dataset.ub); if (cc) cc.review_state = null; b.closest('div').remove(); toast('검토 중으로 되돌렸습니다.'); decorate(); });
    dlg.querySelector('[data-x]').onclick = () => dlg.close(); dlg.addEventListener('close', () => dlg.remove());
  }
  const addInbox = () => {
    const anchor = document.getElementById('sc-menu-btn'); if (!anchor || document.getElementById('kjr-inbox')) return !!anchor;
    const wrap = anchor.closest('.menuwrap') || anchor;
    wrap.insertAdjacentHTML('beforebegin', '<button class="chip" id="kjr-inbox">🔎 검수함</button>');
    document.getElementById('kjr-inbox').onclick = () => { const nb = document.querySelector('header nav button[data-view="scripts"]'); if (nb) nb.click(); else inbox(); };   // 12-17 「📝 대본 검토함」 메뉴로
    anchor.textContent = '📝 대본·Word ▾';
    const pk = document.getElementById('btn-sc-pick'); if (pk) pk.textContent = '카드 골라 Word로 합치기';
    const go = document.getElementById('sc-bar-go');   // 고른 순서대로 묶기
    if (go) { go.textContent = '📄 고른 순서대로 Word 만들기'; go.onclick = async () => { if (!scPick || !scPick.size) return alertx('카드를 먼저 골라 주세요.'); const order = [...scPick].map(id => cards.find(c => c.id === id)).filter(Boolean); await scriptDownload(order, '선택'); }; }
    decorate(); return true;
  };
  if (!addInbox()) { const iv = setInterval(() => { if (addInbox()) clearInterval(iv); }, 500); setTimeout(() => clearInterval(iv), 30000); }

  // 12-15 바깥(솔루션즈 웍스) 「성과관리」 줄 → 성과·정리의 콘텐츠 성과(sum)·계정 성과(sns) 탭으로 바로
  addEventListener('message', ev => {
    if (ev.origin !== 'https://works.npksol.space' || !ev.data || ev.data.kjnb !== 'instab') return;
    const tb = String(ev.data.t || 'sum'); try { insTab = tb; } catch (_) {} try { localStorage.setItem('kj_instab', tb); } catch (_) {}
    const nb = document.querySelector('nav button[data-view="insight"]'); if (nb && !nb.classList.contains('on')) nb.click();
    setTimeout(() => { try { const ix = document.getElementById('ins-x'); if (ix) ix.dataset.tab = ''; renderInsight(); } catch (_) {} }, 60);
  });
  // 12-15 대표: 모든 직원 모든 권한(삭제 포함). 예전에 열어 둔 화면은 옛 권한(lead)을 들고 있어 삭제 버튼이 안 보인다 → 열 때·5분마다 권한을 다시 읽는다
  const syncRole = async () => { try { if (!me || !profile) return; const { data } = await sb.from('profiles').select('role,status').eq('id', me.id).single(); if (data && data.role && profile.role !== data.role) { profile.role = data.role; try { refresh(); } catch (_) {} } } catch (_) {} };
  setTimeout(syncRole, 2500); setInterval(syncRole, 300000);
  const css = document.createElement('style');
  css.textContent = `
  .kjr-box{border:1px solid #e3e7ee;border-radius:10px;padding:10px 12px;margin:-4px 0 14px;background:#fafbfd}
  .kjr-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .kjr-st{margin-left:auto;font-size:12px;color:#6b7a90}.kjr-st.st-요청{color:#b26a00;font-weight:600}.kjr-st.st-통과{color:#1d8f5a;font-weight:600}.kjr-st.st-다시{color:#c0392b;font-weight:600}
  .kjr-rev{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:12.5px}.kjr-rev select{width:auto;padding:3px 6px}
  .kjr-h{font-weight:600;font-size:13px;margin:8px 0 4px}.kjr-cnt{background:#e8590c;color:#fff;border-radius:9px;padding:0 6px;font-size:11px;margin-left:3px}
  .kjr-n{border-left:3px solid #e8590c;background:#fff;padding:6px 8px;margin:5px 0;border-radius:4px}.kjr-n.ok{border-color:#b8c2d0;opacity:.75}
  .kjr-q{font-size:12px;color:#55627a;background:#f1f3f7;padding:3px 6px;border-radius:4px;margin-bottom:3px;cursor:pointer}
  .kjr-b{font-size:13px;line-height:1.5}.kjr-m{font-size:11.5px;color:#7a869a;margin-top:2px}
  .kjr-l{border:0;background:none;color:#3b6fd4;cursor:pointer;font-size:11.5px;padding:0 4px}
  .kjr-r{margin:4px 0 0 12px;padding-left:8px;border-left:2px solid #e3e7ee;font-size:12.5px}
  .kjr-in{display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap;margin-top:6px}.kjr-in textarea{flex:1;min-width:200px;min-height:44px}.kjr-in .kjr-q{flex-basis:100%;cursor:default}
  .kjr-done summary{font-size:12px;color:#7a869a;cursor:pointer;margin-top:4px}
  .kjr-code,.kjr-tag.code{font:600 11px/1.6 ui-monospace,monospace;background:#eef2f8;color:#2b4a7a;border-radius:4px;padding:0 5px}
  .kjr-tag.nt{font-size:11px;background:#fff1e6;color:#b4500b;border-radius:4px;padding:0 5px}
  .kjr-tag.st-요청{font-size:11px;background:#fff4d6;color:#8a5a00;border-radius:4px;padding:0 5px}.kjr-tag.st-통과{font-size:11px;background:#e3f6ec;color:#1d6f47;border-radius:4px;padding:0 5px}.kjr-tag.st-다시{font-size:11px;background:#fde8e6;color:#a8322a;border-radius:4px;padding:0 5px}
  .kjr-dlg{width:min(980px,96vw);max-height:88vh;padding:0;border:0;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
  .kjr-dh{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #e3e7ee}
  .kjr-dw{display:flex;max-height:76vh}.kjr-vl{width:170px;overflow:auto;border-right:1px solid #e3e7ee;padding:6px}
  .kjr-v{display:block;width:100%;text-align:left;border:0;background:none;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:12.5px}.kjr-v span{color:#7a869a;font-size:11.5px}.kjr-v.on{background:#eef2f8}
  .kjr-vb{flex:1;overflow:auto;padding:10px 14px;font-size:13.5px;line-height:1.7}
  .kjr-vb del,.kjr-legend del{background:#fde2e1;color:#a8322a}.kjr-vb ins,.kjr-legend ins{background:#dcf5e5;color:#1d6f47;text-decoration:none}
  .kjr-legend{font-size:12px;color:#7a869a;margin-bottom:6px}
  .kjr-files{margin:8px 0;font-size:12.5px}.kjr-files summary{cursor:pointer;font-weight:600}.kjr-f{display:flex;gap:6px;align-items:center;margin:3px 0}.kjr-fp{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%}
  /* 12-15 대표: 모든 카드에서 스타일·다음 액션 칸 숨김(값은 그대로 보존) · 12-16 강민형: 담당자 칸은 다시 보이게(누가 쓴 대본인지 확인용) */
  .field:has(#f-styles),.field:has(#f-next){display:none!important}
  /* 12-16 강민형: 카드 담당자 선택에서 유재현·안유정·김남영 빼기(계정·기존 배정은 그대로) */
  #f-owners label:has(input[value="4fcdb6f6-1d11-4ff8-a765-8342fe5330fc"]),#f-owners label:has(input[value="396c652c-6b65-4d79-8737-2f0b39f2cc56"]),#f-owners label:has(input[value="1968e762-7a66-45fb-ba70-af5429630bf3"]){display:none!important}
  /* 12-17 대표: 분석 대상 등에서 웰니스박스 라인으로 보내는 버튼 없앰(웰니스박스 종료) */
  button[data-anline="웰"],button[data-caline="웰"],button[data-wkline="웰"],button[data-enline="웰"],button[data-cdline="웰"],button[data-tdline="웰"]{display:none!important}
  .kjr-row{display:block;width:100%;text-align:left;border:1px solid #e3e7ee;background:#fff;border-radius:8px;padding:8px 10px;margin:5px 0;cursor:pointer;font-size:13px}`;
  document.head.appendChild(css);
})();
