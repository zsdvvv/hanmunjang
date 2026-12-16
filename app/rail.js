/* 한 문장씩 — 오른쪽 칸(v0.5)
   모든 화면의 오른쪽에 「이전 학습 자료」와 「다시 볼 학습 내용」(3일 전 · 7일 전 …에 공부한 것)을 둔다.
   - 칸 오른쪽 위 설정표: 어느 화면에 보일지 · 상자 순서 · 보이기 · 높이 · 칸 너비 · 다시 볼 날
   - 상자 머리를 끌면 순서가, 상자 아래 손잡이를 끌면 높이가, 칸 왼쪽 가장자리를 끌면 너비가 바뀐다.
   - 값은 서버 설정의 rail · recallDays 에 저장한다(백업에도 들어간다).
   「지난 학습 다시 보기」 화면(#/day/<날짜>)도 여기에 있다. */

const RAIL_PAGES = [['today', '오늘'], ['articles', LX('프랑스 기사 보기')], ['import', '문장 가져오기'], ['library', '내 글'], ['doc', '글 읽기'], ['conj', '동사 활용'],
  ['map', '학습 지도'], ['notebook', '기억 노트'], ['review', '복습'], ['day', '지난 학습 다시 보기'], ['print', '학습 내용 인쇄'], ['checklist', '학습 체크리스트'],
  ['stats', '통계'], ['backup', '백업 · 불러오기'], ['settings', '설정'], ['stamps', '도장']];
const RAIL_BOX = {
  past: ['clock', '이전 학습 자료', '마지막으로 공부한 순서로 본 내 글 — 누르면 이어서 읽습니다'],
  recall: ['history', '다시 볼 학습 내용', '며칠 전에 공부한 문장 · 단어 · 문법을 다시 보라고 알려 줍니다'],
};
const RAIL_DEF = { on: true, off: [], order: ['past', 'recall'], hide: [], h: { past: 0, recall: 0 }, w: 300 };
const RAIL = { page: 'today', docs: null, recall: null, seq: 0, timer: null };

function railCfg() { const r = S.settings.rail || {}; return Object.assign({}, RAIL_DEF, r, { h: Object.assign({}, RAIL_DEF.h, r.h) }); }
const railNarrow = () => window.matchMedia('(max-width: 1100px)').matches;
function railVisible() { const c = railCfg(); return !!c.on && !c.off.includes(RAIL.page); }

// 화면이 바뀔 때마다(app.js 의 route)
function railRoute(name) {
  RAIL.page = name;
  $('#app').classList.remove('rail-open');
  railFrame();
  if (railVisible()) railLoad();
}

function railFrame() {
  const app = $('#app'), rail = $('#rail'); if (!rail) return;
  const c = railCfg(), vis = railVisible();
  app.classList.toggle('rail-on', vis);
  app.style.setProperty('--rail-w', c.w + 'px');
  railTab(vis);
  if (!vis) { rail.replaceChildren(); return; }
  const boxes = h('div', { class: 'rail-boxes' });
  for (const k of c.order) if (RAIL_BOX[k] && !c.hide.includes(k)) boxes.append(railBox(k, c));
  if (!boxes.children.length) boxes.append(h('div', { class: 'past-empty' }, '보이는 상자가 없습니다. 오른쪽 위 설정표에서 켜세요.'));
  rail.replaceChildren(
    h('div', { class: 'rail-edge', tip: '끌어서 칸 너비 바꾸기', onpointerdown: railDragWidth }),
    h('div', { class: 'rail-top' }, h('b', {}, '학습한 내용'), h('span', { class: 'spacer' }),
      h('button', { class: 'icon-btn', id: 'railGear', tip: '오른쪽 칸 설정 — 어느 화면에 보일지 · 상자 순서와 크기 · 다시 볼 날', onclick: railSettingsOpen }, ic('settings')),
      h('button', { class: 'icon-btn', id: 'railHide', tip: '이 화면에서는 오른쪽 칸 숨기기 — 오른쪽 위 [학습한 내용] 단추로 다시 엽니다', onclick: railHideHere }, ic('close'))),
    boxes);
}

function railBox(k, c) {
  const [icon, title, tip] = RAIL_BOX[k];
  const hh = c.h[k] || 0;
  const body = h('div', { class: 'rbox-body' });
  const extra = h('div', { class: 'rbox-extra' });
  const head = h('header', { class: 'rbox-head' },
    h('span', { class: 'grip', tip: '끌어서 상자 순서 바꾸기' }, ic('grip')), ic(icon), h('b', { tip }, title), h('span', { class: 'spacer' }), extra);
  const size = h('div', { class: 'rbox-size', tip: '끌어서 상자 높이 바꾸기 · 두 번 누르면 내용에 맞춤' }, h('i'));
  const box = h('section', { class: 'rbox rbox-' + k + (hh ? ' fixed' : ''), 'data-k': k }, head, body, size);
  if (hh) body.style.height = hh + 'px';
  railDragOrder(box, head);
  railDragHeight(box, body, size, k);
  railFill(k, body, extra);
  return box;
}

function railFill(k, body, extra) {
  if (k === 'past') {
    const tabs = h('div', { class: 'seg' }); extra.replaceChildren(tabs);
    if (!RAIL.docs) { body.replaceChildren(h('div', { class: 'past-empty' }, '불러오는 중…')); return; }
    pastPanel(body, RAIL.docs, S.settings.level || 'B1', tabs);   // pages.js
  } else if (k === 'recall') railRecall(body, extra);
}
function railDraw() { $$('#rail .rbox').forEach((box) => railFill(box.dataset.k, $('.rbox-body', box), $('.rbox-extra', box))); }
async function railLoad() {
  const seq = ++RAIL.seq;
  try {
    const [docs, recall] = await Promise.all([api.get('/api/docs'), api.get('/api/recall')]);
    if (seq !== RAIL.seq) return;
    RAIL.docs = docs; RAIL.recall = recall;
  } catch { return; }
  railDraw();
}
// 글에서 문장을 체크하는 등 내용이 바뀐 뒤 잠깐 있다가 새로 읽는다
function railSoon(ms = 900) { clearTimeout(RAIL.timer); RAIL.timer = setTimeout(() => { if (railVisible()) railLoad(); }, ms); }

// ---------- 다시 볼 학습 내용 ----------
function railRecall(body, extra) {
  const r = RAIL.recall;
  extra.replaceChildren();
  if (!r) { body.replaceChildren(h('div', { class: 'past-empty' }, '불러오는 중…')); return; }
  if (!r.days.length) {
    body.replaceChildren(h('div', { class: 'past-empty' }, '다시 볼 날을 정하지 않았습니다. ', h('a', { href: 'javascript:void 0', tip: '오른쪽 칸 설정을 엽니다', onclick: railSettingsOpen }, '설정표에서 고르기'), ' (예: 3일 전 · 7일 전)'));
    return;
  }
  const left = r.days.filter((d) => d.total && !d.seen).length;
  if (left) extra.append(h('span', { class: 'rc-left', tip: '아직 다시 보지 않은 날 수' }, left));
  body.replaceChildren(h('div', { class: 'rc-list' }, r.days.map(recallCard)),
    h('a', { class: 'past-all small', href: 'javascript:void 0', tip: '며칠 전 것을 다시 볼지 바꿉니다(예: 1일 · 3일 · 7일 · 14일 · 30일 전)', onclick: railSettingsOpen }, '다시 볼 날 바꾸기'));
}
function recallCard(d) {
  const none = !d.total;
  const cnt = (t, n) => (n ? h('span', {}, t + ' ', h('b', {}, n)) : null);
  return h('div', { class: 'rc' + (d.seen ? ' seen' : '') + (none ? ' none' : ''), 'data-date': d.date, 'data-n': d.n },
    h('div', { class: 'rc-top' },
      h('span', { class: 'rc-n' }, `${d.n}일 전`), h('span', { class: 'rc-date' }, d.label), h('span', { class: 'spacer' }),
      none ? null : h('button', { class: 'rc-ck' + (d.seen ? ' on' : ''), tip: d.seen ? '다시 봤다고 표시했습니다 — 눌러서 지우기' : '다시 봤으면 눌러서 표시', onclick: () => recallMark(d.date, !d.seen) }, ic('check'))),
    none ? h('div', { class: 'rc-none' }, '이날은 공부한 기록이 없습니다.') : [
      h('div', { class: 'rc-counts' }, cnt('문장', d.sentences), cnt('단어', d.words), cnt('문법', d.grammar)),
      d.docs.length ? h('div', { class: 'rc-docs' },
        d.docs.slice(0, 2).map((g) => h('a', { href: `#/doc/${g.id}/${g.i}`, lang: 'fr', tip: `이 글에서 ${g.n}문장 — 눌러서 그 문장으로` }, g.title)),
        d.docs.length > 2 ? h('span', { class: 'muted' }, `외 ${d.docs.length - 2}편`) : null) : null,
      h('a', { class: 'btn sm' + (d.seen ? '' : ' primary'), href: '#/day/' + d.date, tip: '그날 공부한 문장 · 단어 · 문법을 한 화면에서 다시 봅니다' }, ic('history'), d.seen ? '한 번 더 보기' : '다시 보기')]);
}
async function recallMark(date, seen) {
  try { const r = await api.post('/api/recall', { date, seen }); RAIL.recall = r.state; railDraw(); return r; }
  catch (e) { toast(e.message, 'err'); return null; }
}

// ---------- 끌어서 옮기기 · 크기 바꾸기 ----------
// 끄는 동안의 움직임은 창 전체에서 받는다(상자를 옮기면 붙잡은 것이 풀리므로, 머리에만 달면 놓는 순간을 놓친다)
function railTrack(onMove, onEnd) {
  const app = $('#app');
  const opt = true;
  const move = (ev) => onMove(ev);
  const up = (ev) => {
    window.removeEventListener('pointermove', move, opt);
    window.removeEventListener('pointerup', up, opt);
    window.removeEventListener('pointercancel', up, opt);
    app.classList.remove('rail-busy');
    onEnd(ev);
  };
  app.classList.add('rail-busy');   // 글자 고르기 · 미리 보기 틀이 움직임을 가로채지 않게
  window.addEventListener('pointermove', move, opt);
  window.addEventListener('pointerup', up, opt);
  window.addEventListener('pointercancel', up, opt);
}
function railDragOrder(box, head) {
  head.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button, a, input')) return;
    e.preventDefault();
    const wrap = box.parentNode, y0 = e.clientY; let moved = false;
    box.classList.add('drag');
    railTrack((ev) => {
      if (Math.abs(ev.clientY - y0) > 4) moved = true;
      for (const s of [...wrap.children]) {
        if (s === box || !s.classList.contains('rbox')) continue;
        const r = s.getBoundingClientRect(); const mid = r.top + r.height / 2;
        const after = !!(box.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);   // s 가 box 보다 아래에 있음
        if (after && ev.clientY > mid) { s.after(box); break; }
        if (!after && ev.clientY < mid) { s.before(box); break; }
      }
    }, () => {
      box.classList.remove('drag');
      if (!moved) return;
      const shown = $$('.rbox', wrap).map((x) => x.dataset.k);
      saveSettings({ rail: { order: [...shown, ...railCfg().order.filter((k) => !shown.includes(k))] } });
    });
  });
}
function railDragHeight(box, body, grip, k) {
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const y0 = e.clientY, h0 = Math.round(body.getBoundingClientRect().height); let hh = h0;
    box.classList.add('sizing');
    railTrack((ev) => { hh = Math.round(Math.max(100, Math.min(1400, h0 + ev.clientY - y0))); box.classList.add('fixed'); body.style.height = hh + 'px'; }, () => {
      box.classList.remove('sizing');
      if (Math.abs(hh - h0) >= 2) saveSettings({ rail: { h: { [k]: hh } } });
    });
  });
  grip.addEventListener('dblclick', () => { body.style.height = ''; box.classList.remove('fixed'); saveSettings({ rail: { h: { [k]: 0 } } }); });
}
function railDragWidth(e) {
  if (e.button !== 0) return;
  e.preventDefault();
  const app = $('#app'), x0 = e.clientX, w0 = railCfg().w; let w = w0;
  app.classList.add('rail-sizing');
  railTrack((ev) => { w = Math.round(Math.max(220, Math.min(520, w0 + x0 - ev.clientX))); app.style.setProperty('--rail-w', w + 'px'); }, () => {
    app.classList.remove('rail-sizing');
    if (w !== w0) saveSettings({ rail: { w } });
  });
}

// ---------- 숨기기 · 다시 열기 ----------
function railTab(vis) {
  let b = $('#railTab');
  if (!b) { b = h('button', { id: 'railTab', class: 'no-print', onclick: railTabClick }, ic('panel'), h('span', {}, '학습한 내용')); document.body.append(b); }
  b.classList.toggle('off', !vis);
  b.dataset.tip = vis ? '학습한 내용(이전 학습 자료 · 다시 볼 학습 내용) 열기' : '오른쪽 칸(학습한 내용)을 이 화면에 다시 보이기';
}
async function railTabClick() {
  if (!railVisible()) {
    await saveSettings({ rail: { on: true, off: railCfg().off.filter((p) => p !== RAIL.page) } });
    railFrame(); railLoad();
    if (railNarrow()) $('#app').classList.add('rail-open');
    return;
  }
  $('#app').classList.toggle('rail-open');
}
async function railHideHere() {
  if (railNarrow()) { $('#app').classList.remove('rail-open'); return; }
  await saveSettings({ rail: { off: [...new Set([...railCfg().off, RAIL.page])] } });
  railFrame();
  toast('이 화면에서는 오른쪽 칸을 숨겼습니다. 오른쪽 위 [학습한 내용] 단추로 다시 엽니다.');
}

// ---------- 설정(칸 오른쪽 위 설정표 · 설정 화면에서 같은 것을 씀) ----------
function railPanel() {
  const wrap = h('div', { class: 'rail-set' });
  const draw = () => {
    const c = railCfg(); const days = S.settings.recallDays || [];
    const set = async (patch, reload) => { await saveSettings(patch); railFrame(); if (reload && railVisible()) railLoad(); draw(); };
    const off = new Set(c.off);
    const pages = h('div', { class: 'chips' }, RAIL_PAGES.map(([k, t]) => h('button', { class: off.has(k) ? '' : 'on', 'data-p': k, tip: off.has(k) ? `「${t}」 화면에 오른쪽 칸 보이기` : `「${t}」 화면에서 오른쪽 칸 숨기기`, onclick: () => {
      const nx = new Set(c.off); nx.has(k) ? nx.delete(k) : nx.add(k); set({ rail: { off: [...nx] } });
    } }, t)));
    const boxRows = c.order.filter((k) => RAIL_BOX[k]).map((k, n, arr) => {
      const hh = c.h[k] || 0;
      const lab = h('span', { class: 'rs-v' }, hh ? hh + 'px' : '내용에 맞춤');
      const live = (v) => { const b = $(`#rail .rbox-${k}`); if (!b) return; b.classList.toggle('fixed', !!v); $('.rbox-body', b).style.height = v ? v + 'px' : ''; };
      const val = (e) => (+e.target.value <= 80 ? 0 : +e.target.value);
      const swap = (d) => { const o = [...c.order]; const i = o.indexOf(k); [o[i], o[i + d]] = [o[i + d], o[i]]; set({ rail: { order: o } }); };
      return h('div', { class: 'rs-box', 'data-k': k },
        h('b', {}, ic(RAIL_BOX[k][0]), RAIL_BOX[k][1]),
        h('button', { class: 'icon-btn', disabled: n === 0, tip: '위로 옮기기', onclick: () => swap(-1) }, ic('up')),
        h('button', { class: 'icon-btn down', disabled: n === arr.length - 1, tip: '아래로 옮기기', onclick: () => swap(1) }, ic('up')),
        h('label', { class: 'switch', tip: '이 상자를 오른쪽 칸에 보이기 / 숨기기' }, h('input', { type: 'checkbox', checked: !c.hide.includes(k), onchange: (e) => set({ rail: { hide: e.target.checked ? c.hide.filter((x) => x !== k) : [...c.hide, k] } }) }), h('i'), '보이기'),
        h('span', { class: 'rs-h' }, '높이',
          h('input', { type: 'range', min: 80, max: 900, step: 20, value: hh || 80, tip: '상자 높이 — 맨 왼쪽은 내용에 맞춤. 상자 아래 손잡이를 끌어도 됩니다',
            oninput: (e) => { const v = val(e); lab.textContent = v ? v + 'px' : '내용에 맞춤'; live(v); }, onchange: (e) => saveSettings({ rail: { h: { [k]: val(e) } } }) }), lab));
    });
    const wLab = h('span', { class: 'rs-v' }, c.w + 'px');
    const dayChip = (n) => h('button', { class: days.includes(n) ? 'on' : '', 'data-n': n, tip: days.includes(n) ? `${n}일 전 것은 그만 알리기` : `${n}일 전에 공부한 것을 다시 보라고 알리기`, onclick: () => {
      const nx = days.includes(n) ? days.filter((x) => x !== n) : [...days, n];
      if (nx.length > 6) { toast('다시 볼 날은 6개까지 둘 수 있습니다.', 'err'); return; }
      set({ recallDays: nx }, true);
    } }, `${n}일 전`);
    const preset = [1, 2, 3, 5, 7, 10, 14, 21, 30];
    const numIn = h('input', { class: 'in', type: 'number', min: 1, max: 365, placeholder: '직접', style: { width: '84px' }, tip: '1~365 사이의 날 수를 적고 [더하기]' });
    const addDay = () => {
      const n = Math.round(+numIn.value);
      if (!(n >= 1 && n <= 365)) { toast('1~365 사이의 수를 적어 주세요.', 'err'); return; }
      if (days.includes(n)) { toast(`${n}일 전은 이미 있습니다.`); return; }
      if (days.length >= 6) { toast('다시 볼 날은 6개까지 둘 수 있습니다.', 'err'); return; }
      set({ recallDays: [...days, n] }, true);
    };
    numIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addDay(); });
    wrap.replaceChildren(
      h('div', { class: 'row' }, h('label', { class: 'switch', tip: '끄면 어느 화면에서도 오른쪽 칸이 보이지 않습니다. 오른쪽 위 [학습한 내용] 단추로 다시 켭니다' },
        h('input', { type: 'checkbox', id: 'railOn', checked: c.on, onchange: (e) => set({ rail: { on: e.target.checked } }, true) }), h('i'), '오른쪽 칸 쓰기'),
        h('span', { class: 'muted small' }, '이전 학습 자료와 다시 볼 학습 내용을 화면 오른쪽에 둡니다.')),
      h('div', { class: 'rs-k' }, '보일 화면', h('button', { class: 'btn sm ghost', tip: '모든 화면에 보이기', onclick: () => set({ rail: { off: [] } }) }, '모두 켜기')),
      pages,
      h('div', { class: 'rs-k' }, '상자 순서 · 크기', h('span', { class: 'muted small' }, '상자 머리를 끌어 옮기고, 아래 손잡이를 끌어 높이를 바꿀 수도 있습니다.')),
      ...boxRows,
      h('div', { class: 'rs-box' }, h('b', {}, ic('panel'), '칸 너비'),
        h('span', { class: 'rs-h' }, h('input', { type: 'range', min: 220, max: 520, step: 10, value: c.w, tip: '오른쪽 칸의 너비 — 칸 왼쪽 가장자리를 끌어도 됩니다',
          oninput: (e) => { wLab.textContent = e.target.value + 'px'; $('#app').style.setProperty('--rail-w', e.target.value + 'px'); }, onchange: (e) => saveSettings({ rail: { w: +e.target.value } }) }), wLab)),
      h('div', { class: 'rs-k' }, '다시 볼 날', h('span', { class: 'muted small' }, `지금: ${days.length ? days.map((n) => n + '일 전').join(' · ') : '없음'} (6개까지)`)),
      h('div', { class: 'chips', id: 'recallDays' }, [...new Set([...preset, ...days])].sort((a, b) => a - b).map(dayChip)),
      h('div', { class: 'row', style: { marginTop: '8px' } }, numIn, h('span', { class: 'muted small' }, '일 전'), h('button', { class: 'btn sm', tip: '적은 날 수를 다시 볼 날에 더합니다', onclick: addDay }, ic('plus'), '더하기'),
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm ghost', tip: '오른쪽 칸을 처음 모양으로(모든 화면 · 이전 학습 자료 위 · 너비 300 · 3일 전과 7일 전)', onclick: () => set({ rail: JSON.parse(JSON.stringify(RAIL_DEF)), recallDays: [3, 7] }, true) }, ic('undo'), '처음 값으로')));
  };
  draw();
  return wrap;
}
function railSettingsOpen() {
  let close = () => {};
  const card = h('div', { class: 'rail-modal' },
    h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, '오른쪽 칸 설정'), h('span', { class: 'spacer' }), h('button', { class: 'icon-btn', tip: '닫기 (Esc)', onclick: () => close() }, ic('close'))),
    h('p', { class: 'muted small', style: { margin: '4px 0 14px' } }, '바꾸는 즉시 오른쪽 칸에 적용되고 저장됩니다.'),
    railPanel());
  close = modal(card);
}

// ---------- 지난 학습 다시 보기 (#/day/<날짜>) ----------
const dayBack = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE'); };
const dayShift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
PAGES.day = async (date) => {
  const today = todayStr();
  if (!/^\d{4}-\d\d-\d\d$/.test(date || '') || date > today) date = dayBack((S.settings.recallDays || [3])[0] || 3);
  const d = await api.get('/api/day?date=' + date);
  const HIDE = 'hm.dayHide';
  let veil = localStorage.getItem(HIDE) !== '0';
  const page = h('div', { class: 'page day' + (veil ? ' veil' : '') });
  const ago = d.ago;
  const total = d.sentences + d.words.length + d.grammar.length;
  page.append(h('h1', { class: 'pt' }, ago === 0 ? '오늘 공부한 것' : ago > 0 ? `${ago}일 전 공부 다시 보기` : '지난 학습 다시 보기'),
    h('p', { class: 'lead' }, `${d.label} · `, total ? `문장 ${d.sentences} · 단어 ${d.words.length} · 문법 ${d.grammar.length}` : '공부한 기록이 없는 날입니다.',
      d.seen ? h('span', { class: 'chip ok', style: { marginLeft: '8px' }, tip: '이날 것은 다시 봤다고 표시했습니다' }, '다시 봄') : null));

  // 날 고르기
  const days = S.settings.recallDays || [];
  const dateIn = h('input', { class: 'in', type: 'date', value: date, max: today, tip: '다시 볼 날을 직접 고릅니다', onchange: (e) => { if (e.target.value) location.hash = '#/day/' + e.target.value; } });
  page.append(h('div', { class: 'row day-pick no-print' },
    h('div', { class: 'chips' }, days.map((n) => h('a', { class: 'dchip' + (dayBack(n) === date ? ' on' : ''), href: '#/day/' + dayBack(n), tip: `${n}일 전에 공부한 것` }, `${n}일 전`))),
    h('span', { class: 'spacer' }),
    h('a', { class: 'icon-btn', href: '#/day/' + dayShift(date, -1), tip: '하루 앞 날' }, ic('chev', 'i flip')),
    dateIn,
    date < today ? h('a', { class: 'icon-btn', href: '#/day/' + dayShift(date, 1), tip: '하루 뒤 날' }, ic('chev')) : h('span', { class: 'icon-btn', style: { opacity: '.25' } }, ic('chev'))));
  if (!total) {
    page.append(h('div', { class: 'sheet empty' }, '이날은 끝낸 문장도, 확인하거나 기억한 단어 · 문법도 없습니다. 위에서 다른 날을 골라 보세요.'));
    $('#main').replaceChildren(page);
    return;
  }

  const ko = (t, en) => (t || en ? h('div', { class: 'dy-ko', tip: '눌러서 뜻 보기 / 가리기', onclick: (e) => e.currentTarget.classList.toggle('show') }, t || en) : null);
  page.append(h('div', { class: 'toolbar no-print' },
    h('label', { class: 'switch', tip: '뜻(번역)을 가려 두고, 먼저 떠올려 본 뒤 눌러서 확인합니다' }, h('input', { type: 'checkbox', id: 'dayVeil', checked: veil, onchange: (e) => { veil = e.target.checked; localStorage.setItem(HIDE, veil ? '1' : '0'); page.classList.toggle('veil', veil); $$('.dy-ko.show', page).forEach((x) => x.classList.remove('show')); } }), h('i'), '뜻 가리기'),
    h('span', { class: 'muted small' }, '뜻을 떠올려 본 뒤 눌러서 확인해 보세요.'),
    h('span', { class: 'spacer' }),
    h('a', { class: 'btn sm', href: '#/review', tip: '복습 카드(받아쓰기 · 빈칸)로 갑니다' }, ic('review'), '복습 카드')));

  const sentRowDay = (e, n) => h('div', { class: 'dy-row' },
    h('span', { class: 'num' }, String(n + 1).padStart(2, '0')),
    h('div', {}, h('div', { class: 'dy-fr', lang: 'fr' }, e.fr), ko(e.ko, e.en)),
    h('button', { class: 'icon-btn', tip: '듣기', onclick: () => TTS.speak(e.fr) }, ic('volume')));
  if (d.docs.length || d.loose.length) page.append(h('h2', {}, `끝낸 문장 ${d.sentences}`));
  for (const g of d.docs) {
    page.append(h('div', { class: 'sheet dy-sheet' },
      h('div', { class: 'dy-head' }, h('a', { href: `#/doc/${g.id}/${g.i}`, lang: 'fr', tip: '이 글의 그 문장으로 갑니다' }, g.title), h('span', { class: 'muted small nw' }, `${g.items.length}문장`)),
      g.items.map(sentRowDay)));
  }
  if (d.loose.length) page.append(h('div', { class: 'sheet dy-sheet' }, h('div', { class: 'dy-head' }, h('b', {}, '기억 노트에 담은 문장')), d.loose.map(sentRowDay)));

  if (d.words.length) {
    page.append(h('h2', {}, `단어 ${d.words.length}`), h('div', { class: 'sheet dy-sheet' }, d.words.map((w) => h('div', { class: 'dy-row w' },
      h('div', {}, h('span', { class: 'dy-lem', lang: 'fr', tip: '발음 · 활용 보기', onclick: () => openWord(w.lemma, w, { sentence: w.example, sentenceKo: w.exampleKo }) }, w.lemma),
        w.pos ? h('span', { class: 'chip' + (w.pos === 'verbe' ? ' v' : '') }, POS_KO[w.pos] || w.pos) : null,
        w.gender === 'm' ? h('span', { class: 'chip m' }, 'm.') : w.gender === 'f' ? h('span', { class: 'chip f' }, 'f.') : null,
        w.marks ? h('span', { class: 'muted small', tip: '기억 노트에서 채운 복습 칸' }, `복습 ${w.marks}/10`) : null),
      h('div', {}, ko(w.ko, w.en), w.example ? h('div', { class: 'dy-ex', lang: 'fr' }, w.example) : null),
      h('button', { class: 'icon-btn', tip: '듣기', onclick: () => TTS.speak(w.lemma) }, ic('volume'))))));
  }
  if (d.grammar.length) {
    page.append(h('h2', {}, `문법 ${d.grammar.length}`), h('div', { class: 'sheet dy-sheet' }, d.grammar.map((g) => h('div', { class: 'dy-row g' },
      h('div', {}, h('b', {}, g.ko || g.fr), g.fr && g.ko ? h('span', { class: 'dy-gfr', lang: 'fr' }, g.fr) : null, g.level ? h('span', { class: 'chip lv' }, g.level === 'C1' ? 'C1·C2' : g.level) : null),
      h('div', {}, g.explain ? ko(g.explain) : null, g.example ? h('div', { class: 'dy-ex', lang: 'fr' }, g.example) : null)))));
  }

  page.append(h('div', { class: 'row day-end no-print' },
    d.seen ? h('button', { class: 'btn', id: 'dayUnseen', tip: '다시 봤다는 표시를 지웁니다', onclick: async () => { if (await recallMark(date, false)) PAGES.day(date); } }, ic('undo'), '다시 봄 표시 지우기')
      : h('button', { class: 'btn primary xl', id: 'daySeen', tip: '오른쪽 칸의 이날 상자에 「다시 봄」으로 표시합니다', onclick: async () => { if (await recallMark(date, true)) { toast(`${d.label} 것을 다시 봤다고 표시했습니다.`); PAGES.day(date); } } }, ic('check'), '다 봤습니다'),
    h('a', { class: 'btn ghost', href: `#/print`, tip: '공부한 문장 · 단어 · 문법을 기간별로 인쇄하거나 파일로 만듭니다' }, ic('print'), '학습 내용 인쇄')));
  $('#main').replaceChildren(page);
};
