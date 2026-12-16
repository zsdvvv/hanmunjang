/* 한 문장씩 v0.4 — 기억 노트(전체 · 문장 · 단어 · 문법, 기억한 때 순) · 복습 10칸(사탕 · 별 · 하트 · 꽃) · 설정 칸
   단어·문법의 기억하기 단추는 app.js(memoBtn), 복습 화면의 칸 채우기는 pages.js(PAGES.review)에서 이 파일의 markRow 를 쓴다. */
'use strict';

const MARK_N = 10;
const NOTE_KIND = {
  notebook: { tab: 'sentences', ko: '문장', api: 'notebook' },
  words: { tab: 'words', ko: '단어', api: 'words' },
  grammar: { tab: 'grammar', ko: '문법', api: 'grammar' },
  expr: { tab: '', ko: '표현', api: 'expr' },          // v0.6 표현 은행(speak.js) — 복습 칸만 같이 씀
  mistakes: { tab: '', ko: '실수', api: 'mistakes' },  // v0.6 실수 노트(delf.js)
};
const MARK_SHAPES = {
  candy: { name: '사탕', fr: LP.marks.candy },
  star: { name: '별', fr: LP.marks.star },
  heart: { name: '하트', fr: LP.marks.heart },
  flower: { name: '꽃', fr: LP.marks.flower },
};
const CANDY_HUES = [338, 16, 42, 92, 160, 192, 214, 250, 282, 312];

// 칸의 색: 사탕·꽃은 무지개, 별은 금빛, 하트는 장밋빛(칸마다 조금씩 다르게)
function markColor(shape, k) {
  if (shape === 'star') return { a: `hsl(${47 - k * 1.6} 96% 55%)`, b: `hsl(${50 - k * 1.6} 100% 78%)` };
  if (shape === 'heart') return { a: `hsl(${334 + k * 2.4} 80% 63%)`, b: `hsl(${334 + k * 2.4} 90% 82%)` };
  const hue = CANDY_HUES[k % CANDY_HUES.length];
  if (shape === 'flower') return { a: `hsl(${hue} 78% 72%)`, b: 'hsl(46 96% 58%)' };
  return { a: `hsl(${hue} 80% 63%)`, b: `hsl(${hue} 88% 80%)` };
}
function markSvg(shape, k, filled) {
  const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'mk-i');
  const c = markColor(shape, k);
  const F = filled ? c.a : 'var(--mk-empty)', L = filled ? c.b : 'var(--mk-empty2)';
  const shine = (d) => (filled ? `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="1.3" stroke-linecap="round"/>` : '');
  let g;
  if (shape === 'star') {
    g = `<path d="M12 3.4l2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.2l-5 2.65.95-5.6L3.9 9.3l5.6-.8z" fill="${F}" stroke="${F}" stroke-width="1.8" stroke-linejoin="round"/>${shine('M9.6 9.2l1-2')}`;
  } else if (shape === 'heart') {
    g = `<path d="M12 20s-7.3-4.5-7.3-10.1A4.15 4.15 0 0 1 12 7.2a4.15 4.15 0 0 1 7.3 2.7C19.3 15.5 12 20 12 20z" fill="${F}"/>${shine('M7.4 9.6a2.2 2.2 0 0 1 1.9-1.7')}`;
  } else if (shape === 'flower') {
    const pet = [0, 1, 2, 3, 4].map((j) => { const a = (-90 + 72 * j) * Math.PI / 180; return `<circle cx="${(12 + 4.7 * Math.cos(a)).toFixed(2)}" cy="${(12.4 + 4.7 * Math.sin(a)).toFixed(2)}" r="3.7" fill="${F}"/>`; }).join('');
    g = `${pet}<circle cx="12" cy="12.4" r="2.7" fill="${filled ? c.b : 'var(--paper)'}"/>`;
  } else {
    g = `<path d="M7.6 12 3.2 8.2c-.6-.5-1.6-.1-1.6.7v6.2c0 .8 1 1.2 1.6.7z" fill="${L}"/><path d="M16.4 12l4.4-3.8c.6-.5 1.6-.1 1.6.7v6.2c0 .8-1 1.2-1.6.7z" fill="${L}"/>`
      + `<circle cx="12" cy="12" r="5.5" fill="${F}"/>${shine('M8.4 13.4c1.9.4 4.4-.8 5.9-3.5')}${shine('M10.2 16.6c1.5-.2 3.1-1.1 4.2-2.5')}`;
  }
  s.innerHTML = g;
  return s;
}
function markBurst(el, color) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = h('span', { class: 'mk-burst' });
  for (let j = 0; j < 7; j++) { const i = h('i'); i.style.setProperty('--a', (j * 360 / 7) + 'deg'); b.append(i); }
  b.style.setProperty('--bc', color);
  el.append(b); setTimeout(() => b.remove(), 700);
}
const noteTitle = (x) => (x._k === 'notebook' ? x.fr : x._k === 'words' ? (x.surface || x.lemma) : (x.ko || x.fr)) || '';
const noteSay = (x) => (x._k === 'notebook' ? x.fr : x._k === 'words' ? (x.surface || x.lemma) : (x.span || x.example || x.fr)) || '';
const marksOf = (x) => x.marks || [];
const markedToday = (x) => { const m = marksOf(x); return !!m.length && String(m[m.length - 1].at || '').slice(0, 10) === todayStr(); };

// 복습 10칸 한 줄. opts.readonly: 보기만(복습 화면) · opts.onChange(x, r)
function markRow(x, opts = {}) {
  const wrap = h('div', { class: 'marks' });
  const paint = (popAt = -1) => {
    const ms = marksOf(x); const n = ms.length; const shape = S.settings.markShape || 'candy';
    const tdy = markedToday(x); const daily = S.settings.markDaily !== false;
    const canFill = n < MARK_N && !(daily && tdy);
    const row = h('span', { class: 'mk-row' });
    for (let k = 0; k < MARK_N; k++) {
      const filled = k < n; let tip; let act = '';
      if (filled) {
        tip = `${k + 1}번째 복습 · ${whenText(ms[k].at)}`;
        if (k === n - 1 && tdy && !opts.readonly) { tip += ' — 누르면 되돌림'; act = 'undo'; }
      } else if (k === n) {
        tip = canFill ? `복습했으면 눌러서 ${k + 1}번째 칸 채우기` : `오늘은 한 칸을 채웠습니다. 내일 ${k + 1}번째 칸을 채울 수 있습니다(설정에서 「하루에 한 칸만」을 끌 수 있음)`;
        if (canFill && !opts.readonly) act = 'fill';
      } else tip = `${k + 1}번째 칸`;
      const el = h('span', { class: 'mk' + (filled ? ' on' : '') + (act ? ' act ' + act : '') + (k === n && canFill && !opts.readonly ? ' next' : '') + (k === 4 ? ' gap' : ''), tip, 'data-k': k }, markSvg(shape, k, filled));
      if (k === popAt) { el.firstChild.classList.add('pop'); markBurst(el, markColor(shape, k).a); }
      row.append(el);
    }
    const lab = n >= MARK_N ? h('span', { class: 'mk-lab full', tip: '10번 복습을 다 채웠습니다' }, ic('sparkle'), '10번 복습 끝')
      : h('span', { class: 'mk-lab', tip: `복습 칸 ${MARK_N}개 가운데 ${n}개를 채움` }, '복습 ', h('b', {}, n), ` / ${MARK_N}`, tdy ? h('span', { class: 'mk-today' }, ' · 오늘 채움') : null);
    wrap.replaceChildren(row, lab);
    wrap.classList.toggle('full', n >= MARK_N);
  };
  wrap.addEventListener('click', async (e) => {
    const el = e.target.closest('.mk.act'); if (!el || wrap.classList.contains('busy')) return;
    e.stopPropagation();
    wrap.classList.add('busy');
    const path = `/api/${NOTE_KIND[x._k].api}/${x.id}`;
    try {
      if (el.classList.contains('fill')) {
        const r = await api.post(path + '/mark');
        Object.assign(x, r.item); paint(r.marked ? marksOf(x).length - 1 : -1);
        afterMark(r, x);
        opts.onChange && opts.onChange(x, r);
      } else {
        const r = await api.post(path + '/unmark');
        Object.assign(x, r.item); paint();
        if (r.undone) toast('오늘 채운 칸을 되돌렸습니다.');
        opts.onChange && opts.onChange(x, r);
        loadToday();
      }
    } catch (er) { toast(er.message, 'err'); } finally { wrap.classList.remove('busy'); }
  });
  paint();
  wrap.paint = paint;
  return wrap;
}
// 칸을 채운 뒤: 10칸이면 축하 · 새 도장 · 옆 메뉴 숫자
function afterMark(r, x) {
  if (!r.marked) {
    if (r.why === 'today') toast('오늘은 이미 한 칸을 채웠습니다. 내일 또 채울 수 있습니다.');
    return;
  }
  const fresh = r.fresh || [];
  if (r.full) {
    const sub = [noteTitle(x).slice(0, 60), ...fresh.map((c) => `새 도장 「${c.name}」`)].filter(Boolean).join(' · ');
    celebrate({ fr: 'Dix sur dix !', title: '10번 복습을 다 채웠습니다', sub, stamp: fresh[0], big: true, ms: 3800 });
  } else if (fresh.length) freshStamps(fresh);
  loadToday();
}

// ---------- 기억 노트 ----------
function dayLabel(d) {
  if (!d) return '날짜 없음';
  const t = new Date(d + 'T12:00:00'); if (isNaN(t)) return d;
  const now = new Date(); const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const dd = Math.round((day(now) - day(t)) / 86400000);
  const base = `${t.getMonth() + 1}월 ${t.getDate()}일 ${'일월화수목금토'[t.getDay()]}요일`;
  if (dd === 0) return '오늘 · ' + base;
  if (dd === 1) return '어제 · ' + base;
  return (t.getFullYear() !== now.getFullYear() ? t.getFullYear() + '년 ' : '') + base;
}
const shortDate = (iso) => { if (!iso) return ''; const [, m, d] = String(iso).slice(0, 10).split('-'); return `${+m}월 ${+d}일`; };
// 예문 속 낱말·문법 부분을 표시
function hlNodes(text, frag) {
  text = String(text || ''); const f = String(frag || '').trim();
  const at = f ? fold(text).indexOf(fold(f)) : -1;
  if (at < 0) return [text];
  return [text.slice(0, at), h('mark', {}, text.slice(at, at + f.length)), text.slice(at + f.length)];
}
const noteSearchText = (x) => [x.fr, x.ko, x.en, x.note, x.lemma, x.surface, x.example, x.exampleKo, x.explain, x.span, x.title, x.hint, x.verb_form].filter(Boolean).join(' ').toLowerCase();

PAGES.notebook = async (tab) => {
  tab = { sentences: 'sentences', words: 'words', grammar: 'grammar' }[tab] || 'all';
  const page = h('div', { class: 'page notes' });
  let nb = [], wb = [], gn = [];
  try { [nb, wb, gn] = await Promise.all([api.get('/api/notebook'), api.get('/api/words'), api.get('/api/grammar')]); } catch (e) { toast(e.message, 'err'); }
  nb.forEach((x) => { x._k = 'notebook'; }); wb.forEach((x) => { x._k = 'words'; }); gn.forEach((x) => { x._k = 'grammar'; });
  const today = todayStr();
  const isDue = (x) => (x.srs?.due || today) <= today;
  const all = () => [...nb, ...wb, ...gn];
  const srcOf = () => ({ all: all(), sentences: nb, words: wb, grammar: gn }[tab]);

  const lead = h('p', { class: 'lead' });
  const revBtn = h('a', { class: 'btn primary', href: '#/review' }, ic('review'), '복습');
  const paintHead = () => {
    const xs = all(); const full = xs.filter((x) => marksOf(x).length >= MARK_N).length;
    const tdy = xs.filter(markedToday).length; const due = xs.filter(isDue).length;
    lead.replaceChildren(xs.length ? `모은 것 ${xs.length}개 · 복습 10칸을 다 채운 것 ${full}개${tdy ? ` · 오늘 칸을 채운 것 ${tdy}개` : ''}` : '글을 읽다가 문장 · 단어 · 문법 오른쪽의 책갈피를 누르면 여기에 모입니다.');
    revBtn.replaceChildren(ic('review'), due ? `오늘 복습 ${due}` : '복습');
    revBtn.dataset.tip = due ? `오늘 볼 카드 ${due}개를 복습 카드로 봅니다. 「다시」가 아니면 칸이 하나씩 찹니다` : '오늘 볼 카드는 없습니다. 복습 화면에서 미리 복습할 수 있습니다';
  };
  page.append(h('div', { class: 'row', style: { alignItems: 'flex-start' } }, h('div', { class: 'grow' }, h('h1', { class: 'pt' }, '기억 노트'), lead), revBtn));

  const TABS = [['all', '전체', '문장 · 단어 · 문법을 한꺼번에'], ['sentences', '문장', '문장 오른쪽 책갈피로 기억한 문장'], ['words', '단어', '분석의 단어 책갈피 · 낱말 서랍의 [기억 노트에 담기]로 모은 단어'], ['grammar', '문법', '분석의 문법 책갈피로 모은 문법']];
  const tabs = h('div', { class: 'nt-tabs' });
  const paintTabs = () => tabs.replaceChildren(...TABS.map(([k, t, tp]) => h('a', { class: 'nt-tab' + (k === tab ? ' on' : ''), href: '#/notebook/' + k, tip: tp },
    t, h('span', { class: 'n' }, ({ all: all(), sentences: nb, words: wb, grammar: gn }[k]).length))));
  page.append(tabs);

  let order = localStorage.getItem('hm.nb.order') === 'old' ? 'old' : 'new';
  let compact = localStorage.getItem('hm.compact') === '1', hideTr = false;
  const q = h('input', { class: 'in grow', placeholder: '찾기 (프랑스어 · 뜻 · 메모)', type: 'search', tip: '프랑스어·뜻·예문·메모에서 찾습니다' });
  const sortSeg = h('div', { class: 'seg' }, [['new', '최근 것부터', '가장 최근에 기억한 것이 위로'], ['old', '오래된 것부터', '가장 먼저 기억한 것이 위로']].map(([k, t, tp]) =>
    h('button', { class: k === order ? 'on' : '', tip: tp + ' (기억한 때 기준)', onclick: (e) => { order = k; localStorage.setItem('hm.nb.order', k); $$('button', sortSeg).forEach((b) => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, t)));
  page.append(h('div', { class: 'row nt-tools' }, q, sortSeg,
    h('label', { class: 'switch', tip: '뜻·번역을 흐리게 가려 두고 먼저 떠올려 봅니다. 올리면 보입니다' }, h('input', { type: 'checkbox', onchange: (e) => { hideTr = e.target.checked; draw(); } }), h('i'), '뜻 가리기'),
    h('label', { class: 'switch', tip: '뜻·예문·메모를 숨기고 짧게 모아 봅니다' }, h('input', { type: 'checkbox', checked: compact, onchange: (e) => { compact = e.target.checked; localStorage.setItem('hm.compact', compact ? '1' : '0'); draw(); } }), h('i'), '짧게'),
    h('button', { class: 'icon-btn', tip: '지금 보이는 목록을 Anki 등에 넣을 수 있는 표(탭 구분, UTF-8)로 내려받기', onclick: () => exportTsv(tab, srcOf()) }, ic('download')),
    h('button', { class: 'icon-btn', tip: '인쇄하거나 PDF 로 저장', onclick: () => print() }, ic('print'))));

  const list = h('div', { class: 'nt-list' });
  page.append(list);
  const EMPTY = {
    all: '글을 읽다가 문장 · 단어 · 문법 오른쪽의 책갈피(기억하기)를 누르면 여기에 모입니다.',
    sentences: '글 읽기 화면에서 문장 오른쪽 책갈피를 누르거나 S 키를 누르면 여기에 모입니다.',
    words: '분석 보기에서 단어 오른쪽 책갈피를 누르거나, 낱말을 눌러 나온 서랍에서 [기억 노트에 담기]를 누르세요.',
    grammar: '분석 보기에서 문법 오른쪽 책갈피를 누르면 여기에 모입니다.',
  };

  const card = (x) => {
    const c = h('div', { class: 'nc k-' + x._k, 'data-id': x.id });
    const kind = tab === 'all' ? h('span', { class: 'nc-kind' }, NOTE_KIND[x._k].ko) : null;
    let main;
    if (x._k === 'notebook') {
      const memo = h('input', { class: 'memo', value: x.note || '', placeholder: '메모(예: 외울 표현, 비슷한 문장)', tip: '이 문장에 붙여 둘 메모. 칸을 벗어나면 저장', onchange: (e) => api.post(`/api/notebook/${x.id}/note`, { note: e.target.value }).then(() => { x.note = e.target.value; toast('메모를 저장했습니다.'); }) });
      main = h('div', { class: 'nc-main' }, kind, h('div', { class: 'fr', lang: 'fr' }, x.fr), x.ko ? h('div', { class: 'tr ko' }, x.ko) : null, x.en ? h('div', { class: 'tr en' }, x.en) : null, memo);
    } else if (x._k === 'words') {
      const sf = x.surface && fold(x.surface) !== fold(x.lemma) ? x.surface : x.lemma;
      main = h('div', { class: 'nc-main' }, kind,
        h('div', { class: 'wtop' }, h('span', { class: 'nc-w', lang: 'fr' }, sf), sf !== x.lemma ? h('span', { class: 'lem', lang: 'fr' }, '← ' + x.lemma) : null, ...genderChips(x)),
        h('div', { class: 'tr ko nc-mean' }, x.ko || '', x.en ? h('span', { class: 'en' }, ' · ' + x.en) : null),
        x.verb_form ? h('div', { class: 'wnote', lang: 'fr' }, x.verb_form) : null,
        x.hint ? h('div', { class: 'wnote' }, x.hint) : null,
        x.example ? h('div', { class: 'nc-ex', lang: 'fr' }, ...hlNodes(x.example, x.surface || x.lemma)) : null,
        x.example && x.exampleKo ? h('div', { class: 'tr ko nc-exko' }, x.exampleKo) : null);
    } else {
      const more = x.more || [];
      const moreBox = more.length ? h('div', { class: 'nc-more', hidden: true }, more.map((m) => h('div', {}, h('div', { class: 'nc-ex', lang: 'fr' }, ...hlNodes(m.fr, m.span)), m.ko ? h('div', { class: 'tr ko nc-exko' }, m.ko) : null))) : null;
      main = h('div', { class: 'nc-main' }, kind,
        h('div', { class: 'wtop' }, h('b', { class: 'nc-g' }, x.ko || x.fr), x.ko ? h('span', { class: 'muted', lang: 'fr' }, x.fr) : null, x.level ? h('span', { class: 'chip lv', tip: '이 문법의 대략적인 DELF 수준' }, x.level) : null),
        x.explain ? h('div', { class: 'tr ko gexp' }, x.explain) : null,
        x.example ? h('div', { class: 'nc-ex', lang: 'fr' }, ...hlNodes(x.example, x.span)) : null,
        x.example && x.exampleKo ? h('div', { class: 'tr ko nc-exko' }, x.exampleKo) : null,
        more.length ? h('button', { class: 'linkish', tip: '같은 문법을 다른 문장에서도 기억했습니다', onclick: (e) => { moreBox.hidden = !moreBox.hidden; e.currentTarget.textContent = moreBox.hidden ? `다른 예문 ${more.length}개 보기` : '다른 예문 접기'; } }, `다른 예문 ${more.length}개 보기`) : null,
        moreBox);
    }
    const nxt = h('span', { tip: '복습 화면에서 이 카드가 다시 나오는 날' });
    const paintNext = () => { nxt.textContent = isDue(x) ? '오늘 복습' : '다음 복습 ' + shortDate(x.srs?.due); };
    paintNext();
    const acts = h('div', { class: 'nc-acts' },
      h('button', { class: 'icon-btn', tip: '듣기', onclick: () => TTS.speak(noteSay(x)) }, ic('volume')),
      x._k === 'words' ? h('button', { class: 'icon-btn', tip: '발음·활용 보기', onclick: () => openWord(x.lemma, x, { sentence: x.example }) }, ic('verb')) : null,
      h('button', { class: 'icon-btn', tip: '기억 노트에서 빼기(채운 복습 칸도 함께 사라짐)', onclick: async () => {
        if (!confirm(`기억 노트에서 뺄까요? 채운 복습 칸 ${marksOf(x).length}개도 함께 사라집니다.`)) return;
        try { await api.del(`/api/${NOTE_KIND[x._k].api}/${x.id}`); } catch (er) { toast(er.message, 'err'); return; }
        const arr = { notebook: nb, words: wb, grammar: gn }[x._k]; arr.splice(arr.indexOf(x), 1);
        paintHead(); paintTabs(); draw(); loadToday();
      } }, ic('trash')));
    const meta = h('div', { class: 'meta' },
      x.docId ? h('a', { href: `#/doc/${x.docId}${x.i != null ? '/' + x.i : ''}`, tip: '이 문장이 나온 글로 가기' }, x.title || '글') : null,
      h('span', { tip: '기억한 때 · ' + String(x.added || '').replace('T', ' ') }, whenText(x.added) + ' 기억'), nxt);
    c.append(main, acts, h('div', { class: 'nc-foot' }, markRow(x, { onChange: () => { paintNext(); paintHead(); } }), meta));
    return c;
  };

  const draw = () => {
    const s = q.value.trim().toLowerCase();
    const src = srcOf();
    const xs = src.filter((x) => !s || noteSearchText(x).includes(s))
      .sort((a, b) => (order === 'new' ? -1 : 1) * String(a.added || '').localeCompare(String(b.added || '')));
    list.classList.toggle('compact', compact); list.classList.toggle('hidetr', hideTr);
    if (!xs.length) { list.replaceChildren(h('div', { class: 'sheet empty' }, src.length ? '맞는 것이 없습니다.' : EMPTY[tab])); return; }
    const per = {}; xs.forEach((x) => { const d = String(x.added || '').slice(0, 10); per[d] = (per[d] || 0) + 1; });
    const out = []; let last = null;
    for (const x of xs) {
      const d = String(x.added || '').slice(0, 10);
      if (d !== last) { out.push(h('div', { class: 'nt-day' }, dayLabel(d), h('span', {}, `${per[d]}개`))); last = d; }
      out.push(card(x));
    }
    list.replaceChildren(...out);
  };
  q.addEventListener('input', draw);
  paintHead(); paintTabs(); draw();
  $('#main').replaceChildren(page);
};

// 내려받기(탭 구분 표): 앞 · 뒤 · 종류 · 예문 · 복습 칸 · 기억한 때
function exportTsv(tab, items) {
  const rows = items.map((x) => x._k === 'words'
    ? [x.surface || x.lemma, [x.ko, x.en].filter(Boolean).join(' / '), '단어 ' + [POS_KO[x.pos] || '', x.gender, x.number].filter(Boolean).join(' '), x.example || '', marksOf(x).length, x.added || '']
    : x._k === 'grammar'
      ? [x.span || x.fr, [x.ko, x.explain].filter(Boolean).join(' — '), '문법 ' + (x.level || ''), x.example || '', marksOf(x).length, x.added || '']
      : [x.fr, [x.ko, x.en].filter(Boolean).join(' / '), '문장', x.note || '', marksOf(x).length, x.added || '']);
  const tsv = rows.map((r) => r.map((c) => String(c ?? '').replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');
  const a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + tsv], { type: 'text/tab-separated-values' })), download: `hanmunjang-${tab}-${todayStr()}.tsv` });
  document.body.append(a); a.click(); a.remove();
}

// ---------- 설정: 복습 칸 모양 · 하루 한 칸 ----------
function noteSettings(rerender) {
  const s = S.settings; const cur = s.markShape || 'candy';
  const shapes = h('div', { class: 'mk-shapes' }, Object.entries(MARK_SHAPES).map(([k, m]) =>
    h('button', { class: 'mk-shape' + (k === cur ? ' on' : ''), tip: `${m.name} — 누르면 기억 노트와 복습 화면의 칸이 바로 바뀝니다` },
      h('span', { class: 'mk-row' }, [0, 1, 2, 3, 4].map((j) => h('span', { class: 'mk' + (j < 3 ? ' on' : '') }, markSvg(k, j, j < 3)))),
      h('span', { class: 'nm' }, m.name, h('small', { lang: 'fr' }, m.fr)))));
  $$('.mk-shape', shapes).forEach((b, j) => b.addEventListener('click', async () => { await saveSettings({ markShape: Object.keys(MARK_SHAPES)[j] }); rerender(); }));
  return [h('h2', {}, '복습 칸'), h('div', { class: 'sheet' }, shapes,
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('label', { class: 'switch', tip: '켜 두면 한 항목에 하루 한 칸만 찹니다. 날을 바꿔 10번 보면 오래 기억합니다. 끄면 같은 날에도 여러 칸을 채울 수 있습니다' },
        h('input', { type: 'checkbox', checked: s.markDaily !== false, onchange: (e) => saveSettings({ markDaily: e.target.checked }) }), h('i'), '하루에 한 칸만')),
    h('div', { class: 'note' }, '기억 노트의 문장 · 단어 · 문법마다 복습 칸이 10개 있습니다. 기억 노트에서 다음 칸을 누르거나, 복습 화면에서 「다시」가 아닌 답을 고르면 한 칸이 찹니다. 10칸을 다 채우면 도장을 받습니다.'))];
}
