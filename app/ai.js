// 내 AI 연결: 이용자가 가진 AI 계정(OpenRouter 로그인 · Claude · OpenAI · Gemini API 키)으로 이 브라우저가 바로 묻는다.
// 우리 서버는 없다. 키는 이 브라우저에만 두고(기억하기를 끄면 이 탭에만) 고른 회사로만 보낸다(index.html 의 CSP 가 다른 곳을 막음).
// 키는 공부 기록(/data)에 넣지 않는다 → 백업 파일에 들어가지 않는다. 무엇을 물을지는 파이썬(demo_boot.py pending → feed / fail)이 정한다.
(() => {
  const KEY = 'hm.ai.link'; const USED = 'hm.ai.used'; const PKCE = 'hm.ai.pkce';
  const OR = 'https://openrouter.ai/api/v1';
  const AT_ONCE = 3; const MAX_OUT = 16000;

  // 값 = 1달러 단위, 100만 토큰(보냄 · 받음). 2026-12-16 각 회사 안내에서 확인. 값을 모르면 쓴 양만 보여 준다
  const P = {
    openrouter: { name: 'OpenRouter', sub: '로그인만 · 무료로 시작', head: 'sk-or-', keys: 'https://openrouter.ai/settings/keys',
      models: [['z-ai/glm-5.3:free', 'GLM 5.3', '무료'], ['nvidia/nemotron-3.5-super-vl:free', 'Nemotron 3.5 VL', '무료'], ['openrouter/free', '되는 무료 모델 아무거나', '무료'],
        ['anthropic/claude-haiku-5.5', 'Claude Haiku 5.5', '유료 · 쌈'], ['openai/gpt-6.1-terra', 'GPT-6.1 Terra', '유료'], ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5', '유료 · 꼼꼼함']] },
    claude: { name: 'Claude', sub: 'API 키', head: 'sk-ant-', keys: 'https://platform.claude.com/settings/keys', keysName: 'Claude Console', paid: true,
      models: [['claude-sonnet-5-5', 'Sonnet 5.5', '권함', 2, 10], ['claude-haiku-5-5', 'Haiku 5.5', '가장 쌈', 0.1, 0.5], ['claude-opus-5-5', 'Opus 5.5', '가장 꼼꼼함', 4, 20]],
      more: /^claude-/ },
    openai: { name: 'OpenAI', sub: 'ChatGPT 만든 곳 · API 키', head: 'sk-', keys: 'https://platform.openai.com/api-keys', keysName: 'OpenAI Platform', paid: true,
      models: [['gpt-6.1-terra', 'GPT-6.1 Terra', '권함', 1, 5], ['gpt-6-luna', 'GPT-6 Luna', '가장 쌈', 0.1, 0.5], ['gpt-6.2-sol', 'GPT-6.2 Sol', '꼼꼼함', 2, 10]],
      more: /^gpt-\d(?!.*(audio|realtime|image|transcribe|tts|search|codex|instruct|chat))/ },
    gemini: { name: 'Gemini', sub: 'API 키', head: 'AIza', keys: 'https://aistudio.google.com/apikey', keysName: 'Google AI Studio',
      models: [['gemini-3.8-flash', 'Gemini 3.8 Flash', '권함']],
      more: /^gemini-(?!.*(image|tts|audio|live|embedding|robotics|computer))/ },
  };
  const ORDER = ['openrouter', 'claude', 'openai', 'gemini'];

  class AiError extends Error { constructor(kind, msg, wait) { super(msg); this.kind = kind; this.wait = wait; } }

  // ---------- 기억 ----------
  const read = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } };
  const link = () => { const x = read(sessionStorage, KEY) || read(localStorage, KEY); return x && P[x.p] && x.key ? x : null; };
  function save(x, keep) {
    sessionStorage.removeItem(KEY); localStorage.removeItem(KEY);
    if (x) (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(x));
  }
  const kept = () => !!read(localStorage, KEY);
  const used = () => read(localStorage, USED) || { n: 0, i: 0, o: 0, usd: 0 };
  function count(p, model, r) {
    const u = used(); const m = P[p].models.find((x) => x[0] === model);
    u.n += 1; u.i += r.i || 0; u.o += r.o || 0;
    if (r.usd != null) u.usd += r.usd; else if (m && m[3] != null) u.usd += ((r.i || 0) * m[3] + (r.o || 0) * m[4]) / 1e6; else u.part = true;
    localStorage.setItem(USED, JSON.stringify(u)); paint();
  }

  // ---------- 보내기 ----------
  /** 회사마다 다른 엄격한 규칙에 맞춘다: 모든 object 에 additionalProperties: false, 숫자 범위는 뺀다(엔진이 다시 자름) */
  function strict(s) {
    if (Array.isArray(s)) return s.map(strict);
    if (!s || typeof s !== 'object') return s;
    const o = {};
    for (const [k, v] of Object.entries(s)) {
      if (k === 'minimum' || k === 'maximum') continue;
      o[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, strict(b)])) : k === 'items' ? strict(v) : v;
    }
    if (o.type === 'object') { o.additionalProperties = false; o.required = Object.keys(o.properties || {}); }
    return o;
  }
  const b64 = (u) => { const m = /^data:([^;]+);base64,(.*)$/s.exec(u); return { type: m[1], data: m[2] }; };
  const sysText = (q, o) => q.system + (q.schema && o.plain ? '\n\nAnswer with exactly one JSON object and nothing else (no code fence, no comments). It must follow this JSON Schema:\n' + JSON.stringify(strict(q.schema)) : '');

  async function http(url, headers, body, ms = 240000) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort('late'), ms); live.add(ac);
    let r; let txt;
    try {
      r = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json', ...headers } : headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' });
      txt = await r.text();
    } catch (e) {
      if (ac.signal.aborted) throw new AiError(ac.signal.reason === 'late' ? 'busy' : 'stop', 'AI의 답이 너무 오래 걸려 멈췄습니다.');
      throw new AiError('net', '인터넷 연결이 끊겼거나 AI 회사에 닿지 않습니다.');
    } finally { clearTimeout(t); live.delete(ac); }
    let j; try { j = JSON.parse(txt); } catch { j = {}; }
    if (Array.isArray(j)) j = j[0] || {};
    const bad = j.error || (j.choices && j.choices[0] && j.choices[0].error);
    if (!r.ok || bad) throw explain(r, bad || {}, txt);
    return j;
  }
  /** 회사마다 다른 오류를 몇 갈래로: key · credit · policy · day · limit · busy · effort · schema · other */
  function explain(r, e, txt) {
    const s = Number(e.code) >= 400 ? Number(e.code) : r.status; const low = (String(e.message || '') + ' ' + txt).toLowerCase();
    const raw = String(e.message || txt || '').replace(/\s+/g, ' ').replace(/(sk-|AIza)[\w*-]{6,}/g, '(키)').slice(0, 160);
    if (s === 401 || /api[_ ]key[_ ](not valid|invalid)|invalid x-api-key|incorrect api key|invalid api key/.test(low)) return new AiError('key', '키가 맞지 않습니다. 빠진 글자가 없는지, 지운 키가 아닌지 봐 주세요.');
    if (s === 402 || /credit balance|insufficient_quota|insufficient credits|key limit exceeded|billing/.test(low) && s !== 200 && s < 500) return new AiError('credit', '키는 맞지만 쓸 수 있는 금액이 없습니다. 그 회사 화면에서 충전하거나 한도를 올려 주세요.');
    if (/data policy|privacy/.test(low) && s === 404) return new AiError('policy', 'OpenRouter 개인정보 설정에서 무료 모델이 꺼져 있습니다. openrouter.ai/settings/privacy 에서 무료 모델을 허용해 주세요.');
    if (s === 403) return new AiError('key', '이 키로는 쓸 수 없다고 합니다(' + raw + ').');
    if (s === 429) {
      if (/per-day|perday|per day|daily/.test(low)) return new AiError('day', '오늘 쓸 수 있는 무료 횟수를 다 썼습니다. 내일 다시 되고, 그동안은 설정에서 다른 방법을 고를 수 있습니다.');
      const w = Number(r.headers.get('retry-after')) || Number((/"retrydelay":\s*"(\d+)/.exec(low) || [])[1]) || 0;
      return new AiError('limit', 'AI 회사의 사용 한도에 걸렸습니다. 조금 뒤 다시 눌러 주세요.', w);
    }
    if (s >= 500) return new AiError('busy', 'AI 회사가 지금 붐빕니다. 조금 뒤 다시 눌러 주세요.');
    if (/effort|thinking|reasoning/.test(low)) return new AiError('effort', raw);
    if (/schema|format|structured|no endpoints/.test(low)) return new AiError('schema', raw);
    return new AiError('other', 'AI 회사가 거절했습니다: ' + raw);
  }

  const SEND = {
    async claude(x, q, o) {
      const body = { model: x.model, max_tokens: MAX_OUT, messages: [{ role: 'user', content: q.image ? [{ type: 'image', source: { type: 'base64', media_type: b64(q.image).type, data: b64(q.image).data } }, { type: 'text', text: q.user }] : q.user }] };
      // 문장 풀이는 같은 안내 글을 여러 번 보낸다 → 기억시켜 값을 줄인다
      body.system = q.task === 'analyze' ? [{ type: 'text', text: sysText(q, o), cache_control: { type: 'ephemeral' } }] : sysText(q, o);
      const oc = {}; if (!o.lite) oc.effort = 'low'; if (q.schema && !o.plain) oc.format = { type: 'json_schema', schema: strict(q.schema) };
      if (Object.keys(oc).length) body.output_config = oc;
      const j = await http('https://api.anthropic.com/v1/messages', CLAUDE(x.key), body);
      const u = j.usage || {};
      const r = { text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''), i: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1, o: u.output_tokens };
      return { ...r, refused: j.stop_reason === 'refusal', cut: j.stop_reason === 'max_tokens' };
    },
    async openai(x, q, o) {
      const body = { model: x.model, store: false, instructions: sysText(q, o), input: q.image ? [{ role: 'user', content: [{ type: 'input_image', image_url: q.image }, { type: 'input_text', text: q.user }] }] : q.user };
      if (!o.lite) body.reasoning = { effort: 'low' };
      if (q.schema && !o.plain) body.text = { format: { type: 'json_schema', name: q.task, strict: true, schema: strict(q.schema) } };
      const j = await http('https://api.openai.com/v1/responses', { Authorization: 'Bearer ' + x.key }, body);
      const cs = (j.output || []).filter((c) => c.type === 'message').flatMap((c) => c.content || []);
      return { text: cs.filter((c) => c.type === 'output_text').map((c) => c.text).join(''), i: j.usage?.input_tokens, o: j.usage?.output_tokens, refused: cs.some((c) => c.type === 'refusal'), cut: j.status === 'incomplete' };
    },
    async gemini(x, q, o) {
      const g = {}; if (!o.lite) g.thinkingConfig = { thinkingLevel: 'LOW' };
      if (q.schema) { g.responseMimeType = 'application/json'; if (!o.plain) g.responseJsonSchema = strict(q.schema); }
      const j = await http(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(x.model)}:generateContent`, { 'x-goog-api-key': x.key },
        { systemInstruction: { parts: [{ text: sysText(q, o) }] }, contents: [{ role: 'user', parts: q.image ? [{ inlineData: { mimeType: b64(q.image).type, data: b64(q.image).data } }, { text: q.user }] : [{ text: q.user }] }], generationConfig: g });
      const c = (j.candidates || [])[0] || {}; const u = j.usageMetadata || {};
      return { text: (c.content?.parts || []).filter((t) => !t.thought).map((t) => t.text || '').join(''), i: u.promptTokenCount, o: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0),
        refused: !!j.promptFeedback?.blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(c.finishReason), cut: c.finishReason === 'MAX_TOKENS' };
    },
    async openrouter(x, q, o) {
      const free = isFree(x.model); const model = q.image && x.model === P.openrouter.models[0][0] ? P.openrouter.models[1][0] : x.model;      // GLM 무료판은 그림을 못 본다
      const body = { model, max_tokens: MAX_OUT, usage: { include: true }, messages: [{ role: 'system', content: sysText(q, o) }, { role: 'user', content: q.image ? [{ type: 'image_url', image_url: { url: q.image } }, { type: 'text', text: q.user }] : q.user }] };
      if (free && model !== 'openrouter/free') body.models = [model, 'openrouter/free'];
      if (!o.lite) body.reasoning = { effort: 'low' };
      if (q.schema && !o.plain) { body.response_format = { type: 'json_schema', json_schema: { name: q.task, strict: true, schema: strict(q.schema) } }; body.provider = { require_parameters: true }; }
      const j = await http(OR + '/chat/completions', { Authorization: 'Bearer ' + x.key }, body);
      const c = (j.choices || [])[0] || {}; const u = j.usage || {};
      return { text: typeof c.message?.content === 'string' ? c.message.content : '', i: u.prompt_tokens, o: u.completion_tokens, usd: free ? 0 : u.cost, refused: c.finish_reason === 'content_filter' || !!c.message?.refusal, cut: c.finish_reason === 'length' };
    },
  };
  const CLAUDE = (key) => ({ 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' });
  const isFree = (m) => /:free$/.test(m) || m === 'openrouter/free';

  // ---------- 답 읽기 ----------
  function json(text) {
    const t = String(text).replace(/^[\s\S]*?```(?:json)?\s*([\s\S]*?)```[\s\S]*$/, '$1').trim();
    for (const s of [t, t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1), t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)]) { try { const v = JSON.parse(s); if (v && typeof v === 'object') return v; } catch { /* 다음 */ } }
    return null;
  }
  /** 엔진이 기다리는 모양으로: 빠진 칸은 빈 값, 종류가 다르면 바꾼다(정해진 모양을 못 지키는 모델도 있어서) */
  function shape(s, v) {
    if (!s || !s.type) return v;
    if (s.type === 'object') { const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; return Object.fromEntries(Object.entries(s.properties || {}).map(([k, x]) => [k, shape(x, o[k])])); }
    if (s.type === 'array') return (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).filter((x) => x != null).map((x) => shape(s.items, x));
    if (s.type === 'integer' || s.type === 'number') { const n = Number(String(v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? (s.type === 'integer' ? Math.round(n) : n) : 0; }
    if (s.type === 'boolean') return v === true || v === 'true';
    const t = v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') : String(v);
    return s.enum && !s.enum.includes(t) ? s.enum.find((e) => String(e).toLowerCase() === t.trim().toLowerCase()) ?? t : t;
  }
  function fit(s, v) {
    const names = Object.keys(s.properties || {});
    if (Array.isArray(v)) { const k = names.find((n) => s.properties[n].type === 'array'); v = k ? { [k]: v } : {}; }
    if (!v || !names.some((n) => (Array.isArray(v[n]) ? v[n].length : v[n] != null && v[n] !== ''))) return null;
    return shape(s, v);
  }

  let pause = 0;                       // 한도에 걸리면 모두 이때까지 쉰다
  const live = new Set();
  /** 한 번 묻기(안 되면 설정을 낮춰 다시 · 붐비면 기다렸다 다시) → 엔진이 기다리는 모양의 답 */
  async function ask(x, q, quiet) {
    const o = { plain: !!x.plain, lite: !!x.lite }; let odd = 0; let tries = 0;
    for (;;) {
      const w = pause - Date.now(); if (w > 0) await sleep(w);
      if (x.off) throw new AiError('stop', '연결을 끊었습니다.');
      try {
        const r = await SEND[x.p](x, q, o); count(x.p, x.model, r);
        if (r.refused) throw new AiError('other', 'AI가 이 글에는 답하지 않겠다고 했습니다.');
        if (!q.schema) { if (r.text.trim()) return r.text.trim(); } else { const v = fit(q.schema, json(r.text)); if (v) return v; }
        if (r.cut) throw new AiError('other', 'AI의 답이 너무 길어 중간에 끊겼습니다. 더 짧은 글로 해 보세요.');
        if (++odd > 1) throw new AiError('other', 'AI가 알아볼 수 없는 모양으로 답했습니다. 설정에서 다른 모델로 바꿔 보세요.');
        o.plain = true;
      } catch (e) {
        if (!(e instanceof AiError)) throw e;
        if (e.kind === 'schema' && !o.plain) { o.plain = x.plain = true; continue; }        // 정해진 모양 없이(글로 일러) 다시
        if ((e.kind === 'effort' || e.kind === 'schema') && !o.lite) { o.lite = x.lite = true; continue; }   // 생각 깊이 설정 없이 다시
        if (['limit', 'busy', 'net'].includes(e.kind) && ++tries <= 3) {
          const sec = Math.min(60, e.wait || (e.kind === 'limit' ? 15 : 3) * tries);
          if (e.kind === 'limit') { pause = Math.max(pause, Date.now() + sec * 1000); if (!quiet) toast(`AI 사용 한도에 걸려 ${sec}초 뒤에 저절로 다시 묻습니다`, '', Math.min(sec * 1000, 9000)); } else await sleep(sec * 1000);
          continue;
        }
        if (e.kind === 'effort' || e.kind === 'schema') throw new AiError('other', 'AI 회사가 거절했습니다: ' + e.message);
        throw e;
      }
    }
  }

  // ---------- 할 일 나르기 ----------
  let B = null; let saved = () => {}; let finish = () => {}; const queue = []; const jobs = new Map(); let running = 0; let cur = null;
  function pump() {
    if (!B || !link()) return;
    if (!cur || cur.key !== link().key || cur.model !== link().model) cur = { ...link() };
    for (const q of JSON.parse(B.pending())) { const j = jobs.get(q.job) || { n: 0, err: '' }; if (j.err) continue; queue.push(q); j.n += 1; jobs.set(q.job, j); }
    while (running < AT_ONCE && queue.length) one(queue.shift());
    paint();
  }
  async function one(q) {
    const x = cur; let v; let err = ''; running += 1;
    try { v = await ask(x, q); } catch (e) {
      if (x.off) return;
      console.warn('내 AI:', e.message || e); err = e.message || String(e);
      if (['key', 'credit', 'day', 'policy'].includes(e.kind)) toast(err, 'err', 8000);
    }
    if (x.off) return;                          // 연결을 끊었거나 쓰는 법을 바꿈(halt 가 이미 다 비웠다)
    running -= 1;
    const j = jobs.get(q.job);
    if (j) {
      j.n -= 1;
      if (v !== undefined) {
        const r = JSON.parse(B.feed(q.job, q.key, JSON.stringify(v))); saved();
        if (r.gone || !r.left) { jobs.delete(q.job); finish(q.job); }
      } else {                                  // 아직 안 보낸 것은 그만두고, 이미 보낸 것은 마저 받은 뒤에 멈춘다(받은 답은 버리지 않는다)
        j.err = j.err || err;
        for (let k = queue.length - 1; k >= 0; k--) if (queue[k].job === q.job) { queue.splice(k, 1); j.n -= 1; }
      }
      if (j.err && j.n <= 0 && jobs.get(q.job) === j) { jobs.delete(q.job); B.fail(q.job, j.err); saved(); finish(q.job); }
    }
    pump();
  }
  function halt() {                     // 쓰는 법을 바꾸거나 연결을 끊을 때: 보내던 것을 멈춘다
    if (cur) cur.off = true; cur = null; live.forEach((a) => a.abort('stop')); queue.length = 0; jobs.clear(); running = 0; pause = 0;
  }

  // ---------- 연결 ----------
  async function list(p, key) {        // 키 확인을 겸해 쓸 수 있는 모델을 받는다(돈이 들지 않는 요청)
    if (p === 'openrouter') {
      const me = (await http(OR + '/key', { Authorization: 'Bearer ' + key }, null, 30000)).data || {};
      let ids = []; try { ids = ((await http(OR + '/models', {}, null, 30000)).data || []).map((m) => m.id); } catch { /* 목록을 못 받아도 쓴다 */ }
      return { ids, free: me.free_model_daily_requests };
    }
    if (p === 'claude') return { ids: ((await http('https://api.anthropic.com/v1/models?limit=100', CLAUDE(key), null, 30000)).data || []).map((m) => m.id) };
    if (p === 'openai') return { ids: ((await http('https://api.openai.com/v1/models', { Authorization: 'Bearer ' + key }, null, 30000)).data || []).map((m) => m.id) };
    return { ids: ((await http('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key }, null, 30000)).models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, '')) };
  }
  const guess = (k) => (k.startsWith('sk-or-') ? 'openrouter' : k.startsWith('sk-ant-') ? 'claude' : k.startsWith('AIza') ? 'gemini' : k.startsWith('sk-') ? 'openai' : '');
  const T_SCHEMA = { type: 'object', properties: { ko: { type: 'string' } }, required: ['ko'] };
  async function connect(p, key, keep, say = () => {}) {
    say('키를 확인하는 중…');
    const { ids } = await list(p, key);
    const known = P[p].models.filter((m) => !ids.length || ids.includes(m[0])); const extra = P[p].more ? ids.filter((i) => P[p].more.test(i) && !known.some((m) => m[0] === i)).sort().reverse().slice(0, 25) : [];
    const model = known[0]?.[0] || extra[0]; if (!model) throw new AiError('other', '이 키로 쓸 수 있는 글쓰기 모델을 찾지 못했습니다.');
    const x = { p, key, model, known: known.map((m) => m[0]), extra }; let warn = ''; let sample = '';
    localStorage.removeItem(USED);
    say('문장 하나로 시험하는 중…');
    try { sample = (await ask(x, { task: 'translate', system: 'Translate the French sentence into natural Korean. Return the translation in "ko".', user: 'Bonne journée et bon courage !', schema: T_SCHEMA }, true)).ko; } catch (e) {
      if (!['limit', 'busy', 'net', 'day'].includes(e.kind)) throw e;
      warn = e.message;
    }
    halt(); save(x, keep); paint();
    return { x, warn, sample };
  }
  function drop() { halt(); save(null); localStorage.removeItem(USED); paint(); }
  function setModel(m) { const x = link(); if (!x) return; const k = kept(); delete x.plain; delete x.lite; save({ ...x, model: m }, k); paint(); }

  // OpenRouter 로그인(OAuth PKCE): 그쪽 화면에서 허락하면 ?code= 를 달고 돌아온다 → 이 브라우저가 키로 바꾼다
  const rnd = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function login(keep) {
    const v = rnd(48); const state = rnd(12);
    const ch = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    sessionStorage.setItem(PKCE, JSON.stringify({ v, state, keep, hash: location.hash || '#/settings' }));
    if (window.DEMO) await DEMO.flush();
    // 하루에 쓸 수 있는 돈이 아니라 이 키 하나의 한도: 1달러 · 90일. 무료 모델만 쓰면 0원
    location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: ch, code_challenge_method: 'S256', key_label: 'Phrase par phrase (trial)', limit: '1', expiration: '90-days', state });
  }
  const back = (async () => {
    const q = new URLSearchParams(location.search); const k = read(sessionStorage, PKCE); const code = q.get('code');
    if (!k || !(code || q.get('error'))) return null;
    sessionStorage.removeItem(PKCE);
    history.replaceState(null, '', location.pathname + (k.hash || ''));
    try {
      if (!code) throw new AiError('other', 'OpenRouter 로그인을 그만뒀습니다.');
      if (q.get('state') && q.get('state') !== k.state) throw new AiError('other', '로그인 정보가 맞지 않습니다. 다시 눌러 주세요.');
      const j = await http(OR + '/auth/keys', {}, { code, code_verifier: k.v, code_challenge_method: 'S256' }, 30000);
      if (!j.key) throw new AiError('other', 'OpenRouter가 키를 주지 않았습니다. 다시 눌러 주세요.');
      return { key: j.key, keep: k.keep };
    } catch (e) { return { error: e.message }; }
  })();
  /** 로그인하고 돌아온 길이면 연결을 마친다. ASK.init 뒤에 demo.js 가 부른다 */
  async function comeBack(done) {
    const r = await back; if (!r) return;
    if (r.error) { toast(r.error, 'err', 7000); return; }
    try { const c = await connect('openrouter', r.key, r.keep); done(); toast('OpenRouter를 연결했습니다. 하려던 일을 다시 눌러 주세요.' + (c.warn ? ' ' + c.warn : ''), '', 7000); } catch (e) { toast('OpenRouter 연결이 안 됐습니다. ' + e.message, 'err', 9000); }
  }

  // ---------- 화면 ----------
  const modelName = (x) => { const m = P[x.p].models.find((y) => y[0] === x.model); return m ? m[1] : x.model; };
  const cents = (usd) => (usd < 0.005 ? '1센트 미만' : `약 $${usd.toFixed(2)}`);
  const nf = (n) => (n >= 10000 ? `${(n / 10000).toFixed(1)}만` : Math.round(n).toLocaleString());
  function usedText() { const u = used(); if (!u.n) return '아직 쓴 것이 없습니다.'; return `지금까지 ${u.n.toLocaleString()}번 물었습니다 · 보낸 글 ${nf(u.i)} · 받은 글 ${nf(u.o)} 토큰${u.part ? '' : u.usd ? ' · ' + cents(u.usd) : ' · 0원'}`; }
  const label = () => { const x = link(); if (!x) return '내 AI 연결이 필요합니다'; const n = running + queue.length; return `내 AI · ${modelName(x)}` + (n ? ` · 묻는 중 ${n}` : ''); };
  function paint() {
    if (window.ASK && ASK.mode() === 'mine') document.querySelectorAll('.demo-ai').forEach((e) => { e.textContent = label(); });
    document.querySelectorAll('.ai-used').forEach((e) => { e.textContent = usedText(); });
  }

  let tab = 'openrouter';
  /** 연결하는 칸. done(x) = 연결되었을 때 */
  function panel(done) {
    const root = h('div', { class: 'ai-panel' });
    const x = link(); if (x) { root.append(linked(x, () => root.replaceWith(panel(done)))); return root; }
    const msg = h('div', { class: 'ask-msg', role: 'status' }); const body = h('div', { class: 'ai-body' });
    const say = (t, k = '') => { msg.className = 'ask-msg' + (k ? ' ' + k : ''); msg.textContent = t; };
    async function go(btn, key, keep) {
      key = key.trim(); if (!key) { say('키를 넣어 주세요.', 'bad'); return; }
      const p = guess(key) || tab;
      btn.disabled = true; btn.classList.add('busy');
      try { const r = await connect(p, key, keep, say); toast(`${P[p].name}을(를) 연결했습니다.` + (r.sample ? ` 시험 번역: 「${r.sample}」` : ' ' + r.warn), '', 6000); done(r.x); if (root.isConnected) root.replaceWith(panel(done)); } catch (e) { say(e.message, 'bad'); } finally { btn.disabled = false; btn.classList.remove('busy'); }
    }
    const keep = h('input', { type: 'checkbox' });
    const keepRow = () => h('label', { class: 'ai-keep', tip: '켜면 다음에 열어도 연결돼 있습니다. 끄면 이 탭을 닫을 때 키가 지워집니다' }, keep, h('span', {}, '이 브라우저에 기억하기'), h('small', { class: 'muted' }, '공용 PC에서는 끄세요'));
    function keyForm(p) {
      const inp = h('input', { class: 'in grow', type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'API 키', placeholder: `${P[p].head}…`, tip: `${P[p].name} API 키를 붙여 넣습니다. 이 키는 이 브라우저에서 ${P[p].name}(으)로만 보냅니다`, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } } });
      const btn = h('button', { class: 'btn primary', tip: '키를 확인하고 문장 하나로 시험합니다(유료 키면 1원 안팎)', onclick: () => go(btn, inp.value, keep.checked) }, '연결');
      return h('div', { class: 'row ai-key' }, inp, btn);
    }
    function draw() {
      const p = P[tab]; keep.checked = tab === 'openrouter'; say('');
      tabs.querySelectorAll('button').forEach((b) => { const on = b.dataset.p === tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      if (tab === 'openrouter') {
        const b = h('button', { class: 'btn primary', tip: 'OpenRouter 화면으로 가서 로그인하고 허락하면 이 화면으로 돌아옵니다', onclick: async () => { b.disabled = true; say('OpenRouter로 가는 중…'); try { await login(keep.checked); } catch (e) { b.disabled = false; say(e.message, 'bad'); } } }, ic('external'), 'OpenRouter로 로그인');
        const own = h('div', { hidden: true }, keyForm('openrouter'));
        body.replaceChildren(h('p', {}, '여러 회사의 AI를 한곳에서 쓰는 서비스입니다. 가입하면 무료 모델을 하루 50번까지 씁니다(25문장 글 하나에 5번쯤). 키를 따로 만들 필요 없이 로그인하고 허락만 누르면 됩니다. 이때 생기는 키는 이 앱 전용이고, 1달러까지만 쓸 수 있으며 90일 뒤 저절로 없어집니다.'),
          h('div', { class: 'row' }, b, keepRow()),
          h('button', { class: 'ask-more', tip: '만들어 둔 OpenRouter 키가 있으면 바로 넣습니다', onclick: (e) => { own.hidden = !own.hidden; e.currentTarget.textContent = own.hidden ? '가진 키를 직접 넣기' : '키 넣는 칸 접기'; } }, '가진 키를 직접 넣기'), own,
          h('p', { class: 'muted small' }, '무료 모델은 보낸 글을 그 회사가 모델 개선에 쓸 수 있습니다. 개인정보가 든 글은 넣지 마세요.'));
      } else {
        body.replaceChildren(h('p', {}, tab === 'gemini' ? '구글 계정으로 키를 만들 수 있고, 무료로 쓸 수 있는 몫이 있습니다(많이 쓰면 유료).' : tab === 'claude' ? 'Claude API 키가 필요합니다. 쓴 만큼 돈이 듭니다. 25문장 글 하나 풀이에 Sonnet\u00a05.5로 300원쯤이고, Haiku\u00a05.5로 바꾸면 훨씬 적게 듭니다.' : 'OpenAI API 키가 필요합니다. 쓴 만큼 돈이 듭니다. 쓴 금액은 연결한 뒤 이 자리에 어림으로 보여 줍니다.'),
          h('a', { class: 'ai-link', href: p.keys, target: '_blank', rel: 'noopener', tip: `${p.keysName} 화면을 새 탭으로 엽니다. 로그인한 뒤 키를 만들어 복사해 오세요` }, ic('external'), `키 만드는 곳 열기(${p.keysName})`),
          keyForm(tab), keepRow(),
          p.paid ? h('p', { class: 'muted small' }, tab === 'claude' ? 'Claude Pro · Max 구독은 API 키와 따로라서 여기에 이을 수 없습니다. 구독만 있으면 「직접 물어보고 붙여 넣기」를 쓰세요.' : 'ChatGPT Plus · Pro 구독은 API 키와 따로라서 여기에 이을 수 없습니다. 구독만 있으면 「직접 물어보고 붙여 넣기」를 쓰세요.')
            : h('p', { class: 'muted small' }, '무료 몫으로 보낸 글은 구글이 사람 검토와 개선에 쓸 수 있습니다. 개인정보가 든 글은 넣지 마세요.'));
      }
    }
    const tabs = h('div', { class: 'ai-tabs', role: 'group', 'aria-label': 'AI 회사' }, ORDER.map((k) => h('button', { type: 'button', 'data-p': k, tip: `${P[k].name}(으)로 연결합니다`, onclick: () => { tab = k; draw(); } }, h('b', {}, P[k].name), h('small', {}, P[k].sub))));
    root.append(tabs, body, msg, h('p', { class: 'ask-foot' }, '키와 글은 이 브라우저에서 고른 회사로 바로 갑니다. 「한 문장씩」에는 중간 서버가 없어 키를 받지도 저장하지도 않고, 백업 파일에도 넣지 않습니다.'));
    draw();
    return root;
  }
  function linked(x, redraw) {
    const p = P[x.p]; const name = (m) => { const k = p.models.find((y) => y[0] === m); return k ? `${k[1]} · ${k[2]}` : m; };
    const sel = h('select', { class: 'in', 'aria-label': '모델', tip: '풀이와 채점에 쓸 모델을 바꿉니다. 다음에 묻는 것부터 바뀝니다', onchange: (e) => setModel(e.target.value) },
      [...(x.known || []), ...(x.extra || [])].map((m) => h('option', { value: m, selected: m === x.model }, name(m))));
    const left = h('span', { class: 'muted small' });
    if (x.p === 'openrouter') list('openrouter', x.key).then((r) => { if (r.free && r.free.remaining != null) left.textContent = `오늘 남은 무료 횟수 ${r.free.remaining}번`; }).catch(() => {});
    return h('div', { class: 'ai-on' }, h('div', { class: 'row' }, ic('check'), h('b', {}, `${p.name} 연결됨`), h('span', { class: 'muted small' }, kept() ? '이 브라우저에 기억함' : '이 탭을 닫으면 지워짐')),
      h('div', { class: 'row' }, sel, h('button', { class: 'btn danger', tip: '이 브라우저에서 키를 지웁니다', onclick: () => { drop(); redraw(); toast('연결을 끊고 이 브라우저에서 키를 지웠습니다.'); } }, '연결 끊기'), left),
      h('div', { class: 'muted small ai-used' }, usedText()),
      h('a', { class: 'ai-link', href: p.keys, target: '_blank', rel: 'noopener', tip: '그 회사 화면에서 쓴 금액을 보거나 키를 완전히 없앨 수 있습니다' }, ic('external'), `${p.name}에서 키 관리`));
  }

  window.AI = { init(boot, onSave, onFinish) { B = boot; saved = onSave; finish = onFinish; }, linked: () => !!link(), free: () => { const x = link(); return !!x && x.p === 'openrouter' && isFree(x.model); }, label, pump, halt, panel, comeBack, _t: { strict, shape, fit, json } };
})();
