'use strict';
/* v1 (12-07 대표) 📚 운영노하우 — 팁이 되는 영상을 게시판으로 쌓고, 골라서 하나의 노하우 문서로 합친다.
   - 쌓기: 콘텐츠 후보·분석 대상(국내/영어권) 카드의 「📚 노하우」 버튼, 또는 여기서 링크로 직접 추가 → kj_knowhow(kind='item')
   - AI 요점: 넣는 순간 kj-anal 함수(kh_sum)가 캡션에서 바로 써먹을 팁 3~5줄 + 분류(기획·후킹/촬영·편집/알고리즘·성장/소통·팬/수익화·브랜딩/운영·도구)
   - 합치기: 여러 개 골라 「🧩 노하우로 합치기」 → kj-anal(kh_merge)가 원칙·체크리스트·김제조 적용점으로 묶은 문서(kind='doc'), 사람이 고쳐 저장 가능 */
const KH_TOPICS = ['기획·후킹', '촬영·편집', '알고리즘·성장', '소통·팬', '수익화·브랜딩', '운영·도구'];
let KH = [], khLoaded = false, khTab = 'board', khTopic = '', khQ = '', khSel = new Set(), khOpen = '', khBusy = false;
async function khLoad(){
  const { data, error } = await sb.from('kj_knowhow').select('*').eq('status', 'active').order('created_at', { ascending: false }).limit(800);
  if (error) { uiAlert(cleanErr(error.message)); return; }
  KH = data || []; khLoaded = true;
}
function khCss(){
  if (document.getElementById('kh-css')) return;
  const st = document.createElement('style'); st.id = 'kh-css';
  st.textContent = `.kh-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.kh-top input{padding:8px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:14px}
.kh-tabs{display:flex;gap:6px;margin:6px 0 10px}.kh-tabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 14px;font-size:14px;font-weight:700;cursor:pointer}.kh-tabs button.on{background:#111;color:#fff;border-color:#111}
.kh-list{border-top:1px solid var(--line)}.kh-row{display:grid;grid-template-columns:26px 64px minmax(0,1fr) 150px;gap:12px;padding:12px 4px;border-bottom:1px solid var(--line);align-items:start}
.kh-row.sel{background:#fff8f0}.kh-row img{width:64px;height:86px;object-fit:cover;border-radius:8px;background:#eee}.kh-noimg{width:64px;height:86px;border-radius:8px;background:#f1f1ef;display:flex;align-items:center;justify-content:center;font-size:22px}
.kh-t{font-weight:800;font-size:15px;line-height:1.4;cursor:pointer}.kh-m{font-size:12.5px;color:#777;margin-top:2px}.kh-tp{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:0 8px;font-size:11.5px;margin-right:6px;background:#fff}
.kh-tips{margin:6px 0 0;padding-left:18px;font-size:13.5px;line-height:1.6;color:#333}.kh-note{font-size:13px;background:#f7f7f5;border-radius:8px;padding:5px 9px;margin-top:6px}
.kh-r{text-align:right;font-size:12.5px;color:#555;display:flex;flex-direction:column;gap:4px;align-items:flex-end}.kh-r b{font-size:14px;color:#111}.kh-r .hot{color:#E8590C;font-weight:800}
.kh-x{grid-column:2 / -1;display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:14px;margin-top:6px}.kh-x pre{white-space:pre-wrap;font:inherit;font-size:13px;color:#444;max-height:340px;overflow:auto;margin:0}
.kh-bar{position:sticky;bottom:10px;margin-top:12px;background:#111;color:#fff;border-radius:12px;padding:10px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.kh-bar input{flex:1;min-width:180px;padding:7px 10px;border-radius:8px;border:0;font:inherit}
.kh-doc{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:12px}.kh-doc h4{margin:14px 0 4px;font-size:15px;color:#E8590C}.kh-doc h4:first-child{margin-top:0}.kh-doc p,.kh-doc li{font-size:14px;line-height:1.7;margin:2px 0}.kh-doc ul,.kh-doc ol{padding-left:20px;margin:4px 0}
.kh-doc textarea{width:100%;min-height:320px;font:inherit;font-size:13.5px;line-height:1.6;border:1px solid var(--line);border-radius:8px;padding:10px;box-sizing:border-box}
.kh-src{font-size:12.5px;color:#666;margin-top:10px;border-top:1px dashed var(--line);padding-top:8px}.kh-src a{margin-right:10px}
@media (max-width:760px){.kh-row{grid-template-columns:26px 54px minmax(0,1fr)}.kh-r{grid-column:3;align-items:flex-start;text-align:left;flex-direction:row;flex-wrap:wrap}.kh-x{grid-template-columns:1fr}}`;
  document.head.appendChild(st);
}
function khMd(s){
  const e = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let h = '', list = '';
  const close = () => { if (list) { h += '</' + list + '>'; list = ''; } };
  String(s || '').split('\n').forEach(l => {
    let m;
    if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); h += '<h4>' + e(m[1]) + '</h4>'; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); h += '<ol>'; list = 'ol'; } h += '<li>' + e(m[1]) + '</li>'; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); h += '<ul>'; list = 'ul'; } h += '<li>' + e(m[1]) + '</li>'; }
    else if (l.trim()) { close(); h += '<p>' + e(l) + '</p>'; }
  });
  close(); return h;
}
const khN = x => x == null ? '' : x >= 1e4 ? (x / 1e4).toFixed(1).replace(/\.0$/, '') + '만' : Number(x).toLocaleString();
/* 다른 화면(콘텐츠 후보·분석 대상)에서 부르는 공용 함수 */
async function khAdd(o){
  if (o.url) {
    const { data: ex } = await sb.from('kj_knowhow').select('id').eq('kind', 'item').eq('status', 'active').eq('url', o.url).limit(1);
    if (ex && ex.length) { poToast('이미 운영노하우에 있습니다.'); return ex[0].id; }
  }
  const row = { kind: 'item', title: (o.title || '').slice(0, 120) || null, url: o.url || null, thumb: o.thumb || null, video: o.video || null, account: o.account || null,
    caption: (o.caption || '').slice(0, 4000) || null, src: o.src || 'manual', src_id: o.src_id ? String(o.src_id) : null,
    views: o.views ?? null, likes: o.likes ?? null, comments: o.comments ?? null, ratio: o.ratio ?? null, note: o.note || null };
  const { data, error } = await sb.from('kj_knowhow').insert(row).select('id').single();
  if (error) { uiAlert(cleanErr(error.message)); return null; }
  poToast('📚 운영노하우에 넣었습니다. AI가 요점을 붙이는 중…');
  khLoaded = false;
  kjFn({ action: 'kh_sum', id: data.id }).then(() => { khLoaded = false; const v = document.getElementById('view-knowhow'); if (v && !v.classList.contains('hide')) renderKnowhow(); }).catch(() => {});
  return data.id;
}
async function renderKnowhow(){
  const v = document.getElementById('view-knowhow'); if (!v || v.classList.contains('hide')) return;
  khCss();
  const root = document.getElementById('kh-root');
  if (!khLoaded) { if (khBusy) return; khBusy = true; root.innerHTML = '<p class="lede">불러오는 중…</p>'; await khLoad(); khBusy = false; }
  const items = KH.filter(x => x.kind === 'item'), docs = KH.filter(x => x.kind === 'doc');
  const cnt = t => items.filter(x => x.topic === t).length;
  const q = khQ.trim().toLowerCase();
  let L = items.filter(x => (!khTopic || x.topic === khTopic) && (!q || [x.title, x.caption, x.tips, x.note, x.account].join(' ').toLowerCase().includes(q)));
  root.innerHTML = `<div class="kh-tabs"><button data-khtab="board" class="${khTab === 'board' ? 'on' : ''}">📋 쌓인 영상 ${items.length}</button><button data-khtab="docs" class="${khTab === 'docs' ? 'on' : ''}">📚 합친 노하우 ${docs.length}</button></div>` +
    (khTab === 'docs' ? khDocsHtml(docs, items) : `
    <div class="kh-top"><input id="kh-url" placeholder="릴스·틱톡·유튜브 링크로 직접 추가" style="flex:1;min-width:240px"><input id="kh-note" placeholder="한 줄 메모 (선택)" style="width:220px"><button class="btn sm" id="kh-add">＋ 추가</button></div>
    <div class="chips" style="margin:4px 0 8px">${['', ...KH_TOPICS].map(t => `<button class="chip sm ${khTopic === t ? 'on' : ''}" data-khtp="${t}">${t || '전체 ' + items.length}${t ? ' ' + cnt(t) : ''}</button>`).join('')}
      <input id="kh-q" value="${esc(khQ)}" placeholder="검색 (예: 후킹, 스토리, 알고리즘)" style="margin-left:6px;padding:5px 9px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:13px"></div>
    <p class="lede" style="font-size:13px">여러 개를 체크하고 아래 <b>🧩 노하우로 합치기</b>를 누르면 AI가 하나의 노하우 문서로 정리합니다. 제목을 누르면 영상과 원문이 펼쳐집니다.</p>
    <div class="kh-list">${L.map(khRow).join('') || '<p class="lede" style="padding:14px 0">아직 없습니다. 콘텐츠 후보·분석 대상 카드의 「📚 노하우」 버튼으로 쌓아 보세요.</p>'}</div>
    <div class="kh-bar ${khSel.size ? '' : 'hide'}" id="kh-bar"><b>${khSel.size}개 선택</b><input id="kh-mt" placeholder="합칠 노하우 제목 (비우면 AI가 붙임)"><button class="btn sm" id="kh-merge">🧩 노하우로 합치기</button><button class="chip sm" id="kh-clr" style="background:#fff">선택 해제</button></div>`);
  khWire(root);
}
function khRow(x){
  const sel = khSel.has(x.id), open = khOpen === x.id;
  const tips = String(x.tips || '').split('\n').map(s => s.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean);
  const big = (+x.ratio || 0) >= 5 ? '🔥🔥' : (+x.ratio || 0) >= 2.5 ? '🔥' : '';
  return `<div class="kh-row ${sel ? 'sel' : ''}" data-khid="${x.id}">
    <input type="checkbox" data-khsel ${sel ? 'checked' : ''} style="margin-top:4px">
    ${x.thumb ? `<img src="${esc(x.thumb)}" loading="lazy" alt="">` : '<div class="kh-noimg">🎬</div>'}
    <div><div class="kh-t" data-khopen>${x.topic ? '<span class="kh-tp">' + esc(x.topic) + '</span>' : ''}${esc(x.title || (x.caption || '').split('\n').find(s => s.trim()) || x.url || '(제목 없음)')}</div>
      <div class="kh-m">${esc(x.account || '')}${x.created_at ? ' · ' + (new Date(x.created_at).getMonth() + 1) + '/' + new Date(x.created_at).getDate() + ' 넣음' : ''}${x.src && x.src !== 'manual' ? ' · ' + ({ cand: '콘텐츠 후보', tpost: '분석 대상', tt: '영어권 틱톡', en: '영어권' }[x.src] || x.src) + '에서' : ''}</div>
      ${tips.length ? `<ul class="kh-tips">${tips.slice(0, 5).map(t => '<li>' + esc(t) + '</li>').join('')}</ul>` : (x.ai_at ? '' : '<div class="kh-m">AI 요점 붙이는 중… (새로고침)</div>')}
      ${x.note ? `<div class="kh-note">💬 ${esc(x.note)}</div>` : ''}</div>
    <div class="kh-r">${x.views != null ? '<b>👁 ' + khN(x.views) + '</b>' : ''}${x.likes != null ? '<span>❤ ' + khN(x.likes) + (x.comments != null ? ' · 💬 ' + khN(x.comments) : '') + '</span>' : ''}${x.ratio ? `<span class="hot">${big} 평소의 ${Number(x.ratio).toFixed(1)}배</span>` : ''}
      <span>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">원본 ↗</a>` : ''} <button class="chip sm" data-khnote>메모</button> <button class="chip sm" data-khdel>빼기</button></span></div>
    ${open ? `<div class="kh-x"><div>${typeof kjReferenceMarkup === 'function' && x.url ? kjReferenceMarkup(x.url, x.title || '', x.thumb, x.video) : ''}</div><pre>${esc(x.caption || '(원문 없음)')}</pre></div>` : ''}
  </div>`;
}
function khDocsHtml(docs, items){
  if (!docs.length) return '<p class="lede">아직 합친 노하우가 없습니다. 「📋 쌓인 영상」에서 여러 개를 골라 합쳐 보세요.</p>';
  const byId = new Map(items.map(i => [i.id, i]));
  return docs.map(d => `<div class="kh-doc" data-khdoc="${d.id}">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:17px">${esc(d.title || '노하우')}</b>${d.topic ? '<span class="kh-tp">' + esc(d.topic) + '</span>' : ''}<span class="kh-m">${(new Date(d.updated_at || d.created_at).getMonth() + 1) + '/' + new Date(d.updated_at || d.created_at).getDate()} · 영상 ${(d.item_ids || []).length}개</span>
      <span style="flex:1"></span><button class="chip sm" data-khedit>✏ 고치기</button><button class="chip sm" data-khcopy>복사</button><button class="chip sm" data-khddel>빼기</button></div>
    <div class="kh-body">${khMd(d.body)}</div>
    <div class="kh-src">출처: ${(d.item_ids || []).map((id, n) => { const i = byId.get(id); return i ? `<a href="${esc(i.url || '#')}" target="_blank" rel="noopener">[${n + 1}] ${esc((i.account || '').replace(/\s*\(.*$/, '').slice(0, 20) || '영상')}</a>` : ''; }).join('')}</div></div>`).join('');
}
function khWire(root){
  root.querySelectorAll('[data-khtab]').forEach(b => b.onclick = () => { khTab = b.dataset.khtab; renderKnowhow(); });
  root.querySelectorAll('[data-khtp]').forEach(b => b.onclick = () => { khTopic = b.dataset.khtp; renderKnowhow(); });
  const qi = root.querySelector('#kh-q'); if (qi) qi.onkeydown = e => { if (e.key === 'Enter') { khQ = qi.value; renderKnowhow(); } };
  const add = root.querySelector('#kh-add');
  if (add) add.onclick = async () => {
    const u = (typeof kjCleanUrl === 'function' ? kjCleanUrl(root.querySelector('#kh-url').value.trim()) : root.querySelector('#kh-url').value.trim());
    if (!/^https?:\/\//.test(u)) return uiAlert('영상 링크를 넣어 주세요.');
    add.disabled = true; const id = await khAdd({ url: u, note: root.querySelector('#kh-note').value.trim(), src: 'manual' }); add.disabled = false;
    if (id) renderKnowhow();
  };
  const get = el => KH.find(x => x.id === el.closest('[data-khid],[data-khdoc]').dataset.khid || x.id === el.closest('[data-khid],[data-khdoc]').dataset.khdoc);
  root.querySelectorAll('[data-khsel]').forEach(c => c.onchange = () => { const x = get(c); c.checked ? khSel.add(x.id) : khSel.delete(x.id); renderKnowhow(); });
  root.querySelectorAll('[data-khopen]').forEach(t => t.onclick = () => { const x = get(t); khOpen = khOpen === x.id ? '' : x.id; renderKnowhow(); });
  root.querySelectorAll('[data-khnote]').forEach(b => b.onclick = async () => { const x = get(b); const n = await uiPrompt('메모', x.note || ''); if (n == null) return;
    const { error } = await sb.from('kj_knowhow').update({ note: n.trim() || null, updated_at: new Date().toISOString() }).eq('id', x.id); if (error) return uiAlert(cleanErr(error.message)); x.note = n.trim() || null; renderKnowhow(); });
  root.querySelectorAll('[data-khdel],[data-khddel]').forEach(b => b.onclick = async () => { const x = get(b);
    if (!await uiConfirm('운영노하우에서 뺍니다. (지워지지 않고 숨겨집니다)', { ok: '빼기' })) return;
    const { error } = await sb.from('kj_knowhow').update({ status: 'hidden', updated_at: new Date().toISOString() }).eq('id', x.id); if (error) return uiAlert(cleanErr(error.message));
    KH = KH.filter(y => y !== x); khSel.delete(x.id); renderKnowhow(); });
  const clr = root.querySelector('#kh-clr'); if (clr) clr.onclick = () => { khSel.clear(); renderKnowhow(); };
  const mg = root.querySelector('#kh-merge');
  if (mg) mg.onclick = async () => {
    if (khSel.size < 2) return uiAlert('2개 이상 골라 주세요.');
    mg.disabled = true; mg.textContent = 'AI가 정리 중… (30초~1분)';
    const j = await kjFn({ action: 'kh_merge', ids: [...khSel], title: root.querySelector('#kh-mt').value.trim() });
    if (j.error) { mg.disabled = false; mg.textContent = '🧩 노하우로 합치기'; return uiAlert(j.error); }
    khSel.clear(); khLoaded = false; khTab = 'docs'; poToast('노하우 문서를 만들었습니다.'); renderKnowhow();
  };
  root.querySelectorAll('[data-khcopy]').forEach(b => b.onclick = async () => { const d = get(b); try { await navigator.clipboard.writeText((d.title ? '# ' + d.title + '\n\n' : '') + (d.body || '')); poToast('복사했습니다.'); } catch (e) { uiAlert('복사하지 못했습니다.'); } });
  root.querySelectorAll('[data-khedit]').forEach(b => b.onclick = () => { const d = get(b); const box = b.closest('.kh-doc').querySelector('.kh-body');
    box.innerHTML = `<input value="${esc(d.title || '')}" class="kh-et" style="width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:15px;font-weight:700;margin:8px 0;box-sizing:border-box"><textarea class="kh-eb">${esc(d.body || '')}</textarea><div style="margin-top:6px"><button class="btn sm kh-es">저장</button> <button class="chip sm kh-ec">취소</button></div>`;
    box.querySelector('.kh-ec').onclick = () => renderKnowhow();
    box.querySelector('.kh-es').onclick = async () => { const t = box.querySelector('.kh-et').value.trim(), bd = box.querySelector('.kh-eb').value;
      const { error } = await sb.from('kj_knowhow').update({ title: t || d.title, body: bd, updated_at: new Date().toISOString() }).eq('id', d.id); if (error) return uiAlert(cleanErr(error.message));
      d.title = t || d.title; d.body = bd; d.updated_at = new Date().toISOString(); poToast('저장했습니다.'); renderKnowhow(); }; });
}
