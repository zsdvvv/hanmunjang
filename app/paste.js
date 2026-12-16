// 「무료 AI 질문」(웹): 처음 온 사람도 설정 없이 바로 쓴다. + 오른쪽 단추를 처음 누를 때 쓰는 법 고르기(무료 AI 질문 · 내 AI 연결 · AI 없이).
// 질문 글을 보여 주고 → 사람이 무료 AI · 쓰던 AI에서 직접 묻고 → 답을 붙여 넣으면 파이썬(engine/ask.py)이 읽는다.
// 이 화면은 AI 사이트를 대신 누르거나 답을 긁어 오지 않는다(서비스 약관). 새 탭을 열고 질문을 복사해 주기만 한다.
// (PC 판의 web/ask.js 와 이름이 겹치지 않게 v0.4 부터 paste.js)
(() => {
  const KEY = 'hm.ai';
  const chosen = () => ['none', 'mine', 'free'].includes(localStorage.getItem(KEY));
  const mode = () => (chosen() ? localStorage.getItem(KEY) : '');       // 오른쪽 단추(번역하기 …)를 누구에게 맡길지. '' = 아직 안 고름
  // 이음큐브는 주소에 질문을 넣으면 질문이 들어간 채로 열린다(짧은 질문만). 톡톡박사는 한 번에 1,000자까지
  const inUrl = (p) => encodeURIComponent(p).length < 8800;        // 2026-12-16 에 9,000자까지 열리는 것을 확인
  const SITES = [
    { id: 'eeum', name: '이음큐브', note: '로그인 없이 몇 번', full: '질문이 들어간 채 열림', fill: true, url: (p) => 'https://eeumcube.daum.net/moai?w=ai' + (inUrl(p) ? '&q=' + encodeURIComponent(p) : '') },
    { id: 'adot', name: '에이닷올', note: '로그인 없이', url: () => 'https://all.adot.ai/modu/home' },
    { id: 'tok', name: '톡톡박사', note: '카카오 로그인', max: 1000, url: () => 'https://ai4all.kakao.com/' },
  ];
  // 이미 쓰는 AI(구독이든 무료든): 새 대화 화면만 연다. 질문을 주소에 싣지 않는다(붙여 넣고 보내는 것은 사람이)
  const OWN = [
    { id: 'gpt', name: 'ChatGPT', note: '쓰던 계정', url: () => 'https://chatgpt.com/' },
    { id: 'claude', name: 'Claude', note: '쓰던 계정', url: () => 'https://claude.ai/new' },
    { id: 'gem', name: 'Gemini', note: '구글 계정', url: () => 'https://gemini.google.com/app' },
  ];
  let B = null; let box = null; let cur = null; let first = 0; let after = () => {}; let last = ''; let grab = null;      // last = 마지막으로 연 AI · grab = 돌아왔을 때 복사해 둔 답을 읽는 일
  const waits = new Map();          // 요청 번호 → 끝나면 부를 것

  // 새 탭이 열리면 이 화면은 초점을 잃어 clipboard.writeText 가 막힌다 → 누른 그 자리에서 바로 끝나는 방법으로 먼저 복사한다
  function copyNow(text) {
    const was = document.activeElement;
    const t = h('textarea', { 'aria-hidden': 'true', style: { position: 'fixed', top: '0', left: '0', opacity: '0' } }); t.value = text; document.body.append(t);
    t.focus({ preventScroll: true }); t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove(); if (was && was.focus) was.focus({ preventScroll: true });
    return ok;
  }
  async function copy(text) {
    if (copyNow(text)) return true;
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  }
  const flat = (t) => String(t).replace(/\s+/g, ' ').trim();      // 클립보드를 거치면 줄바꿈 모양이 바뀐다
  function shut() { if (box) box.remove(); box = null; cur = null; grab = null; document.body.classList.remove('asking'); }
  function finish(id) { const f = waits.get(id); waits.delete(id); if (f) f(); }

  function draw(a, info) {
    const fresh = !cur || cur.prompt !== a.prompt;
    if (!cur || cur.job !== a.job) first = a.left;
    cur = a;
    const n = first - a.left + 1;
    const ta = h('textarea', { class: 'in ask-in', id: 'askIn', rows: 5, placeholder: matchMedia('(pointer: coarse)').matches ? '여기를 길게 눌러 답을 붙여 넣으세요' : '여기에 답을 붙여 넣으세요 (Ctrl + V)', 'aria-label': 'AI가 쓴 답', tip: 'AI가 쓴 답 전체를 복사해 여기에 붙여 넣으면 바로 읽습니다',
      onpaste: (e) => {                 // 앞에 붙여 넣은 글이 남아 있어도 섞이지 않게 통째로 바꾼다
        const t = e.clipboardData && e.clipboardData.getData('text'); if (!t || !t.trim()) return;
        e.preventDefault(); take(t);
      }, oninput: () => { go.disabled = !ta.value.trim(); } });
    const msg = h('div', { class: 'ask-msg' + (info ? ' ok' : ''), id: 'askMsg', role: 'status' }, info || '');
    const go = h('button', { class: 'btn primary', id: 'askRead', disabled: true, tip: '붙여 넣은 답을 읽어 화면에 채웁니다', onclick: () => read() }, '이 답 읽기');
    const sent = h('div', { class: 'ask-sent', id: 'askSent' });
    const q = h('textarea', { class: 'in ask-q', readonly: true, rows: 9, hidden: true, 'aria-label': '질문 글', tip: 'AI에 보낼 질문입니다. 눌러서 모두 고를 수 있습니다', onclick: (e) => e.target.select() });
    q.value = a.prompt;
    const opened = (name, filled) => { last = name; sent.replaceChildren(h('b', {}, '질문을 복사했습니다. '), name ? (filled ? `새로 열린 ${name}에 질문이 들어가 있습니다. 비어 있으면 붙여 넣고 보내세요.` : `새로 열린 ${name} 입력 칸에 붙여 넣고 보내세요.`) : '쓰시는 AI 입력 칸에 붙여 넣고 보내세요.'); box.querySelector('.ask-step.s2').classList.add('now'); grab = auto; };
    // 답을 복사하고 이 탭으로 돌아오면 저절로 읽는다(브라우저가 클립보드 읽기를 이미 허락했을 때만. 허락은 [붙여 넣기]를 한 번 누르면 묻는다)
    let seen = '';
    async function auto() {
      if (go.disabled === false || !document.hasFocus()) return;
      try {
        if ((await navigator.permissions.query({ name: 'clipboard-read' })).state !== 'granted') return;
        const t = await navigator.clipboard.readText();
        if (cur !== a || t.trim().length < 20 || flat(t) === flat(a.prompt) || t === seen) return;
        seen = t; take(t);
      } catch { /* 손으로 붙여 넣으면 된다 */ }
    }
    async function open(s) {
      const now = copyNow(a.prompt);
      window.open(s.url(a.prompt), '_blank', 'noopener');
      const ok = now || await copy(a.prompt);
      if (!ok) { q.hidden = false; sent.textContent = '브라우저가 복사를 막았습니다. 아래 질문을 직접 복사해 주세요.'; return; }
      opened(s.name, s.fill && inUrl(a.prompt));
    }
    function take(t) {
      ta.value = t; go.disabled = false;
      if (flat(t) === flat(a.prompt)) { msg.className = 'ask-msg bad'; msg.textContent = '붙여 넣은 것이 아직 질문입니다. AI가 쓴 답을 복사해 주세요.'; return; }
      read();
    }
    async function read() {
      const text = ta.value; if (!text.trim()) return;
      go.disabled = true; msg.className = 'ask-msg'; msg.textContent = '읽는 중…';
      await sleep(20);
      let r; try { r = JSON.parse(B.answer(a.job, text, last)); } catch (e) { r = { error: String(e.message || e).split('\n').filter(Boolean).pop() }; }
      after();
      if (r.error) { msg.className = 'ask-msg bad'; msg.textContent = r.error; go.disabled = false; return; }
      const part = r.want > 1 ? (r.got < r.want ? `${r.want}문장 가운데 ${r.got}문장을 읽었습니다. 빠진 문장은 다시 누르면 그 문장만 묻습니다.` : `${r.got}문장을 모두 읽었습니다.`) : '답을 읽었습니다.';
      if (r.left) { pump(part + ' 이어서 다음 질문입니다.'); return; }
      const id = a.job; shut(); toast(part, '', r.got < r.want ? 6000 : 3000); finish(id); pump();
    }
    const site = (s) => {
      const long = s.max && a.prompt.length > s.max;
      return h('button', { class: 'ask-site', 'data-s': s.id, disabled: !!long, tip: long ? `질문이 ${a.prompt.length.toLocaleString()}자라 ${s.name}(한 번에 ${s.max.toLocaleString()}자)에는 안 들어갑니다` : `질문을 복사하고 ${s.name}을(를) 새 탭으로 엽니다`, onclick: () => open(s) },
        h('b', {}, s.name), h('small', {}, long ? '질문이 길어 안 됨' : s.fill && inUrl(a.prompt) ? s.full : s.note));
    };
    const unit = a.want > 1 ? ` · ${a.want}문장` : '';
    const card = h('div', { class: 'ask-card', role: 'dialog', 'aria-label': FREE },
      h('div', { class: 'ask-head' }, h('div', { class: 'grow' }, h('b', {}, FREE), h('span', { class: 'muted' }, a.title + unit)),
        first > 1 ? h('span', { class: 'chip', tip: '글이 길면 여러 번에 나눠 묻습니다' }, `${n} / ${first}번째 질문`) : null,
        h('button', { class: 'icon-btn', id: 'askClose', 'aria-label': '그만두기', tip: '그만둡니다. 지금까지 읽은 것은 남고, 다시 누르면 남은 것만 묻습니다', onclick: () => stop() }, ic('close'))),
      h('div', { class: 'ask-step s1' + (fresh ? ' now' : '') }, h('span', { class: 'ask-n' }, '1'), h('div', { class: 'grow' },
        h('div', { class: 'ask-t' }, '누르면 질문이 복사되고 새 탭이 열립니다. 붙여 넣고 보내세요'),
        h('div', { class: 'ask-sub' }, '누구나 무료'),
        h('div', { class: 'ask-sites' }, SITES.map(site)),
        h('div', { class: 'ask-sub' }, '쓰던 AI가 있으면'),
        h('div', { class: 'ask-sites own' }, OWN.map(site), h('button', { class: 'ask-site other', 'data-s': 'copy', tip: '질문만 복사합니다. 앱이든 다른 AI든 쓰시던 곳에 붙여 넣으세요', onclick: async () => { if (await copy(a.prompt)) opened(''); else { q.hidden = false; sent.textContent = '브라우저가 복사를 막았습니다. 아래 질문을 직접 복사해 주세요.'; } } },
          h('b', {}, '질문만 복사'), h('small', {}, '다른 AI · 앱'))),
        sent, h('button', { class: 'ask-more', id: 'askShow', tip: 'AI에 보낼 질문 글을 펼쳐 봅니다', onclick: (e) => { q.hidden = !q.hidden; e.currentTarget.textContent = q.hidden ? '질문 글 보기' : '질문 글 접기'; } }, '질문 글 보기'), q)),
      h('div', { class: 'ask-step s2' }, h('span', { class: 'ask-n' }, '2'), h('div', { class: 'grow' },
        h('div', { class: 'ask-t' }, 'AI가 다 쓰면 답 전체를 복사해 여기에 붙여 넣으세요'), ta,
        h('div', { class: 'row' }, h('button', { class: 'btn', id: 'askPaste', tip: '복사해 둔 답을 바로 붙여 넣고 읽습니다(브라우저가 한 번 물어볼 수 있습니다)', onclick: async () => {
          try { const t = await navigator.clipboard.readText(); if (!t.trim()) { msg.className = 'ask-msg bad'; msg.textContent = '클립보드가 비어 있습니다.'; return; }
            take(t); } catch { ta.focus(); msg.className = 'ask-msg bad'; msg.textContent = '브라우저가 막았습니다. 칸을 누르고 Ctrl + V 를 눌러 주세요.'; }
        } }, ic('clip'), '붙여 넣기'), go), msg)),
      h('p', { class: 'ask-foot' }, '매번 붙여 넣기 번거로우면 ', h('button', { class: 'ask-more', id: 'askLink', tip: 'API 키나 OpenRouter 로그인으로 이으면 앱이 저절로 묻고 채웁니다', onclick: () => pick(true) }, '내 AI 연결'), '을 쓰세요. 이름 · 전화번호 같은 개인정보는 넣지 마세요. 에이닷올 · 이음큐브 · 톡톡박사는 「모두의 AI」 서비스이고, 이 앱과 제휴한 곳이 아닙니다.'));
    if (!box) { box = h('div', { id: 'ask' }); document.body.append(box); document.body.classList.add('asking'); }
    box.replaceChildren(card);
    if (a.task === 'translate') card.querySelector('.ask-t').after(h('div', { class: 'muted small' }, '글 화면에서 [분석]을 고르면 번역까지 한 번에 받습니다.'));
  }
  /** 오른쪽 단추(번역하기 · 분석하기 …)를 처음 눌렀을 때 한 번, 그리고 「내 AI」를 골랐는데 연결이 없을 때 */
  function pick(link) {
    const list = JSON.parse(B.ways()).filter((x) => x.way !== 'free'); const what = list.length ? list[list.length - 1].title : '';
    const way = (id, name, desc, tip, fn, tag) => h('button', { class: 'ask-way', 'data-w': id, tip, onclick: fn }, h('b', {}, name, tag ? h('span', { class: 'chip' }, tag) : null), h('span', {}, desc));
    const close = h('button', { class: 'icon-btn', id: 'askClose', 'aria-label': '그만두기', tip: '이 일을 그만둡니다. 다시 누르면 또 물어봅니다', onclick: () => quit() }, ic('close'));
    const card = link
      ? h('div', { class: 'ask-card ask-pick', role: 'dialog', 'aria-label': '내 AI 연결' }, h('div', { class: 'ask-head' }, h('div', { class: 'grow' }, h('b', {}, '내 AI 연결'), what ? h('span', { class: 'muted' }, what + '부터 바로 합니다') : null), close),
        AI.panel(() => ASK.set('mine')), h('button', { class: 'ask-more', id: 'askBack', tip: '무료 AI 질문으로 하거나, AI 없이 둘러볼 수 있습니다', onclick: () => pick(false) }, '다른 방법 고르기'))
      : h('div', { class: 'ask-card ask-pick', role: 'dialog', 'aria-label': 'AI를 어떻게 쓸까요' }, h('div', { class: 'ask-head' }, h('div', { class: 'grow' }, h('b', {}, 'AI를 어떻게 쓸까요?'), what ? h('span', { class: 'muted' }, what) : null), close),
        h('p', { class: 'ask-lead' }, '이 단추를 누르면 누가 할지 한 번만 고릅니다. 설정의 AI 칸에서 언제든 바꿀 수 있습니다.'),
        h('div', { class: 'ask-ways' },
          way('free', FREE, '지금 바로, 누구나 무료로. 앱이 만든 질문을 무료 AI나 쓰던 AI에 묻고, 받은 답을 붙여 넣습니다.', '가입도 키도 없이 씁니다. 복사와 붙여 넣기는 직접 합니다', () => ASK.set('free'), '바로 됨'),
          way('mine', '내 AI 연결', '한 번 이어 두면 누를 때마다 저절로 채웁니다. 무료로 시작하는 OpenRouter 로그인이나 Claude · OpenAI · Gemini의 API 키를 씁니다.', AI.linked() ? '이어 둔 내 AI로 바로 합니다' : '내 계정의 AI를 이 브라우저에 잇습니다', () => (AI.linked() ? ASK.set('mine') : pick(true)), '자동'),
          way('none', 'AI 없이 둘러보기', `미리 풀이해 둔 예문과 미리 만든 시험 문제만 씁니다. 왼쪽의 [${FREE}]은 그대로 쓸 수 있습니다.`, '물어보는 창 없이 미리 만든 내용만 씁니다', () => ASK.set('none'))));
    if (!box) { box = h('div', { id: 'ask' }); document.body.append(box); document.body.classList.add('asking'); }
    cur = null; grab = null; box.replaceChildren(card);
  }
  function quit() { for (const x of JSON.parse(B.ways())) if (x.way !== 'free') { B.cancel(x.job); finish(x.job); } after(); shut(); pump(); }
  function pump(info) {                 // 기다리는 일이 있으면 그 질문을 보여 준다(가장 나중에 누른 것부터)
    if (!B || !B.waiting()) { if (box) shut(); return; }
    const all = JSON.parse(B.ways()); const top = all[all.length - 1]; const rest = all.some((x) => x.way !== 'free');
    if (rest && mode() === 'mine' && AI.linked()) AI.pump();            // 내 AI 로 보낼 것은 뒤에서
    if (top.way !== 'free' && (!chosen() || mode() === 'mine' && !AI.linked())) { if (!box || !box.querySelector('.ask-pick')) pick(mode() === 'mine'); return; }
    const list = JSON.parse(B.asks()); if (!list.length) { if (box) shut(); return; }
    const a = list.find((x) => cur && x.job === cur.job) || list[list.length - 1];
    if (cur && box && cur.prompt === a.prompt && cur.job === a.job) return;
    draw(a, info);
  }
  function stop() { if (!cur) { quit(); return; } const id = cur && cur.job; if (id) B.cancel(id); after(); shut(); if (id) finish(id); pump(); }
  window.addEventListener('focus', () => { if (grab) setTimeout(() => grab && grab(), 120); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box) { e.stopImmediatePropagation(); e.preventDefault(); stop(); } }, true);

  window.ASK = {
    mode,
    init(boot, saved) { B = boot; after = saved; B.set_mode(mode()); },
    set(m) {
      AI.halt();                            // 보내던 것이 있으면 멈추고 새 방법으로 다시
      localStorage.setItem(KEY, m);
      if (B) { const gone = JSON.parse(B.set_mode(m)); after(); gone.forEach(finish); if (box) shut(); pump(); }
      document.querySelectorAll('.demo-ai').forEach((x) => { x.textContent = ASK.label(); });
    },
    label: () => (!chosen() ? `${FREE} 바로 됨` : mode() === 'mine' ? AI.label() : mode() === 'free' ? FREE : 'AI 없이 둘러보기'),
    once: () => mode() === 'free' || AI.free(),          // 묻는 횟수를 아껴야 하는가(붙여 넣기 · 하루 횟수가 있는 무료 모델)
    chosen, finish, pump,
    wait: (id) => new Promise((res) => { waits.set(id, res); pump(); }),
  };
})();
