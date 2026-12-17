'use strict';
/* 12-17 김제조 웍스 대화(스레드) — 카드 옆 대화창 · 답글 · @멘션 · 반응 · 대화 속 단계 변경 · 촬영 대표 승인 · 💬 멘션 모아보기
   표: kj_msgs / kj_msg_reacts / kj_msg_reads (Supabase). 어디에나 붙일 수 있게 kjChat.mount(type, id, title) 로 만든다. */
window.__kjChat = 1;
(function () {
  const EMO = ['✅', '👀', '🔁', '👍'];
  // 김제조 웍스의 me·team·cards·sb·STAGES 는 let/const 전역이라 window 에 없다 → 이름으로 직접 읽는다
  const ME = () => (typeof me !== 'undefined' ? me : null), TEAM = () => (typeof team !== 'undefined' ? team : []), CARDS = () => (typeof cards !== 'undefined' ? cards : []), STG = () => (typeof STAGES !== 'undefined' ? STAGES : []), SK = s => (typeof stageKo === 'function' ? stageKo(s) : s);
  const S = { side: null, type: '', id: '', title: '', thread: null, msgs: [], reacts: {}, sum: {}, reads: {}, inboxAt: null, inbox: [], ch: null };
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const meId = () => S.uid || (ME() && ME().id) || null;   // 16:10 작성자는 실제 로그인 계정(kj_whoami) 기준
  const people = () => TEAM().filter(t => t.status === 'approved' && t.role !== 'partner' && t.name && t.name !== '직원 공용');
  const nm = id => { const t = TEAM().find(x => x.id === id); return t ? (t.name || t.email || '') : (id ? '?' : '자동'); };
  const masterId = () => { const t = TEAM().find(x => x.role === 'master'); return t && t.id; };
  const isMaster = () => meId() && meId() === masterId();
  const tm = s => { const d = new Date(s), n = new Date(); const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return d.toDateString() === n.toDateString() ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm; };
  const COLORS = ['#3b6ea5', '#8a5a9e', '#4f8a5c', '#b8641f', '#2f7f86', '#a5485a', '#5f6b8a'];
  const col = id => { let h = 0; for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
  const body = t => H(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/@([가-힣A-Za-z]{2,10})/g, (m, n) => people().some(p => p.name === n) ? `<b class="kjc-at">@${n}</b>` : m).replace(/\n/g, '<br>');
  const GATE_FROM = ['아이디어', '자료조사', '대본'], GATE_TO = ['촬영', '편집', '검수·승인', '게시예정', '게시완료'];

  const css = `
.kjc-side{position:fixed;top:var(--hh,56px);right:0;bottom:0;width:400px;max-width:100vw;background:#fff;border-left:1px solid #dfe3ea;z-index:60;display:flex;flex-direction:column;font-size:13.5px;box-shadow:-6px 0 18px rgba(8,32,74,.08)}
.kjc-side.hidden-m{display:none}
body.kjc-open .scrim .drawer{padding-right:400px;box-sizing:border-box}
.kjc-hd{padding:12px 14px 10px;border-bottom:1px solid #e6e9ef;display:flex;flex-direction:column;gap:8px}
.kjc-hd1{display:flex;align-items:center;gap:8px}.kjc-hd1 b{flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kjc-x{border:0;background:#eef1f6;border-radius:6px;padding:6px 10px;cursor:pointer}
.kjc-stg{display:flex;flex-wrap:wrap;gap:4px}.kjc-stg button{border:1px solid #d6dbe4;background:#fff;border-radius:14px;padding:4px 9px;font-size:12px;cursor:pointer}
.kjc-stg button.on{background:#0b2a5b;color:#fff;border-color:#0b2a5b}.kjc-stg button.lock{border-style:dashed}
.kjc-list{flex:1;overflow-y:auto;padding:8px 14px}
.kjc-m{display:flex;gap:9px;padding:8px 0;border-radius:8px}.kjc-m.hl{background:#fff7e6}
.kjc-av{width:32px;height:32px;border-radius:8px;color:#fff;display:grid;place-items:center;font-weight:700;font-size:11.5px;flex:none;letter-spacing:-.04em}
.kjc-mb{min-width:0;flex:1}.kjc-mb .nm{font-weight:700}.kjc-mb .t{color:#8a93a3;font-size:11.5px;margin-left:6px}
.kjc-tx{line-height:1.6;word-break:break-word;margin-top:2px}.kjc-at{color:#1d5fb8;background:#e8f0fb;border-radius:4px;padding:0 2px;font-weight:600}
.kjc-acts{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;align-items:center}
.kjc-r{border:1px solid #dfe3ea;background:#f6f7f9;border-radius:12px;padding:2px 8px;font-size:12px;cursor:pointer}
.kjc-r.on{background:#e3eefc;border-color:#1d5fb8}
.kjc-add{opacity:.35;border:0;background:none;cursor:pointer;font-size:13px;padding:2px 3px}.kjc-m:hover .kjc-add{opacity:1}
.kjc-rep{border:0;background:none;color:#1d5fb8;cursor:pointer;font-size:12px;font-weight:600;padding:2px 4px}
.kjc-sys{color:#8a93a3;font-size:12px;padding:4px 0 4px 39px}
.kjc-ap{border:1px solid #f0c48a;background:#fff8ee;border-radius:10px;padding:10px 12px;margin:6px 0}
.kjc-ap .b{font-weight:700;color:#9a5a12}.kjc-ap button{margin-top:6px;border:0;background:#0b2a5b;color:#fff;border-radius:7px;padding:7px 12px;cursor:pointer;font-weight:700}
.kjc-ft{border-top:1px solid #e6e9ef;padding:10px 14px;position:relative}
.kjc-ft textarea{width:100%;box-sizing:border-box;min-height:58px;max-height:180px;border:1px solid #cfd5df;border-radius:8px;padding:9px;font:inherit;resize:vertical}
.kjc-ft .row{display:flex;gap:8px;align-items:center;margin-top:6px}.kjc-ft .row span{flex:1;color:#8a93a3;font-size:11.5px}
.kjc-ft .send{border:0;background:#0b2a5b;color:#fff;border-radius:7px;padding:7px 14px;font-weight:700;cursor:pointer}
.kjc-pick{position:absolute;bottom:100%;left:14px;background:#fff;border:1px solid #d6dbe4;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.12);max-height:200px;overflow:auto;z-index:2}
.kjc-pick button{display:block;width:100%;text-align:left;border:0;background:none;padding:7px 12px;cursor:pointer}.kjc-pick button:hover,.kjc-pick button.on{background:#eef3fb}
.kjc-th{background:#f7f9fc;border-bottom:1px solid #e6e9ef;padding:8px 14px;display:flex;align-items:center;gap:8px;font-weight:700}
.kjc-th button{border:0;background:#e6ebf3;border-radius:6px;padding:4px 9px;cursor:pointer}
.kjc-badge{display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#55607a;background:#eef1f6;border-radius:9px;padding:1px 6px;margin-left:4px;vertical-align:middle}
.kjc-badge.new{background:#fde7cf;color:#9a5a12;font-weight:700}
.kjc-fab{display:none}
.kjc-ib{position:fixed;top:var(--hh,56px);right:0;bottom:0;width:420px;max-width:100vw;background:#fff;z-index:61;border-left:1px solid #dfe3ea;display:flex;flex-direction:column;box-shadow:-6px 0 18px rgba(8,32,74,.12)}
.kjc-ib .it{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #eef0f4;background:#fff;padding:11px 14px;cursor:pointer;font-size:13px}
.kjc-ib .it.new{background:#fffaf0}.kjc-ib .it .k{font-size:11.5px;font-weight:700;color:#1d5fb8}.kjc-ib .it .w{font-size:11.5px;color:#8a93a3;margin-top:3px}
@media (max-width:1100px){body.kjc-open .scrim .drawer{padding-right:0}.kjc-side{width:100vw}.kjc-side:not(.show-m){display:none}
 .kjc-fab{display:block;position:fixed;right:16px;bottom:88px;z-index:62;border:0;background:#0b2a5b;color:#fff;border-radius:22px;padding:11px 16px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.2);cursor:pointer}
 .kjc-x.m{display:inline-block}.kjc-side.show-m~.kjc-fab{display:none}}
@media (min-width:1101px){.kjc-x.m{display:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- 데이터 ---------- */
  async function loadTarget(type, id) {
    const r = await sb.from('kj_msgs').select('*').eq('target_type', type).eq('target_id', String(id)).eq('deleted', false).order('created_at', { ascending: true }).limit(1000);
    const msgs = r.data || [], ids = msgs.map(m => m.id), rx = {};
    if (ids.length) { const rr = await sb.from('kj_msg_reacts').select('*').in('msg_id', ids); (rr.data || []).forEach(x => (rx[x.msg_id] = rx[x.msg_id] || []).push(x)); }
    if (type !== S.type || String(id) !== S.id) return false;   // 그 사이 다른 카드를 열었으면 버린다
    S.msgs = msgs; S.reacts = rx; return true;
  }
  async function markRead(type, id) {
    if (!meId()) return; const now = new Date().toISOString();
    S.reads[type + ':' + id] = now;
    await sb.rpc('kj_mark_read', { p_type: type, p_id: String(id) });
    decorate();
  }
  async function loadSummary() {
    if (!meId()) return;
    const [a, b] = await Promise.all([
      sb.from('kj_msgs').select('target_type,target_id,author,created_at,kind').neq('kind', 'system').eq('deleted', false).order('created_at', { ascending: false }).limit(3000),
      sb.from('kj_msg_reads').select('*').eq('user_id', meId())]);
    S.sum = {}; (a.data || []).forEach(m => { const k = m.target_type + ':' + m.target_id; const s = S.sum[k] = S.sum[k] || { n: 0, last: null };
      s.n++; if (m.author !== meId() && (!s.last || m.created_at > s.last)) s.last = m.created_at; });
    (b.data || []).forEach(r => { S.reads[r.target_type + ':' + r.target_id] = r.read_at; });
    S.inboxAt = S.reads['inbox:me'] || null;
    decorate(); loadInbox();
  }

  /* ---------- 카드 배지 ---------- */
  function decorate() {
    document.querySelectorAll('.card[data-id]').forEach(el => {
      const k = 'content:' + el.dataset.id, s = S.sum[k]; let b = el.querySelector(':scope .kjc-badge');
      if (!s || !s.n) { if (b) b.remove(); return; }
      const unread = s.last && (!S.reads[k] || s.last > S.reads[k]);
      if (!b) { b = document.createElement('span'); b.className = 'kjc-badge'; (el.querySelector('.ttl,.title,h4,b,strong') || el).appendChild(b); }
      b.className = 'kjc-badge' + (unread ? ' new' : ''); b.textContent = '💬 ' + s.n + (unread ? ' •' : '');
    });
  }
  let decoT = 0; new MutationObserver(() => { clearTimeout(decoT); decoT = setTimeout(decorate, 120); }).observe(document.body, { childList: true, subtree: true });

  /* ---------- 대화창 ---------- */
  function close() { if (S.side) S.side.remove(); S.side = null; S.thread = null; document.body.classList.remove('kjc-open'); const f = document.querySelector('.kjc-fab'); if (f) f.remove(); }
  async function mount(type, id, title, opt) {
    opt = opt || {}; close();
    S.type = type; S.id = String(id); S.title = title || ''; S.thread = opt.thread || null; S.hl = opt.hl || null;
    const side = document.createElement('aside'); side.className = 'kjc-side'; side.setAttribute('aria-label', '대화');
    side.innerHTML = '<div class="kjc-hd"><div class="kjc-hd1"><b>💬 ' + H(S.title || '대화') + '</b><button class="kjc-x m" data-x>닫기</button></div><div class="kjc-stg"></div></div><div class="kjc-tb"></div><div class="kjc-list"><div class="u-muted" style="padding:20px 0">불러오는 중…</div></div><div class="kjc-ft"></div>';
    document.body.appendChild(side); S.side = side; document.body.classList.add('kjc-open');
    side.querySelector('[data-x]').onclick = () => side.classList.remove('show-m');
    const fab = document.createElement('button'); fab.className = 'kjc-fab'; fab.textContent = '💬 대화'; fab.onclick = () => side.classList.add('show-m'); document.body.appendChild(fab);
    if (opt.thread || opt.hl) side.classList.add('show-m');
    if (await loadTarget(type, id)) render(); markRead(type, id);
  }
  function stageRow() {
    const box = S.side && S.side.querySelector('.kjc-stg'); if (!box) return;
    if (S.type !== 'content') { box.innerHTML = ''; return; }
    const c = CARDS().find(x => String(x.id) === S.id) || {};
    const cur = c.stage || ($('#f-stage') && $('#f-stage').value) || '';
    const lockOn = !isMaster() && !c.shoot_ok_at && GATE_FROM.includes(cur);
    box.innerHTML = STG().map(s => `<button data-s="${H(s)}" class="${s === cur ? 'on' : ''}${lockOn && GATE_TO.includes(s) ? ' lock' : ''}" title="${lockOn && GATE_TO.includes(s) ? '대표 승인 필요' : ''}">${H(SK(s))}${lockOn && GATE_TO.includes(s) ? ' 🔒' : ''}</button>`).join('');
    box.querySelectorAll('button[data-s]').forEach(b => b.onclick = () => setStage(b.dataset.s, cur, c));
  }
  async function setStage(to, cur, c) {
    if (to === cur) return;
    if (!isMaster() && !c.shoot_ok_at && GATE_FROM.includes(cur) && GATE_TO.includes(to)) {
      const pend = S.msgs.find(m => m.kind === 'approval' && !(m.meta || {}).approved_at);
      if (pend) return uiMsg('이미 승인 요청이 올라가 있습니다. 대표 승인을 기다려 주세요.');
      const mid = masterId();
      const r = await sb.rpc('kj_post', { p_type: 'content', p_id: S.id, p_parent: null, p_kind: 'approval', p_body: '@김주성 「' + SK(to) + '」 단계로 넘겨도 될까요? 승인 부탁드립니다.', p_mentions: mid ? [mid] : [], p_meta: { to, from: cur, title: S.title } });
      if (r.error) return uiMsg(r.error.message);
      return refreshNow();
    }
    const r = await sb.from('contents').update({ stage: to, updated_at: new Date().toISOString() }).eq('id', S.id);
    if (r.error) return uiMsg(r.error.message.replace(/^.*?:\s*/, ''));
    if (c) c.stage = to;
    const fs = document.getElementById('f-stage'); if (fs) { fs.value = to; document.querySelectorAll('#f-stage-g button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === to)); }
    refreshNow(); if (typeof refresh === 'function') setTimeout(() => { try { refresh(); } catch (e) {} }, 300);
  }
  const uiMsg = m => { if (typeof uiAlert === 'function') uiAlert(m); else console.warn(m); };
  let rfT = 0, rfP = null;
  function refreshNow() { if (!S.side) return Promise.resolve(); clearTimeout(rfT);   // 실시간 알림이 몰려도 한 번만 다시 그린다
    return rfP = new Promise(res => { rfT = setTimeout(async () => { if (S.side && await loadTarget(S.type, S.id)) render(); res(); }, 150); }); }

  function msgHtml(m, inThread) {
    if (m.kind === 'system') return `<div class="kjc-sys">${H(nm(m.author))} · 단계 ${H(m.body)} · ${tm(m.created_at)}</div>`;
    const rs = S.reacts[m.id] || [], grp = {};
    rs.forEach(r => (grp[r.emoji] = grp[r.emoji] || []).push(r.user_id));
    const chips = Object.keys(grp).map(e => `<button class="kjc-r${grp[e].includes(meId()) ? ' on' : ''}" data-re="${m.id}" data-e="${e}" title="${H(grp[e].map(nm).join(', '))}">${e} ${grp[e].length}</button>`).join('');
    const adds = EMO.filter(e => !grp[e]).map(e => `<button class="kjc-add" data-re="${m.id}" data-e="${e}" aria-label="${e} 반응">${e}</button>`).join('');
    const reps = inThread ? 0 : S.msgs.filter(x => x.parent_id === m.id).length;
    const rep = inThread ? '' : `<button class="kjc-rep" data-th="${m.id}">${reps ? '답글 ' + reps : '답글'}</button>`;
    let ap = '';
    if (m.kind === 'approval') {
      const mt = m.meta || {};
      ap = mt.approved_at ? `<div class="kjc-ap"><div class="b">✅ 대표 승인 · ${H(nm(mt.approved_by))} ${tm(mt.approved_at)}</div></div>`
        : `<div class="kjc-ap"><div class="b">⏳ 촬영 승인 요청 (${H(mt.from || '')} → ${H(mt.to || '촬영')})</div>${isMaster() ? `<button data-ok="${m.id}">✅ 승인하고 넘기기</button>` : '<div class="u-muted" style="font-size:12px;margin-top:4px">김주성 대표 승인 대기 중</div>'}</div>`;
    }
    return `<div class="kjc-m${S.hl === m.id ? ' hl' : ''}" id="kjcm-${m.id}"><div class="kjc-av" style="background:${col(m.author)}">${H((nm(m.author) || '?').replace(/\s.*$/,'').slice(-2))}</div>
      <div class="kjc-mb"><div><span class="nm">${H(nm(m.author))}</span><span class="t">${tm(m.created_at)}${m.edited_at ? ' (수정됨)' : ''}</span></div>
      <div class="kjc-tx">${body(m.body)}</div>${ap}<div class="kjc-acts">${chips}${adds}${rep}</div></div></div>`;
  }
  function render() {
    if (!S.side) return; stageRow();
    const list = S.side.querySelector('.kjc-list'), tb = S.side.querySelector('.kjc-tb');
    let items;
    if (S.thread) {
      const p = S.msgs.find(m => m.id === S.thread);
      tb.innerHTML = '<div class="kjc-th"><button data-back>← 대화</button>스레드</div>';
      tb.querySelector('[data-back]').onclick = () => { S.thread = null; render(); };
      items = p ? [msgHtml(p, true), `<div class="kjc-sys" style="padding-left:0">답글 ${S.msgs.filter(x => x.parent_id === p.id).length}개</div>`, ...S.msgs.filter(x => x.parent_id === p.id).map(m => msgHtml(m, true))] : ['<div class="u-muted">원글이 없습니다</div>'];
    } else {
      tb.innerHTML = '';
      const top = S.msgs.filter(m => !m.parent_id);
      items = top.length ? top.map(m => msgHtml(m)) : ['<div class="u-muted" style="padding:24px 0;line-height:1.7">아직 대화가 없습니다.<br>피드백·질문을 남기고 @이름으로 사람을 불러 보세요.</div>'];
    }
    list.innerHTML = items.join('');
    list.querySelectorAll('[data-re]').forEach(b => b.onclick = () => react(b.dataset.re, b.dataset.e));
    list.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { S.thread = b.dataset.th; render(); });
    list.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await sb.rpc('kj_approve_shoot', { p_msg: b.dataset.ok });
      if (r.error) { b.disabled = false; return uiMsg(r.error.message); } const c = CARDS().find(x => String(x.id) === S.id); if (c) { c.stage = '촬영'; c.shoot_ok_at = new Date().toISOString(); }
      const fs = document.getElementById('f-stage'); if (fs && c) { fs.value = c.stage; document.querySelectorAll('#f-stage-g button[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === c.stage)); }
      refreshNow(); if (typeof refresh === 'function') setTimeout(() => { try { refresh(); } catch (e) {} }, 300); });
    if (S.hl) { const el = document.getElementById('kjcm-' + S.hl); if (el) el.scrollIntoView({ block: 'center' }); S.hl = null; } else list.scrollTop = list.scrollHeight;
    composer();
  }
  function composer() {
    const ft = S.side.querySelector('.kjc-ft');
    ft.innerHTML = `<label for="kjc-in" style="position:absolute;left:-9999px">${S.thread ? '답글' : '메시지'}</label><textarea id="kjc-in" placeholder="${S.thread ? '답글 쓰기…' : '피드백·질문 쓰기… @이름으로 부르기'}"></textarea>
      <div class="row"><span>Enter 보내기 · Shift+Enter 줄바꿈 · @ 사람 부르기</span><button class="send">보내기</button></div>`;
    const ta = ft.querySelector('textarea'); let pick = null, pi = 0, cand = [];
    const closePick = () => { if (pick) pick.remove(); pick = null; };
    const atQuery = () => { const v = ta.value.slice(0, ta.selectionStart); const m = v.match(/@([가-힣A-Za-z]{0,10})$/); return m ? m[1] : null; };
    const insert = n => { const pos = ta.selectionStart, v = ta.value, before = v.slice(0, pos).replace(/@([가-힣A-Za-z]{0,10})$/, '@' + n + ' '); ta.value = before + v.slice(pos); ta.selectionStart = ta.selectionEnd = before.length; closePick(); ta.focus(); };
    const showPick = () => { const q = atQuery(); if (q === null) return closePick(); cand = people().filter(p => p.name.includes(q)).slice(0, 8); if (!cand.length) return closePick();
      if (!pick) { pick = document.createElement('div'); pick.className = 'kjc-pick'; ft.appendChild(pick); } pi = Math.min(pi, cand.length - 1);
      pick.innerHTML = cand.map((p, i) => `<button type="button" data-n="${H(p.name)}" class="${i === pi ? 'on' : ''}">@${H(p.name)}</button>`).join('');
      pick.querySelectorAll('button').forEach(b => b.onmousedown = e => { e.preventDefault(); insert(b.dataset.n); }); };
    ta.addEventListener('input', () => { pi = 0; showPick(); });
    ta.addEventListener('keydown', e => {
      if (pick && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) { e.preventDefault();
        if (e.key === 'Escape') return closePick(); if (e.key === 'ArrowDown') pi = (pi + 1) % cand.length; else if (e.key === 'ArrowUp') pi = (pi + cand.length - 1) % cand.length; else return insert(cand[pi].name); return showPick(); }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    ft.querySelector('.send').onclick = send;
    async function send() {
      const t = ta.value.trim(); if (!t) return;
      const mentions = people().filter(p => t.includes('@' + p.name)).map(p => p.id);
      ta.disabled = true;
      const r = await sb.rpc('kj_post', { p_type: S.type, p_id: S.id, p_parent: S.thread || null, p_body: t, p_mentions: mentions, p_kind: 'msg', p_meta: { title: S.title } });
      ta.disabled = false; if (r.error) { if (/로그인|JWT|auth/i.test(r.error.message)) whoami(); return uiMsg(r.error.message); }
      ta.value = ''; await refreshNow(); markRead(S.type, S.id); setTimeout(() => { const x = S.side && S.side.querySelector('textarea'); if (x) x.focus(); }, 0);
    }
  }
  async function react(id, e) {
    const r = await sb.rpc('kj_react', { p_msg: id, p_emoji: e });
    if (r.error) return uiMsg(r.error.message); refreshNow();
  }

  /* ---------- 💬 멘션 모아보기 ---------- */
  async function loadInbox() {
    if (!meId()) return;
    const me_ = meId();
    const [a, mine] = await Promise.all([
      sb.from('kj_msgs').select('*').contains('mentions', [me_]).neq('author', me_).order('created_at', { ascending: false }).limit(150),
      sb.from('kj_msgs').select('id').eq('author', me_).order('created_at', { ascending: false }).limit(300)]);
    let items = (a.data || []).map(m => ({ m, k: m.kind === 'approval' ? '승인 요청' : '@멘션' }));
    const myIds = (mine.data || []).map(x => x.id);
    if (myIds.length) { const r = await sb.from('kj_msgs').select('*').in('parent_id', myIds.slice(0, 200)).neq('author', me_).order('created_at', { ascending: false }).limit(150);
      (r.data || []).forEach(m => { if (!items.some(x => x.m.id === m.id)) items.push({ m, k: '내 글에 답글' }); }); }
    if (isMaster()) { const r = await sb.from('kj_msgs').select('*').eq('kind', 'approval').order('created_at', { ascending: false }).limit(50);
      (r.data || []).filter(m => !(m.meta || {}).approved_at).forEach(m => { const x = items.find(i => i.m.id === m.id); if (x) x.k = '승인 요청'; else items.push({ m, k: '승인 요청' }); }); }
    items.sort((x, y) => y.m.created_at.localeCompare(x.m.created_at));
    S.inbox = items; navBadge();
  }
  function navBadge() {
    const nav = document.querySelector('header nav') || document.querySelector('nav'); if (!nav) return;
    let b = document.getElementById('kjc-nav');
    if (!b) { b = document.createElement('button'); b.id = 'kjc-nav'; b.type = 'button'; b.onclick = openInbox; const ref = nav.querySelector('button[data-view="board"]'); nav.insertBefore(b, ref ? ref : nav.firstChild); }
    const n = S.inbox.filter(i => !S.inboxAt || i.m.created_at > S.inboxAt).length;
    b.innerHTML = '💬 멘션' + (n ? `<span class="nbadge">${n}</span>` : '');
  }
  async function title(type, id) {
    if (type === 'content') { const c = CARDS().find(x => String(x.id) === String(id)); if (c) return c.title; const r = await sb.from('contents').select('title').eq('id', id).maybeSingle(); return (r.data && r.data.title) || '(카드)'; }
    return type;
  }
  async function openInbox() {
    let ib = document.querySelector('.kjc-ib'); if (ib) { ib.remove(); return; }
    ib = document.createElement('aside'); ib.className = 'kjc-ib'; ib.setAttribute('aria-label', '멘션 모아보기');
    ib.innerHTML = '<div class="kjc-hd"><div class="kjc-hd1"><b>💬 나를 부른 대화</b><button class="kjc-x" data-x>닫기</button></div><div class="u-muted" style="font-size:12px">@멘션 · 내 글에 달린 답글' + (isMaster() ? ' · 승인 요청' : '') + '</div></div><div class="kjc-list" style="padding:0"></div>';
    document.body.appendChild(ib); ib.querySelector('[data-x]').onclick = () => ib.remove();
    await loadInbox(); const seen = S.inboxAt; const titles = {};
    for (const i of S.inbox.slice(0, 120)) { const k = i.m.target_type + ':' + i.m.target_id; if (!(k in titles)) titles[k] = (i.m.meta && i.m.meta.title) || await title(i.m.target_type, i.m.target_id); }
    const L = ib.querySelector('.kjc-list');
    L.innerHTML = S.inbox.length ? S.inbox.slice(0, 120).map((i, n) => `<button class="it${!seen || i.m.created_at > seen ? ' new' : ''}" data-i="${n}"><div class="k">${H(i.k)}${i.k === '승인 요청' && (i.m.meta || {}).approved_at ? ' · 승인됨' : ''}</div><div>${H(nm(i.m.author))}: ${H(i.m.body).slice(0, 140)}</div><div class="w">${H(titles[i.m.target_type + ':' + i.m.target_id] || '')} · ${tm(i.m.created_at)}</div></button>`).join('')
      : '<div class="u-muted" style="padding:30px 16px">아직 나를 부른 대화가 없습니다.</div>';
    L.querySelectorAll('[data-i]').forEach(b => b.onclick = () => go(S.inbox[+b.dataset.i].m));
    S.inboxAt = new Date().toISOString(); S.reads['inbox:me'] = S.inboxAt;
    sb.rpc('kj_mark_read', { p_type: 'inbox', p_id: 'me' }).then(navBadge);
  }
  async function go(m) {
    const ib = document.querySelector('.kjc-ib'); if (ib) ib.remove();
    if (m.target_type === 'content') {
      let c = CARDS().find(x => String(x.id) === String(m.target_id));
      if (!c) { const r = await sb.from('contents').select('*').eq('id', m.target_id).maybeSingle(); c = r.data; }
      if (!c) return uiMsg('카드를 찾을 수 없습니다(삭제됐을 수 있음).');
      window.__kjcNext = { hl: m.id, parent: m.parent_id };
      openCard(c);
    } else mount(m.target_type, m.target_id, (m.meta && m.meta.title) || '', { thread: m.parent_id, hl: m.id });
  }

  /* ---------- 카드 열 때 붙이기 ---------- */
  function hook() {
    if (typeof window.openCard !== 'function' || window.openCard.__kjc) return false;
    const orig = window.openCard;
    const wrapped = function (c, preset) {
      const r = orig.apply(this, arguments);
      if (c && c.id) { const nx = window.__kjcNext || {}; window.__kjcNext = null; mount('content', c.id, c.title, { thread: nx.parent || null, hl: nx.hl || null }); }
      else close();
      return r;
    };
    wrapped.__kjc = 1; window.openCard = wrapped;
    try { openCard = wrapped; } catch (e) {}
    return true;
  }
  // 편집창이 닫히면 대화창도 닫는다
  new MutationObserver(() => { const dr = document.getElementById('drawer-root'); if (S.side && S.type === 'content' && dr && !dr.innerHTML.trim()) close(); })
    .observe(document.getElementById('drawer-root') || document.body, { childList: true });

  /* ---------- 실시간 ---------- */
  function live() {
    if (S.ch || typeof sb === 'undefined') return;
    S.ch = sb.channel('kjchat-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kj_msgs' }, p => {
        const m = p.new || {}; if (S.side && m.target_type === S.type && String(m.target_id) === S.id) { refreshNow().then(() => markRead(S.type, S.id)); }
        clearTimeout(S.sumT); S.sumT = setTimeout(loadSummary, 800); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kj_msg_reacts' }, () => { if (S.side) refreshNow(); })
      .subscribe();
  }

  async function whoami() { try { const r = await sb.rpc('kj_whoami'); const w = r.data || {}; S.uid = w.uid || null; S.whoErr = !w.uid;
      if (w.uid && ME() && ME().id && ME().id !== w.uid) console.warn('[kjChat] 화면 사용자와 로그인 계정이 다릅니다', ME().id, w.uid); } catch (e) {} }
  window.kjChat = { mount, close, openInbox, reload: loadSummary, whoami };
  let tries = 0;
  (function boot() {
    hook();
    if (ME() && ME().id && TEAM().length) { whoami().then(() => { live(); loadSummary(); }); setInterval(loadSummary, 120000); return; }
    if (++tries < 240) setTimeout(boot, 500);
  })();
})();
