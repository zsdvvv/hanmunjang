/* 한 문장씩 v0.9 — 무료 AI 질문(v0.8 의 「물어보기」): 공부하다 궁금한 것을 이 PC 의 「나만의 AI」에게 묻고 답을 이 화면으로 가져온다.
   번역 · 분석 · 시험 같은 다른 단추의 왼쪽에 붙은 「무료 AI 질문」은 app.js 의 aiPair 가 만든다.
   - 묻는 곳은 빠른 찾기 칸(quick.js). 문장 줄의 말풍선 단추(Q 키)로 문장을 붙여 물을 수 있다.
   - 나만의 AI 는 이음큐브 · 에이닷올(로그인했으면 톡톡박사도)에게 한꺼번에 묻고, 가장 나은 답을 골라 보낸다. 다른 답도 함께 보인다.
   - 꺼져 있으면 서버가 작게 접은 채 켠다. 서버 쪽은 engine/quick.py 의 ask 와 engine/naman.py */
'use strict';

Object.assign(Quick, {
  ctx: null,          // 붙여 둔 문장 {fr, ko, fill}
  MINE: 'Claude',
  ASKS: ['이 문장의 짜임을 풀어 줘', '왜 이런 시제와 법을 썼어?', '한국어로 직역해 줘', '더 쉬운 말로 바꿔 줘', '비슷한 표현을 알려 줘'],

  // ---------- 묻기 시작 ----------
  askOn(fr, ko, fill) {     // 문장을 붙이고 질문을 기다린다(fill: 글 화면에서 이 문장의 풀이를 받아 채우는 일)
    this.ctx = { fr, ko: ko || '', fill }; this.q = null; this.put(''); this.show(true); this.seq++; this.paintCtx(); this.askHome();   // show 가 부른 지난 찾기는 seq 가 바뀌어 그리지 않는다
    this.ta.focus();
  },
  ask() {             // [무료 AI 질문] 단추: 한국어가 섞였거나 문장을 붙였으면 질문으로, 배우는 언어의 낱말 · 문장이면 찾기를 무료 AI 에게
    const t = this.ta.value.trim();
    if (this.reading) this.go({ ai: 'free' });
    else if (t) this.go(this.ctx || /[가-힣]/.test(t) ? { kind: 'ask', ai: 'free' } : { find: true, ai: 'free' });
    else { this.q = null; this.show(true); this.seq++; this.askHome(); this.ta.focus(); }
  },
  dropCtx() { this.ctx = null; this.paintCtx(); if (!this.q) this.askHome(); this.ta.focus(); },
  paintCtx() {
    const c = this.ctx; this.about.hidden = !c;
    this.about.replaceChildren(...(c ? [ic('ask'), h('span', { class: 'q-ab-l' }, '이 문장에 대해'), h('span', { class: 'q-ab-t', lang: 'fr', tip: c.ko || null }, c.fr),
      h('button', { class: 'icon-btn', 'aria-label': '붙인 문장 떼기', tip: '붙인 문장 떼기', onclick: () => this.dropCtx() }, ic('close'))] : []));
    this.ta.placeholder = this.HOLD;
  },
  askHome() {
    this.head(); const c = this.ctx;
    this.result(h('div', { class: 'q-ask0' }, h('b', {}, c ? '이 문장에서 무엇이 궁금한가요?' : '무엇이 궁금한가요?'),
      h('div', { class: 'q-asks' }, c?.fill ? h('button', { class: 'btn sm primary', id: 'askFill', tip: '이 문장 아래에 번역 · 단어 · 문법 풀이를 채웁니다', onclick: () => { const f = c.fill; this.show(false); f(); } }, ic('analyze'), '번역 · 단어 · 문법 풀이 채우기') : null,
        (c ? this.ASKS : LP.ask).map((t) => h('button', { class: 'btn sm soft', tip: '이대로 물어봅니다', onclick: () => this.go({ text: t, kind: 'ask', ai: 'free' }) }, t))),
      h('div', { class: 'muted small' }, this.HOW)));
  },

  get HOW() { return `아래 칸에 한국어로 적고 [${FREE}]을 누르세요. 질문을 만들어 드리면 무료 AI에 묻고, 받은 답을 붙여 넣습니다.`; },

  // ---------- 기다리는 동안 ----------
  waitFree(q) {       // 번역 · 낱말처럼 정해진 일을 무료 AI 에게 맡겼을 때
    return h('div', { class: 'q-wait row' }, h('span', { class: 'spin' }), h('span', { class: 'q-now' }, this.nowText(q)), this.stopBtn());
  },
  stopBtn() { return h('button', { class: 'btn sm ghost', id: 'quickStop', tip: '이 질문을 그만둡니다', onclick: () => api.post('/api/naman/stop').catch(() => {}) }, '그만두기'); },
  nowText(q) {
    const n = q.now || {}, sec = Math.round((Date.now() - q.t0) / 1000); const j = (l) => l.join(' · ');
    const left = (n.to || []).filter((x) => !(n.got || []).includes(x));
    const t = q.asked === 'claude' ? 'Claude 가 답을 쓰는 중입니다' : n.s === 'queue' ? '앞의 질문이 끝나기를 기다리는 중입니다' : n.s === 'starting' ? '무료 AI 에게 물을 준비를 하고 있습니다' : n.s === 'judging' ? '에이닷올이 가장 나은 답을 고르는 중입니다'
      : n.got?.length && left.length ? `${j(n.got)}의 답이 왔습니다. ${j(left)}의 답을 기다리는 중입니다` : n.to?.length ? `${j(n.to)}에게 묻는 중입니다` : '무료 AI 에게 묻는 중입니다';
    return `${t} · ${sec}초`;
  },
  async watch(q) {    // 1초마다 진행을 물어 글자만 바꾼다
    while ((q.wait.has('ask') || q.ai && q.wait.size) && this.q === q) {
      if (q.asked !== 'claude') try { q.now = (await api.get('/api/naman?now=1')).now; } catch { /* 다음에 */ }
      for (const el of this.out.querySelectorAll('.q-now')) el.textContent = this.nowText(q);
      await sleep(1000);
    }
  },
  async more(q, who) {   // 같은 질문을 다른 곳에도
    if (q.wait.has('ask')) return;
    q.wait.add('ask'); q.t0 = Date.now(); q.asked = who; q.now = null; delete q.err.ask; this.draw(); this.watch(q);
    try { q.res.ask = (await api.post('/api/quick', { step: 'ask', text: q.text, level: q.level, kind: 'ask', about: q.about?.fr, who }, who === 'naman' ? 'free' : '')).value; q.tab = who === 'claude' ? 'claude' : q.res.ask.best; }
    catch (e) { q.err.ask = e.message; }
    q.wait.delete('ask'); if (this.q === q) this.draw();
  },

  // ---------- 답 ----------
  frPart(t) {         // 줄 안의 프랑스어(스페인어) 문장: 세 낱말 넘게 이어지면 듣기 단추를 붙인다
    const s = t.split(/[가-힣ㄱ-ㅎ]+/).map((x) => x.replace(/^[\s\d:()[\]「」·,.\-–—→=~'"“”]+|[\s:()[\]「」·,\-–—→=~"“”]+$/g, '')).sort((a, b) => b.length - a.length)[0] || '';
    return (s.match(/[A-Za-zÀ-ÿœŒ]{2,}/g) || []).length >= 3 ? s : '';
  },
  ansBody(text) {
    return h('div', { class: 'q-ans' }, String(text || '').split('\n').map((x) => x.replace(/\*\*|^#+\s*/g, '').trim()).filter(Boolean).map((ln) => {
      const li = /^[·•▪*\-]\s+/.test(ln); const t = ln.replace(/^[·•▪*\-]\s+/, ''), fr = this.frPart(t);
      return h('div', { class: 'q-al' + (li ? ' li' : '') }, h('span', {}, t), fr ? this.hear(fr, '이 문장 듣기') : null);
    }));
  },
  byChip(by, tip) { return by ? h('span', { class: 'chip', tip: tip || '[무료 AI 질문]으로 받아 붙여 넣은 답입니다' }, `${by}의 답`) : null; },
  askCols(q) {
    const v = q.res.ask, wait = q.wait.has('ask'); const c1 = h('div', { class: 'q-col q-askc' });
    if (q.about) c1.append(h('div', { class: 'q-quote' }, h('span', { lang: 'fr' }, q.about.fr), q.about.ko ? h('small', {}, q.about.ko) : null));
    c1.append(h('div', { class: 'q-qt' }, q.text));
    if (v) {
      const a = v.answers.find((x) => x.t === (q.tab || v.best)) || v.answers[0], many = v.answers.length > 1;
      c1.append(h('div', { class: 'q-from' },
        many ? h('div', { class: 'seg', role: 'tablist' }, v.answers.map((x) => h('button', { class: x === a ? 'on' : '', role: 'tab', 'aria-selected': String(x === a), tip: x.t === v.best ? '가장 나은 답으로 고른 것' : `${x.name}의 답 보기`, onclick: () => { q.tab = x.t; this.draw(); } }, x.name)))
          : h('b', {}, `${a.name}의 답`),
        a.t === v.best && v.by ? h('span', { class: 'chip ok' }, '고른 답') : null,
        a.t === v.best && v.why ? h('span', { class: 'q-why' }, v.why) : null), this.ansBody(a.text));
    }
    if (wait) c1.append(h('div', { class: 'q-wait row' }, h('span', { class: 'spin' }), h('span', { class: 'q-now' }, this.nowText(q)),
      q.asked === 'claude' ? null : this.stopBtn()));
    if (q.err.ask) c1.append(h('div', { class: 'q-err' }, q.err.ask));
    if (!wait && (v || q.err.ask)) {
      const has = (c) => !!v && v.answers.some((x) => (x.t === 'claude') === c), a = v && (v.answers.find((x) => x.t === (q.tab || v.best)) || v.answers[0]);
      c1.append(h('div', { class: 'row q-acts' },
        a ? h('button', { class: 'btn sm', tip: '보이는 답을 복사합니다', onclick: async () => { try { await navigator.clipboard.writeText(`${q.text}\n\n${a.text}`); toast('복사했습니다.'); } catch { toast('브라우저가 복사를 막았습니다.', 'err'); } } }, ic('copy'), '복사') : null,
        a && q.about ? this.keepNote(q, a) : null,
        !has(false) ? freeBtn('sm', '같은 질문을', () => this.more(q, 'naman')) : null,
        S.claude && !has(true) ? h('button', { class: 'btn sm', id: 'quickAskClaude', tip: `같은 질문을 ${this.MINE} 에게도 묻습니다`, onclick: () => this.more(q, 'claude') }, v ? `${this.MINE} 에게도 묻기` : `${this.MINE} 에게 묻기`) : null,
        v ? h('span', { class: 'muted small' }, 'AI의 답이라 틀릴 수 있습니다') : null));
    }
    return [c1];
  },
  keepNote(q, a) {    // 문장과 함께 기억 노트에: 질문과 답을 메모로
    return h('button', { class: 'btn sm', tip: '이 문장을 기억 노트에 담고, 질문과 답을 메모로 남깁니다', onclick: async (e) => {
      const b = e.currentTarget; busy(b, true);
      try {
        const old = (await api.get('/api/notebook')).find((x) => x.fr === q.about.fr), memo = `[질문] ${q.text}\n[${a.name}] ${a.text}`.slice(0, 3000);
        await api.post('/api/notebook', { fr: q.about.fr, ko: q.about.ko || old?.ko || '', title: old?.title || S.doc?.title || FREE, docId: old?.docId, i: old?.i, en: old?.en, words: old?.words, note: old?.note && !old.note.includes(memo) ? `${old.note}\n\n${memo}` : memo });
        S.notebookFr.add(q.about.fr); toast('기억 노트 「문장」에 답과 함께 담았습니다.'); refreshNav();
      } catch (er) { toast(er.message, 'err'); } finally { busy(b, false); }
    } }, ic('bookmark'), '기억 노트에');
  },
});

// ---------- 설정 ----------
const NAMAN_JOBS = [['translate', '번역', '문장을 한국어로'], ['word', '낱말 풀이', '낱말을 눌렀을 때의 뜻과 예문'], ['say', '한국어로 말해 보기', '한국어를 넣었을 때'], ['analyze', '단어 · 문법 분석', '문장마다 낱말과 문법 설명']];
const NAMAN_WARN = { word: '기본형이 틀릴 때가 있어 Claude 를 권합니다.', analyze: '문법 설명이 틀릴 때가 있어 Claude 를 권합니다.' };
const NAMAN_NAME = { eeum: '이음큐브', kakao: '톡톡박사', adotapp: '에이닷올' };
function namanSettings() {
  const st = h('div', { class: 'row', id: 'namanState' }, h('span', { class: 'spin' }), ' 나만의 AI 를 찾는 중…'); const box = h('div', { class: 'sheet', id: 'namanSheet' });
  const seg = (name, cur, opts, on) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, opts.map(([v, t, tip]) => h('button', { class: cur === v ? 'on' : '', 'data-v': v, tip, onclick: () => { if (cur !== v) on(v); } }, t)));
  const save = async (p) => { await saveSettings({ naman: Object.assign({}, S.settings.naman, p) }); paint(); };
  function state(r) {
    const can = (r.can || []).map((k) => NAMAN_NAME[k]).filter(Boolean), login = r.no?.kakao === 'login';
    const start = h('button', { class: 'btn sm', id: 'namanStart', tip: '나만의 AI 를 작게 접은 채 켭니다', onclick: async (e) => { busy(e.currentTarget, true); try { state(await api.post('/api/naman/start')); } catch (er) { toast(er.message, 'err', 6000); load(); } } }, ic('power'), '지금 켜기');
    const [cls, t, d] = !r.found ? ['low', '못 찾음', '나만의 AI(v0.6 이상)를 이 PC 에서 한 번 켜면 저절로 찾습니다.'] : !r.live ? ['', '꺼져 있음', '물어보면 작게 접은 채 저절로 켜집니다.']
      : !r.on ? ['warn', '막아 둠', '나만의 AI 설정에서 「다른 프로그램이 묻기」를 켜 주세요.'] : ['ok', '이어짐', `나만의 AI v${r.ver} · 지금 묻는 곳: ${can.join(' · ') || '없음'}` + (login ? '. 톡톡박사는 나만의 AI 에서 로그인하면 함께 묻습니다.' : '.')];
    st.replaceChildren(h('span', { class: 'chip ' + cls }, t), h('span', { class: 'grow' }, d), ...(r.found && !r.live ? [start] : []));
  }
  async function load() { try { state(await api.get('/api/naman')); } catch (e) { st.replaceChildren(h('span', { class: 'q-err' }, e.message)); } }
  function paint() {
    const n = S.settings.naman;
    const to = h('select', { class: 'in', id: 'namanTo', 'aria-label': '나만의 AI 에서 답할 AI', tip: '나만의 AI 안에서 누구에게 물을지', onchange: (e) => save({ to: e.target.value }) },
      [['best', '모두에게 묻고 가장 나은 답'], ['adotapp', '에이닷올에게만(빠름)'], ['eeum', '이음큐브에게만(빠름)'], ['kakao', '톡톡박사에게만(로그인 필요)']].map(([v, t]) => h('option', { value: v, selected: v === n.to }, t)));
    box.replaceChildren(st,
      h('div', { class: 'nm-row' }, h('div', { class: 'nm-l' }, h('b', {}, '[찾기]에 질문을 적었을 때'), h('small', {}, `[${FREE}] 단추는 늘 무료 AI 가 답합니다`)), seg('찾기에 적은 질문에 답할 곳', n.ask, [['naman', '무료 AI', '에이닷올 · 이음큐브가 답합니다'], ['claude', 'Claude', 'Claude 가 답합니다']], (v) => save({ ask: v })), n.ask === 'naman' ? to : null),
      ...NAMAN_JOBS.map(([k, t, d]) => h('div', { class: 'nm-row', 'data-job': k }, h('div', { class: 'nm-l' }, h('b', {}, t), h('small', {}, d)),
        seg(t, n.use.includes(k) ? 'naman' : 'claude', [['naman', '무료 AI', '늘 이음큐브(안 되면 에이닷올)에게 맡깁니다'], ['claude', 'Claude', '이 일을 Claude 에게 맡깁니다']], (v) => save({ use: v === 'naman' ? [...n.use, k] : n.use.filter((x) => x !== k) })),
        NAMAN_WARN[k] ? h('span', { class: 'nm-w' }, NAMAN_WARN[k]) : null)),
      h('div', { class: 'nm-row' }, h('label', { class: 'switch', tip: 'Claude 사용 한도에 걸리거나 로그인이 풀리면 번역과 한국어로 말해 보기를 나만의 AI 가 대신합니다' },
        h('input', { type: 'checkbox', id: 'namanBackup', checked: n.backup, onchange: (e) => save({ backup: e.target.checked }) }), h('i'), 'Claude 가 한도에 걸리면 번역과 말해 보기는 무료 AI 가 이어받기')),
      h('div', { class: 'note' }, `오른쪽 단추(번역하기 · 분석하기 …)를 눌렀을 때 누가 할지 고르는 곳입니다. 왼쪽의 [${FREE}]은 이 설정과 상관없이 무료 AI 가 합니다. 물어본 글은 각 AI 의 공식 화면에 그대로 들어가니 개인 정보는 적지 마세요. 사진 글자 읽기는 늘 Claude 가 합니다.`));
  }
  paint(); load();
  return [h('h2', {}, FREE), box];
}
