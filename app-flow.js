'use strict';
/* 12-18 대표: 생산 라인을 「한 메뉴 = 한 단계 카드」로.
   · 라인 탭 바로 아래 단계 메뉴: 아이디어 · 대본 · 대본검토 · 촬영제작 · 편집 · 업로드
   · 접기 칸·「보이는 단계」·「아이디어/생산 중」 전환·「검수함」 버튼 없앰 — 고른 단계의 카드만 넓게
   · 대본검토 = 대본 단계 중 검수 요청된 카드, 대본 = 그 외 대본 카드, 업로드 = 검수·승인 단계
   · 아이디어 = 아이디어·자료조사 + 내려 둔 카드, 콘텐츠 후보처럼 카드로(표 아님)
   · 정렬: 만든 순서(최신 위) 고정 — 고쳐도 순서가 바뀌지 않는다
   · 다른 단계로 옮기기: 카드를 위 단계 메뉴에 끌어다 놓거나 카드의 「⇄ 단계·라인」 */
(function () {
  if (window.__kjFlow) return; window.__kjFlow = true;
  const FLOW = [
    { k: '아이디어', idea: true },
    { k: '대본', col: '대본', m: c => c.stage === '대본' && c.review_state !== '요청', drop: '대본' },
    { k: '대본검토', col: '대본', m: c => c.stage === '대본' && c.review_state === '요청', drop: '대본' },
    { k: '촬영제작', col: '촬영/제작', m: c => c.stage === '촬영', drop: '촬영' },
    { k: '편집', col: '편집', m: c => c.stage === '편집', drop: '편집' },
    { k: '업로드', col: '검수·승인', m: c => c.stage === '검수·승인', drop: '검수·승인' }
  ];
  let flow = '대본'; try { flow = localStorage.getItem('kj_flow') || '대본'; } catch (e) {}
  if (!FLOW.some(f => f.k === flow)) flow = '대본';
  const cur = () => FLOW.find(f => f.k === flow);
  const t0 = c => c.created_at || '';
  const byMade = (a, b) => t0(b).localeCompare(t0(a)) || String(b.code || '').localeCompare(String(a.code || ''));

  { const st = document.createElement('style'); st.textContent = [
    '#pool-chips,#pool-chips+.sep,#col-vis,#kjr-inbox,#line .colfold,#line .col.col-folded,#line .colnum{display:none!important}',
    '#kjf-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:10px 24px 2px}',
    '#kjf-bar button{border:1.5px solid var(--line,#dde3ea);background:#fff;color:var(--ink,#1d2330);border-radius:999px;padding:7px 16px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;gap:6px;align-items:center}',
    '#kjf-bar button b{font-weight:800;color:var(--muted,#6a7180)}',
    '#kjf-bar button.on{background:var(--navy,#0b2a5b);border-color:var(--navy,#0b2a5b);color:#fff}#kjf-bar button.on b{color:#cfe0ff}',
    '#kjf-bar button.dragover{outline:3px dashed #2f6fed;outline-offset:2px}',
    '#kjf-bar .arr{color:#b5bcc8;font-size:12px}',
    '#line.kjf-one>.col{flex:1 1 auto!important;max-width:none!important}',
    '#kjf-idea{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;width:100%;align-items:start}',
    '#kjf-idea .card{margin:0}#kjf-idea .card .cardmv{display:flex;gap:6px;flex-wrap:wrap}',
    '#kjf-idea .kjf-th{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:8px;margin:-2px 0 8px;background:#eef1f6}',
    '#kjf-idea .kjf-hold{font-size:11.5px;font-weight:700;color:#8a5a00;background:#fff4d6;border-radius:6px;padding:1px 6px;margin-left:4px}',
    '@media (max-width:640px){#kjf-bar{padding:10px 14px 2px}#kjf-bar button{padding:6px 12px;font-size:13px}#kjf-idea{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}}'
  ].join('\n'); document.head.appendChild(st); }

  const inLine = c => teamTag(c) === lineOf();
  const passQ = c => (!onlyMine || (c.owner_ids || []).includes(me.id)) && (!bdQ || ((c.title || '') + ' ' + (c.next_action || '')).toLowerCase().includes(bdQ.toLowerCase()));
  const isWait = c => (window.kjIsWait ? window.kjIsWait(c) : ['아이디어', '자료조사'].includes(c.stage));
  const ideaList = () => cards.filter(c => isWait(c) && inLine(c) && passQ(c)).sort(byMade);

  // 생산 단계 화면: 고른 단계 카드만 남도록 visible() 을 좁히고 만든 순서로 정렬
  const _vis = visible;
  visible = function () { const f = cur(); const v = _vis(); return (f && f.m ? v.filter(f.m) : v).sort(byMade); };

  function bar() {
    let b = document.getElementById('kjf-bar');
    if (!b) { b = document.createElement('div'); b.id = 'kjf-bar'; const lt = document.getElementById('line-tabs'); lt.parentNode.insertBefore(b, lt.nextSibling); }
    const all = _vis();
    b.innerHTML = FLOW.map((f, i) => `${i ? '<span class="arr">›</span>' : ''}<button data-kjf="${f.k}" class="${f.k === flow ? 'on' : ''}">${f.k} <b>${f.idea ? ideaList().length : all.filter(f.m).length}</b></button>`).join('');
    b.querySelectorAll('[data-kjf]').forEach(x => {
      x.onclick = () => { if (flow === x.dataset.kjf) return; flow = x.dataset.kjf; try { localStorage.setItem('kj_flow', flow); } catch (e) {} renderBoard(); };
      x.ondragover = e => { e.preventDefault(); x.classList.add('dragover'); };
      x.ondragleave = () => x.classList.remove('dragover');
      x.ondrop = async e => {
        e.preventDefault(); x.classList.remove('dragover');
        const id = e.dataTransfer.getData('text/plain'); const c = cards.find(k => k.id === id); const f = FLOW.find(k => k.k === x.dataset.kjf);
        if (!c || !f) return;
        if (f.idea) return window.kjHold && window.kjHold(id, true);
        if (isWait(c)) { await window.kjHold(id, false); }
        if (f.k === '대본검토') { const { error } = await sb.from('contents').update({ stage: '대본', review_state: '요청' }).eq('id', id); if (error) return uiAlert(cleanErr(error.message)); await refresh(); return; }
        if (c.stage !== f.drop) await moveStage(id, f.drop);
      };
    });
  }

  function renderIdea() {
    const line = document.getElementById('line'), tb = document.getElementById('board-table');
    line.classList.remove('hide'); line.classList.remove('kjf-one'); if (tb) tb.classList.add('hide');
    const rows = ideaList();
    line.innerHTML = rows.length ? `<div id="kjf-idea">${rows.map(c => {
      let h = cardHTML(c);
      const th = c.ref_thumb ? `<img class="kjf-th" src="${esc(c.ref_thumb)}" alt="" loading="lazy">` : '';
      h = h.replace(/(<h4>)/, th + '$1');
      if (c.on_hold === true) h = h.replace(/<\/h4>/, '<span class="kjf-hold">내려 둠</span></h4>');
      h = h.replace(/<div class="cardmv">[\s\S]*?<\/div><\/div>$/, `<div class="cardmv"><button class="mvtoggle" data-kjup="${c.id}">▶ 생산으로</button><button class="mvtoggle" data-cddrop="${c.id}">드랍</button></div></div>`);
      return h;
    }).join('')}</div>` : '<div class="empty" style="width:100%">아이디어가 비어 있습니다.</div>';
    line.querySelectorAll('[data-nolink]').forEach(a => a.onclick = e => e.stopPropagation());
    line.querySelectorAll('.card').forEach(el => {
      el.onclick = e => { if (e.target.closest('[data-nolink],button')) return; openCard(cards.find(c => c.id === el.dataset.id)); };
      el.ondragstart = e => e.dataTransfer.setData('text/plain', el.dataset.id);
    });
    line.querySelectorAll('[data-kjup]').forEach(b => b.onclick = e => { e.stopPropagation(); window.kjHold(b.dataset.kjup, false); });
    line.querySelectorAll('[data-cddrop]').forEach(b => b.onclick = async e => { e.stopPropagation(); await dropNow(b.dataset.cddrop); });
  }

  // app-wait 의 「아이디어/생산 중」 전환은 늘 「생산 중」으로 두고, 단계는 이 메뉴가 정한다
  try { if (localStorage.getItem('kj_pool') === 'wait') localStorage.setItem('kj_pool', 'prod'); } catch (e) {}
  const _rb = renderBoard;
  renderBoard = function () {
    const v = document.getElementById('view-board'); if (!v || v.classList.contains('hide')) return;
    const f = cur();
    if (!f.idea) { try { COLFOLD.clear(); } catch (e) {} }
    _rb();
    const pw = document.querySelector('#pool-chips [data-pool="prod"]');
    if (pw && !pw.classList.contains('on')) { pw.click(); return; }   // app-wait 가 「아이디어」 표를 그렸으면 「생산 중」으로 돌려 다시 그린다
    bar();
    if (f.idea) return renderIdea();
    if (bdView !== 'kanban') return;
    const line = document.getElementById('line'); line.classList.add('kjf-one');
    line.querySelectorAll(':scope > .col').forEach(col => {
      const name = (col.querySelector('.colname') || {}).textContent;
      if (name !== f.col) { col.remove(); return; }
      const nm = col.querySelector('.colname'); if (nm) nm.textContent = f.k;
    });
    if (!line.querySelector(':scope > .col') && !line.querySelector('.empty')) line.innerHTML = `<div class="empty" style="width:100%">${esc(f.k)} 단계에 카드가 없습니다.</div>`;
    try { kbAutoCols(); } catch (e) {}
  };
  // 12-18 01:53 대표: 「⇄ 단계·라인」 단계 버튼 — 자료조사 빼고, 대본 다음에 대본검토, 카드의 「💡 아이디어로」 버튼 없앰
  { const st = document.createElement('style'); st.textContent = '#line [data-hold]{display:none!important}#line .mvpanel [data-mvs="자료조사"]{display:none!important}'; document.head.appendChild(st); }
  async function setReview(c, on) {
    const patch = on ? { stage: '대본', review_state: '요청' } : { review_state: null };
    const prev = { stage: c.stage, review_state: c.review_state || null };
    const { error } = await sb.from('contents').update(patch).eq('id', c.id);
    if (error) return uiAlert(cleanErr(error.message));
    await refresh();
    uiToast((on ? '대본검토로 옮겼습니다: ' : '대본으로 돌렸습니다: ') + (c.title || '').slice(0, 24), { action: { label: '되돌리기', run: async () => {
      const { error: e2 } = await sb.from('contents').update(prev).eq('id', c.id); if (e2) return uiAlert(cleanErr(e2.message)); await refresh(); } } });
  }
  function fixPanel(p) {
    if (p.dataset.kjf) return; p.dataset.kjf = '1';
    const card = p.closest('.card'); const c = card && cards.find(x => x.id === card.dataset.id); if (!c) return;
    const dae = p.querySelector('[data-mvs="대본"]'); if (!dae) return;
    const inRv = c.stage === '대본' && c.review_state === '요청';
    const rv = document.createElement('button'); rv.dataset.mvs = '대본검토'; rv.textContent = '대본검토'; if (inRv) { rv.className = 'on'; dae.classList.remove('on'); }
    dae.after(rv);
    rv.onclick = ev => { ev.stopPropagation(); if (!inRv) setReview(c, true); };
    if (inRv) dae.onclick = ev => { ev.stopPropagation(); setReview(c, false); };
  }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('mvpanel')) fixPanel(n); })))
    .observe(document.body, { childList: true, subtree: true });
  // 12-18 02:14 대표: 분석 대상 › 계정 — 「⭐ 추천 계정」 칸은 접어 두고, 계정 탭 옆 버튼으로 연다
  { const st = document.createElement('style');
    st.textContent = '.an-rec:not(.kjf-open){display:none!important}#kjf-rec.on{background:#f2c94c;border-color:#e0b43a;color:#1d2330}';
    document.head.appendChild(st); }
  let recOpen = false;
  function recBtn() {
    const box = document.querySelector('.an-rec');
    const tabs = document.querySelector('.an-tabs');
    let b = document.getElementById('kjf-rec');
    if (!box || !tabs) { if (b) b.remove(); return; }
    box.classList.toggle('kjf-open', recOpen);
    const n = (box.querySelector('.an-rec-h span') || {}).textContent || '';
    if (!b || b.parentNode !== tabs) {
      if (b) b.remove();
      b = document.createElement('button'); b.id = 'kjf-rec'; b.className = 'chip';
      const t = tabs.querySelector('[data-antab="targets"]'); t ? t.after(b) : tabs.appendChild(b);
      b.onclick = () => { recOpen = !recOpen; recBtn(); if (recOpen) { const x = document.querySelector('.an-rec'); if (x) x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    }
    const txt = '⭐ 추천 계정 ' + n + (recOpen ? ' ▴' : ' ▾');
    if (b.textContent !== txt) b.textContent = txt;
    b.classList.toggle('on', recOpen);
  }
  new MutationObserver(() => { clearTimeout(recBtn.t); recBtn.t = setTimeout(recBtn, 30); }).observe(document.body, { childList: true, subtree: true });

  try { if (!document.getElementById('view-board').classList.contains('hide')) renderBoard(); } catch (e) {}
})();
