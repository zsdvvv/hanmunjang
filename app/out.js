/* 한 문장씩 — 출력 · 백업 화면(v0.5)
   - 학습 내용 인쇄(#/print): 문장 · 단어 · 문법을 기간별로 골라 인쇄하거나 PDF · 엑셀 · Word · 한글 파일로 만든다. 오른쪽 복습 10칸은 넣거나 뺄 수 있다.
   - 학습 체크리스트(#/checklist): 하루 · 한 주 · 한 달 체크리스트를 공부 기록에서 자동으로 만든다.
   - 백업 · 불러오기(#/backup): 공부 기록 · 기억 노트 · 설정을 파일로 남기고, 그 파일로 다시 불러온다.
   고르는 즉시 미리 보기가 바뀌고, 만든 파일은 「출력」 폴더의 날짜-시간 폴더에 같은 이름의 설정 파일(.json)과 함께 저장된다. */

const OUT_DEF = {
  learn: { kind: 'all', period: 'all', src: 'both', order: 'old', boxes: true, filled: true, mean: true, date: true },
  check: { span: 'day', when: 'this' },
};
function outLoad(what) {
  try { return Object.assign({}, OUT_DEF[what], JSON.parse(localStorage.getItem('hm.out.' + what) || '{}')); } catch { return Object.assign({}, OUT_DEF[what]); }
}
function outSave(what, o) { try { localStorage.setItem('hm.out.' + what, JSON.stringify(o)); } catch { /* 저장 못 해도 그대로 */ } }
const outQuery = (what, o) => new URLSearchParams(Object.entries(Object.assign({ what }, o)).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)])).toString();
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

function optRow(label, opts, cur, pick) {
  return h('div', { class: 'opt-row', 'data-opt': label }, h('span', { class: 'opt-k' }, label),
    h('div', { class: 'chips' }, opts.map(([v, t, tip]) => h('button', { class: String(v) === String(cur) ? 'on' : '', 'data-v': v, tip, onclick: () => pick(v) }, t))));
}

// 미리 보기 · 만들기 단추 · 최근에 만든 파일 · 지금 설정(화면 아래)
function outShell(page, what, getOpts, describe) {
  const info = h('div', { class: 'out-info' });
  const frame = h('iframe', { class: 'out-frame', title: '미리 보기' });
  const made = h('div', { class: 'out-made' });
  const recent = h('div', { class: 'list out-recent' });
  const setLine = h('div', { class: 'out-set' });
  let openAfter = localStorage.getItem('hm.out.open') !== '0';
  let folder = '';
  const fmtBtn = (fmt, label, icon, tip) => h('button', { class: 'btn', 'data-fmt': fmt, tip, onclick: (e) => make(fmt, e.currentTarget) }, ic(icon), label);
  const pdfBtn = fmtBtn('pdf', 'PDF', 'file', 'A4 PDF 파일로 만듭니다(미리 보기와 같은 모양)');
  const bar = h('div', { class: 'out-bar no-print' },
    h('button', { class: 'btn primary', id: 'outPrint', tip: '아래 미리 보기를 그대로 프린터로 보냅니다(A4 세로)', onclick: () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { toast('미리 보기를 아직 불러오는 중입니다.', 'err'); }
    } }, ic('print'), '인쇄'),
    pdfBtn,
    fmtBtn('xlsx', '엑셀', 'table', '엑셀 파일(.xlsx)로 만듭니다 — 문장 · 단어 · 문법이 시트 하나씩'),
    fmtBtn('docx', 'Word', 'file', 'Word 파일(.docx)로 만듭니다'),
    fmtBtn('hwpx', '한글', 'file', '한글 파일(.hwpx)로 만듭니다'),
    h('span', { class: 'spacer' }),
    false && h('label', { class: 'switch', tip: '파일을 만든 뒤 그 파일을 바로 엽니다(엑셀 · Word · 한글 · PDF 보기 프로그램)' },
      h('input', { type: 'checkbox', id: 'outOpen', checked: openAfter, onchange: (e) => { openAfter = e.target.checked; localStorage.setItem('hm.out.open', openAfter ? '1' : '0'); } }), h('i'), '만든 뒤 바로 열기'));
  page.append(h('div', { class: 'sheet out-act' }, info, bar, made),
    h('h2', {}, '미리 보기'), h('div', { class: 'out-wrap' }, frame),
    h('h2', { class: 'no-print' }, '최근에 만든 파일'), h('div', { class: 'sheet no-print', style: { padding: '6px 0' } }, recent),
    setLine);

  const openFile = (stamp, file, isFolder) => api.post('/api/open', isFolder ? { stamp, folder: true } : { stamp, file }).catch((e) => toast(e.message, 'err'));
  const fileActs = (x) => h('div', { class: 'row' },
    h('a', { class: 'btn sm ghost', href: '#', onclick: (e) => { e.preventDefault(); DEMO.download(`/out/file/${x.stamp}/${encodeURIComponent(x.file)}?lang=${LC}`, x.file); }, tip: '브라우저의 내려받기 폴더로 한 벌 더 받습니다' }, ic('download'), '내려받기'));
  async function loadRecent() {
    let r; try { r = await api.get('/api/outs'); } catch { return; }
    folder = r.folder || folder;
    if (!r.items.length) { recent.replaceChildren(h('div', { class: 'empty', style: { padding: '26px 20px' } }, '아직 만든 파일이 없습니다. 위에서 PDF · 엑셀 · Word · 한글 가운데 하나를 눌러 보세요.')); }
    else recent.replaceChildren(...r.items.map((x) => h('div', { class: 'item' },
      h('div', {}, h('div', { class: 'ttl', style: { cursor: 'default' } }, h('span', { class: 'chip acc' }, x.format), ' ', x.file),
        h('div', { class: 'sub' }, h('span', {}, String(x.made || '').replace('T', ' ').slice(0, 16)), h('span', {}, kb(x.size)), x.sub ? h('span', {}, x.sub) : null)),
      fileActs(x))));
    drawSet();
  }
  function drawSet() {
    setLine.replaceChildren(h('b', {}, '지금 설정'), ' ', describe(getOpts()), ...(folder && false ? [h('br'), '저장 폴더 ', h('code', {}, folder), ' 안의 날짜-시간 폴더 · 파일마다 같은 이름의 설정 파일(.json)을 함께 둡니다.'] : []));
  }
  async function refresh() {
    const o = getOpts(); const q = outQuery(what, o);
    DEMO.frame(frame, `/out/view?lang=${LC}&` + q);
    drawSet();
    try {
      const r = await api.get('/api/out/info?' + q);
      folder = r.folder || folder;
      info.replaceChildren(h('b', { class: 'out-title' }, r.title), h('span', { class: 'muted small' }, r.sub),
        h('span', { class: 'out-n', tip: '표에 들어가는 줄 수' }, r.rows ? `${r.rows}줄` : '내용 없음'));
      pdfBtn.disabled = !r.pdf;
      if (!r.pdf) pdfBtn.dataset.tip = 'PDF 를 만들 Edge 나 Chrome 을 찾지 못했습니다. [인쇄]를 눌러 「PDF 로 저장」을 고르세요.';
      drawSet();
    } catch (e) { info.replaceChildren(h('span', { class: 'warn-line' }, e.message)); }
  }
  async function make(fmt, btn) {
    busy(btn, true);
    try {
      const r = await api.post('/api/out', Object.assign({ what, fmt }, getOpts()));
      made.replaceChildren(h('div', { class: 'out-done' }, h('span', { class: 'chip ok' }, '만들었습니다'), h('b', {}, r.file), h('span', { class: 'muted small' }, kb(r.size)), h('span', { class: 'spacer' }), fileActs(r)),
        h('div', { class: 'muted small' }, '저장한 곳 ', h('code', {}, r.folder)));
      if (openAfter) openFile(r.stamp, r.file);
      loadRecent();
    } catch (e) { toast(e.message, 'err', 6000); }
    finally { busy(btn, false); }
  }
  loadRecent();
  return refresh;
}

// ---------- 학습 내용 인쇄 ----------
const KIND_T = [['all', '모두', '문장 · 단어 · 문법을 모두'], ['sentences', '문장', '문장만'], ['words', '단어', '단어만'], ['grammar', '문법', '문법만']];
const PERIOD_T = [['all', '모두', '처음부터 지금까지'], ['7', '최근 1주일', '오늘을 넣어 지난 7일'], ['30', '최근 1달', '오늘을 넣어 지난 30일'], ['90', '최근 3개월', '지난 90일'], ['180', '최근 6개월', '지난 180일'], ['365', '최근 1년', '지난 365일']];
const SRC_T = [['both', '기억 노트 + 글에서 체크한 것', '기억하기로 모은 것과, 글에서 끝냈다고 체크한 문장 · ✓ 한 단어 · 문법을 함께'], ['note', '기억 노트만', '기억하기로 모은 문장 · 단어 · 문법만'], ['done', '글에서 체크한 것만', '글에서 끝낸 문장과 ✓ 한 단어 · 문법만']];
const ORDER_T = [['old', '오래된 것부터', '먼저 공부한 것이 위에'], ['new', '새것부터', '최근에 공부한 것이 위에']];
PAGES.print = async () => {
  const o = outLoad('learn');
  const page = h('div', { class: 'page out' });
  page.append(h('h1', { class: 'pt' }, '학습 내용 인쇄'),
    h('p', { class: 'lead' }, '공부한 문장 · 단어 · 문법을 골라 종이로 뽑거나 파일로 만듭니다. 고르는 즉시 아래 미리 보기가 바뀝니다.'));
  const opts = h('div', { class: 'sheet out-opts no-print' });
  page.append(opts);
  let refresh = () => {};
  const sw = (key, label, tip, disabled) => h('label', { class: 'switch' + (disabled ? ' dim' : ''), tip },
    h('input', { type: 'checkbox', 'data-k': key, checked: o[key], disabled, onchange: (e) => { o[key] = e.target.checked; changed(); } }), h('i'), label);
  const drawOpts = () => opts.replaceChildren(
    optRow('무엇을', KIND_T, o.kind, (v) => { o.kind = v; changed(); }),
    optRow('기간', PERIOD_T, o.period, (v) => { o.period = v; changed(); }),
    optRow('어디서', SRC_T, o.src, (v) => { o.src = v; changed(); }),
    optRow('차례', ORDER_T, o.order, (v) => { o.order = v; changed(); }),
    h('div', { class: 'opt-row', 'data-opt': '넣을 칸' }, h('span', { class: 'opt-k' }, '넣을 칸'), h('div', { class: 'row sw-row' },
      sw('boxes', '복습 10칸', '줄마다 오른쪽에 작은 칸 10개를 넣습니다 — 복습할 때마다 한 칸씩 손으로 체크'),
      sw('filled', '이미 채운 칸은 칠해서', '기억 노트에서 이미 채운 복습 칸 수만큼 칠해서 뽑습니다. 끄면 모두 빈칸', !o.boxes),
      sw('mean', '뜻 · 번역', LX('끄면 프랑스어만 뽑습니다(뜻을 떠올리는 연습용)')),
      sw('date', '날짜', '공부한 날짜 칸'))));
  const changed = () => { outSave('learn', o); drawOpts(); refresh(); };
  const lab = (T, v) => (T.find((x) => String(x[0]) === String(v)) || [])[1];
  refresh = outShell(page, 'learn', () => Object.assign({}, o), (x) => `무엇을 ${lab(KIND_T, x.kind)} · 기간 ${lab(PERIOD_T, x.period)} · ${lab(SRC_T, x.src)} · ${lab(ORDER_T, x.order)} · 복습 10칸 ${x.boxes ? (x.filled ? '넣음(채운 칸 칠함)' : '넣음(빈칸)') : '뺌'} · 뜻 ${x.mean ? '넣음' : '뺌'} · 날짜 ${x.date ? '넣음' : '뺌'}`);
  drawOpts();
  $('#main').replaceChildren(page);
  refresh();
};

// ---------- 학습 체크리스트 ----------
const SPAN_T = [['day', '하루', '오늘이나 내일 할 일: 문장 목표 · 복습할 카드 · 다시 볼 날 · 이어서 읽을 문장'], ['week', '한 주', '월요일부터 일요일까지 날마다 할 일을 한 장에'], ['month', '한 달', '한 달 치를 날마다 한 줄씩']];
const WHEN_T = { day: [['this', '오늘', '오늘 할 일(이미 한 것은 체크해서)'], ['next', '내일', '내일 할 일']], week: [['this', '이번 주', '이번 주 월요일~일요일'], ['next', '다음 주', '다음 주 월요일~일요일']], month: [['this', '이번 달', '이번 달 1일~말일'], ['next', '다음 달', '다음 달 1일~말일']] };
PAGES.checklist = async () => {
  const o = outLoad('check');
  const page = h('div', { class: 'page out' });
  page.append(h('h1', { class: 'pt' }, '학습 체크리스트'),
    h('p', { class: 'lead' }, '하루 목표 · 복습할 카드 · 다시 볼 날 · 이어서 읽을 글에서 체크리스트를 자동으로 만듭니다. 뽑아서 손으로 체크하세요.'));
  const opts = h('div', { class: 'sheet out-opts no-print' });
  page.append(opts);
  let refresh = () => {};
  const drawOpts = () => opts.replaceChildren(
    optRow('단위', SPAN_T, o.span, (v) => { o.span = v; changed(); }),
    optRow('언제', WHEN_T[o.span], o.when, (v) => { o.when = v; changed(); }),
    h('div', { class: 'muted small', style: { marginTop: '8px' } }, `하루 목표 ${S.settings.goal || 10}문장 · 다시 볼 날 ${(S.settings.recallDays || []).map((n) => n + '일 전').join(' · ') || '없음'} 기준입니다. `,
      h('a', { href: '#/settings', tip: '하루 목표와 다시 볼 날을 바꿉니다' }, '설정에서 바꾸기')));
  const changed = () => { outSave('check', o); drawOpts(); refresh(); };
  refresh = outShell(page, 'check', () => Object.assign({}, o), (x) => `단위 ${(SPAN_T.find((y) => y[0] === x.span) || [])[1]} · ${(WHEN_T[x.span].find((y) => y[0] === x.when) || [])[1]}`);
  drawOpts();
  $('#main').replaceChildren(page);
  refresh();
};

// ---------- 백업 · 불러오기 ----------
const BK_ROWS = [['docs', '글'], ['sentences', '문장'], ['done', '끝낸 문장'], ['notebook', '기억한 문장'], ['words', '기억한 단어'], ['grammar', '기억한 문법'], ['days', '공부한 날'], ['stamps', '받은 도장']];
function bkTable(file, now) {
  return h('table', { class: 't bk-t' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), file ? h('th', {}, '백업 파일') : null, h('th', {}, '지금 이 PC'))),
    h('tbody', {},
      BK_ROWS.map(([k, t]) => h('tr', {}, h('td', {}, t), file ? h('td', { class: 'n' }, file[k] ?? 0) : null, h('td', { class: 'n' }, now[k] ?? 0))),
      h('tr', {}, h('td', {}, '공부한 기간'), file ? h('td', { class: 'n' }, file.first ? `${file.first} ~ ${file.last}` : '-') : null, h('td', { class: 'n' }, now.first ? `${now.first} ~ ${now.last}` : '-')),
      h('tr', {}, h('td', {}, LX('DELF 수준 · 설정')), file ? h('td', { class: 'n' }, file.settings ? (file.level || '-') + ' · 들어 있음' : '없음') : null, h('td', { class: 'n' }, now.level || '-'))));
}
// 저절로 남긴 사본(엔진 keep.py): 하루에 하나 + 새 판을 처음 켜기 전 + 되돌리기 직전. 모든 언어의 기록이 함께 들어 있다
const keepCounts = (c) => Object.entries(c || {}).map(([k, v]) => `${PROFILES[k]?.ko || k} 글 ${v.docs} · 단어 ${v.words} · 문장 ${v.sentences}`).join(' / ') || '기록 없음';
async function keepBox(all = false) {
  const box = h('div', { class: 'sheet keep-box' }); let r;
  try { r = await api.get('/api/keeps'); } catch (e) { box.append(h('div', { class: 'muted' }, e.message)); return box; }
  const again = async (a) => box.replaceWith(await keepBox(a));
  box.append(h('p', { class: 'muted small' }, '공부 기록의 사본을 하루에 하나씩, 그리고 새 판을 처음 켜기 전에 저절로 남깁니다. 글이나 기억 노트가 엉키면 그때로 되돌리세요. 되돌리기 직전의 기록도 사본으로 남으므로 다시 돌아올 수 있습니다.'));
  const list = h('div', { class: 'list keep-list' });
  if (!r.items.length) list.append(h('div', { class: 'empty', style: { padding: '20px' } }, '아직 남긴 사본이 없습니다.'));
  for (const s of all ? r.items : r.items.slice(0, 5)) {
    const when = s.at.slice(0, 16).replace('T', ' ');
    const btn = h('button', { class: 'btn sm', tip: `${when} 의 기록으로 되돌립니다. 지금 기록은 사본으로 남깁니다`, onclick: async () => {
      if (!confirm(`${when} 의 기록으로 되돌립니다.\n${keepCounts(s.counts)}\n\n지금 기록(${keepCounts(r.now)})은 사본으로 남겨 두므로 다시 돌아올 수 있습니다. 계속할까요?`)) return;
      busy(btn, true);
      try { await api.post('/api/keeps/restore', { file: s.file }); sessionStorage.setItem('hm.kept', when); location.reload(); } catch (e) { toast(e.message, 'err', 6000); busy(btn, false); }
    } }, ic('undo'), '이때로 되돌리기');
    list.append(h('div', { class: 'item', 'data-file': s.file }, h('div', {},
      h('div', { class: 'ttl', style: { cursor: 'default' } }, when, s.label ? [' ', h('span', { class: 'chip acc' }, s.label)] : null), h('div', { class: 'sub' }, h('span', {}, keepCounts(s.counts)))), btn));
  }
  box.append(list);
  if (!all && r.items.length > 5) box.append(h('button', { class: 'btn sm ghost', tip: '남긴 사본을 모두 봅니다', onclick: () => again(true) }, `${r.items.length - 5}개 더 보기`));
  box.append(h('div', { class: 'note' }, '프로그램이 아예 안 열리면 프로젝트 폴더의 「되돌리기.bat」을 두 번 누르세요. 앞 판으로 켜기, 프로그램 파일 고치기, 기록 되돌리기를 할 수 있습니다.'));
  const kept = sessionStorage.getItem('hm.kept'); if (kept) { sessionStorage.removeItem('hm.kept'); toast(`${kept} 의 기록으로 되돌렸습니다.`, '', 5000); }
  return box;
}
PAGES.backup = async () => {
  const page = h('div', { class: 'page' });
  page.append(h('h1', { class: 'pt' }, '백업 · 불러오기'),
    h('p', { class: 'lead' }, '글(번역 · 분석 · 체크) · 기억 노트(문장 · 단어 · 문법과 복습 칸) · 공부한 날 · 도장 · 설정을 파일 하나로 남기고, 그 파일로 그대로 다시 불러옵니다.'));
  page.append(h('div', { class: 'keeps' }, h('h2', {}, '앞의 날로 되돌리기'), await keepBox()));
  let st; try { st = await api.get('/api/backups'); } catch (e) { page.append(h('div', { class: 'sheet empty' }, e.message)); $('#main').replaceChildren(page); return; }

  // 지금 자료 · 백업하기
  const saveBtn = h('button', { class: 'btn', id: 'bkSave', tip: '이 PC 의 백업 폴더에 지금 자료를 사본으로 남깁니다(아래 목록에 생김)', onclick: async () => {
    busy(saveBtn, true);
    try { const r = await api.post('/api/backup/save'); toast('사본을 남겼습니다: ' + r.file); PAGES.backup(); } catch (e) { toast(e.message, 'err'); busy(saveBtn, false); }
  } }, ic('archive'), '이 PC 에 사본 남기기');
  page.append(h('h2', {}, '백업하기'), h('div', { class: 'sheet' },
    bkTable(null, st.now),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('a', { class: 'btn primary', id: 'bkDown', href: '#', onclick: (e) => { e.preventDefault(); DEMO.download('/api/backup?lang=' + LC); }, tip: '지금 자료를 모두 담은 파일 하나(JSON)를 내려받습니다. USB 나 다른 PC 로 옮길 때 씁니다' }, ic('download'), '백업 파일 내려받기'),
      saveBtn),
    h('div', { class: 'muted small', style: { marginTop: '10px' } }, '사본 폴더 ', h('code', {}, st.folder), ' · 공부 기록이 저장되는 곳 ', h('code', {}, S.dataDir))));

  // 불러오기
  const pick = h('input', { type: 'file', accept: '.json,application/json', id: 'bkFile', style: { display: 'none' }, onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) readFile(f); } });
  const stage = h('div', { class: 'bk-stage' });
  const done = (r) => {
    S.settings = r.settings_now || S.settings; applySettings(); refreshNav(); loadToday(); railFrame(); railLoad();
    toast(r.mode === 'replace' ? '백업의 내용으로 모두 바꿨습니다.' : '백업에만 있던 것을 더했습니다.', '', 5000);
    PAGES.backup().then(() => {
      $('.bk-stage')?.replaceChildren(h('div', { class: 'bk-result' }, h('span', { class: 'chip ok' }, '불러왔습니다'),
        h('div', {}, `${r.mode === 'replace' ? '모두 바꾸기' : '없는 것만 더하기'} — 글 ${r.docs} · 기억한 문장 ${r.notebook} · 단어 ${r.words} · 문법 ${r.grammar} · 공부한 날 ${r.days} · 도장 ${r.stamps} · 설정 ${r.settings ? '백업의 것으로 바꿈' : '그대로 둠'}`),
        h('div', { class: 'muted small' }, '불러오기 전의 자료는 ', h('code', {}, r.safety), ' 로 남겼습니다. 아래 사본 목록에서 [이 사본으로 되돌리기]를 누르면 되돌아갑니다.')));
    });
  };
  const restore = async (body, mode, btn) => {
    if (mode === 'replace' && !confirm('지금 이 PC 의 글 · 기억 노트 · 공부 기록 · 설정을 백업의 내용으로 모두 바꿉니다.\n(바꾸기 전에 지금 자료를 사본으로 남기므로 되돌릴 수 있습니다)\n\n계속할까요?')) return;
    busy(btn, true);
    try { done(await api.post('/api/restore', Object.assign({ mode }, body))); } catch (e) { toast(e.message, 'err', 6000); busy(btn, false); }
  };
  const showPeek = (body, name, pk) => {
    const s = pk.summary;
    const b1 = h('button', { class: 'btn primary', id: 'bkMerge', tip: '지금 자료는 그대로 두고, 백업에만 있는 글 · 기억 · 기록을 더합니다. 설정은 바꾸지 않습니다', onclick: () => restore(body, 'merge', b1) }, ic('plus'), '없는 것만 더하기');
    const b2 = h('button', { class: 'btn danger', id: 'bkReplace', tip: '지금 자료를 백업의 내용으로 모두 바꿉니다(설정 포함). 다른 PC 에서 그대로 옮겨 올 때 씁니다', onclick: () => restore(body, 'replace', b2) }, ic('refresh'), '모두 바꾸기(설정 포함)');
    stage.replaceChildren(
      h('div', { class: 'bk-name' }, ic('file'), h('b', {}, name), h('span', { class: 'muted small' }, `${(s.at || '').replace('T', ' ').slice(0, 16)} 에 만든 백업${s.version ? ' · v' + s.version : ''}`)),
      bkTable(s, pk.now),
      h('div', { class: 'row', style: { marginTop: '14px' } }, b1, b2, h('button', { class: 'btn ghost', tip: '불러오지 않고 닫습니다', onclick: () => stage.replaceChildren() }, '그만두기')),
      h('div', { class: 'note' }, '어느 쪽이든 먼저 지금 자료를 자동으로 사본(before-restore-…)으로 남깁니다. 마음에 안 들면 아래 목록에서 그 사본으로 되돌릴 수 있습니다.'));
  };
  const readFile = async (f) => {
    stage.replaceChildren(h('div', { class: 'muted' }, '파일을 읽는 중입니다…'));
    let obj;
    try { obj = JSON.parse(await f.text()); } catch { stage.replaceChildren(h('div', { class: 'warnbox' }, '읽을 수 없는 파일입니다. 「한 문장씩」에서 내려받은 백업 파일(.json)을 골라 주세요.')); return; }
    try { showPeek({ backup: obj }, f.name, await api.post('/api/restore', { backup: obj, peek: true })); }
    catch (e) { stage.replaceChildren(h('div', { class: 'warnbox' }, e.message)); }
  };
  const drop = h('div', { class: 'drop bk-drop' },
    h('div', { class: 'row' }, h('button', { class: 'btn', id: 'bkPick', tip: '내려받아 둔 백업 파일(hanmunjang-backup-….json)을 고릅니다', onclick: () => pick.click() }, ic('upload'), '백업 파일 고르기'),
      h('span', { class: 'muted small' }, '파일을 여기로 끌어다 놓아도 됩니다. 고르면 무엇이 들었는지 먼저 보여 주고, 그다음에 불러올 방법을 고릅니다.')), pick);
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });
  page.append(h('h2', {}, '불러오기'), h('div', { class: 'sheet' }, drop, stage));

  // 이 PC 에 남긴 사본
  const list = h('div', { class: 'list' });
  if (!st.copies.length) list.append(h('div', { class: 'empty', style: { padding: '26px 20px' } }, '아직 남긴 사본이 없습니다.'));
  for (const c of st.copies) {
    const btn = h('button', { class: 'btn sm', tip: '이 사본에 무엇이 들었는지 보고, 불러올 방법을 고릅니다', onclick: async () => {
      busy(btn, true);
      try { showPeek({ file: c.file }, c.file, await api.post('/api/restore', { file: c.file, peek: true })); stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      catch (e) { toast(e.message, 'err'); }
      finally { busy(btn, false); }
    } }, ic('undo'), '이 사본으로 되돌리기');
    list.append(h('div', { class: 'item', 'data-file': c.file },
      h('div', {}, h('div', { class: 'ttl', style: { cursor: 'default' } }, h('span', { class: 'chip' + (c.kind === 'auto' ? '' : ' acc'), tip: c.kind === 'auto' ? '불러오기를 하기 바로 전에 자동으로 남긴 사본' : '[이 PC 에 사본 남기기]로 남긴 사본' }, c.kind === 'auto' ? '불러오기 전 자동' : '내가 남김'), ' ', c.at),
        h('div', { class: 'sub' }, h('span', {}, c.file), h('span', {}, kb(c.size)))),
      btn));
  }
  page.append(h('h2', {}, `이 PC 에 남긴 사본 ${st.copies.length || ''}`), h('div', { class: 'sheet', style: { padding: '6px 0' } }, list));
  $('#main').replaceChildren(page);
};
