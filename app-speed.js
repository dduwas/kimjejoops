'use strict';
// 12-14 대표 「김제조운영 반응이 너무 느리다」 — 버튼을 누르면 서버 저장 + 전체 다시 받기(7가지 표)가 끝나야 화면이 바뀌었다.
//  ① 카드(contents) 수정·삭제는 누르는 즉시 화면에 먼저 반영하고(낙관적 반영), 저장은 뒤에서 한다. 실패하면 서버 값으로 되돌린다.
//  ② 다시 받기(refresh)는 카드만 매번, 팀·채널·할 일·회의·설정 같은 잘 안 바뀌는 표는 60초에 한 번(그 화면을 보고 있을 때는 매번).
(function () {
  if (window.__kjSpeed) return; window.__kjSpeed = true;
  let rq = 0;
  const paint = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; try { render(); } catch (e) {} }); };
  window.kjPaint = paint;

  // ① 낙관적 반영
  try {
    const _from = sb.from.bind(sb);
    sb.from = function (t) {
      const q = _from(t);
      if (t !== 'contents') return q;
      const wrap = (b, onIds) => {
        if (!b || b.__kjw) return b; b.__kjw = 1;
        const _eq = b.eq && b.eq.bind(b), _in = b.in && b.in.bind(b);
        if (_eq) b.eq = function (col, val) { if (col === 'id') onIds([val]); return _eq(col, val); };
        if (_in) b.in = function (col, vals) { if (col === 'id') onIds(vals || []); return _in(col, vals); };
        // 실패하면 서버 값으로 되돌림
        const _then = b.then && b.then.bind(b);
        if (_then) b.then = function (ok, bad) { return _then(r => { if (r && r.error) { try { refresh(); } catch (e) {} } return ok ? ok(r) : r; }, bad); };
        return b;
      };
      const _up = q.update && q.update.bind(q);
      if (_up) q.update = function (patch, opts) {
        return wrap(_up(patch, opts), ids => {
          try { let hit = 0;
            ids.forEach(id => { const c = cards.find(x => x.id === id); if (c) { Object.assign(c, patch); hit++; } });
            if (hit) paint(); } catch (e) {}
        });
      };
      const _del = q.delete && q.delete.bind(q);
      if (_del) q.delete = function (opts) {
        return wrap(_del(opts), ids => { try { const s = new Set(ids); const n = cards.length; cards = cards.filter(c => !s.has(c.id)); if (cards.length !== n) paint(); } catch (e) {} });
      };
      return q;
    };
  } catch (e) { console.warn('kj speed ①', e); }

  // ② 가벼운 다시 받기
  try {
    let auxAt = 0, setAt = 0;
    const AUXV = ['team', 'todo', 'meetings', 'settings', 'insight'];
    refresh = async function () {
      const now = Date.now();
      const cur = (document.querySelector('nav button.on') || {}).dataset || {};
      const reviewOn = !$('#view-review').classList.contains('hide');
      const postsOn = !$('#view-posts').classList.contains('hide');
      const aux = !auxAt || now - auxAt > 60000 || AUXV.includes(cur.view);
      const [c, p, m, ch, td, mt, po] = await Promise.all([
        loadContents(),
        aux ? sb.from('profiles').select('*').order('created_at', { ascending: false }) : null,
        aux ? sb.from('moats').select('*').order('sort_order', { ascending: true }) : null,
        aux ? sb.from('channels').select('*').order('sort_order', { ascending: true }) : null,
        aux ? sb.from('todos').select('*').order('created_at', { ascending: false }) : null,
        aux ? sb.from('meetings').select('*').order('met_on', { ascending: false }) : null,
        (postsOn || !_poAt || now - _poAt > 300000) ? sb.from('posts').select('*').order('updated_at', { ascending: false }) : null
      ]);
      cards = c;
      if (aux) { team = (p && p.data) || team; moats = (m && m.data) || moats; channels = (ch && ch.data) || channels; todos = (td && td.data) || todos; meetings = (mt && mt.data) || meetings; auxAt = now; }
      if (po && !po.error) { posts = po.data || []; _poAt = now; }
      const jobs = [];
      if (!setAt || now - setAt > 60000 || cur.view === 'settings') { jobs.push(loadSettings()); setAt = now; }
      if (reviewOn || !_rvAt) { jobs.push(loadReview()); _rvAt = now; }
      await Promise.all(jobs);
      render();
    };
  } catch (e) { console.warn('kj speed ②', e); }
})();

/* v2 12-14 드랍·게시일정 — 큰 표/달력 때문에 화면 배치가 느렸다. 보이는 양만 줄인다(데이터는 그대로) */
(function(){
  if (window.__kjSpeed2) return; window.__kjSpeed2 = 1;
  var st = document.createElement('style');
  st.textContent = '#drop-list tr.kjx{display:none}#drop-list.kjall tr.kjx{display:table-row}' +
    '.calgrid .cell .kjx{display:none}.calgrid .cell.kjopen .kjx{display:block}' +
    '.kjmore{display:block;margin:2px 0 0;padding:1px 4px;font-size:11.5px;color:var(--accent,#2E7BE4);background:none;border:0;cursor:pointer;text-align:left}' +
    '.kjdmore{margin:10px 0;padding:8px 14px;border:1px solid var(--line,#dde5f0);border-radius:8px;background:var(--card,#fff);cursor:pointer;font-weight:600}';
  document.head.appendChild(st);
  var DROP_N = 40, CELL_N = 4, dropAll = false, openDays = new Set();

  function wrapDrops(){
    var o = window.renderDrops; if (typeof o !== 'function' || o.__kj) return !!(o && o.__kj);
    var f = function(){
      var r = o.apply(this, arguments);
      try {
        var box = document.getElementById('drop-list'); if (!box) return r;
        var trs = box.querySelectorAll('tr'), n = trs.length - 1;   // 첫 줄은 제목
        if (n > DROP_N) {
          for (var i = DROP_N + 1; i < trs.length; i++) trs[i].classList.add('kjx');
          box.classList.toggle('kjall', dropAll);
          if (!dropAll) {
            var b = document.createElement('button'); b.className = 'kjdmore';
            b.textContent = '더 보기 (' + (n - DROP_N) + '개 더 · 전체 ' + n + '개)';
            b.onclick = function(){ dropAll = true; box.classList.add('kjall'); b.remove(); };
            var tb = box.querySelector('table'); tb && tb.after(b);
          }
        }
      } catch (e) {}
      return r;
    };
    f.__kj = 1; window.renderDrops = f; try { renderDrops = f; } catch (e) {}
    return true;
  }
  function wrapCal(){
    var o = window.renderCalendar; if (typeof o !== 'function' || o.__kj) return !!(o && o.__kj);
    var f = function(){
      var r = o.apply(this, arguments);
      try {
        document.querySelectorAll('.calgrid .cell[data-day]').forEach(function(c){
          var evs = Array.prototype.filter.call(c.children, function(x){ return !x.classList.contains('cell-d') && !x.classList.contains('kjmore'); });
          if (evs.length <= CELL_N + 1) return;
          for (var i = CELL_N; i < evs.length; i++) evs[i].classList.add('kjx');
          var day = c.dataset.day; if (openDays.has(day)) c.classList.add('kjopen');
          var b = document.createElement('button'); b.className = 'kjmore'; b.type = 'button';
          var lab = function(){ return c.classList.contains('kjopen') ? '접기' : '+' + (evs.length - CELL_N) + '개 더'; };
          b.textContent = lab();
          b.onclick = function(e){ e.stopPropagation(); c.classList.toggle('kjopen');
            c.classList.contains('kjopen') ? openDays.add(day) : openDays.delete(day); b.textContent = lab(); };
          c.appendChild(b);
        });
      } catch (e) {}
      return r;
    };
    f.__kj = 1; window.renderCalendar = f; try { renderCalendar = f; } catch (e) {}
    return true;
  }
  var tries = 0;
  (function tick(){ var a = wrapDrops(), b = wrapCal(); if ((!a || !b) && ++tries < 100) setTimeout(tick, 100); })();
})();

/* v3 12-14 게시 일정 — 느린 진짜 원인은 달력 아래 「날짜 미정」 표(1천 개 넘는 요소). 앞부분만 보이고 나머지는 펼쳐서 본다 */
(function(){
  if (window.__kjSpeed3) return; window.__kjSpeed3 = 1;
  var st = document.createElement('style');
  st.textContent = '#schedule-body table tr.kjx{display:none}#schedule-body table.kjall tr.kjx{display:table-row}';
  document.head.appendChild(st);
  var opened = {};
  function trim(key, N){
    try {
      document.querySelectorAll('#schedule-body > table').forEach(function(tb){
        var trs = tb.querySelectorAll(':scope > tbody > tr, :scope > tr'); var n = trs.length - 1;
        if (n <= N) return;
        for (var i = N + 1; i < trs.length; i++) trs[i].classList.add('kjx');
        if (opened[key]) { tb.classList.add('kjall'); return; }
        var b = document.createElement('button'); b.className = 'kjdmore'; b.type = 'button';
        b.textContent = '더 보기 (' + (n - N) + '개 더 · 전체 ' + n + '개)';
        b.onclick = function(){ opened[key] = 1; tb.classList.add('kjall'); b.remove(); };
        tb.after(b);
      });
    } catch (e) {}
  }
  function wrap(name, key, N){
    var o = window[name]; if (typeof o !== 'function') return false; if (o.__kj3) return true;
    var f = function(){ var r = o.apply(this, arguments); trim(key, N); return r; };
    f.__kj3 = 1; f.__kj = o.__kj; window[name] = f; return true;
  }
  var tries = 0;
  (function tick(){
    var a = window.renderCalendar && window.renderCalendar.__kj ? wrap('renderCalendar', 'nodate', 15) : false;
    var b = wrap('renderScheduleTable', 'table', 60);
    if ((!a || !b) && ++tries < 100) setTimeout(tick, 100);
  })();
})();
