'use strict';
// 김제조 웍스 — 필터·대본 다운로드·콘텐츠 후보·분석 대상·형식  (v88에서 index.html 에서 분리)
/* ---------------- 필터 ---------------- */
$$('.bd-view').forEach(b => b.onclick = () => {
  $$('.bd-view').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); bdView = b.dataset.bv; renderBoard();
});

$('#chip-mine').onclick = () => {
  onlyMine = !onlyMine;
  $('#chip-mine').classList.toggle('on', onlyMine);
  renderBoard();
};

// 담당자·채널 칩을 공통 규격으로 그린다
function buildChips(boxSel, clearSel, items, filterSet, onDone){
  const box = $(boxSel); if (!box) return;
  const keys = items.map(i => i.key);
  [...filterSet].forEach(k => { if (!keys.includes(k)) filterSet.delete(k); });

  box.innerHTML = items.length
    ? items.map(i => `<button class="chip ch ${filterSet.has(i.key)?'on':''}" data-key="${esc(i.key)}">${esc(i.label)}</button>`).join('')
    : '<span class="u-sm2">표시할 항목이 없습니다</span>';

  const clearBtn = $(clearSel);
  const sync = () => clearBtn && clearBtn.classList.toggle('hide', filterSet.size === 0);

  [...box.querySelectorAll('.chip')].forEach(b => b.onclick = () => {
    const k = b.dataset.key;
    filterSet.has(k) ? filterSet.delete(k) : filterSet.add(k);
    b.classList.toggle('on', filterSet.has(k));
    sync(); onDone();
  });
  sync();
  if (clearBtn) clearBtn.onclick = () => {
    filterSet.clear();
    [...box.querySelectorAll('.chip')].forEach(b => b.classList.remove('on'));
    sync(); onDone();
  };
}

// 담당자 목록 — 실제로 카드에 배정된 사람만 노출한다
function ownerItems(pool){
  const seen = new Map();
  pool.forEach(c => (c.owner_ids || []).forEach(id => {
    seen.set(id, (seen.get(id) || 0) + 1);
  }));
  const list = [...seen.entries()]
    .map(([id, n]) => ({ key: id, label: `${nameOf(id)} ${n}`, n }))
    .sort((a,b) => b.n - a.n);
  if (pool.some(c => !(c.owner_ids || []).length))
    list.push({ key: '__none__', label: '담당 미정', n: 0 });
  return list;
}

function matchOwner(c, set){
  if (!set.size) return true;
  const ids = c.owner_ids || [];
  if (set.has('__none__') && !ids.length) return true;
  return ids.some(id => set.has(id));
}

function matchChannel(c, set){
  if (!set.size) return true;
  return (c.channels || []).some(ch => set.has(ch));
}

function buildOwnerChips(){
  if (document.getElementById('view-board').classList.contains('hide')) return;   // v106 안 보이는 화면은 그리지 않는다
  const pool = cards.filter(c => c.stage !== PLANNED && c.stage !== DONE && c.stage !== DROP && teamTag(c) === lineOf());
  buildChips('#owner-chips', '#owner-clear', ownerItems(pool), ownerFilter, renderBoard);
  buildLineTabs();
}

function lineOf(){
  if (!TEAM_TAGS.includes(curLine)) curLine = (me && teamByOwners([me.id])) || '솔';
  return curLine;
}
// v38: 같은 라인 탭을 생산 라인·게시 일정·성과·정리에 모두 둔다. 고른 라인은 세 화면 공통
function buildLineTabs(){
  lineOf();
  const live = c => c.stage !== PLANNED && c.stage !== DONE && c.stage !== DROP;
  const HINT = { board: '카드를 다른 라인 탭에 끌어다 놓으면 단계는 그대로 두고 그 라인으로 옮겨집니다 (우클릭 → 라인 옮기기도 가능)',
    sc: '전체 = 세 라인을 함께(일정마다 웰·솔·기타 표시). 라인을 고르면 그 라인만. 캘린더 일정을 라인 탭에 끌어 놓으면 그 라인으로 옮겨집니다',
    ins: '성과·정리 필요 카드도 고른 라인만 봅니다' };
  $$('#line-tabs, .linetabs[data-ltview]').forEach(box => {
    const v = box.dataset.ltview || 'board';
    const sel = v === 'sc' ? scLine : curLine;
    box.innerHTML = (v === 'sc' ? `<button class="ltab ltab-e ${scLine === 'all' ? 'on' : ''}" data-line="all"><b>전체</b> 보기</button>` : '')
      + TEAM_TAGS.map(t => `<button class="ltab ltab-${teamCls(t)} ${t === sel ? 'on' : ''}" data-line="${t}"><b>${TEAM_LABEL[t]}</b> 라인<span>${cards.filter(c => live(c) && teamTag(c) === t).length}</span></button>`).join('')
      + `<span class="lhint">${HINT[v]}</span>`;
    box.querySelectorAll('[data-line]').forEach(b => {
      if (v === 'sc') {
        b.onclick = () => { if (b.dataset.line === scLine) return; scLine = b.dataset.line; try { localStorage.setItem('kj_scline', scLine); } catch (_) {} scOwnerFilter.clear(); buildScheduleChips(); buildLineTabs(); renderSchedule(); };
        if (b.dataset.line === 'all') return;
        b.ondragover = e => { e.preventDefault(); b.classList.add('drop'); };
        b.ondragleave = () => b.classList.remove('drop');
        b.ondrop = async e => { e.preventDefault(); b.classList.remove('drop'); await moveLine(e.dataTransfer.getData('text/plain'), b.dataset.line); };
        return;
      }
      b.onclick = () => { if (b.dataset.line === curLine) return; curLine = b.dataset.line; try { localStorage.setItem('kj_line', curLine); } catch (_) {} ownerFilter.clear(); scOwnerFilter.clear(); buildOwnerChips(); buildScheduleChips(); renderBoard(); renderSchedule(); renderInsight(); };
      b.ondragover = e => { if (b.dataset.line === curLine) return; e.preventDefault(); b.classList.add('drop'); };
      b.ondragleave = () => b.classList.remove('drop');
      b.ondrop = async e => { e.preventDefault(); b.classList.remove('drop'); await moveLine(e.dataTransfer.getData('text/plain'), b.dataset.line); };
    });
  });
}
/* ---------- v40 대본 초안 docx (양식: 1022 촬영 최종 대본) ---------- */
let scPick = null;   // 고르는 중이면 Set(카드 id)
const ymd = () => { const d = new Date(); return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
const safeName = s => String(s || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
async function scriptDownload(list, label){
  if (!list.length) return uiAlert('대본을 만들 카드가 없습니다.');
  if (!window.KJScript) return uiAlert('대본 도구를 불러오지 못했습니다. 새로고침 후 다시 해 주세요.');
  const name = list.length === 1 ? `${ymd()}_${safeName(list[0].title)}_대본.docx` : `${ymd()}_${label || TEAM_LABEL[lineOf()] + ' 라인'}_대본초안_${list.length}개.docx`;
  try { poToast('대본 파일 만드는 중…', 1500); await window.KJScript.download(list, name); poToast(`다운로드: ${name}`, 3500); }
  catch (err) { uiAlert('대본 파일을 만들지 못했습니다: ' + (err.message || err)); }
}
function scBarCount(){ const n = scPick ? scPick.size : 0; $('#sc-bar-n').textContent = n ? `${n}개 골랐습니다` : '카드를 눌러 고르세요'; }
function scPickMode(on){
  scPick = on ? new Set() : null;
  $('#sc-bar').classList.toggle('hide', !on); $('#line').classList.toggle('scmode', !!on); $('#btn-sc-pick').classList.toggle('on', !!on);
  if (on && bdView !== 'kanban') { $$('.bd-view').forEach(x => x.classList.toggle('on', x.dataset.bv === 'kanban')); bdView = 'kanban'; }
  renderBoard(); if (on) scBarCount();
}
const scAllList = (order = ['대본', '촬영']) => { return visible().filter(c => order.includes(c.stage)).sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage) || (a.shoot_date || '9999').localeCompare(b.shoot_date || '9999')); };
$('#btn-sc-pick').onclick = () => scPickMode(!scPick);
$('#sc-bar-x').onclick = () => scPickMode(false);
$$('[data-scpickst]').forEach(b => b.onclick = () => { if (b.dataset.scpickst === 'clear') scPick.clear(); else scAllList([b.dataset.scpickst]).forEach(c => scPick.add(c.id)); renderBoard(); scBarCount(); });
$('#sc-bar-go').onclick = async () => { if (!scPick || !scPick.size) return uiAlert('카드를 먼저 골라 주세요.'); const order = cards.filter(c => scPick.has(c.id)); await scriptDownload(order, TEAM_LABEL[lineOf()] + ' 선택'); };
$('#sc-bar-ai').onclick = () => { if (!scPick || !scPick.size) return uiAlert('카드를 먼저 골라 주세요.'); aiScriptBulk(cards.filter(c => scPick.has(c.id))); };
$$('[data-scsave]').forEach(b => b.onclick = () => {   // v41 칸(탭)별 저장: 대본 칸 / 촬영 칸 / 둘 다
  const st = b.dataset.scsave.split(','); const list = scAllList(st); const nm = st.join('·');
  if (!list.length) return uiAlert(`${TEAM_LABEL[lineOf()]} 라인의 ${nm} 칸에 카드가 없습니다.`);
  scriptDownload(list, `${TEAM_LABEL[lineOf()]} 라인 ${st.length > 1 ? '전체' : nm + ' 칸'}`);
});

/* Reference video playback stays inside Works. No downloads or background jobs. */
function kjReferenceSource(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase();
  if (['instagram.com', 'www.instagram.com'].includes(host)) {
    const m = u.pathname.match(/^\/(?:reel|reels|p|tv)\/([\w-]+)\/?$/);
    return m ? { kind: 'iframe', src: `https://www.instagram.com/p/${m[1]}/embed/`, provider: 'Instagram' } : null;
  }
  let id;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/) || [])[1];
  }
  if (id && /^[\w-]{11}$/.test(id)) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`, provider: 'YouTube' };
  if (/\.(?:mp4|webm|mov)$/i.test(u.pathname)) return { kind: 'video', src: u.href, provider: '영상' };
  return null;
}
/* v98 인스타 레퍼런스 — 팝업 안에서 바로 재생하는 원래 방식으로 되돌렸다(대표 요청 11-04).
   인스타에 로그인된 브라우저에서는 임베드가 잘 뜬다. 로그아웃 상태에서는 빈 화면이 나오므로,
   재생 화면 바로 아래에 「인스타에서 열기」 버튼과, 접어 둔 그림·글(우리가 수집 때 저장해 둔 것)을 같이 붙인다. */
const IG_SC = u => { const m = String(u || '').match(/\/(?:reel|reels|p|tv)\/([\w-]+)/); return m ? m[1] : null; };
async function kjIgFallback(raw, screen){
  const box = document.createElement('div'); box.className = 'kj-ig-side';
  box.innerHTML = '<div class="kj-ig-btns"><a class="kj-ig-go" href="' + esc(raw) + '" target="_blank" rel="noopener">인스타그램에서 열기 ↗</a>'
    + '<button class="chip sm" data-ref-copy>주소 복사</button></div>';
  screen.appendChild(box);
  const cp = box.querySelector('[data-ref-copy]');
  if (cp) cp.onclick = async () => { cp.textContent = (await copyText(raw)) ? '복사함 ✓' : '복사 실패'; setTimeout(() => { cp.textContent = '주소 복사'; }, 2000); };
  const sc = IG_SC(raw); if (!sc) return;
  let info = null;
  try { const { data } = await sb.from('kj_candidates').select('thumb,account,caption').eq('shortcode', sc).limit(1); info = (data || [])[0] || null; } catch (e) {}
  if (!info || (!info.thumb && !info.caption)) return;
  const cap = String(info.caption || '').trim();
  const d = document.createElement('details'); d.className = 'kj-ig-more';
  d.innerHTML = '<summary>위 화면이 비어 있으면 — 그림·글로 보기</summary>'
    + (info.account ? '<div class="kj-ig-acct">' + esc(info.account) + '</div>' : '')
    + (info.thumb ? '<img src="' + esc(info.thumb) + '" alt="레퍼런스 미리보기">' : '')
    + (cap ? '<p class="kj-ig-cap">' + esc(cap.slice(0, 900)) + (cap.length > 900 ? '…' : '') + '</p>' : '');
  box.insertBefore(d, box.firstChild);
}
function kjOpenProductionReference(raw, title = '레퍼런스 영상', video = '') {
  const source = video ? { kind: 'video', src: video, provider: '사본' } : kjReferenceSource(raw);   // 11-23 생산 카드도 받아 둔 영상 사본으로
  const previous = document.activeElement;
  document.querySelector('#kj-reference-player')?.close();
  const dialog = document.createElement('dialog');
  dialog.id = 'kj-reference-player'; dialog.className = 'kj-ref-player';
  dialog.setAttribute('aria-labelledby', 'kj-ref-title');
  dialog.innerHTML = `<div class="kj-ref-head"><b id="kj-ref-title">${esc(title || '레퍼런스 영상')}</b><button class="chip sm" data-ref-close autofocus aria-label="영상 닫기">닫기 ✕</button></div><div class="kj-ref-screen"></div><p class="kj-ref-note"></p>`;
  const screen = dialog.querySelector('.kj-ref-screen'), note = dialog.querySelector('.kj-ref-note');
  if (source) {
    const media = document.createElement(source.kind);
    media.src = source.src;
    if (source.kind === 'video') {
      media.controls = true; media.playsInline = true; media.autoplay = true;
      media.addEventListener('error', () => { note.textContent = '영상을 불러오지 못했습니다. 원본 주소의 만료·접근 권한을 확인해 주세요.'; });
    } else {
      media.title = `${source.provider} 레퍼런스 영상`;
      media.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      media.allowFullscreen = true;
      media.referrerPolicy = 'strict-origin-when-cross-origin';
      media.addEventListener('error', () => { note.textContent = '서비스에서 미리보기를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; });
    }
    screen.appendChild(media);
    if (source.provider === 'Instagram') kjIgFallback(raw, screen);   // v98 아래에 열기 버튼·그림 접어서 같이
    note.textContent = source.provider === 'Instagram'
      ? '영상 안의 ▶를 눌러 재생하세요. 비공개·삭제·임베드 제한·로그인 요구 영상은 Instagram 정책상 여기서 재생되지 않을 수 있습니다.'
      : '이 화면에서 재생됩니다. 원본 제공자가 임베드를 제한한 영상은 재생되지 않을 수 있습니다.';
  } else {
    screen.textContent = '이 레퍼런스는 영상 미리보기를 지원하지 않습니다.';
    try { const u = new URL(raw); if (['https:', 'http:'].includes(u.protocol)) { const link = document.createElement('a'); link.href = u.href; link.target = '_blank'; link.rel = 'noopener'; link.textContent = '원본 사이트 열기'; note.appendChild(link); } } catch {} 
  }
  dialog.querySelector('[data-ref-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => {
    const video = dialog.querySelector('video'); if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    dialog.querySelector('iframe')?.remove(); dialog.remove();
    if (previous?.isConnected) previous.focus();
  }, { once: true });
  document.body.appendChild(dialog); dialog.showModal();
}


/* 11-21: 인스타 임베드는 누를 때 하나만 */
if (!window.__kjIgLazy) { window.__kjIgLazy = 1; document.addEventListener('click', function (e) {
  const z = e.target.closest && e.target.closest('.kj-ig-lazy'); if (!z) return;
  e.preventDefault(); e.stopPropagation();
  /* 11-21 22:40 대표: 메인 계정이 다시는 영향받지 않게 — 웍스 화면 안에서는 인스타를 아예 불러오지 않는다. 필요한 영상 하나만 새 창으로. */
  const u = (z.dataset.kjsrc || '').replace(/embed\/?(captioned\/?)?(\?.*)?$/, ''); if (u) window.open(u, '_blank', 'noopener');
}, true); }
// 11-23: 주소 뒤 꼬리표는 지우되 유튜브 ?v= 는 남긴다 (예전엔 watch?v= 링크가 영상 번호를 잃었다)
function kjCleanUrl(u){
  try { const x = new URL(u); const v = /(^|\.)youtube\.com$/.test(x.hostname) ? x.searchParams.get('v') : null; return x.origin + x.pathname + (v ? '?v=' + v : ''); }
  catch (e) { return String(u || '').split('?')[0]; }
}
// 11-23: 받아 둔 영상 사본 재생 — 화면 어디서 누르든(▶ 또는 영상) 그 자리에서 재생
if (!window.__kjvBound) { window.__kjvBound = true;
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var btn = t.closest('[data-kjvplay]'); var v = btn ? btn.parentElement.querySelector('video[data-kjv]') : t.closest('video[data-kjv]');
    if (!v || v.controls) return;
    e.preventDefault(); e.stopPropagation();
    document.querySelectorAll('video[data-kjv]').forEach(function (o) { if (o !== v && !o.paused) o.pause(); });
    v.controls = true; var b2 = v.parentElement.querySelector('[data-kjvplay]'); if (b2) b2.remove();
    var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
  }, true);
}
function kjReferenceMarkup(raw, title = '레퍼런스 영상', thumb = '', video = '') {
  /* 11-22 대표: 보던 창에서 바로 재생 — Apify로 받아 김제조 저장소에 올린 영상 사본(인스타 접속 없음) */
  if (video) {
    const lb = esc(title || '레퍼런스 영상');
    /* 11-23 대표: 재생 버튼을 눌러도 안 돌던 문제 — 처음엔 기본 컨트롤 없이 포스터+▶만 두고, 누르면 직접 재생 후 컨트롤을 켠다 */
    return '<span class="kj-ref-inline" style="position:relative;display:block"><video data-kjv playsinline preload="metadata"' + (thumb ? ' poster="' + esc(thumb) + '"' : '') + ' src="' + esc(video) + '" aria-label="' + lb + '" style="width:100%;aspect-ratio:9/16;max-height:560px;background:#000;border-radius:8px;object-fit:contain;cursor:pointer;display:block"></video><button type="button" class="kj-vplay" data-kjvplay aria-label="재생" style="position:absolute;left:50%;top:calc(50% - 30px);transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:26px;cursor:pointer;line-height:64px;padding:0 0 0 5px">▶</button>'
      + '<span class="kj-ref-acts"><a class="kj-ig-go" href="' + esc(raw) + '" target="_blank" rel="noopener">인스타그램에서 열기 ↗</a><button type="button" class="kj-ref-copy" data-url="' + esc(raw) + '">🔗 링크 복사</button></span>'
      + '<small>▶ 화면 안에서 바로 재생 · AI 컴퓨터가 받아 둔 사본이라 인스타 계정과 무관</small></span>';
  }
  const source = kjReferenceSource(raw);
  if (!source) return '<span class="kj-ref-inline kj-ref-unavailable">이 링크는 화면 안 재생을 지원하지 않습니다.</span>';
  const label = esc(title || '레퍼런스 영상');
  const media = source.kind === 'video'
    ? '<video controls playsinline preload="none" src="' + esc(source.src) + '" aria-label="' + label + '"></video>'
    : source.provider === 'Instagram'
      /* 11-21 대표: 인스타 임베드를 화면에 한꺼번에 띄우면 보는 브라우저의 인스타 계정으로 수십 건 요청이 몰려 '일시적으로 차단됨'·메인 계정 보안 경고가 났다.
         → 처음엔 썸네일만, 누른 영상 하나만 임베드를 불러온다. */
      ? '<span class="kj-ig-lazy" data-kjsrc="' + esc(source.src) + '" data-kjtitle="' + label + '" style="display:flex;align-items:center;justify-content:center;position:relative;width:100%;aspect-ratio:9/12;max-height:520px;background:#111 ' + (thumb ? 'url(' + esc(thumb) + ') center/cover no-repeat' : '') + ';border-radius:8px;cursor:pointer;overflow:hidden"><span style="background:rgba(0,0,0,.62);color:#fff;border-radius:999px;padding:10px 18px;font-weight:700;font-size:14px">↗ 인스타에서 보기</span></span>'
      : '<iframe loading="lazy" title="' + label + '" src="' + esc(source.src) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
  const go = source.provider === 'Instagram'   // v98 비어 보이면 바로 열 수 있게
    ? '<a class="kj-ig-go" href="' + esc(raw) + '" target="_blank" rel="noopener">인스타그램에서 열기 ↗</a>' : '';
  const cpy = '<button type="button" class="kj-ref-copy" data-url="' + esc(raw) + '">🔗 링크 복사</button>';   // 11-15 대표 요청
  return '<span class="kj-ref-inline">' + media + '<span class="kj-ref-acts">' + go + cpy + '</span><small>메인 계정 보호를 위해 웍스 안에서는 인스타 영상을 불러오지 않습니다 · 눌러서 새 창으로 보기</small></span>';
}

/* ---------- v53 📥 콘텐츠 후보 (생산 라인 앞단, 10-25 대표 요청) ----------
   인스타연구소(메인 계정 인스타 그룹 DM, 인스타팀)에 공유한 레퍼런스 릴스 → n8n 45가 20분마다 kj_candidates에 카드로 저장(미리보기·썸네일 포함).
   여기서 담당팀(웰니스박스/솔루션즈/기타)을 골라 생산 라인(아이디어)으로 넘기거나, 🏭 대본 양산(운영관리)으로 보내거나, 드랍(되살리기 가능)·삭제(숨김, 다시 수집되지 않음). */
let CANDS = [], cdLoaded = false, cdBusy = false, cdTab = 'new', cdErrAt = 0;
/* v66: DM방별 탭. 출처는 ext_key의 접두사로 구분한다 — 'newbiz:…' = 솔루션즈 신사업부 DM방,
   그 밖(iglab:…·manual:… ·빈값) = 인스타연구소 DM방. n8n 45가 방에 맞는 접두사를 찍어 저장한다. */
const CD_ROOMS = [['iglab', '웰니스박스', '인스타연구소 DM방'], ['newbiz', '신사업부', '솔루션즈 신사업부 DM방']];
let cdRoom = 'iglab';
try { const r0 = localStorage.getItem('kj_cdroom'); if (r0 && CD_ROOMS.some(x => x[0] === r0)) cdRoom = r0; } catch (e) {}
const cdRoomOf = c => { const k = String(c.ext_key || ''), i = k.indexOf(':'); return (i > 0 && k.slice(0, i) === 'newbiz') ? 'newbiz' : 'iglab'; };
const cdRoomRow = r => CD_ROOMS.find(x => x[0] === r) || CD_ROOMS[0];
async function loadCands(){
  const { data, error } = await sb.from('kj_candidates').select('*').neq('status', 'deleted').order('shared_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(600);
  if (error) { cdErrAt = Date.now(); return error; }
  CANDS = data || []; cdLoaded = true; cdBadge(); return null;
}
function cdBadge(){ const b = document.getElementById('cd-badge'); if (!b) return; const n = CANDS.filter(c => c.status === 'new').length; b.textContent = n; b.classList.toggle('hide', !n); }
const cdDate = s => { if (!s) return ''; const d = new Date(s); return (d.getMonth() + 1) + '/' + d.getDate(); };
/* 12-07 대표: 후보 카드에 '얼마나 터졌나' — kj_cand_stats.py(공식 API, @kjs_ref)가 채운 조회·좋아요·댓글·그 계정 평소(중앙값) 대비 배수 */
/* 12-18 대표: 김제조 연관성 중심 — kj_fit.py(로컬 AI)가 매긴 fit(0~100)·한 줄 이유·촬영 난이도(참고만, 순위 미반영) */
const kjFit = c => c.fit == null ? '' : `<div style="margin-top:5px;font-size:12.5px;line-height:1.45"><b style="color:${c.fit >= 80 ? '#2b8a3e' : c.fit >= 50 ? '#1864ab' : '#868e96'}">🎯 김제조 연관 ${c.fit}점</b>${c.ease ? ' <span style="color:#868e96">· 촬영 ' + esc(c.ease) + '</span>' : ''}${c.fit_why ? '<div style="color:#495057">' + esc(c.fit_why) + '</div>' : ''}</div>`;
let cdSort = (() => { try { return localStorage.getItem('kj_cdsort') || 'fit'; } catch (e) { return 'fit'; } })();
const cdX = c => Math.max(+c.views_x || 0, +c.eng_x || 0);
/* 12-07 대표: 국가별로 따로 보기 — 후보에 국가 칸이 없어 링크·글자로 판정(더우인·샤오홍슈=중국, 한글=한국, 가나=일본, 한자=중국, 영문=영어권) */
let cdCc = (() => { try { return localStorage.getItem('kj_cdcc') || ''; } catch (e) { return ''; } })();
const CD_CC = [['한국', '한국'], ['영어권', '영어권'], ['중국', '중국'], ['일본', '일본'], ['기타', '기타']];
function cdCountry(c){
  if (/douyin|xiaohongshu|xhslink|weibo|bilibili/i.test(c.url || '')) return '중국';
  const t = [c.title, c.caption].filter(Boolean).join(' ') || '';
  const a = c.account || '';
  if (/[\uAC00-\uD7A3]/.test(t)) return '한국';
  if (/[\u3040-\u30FF]/.test(t)) return '일본';
  if (/[\u0400-\u04FF]{3,}/.test(t + a)) return '기타';
  if (/[\u4E00-\u9FFF]/.test(t)) return '중국';
  if (/[A-Za-z]{3,}/.test(t)) return '영어권';
  if (/[\uAC00-\uD7A3]/.test(a)) return '한국';
  return t || a ? (/[A-Za-z]{3,}/.test(a) ? '영어권' : '기타') : '기타';
}
function cdStats(c){
  if (!document.getElementById('cd-st-css')) { const st = document.createElement('style'); st.id = 'cd-st-css';
    st.textContent = `.cd-st{border-radius:10px;padding:7px 10px;margin:2px 0 6px;background:#f5f5f3;font-size:13px;line-height:1.5}.cd-st .n{font-size:15px;font-weight:800;color:#111;margin-right:8px}.cd-st .s{color:#666;font-size:12px}
.cd-st.hot{background:#fff1e6}.cd-st.big{background:#ffe3d6}.cd-st .tag{float:right;font-weight:800;font-size:12.5px;border-radius:999px;padding:1px 8px;background:#fff}.cd-st.hot .tag,.cd-st.big .tag{color:#E8590C}.cd-cc1{font-size:11px;border:1px solid var(--line);border-radius:6px;padding:0 5px;margin-right:2px;color:#555;background:#fff}.cd-st.low .tag{color:#888}.cd-sort{margin-left:8px}`;
    document.head.appendChild(st); }
  if (c.views == null && c.likes == null) return c.stats_at ? '<div class="cd-st low"><span class="s">숫자를 못 읽었습니다(오래된 영상·개인 계정)</span></div>' : '<div class="cd-st low"><span class="s">조회수 확인 중… (1시간 안)</span></div>';
  const x = cdX(c), cls = x >= 5 ? 'big' : x >= 2.5 ? 'hot' : x && x < 1 ? 'low' : '';
  const tag = x >= 5 ? '🔥🔥 크게 터짐' : x >= 2.5 ? '🔥 터짐' : x && x < 1 ? '평소 이하' : x ? '평소 수준' : '';
  const xs = [c.views_x != null ? '조회 ' + Number(c.views_x).toFixed(1) + '배' : '', c.eng_x != null ? '반응(좋아요+댓글) ' + Number(c.eng_x).toFixed(1) + '배' : ''].filter(Boolean).join(' · ');
  return `<div class="cd-st ${cls}">${tag ? '<span class="tag">' + tag + '</span>' : ''}${c.views != null ? '<span class="n">👁 ' + opsN(c.views) + '</span>' : ''}<span class="n">❤ ${opsN(c.likes || 0)}</span><span class="n">💬 ${opsN(c.comments || 0)}</span>
    <div class="s">${xs ? '평소 대비 ' + xs : ''}${c.followers ? (xs ? ' · ' : '') + '팔로워 ' + opsN(c.followers) : ''}${c.posted_at ? ' · ' + cdDate(c.posted_at) + ' 게시' : ''}</div></div>`;
}
function cdCard(c){
  const t = c.title || (c.caption || '').split('\n').find(x => x.trim()) || '미리보기 준비 중 (최대 20분)';
  const acts = c.status === 'new'
    ? `<div class="cd-mv"><span>생산 라인으로</span><button class="chip sm" data-cdmv="웰">웰니스박스</button><button class="chip sm" data-cdmv="솔">솔루션즈</button><button class="chip sm" data-cdmv="기타">롱폼/퀵릴스/캐러셀</button><button class="chip sm" data-cdmv="중">중국</button><button class="chip sm" data-cdmv="미">미국</button></div>
       <div class="cd-act"><button class="chip sm" data-cdmass>🏭 대본 양산</button><button class="chip sm" data-cddrop>드랍</button><button class="chip sm cd-del" data-cddel>삭제</button></div>`
    : c.status === 'moved' ? `<div class="cd-done">✅ 생산 라인(${esc(TEAM_LABEL[c.team_tag] || c.team_tag || '')})으로 넘김 · ${cdDate(c.decided_at)}</div>`
    : `<div class="cd-act"><button class="chip sm" data-cdback>되살리기</button><button class="chip sm cd-del" data-cddel>삭제</button></div>`;
  const khb = `<div class="cd-act" style="margin-top:4px"><button class="chip sm" data-cdkh title="운영노하우 게시판에 쌓기(생산 라인과 별개)">📚 운영노하우로</button></div>`;
  return `<div class="cd-card" data-cdid="${c.id}">
    ${kjReferenceMarkup(c.url, t, c.thumb, c.video)}
    <div class="cd-b">${cdStats(c)}${kjFit(c)}<div class="cd-acc"><span class="cd-cc1">${esc(cdCountry(c))}</span> ${esc(c.account || '인스타그램')}</div>
      <div class="cd-ti">${esc(t)}</div>
      ${c.caption ? `<div class="cd-cap">${esc(c.caption.slice(0, 220))}</div>` : ''}
      ${c.note ? `<div class="cd-note">💬 ${esc(c.note)}</div>` : ''}
      <div class="cd-meta">${c.src === 'manual' ? '직접 추가' : '공유 @' + esc(c.shared_by || '?')} · ${cdDate(c.shared_at || c.created_at)}</div>
      ${acts}${khb}</div></div>`;
}
async function cdSet(c, patch){
  const { data, error } = await sb.from('kj_candidates').update({ ...patch, decided_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', c.id).select('id');
  if (error || !data || !data.length) { uiAlert(error ? cleanErr(error.message) : '저장되지 않았습니다(권한 확인).'); return false; }
  Object.assign(c, patch); return true;
}
async function cdMove(c, team){
  // v93 미리보기가 아직 안 온 후보도 카드 제목이 겹치지 않게 — 계정이나 코드를 붙인다
  const fb = '인스타 레퍼런스' + (c.account ? ' · ' + c.account : c.shortcode ? ' · ' + c.shortcode : '');
  const title = (c.title || (c.caption || '').split('\n').find(x => x.trim()) || fb).replace(/\s+/g, ' ').trim().slice(0, 60);
  const { data, error } = await sb.from('contents').insert({ title, stage: IDEA, team_tag: team, reference_url: c.url, ref_video: c.video || null, ref_thumb: c.thumb || null,
    next_action: `콘텐츠 후보(${cdRoomRow(cdRoomOf(c))[2]})에서 넘어옴 · ${c.account || ''}${c.note ? ' · 메모: ' + c.note : ''}`.slice(0, 500) }).select('id').single();
  if (error) return uiAlert(cleanErr(error.message));
  if (await cdSet(c, { status: 'moved', team_tag: team, content_id: data.id })) { await refresh(); poToast(`생산 라인(${TEAM_LABEL[team]}) 아이디어로 넘겼습니다.`); }
}
async function renderCands(){
  if (!cdLoaded) { if (cdBusy || Date.now() - cdErrAt < 30000) return; cdBusy = true; const e = await loadCands(); cdBusy = false; if (e) return; }
  const v = document.getElementById('view-cands'); if (!v || v.classList.contains('hide')) return;
  await loadPush();
  const inRoom = CANDS.filter(c => cdRoomOf(c) === cdRoom);
  const cnt = s => inRoom.filter(c => c.status === s).length;
  const rooms = document.getElementById('cd-rooms');
  if (rooms) {
    rooms.innerHTML = CD_ROOMS.map(([k, l]) => { const n = CANDS.filter(c => cdRoomOf(c) === k && c.status === 'new').length;
      return `<button class="chip ch ${k === cdRoom ? 'on' : ''}" data-cdroom="${k}">${l}${n ? ' <b>' + n + '</b>' : ''}</button>`; }).join('');
    rooms.querySelectorAll('[data-cdroom]').forEach(b => b.onclick = () => { cdRoom = b.dataset.cdroom;
      try { localStorage.setItem('kj_cdroom', cdRoom); } catch (e) {} renderCands(); });
  }
  const rh = document.getElementById('cd-room-h'); if (rh) rh.textContent = cdRoomRow(cdRoom)[2] + '에 공유된 레퍼런스입니다.';
  const chips = document.getElementById('cd-chips');
  chips.innerHTML = [['new', '새 후보'], ['moved', '넘김'], ['dropped', '드랍']].map(([k, l]) => `<button class="chip ${k === cdTab ? 'on' : ''}" data-cdtab="${k}">${l} ${cnt(k)}</button>`).join('') + '<button class="chip" id="cd-reload" title="새로 불러오기">↻</button>' + `<span class="cd-sort">${[['fit', '🎯 김제조 연관순'], ['hot', '🔥 터진 순'], ['new', '최신순']].map(([k, l]) => `<button class="chip sm ${cdSort === k ? 'on' : ''}" data-cdsort="${k}">${l}</button>`).join('')}</span>`;
  chips.querySelectorAll('[data-cdtab]').forEach(b => b.onclick = () => { cdTab = b.dataset.cdtab; renderCands(); });
  chips.querySelector('#cd-reload').onclick = async () => { cdLoaded = false; await renderCands(); };
  chips.querySelectorAll('[data-cdsort]').forEach(b => b.onclick = () => { cdSort = b.dataset.cdsort; try { localStorage.setItem('kj_cdsort', cdSort); } catch (e) {} renderCands(); });
  const tabAll = inRoom.filter(c => c.status === cdTab);
  const ccN = k => tabAll.filter(c => cdCountry(c) === k).length;
  chips.insertAdjacentHTML('beforeend', `<span class="cd-sort cd-cc">${[['', '모든 국가 ' + tabAll.length], ...CD_CC.filter(([k]) => ccN(k) || k === cdCc).map(([k, l]) => [k, l + ' ' + ccN(k)])].map(([k, l]) => `<button class="chip sm ${cdCc === k ? 'on' : ''}" data-cdcc="${k}">${l}</button>`).join('')}</span>`);
  chips.querySelectorAll('[data-cdcc]').forEach(b => b.onclick = () => { cdCc = b.dataset.cdcc; try { localStorage.setItem('kj_cdcc', cdCc); } catch (e) {} renderCands(); });
  const list = tabAll.filter(c => !cdCc || cdCountry(c) === cdCc);
  if (cdSort === 'fit') list.sort((a, b) => (b.fit_score == null ? -1 : +b.fit_score) - (a.fit_score == null ? -1 : +a.fit_score) || cdX(b) - cdX(a));
  else if (cdSort === 'hot') list.sort((a, b) => cdX(b) - cdX(a) || (b.views || 0) - (a.views || 0));
  const box = document.getElementById('cd-list');
  box.innerHTML = list.length ? `<div class="cd-grid">${list.map(cdCard).join('')}</div>` : `<p class="lede" style="margin-top:14px">${cdTab === 'new' ? '새 후보가 없습니다. ' + cdRoomRow(cdRoom)[2] + '에 릴스를 공유하면 20분 안에 여기 들어옵니다.' : '없습니다.'}</p>`;
  const get = el => CANDS.find(c => c.id === el.closest('[data-cdid]').dataset.cdid);
  box.querySelectorAll('[data-cdmv]').forEach(b => b.onclick = async () => { b.disabled = true; await cdMove(get(b), b.dataset.cdmv); cdBadge(); renderCands(); });
  box.querySelectorAll('[data-cdmass]').forEach(b => b.onclick = () => { const c = get(b); kjMassModal([{ cand_id: c.id, label: c.title || c.account || '후보' }]); });
  box.querySelectorAll('[data-cdkh]').forEach(b => b.onclick = async () => { const c = get(b); b.disabled = true; const id = await khAdd({ url: c.url, thumb: c.thumb, video: c.video, account: c.account, title: c.title, caption: c.caption, src: 'cand', src_id: c.id, views: c.views, likes: c.likes, comments: c.comments, ratio: (c.views_x != null || c.eng_x != null) ? cdX(c) : null }); b.textContent = id ? '📚 운영노하우에 넣음' : '📚 운영노하우로'; b.disabled = !!id; });
  box.querySelectorAll('[data-cddrop]').forEach(b => b.onclick = async () => { if (await cdSet(get(b), { status: 'dropped' })) { cdBadge(); renderCands(); } });
  box.querySelectorAll('[data-cdback]').forEach(b => b.onclick = async () => { if (await cdSet(get(b), { status: 'new' })) { cdBadge(); renderCands(); } });
  box.querySelectorAll('[data-cddel]').forEach(b => b.onclick = async () => { const c = get(b); if (!await uiConfirm('이 후보를 지웁니다.\n목록에서 사라지고 다시 수집되지 않습니다.', { ok: '지우기', danger: true })) return; if (await cdSet(c, { status: 'deleted' })) { CANDS = CANDS.filter(x => x !== c); cdBadge(); renderCands(); } });
}
$('#cd-add') && ($('#cd-add').onclick = async () => {
  const u = kjCleanUrl($('#cd-url').value.trim()); if (!/^https?:\/\//.test(u)) return uiAlert('릴스·게시물 링크를 넣어 주세요.');
  const sc = (u.match(/\/(?:reel|reels|p|tv)\/([\w-]+)/) || [])[1] || null;
  const { error } = await sb.from('kj_candidates').insert({ src: 'manual', url: u, shortcode: sc, ext_key: cdRoom + ':' + (sc || 'manual:' + u), shared_at: new Date().toISOString() });
  if (error) return uiAlert(/duplicate|unique/i.test(error.message) ? '이미 후보에 있는 링크입니다.' : cleanErr(error.message));
  $('#cd-url').value = ''; cdLoaded = false; cdTab = 'new'; await renderCands(); poToast(`${cdRoomRow(cdRoom)[1]} 후보에 넣었습니다. 미리보기는 20분 안에 채워집니다.`);
});


/* ---------- v54 🔎 분석 대상 · 🏭 대본 양산 (운영관리 탭, 10-26 대표 요청) ----------
   분석 대상: kj_targets 최근 게시물 조회수를 n8n 46이 인스타 공식 API로 수집(kj_tposts). v80: 출처(sources) 표시·필터 제거
     → 계정 평소(중앙값) 대비 2.5배↑·2만↑ 또는 30만↑ = 🔥 터진 영상 → AI가 주제·형식·훅·김제조 각도 태깅
   대본 양산: 고른 영상·콘텐츠 후보·링크 → 형식(kj_formats) + 김제조 대본 스킬로 초안 N개(kj-anal 함수) → 하나 골라 생산 라인(대본 단계)으로 */
let anReg = (() => { try { return localStorage.getItem('kj_anreg') || '국내'; } catch (e) { return '국내'; } })();   // 12-07 대표: 국내 / 영어권 분리
let anTab = 'week', anSel = new Set(), anDays = 90, anFmt = '', anSort = 'score', anData = null, msTimer = null, anPush = false;
let anTSel = new Set(), anTSort = 'followers', anTDesc = true;   // v80 계정 탭: 다중 선택 + 정렬
/* v108 (11-15 대표 지시) 분석 대상 재분류 — 계정마다 시장(한국·미국·중국) · 계정 유형(5유형) · 주제(뷰티·건강일반·영양제)
   영상 틀은 6종(판정·검증·고민해결·추구미·제형·리듬·감성무드)으로 정리. 옛 틀 이름은 화면에서 새 이름으로 바꿔 보여 준다. */
const AN_MK = ['한국', '미국', '중국'], AN_CC = ['리뷰·검증형', '고민→변화형', '추구미형', '제형·리듬형', '감성무드형'], AN_SJ = ['뷰티', '건강일반', '영양제', '제외'];
const AN_FMT_MAP = { '처방형': '고민해결형', '이야기형': '추구미형', '순위형': '판정형', '평가형': '판정형', '문답형': '', '기타': '' };
const anF = p => (p.fmt_guess in AN_FMT_MAP) ? AN_FMT_MAP[p.fmt_guess] : (p.fmt_guess || '');
let anMk = '', anCc = '', anSj = '', anTMk = '', anTCc = '', anTSj = '', anTArc = false;
const anSubj = (p, tg) => p.subject || (tg && tg.subject) || '';
const kjFnUrl = () => String(window.SUPABASE_URL).replace(/\/+$/, '') + '/functions/v1/kj-anal';
async function kjFn(body){
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(kjFnUrl(), { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, apikey: window.SUPABASE_ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ error: '응답 오류 ' + r.status }));
}
/* 11-16 대표: 분석 대상이 느림(게시물 2,400개를 매번 새로 받음, 약 4초) → 지난번 데이터를 브라우저(IndexedDB)에 두고 바로 보여 준 뒤 뒤에서 새로 받아 바꿔 끼운다 */
function anIdb(){ return new Promise((res, rej) => { const r = indexedDB.open('kjcache', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function anCacheGet(k){ try { const d = await anIdb(); return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
async function anCacheSet(k, v){ try { const d = await anIdb(); d.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) {} }
let anBg = null, anRerender = null;
async function loadAnal(){
  const c = await anCacheGet('anal_v2');
  if (c && c.d && Date.now() - c.at < 7 * 864e5) {
    anData = c.d;
    if (!anBg) anBg = loadAnalFresh().then(() => { anBg = null; if (anRerender) { try { anRerender(); } catch (e) {} } }).catch(() => { anBg = null; });
    return;
  }
  await loadAnalFresh();
}
async function loadAnalFresh(){
  const [t, p, th, ca] = await Promise.all([
    sb.from('kj_targets').select('*').order('influence', { ascending: false, nullsFirst: false }),
    sb.from('kj_tposts').select('id,handle,caption,permalink,posted_at,views,likes,comments,ratio,hot,topic,hook,kj_angle,fmt_guess,subject,status,content_id,product_type,thumb,video,created_at,ai_at,decided_at').order('views', { ascending: false, nullsFirst: false }).limit(1500),
    sb.from('kj_tposts').select('id,handle,caption,permalink,posted_at,views,likes,comments,ratio,hot,topic,hook,kj_angle,fmt_guess,status,content_id,product_type,thumb,video,created_at,ai_at,decided_at').like('product_type', 'THREADS%').order('posted_at', { ascending: false, nullsFirst: false }).limit(900),
    sb.from('kj_tposts').select('id,handle,caption,permalink,posted_at,views,likes,comments,ratio,hot,topic,hook,kj_angle,fmt_guess,subject,status,content_id,product_type,thumb,video,created_at,ai_at,decided_at').eq('media_type', 'CAROUSEL_ALBUM').gte('posted_at', new Date(Date.now() - 90 * 864e5).toISOString()).order('posted_at', { ascending: false }).limit(2500)]);
  const isThr = x => /^THREADS/.test(x.product_type || '');
  anData = { targets: t.data || [], posts: (p.data || []).filter(x => !isThr(x)), threads: th.data || [], caro: (ca && ca.data) || [], err: t.error || p.error };
  if (!anData.err) anCacheSet('anal_v2', { at: Date.now(), d: anData });
}
const anScore = p => (p.ratio || 1) * Math.log10(Math.max(10, p.views || 10));   // 11-26 밀기 가중치 제거
function anPerf(p){
  const v = +p.views || 0, lk = +p.likes || 0, cm = +p.comments || 0, r = +p.ratio || 0;
  const er = v ? ((lk + cm) / v * 100) : 0;
  const days = p.posted_at ? Math.max(0, Math.floor((Date.now() - new Date(p.posted_at)) / 864e5)) : null;
  const tone = r >= 3 ? '#d9480f' : r >= 1.5 ? '#e67700' : r > 0 && r < 0.8 ? '#868e96' : '#2b8a3e';
  const bg = r >= 3 ? '#fff4e6' : r >= 1.5 ? '#fff9db' : '#f1f3f5';
  const pill = (t, s) => `<span style="display:inline-block;padding:2px 7px;margin:2px 3px 2px 0;border-radius:10px;background:#fff;border:1px solid #dee2e6;font-size:12px;color:#343a40;white-space:nowrap">${t}${s ? `<b style="margin-left:3px">${s}</b>` : ''}</span>`;
  return `<div class="an-perf" style="margin:0 0 6px;padding:8px 10px;border-radius:10px;background:${bg};line-height:1.5">
    <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">
      <span style="font-size:18px;font-weight:800;color:#212529">▶ ${opsN(v)}</span>
      ${r ? `<span style="font-size:13px;font-weight:700;color:${tone}">${p.hot || r >= 3 ? '🔥 ' : ''}평소의 ${r}배</span>` : ''}
    </div>
    <div>${pill('♥', opsN(lk))}${pill('💬', opsN(cm))}${v ? pill('반응률', er.toFixed(er < 1 ? 2 : 1) + '%') : ''}${days != null ? pill(days === 0 ? '오늘 게시' : days + '일 전') : ''}</div>
  </div>`;
}
function anCard(p, tg){
  const sel = anSel.has(p.id);
  return `<div class="an-card ${sel ? 'sel' : ''} ${p.status === 'starred' ? 'star' : ''}" data-anid="${esc(p.id)}">
    ${anPerf(p)}${kjReferenceMarkup(p.permalink, p.topic || p.handle, p.thumb, p.video)}
    <div class="an-b"><div class="an-acc">@${esc(p.handle)}${tg && tg.followers ? ' · ' + opsN(tg.followers) : ''}${p.posted_at ? ' · ' + (new Date(p.posted_at).getMonth() + 1) + '/' + new Date(p.posted_at).getDate() : ''}</div>
      ${p.topic ? `<div class="an-ti">${esc(p.topic)}</div>` : ''}
      <div class="an-acc">${[tg && tg.market, anSubj(p, tg)].filter(Boolean).map(esc).join(' · ')}</div>
      ${p.hook ? `<div class="an-hook">“${esc(p.hook)}”</div>` : `<div class="an-cap">${esc((p.caption || '').slice(0, 110))}</div>`}
      ${p.kj_angle ? `<div class="an-angle">💡 ${esc(p.kj_angle)}</div>` : ''}
      <div class="an-act">${p.status === 'mass' ? '<span class="an-st">🏭 양산 중</span>' : p.status === 'line' ? '<span class="an-st">✅ 생산 라인</span>' : `<label class="an-chk"><input type="checkbox" data-ansel ${sel ? 'checked' : ''}> 선택</label>
        <button class="chip sm" data-anmass>🏭 양산</button><button class="chip sm" data-anstar>${p.status === 'starred' ? '★' : '☆'}</button>
        <button class="chip sm" data-anline="웰" title="웰니스박스 라인 아이디어로">→웰니스</button><button class="chip sm" data-anline="솔" title="솔루션즈 라인 아이디어로">→솔루션즈</button><button class="chip sm" data-anline="기타" title="롱폼/퀵릴스/캐러셀 라인 아이디어로">→롱폼</button><button class="chip sm" data-anline="중" title="중국 라인 아이디어로">→중국</button><button class="chip sm" data-anline="미" title="미국 라인 아이디어로">→미국</button><button class="chip sm" data-ankh title="운영노하우 게시판에 쌓기">📚 노하우</button><button class="chip sm cd-del" data-androp>드랍</button><button class="chip sm cd-del" data-anacc="${esc(p.handle)}" title="이 계정을 분석 대상에서 지웁니다 (그 계정 영상 전부)">@계정 삭제</button>`}</div></div></div>`;
}
async function renderOpsAnal(body){
  if (!anData) { body.innerHTML = '<p class="lede">불러오는 중…</p>'; await loadAnal(); }
  anRerender = () => { if (document.body.contains(body)) { const y = window.scrollY; Promise.resolve(renderOpsAnal(body)).then(() => window.scrollTo(0, y)); } };
  await loadPush();
  if (anReg === '영어권') return renderAnEn(body);
  const { targets, posts } = anData; const T = new Map(targets.map(t => [t.handle, t]));
  const fetched = targets.filter(t => t.last_fetch && !t.fetch_error).length, errs = targets.filter(t => t.fetch_error).length;
  const since = anDays ? Date.now() - anDays * 86400000 : 0;
  let list = posts.filter(p => p.status !== 'dropped' && (!since || !p.posted_at || new Date(p.posted_at).getTime() >= since));
  if (anTab === 'hot') list = list.filter(p => p.hot);
  if (anFmt) list = list.filter(p => anF(p) === anFmt);
  const tgOf = p => T.get(p.handle) || {};
  list = list.filter(p => tgOf(p).active !== false || p.status === 'starred');
  list = list.filter(p => tgOf(p).market !== '미국');   // 12-07 영어권은 🇺🇸 화면에서
  if (anMk) list = list.filter(p => tgOf(p).market === anMk);
  if (anCc) list = list.filter(p => tgOf(p).concept === anCc);
  list = anSj ? list.filter(p => anSubj(p, tgOf(p)) === anSj) : list.filter(p => anSubj(p, tgOf(p)) !== '제외');
  if (anPush) list = list.filter(p => pushHit(p.topic, p.caption, p.hook, p.kj_angle));
  list.sort(anSort === 'views' ? (a, b) => (b.views || 0) - (a.views || 0) : anSort === 'new' ? (a, b) => String(b.posted_at).localeCompare(String(a.posted_at)) : (a, b) => anScore(b) - anScore(a));
  const fmts = ['판정형', '검증형', '고민해결형', '추구미형', '제형·리듬형', '감성무드형'].filter(f => posts.some(p => p.hot && anF(p) === f));
  const chip = (attr, v, cur, l) => `<button class="chip sm ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(String(v))}">${esc(l)}</button>`;
  const krT = targets.filter(t => t.market !== '미국'), krS = new Set(krT.map(t => t.handle)), krP = posts.filter(p => krS.has(p.handle));
  body.innerHTML = `<div class="an-head">${anSeg()}<b>${krT.length}계정</b> · 수집 ${fetched}${errs ? ` · 오류 ${errs}` : ''} · 영상 ${krP.length} · 🔥 ${krP.filter(p => p.hot).length}
      <button class="chip sm" id="an-re">↻</button><button class="chip sm" id="an-addjump">＋ 계정 추가·삭제</button>${posts.some(p => p.hot && !p.ai_at) ? '<button class="chip sm" id="an-tag">🤖 AI 분류 지금</button>' : ''}</div>
    
    <div class="an-tabs">${chip('data-antab', 'week', anTab, '⭐ 이번 주 30개')}${chip('data-antab', 'hot', anTab, '🔥 추천')}${chip('data-antab', 'all', anTab, '📊 전체 영상')}${chip('data-antab', 'caro', anTab, '🖼 캐러셀')}${chip('data-antab', 'targets', anTab, '👥 계정 ' + targets.length)}</div>
    <div id="an-body"></div>`;
  body.querySelector('#an-re').onclick = async () => { anData = null; anWeek = null; anOwn = null; renderOpsAnal(body); };
  body.querySelector('#an-addjump').onclick = () => { anTab = 'targets'; renderOpsAnal(body); setTimeout(() => { const i = body.querySelector('#an-h'); if (i) i.focus(); }, 60); };
  const tb = body.querySelector('#an-tag'); if (tb) tb.onclick = async () => { tb.disabled = true; tb.textContent = '분류 중…'; const j = await kjFn({ action: 'tag_now' }); if (j.error) uiAlert(j.error); anData = null; renderOpsAnal(body); };
  body.querySelectorAll('[data-antab]').forEach(b => b.onclick = () => { anTab = b.dataset.antab; renderOpsAnal(body); });
  anRegWire(body);
  const ab = body.querySelector('#an-body');
  if (anTab === 'thr') anTab = 'hot';   // 11-26 대표: 쓰레드 탭 없앰
  if (anTab === 'week') return renderAnWeek(ab, body, T);
  if (anTab === 'own') { anTab = 'week'; return renderAnWeek(ab, body, T); }   // 12-11 우리 결과 → 성과·정리
  if (anTab === 'targets') return renderAnTargets(ab, body);
  if (anTab === 'caro') return renderAnCaro(ab, body, T);
  ab.innerHTML = `<div class="an-filters"><span>기간</span>${[[30, '30일'], [90, '90일'], [0, '전체']].map(([v, l]) => chip('data-andays', v, anDays, l)).join('')}
      <span>정렬</span>${chip('data-ansort', 'score', anSort, '추천순')}${chip('data-ansort', 'views', anSort, '조회수')}${chip('data-ansort', 'new', anSort, '최신')}
      
      <br><span>시장</span>${chip('data-anmk', '', anMk, '전체')}${AN_MK.filter(v => v !== '미국').map(v => chip('data-anmk', v, anMk, v)).join('')}
      <span>주제</span>${chip('data-ansj', '', anSj, '전체')}${AN_SJ.slice(0, 3).map(v => chip('data-ansj', v, anSj, v)).join('')}
      
      </div>
    ${anTab === 'hot' ? '<p class="an-note">🔥 = 그 계정 평소(최근 영상 중앙값) 대비 2.5배 이상이면서 2만 회 이상, 또는 30만 회 이상. 추천순 = 배수 × 조회수 규모.</p>' : ''}
    <div class="an-grid">${list.slice(0, 240).map(p => anCard(p, T.get(p.handle))).join('') || '<p class="lede">아직 없습니다.</p>'}</div>
    <div class="an-bar ${anSel.size ? '' : 'hide'}" id="an-bar"><b>${anSel.size}개 선택</b><button class="btn sm" id="an-go">🏭 대본 양산으로</button><button class="chip sm" id="an-clr">선택 해제</button></div>`;
  const re = () => renderOpsAnal(body);
  ab.querySelectorAll('[data-andays]').forEach(b => b.onclick = () => { anDays = +b.dataset.andays; re(); });
  ab.querySelectorAll('[data-ansort]').forEach(b => b.onclick = () => { anSort = b.dataset.ansort; re(); });
  ab.querySelectorAll('[data-anfmt]').forEach(b => b.onclick = () => { anFmt = b.dataset.anfmt; re(); });
  ab.querySelectorAll('[data-anmk]').forEach(b => b.onclick = () => { anMk = b.dataset.anmk; re(); });
  ab.querySelectorAll('[data-ancc]').forEach(b => b.onclick = () => { anCc = b.dataset.ancc; re(); });
  ab.querySelectorAll('[data-ansj]').forEach(b => b.onclick = () => { anSj = b.dataset.ansj; re(); });
  const pf = ab.querySelector('#an-pushf'); if (pf) pf.onclick = () => { anPush = !anPush; re(); };
  const P = el => posts.find(p => p.id === el.closest('[data-anid]').dataset.anid);
  const upd = async (p, patch) => { const { data, error } = await sb.from('kj_tposts').update({ ...patch, decided_at: new Date().toISOString() }).eq('id', p.id).select('id'); if (error || !data?.length) { uiAlert(error ? cleanErr(error.message) : '저장 안 됨'); return false; } Object.assign(p, patch); return true; };
  ab.querySelectorAll('[data-ansel]').forEach(c => c.onchange = () => { const p = P(c); c.checked ? anSel.add(p.id) : anSel.delete(p.id); re(); });
  ab.querySelectorAll('[data-anstar]').forEach(b => b.onclick = async () => { const p = P(b); if (await upd(p, { status: p.status === 'starred' ? 'new' : 'starred' })) re(); });
  ab.querySelectorAll('[data-ankh]').forEach(b => b.onclick = async () => { const p = P(b); b.disabled = true; const id = await khAdd({ url: p.permalink, thumb: p.thumb, video: p.video, account: '@' + p.handle, title: p.topic || '', caption: p.caption, src: 'tpost', src_id: p.id, views: p.views, likes: p.likes, comments: p.comments, ratio: p.ratio }); b.textContent = id ? '📚 넣음' : '📚 노하우'; b.disabled = !!id; });
  ab.querySelectorAll('[data-androp]').forEach(b => b.onclick = async () => { const p = P(b); if (await upd(p, { status: 'dropped' })) { anSel.delete(p.id); re(); } });
  ab.querySelectorAll('[data-anacc]').forEach(b => b.onclick = () => anDelete([b.dataset.anacc], body));
  ab.querySelectorAll('[data-anmass]').forEach(b => b.onclick = () => kjMassModal([{ post_id: P(b).id, label: '@' + P(b).handle + ' ' + (P(b).topic || '') }]));
  ab.querySelectorAll('[data-anline]').forEach(b => b.onclick = async () => {
    const p = P(b); const team = b.dataset.anline; if (!TEAM_LABEL[team] || b.disabled) return; ab.querySelectorAll('[data-anid="' + p.id + '"] [data-anline]').forEach(x => x.disabled = true);
    const title = (p.topic ? p.topic + ' — ' : '') + ((p.caption || '').split('\n').find(x => x.trim()) || '@' + p.handle);
    const { data, error } = await sb.from('contents').insert({ title: title.replace(/\s+/g, ' ').slice(0, 60), stage: IDEA, team_tag: team, reference_url: p.permalink, ref_video: p.video || null, ref_thumb: p.thumb || null,
      next_action: `🔎 분석 대상(@${p.handle}, 조회 ${opsN(p.views)}${p.ratio ? ', 평소의 ' + p.ratio + '배' : ''})에서 넘어옴${p.kj_angle ? ' · 각도: ' + p.kj_angle : ''}`.slice(0, 500) }).select('id').single();
    if (error) return uiAlert(cleanErr(error.message));
    await upd(p, { status: 'line', content_id: data.id }); await refresh(); poToast(`생산 라인(${TEAM_LABEL[team]}) 아이디어로 넘겼습니다.`); re(); });
  const go = ab.querySelector('#an-go'); if (go) go.onclick = () => kjMassModal([...anSel].map(id => { const p = posts.find(x => x.id === id); return { post_id: id, label: '@' + (p ? p.handle + ' ' + (p.topic || '') : id) }; }), () => { anSel.clear(); });
  const clr = ab.querySelector('#an-clr'); if (clr) clr.onclick = () => { anSel.clear(); re(); };
}

/* 11-26 대표: 🖼 캐러셀 신설 — 분석 대상 계정의 캐러셀(여러 장 게시물). 캐러셀은 조회수가 공개되지 않아
   (좋아요+댓글)을 그 계정 캐러셀 중앙값과 비교한 '평소의 N배'로 고른다. 저장·공유는 남의 게시물이라 볼 수 없다. */
let caDays = 30, caSort = 'ratio';
function renderAnCaro(ab, body, T){
  const all = (anData.caro || []).filter(p => p.status !== 'dropped');
  const eng = p => (+p.likes || 0) + (+p.comments || 0);
  const byH = {};
  all.forEach(p => { (byH[p.handle] = byH[p.handle] || []).push(eng(p)); });
  const med = {};
  Object.keys(byH).forEach(h => { const v = byH[h].slice().sort((x, y) => x - y); med[h] = v.length ? v[Math.floor(v.length / 2)] : 0; });
  const rt = p => med[p.handle] ? Math.round(eng(p) / med[p.handle] * 10) / 10 : 0;
  const since = Date.now() - caDays * 864e5;
  let list = all.filter(p => p.posted_at && new Date(p.posted_at).getTime() >= since);
  list = list.filter(p => { const t = T.get(p.handle) || {}; return t.active !== false && t.subject !== '제외'; });
  list.sort(caSort === 'likes' ? (x, y) => eng(y) - eng(x) : caSort === 'new' ? (x, y) => String(y.posted_at).localeCompare(String(x.posted_at)) : (x, y) => (rt(y) * Math.log10(Math.max(10, eng(y)))) - (rt(x) * Math.log10(Math.max(10, eng(x)))));
  const chip = (attr, v, cur, l) => `<button class="chip sm ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(String(v))}">${esc(l)}</button>`;
  const card = p => { const r = rt(p), e = eng(p), tg = T.get(p.handle) || {}, days = Math.max(0, Math.floor((Date.now() - new Date(p.posted_at)) / 864e5));
    return `<div class="an-card ${p.status === 'starred' ? 'star' : ''}" data-caid="${esc(p.id)}">
      <div class="an-perf" style="margin:0 0 6px;padding:8px 10px;border-radius:10px;background:${r >= 3 ? '#fff4e6' : r >= 1.5 ? '#fff9db' : '#f1f3f5'};line-height:1.5">
        <span style="font-size:18px;font-weight:800">♥ ${opsN(+p.likes || 0)}</span> <span style="font-size:14px;font-weight:700">💬 ${opsN(+p.comments || 0)}</span>
        ${r ? ` <span style="font-size:13px;font-weight:700;color:${r >= 3 ? '#d9480f' : r >= 1.5 ? '#e67700' : '#868e96'}">${r >= 3 ? '🔥 ' : ''}평소의 ${r}배</span>` : ''}
        <div style="font-size:12px;color:#495057">${days === 0 ? '오늘 게시' : days + '일 전'}${e && p.comments ? ' · 댓글 비중 ' + Math.round(p.comments / e * 100) + '%' : ''}</div></div>
      ${kjReferenceMarkup(p.permalink, p.topic || p.handle, p.thumb, null)}
      <div class="an-b"><div class="an-acc">@${esc(p.handle)}${tg.followers ? ' · ' + opsN(tg.followers) : ''}</div>
        ${p.topic ? `<div class="an-ti">${esc(p.topic)}</div>` : ''}
        <div class="an-cap">${esc((p.caption || '').slice(0, 140))}</div>
        <div class="an-act">${p.status === 'line' ? '<span class="an-st">✅ 생산 라인</span>' : `<button class="chip sm" data-castar>${p.status === 'starred' ? '★' : '☆'}</button>
          <button class="chip sm" data-caline="기타" title="롱폼/퀵릴스/캐러셀 라인 아이디어로">→캐러셀 라인</button><button class="chip sm" data-caline="솔">→솔루션즈</button><button class="chip sm" data-caline="웰">→웰니스</button>
          <button class="chip sm cd-del" data-cadrop>드랍</button>`}</div></div></div>`; };
  ab.innerHTML = `<div class="an-filters"><span>기간</span>${[[7, '7일'], [30, '30일'], [90, '90일']].map(([v, l]) => chip('data-cadays', v, caDays, l)).join('')}
      <span>정렬</span>${chip('data-casort', 'ratio', caSort, '추천순')}${chip('data-casort', 'likes', caSort, '반응 많은 순')}${chip('data-casort', 'new', caSort, '최신')}</div>
    <p class="an-note">분석 대상 계정의 캐러셀 ${list.length}개. 캐러셀은 조회수가 공개되지 않아 <b>좋아요+댓글</b>을 그 계정 캐러셀 평소값과 비교합니다. 추천순 = 배수 × 반응 규모. 댓글 비중이 높으면 질문을 부르는 글입니다.</p>
    <div class="an-grid">${list.slice(0, 240).map(card).join('') || '<p class="lede">이 기간에 모은 캐러셀이 없습니다.</p>'}</div>`;
  const re = () => renderAnCaro(ab, body, T);
  ab.querySelectorAll('[data-cadays]').forEach(b => b.onclick = () => { caDays = +b.dataset.cadays; re(); });
  ab.querySelectorAll('[data-casort]').forEach(b => b.onclick = () => { caSort = b.dataset.casort; re(); });
  const P = el => all.find(x => x.id === el.closest('[data-caid]').dataset.caid);
  const upd = async (p, patch) => { const { data, error } = await sb.from('kj_tposts').update({ ...patch, decided_at: new Date().toISOString() }).eq('id', p.id).select('id'); if (error || !data?.length) { uiAlert(error ? cleanErr(error.message) : '저장 안 됨'); return false; } Object.assign(p, patch); return true; };
  ab.querySelectorAll('[data-castar]').forEach(b => b.onclick = async () => { const p = P(b); if (await upd(p, { status: p.status === 'starred' ? 'new' : 'starred' })) re(); });
  ab.querySelectorAll('[data-cadrop]').forEach(b => b.onclick = async () => { const p = P(b); if (await upd(p, { status: 'dropped' })) re(); });
  ab.querySelectorAll('[data-caline]').forEach(b => b.onclick = async () => {
    const p = P(b); const team = b.dataset.caline; if (!TEAM_LABEL[team] || b.disabled) return; b.disabled = true;
    const title = (p.topic ? p.topic + ' — ' : '') + ((p.caption || '').split('\n').find(x => x.trim()) || '@' + p.handle);
    const { data, error } = await sb.from('contents').insert({ title: title.replace(/\s+/g, ' ').slice(0, 60), stage: IDEA, team_tag: team, reference_url: p.permalink, ref_thumb: p.thumb || null,
      next_action: `🖼 분석 대상 캐러셀(@${p.handle}, ♥${opsN(+p.likes || 0)} 💬${opsN(+p.comments || 0)}, 평소의 ${rt(p)}배)에서 넘어옴`.slice(0, 500) }).select('id').single();
    if (error) { b.disabled = false; return uiAlert(cleanErr(error.message)); }
    await upd(p, { status: 'line', content_id: data.id }); await refresh(); poToast(`생산 라인(${TEAM_LABEL[team]}) 아이디어로 넘겼습니다.`); re(); });
}
/* v87 🧵 쓰레드 — 분석 대상 계정이 같은 아이디로 쓰는 쓰레드를 모아 벤치마크 재료로 쓴다.
   AI 컴퓨터의 수집기(D:\AI\Automations\kj_threads)가 쓰레드 공개 프로필을 읽어 kj_tposts 에 넣는다.
   product_type='THREADS_PROFILE' = 계정 한 줄(likes 칸에 쓰레드 팔로워), 'THREADS' = 글 한 개. */
let anThrSort = 'new', anThrAcc = '';
function renderAnThreads(ab, body){
  const all = anData.threads || [];
  const accs = all.filter(x => x.product_type === 'THREADS_PROFILE');
  const folOf = new Map(accs.map(a => [a.handle, a.likes || 0]));
  let posts = all.filter(x => x.product_type === 'THREADS' && x.status !== 'dropped');
  if (anThrAcc) posts = posts.filter(p => p.handle === anThrAcc);
  posts = posts.slice().sort(anThrSort === 'fol'
    ? (a, b) => (folOf.get(b.handle) || 0) - (folOf.get(a.handle) || 0)
    : (a, b) => String(b.posted_at || '').localeCompare(String(a.posted_at || '')));
  const star = posts.filter(p => p.status === 'starred').length;
  const chip = (attr, v, cur, l) => `<button class="chip sm ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(String(v))}">${esc(l)}</button>`;
  const top = accs.slice().sort((a, b) => (b.likes || 0) - (a.likes || 0));
  ab.innerHTML = `<p class="an-note">분석 대상(한국어 운영) 계정 중 <b>같은 아이디로 쓰레드를 하는 ${accs.length}곳</b>입니다. 남이 쓴 글을 <b>★ 벤치마크</b>로 담아 두면, 그 틀·호흡을 본떠 말투와 단어만 바꾼 우리 쓰레드 초안을 만들 때 재료로 씁니다. (※ 남의 문장을 그대로 쓰지 않습니다)</p>
    <div class="an-filters"><span>정렬</span>${chip('data-athrs', 'new', anThrSort, '최신')}${chip('data-athrs', 'fol', anThrSort, '팔로워 많은 곳')}
      <span>계정</span>${chip('data-athra', '', anThrAcc, '전체 ' + posts.length)}${top.filter(a => all.some(x => x.product_type === 'THREADS' && x.handle === a.handle)).slice(0, 14).map(a => chip('data-athra', a.handle, anThrAcc, '@' + a.handle)).join('')}</div>
    ${star ? `<p class="an-note">★ 벤치마크로 담은 글 <b>${star}개</b>. 쓰레드 초안을 만들 때 이 글들의 구성을 참고합니다.</p>` : ''}
    <div class="thr-grid">${posts.slice(0, 200).map(p => `<div class="thr-card ${p.status === 'starred' ? 'star' : ''}" data-thrid="${esc(p.id)}">
      <div class="thr-h"><a href="${esc(p.permalink)}" target="_blank" rel="noopener">@${esc(p.handle)}</a>
        <span>${folOf.get(p.handle) ? opsN(folOf.get(p.handle)) : '-'}${p.posted_at ? ' · ' + String(p.posted_at).slice(0, 10) : ''}</span></div>
      <div class="thr-t">${esc(p.caption || '')}</div>
      <div class="thr-b"><button class="chip sm" data-thrstar>${p.status === 'starred' ? '★ 담음' : '☆ 벤치마크'}</button>
        <button class="chip sm" data-thrcopy>복사</button>
        <a class="chip sm" href="${esc(p.permalink)}" target="_blank" rel="noopener">원문</a>
        <button class="chip sm cd-del" data-thrdrop>숨김</button></div></div>`).join('') || '<p class="lede">아직 모은 글이 없습니다.</p>'}</div>
    <details style="margin-top:14px"><summary>쓰레드를 하는 계정 ${accs.length}곳 (팔로워순)</summary>
      <div class="tbl-wrap"><table class="an-tbl"><tr><th>계정</th><th>쓰레드 팔로워</th><th>모은 글</th><th></th></tr>
      ${top.map(a => `<tr><td>@${esc(a.handle)}</td><td>${a.likes ? opsN(a.likes) : '-'}</td><td>${all.filter(x => x.product_type === 'THREADS' && x.handle === a.handle).length}</td>
        <td><a class="chip sm" href="${esc(a.permalink)}" target="_blank" rel="noopener">열기</a></td></tr>`).join('')}</table></div></details>`;
  const re = () => renderAnThreads(ab, body);
  ab.querySelectorAll('[data-athrs]').forEach(b => b.onclick = () => { anThrSort = b.dataset.athrs; re(); });
  ab.querySelectorAll('[data-athra]').forEach(b => b.onclick = () => { anThrAcc = b.dataset.athra; re(); });
  const P = el => all.find(x => x.id === el.closest('[data-thrid]').dataset.thrid);
  const set = async (p, patch) => { const { error } = await sb.from('kj_tposts').update(patch).eq('id', p.id); if (error) { uiAlert(cleanErr(error.message)); return false; } Object.assign(p, patch); return true; };
  ab.querySelectorAll('[data-thrstar]').forEach(b => b.onclick = async () => { const p = P(b); if (await set(p, { status: p.status === 'starred' ? 'new' : 'starred' })) re(); });
  ab.querySelectorAll('[data-thrdrop]').forEach(b => b.onclick = async () => { const p = P(b); if (await set(p, { status: 'dropped' })) re(); });
  ab.querySelectorAll('[data-thrcopy]').forEach(b => b.onclick = async () => { const p = P(b); try { await navigator.clipboard.writeText(p.caption || ''); poToast('복사했습니다.'); } catch (e) { uiAlert('복사가 막혔습니다. 글을 직접 긁어 주세요.'); } });
}

// v80 분석 대상 계정 — 출처 제거, 여러 개 한 번에 삭제, 열 눌러 정렬
async function anDelete(handles, body){
  const hs = [...new Set(handles)].filter(Boolean);
  if (!hs.length) return;
  const msg = hs.length === 1
    ? '@' + hs[0] + ' 을(를) 분석 대상에서 지울까요?\n모아 둔 그 계정 영상도 같이 지워집니다. (수집만 멈추려면 「사용」 체크를 끄세요)'
    : hs.length + '개 계정을 분석 대상에서 지울까요?\n' + hs.slice(0, 8).map(h => '@' + h).join(', ') + (hs.length > 8 ? ' 외 ' + (hs.length - 8) + '개' : '') + '\n모아 둔 그 계정 영상도 같이 지워집니다.';
  if (!await uiConfirm(msg)) return;
  await sb.from('kj_tposts').delete().in('handle', hs);
  const { error } = await sb.from('kj_targets').delete().in('handle', hs);
  if (error) return uiAlert(cleanErr(error.message));
  anTSel.clear(); anData = null; renderOpsAnal(body);
  poToast(hs.length + '개 계정을 지웠습니다.', 4000);
}
// v82 수집 오류를 읽을 수 있는 말로
function anErr(e){
  const s = String(e || '');
  if (/2207013|Invalid user id/.test(s)) return { s: '읽기 불가', t: '인스타가 이 아이디를 찾지 못합니다. 아이디가 바뀌었거나 없어진 계정이거나, 비즈니스·크리에이터가 아닌 개인 계정입니다. 둘 다 조회수를 모을 수 없습니다.' };
  if (/rate limit|throttl|\(#4\)|#613/i.test(s)) return { s: '한도 초과', t: '인스타 API 호출 한도에 걸렸습니다. 다음 수집 때 다시 시도합니다.' };
  if (/token|OAuthException|#190/i.test(s)) return { s: '연결 오류', t: '인스타 연결(토큰) 문제입니다. ' + s.slice(0, 160) };
  return { s: '오류', t: s };
}
const AN_REC = 'AI 추천 대기';   // 11-16 계정 추천: 사용 꺼짐 + sources 에 이 표시가 있으면 '추천 대기'
const anIsRec = t => !t.active && (t.sources || []).includes(AN_REC);
function renderAnTargets(ab, body){
  const K = { handle: t => String(t.handle || ''), followers: t => (t.followers || (t.influence ? t.influence * 10000 : 0) || 0),
              views: t => (t.median_views || 0), hot: t => (t.hot_n || 0), fetch: t => (t.last_fetch ? new Date(t.last_fetch).getTime() : 0) };
  const f = K[anTSort] || K.followers;
  const tchip = (attr, v, cur, l) => `<button class="chip sm ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(String(v))}">${esc(l)}</button>`;
  const cnt = (k, v) => anData.targets.filter(t => !anIsRec(t) && (anTArc || t.active !== false) && t[k] === v).length;
  const ts = anData.targets.filter(t => !anIsRec(t) && (anTArc || t.active !== false) && (!anTMk || t.market === anTMk) && (!anTCc || t.concept === anTCc) && (!anTSj || t.subject === anTSj)).sort((x, y) => { const a = f(x), b = f(y); const r = typeof a === 'string' ? a.localeCompare(b) : (a - b); return anTDesc ? -r : r; });
  const th = (k, l) => `<th data-antsort="${k}" style="cursor:pointer;white-space:nowrap">${l}${anTSort === k ? (anTDesc ? ' ▼' : ' ▲') : ''}</th>`;
  const n = anTSel.size;
  const bad = ts.filter(t => t.fetch_error && anErr(t.fetch_error).s === '읽기 불가');
  const recs = anData.targets.filter(anIsRec).sort((a, b) => (b.followers || 0) - (a.followers || 0));
  const recHtml = recs.length ? `<div class="an-rec"><div class="an-rec-h">⭐ 추천 계정 <span>${recs.length}</span><small>성과·꾸준함·상승세·관련성으로 매주 월요일에 고릅니다. <b>팔로업</b>을 누르면 바로 분석 대상에 들어가 다음 수집부터 영상이 모이고, <b>빼기</b>를 누르면 다시 추천하지 않습니다.</small></div>${recs.map(t => `<div class="an-rec-c"><div class="an-rec-t"><a href="https://www.instagram.com/${esc(t.handle)}/" target="_blank" rel="noopener"><b>@${esc(t.handle)}</b></a> ${esc(t.name || '')} <span class="rv-sub">${[t.market, t.subject].filter(Boolean).map(esc).join(' · ')}${t.followers ? ' · 팔로워 ' + opsN(t.followers) : ''}${t.median_views ? ' · 평소 조회 ' + opsN(t.median_views) : ''}</span>${t.info ? `<div class="an-info">${esc(t.info)}</div>` : ''}</div><div class="an-rec-b"><button class="btn sm" data-anrecok="${esc(t.handle)}">팔로업</button><button class="chip sm" data-anrecno="${esc(t.handle)}">빼기</button></div></div>`).join('')}</div>` : '';
  ab.innerHTML = recHtml + `<div class="an-filters"><input id="an-h" placeholder="@계정 추가 — 여러 개는 쉼표·줄바꿈, 인스타 링크도 됩니다" style="min-width:320px;flex:1"><input id="an-hm" placeholder="메모(선택)" style="max-width:200px"><button class="btn sm" id="an-hadd">＋ 추가</button></div>
    <p class="an-note">비즈니스·크리에이터 계정만 조회수 수집이 됩니다. <b>사용</b>을 끄면 수집에서만 빠지고 모아 둔 영상은 남습니다. <b>삭제</b>는 계정과 그 계정 영상까지 지웁니다. 제목 줄(팔로워·평소 조회 등)을 누르면 정렬됩니다.${bad.length ? ` <b style="color:var(--bad)">읽기 불가 ${bad.length}개</b> — 아이디가 바뀌었거나 개인 계정이라 조회수를 영영 못 모읍니다. 아래 버튼으로 한 번에 골라 지우세요.` : ''}</p>
    <div class="an-filters"><span>시장</span>${tchip('data-antmk', '', anTMk, '전체')}${AN_MK.map(v => tchip('data-antmk', v, anTMk, v + ' ' + cnt('market', v))).join('')}
      <span>주제</span>${tchip('data-antsj', '', anTSj, '전체')}${AN_SJ.map(v => tchip('data-antsj', v, anTSj, v + ' ' + cnt('subject', v))).join('')}
      
      <label class="an-chk"><input type="checkbox" id="an-tarc" ${anTArc ? 'checked' : ''}> 보관(사용 끈 계정)도 보기</label></div>
    <div class="an-filters"><label class="an-chk"><input type="checkbox" id="an-tall" ${n && n === ts.length ? 'checked' : ''}> 전체 선택</label>
      ${bad.length ? `<button class="chip sm" id="an-tbad">읽기 불가 ${bad.length}개 선택</button>` : ''}
      ${n ? `<button class="btn sm danger" id="an-tdel">선택한 ${n}개 삭제</button><button class="chip sm" id="an-tclr">선택 해제</button>` : '<span class="rv-sub">왼쪽 칸을 체크하면 여러 개를 한 번에 지울 수 있습니다</span>'}</div>
    <div class="tbl-wrap"><table class="an-tbl"><tr><th></th>${th('handle', '계정')}<th>시장</th><th>주제</th>${th('followers', '팔로워')}${th('views', '평소 조회')}${th('hot', '🔥')}${th('fetch', '수집')}<th>사용</th><th></th></tr>
    ${ts.map(t => `<tr class="${t.active ? '' : 'off'}"><td><input type="checkbox" data-antsel="${esc(t.handle)}" ${anTSel.has(t.handle) ? 'checked' : ''}></td>
      <td><a href="https://www.instagram.com/${esc(t.handle)}/" target="_blank" rel="noopener">@${esc(t.handle)}</a>${t.name ? ' ' + esc(t.name) : ''}${t.lang === 'en' ? ' 🌐' : ''}${t.info ? `<div class="an-info">${esc(t.info)}</div>` : ''}</td>
      ${[['market', AN_MK], ['subject', AN_SJ]].map(([k, opts]) => `<td><select class="an-sel" data-anset="${k}" data-h="${esc(t.handle)}"><option value="">-</option>${opts.map(o => `<option ${t[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></td>`).join('')}
      <td>${t.followers ? opsN(t.followers) : (t.influence ? t.influence + '만*' : '-')}</td><td>${t.median_views ? opsN(t.median_views) : '-'}</td><td>${t.hot_n || ''}</td>
      <td>${t.fetch_error ? `<span title="${esc(anErr(t.fetch_error).t)}" style="color:var(--bad)">${anErr(t.fetch_error).s}</span>` : t.last_fetch ? (new Date(t.last_fetch).getMonth() + 1) + '/' + new Date(t.last_fetch).getDate() : '대기'}</td>
      <td><input type="checkbox" data-anact="${esc(t.handle)}" ${t.active ? 'checked' : ''}></td>
      <td><button class="chip sm cd-del" data-andel="${esc(t.handle)}" title="계정과 그 계정 영상까지 지웁니다">삭제</button></td></tr>`).join('')}</table></div>
    <p class="an-note">* 팔로워 칸의 '만*'은 26.09 조사 당시 영향력 수치입니다.</p>`;
  const re = () => renderAnTargets(ab, body);
  ab.querySelectorAll('[data-anrecok]').forEach(b => b.onclick = async () => {
    const h = b.dataset.anrecok, t = anData.targets.find(x => x.handle === h); if (!t) return;
    b.disabled = true;
    const d = new Date(), tag = 'AI 추천 ' + String(d.getFullYear()).slice(2) + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    const src = (t.sources || []).filter(x => x !== AN_REC).concat(tag);
    const { error } = await sb.from('kj_targets').update({ active: true, sources: src, updated_at: d.toISOString() }).eq('handle', h);
    if (error) { b.disabled = false; return uiAlert(cleanErr(error.message)); }
    t.active = true; t.sources = src; poToast('@' + h + ' 팔로업 시작 — 다음 수집부터 영상이 모입니다.'); re();
  });
  ab.querySelectorAll('[data-anrecno]').forEach(b => b.onclick = async () => {
    const h = b.dataset.anrecno; b.disabled = true;
    const { error } = await sb.from('kj_targets').delete().eq('handle', h);
    if (error) { b.disabled = false; return uiAlert(cleanErr(error.message)); }
    anData.targets = anData.targets.filter(x => x.handle !== h); poToast('@' + h + ' 추천에서 뺐습니다. 다시 추천하지 않습니다.'); re();
  });
  ab.querySelectorAll('[data-antmk]').forEach(b => b.onclick = () => { anTMk = b.dataset.antmk; re(); });
  ab.querySelectorAll('[data-antcc]').forEach(b => b.onclick = () => { anTCc = b.dataset.antcc; re(); });
  ab.querySelectorAll('[data-antsj]').forEach(b => b.onclick = () => { anTSj = b.dataset.antsj; re(); });
  const arc = ab.querySelector('#an-tarc'); if (arc) arc.onchange = () => { anTArc = arc.checked; re(); };
  ab.querySelectorAll('[data-anset]').forEach(sl => sl.onchange = async () => {
    const k = sl.dataset.anset, h = sl.dataset.h, v = sl.value || null;
    const { error } = await sb.from('kj_targets').update({ [k]: v }).eq('handle', h);
    if (error) return uiAlert(cleanErr(error.message));
    const t = anData.targets.find(x => x.handle === h); if (t) t[k] = v; poToast('@' + h + ' ' + (v || '비움'));
  });
  ab.querySelectorAll('[data-antsort]').forEach(h => h.onclick = () => { const k = h.dataset.antsort; if (anTSort === k) anTDesc = !anTDesc; else { anTSort = k; anTDesc = k !== 'handle'; } re(); });
  ab.querySelectorAll('[data-antsel]').forEach(c => c.onchange = () => { c.checked ? anTSel.add(c.dataset.antsel) : anTSel.delete(c.dataset.antsel); re(); });
  const all = ab.querySelector('#an-tall');
  if (all) all.onchange = () => { anTSel.clear(); if (all.checked) ts.forEach(t => anTSel.add(t.handle)); re(); };
  const dsel = ab.querySelector('#an-tdel'); if (dsel) dsel.onclick = () => anDelete([...anTSel], body);
  const cclr = ab.querySelector('#an-tclr'); if (cclr) cclr.onclick = () => { anTSel.clear(); re(); };
  const cbad = ab.querySelector('#an-tbad'); if (cbad) cbad.onclick = () => { bad.forEach(t => anTSel.add(t.handle)); re(); };
  ab.querySelectorAll('[data-anact]').forEach(c => c.onchange = async () => { const { error } = await sb.from('kj_targets').update({ active: c.checked }).eq('handle', c.dataset.anact); if (error) uiAlert(cleanErr(error.message)); else anData.targets.find(t => t.handle === c.dataset.anact).active = c.checked; });
  ab.querySelectorAll('[data-andel]').forEach(b => b.onclick = () => anDelete([b.dataset.andel], body));
  const anAdd = async () => {
    const raw = $('#an-h').value;
    const hs = [...new Set(raw.split(/[\s,·]+/).map(x => x.trim().replace(/^@/, '').replace(/^https?:\/\//, '').replace(/.*instagram\.com\//, '').replace(/[/?#].*$/, '').toLowerCase()).filter(x => /^[a-z0-9._]{2,30}$/.test(x)))];
    if (!hs.length) return uiAlert('계정 아이디를 적어 주세요. 여러 개면 쉼표나 줄바꿈으로 나눠 적으면 됩니다.');
    const have = new Set(anData.targets.map(t => t.handle));
    const neu = hs.filter(h => !have.has(h));
    if (!neu.length) return uiAlert('이미 모두 들어 있는 계정입니다.');
    const memo = $('#an-hm').value.trim() || null;
    const { error } = await sb.from('kj_targets').insert(neu.map(h => ({ handle: h, info: memo })));
    if (error) return uiAlert(cleanErr(error.message));
    $('#an-h').value = ''; $('#an-hm').value = '';
    anData = null; renderOpsAnal(body);
    poToast(neu.length + '개 추가(' + neu.slice(0, 3).map(h => '@' + h).join(', ') + (neu.length > 3 ? ' 외' : '') + '). 다음 수집 때 조회수를 모읍니다.' + (hs.length > neu.length ? ' 이미 있던 ' + (hs.length - neu.length) + '개는 건너뜀.' : ''));
  };
  ab.querySelector('#an-hadd').onclick = anAdd;
  ab.querySelector('#an-h').onkeydown = e => { if (e.key === 'Enter') anAdd(); };
}
async function kjMassModal(items, after){
  const { data: fm } = await sb.from('kj_formats').select('id, grp, name').order('sort');
  const grps = [...new Set((fm || []).map(f => f.grp))];
  const bg = document.createElement('div'); bg.className = 'aiw-bg';
  bg.innerHTML = `<div class="aiw"><h3>🏭 대본 양산 — ${items.length}개</h3>
    <div class="sub">고른 레퍼런스마다 김제조 말투 대본 초안을 여러 개 씁니다. 결과는 운영관리 › 🏭 대본 양산 탭에서 골라 생산 라인으로 넘깁니다.</div>
    <div class="ms-items">${items.map(i => `<span>${esc(i.label || i.url || '')}</span>`).join('')}</div>
    <label>형식</label><select id="ms-fmt"><option value="">레퍼런스 구조 그대로 (형식 자유)</option>${grps.map(g => `<optgroup label="${esc(g)}">${fm.filter(f => f.grp === g).map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}</select>
    <label>레퍼런스마다 초안 수</label><select id="ms-n"><option>1</option><option selected>2</option><option>3</option><option>4</option></select>
    <label>담당팀 (말투 예시를 이 팀 대본에서 가져옴)</label><select id="ms-team"><option value="솔">솔루션즈</option><option value="웰">웰니스박스</option><option value="기타">롱폼/퀵릴스/캐러셀</option><option value="중">중국</option><option value="미">미국</option></select>
    <label>추가 지시 (선택)</label><input id="ms-note" placeholder="예: 40초 이내, 숫자 근거 1개 이상, 마지막에 댓글 유도 질문">
    <div class="row"><button class="btn sm" id="ms-go">🏭 양산 시작</button><button class="chip" id="ms-x">닫기</button><span id="ms-st" class="u-sm2"></span></div></div>`;
  document.body.appendChild(bg);
  const $b = s => bg.querySelector(s); const close = () => bg.remove();
  $b('#ms-x').onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
  $b('#ms-go').onclick = async () => {
    $b('#ms-go').disabled = true; $b('#ms-st').textContent = '보내는 중…';
    const j = await kjFn({ action: 'mass_queue', items: items.map(({ label, ...x }) => x), format_id: $b('#ms-fmt').value || null, n: +$b('#ms-n').value, team: $b('#ms-team').value, note: $b('#ms-note').value });
    if (j.error) { $b('#ms-go').disabled = false; $b('#ms-st').textContent = ''; return uiAlert(j.error); }
    close(); if (after) after(); if (anData) anData = null;
    poToast(`${j.queued}건 양산 시작. 1건에 30~90초 — 🏭 대본 양산 탭에서 확인하세요.`, 4000);
    try { opsTab = 'mass'; localStorage.setItem('kj_opstab', 'mass'); } catch (e) {}
    if (!$('#view-video').classList.contains('hide')) renderVideo();
  };
}
async function renderOpsMass(body){
  const { data: jobs, error } = await sb.from('kj_mass_jobs').select('*').neq('status', 'dropped').order('created_at', { ascending: false }).limit(60);
  if (error) { body.innerHTML = `<div class="msg">⚠ ${esc(error.message)}</div>`; return; }
  const ST = { queued: '대기', writing: '✍️ 쓰는 중', done: '✅ 초안 완료', error: '⚠ 오류', moved: '➡ 생산 라인' };
  body.innerHTML = `<div class="ms-new"><b>새로 양산</b> <span class="an-note">링크·글을 한 줄에 하나씩 (인스타·유튜브 링크, 또는 아이디어 문장)</span>
      <textarea id="ms-lines" rows="3" placeholder="https://www.instagram.com/reel/...&#10;마그네슘 종류별 흡수율 비교"></textarea>
      <div class="row"><button class="btn sm" id="ms-fromtext">🏭 이걸로 양산</button><button class="chip sm" id="ms-fromcand">📥 콘텐츠 후보에서 고르기</button><button class="chip sm" id="ms-fromanal">🔎 분석 대상 추천에서 고르기</button></div></div>
    <div class="ms-list">${(jobs || []).map(j => `<div class="ms-job st-${j.status}" data-msid="${j.id}">
      <div class="ms-h"><b>${esc(j.ref_title || j.ref_url || '레퍼런스')}</b> <span class="ms-st">${ST[j.status] || j.status}</span>
        <span class="an-note">${esc(j.format_label || '형식 자유')} · ${TEAM_LABEL[j.team_tag] || ''} · ${new Date(j.created_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}${j.ref_views ? ' · 원본 ' + opsN(j.ref_views) + '회' : ''}</span>
        
        <span class="u-push"></span>${['error', 'done'].includes(j.status) ? '<button class="chip sm" data-msretry>다시 쓰기</button>' : ''}${j.status !== 'moved' ? '<button class="chip sm cd-del" data-msdrop>드랍</button>' : ''}</div>
      ${j.ref_url ? kjReferenceMarkup(j.ref_url, j.ref_title) : ''}
      ${j.status === 'error' ? `<div class="msg">⚠ ${esc(j.error || '')}</div>` : ''}
      ${(j.drafts || []).length ? `<div class="ms-drafts">${j.drafts.map((d, i) => `<details ${i === 0 && j.status === 'done' ? 'open' : ''} class="${j.chosen === i ? 'chosen' : ''}"><summary><b>초안 ${i + 1}</b> ${esc(d.title || '')}${d.hook ? ` — <i>${esc(d.hook)}</i>` : ''}${j.chosen === i ? ' ✅' : ''}</summary>
        <table><tr><th style="width:40%">장면</th><th>대사/자막</th></tr>${(d.rows || []).map(r => `<tr><td>${esc(r.scene)}</td><td>${esc(r.line)}</td></tr>`).join('')}</table>
        ${d.notes ? `<div class="an-note">메모: ${esc(d.notes)}</div>` : ''}
        ${j.status === 'done' ? `<div class="row"><span class="an-note">생산 라인(대본 단계)으로:</span><button class="chip sm" data-msline="${i}" data-team="웰">웰니스박스</button><button class="chip sm" data-msline="${i}" data-team="솔">솔루션즈</button><button class="chip sm" data-msline="${i}" data-team="기타">롱폼/퀵릴스/캐러셀</button><button class="chip sm" data-msline="${i}" data-team="중">중국</button><button class="chip sm" data-msline="${i}" data-team="미">미국</button></div>` : ''}</details>`).join('')}</div>` : ''}
    </div>`).join('') || '<p class="lede">아직 양산한 대본이 없습니다.</p>'}</div>`;
  const J = el => (jobs || []).find(j => j.id === el.closest('[data-msid]').dataset.msid);
  body.querySelectorAll('[data-msline]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await kjFn({ action: 'mass_line', id: J(b).id, idx: +b.dataset.msline, team: b.dataset.team });
    if (r.error) { b.disabled = false; return uiAlert(r.error); } await refresh(); poToast(`생산 라인(${TEAM_LABEL[b.dataset.team]}) '대본' 단계에 카드로 넣었습니다.`); renderOpsMass(body); });
  body.querySelectorAll('[data-msretry]').forEach(b => b.onclick = async () => { await kjFn({ action: 'mass_retry', id: J(b).id }); setTimeout(() => renderOpsMass(body), 800); });
  body.querySelectorAll('[data-msdrop]').forEach(b => b.onclick = async () => { await sb.from('kj_mass_jobs').update({ status: 'dropped', updated_at: new Date().toISOString() }).eq('id', J(b).id); renderOpsMass(body); });
  body.querySelector('#ms-fromtext').onclick = () => { const ls = body.querySelector('#ms-lines').value.split('\n').map(s => s.trim()).filter(Boolean); if (!ls.length) return;
    kjMassModal(ls.map(l => /^https?:\/\//.test(l) ? { url: kjCleanUrl(l), label: l.slice(0, 60) } : { text: l, title: l.slice(0, 60), label: l.slice(0, 60) })); };
  body.querySelector('#ms-fromanal').onclick = () => { opsTab = 'anal'; try { localStorage.setItem('kj_opstab', 'anal'); } catch (e) {} renderVideo(); };
  body.querySelector('#ms-fromcand').onclick = async () => {
    const { data: cs } = await sb.from('kj_candidates').select('id, account, title, thumb, video, url, ext_key').eq('status', 'new').order('shared_at', { ascending: false }).limit(80);
    const bg = document.createElement('div'); bg.className = 'aiw-bg';
    bg.innerHTML = `<div class="aiw"><h3>📥 콘텐츠 후보에서 고르기</h3><div class="ms-pick">${(cs || []).map(c => `<label><input type="checkbox" value="${c.id}">${kjReferenceMarkup(c.url, c.title, c.thumb, c.video)}<span>${esc(c.title || '(미리보기 준비 중)')}<br><small>${esc(c.account || '')} · ${cdRoomRow(cdRoomOf(c))[1]}</small></span></label>`).join('') || '<p class="lede">새 후보가 없습니다.</p>'}</div>
      <div class="row"><button class="btn sm" id="pk-go">다음</button><button class="chip" id="pk-x">닫기</button></div></div>`;
    document.body.appendChild(bg); const close = () => bg.remove(); bg.querySelector('#pk-x').onclick = close;

    bg.querySelector('#pk-go').onclick = () => { const ids = [...bg.querySelectorAll('input:checked')].map(i => i.value); if (!ids.length) return; close();
      kjMassModal(ids.map(id => { const c = cs.find(x => x.id === id); return { cand_id: id, label: c.title || c.account || '후보' }; })); };
  };
  clearTimeout(msTimer);
  if ((jobs || []).some(j => ['queued', 'writing'].includes(j.status))) msTimer = setTimeout(() => { if (opsTab === 'mass' && !$('#view-video').classList.contains('hide') && document.body.contains(body)) renderOpsMass(body); }, 6000);
}


/* ---------- v52 🧩 형식 — 릴스 형식 분류 (10-25 대표 요청) ----------
   kj_formats 표(Supabase) + storage 'formats' 버킷(예시 캡처). 처음 내용은 숏폼 대본 스킬 §3·0807 회의·260907 레퍼런스 분석·숏폼기준점 v1.0에서 정리. */
let FMT = [], fmtLoaded = false, fmtGrp = '', fmtQ = '', fmtBusy = false;
const FMT_BUCKET = () => String(window.SUPABASE_URL).replace(/\/+$/, '') + '/storage/v1/object/public/formats/';
const fmtYt = u => { const m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/); return m ? m[1] : null; };
async function loadFormats(){ const { data, error } = await sb.from('kj_formats').select('*').order('sort').order('created_at'); if (!error) { FMT = data || []; fmtLoaded = true; } return error; }
function fmtCard(f){
  const imgs = [...(f.images || []), ...(f.examples || []).filter(x => x.img).map(x => ({ url: x.img, cap: x.title, link: x.url }))].slice(0, 3);
  const flow = (f.flow || '').split(/\s*→\s*/).filter(Boolean);
  const kv = (k, v) => v ? `<div class="fmt-kv"><span class="fmt-k">${k}</span>${esc(v)}</div>` : '';
  return `<div class="fmt-card">
    ${imgs.length ? `<div class="fmt-imgs">${imgs.map(i => `<a href="${esc(i.link || i.url)}" target="_blank" rel="noopener" title="${esc(i.cap || '')}"><img loading="lazy" src="${esc(i.url)}" alt=""></a>`).join('')}</div>` : `<div class="fmt-noimg">${esc(f.name.slice(0, 1))}</div>`}
    <div class="fmt-b"><div class="fmt-h"><h5>${esc(f.name)}</h5><button class="chip sm" data-fmted="${f.id}">수정</button></div>
      ${f.summary ? `<div class="fmt-sum">${esc(f.summary)}</div>` : ''}
      ${flow.length ? `<div class="fmt-flow">${flow.map((x, i) => (i ? '<i>→</i>' : '') + `<span>${esc(x)}</span>`).join('')}</div>` : ''}
      ${kv('훅', f.hook)}${kv('언제', f.use_when)}${kv('목적', f.purpose)}${kv('편집', f.edit_frame)}${kv('주의', f.caution)}
      ${(f.examples || []).length ? `<div class="fmt-ex"><span class="fmt-k">예시</span>${f.examples.map(x => `<a href="${esc(x.url || '#')}" target="_blank" rel="noopener">${x.platform === 'youtube' ? '▶' : '◎'} ${esc(x.title || x.url)}${x.views ? ` <b>${fmtN(x.views)}</b>` : ''}</a>`).join('')}</div>` : ''}
      ${f.source ? `<div class="fmt-src">출처: ${esc(f.source)}</div>` : ''}
    </div></div>`;
}
async function renderFormats(){
  const v = document.getElementById('view-formats'); if (!v || v.classList.contains('hide')) return;
  const box = document.getElementById('fmt-list'), chips = document.getElementById('fmt-chips');
  if (!fmtLoaded) { if (fmtBusy) return; fmtBusy = true; box.innerHTML = '<p class="lede">불러오는 중…</p>'; const e = await loadFormats(); fmtBusy = false; if (e) { box.innerHTML = `<div class="msg">⚠ ${esc(e.message)}</div>`; return; } }
  const grps = [...new Set(FMT.map(f => f.grp))];
  chips.innerHTML = [['', '전체 ' + FMT.length], ...grps.map(g => [g, g + ' ' + FMT.filter(f => f.grp === g).length])].map(([g, l]) => `<button class="chip ${g === fmtGrp ? 'on' : ''}" data-fmtg="${esc(g)}">${esc(l)}</button>`).join('');
  chips.querySelectorAll('[data-fmtg]').forEach(b => b.onclick = () => { fmtGrp = b.dataset.fmtg; renderFormats(); });
  const q = fmtQ.trim().toLowerCase();
  const hit = f => !q || [f.name, f.summary, f.flow, f.hook, f.use_when, f.caution, f.purpose, f.edit_frame, ...(f.examples || []).map(x => x.title)].join(' ').toLowerCase().includes(q);
  box.innerHTML = grps.filter(g => !fmtGrp || g === fmtGrp).map(g => { const l = FMT.filter(f => f.grp === g && hit(f)); return l.length ? `<div class="fmt-grp"><h4>${esc(g)} <span>${l.length}</span></h4><div class="fmt-grid">${l.map(fmtCard).join('')}</div></div>` : ''; }).join('') || '<p class="lede">맞는 형식이 없습니다.</p>';
  box.querySelectorAll('[data-fmted]').forEach(b => b.onclick = () => fmtEdit(FMT.find(f => f.id === b.dataset.fmted)));
}
function fmtEdit(f){
  const isNew = !f; f = f || { grp: fmtGrp || '', name: '', examples: [], images: [] };
  let imgs = [...(f.images || [])];
  const grps = [...new Set(FMT.map(x => x.grp))];
  const exTxt = (f.examples || []).map(x => [x.url || '', x.title || '', x.views || ''].join(' | ')).join('\n');
  const bg = document.createElement('div'); bg.className = 'aiw-bg';
  bg.innerHTML = `<div class="aiw"><h3>🧩 ${isNew ? '형식 추가' : '형식 수정 — ' + esc(f.name)}</h3>
    <label>분류</label><input id="fe-grp" list="fe-grps" value="${esc(f.grp)}" placeholder="예: 성과 검증 포맷"><datalist id="fe-grps">${grps.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
    <label>이름</label><input id="fe-name" value="${esc(f.name)}" placeholder="예: A vs B 판정형">
    <label>한 줄 설명</label><textarea id="fe-sum" rows="2">${esc(f.summary || '')}</textarea>
    <label>흐름 <span class="aiw-hint">단계를 → 로 이어 쓰기</span></label><input id="fe-flow" value="${esc(f.flow || '')}" placeholder="질문 → 답 → 이유 → 적용">
    <label>훅 예시</label><input id="fe-hook" value="${esc(f.hook || '')}">
    <label>언제 쓰나</label><input id="fe-use" value="${esc(f.use_when || '')}">
    <label>목적 <span class="aiw-hint">저장·공유·팔로우·구매 중 노리는 것</span></label><input id="fe-pur" value="${esc(f.purpose || '')}" placeholder="예: 저장·팔로우">
    <label>편집 틀 <span class="aiw-hint">첫 3초 · 전환 간격 · 자막 위치 · 길이 (파마브로스 「틀」)</span></label><input id="fe-edf" value="${esc(f.edit_frame || '')}" placeholder="예: 첫 3초 두 제품 나란히 · 판정마다 컷 · 자막 상단 · 30초">
    <label>주의</label><input id="fe-cau" value="${esc(f.caution || '')}">
    <label>예시 영상 <span class="aiw-hint">한 줄에 하나: 링크 | 제목 | 조회수 (유튜브는 썸네일 자동)</span></label><textarea id="fe-ex" rows="4">${esc(exTxt)}</textarea>
    <label>캡처·그림 <span class="aiw-hint">릴스 화면 캡처나 구성 그림을 올리세요 (카드 위쪽에 보임)</span></label>
    <div class="fe-imgs" id="fe-imgs"></div><input type="file" id="fe-file" accept="image/*" multiple>
    <label>출처</label><input id="fe-src" value="${esc(f.source || '')}">
    <div class="row"><button class="btn sm" id="fe-save">저장</button><button class="chip" id="fe-x">닫기</button>${isNew ? '' : '<button class="chip" id="fe-del" style="margin-left:auto;color:var(--bad)">삭제</button>'}<span id="fe-st" class="u-sm2"></span></div></div>`;
  document.body.appendChild(bg);
  const $b = s => bg.querySelector(s), st = $b('#fe-st');
  const drawImgs = () => { $b('#fe-imgs').innerHTML = imgs.map((i, k) => `<span><img src="${esc(i.url)}"><button type="button" data-rm="${k}">✕</button></span>`).join(''); bg.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { imgs.splice(+b.dataset.rm, 1); drawImgs(); }); };
  drawImgs();
  const close = () => bg.remove(); $b('#fe-x').onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
  $b('#fe-file').onchange = async e => {
    for (const file of e.target.files) {
      st.textContent = '올리는 중… ' + file.name;
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = 'up/' + crypto.randomUUID() + '.' + ext;
      const { error } = await sb.storage.from('formats').upload(path, file, { contentType: file.type || 'image/jpeg' });
      if (error) { st.textContent = ''; return uiAlert('사진 올리기 실패: ' + cleanErr(error.message)); }
      imgs.push({ url: FMT_BUCKET() + path, cap: file.name });
    }
    st.textContent = ''; e.target.value = ''; drawImgs();
  };
  $b('#fe-save').onclick = async () => {
    const name = $b('#fe-name').value.trim(), grp = $b('#fe-grp').value.trim();
    if (!name || !grp) return uiAlert('분류와 이름을 적어 주세요.');
    const old = new Map((f.examples || []).map(x => [x.url, x]));
    const examples = $b('#fe-ex').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [url, title, views] = l.split('|').map(x => (x || '').trim()); const o = old.get(url) || {}; const yt = fmtYt(url);
      return { ...o, url, title: title || o.title || url, views: views ? +String(views).replace(/[^\d]/g, '') || null : (o.views || null), platform: yt ? 'youtube' : (/instagram\.com/.test(url) ? 'instagram' : (o.platform || 'web')), img: o.img || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null) };
    });
    const row = { grp, name, summary: $b('#fe-sum').value.trim(), flow: $b('#fe-flow').value.trim(), hook: $b('#fe-hook').value.trim(), use_when: $b('#fe-use').value.trim(), caution: $b('#fe-cau').value.trim(), purpose: $b('#fe-pur').value.trim(), edit_frame: $b('#fe-edf').value.trim(), source: $b('#fe-src').value.trim(), examples, images: imgs, updated_at: new Date().toISOString() };
    if (isNew) row.sort = Math.max(0, ...FMT.filter(x => x.grp === grp).map(x => x.sort || 0)) + 1;
    const q = isNew ? sb.from('kj_formats').insert(row).select('id') : sb.from('kj_formats').update(row).eq('id', f.id).select('id');
    const { data, error } = await q;
    if (error) return uiAlert(cleanErr(error.message));
    if (!data || !data.length) return uiAlert('저장되지 않았습니다(권한 확인 필요).');
    close(); fmtLoaded = false; await renderFormats(); poToast(isNew ? '형식을 추가했습니다.' : '형식을 저장했습니다.');
  };
  const del = $b('#fe-del');
  if (del) del.onclick = async () => {
    if (!await uiConfirm(`'${f.name}' 형식을 지웁니다.`, { ok: '지우기', danger: true })) return;
    const { data, error } = await sb.from('kj_formats').delete().eq('id', f.id).select('id');
    if (error || !data || !data.length) return uiAlert('삭제는 관리자만 할 수 있습니다.');
    close(); fmtLoaded = false; await renderFormats(); poToast('형식을 지웠습니다.');
  };
}

  $('#fmt-add') && ($('#fmt-add').onclick = () => fmtEdit(null));
  $('#fmt-q') && ($('#fmt-q').oninput = e => { fmtQ = e.target.value; renderFormats(); });


/* 11-15 콘텐츠 후보 카드 「🔗 링크 복사」 */
(function(){
  if (window.__kjRefCopy) return; window.__kjRefCopy = 1;
  const st = document.createElement('style');
  st.textContent = '.kj-ref-acts{display:flex;gap:6px;align-items:stretch}.kj-ref-acts .kj-ig-go{flex:1;min-width:0}'
    + '.kj-ref-copy{flex:0 0 auto;border:1px solid #d6dae3;background:#fff;border-radius:8px;padding:0 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:#13213f;white-space:nowrap;min-height:40px}'
    + '.kj-ref-copy:hover{background:#f3f5f9}.kj-ref-copy.ok{background:#e8f7ee;border-color:#86d3a3;color:#127a3e}';
  document.head.appendChild(st);
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('.kj-ref-copy'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const u = b.getAttribute('data-url') || '';
    let ok = false;
    try { ok = (typeof copyText === 'function') ? await copyText(u) : (await navigator.clipboard.writeText(u), true); } catch (_) { ok = false; }
    b.textContent = ok ? '✓ 복사됨' : '복사 실패'; b.classList.toggle('ok', ok);
    setTimeout(() => { b.textContent = '🔗 링크 복사'; b.classList.remove('ok'); }, 1800);
  }, true);
})();

/* 11-16 추천 계정 칸 */
(function(){ if (window.__anRecCss) return; window.__anRecCss = 1; const st = document.createElement('style');
  st.textContent = '.an-rec{border:1.5px solid #f2c94c;background:#fffbea;border-radius:12px;padding:12px 14px;margin:0 0 14px}'
  + '.an-rec-h{font-weight:800;margin-bottom:8px}.an-rec-h span{background:#f2c94c;color:#3a2c00;border-radius:999px;padding:0 8px;margin-left:4px;font-size:12px}.an-rec-h small{display:block;font-weight:400;color:#6b5a1e;margin-top:3px;font-size:12.5px}'
  + '.an-rec-c{display:flex;gap:10px;align-items:center;justify-content:space-between;border-top:1px dashed #ecd98a;padding:9px 0}.an-rec-t{min-width:0;flex:1}.an-rec-b{display:flex;gap:6px;flex:0 0 auto}'
  + '@media (max-width:720px){.an-rec-c{flex-direction:column;align-items:stretch}.an-rec-b button{flex:1}}';
  document.head.appendChild(st); })();

/* v126 (12-01 대표 결정) ⭐ 이번 주 30개(12-18 대표: 10→30) — 등록한 분석 대상 계정의 최근 14일 영상 중, 좋아요+댓글이 그 계정 평소(120일 중앙값)의 몇 배인지로 30편(계정당 1편).
   형식 분류·형식 조건 없음. 새로 긁지 않고 이미 모은 kj_tposts 만 쓴다. 목록은 매주 월 아침 AI 컴퓨터(kj_picks10.py)가 kj_weekly_picks 에 만든다. */
let anWeek = null, anOwn = null;
async function renderAnWeek(ab, body, T){
  if (!anWeek) { ab.innerHTML = '<p class="lede">불러오는 중…</p>'; const { data, error } = await sb.from('kj_weekly_picks').select('*').order('week_start', { ascending: false }).order('rank').limit(90); if (error) { ab.innerHTML = `<p class="lede">${esc(cleanErr(error.message))}</p>`; return; } anWeek = data || []; }
  const wk = anWeek.length ? anWeek[0].week_start : null; const list = anWeek.filter(p => p.week_start === wk);
  const live = new Map((anData.posts || []).map(p => [String(p.id), p]));
  const md = d => d ? (new Date(d).getMonth() + 1) + '/' + new Date(d).getDate() : '';
  const stOf = p => (live.get(String(p.tpost_id)) || {}).status || p._st || 'new';
  const card = p => { const tg = T.get(p.handle) || {}, st = stOf(p), x = +p.eng_x || 0;
    return `<div class="an-card" data-wkid="${esc(String(p.tpost_id))}">
      <div class="an-perf" style="margin:0 0 6px;padding:8px 10px;border-radius:10px;background:${x >= 10 ? '#fff4e6' : '#fff9db'}"><b style="font-size:17px;color:#d9480f">${p.rank}위 · 평소의 ${esc(String(x))}배</b>
        <div style="font-size:12px;color:#495057;margin-top:2px">♥ ${opsN(p.likes)} · 💬 ${opsN(p.comments)} · 이 계정 평소 ${opsN(Math.round(+p.eng_med || 0))}</div>${kjFit(p)}</div>
      ${kjReferenceMarkup(p.permalink, '@' + p.handle, p.thumb, p.video)}
      <div class="an-b"><div class="an-acc">@${esc(p.handle)}${p.followers ? ' · ' + opsN(p.followers) : ''}${p.posted_at ? ' · ' + md(p.posted_at) : ''}${p.market ? ' · ' + esc(p.market) : ''}</div>
        <div class="an-cap">${esc((p.caption || '').slice(0, 110))}</div>
        <div class="an-act">${st === 'line' ? '<span class="an-st">✅ 생산 라인</span>' : st === 'mass' ? '<span class="an-st">🏭 양산 중</span>' : st === 'dropped' ? '<span class="an-st">드랍함</span>' : `<button class="chip sm" data-wkline="솔">→솔루션즈</button><button class="chip sm" data-wkline="웰">→웰니스</button><button class="chip sm" data-wkline="기타">→롱폼</button><button class="chip sm" data-wkline="미">→미국</button><button class="chip sm cd-del" data-wkdrop>드랍</button>`}</div></div></div>`; };
  ab.innerHTML = `<p class="lede" style="margin:6px 0 10px">${wk ? esc(wk.slice(5).replace('-', '/')) + ' 주' : ''} · 등록한 계정의 최근 2주 영상 중 좋아요+댓글이 그 계정 평소보다 크게 뛴 영상 중 <b>김제조가 가져올 만한 30편</b>(계정당 1편)입니다. 순위 = 🎯 김제조 연관성 65% + 터진 정도 35%(촬영 난이도는 참고 표시만). 매주 월요일 아침에 바뀝니다.</p>
    <div class="an-grid">${list.map(card).join('') || '<p class="lede">아직 없습니다. 월요일 아침에 만들어집니다.</p>'}</div>`;
  const P = b => list.find(x => String(x.tpost_id) === b.closest('[data-wkid]').dataset.wkid);
  const setSt = async (p, patch) => { const { data, error } = await sb.from('kj_tposts').update({ ...patch, decided_at: new Date().toISOString() }).eq('id', p.tpost_id).select('id'); if (error || !data?.length) { uiAlert(error ? cleanErr(error.message) : '저장 안 됨'); return false; } const lp = live.get(String(p.tpost_id)); if (lp) Object.assign(lp, patch); p._st = patch.status; return true; };
  ab.querySelectorAll('[data-wkdrop]').forEach(b => b.onclick = async () => { const p = P(b); if (await setSt(p, { status: 'dropped' })) renderAnWeek(ab, body, T); });
  ab.querySelectorAll('[data-wkline]').forEach(b => b.onclick = async () => {
    const p = P(b), team = b.dataset.wkline; if (!TEAM_LABEL[team] || b.disabled) return; b.closest('[data-wkid]').querySelectorAll('[data-wkline]').forEach(x => x.disabled = true);
    const title = ((p.caption || '').split('\n').find(x => x.trim()) || '@' + p.handle).replace(/\s+/g, ' ').slice(0, 60);
    const { data, error } = await sb.from('contents').insert({ title, stage: IDEA, team_tag: team, reference_url: p.permalink, ref_video: p.video || null, ref_thumb: p.thumb || null,
      next_action: `⭐ 이번 주 30개(@${p.handle}, 좋아요+댓글 ${opsN((+p.likes || 0) + (+p.comments || 0))}, 평소의 ${p.eng_x}배)에서 넘어옴`.slice(0, 500) }).select('id').single();
    if (error) { b.closest('[data-wkid]').querySelectorAll('[data-wkline]').forEach(x => x.disabled = false); return uiAlert(cleanErr(error.message)); }
    await setSt(p, { status: 'line', content_id: data.id }); await refresh(); poToast(`생산 라인(${TEAM_LABEL[team]}) 아이디어로 넘겼습니다.`); renderAnWeek(ab, body, T); });
}
/* v126 📈 우리 결과 — 메인 계정에 올린 영상의 도달·반응(게시 7일차에 굳힘)과, 참고한 원본의 반응을 한 줄에 나란히.
   AI 컴퓨터(kj_own_insights.py)가 매일 새벽 kj_own_posts 에 기록. 원본 수치는 이미 모아 둔 자료에서만 찾는다(새로 긁지 않음). */
async function renderAnOwn(ab){
  if (!anOwn) { ab.innerHTML = '<p class="lede">불러오는 중…</p>'; const { data, error } = await sb.from('kj_own_posts').select('*').order('posted_at', { ascending: false }).limit(80); if (error) { ab.innerHTML = `<p class="lede">${esc(cleanErr(error.message))}</p>`; return; } anOwn = data || []; }
  const md = d => d ? (new Date(d).getMonth() + 1) + '/' + new Date(d).getDate() : '';
  const n = v => v == null ? '–' : opsN(v);
  const td = 'padding:7px 8px;border-bottom:1px solid #e9ecef;vertical-align:top;font-size:13px';
  const row = p => { const fix = p.d7_at && +p.d7_age <= 8;
    const reach = fix ? p.d7_reach : p.reach, er = fix ? p.d7_eng_rate : p.eng_rate, sh = fix ? p.d7_shares : p.shares, sv = fix ? p.d7_saved : p.saved;
    const refE = p.ref_likes != null ? (+p.ref_likes || 0) + (+p.ref_comments || 0) : null;
    return `<tr><td style="${td};white-space:nowrap">${md(p.posted_at)}</td>
      <td style="${td};min-width:170px"><a href="${esc(p.permalink)}" target="_blank" rel="noopener">${esc((p.content_title || (p.caption || '').split('\n')[0] || p.code).slice(0, 30))}</a><div style="font-size:11px;color:#868e96">${p.team_tag ? esc(TEAM_LABEL[p.team_tag] || p.team_tag) : '카드 연결 안 됨'}${p.product_type && p.product_type !== 'REELS' ? ' · 게시물' : ''}</div></td>
      <td style="${td};white-space:nowrap;text-align:right"><b>${n(reach)}</b><div style="font-size:11px;color:#868e96">${fix ? '7일차' : p.age_days + '일차'}</div></td>
      <td style="${td};white-space:nowrap;text-align:right"><b>${er == null ? '–' : er + '%'}</b><div style="font-size:11px;color:#868e96">공유 ${n(sh)} · 저장 ${n(sv)}</div></td>
      <td style="${td};white-space:nowrap;text-align:right">${p.avg_watch_ms ? (p.avg_watch_ms / 1000).toFixed(1) + '초' : '–'}<div style="font-size:11px;color:#868e96">${p.skip_rate != null ? '넘김 ' + Math.round(p.skip_rate) + '%' : ''}</div></td>
      <td style="${td};min-width:150px">${p.ref_url ? `<a href="${esc(p.ref_url)}" target="_blank" rel="noopener">${p.ref_handle ? '@' + esc(String(p.ref_handle).replace(/^.*\(@([^)]+)\).*$/, '$1')) : '원본 보기'}</a><div style="font-size:11px;color:#868e96">${refE != null ? '♥+💬 ' + opsN(refE) + (p.ref_eng_x ? ' · 평소의 ' + p.ref_eng_x + '배' : '') : '원본 수치 없음'}</div>` : '<span style="color:#adb5bd">참고 링크 없음</span>'}</td></tr>`; };
  const withRef = anOwn.filter(p => p.ref_url).length, linked = anOwn.filter(p => p.content_id).length;
  const th = 'padding:6px 8px;text-align:left;font-size:12px;color:#495057;border-bottom:2px solid #dee2e6;white-space:nowrap';
  ab.innerHTML = `<p class="lede" style="margin:6px 0 10px">메인 계정에 올린 ${anOwn.length}편입니다. <b>도달</b>은 본 사람 수, <b>반응율</b>은 (좋아요+댓글+저장+공유)÷도달입니다. 게시 7일째 값으로 굳혀 비교합니다(7일이 안 됐거나 기록 시작 전 영상은 며칠차인지 표시).<br>
      생산 라인 카드와 연결된 것 ${linked}편 · 참고한 원본이 적힌 것 ${withRef}편. 카드에 <b>게시 링크</b>와 <b>참고 링크</b>를 넣어야 원본과 나란히 보입니다.</p>
    <div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;background:#fff"><thead><tr><th style="${th}">게시</th><th style="${th}">우리 영상</th><th style="${th};text-align:right">도달</th><th style="${th};text-align:right">반응율</th><th style="${th};text-align:right">평균 시청</th><th style="${th}">참고한 원본</th></tr></thead>
      <tbody>${anOwn.map(row).join('') || '<tr><td colspan="6" style="padding:14px">아직 기록이 없습니다.</td></tr>'}</tbody></table></div>`;
}

/* ---------- 12-07 대표: 분석 대상 「국내 / 영어권」 (v2 — 머리줄 안 전환 스위치, 영어권 완성본) ----------
   영어권 = 틱톡(kj_tt_targets·kj_tt_posts, Apify 3일마다) + 영어 인스타(kj_targets 시장=미국 → kj_tposts).
   🔥 크게 터진 것 = 그 계정 평소(중앙값) 5배 이상 & 10만 이상, 또는 100만 이상 → AI(kj_en_tag.py)가 한국어 후킹·왜 터졌나·국내/미국 각도.
   영양제는 국내만(영어권에서 숨김). 카드: 사진(틱톡 커버는 김제조 저장소 사본) · 숫자 · 한국어 요약 · 원본 · 📚 노하우 · → 생산 라인. */
let anEn = null, anEnTab = 'hot', anEnSj = '', anEnPf = '', anEnSort = 'views', anEnX = false;
function anSegCss(){
  if (document.getElementById('an-en-css')) return;
  const st = document.createElement('style'); st.id = 'an-en-css';
  st.textContent = `.an-seg{display:inline-flex;border:1px solid #d0d5db;border-radius:11px;overflow:hidden;margin-right:12px;vertical-align:middle;background:#fff}
.an-seg button{border:0;background:#fff;padding:5px 14px;cursor:pointer;text-align:left;line-height:1.25;font:inherit;color:#333}.an-seg button+button{border-left:1px solid #d0d5db}
.an-seg button b{display:block;font-size:14px}.an-seg button small{font-size:11px;color:#888;font-weight:400}.an-seg button.on{background:#111;color:#fff}.an-seg button.on small{color:#bbb}
.en-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:10px}
.en-card{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;min-width:0}
.en-ph{position:relative;display:block;aspect-ratio:3/4;background:#f1f1ef;overflow:hidden}.en-ph img{width:100%;height:100%;object-fit:cover;display:block}.en-ph .pf{position:absolute;left:8px;top:8px;font-size:11.5px;font-weight:800;border-radius:6px;padding:2px 7px;background:#111;color:#fff}.en-ph .pf.ig{background:#c13584}
.en-ph .bx{position:absolute;right:8px;top:8px;font-size:12px;font-weight:800;border-radius:999px;padding:2px 8px;background:#fff;color:#E8590C}.en-ph .noimg{display:flex;align-items:center;justify-content:center;height:100%;font-size:34px;color:#bbb}
.en-b{padding:10px 12px 12px;display:flex;flex-direction:column;gap:6px}
.en-top{font-size:12px;color:#777;display:flex;gap:6px;flex-wrap:wrap;align-items:center}.en-sj{border:1px solid var(--line);border-radius:999px;padding:0 7px;font-size:11px;color:#555}
.en-v{font-size:12.5px;color:#555}.en-v b{font-size:16px;color:#111}.en-v .x{color:#E8590C;font-weight:800}
.en-hook{font-size:15px;font-weight:800;line-height:1.4;color:#111}.en-why{font-size:12.5px;color:#555;line-height:1.5}.en-cap{font-size:12.5px;color:#555;line-height:1.5}
.en-ang{font-size:12.5px;line-height:1.5;background:#f7f7f5;border-radius:8px;padding:6px 9px}.en-ang b{font-size:11px;color:#888;display:block;font-weight:700}
.en-b details{font-size:12px;color:#777}.en-b details p{white-space:pre-wrap;margin:4px 0 0;max-height:150px;overflow:auto}
.en-act{display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;align-items:center}.en-act a{font-size:12.5px;margin-right:4px}
.en-acc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.en-acc span{border:1px solid var(--line);border-radius:999px;padding:3px 6px 3px 11px;font-size:13px;background:#fff;display:inline-flex;gap:6px;align-items:center}.en-acc span.err{border-color:#f3b4b4}.en-acc small{color:#888}.en-acc button{border:0;background:none;cursor:pointer;color:#999}`;
  document.head.appendChild(st);
}
function anSeg(){
  anSegCss();
  const nKr = anData ? anData.targets.filter(t => t.market !== '미국' && t.active !== false && !(typeof anIsRec === 'function' && anIsRec(t))).length : '';
  const nEn = anEn ? anEn.tt.filter(t => t.active !== false).length + anEn.ig.filter(t => t.active !== false).length : (anData ? anData.targets.filter(t => t.market === '미국' && t.active !== false).length + '+' : '');
  return `<span class="an-seg"><button data-anreg="국내" class="${anReg === '국내' ? 'on' : ''}"><b>국내</b><small>한국어 인스타 ${nKr}</small></button><button data-anreg="영어권" class="${anReg === '영어권' ? 'on' : ''}"><b>영어권</b><small>틱톡·영어 인스타 ${nEn}</small></button></span>`;
}
function anRegBar(){ return ''; }
function anRegWire(body){
  body.querySelectorAll('[data-anreg]').forEach(b => b.onclick = () => { if (anReg === b.dataset.anreg) return; anReg = b.dataset.anreg; try { localStorage.setItem('kj_anreg', anReg); } catch (e) {} renderOpsAnal(body); });
}
const anEnBig = x => ((+x.ratio || 0) >= 5 && (x.views || 0) >= 100000) || (x.views || 0) >= 1000000;
async function loadAnEn(){
  const since = new Date(Date.now() - 90 * 864e5).toISOString();
  const [tt, tp, ig] = await Promise.all([
    sb.from('kj_tt_targets').select('*').order('followers', { ascending: false, nullsFirst: false }),
    sb.from('kj_tt_posts').select('id,handle,url,caption,posted_at,views,likes,comments,shares,saves,ratio,hot,thumb,subject,hook_ko,why,angle_kr,angle_us,ai_at,status,content_id').gte('posted_at', since).order('views', { ascending: false }).limit(600),
    sb.from('kj_tposts').select('id,subject,hook_ko,why,en_angle_kr,angle_us,en_ai_at').not('en_ai_at', 'is', null).gte('posted_at', since).limit(400)]);
  if (tt.error) throw tt.error;
  const usIg = (anData && anData.targets || []).filter(t => t.market === '미국');
  const igSet = new Set(usIg.filter(t => t.active !== false).map(t => t.handle));
  const en = new Map((ig.data || []).map(r => [r.id, r]));
  const igPosts = (anData && anData.posts || []).filter(p => igSet.has(p.handle) && (!p.posted_at || p.posted_at >= since));
  const items = [
    ...(tp.data || []).map(p => ({ k: 'tt:' + p.id, pf: '틱톡', id: p.id, handle: p.handle, url: p.url, caption: p.caption, at: p.posted_at, views: p.views, likes: p.likes, comments: p.comments, saves: p.saves, ratio: p.ratio, thumb: p.thumb, big: !!p.hot, subject: p.subject, hook: p.hook_ko, why: p.why, kr: p.angle_kr, us: p.angle_us, ai: !!p.ai_at, status: p.status })),
    ...igPosts.map(p => { const e = en.get(p.id) || {}; return { k: 'ig:' + p.id, pf: '인스타', id: p.id, handle: p.handle, url: p.permalink, caption: p.caption, at: p.posted_at, views: p.views, likes: p.likes, comments: p.comments, ratio: p.ratio, thumb: p.thumb, video: p.video,
      big: anEnBig(p), subject: e.subject || p.subject, hook: e.hook_ko, why: e.why, kr: e.en_angle_kr, us: e.angle_us, ai: !!e.en_ai_at, status: p.status }; })];
  anEn = { tt: tt.data || [], ig: usIg, items };
}
async function renderAnEn(body){
  anSegCss();
  if (!anEn) { body.innerHTML = `<div class="an-head">${anSeg()}불러오는 중…</div>`; anRegWire(body); try { await loadAnEn(); } catch (e) { body.innerHTML = `<div class="an-head">${anSeg()}불러오지 못했습니다: ${esc(cleanErr(e.message))}</div>`; anRegWire(body); return; } }
  const chip = (attr, v, cur, l) => `<button class="chip sm ${String(v) === String(cur) ? 'on' : ''}" ${attr}="${esc(String(v))}">${esc(l)}</button>`;
  const vis = anEn.items.filter(x => x.subject !== '영양제');   // 대표: 영양제는 국내만
  const bigs = vis.filter(x => x.big && x.subject !== '제외');
  const lastF = anEn.tt.map(t => t.last_fetch).filter(Boolean).sort().pop();
  const nAcc = anEn.tt.filter(t => t.active !== false).length + anEn.ig.filter(t => t.active !== false).length;
  body.innerHTML = `<div class="an-head">${anSeg()}<b>${nAcc}계정</b> · 틱톡 ${anEn.tt.length} · 영어 인스타 ${anEn.ig.length} · 영상 ${vis.length} · 🔥 ${bigs.length}${lastF ? ' · 틱톡 수집 ' + (new Date(lastF).getMonth() + 1) + '/' + new Date(lastF).getDate() : ''}
      <button class="chip sm" id="en-re">↻</button><button class="chip sm" id="en-accjump">＋ 계정 추가·삭제</button></div>
    <div class="an-tabs">${chip('data-enantab', 'hot', anEnTab, '🔥 크게 터진 것 ' + bigs.length)}${chip('data-enantab', 'all', anEnTab, '📊 전체 영상')}${chip('data-enantab', 'acc', anEnTab, '👥 계정 ' + nAcc)}</div><div id="en-body"></div>`;
  anRegWire(body);
  body.querySelector('#en-re').onclick = () => { anEn = null; renderAnEn(body); };
  body.querySelector('#en-accjump').onclick = () => { anEnTab = 'acc'; renderAnEn(body); };
  body.querySelectorAll('[data-enantab]').forEach(b => b.onclick = () => { anEnTab = b.dataset.enantab; renderAnEn(body); });
  const eb = body.querySelector('#en-body');
  if (anEnTab === 'acc') return renderAnEnAcc(eb, body);
  const hot = anEnTab === 'hot';
  let L = (hot ? vis.filter(x => x.big) : vis).filter(x => (hot ? (anEnX ? x.subject === '제외' : x.subject !== '제외') : true) && (!anEnSj || x.subject === anEnSj) && (!anEnPf || x.pf === anEnPf));
  L.sort(anEnSort === 'new' ? (a, b) => String(b.at).localeCompare(String(a.at)) : anEnSort === 'x' ? (a, b) => (+b.ratio || 0) - (+a.ratio || 0) : (a, b) => (b.views || 0) - (a.views || 0));
  L = L.slice(0, 200);
  const dd = s => s ? (new Date(s).getMonth() + 1) + '/' + new Date(s).getDate() : '';
  eb.innerHTML = `<div class="an-filters"><span>플랫폼</span>${chip('data-enpf', '', anEnPf, '전체')}${chip('data-enpf', '틱톡', anEnPf, '틱톡')}${chip('data-enpf', '인스타', anEnPf, '인스타')}
      <span>주제</span>${chip('data-ensj', '', anEnSj, '전체')}${chip('data-ensj', '뷰티', anEnSj, '뷰티')}${chip('data-ensj', '건강일반', anEnSj, '건강일반')}
      <span>정렬</span>${chip('data-ensort', 'views', anEnSort, '조회수')}${chip('data-ensort', 'x', anEnSort, '평소 대비')}${chip('data-ensort', 'new', anEnSort, '최신')}
      ${hot ? chip('data-enx', '1', anEnX ? '1' : '0', anEnX ? '↩ 돌아가기' : '제외된 것 ' + vis.filter(x => x.big && x.subject === '제외').length) : ''}</div>
    <p class="an-note">${hot ? '최근 90일 · 그 계정 평소(최근 영상 중앙값)의 <b>5배 이상이면서 10만 이상</b>, 또는 <b>100만 이상</b>만. 한국어 요약은 AI가 붙입니다. 영양제는 국내 화면에서만, 제외 = 일상·유머처럼 가져갈 게 없는 것.' : '최근 90일 수집된 영어권 영상 전체(조회순). 한국어 요약은 크게 터진 영상에만 붙습니다.'}</p>
    <div class="en-grid">${L.map(x => {
      const xx = x.ratio ? Number(x.ratio) : 0;
      return `<div class="en-card" data-enk="${esc(x.k)}">
      <a class="en-ph" href="${esc(x.url || '#')}" target="_blank" rel="noopener">${x.thumb ? `<img src="${esc(x.thumb)}" loading="lazy" alt="">` : '<div class="noimg">🎬</div>'}<span class="pf ${x.pf === '인스타' ? 'ig' : ''}">${x.pf}</span>${x.big ? '<span class="bx">🔥 ' + (xx ? xx.toFixed(0) + '배' : '') + '</span>' : ''}</a>
      <div class="en-b"><div class="en-top">@${esc(x.handle)}${x.at ? ' · ' + dd(x.at) : ''}${x.subject && x.subject !== '제외' ? ' <span class="en-sj">' + esc(x.subject) + '</span>' : ''}</div>
      <div class="en-v"><b>${opsN(x.views)}</b> 조회${xx ? ' · <span class="x">평소의 ' + (xx >= 10 ? xx.toFixed(0) : xx.toFixed(1)) + '배</span>' : ''}${x.likes ? ' · ❤ ' + opsN(x.likes) : ''}${x.comments ? ' · 💬 ' + opsN(x.comments) : ''}${x.saves ? ' · 저장 ' + opsN(x.saves) : ''}</div>
      ${x.hook ? `<div class="en-hook">“${esc(x.hook)}”</div>` : `<div class="en-cap">${esc((x.caption || '').replace(/#\S+/g, '').trim().slice(0, 120) || '(설명 없음)')}</div>`}
      ${x.why ? `<div class="en-why">왜 터졌나 · ${esc(x.why)}</div>` : ''}
      ${x.kr ? `<div class="en-ang"><b>김제조 메인(한국)이 한다면</b>${esc(x.kr)}</div>` : ''}
      ${x.us ? `<div class="en-ang"><b>미국 틱톡이 한다면</b>${esc(x.us)}</div>` : ''}
      ${x.hook && x.caption ? `<details><summary>영어 원문</summary><p>${esc(x.caption)}</p></details>` : ''}
      <div class="en-act"><a href="${esc(x.url || '')}" target="_blank" rel="noopener">▶ 원본</a><button class="chip sm" data-enkh>📚 노하우</button>
        ${x.status === 'line' ? '<span class="an-st">✅ 생산 라인</span>' : `<button class="chip sm" data-enline="웰">→웰니스</button><button class="chip sm" data-enline="솔">→솔루션즈</button><button class="chip sm" data-enline="기타">→롱폼</button>${x.subject !== '영양제' ? '<button class="chip sm" data-enline="미">→미국</button>' : ''}`}</div></div></div>`; }).join('') || '<p class="lede">조건에 맞는 영상이 없습니다.</p>'}</div>`;
  eb.querySelectorAll('[data-ensj]').forEach(b => b.onclick = () => { anEnSj = b.dataset.ensj; renderAnEn(body); });
  eb.querySelectorAll('[data-enpf]').forEach(b => b.onclick = () => { anEnPf = b.dataset.enpf; renderAnEn(body); });
  eb.querySelectorAll('[data-ensort]').forEach(b => b.onclick = () => { anEnSort = b.dataset.ensort; renderAnEn(body); });
  eb.querySelectorAll('[data-enx]').forEach(b => b.onclick = () => { anEnX = !anEnX; renderAnEn(body); });
  const X = el => anEn.items.find(i => i.k === el.closest('.en-card').dataset.enk);
  eb.querySelectorAll('[data-enkh]').forEach(b => b.onclick = async () => { const x = X(b); b.disabled = true;
    const id = await khAdd({ url: x.url, thumb: x.thumb, video: x.video, account: '@' + x.handle + ' (' + x.pf + ')', title: x.hook || '', caption: x.caption, src: x.pf === '틱톡' ? 'tt' : 'tpost', src_id: x.id, views: x.views, likes: x.likes, comments: x.comments, ratio: x.ratio, note: x.why ? '왜 터졌나: ' + x.why : null });
    b.textContent = id ? '📚 넣음' : '📚 노하우'; b.disabled = !!id; });
  eb.querySelectorAll('[data-enline]').forEach(b => b.onclick = async () => {
    const x = X(b); if (!x) return; const card = b.closest('.en-card');
    const team = b.dataset.enline; card.querySelectorAll('[data-enline]').forEach(e => e.disabled = true);
    const idea = team === '미' ? (x.us || x.hook) : (x.kr || x.hook);
    const { data, error } = await sb.from('contents').insert({ title: String(idea || (x.caption || '').split('\n')[0] || ('@' + x.handle)).replace(/\s+/g, ' ').slice(0, 60), stage: IDEA, team_tag: team, reference_url: x.url || null, ref_thumb: x.thumb || null, ref_video: x.video || null,
      next_action: `영어권 ${x.pf} @${x.handle} (조회 ${opsN(x.views)}${x.ratio ? ', 평소의 ' + Number(x.ratio).toFixed(0) + '배' : ''})에서 넘어옴${x.hook ? ' · 원본 후킹: ' + x.hook : ''}${x.why ? ' · 왜 터졌나: ' + x.why : ''}`.slice(0, 500) }).select('id').single();
    if (error) { card.querySelectorAll('[data-enline]').forEach(e => e.disabled = false); return uiAlert(cleanErr(error.message)); }
    await sb.from(x.pf === '틱톡' ? 'kj_tt_posts' : 'kj_tposts').update({ status: 'line', content_id: data.id }).eq('id', x.id);
    x.status = 'line'; poToast(`생산 라인(${TEAM_LABEL[team] || team}) 아이디어로 넘겼습니다.`); renderAnEn(body);
  });
}
function renderAnEnAcc(eb, body){
  const dd = s => s ? (new Date(s).getMonth() + 1) + '/' + new Date(s).getDate() : '';
  eb.innerHTML = `<p class="an-note">틱톡 계정은 AI 컴퓨터가 3일마다 최근 영상 10개씩 읽습니다(Apify, 미국 기준). 영어 인스타 계정은 국내 › 👥 계정에서 시장을 '미국'으로 두면 여기로 옵니다.</p>
    <b style="font-size:14px">틱톡 ${anEn.tt.length}</b>
    <div class="en-acc">${anEn.tt.map(t => `<span class="${t.fetch_error ? 'err' : ''}" title="${esc((t.name || '') + (t.fetch_error ? ' · 수집 실패: ' + t.fetch_error : '') + (t.last_fetch ? ' · 수집 ' + dd(t.last_fetch) : ''))}"><a href="https://www.tiktok.com/@${esc(t.handle)}" target="_blank" rel="noopener">@${esc(t.handle)}</a>${t.followers ? ' <small>' + opsN(t.followers) + '</small>' : ''}${t.fetch_error ? ' ⚠' : ''}<button data-entdel="${esc(t.handle)}" title="빼기">✕</button></span>`).join('')}</div>
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><input id="en-h" placeholder="틱톡 아이디 또는 링크 (여러 개는 쉼표)" style="flex:1;min-width:220px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;font:inherit"><button class="btn sm" id="en-hadd">＋ 틱톡 계정 추가</button></div>
    <div style="margin-top:18px"><b style="font-size:14px">영어 인스타 ${anEn.ig.length}</b></div>
    <div class="en-acc">${anEn.ig.map(t => `<span><a href="https://www.instagram.com/${esc(t.handle)}/" target="_blank" rel="noopener">@${esc(t.handle)}</a>${t.followers ? ' <small>' + opsN(t.followers) + '</small>' : ''}${t.active === false ? ' <small>(꺼짐)</small>' : ''}</span>`).join('')}</div>`;
  const add = async () => {
    const hs = [...new Set(String(eb.querySelector('#en-h').value).split(/[\s,·]+/).map(x => x.trim().replace(/^https?:\/\//, '').replace(/.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase()).filter(x => /^[a-z0-9._]{2,30}$/.test(x)))];
    if (!hs.length) return uiAlert('틱톡 아이디를 적어 주세요.');
    const have = new Set(anEn.tt.map(t => t.handle)); const neu = hs.filter(h => !have.has(h));
    if (!neu.length) return uiAlert('이미 들어 있는 계정입니다.');
    const { error } = await sb.from('kj_tt_targets').insert(neu.map(h => ({ handle: h, active: true, info: '분석 대상 영어권에서 추가', created_by: me && me.id })));
    if (error) return uiAlert(cleanErr(error.message));
    anEn = null; await renderAnEn(body); poToast(neu.length + '개 틱톡 계정을 넣었습니다. 다음 수집(3일 안)부터 영상이 모입니다.');
  };
  eb.querySelector('#en-hadd').onclick = add;
  eb.querySelector('#en-h').onkeydown = e => { if (e.key === 'Enter') add(); };
  eb.querySelectorAll('[data-entdel]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm('@' + b.dataset.entdel + ' 을(를) 영어권 분석 대상에서 뺍니다.', { ok: '빼기', danger: true })) return;
    const { error } = await sb.from('kj_tt_targets').delete().eq('handle', b.dataset.entdel);
    if (error) return uiAlert(cleanErr(error.message));
    anEn = null; renderAnEn(body);
  });
}
