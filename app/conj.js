/* 프랑스어 동사 활용 엔진 — 인터넷 없이 이 PC 안에서 돈다.
   자료: conj-data.json (Verbiste/verbecc, 7천여 동사 · 146 활용형 틀)
   - Conj.table('aller')      → 모든 법·시제 활용표(복합 시제 포함)
   - Conj.lemmatize('allons') → [{inf:'aller', tense:'ip', person:3, ...}]  (활용된 꼴 → 원형 찾기)
   브라우저와 node 둘 다에서 쓸 수 있다(tests/test_conj.mjs). */
(function (root) {
  'use strict';
  let T = null;          // templates
  const V = new Map();   // 원형 → {tpl, en}
  let ENDINGS = null;    // 어미 → [[tpl, tense, person]]

  const PRON = ['je', 'tu', 'il/elle/on', 'nous', 'vous', 'ils/elles'];
  const REFL = ['me', 'te', 'se', 'nous', 'vous', 'se'];
  const ETRE_VERBS = new Set(['aller', 'venir', 'arriver', 'partir', 'entrer', 'sortir', 'monter', 'descendre', 'naître', 'mourir', 'rester',
    'retourner', 'tomber', 'passer', 'devenir', 'revenir', 'rentrer', 'repartir', 'ressortir', 'remonter', 'redescendre', 'retomber', 'renaître',
    'parvenir', 'survenir', 'intervenir', 'advenir', 'provenir', 'décéder', 'apparaître', 'redevenir', 'reparaître', 'éclore', 'échoir', 'accourir', 'demeurer']);
  // 목적어를 받으면(타동사로 쓰면) avoir 를 쓰는 동사
  const BOTH = new Set(['monter', 'descendre', 'sortir', 'rentrer', 'passer', 'retourner', 'remonter', 'redescendre', 'ressortir', 'accourir', 'demeurer', 'apparaître']);
  const H_ASPIRE = new Set(['hacher', 'hachurer', 'haïr', 'haler', 'hâler', 'haleter', 'handicaper', 'hanter', 'happer', 'haranguer', 'harasser', 'harceler',
    'harnacher', 'harponner', 'hasarder', 'hâter', 'hausser', 'héler', 'hennir', 'hérisser', 'heurter', 'hiérarchiser', 'hisser', 'hocher', 'honnir',
    'hongrer', 'hoqueter', 'houspiller', 'huer', 'hululer', 'hurler', 'hutter', 'hanner', 'hocher', 'housser']);

  const TENSE_INFO = {
    ip: ['Indicatif', 'Présent', '직설법 현재'],
    pc: ['Indicatif', 'Passé composé', '복합과거'],
    ii: ['Indicatif', 'Imparfait', '반과거'],
    pqp: ['Indicatif', 'Plus-que-parfait', '대과거'],
    ips: ['Indicatif', 'Passé simple', '단순과거'],
    pa: ['Indicatif', 'Passé antérieur', '전과거'],
    if: ['Indicatif', 'Futur simple', '단순미래'],
    fa: ['Indicatif', 'Futur antérieur', '전미래'],
    cp: ['Conditionnel', 'Présent', '조건법 현재'],
    cpa: ['Conditionnel', 'Passé', '조건법 과거'],
    sp: ['Subjonctif', 'Présent', '접속법 현재'],
    spa: ['Subjonctif', 'Passé', '접속법 과거'],
    si: ['Subjonctif', 'Imparfait', '접속법 반과거'],
    spqp: ['Subjonctif', 'Plus-que-parfait', '접속법 대과거'],
    imp: ['Impératif', 'Présent', '명령법 현재'],
    impa: ['Impératif', 'Passé', '명령법 과거'],
    ppr: ['Participe', 'Présent', '현재분사'],
    pp: ['Participe', 'Passé', '과거분사'],
    inf: ['Infinitif', 'Présent', '부정법(원형)'],
  };
  // 복합 시제 = 조동사의 어느 시제 + 과거분사
  const COMPOUND = { pc: 'ip', pqp: 'ii', pa: 'ips', fa: 'if', cpa: 'cp', spa: 'sp', spqp: 'si', impa: 'imp' };
  const ORDER = [
    ['Indicatif', '직설법', [['ip', 'pc'], ['ii', 'pqp'], ['ips', 'pa'], ['if', 'fa']]],
    ['Conditionnel', '조건법', [['cp', 'cpa']]],
    ['Subjonctif', '접속법', [['sp', 'spa'], ['si', 'spqp']]],
    ['Impératif', '명령법', [['imp', 'impa']]],
  ];

  function load(data) {
    T = data.templates;
    V.clear();
    for (const line of data.verbs) {
      const [inf, tpl, en] = line.split('|');
      V.set(inf, { tpl, en });
    }
    ENDINGS = null;
  }
  const loaded = () => !!T;

  const VOWEL = /^[aeiouyâàäéèêëîïôöûùüœæh]/i;
  function elides(word, inf) {
    if (!VOWEL.test(word)) return false;
    if (/^h/i.test(word)) return !H_ASPIRE.has(inf);
    return true;
  }

  function parseInf(raw) {
    let s = String(raw || '').trim().toLowerCase().replace(/[’‘`]/g, "'");
    let pronominal = false;
    if (/^se\s+/.test(s)) { pronominal = true; s = s.replace(/^se\s+/, ''); }
    else if (/^s'/.test(s)) { pronominal = true; s = s.slice(2); }
    return { inf: s, pronominal };
  }

  function stemOf(inf, tpl) {
    const suf = T[tpl].s;
    return inf.endsWith(suf) ? inf.slice(0, inf.length - suf.length) : null;
  }

  // 단순 시제의 한 칸(여러 꼴이면 '/'로)
  function simple(inf, key, person) {
    const v = V.get(inf); if (!v) return '';
    const st = stemOf(inf, v.tpl); if (st === null) return '';
    const p = (T[v.tpl].t[key] || [])[person];
    if (!p || !p.length || p.every(x => !x)) return '';
    return p.filter(Boolean).map(e => st + e).join(' / ');
  }

  function participles(inf) {
    const pp = [0, 1, 2, 3].map(i => simple(inf, 'pp', i));
    return { msg: pp[0], mpl: pp[1], fsg: pp[2], fpl: pp[3] };
  }

  // 과거분사 일치 표시: allé(e), allé(e)s
  function agree(pp, plural) {
    const { msg, mpl, fsg, fpl } = pp;
    if (!msg) return '';
    if (!plural) return fsg === msg + 'e' ? msg + '(e)' : (fsg && fsg !== msg ? msg + '/' + fsg : msg);
    if (mpl === msg + 's' && fpl === msg + 'es') return msg + '(e)s';
    if (mpl === msg && fpl === msg + 'es') return msg + '(es)'; // ex. pris → prises
    return [mpl, fpl].filter(Boolean).join('/');
  }

  function subjectFor(person, form, inf, subj) {
    let pr = PRON[person];
    if (person === 0 && elides(form, inf)) pr = "j'";
    if (subj) {
      // 접속법: que + 주어
      const q = (person === 2 || person === 5) ? "qu'" : 'que ';
      return q + (pr === "j'" ? pr : pr + ' ');
    }
    return pr === "j'" ? pr : pr + ' ';
  }

  function reflFor(person, next, inf) {
    const r = REFL[person];
    if ((r === 'me' || r === 'te' || r === 'se') && elides(next, inf)) return r[0] + "'";
    return r + ' ';
  }

  function isSubj(key) { return key === 'sp' || key === 'si' || key === 'spa' || key === 'spqp'; }

  function row(person, verbPart, inf, key, pronominal, firstWordForElision) {
    if (!verbPart) return null;
    let s = '';
    const fw = firstWordForElision || verbPart;
    if (pronominal) {
      const rf = reflFor(person, fw, inf);
      const subj = subjectFor(person, 'x', inf, isSubj(key)); // 재귀대명사 앞이라 je 는 안 줄어듦
      s = subj + rf + verbPart;
    } else {
      s = subjectFor(person, fw, inf, isSubj(key)) + verbPart;
    }
    return { pron: PRON[person], text: s, form: verbPart };
  }

  function table(raw) {
    if (!T) throw new Error('활용 자료가 아직 안 불러와졌습니다');
    const { inf, pronominal } = parseInf(raw);
    const v = V.get(inf);
    if (!v) return null;
    const aux = (pronominal || ETRE_VERBS.has(inf)) ? 'être' : 'avoir';
    const auxNote = pronominal ? '대명동사는 복합 시제에 être 를 씁니다(과거분사 일치 주의).'
      : (BOTH.has(inf) ? `목적어를 받으면(타동사) avoir 를 씁니다. 예: j'ai ${simple(inf, 'pp', 0)} … ` : '');
    const pp = participles(inf);
    const impersonal = ['ip', 'ii', 'if'].every(k => [0, 1, 3, 4].every(p => !simple(inf, k, p)));
    const moods = [];
    for (const [mood, moodKo, pairs] of ORDER) {
      const tenses = [];
      for (const pair of pairs) {
        for (const key of pair) {
          const rows = [];
          if (mood === 'Impératif') {
            const impP = [[0, 1], [1, 3], [2, 4]]; // 명령법 칸 → 인칭
            for (const [ix, person] of impP) {
              let txt = '';
              if (COMPOUND[key]) {
                const a = simple(aux, 'imp', ix);
                const part = agree(pp, person !== 1 ? person > 1 : false);
                if (a && part && !pronominal) txt = a + ' ' + part;
              } else {
                const f = simple(inf, 'imp', ix);
                if (f) txt = pronominal ? f + '-' + (['toi', 'nous', 'vous'][ix]) : f;
              }
              if (txt) rows.push({ pron: PRON[person], text: txt, form: txt });
            }
          } else {
            for (let person = 0; person < 6; person++) {
              let r = null;
              if (COMPOUND[key]) {
                if (!simple(inf, 'ip', person) && !simple(inf, 'ii', person) && impersonal) continue;
                const a = simple(aux, COMPOUND[key], person);
                const part = aux === 'être' ? agree(pp, person >= 3) : pp.msg;
                if (a && part) r = row(person, a + ' ' + part, inf, key, pronominal, a);
              } else {
                const f = simple(inf, key, person);
                if (f) r = row(person, f, inf, key, pronominal, f);
              }
              if (r) rows.push(r);
            }
          }
          if (impersonal) rows.forEach((r) => { r.text = r.text.replace(/^(qu'|que )?il\/elle\/on /, '$1il ').replace(/^(qu'|que )?ils\/elles /, '$1ils '); });
          const [, name, ko] = TENSE_INFO[key];
          tenses.push({ key, name, ko, compound: !!COMPOUND[key], rows });
        }
      }
      moods.push({ mood, ko: moodKo, tenses });
    }
    const ppr = simple(inf, 'ppr', 0);
    const infPasse = pronominal ? "s'être " + agree(pp, false) : aux + ' ' + (aux === 'être' ? agree(pp, false) : pp.msg);
    return {
      inf, display: pronominal ? (elides(inf, inf) ? "s'" + inf : 'se ' + inf) : inf,
      en: v.en, tpl: v.tpl, aux, auxNote, pronominal, impersonal,
      group: groupOf(inf, v.tpl),
      participle: { present: ppr, past: pp, gerondif: ppr ? 'en ' + (pronominal ? (elides(ppr, inf) ? "s'" : 'se ') : '') + ppr : '' },
      infinitifPasse: pp.msg ? infPasse : '',
      moods,
    };
  }

  function groupOf(inf, tpl) {
    if (inf === 'être' || inf === 'avoir') return '조동사';
    if (inf === 'aller') return '3군(불규칙)';
    if (inf.endsWith('er')) return '1군(-er)';
    if (tpl === 'fin:ir') return '2군(-ir, -issons)';
    return '3군(불규칙)';
  }

  function buildEndings() {
    ENDINGS = new Map();
    for (const [name, tp] of Object.entries(T)) {
      for (const [key, persons] of Object.entries(tp.t)) {
        persons.forEach((alts, person) => {
          for (const e of alts) {
            if (e == null) continue;
            if (!ENDINGS.has(e)) ENDINGS.set(e, []);
            ENDINGS.get(e).push([name, key, person]);
          }
        });
      }
    }
  }

  const ELIDED = /^(j|l|m|t|s|n|d|c|qu|jusqu|lorsqu|puisqu)'/;
  const PERSON_LABEL = {
    ip: PRON, ii: PRON, if: PRON, ips: PRON, cp: PRON, sp: PRON, si: PRON,
    imp: ['tu', 'nous', 'vous'], pp: ['남성 단수', '남성 복수', '여성 단수', '여성 복수'], ppr: [''], inf: [''],
  };

  // 활용된 꼴 → 원형 후보
  function lemmatize(word) {
    if (!T) return [];
    if (!ENDINGS) buildEndings();
    let w = String(word || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/^[^a-zà-ÿœæ']+|[^a-zà-ÿœæ'-]+$/g, '');
    w = w.replace(ELIDED, '').replace(/-(je|tu|il|elle|on|nous|vous|ils|elles|le|la|les|moi|toi|lui|leur|y|en|t)$/g, '').replace(/-t$/, '');
    if (!w) return [];
    const out = [], seen = new Set();
    for (let k = 0; k <= w.length; k++) {
      const e = w.slice(k), st = w.slice(0, k);
      const list = ENDINGS.get(e); if (!list) continue;
      for (const [tpl, key, person] of list) {
        const inf = st + T[tpl].s;
        const v = V.get(inf);
        if (!v || v.tpl !== tpl) continue;
        const id = inf + key + person;
        if (seen.has(id)) continue;
        seen.add(id);
        const info = TENSE_INFO[key];
        out.push({ inf, en: v.en, tense: key, tenseFr: info[0] + ' ' + info[1].toLowerCase(), tenseKo: info[2], person, personLabel: (PERSON_LABEL[key] || PRON)[person] || '' });
      }
    }
    // 원형을 앞으로, 그다음 흔한 시제 순
    const rank = { inf: 0, ip: 1, pp: 2, ii: 3, if: 4, cp: 5, sp: 6, imp: 7, ppr: 8, ips: 9, si: 10 };
    out.sort((a, b) => (rank[a.tense] ?? 20) - (rank[b.tense] ?? 20));
    return out;
  }

  function has(inf) { return V.has(parseInf(inf).inf); }
  function info(inf) { const v = V.get(parseInf(inf).inf); return v ? { inf: parseInf(inf).inf, en: v.en } : null; }
  function suggest(prefix, n = 8) {
    const p = parseInf(prefix).inf; if (!p) return [];
    const out = [];
    for (const k of V.keys()) { if (k.startsWith(p)) { out.push(k); if (out.length >= n) break; } }
    return out;
  }

  const Conj = { load, loaded, table, lemmatize, has, info, suggest, TENSE_INFO };
  if (typeof module !== 'undefined' && module.exports) module.exports = Conj;
  root.Conj = Conj;
})(typeof window !== 'undefined' ? window : globalThis);
