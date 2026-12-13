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
