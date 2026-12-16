// 한 문장씩 체험판 — 내 PC 판의 파이썬 서버(server.py · engine/)를 브라우저 안(Pyodide)에서 돌린다.
// 화면(app.js 등)은 내 PC 판 그대로이고, 화면이 부르는 /api · /out · /speak 를 여기서 파이썬으로 보낸다.
// 공부 기록은 이 브라우저의 IndexedDB(/data)에만 저장한다. 서버로 보내는 것은 없다.
(() => {
  const BUILD = '261216-184032';            // build_demo.py 가 채움(새 판이면 app.zip 을 새로 받게)
  const ROUTE = /^\/(api|out|speak)\//;
  const realFetch = window.fetch.bind(window);
  let py = null; let handle = null; let resume = null; let findAudio = null; let syncChain = Promise.resolve(); let syncTimer = null;
  const miss = (window.__demoMiss = []);

  // ---------- 준비 화면 ----------
  const STEPS = ['파이썬 받기', '프로그램 풀기', '내 기록 읽기'];
  const ov = document.createElement('div');
  ov.id = 'demoLoad';
  ov.innerHTML = '<div class="dl-card"><div class="dl-logo"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="8"/><path d="M9 11h14M9 16h10M9 21h6"/></svg></div>'
    + '<b class="dl-name">한 문장씩 <span>체험판</span></b><ol class="dl-steps"></ol><div class="dl-bar"><i></i></div>'
    + '<p class="dl-note">처음 한 번은 브라우저 안에서 돌 파이썬(약 13MB)을 받느라 10초쯤 걸립니다. 다음부터는 바로 열립니다.</p></div>';
  const t0 = Date.now();
  let cur = 0;
  function paint(err) {
    const ol = ov.querySelector('.dl-steps');
    ol.replaceChildren(...STEPS.map((s, k) => {
      const li = document.createElement('li');
      li.className = k < cur ? 'ok' : k === cur ? (err ? 'bad' : 'now') : '';
      li.textContent = s + (k === cur && !err ? ` · ${Math.round((Date.now() - t0) / 1000)}초` : '');
      return li;
    }));
    if (err) {
      ov.querySelector('.dl-note').textContent = err;
      ov.classList.add('err');
    }
  }
  const tick = setInterval(() => paint(), 500);
  function step(k) { cur = k; paint(); }
  document.addEventListener('DOMContentLoaded', () => { document.body.append(ov); paint(); });

  const syncFS = (populate) => (syncChain = syncChain.then(() => new Promise((res) => {
    py.FS.syncfs(populate, (e) => { if (e) console.warn('저장 실패', e); res(); });
  })));
  function saveSoon() { clearTimeout(syncTimer); syncTimer = setTimeout(() => syncFS(false), 300); }

  async function oneTab() {
    if (!navigator.locks) return true;
    return new Promise((res) => {
      navigator.locks.request('hanmunjang-demo', { ifAvailable: true }, (lock) => {
        if (!lock) { res(false); return undefined; }
        res(true);
        return new Promise(() => {});        // 이 탭이 열려 있는 동안 쥐고 있음
      });
    });
  }

  const ready = (async () => {
    if (!(await oneTab())) throw new Error('다른 탭에서 체험판이 열려 있습니다. 그 탭을 쓰거나 닫은 뒤 이 탭을 새로 고쳐 주세요(기록이 섞이지 않게 한 탭에서만 엽니다).');
    step(0);
    py = await loadPyodide({ indexURL: 'vendor/pyodide/' });
    step(1);
    const r = await realFetch('app.zip?v=' + BUILD);
    if (!r.ok) throw new Error('프로그램 파일을 받지 못했습니다(' + r.status + ').');
    py.unpackArchive(await r.arrayBuffer(), 'zip', { extractDir: '/app' });
    step(2);
    py.FS.mkdirTree('/data');
    py.FS.mount(py.FS.filesystems.IDBFS, {}, '/data');
    await syncFS(true);
    py.runPython("import sys\nsys.path.insert(0, '/app')\nimport demo_boot");
    const boot = py.pyimport('demo_boot');
    window.__demoInfo = JSON.parse(boot.boot());
    handle = boot.handle; resume = boot.resume; findAudio = boot.find_audio;
    AI.init(boot, saveSoon, (id) => ASK.finish(id));      // 내 AI 연결(ai.js)
    ASK.init(boot, saveSoon);                // 무료 AI 질문 · 쓰는 법 고르기(paste.js)
    await syncFS(false);
    step(3);
    clearInterval(tick);
    ov.classList.add('gone');
    setTimeout(() => ov.remove(), 400);
    AI.comeBack(() => ASK.set('mine')).then(() => { if (location.hash.startsWith('#/settings')) PAGES.settings(); });
  })();
  ready.catch((e) => { clearInterval(tick); paint(String(e.message || e)); console.error(e); });

  // ---------- 화면이 부르는 서버 주소 → 파이썬 ----------
  async function bodyBytes(b) {
    if (b == null) return null;
    if (typeof b === 'string') return new TextEncoder().encode(b);
    if (b instanceof Blob) return new Uint8Array(await b.arrayBuffer());
    if (b instanceof ArrayBuffer) return new Uint8Array(b);
    if (ArrayBuffer.isView(b)) return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    return new TextEncoder().encode(String(b));
  }
  // 원어민 녹음: 위키낱말사전 · 위키미디어 공용에 이 브라우저가 묻고(찾는 낱말만 보냄), 답은 파이썬(engine/audio.py)이 읽는다
  async function audioList(word, code) {
    const got = {};
    for (let k = 0; k < 4; k++) {
      const r = JSON.parse(findAudio(word, code, JSON.stringify(got)));
      if (!r.need) return r.items || [];
      try { got[r.need] = await (await realFetch(r.need + '&origin=*')).json(); } catch { got[r.need] = null; }
    }
    return [];
  }
  window.fetch = async (input, init = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (u.origin !== location.origin || !ROUTE.test(u.pathname)) return realFetch(input, init);
    await ready;
    if (u.pathname === '/api/audio') {
      const items = await audioList(u.searchParams.get('w') || '', new Headers(init.headers || {}).get('X-Lang') || 'fr').catch(() => []);
      saveSoon(); return new Response(JSON.stringify(items), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const method = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    const hd = {};
    new Headers(init.headers || {}).forEach((v, k) => { hd[k] = v; });
    const body = await bodyBytes(init.body);
    let code = 500; let ctype = 'application/json'; let extra = {}; let data = new TextEncoder().encode('{"error":"체험판 오류"}');
    try {
      const take = (r) => { code = r.get(0); ctype = r.get(1); extra = JSON.parse(r.get(2)); const dp = r.get(3); data = dp.toJs(); dp.destroy(); r.destroy(); };
      take(handle(method, u.pathname + u.search, JSON.stringify(hd), body || undefined));   // null 은 파이썬에서 None 이 아님
      if (code === 299) {                    // AI 답이 있어야 끝나는 요청: 물어본 뒤 이어서
        const id = new TextDecoder().decode(data);
        await ASK.wait(id);
        take(resume(id));
      } else ASK.pump();
    } catch (e) {
      console.error(e);
      data = new TextEncoder().encode(JSON.stringify({ error: String(e.message || e).split('\n').filter(Boolean).pop().slice(0, 300) }));
    }
    saveSoon();
    return new Response(data, { status: code, headers: Object.assign({ 'Content-Type': ctype }, extra) });
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && py) syncFS(false); });
  window.addEventListener('pagehide', () => { if (py) syncFS(false); });

  // ---------- 주소를 바로 쓰던 곳(녹음 듣기 · 미리 보기 · 내려받기) ----------
  let lastUrl = null;
  window.DEMO = {
    flush: () => (py ? syncFS(false) : Promise.resolve()),        // 다른 화면으로 나가기 전에 기록을 마저 적는다
    async url(p) {
      if (!ROUTE.test(new URL(p, location.href).pathname)) return p;
      const r = await fetch(p);
      if (!r.ok) throw new Error('녹음을 찾지 못했습니다.');
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(await r.blob());
      return lastUrl;
    },
    async frame(fr, p) {
      const r = await fetch(p);
      fr.srcdoc = await r.text();
    },
    async download(p, name) {
      try {
        const r = await fetch(p);
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || '내려받지 못했습니다.');
        const cd = r.headers.get('Content-Disposition') || '';
        const m = /filename\*=UTF-8''([^;]+)/.exec(cd) || /filename="([^"]+)"/.exec(cd);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await r.blob());
        a.download = name || (m ? decodeURIComponent(m[1]) : 'hanmunjang');
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      } catch (e) { (window.toast || alert)(e.message, 'err'); }
    },
    async reset() {
      if (!confirm('체험판에 쌓인 공부 기록(체크 · 기억 노트 · 말하기 · 시험 · 설정)을 모두 지우고 처음 상태로 돌아갈까요?')) return;
      await ready;
      py.pyimport('demo_boot').reset();
      await syncFS(false);
      location.hash = '#/today';
      location.reload();
    },
  };

  // ---------- 체험판에서만 바뀌는 화면 ----------
  function note(txt) {
    const d = document.createElement('div');
    d.className = 'note demo-note';
    d.textContent = txt;
    return d;
  }
  function after(name, fn) {
    const f = PAGES[name];
    if (!f) { miss.push('page ' + name); return; }
    PAGES[name] = async (...a) => { const r = await f(...a); try { fn(...a); } catch (e) { miss.push(name + ': ' + e.message); } return r; };
  }
  function find(sel, test) {
    const el = [...document.querySelectorAll(sel)].find(test);
    if (!el) miss.push('찾지 못함: ' + sel);
    return el;
  }

  // 처음 여는 사람: 소개 화면에서 언어를 안 골랐으면 수준 고르기 위에서 먼저 고른다. 고르면 고정(소개 화면과 같은 자리에 기억)
  function firstLang() {
    const orig = window.askLevel; if (typeof orig !== 'function') { miss.push('askLevel'); return; }
    const keep = (c) => { try { localStorage.setItem('hm.lang', c); sessionStorage.setItem('hm.lang', c); } catch { /* 주소로 */ } };
    window.askLevel = (force) => {
      const close = orig(force);
      const card = document.querySelector('#modalCard .levels');
      if (!card) { miss.push('수준 고르기'); return close; }
      card.addEventListener('click', (e) => { if (e.target.closest('button')) keep(LC); }, true);
      if (!S.settings.level && !localStorage.getItem('hm.lang') && READY.length > 1) {
        card.before(h('div', { class: 'demo-lang', role: 'group', 'aria-label': '공부할 언어' }, h('span', { class: 'muted' }, '공부할 언어'),
          h('div', { class: 'lng-tabs' }, READY.map((c) => h('button', { class: 'lng-t' + (c === LC ? ' on' : ''), 'data-l': c, 'aria-pressed': String(c === LC),
            tip: c === LC ? `${PROFILES[c].ko}로 시작합니다. 아래에서 수준을 고르세요` : `${PROFILES[c].ko}로 바꿉니다(화면을 새로 엽니다)`, onclick: () => { keep(c); if (c !== LC) setLang(c); } },
            h('b', { lang: c }, PROFILES[c].name), h('span', {}, PROFILES[c].ko))))));
      }
      return close;
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    firstLang();
    // 빠른 찾기(quick.js · ask.js): 오른쪽 AI 의 이름과, 답을 기다리는 동안의 글
    Quick.MINE = '내 AI';
    Quick.nowText = (q) => (q.ai || q.asked === 'naman' || ASK.mode() === 'free' ? '무료 AI의 답을 붙여 넣으면 여기에 나옵니다' : 'AI가 답을 쓰는 중입니다');
    Quick.watch = async () => {}; Quick.stopBtn = () => null;
    // 예문(체험판의 「프랑스 기사 보기」 자리)
    PAGES.articles = async () => {
      const page = h('div', { class: 'page' });
      page.append(h('h1', { class: 'pt' }, `${LP.ko} 예문`),
        h('p', { class: 'lead' }, '체험판에 넣어 둔 글입니다. 문장마다 번역 · 낱말 · 문법 풀이와 이해 문제가 미리 들어 있습니다. 글을 눌러 공부를 시작하세요.'));
      const list = h('div', { class: 'list' });
      page.append(list, note(`내 글로도 할 수 있습니다. [문장 가져오기]에 ${LP.ko} 글을 붙여 넣고 [${FREE}]을 누르면 문장마다 풀이가 붙습니다. 기사를 날마다 골라 주는 기능은 내 PC 판에만 있습니다.`));
      $('#main').replaceChildren(page);
      const docs = (await api.get('/api/docs')).filter((d) => d.source?.type === 'sample');
      const order = ['A1', 'A2', 'B1', 'B2', 'C1'];
      docs.sort((a, b) => order.indexOf(a.est || a.level) - order.indexOf(b.est || b.level) || a.title.localeCompare(b.title));
      list.replaceChildren(...(docs.length ? docs.map(docItem) : [h('div', { class: 'empty' }, '예문을 지웠습니다. 왼쪽 아래 [처음부터]를 누르면 다시 넣습니다.')]));
    };

    after('import', () => {
      const way = ASK.mode();
      const lead = find('#main .lead', () => true);
      lead?.after(note(`글을 붙여 넣고 [${FREE}]을 누르면 문장마다 번역 · 낱말 · 문법 풀이가 붙습니다(가입 · 키 없이 무료). ` + (way === 'mine' ? '[글로 만들기]를 누르면 연결한 내 AI가 저절로 채웁니다. 사진 글자 읽기도 됩니다. ' : '사진 글자 읽기는 「내 AI 연결」에서 됩니다. ') + '주소로 가져오기는 내 PC 판에서 됩니다.'));
      const auto = find('#main select', (x) => (x.dataset.tip || '').startsWith('글을 만든 뒤'));
      if (auto) {          // 분석을 고르면 번역까지 한 번에 오므로, 묻는 횟수가 적은 쪽만 둔다
        auto.querySelector('option[value="translate"]')?.remove();
        auto.value = way === 'none' ? 'none' : 'analyze'; auto.hidden = way === 'none';
        const o = auto.querySelector('option[value="analyze"]'); if (o) o.textContent = '만든 뒤 바로 풀이(번역 · 분석)';
      }
    });

    after('settings', () => {
      const ai = find('#main h2', (x) => x.textContent === 'Claude');
      const fr = find('#main h2', (x) => x.textContent === FREE); if (fr) { fr.nextElementSibling?.remove(); fr.remove(); }      // PC 판의 「나만의 AI」 설정
      if (ai) ai.textContent = 'AI';
      if (ai && ai.nextElementSibling) {
        const on = (v) => ASK.chosen() && ASK.mode() === v;
        const pick = (v, name, desc, tip) => h('label', { class: 'demo-pick' + (on(v) ? ' on' : ''), 'data-v': v, tip }, h('input', { type: 'radio', name: 'demoAi', checked: on(v), onchange: () => { ASK.set(v); PAGES.settings(); } }),
          h('div', {}, h('b', {}, name), h('div', { class: 'muted small' }, desc)));
        ai.nextElementSibling.replaceChildren(...[
          h('p', { class: 'demo-ai-lead' }, h('b', {}, `[${FREE}]`), ' 단추는 설정과 상관없이 언제나 쓸 수 있습니다. 여기서는 그 오른쪽 단추(번역하기 · 분석하기 · 채점 받기 …)를 누르면 누가 할지 고릅니다.'),
          pick('free', `${FREE}으로`, '왼쪽 단추와 똑같이 합니다. 앱이 만든 질문을 무료 AI나 쓰던 AI에 묻고, 받은 답을 붙여 넣습니다. 가입도 키도 필요 없습니다.', '오른쪽 단추를 눌러도 무료 AI에게 묻습니다'),
          pick('mine', '내 AI 연결', '내 계정의 AI를 이어 두면 누를 때마다 저절로 채웁니다. 사진 글자 읽기까지 됩니다. OpenRouter 로그인(무료로 시작) 또는 Claude · OpenAI · Gemini의 API 키.', '내 AI로 저절로 풀이하고 채점합니다'),
          on('mine') ? AI.panel(() => { ASK.set('mine'); PAGES.settings(); }) : null,
          pick('none', 'AI 없이 둘러보기', '예문과 미리 만든 시험 문제만 씁니다. 물어보는 창이 뜨지 않습니다.', '물어보는 창 없이 미리 만든 내용만 씁니다'),
          h('div', { class: 'note' }, '예문의 풀이와 시험 문제는 실제 AI로 미리 만들어 넣은 것이라 어느 쪽을 골라도 바로 나옵니다.')].filter(Boolean));
      }
      const rfi = [...document.querySelectorAll('#main h2')].find((x) => x.textContent === 'RFI 주소');
      if (rfi) { rfi.nextElementSibling?.remove(); rfi.remove(); } else if (LP.rfi) miss.push('RFI 칸');
      const where = find('#main .small', (x) => x.textContent.startsWith('공부 기록이 저장되는 곳'));
      if (where) where.textContent = '공부 기록은 이 브라우저 안에만 저장됩니다(어디로도 보내지 않음). 다른 기기로 옮길 때는 백업 파일을 쓰세요.';
      const off = find('#main button', (x) => (x.dataset.tip || '').startsWith('이 PC 의 「한 문장씩」 서버를 끕니다'));
      if (off) off.replaceWith(h('button', { class: 'btn danger', tip: '체험판에 쌓인 기록을 모두 지우고 예문부터 다시 시작합니다', onclick: () => DEMO.reset() }, ic('refresh'), '체험판 처음부터'));
    });

    after('backup', () => {
      const kb = find('#main .keeps', () => true); if (kb) kb.hidden = true;          // 저절로 남기는 사본은 내 PC 판에만
      const save = find('#bkSave', () => true);
      if (save) { save.lastChild.textContent = '이 브라우저에 사본 남기기'; save.dataset.tip = '이 브라우저 안에 지금 자료의 사본을 남깁니다(아래 목록에 생김)'; }
      const line = find('#main .muted.small', (x) => x.textContent.startsWith('사본 폴더'));
      if (line) line.textContent = '사본과 공부 기록은 이 브라우저 안에만 저장됩니다. 다른 기기나 내 PC 판으로 옮길 때는 [백업 파일 내려받기] → 그쪽에서 불러오기.';
    });

    // 왼쪽 메뉴 아래: 체험판 표시
    const foot = document.querySelector('#side .side-foot');
    if (foot) {
      foot.before(h('div', { class: 'demo-badge', tip: '공부 기록은 이 브라우저 안에만 저장합니다' },
        h('b', {}, '체험판'), h('span', {}, '기록은 이 브라우저에만'),
        h('a', { href: '#/settings', class: 'demo-ai', tip: 'AI를 어떻게 쓸지 바꿉니다(설정의 AI 칸)' }, ASK.label()),
        h('div', { class: 'row' },
          h('a', { href: '../', tip: '「한 문장씩」 소개 화면으로' }, '소개'),
          h('a', { href: '#', tip: '쌓인 기록을 모두 지우고 예문부터 다시', onclick: (e) => { e.preventDefault(); DEMO.reset(); } }, '처음부터'))));
    } else miss.push('side-foot');
  });
})();
