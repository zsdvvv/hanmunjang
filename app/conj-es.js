/* 스페인어 동사 활용 엔진(v0.7) — 인터넷 없이 이 PC 안에서 돈다. conj.js(프랑스어)와 쓰는 법이 같다.
   자료: conj-data-es.json (verbecc, 9천여 동사 — tools/build_conj_es.py)
   - table('levantarse')     → 대명동사도 원형에서 만들어 낸다(me levanto · levántate · levantándose)
   - lemmatize('dímelo')     → 뒤에 붙은 대명사(me·te·se·lo·la·le·nos·os …)를 떼고 원형을 찾는다
   복합 시제는 모두 haber + 과거분사(분사는 변하지 않음). */
(function (root) {
  'use strict';
  let T = null;
  const V = new Map();
  let ENDINGS = null;
  const PRON = ['yo', 'tú', 'él/ella/usted', 'nosotros/as', 'vosotros/as', 'ellos/ellas/ustedes'];
  const REFL = ['me', 'te', 'se', 'nos', 'os', 'se'];
  const IMP_P = [1, 2, 3, 4, 5];                                   // 명령형 칸 → 인칭(tú · usted · nosotros · vosotros · ustedes)
  const IMP_PRON = ['tú', 'usted', 'nosotros/as', 'vosotros/as', 'ustedes'];
  const PRON_ONLY = new Set(['quejar', 'arrepentir', 'atrever', 'jactar', 'suicidar', 'dignar', 'fugar', 'abstener', 'acurrucar', 'desperezar', 'adueñar', 'apoderar']);
  const WEATHER = new Set(['llover', 'nevar', 'granizar', 'lloviznar', 'diluviar', 'tronar', 'relampaguear', 'atardecer']);

  const TENSE_INFO = {
    ip: ['Indicativo', 'Presente', '직설법 현재'],
    pc: ['Indicativo', 'Pretérito perfecto', '현재완료'],
    ips: ['Indicativo', 'Pretérito indefinido', '단순과거(부정과거)'],
    ii: ['Indicativo', 'Pretérito imperfecto', '불완료과거'],
    pqp: ['Indicativo', 'Pluscuamperfecto', '과거완료'],
    if: ['Indicativo', 'Futuro simple', '단순미래'],
    fa: ['Indicativo', 'Futuro compuesto', '미래완료'],
    cp: ['Condicional', 'Condicional simple', '단순조건법'],
    cpa: ['Condicional', 'Condicional compuesto', '조건법 완료'],
    sp: ['Subjuntivo', 'Presente', '접속법 현재'],
    spa: ['Subjuntivo', 'Pretérito perfecto', '접속법 현재완료'],
    si: ['Subjuntivo', 'Imperfecto (-ra)', '접속법 불완료과거 -ra'],
    si2: ['Subjuntivo', 'Imperfecto (-se)', '접속법 불완료과거 -se'],
    spqp: ['Subjuntivo', 'Pluscuamperfecto', '접속법 과거완료'],
    imp: ['Imperativo', 'Afirmativo', '긍정 명령형'],
    impn: ['Imperativo', 'Negativo', '부정 명령형'],
    ppr: ['Gerundio', '', '현재분사(gerundio)'],
    pp: ['Participio', '', '과거분사'],
    inf: ['Infinitivo', '', '동사원형'],
  };
  const COMPOUND = { pc: 'ip', pqp: 'ii', fa: 'if', cpa: 'cp', spa: 'sp', spqp: 'si' };
  const ORDER = [
    ['Indicativo', '직설법', ['ip', 'pc', 'ips', 'ii', 'pqp', 'if', 'fa']],
    ['Condicional', '조건법', ['cp', 'cpa']],
    ['Subjuntivo', '접속법', ['sp', 'spa', 'si', 'si2', 'spqp']],
    ['Imperativo', '명령형', ['imp', 'impn']],
  ];

  function load(data) {
    T = data.templates;
    V.clear();
    for (const line of data.verbs) { const [inf, tpl, en] = line.split('|'); V.set(inf, { tpl, en }); }
    ENDINGS = null;
  }
  const loaded = () => !!T;

  // ---------- 강세: 대명사를 뒤에 붙일 때의 악센트 ----------
  const PLAIN = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
  const MARK = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
  const plain = (s) => s.replace(/[áéíóú]/g, (c) => PLAIN[c]);
  // 모음 덩어리(음절 중심)마다 [강세가 올 글자 자리, 덩어리에 악센트가 있나]
  function nuclei(w) {
    const out = [];
    for (let i = 0; i < w.length; i++) {
      const c = w[i];
      if (!/[aeiouáéíóúü]/.test(c)) continue;
      if (c === 'u' && (w[i - 1] === 'q' || (w[i - 1] === 'g' && /[eéií]/.test(w[i + 1] || '')))) continue;   // que · gui 의 소리 없는 u
      const last = out[out.length - 1];
      if (last && last.end === i - 1) {
        const p = w[i - 1];
        const strongP = /[aeoáéóíú]/.test(p), strongC = /[aeoáéóíú]/.test(c);
        if (!(strongP && strongC) && !last.full) {            // 이중모음
          last.end = i;
          if (strongC || !/[aeoáéó]/.test(w[last.at])) last.at = i;
          if (/[áéíóú]/.test(c)) last.mark = true;
          continue;
        }
      }
      out.push({ at: i, end: i, mark: /[áéíóú]/.test(c), full: false });
    }
    return out;
  }
  function stress(w) {
    const n = nuclei(w);
    if (!n.length) return { n, k: -1 };
    const m = n.findIndex((x) => x.mark);
    if (m >= 0) return { n, k: m };
    return { n, k: n.length === 1 ? 0 : (/[aeiouns]$/.test(w) ? n.length - 2 : n.length - 1) };
  }
  // form 뒤에 clitic 을 붙이고, 강세 자리가 그대로 들리도록 악센트를 넣거나 뺀다
  function attach(form, clitic) {
    const { n, k } = stress(form);
    if (k < 0) return form + clitic;
    const at = n[k].at;
    const hiatus = /[íú]/.test(form[at]) && (/[aeo]/.test(form[at - 1] || '') || /[aeo]/.test(form[at + 1] || ''));
    const bare = (hiatus ? form : plain(form)) + clitic;
    if (hiatus) return bare;
    const s = stress(bare);
    if (s.k === k) return bare;
    return bare.slice(0, at) + (MARK[bare[at]] || bare[at]) + bare.slice(at + 1);
  }

  function parseInf(raw) {
    let s = String(raw || '').trim().toLowerCase();
    let pronominal = false;
    if (/[aeií]rse$/.test(s)) { pronominal = true; s = s.slice(0, -2); if (!V.has(s) && /ír$/.test(s) && V.has(s.slice(0, -2) + 'ir')) s = s.slice(0, -2) + 'ir'; }
    else if (PRON_ONLY.has(s)) pronominal = true;
    return { inf: s, pronominal };
  }
  function alts(inf, key, person) {
    const v = V.get(inf); if (!v) return [];
    const tp = T[v.tpl];
    if (!inf.endsWith(tp.s)) return [];
    const st = inf.slice(0, inf.length - tp.s.length);
    if (key === 'pp' && person > 0) return alts(inf, 'pp', 0).map((x) => (/o$/.test(x) ? x.slice(0, -1) + ['o', 'os', 'a', 'as'][person] : x));
    return ((tp.t[key] || [])[person] || []).map((e) => st + e);
  }
  const simple = (inf, key, person) => alts(inf, key, person).join(' / ');

  // ---------- 규칙 · 불규칙 ----------
  const REG = {
    ar: { ip: ['o', 'as', 'a', 'amos', 'áis', 'an'], ips: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'], sp: ['e', 'es', 'e', 'emos', 'éis', 'en'], ppr: ['ando'], pp: ['ado'] },
    er: { ip: ['o', 'es', 'e', 'emos', 'éis', 'en'], ips: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'], sp: ['a', 'as', 'a', 'amos', 'áis', 'an'], ppr: ['iendo'], pp: ['ido'] },
    ir: { ip: ['o', 'es', 'e', 'imos', 'ís', 'en'], ips: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'], sp: ['a', 'as', 'a', 'amos', 'áis', 'an'], ppr: ['iendo'], pp: ['ido'] },
  };
  // 소리로 견준다: buscar → busqué 는 철자만 바뀐 규칙 동사
  const sound = (s) => s.replace(/qu(?=[eiéí])/g, 'k').replace(/c(?=[eiéí])/g, 'z').replace(/c/g, 'k').replace(/gu(?=[eiéí])/g, 'G').replace(/g(?=[eiéí])/g, 'j').replace(/gü/g, 'gu').replace(/g/g, 'G');
  function groupOf(inf) {
    const c = plain(inf).slice(-2), st = inf.slice(0, -2), R = REG[c];
    if (inf === 'haber') return '조동사';
    if (!R) return '불규칙';
    const name = `-${c} 동사`;
    const stem = sound(inf).slice(0, -2);
    let spell = false;
    for (const [k, ends] of Object.entries(R)) {
      for (let i = 0; i < ends.length; i++) {
        const have = alts(inf, k, i), want = st + ends[i];
        if (!have.length || have.includes(want)) continue;
        if (have.some((x) => sound(x) === stem + sound(ends[i]))) { spell = true; continue; }
        return name + ' · 불규칙';
      }
    }
    for (const k of ['if', 'cp']) if (alts(inf, k, 0).length && !alts(inf, k, 0).includes(plain(inf) + (k === 'if' ? 'é' : 'ía'))) return name + ' · 불규칙';
    return name + (spell ? ' · 규칙(철자만 바뀜)' : ' · 규칙');
  }

  // ---------- 활용표 ----------
  function table(raw) {
    if (!T) throw new Error('활용 자료가 아직 안 불러와졌습니다');
    const { inf, pronominal } = parseInf(raw);
    const v = V.get(inf); if (!v) return null;
    const imper = WEATHER.has(inf);
    const pp = { msg: simple(inf, 'pp', 0), mpl: simple(inf, 'pp', 1), fsg: simple(inf, 'pp', 2), fpl: simple(inf, 'pp', 3) };
    const moods = ORDER.map(([mood, moodKo, keys]) => ({
      mood, ko: moodKo, tenses: keys.map((key) => {
        const rows = [];
        if (key === 'imp' || key === 'impn') {
          if (!imper && inf !== 'haber') IMP_P.forEach((person, ix) => {
            const rf = REFL[person];
            let list;
            if (key === 'impn') list = alts(inf, 'sp', person).map((x) => 'no ' + (pronominal ? rf + ' ' : '') + x);
            else {
              list = alts(inf, 'imp', ix);
              if (pronominal) list = list.map((x) => (ix === 2 ? attach(x, 'nos').replace(/snos$/, 'nos').replace('vamonos', 'vámonos') : ix === 3 ? (inf === 'ir' ? 'idos' : osOf(x)) : attach(x, rf)));
            }
            if (list.length) { const txt = list.join(' / '); rows.push({ pron: IMP_PRON[ix], text: txt, form: txt }); }
          });
        } else {
          for (let person = 0; person < 6; person++) {
            if (imper && person !== 2) continue;
            const base = COMPOUND[key] ? (pp.msg ? alts('haber', COMPOUND[key], person).slice(0, 1).map((a) => a + ' ' + pp.msg) : []) : alts(inf, key, person);
            if (!base.length) continue;
            const form = base.map((x) => (pronominal ? REFL[person] + ' ' : '') + x).join(' / ');
            const que = mood === 'Subjuntivo' ? 'que ' : '';
            rows.push({ pron: PRON[person], text: que + (imper ? '' : PRON[person] + ' ') + form, form: form.replace(/(^|\/ )(me|te|se|nos|os) /g, '$1') });
          }
        }
        const [, name, ko] = TENSE_INFO[key];
        return { key, name, ko, compound: !!COMPOUND[key], rows };
      }),
    }));
    const ger = alts(inf, 'ppr', 0);
    const gerTxt = ger.map((x) => (pronominal ? attach(x, 'se') : x)).join(' / ');
    const irr = alts(inf, 'pp', 0).length > 1 ? '과거분사가 둘입니다.' : '';
    return {
      inf, display: pronominal ? attachInf(inf) : inf, en: v.en || '', tpl: v.tpl, aux: 'haber', pronominal, impersonal: imper,
      auxNote: [pronominal ? '대명동사: 대명사(me·te·se·nos·os)는 활용형 앞에, 원형·현재분사·긍정 명령형에는 뒤에 붙입니다.' : '',
        imper ? '날씨 동사라 보통 3인칭 단수로만 씁니다.' : '', irr].filter(Boolean).join(' '),
      group: groupOf(inf),
      participle: { present: gerTxt, past: pp, gerondif: '' },
      infinitifPasse: pp.msg ? (pronominal ? 'haberse ' : 'haber ') + pp.msg : '',
      moods,
    };
  }
  const attachInf = (inf) => inf + 'se';
  // vosotros 명령형 + os: d 가 빠진다(levantad → levantaos · vestid → vestíos)
  function osOf(x) { const b = x.replace(/d$/, ''); return /i$/.test(b) ? b.slice(0, -1) + 'íos' : plain(b) + 'os'; }

  // ---------- 활용된 꼴 → 원형 ----------
  function buildEndings() {
    ENDINGS = new Map();
    const put = (e, v) => { if (!ENDINGS.has(e)) ENDINGS.set(e, []); ENDINGS.get(e).push(v); };
    for (const [name, tp] of Object.entries(T)) {
      for (const [key, persons] of Object.entries(tp.t)) {
        persons.forEach((list, person) => {
          for (const e of list) {
            put(e, [name, key, person]);
            if (key === 'pp' && /o$/.test(e)) ['os', 'a', 'as'].forEach((x, k) => put(e.slice(0, -1) + x, [name, 'pp', k + 1]));
          }
        });
      }
    }
  }
  const LABEL = { imp: IMP_PRON, pp: ['남성 단수', '남성 복수', '여성 단수', '여성 복수'], ppr: [''], inf: [''] };
  const RANK = { inf: 0, ip: 1, pp: 2, ppr: 3, ips: 4, ii: 5, if: 6, cp: 7, sp: 8, imp: 9, si: 10, si2: 11 };
  function direct(w, only) {
    const out = [], seen = new Set();
    for (let k = 0; k <= w.length; k++) {
      const list = ENDINGS.get(w.slice(k)); if (!list) continue;
      const st = w.slice(0, k);
      for (const [tpl, key, person] of list) {
        if (only && !only.includes(key)) continue;
        const inf = st + T[tpl].s, v = V.get(inf), id = inf + key + person;
        if (!v || v.tpl !== tpl || seen.has(id)) continue;
        seen.add(id);
        const info = TENSE_INFO[key];
        out.push({ inf: PRON_ONLY.has(inf) ? inf + 'se' : inf, en: v.en || '', tense: key, tenseFr: (info[0] + ' ' + info[1].toLowerCase()).trim(), tenseKo: info[2], person, personLabel: (LABEL[key] || PRON)[person] || '' });
      }
    }
    const com = (x) => (freq(x.inf) ? 0 : 1);
    out.sort((a, b) => com(a) - com(b) || (RANK[a.tense] ?? 20) - (RANK[b.tense] ?? 20) || freq(b.inf) - freq(a.inf));
    return out;
  }
  // 같은 꼴이 여러 동사에서 나오면(fui = ser·ir) 흔한 동사를 앞으로
  const COMMON = ('ser estar haber tener hacer ir poder decir ver dar querer saber llegar pasar deber poner parecer quedar creer hablar llevar dejar seguir encontrar llamar venir pensar salir volver tomar conocer vivir sentir mirar contar empezar esperar buscar entrar trabajar escribir perder entender pedir recibir recordar terminar permitir aparecer conseguir comenzar servir sacar necesitar mantener resultar leer caer cambiar presentar crear abrir considerar oír acabar ganar traer morir aceptar comer comprar jugar pagar correr dormir andar beber').split(' ');
  const FREQ = new Map(COMMON.map((x, k) => [x, COMMON.length - k]));
  const freq = (inf) => FREQ.get(inf) || 0;
  const CLITIC = /(?:me|te|se|nos|os|l[oae]s?)$/;
  function lemmatize(word) {
    if (!T) return [];
    if (!ENDINGS) buildEndings();
    const w = String(word || '').toLowerCase().replace(/^[^a-zà-ÿ]+|[^a-zà-ÿ]+$/g, '');
    if (!w) return [];
    const out = direct(w);
    const pronominal = /rse$/.test(w);
    const found = [];
    let rem = w, cl = [];
    for (let n = 0; n < 2; n++) {                                   // 뒤에 붙은 대명사 한두 개
      const m = rem.match(CLITIC); if (!m || rem.length - m[0].length < 2) break;
      cl = [m[0], ...cl]; rem = rem.slice(0, -m[0].length);
      const tries = new Set([rem, plain(rem)]);
      if (m[0] === 'nos') tries.add(plain(rem) + 's');              // vámonos → vamos
      if (m[0] === 'os') { tries.add(plain(rem) + 'd'); }           // levantaos → levantad
      for (const r of tries) {
        for (const c of direct(r, ['inf', 'ppr', 'imp'])) {
          if ([...out, ...found].some((x) => x.inf === c.inf && x.tense === c.tense && x.person === c.person)) continue;
          const refl = (c.tense === 'inf' || c.tense === 'ppr') ? /^(me|te|se|nos|os)$/.test(cl[0]) && cl.length === 1 && (pronominal || cl[0] === 'se')
            : cl[0] === REFL[IMP_P[c.person]];
          found.push(Object.assign({ refl }, c, { inf: refl && !/se$/.test(c.inf) ? c.inf + 'se' : c.inf, personLabel: [c.personLabel, '+ ' + cl.join(' · ')].filter(Boolean).join(' ') }));
        }
      }
    }
    found.sort((a, b) => (b.refl ? 1 : 0) - (a.refl ? 1 : 0));
    return [...out, ...found];
  }

  const has = (inf) => V.has(parseInf(inf).inf);
  const info = (inf) => { const p = parseInf(inf).inf, v = V.get(p); return v ? { inf: p, en: v.en || '' } : null; };
  function suggest(prefix, n = 8) {
    const p = String(prefix || '').trim().toLowerCase(); if (!p) return [];
    const b = parseInf(p).inf, out = [], more = [];
    for (const k of V.keys()) if (k.startsWith(b)) { (freq(k) ? out : more).push(PRON_ONLY.has(k) || /se$/.test(p) ? k + 'se' : k); if (out.length >= n) break; }
    return [...out, ...more].slice(0, n);
  }

  const ConjES = { load, loaded, table, lemmatize, has, info, suggest, TENSE_INFO, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = ConjES;
  root.ConjES = ConjES;
})(typeof window !== 'undefined' ? window : globalThis);
