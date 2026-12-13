'use strict';
// 12-13 대표: 생산 라인을 「생산 중」과 「대기 목록」으로 나눈다.
//  · 대기 목록 = 아이디어·자료조사 단계 + 잠시 내려 둔 카드(contents.on_hold). 내려 둔 카드는 단계를 그대로 기억한다.
//  · 생산 중 = 그 외 진행 카드. 아이디어 칸은 칸반에서 빠진다.
//  · KJ_LINES_OFF(kj-lines.js)에 적힌 라인은 탭·이동 버튼에서 숨긴다(12-13 대표: 웰니스박스 당분간 끔).
(function () {
  if (window.__kjWait) return; window.__kjWait = true;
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
    box.innerHTML = `<button class="chip ${pool === 'prod' ? 'on' : ''}" data-pool="prod" title="지금 만들고 있는 카드">▶ 생산 중 <b>${nP}</b></button>`
      + `<button class="chip ${pool === 'wait' ? 'on' : ''}" data-pool="wait" title="아이디어·자료조사 단계와, 잠시 내려 둔 카드">⏸ 대기 목록 <b>${nW}</b></button>`;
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
    uiToast((on ? '대기 목록으로 내렸습니다: ' : '생산 라인으로 올렸습니다: ') + (c.title || '').slice(0, 24), { action: { label: '되돌리기', run: async () => {
      const { error: e2 } = await sb.from('contents').update(prev).eq('id', id);
      if (e2) return uiAlert(cleanErr(e2.message));
      await refresh();
    } } });
  }
  window.kjHold = hold;

  function renderWait() {
    const line = document.getElementById('line'), tb = document.getElementById('board-table');
    line.classList.remove('hide'); if (tb) tb.classList.add('hide');
    ['col-vis', 'stage-bar'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hide'); });
    const DAY = 864e5, now = Date.now();
    const rows = waitList().sort((a, b) => ((b.on_hold === true) - (a.on_hold === true)) || (b.updated_at || '').localeCompare(a.updated_at || ''));
    line.innerHTML = `<div class="wrap" style="width:100%;padding-top:4px">
      <p class="lede" style="margin:0 0 10px">대기 목록 — 아이디어·자료조사 단계와, 생산 라인에서 잠시 내려 둔 카드입니다. 만들기로 정한 것만 「생산으로」를 눌러 올리세요. 내려 둔 카드는 원래 단계 그대로 돌아갑니다.</p>
      ${rows.length ? `<table><tr><th>콘텐츠</th><th>단계</th><th>담당</th><th>마지막 움직임</th><th></th></tr>${rows.map(c => `<tr>
        <td data-wopen="${c.id}" style="cursor:pointer">${tagHTML(c)}<b>${esc(c.title)}</b>${c.on_hold === true ? ' <span class="badge" title="생산 중이던 카드를 내려 둔 것">내려 둠</span>' : ''}${c.next_action ? `<br><span class="u-sm">${esc(c.next_action)}</span>` : ''}</td>
        <td style="white-space:nowrap;font-size:12.5px">${esc(stageKo(c.stage))}</td>
        <td style="font-size:12.5px">${esc(ownerNames(c.owner_ids))}</td>
        <td style="font-size:12.5px;white-space:nowrap">${c.updated_at ? Math.floor((now - new Date(c.updated_at)) / DAY) + '일 전' : '—'}</td>
        <td class="u-nowrap"><button class="btn sm" data-wup="${c.id}">생산으로</button> <button class="btn sm ghost" data-wdrop="${c.id}">드랍</button></td></tr>`).join('')}</table>`
      : '<div class="empty">대기 목록이 비어 있습니다.</div>'}</div>`;
    line.querySelectorAll('[data-wopen]').forEach(el => el.onclick = () => openCard(cards.find(c => c.id === el.dataset.wopen)));
    line.querySelectorAll('[data-wup]').forEach(b => b.onclick = () => hold(b.dataset.wup, false));
    line.querySelectorAll('[data-wdrop]').forEach(b => b.onclick = () => dropNow(b.dataset.wdrop));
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
      b.className = 'mvtoggle'; b.dataset.hold = id; b.textContent = '⏸ 대기로'; b.style.marginLeft = '6px';
      b.title = '생산 라인에서 내려 대기 목록에 둡니다(단계는 그대로 기억)';
      b.onclick = e => { e.stopPropagation(); hold(id, true); };
      m.appendChild(b);
    });
  };
})();
