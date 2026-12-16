/* 한 문장씩 — 공통 부품 · 글 읽기 화면 · 낱말 서랍 */
'use strict';

// ---------- 작은 도구 ----------
// 빈 칸(null·false)을 화면에 넣으면 'null' 글자가 찍히므로 걸러 낸다
for (const m of ['append', 'prepend', 'replaceChildren']) {
  const orig = Element.prototype[m];
  Element.prototype[m] = function (...a) { return orig.apply(this, a.filter((x) => x != null && x !== false)); };
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'tip') el.dataset.tip = LX(v);
    else if (k === 'placeholder') el.setAttribute(k, LX(v));
    else if (k === 'lang') el.setAttribute('lang', v === 'fr' ? LC : v);   // 'fr' = 배우는 언어(lang.js)
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, x); else el.style[p] = x; }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n + 1).padStart(2, '0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todayStr = () => new Date().toLocaleDateString('sv-SE');

// 선 아이콘(이모지 대신)
const ICONS = {
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v9a2 2 0 0 1-2 2"/><path d="M7.5 9h6M7.5 12.5h6M7.5 16h4"/>',
  import: '<path d="M12 3v11"/><path d="m7.5 9.5 4.5 4.5 4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  library: '<path d="M5 4h3v16H5zM10 4h3v16h-3z"/><path d="m15.5 4.8 2.8-.8 3.2 15.2-2.8.8z"/>',
  bookmark: '<path d="M7 4h10v16l-5-3.5L7 20z"/>',
  bookmarkFill: '<path d="M7 4h10v16l-5-3.5L7 20z" fill="currentColor"/>',
  review: '<rect x="4" y="6" width="13" height="14" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v11"/>',
  chart: '<path d="M5 20V10M11 20V4M17 20v-7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  translate: '<path d="M4 6h9M8.5 4v2M6 6c.6 3 2.4 5.3 5 6.5M11 6c-.8 3.6-3 6.3-6 7.5"/><path d="m13 20 3.5-8 3.5 8M14.2 17.5h4.6"/>',
  analyze: '<path d="M4 6h10M4 11h7M4 16h5"/><circle cx="16.5" cy="14.5" r="3.5"/><path d="m19 17 2.5 2.5"/>',
  ask: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z"/><path d="M10.2 9.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1"/><path d="M12 14.3h.01"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><path d="M12 17h.01"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M7 8v-.5M7 8h.5" /><path d="M17 12v.5M17 12h-.5"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.5M6.6 6.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/>',
  power: '<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',
  verb: '<path d="M4 7h16M4 12h10M4 17h6"/><path d="m16 14 2.5 5 2.5-5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  minus: '<path d="M6 12h12"/>',
  map: '<path d="M9 4 3.5 6.5V20L9 17.5l6 2.5 5.5-2.5V4L15 6.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  list: '<path d="M10.5 6h9.5M10.5 12h9.5M10.5 18h9.5"/><path d="m3.5 6 1.4 1.4L7.4 5M3.5 12l1.4 1.4L7.4 11M3.5 18l1.4 1.4L7.4 17"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="5" rx="1.2"/><path d="M5 9.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18V9.5"/><path d="M10 13.5h4"/>',
  grip: '<path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="2.4"/>',
  upload: '<path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M5 19h14"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  undo: '<path d="M8.5 6.5 4.5 10.5l4 4"/><path d="M4.5 10.5H14a5 5 0 0 1 0 10h-3"/>',
  up: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>',
  history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8"/><path d="M4.5 4.8v4h4"/><path d="M12 8v4.4l3 1.8"/>',
  table: '<rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M4 9.5h16M4 14.5h16M10 4.5v15"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14.5 4.5v15"/>',
  clip: '<path d="M9 4.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.5a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="3.5" rx="1.2"/><path d="M9 12h6M9 16h4"/>',
  chev: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  today: '<path d="M3.5 18.5h17"/><path d="M6.5 18.5a5.5 5.5 0 0 1 11 0"/><path d="M12 5.5v3M4.9 9.4l2.1 2.1M19.1 9.4 17 11.5"/>',
};
// 지난 때를 사람 말로: 방금 · 12분 전 · 오늘 14:20 · 어제 · 3일 전 · 11월 2일
function whenText(iso) {
  if (!iso) return '';
  const t = new Date(iso.replace(' ', 'T')); if (isNaN(t)) return '';
  const now = new Date(); const min = (now - t) / 60000;
  if (min < 2) return '방금';
  if (min < 60) return `${Math.round(min)}분 전`;
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dd = Math.round((day(now) - day(t)) / 86400000);
  if (dd === 0) return '오늘 ' + t.toTimeString().slice(0, 5);
  if (dd === 1) return '어제';
  if (dd < 7) return `${dd}일 전`;
  return `${t.getMonth() + 1}월 ${t.getDate()}일`;
}
const ic = (n, cls = 'i') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls); s.innerHTML = ICONS[n] || ''; return s; };

// ---------- 서버 ----------
const api = {
  async req(method, path, body, ai) {
    const opt = { method, headers: { 'X-Req': '1' } };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    let r;
    opt.headers['X-Lang'] = LC;   // 이 요청이 어느 언어 자료의 것인지(v0.7)
    if (ai) opt.headers['X-Ai'] = ai;   // 「무료 AI 질문」으로 누른 일(v0.9)
    try { r = await fetch(path, method === 'GET' ? { headers: { 'X-Lang': LC } } : opt); }
    catch { throw new Error('프로그램 서버에 연결하지 못했습니다. 실행.bat 으로 다시 켜 주세요.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || ('오류 ' + r.status)); e.status = r.status; e.blocked = j.blocked; throw e; }
    return j;
  },
  get: (p) => api.req('GET', p),
  post: (p, b = {}, ai = '') => api.req('POST', p, b, ai),
  del: (p) => api.req('DELETE', p),
};

// ---------- 상태 ----------
const S = {
  settings: { level: null, showEn: false, hideTrans: false, genderColors: true, rate: 0.9, voice: '', rfi: {} },
  catalog: [], version: '', ai: true, dataDir: '', streak: 0,
  doc: null, focus: -1, stats: null, notebookFr: new Set(), savedW: new Map(), savedG: new Map(), due: 0, today: null,
};
const LEVELS = {
  A1: { name: '입문', fr: LP.levels.A1, desc: '자기소개, 아주 쉬운 일상 표현. 짧은 안내문·메시지를 읽습니다.' },
  A2: { name: '초급', fr: LP.levels.A2, desc: '익숙한 일상 주제. 간단한 과거·미래를 말하고 짧은 글을 이해합니다.' },
  B1: { name: '중급', fr: LP.levels.B1, desc: '일·학교·여가 글의 요점을 이해하고 의견을 간단히 밝힙니다.' },
  B2: { name: '중상급', fr: LP.levels.B2, desc: '시사 기사·논설의 요지와 논리를 파악하고 근거를 들어 주장합니다.' },
  C1: { name: '고급 (C1·C2)', fr: LP.levels.C1, desc: '길고 복잡한 글의 함축·문체 차이까지 읽고 정확하게 씁니다.' },
};
const POS_KO = { nom: '명사', verbe: '동사', adjectif: '형용사', adverbe: '부사', expression: '표현', 'préposition': '전치사', conjonction: '접속사', pronom: '대명사', autre: '기타' };

async function saveSettings(patch) {
  if (patch.look) patch = Object.assign({}, patch, { look: Object.assign({}, S.settings.look, patch.look) });   // 분위기는 고친 칸만 바꾼다
  if (patch.rail) {
    const cur = S.settings.rail || {};
    patch = Object.assign({}, patch, { rail: Object.assign({}, cur, patch.rail, { h: Object.assign({}, cur.h, patch.rail.h) }) });
  }
  Object.assign(S.settings, patch);
  try { S.settings = await api.post('/api/settings', patch); } catch (e) { toast(e.message, 'err'); }
  applySettings();
}
function applySettings() {
  $('#levelChip').textContent = S.settings.level === 'C1' ? 'C1·C2' : (S.settings.level || '수준');
  applyLook(S.settings.look);
  try { localStorage.setItem('hm.look', JSON.stringify(S.settings.look || {})); } catch { /* 저장 못 해도 화면은 그대로 */ }
}

// ---------- 커서 위 설명 ----------
(function tipInit() {
  const tip = $('#tip'); let cur = null, pend = false, lx = -1, ly = -1;
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t === cur) return;
    cur = t;
    if (!t) { tip.classList.remove('on'); return; }
    // 마우스는 그대로인데 화면이 바뀌어 다른 것이 밑에 온 경우: 움직일 때까지 기다린다(방금 펼친 것을 가리지 않게)
    pend = lx < 0 || e.clientX === lx && e.clientY === ly;       // 새로 연 화면에서 마우스를 아직 안 움직였을 때도(자리를 몰라 구석에 뜨던 것)
    tip.textContent = t.dataset.tip; tip.classList.toggle('on', !pend);
  });
  document.addEventListener('mousemove', (e) => {
    const moved = e.clientX !== lx || e.clientY !== ly; lx = e.clientX; ly = e.clientY;
    if (!cur) return;
    if (pend && moved) { pend = false; tip.classList.add('on'); }
    const w = tip.offsetWidth / 2;
    const x = Math.min(window.innerWidth - w - 6, Math.max(w + 6, e.clientX));
    tip.style.left = x + 'px'; tip.style.top = (e.clientY - 14) + 'px';
  });
  document.addEventListener('mousedown', () => tip.classList.remove('on'));
})();

function toast(msg, kind = '', ms = 3200) {
  const d = h('div', { class: kind }, msg);
  $('#toast').append(d);
  setTimeout(() => d.remove(), ms);
}
function modal(content, { onClose } = {}) {
  const m = $('#modal'), c = $('#modalCard');
  c.replaceChildren(content); m.hidden = false;
  const close = () => { m.hidden = true; c.replaceChildren(); onClose && onClose(); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  m.onclick = (e) => { if (e.target === m) close(); };
  return close;
}
function busy(btn, on) { if (btn) { btn.classList.toggle('busy', on); btn.disabled = on; } }

// 「무료 AI 질문」(v0.9): AI 를 부르는 단추마다 왼쪽에 붙는 짝. 어느 쪽을 눌러도 run(ai, 단추) 가 같은 일을 하고, ai 가 'free' 면 서버가 그 일을 무료 AI 에게 맡긴다(X-Ai).
const FREE = '무료 AI 질문';
const FREE_HOW = '질문을 만들어 드리면 무료 AI에 묻고, 받은 답을 붙여 넣습니다. 가입도 키도 필요 없습니다';
function freeBtn(size, what, onclick) {
  return h('button', { class: 'btn free ' + size, 'aria-label': FREE + (what ? ' — ' + what : ''), tip: `${FREE}${what ? ' — ' + what : ''}. ${FREE_HOW}`, onclick }, ic('ask'), h('span', {}, FREE));
}
function aiPair(cls, tip, what, run, kids) {
  const wrap = h('span', { class: 'ai-pair' });
  const go = (ai) => async (e) => {
    const b = e.currentTarget; if (wrap.dataset.on) return;
    wrap.dataset.on = '1'; busy(b, true);
    try { await run(ai, b); } catch (er) { toast(er.message, 'err', 5000); }
    delete wrap.dataset.on; busy(b, false);
  };
  wrap.append(freeBtn((cls.match(/\b(?:sm|xl)\b/) || [''])[0], what, go('free')), h('button', { class: 'btn ' + cls, tip, onclick: go('') }, kids));
  return wrap;
}

// ---------- 소리(기계 음성) ----------
const TTS = {
  voices: [],
  load() {
    if (!('speechSynthesis' in window)) return;
    const pick = () => { TTS.voices = speechSynthesis.getVoices().filter((v) => LP.voice.test(v.lang)); };
    pick(); speechSynthesis.onvoiceschanged = pick;
  },
  voice() {
    const vs = TTS.voices; if (!vs.length) return null;
    return vs.find((v) => v.name === S.settings.voice)
      || vs.find((v) => /natural|online/i.test(v.name) && v.lang.replace('_', '-') === LP.tts)
      || vs.find((v) => /google/i.test(v.name) && v.lang.replace('_', '-') === LP.tts)
      || vs.find((v) => v.lang.replace('_', '-') === LP.tts) || vs[0];
  },
  speak(text, { rate, onend } = {}) {
    if (!('speechSynthesis' in window)) { toast('이 브라우저는 음성 읽기를 지원하지 않습니다.', 'err'); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LP.tts; const v = TTS.voice(); if (v) u.voice = v;
    u.rate = rate || S.settings.rate || 0.9;
    u.onend = () => onend && onend(true); u.onerror = () => onend && onend(false);
    speechSynthesis.speak(u);
  },
  stop() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },
};
let AUDIO = null;
async function playUrl(url) { if (AUDIO) AUDIO.pause(); AUDIO = new Audio(await DEMO.url(url)); AUDIO.play().catch(() => toast('녹음을 재생하지 못했습니다.', 'err')); }

// ---------- 낱말 쪼개기(프랑스어 · 스페인어) ----------
const LET = "A-Za-zÀ-ÖØ-öø-ÿŒœÆæ";
const TOK = new RegExp(`[${LET}]+(?:-[${LET}]+)*['’]?|[0-9]+(?:[.,][0-9]+)*`, 'g');
function tokens(s) {
  const out = []; let m; TOK.lastIndex = 0;
  while ((m = TOK.exec(s))) out.push({ t: m[0], a: m.index, b: m.index + m[0].length });
  return out;
}
const fold = (s) => String(s || '').toLowerCase().replace(/[’]/g, "'");

// 분석된 낱말이 문장의 어디에 있는지
function wordRanges(fr, words) {
  const low = fold(fr); const used = []; const res = [];
  (words || []).forEach((w, k) => {
    const sf = fold(w.surface).trim(); if (!sf) return;
    let from = 0, at = -1;
    while ((at = low.indexOf(sf, from)) >= 0) {
      const before = low[at - 1], after = low[at + sf.length];
      const okB = at === 0 || !/[a-zà-ÿœæ]/.test(before || '') || before === "'";
      const okA = !/[a-zà-ÿœæ]/.test(after || '');
      if (okB && okA && !used.some(([x, y]) => at < y && at + sf.length > x)) break;
      from = at + 1;
    }
    if (at >= 0) { used.push([at, at + sf.length]); res.push({ a: at, b: at + sf.length, k }); }
  });
  return res;
}
function wordClass(w) {
  if (!w) return '';
  if (w.pos === 'verbe') return 'av';
  if (w.gender === 'f') return 'af';
  if (w.gender === 'm') return 'am';
  return 'ao';
}
function renderFr(fr, an, onWord) {
  const box = h('div', { class: 'fr', lang: 'fr' });
  const ranges = an ? wordRanges(fr, an.words) : [];
  let pos = 0;
  for (const tk of tokens(fr)) {
    if (tk.a > pos) box.append(fr.slice(pos, tk.a));
    const r = ranges.find((x) => tk.a >= x.a && tk.b <= x.b);
    const w = r ? an.words[r.k] : null;
    const span = h('span', { class: 'w ' + wordClass(w) }, tk.t);
    span.addEventListener('click', (e) => { e.stopPropagation(); onWord(tk.t, w, span); });
    box.append(span); pos = tk.b;
  }
  if (pos < fr.length) box.append(fr.slice(pos));
  return box;
}

// ---------- 낱말 서랍(뜻 · 발음 · 동사 활용) ----------
const CJ = LP.conj.eng === 'ConjES' ? ConjES : Conj;   // 활용 엔진: 프랑스어 conj.js · 스페인어 conj-es.js
let conjReady = null;
function loadConj() {
  if (!conjReady) conjReady = fetch(LP.conj.data).then((r) => r.json()).then((d) => { CJ.load(d); return true; });
  return conjReady;
}
function openDrawer(title, body) {
  $('#drawerTitle').textContent = title; $('#drawerBody').replaceChildren(body);
  $('#app').classList.add('drawer-open'); $('#drawer').scrollTop = 0; $('#drawer').setAttribute('aria-hidden', 'false');
}
function closeDrawer() { $('#app').classList.remove('drawer-open'); $('#drawer').setAttribute('aria-hidden', 'true'); $$('.w.hit').forEach((x) => x.classList.remove('hit')); }

function genderChips(w) {
  const out = [];
  if (w.pos) out.push(h('span', { class: 'chip' + (w.pos === 'verbe' ? ' v' : ''), tip: '품사' }, POS_KO[w.pos] || w.pos));
  if (w.gender === 'm') out.push(h('span', { class: 'chip m', tip: LX('남성(masculin)') }, '남성 m.'));
  if (w.gender === 'f') out.push(h('span', { class: 'chip f', tip: LX('여성(féminin)') }, '여성 f.'));
  if (w.gender === 'm/f') out.push(h('span', { class: 'chip', tip: '남성·여성 모두 쓰임' }, '남·여'));
  if (w.number === 'sg') out.push(h('span', { class: 'chip', tip: '단수(singulier)' }, '단수 sg.'));
  if (w.number === 'pl') out.push(h('span', { class: 'chip', tip: '복수(pluriel)' }, '복수 pl.'));
  if (w.number === 'inv') out.push(h('span', { class: 'chip', tip: '단수·복수 꼴이 같음(invariable)' }, '불변'));
  if (w.level) out.push(h('span', { class: 'chip lv', tip: '이 낱말의 대략적인 DELF 수준' }, w.level));
  return out;
}

function dictLinks(w) {
  return LP.dicts(w, encodeURIComponent).map(([href, name, tip]) => h('a', { href, target: '_blank', rel: 'noopener', tip }, name, ic('external')));
}
async function openWord(token, aw, ctx = {}) {
  const word = token.replace(/['’]$/, '');
  const body = h('div');
  const lemma = aw?.lemma || word;
  const multi = !!(aw?.surface && /\s/.test(aw.surface.trim()));        // se soit, bien que 처럼 두 낱말 이상
  const shown = multi ? aw.surface.trim() : word;
  const bare = LP.bare(lemma);                       // 대명동사의 se 뗀 꼴
  const hlTargets = multi ? [aw.surface.trim()] : [word];
  body.append(h('div', { class: 'wd-word', lang: 'fr' }, shown));
  const top = h('div', { class: 'row' },
    h('button', { class: 'btn sm soft', tip: '기계 음성으로 듣기(설정에서 목소리·빠르기 바꿈)', onclick: () => TTS.speak(shown) }, ic('volume'), '듣기'),
    h('button', { class: 'btn sm', tip: '천천히 듣기(0.6배)', onclick: () => TTS.speak(shown, { rate: 0.6 }) }, '천천히'),
    lemma.toLowerCase() !== shown.toLowerCase() ? h('button', { class: 'btn sm', tip: '기본형 듣기: ' + lemma, onclick: () => TTS.speak(lemma) }, '기본형 ', h('span', { lang: 'fr' }, lemma)) : null);
  body.append(top);

  // 분석 결과
  const info = h('div', { class: 'wd-sec' });
  body.append(info);
  const showInfo = (w, fromAi) => {
    info.replaceChildren(
      h('div', { class: 'hd' }, fromAi ? 'AI 풀이' : '이 글에서의 뜻'),
      h('div', { class: 'wtop' }, h('span', { class: 'lem', lang: 'fr' }, w.lemma ? '기본형 ' + w.lemma : ''), ...genderChips(w)),
      h('div', { class: 'wmean', style: { fontSize: '16px', marginTop: '6px' } }, w.ko || '', w.en ? h('div', { class: 'en' }, w.en) : null),
      w.verb_form ? h('div', { class: 'wnote' }, '활용: ', h('span', { lang: 'fr' }, w.verb_form)) : null,
      w.note ? h('div', { class: 'wnote' }, w.note) : null,
      ...(w.examples || []).map((x) => h('div', { class: 'wnote', style: { marginTop: '8px' } }, h('div', { lang: 'fr', style: { color: 'var(--ink)', fontFamily: 'var(--fr)' } }, x.fr), x.ko)),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn sm', tip: '기억 노트의 「단어」에 모아 복습 10칸으로 외웁니다', onclick: async (e) => {
          const b = e.currentTarget; busy(b, true);
          try {
            const r = await api.post('/api/words', { lemma: w.lemma || word, surface: w.surface, pos: w.pos, gender: w.gender, number: w.number, ko: w.ko, en: w.en, level: w.level, verb_form: w.verb_form, hint: w.note, example: ctx.sentence || '', exampleKo: ctx.sentenceKo || '', docId: ctx.docId, i: ctx.i, title: S.doc?.title });
            const key = memoKey('word', r.item); S.savedW.set(key, r.item);
            $$(`.nbm[data-mk="${CSS.escape('word:' + key)}"]`).forEach((x) => paintMemo(x, 'word', r.item));
            toast(r.new ? '기억 노트 「단어」에 담았습니다.' : '이미 기억 노트에 있습니다.');
          } catch (er) { toast(er.message, 'err'); } finally { busy(b, false); }
        } }, ic('bookmark'), '기억 노트에 담기')));
  };
  if (aw) showInfo(aw, false);
  else if (ctx.sentence) {
    info.append(h('div', { class: 'hd' }, '뜻'), aiPair('sm soft', '이 문장 속에서의 뜻·성·수·예문을 AI가 알려 줍니다(몇 초)', '이 문장 속에서의 뜻과 예문',
      async (ai) => { const r = await api.post('/api/word', { word, sentence: ctx.sentence, level: S.doc?.level }, ai); info.replaceChildren(); showInfo(r, true); }, [ic('sparkle'), 'AI 풀이 보기']));
  }

  // 원어민 발음
  const aud = h('div', { class: 'wd-sec' }, h('div', { class: 'hd' }, '원어민 발음'), h('div', { class: 'muted small' }, '찾는 중…'));
  body.append(aud);
  const enc = encodeURIComponent;
  body.append(h('div', { class: 'wd-sec' }, h('div', { class: 'hd' }, '사전에서 더 보기'), h('div', { class: 'links' },
    ...dictLinks(lemma))));
  (async () => {
    let list = [];
    const first = multi ? bare : word;   // 두 낱말 표현은 기본형(se 뗀 꼴)으로 찾기
    try { list = await api.get('/api/audio?w=' + enc(first)); if (!list.length && bare !== first) list = await api.get('/api/audio?w=' + enc(bare)); } catch { /* 없음 */ }
    const box = h('div', { class: 'aud' });
    if (!list.length) box.append(h('div', { class: 'muted small' }, '자유 이용 녹음이 없습니다. 위 [듣기](기계 음성)나 Forvo 를 쓰세요.'));
    for (const a of list) box.append(h('button', { tip: '원어민 녹음 재생 · ' + a.file, onclick: () => playUrl(a.url) }, ic('play'), a.label));
    aud.replaceChildren(h('div', { class: 'hd' }, '원어민 발음 · 위키낱말사전'), box);
  })();

  // 동사 활용
  const conjBox = h('div', { class: 'wd-sec' });
  body.append(conjBox);
  openDrawer(aw ? (POS_KO[aw.pos] || '낱말') : '낱말', body);
  await loadConj();
  let cands = multi ? [] : CJ.lemmatize(word);
  if (aw?.pos === 'verbe' && aw.lemma) {
    const inf = LP.bare(aw.lemma);
    if (CJ.has(inf)) cands = [{ inf: aw.lemma, tenseKo: aw.verb_form || '', personLabel: '' }, ...cands.filter((c) => c.inf !== inf)];
  }
  const isVerbish = aw ? (aw.pos === 'verbe') : cands.length > 0;
  if (cands.length && (isVerbish || !aw)) {
    conjBox.append(h('div', { class: 'hd' }, aw?.pos === 'verbe' ? '동사 활용' : '동사일 수도 있어요 — 활용 보기'));
    conjBox.append(conjPanel(cands, hlTargets));
  }
}

function conjPanel(cands, form) {
  const wrap = h('div');
  const uniq = []; const seen = new Set();
  for (const c of cands) { const k = LP.bare(c.inf); if (!seen.has(k)) { seen.add(k); uniq.push(c); } }
  const candRow = h('div', { class: 'cand' });
  const tableBox = h('div');
  const show = (c, btn) => {
    $$('button', candRow).forEach((b) => b.classList.remove('on')); btn && btn.classList.add('on');
    tableBox.replaceChildren(conjTable(c.inf, form));
  };
  uniq.slice(0, 4).forEach((c, k) => {
    const same = cands.filter((x) => x.inf === c.inf && x.tenseKo);
    const how = same.slice(0, 3).map((x) => x.tenseKo + (x.personLabel ? ' · ' + x.personLabel : '')).join(', ');
    const b = h('button', { tip: '이 동사의 모든 활용 보기', onclick: () => show(c, b) }, h('b', { lang: 'fr' }, c.inf), how ? h('div', { class: 'muted', style: { fontSize: '12px' } }, how) : null);
    candRow.append(b);
    if (k === 0) setTimeout(() => show(c, b));
  });
  wrap.append(candRow, tableBox);
  return wrap;
}

function conjTable(inf, highlight) {
  const t = CJ.table(inf);
  if (!t) return h('div', { class: 'muted small' }, '활용표를 찾지 못했습니다: ' + inf);
  const targets = (Array.isArray(highlight) ? highlight : [highlight]).map(fold).filter(Boolean);
  const isHit = (r) => targets.some((x) => /\s/.test(x) ? (' ' + fold(r.text).replace(/[\/]/g, ' ') + ' ').includes(' ' + x + ' ') || fold(r.text).includes(x)
    : fold(r.form).split(/[\s/]+/).includes(x));
  const hl = targets.length > 0;
  const box = h('div');
  box.append(h('div', { class: 'row', style: { margin: '10px 0 4px' } },
    h('b', { lang: 'fr', style: { fontSize: '18px' } }, t.display),
    h('button', { class: 'icon-btn', tip: '원형 듣기', onclick: () => TTS.speak(t.display) }, ic('volume')),
    h('span', { class: 'chip v' }, t.group), h('span', { class: 'chip', tip: '복합 시제에 쓰는 조동사' }, '조동사 ' + t.aux), t.en ? h('span', { class: 'muted small' }, t.en) : null));
  if (t.auxNote) box.append(h('div', { class: 'wnote' }, t.auxNote));
  const tabs = h('div', { class: 'conj-tabs' });
  const pane = h('div');
  const tabDefs = [...t.moods.map((m) => [m.ko, m]), ['분사·부정법', null]];
  const showTab = (k) => {
    $$('button', tabs).forEach((b, j) => b.classList.toggle('on', j === k));
    const m = tabDefs[k][1];
    if (!m) {
      const pp = t.participle.past;
      pane.replaceChildren(h('dl', { class: 'part', style: { marginTop: '10px' } },
        h('dt', {}, LC === 'es' ? '현재분사(gerundio)' : '현재분사'), h('dd', { lang: 'fr' }, t.participle.present || '—'),
        h('dt', {}, '과거분사'), h('dd', { lang: 'fr' }, [pp.msg, pp.fsg, pp.mpl, pp.fpl].filter(Boolean).join(' · ') || '—'),
        LC === 'fr' ? [h('dt', {}, '제롱디프'), h('dd', { lang: 'fr' }, t.participle.gerondif || '—')] : null,
        h('dt', {}, '부정법 현재'), h('dd', { lang: 'fr' }, t.display),
        h('dt', {}, '부정법 과거'), h('dd', { lang: 'fr' }, t.infinitifPasse || '—')));
      return;
    }
    const grid = h('div', { class: 'conj-grid' });
    for (const tn of m.tenses) {
      if (!tn.rows.length) continue;
      grid.append(h('div', { class: 'tense' },
        h('div', { class: 'tn' + (tn.compound ? ' comp' : '') }, h('span', { lang: 'fr' }, tn.name), h('small', {}, tn.ko)),
        h('ul', {}, tn.rows.map((r) => {
          const hit = hl && isHit(r);
          return h('li', { lang: 'fr', class: hit ? 'hit' : '', tip: '눌러서 듣기', onclick: () => TTS.speak(r.text.replace(/\//g, ' ')) }, r.text);
        }))));
    }
    pane.replaceChildren(grid);
  };
  tabDefs.forEach(([name], k) => tabs.append(h('button', { onclick: () => showTab(k) }, name)));
  // 찾은 꼴이 있는 법을 먼저
  let first = 0;
  if (hl) t.moods.forEach((m, k) => { if (first === 0 && m.tenses.some((tn) => tn.rows.some(isHit))) first = k; });
  box.append(tabs, pane);
  showTab(first);
  return box;
}

// ---------- 글 읽기 ----------
let pollTimer = null;
const VIEW_KEY = 'hm.view';
function docView() { return localStorage.getItem(VIEW_KEY) || 'translate'; }

// 보기 방식(v0.5): 「문장만」이면 숨긴 줄(x)을 빼고 다듬은 글(fix)로 보여 준다. 문장 번호 i 는 그대로라 번역·분석·체크가 이어진다.
const X_KO = { empty: '글자 없음', num: '숫자·날짜뿐', url: '주소', menu: '메뉴·안내 글', credit: '사진·글쓴이 표시', short: '제목·짧은 줄', caps: '대문자 표제', nonfr: LX('프랑스어 아님'), dup: '되풀이된 줄', user: '내가 숨김' };
function shapeDoc(d) {
  d.all = d.sentences || [];
  const clean = d.view === 'clean';
  d.all.forEach((s) => { s.raw = s.fr; if (clean && s.fix) s.fr = s.fix; });
  d.sentences = clean ? d.all.filter((s) => !(s.x && !s.keep)) : d.all;
  return d;
}
async function setDocView(v) {
  const doc = S.doc; if (!doc || (doc.view || 'raw') === v) return;
  const at = S.focus >= 0 ? doc.sentences[S.focus]?.i : undefined;
  try { await api.post(`/api/docs/${doc.id}/view`, { view: v }); } catch (e) { toast(e.message, 'err'); return; }
  await pageDoc(doc.id, at);
  toast(v === 'clean' ? '문장만 봅니다. 가려낸 줄은 [숨긴 줄 보기]에 있습니다.' : '원문 그대로 봅니다.');
}
async function keepSent(s, keep) {
  const doc = S.doc; const top = window.scrollY;
  try { await api.post(`/api/docs/${doc.id}/keep`, { i: s.i, keep }); } catch (e) { toast(e.message, 'err'); return; }
  await pageDoc(doc.id);
  window.scrollTo(0, top);
  toast(keep ? '문장으로 되살렸습니다.' : '이 줄을 숨겼습니다. [숨긴 줄 보기]에서 되살릴 수 있습니다.');
}
function viewBar(doc) {
  const clean = doc.view === 'clean';
  const hid = (doc.all || []).filter((s) => s.x && !s.keep);
  const seg = h('div', { class: 'seg' },
    h('button', { class: clean ? 'on' : '', 'data-v': 'clean', tip: '메뉴·광고·사진 설명·날짜 같은 줄을 자동으로 가려내고, 글머리표·각주 표시를 다듬어 문장만 봅니다. 가려낸 줄은 지우지 않습니다', onclick: () => setDocView('clean') }, '문장만 보기'),
    h('button', { class: clean ? '' : 'on', 'data-v': 'raw', tip: '가져온 글을 손대지 않고 모든 줄을 그대로 봅니다', onclick: () => setDocView('raw') }, '원문 그대로'));
  const bar = h('div', { class: 'viewbar no-print' }, seg);
  const wrap = h('div', { class: 'viewwrap' }, bar);
  if (!clean) { bar.append(h('span', { class: 'vb-txt' }, '가져온 그대로 모든 줄을 보는 중입니다.')); return wrap; }
  bar.append(h('span', { class: 'vb-txt' }, hid.length ? `문장이 아닌 것으로 보이는 ${hid.length}줄을 숨겼습니다.` : '숨긴 줄이 없습니다. 문장이 아닌 줄은 오른쪽 눈 모양 단추로 숨길 수 있습니다.'));
  if (hid.length) {
    const list = h('div', { class: 'hid-list no-print', hidden: true },
      hid.map((s) => h('div', { class: 'hid-row' },
        h('span', { class: 'chip', tip: '숨긴 까닭' }, X_KO[s.x] || s.x),
        h('span', { class: 'hid-fr', lang: 'fr' }, s.raw),
        h('button', { class: 'btn sm', tip: '이 줄은 문장입니다 — 다시 보이게 합니다', onclick: () => keepSent(s, true) }, ic('undo'), '되살리기'))));
    bar.append(h('button', { class: 'btn sm ghost', id: 'hidToggle', tip: '숨긴 줄과 숨긴 까닭을 봅니다. 문장인데 숨겨졌으면 되살릴 수 있습니다', onclick: () => { list.hidden = !list.hidden; } }, ic('eye'), '숨긴 줄 보기'));
    wrap.append(list);
  }
  return wrap;
}

async function pageDoc(id, at) {
  clearTimeout(pollTimer);
  const main = $('#main');
  let doc;
  try { doc = shapeDoc(await api.get('/api/docs/' + id)); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  if (S.doc?.id !== doc.id) PEEK.reset();
  S.doc = doc; S.focus = -1;
  try { S.stats = await api.get('/api/stats'); } catch { S.stats = null; }
  try {
    const [nb, wb, gn] = await Promise.all([api.get('/api/notebook'), api.get('/api/words'), api.get('/api/grammar')]);
    S.notebookFr = new Set(nb.map((x) => x.fr));
    S.savedW = new Map(wb.map((x) => [memoKey('word', x), x])); S.savedG = new Map(gn.map((x) => [x.key, x]));
  } catch { /* 없음 */ }
  if (!location.hash.includes(id)) return;                       // 불러오는 동안 다른 화면으로 옮김
  api.post(`/api/docs/${id}/read`).catch(() => {});
  renderDoc();
  // 「이어서」: #/doc/<id>/<문장 번호> 로 오면 그 문장으로
  if (at !== undefined && at !== '' && !isNaN(+at)) setTimeout(() => jumpTo(+at), 60);
}
// 마지막으로 본 문장을 기억(이전 학습 자료의 「이어서」)
let posTimer = null;
function rememberPos(i) {
  const id = S.doc?.id; if (!id || i === undefined || i === null || isNaN(i)) return;
  clearTimeout(posTimer);
  posTimer = setTimeout(() => { if (S.doc?.id === id) api.post(`/api/docs/${id}/pos`, { i }).catch(() => {}); }, 1200);
}

function countsFor(kind, key) {
  if (!S.stats) return null;
  if (kind === 'word') { const e = S.stats.words.find((x) => (fold(x.lemma) + '|' + x.pos) === key); return e ? e : null; }
  return S.stats.grammar[key] || null;
}
function bumpLocal(kind, key, w, delta) {
  if (!S.stats) return;
  if (kind === 'word') {
    let e = S.stats.words.find((x) => (fold(x.lemma) + '|' + x.pos) === key);
    if (!e) { e = { lemma: w.lemma, pos: w.pos, seen: 1, checked: 0 }; S.stats.words.push(e); }
    e.checked = Math.max(0, (e.checked || 0) + delta);
  } else {
    const e = S.stats.grammar[key] || (S.stats.grammar[key] = { seen: 1, checked: 0 });
    e.checked = Math.max(0, (e.checked || 0) + delta);
  }
}

function renderDoc() {
  const doc = S.doc; const main = $('#main');
  const view = docView();
  const ss = doc.sentences;
  const done = ss.filter((s) => s.done).length;
  const page = h('div', { class: 'page' });
  const title = h('h1', { class: 'doc-title', contenteditable: 'true', spellcheck: 'false', tip: '눌러서 제목 고치기' }, doc.title);
  title.addEventListener('blur', () => { const t = title.textContent.trim(); if (t && t !== doc.title) { doc.title = t; api.post(`/api/docs/${doc.id}/meta`, { title: t }); } });
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); } });
  const lvSel = h('select', { class: 'in', style: { padding: '1px 6px', fontSize: '13px' }, tip: '이 글을 분석할 때 기준으로 삼는 수준', onchange: (e) => { doc.level = e.target.value; api.post(`/api/docs/${doc.id}/meta`, { level: doc.level }); toast('이 글의 분석 수준을 ' + doc.level + '(으)로 바꿨습니다. [다시 분석]을 누르면 새 수준으로 분석합니다.'); } },
    Object.keys(LEVELS).map((k) => h('option', { value: k, selected: k === doc.level }, k === 'C1' ? 'C1·C2' : k)));
  const src = doc.source || {};
  page.append(h('div', { class: 'doc-head' }, h('div', { class: 'grow' }, title,
    h('div', { class: 'doc-meta' }, lvSel, h('span', { class: 'done-n', tip: '끝낸 문장(왼쪽 네모를 체크한 문장) / 이 글의 문장 수' }, `끝낸 문장 ${done} / ${ss.length}`),
      src.url ? h('a', { href: src.url, target: '_blank', rel: 'noopener', tip: '원문 열기(새 창)' }, src.site || '원문', ' ', ic('external')) : h('span', {}, { paste: '붙여 넣은 글', image: '사진에서 읽은 글', url: '주소에서 가져온 글', sample: '예시 글', bookmarklet: '브라우저에서 가져온 글' }[src.type] || ''),
      h('span', {}, (doc.created || '').slice(0, 10))),
    h('div', { class: 'progress', tip: '끝낸 문장 비율' }, h('i', { style: { width: (ss.length ? (done / ss.length) * 100 : 0) + '%' } })))));

  // 도구 띠
  const nTr = ss.filter((s) => s.ko).length, nAn = ss.filter((s) => s.an).length;
  const tb = h('div', { class: 'toolbar' });
  const bTr = aiPair(view === 'translate' ? 'primary' : '', nTr === ss.length ? '문장마다 한국어 번역 보기' : '문장마다 한국어(와 영어) 번역을 붙입니다. 처음 한 번만 AI가 번역하고 저장해 둡니다.', '문장마다 한국어 번역', (ai) => doAction('translate', false, null, ai), [ic('translate'), '번역하기']);
  const bAn = aiPair(view === 'analyze' ? 'primary' : '', nAn === ss.length ? '문장마다 단어·문법 분석 보기' : `내 수준(${doc.level})에 맞는 단어·문법을 문장마다 분석합니다. 처음 한 번만 AI가 하고 저장해 둡니다.`, '문장마다 번역 · 단어 · 문법 풀이', (ai) => doAction('analyze', false, null, ai), [ic('analyze'), '분석하기']);
  const bRd = h('button', { class: 'btn' + (view === 'read' ? ' primary' : ''), tip: '프랑스어만 보기(번역·분석 숨김)', onclick: () => { localStorage.setItem(VIEW_KEY, 'read'); renderDoc(); } }, '원문만');
  const bQz = aiPair('', `DELF ${doc.level} 식 독해 문제 5개(객관식·참거짓·서술)를 만들어 풉니다`, '독해 문제 5개', (ai) => doAction('questions', false, null, ai), [ic('quiz'), '이해 문제']);
  const en = h('label', { class: 'switch', tip: '번역 아래에 영어도 함께 보기' }, h('input', { type: 'checkbox', checked: S.settings.showEn, onchange: (e) => { saveSettings({ showEn: e.target.checked }); renderDoc(); } }), h('i'), '영어');
  const hide = h('label', { class: 'switch', tip: '번역을 흐리게 가려 두고, 먼저 뜻을 떠올린 뒤 마우스를 올려 확인합니다(기억 훈련)' }, h('input', { type: 'checkbox', checked: S.settings.hideTrans, onchange: (e) => { saveSettings({ hideTrans: e.target.checked }); $('.sents')?.classList.toggle('hidetr', e.target.checked); } }), h('i'), '번역 가리기');
  const gc = h('label', { class: 'switch', tip: '분석한 낱말에 밑줄: 파랑 = 남성, 장밋빛 = 여성, 보라 = 동사' }, h('input', { type: 'checkbox', checked: S.settings.genderColors, onchange: (e) => { saveSettings({ genderColors: e.target.checked }); $('.sents')?.classList.toggle('gc', e.target.checked); } }), h('i'), '성별 색');
  const playAll = h('button', { class: 'btn ghost', id: 'playAll', tip: '처음(또는 고른 문장)부터 끝까지 차례로 읽어 줍니다. 다시 누르면 멈춤', onclick: () => readAll() }, ic('play'), '전체 듣기');
  // v0.6 이 글로 말하기(speak.js): 따라 말하기 · 1분 요약
  const bSp = h('button', { class: 'btn', tip: '이 글로 말하기 연습 — 문장 따라 말하기 · 1분 요약', onclick: () => {
    const close = modal(h('div', { class: 'sp-pick' }, h('h2', { style: { marginTop: 0 } }, '이 글로 말하기'),
      h('a', { class: 'sp-pickopt', href: `#/shadow/${doc.id}${S.focus >= 0 && doc.sentences[S.focus] ? '/' + doc.sentences[S.focus].i : ''}`, onclick: () => close() }, ic('mic'), h('div', {}, h('b', {}, '따라 말하기'), h('div', { class: 'muted small' }, '문장을 듣고 그대로 말합니다. 다르게 들린 낱말을 표시합니다.'))),
      h('a', { class: 'sp-pickopt', href: `#/summary/${doc.id}`, onclick: () => close() }, ic('wave'), h('div', {}, h('b', {}, '1분 요약'), h('div', { class: 'muted small' }, '이 글을 1분 동안 말로 요약하고 AI 피드백을 받습니다.')))));
  } }, ic('mic'), '말하기');
  tb.append(h('div', { class: 'tb-ai' }, bTr, bAn, bQz), h('div', { class: 'tb-view' }, bRd, bSp, en, hide, gc, h('span', { class: 'spacer' }), playAll,
    h('button', { class: 'icon-btn', tip: '단축키 보기', onclick: showKeys }, ic('keyboard'))));
  page.append(tb);
  const jl = h('div', { class: 'jobline', id: 'jobline' });
  page.append(jl);
  page.append(viewBar(doc));

  if (ss.length && !done) page.append(h('div', { class: 'done-hint no-print' }, '다 본 문장은 왼쪽 네모를 누르거나 X 키로 체크하세요. 체크한 문장은 한 줄로 접히고 오늘 목표에 쌓입니다.'));
  const list = h('div', { class: 'sents' + (S.settings.hideTrans ? ' hidetr' : '') + (S.settings.genderColors ? ' gc' : '') });
  ss.forEach((s, k) => list.append(sentRow(s, k, view)));
  page.append(list);
  if (ss.length && done === ss.length) page.append(finishCard(doc));
  if (doc.questions && (view !== 'read')) page.append(quizBox(doc));
  page.append(h('div', { class: 'row no-print', style: { marginTop: '16px' } },
    aiPair('sm', '번역을 처음부터 다시 받습니다', '번역을 처음부터 다시', (ai) => doAction('translate', true, null, ai), '번역 다시'),
    aiPair('sm', '분석을 처음부터 다시 합니다(체크한 것은 같은 낱말·문법이면 남음)', '풀이를 처음부터 다시', (ai) => doAction('analyze', true, null, ai), '분석 다시'),
    h('button', { class: 'btn sm ghost', tip: '인쇄하거나 PDF 로 저장', onclick: () => print() }, ic('print'), '인쇄'),
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn sm ghost danger', tip: '이 글을 지웁니다(data/backup 에 사본이 남음)', onclick: async () => { if (!confirm('이 글을 지울까요? 기억한 문장은 그대로 남습니다.')) return; await api.del('/api/docs/' + doc.id); location.hash = '#/library'; } }, ic('trash'), '글 지우기')));
  main.replaceChildren(page);
  updateJobs();
}

// ＋ 단추(v0.7): 「원문만」·「번역하기」로 보다가 이 문장만 분석을 펼친다. 보기 방식은 그대로 둔다.
const PEEK = {
  on: new Set(), want: new Set(), ai: '',
  reset() { this.on.clear(); this.want.clear(); },
  fill(s, k, ai) { if (!this.on.has(s.i)) this.on.add(s.i); this.draw(s, k); if (!s.an) this.ask(s.i, ai); },   // 이 문장의 풀이를 펼치고 받는다
  toggle(s, k) {
    const open = !this.on.has(s.i);
    if (open) this.on.add(s.i); else this.on.delete(s.i);
    this.draw(s, k);
    if (open && !s.an) this.ask(s.i);
  },
  draw(s, k) {
    const el = $(`.sent[data-i="${s.i}"]`); if (!el) return;
    const n = sentRow(s, k, docView());
    for (const c of ['focus', 'open']) if (el.classList.contains(c)) n.classList.add(c);
    el.replaceWith(n);
  },
  async ask(i, ai = '') {
    const doc = S.doc; this.ai = ai;
    if (!S.ai && !ai) { toast('이 PC에서 Claude Code 를 찾지 못해 분석할 수 없습니다.', 'err'); return; }
    if (isRunning('analyze')) { this.want.add(i); return; }   // 앞의 분석이 끝나면 이어서(poll)
    try {
      doc.jobs = doc.jobs || {}; doc.jobs.analyze = { state: 'running', done: 0, total: 1, ai };
      this.redraw(i);
      const r = await api.post(`/api/docs/${doc.id}/analyze`, { indexes: [i] }, ai);
      if (!r.started) this.want.add(i);
    } catch (e) { doc.jobs.analyze = { state: 'error', error: e.message }; toast(e.message, 'err'); this.redraw(i); }
    updateJobs();
  },
  redraw(i) { const k = S.doc.sentences.findIndex((x) => x.i === i); if (k >= 0) this.draw(S.doc.sentences[k], k); },
  next() {   // 기다리던 문장들을 한 번에
    const ids = [...this.want].filter((i) => { const s = S.doc.sentences.find((x) => x.i === i); return s && !s.an && this.on.has(i); });
    this.want.clear(); if (!ids.length) return false;
    S.doc.jobs.analyze = { state: 'running', done: 0, total: ids.length, ai: this.ai };
    api.post(`/api/docs/${S.doc.id}/analyze`, { indexes: ids }, this.ai).catch((e) => toast(e.message, 'err'));
    return true;
  },
};
function plusBtn(s, k, open) {
  return h('button', { class: 'icon-btn plus-btn' + (open ? ' on' : ''), 'aria-expanded': String(open), 'aria-label': open ? '이 문장 분석 접기' : '이 문장 분석 펼치기',
    tip: open ? '이 문장의 번역 · 분석 접기 (A 키)' : (s.an ? '이 문장의 번역 · 단어 · 문법 보기 (A 키)' : '이 문장만 분석해서 보기 — 처음 한 번만 AI가 하고 저장해 둡니다 (A 키)'),
    onclick: () => { setFocus(k, false); const row = $(`.sent[data-i="${s.i}"]`); if (row?.classList.contains('done')) row.classList.add('open'); PEEK.toggle(s, k); } }, ic(open ? 'minus' : 'plus'));
}

function sentRow(s, k, view) {
  const peek = view !== 'analyze' && PEEK.on.has(s.i);
  const doc = S.doc;
  const prev = doc.sentences[k - 1];
  const row = h('div', { class: 'sent' + (s.done ? ' done' : '') + (prev && prev.p !== s.p ? ' para' : ''), 'data-i': s.i });
  const box = h('input', { type: 'checkbox', checked: s.done, tip: '다 본 문장은 체크 → 한 줄로 접히고 오늘 목표에 쌓임 (X 키)', onchange: async (e) => {
    s.done = e.target.checked; row.classList.toggle('done', s.done); row.classList.remove('open');
    if (S.focus !== k) setFocus(k, false);   // 체크한 줄에서 X · ↓ 로 이어 가게
    const n = doc.sentences.length; const done = doc.sentences.filter((x) => x.done).length;
    const bar = $('.progress > i'); if (bar) bar.style.width = (done / n) * 100 + '%';
    const dn = $('.done-n'); if (dn) dn.textContent = `끝낸 문장 ${done} / ${n}`;
    if (s.done) $('.done-hint')?.remove();
    try { afterDone(await api.post(`/api/docs/${doc.id}/done`, { i: s.i, done: s.done }), s.done, done === n); } catch (er) { toast(er.message, 'err'); }
    railSoon();   // 오른쪽 칸의 「이전 학습 자료」 진행률
  } });
  const body = h('div', { class: 'body' });
  const line = h('div', { class: 'sline' });
  body.append(line);
  line.append(renderFr(s.fr, view === 'analyze' ? s.an : (s.an || null), (t, w, el) => {
    $$('.w.hit').forEach((x) => x.classList.remove('hit')); el.classList.add('hit'); setFocus(k, false);
    openWord(t, w, { sentence: s.fr, sentenceKo: s.ko, docId: doc.id, i: s.i });
  }));
  const inner = h('div', { class: 'more-in' });   // 체크하면 접히는 부분(번역 · 분석)
  if (view !== 'read' || peek) {
    if (s.ko) {
      inner.append(h('div', { class: 'tr ko', onclick: (e) => e.currentTarget.classList.toggle('show') }, h('span', { class: 'lab', tip: s.koBy ? `${s.koBy}의 번역(무료 AI 질문)` : null }, 'KO'), s.ko));
      if (S.settings.showEn && s.en) inner.append(h('div', { class: 'tr en', onclick: (e) => e.currentTarget.classList.toggle('show') }, h('span', { class: 'lab' }, 'EN'), s.en));
    } else if (!peek && (isRunning('translate') || isRunning('analyze'))) inner.append(h('div', { class: 'tr pending' }, '번역하는 중…'));
  }
  if (peek) {
    if (s.an) inner.append(analysisBox(s));
    else if (isRunning('analyze') || PEEK.want.has(s.i)) inner.append(h('div', { class: 'tr pending' }, h('span', { class: 'spin' }), ' 이 문장을 분석하는 중… 다른 문장을 먼저 읽어도 됩니다.'));
    else inner.append(h('div', { class: 'row', style: { marginTop: '6px' } }, aiPair('sm soft', '이 문장만 다시 분석해 봅니다', '이 문장의 번역 · 단어 · 문법 풀이', (ai) => PEEK.ask(s.i, ai), [ic('analyze'), '이 문장 분석'])));
  } else if (view === 'analyze') {
    if (s.an) inner.append(analysisBox(s));
    else if (isRunning('analyze')) inner.append(h('div', { class: 'tr pending' }, '분석하는 중…'));
    else inner.append(h('div', { class: 'row', style: { marginTop: '6px' } }, aiPair('sm soft', '이 문장만 분석', '이 문장의 번역 · 단어 · 문법 풀이', (ai) => doAction('analyze', false, [s.i], ai), [ic('analyze'), '이 문장 분석'])));
  }
  body.append(h('div', { class: 'more' }, inner));
  const saved = S.notebookFr.has(s.fr);
  const acts = h('div', { class: 'acts' },
    h('button', { class: 'icon-btn', tip: '이 문장 듣기 (Shift 누르고 누르면 천천히)', onclick: (e) => { setFocus(k, false); TTS.speak(s.fr, { rate: e.shiftKey ? 0.6 : undefined }); } }, ic('volume')),
    h('button', { class: 'icon-btn' + (saved ? ' saved' : ''), tip: saved ? '기억한 문장(기억 노트에 있음)' : '기억하기 — 기억 노트의 「문장」에 모아 복습 10칸으로 외웁니다 (S 키)', onclick: (e) => remember(s, e.currentTarget) }, ic(saved ? 'bookmarkFill' : 'bookmark')),
    h('button', { class: 'icon-btn fold-btn', tip: '접힌 문장 펼치기 · 다시 접기 (O 키)', onclick: () => { row.classList.toggle('open'); setFocus(k, false); } }, ic('chev')),
    h('button', { class: 'icon-btn ask-btn', 'aria-label': FREE, tip: `${FREE} — 이 문장의 풀이나 궁금한 것을 묻습니다 (Q 키). ${FREE_HOW}`, onclick: () => { setFocus(k, false); Quick.askOn(s.fr, s.ko, s.an ? null : () => PEEK.fill(s, k, 'free')); } }, ic('ask')),
    view !== 'analyze' ? plusBtn(s, k, peek) : null,
    doc.view === 'clean' ? h('button', { class: 'icon-btn hide-btn', tip: '문장이 아닌 줄이면 숨기기 — [숨긴 줄 보기]나 「원문 그대로」에서 다시 볼 수 있습니다', onclick: () => keepSent(s, false) }, ic('eyeOff')) : null);
  line.append(acts);
  row.append(h('div', { class: 'box' }, box), h('div', { class: 'num' }, pad2(k)), body);
  // 접힌 줄은 어디를 눌러도 먼저 펼친다(낱말 서랍은 펼친 뒤에)
  row.addEventListener('click', (e) => {
    if (row.classList.contains('done') && !row.classList.contains('open') && !e.target.closest('.box, .acts')) {
      e.preventDefault(); e.stopPropagation(); row.classList.add('open'); setFocus(k, false);
    }
  }, true);
  row.addEventListener('click', (e) => { if (!e.target.closest('button, input, .w, a')) setFocus(k, false); });
  return row;
}

// 단어·문법 기억하기(책갈피): 같은 단어(기본형+품사)·같은 문법(열쇠)은 기억 노트에 하나
function memoKey(kind, x) { return kind === 'word' ? fold(x.lemma || x.surface) + '|' + (x.pos || '') : (x.key || 'autre:' + (x.fr || x.ko || '')); }
function paintMemo(btn, kind, item) {
  const ko = kind === 'word' ? '단어' : '문법'; const n = (item?.marks || []).length;
  btn.classList.toggle('saved', !!item);
  btn.replaceChildren(ic(item ? 'bookmarkFill' : 'bookmark'));
  btn.dataset.tip = item ? `기억 노트에 있음 · 복습 ${n} / 10 — 누르면 기억 노트의 「${ko}」로` : `기억하기 — 기억 노트의 「${ko}」에 모아 복습 10칸으로 외웁니다`;
}
function memoBtn(kind, x, s) {
  const key = memoKey(kind, x); const map = kind === 'word' ? S.savedW : S.savedG;
  const btn = h('button', { class: 'icon-btn nbm', 'data-mk': kind + ':' + key, onclick: async (e) => {
    e.stopPropagation();
    if (map.get(key)) { location.hash = '#/notebook/' + (kind === 'word' ? 'words' : 'grammar'); return; }
    busy(btn, true);
    try {
      const doc = S.doc;
      const body = kind === 'word'
        ? { lemma: x.lemma || x.surface, surface: x.surface, pos: x.pos, gender: x.gender, number: x.number, ko: x.ko, en: x.en, level: x.level, verb_form: x.verb_form, hint: x.note, example: s.fr, exampleKo: s.ko || '', docId: doc.id, i: s.i, title: doc.title }
        : { key, fr: x.fr, ko: x.ko, level: x.level, explain: x.explain, span: x.span, example: s.fr, exampleKo: s.ko || '', docId: doc.id, i: s.i, title: doc.title };
      const r = await api.post(kind === 'word' ? '/api/words' : '/api/grammar', body);
      map.set(key, r.item);
      $$(`.nbm[data-mk="${CSS.escape(kind + ':' + key)}"]`).forEach((b) => paintMemo(b, kind, r.item));
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
      toast(r.new ? `기억 노트 「${kind === 'word' ? '단어' : '문법'}」에 담았습니다. 복습 10칸이 기다립니다.` : '이미 기억 노트에 있습니다.');
    } catch (er) { toast(er.message, 'err'); } finally { busy(btn, false); }
  } });
  paintMemo(btn, kind, map.get(key));
  return btn;
}

// 확인(동그라미)한 단어·문법은 한 줄로 접힌다 — 접힌 줄을 누르면 펼침
function foldable(row) {
  row.addEventListener('click', (e) => {
    if (row.classList.contains('on') && !row.classList.contains('open') && !e.target.closest('.ck, .nbm')) {
      e.preventDefault(); e.stopPropagation(); row.classList.add('open');
    }
  }, true);
  return row;
}
function analysisBox(s) {
  const an = s.an; const doc = S.doc; const wrap = h('div', { class: 'an' });
  const hint = h('span', { class: 'an-hint' }, '확인하면 접힘 · 책갈피 = 기억 노트');
  if (an.words?.length) {
    const sec = h('div', { class: 'an-sec' }, h('div', { class: 'hd' }, `단어 ${an.words.length}`, h('span', { class: 'spacer' }), hint));
    an.words.forEach((w, k) => {
      const key = fold(w.lemma) + '|' + w.pos;
      const cnt = h('span', { class: 'cnt' });
      const paint = () => { const c = countsFor('word', key); cnt.textContent = c ? `확인 ${c.checked || 0} · 나옴 ${c.seen || 0}` : ''; cnt.dataset.tip = '모든 글을 통틀어: 확인한 횟수 · 분석에 나온 횟수'; };
      paint();
      const row = h('div', { class: 'wrow' + (w.checked ? ' on' : '') });
      const ck = h('button', { class: 'ck' + (w.checked ? ' on' : ''), tip: w.checked ? '확인함 — 누르면 취소(다시 펼침)' : '이 낱말을 확인했으면 체크 → 한 줄로 접힘', onclick: async () => {
        w.checked = !w.checked; ck.classList.toggle('on', w.checked); ck.classList.toggle('pop', w.checked); row.classList.toggle('on', w.checked); row.classList.remove('open');
        ck.dataset.tip = w.checked ? '확인함 — 누르면 취소(다시 펼침)' : '이 낱말을 확인했으면 체크 → 한 줄로 접힘';
        bumpLocal('word', key, w, w.checked ? 1 : -1); paint();
        try { await api.post(`/api/docs/${doc.id}/check`, { i: s.i, kind: 'word', k, checked: w.checked }); } catch (er) { toast(er.message, 'err'); }
      } }, ic('check'));
      row.append(ck, h('div', { class: 'wbody' },
        h('div', { class: 'wtop' }, h('span', { class: 'sf', lang: 'fr', tip: '발음·활용 보기', onclick: () => openWord(w.surface.split(/\s+/)[0], w, { sentence: s.fr, sentenceKo: s.ko, docId: doc.id, i: s.i }) }, w.surface),
          h('span', { class: 'fsum' }, w.ko || ''),
          fold(w.lemma) !== fold(w.surface) ? h('span', { class: 'lem', lang: 'fr' }, '← ' + w.lemma) : null, ...genderChips(w), cnt),
        h('div', { class: 'more' }, h('div', { class: 'more-in' },
          h('div', { class: 'wmean' }, w.ko, S.settings.showEn && w.en ? h('span', { class: 'en' }, ' · ' + w.en) : null),
          w.verb_form ? h('div', { class: 'wnote', lang: 'fr' }, w.verb_form) : null,
          w.note ? h('div', { class: 'wnote' }, w.note) : null))),
        memoBtn('word', w, s));
      sec.append(foldable(row));
    });
    wrap.append(sec);
  }
  if (an.grammar?.length) {
    const sec = h('div', { class: 'an-sec' }, h('div', { class: 'hd' }, `문법 ${an.grammar.length}`, h('span', { class: 'spacer' }), an.words?.length ? null : hint));
    an.grammar.forEach((g, k) => {
      const cnt = h('span', { class: 'cnt' });
      const paint = () => { const c = countsFor('grammar', g.key); cnt.textContent = c ? `확인 ${c.checked || 0} · 나옴 ${c.seen || 0}` : ''; cnt.dataset.tip = '모든 글을 통틀어: 확인한 횟수 · 분석에 나온 횟수'; };
      paint();
      const row = h('div', { class: 'grow2' + (g.checked ? ' on' : '') });
      const ck = h('button', { class: 'ck' + (g.checked ? ' on' : ''), tip: g.checked ? '확인함 — 누르면 취소(다시 펼침)' : '이 문법을 확인했으면 체크 → 한 줄로 접힘', onclick: async () => {
        g.checked = !g.checked; ck.classList.toggle('on', g.checked); ck.classList.toggle('pop', g.checked); row.classList.toggle('on', g.checked); row.classList.remove('open');
        ck.dataset.tip = g.checked ? '확인함 — 누르면 취소(다시 펼침)' : '이 문법을 확인했으면 체크 → 한 줄로 접힘';
        bumpLocal('grammar', g.key, g, g.checked ? 1 : -1); paint();
        try { await api.post(`/api/docs/${doc.id}/check`, { i: s.i, kind: 'grammar', k, checked: g.checked }); } catch (er) { toast(er.message, 'err'); }
      } }, ic('check'));
      row.append(ck, h('div', { class: 'wbody' },
        h('div', { class: 'wtop' }, h('b', {}, g.ko || g.fr), h('span', { class: 'muted', lang: 'fr' }, g.fr), g.level ? h('span', { class: 'chip lv' }, g.level) : null, cnt),
        h('div', { class: 'more' }, h('div', { class: 'more-in' },
          g.span ? h('div', { style: { marginTop: '3px' } }, h('span', { class: 'gspan', lang: 'fr' }, g.span)) : null,
          h('div', { class: 'gexp' }, g.explain)))),
        memoBtn('grammar', g, s));
      sec.append(foldable(row));
    });
    wrap.append(sec);
  }
  if (an.tip) wrap.append(h('div', { class: 'tip-line' }, h('b', {}, '발음 '), an.tip));
  if (!an.words?.length && !an.grammar?.length) wrap.append(h('div', { class: 'tip-line' }, '이 문장에는 이 수준에서 따로 볼 낱말·문법이 없습니다.'));
  if (an.by) wrap.append(h('div', { class: 'tip-line' }, `${an.by}의 풀이입니다(무료 AI 질문). 문법 설명이 틀릴 때가 있습니다.`));
  return wrap;
}

async function remember(s, btn) {
  const doc = S.doc;
  if (S.notebookFr.has(s.fr)) { location.hash = '#/notebook'; return; }
  try {
    const words = (s.an?.words || []).map((w) => w.surface);
    await api.post('/api/notebook', { docId: doc.id, i: s.i, fr: s.fr, ko: s.ko || '', en: s.en || '', title: doc.title, words });
    S.notebookFr.add(s.fr); btn.classList.add('saved'); btn.replaceChildren(ic('bookmarkFill')); btn.dataset.tip = '기억한 문장(기억 노트에 있음)';
    toast('기억 노트 「문장」에 담았습니다. 복습 10칸이 기다립니다.');
    refreshNav();
  } catch (e) { toast(e.message, 'err'); }
}

function isRunning(kind) { return S.doc?.jobs?.[kind]?.state === 'running'; }

async function doAction(kind, redo = false, indexes = null, ai = '') {
  const doc = S.doc;
  if (kind === 'translate' || kind === 'analyze') { localStorage.setItem(VIEW_KEY, kind); }
  const need = kind === 'questions' ? (!doc.questions || redo)
    : redo || indexes || doc.sentences.some((s) => kind === 'translate' ? !s.ko : !s.an);
  if (!need && ai && kind !== 'questions') toast(`이 글에는 ${kind === 'translate' ? '번역' : '분석'}이 이미 있습니다. 무료 AI의 답으로 바꾸려면 글 아래 [${kind === 'translate' ? '번역' : '분석'} 다시]의 왼쪽 단추를 누르세요.`, '', 6000);
  if (need) {
    if (!S.ai && !ai) { toast('이 PC에서 Claude Code 를 찾지 못해 AI 기능을 쓸 수 없습니다.', 'err'); renderDoc(); return; }
    try {
      const body = { redo }; if (indexes) body.indexes = indexes;
      await api.post(`/api/docs/${doc.id}/${kind}`, body, ai);
      doc.jobs = doc.jobs || {}; doc.jobs[kind] = { state: 'running', done: 0, total: 0, ai };
    } catch (e) { toast(e.message, 'err'); }
  }
  renderDoc();
  if (kind === 'questions' && !need) $('.quiz')?.scrollIntoView({ behavior: 'smooth' });
}

const JOB_KO = { translate: '번역', analyze: '분석', questions: '이해 문제 만들기' };
function updateJobs() {
  const doc = S.doc; const jl = $('#jobline'); if (!jl || !doc) return;
  const jobs = doc.jobs || {}; const running = Object.entries(jobs).filter(([, j]) => j.state === 'running');
  const errs = Object.entries(jobs).filter(([, j]) => j.state === 'error' && j.error);
  jl.className = 'jobline';
  if (running.length) {
    const [k, j] = running[0];
    const sec = j.started ? Math.round((Date.now() - new Date(j.started).getTime()) / 1000) : 0;
    jl.replaceChildren(h('span', { class: 'bar' }, h('i', { style: { width: (j.total ? Math.max(8, (j.done / j.total) * 100) : 30) + '%' } })),
      `${j.ai || ASK.mode() === 'free' ? '무료 AI의 답을 기다리는 중 · ' : ''}${JOB_KO[k]} 중 ${j.total ? `${j.done}/${j.total}문장` : ''} · ${sec}초 — 끝난 문장부터 바로 보입니다. 다른 화면에 다녀와도 계속됩니다.`);
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, 1500);
  } else if (errs.length) {
    jl.className = 'jobline err';
    jl.replaceChildren(`${JOB_KO[errs[0][0]]} 실패: ${errs[0][1].error}`);
  } else jl.replaceChildren();
}
async function poll() {
  const id = S.doc?.id; if (!id || !location.hash.includes(id)) return;
  let d; try { d = await api.get('/api/docs/' + id); } catch { pollTimer = setTimeout(poll, 3000); return; }
  if (S.doc?.id !== id || !location.hash.includes(id)) return;   // 그사이 다른 화면으로 옮겼으면 그만(새 화면을 덮지 않게)
  shapeDoc(d);
  const old = S.doc; S.doc = d;
  const view = docView();
  // 바뀐 문장만 다시 그리기
  d.sentences.forEach((s, k) => {
    const o = old.sentences[k];
    if (!o || o.ko !== s.ko || o.en !== s.en || !!o.an !== !!s.an) {
      const el = $(`.sent[data-i="${s.i}"]`); if (el) { const n = sentRow(s, k, view); for (const c of ['focus', 'open']) if (el.classList.contains(c)) n.classList.add(c); el.replaceWith(n); }
    }
  });
  const wasQ = old.jobs?.questions?.state === 'running', nowQ = d.jobs?.questions?.state;
  if (wasQ && nowQ !== 'running') { renderDoc(); if (nowQ === 'done') setTimeout(() => $('.quiz')?.scrollIntoView({ behavior: 'smooth' }), 100); return; }
  const finished = Object.keys(d.jobs || {}).some((k) => old.jobs?.[k]?.state === 'running' && d.jobs[k].state !== 'running');
  if (finished && d.jobs.analyze?.state !== 'running' && PEEK.next()) { updateJobs(); return; }
  if (finished) { try { S.stats = await api.get('/api/stats'); } catch { /* 그대로 */ } if (S.doc?.id === id && location.hash.includes(id)) renderDoc(); return; }
  updateJobs();
}

// 이해 문제
function quizBox(doc) {
  const qz = doc.questions; const box = h('div', { class: 'sheet quiz', style: { marginTop: '18px' } });
  box.append(h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, LX(`이해 문제 · DELF ${qz.level}`)), h('span', { class: 'spacer' }),
    qz.by ? h('span', { class: 'chip', tip: '무료 AI 가 만든 문제입니다. 정답이 틀릴 때가 있습니다' }, `${qz.by}가 만든 문제`) : null,
    aiPair('sm', '새 문제로 다시 만들기', '새 독해 문제 5개', (ai) => doAction('questions', true, null, ai), '새 문제')));
  const ans = Object.assign({}, qz.answers || {});
  const items = qz.items || [];
  const graded = { on: qz.score != null };
  const list = h('div');
  const draw = () => {
    list.replaceChildren();
    items.forEach((q, k) => {
      const el = h('div', { class: 'q' }, h('div', { class: 'qt', lang: 'fr' }, `${k + 1}. ${q.q}`), h('div', { class: 'qko' }, q.q_ko));
      if (q.type === 'courte') {
        const ta = h('textarea', { class: 'in', rows: 2, lang: 'fr', placeholder: '프랑스어로 답해 보세요', oninput: (e) => { ans[k] = e.target.value; } });
        ta.value = ans[k] || ''; el.append(h('div', { style: { marginTop: '8px' } }, ta));
      } else {
        const opts = h('div', { class: 'opts' });
        (q.options || []).forEach((o) => {
          let cls = 'opt';
          if (ans[k] === o) cls += ' sel';
          if (graded.on) { if (o === q.answer) cls += ' right'; else if (ans[k] === o) cls += ' wrong'; }
          opts.append(h('button', { class: cls, lang: 'fr', onclick: () => { if (graded.on) return; ans[k] = o; draw(); } }, o));
        });
        el.append(opts);
      }
      if (graded.on) {
        const ev = doc.sentences.find((s) => s.i === q.evidence);
        el.append(h('div', { class: 'exp' }, q.type === 'courte' ? h('div', { lang: 'fr', style: { marginBottom: '4px' } }, '모범 답: ', h('b', {}, q.answer)) : null, q.explain,
          ev ? h('div', { style: { marginTop: '4px' } }, h('a', { href: 'javascript:void 0', onclick: () => jumpTo(ev.i) }, `근거: ${pad2(doc.sentences.indexOf(ev))}번 문장으로`)) : null));
      }
      list.append(el);
    });
  };
  draw();
  const score = h('div', { class: 'row', style: { marginTop: '12px' } });
  const grade = h('button', { class: 'btn primary', tip: '답을 맞춰 보고 풀이를 봅니다', onclick: async () => {
    graded.on = true;
    const closed = items.filter((q) => q.type !== 'courte');
    const right = closed.filter((q) => ans[items.indexOf(q)] === q.answer).length;
    draw(); score.querySelector('.res')?.remove();
    score.append(h('span', { class: 'res', style: { fontWeight: 700 } }, `객관식·참거짓 ${right} / ${closed.length}`));
    try { await api.post(`/api/docs/${doc.id}/answers`, { answers: ans, score: right }); } catch { /* 무시 */ }
  } }, '채점');
  score.append(grade, graded.on && qz.score != null ? h('span', { class: 'res', style: { fontWeight: 700 } }, `지난 점수 ${qz.score}`) : null);
  box.append(list, score);
  return box;
}

function jumpTo(i) {
  const el = $(`.sent[data-i="${i}"]`); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setFocus([...$$('.sent')].indexOf(el), false);
}
function setFocus(k, scroll = true) {
  const rows = $$('.sent'); if (!rows.length) return;
  k = Math.max(0, Math.min(rows.length - 1, k));
  rows.forEach((r, j) => r.classList.toggle('focus', j === k));
  S.focus = k;
  rememberPos(+rows[k].dataset.i);
  if (scroll) rows[k].scrollIntoView({ behavior: 'smooth', block: 'center' });
}
let readingAll = false;
function readAll() {
  const btn = $('#playAll');
  if (readingAll) { readingAll = false; TTS.stop(); $$('.sent.speaking').forEach((x) => x.classList.remove('speaking')); if (btn) btn.replaceChildren(ic('play'), '전체 듣기'); return; }
  readingAll = true; if (btn) btn.replaceChildren(ic('stop'), '멈춤');
  const ss = S.doc.sentences; let k = S.focus >= 0 ? S.focus : 0;
  const next = () => {
    $$('.sent.speaking').forEach((x) => x.classList.remove('speaking'));
    if (!readingAll || k >= ss.length || !location.hash.includes(S.doc.id)) { readingAll = false; if (btn) btn.replaceChildren(ic('play'), '전체 듣기'); return; }
    const row = $$('.sent')[k]; row?.classList.add('speaking'); setFocus(k);
    TTS.speak(ss[k].fr, { onend: () => { k++; setTimeout(next, 350); } });
  };
  next();
}
function showKeys() {
  modal(h('div', {}, h('h2', { style: { marginTop: 0 } }, '단축키 (글 읽기 화면)'),
    h('table', { class: 't' }, [['↓ / J', '다음 문장'], ['↑ / K', '앞 문장'], ['Space', '고른 문장 듣기'], ['Shift + Space', '천천히 듣기'], ['X', '완료 체크(한 줄로 접힘) 하고 다음 문장으로'], ['O', '접힌 문장 펼치기 · 다시 접기'], ['A', '이 문장의 분석 펼치기 · 접기(＋ 단추)'], ['S', '문장 기억하기'], ['Q', '이 문장을 무료 AI 질문으로 묻기'], ['H', '번역 가리기 켜고 끄기'], ['E', '영어 함께 보기'], ['1 · 2 · 3', '원문만 · 번역 · 분석'], ['Ctrl + K', '아래의 빠른 찾기 열기(어느 화면에서든)'], ['Esc', '빠른 찾기 · 낱말 서랍 닫기']]
      .map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))))));
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#app').classList.contains('drawer-open') && $('#modal').hidden) { closeDrawer(); return; }
  if (!location.hash.startsWith('#/doc/') || e.target.closest('input:not([type="checkbox"]), textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const rows = $$('.sent'); const ss = S.doc?.sentences; if (!rows.length || !ss) return;
  const k = S.focus;
  if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); setFocus(k + 1); }
  else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); setFocus(k - 1); }
  else if (e.key === ' ' && k >= 0) { e.preventDefault(); TTS.speak(ss[k].fr, { rate: e.shiftKey ? 0.6 : undefined }); }
  else if (e.key === 'x' && k >= 0) { const cb = rows[k].querySelector('.box input'); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); if (cb.checked && k + 1 < rows.length) setFocus(k + 1); }
  else if (e.key === 's' && k >= 0) { rows[k].querySelector('.acts .icon-btn:nth-child(2)').click(); }
  else if (e.key === 'q' && k >= 0) { e.preventDefault(); rows[k].querySelector('.ask-btn')?.click(); }
  else if (e.key === 'o' && k >= 0 && rows[k].classList.contains('done')) { rows[k].classList.toggle('open'); }
  else if (e.key === 'a' && k >= 0) { rows[k].querySelector('.plus-btn')?.click(); }
  else if (e.key === 'h') { saveSettings({ hideTrans: !S.settings.hideTrans }); $('.sents')?.classList.toggle('hidetr', S.settings.hideTrans); }
  else if (e.key === 'e') { saveSettings({ showEn: !S.settings.showEn }).then(renderDoc); }
  else if (e.key === '1') { localStorage.setItem(VIEW_KEY, 'read'); renderDoc(); }
  else if (e.key === '2') doAction('translate');
  else if (e.key === '3') doAction('analyze');
});
$('#drawerClose').append(ic('close'));
$('#drawerClose').addEventListener('click', closeDrawer);

// ---------- 수준 고르기 ----------
function levelPicker(cur, onPick) {
  const g = h('div', { class: 'levels' });
  for (const [k, v] of Object.entries(LEVELS)) {
    g.append(h('button', { class: k === cur ? 'on' : '', tip: `DELF ${k === 'C1' ? 'C1·C2(DALF)' : k} — ${v.name}`, onclick: () => onPick(k) },
      h('b', {}, k === 'C1' ? 'C1·C2' : k), h('span', { style: { fontWeight: 600 } }, v.name, ' ', h('span', { class: 'muted', lang: 'fr', style: { fontWeight: 400 } }, v.fr)), h('small', {}, v.desc)));
  }
  return g;
}
function askLevel(force = false) {
  const first = !S.settings.level;
  const close = modal(h('div', {},
    h('h2', { style: { marginTop: 0, fontSize: '22px' } }, first ? LX('반가워요. 지금 DELF 수준을 골라 주세요') : LX('DELF 수준 바꾸기')),
    h('p', { class: 'muted', style: { marginTop: 0 } }, '고른 수준은 기억해 두고, 글을 분석할 때 이 수준에 맞는 단어·문법을 골라 줍니다. 언제든 왼쪽 아래 수준 단추로 바꿀 수 있습니다.'),
    levelPicker(S.settings.level, async (k) => { await saveSettings({ level: k }); close(); toast(`수준을 ${k === 'C1' ? 'C1·C2' : k}(으)로 정했습니다.`); route(); })));
  return close;
}
$('#levelChip').addEventListener('click', () => askLevel(true));

// ---------- 옆 메뉴 · 길 찾기 ----------
const NAV = [
  ['#/today', 'today', '오늘', '오늘 목표 · 이어서 읽을 글 · 이번 주 · 도장'],
  ['grp', '학습'],
  ['#/articles', 'news', '예문', '체험판에 넣어 둔 예문(번역 · 분석 · 이해 문제 포함)'],
  ['#/import', 'import', '문장 가져오기', '붙여넣기 · 사진 · 화면 캡처 · 파일 · 주소'],
  ['#/library', 'library', '내 글', '가져온 글 모두'],
  ['#/conj', 'verb', '동사 활용', LX('동사 7천여 개의 모든 활용')],
  ['#/map', 'map', '학습 지도', '수준별 문법과 단어 가운데 글에서 만난 것 · 아직 못 만난 것'],
  ['grp', '말하기'],
  ['#/shadow', 'mic', '따라 말하기', '문장을 듣고 그대로 말하기 — 다르게 들린 낱말 표시'],
  ['#/summary', 'wave', '1분 요약', '읽은 글을 1분 동안 말로 요약 — AI 피드백'],
  ['#/expr', 'star', '표현 은행', LX('DELF 말하기 · 쓰기에 쓰는 연결어 · 표현')],
  ['#/speaklog', 'history', '말하기 기록', '말한 시간 · 분당 낱말 · 멈춤 · 녹음'],
  ['grp', LX('DELF 준비')],
  ['#/delf', 'target', '내 실력', '목표 · 영역별 점수와 수준 · 합격선 · 강화할 것'],
  ['#/diag', 'flag', '진단 시험', '네 영역의 지금 수준 재기'],
  ['#/exam', 'pen', '영역별 시험', '듣기 · 읽기 · 쓰기 · 말하기 시험과 채점'],
  ['#/mistakes', 'fix', '실수 노트', '틀린 말 · 틀린 문제 · 다르게 들린 낱말 — 묶음 연습'],
  ['grp', '복습'],
  ['#/notebook', 'bookmark', '기억 노트', '기억하기로 모은 문장 · 단어 · 문법 · 복습 10칸'],
  ['#/review', 'review', '복습', '오늘 볼 카드 · 받아쓰기 · 빈칸'],
  ['grp', '출력'],
  ['#/print', 'print', '학습 내용 인쇄', '공부한 문장 · 단어 · 문법을 기간별로 인쇄 · PDF · 엑셀 · Word · 한글로'],
  ['#/checklist', 'list', '학습 체크리스트', '일 · 주 · 월 체크리스트를 기록에서 자동으로 만들어 출력'],
  ['grp', '관리'],
  ['#/stats', 'chart', '통계', '공부한 날 · 확인한 단어·문법 횟수'],
  ['#/backup', 'archive', '백업 · 불러오기', '공부 기록 · 기억 노트 · 설정을 파일로 남기고 다시 불러오기'],
  ['#/settings', 'settings', '설정', '수준 · 음성 · AI · 분위기 · 오른쪽 칸'],
];
function refreshNav() {
  const nav = $('#nav'); nav.replaceChildren();
  const cur = location.hash.split('/').slice(0, 2).join('/');
  for (const n of NAV) {
    if (n[0] === 'sep') { nav.append(h('div', { class: 'sep' })); continue; }
    if (n[0] === 'grp') { nav.append(h('div', { class: 'grp' }, n[1])); continue; }
    const [href, icon, label, tip] = n;
    const a = h('a', { href, class: (cur === href || (href === '#/library' && cur === '#/doc') || (href === '#/review' && cur === '#/day') || (href === '#/today' && (cur === '#/stamps' || cur === '' || cur === '#'))) ? 'on' : '', tip }, ic(icon), h('span', {}, label));
    if (href === '#/review' && S.due) a.append(h('span', { class: 'badge', tip: '오늘 복습할 카드 수' }, S.due));
    nav.append(a);
  }
  paintSide();   // 옆 메뉴 아래의 오늘 고리 · 복습 수(today.js)
}

// ---- 줄 맞춤(v0.6): 설명 글의 끝줄이 줄 폭의 1/3 보다 짧으면 자간을 조금(최대 0.05em) 좁혀 앞줄로 당기고,
//      그래도 안 되면 줄 길이를 고르게 한다. 창 폭이 바뀌거나 화면 내용이 바뀌면 다시 맞춘다.
const LineFit = {
  SEL: '.lead, #main p, .note, .muted.small, .mx-why, .dl-why, .sp-overall, .dl-info li, .dl-fi .grow > div, .sp-exko, .dl-total, .dl-wk + div',
  measure(el) {   // { ok: 끝줄이 1/3 이상이거나 한 줄 }
    const r = document.createRange(); r.selectNodeContents(el);
    const ls = [];
    for (const x of r.getClientRects()) {
      if (!x.width) continue;
      const l = ls.find((y) => Math.abs(y.top - x.top) < 5);
      if (l) { l.l = Math.min(l.l, x.left); l.r = Math.max(l.r, x.right); } else ls.push({ top: x.top, l: x.left, r: x.right });
    }
    if (ls.length < 2) return true;
    const cs = getComputedStyle(el);
    const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (W <= 0) return true;
    ls.sort((a, b) => a.top - b.top);
    const last = ls[ls.length - 1];
    return (last.r - last.l) / W >= 1 / 3;
  },
  one(el) {
    if (el.dataset.fit) { el.style.letterSpacing = ''; el.style.removeProperty('text-wrap'); delete el.dataset.fit; }
    if (!el.offsetParent || el.closest('[lang]:not([lang^="ko"])') || el.querySelector('[lang]:not([lang^="ko"]), .sheet, .panel')) return;
    if (this.measure(el)) return;
    el.dataset.fit = '1';
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize), base = parseFloat(cs.letterSpacing) || 0;
    for (let k = 1; k <= 5; k++) {
      el.style.letterSpacing = (base - fs * 0.01 * k).toFixed(2) + 'px';
      if (this.measure(el)) return;
    }
    el.style.letterSpacing = '';
    el.style.setProperty('text-wrap', 'balance');
  },
  run() { for (const el of document.querySelectorAll(this.SEL)) this.one(el); },
  soon() { clearTimeout(this.t); this.t = setTimeout(() => this.run(), 120); },
  start() {   // 내용이 바뀔 때(글 · 칸이 새로 그려짐)만 본다: 자간을 바꾸는 것(속성)은 보지 않아 되풀이되지 않음
    new MutationObserver(() => this.soon()).observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', () => this.soon());
    this.soon();
  },
};

const PAGES = {};
let booted = false;   // 설정을 읽기 전에 주소가 바뀌면(빠른 이동) 수준 고르기 창이 잘못 뜨던 것을 막는다
let navSeq = 0, navDone = 0;
async function route() {
  if (!booted) return;
  const my = ++navSeq;
  const hsh = location.hash || '#/today';
  if (!S.settings.level) { refreshNav(); askLevel(); }
  refreshNav();
  closeDrawer();
  TTS.stop(); readingAll = false;
  clearTimeout(pollTimer);
  const [, name, arg, arg2, arg3] = hsh.split('/');
  window.scrollTo(0, 0);
  railRoute(PAGES[name] || name === 'doc' ? name : 'today');   // 오른쪽 칸(rail.js): 이 화면에서 보일지 · 내용 새로
  if (name !== 'today' && name !== 'stamps') loadToday();   // 오늘 고리 · 복습 수 · 새 도장(오늘·도장 화면은 스스로 읽음)
  if (name === 'doc' && arg) { await pageDoc(arg, arg2); if (my === navSeq) navDone = my; return; }
  const fn = PAGES[name] || PAGES.today;
  try { await fn(arg, arg2, arg3); } catch (e) { if (my !== navSeq) return; $('#main').replaceChildren(h('div', { class: 'page empty' }, '화면을 그리지 못했습니다: ' + e.message)); console.error(e); }
  // 느리게 온 앞 화면이 이미 그려진 지금 화면을 덮었으면, 지금 화면을 다시 그린다
  if (my === navSeq) navDone = my; else if (navDone === navSeq) route();
}
window.addEventListener('hashchange', route);
// 글 화면의 도구 띠: 위에 붙었을 때만 바탕을 깐다(안 붙었을 때는 배경 그림이 그대로 보이게)
window.addEventListener('scroll', () => { const t = $('.toolbar'); if (t) t.classList.toggle('stuck', t.getBoundingClientRect().top <= 9); }, { passive: true });

// ---------- 학습 언어(화면 맨 위) ----------
function langBar(langs) {
  const bar = $('#langbar'); if (!bar) return;
  const info = new Map((langs || []).map((x) => [x.code, x]));
  bar.replaceChildren(h('span', { class: 'lng-k' }, '배우는 언어'),
    h('div', { class: 'lng-tabs', role: 'tablist', 'aria-label': '배우는 언어' }, LANG_ORDER.map((c) => {
      const p = PROFILES[c]; const on = c === LC; const ready = READY.includes(c); const n = info.get(c)?.docs;
      return h('button', { class: 'lng-t l-' + c + (on ? ' on' : '') + (ready ? '' : ' soon'), role: 'tab', 'aria-selected': String(on), 'data-l': c,
        tip: on ? `지금 ${p.ko}를 공부하는 중입니다 · 배경: ${p.land}` : ready ? `${p.ko}로 바꿉니다. 글 · 기억 노트 · 기록은 언어마다 따로 모입니다` : `${p.ko}는 준비 중입니다. 눌러서 자세히 보기`,
        onclick: () => (on ? null : ready ? setLang(c) : langSoon(c)) },
        h('b', { lang: c }, p.name), h('span', {}, p.ko), ready ? (n ? h('small', { class: 'n' }, `글 ${n}`) : null) : h('small', {}, '준비 중'));
    })));
}
function langSoon(c) {
  const p = PROFILES[c];
  const close = modal(h('div', { class: 'lng-soon', 'data-lang': c },
    h('div', { class: 'soon-land', style: { '--lu': `url(land/${c}${S.settings.look?.mode === 'dark' ? '-d' : ''}.webp)` } }),
    h('div', { class: 'soon-t' }, h('b', { lang: c }, p.name), h('h2', {}, `${p.ko}는 준비 중입니다`),
      h('p', { class: 'muted' }, c === 'zh' ? '중국어는 낱말 사이를 띄어 쓰지 않고 병음과 성조가 있어, 낱말 나누기와 발음 표시를 따로 만들어야 합니다.' : '영어는 스페인어와 같은 방법으로 바꿀 수 있습니다. 토플이나 아이엘츠처럼 어느 시험에 맞출지 정하면 시작할 수 있습니다.'),
      h('p', { class: 'muted' }, `배경은 ${p.land} 그림으로 준비해 두었습니다.`),
      h('button', { class: 'btn primary', tip: '닫고 하던 공부로 돌아갑니다', onclick: () => close() }, '닫기'))));
}
// index.html 에 박힌 글
(function staticText() {
  document.title = LX(document.title); $('.brand small').textContent = LP.sub;
  for (const el of $$('[data-tip]')) el.dataset.tip = LX(el.dataset.tip);
  const lb = $('.lv-label'); if (lb) lb.textContent = LX(lb.textContent);
})();

async function boot() {
  TTS.load(); langBar();
  try {
    const st = await api.get('/api/state');
    langBar(st.langs);
    S.settings = st.settings; S.catalog = st.catalog; S.version = st.version; S.ai = st.ai; S.claude = st.claude; S.dataDir = st.data; S.streak = st.streak;
  } catch (e) { $('#main').replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  // v0.2 까지 브라우저에만 두던 「어둡게」를 설정(분위기)으로 옮긴다(한 번)
  try {
    if (localStorage.getItem('theme') === 'dark' && S.settings.look?.mode !== 'dark') await saveSettings({ look: { mode: 'dark' } });
    localStorage.removeItem('theme');
  } catch { /* 그대로 */ }
  applySettings();
  if (!location.hash) history.replaceState(null, '', '#/today');
  booted = true;
  LineFit.start();
  route();
}
window.addEventListener('DOMContentLoaded', boot);
