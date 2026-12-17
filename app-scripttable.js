'use strict';
/* 12-17 대표: 「생산 카드에서 대본 작성할 때 왼쪽은 장면/효과, 오른쪽은 대본. 기존 대본은 전부 대본 쪽으로. 표 형식으로 엔터치면 다음 줄」
   카드 편집창의 대본 칸(#f-script)을 2열 표로 보여 준다. 저장 형식은 그대로 contents.script 글자:
     한 줄 = 표 한 줄. 장면이 있으면 「장면<TAB>대본」, 없으면 대본만 → 기존 대본(탭 없음)은 전부 대본 열로 들어간다.
   원래 칸은 숨겨 두고 값만 맞춰 주므로 저장·변경 감지·AI 대본 쓰기·검수 코멘트(고른 부분 인용)는 그대로 동작한다.
   Enter = 아래에 새 줄(커서 뒤 글은 새 줄로) · 빈 줄에서 Backspace = 줄 지우기 · ↑↓ = 위아래 줄 · 엑셀/여러 줄 붙여넣기 = 여러 줄로 나눠 넣기 · 「글로 보기」로 원래 칸 */
(function () {
  if (window.__kjSTable) return; window.__kjSTable = 1;
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parse = v => { const L = String(v || '').replace(/\r/g, '').split('\n'); const r = L.map(l => { const i = l.indexOf('\t'); return i >= 0 ? { s: l.slice(0, i), t: l.slice(i + 1).replace(/\t/g, ' ') } : { s: '', t: l }; }); return r.length ? r : [{ s: '', t: '' }]; };
  const joinT = (a, b) => !a ? b : !b ? a : (/\s$/.test(a) || /^\s/.test(b) ? a + b : a + ' ' + b);
  const lineOf = r => (r.s ? r.s.replace(/\t/g, ' ') + '\t' : '') + r.t;
  const ser = rows => { const a = rows.slice(); while (a.length > 1 && !a[a.length - 1].s && !a[a.length - 1].t) a.pop(); if (a.length === 1 && !a[0].s && !a[0].t) return ''; return a.map(lineOf).join('\n'); };

  const css = () => { if (document.getElementById('kjst-css')) return; const s = document.createElement('style'); s.id = 'kjst-css'; s.textContent = [
    '.kjst{border:1px solid var(--line,#d6dbe3);border-radius:10px;overflow:hidden;background:var(--card,#fff)}',
    '.kjst table{width:100%;border-collapse:collapse;table-layout:fixed}',
    '.kjst th{background:rgba(128,128,128,.08);font-size:12px;font-weight:700;color:var(--muted,#6b7280);text-align:left;padding:7px 8px;border-bottom:1px solid var(--line,#e3e6ea)}',
    '.kjst td{border-bottom:1px solid var(--line,#eef0f3);vertical-align:top;padding:0}',
    '.kjst tr:last-child td{border-bottom:0}',
    '.kjst td.n{width:30px;text-align:center;font-size:11px;color:#9aa0a7;padding-top:9px;user-select:none}',
    '.kjst td.s{width:34%;border-right:1px solid var(--line,#eef0f3);background:rgba(47,111,237,.035)}',
    '.kjst td.x{width:26px}',
    '.kjst textarea{display:block;width:100%;box-sizing:border-box;border:0!important;outline:0;resize:none;overflow:hidden;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:1.6;padding:7px 9px;min-height:36px;box-shadow:none!important;border-radius:0!important}',
    '.kjst td.s textarea{font-size:13px;color:#4b5563}',
    '.kjst textarea:focus{background:rgba(47,111,237,.07)}',
    '.kjst tr.cur td.n{color:#2f6fed;font-weight:700}',
    '.kjst .xb{border:0;background:none;cursor:pointer;opacity:0;font-size:12px;padding:9px 4px;color:#9aa0a7}',
    '.kjst tr:hover .xb{opacity:.7}.kjst .xb:hover{opacity:1;color:#d64545}',
    '.kjst-bar{display:flex;align-items:center;gap:8px;margin:6px 0 0;font-size:12px;color:#8a9099;flex-wrap:wrap}',
    '.kjst-bar button{border:1px solid var(--line,#d0d5db);background:var(--card,#fff);border-radius:8px;padding:4px 10px;font-size:12.5px;cursor:pointer;color:inherit}',
    '.kjst-bar .sp{flex:1}',
    '.kjst td.selc{background:rgba(47,111,237,.16)!important;box-shadow:inset 0 0 0 1px rgba(47,111,237,.55)}',
    '.kjst.ranging,.kjst.ranging textarea{user-select:none;caret-color:transparent}',
    '.kjst-hid{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;min-height:0!important;opacity:0!important;pointer-events:none!important}'
  ].join('\n'); document.head.appendChild(s); };

  function mount(ta) {
    if (!ta || ta.dataset.kjst) return; ta.dataset.kjst = '1'; css();
    let rows = parse(ta.value), own = false, last = ta.value, mode = 'table', paintSel = () => {};
    const toastx = m => { try { poToast(m, 1500); } catch (_) {} };
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="kjst"><table><colgroup><col style="width:30px"><col style="width:34%"><col><col style="width:26px"></colgroup><thead><tr><th></th><th>장면 / 효과</th><th>대본</th><th></th></tr></thead><tbody></tbody></table></div>' +
      '<div class="kjst-bar"><button type="button" data-a="add">＋ 줄 추가</button><span>Enter = 다음 줄 · 칸 끝에서 Delete = 아래 줄 끌어올리기 · 빈 줄 Backspace = 줄 지우기 · 끌어서 여러 칸 선택 → Ctrl+C/V/X · Delete(빈 줄이면 줄째 삭제, Shift+Delete는 바로 줄 삭제)</span><span class="sp"></span><span class="cnt"></span><button type="button" data-a="raw">📄 글로 보기</button></div>';
    ta.before(wrap);
    ta.classList.add('kjst-hid');
    const tb = wrap.querySelector('tbody'), cnt = wrap.querySelector('.cnt'), rawB = wrap.querySelector('[data-a=raw]'), box = wrap.querySelector('.kjst'), addB = wrap.querySelector('[data-a=add]');
    const fit = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
    const count = () => { const n = rows.reduce((a, r) => a + r.t.replace(/\s/g, '').length, 0); cnt.textContent = `${rows.filter(r => r.s || r.t).length}줄 · 대본 ${n}자`; };
    const push = () => { const v = ser(rows); if (v === ta.value) { count(); return; } own = true; ta.value = v; last = v; ta.dispatchEvent(new Event('input', { bubbles: true })); own = false; count(); };
    const cell = (i, c) => tb.querySelector(`tr[data-i="${i}"] textarea[data-c="${c}"]`);
    const focusAt = (i, c, pos) => { const el = cell(i, c); if (!el) return; el.focus(); const p = pos === 'end' ? el.value.length : (pos || 0); try { el.setSelectionRange(p, p); } catch (_) {} };
    const render = () => {
      tb.innerHTML = rows.map((r, i) => `<tr data-i="${i}"><td class="n">${i + 1}</td><td class="s"><textarea rows="1" data-c="s" placeholder="${i === 0 ? '장면·효과·자막' : ''}">${e(r.s)}</textarea></td><td class="t"><textarea rows="1" data-c="t" placeholder="${i === 0 ? '대본' : ''}">${e(r.t)}</textarea></td><td class="x"><button type="button" class="xb" title="이 줄 지우기">✕</button></td></tr>`).join('');
      tb.querySelectorAll('textarea').forEach(fit); count();
      requestAnimationFrame(fitAll); setTimeout(fitAll, 250); setTimeout(fitAll, 900); paintSel();
    };
    const fitAll = () => tb.querySelectorAll('textarea').forEach(fit);
    try { new ResizeObserver(() => fitAll()).observe(box); } catch (_) {}
    const idxOf = el => +el.closest('tr').dataset.i;
    tb.addEventListener('input', ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA') return;
      const i = idxOf(el), c = el.dataset.c;
      if (/[\n\t]/.test(el.value)) el.value = el.value.replace(/[\n\t]/g, ' ');
      rows[i][c] = el.value; fit(el); push();
    });
    tb.addEventListener('focusin', ev => { tb.querySelectorAll('tr.cur').forEach(t => t.classList.remove('cur')); const tr = ev.target.closest('tr'); if (tr) tr.classList.add('cur'); });
    tb.addEventListener('keydown', ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA' || ev.isComposing || ev.keyCode === 229) return;
      const i = idxOf(el), c = el.dataset.c, ss = el.selectionStart, se = el.selectionEnd;
      if (ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        const before = el.value.slice(0, ss), after = el.value.slice(se);
        rows[i][c] = before; const nr = { s: '', t: '' }; nr[c] = after;
        rows.splice(i + 1, 0, nr); render(); push(); focusAt(i + 1, c, 0); return;
      }
      if (ev.key === 'Backspace' && ss === 0 && se === 0) {
        const r = rows[i], o = c === 's' ? 't' : 's';
        if (!r.s && !r.t && rows.length > 1) { ev.preventDefault(); rows.splice(i, 1); render(); push(); focusAt(Math.max(0, i - 1), c, 'end'); return; }
        if (i > 0 && !r[o]) { ev.preventDefault(); const pl = rows[i - 1][c].length; rows[i - 1][c] = joinT(rows[i - 1][c], r[c]); rows.splice(i, 1); render(); push(); focusAt(i - 1, c, pl); return; }
      }
      if (ev.key === 'Delete' && ss === se && ss === el.value.length && i < rows.length - 1) {
        // 12-17 대표: 칸 끝에서 Delete → 아래 줄 글이 위로 올라온다
        ev.preventDefault();
        const r = rows[i], nx = rows[i + 1], o = c === 's' ? 't' : 's';
        if (!r.s && !r.t) { rows.splice(i, 1); render(); push(); focusAt(i, c, 0); return; }
        const pl = r[c].length;
        r[c] = joinT(r[c], nx[c]); nx[c] = '';
        if (!nx.s && !nx.t) rows.splice(i + 1, 1);
        else if (!nx[c] && !r[o] && nx[o]) { r[o] = nx[o]; rows.splice(i + 1, 1); }
        render(); push(); focusAt(i, c, pl); return;
      }
      if (ev.key === 'ArrowUp' && ss === se && el.value.lastIndexOf('\n', ss - 1) < 0 && i > 0) {
        const up = cell(i - 1, c); if (up && (ss === 0 || el.scrollHeight <= 40)) { ev.preventDefault(); focusAt(i - 1, c, Math.min(ss, up.value.length)); return; }
      }
      if (ev.key === 'ArrowDown' && ss === se && i < rows.length - 1 && (ss === el.value.length || el.scrollHeight <= 40)) { ev.preventDefault(); focusAt(i + 1, c, Math.min(ss, rows[i + 1][c].length)); return; }
    });
    tb.addEventListener('paste', ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA' || ev.defaultPrevented) return;
      const txt = (ev.clipboardData && ev.clipboardData.getData('text/plain')) || '';
      if (!/[\n\t]/.test(txt)) return;
      ev.preventDefault();
      const i = idxOf(el), c = el.dataset.c, ss = el.selectionStart, se = el.selectionEnd;
      const lines = txt.replace(/\r/g, '').replace(/\n+$/, '').split('\n');
      const tail = el.value.slice(se), head = el.value.slice(0, ss);
      const toRow = (l, base) => { const k = l.indexOf('\t'); if (k >= 0) return { s: l.slice(0, k), t: l.slice(k + 1).replace(/\t/g, ' ') }; const r = base || { s: '', t: '' }; r[c] = l; return r; };
      const first = lines[0], k0 = first.indexOf('\t');
      if (k0 >= 0) { rows[i] = { s: (c === 's' ? head : rows[i].s) + first.slice(0, k0), t: (c === 't' ? head : '') + first.slice(k0 + 1).replace(/\t/g, ' ') }; }
      else rows[i][c] = head + first;
      const add = lines.slice(1).map(l => toRow(l));
      if (add.length) { const lastR = add[add.length - 1]; lastR[c] = (lastR[c] || '') + tail; } else rows[i][c] += tail;
      rows.splice(i + 1, 0, ...add); render(); push(); focusAt(i + add.length, c, 'end');
    });
    tb.addEventListener('click', ev => { const b = ev.target.closest('.xb'); if (!b) return; const i = idxOf(b); if (rows.length > 1) rows.splice(i, 1); else rows = [{ s: '', t: '' }]; render(); push(); });
    // 검수 코멘트: 표에서 고른 글을 원래 칸의 같은 자리로 골라 주고 인용 처리(app-review 의 grab)를 부른다
    const mirrorSel = ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA') return; const a = el.selectionStart, b = el.selectionEnd; if (a === b) return;
      const i = idxOf(el), c = el.dataset.c; let off = 0;
      for (let k = 0; k < i; k++) off += lineOf(rows[k]).length + 1;
      if (c === 't' && rows[i].s) off += rows[i].s.replace(/\t/g, ' ').length + 1;
      try { ta.setSelectionRange(off + a, off + b); if (typeof ta.onmouseup === 'function') ta.onmouseup(); } catch (_) {}
    };
    tb.addEventListener('mouseup', mirrorSel); tb.addEventListener('keyup', ev => { if (ev.shiftKey) mirrorSel(ev); });
    // 12-17 대표: 「엑셀처럼 여러 칸 선택하고 복사 붙여넣기」
    //  칸을 누른 채 다른 칸까지 끌거나, 한 칸에 있다가 Shift+클릭 → 여러 칸 선택(파란 칠)
    //  Ctrl+C 복사(엑셀 붙여넣기 형식) · Ctrl+X 잘라내기 · Ctrl+V 선택 칸부터 덮어쓰기(줄 모자라면 추가, 값 하나면 선택 칸 전부) · Delete/Backspace 비우기 · Esc 해제
    const COLS = ['s', 't'];
    let sel = null, drag = null, lastCell = null;
    box.tabIndex = -1; box.style.outline = 'none';
    const cellPos = el => { const td = el && el.closest && el.closest('td.s,td.t'); if (!td || !tb.contains(td)) return null; return { r: +td.parentNode.dataset.i, c: td.classList.contains('s') ? 0 : 1 }; };
    const norm = s => ({ r0: Math.min(s.ar, s.br), r1: Math.max(s.ar, s.br), c0: Math.min(s.ac, s.bc), c1: Math.max(s.ac, s.bc) });
    paintSel = () => {
      tb.querySelectorAll('td.selc').forEach(td => td.classList.remove('selc'));
      if (!sel) { box.classList.remove('ranging'); return; }
      const n = norm(sel); box.classList.add('ranging');
      for (let r = n.r0; r <= n.r1; r++) for (let c = n.c0; c <= n.c1; c++) { const td = tb.querySelector(`tr[data-i="${r}"] td.${COLS[c]}`); if (td) td.classList.add('selc'); }
    };
    const startRange = (a, b) => {
      sel = { ar: a.r, ac: a.c, br: b.r, bc: b.c };
      const ae = document.activeElement; if (ae && tb.contains(ae)) { try { ae.setSelectionRange(ae.selectionStart, ae.selectionStart); } catch (_) {} }
      box.focus({ preventScroll: true }); paintSel();
    };
    const clearRange = () => { if (!sel) return; sel = null; paintSel(); };
    tb.addEventListener('mousedown', ev => {
      const p = cellPos(ev.target); if (!p || ev.button !== 0) return;
      if (ev.shiftKey && (sel || lastCell)) { ev.preventDefault(); const a = sel ? { r: sel.ar, c: sel.ac } : lastCell; startRange(a, p); return; }
      clearRange(); drag = { a: p, on: false };
    });
    document.addEventListener('mousemove', ev => {
      if (!drag || !(ev.buttons & 1)) return;
      const p = cellPos(document.elementFromPoint(ev.clientX, ev.clientY)); if (!p) return;
      if (!drag.on && (p.r !== drag.a.r || p.c !== drag.a.c)) { drag.on = true; window.getSelection && window.getSelection().removeAllRanges(); }
      if (drag.on) { ev.preventDefault(); startRange(drag.a, p); }
    });
    document.addEventListener('mouseup', () => { drag = null; });
    tb.addEventListener('focusin', ev => { const p = cellPos(ev.target); if (p) lastCell = p; if (sel && !drag) clearRange(); });
    document.addEventListener('mousedown', ev => { if (sel && !box.contains(ev.target)) clearRange(); });
    const tsv = () => { const n = norm(sel), out = []; for (let r = n.r0; r <= n.r1; r++) { const row = rows[r] || { s: '', t: '' }; const v = []; for (let c = n.c0; c <= n.c1; c++) v.push(row[COLS[c]] || ''); out.push(v.join('\t')); } return out.join('\n'); };
    const clearCells = () => { const n = norm(sel); for (let r = n.r0; r <= n.r1; r++) for (let c = n.c0; c <= n.c1; c++) if (rows[r]) rows[r][COLS[c]] = ''; render(); push(); };
    const pasteGrid = txt => {
      const n = norm(sel); const lines = String(txt).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(l => l.split('\t'));
      if (lines.length === 1 && lines[0].length === 1) {   // 값 하나 → 선택 칸 전부
        for (let r = n.r0; r <= n.r1; r++) for (let c = n.c0; c <= n.c1; c++) if (rows[r]) rows[r][COLS[c]] = lines[0][0];
      } else {
        lines.forEach((parts, k) => {
          const r = n.r0 + k; while (rows.length <= r) rows.push({ s: '', t: '' });
          parts.forEach((v, j) => { const c = n.c0 + j; if (c <= 1) rows[r][COLS[c]] = v.replace(/\t/g, ' '); else rows[r].t += (rows[r].t ? ' ' : '') + v; });
        });
        sel = { ar: n.r0, ac: n.c0, br: n.r0 + lines.length - 1, bc: Math.min(1, n.c0 + Math.max(...lines.map(l => l.length)) - 1) };
      }
      render(); push(); paintSel(); box.focus({ preventScroll: true });
    };
    box.addEventListener('copy', ev => { if (!sel) return; ev.preventDefault(); ev.clipboardData.setData('text/plain', tsv()); toastx('복사했습니다'); });
    box.addEventListener('cut', ev => { if (!sel) return; ev.preventDefault(); ev.clipboardData.setData('text/plain', tsv()); clearCells(); paintSel(); });
    box.addEventListener('paste', ev => { if (!sel) return; ev.preventDefault(); ev.stopPropagation(); pasteGrid((ev.clipboardData && ev.clipboardData.getData('text/plain')) || ''); }, true);
    box.addEventListener('keydown', ev => {
      if (!sel || (document.activeElement !== box)) return;
      if (ev.key === 'Escape') { clearRange(); return; }
      if (ev.key === 'Delete' || ev.key === 'Backspace') {
        // 12-18 대표: 여러 줄 선택 후 Del → 지우기. 글이 있으면 먼저 비우고, 이미 빈 칸이면(또는 Shift+Del) 그 줄을 통째로 지운다
        ev.preventDefault(); const n = norm(sel);
        let any = false; for (let r = n.r0; r <= n.r1; r++) for (let c = n.c0; c <= n.c1; c++) if (rows[r] && rows[r][COLS[c]]) any = true;
        if (any && !ev.shiftKey) { clearCells(); paintSel(); return; }
        const keep = rows.filter((r, i) => i < n.r0 || i > n.r1 || (!ev.shiftKey && (r.s || r.t)));
        const gone = rows.length - keep.length; rows = keep.length ? keep : [{ s: '', t: '' }];
        const at = Math.min(n.r0, rows.length - 1); sel = { ar: at, ac: n.c0, br: at, bc: n.c0 };
        render(); push(); paintSel(); box.focus({ preventScroll: true }); if (gone) toastx(gone + '줄 지웠습니다');
        return;
      }
      if (ev.key === 'Enter' || ev.key === 'F2') { ev.preventDefault(); const n = norm(sel); clearRange(); focusAt(n.r0, COLS[n.c0], 'end'); return; }
      if (/^Arrow/.test(ev.key)) { ev.preventDefault(); const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key];
        const br = Math.max(0, Math.min(rows.length - 1, sel.br + d[0])), bc = Math.max(0, Math.min(1, sel.bc + d[1]));
        if (ev.shiftKey) { sel.br = br; sel.bc = bc; } else sel = { ar: br, ac: bc, br, bc }; paintSel(); return; }
      if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {   // 바로 입력하면 첫 칸을 새 글로
        const n = norm(sel); clearRange(); rows[n.r0][COLS[n.c0]] = ''; render(); push(); focusAt(n.r0, COLS[n.c0], 0);
      }
    });
    // 한 칸 편집 중 Shift+↓/↑ 로 칸 밖까지 넓히면 여러 칸 선택
    tb.addEventListener('keydown', ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA' || !ev.shiftKey || ev.isComposing) return;
      const p = cellPos(el); if (!p) return;
      const atEnd = el.selectionEnd === el.value.length, atStart = el.selectionStart === 0;
      if (ev.key === 'ArrowDown' && atEnd && p.r < rows.length - 1) { ev.preventDefault(); startRange(p, { r: p.r + 1, c: p.c }); }
      else if (ev.key === 'ArrowUp' && atStart && p.r > 0) { ev.preventDefault(); startRange(p, { r: p.r - 1, c: p.c }); }
      else if (ev.key === 'ArrowRight' && atEnd && p.c === 0) { ev.preventDefault(); startRange(p, { r: p.r, c: 1 }); }
      else if (ev.key === 'ArrowLeft' && atStart && p.c === 1) { ev.preventDefault(); startRange(p, { r: p.r, c: 0 }); }
    }, true);
    addB.onclick = () => { rows.push({ s: '', t: '' }); render(); focusAt(rows.length - 1, 't', 0); };
    rawB.onclick = () => {
      if (mode === 'table') { mode = 'raw'; box.style.display = 'none'; addB.style.display = 'none'; ta.classList.remove('kjst-hid'); rawB.textContent = '▦ 표로 보기'; ta.focus(); }
      else { mode = 'table'; rows = parse(ta.value); last = ta.value; render(); box.style.display = ''; addB.style.display = ''; ta.classList.add('kjst-hid'); rawB.textContent = '📄 글로 보기'; }
    };
    // 바깥에서 대본이 바뀌면(AI 대본 쓰기·되돌리기 등) 표를 다시 그린다
    ta.addEventListener('input', () => { if (own || mode !== 'table') return; rows = parse(ta.value); last = ta.value; render(); });
    const iv = setInterval(() => {
      if (!document.body.contains(ta)) { clearInterval(iv); return; }
      if (mode === 'table' && ta.value !== last && !box.contains(document.activeElement)) { rows = parse(ta.value); last = ta.value; render(); }
    }, 700);
    render();
  }
  setInterval(() => { const ta = document.getElementById('f-script'); if (ta && !ta.dataset.kjst) mount(ta); }, 400);
})();
