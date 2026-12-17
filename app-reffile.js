'use strict';
/* 12-16 대표: 「김제조 카드에서 레퍼런스 부분에 파일첨부 가능하게 해줘」
   카드 편집창 「레퍼런스 링크」 아래 📎 파일 첨부(여러 개, 끌어 놓기·붙여넣기 가능) — 이미지는 작은 미리보기, 누르면 열기, ✕ 삭제.
   저장: Supabase 비공개 저장소 ref-files/<카드id>/… + contents.ref_files(jsonb [{path,name,size,type,at,by}]) — 올리는 즉시 저장(저장 버튼과 무관). */
(function () {
  if (window.__kjRefFile) return; window.__kjRefFile = 1;
  const BK = 'ref-files', MAX = 100 * 1024 * 1024;
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, t) => { try { poToast(m, t || 2500); } catch (_) {} };
  const mb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
  const icon = t => /^image\//.test(t) ? '🖼' : /^video\//.test(t) ? '🎬' : /pdf/.test(t) ? '📕' : /sheet|excel|csv/.test(t) ? '📊' : /word|document/.test(t) ? '📝' : /presentation|powerpoint/.test(t) ? '📽' : '📄';
  let cur = null;

  const css = () => { if (document.getElementById('kjrf-css')) return; const s = document.createElement('style'); s.id = 'kjrf-css'; s.textContent = [
    '#kjrf{margin-top:8px;border:1px dashed var(--line,#d6dbe3);border-radius:10px;padding:8px 10px}',
    '#kjrf.drag{background:rgba(47,111,237,.07);border-color:#2f6fed}',
    '#kjrf .top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '#kjrf .add{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line,#d0d5db);border-radius:8px;padding:5px 11px;font-size:13px;cursor:pointer;background:var(--card,#fff)}',
    '#kjrf .add:hover{border-color:#2f6fed;color:#2f6fed}',
    '#kjrf .kjrf-hint{font-size:12px;opacity:.6;background:none;color:inherit;padding:0}',
    '#kjrf .list{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}',
    '#kjrf .it{display:flex;align-items:center;gap:6px;border:1px solid var(--line,#e3e6ea);border-radius:9px;padding:5px 8px;font-size:12.5px;max-width:100%;background:var(--card,#fff)}',
    '#kjrf .it img{width:44px;height:44px;object-fit:cover;border-radius:6px;cursor:pointer}',
    '#kjrf .it .nm{cursor:pointer;text-decoration:underline;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#kjrf .it .sz{opacity:.55}',
    '#kjrf .it .x{border:0;background:none;cursor:pointer;opacity:.5;font-size:13px;padding:0 2px}#kjrf .it .x:hover{opacity:1;color:#d64545}',
    '#kjrf .busy{font-size:12.5px;color:#2f6fed}',
    '#kjrl{margin-top:6px;display:flex;flex-direction:column;gap:6px}',
    '#kjrl .ln{display:flex;gap:6px;align-items:center}',
    '#kjrl .ln input{flex:1;min-width:0}',
    '#kjrl .ln a,#kjrl .ln button{border:1px solid var(--line,#d0d5db);background:var(--card,#fff);border-radius:8px;padding:6px 9px;font-size:12.5px;cursor:pointer;color:inherit;text-decoration:none;white-space:nowrap}',
    '#kjrl .ln button.x:hover{color:#d64545;border-color:#d64545}',
    '#kjrl .addl{align-self:flex-start;border:1px dashed var(--line,#c9ced6);background:none;border-radius:8px;padding:5px 11px;font-size:12.5px;cursor:pointer;color:inherit}',
    '#kjrl .addl:hover{border-color:#2f6fed;color:#2f6fed}'].join('\n'); document.head.appendChild(s); };

  const wrapOpen = () => {
    if (typeof window.openCard !== 'function' || window.openCard.__kjrf) return false;
    const orig = window.openCard;
    window.openCard = function (c) { cur = c && c.id ? c : null; const r = orig.apply(this, arguments); setTimeout(mount, 30); return r; };
    window.openCard.__kjrf = 1; Object.keys(orig).forEach(k => { if (k !== '__kjrf') try { window.openCard[k] = orig[k]; } catch (_) {} });
    return true;
  };
  if (!wrapOpen()) { const iv = setInterval(() => { if (wrapOpen()) clearInterval(iv); }, 300); setTimeout(() => clearInterval(iv), 20000); }
  // 다른 파일이 openCard 를 나중에 다시 감싸도 붙도록 가끔 확인
  setInterval(() => { if (typeof window.openCard === 'function' && !window.openCard.__kjrf) wrapOpen(); }, 2000);

  async function getFiles(id) {
    const r = await sb.from('contents').select('ref_files').eq('id', id).single();
    return (r.data && Array.isArray(r.data.ref_files)) ? r.data.ref_files : [];
  }
  async function setFiles(id, arr) {
    const r = await sb.from('contents').update({ ref_files: arr }).eq('id', id);
    if (r.error) throw new Error(r.error.message);
    try { const c = cards.find(x => x.id === id); if (c) c.ref_files = arr; } catch (_) {}
  }

  function mount() {
    const ref = document.getElementById('f-ref');
    if (!ref || document.getElementById('kjrf')) return;
    css();
    const box = document.createElement('div'); box.id = 'kjrf';
    ref.after(box);
    // 12-18 추가 레퍼런스 링크 (첫 링크 = 위 칸 reference_url, 나머지 = contents.ref_urls)
    const lk = document.createElement('div'); lk.id = 'kjrl'; ref.after(lk);
    if (cur && cur.id) {
      const lid = cur.id; let urls = [];
      const saveL = async () => { const clean = urls.map(u => String(u || '').trim()).filter(Boolean); const r = await sb.from('contents').update({ ref_urls: clean }).eq('id', lid); if (r.error) { toast('링크 저장 실패: ' + r.error.message, 4000); return; } try { const c = cards.find(x => x.id === lid); if (c) c.ref_urls = clean; } catch (_) {} };
      const drawL = () => {
        lk.innerHTML = urls.map((u, i) => `<div class="ln" data-i="${i}"><input value="${e(u)}" placeholder="https:// — 레퍼런스 ${i + 2}"><a href="${e(/^https?:/.test(u) ? u : '#')}" target="_blank" rel="noopener" title="열기">↗</a><button type="button" class="x" title="이 링크 지우기">✕</button></div>`).join('') + '<button type="button" class="addl">＋ 레퍼런스 링크 추가</button>';
      };
      lk.addEventListener('click', ev => {
        if (ev.target.closest('.addl')) { urls.push(''); drawL(); const ins = lk.querySelectorAll('.ln input'); ins[ins.length - 1].focus(); return; }
        const x = ev.target.closest('.x'); if (x) { const i = +x.closest('.ln').dataset.i; urls.splice(i, 1); drawL(); saveL(); return; }
        const a = ev.target.closest('a'); if (a && a.getAttribute('href') === '#') ev.preventDefault();
      });
      lk.addEventListener('input', ev => { const ln = ev.target.closest('.ln'); if (!ln) return; urls[+ln.dataset.i] = ev.target.value; const a = ln.querySelector('a'); if (a) a.setAttribute('href', /^https?:/.test(ev.target.value.trim()) ? ev.target.value.trim() : '#'); });
      lk.addEventListener('change', () => saveL());
      lk.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && !ev.isComposing) { ev.preventDefault(); ev.target.blur(); } });
      sb.from('contents').select('ref_urls').eq('id', lid).single().then(r => { urls = (r.data && Array.isArray(r.data.ref_urls)) ? r.data.ref_urls.slice() : []; drawL(); });
    } else lk.innerHTML = '';
    if (!cur || !cur.id) { box.innerHTML = '<span class="kjrf-hint">📎 파일 첨부는 카드를 한 번 저장한 뒤에 할 수 있습니다.</span>'; return; }
    const id = cur.id;
    box.innerHTML = '<div class="top"><label class="add">📎 파일 첨부<input type="file" multiple hidden></label><span class="kjrf-hint">이미지·영상·PDF·문서 · 여러 개 · 끌어 놓기·붙여넣기(Ctrl+V)도 됩니다 · 100MB까지</span></div><div class="busy"></div><div class="list"></div>';
    const inp = box.querySelector('input[type=file]'), list = box.querySelector('.list'), busy = box.querySelector('.busy');
    let files = [];
    const paint = async () => {
      list.innerHTML = files.map((f, i) => `<div class="it" data-i="${i}">${/^image\//.test(f.type) ? `<img data-p="${e(f.path)}" alt="">` : `<span>${icon(f.type || '')}</span>`}<span class="nm" title="${e(f.name)}">${e(f.name)}</span><span class="sz">${f.size ? mb(f.size) : ''}</span><button type="button" class="x" title="삭제">✕</button></div>`).join('');
      const imgs = files.filter(f => /^image\//.test(f.type)).map(f => f.path);
      if (imgs.length) {
        const r = await sb.storage.from(BK).createSignedUrls(imgs, 3600);
        (r.data || []).forEach(x => { const im = list.querySelector(`img[data-p="${CSS.escape(x.path)}"]`); if (im && x.signedUrl) im.src = x.signedUrl; });
      }
    };
    const openF = async f => { const r = await sb.storage.from(BK).createSignedUrl(f.path, 3600); if (r.data && r.data.signedUrl) window.open(r.data.signedUrl, '_blank'); else toast('파일을 열지 못했습니다'); };
    list.onclick = async ev => {
      const it = ev.target.closest('.it'); if (!it) return; const f = files[+it.dataset.i]; if (!f) return;
      if (ev.target.closest('.x')) {
        if (!confirm(`「${f.name}」 첨부를 지울까요?`)) return;
        try { await sb.storage.from(BK).remove([f.path]); files = (await getFiles(id)).filter(x => x.path !== f.path); await setFiles(id, files); paint(); toast('지웠습니다'); }
        catch (er) { toast('삭제 실패: ' + er.message, 4000); }
        return;
      }
      openF(f);
    };
    const up = async fl => {
      fl = [...fl].filter(Boolean); if (!fl.length) return;
      let ok = 0;
      for (const f of fl) {
        if (f.size > MAX) { toast(`${f.name} 은 100MB를 넘습니다`, 4000); continue; }
        busy.textContent = `올리는 중… ${f.name} (${mb(f.size)})`;
        const safe = (f.name || 'file').replace(/[^\w.\-]/g, '_').slice(-80) || 'file';
        const path = `${id}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safe}`;
        const r = await sb.storage.from(BK).upload(path, f, { contentType: f.type || 'application/octet-stream' });
        if (r.error) { toast(`${f.name} 올리기 실패: ${r.error.message}`, 5000); continue; }
        const now = await getFiles(id);
        now.push({ path, name: f.name || safe, size: f.size, type: f.type || '', at: new Date().toISOString(), by: (typeof me !== 'undefined' && me && me.id) || null });
        try { await setFiles(id, now); files = now; ok++; } catch (er) { toast('기록 실패: ' + er.message, 5000); }
      }
      busy.textContent = ''; paint(); if (ok) toast(`📎 ${ok}개 첨부했습니다`);
    };
    inp.onchange = () => { up(inp.files); inp.value = ''; };
    box.addEventListener('dragover', ev => { ev.preventDefault(); box.classList.add('drag'); });
    box.addEventListener('dragleave', () => box.classList.remove('drag'));
    box.addEventListener('drop', ev => { ev.preventDefault(); box.classList.remove('drag'); if (ev.dataTransfer && ev.dataTransfer.files) up(ev.dataTransfer.files); });
    ref.addEventListener('paste', ev => { const fs = ev.clipboardData && ev.clipboardData.files; if (fs && fs.length) { ev.preventDefault(); up(fs); } });
    box.addEventListener('paste', ev => { const fs = ev.clipboardData && ev.clipboardData.files; if (fs && fs.length) { ev.preventDefault(); up(fs); } });
    getFiles(id).then(a => { files = a; paint(); }).catch(() => {});
  }
})();
