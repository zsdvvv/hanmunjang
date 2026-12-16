/* 한 문장씩 v0.6 — DELF 준비: 내 실력(목표 · 영역별 점수와 수준 · 강화할 것) · 진단 시험 · 영역별 시험(풀기 · 채점 결과) · 실수 노트 · 오늘 화면 카드.
   점수는 공식 채점이 아니다: 듣기 · 읽기는 맞힌 비율, 쓰기 · 말하기는 AI 가 항목마다 0~4 로 매긴 합을 25점으로 바꾼 값(engine/delf.py).
   말하기 시험의 마이크 · 기록은 speak.js(micPanel · saveSpeech). */
'use strict';

const AREA = {
  co: { ko: '듣기', icon: 'ear', fr: LP.areas.co }, ce: { ko: '읽기', icon: 'book', fr: LP.areas.ce },
  pe: { ko: '쓰기', icon: 'pen', fr: LP.areas.pe }, po: { ko: '말하기', icon: 'mic', fr: LP.areas.po },
};
const MODE_KO = { diag: '진단 시험', short: '짧은 시험', exam: '시험처럼', drill: '약점 연습' };
const VERDICT = { meets: ['이 수준 충족', 'ok', '25점 가운데 17.5점(70%) 넘음'], near: ['거의', 'near', '12.5~17.5점(50~70%)'], below: ['아래', 'low', '12.5점(50%) 밑'] };
const QT_KO = { main: '요지', detail: '세부 내용', infer: '추론', vocab: '낱말 뜻', attitude: '의도 · 태도', drill: '연습' };
const STATE_KO = { making: '만드는 중', ready: '풀 차례', answered: '채점 기다림', grading: '채점 중', done: '끝', error: '못 만듦' };
// 합격 규칙을 한 줄로: DELF = 총 50 · 영역마다 5 / DELE = 두 묶음(읽기+쓰기 · 듣기+말하기)이 각각 30/50
const passText = (p) => (p.groups?.length ? `DELE: ${p.groups.map((g) => `${g.ko} ${g.min}/50`).join(' · ')} 이상을 함께 넘어야 합격` : `DELF: 총 ${p.total}/100 이상 · 영역마다 ${p.area}/25 이상`);
const LV5 = ['A1', 'A2', 'B1', 'B2', 'C1'];

async function loadDelf() {
  const ov = await api.get('/api/delf');
  S.delfTrain = Object.fromEntries(ov.areas.map((a) => [a.area, a.train])); S.delfGoal = ov.goal;
  return ov;
}
function areaChip(a) { return h('span', { class: 'chip dl-ac k-' + a, tip: AREA[a]?.fr }, ic(AREA[a]?.icon || 'flag'), AREA[a]?.ko || a); }
function scoreBar(score, target, pass = LC === 'fr' ? 5 : 0) {
  const pct = (v) => Math.max(0, Math.min(100, (v / 25) * 100)) + '%';
  return h('div', { class: 'dl-sbar', tip: `0~25점 ·${pass ? ` 탈락선 ${pass}점 ·` : ''} 목표 ${target}점${score !== null && score !== undefined ? ' · 지금 ' + score + '점' : ''}` },
    h('i', { class: 'fill' + (score === null || score === undefined ? ' none' : score < pass ? ' fail' : score < target ? ' below' : ' ok'), style: { width: score === null || score === undefined ? '0' : pct(score) } }),
    pass ? h('b', { class: 'pass', style: { left: pct(pass) } }) : null, h('b', { class: 'goal', style: { left: pct(target) } }));
}
function spark(trend) {
  const pts = (trend || []).filter((t) => t.s25 !== null && t.s25 !== undefined);
  if (pts.length < 2) return null;
  const W = 120, H = 32;
  const xy = pts.map((t, i) => [4 + i * (W - 8) / (pts.length - 1), H - 4 - (t.s25 / 25) * (H - 8)]);
  const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'dl-spark');
  s.innerHTML = `<polyline fill="none" points="${xy.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ')}"/>` + xy.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2"/>`).join('');
  const w = h('span', { tip: '최근 시험 점수(25점 환산) 흐름: ' + pts.map((t) => t.s25).join(' → ') }); w.append(s); return w;
}
async function doFocus(f, after) {
  try {
    if (f.act === 'drill') { const t = await api.post('/api/delf/make', { mode: 'drill', group: f.group }); location.hash = '#/exam/' + t.id; return; }
    if (f.act === 'train') { await api.post('/api/delf/train', { area: f.area, level: f.level }); toast(`${AREA[f.area].ko} 연습 수준을 ${f.level}(으)로 올렸습니다.`); after && after(); return; }
  } catch (e) { toast(e.message, 'err'); }
}
function focusList(items, after) {
  if (!items.length) return h('div', { class: 'muted' }, '지금은 따로 강화할 것이 보이지 않습니다. 시험과 말하기 기록이 쌓이면 여기에 나옵니다.');
  return h('div', { class: 'dl-focus' }, items.map((f, i) => h('div', { class: 'dl-fi' },
    h('span', { class: 'dl-fn' }, i + 1), f.area ? areaChip(f.area) : null,
    h('div', { class: 'grow' }, h('b', {}, f.title), h('div', { class: 'muted small' }, f.why)),
    f.href ? h('a', { class: 'btn sm' + (i === 0 ? ' primary' : ''), href: f.href, tip: f.why }, f.label || '하기', ic('arrow'))
      : h('button', { class: 'btn sm' + (i === 0 ? ' primary' : ''), tip: f.act === 'drill' ? 'AI가 이 실수만 겨눈 빈칸 문제 6개를 만듭니다' : f.why, onclick: (e) => { busy(e.currentTarget, true); doFocus(f, after); } }, f.label || '하기'))));
}

// ---------- 내 실력 ----------
PAGES.delf = async () => {
  const main = $('#main');
  let ov;
  try { ov = await loadDelf(); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const tl = ov.targetLevel; const page = h('div', { class: 'page wide dl-page' });
  page.append(h('div', { class: 'row dl-top' }, h('h1', { class: 'pt', style: { margin: 0 } }, LX('DELF 준비')), h('span', { class: 'spacer' }),
    h('span', { class: 'chip acc dl-big', tip: '목표 수준(바꾸려면 「목표 바꾸기」)' }, LX(`목표 DELF ${levelName(tl)}`)),
    ov.examDays !== null ? h('span', { class: 'chip dl-big' + (ov.examDays <= 30 ? ' warn' : ''), tip: `시험 날 ${ov.goal.examDate}` }, ov.examDays >= 0 ? `시험까지 ${ov.examDays}일` : '시험 날 지남') : h('span', { class: 'chip dl-big lv', tip: '시험 날을 정하면 남은 날과 「시험처럼」 권하기가 나옵니다' }, '시험 날 미정'),
    h('button', { class: 'btn', tip: '목표 수준 · 시험 날 · 영역별 목표 점수 · 한 주 목표', onclick: () => goalEditor(ov) }, ic('settings'), '목표 바꾸기')));
  page.append(h('p', { class: 'lead' }, '네 영역(듣기 · 읽기 · 쓰기 · 말하기)마다 지금 수준을 재고, 그 수준에 맞춰 연습하고, 시험으로 잽니다. 점수는 공식 채점이 아니라 ',
    h('b', {}, '맞힌 비율(듣기 · 읽기)'), '과 ', h('b', {}, 'AI 채점(쓰기 · 말하기)'), '을 25점으로 바꾼 값입니다.'));
  if (LP.examNote) page.append(h('p', { class: 'muted small dl-note' }, LP.examNote));
  if (ov.making.length) page.append(h('div', { class: 'note dl-making' }, h('span', { class: 'spin' }), ' ', ov.making.map((t) => h('a', { href: '#/exam/' + t.id, tip: '이 시험 화면으로' }, `${AREA[t.area].ko} ${MODE_KO[t.mode]} ${STATE_KO[t.state]}`)).reduce((a, x) => (a.length ? [...a, ' · ', x] : [x]), [])));

  // 합격선 견주기
  const T = ov.total;
  const pass = h('div', { class: 'panel dl-pass' },
    h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, `${levelName(tl)} 합격선과 견주기`), h('span', { class: 'spacer' }),
      h('span', { class: 'muted small' }, passText(ov.pass))),
    h('div', { class: 'dl-passrow' }, ov.areas.map((a) => h('div', { class: 'dl-pa' },
      h('div', { class: 'row' }, areaChip(a.area), h('span', { class: 'spacer' }), a.score !== null ? h('b', { class: 'dl-num' }, a.score, h('small', {}, ' / 25')) : h('span', { class: 'muted small', tip: `${levelName(tl)} 수준 시험(짧은 시험 · 시험처럼)을 보면 나옵니다` }, `${levelName(tl)} 시험 아직`)),
      scoreBar(a.score, a.target, ov.pass.area),
      h('div', { class: 'muted small' }, `목표 ${a.target}점`, a.scoreAt ? ` · ${whenText(a.scoreAt)}` : '')))),
    h('div', { class: 'dl-total' }, T.count === 4
      ? [h('span', {}, '네 영역 합 '), h('b', { class: 'dl-num' }, T.sum, h('small', {}, ' / 100')), ' ', T.pass ? h('span', { class: 'chip ok' }, '합격선 위') : h('span', { class: 'chip warn' }, '합격선 아래'),
        ...(T.groups || []).map((g) => h('span', { class: 'chip ' + (g.ok ? 'ok' : 'warn'), style: { marginLeft: '6px' }, tip: `이 묶음은 ${g.min}점을 넘어야 합니다` }, `${g.ko} ${g.sum}/50`)),
        h('span', { class: 'muted small' }, ' — 영역마다 가장 최근의 ', levelName(tl), ' 시험 점수로 셈')]
      : h('span', { class: 'muted' }, `네 영역 합은 ${levelName(tl)} 시험을 네 영역 모두 보면 나옵니다(지금 ${T.count} / 4 영역).`)));
  page.append(pass);

  // 강화할 것
  page.append(h('div', { class: 'panel' }, h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, '강화할 것'), h('span', { class: 'muted small' }, '내 기록(시험 · 실수 · 말하기 시간)에서 골랐습니다. 위에서부터 먼저')),
    h('div', { style: { marginTop: '12px' } }, focusList(ov.focus, () => PAGES.delf()))));

  // 영역별
  const grid = h('div', { class: 'dl-areas' });
  const STUDY = {
    co: [['#/shadow', '따라 말하기', '듣고 그대로 따라 말하기 — 귀와 입을 함께'], ['#/review', '받아쓰기', '복습 화면의 받아쓰기 카드']],
    ce: [['#/articles', '오늘의 추천 글', '수준에 맞춘 기사 5편'], ['#/library', '내 글 · 이해 문제', '글 화면 위의 「이해 문제」']],
    pe: [['#/mistakes/pe', '쓰기 실수 노트', '쓰기에서 고친 문장'], ['#/expr', '표현 은행', '논거를 잇는 연결어']],
    po: [['#/shadow', '따라 말하기', ''], ['#/summary', '1분 요약', ''], ['#/expr', '표현 은행', ''], ['#/speaklog', '말하기 기록', '']],
  };
  for (const a of ov.areas) {
    const m = a.measured;
    const trainSel = h('select', { class: 'in dl-trainsel', tip: '연습 · 시험을 이 수준으로 만듭니다. 「자동」은 잰 수준(목표보다 낮으면)을 따릅니다', onchange: async (e) => { try { await api.post('/api/delf/train', { area: a.area, level: e.target.value }); PAGES.delf(); } catch (er) { toast(er.message, 'err'); } } },
      h('option', { value: '', selected: !a.trainSet }, `자동 (${levelName(a.train)})`), ...['A2', 'B1', 'B2', 'C1'].map((lv) => h('option', { value: lv, selected: a.trainSet === lv }, levelName(lv))));
    grid.append(h('div', { class: 'dl-area k-' + a.area },
      h('div', { class: 'row' }, h('span', { class: 'dl-aic' }, ic(AREA[a.area].icon)), h('div', { class: 'grow' }, h('b', { class: 'dl-an' }, a.ko), h('div', { class: 'muted small', lang: 'fr' }, a.fr)), spark(a.trend)),
      h('div', { class: 'dl-lv' },
        h('div', { tip: m ? `${MODE_KO[m.mode] || ''} ${levelName(m.testLevel || '')} 시험 결과로 잼 · ${whenText(m.at)}` : '진단 시험이나 시험을 보면 잽니다' }, h('span', { class: 'muted small' }, '잰 수준'), h('b', {}, m ? levelName(m.level) : '—'), m ? h('small', { class: 'muted' }, whenText(m.at)) : null),
        h('div', {}, h('span', { class: 'muted small' }, '연습 수준'), trainSel),
        h('div', { tip: `가장 최근의 ${levelName(tl)} 시험 점수` }, h('span', { class: 'muted small' }, `${levelName(tl)} 점수`), h('b', {}, a.score !== null ? a.score : '—'), a.best !== null && a.best !== undefined && a.best !== a.score ? h('small', { class: 'muted' }, `최고 ${a.best}`) : null)),
      scoreBar(a.score, a.target, ov.pass.area),
      h('div', { class: 'muted small dl-cnt' }, `시험 ${a.n}번 · 이번 주 ${a.week}번`, a.last ? [' · 마지막 ', h('a', { href: '#/exam/' + a.last.id, tip: '마지막 시험 결과 보기' }, `${MODE_KO[a.last.mode]} ${a.last.s25 ?? ''}${a.last.s25 !== null && a.last.s25 !== undefined ? '점' : ''}`)] : null),
      h('div', { class: 'dl-study' }, h('span', { class: 'muted small' }, '공부하기'), ...STUDY[a.area].map(([href, t, tip]) => h('a', { class: 'chip', href, tip: tip || t }, t))),
      h('div', { class: 'row dl-btns' },
        h('a', { class: 'btn sm', href: `#/diag/${a.area}`, tip: '이 영역의 지금 수준을 잽니다(10~15분)' }, ic('flag'), ov.diagDone[a.area] ? '다시 진단' : '진단'),
        h('a', { class: 'btn sm', href: `#/exam/new/${a.area}`, tip: `연습 수준(${levelName(a.train)})의 짧은 시험` }, '짧은 시험'),
        h('a', { class: 'btn sm', href: `#/exam/new/${a.area}/exam`, tip: '실제 시험 분량 · 시간' }, '시험처럼'))));
  }
  page.append(h('h2', {}, '영역별'), grid);

  // 이번 주 · 자주 틀리는 것
  const w = ov.week;
  const wbar = (v, g) => h('div', { class: 'dl-wbar' }, h('i', { style: { width: (g ? Math.min(100, (v / g) * 100) : 0) + '%' } }));
  const weekBox = h('div', { class: 'panel' }, h('h2', {}, '이번 주'),
    h('div', { class: 'dl-wk' }, h('span', {}, '말하기'), h('b', {}, `${w.speakMin} / ${w.speakGoal}분`), wbar(w.speakMin, w.speakGoal)),
    h('div', { class: 'dl-wk' }, h('span', {}, '시험'), h('b', {}, `${w.tests} / ${w.testsGoal}번`), wbar(w.tests, w.testsGoal)),
    h('div', { class: 'muted small', style: { marginTop: '8px' } }, `말하기 ${w.speakN}번 · 한 주 목표는 「목표 바꾸기」에서`));
  const mBox = h('div', { class: 'panel' }, h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, '자주 틀리는 것'), h('span', { class: 'spacer' }), h('a', { class: 'small', href: '#/mistakes', tip: '실수 노트 — 묶음별로 보고 연습 문제 풀기' }, `실수 노트 (${ov.mistakes.open}개 남음)`)),
    ov.groups.length ? h('div', { class: 'dl-groups' }, ov.groups.slice(0, 6).map((g) => h('a', { class: 'dl-g', href: '#/mistakes', tip: `모두 ${g.n}번 · 최근 2주 ${g.recent}번 · ${g.areaKo}` },
      h('span', { class: 'chip' }, MX_CAT[g.cat] || g.cat), h('span', { class: 'grow' }, g.name), h('b', {}, g.n), g.recent ? h('small', { class: 'muted' }, ` 최근 ${g.recent}`) : null)))
      : h('div', { class: 'muted', style: { marginTop: '10px' } }, '아직 모인 실수가 없습니다. 1분 요약 · 시험을 하면 저절로 모입니다.'));
  page.append(h('div', { class: 'td-cols' }, weekBox, mBox));

  if (ov.recent.length) page.append(h('h2', {}, '최근 시험'), testList(ov.recent.slice(0, 8)));
  main.replaceChildren(page);
  if (ov.making.length) setTimeout(() => { if (location.hash.startsWith('#/delf')) PAGES.delf(); }, 6000);
};
function testList(items, onDel) {
  return h('div', { class: 'dl-tests' }, items.map((t) => h('div', { class: 'dl-trow' },
    h('a', { class: 'dl-tlink', href: '#/exam/' + t.id, tip: t.state === 'done' ? '결과 보기' : '이어서 하기' }, areaChip(t.area), h('span', { class: 'chip lv' }, MODE_KO[t.mode]), h('span', { class: 'chip lv' }, levelName(t.level)),
      h('span', { class: 'grow', lang: 'fr' }, t.mode === 'drill' ? t.groupName || t.title : t.title || '(제목 없음)'),
      t.state === 'done' ? [t.s25 !== null && t.s25 !== undefined ? h('b', { class: 'dl-num' }, t.s25, h('small', {}, '/25')) : null, t.verdict ? h('span', { class: 'chip ' + VERDICT[t.verdict][1], tip: VERDICT[t.verdict][2] }, VERDICT[t.verdict][0]) : null]
        : h('span', { class: 'chip' + (t.state === 'error' ? ' warn' : '') }, STATE_KO[t.state] || t.state),
      h('span', { class: 'muted small' }, whenText(t.finished || t.created))),
    onDel ? h('button', { class: 'icon-btn', tip: '이 시험 지우기', onclick: async () => { if (!confirm('이 시험을 지울까요?')) return; await api.del('/api/delf/tests/' + t.id); onDel(); } }, ic('trash')) : null)));
}
function goalEditor(ov) {
  const g = JSON.parse(JSON.stringify(ov.goal));
  const lv = h('select', { class: 'in', tip: '준비하는 DELF 수준. 「내 수준 따라」는 설정의 수준을 씁니다' }, h('option', { value: '', selected: !g.level }, `내 수준 따라 (${levelName(S.settings.level || 'B2')})`), ...['B1', 'B2', 'C1'].map((k) => h('option', { value: k, selected: g.level === k }, LX(`DELF ${levelName(k)}`))));
  const date = h('input', { type: 'date', class: 'in', value: g.examDate || '', tip: '시험 날 — 남은 날과 「시험처럼」 권하기에 씁니다' });
  const tg = {};
  const rows = Object.keys(AREA).map((a) => {
    const v = h('b', { class: 'dl-num' }, g.target[a]);
    tg[a] = h('input', { type: 'range', min: 5, max: 25, step: 0.5, value: g.target[a], tip: `${AREA[a].ko} 목표 점수(25점 가운데)${ov.pass.area ? `. 탈락선은 ${ov.pass.area}점` : ''}`, oninput: (e) => { v.textContent = e.target.value; } });
    return h('div', { class: 'row dl-gt' }, areaChip(a), tg[a], v, h('small', { class: 'muted' }, '/ 25'));
  });
  const sp = h('input', { type: 'number', class: 'in', min: 0, max: 600, value: g.weekly.speakMin, tip: '한 주에 말할 시간(분) — 따라 말하기 · 요약 · 말하기 시험 합', style: { width: '90px' } });
  const ts = h('input', { type: 'number', class: 'in', min: 0, max: 30, value: g.weekly.tests, tip: '한 주에 볼 시험 수(약점 연습은 빼고 셈)', style: { width: '90px' } });
  const close = modal(h('div', { class: 'dl-goal' },
    h('h2', { style: { marginTop: 0 } }, '목표 바꾸기'),
    h('div', { class: 'row' }, h('span', { class: 'nw' }, '목표 수준'), lv, h('span', { class: 'nw', style: { marginLeft: '12px' } }, '시험 날'), date, h('button', { class: 'btn sm ghost', tip: '시험 날을 비웁니다', onclick: () => { date.value = ''; } }, '지우기')),
    h('h3', {}, '영역별 목표 점수'), h('div', { class: 'muted small' }, ov.pass.groups?.length ? '합격선은 읽기+쓰기 30점 · 듣기+말하기 30점(각 50점 가운데). 영역마다 15점이면 딱 맞고, 17.5점 이상을 권합니다.' : '합격선은 영역마다 5점 · 넷 합 50점. 넉넉히 넘기려면 영역마다 12.5~15점 이상을 권합니다.'), ...rows,
    h('h3', {}, '한 주 목표'), h('div', { class: 'row' }, h('span', {}, '말하기'), sp, h('span', {}, '분'), h('span', { style: { marginLeft: '16px' } }, '시험'), ts, h('span', {}, '번')),
    h('div', { class: 'row', style: { marginTop: '18px' } }, h('span', { class: 'spacer' }), h('button', { class: 'btn ghost', tip: '바꾸지 않고 닫기', onclick: () => close() }, '그만'),
      h('button', { class: 'btn primary', tip: '목표를 저장합니다', onclick: async () => {
        try {
          await api.post('/api/delf/goal', { level: lv.value, examDate: date.value, target: Object.fromEntries(Object.entries(tg).map(([a, el]) => [a, +el.value])), weekly: { speakMin: +sp.value, tests: +ts.value } });
          close(); toast('목표를 바꿨습니다.'); PAGES.delf();
        } catch (e) { toast(e.message, 'err'); }
      } }, '저장'))));
}

// ---------- 진단 시험 ----------
const DIAG_INFO = {
  co: ['짧은 듣기 3개(A2 · B1 · B2) × 3문제', '듣기는 두 번까지 · 약 15분', '기계 음성으로 읽어 줍니다'],
  ce: ['짧은 글 3개(A2 · B1 · B2) × 3문제', '약 15분', ''],
  pe: ['포럼에 의견 글 180낱말', '25분 · AI 채점', '채점표 6항목'],
  po: ['문장 3개 소리 내어 읽기 + 질문 3개에 답하기', '답은 45초 · 1분 · 1분 30초 · AI 채점', '마이크 필요(Chrome · Edge)'],
};
PAGES.diag = async (area) => {
  const main = $('#main');
  let ov, tests;
  try { [ov, tests] = await Promise.all([loadDelf(), api.get('/api/delf/tests')]); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const page = h('div', { class: 'page dl-page' });
  page.append(h('h1', { class: 'pt' }, '진단 시험'),
    h('p', { class: 'lead' }, '영역마다 쉬운 것(A2)부터 B2 까지 섞어 지금 수준을 잽니다. 결과로 「잰 수준」이 정해지고, 연습 · 시험이 그 수준에 맞춰집니다. 네 영역을 하루에 다 하지 않아도 됩니다.'));
  const grid = h('div', { class: 'dl-areas' });
  for (const a of ['po', 'co', 'ce', 'pe']) {
    const done = tests.filter((t) => t.area === a && t.mode === 'diag');
    const last = done.find((t) => t.state === 'done');
    const open = done.find((t) => ['making', 'ready', 'answered', 'grading'].includes(t.state));
    const info = DIAG_INFO[a];
    grid.append(h('div', { class: 'dl-area k-' + a + (area === a ? ' pick' : '') },
      h('div', { class: 'row' }, h('span', { class: 'dl-aic' }, ic(AREA[a].icon)), h('div', { class: 'grow' }, h('b', { class: 'dl-an' }, AREA[a].ko), h('div', { class: 'muted small', lang: 'fr' }, AREA[a].fr)),
        last ? h('span', { class: 'chip acc dl-big', tip: `${whenText(last.finished)} 진단 결과` }, levelName(last.est || '—')) : h('span', { class: 'chip lv' }, '아직')),
      h('ul', { class: 'dl-info' }, info.filter(Boolean).map((x) => h('li', {}, x))),
      last ? h('div', { class: 'muted small' }, `지난 진단 ${whenText(last.finished)} · ${last.s25 ?? ''}${last.s25 !== null && last.s25 !== undefined ? '/25 · ' : ''}`, h('a', { href: '#/exam/' + last.id, tip: '지난 진단 결과' }, '결과 보기')) : null,
      h('div', { class: 'row dl-btns' }, open ? h('a', { class: 'btn primary', href: '#/exam/' + open.id, tip: '하던 진단을 이어서' }, `이어서 (${STATE_KO[open.state]})`)
        : h('button', { class: 'btn' + (area === a || (!area && a === 'po') ? ' primary' : ''), tip: 'AI가 문제를 만듭니다(30초~1분)', onclick: async (e) => { busy(e.currentTarget, true); try { const t = await api.post('/api/delf/make', { area: a, mode: 'diag' }); location.hash = '#/exam/' + t.id; } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); } } }, ic('flag'), last ? '다시 재기' : '시작'))));
  }
  page.append(grid, h('div', { class: 'note' }, '말하기를 먼저 권합니다(이번 판의 중심). 문제는 AI가 그때그때 새로 만들어 외워서 맞히는 일이 없습니다. 점수는 공식 채점이 아니라 연습 기록입니다.'));
  main.replaceChildren(page);
};

// ---------- 영역별 시험 ----------
PAGES.exam = async (arg, arg2, arg3) => {
  if (arg && arg !== 'new') return runTest(arg);
  const main = $('#main');
  let ov, tests;
  try { [ov, tests] = await Promise.all([loadDelf(), api.get('/api/delf/tests')]); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const page = h('div', { class: 'page dl-page' });
  const pick = { area: AREA[arg2] ? arg2 : (localStorage.getItem('hm.exam.area') || 'po'), mode: arg3 === 'exam' ? 'exam' : 'short', focus: QT_KO[arg3] ? arg3 : '', level: '' };
  page.append(h('h1', { class: 'pt' }, '영역별 시험'), h('p', { class: 'lead' }, LX('AI가 DELF 식 문제를 새로 만들고, 듣기 · 읽기는 바로, 쓰기 · 말하기는 AI가 채점표 항목별로 채점합니다.')));
  const box = h('div', { class: 'sheet dl-new' });
  const paint = () => {
    const a = ov.areas.find((x) => x.area === pick.area);
    const lvSel = h('select', { class: 'in', tip: '문제 수준. 기본은 이 영역의 연습 수준', onchange: (e) => { pick.level = e.target.value; } }, LV5.slice(1).map((lv) => h('option', { value: lv, selected: (pick.level || a.train) === lv }, levelName(lv) + (lv === a.train ? ' (연습 수준)' : ''))));
    const time = { co: { short: '약 10분', exam: '약 30분 · 듣기 3개' }, ce: { short: '약 15분', exam: '약 60분 · 글 2개' }, pe: { short: '30~40분', exam: '45~60분' }, po: { short: '준비 10분 + 말하기 3분 + 질문 3개', exam: '준비 30분 + 독백 5~7분 + 질문 4개' } }[pick.area][pick.mode];
    box.replaceChildren(
      h('div', { class: 'row' }, h('b', { class: 'nw' }, '영역'), h('div', { class: 'seg' }, Object.keys(AREA).map((k) => h('button', { class: pick.area === k ? 'on' : '', tip: AREA[k].fr, onclick: () => { pick.area = k; pick.level = ''; localStorage.setItem('hm.exam.area', k); paint(); } }, AREA[k].ko)))),
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('b', { class: 'nw' }, '종류'), h('div', { class: 'seg' }, [['short', '짧은 시험'], ['exam', '시험처럼']].map(([k, t]) => h('button', { class: pick.mode === k ? 'on' : '', tip: k === 'exam' ? '실제 시험 분량 · 시간' : '분량을 줄인 연습 시험', onclick: () => { pick.mode = k; paint(); } }, t))), h('span', { class: 'muted small' }, time)),
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('b', { class: 'nw' }, '수준'), lvSel,
        ['co', 'ce'].includes(pick.area) ? [h('b', { class: 'nw', style: { marginLeft: '12px' } }, '문제 종류'), h('select', { class: 'in', tip: '고른 종류의 문제를 절반 넘게 넣습니다', onchange: (e) => { pick.focus = e.target.value; } }, h('option', { value: '' }, '골고루'), ...Object.entries(QT_KO).filter(([k]) => k !== 'drill').map(([k, t]) => h('option', { value: k, selected: pick.focus === k }, t + ' 많이')))] : null),
      h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn primary xl', tip: 'AI가 문제를 만듭니다(30초~2분). 만드는 동안 다른 화면에 가도 됩니다', onclick: async (e) => {
        busy(e.currentTarget, true);
        try { const t = await api.post('/api/delf/make', { area: pick.area, mode: pick.mode, level: pick.level || a.train, focus: pick.focus }); location.hash = '#/exam/' + t.id; }
        catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); }
      } }, ic('sparkle'), '문제 만들기'), h('span', { class: 'muted small' }, pick.area === 'po' ? '마이크가 필요합니다(Chrome · Edge).' : '')));
  };
  paint();
  page.append(box);
  const listBox = h('div', {});
  const drawList = async () => { const ts = await api.get('/api/delf/tests'); listBox.replaceChildren(ts.length ? testList(ts, drawList) : h('div', { class: 'muted' }, '아직 본 시험이 없습니다.')); };
  listBox.append(tests.length ? testList(tests, drawList) : h('div', { class: 'muted' }, '아직 본 시험이 없습니다.'));
  page.append(h('h2', {}, '모든 시험'), listBox);
  main.replaceChildren(page);
};

function waitView(t, msg) {
  const page = h('div', { class: 'page dl-page' });
  const sec = h('b', {}, '0');
  const t0 = Date.now();
  page.append(testHead(t), h('div', { class: 'sheet dl-wait' }, h('span', { class: 'spin big' }), h('div', {}, h('b', {}, msg), h('div', { class: 'muted small' }, '지난 시간 ', sec, '초 · 다른 화면에 가도 계속 됩니다'))));
  const tm = setInterval(() => { if (!document.body.contains(sec)) return clearInterval(tm); sec.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
  return page;
}
function testHead(t) {
  return h('div', { class: 'dl-thead' }, h('a', { class: 'small', href: t.mode === 'diag' ? '#/diag' : '#/exam', tip: '목록으로(푼 답은 이 브라우저에 남아 있음)' }, '‹ ', t.mode === 'diag' ? '진단 시험' : '영역별 시험'),
    h('div', { class: 'row' }, areaChip(t.area), h('span', { class: 'chip lv' }, MODE_KO[t.mode]), h('span', { class: 'chip lv' }, t.mode === 'diag' ? 'A2~B2' : levelName(t.level)),
      h('h1', { class: 'pt dl-tt', lang: 'fr' }, t.mode === 'drill' ? (t.groupName || t.title) : (t.title || AREA[t.area].ko + ' ' + MODE_KO[t.mode]))));
}
async function runTest(id) {
  const main = $('#main');
  let t;
  try { t = await api.get('/api/delf/tests/' + id); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, '시험을 찾지 못했습니다: ' + e.message)); return; }
  const here = () => location.hash === '#/exam/' + id;
  if (t.state === 'making' || t.state === 'grading') {
    main.replaceChildren(waitView(t, t.state === 'making' ? 'AI가 문제를 만드는 중입니다… (보통 30초~2분)' : (ASK.mode() === 'mine' ? 'AI가 채점하는 중입니다…' : 'AI의 답을 붙여 넣으면 채점이 나옵니다.')));
    for (let n = 0; n < 3600; n++) {
      await sleep(2500); if (!here()) return;
      try { const x = await api.get('/api/delf/tests/' + id); if (x.state !== t.state) return runTest(id); } catch { return; }
    }
    return;
  }
  const page = h('div', { class: 'page dl-page' + (t.state === 'done' ? ' wide' : '') });
  page.append(testHead(t));
  if (t.state === 'error') {
    page.append(h('div', { class: 'sheet' }, h('p', {}, '문제를 만들지 못했습니다: ', t.error), h('div', { class: 'row' },
      h('button', { class: 'btn primary', tip: '같은 조건으로 다시 만듭니다', onclick: async (e) => { busy(e.currentTarget, true); try { const n = await api.post(`/api/delf/tests/${id}/retry`); location.hash = '#/exam/' + n.id; } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); } } }, '다시 만들기'),
      h('button', { class: 'btn ghost', tip: '이 시험을 지웁니다', onclick: async () => { await api.del('/api/delf/tests/' + id); location.hash = '#/exam'; } }, '지우기'))));
    main.replaceChildren(page); return;
  }
  if (t.state === 'answered') {
    page.append(h('div', { class: 'sheet' }, h('p', {}, t.error ? ['채점하지 못했습니다: ', t.error] : '채점을 기다리는 중입니다.'),
      h('button', { class: 'btn primary', tip: '낸 답으로 다시 채점합니다', onclick: async (e) => { busy(e.currentTarget, true); try { await api.post(`/api/delf/tests/${id}/retry`); runTest(id); } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); } } }, '다시 채점')));
    main.replaceChildren(page); return;
  }
  if (t.state === 'done') { page.append(...resultView(t)); main.replaceChildren(page); return; }
  // 풀 차례
  if (t.mode === 'drill' || t.area === 'co' || t.area === 'ce') runMcq(t, page);
  else if (t.area === 'pe') runPe(t, page);
  else (t.mode === 'diag' ? runPoDiag : runPo)(t, page);
  main.replaceChildren(page);
}
function examClock(minutes) {
  const t0 = Date.now(); const el = h('span', { class: 'dl-clock', tip: minutes ? `권하는 시간 ${minutes}분(넘어도 낼 수 있음)` : '지난 시간' }, ic('clock'), h('b', {}, '0:00'), minutes ? h('small', {}, ` / ${minutes}:00`) : null);
  const tm = setInterval(() => { if (!document.body.contains(el)) return clearInterval(tm); const s = (Date.now() - t0) / 1000; el.querySelector('b').textContent = fmtSec(s); el.classList.toggle('late', !!(minutes && s > minutes * 60)); }, 500);
  return { el, sec: () => Math.round((Date.now() - t0) / 1000) };
}

// 듣기 대본: 한 줄씩 F:(여자) · H:(남자) · N:(안내) 목소리로
const FEM = /denise|julie|hortense|eloise|élo|vivienne|brigitte|celeste|coralie|jacqueline|yvette|amelie|amélie|audrey|virginie|marie|léa|charline|sylvie|female|femme|elvira|ximena|helena|laura|sabina|dalia|abril|estrella|irene|lia|triana|vera|paulina|monica|mónica/i;
const MAS = /henri|paul|claude|remy|rémy|gérard|gerard|alain|maurice|jérôme|jerome|yves|antoine|thomas|guillaume|louis|\bmale|homme|alvaro|álvaro|pablo|jorge|raul|raúl|arnau|dario|elias|nil|saul|teo|diego|juan/i;
function scriptLines(text) {
  return String(text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^([FHN])\s*[:：]\s*(.*)$/); return m ? { who: m[1], t: m[2] } : { who: 'N', t: l }; });
}
function playScript(text, onend) {
  if (!('speechSynthesis' in window)) { toast('이 브라우저는 음성 읽기를 지원하지 않습니다.', 'err'); return; }
  speechSynthesis.cancel();
  const vs = TTS.voices.slice();
  const best = (re) => vs.find((v) => re.test(v.name) && /natural|online/i.test(v.name)) || vs.find((v) => re.test(v.name));
  const base = TTS.voice(); const vf = best(FEM) || base; const vm = best(MAS) || base;
  const lines = scriptLines(text);
  lines.forEach((ln, i) => {
    const u = new SpeechSynthesisUtterance(ln.t); u.lang = LP.tts;
    const v = ln.who === 'F' ? vf : ln.who === 'H' ? vm : base; if (v) u.voice = v;
    u.pitch = ln.who === 'H' && vm === vf ? 0.75 : ln.who === 'F' && vm === vf ? 1.15 : 1;
    u.rate = (S.settings.rate || 0.9) * 1.02;
    if (i === lines.length - 1) { u.onend = () => onend && onend(); u.onerror = () => onend && onend(); }
    speechSynthesis.speak(u);
  });
}

function runMcq(t, page) {
  const key = 'hm.ans.' + t.id;
  const ans = JSON.parse(localStorage.getItem(key) || '{}');
  const plays = JSON.parse(localStorage.getItem(key + '.plays') || '{}');
  const clock = examClock(t.minutes);
  page.append(h('div', { class: 'row dl-bar' }, h('span', { class: 'muted' }, t.area === 'co' ? `들은 뒤 답을 고르세요. 듣기는 ${t.plays || 2}번까지(시험처럼).` : t.mode === 'drill' ? '빈칸에 맞는 것을 고르세요.' : '글을 읽고 답을 고르세요.'), h('span', { class: 'spacer' }), clock.el));
  const n = t.parts.reduce((s, p) => s + p.questions.length, 0);
  const cnt = h('b', {});
  const paintCnt = () => { cnt.textContent = `${Object.keys(ans).length} / ${n}`; };
  t.parts.forEach((p, pi) => {
    const sec = h('div', { class: 'sheet dl-part' });
    sec.append(h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, t.parts.length > 1 ? `${pi + 1}. ` : '', p.title || p.genre), h('span', { class: 'chip lv' }, levelName(p.level)), p.genre ? h('span', { class: 'muted small', lang: 'fr' }, p.genre) : null),
      p.intro_ko ? h('div', { class: 'muted dl-intro' }, p.intro_ko) : null);
    if (t.area === 'co') {
      const left = () => (t.plays || 2) - (plays[pi] || 0);
      const btn = h('button', { class: 'btn primary', tip: '대본을 기계 음성으로 읽어 줍니다' });
      const paintBtn = () => { btn.replaceChildren(ic('play'), left() > 0 ? `듣기 (남은 ${left()}번)` : '듣기 끝'); btn.disabled = left() <= 0; };
      btn.addEventListener('click', () => { if (left() <= 0) return; plays[pi] = (plays[pi] || 0) + 1; localStorage.setItem(key + '.plays', JSON.stringify(plays)); paintBtn(); btn.classList.add('playing'); playScript(p.text, () => btn.classList.remove('playing')); });
      paintBtn();
      sec.append(h('div', { class: 'row dl-play' }, btn, h('button', { class: 'btn ghost sm', tip: '읽어 주기를 멈춥니다(남은 횟수는 그대로 줄어든 채)', onclick: () => TTS.stop() }, ic('stop'), '멈춤'), h('span', { class: 'muted small' }, '대본은 채점한 뒤에 보입니다.')));
    } else if (p.text) {
      sec.append(h('div', { class: 'dl-text', lang: 'fr' }, p.text.split(/\n\s*\n/).map((para) => h('p', {}, para))));
    }
    p.questions.forEach((q, qi) => {
      const k = `${pi}-${qi}`;
      sec.append(h('div', { class: 'dl-q' },
        h('div', { class: 'dl-qq' }, h('span', { class: 'dl-qn' }, qi + 1), h('span', { lang: 'fr' }, q.q), q.q_ko ? h('button', { class: 'btn sm ghost dl-ko', tip: '한국어 뜻 보기 · 가리기', onclick: (e) => { e.currentTarget.nextSibling.hidden = !e.currentTarget.nextSibling.hidden; } }, '뜻') : null, q.q_ko ? h('small', { class: 'muted', hidden: true }, q.q_ko) : null),
        h('div', { class: 'dl-opts' }, q.options.map((o, oi) => h('label', { class: 'dl-opt' }, h('input', { type: 'radio', name: 'q' + k, value: oi, checked: ans[k] === oi, onchange: () => { ans[k] = oi; localStorage.setItem(key, JSON.stringify(ans)); paintCnt(); } }), h('span', { lang: 'fr' }, o))))));
    });
    page.append(sec);
  });
  paintCnt();
  page.append(h('div', { class: 'row dl-submit' }, h('span', { class: 'muted' }, '고른 답 ', cnt), h('span', { class: 'spacer' }),
    h('button', { class: 'btn primary xl', tip: '고른 답을 내고 바로 채점합니다', onclick: async (e) => {
      const miss = n - Object.keys(ans).length;
      if (miss && !confirm(`아직 ${miss}문제를 안 골랐습니다. 이대로 채점할까요? (안 고른 문제는 틀린 것으로 셉니다)`)) return;
      busy(e.currentTarget, true); TTS.stop();
      try { await api.post(`/api/delf/tests/${t.id}/submit`, { answers: ans, sec: clock.sec(), plays }); localStorage.removeItem(key); localStorage.removeItem(key + '.plays'); toast('채점했습니다.'); runTest(t.id); }
      catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); }
    } }, ic('check'), '채점하기')));
}

function runPe(t, page) {
  const key = 'hm.pe.' + t.id;
  const clock = examClock(t.minutes);
  const ta = h('textarea', { class: 'in dl-write', tip: '여기에 씁니다. 이 브라우저에 저절로 저장됩니다', rows: 16, lang: 'fr', spellcheck: 'false', placeholder: '여기에 프랑스어로 씁니다. 쓰는 동안 저절로 저장됩니다.' }, localStorage.getItem(key) || '');
  const wc = h('b', {});
  const count = () => { const n = (ta.value.match(/[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ0-9]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+)*/g) || []).length; wc.textContent = `${n} / ${t.words}낱말`; wc.classList.toggle('ok', n >= t.words); return n; };
  ta.addEventListener('input', () => { localStorage.setItem(key, ta.value); count(); });
  page.append(h('div', { class: 'row dl-bar' }, h('span', { class: 'muted' }, `${t.genre || ''} · 최소 ${t.words}낱말`), h('span', { class: 'spacer' }), clock.el),
    h('div', { class: 'sheet dl-task' }, h('div', { lang: 'fr', class: 'dl-sit' }, t.situation), h('div', { lang: 'fr', class: 'dl-cons' }, t.task),
      h('details', {}, h('summary', {}, '한국어로 보기'), h('div', { class: 'muted' }, t.task_ko)),
      t.checks?.length ? h('div', { class: 'dl-checks' }, h('span', { class: 'muted small' }, '채점 때 보는 것'), ...t.checks.map((c) => h('span', { class: 'chip' }, c))) : null),
    h('div', { class: 'sheet' }, ta, h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'muted' }, '쓴 낱말 '), wc, h('span', { class: 'spacer' }),
      h('button', { class: 'btn primary xl', tip: '쓴 글을 내고 AI 채점을 받습니다(20초~1분)', onclick: async (e) => {
        const n = count();
        if (n < t.words * 0.5 && !confirm(`아직 ${n}낱말입니다(최소 ${t.words}). 그래도 채점할까요?`)) return;
        busy(e.currentTarget, true);
        try { await api.post(`/api/delf/tests/${t.id}/submit`, { text: ta.value, sec: clock.sec() }); localStorage.removeItem(key); runTest(t.id); }
        catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); }
      } }, ic('check'), '채점 받기'))));
  count();
}

// 말하기 시험(짧은 시험 · 시험처럼): ① 준비 → ② 독백 → ③ 시험관 질문 → 채점
function runPo(t, page) {
  const key = 'hm.po.' + t.id;
  const st = Object.assign({ stage: 1, mono: '', answers: [], memo: '' }, JSON.parse(localStorage.getItem(key) || '{}'));
  const save = () => localStorage.setItem(key, JSON.stringify(st));
  const steps = h('div', { class: 'dl-steps' });
  const body = h('div', {});
  page.append(steps, body);
  const paintSteps = () => steps.replaceChildren(...[['1', '준비'], ['2', '독백'], ['3', '질문에 답하기'], ['4', '채점']].map(([n, tt], i) => h('span', { class: 'dl-step' + (st.stage === i + 1 ? ' on' : st.stage > i + 1 ? ' done' : '') }, h('b', {}, n), tt)));
  const docBox = (open) => h('details', { class: 'sheet dl-doc', open }, h('summary', {}, '문서와 과제'), h('div', { lang: 'fr', class: 'dl-text' }, t.document.split(/\n\s*\n/).map((x) => h('p', {}, x))), h('div', { lang: 'fr', class: 'dl-cons' }, t.task), h('details', {}, h('summary', {}, '한국어로'), h('div', { class: 'muted' }, t.task_ko)));
  const memo = () => { const m = h('textarea', { class: 'in', tip: '준비 메모 — 독백 때 옆에 보입니다', rows: 5, placeholder: '준비 메모(시험장에서도 메모를 보며 말합니다) — 채점에는 쓰지 않음', oninput: (e) => { st.memo = e.target.value; save(); } }, st.memo); return m; };
  const draw = async () => {
    paintSteps();
    if (st.stage === 1) {
      const left = h('b', {}, fmtSec(t.prep * 60)); const t0 = Date.now();
      const tm = setInterval(() => { if (!document.body.contains(left)) return clearInterval(tm); const r = t.prep * 60 - (Date.now() - t0) / 1000; left.textContent = fmtSec(r); left.classList.toggle('late', r < 60); if (r <= 0) { clearInterval(tm); toast('준비 시간이 끝났습니다.'); } }, 500);
      const ex = await exprData().catch(() => ({ items: [] }));
      const pins = ex.items.filter((e) => e.pin);
      const sugg = pins.length ? pins : ex.items.filter((e) => ['intro', 'concession', 'conclusion'].includes(e.fn) && e.lv === 'B2').slice(0, 6);
      body.replaceChildren(docBox(true),
        h('div', { class: 'sheet' }, h('div', { class: 'row' }, h('b', {}, '준비'), h('span', { class: 'muted small' }, '남은 시간 '), left, h('span', { class: 'spacer' }), h('span', { class: 'muted small' }, `말할 시간 목표 ${t.talk}분`)), memo(),
          h('details', { class: 'dl-help', open: t.mode !== 'exam' }, h('summary', { tip: '시험처럼 하려면 접어 두세요' }, '도움 보기 — 문제 제기 세 안 · 계획 · 써 볼 표현'),
            h('div', { class: 'muted small' }, '문제 제기(problématique) 예'), h('ol', { lang: 'fr' }, t.problems.map((x) => h('li', {}, x))),
            h('div', { class: 'muted small' }, '계획 틀'), h('div', { class: 'dl-plan' }, t.plan_ko),
            h('div', { class: 'muted small' }, '써 볼 표현'), exprChips(sugg.map((e) => e.id), ex.items)),
          h('div', { class: 'row', style: { marginTop: '12px' } }, h('span', { class: 'spacer' }), h('button', { class: 'btn primary xl', tip: '준비를 마치고 독백을 시작합니다(남은 준비 시간이 있어도 됨)', onclick: () => { st.stage = 2; save(); draw(); } }, '준비 끝 — 독백으로', ic('arrow')))));
    } else if (st.stage === 2) {
      const mic = micPanel({ label: '독백 시작', stopLabel: '독백 끝', big: true, maxSec: t.talk * 60 + 90, tipStart: `주제와 문제를 밝히고, 계획대로 ${t.talk}분쯤 말합니다`,
        onDone: async (res) => {
          try { const s = await saveSpeech({ kind: 'test', testId: t.id, part: 'mono', prompt: t.task, title: t.title, level: t.level }, res); st.mono = s.id; st.stage = 3; save(); toast(`독백 ${fmtSec(res.sec)} · 분당 ${s.metrics.wpm}낱말`); draw(); }
          catch (e) { toast(e.message, 'err'); }
        } });
      body.replaceChildren(docBox(false), h('div', { class: 'sheet' }, h('div', { class: 'row' }, h('b', {}, '독백'), h('span', { class: 'muted small' }, `목표 ${t.talk}분 · 도입(주제 · 문제 · 계획) → 논거와 예 → 결론`)), mic.el, h('div', { class: 'dl-memo' }, h('span', { class: 'muted small' }, '내 메모'), h('div', {}, st.memo || '(없음)'))));
    } else if (st.stage === 3) {
      const i = st.answers.length;
      if (i >= t.followups.length) { st.stage = 4; save(); return draw(); }
      const f = t.followups[i];
      const say = () => TTS.speak(f.q, { rate: 0.95 });
      const mic = micPanel({ label: '답하기', stopLabel: '답 끝', maxSec: 150, tipStart: '시험관의 질문에 답합니다. 반론이면 인정할 것은 인정하고 내 관점을 지킵니다',
        onDone: async (res) => {
          try { const s = await saveSpeech({ kind: 'test', testId: t.id, part: 'q' + (i + 1), prompt: f.q, title: t.title, level: t.level }, res); st.answers.push(s.id); save(); draw(); }
          catch (e) { toast(e.message, 'err'); }
        } });
      body.replaceChildren(h('div', { class: 'sheet dl-examiner' }, h('div', { class: 'row' }, h('b', {}, `시험관 질문 ${i + 1} / ${t.followups.length}`), h('span', { class: 'spacer' }), h('button', { class: 'btn sm', tip: '시험관 질문을 다시 듣기', onclick: say }, ic('volume'), '다시 듣기')),
        h('div', { class: 'dl-eq', lang: 'fr' }, f.q), h('details', {}, h('summary', {}, '한국어 뜻'), h('div', { class: 'muted' }, f.q_ko)), mic.el));
      setTimeout(say, 300);
    } else {
      body.replaceChildren(h('div', { class: 'sheet dl-wait' }, h('span', { class: 'spin big' }), h('b', {}, '채점을 맡기는 중…')));
      try { await api.post(`/api/delf/tests/${t.id}/submit`, { sessions: { mono: st.mono, answers: st.answers } }); localStorage.removeItem(key); runTest(t.id); }
      catch (e) { body.replaceChildren(h('div', { class: 'sheet' }, h('p', {}, e.message), h('button', { class: 'btn primary', tip: '채점 맡기기를 다시 합니다', onclick: draw }, '다시'))); }
    }
  };
  draw();
}

// 말하기 진단: ① 문장 3개 소리 내어 읽기 → ② 질문 3개(A2 · B1 · B2)
function runPoDiag(t, page) {
  const key = 'hm.po.' + t.id;
  const st = Object.assign({ read: [], answers: [] }, JSON.parse(localStorage.getItem(key) || '{}'));
  const save = () => localStorage.setItem(key, JSON.stringify(st));
  const body = h('div', {});
  page.append(h('p', { class: 'lead' }, '① 문장 3개를 소리 내어 읽고 ② 질문 3개에 답합니다. 듣기 버튼은 읽은 뒤에 눌러 견줘 보세요.'), body);
  const draw = async () => {
    const ri = st.read.length;
    if (ri < t.read.length) {
      const r = t.read[ri];
      const res = h('div', {});
      const mic = micPanel({ label: '소리 내어 읽기', autoStop: 1.8, maxSec: 30, onDone: async (x) => {
        try {
          const s = await saveSpeech({ kind: 'test', testId: t.id, part: 'read' + (ri + 1), ref: r.fr, title: t.title }, x);
          res.replaceChildren(diffView(r.fr, s.diff), h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'chip' }, `맞게 들림 ${s.diff.acc}%`), h('button', { class: 'btn sm ghost', tip: '원문을 기계 음성으로 듣고 견줘 보기', onclick: () => TTS.speak(r.fr) }, ic('volume'), '원문 듣기'), h('span', { class: 'spacer' }),
            h('button', { class: 'btn primary', tip: '다음 문장으로', onclick: () => { st.read.push(s.id); save(); draw(); } }, '다음', ic('arrow'))));
        } catch (e) { toast(e.message, 'err'); }
      } });
      body.replaceChildren(h('div', { class: 'sheet' }, h('div', { class: 'row' }, h('b', {}, `① 소리 내어 읽기 ${ri + 1} / ${t.read.length}`), h('span', { class: 'chip lv' }, r.level)),
        h('div', { class: 'sp-sent', lang: 'fr' }, r.fr), mic.el, res));
      return;
    }
    const qi = st.answers.length;
    if (qi < t.questions.length) {
      const q = t.questions[qi];
      const mic = micPanel({ label: '답하기', stopLabel: '답 끝', maxSec: q.seconds + 20, countdown: true, onDone: async (x) => {
        try { const s = await saveSpeech({ kind: 'test', testId: t.id, part: 'q' + (qi + 1), prompt: q.q, title: t.title }, x); st.answers.push(s.id); save(); draw(); }
        catch (e) { toast(e.message, 'err'); }
      } });
      body.replaceChildren(h('div', { class: 'sheet dl-examiner' }, h('div', { class: 'row' }, h('b', {}, `② 질문 ${qi + 1} / ${t.questions.length}`), h('span', { class: 'chip lv' }, q.level), h('span', { class: 'muted small' }, `약 ${q.seconds}초`), h('span', { class: 'spacer' }), h('button', { class: 'btn sm', tip: '질문을 다시 듣기', onclick: () => TTS.speak(q.q) }, ic('volume'), '듣기')),
        q.level === 'B2' && t.document ? h('div', { class: 'dl-text', lang: 'fr' }, t.document) : null,
        h('div', { class: 'dl-eq', lang: 'fr' }, q.q), h('details', {}, h('summary', {}, '한국어 뜻'), h('div', { class: 'muted' }, q.q_ko)), mic.el));
      setTimeout(() => TTS.speak(q.q), 300);
      return;
    }
    body.replaceChildren(h('div', { class: 'sheet dl-wait' }, h('span', { class: 'spin big' }), h('b', {}, '채점을 맡기는 중…')));
    try { await api.post(`/api/delf/tests/${t.id}/submit`, { sessions: { read: st.read, answers: st.answers } }); localStorage.removeItem(key); runTest(t.id); }
    catch (e) { body.replaceChildren(h('div', { class: 'sheet' }, h('p', {}, e.message), h('button', { class: 'btn primary', tip: '채점 맡기기를 다시 합니다', onclick: draw }, '다시'))); }
  };
  draw();
}

// ---------- 결과 ----------
function resultView(t) {
  const r = t.result || {}; const out = [];
  const v = VERDICT[r.verdict] || ['', '', ''];
  out.push(h('div', { class: 'sheet dl-res' },
    h('div', { class: 'dl-score' }, h('b', {}, r.s25 ?? '—'), h('small', {}, '/ 25'), h('div', { class: 'muted small' }, r.n ? `${r.n}문제 가운데 ${r.ok}개 맞힘` : 'AI 채점 · 항목 합을 25점으로')),
    h('div', { class: 'grow' },
      h('div', { class: 'row' }, t.mode !== 'diag' && v[0] ? h('span', { class: 'chip ' + v[1], tip: v[2] }, `${levelName(t.level)} ${v[0]}`) : null,
        r.est ? h('span', { class: 'chip acc dl-big', tip: t.mode === 'diag' ? '이 진단으로 잰 수준 — 연습 수준이 이것에 맞춰집니다' : '이 결과로 잰 수준' }, `${t.mode === 'diag' ? '잰 수준' : '보인 수준'} ${levelName(r.est)}`) : null,
        h('span', { class: 'muted small' }, whenText(t.finished), t.sec ? ` · ${fmtSec(t.sec)} 걸림` : '')),
      scoreBar(r.s25, S.delfGoal?.target?.[t.area] || 15),
      r.overall ? h('p', { class: 'sp-overall' }, r.overall) : null,
      h('div', { class: 'muted small', tip: '듣기 · 읽기는 맞힌 비율, 쓰기 · 말하기는 AI가 항목마다 0~4로 매긴 합을 25점으로 바꾼 값입니다' }, '공식 채점이 아닌 연습 기록입니다(25점으로 바꾼 값).'))));
  if (t.parts) out.push(...mcqResult(t));
  if (r.criteria) out.push(critView(r));
  if (t.area === 'po' && r.measured) out.push(poMeasured(t, r.measured));
  if (r.errors?.length) out.push(h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, `고칠 문장 ${r.errors.length}`), errorList(r.errors), h('div', { class: 'muted small' }, '모두 ', h('a', { href: '#/mistakes', tip: '실수 노트로' }, '실수 노트'), '에 들어갔습니다.')));
  if (r.better?.fix) out.push(h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, '다듬은 예'), h('div', { class: 'mx-said', lang: 'fr' }, r.better.said), h('div', { class: 'mx-fix', lang: 'fr' }, r.better.fix, ' ', h('button', { class: 'btn sm ghost', tip: '다듬은 예 듣기', onclick: () => TTS.speak(r.better.fix) }, ic('volume')))));
  if (r.good?.length) out.push(h('div', { class: 'sp-goodlist' }, ic('sparkle'), ' 잘한 점: ', r.good.join(' · ')));
  if (t.area === 'pe' && t.response) out.push(h('details', { class: 'sheet' }, h('summary', {}, `내가 쓴 글 (${t.response.words}낱말)`), h('div', { class: 'dl-text', lang: 'fr' }, t.response.text.split(/\n+/).map((x) => h('p', {}, x)))));
  out.push(h('div', { class: 'row', style: { marginTop: '16px' } },
    t.mode === 'drill' ? h('button', { class: 'btn primary', tip: '같은 실수 묶음으로 새 문제 6개', onclick: async (e) => { busy(e.currentTarget, true); try { const n = await api.post('/api/delf/make', { mode: 'drill', group: t.group }); location.hash = '#/exam/' + n.id; } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); } } }, ic('refresh'), '한 번 더 연습')
      : h('a', { class: 'btn primary', href: `#/exam/new/${t.area}${t.mode === 'exam' ? '/exam' : ''}`, tip: '같은 영역 · 같은 종류로 새 문제' }, '같은 종류 새 시험'),
    h('a', { class: 'btn', href: '#/delf', tip: '영역별 점수 · 강화할 것' }, '내 실력'), h('a', { class: 'btn ghost', href: '#/mistakes', tip: '이 시험에서 틀린 것도 들어 있습니다' }, '실수 노트'),
    h('span', { class: 'spacer' }), h('button', { class: 'btn ghost danger', tip: '이 시험 기록을 지웁니다(실수 노트는 남음)', onclick: async () => { if (!confirm('이 시험 기록을 지울까요? (실수 노트의 항목은 남습니다)')) return; await api.del('/api/delf/tests/' + t.id); location.hash = '#/exam'; } }, ic('trash'), '지우기')));
  return out;
}
function critView(r) {
  return h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, '채점표 항목'), h('div', { class: 'dl-crit' }, r.criteria.map((c) => {
    const [cls, txt] = step3(c.score);
    return h('div', { class: 'dl-cr ' + cls }, h('b', {}, c.name), h('span', { class: 'dl-dots', tip: `0~4 가운데 ${c.score} (3 = 이 수준 충족)` }, [0, 1, 2, 3].map((k) => h('i', { class: k < c.score ? 'on' : '' }))), h('span', { class: 'st' }, txt), h('span', { class: 'cm' }, c.comment));
  })));
}
function poMeasured(t, m) {
  const box = h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, '잰 숫자'), speakTiles({ sec: m.sec, wpm: m.wpm, conn: m.conn }, {}),
    h('div', { class: 'muted small' }, `1분당 긴 멈춤 ${m.pausesPerMin}번`, m.readAcc !== undefined ? ` · 소리 내어 읽기 맞게 들림 ${m.readAcc}%` : ''),
    m.read ? h('div', { class: 'sp-chips' }, m.read.map((x) => h('span', { class: 'chip' }, `${x.level} ${x.acc ?? '—'}%`))) : null);
  const ses = t.response?.sessions || {};
  const ids = [...(ses.read || []), ses.mono, ...(ses.answers || [])].filter(Boolean);
  const list = h('div', { class: 'sp-log' }); box.append(h('h3', {}, '내가 한 말'), list);
  (async () => {
    for (const id of ids) {
      try {
        const s = await api.get('/api/speak/' + id);
        list.append(h('div', { class: 'dl-said' }, h('div', { class: 'row' }, h('span', { class: 'chip' }, s.part === 'mono' ? '독백' : /^read/.test(s.part) ? '읽기 ' + s.part.slice(4) : '질문 ' + (s.part || '').slice(1)), s.prompt ? h('span', { class: 'muted small grow', lang: 'fr' }, s.prompt) : h('span', { class: 'grow' }), h('span', { class: 'muted small' }, fmtSec(s.metrics.sec)), audioBtn(s, '듣기')),
          s.ref && s.diff ? diffView(s.ref, s.diff) : h('div', { class: 'sp-tr', lang: 'fr' }, s.transcript)));
      } catch { /* 지운 기록 */ }
    }
  })();
  return box;
}
function mcqResult(t) {
  const r = t.result; const out = [];
  const tbl = (obj, names) => h('div', { class: 'dl-by' }, Object.entries(obj).map(([k, [ok, n]]) => h('div', { class: 'dl-byc' + (ok / n >= 0.7 ? ' ok' : ok / n < 0.5 ? ' low' : '') }, h('b', {}, names[k] || levelName(k)), h('span', {}, `${ok} / ${n}`))));
  out.push(h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, t.mode === 'diag' ? '수준별' : '문제 종류별'), t.mode === 'diag' ? tbl(r.byLevel, {}) : tbl(r.byType, QT_KO),
    t.mode === 'diag' ? h('div', { class: 'muted small' }, '쉬운 수준부터 3문제 가운데 2개 넘게 맞힌 데까지를 지금 수준으로 봅니다.') : h('div', { class: 'muted small' }, '틀린 문제는 실수 노트의 「이해(문제 틀림)」에 종류별로 모입니다.'),
    t.rule_ko ? h('div', { class: 'note' }, t.rule_ko) : null));
  t.parts.forEach((p, pi) => {
    const sec = h('div', { class: 'sheet dl-part' }, h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, t.parts.length > 1 ? `${pi + 1}. ` : '', p.title || p.genre), h('span', { class: 'chip lv' }, levelName(p.level))));
    if (p.text) sec.append(h('details', {}, h('summary', {}, t.area === 'co' ? '대본 보기' : '글 보기'), t.area === 'co' ? h('div', { class: 'dl-script', lang: 'fr' }, scriptLines(p.text).map((l) => h('div', {}, h('b', {}, { F: '여', H: '남', N: '안내' }[l.who] + ' '), l.t)), h('button', { class: 'btn sm', tip: '대본을 다시 듣기(채점 뒤에는 횟수 제한 없음)', onclick: () => playScript(p.text) }, ic('play'), '다시 듣기')) : h('div', { class: 'dl-text', lang: 'fr' }, p.text.split(/\n\s*\n/).map((x) => h('p', {}, x)))));
    p.questions.forEach((q, qi) => sec.append(h('div', { class: 'dl-q ' + (q.right ? 'right' : 'wrong') },
      h('div', { class: 'dl-qq' }, h('span', { class: 'dl-qn' }, q.right ? ic('check') : ic('close')), h('span', { lang: 'fr' }, q.q), h('span', { class: 'chip lv' }, QT_KO[q.type] || q.type)),
      h('div', { class: 'dl-opts' }, q.options.map((o, oi) => h('div', { class: 'dl-opt res' + (oi === q.answer ? ' ans' : '') + (oi === q.mine && oi !== q.answer ? ' mine' : '') }, h('span', { lang: 'fr' }, o), oi === q.answer ? h('small', {}, '정답') : oi === q.mine ? h('small', {}, '내 답') : null))),
      h('div', { class: 'dl-why' }, q.why, q.quote ? h('div', { class: 'dl-quote', lang: 'fr' }, '« ', q.quote, ' »') : null))));
    out.push(sec);
  });
  return out;
}

// ---------- 실수 노트 ----------
const MX_CAT = { gram: '문법', lex: '어휘', conn: '연결어 · 구성', reg: '말투', spell: '철자', task: '과제', pron: '발음', comp: '이해' };
PAGES.mistakes = async (areaArg) => {
  const main = $('#main');
  let d;
  try { d = await api.get('/api/mistakes'); } catch (e) { main.replaceChildren(h('div', { class: 'page empty' }, e.message)); return; }
  const pref = JSON.parse(localStorage.getItem('hm.mx') || '{}');
  const st = { tab: pref.tab || 'groups', area: AREA[areaArg] ? areaArg : (pref.area || ''), cat: '' };
  const save = () => localStorage.setItem('hm.mx', JSON.stringify({ tab: st.tab, area: st.area }));
  const sm = d.summary;
  const page = h('div', { class: 'page dl-page' });
  page.append(h('h1', { class: 'pt' }, '실수 노트'),
    h('p', { class: 'lead' }, '말하기 · 쓰기에서 고친 문장, 듣기 · 읽기에서 틀린 문제, 따라 말하기에서 두 번 넘게 다르게 들린 낱말이 저절로 모입니다. 같은 실수가 또 나오면 횟수가 늘고, 묶음으로 연습 문제를 풀 수 있습니다.'));
  page.append(h('div', { class: 'tiles' },
    h('div', { class: 'tile', tip: '모든 실수가 나온 횟수 합' }, h('div', { class: 'v' }, sm.total), h('div', { class: 'k' }, `모두 (${sm.items}가지)`)),
    h('div', { class: 'tile', tip: '최근 14일에 나온 횟수' }, h('div', { class: 'v' }, sm.recent), h('div', { class: 'k' }, '최근 2주')),
    h('div', { class: 'tile', tip: '「고쳤음」으로 표시하지 않은 것' }, h('div', { class: 'v' }, sm.open), h('div', { class: 'k' }, '아직 남은 것')),
    h('div', { class: 'tile', tip: '고쳤음으로 표시했거나 묶음 연습을 다 맞힌 것' }, h('div', { class: 'v' }, sm.items - sm.open), h('div', { class: 'k' }, '고친 것'))));
  const tabs = h('div', { class: 'seg' }); const areas = h('div', { class: 'seg' }); const cats = h('div', { class: 'sp-fns' }); const list = h('div', {});
  page.append(h('div', { class: 'row sp-bar' }, tabs, h('span', { class: 'spacer' }), areas), cats, list);
  const items = d.items;
  const paint = () => {
    tabs.replaceChildren(...[['groups', '자주 틀리는 것'], ['all', '모두'], ['fixed', '고친 것']].map(([k, t]) => h('button', { class: st.tab === k ? 'on' : '', tip: { groups: '같은 종류끼리 묶어 많이 틀린 것부터', all: '남은 실수를 하나씩', fixed: '고쳤다고 표시한 것 · 연습을 다 맞힌 것' }[k], onclick: () => { st.tab = k; save(); paint(); } }, t)));
    areas.replaceChildren(...[['', '모든 영역'], ...Object.entries(AREA).map(([k, v]) => [k, v.ko])].map(([k, t]) => h('button', { class: st.area === k ? 'on' : '', tip: k ? `${t}에서 나온 실수만` : '모든 영역', onclick: () => { st.area = k; save(); paint(); } }, t)));
    const byCat = {}; for (const x of items) if (!st.area || x.area === st.area) byCat[x.cat] = (byCat[x.cat] || 0) + 1;
    cats.replaceChildren(h('button', { class: 'chip' + (!st.cat ? ' acc' : ''), tip: '모든 갈래 보기', onclick: () => { st.cat = ''; paint(); } }, '모든 갈래'), ...Object.entries(byCat).map(([k, n]) => h('button', { class: 'chip' + (st.cat === k ? ' acc' : ''), tip: d.cats[k], onclick: () => { st.cat = k; paint(); } }, `${MX_CAT[k] || k} ${n}`)));
    const rows = items.filter((x) => (!st.area || x.area === st.area) && (!st.cat || x.cat === st.cat));
    list.replaceChildren();
    if (!rows.length) { list.append(h('div', { class: 'sheet empty' }, items.length ? '고른 조건에 맞는 실수가 없습니다.' : '아직 모인 실수가 없습니다. 1분 요약이나 시험을 하면 저절로 모입니다.')); return; }
    if (st.tab === 'groups') {
      const gs = sm.groups.filter((g) => rows.some((x) => x.group === g.key && !x.fixed));
      if (!gs.length) list.append(h('div', { class: 'sheet empty' }, '남은 실수가 없습니다. 「고친 것」에서 볼 수 있습니다.'));
      for (const g of gs) list.append(groupCard(g, rows.filter((x) => x.group === g.key), paint));
    } else {
      const rs = rows.filter((x) => (st.tab === 'fixed') === !!x.fixed);
      if (!rs.length) list.append(h('div', { class: 'sheet empty' }, st.tab === 'fixed' ? '아직 고친 것으로 표시한 실수가 없습니다.' : '남은 실수가 없습니다.'));
      for (const x of rs) list.append(mxCard(x, paint));
    }
  };
  paint();
  main.replaceChildren(page);
};
function groupCard(g, rows, repaint) {
  const open = h('div', { class: 'mx-gitems', hidden: true }, rows.map((x) => mxCard(x, repaint)));
  const trend = g.before && g.recent > g.before ? h('small', { class: 'down', tip: '최근 2주가 그 전 2주보다 많음' }, '늘어남') : g.recent < g.before ? h('small', { class: 'up', tip: '최근 2주가 그 전 2주보다 적음' }, '줄어듦') : null;
  let act;
  if (g.cat === 'pron') act = h('a', { class: 'btn sm', href: '#/shadow', tip: '따라 말하기로 연습' }, ic('mic'), '따라 말하기');
  else if (g.cat === 'comp') act = h('a', { class: 'btn sm', href: `#/exam/new/${g.area}/${g.topic}`, tip: `${QT_KO[g.topic] || ''} 문제를 많이 넣은 짧은 시험` }, '짧은 시험');
  else act = h('button', { class: 'btn sm primary', tip: 'AI가 이 실수만 겨눈 빈칸 문제 6개를 만듭니다. 다 맞히면 이 묶음을 「고친 것」으로 표시합니다', onclick: async (e) => { busy(e.currentTarget, true); try { const t = await api.post('/api/delf/make', { mode: 'drill', group: g.key }); location.hash = '#/exam/' + t.id; } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); } } }, ic('sparkle'), '연습 문제 6개');
  const last = g.drills[g.drills.length - 1];
  return h('div', { class: 'mx-group' },
    h('div', { class: 'row' }, h('span', { class: 'chip' }, MX_CAT[g.cat] || g.cat), h('b', { class: 'mx-gname', lang: g.cat === 'pron' ? 'fr' : null }, g.name), g.cat === 'comp' ? null : h('span', { class: 'muted small' }, g.areaKo), h('span', { class: 'spacer' }),
      h('span', { class: 'mx-n', tip: '모두 나온 횟수' }, h('b', {}, g.n), '번'), h('span', { class: 'muted small', tip: '최근 14일 · 그 전 14일' }, `최근 2주 ${g.recent} · 그 전 ${g.before} `, trend)),
    h('div', { class: 'row', style: { marginTop: '8px' } }, act, last ? h('span', { class: 'chip' + (last.ok === last.total ? ' ok' : ''), tip: '마지막 연습 문제 결과' }, `연습 ${last.ok}/${last.total} · ${whenText(last.at)}`) : null,
      h('span', { class: 'spacer' }), h('button', { class: 'btn sm ghost', tip: '이 묶음의 실수를 하나씩 봅니다', onclick: (e) => { open.hidden = !open.hidden; e.currentTarget.textContent = open.hidden ? `실수 ${rows.length}개 보기` : '접기'; } }, `실수 ${rows.length}개 보기`)),
    open);
}
function mxCard(x, repaint) {
  const srcLink = (s) => !s ? null : s.kind === 'test' ? h('a', { class: 'small', href: '#/exam/' + s.id, tip: '이 실수가 나온 시험' }, '시험에서') : h('a', { class: 'small', href: '#/speaklog/' + s.id, tip: '이 실수가 나온 말하기 기록' }, s.kind === 'shadow' ? '따라 말하기에서' : '1분 요약에서');
  const fixBtn = h('button', { class: 'btn sm' + (x.fixed ? ' soft' : ''), tip: x.fixed ? '「고친 것」에서 다시 「남은 것」으로' : '이제 안 틀린다고 표시(다시 나오면 저절로 남은 것으로 돌아옴)', onclick: async () => { try { const r = await api.post(`/api/mistakes/${x.id}/fixed`, { fixed: !x.fixed }); Object.assign(x, r.item); repaint(); } catch (e) { toast(e.message, 'err'); } } }, ic('check'), x.fixed ? '고침' : '고쳤음');
  const card = h('div', { class: 'mx-card' + (x.fixed ? ' fixed' : '') },
    h('div', { class: 'row' }, areaChip(x.area), ...Object.keys(x.areaN || {}).filter((a) => a !== x.area).map(areaChip), h('span', { class: 'chip' }, MX_CAT[x.cat] || x.cat), x.groupName && x.cat !== 'pron' && x.cat !== 'comp' ? h('span', { class: 'chip lv' }, x.groupName) : null,
      x.n > 1 ? h('span', { class: 'chip warn', tip: '같은 실수가 나온 횟수' }, `${x.n}번`) : null, x.back ? h('span', { class: 'chip warn', tip: '고쳤다고 한 뒤 또 나옴' }, '또 나옴') : null,
      h('span', { class: 'muted small' }, whenText(x.last)), srcLink((x.src || [])[x.src?.length - 1]), h('span', { class: 'spacer' }), fixBtn,
      h('button', { class: 'icon-btn', tip: '이 실수를 지웁니다', onclick: async () => { if (!confirm('이 실수를 지울까요?')) return; await api.del('/api/mistakes/' + x.id); card.remove(); } }, ic('trash'))));
  if (x.cat === 'comp') {
    card.append(h('div', { class: 'mx-q', lang: 'fr' }, x.q || ''), h('div', { class: 'mx-said', lang: 'fr' }, '내 답 · ', x.said), h('div', { class: 'mx-fix', lang: 'fr' }, '정답 · ', x.fix),
      h('div', { class: 'mx-why' }, h('span', { class: 'chip' }, QT_KO[x.topic] || x.topic), ' ', x.why, x.quote ? h('div', { class: 'dl-quote', lang: 'fr' }, '« ', x.quote, ' »') : null));
  } else if (x.cat === 'pron') {
    card.append(h('div', { class: 'row mx-pron' }, h('b', { lang: 'fr' }, x.fix), h('button', { class: 'btn sm ghost', tip: '천천히 듣기', onclick: () => TTS.speak(x.fix, { rate: 0.7 }) }, ic('volume')), x.said ? h('span', { class: 'muted small', lang: 'fr' }, `마지막으로 들린 말: ${x.said}`) : null));
  } else {
    card.append(h('div', { class: 'mx-said', lang: 'fr' }, x.said || '—'), h('div', { class: 'mx-fix', lang: 'fr' }, x.fix, ' ', h('button', { class: 'btn sm ghost', tip: '고친 문장 듣기', onclick: () => TTS.speak(x.fix) }, ic('volume')),
      h('button', { class: 'btn sm ghost', tip: '고친 문장을 기억 노트에 담아 복습 카드로', onclick: async (e) => { try { const r = await api.post('/api/notebook', { fr: x.fix, ko: x.why, note: '실수 노트 · 틀린 말: ' + (x.said || ''), title: '실수 노트' }); toast(r.new ? '기억 노트에 담았습니다.' : '이미 기억 노트에 있습니다.'); e.currentTarget.disabled = true; } catch (er) { toast(er.message, 'err'); } } }, ic('bookmark'))),
    h('div', { class: 'mx-why' }, x.why));
  }
  card.append(markRow(x));
  return card;
}

// ---------- 오늘 화면의 DELF 칸(today.js 가 부름) ----------
function delfTodayCard() {
  const box = h('div', { class: 'panel dl-today' }, h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, LX('DELF 준비')), h('span', { class: 'spacer' }), h('a', { class: 'small', href: '#/delf', tip: 'DELF 준비 › 내 실력' }, '내 실력')), h('div', { class: 'muted small' }, '불러오는 중…'));
  api.get('/api/delf/today').then((c) => {
    S.delfTrain = Object.fromEntries(c.areas.map((a) => [a.area, a.train]));
    const w = c.week;
    box.replaceChildren(
      h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, LX(`DELF ${levelName(c.targetLevel)} 준비`)), c.examDays !== null && c.examDays >= 0 ? h('span', { class: 'chip warn' }, `시험까지 ${c.examDays}일`) : null, h('span', { class: 'spacer' }), h('a', { class: 'small', href: '#/delf', tip: 'DELF 준비 › 내 실력' }, '내 실력')),
      h('div', { class: 'dl-tareas' }, c.areas.map((a) => h('a', { class: 'dl-ta k-' + a.area, href: '#/delf', tip: `${a.ko}: 잰 수준 ${a.measured || '—'} · 연습 수준 ${a.train} · ${levelName(c.targetLevel)} 점수 ${a.score ?? '아직'}` }, ic(AREA[a.area].icon), h('span', {}, a.ko), h('b', {}, a.score ?? (a.measured ? levelName(a.measured) : '—'))))),
      c.focus.length ? h('div', { class: 'dl-tfocus' }, h('span', { class: 'muted small' }, '강화할 것'), focusList(c.focus, () => PAGES.today())) : null,
      h('div', { class: 'muted small' }, `말하기 이번 주 ${w.speakMin} / ${w.speakGoal}분 · 시험 ${w.tests} / ${w.testsGoal}번`));
  }).catch(() => box.remove());
  return box;
}
