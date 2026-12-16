'use strict';
/* 12-16 강민형: 생산 라인 카드에 대본 날짜 표시
   · 최초 작성일 — 담당팀 마크(솔 등)와 제목 사이에 [26.12.16]
   · 다른 날 대본을 다시 고쳤으면 — 카드 아래 「⇄ 단계·라인」「💡 아이디어로」 줄 오른쪽에 「26.12.18 업데이트 됨」
   · 날짜는 서버 기록(script_revs.at = 대본 저장 때 자동 판, contents.created_at)을 한국시간으로 바꿔 쓴다. 대본이 비어 있는 카드는 표시 안 함.
   · 12-15 09:56(KST) 일괄 기록은 기존 대본을 한꺼번에 첫 판으로 넣은 것이라 실제 작성일이 아니다 → 그런 카드는 카드를 만든 날을 최초 작성일로 쓴다.
   표시만 하고 제목·자료는 바꾸지 않는다. */
(function () {
  if (window.__kjDates) return; window.__kjDates = 1;
  const BACKFILL = Date.parse('2026-12-15T00:57:00Z');
  const fmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: '2-digit', month: '2-digit', day: '2-digit' });
  const day = t => { const p = {}; fmt.formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; }); return p.year + '.' + p.month + '.' + p.day; };

  const st = document.createElement('style');
  st.textContent = '.kjd-first{font-weight:500;color:var(--muted,#7a869a);font-size:.9em;margin-right:4px;white-space:nowrap}' +
    '.kjd-upd{float:right;font-size:11px;color:var(--muted,#7a869a);line-height:22px;white-space:nowrap}';
  document.head.appendChild(st);

  let revs = null, revAt = 0, loading = null;
  function loadRevs() {
    if (loading) return loading;
    loading = (async () => {
      const m = new Map(); let from = 0;
      for (;;) {
        const { data, error } = await sb.from('script_revs').select('content_id,at').order('at', { ascending: true }).range(from, from + 999);
        if (error) throw error;
        (data || []).forEach(r => {
          const t = Date.parse(r.at); let o = m.get(r.content_id);
          if (!o) m.set(r.content_id, o = { first: null, last: null, old: false });
          if (t < BACKFILL) o.old = true; else { if (o.first == null) o.first = t; o.last = t; }
        });
        if (!data || data.length < 1000) break;
        from += 1000;
      }
      revs = m; revAt = Date.now();
    })().catch(e => { window.console && console.warn('kj dates', e); }).finally(() => { loading = null; });
    return loading;
  }

  function datesOf(c) {
    if (!c || !String(c.script || '').trim()) return null;
    const o = revs.get(c.id);
    let first = null;
    if (o && !o.old && o.first != null) first = o.first;
    else if (c.created_at) first = Date.parse(c.created_at);
    if (first == null || isNaN(first)) return null;
    const f = day(first);
    const u = o && o.last != null && day(o.last) !== f ? day(o.last) : null;
    return { f, u };
  }

  function decorate() {
    if (!revs) return;
    const map = new Map(); (cards || []).forEach(c => map.set(c.id, c));
    document.querySelectorAll('#line .card[data-id]').forEach(el => {
      const d = datesOf(map.get(el.dataset.id));
      let a = el.querySelector('.kjd-first'), b = el.querySelector('.kjd-upd');
      if (!d) { if (a) a.remove(); if (b) b.remove(); return; }
      const h = el.querySelector('h4');
      if (h) {
        if (!a) { a = document.createElement('span'); a.className = 'kjd-first'; const tg = h.querySelector('.ttag'); if (tg) tg.after(a); else h.prepend(a); }
        a.textContent = '[' + d.f + ']'; a.title = '대본 최초 작성일(한국시간)';
      }
      const mv = el.querySelector('.cardmv');
      if (d.u && mv) {
        if (!b) { b = document.createElement('span'); b.className = 'kjd-upd'; mv.prepend(b); }
        b.textContent = d.u + ' 업데이트 됨'; b.title = '대본을 마지막으로 고친 날(한국시간)';
      } else if (b) b.remove();
    });
  }

  function stale() {
    if (!revs || Date.now() - revAt > 30000) return true;
    return (cards || []).some(c => c.script && c.updated_at && Date.parse(c.updated_at) > revAt);
  }

  const hook = () => {
    if (typeof window.renderBoard !== 'function' && typeof renderBoard !== 'function') return false;
    const _rb = renderBoard;
    if (_rb.__kjd) return true;
    renderBoard = function () {
      const r = _rb.apply(this, arguments);
      try { decorate(); if (stale()) loadRevs().then(decorate); } catch (e) { window.console && console.warn('kj dates', e); }
      return r;
    };
    renderBoard.__kjd = 1;
    return true;
  };
  if (!hook()) { const iv = setInterval(() => { if (hook()) clearInterval(iv); }, 300); setTimeout(() => clearInterval(iv), 20000); }
  loadRevs().then(decorate);
})();
