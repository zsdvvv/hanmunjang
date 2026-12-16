/* 한 문장씩 v0.9 — 빠른 찾기: 화면 맨 아래의 입력 칸. 「무료 AI 질문」(v0.8 의 물어보기)은 ask.js 가 여기에 보탠다.
   낱말 · 문장 · 사진 · 화면 캡처를 붙여 넣고 [찾기]를 누르면, 그 칸이 맨 앞으로 올라와 결과를 보여 준다.
   - 처음 크기는 화면 높이의 1/4. 위쪽 가장자리를 끌어 바꾸고, 두 번 누르면 1/4 로 돌아온다(크기는 이 브라우저에 기억).
   - 내 글 · 기억 노트에서 찾은 것은 바로, AI 풀이는 오는 대로 보여 준다. 찾은 것은 [지난 찾기]에 60개까지 남는다.
   - 하던 화면은 그대로 둔다. 서버 쪽은 engine/quick.py */
'use strict';

const Quick = {
  el: null, open: false, q: null, seq: 0, reading: false, auto: false,
  KIND: { word: ['낱말', '낱말이나 짧은 표현의 뜻 · 발음 · 활용'], sent: ['문장', '번역과 단어 · 문법 분석'], ko: ['한국어로', `한국어를 ${LP.ko}로 어떻게 말하는지`], ask: ['질문', '궁금한 것을 물으면 글로 답합니다'] },
  get HOLD() { return this.ctx ? '이 문장에서 궁금한 것을 한국어로' : innerWidth <= 760 ? '낱말 · 문장 · 질문' : `궁금한 낱말 · 문장 · 사진 · 질문을 여기에 (예: ${LP.quick})`; },

  // ---------- 크기 · 자리 ----------
  minH() { return 190; },
  // 처음 크기는 화면의 1/4. 질문의 답은 여러 줄이라 크기를 정해 두지 않았으면 절반까지 펼친다(v0.8)
  defH() { return Math.max(this.minH(), Math.round(innerHeight * (this.q?.kind === 'ask' && this.q.res.ask ? 0.5 : 0.25))); },
  height() {
    const r = parseFloat(localStorage.getItem('hm.quick.h'));
    return r > 0 ? Math.min(Math.round(innerHeight * 0.92), Math.max(this.minH(), Math.round(innerHeight * r))) : this.defH();
  },
  size(px) {
    if (px) { const v = Math.min(innerHeight * 0.92, Math.max(this.minH(), px)); localStorage.setItem('hm.quick.h', (v / innerHeight).toFixed(4)); }
    this.el.style.height = this.open ? this.height() + 'px' : '';
    document.documentElement.style.setProperty('--qh', this.open ? this.height() + 'px' : '0px');
  },
  resetSize() { localStorage.removeItem('hm.quick.h'); this.size(); },
  fit() {   // 닫혀 있을 때는 가운데 칸의 폭에 맞춘다
    const m = $('#mid'); if (!m) return;
    const r = m.getBoundingClientRect(); const s = document.documentElement.style;
    s.setProperty('--ql', Math.round(r.left) + 'px'); s.setProperty('--qr', Math.round(document.documentElement.clientWidth - r.right) + 'px');
  },
  show(on) {
    this.open = on; this.el.classList.toggle('open', on); document.body.classList.toggle('quick-open', on);
    this.tg.replaceChildren(ic(on ? 'chev' : 'up')); this.tg.dataset.tip = on ? '아래로 접기 (Esc)' : '펼치기 (Ctrl + K)'; this.tg.setAttribute('aria-expanded', String(on));
    if (!on && this.ctx) { this.ctx = null; this.paintCtx(); }   // 접으면 붙인 문장도 뗀다
    this.size(); this.fit();
    if (on && !this.q) this.home();
  },

  // ---------- 그리기 ----------
  build() {
    const el = $('#quick'); if (!el) return; this.el = el;
    this.out = h('div', { class: 'q-out', id: 'quickOut', tabindex: '-1' });
    this.bar = h('div', { class: 'q-head' });
    this.ta = h('textarea', { class: 'q-in', id: 'quickIn', rows: 1, lang: 'fr', spellcheck: 'false', 'aria-label': '빠른 찾기', placeholder: this.HOLD,
      tip: `${LP.ko}나 한국어를 넣고 Enter. 줄을 바꾸려면 Shift + Enter. 그림은 Ctrl + V 로 붙여 넣습니다`,
      oninput: () => this.grow(), onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.go(this.ctx ? { kind: 'ask' } : {}); } } });
    this.about = h('div', { class: 'q-about', id: 'quickAbout', hidden: true });
    this.askBtn = h('button', { class: 'btn free q-askb', id: 'quickAsk', 'aria-label': FREE, tip: `${FREE} — 한국어로 궁금한 것을 적거나, ${LP.ko} 낱말 · 문장을 넣고 누르세요. ${FREE_HOW}`, onclick: () => this.ask() }, ic('ask'), h('span', {}, '무료 AI', h('span', { class: 'more-w' }, ' 질문')));
    this.thumb = h('div', { class: 'q-thumb', hidden: true });
    this.file = h('input', { type: 'file', accept: 'image/*,.txt', id: 'quickFile', hidden: true, onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) this.takeFile(f); } });
    this.goBtn = h('button', { class: 'btn primary q-go', id: 'quickGo', tip: '찾기 (Enter) — 이 칸이 위로 펼쳐지며 결과가 나옵니다', onclick: () => this.go({ find: true }) }, ic('search'), '찾기');
    this.tg = h('button', { class: 'icon-btn q-tg', id: 'quickToggle', 'aria-label': '빠른 찾기 펼치기 · 접기', onclick: () => this.show(!this.open) });
    const grip = h('div', { class: 'q-grip', id: 'quickGrip', role: 'separator', 'aria-orientation': 'horizontal', tabindex: 0, 'aria-label': '빠른 찾기 칸 높이',
      tip: '끌어서 높이 바꾸기 · 두 번 누르면 화면의 1/4 로 · 위아래 화살표 키도 됩니다',
      onpointerdown: (e) => this.drag(e), ondblclick: () => this.resetSize(),
      onkeydown: (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); this.size(this.height() + (e.key === 'ArrowUp' ? 40 : -40)); } } }, h('i'));
    el.replaceChildren(grip, this.bar, this.out, this.about,
      h('div', { class: 'q-bar' }, this.thumb, this.ta,
        h('button', { class: 'icon-btn', id: 'quickPaste', 'aria-label': '클립보드 붙여 넣기', tip: '클립보드에 있는 글이나 그림을 붙여 넣습니다. 화면을 찍으려면 Win + Shift + S 로 자른 뒤 누르세요', onclick: () => this.paste() }, ic('clip')),
        h('button', { class: 'icon-btn', id: 'quickPhoto', 'aria-label': '사진에서 읽기', tip: '사진이나 그림 파일의 글자를 읽어 옵니다(폰에서는 카메라로 바로 찍을 수 있음)', onclick: () => this.file.click() }, ic('camera')),
        this.askBtn, this.goBtn, this.tg), this.file);
    this.show(false);
    new ResizeObserver(() => this.fit()).observe($('#mid'));
    window.addEventListener('resize', () => { this.size(); this.fit(); if (!this.reading) this.ta.placeholder = this.HOLD; });
    // 끌어다 놓기
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
    el.addEventListener('drop', (e) => {
      e.preventDefault(); el.classList.remove('over');
      const f = e.dataTransfer.files[0]; if (f) { this.takeFile(f); return; }
      const t = e.dataTransfer.getData('text/plain'); if (t) { this.put(t); this.go(); }
    });
    // 붙여 넣기: 이 칸에서는 늘, 다른 곳에서는 글 쓰는 칸이 아닐 때만(문장 가져오기 화면은 그 화면이 받음)
    document.addEventListener('paste', (e) => {
      const mine = el.contains(e.target); const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
      if (!mine && (typing || location.hash.startsWith('#/import') || !$('#modal').hidden)) return;
      const im = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
      if (im) { e.preventDefault(); this.takeFile(im.getAsFile()); return; }
      if (mine) return;   // 글은 브라우저가 칸에 넣는다
      const t = e.clipboardData?.getData('text/plain');
      if (t && t.trim()) { e.preventDefault(); this.put(t); this.ta.focus(); }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault(); const sel = String(getSelection() || '').trim();
        if (sel && sel.length <= 3000 && !el.contains(getSelection().anchorNode)) { this.put(sel); this.go(); } else { this.show(true); this.ta.focus(); this.ta.select(); }
      } else if (e.key === 'Escape' && this.open) { e.preventDefault(); e.stopImmediatePropagation(); this.show(false); this.ta.blur(); }
    }, true);
  },
  drag(e) {
    e.preventDefault(); const g = e.currentTarget; g.setPointerCapture(e.pointerId);
    const y0 = e.clientY, h0 = this.height(); this.el.classList.add('sizing');
    const mv = (ev) => this.size(h0 + (y0 - ev.clientY));
    const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); this.el.classList.remove('sizing'); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  },
  grow() { const t = this.ta; t.style.height = 'auto'; t.style.height = Math.min(116, t.scrollHeight) + 'px'; },
  put(t) { this.ta.value = String(t).replace(/\r\n/g, '\n').trim(); this.grow(); },

  // ---------- 넣기: 클립보드 · 사진 · 파일 ----------
  async paste() {
    try {
      for (const it of await navigator.clipboard.read()) {
        const ty = it.types.find((t) => t.startsWith('image/'));
        if (ty) { this.takeFile(await it.getType(ty)); return; }
      }
      const t = await navigator.clipboard.readText();
      if (!t.trim()) { toast('클립보드가 비어 있습니다.'); return; }
      this.put(t); this.ta.focus();
    } catch { this.ta.focus(); toast('브라우저가 클립보드 읽기를 막았습니다. 여기서 Ctrl + V 를 눌러 주세요.', 'err', 4500); }
  },
  async takeFile(f) {
    if (!f.type.startsWith('image/')) { this.put((await f.text()).slice(0, 3000)); this.ta.focus(); return; }
    let url;
    try { url = await this.shrink(f); } catch { toast('이 그림을 열지 못했습니다. PNG 나 JPG 로 넣어 주세요.', 'err'); return; }
    const n = ++this.seq; this.reading = true; this.auto = false;
    this.thumb.hidden = false;
    this.thumb.replaceChildren(h('img', { src: url, alt: '붙여 넣은 그림' }), h('span', { class: 'spin' }),
      h('button', { class: 'q-x', 'aria-label': '그림 치우기', tip: '그림 치우기', onclick: () => { if (this.reading) this.seq++; this.reading = false; this.noThumb(); } }, ic('close')));
    this.ta.placeholder = '그림의 글자를 읽는 중입니다…';
    try {
      const r = await api.post('/api/ocr', { image: url });
      if (n !== this.seq) return;
      this.reading = false; this.thumb.querySelector('.spin')?.remove(); this.ta.placeholder = this.HOLD;
      this.put(r.text.slice(0, 3000));
      if (this.auto) this.go(this.auto); else { this.ta.focus(); toast('글자를 읽었습니다. 틀린 곳을 고치고 [찾기]를 누르세요.'); }
    } catch (e) {
      if (n !== this.seq) return;
      this.reading = false; this.noThumb(); toast(e.message, 'err', 6000);
      if (this.open) this.result(h('div', { class: 'q-err' }, e.message));
    }
  },
  noThumb() { this.thumb.hidden = true; this.thumb.replaceChildren(); this.ta.placeholder = this.HOLD; },
  async shrink(f) {   // 긴 쪽 2000px 까지 줄여 보낸다
    const im = new Image(); im.src = URL.createObjectURL(f); await im.decode();
    const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = h('canvas', { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(im.src);
    return c.toDataURL('image/jpeg', 0.9);
  },

  // ---------- 찾기 ----------
  async go(opt = {}) {
    if (this.reading) {   // 그림을 아직 읽는 중이면, 다 읽은 뒤 바로 찾는다
      this.auto = opt.kind === 'ask' ? { kind: 'ask', ai: opt.ai } : { ai: opt.ai }; this.q = { text: '', kind: '' }; this.show(true); this.head();
      this.result(h('div', { class: 'q-wait' }, h('span', { class: 'spin' }), ' 그림의 글자를 읽는 중입니다. 다 읽으면 바로 찾습니다.')); return;
    }
    const text = (opt.text ?? this.ta.value).trim();
    if (!text) { this.q = null; this.show(true); this.ta.focus(); return; }
    if (opt.text !== undefined) this.put(text);
    if (opt.about !== undefined || opt.find || (opt.kind && opt.kind !== 'ask')) { this.ctx = opt.about || null; this.paintCtx(); }   // 질문이 아니면 붙인 문장을 뗀다
    const n = ++this.seq; const level = S.settings.level || 'B1'; const about = this.ctx;
    const q = this.q = { text, level, about, kind: opt.kind || '', ai: opt.ai || '', redo: !!opt.redo, local: null, res: {}, by: {}, err: {}, wait: new Set(), t0: Date.now() };
    this.show(true); this.head(); this.result(h('div', { class: 'q-wait' }, h('span', { class: 'spin' }), ' 찾는 중…'));
    const body = { text, level, kind: q.kind || undefined, about: about?.fr };
    let r;
    try { r = await api.post('/api/quick', Object.assign({ step: 'local' }, body), q.ai); }
    catch (e) { if (n === this.seq) this.result(h('div', { class: 'q-err' }, e.message)); return; }
    if (n !== this.seq) return;
    Object.assign(q, { kind: r.kind, sents: r.sentences || [], more: r.more || 0, local: r.local, res: q.redo ? {} : (r.res || {}), by: q.redo ? {} : (r.by || {}), asked: r.who });
    if (q.ai && q.kind !== 'ask') for (const k of Object.keys(q.res)) if (!q.by[k]) delete q.res[k];   // 무료 AI 로 물었으면 Claude 의 지난 답은 비켜 둔다
    let steps = { word: ['word'], sent: q.ai || ASK.once() ? ['analyze'] : ['translate', 'analyze'], ko: ['say'], ask: ['ask'] }[q.kind].filter((s) => !(s in q.res));   // 무료 AI 는 한 번에 번역까지 받는다
    if (!S.ai && !q.ai && q.kind !== 'ask') { steps.forEach((s) => { q.err[s] = '이 PC에서 Claude Code 를 찾지 못해 AI 풀이는 쓸 수 없습니다. 내 자료에서 찾은 것과 사전만 보입니다.'; }); steps = []; }
    steps.forEach((s) => q.wait.add(s));
    this.head(); this.draw();
    if (q.wait.has('ask') || q.ai && q.wait.size) this.watch(q);
    await Promise.all(steps.map(async (step) => {
      try { const r2 = await api.post('/api/quick', Object.assign({ step, redo: q.redo }, body, { kind: q.kind }), q.ai); q.res[step] = r2.value; q.by[step] = r2.by; }
      catch (e) { q.err[step] = e.message; }
      q.wait.delete(step);
      if (n === this.seq) this.draw();
    }));
  },
  head() {
    const q = this.q && this.q.kind ? this.q : null; const seg = h('div', { class: 'seg q-kind' });
    if (q) for (const [k, [name, tip]] of Object.entries(this.KIND)) seg.append(h('button', { class: q.kind === k ? 'on' : '', 'data-k': k, tip: `${tip} — 알아서 고른 것이 틀리면 바꾸세요`, onclick: () => { if (q.kind !== k) this.go({ text: q.text, kind: k, ai: q.ai }); } }, name));
    this.bar.replaceChildren(h('b', { class: 'q-title' }, '빠른 찾기'), q ? seg : null,
      h('span', { class: 'spacer' }),
      q && q.kind !== 'ko' && q.kind !== 'ask' ? h('button', { class: 'icon-btn', 'aria-label': '듣기', tip: '듣기 (Shift 누르고 누르면 천천히)', onclick: (e) => TTS.speak(q.text, { rate: e.shiftKey ? 0.6 : undefined }) }, ic('volume')) : null,
      q && q.kind === 'sent' ? h('button', { class: 'btn sm', id: 'quickSave', tip: '이 글을 「내 글」에 넣어 문장마다 공부합니다', onclick: (e) => this.toDoc(e.currentTarget) }, ic('import'), '글로 저장') : null,
      q && q.kind !== 'ask' && !q.ai ? freeBtn('sm', '같은 것을 무료 AI 에게도', () => this.go({ text: q.text, kind: q.kind, ai: 'free' })) : null,
      q ? h('button', { class: 'icon-btn', id: 'quickRedo', 'aria-label': q.kind === 'ask' ? '다시 묻기' : '다시 풀이', tip: q.kind === 'ask' ? '같은 질문을 다시 묻습니다' : 'AI 풀이를 새로 받습니다', onclick: () => this.go({ text: q.text, kind: q.kind, redo: true, about: q.about, ai: q.ai }) }, ic('refresh')) : null,
      h('button', { class: 'btn sm ghost', id: 'quickHist', tip: '지난 찾기 60개 — 다시 보면 AI 를 부르지 않습니다', onclick: () => { this.q = null; this.seq++; this.ctx = null; this.paintCtx(); this.home(); } }, ic('history'), '지난 찾기'));
  },
  result(...x) { this.out.replaceChildren(...x); },
  async home() {   // 빈 칸으로 펼쳤을 때: 지난 찾기
    this.head(); const n = this.seq; let items = [];
    try { items = await api.get('/api/quick'); } catch { /* 처음이면 비어 있음 */ }
    if (n !== this.seq || this.q) return;
    if (!items.length) { this.result(h('div', { class: 'q-empty' }, h('b', {}, '아직 찾은 것이 없습니다.'), h('span', {}, `${LP.ko} 낱말이나 문장, 한국어, 사진을 아래 칸에 넣고 [찾기]를 누르세요. 돈 들이지 않고 물으려면 왼쪽의 [${FREE}]을 누르세요.`))); return; }
    this.result(h('div', { class: 'q-hist' }, items.map((it) => h('div', { class: 'q-hi' },
      h('button', { class: 'q-hb', tip: '다시 보기', onclick: () => this.go({ text: it.text, kind: it.kind, about: it.about ? { fr: it.about, ko: '' } : null }) },
        h('span', { class: 'chip' }, this.KIND[it.kind]?.[0] || ''), h('span', { class: 'q-ht', lang: it.kind === 'ko' || it.kind === 'ask' ? null : 'fr' }, it.text.replace(/\s+/g, ' ')),
        h('span', { class: 'q-hk' }, it.kind === 'ask' ? (it.res.ask?.answers?.[0]?.text || '').slice(0, 120) : it.kind === 'word' ? it.res.word?.ko || '' : it.kind === 'ko' ? it.res.say?.[0]?.fr || '' : it.res.translate?.[0]?.ko || ''), h('small', {}, whenText(it.at))),
      h('button', { class: 'icon-btn', 'aria-label': '이 기록 지우기', tip: '이 기록 지우기', onclick: async () => { await api.post('/api/quick/clear', { id: it.id }); this.home(); } }, ic('close'))))));
  },

  // ---------- 결과 ----------
  draw() {
    const q = this.q; if (!q || !q.kind) return;
    const top = this.out.scrollTop;
    const cols = q.kind === 'word' ? this.wordCols(q) : q.kind === 'ko' ? this.sayCols(q) : q.kind === 'ask' ? this.askCols(q) : this.sentCols(q);
    const mine = this.mineCol(q); if (mine) cols.push(mine);
    this.result(h('div', { class: 'q-cols k-' + q.kind }, cols));
    this.out.scrollTop = top; this.size();
  },
  state(q, step, what) {
    if (q.wait.has(step)) return q.ai ? this.waitFree(q) : h('div', { class: 'q-wait' }, h('span', { class: 'spin' }), ` ${what}…`);
    if (q.err[step]) return h('div', { class: 'q-err' }, q.err[step]);
    return null;
  },
  saveWord(w) {
    return h('button', { class: 'btn sm', tip: '기억 노트의 「단어」에 담아 복습 10칸으로 외웁니다', onclick: async (e) => {
      const b = e.currentTarget; busy(b, true);
      try {
        const r = await api.post('/api/words', { lemma: w.lemma || w.surface || this.q.text, surface: w.surface, pos: w.pos, gender: w.gender, number: w.number, ko: w.ko, en: w.en, level: w.level, verb_form: w.verb_form, hint: w.note, example: w.examples?.[0]?.fr || '', exampleKo: w.examples?.[0]?.ko || '', title: '빠른 찾기' });
        S.savedW.set(memoKey('word', r.item), r.item); toast(r.new ? '기억 노트 「단어」에 담았습니다.' : '이미 기억 노트에 있습니다.'); refreshNav();
      } catch (er) { toast(er.message, 'err'); } finally { busy(b, false); }
    } }, ic('bookmark'), '기억하기');
  },
  saveSent(fr, ko, en) {
    const saved = S.notebookFr.has(fr);
    return h('button', { class: 'icon-btn' + (saved ? ' saved' : ''), 'aria-label': '문장 기억하기', tip: saved ? '기억 노트에 있는 문장입니다' : '기억 노트의 「문장」에 담습니다', onclick: async (e) => {
      const b = e.currentTarget;
      try {
        const r = await api.post('/api/notebook', { fr, ko: ko || '', en: en || '', title: '빠른 찾기' });
        S.notebookFr.add(fr); b.classList.add('saved'); b.replaceChildren(ic('bookmarkFill')); toast(r.new ? '기억 노트 「문장」에 담았습니다.' : '이미 기억 노트에 있습니다.'); refreshNav();
      } catch (er) { toast(er.message, 'err'); }
    } }, ic(saved ? 'bookmarkFill' : 'bookmark'));
  },
  // 낱말 서랍(발음 · 활용표)은 이 칸 뒤에 있으므로, 열 때 이 칸을 접는다
  drawer(token, w, ctx) { this.show(false); openWord(token, w, ctx || {}); },
  hear(text, tip = '듣기') { return h('button', { class: 'icon-btn', 'aria-label': tip, tip: tip + ' (Shift 누르고 누르면 천천히)', onclick: (e) => TTS.speak(text, { rate: e.shiftKey ? 0.6 : undefined }) }, ic('volume')); },

  wordCols(q) {
    const w = q.res.word; const lemma = w?.lemma || q.text;
    const c1 = h('div', { class: 'q-col' },
      h('div', { class: 'q-word' }, h('b', { lang: 'fr' }, q.text), w && fold(lemma) !== fold(q.text) ? h('span', { class: 'lem', lang: 'fr' }, '← ' + lemma) : null, w ? genderChips(w) : null));
    if (w) {
      c1.append(h('div', { class: 'q-mean' }, w.ko, w.en ? h('span', { class: 'muted small' }, ' · ' + w.en) : null), w.verb_form ? h('div', { class: 'wnote', lang: 'fr' }, w.verb_form) : null, w.note ? h('div', { class: 'wnote' }, w.note) : null,
        h('div', { class: 'row q-acts' }, this.saveWord(w), h('button', { class: 'btn sm ghost', tip: '오른쪽 낱말 서랍에서 발음 · 활용표까지 봅니다', onclick: () => this.drawer(q.text, Object.assign({}, w, { surface: q.text })) }, ic('verb'), w.pos === 'verbe' ? '활용표 보기' : '자세히'), this.byChip(q.by?.word)));
    }
    c1.append(this.state(q, 'word', '뜻을 푸는 중'));
    const c2 = w?.examples?.length ? h('div', { class: 'q-col' }, h('div', { class: 'q-h' }, '예문'), w.examples.map((x) => h('div', { class: 'q-ex' }, h('div', { class: 'grow' }, h('div', { lang: 'fr', class: 'q-fr' }, x.fr), h('div', { class: 'muted small' }, x.ko)), this.hear(x.fr, '예문 듣기')))) : null;
    const c3 = h('div', { class: 'q-col' }, h('div', { class: 'q-h' }, '원어민 발음 · 사전'), this.audioBox(q, lemma), h('div', { class: 'links q-links' }, dictLinks(LP.bare(lemma))));
    return [c1, c2, c3];
  },
  audioBox(q, lemma) {   // 위키낱말사전의 원어민 녹음(같은 낱말이면 다시 찾지 않음)
    if (q.aud && q.audW === lemma) return q.aud;
    q.audW = lemma; const box = q.aud = h('div', { class: 'aud' }, h('span', { class: 'muted small' }, '원어민 녹음을 찾는 중…'));
    (async () => {
      let list = [];
      for (const w of new Set([q.text.trim(), LP.bare(lemma)])) { if (list.length || /\s/.test(w)) continue; try { list = await api.get('/api/audio?w=' + encodeURIComponent(w)); } catch { /* 없음 */ } }
      box.replaceChildren(...(list.length ? list.slice(0, 6).map((a) => h('button', { tip: '원어민 녹음 재생 · ' + a.file, onclick: () => playUrl(a.url) }, ic('play'), a.label)) : [h('span', { class: 'muted small' }, '자유 이용 녹음이 없습니다. Forvo 에서 들어 보세요.')]));
    })();
    return box;
  },
  sentCols(q) {
    const tr = q.res.translate || [], an = q.res.analyze || []; const many = q.sents.length > 1;
    const c1 = h('div', { class: 'q-col q-sents' }), c2 = h('div', { class: 'q-col' }, h('div', { class: 'q-h' }, '단어 · 문법'));
    q.sents.forEach((fr, i) => {
      const a = an.find((x) => x.i === i), t = tr.find((x) => x.i === i);
      const ko = t?.ko || a?.ko || '', en = t?.en || a?.en || ''; const ctx = { sentence: fr, sentenceKo: ko };
      c1.append(h('div', { class: 'q-s' }, many ? h('span', { class: 'num' }, pad2(i)) : null,
        h('div', { class: 'grow gc' }, renderFr(fr, a || null, (tk, w) => this.drawer(tk, w, ctx)), ko ? h('div', { class: 'q-ko' }, ko) : null, S.settings.showEn && en ? h('div', { class: 'muted small' }, en) : null),
        this.hear(fr, '이 문장 듣기'), this.saveSent(fr, ko, en), h('button', { class: 'icon-btn', 'aria-label': FREE, tip: `${FREE} — 이 문장에서 궁금한 것을 묻습니다. ${FREE_HOW}`, onclick: () => this.askOn(fr, ko) }, ic('ask'))));
      if (a && (a.words?.length || a.grammar?.length)) c2.append(h('div', { class: 'q-an' }, many ? h('span', { class: 'num' }, pad2(i)) : null, h('div', { class: 'grow' },
        (a.words || []).map((w) => h('div', { class: 'q-w' }, h('b', { lang: 'fr', class: 'sf', tip: '낱말 서랍에서 발음 · 활용 보기', onclick: () => this.drawer(w.surface.split(/\s+/)[0], w, ctx) }, w.surface),
          fold(w.lemma) !== fold(w.surface) ? h('span', { class: 'lem', lang: 'fr' }, '← ' + w.lemma) : null, genderChips(w).slice(0, 2), h('span', { class: 'q-wk' }, w.ko))),
        (a.grammar || []).map((g) => h('div', { class: 'q-g' }, h('b', {}, g.ko || g.fr), g.level ? h('span', { class: 'chip lv' }, g.level) : null, h('div', { class: 'small' }, g.explain))))));
    });
    if (q.more) c1.append(h('div', { class: 'muted small' }, `여기서는 앞의 ${q.sents.length}문장까지 풉니다. 나머지 ${q.more}문장은 [글로 저장]으로 보세요.`));
    if (q.by?.translate) c1.append(h('div', { class: 'q-byl' }, this.byChip(q.by.translate)));
    if (q.by?.analyze) c2.append(h('div', { class: 'q-byl' }, this.byChip(q.by.analyze), h('span', { class: 'muted small' }, '문법 설명이 틀릴 때가 있습니다.')));
    c1.append(this.state(q, 'translate', '번역하는 중'));
    c2.append(this.state(q, 'analyze', '단어 · 문법을 분석하는 중(번역보다 조금 늦게 나옵니다)'));
    if (!q.wait.has('analyze') && !q.err.analyze && !c2.querySelector('.q-an')) c2.append(h('div', { class: 'muted small' }, '이 수준에서 따로 볼 낱말 · 문법이 없습니다.'));
    return [c1, c2];
  },
  sayCols(q) {
    const cards = (q.res.say || []).map((x) => h('div', { class: 'q-col q-say' },
      h('div', { class: 'q-s' }, h('div', { class: 'grow' }, h('div', { class: 'fr', lang: 'fr' }, x.fr), h('div', { class: 'q-ko' }, x.ko)), this.hear(x.fr), this.saveSent(x.fr, x.ko)),
      h('div', { class: 'wnote' }, h('span', { class: 'chip lv' }, x.level), ' ', x.when)));
    if (q.by?.say && cards.length) cards[0].append(h('div', { class: 'q-byl' }, this.byChip(q.by.say)));
    const st = this.state(q, 'say', `${LP.ko}로 옮기는 중`); if (st) cards.push(h('div', { class: 'q-col' }, st));
    return cards;
  },
  mineCol(q) {   // 내 자료에서 찾은 것(AI 없이)
    const L = q.local || {}; const n = (L.sentences || []).length + (L.words || []).length + (L.notes || []).length; if (!n) return null;
    const row = (href, tip, icon, ...kids) => h('a', { class: 'q-m', href, tip, onclick: () => this.show(false) }, ic(icon), h('span', {}, kids));
    return h('div', { class: 'q-col q-mine' }, h('div', { class: 'q-h' }, '내 자료에서'),
      (L.words || []).map((w) => row('#/notebook/words', '기억 노트의 「단어」로', 'bookmarkFill', h('b', { lang: 'fr' }, w.lemma), ' ', w.ko)),
      (L.notes || []).map((x) => row('#/notebook', '기억 노트의 「문장」으로', 'bookmarkFill', h('span', { lang: 'fr' }, x.fr), h('small', {}, x.ko))),
      (L.sentences || []).map((s) => row(`#/doc/${s.doc}/${s.i}`, `「${s.title}」의 이 문장으로`, 'file', h('span', { lang: 'fr' }, s.fr), s.ko ? h('small', {}, s.ko) : null)));
  },
  async toDoc(btn) {
    busy(btn, true);
    try {
      const r = await api.post('/api/docs', { title: '', text: this.q.text, level: this.q.level, source: { type: this.thumb.hidden ? 'paste' : 'image' }, auto: S.ai || this.q.ai ? 'analyze' : 'none' }, this.q.ai);
      this.show(false); location.hash = '#/doc/' + r.id; toast('「내 글」에 넣었습니다.');
    } catch (e) { toast(e.message, 'err'); busy(btn, false); }
  },
};
window.addEventListener('DOMContentLoaded', () => Quick.build());
