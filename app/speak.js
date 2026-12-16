/* 한 문장씩 v0.6 — 말하기: 마이크 · 음성 인식 · 녹음 · 멈춤 재기(VOICE), 따라 말하기 · 1분 요약 · 표현 은행 · 말하기 기록, 설정 칸.
   소리를 글로 바꾸는 일은 브라우저(Chrome · Edge)의 음성 인식이 한다 → 「다르게 들린 낱말」은 발음 점수가 아니다.
   말 숫자(분당 낱말 · 멈춤 · 연결어)는 서버(engine/speak.py)가 센다. delf.js 의 말하기 시험도 이 파일의 micPanel · saveSpeech 를 쓴다. */
'use strict';

Object.assign(ICONS, {
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/>',
  wave: '<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  ear: '<path d="M8 9a4.5 4.5 0 1 1 9 0c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-5 0"/><path d="M11 9.5a1.5 1.5 0 0 1 3 0"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>',
  fix: '<path d="M14.5 5.5 18.5 9.5"/><path d="M4 20l1.2-4.6L15.6 5a1.4 1.4 0 0 1 2 0l1.4 1.4a1.4 1.4 0 0 1 0 2L8.6 18.8z"/>',
  star: '<path d="M12 3.6l2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.4l-5 2.65.95-5.6L3.9 9.5l5.6-.8z"/>',
  starFill: '<path d="M12 3.6l2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.4l-5 2.65.95-5.6L3.9 9.5l5.6-.8z" fill="currentColor"/>',
});
const fmtSec = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const SPK_KIND = { shadow: '따라 말하기', summary: '1분 요약', test: '말하기 시험', free: '자유 말하기' };

// ---------- 마이크 · 음성 인식 · 녹음 · 멈춤 ----------
const VOICE = {
  SR: () => window.SpeechRecognition || window.webkitSpeechRecognition || null,
  can() { return !!VOICE.SR() && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
  // opt: onText(final, interim) · onLevel(0~1, 말하는 중) · autoStop(말한 뒤 n초 조용하면) · maxSec · onAuto()
  async start(opt = {}) {
    const SRc = VOICE.SR();
    if (!SRc) throw new Error('이 브라우저는 음성 인식이 없습니다. Chrome 이나 Edge 로 열어 주세요(아니면 아래 칸에 말한 것을 적어도 됩니다).');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { throw new Error('마이크를 쓸 수 없습니다. 주소창 왼쪽의 자물쇠 › 마이크를 「허용」으로 바꿔 주세요.'); }
    const st = { t0: performance.now(), finals: [], interim: '', active: true, frames: 0, voiced: 0, started: false, silence: 0, pauses: 0, longest: 0, chunks: [], err: '' };
    let rec = null;
    if (S.settings.speak?.record !== false && window.MediaRecorder) {
      try {
        const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
        rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
        rec.ondataavailable = (e) => { if (e.data && e.data.size) st.chunks.push(e.data); };
        rec.start(1000);
      } catch { rec = null; }
    }
    // 소리 크기 → 말하는 중 / 조용함 → 1.5초 넘게 쉰 곳(긴 멈춤)
    let ac = null, timer = null;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize); const hist = [];
      timer = setInterval(() => {
        an.getFloatTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        hist.push(rms); if (hist.length > 60) hist.shift();
        const sorted = [...hist].sort((a, b) => a - b); const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
        const thr = Math.max(0.012, floor * 3);
        const voiced = rms > thr;
        if (voiced) {
          if (st.started && st.silence >= 1.5) { st.pauses++; st.longest = Math.max(st.longest, st.silence); }
          st.started = true; st.silence = 0; st.voiced++;
        } else if (st.started) st.silence += 0.05;
        if (st.started) st.frames++;
        opt.onLevel && opt.onLevel(Math.min(1, rms / Math.max(thr * 4, 0.05)), voiced);
        const el = (performance.now() - st.t0) / 1000;
        if (st.active && ((opt.autoStop && st.started && st.silence >= opt.autoStop) || (opt.maxSec && el >= opt.maxSec))) opt.onAuto && opt.onAuto();
      }, 50);
    } catch { /* 소리 크기를 못 재도 녹음 · 인식은 된다 */ }
    const r = new SRc(); r.lang = LP.tts; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]; const txt = (res[0] && res[0].transcript) || '';
        if (res.isFinal) st.finals.push(txt.trim()); else interim += txt;
      }
      st.interim = interim;
      opt.onText && opt.onText(st.finals.join(' '), interim);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') st.err = '음성 인식이 막혀 있습니다. 주소창 왼쪽의 자물쇠 › 마이크를 허용해 주세요.';
      else if (e.error === 'network') st.err = '음성 인식 서버에 닿지 못했습니다(인터넷이 필요합니다).';
      else if (e.error === 'language-not-supported') st.err = LX('이 브라우저가 프랑스어 음성 인식을 하지 못합니다.');
    };
    r.onend = () => {
      if (st.active && !st.err) { try { r.start(); } catch { /* 이미 켜짐 */ } }   // 크롬은 조용하면 저절로 끝난다 → 다시 켠다
      else if (st.srEnded) st.srEnded();
    };
    try { r.start(); } catch (e) { stream.getTracks().forEach((t) => t.stop()); throw new Error('음성 인식을 켜지 못했습니다: ' + e.message); }
    const finish = async (keep) => {
      if (!st.active) return null;
      st.active = false;
      await new Promise((res) => { st.srEnded = res; try { r.stop(); } catch { res(); } setTimeout(res, 1800); });
      clearInterval(timer);
      if (rec && rec.state !== 'inactive') await new Promise((res) => { rec.onstop = res; try { rec.stop(); } catch { res(); } setTimeout(res, 1500); });
      stream.getTracks().forEach((t) => t.stop());
      if (ac) ac.close().catch(() => {});
      if (!keep) return null;
      const sec = (performance.now() - st.t0) / 1000;
      const transcript = (st.finals.join(' ') + ' ' + (st.interim || '')).replace(/\s+/g, ' ').trim();
      const blob = st.chunks.length ? new Blob(st.chunks, { type: (rec && rec.mimeType) || 'audio/webm' }) : null;
      return { transcript, sec, pauses: st.pauses, longest: Math.round(st.longest * 10) / 10, talk: st.frames ? st.voiced / st.frames : null, blob, err: st.err };
    };
    return { stop: () => finish(true), cancel: () => finish(false), get err() { return st.err; }, elapsed: () => (performance.now() - st.t0) / 1000 };
  },
};

// 마이크 칸: 단추 하나(누르면 시작 · 다시 누르면 끝) + 소리 막대 + 시간 + 알아듣는 글. 음성 인식이 없으면 적는 칸.
// opt: label · maxSec · countdown(남은 시간으로 보임) · autoStop · onStart() · onDone(res) · big
function micPanel(opt = {}) {
  const wrap = h('div', { class: 'mic-panel' + (opt.big ? ' big' : '') });
  const live = h('div', { class: 'mic-live', lang: 'fr' });
  const meter = h('span', { class: 'mic-meter' }, h('i'));
  const clock = h('span', { class: 'mic-clock' }, opt.countdown && opt.maxSec ? fmtSec(opt.maxSec) : '0:00');
  const btn = h('button', { class: 'btn primary mic-btn' + (opt.big ? ' xl' : ''), tip: (opt.tipStart || LX('누르고 프랑스어로 말합니다. 다 말했으면 다시 눌러 끝냅니다')) + (opt.autoStop ? ` · 말을 마치고 ${opt.autoStop}초 조용하면 저절로 끝납니다` : '') }, ic('mic'), opt.label || '말하기');
  let ctl = null, tick = null, busyStop = false;
  const tip0 = btn.dataset.tip;
  const paint = (on) => { wrap.classList.toggle('on', on); btn.replaceChildren(ic(on ? 'stop' : 'mic'), on ? (opt.stopLabel || '끝내기') : (opt.label || '말하기')); btn.dataset.tip = on ? '다 말했으면 눌러서 끝냅니다' : tip0; };
  const stop = async () => {
    if (!ctl || busyStop) return; busyStop = true; clearInterval(tick); busy(btn, true);
    const res = await ctl.stop(); ctl = null; busy(btn, false); paint(false); busyStop = false; meter.firstChild.style.width = '0%';
    if (res && res.err && !res.transcript) { toast(res.err, 'err', 6000); return; }
    if (res && !res.transcript) { toast('알아들은 말이 없습니다. 마이크 가까이에서 다시 말해 주세요.', 'err'); return; }
    if (res) opt.onDone && opt.onDone(res);
  };
  const start = async () => {
    if (ctl) return stop();
    TTS.stop();
    try {
      ctl = await VOICE.start({ autoStop: opt.autoStop, maxSec: opt.maxSec, onAuto: () => stop(),
        onText: (fin, inter) => { live.replaceChildren(h('span', {}, fin + ' '), h('span', { class: 'mic-interim' }, inter)); },
        onLevel: (v, voiced) => { meter.firstChild.style.width = Math.round(v * 100) + '%'; meter.classList.toggle('voiced', voiced); } });
    } catch (e) { toast(e.message, 'err', 7000); ctl = null; return; }
    live.replaceChildren(h('span', { class: 'mic-interim' }, LX('듣는 중… 프랑스어로 말해 주세요')));
    paint(true); opt.onStart && opt.onStart();
    tick = setInterval(() => { if (!ctl) return; const el = ctl.elapsed(); clock.textContent = opt.countdown && opt.maxSec ? fmtSec(opt.maxSec - el) : fmtSec(el); clock.classList.toggle('late', !!(opt.maxSec && opt.maxSec - el < 10)); }, 250);
  };
  btn.addEventListener('click', start);
  wrap.append(h('div', { class: 'row mic-row' }, btn, meter, clock, opt.extra || null), live);
  if (!VOICE.can()) {
    const ta = h('textarea', { class: 'in', tip: '말한 것을 적어 넣는 칸', rows: 3, lang: 'fr', placeholder: '말한 것을 프랑스어로 적어 넣기(이때는 말한 시간 · 멈춤을 재지 않습니다)' });
    wrap.append(h('div', { class: 'note' }, '이 브라우저는 음성 인식이 없습니다. Chrome 이나 Edge 에서 열면 말로 할 수 있습니다. 지금은 적어서 낼 수 있습니다.'),
      ta, h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn', tip: '적은 글을 말한 것으로 내기(숫자는 재지 않음)', onclick: () => { const t = ta.value.trim(); if (!t) return; opt.onDone && opt.onDone({ transcript: t, sec: 0, typed: true }); } }, '적은 글로 내기')));
    btn.disabled = true;
  }
  return { el: wrap, start, stop, cancel: async () => { clearInterval(tick); if (ctl) { await ctl.cancel(); ctl = null; paint(false); } }, get on() { return !!ctl; } };
}

// 말한 것을 서버에 남기고(숫자 계산), 녹음이 있으면 올린다
async function saveSpeech(body, res, ai = '') {
  const s = await api.post('/api/speak', Object.assign({ transcript: res.transcript, sec: res.sec || 0, pauses: res.pauses, longest: res.longest, talk: res.talk, typed: !!res.typed }, body), ai);
  if (res.blob && res.blob.size > 0) {
    try {
      const r = await fetch(`/api/speak/${s.id}/audio`, { method: 'POST', headers: { 'X-Req': '1', 'X-Lang': LC, 'Content-Type': res.blob.type || 'audio/webm' }, body: res.blob });
      const j = await r.json(); if (j.saved) s.audio = j.file;
    } catch { /* 녹음은 못 남겨도 기록은 남음 */ }
  }
  return s;
}
function audioBtn(s, label = '내 녹음') {
  if (!s.audio) return s.audioGone ? h('span', { class: 'muted small', tip: `녹음은 ${S.settings.speak?.keepDays || 30}일이 지나 지웠습니다. 글과 숫자는 남아 있습니다` }, '녹음 지움') : null;
  return h('button', { class: 'btn sm ghost', tip: '이때 녹음한 내 목소리를 듣습니다', onclick: () => playUrl(`/speak/audio/${s.id}?lang=${LC}&t=${Date.now()}`) }, ic('play'), label);
}
// 원문 위에 「다르게 들린 낱말」 표시
function diffView(ref, diff) {
  const box = h('div', { class: 'sp-diff', lang: 'fr' });
  let at = 0;
  for (const t of diff.tokens) {
    if (t.s > at) box.append(ref.slice(at, t.s));
    if (t.st === 'ok') box.append(h('span', { class: 'sp-tok ok' }, ref.slice(t.s, t.e)));
    else if (t.st === 'diff') box.append(h('ruby', { class: 'sp-tok diff', tip: `원문 「${t.t}」 → 들린 말 「${t.said}」` }, ref.slice(t.s, t.e), h('rt', {}, t.said)));
    else box.append(h('span', { class: 'sp-tok miss', tip: `원문 「${t.t}」 — 들리지 않음` }, ref.slice(t.s, t.e)));
    at = t.e;
  }
  if (at < ref.length) box.append(ref.slice(at));
  return box;
}
function speakTiles(m, opt = {}) {
  const tiles = [];
  if (m.sec) tiles.push([fmtSec(m.sec), '말한 시간', '녹음을 시작해서 끝낼 때까지']);
  if (m.wpm) tiles.push([m.wpm, '분당 낱말', '알아들은 낱말 수 ÷ 말한 시간. 원어민 대화는 대략 분당 150낱말 안팎']);
  if (m.pauses !== undefined) tiles.push([m.pauses + '번', '긴 멈춤', '말을 시작한 뒤 1.5초 넘게 조용했던 곳(마이크 소리 크기로 잼)' + (m.longest ? ` · 가장 길게 ${m.longest}초` : '')]);
  if (m.conn !== undefined) tiles.push([m.conn + '개', '연결어 · 표현', '표현 은행에 있는 연결어 · 표현을 말에서 찾은 수']);
  if (m.fillers) tiles.push([m.fillers + '번', 'euh', '음성 인식이 적은 euh · ben 같은 말(인식이 자주 빼먹어 실제보다 적게 나옴)']);
  if (opt.acc !== undefined && opt.acc !== null) tiles.unshift([opt.acc + '%', '맞게 들린 낱말', '원문 낱말 가운데 음성 인식이 같게 알아들은 비율']);
  return h('div', { class: 'sp-tiles' }, tiles.map(([v, k, tip]) => h('div', { class: 'sp-tile', tip }, h('b', {}, v), h('span', {}, k))));
}
function exprChips(ids, all) {
  const by = new Map((all || []).map((e) => [e.id, e]));
  return h('div', { class: 'sp-chips' }, ids.map((id) => { const e = by.get(id); return e ? h('span', { class: 'chip sp-ex', lang: 'fr', tip: e.ko }, e.fr) : null; }));
}
let EXPR_CACHE = null;
async function exprData(force = false) {
  if (!EXPR_CACHE || force) EXPR_CACHE = await api.get('/api/expr');
  return EXPR_CACHE;
}
function speakLevel() { return S.delfTrain?.po || S.settings.level || 'B1'; }

// ---------- 따라 말하기 ----------
PAGES.shadow = async (docArg, iArg) => {
  const main = $('#main');
  const page = h('div', { class: 'page sp-page' });
  const pref = JSON.parse(localStorage.getItem('hm.shadow') || '{}');
  const src = docArg === 'notebook' || docArg === 'expr' ? docArg : (pref.src && !docArg ? pref.src : 'doc');
  const docId = src === 'doc' ? (docArg || pref.doc || '') : '';
  let list, docs = [], stats;
  try {
    [list, docs, stats] = await Promise.all([api.get(`/api/speak/shadow?src=${src}${docId ? '&doc=' + docId : ''}`), api.get('/api/docs'), api.get('/api/speak').then((r) => r.stats)]);
  } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  localStorage.setItem('hm.shadow', JSON.stringify({ src, doc: list.doc || '' }));
  page.append(h('h1', { class: 'pt' }, '따라 말하기'),
    h('p', { class: 'lead' }, '문장을 듣고 그대로 따라 말합니다. 음성 인식이 원문과 ', h('b', {}, '다르게 들은 낱말'), '을 표시합니다(발음 점수는 아님).'));
  const seg = h('div', { class: 'seg' }, [['doc', '읽은 글', '가져온 글의 문장으로'], ['notebook', '기억 노트', '기억 노트에 담은 문장으로'], ['expr', '표현 은행 예문', '독백 · 토론 표현이 든 예문으로']]
    .map(([v, t, tip]) => h('button', { class: src === v ? 'on' : '', tip, onclick: () => { localStorage.setItem('hm.shadow', JSON.stringify({ src: v, doc: list.doc || '' })); location.hash = v === 'doc' ? '#/shadow' + (list.doc ? '/' + list.doc : '') : '#/shadow/' + v; if (location.hash === '#/shadow') PAGES.shadow(); } }, t)));
  const bar = h('div', { class: 'row sp-bar' }, seg);
  if (src === 'doc') {
    if (!docs.length) { page.append(bar, h('div', { class: 'sheet empty' }, '아직 가져온 글이 없습니다. ', h('a', { href: '#/articles', tip: '수준에 맞춘 오늘의 추천 글' }, LX('프랑스 기사 보기')), '에서 글을 고르거나, 위에서 「표현 은행 예문」을 고르세요.')); main.replaceChildren(page); return; }
    bar.append(h('select', { class: 'in sp-docsel', tip: '따라 말할 글', onchange: (e) => { location.hash = '#/shadow/' + e.target.value; } },
      docs.map((d) => h('option', { value: d.id, selected: d.id === list.doc }, (d.title || '').slice(0, 60)))));
  }
  bar.append(h('span', { class: 'spacer' }), h('span', { class: 'chip acc', tip: `DELF 준비 › 말하기에서 잰 수준(또는 내 수준)에 맞춰 ${list.maxWords}낱말보다 긴 문장은 흐리게 보입니다` }, `연습 수준 ${levelName(list.level)}`));
  page.append(bar);
  const items = list.items;
  if (!items.length) { page.append(h('div', { class: 'sheet empty' }, '따라 말할 문장이 없습니다.')); main.replaceChildren(page); return; }
  let k = Math.max(0, Math.min(items.length - 1, iArg !== undefined && iArg !== '' ? (items.findIndex((x) => String(x.i) === String(iArg)) + 1 || 1) - 1 : (pref.k && pref.doc === list.doc && pref.src === src ? pref.k : items.findIndex((x) => !x.tries && !x.long))));
  if (k < 0) k = 0;
  const card = h('div', { class: 'sheet sp-card' });
  const side = h('div', { class: 'sp-side' });
  page.append(h('div', { class: 'sp-grid' }, card, side));
  let tries = [];
  const draw = () => {
    const x = items[k]; tries = [];
    localStorage.setItem('hm.shadow', JSON.stringify({ src, doc: list.doc || '', k }));
    const result = h('div', { class: 'sp-result' });
    const rate = S.settings.speak?.rate || 0.9;
    const listen = (r) => TTS.speak(x.fr, { rate: r });
    const mic = micPanel({ label: '따라 말하기', autoStop: 1.6, maxSec: Math.max(12, x.words * 1.2), tipStart: '듣고 나서 누르고, 문장을 그대로 따라 말합니다',
      onDone: async (res) => {
        try {
          const s = await saveSpeech({ kind: 'shadow', ref: x.fr, docId: list.doc && src === 'doc' ? list.doc : '', i: x.i, title: x.from, src, level: list.level }, res);
          tries.push(s); x.tries = (x.tries || 0) + 1; x.best = Math.max(x.best || 0, s.diff.acc);
          showResult(s); paintList();
        } catch (e) { toast(e.message, 'err'); }
      } });
    const showResult = (s) => {
      const bad = s.diff.tokens.filter((t) => t.st !== 'ok');
      result.replaceChildren(
        h('div', { class: 'sp-res-k' }, `${tries.length}번째 시도`, s.typed ? ' · 적어서 냄' : ''),
        diffView(x.fr, s.diff),
        speakTiles({ sec: s.metrics.sec }, { acc: s.diff.acc }),
        bad.length ? h('div', { class: 'sp-bad' }, h('span', { class: 'muted small' }, '다르게 들린 낱말 — 눌러서 들어 보기'),
          ...bad.map((t) => h('button', { class: 'chip sp-badw', lang: 'fr', tip: '이 낱말을 천천히 듣기', onclick: () => TTS.speak(t.t.replace(/['’]$/, ''), { rate: 0.7 }) }, t.t.replace(/['’]$/, ''), t.said ? h('small', {}, ' ← ' + t.said) : null)))
          : h('div', { class: 'sp-good' }, ic('check'), ' 원문과 같게 들렸습니다'),
        h('div', { class: 'row', style: { marginTop: '12px' } }, audioBtn(s),
          h('button', { class: 'btn sm ghost', tip: '원문을 다시 듣고 이어서 내 녹음 듣기(견주어 듣기)', onclick: () => TTS.speak(x.fr, { rate, onend: () => s.audio && playUrl(`/speak/audio/${s.id}?lang=${LC}`) }) }, ic('volume'), '원문 → 내 녹음'),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn', tip: '같은 문장을 한 번 더 (단축키 R)', onclick: () => mic.start() }, ic('refresh'), '다시'),
          k < items.length - 1 ? h('button', { class: 'btn primary', tip: '다음 문장 (단축키 N)', onclick: () => { k++; draw(); } }, '다음 문장', ic('arrow')) : null));
    };
    card.replaceChildren(
      h('div', { class: 'row sp-pos' }, h('span', { class: 'muted small' }, `${k + 1} / ${items.length}`), x.from ? h('span', { class: 'muted small sp-from', lang: 'fr' }, x.from) : null, h('span', { class: 'spacer' }),
        x.tries ? h('span', { class: 'chip', tip: '이 문장을 따라 말한 수 · 가장 잘 들린 비율' }, `${x.tries}번 · 최고 ${x.best}%`) : null,
        x.long ? h('span', { class: 'chip lv', tip: '연습 수준에 비해 긴 문장입니다' }, '긴 문장') : null),
      h('div', { class: 'sp-sent', lang: 'fr' }, x.fr),
      x.ko ? h('div', { class: 'sp-ko' + (pref.hideKo ? ' hid' : ''), tip: '눌러서 한국어 뜻 가리기 · 보이기', onclick: (e) => { e.currentTarget.classList.toggle('hid'); const p = JSON.parse(localStorage.getItem('hm.shadow') || '{}'); p.hideKo = e.currentTarget.classList.contains('hid'); pref.hideKo = p.hideKo; localStorage.setItem('hm.shadow', JSON.stringify(p)); } }, x.ko) : null,
      h('div', { class: 'row sp-acts' },
        h('button', { class: 'btn', tip: `보통 빠르기로 듣기(${rate}배) · 단축키 L`, onclick: () => listen(rate) }, ic('volume'), '듣기'),
        h('button', { class: 'btn', tip: '천천히(0.7배) 듣기', onclick: () => listen(0.7) }, ic('volume'), '천천히'),
        h('button', { class: 'btn ghost', tip: '이 문장을 기억 노트에 담기', onclick: async (e) => { try { const r = await api.post('/api/notebook', { fr: x.fr, ko: x.ko, title: x.from, docId: src === 'doc' ? list.doc : null, i: x.i }); toast(r.new ? '기억 노트에 담았습니다.' : '이미 기억 노트에 있습니다.'); e.currentTarget.disabled = true; } catch (er) { toast(er.message, 'err'); } } }, ic('bookmark'), '기억')),
      mic.el, result,
      h('div', { class: 'row sp-nav' }, k > 0 ? h('button', { class: 'btn ghost sm', tip: '앞 문장으로', onclick: () => { k--; draw(); } }, '‹ 앞 문장') : null, h('span', { class: 'spacer' }),
        h('span', { class: 'muted small' }, '단축키: L 듣기 · R 말하기 · N 다음'), k < items.length - 1 ? h('button', { class: 'btn ghost sm', tip: '말하지 않고 다음 문장으로 (단축키 N)', onclick: () => { k++; draw(); } }, '건너뛰기 ›') : null));
    shadowKeys = (e) => {
      if (e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'l' || e.key === 'L') listen(rate);
      else if (e.key === 'r' || e.key === 'R') mic.start();
      else if ((e.key === 'n' || e.key === 'N') && k < items.length - 1) { mic.cancel(); k++; draw(); }
    };
    paintList();
  };
  const listBox = h('div', { class: 'sp-list' });
  const paintList = () => {
    listBox.replaceChildren(...items.map((x, j) => h('button', { class: 'sp-li' + (j === k ? ' on' : '') + (x.long ? ' long' : ''), tip: x.fr, onclick: () => { k = j; draw(); } },
      h('span', { class: 'n' }, j + 1), h('span', { class: 't', lang: 'fr' }, x.fr), x.tries ? h('span', { class: 'b' + (x.best >= 90 ? ' good' : '') }, x.best + '%') : null)));
    const on = listBox.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  };
  side.append(h('div', { class: 'panel sp-panel' }, h('h2', {}, '문장'), listBox));
  if (stats.hard.length) {
    side.append(h('div', { class: 'panel sp-panel' }, h('h2', {}, '자주 다르게 들린 낱말'),
      h('div', { class: 'sp-chips' }, stats.hard.map((w) => h('button', { class: 'chip sp-badw', lang: 'fr', tip: `${w.tries}번 가운데 ${w.miss}번 다르게 들림 · 눌러서 듣기`, onclick: () => TTS.speak(w.w, { rate: 0.7 }) }, w.w, h('small', {}, ` ${w.miss}/${w.tries}`)))),
      h('a', { class: 'small', href: '#/mistakes', tip: '실수 노트의 「발음(다르게 들림)」' }, '실수 노트에서 보기')));
  }
  side.append(h('div', { class: 'panel sp-panel' }, h('h2', {}, '이번 주'), h('div', { class: 'small' }, `말한 시간 ${stats.week.min}분 · ${stats.week.n}번`),
    stats.week.acc !== null ? h('div', { class: 'small' }, `맞게 들린 낱말 평균 ${stats.week.acc}%`, stats.lastWeek.acc !== null ? h('span', { class: 'muted' }, ` (지난주 ${stats.lastWeek.acc}%)`) : null) : null,
    h('a', { class: 'small', href: '#/speaklog', tip: '말한 시간 · 숫자 흐름 · 녹음' }, '말하기 기록')));
  draw();
  main.replaceChildren(page);
};
let shadowKeys = null;
document.addEventListener('keydown', (e) => { if (shadowKeys && location.hash.startsWith('#/shadow') && !e.ctrlKey && !e.metaKey && !e.altKey) shadowKeys(e); });

// ---------- 1분 요약 ----------
PAGES.summary = async (docId) => {
  const main = $('#main');
  const page = h('div', { class: 'page sp-page' });
  page.append(h('h1', { class: 'pt' }, '1분 요약'),
    h('p', { class: 'lead' }, '읽은 글을 1분 안에 말로 요약합니다(독백 도입 연습). 끝나면 AI가 빠진 핵심 · 구성 · 고칠 문장 · 다듬은 요약을 돌려줍니다.'));
  let docs;
  try { docs = await api.get('/api/docs'); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  if (!docId) {
    if (!docs.length) { page.append(h('div', { class: 'sheet empty' }, '요약할 글이 없습니다. ', h('a', { href: '#/articles', tip: '수준에 맞춘 오늘의 추천 글' }, LX('프랑스 기사 보기')), '에서 글을 골라 읽은 뒤 오세요.')); main.replaceChildren(page); return; }
    const past = await api.get('/api/speak?kind=summary').then((r) => r.items).catch(() => []);
    const cnt = {}; for (const s of past) if (s.docId) cnt[s.docId] = (cnt[s.docId] || 0) + 1;
    page.append(h('h2', {}, '요약할 글 고르기'), h('div', { class: 'sp-docs' }, docs.slice(0, 30).map((d) => h('a', { class: 'sp-doc', href: '#/summary/' + d.id, tip: '이 글로 1분 요약' },
      h('b', { lang: 'fr' }, d.title), h('span', { class: 'muted small' }, `${levelName(d.level)} · 끝낸 문장 ${d.done || 0} / ${d.n || 0}`, cnt[d.id] ? ` · 요약 ${cnt[d.id]}번` : '')))));
    if (past.length) page.append(h('h2', {}, '지난 요약'), summaryList(past.slice(0, 10)));
    main.replaceChildren(page); return;
  }
  let doc;
  try { doc = await api.get('/api/docs/' + docId); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const live = (doc.sentences || []).filter((s) => doc.view === 'raw' ? true : !(s.x && !s.keep));
  const text = live.map((s) => s.fix || s.fr).join(' ');
  const ex = await exprData().catch(() => ({ items: [] }));
  const pins = ex.items.filter((e) => e.pin);
  const sugg = ex.items.filter((e) => e.fn === 'summary' || (e.fn === 'intro' && e.lv !== 'C1')).slice(0, 6);
  const len = +(localStorage.getItem('hm.summary.len') || 60);
  page.append(h('div', { class: 'sheet sp-sum-doc' },
    h('div', { class: 'row' }, h('b', { lang: 'fr', class: 'grow' }, doc.title), h('a', { class: 'btn sm ghost', href: '#/doc/' + doc.id, tip: '글 화면으로' }, '글 열기'), h('a', { class: 'btn sm ghost', href: '#/summary', tip: '다른 글 고르기' }, '다른 글')),
    h('details', { class: 'sp-text', open: true }, h('summary', { tip: '말하기 전에 한 번 더 읽기 · 말할 때는 접어 두기' }, '글 다시 읽기'), h('div', { lang: 'fr' }, text)),
    h('div', { class: 'sp-try' }, h('span', { class: 'muted small' }, '써 볼 표현'), exprChips((pins.length ? pins : sugg).map((e) => e.id), ex.items),
      h('a', { class: 'small', href: '#/expr', tip: '표현 은행에서 별표(써 볼 표현)를 고르면 여기에 나옵니다' }, '고르기'))));
  const lenSeg = h('div', { class: 'seg' }, [[60, '1분'], [90, '1분 30초'], [120, '2분']].map(([v, t]) => h('button', { class: v === len ? 'on' : '', tip: `${t} 안에 요약`, onclick: () => { localStorage.setItem('hm.summary.len', v); PAGES.summary(docId); } }, t)));
  const fbAi = () => ((localStorage.getItem('hm.sum.ai') ?? (['mine', 'none'].includes(ASK.mode()) ? '' : 'free')) === 'free' ? 'free' : '');   // 다 말하면 바로 피드백을 받으므로 누구에게 받을지 미리 고른다(v0.9)
  const fbSeg = h('div', { class: 'seg', id: 'sumAi', role: 'group', 'aria-label': '피드백 받을 AI' }, [['free', FREE, `피드백을 ${FREE}으로 받습니다. ${FREE_HOW}`], ['', Quick.MINE, `피드백을 ${Quick.MINE} 에게 받습니다`]].map(([v, t, tip]) => h('button', { class: fbAi() === v ? 'on' : '', 'data-v': v, tip, onclick: (e) => { localStorage.setItem('hm.sum.ai', v); for (const b of e.currentTarget.parentNode.children) b.classList.toggle('on', b === e.currentTarget); } }, t)));
  const out = h('div', {});
  const details = page.querySelector('.sp-text');
  const mic = micPanel({ label: '요약 시작', big: true, maxSec: len, countdown: true, tipStart: `누르면 ${len}초를 셉니다. 글을 보지 않고 핵심을 말해 보세요`,
    onStart: () => { if (details) details.open = false; },
    onDone: async (res) => {
      out.replaceChildren(h('div', { class: 'sheet' }, h('div', { class: 'muted' }, '기록을 남기는 중…')));
      try { const s = await saveSpeech({ kind: 'summary', docId: doc.id, title: doc.title, level: speakLevel() }, res, fbAi()); showSummary(s, out, ex.items); }
      catch (e) { out.replaceChildren(h('div', { class: 'sheet empty' }, e.message)); }
    } });
  page.append(h('div', { class: 'sheet sp-sum-go' }, h('div', { class: 'row' }, h('b', {}, '요약 길이'), lenSeg, h('b', { class: 'nw' }, '피드백'), fbSeg, h('span', { class: 'spacer' }), h('span', { class: 'muted small' }, '도입(주제) → 핵심 2~3개 → 한 줄 정리')), mic.el), out);
  main.replaceChildren(page);
};
function summaryList(items) {
  return h('div', { class: 'sp-log' }, items.map((s) => h('a', { class: 'sp-logrow', href: `#/speaklog/${s.id}`, tip: '이 요약 기록 · 피드백 보기' },
    h('span', { class: 'when' }, whenText(s.at)), h('span', { class: 'grow', lang: 'fr' }, s.title || s.text),
    s.fb ? h('span', { class: 'chip acc', tip: 'AI가 본 수준' }, s.fb.cefr) : null, h('span', { class: 'muted small' }, fmtSec(s.metrics.sec)))));
}
const CRIT_KO = { content: '핵심 내용', structure: '구성 · 연결', lexique: '어휘', grammaire: '문법' };
function step3(score) { return score >= 3 ? ['ok', '충족'] : score === 2 ? ['near', '거의'] : ['low', '모자람']; }
async function showSummary(s, out, exItems) {
  const head = h('div', { class: 'sheet sp-sum-res' },
    h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, '내 요약'), h('span', { class: 'spacer' }), audioBtn(s)),
    speakTiles(s.metrics),
    s.metrics.expr?.length ? h('div', { class: 'sp-try' }, h('span', { class: 'muted small' }, '말에서 찾은 표현'), exprChips(s.metrics.expr, exItems)) : null,
    transcriptBox(s, (n) => { s = n; }));
  const fbBox = h('div', {});
  out.replaceChildren(head, fbBox,
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn', tip: '같은 글로 다시 요약', onclick: () => PAGES.summary(s.docId) }, ic('refresh'), '다시 하기'), h('a', { class: 'btn ghost', href: '#/summary', tip: '다른 글 고르기' }, '다른 글'), h('a', { class: 'btn ghost', href: '#/speaklog', tip: '말한 시간 · 숫자 흐름 · 녹음' }, '말하기 기록')));
  const paint = (x) => {
    const job = x.job || {};
    if (x.fb) { fbBox.replaceChildren(feedbackView(x.fb)); return true; }
    if (job.state === 'error') { fbBox.replaceChildren(h('div', { class: 'sheet' }, h('div', { class: 'muted' }, 'AI 피드백을 받지 못했습니다: ', job.error), h('div', { style: { marginTop: '8px' } }, aiPair('', 'AI 피드백을 다시 받습니다', '피드백 다시 받기', async (ai) => { await api.post(`/api/speak/${x.id}/feedback`, {}, ai); poll(); }, '다시 받기')))); return true; }
    if (job.state === 'running') { fbBox.replaceChildren(h('div', { class: 'sheet sp-wait' }, h('span', { class: 'spin' }), (ASK.mode() === 'mine' && localStorage.getItem('hm.sum.ai') !== 'free' ? 'AI가 요약을 보고 있습니다…' : 'AI의 답을 붙여 넣으면 여기에 나옵니다.'))); return false; }
    fbBox.replaceChildren(h('div', { class: 'sheet' }, aiPair('primary', 'AI가 빠진 핵심 · 구성 · 고칠 문장을 봅니다(15~40초)', '빠진 핵심 · 구성 · 고칠 문장', async (ai) => { await api.post(`/api/speak/${x.id}/feedback`, {}, ai); poll(); }, 'AI 피드백 받기'))); return true;
  };
  const poll = async () => { for (let n = 0; n < 3600; n++) { let x; try { x = await api.get('/api/speak/' + s.id); } catch { return; } if (paint(x)) return; await sleep(2000); if (!document.body.contains(fbBox)) return; } };
  if (!paint(s)) poll();
}
// 알아들은 글 · 음성 인식이 틀린 곳 고치기(고쳤다고 표시)
function transcriptBox(s, onSaved) {
  const box = h('div', { class: 'sp-trans' });
  const paint = () => box.replaceChildren(h('div', { class: 'row' }, h('span', { class: 'muted small' }, s.typed ? '적어서 낸 글' : '음성 인식이 알아들은 글', s.edited ? ' · 고침' : ''), h('span', { class: 'spacer' }),
    s.typed ? null : h('button', { class: 'btn sm ghost', tip: '음성 인식이 잘못 알아들은 낱말만 고칩니다(내가 말한 틀린 문장은 그대로 두세요). 고친 글은 「고침」으로 표시됩니다', onclick: edit }, ic('pen'), '인식 틀린 곳 고치기')),
  h('div', { class: 'sp-tr', lang: 'fr' }, s.transcript || h('span', { class: 'muted' }, '(없음)')));
  const edit = () => {
    const ta = h('textarea', { class: 'in', tip: '음성 인식이 잘못 알아들은 낱말만 고칩니다', rows: 4, lang: 'fr' }, s.transcript || '');
    box.replaceChildren(ta, h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn primary sm', tip: '고친 글을 저장하고 숫자를 다시 셉니다', onclick: async () => { try { s = await api.post(`/api/speak/${s.id}/transcript`, { transcript: ta.value }); onSaved && onSaved(s); paint(); toast('고쳤습니다. 숫자도 다시 셌습니다.'); } catch (e) { toast(e.message, 'err'); } } }, '저장'), h('button', { class: 'btn sm ghost', tip: '고치지 않고 닫기', onclick: paint }, '그만')));
  };
  paint();
  return box;
}
function feedbackView(fb) {
  const box = h('div', { class: 'sheet sp-fb' });
  box.append(h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, 'AI 피드백'), fb.cefr ? h('span', { class: 'chip acc', tip: 'AI가 이 요약에서 본 수준(연습 기록이며 공식 평가가 아닙니다)' }, `보인 수준 ${levelName(fb.cefr)}`) : null, fb.by ? h('span', { class: 'chip', tip: '무료 AI 가 보았습니다' }, `${fb.by}의 피드백`) : null),
    fb.overall ? h('p', { class: 'sp-overall' }, fb.overall) : null);
  if (fb.points?.length) box.append(h('h3', {}, '글의 핵심 — 내 요약에 들어간 것'), h('div', { class: 'sp-points' }, fb.points.map((p) => h('div', { class: 'sp-pt' + (p.said ? ' ok' : ''), tip: p.said ? '요약에 들어감' : '빠짐' }, h('span', { class: 'sp-ptk' }, p.said ? ic('check') : ic('minus')), h('span', { lang: 'fr' }, p.fr), h('small', {}, p.ko)))));
  if (fb.criteria?.length) box.append(h('h3', {}, '항목별'), h('div', { class: 'sp-crit' }, fb.criteria.map((c) => { const [cls, t] = step3(c.score); return h('div', { class: 'sp-cr ' + cls }, h('b', {}, CRIT_KO[c.key] || c.key), h('span', { class: 'st', tip: `0~4 가운데 ${c.score} — 연습 수준 기준` }, t), h('span', { class: 'cm' }, c.comment)); })));
  if (fb.errors?.length) box.append(h('h3', {}, `고칠 문장 ${fb.errors.length}`), errorList(fb.errors), h('div', { class: 'muted small' }, '고칠 문장은 ', h('a', { href: '#/mistakes', tip: '실수 노트로' }, '실수 노트'), '에 저절로 들어갔습니다.'));
  if (fb.better) box.append(h('h3', {}, '다듬은 요약'), h('div', { class: 'sp-better', lang: 'fr' }, fb.better, ' ', h('button', { class: 'btn sm ghost', tip: '다듬은 요약 듣기', onclick: () => TTS.speak(fb.better) }, ic('volume'))));
  if (fb.good?.length) box.append(h('div', { class: 'sp-goodlist' }, ic('sparkle'), ' 잘한 점: ', fb.good.join(' · ')));
  return box;
}
function errorList(errors) {
  return h('div', { class: 'mx-errs' }, errors.map((e) => h('div', { class: 'mx-err' },
    h('div', { class: 'mx-said', lang: 'fr' }, e.said || '—'), h('div', { class: 'mx-fix', lang: 'fr' }, e.fix, ' ', h('button', { class: 'btn sm ghost', tip: '고친 문장 듣기', onclick: () => TTS.speak(e.fix) }, ic('volume'))),
    h('div', { class: 'mx-why' }, e.topic ? h('span', { class: 'chip' }, e.topic) : null, ' ', e.why))));
}

// ---------- 표현 은행 ----------
PAGES.expr = async () => {
  const main = $('#main');
  let data;
  try { data = await exprData(true); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const page = h('div', { class: 'page sp-page' });
  const pref = JSON.parse(localStorage.getItem('hm.expr') || '{}');
  const st = { fn: pref.fn || '', lv: pref.lv || '', pin: !!pref.pin, q: '' };
  const used = data.items.filter((e) => e.used).length;
  page.append(h('h1', { class: 'pt' }, '표현 은행'),
    h('p', { class: 'lead' }, `독백 · 토론에서 쓰는 연결어 · 표현 ${data.items.length}개. 말하기에서 쓰면 저절로 「말로 씀」이 셉니다(지금 ${used}개). 별표를 누르면 「써 볼 표현」이 되어 1분 요약 · 말하기 시험 준비 칸에 나옵니다.`));
  const save = () => localStorage.setItem('hm.expr', JSON.stringify({ fn: st.fn, lv: st.lv, pin: st.pin }));
  const fnRow = h('div', { class: 'sp-fns' });
  const lvSeg = h('div', { class: 'seg' });
  const search = h('input', { class: 'in', tip: '프랑스어 · 한국어 · 예문에서 찾기', placeholder: '찾기(프랑스어 · 한국어)', style: { width: '200px' }, oninput: (e) => { st.q = e.target.value.trim().toLowerCase(); paint(); } });
  const pinSw = h('label', { class: 'switch', tip: '별표 친 「써 볼 표현」만 보기' }, h('input', { type: 'checkbox', checked: st.pin, onchange: (e) => { st.pin = e.target.checked; save(); paint(); } }), h('i'), '써 볼 표현만');
  const list = h('div', { class: 'sp-exlist' });
  page.append(h('div', { class: 'row sp-bar' }, lvSeg, pinSw, h('span', { class: 'spacer' }), search), fnRow, list);
  const paint = () => {
    fnRow.replaceChildren(h('button', { class: 'chip' + (!st.fn ? ' acc' : ''), tip: '모든 묶음 보기', onclick: () => { st.fn = ''; save(); paint(); } }, '모두'),
      ...data.groups.map((g) => h('button', { class: 'chip' + (st.fn === g.fn ? ' acc' : ''), tip: g.use, onclick: () => { st.fn = g.fn; save(); paint(); } }, g.ko)));
    lvSeg.replaceChildren(...[['', '모든 수준'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2']].map(([v, t]) => h('button', { class: st.lv === v ? 'on' : '', tip: v ? `${v} 수준 표현만` : '모든 수준', onclick: () => { st.lv = v; save(); paint(); } }, t)));
    const rows = data.items.filter((e) => (!st.fn || e.fn === st.fn) && (!st.lv || e.lv === st.lv) && (!st.pin || e.pin)
      && (!st.q || (e.fr + ' ' + e.ko + ' ' + e.ex + ' ' + e.exKo).toLowerCase().includes(st.q)));
    list.replaceChildren();
    for (const g of data.groups) {
      const gr = rows.filter((e) => e.fn === g.fn); if (!gr.length) continue;
      list.append(h('div', { class: 'sp-exgrp' }, h('h2', {}, g.ko), h('span', { class: 'muted small' }, g.use)));
      for (const e of gr) list.append(exprCard(e));
    }
    if (!rows.length) list.append(h('div', { class: 'sheet empty' }, '고른 조건에 맞는 표현이 없습니다.'));
  };
  paint();
  main.replaceChildren(page);
};
function exprCard(e) {
  const pin = h('button', { class: 'icon-btn sp-pin' + (e.pin ? ' on' : ''), tip: e.pin ? '「써 볼 표현」에서 빼기' : '「써 볼 표현」으로 — 1분 요약 · 말하기 시험 준비 칸에 나옵니다', onclick: async () => { try { await api.post(`/api/expr/${e.id}/pin`, { pin: !e.pin }); e.pin = !e.pin; pin.classList.toggle('on', e.pin); pin.replaceChildren(ic(e.pin ? 'starFill' : 'star')); EXPR_CACHE = null; } catch (er) { toast(er.message, 'err'); } } }, ic(e.pin ? 'starFill' : 'star'));
  return h('div', { class: 'sp-excard' },
    h('div', { class: 'row' }, h('b', { class: 'sp-exfr', lang: 'fr' }, e.fr), h('button', { class: 'btn sm ghost', tip: '듣기', onclick: () => TTS.speak(e.fr.replace(/\+.*$/, '').replace(/…/g, '')) }, ic('volume')),
      h('span', { class: 'chip lv' }, e.lv), e.used ? h('span', { class: 'chip ok', tip: `말하기에서 ${e.used}번 씀 · 마지막 ${whenText(e.usedAt)}` }, `말로 씀 ${e.used}`) : null, h('span', { class: 'spacer' }), pin),
    h('div', { class: 'sp-exko' }, e.ko, e.note ? h('span', { class: 'muted small' }, ' · ' + e.note) : null),
    h('div', { class: 'sp-exex' }, h('span', { lang: 'fr' }, e.ex), h('button', { class: 'btn sm ghost', tip: '예문 듣기', onclick: () => TTS.speak(e.ex) }, ic('volume')), h('small', {}, e.exKo)),
    markRow(e));
}

// ---------- 말하기 기록 ----------
PAGES.speaklog = async (openId) => {
  const main = $('#main');
  let r, ex;
  try { [r, ex] = await Promise.all([api.get('/api/speak'), exprData().catch(() => ({ items: [] }))]); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const st = r.stats; const page = h('div', { class: 'page sp-page' });
  const goal = S.delfGoal?.weekly?.speakMin;
  page.append(h('h1', { class: 'pt' }, '말하기 기록'),
    h('p', { class: 'lead' }, '말한 시간과 숫자가 날마다 어떻게 바뀌는지 봅니다. ', `녹음은 ${st.keepDays ? st.keepDays + '일 뒤 저절로 지우고' : '지우지 않고'} 글 · 숫자 · 피드백은 남깁니다(`, h('a', { href: '#/settings', tip: '설정 › 말하기' }, '설정'), ').'));
  const cmp = (a, b, unit, better = 'up') => (a === null || a === undefined ? '—' : b === null || b === undefined ? `${a}${unit}` : h('span', {}, `${a}${unit} `, h('small', { class: (better === 'up' ? a >= b : a <= b) ? 'up' : 'down', tip: '지난주와 견줌' }, `(지난주 ${b}${unit})`)));
  page.append(h('div', { class: 'tiles' },
    h('div', { class: 'tile', tip: '이번 주(월요일부터) 말한 시간 합' }, h('div', { class: 'v' }, st.week.min, h('small', { class: 'unit' }, goal ? ` / ${goal}분` : '분')), h('div', { class: 'k' }, '이번 주 말한 시간')),
    h('div', { class: 'tile', tip: '따라 말하기에서 원문 낱말 가운데 같게 들린 비율의 평균' }, h('div', { class: 'v' }, cmp(st.week.acc, st.lastWeek.acc, '%')), h('div', { class: 'k' }, '따라 말하기 맞게 들림')),
    h('div', { class: 'tile', tip: '1분 요약 · 말하기 시험(20초 넘게 말한 것)의 분당 낱말 평균' }, h('div', { class: 'v' }, cmp(st.week.wpm, st.lastWeek.wpm, '')), h('div', { class: 'k' }, '분당 낱말')),
    h('div', { class: 'tile', tip: '1분에 1.5초 넘게 쉰 곳의 평균(적을수록 매끄러움)' }, h('div', { class: 'v' }, cmp(st.week.ppm, st.lastWeek.ppm, '', 'down')), h('div', { class: 'k' }, '1분당 긴 멈춤')),
    h('div', { class: 'tile', tip: '1분 요약 · 말하기 시험 한 번에 쓴 연결어 · 표현 수 평균' }, h('div', { class: 'v' }, cmp(st.week.conn, st.lastWeek.conn, '')), h('div', { class: 'k' }, '한 번에 연결어'))));
  // 14일 말한 분
  const days = h('div', { class: 'sp-days' }); const today = new Date();
  const mx = Math.max(5, ...Object.values(st.days));
  for (let d = 13; d >= 0; d--) {
    const t = new Date(today); t.setDate(today.getDate() - d); const key = t.toLocaleDateString('sv-SE'); const v = st.days[key] || 0;
    days.append(h('div', { class: 'sp-day', tip: `${t.getMonth() + 1}월 ${t.getDate()}일 · ${v}분` }, h('i', { style: { height: (v ? Math.max(6, (v / mx) * 100) : 0) + '%' } }), h('span', {}, '일월화수목금토'[t.getDay()])));
  }
  page.append(h('div', { class: 'td-cols' }, h('div', { class: 'panel' }, h('h2', {}, '최근 14일 말한 분'), days),
    h('div', { class: 'panel' }, h('h2', {}, '흐름 (최근 40번)'), trendSvg(st.trend))));
  if (st.hard.length) page.append(h('div', { class: 'panel' }, h('h2', {}, '자주 다르게 들린 낱말'), h('div', { class: 'sp-chips' }, st.hard.map((w) => h('button', { class: 'chip sp-badw', lang: 'fr', onclick: () => TTS.speak(w.w, { rate: 0.7 }), tip: `${w.tries}번 가운데 ${w.miss}번 · 눌러서 듣기` }, w.w, h('small', {}, ` ${w.miss}/${w.tries}`))))));
  const kinds = h('div', { class: 'seg' }); const list = h('div', { class: 'sp-log' });
  let kind = '';
  const paint = () => {
    kinds.replaceChildren(...[['', '모두'], ['shadow', '따라 말하기'], ['summary', '1분 요약'], ['test', '말하기 시험']].map(([v, t]) => h('button', { class: kind === v ? 'on' : '', tip: v ? `${t} 기록만` : '모든 기록', onclick: () => { kind = v; paint(); } }, t)));
    const rows = r.items.filter((s) => !kind || s.kind === kind);
    list.replaceChildren(...(rows.length ? rows.slice(0, 120).map((s) => logRow(s, ex.items, s.id === openId)) : [h('div', { class: 'empty' }, '아직 기록이 없습니다. ', h('a', { href: '#/shadow', tip: '따라 말하기로' }, '따라 말하기'), '부터 해 보세요.')]));
  };
  page.append(h('div', { class: 'row', style: { marginTop: '22px' } }, h('h2', { style: { margin: 0 } }, '모든 기록'), h('span', { class: 'spacer' }), kinds), list);
  paint();
  main.replaceChildren(page);
  if (openId) setTimeout(() => $('.sp-logitem.open')?.scrollIntoView({ block: 'center' }), 80);
};
function trendSvg(trend) {
  const W = 360, H = 120; const pts = trend.filter((t) => !t.typed);
  if (pts.length < 2) return h('div', { class: 'muted small' }, '두 번 넘게 말하면 흐름이 그려집니다.');
  const line = (key, mxv, cls) => {
    const xs = pts.map((t, i) => [i * (W - 20) / (pts.length - 1) + 10, t[key]]).filter(([, v]) => v !== null && v !== undefined && v !== 0);
    if (xs.length < 2) return '';
    return `<polyline class="${cls}" fill="none" points="${xs.map(([x, v]) => `${x.toFixed(1)},${(H - 12 - (Math.min(v, mxv) / mxv) * (H - 24)).toFixed(1)}`).join(' ')}"/>`;
  };
  const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'sp-trend');
  s.innerHTML = `<line x1="10" x2="${W - 10}" y1="${H - 12}" y2="${H - 12}" class="ax"/>` + line('acc', 100, 'l-acc') + line('wpm', 180, 'l-wpm');
  return h('div', {}, s, h('div', { class: 'sp-legend' }, h('span', { class: 'k-acc' }, '맞게 들린 비율(따라 말하기, 0~100%)'), h('span', { class: 'k-wpm' }, '분당 낱말(요약 · 시험, 0~180)')));
}
function logRow(s, exItems, open) {
  const item = h('div', { class: 'sp-logitem' + (open ? ' open' : '') });
  const body = h('div', { class: 'sp-logbody' });
  const head = h('div', { class: 'sp-logrow', onclick: async () => {
    item.classList.toggle('open');
    if (item.classList.contains('open') && !body.childNodes.length) {
      try {
        const x = await api.get('/api/speak/' + s.id);
        body.append(x.ref && x.diff ? diffView(x.ref, x.diff) : null, x.ref ? null : transcriptBox(x), x.metrics.expr?.length ? exprChips(x.metrics.expr, exItems) : null,
          x.fb ? feedbackView(x.fb) : null,
          h('div', { class: 'row', style: { marginTop: '8px' } }, audioBtn(x), x.testId ? h('a', { class: 'btn sm ghost', href: '#/exam/' + x.testId, tip: '이 말이 들어간 시험의 채점 결과' }, '시험 결과') : null, x.docId && x.kind === 'summary' ? h('a', { class: 'btn sm ghost', href: '#/summary/' + x.docId, tip: '같은 글로 1분 요약 다시' }, '이 글로 다시 요약') : null,
            h('span', { class: 'spacer' }), h('button', { class: 'btn sm danger', tip: '이 기록과 녹음을 지웁니다', onclick: async () => { if (!confirm('이 말하기 기록을 지울까요? (녹음도 지워집니다)')) return; await api.del('/api/speak/' + x.id); item.remove(); } }, ic('trash'), '지우기')));
      } catch (e) { body.append(h('div', { class: 'muted' }, e.message)); }
    }
  } },
  h('span', { class: 'when' }, whenText(s.at)), h('span', { class: 'chip k-' + s.kind }, SPK_KIND[s.kind] || s.kind),
  h('span', { class: 'grow', lang: 'fr' }, s.text || s.title || ''),
  s.acc !== undefined ? h('span', { class: 'chip' + (s.acc >= 90 ? ' ok' : ''), tip: '맞게 들린 낱말 비율' }, s.acc + '%') : null,
  s.metrics.wpm && s.kind !== 'shadow' ? h('span', { class: 'muted small', tip: '분당 낱말' }, s.metrics.wpm + '/분') : null,
  s.fb ? h('span', { class: 'chip acc', tip: 'AI가 본 수준' }, s.fb.cefr) : s.job === 'running' ? h('span', { class: 'muted small' }, 'AI 보는 중') : null,
  h('span', { class: 'muted small' }, fmtSec(s.metrics.sec)), s.audio ? h('span', { class: 'sp-hasaudio', tip: '녹음 있음' }, ic('volume')) : null);
  item.append(head, body);
  if (open) setTimeout(() => head.click(), 0);
  return item;
}

// ---------- 설정 칸(설정 화면에서 부름) ----------
function speakSettings(redraw) {
  const sp = S.settings.speak || {};
  const keep = h('select', { class: 'in', tip: '이 날 수가 지난 녹음 파일을 지웁니다(글 · 숫자 · 피드백은 남음)', onchange: (e) => saveSettings({ speak: Object.assign({}, sp, { keepDays: +e.target.value }) }).then(redraw) },
    [[7, '7일'], [14, '14일'], [30, '30일(권장)'], [90, '90일'], [0, '지우지 않음']].map(([v, t]) => h('option', { value: v, selected: (sp.keepDays ?? 30) === v }, t)));
  const rate = h('input', { type: 'range', min: 0.6, max: 1.2, step: 0.05, value: sp.rate || 0.9, style: { width: '180px' }, tip: '따라 말하기에서 「듣기」 빠르기', oninput: (e) => { rv.textContent = (+e.target.value).toFixed(2) + '배'; }, onchange: (e) => { saveSettings({ speak: Object.assign({}, sp, { rate: +e.target.value }) }); TTS.speak(LP.say.rep, { rate: +e.target.value }); } });
  const rv = h('span', { class: 'muted small' }, (+(sp.rate || 0.9)).toFixed(2) + '배');
  return [h('h2', {}, '말하기'), h('div', { class: 'sheet' },
    h('div', { class: 'row' }, h('label', { class: 'switch', tip: '말할 때 내 목소리를 녹음해 두고 다시 들을 수 있게 합니다' }, h('input', { type: 'checkbox', checked: sp.record !== false, onchange: (e) => saveSettings({ speak: Object.assign({}, sp, { record: e.target.checked }) }).then(redraw) }), h('i'), '녹음 남기기'),
      h('span', { class: 'nw', style: { marginLeft: '18px' } }, '녹음 지우기'), keep),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'nw' }, '따라 말하기 듣기 빠르기'), rate, rv),
    h('div', { class: 'note' }, VOICE.can() ? '음성 인식: 이 브라우저의 음성 인식을 씁니다. Chrome 은 구글, Edge 는 마이크로소프트 서버로 소리를 보내 글로 바꿉니다(인터넷 필요). 녹음 파일은 이 PC 의 자료 폴더(speak\\audio)에만 둡니다.'
      : '이 브라우저는 음성 인식이 없습니다. 말하기는 Chrome 이나 Edge 로 열어 주세요.'))];
}
