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
    '.kjst-hid{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;min-height:0!important;opacity:0!important;pointer-events:none!important}'
  ].join('\n'); document.head.appendChild(s); };

  function mount(ta) {
    if (!ta || ta.dataset.kjst) return; ta.dataset.kjst = '1'; css();
    let rows = parse(ta.value), own = false, last = ta.value, mode = 'table';
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="kjst"><table><colgroup><col style="width:30px"><col style="width:34%"><col><col style="width:26px"></colgroup><thead><tr><th></th><th>장면 / 효과</th><th>대본</th><th></th></tr></thead><tbody></tbody></table></div>' +
      '<div class="kjst-bar"><button type="button" data-a="add">＋ 줄 추가</button><span>Enter = 다음 줄 · 빈 줄에서 Backspace = 줄 지우기 · 엑셀 표 붙여넣기 가능</span><span class="sp"></span><span class="cnt"></span><button type="button" data-a="raw">📄 글로 보기</button></div>';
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
      requestAnimationFrame(fitAll); setTimeout(fitAll, 250); setTimeout(fitAll, 900);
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
        if (i > 0 && !r[o]) { ev.preventDefault(); const pl = rows[i - 1][c].length; rows[i - 1][c] += r[c]; rows.splice(i, 1); render(); push(); focusAt(i - 1, c, pl); return; }
      }
      if (ev.key === 'ArrowUp' && ss === se && el.value.lastIndexOf('\n', ss - 1) < 0 && i > 0) {
        const up = cell(i - 1, c); if (up && (ss === 0 || el.scrollHeight <= 40)) { ev.preventDefault(); focusAt(i - 1, c, Math.min(ss, up.value.length)); return; }
      }
      if (ev.key === 'ArrowDown' && ss === se && i < rows.length - 1 && (ss === el.value.length || el.scrollHeight <= 40)) { ev.preventDefault(); focusAt(i + 1, c, Math.min(ss, rows[i + 1][c].length)); return; }
    });
    tb.addEventListener('paste', ev => {
      const el = ev.target; if (el.tagName !== 'TEXTAREA') return;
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
