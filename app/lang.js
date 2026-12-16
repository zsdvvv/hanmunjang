/* 한 문장씩 v0.7 — 학습 언어. <head> 에서 가장 먼저 읽는다(받기 화면 receive.html 도 같이 쓴다).
   LC  = 지금 배우는 언어(fr · es). 주소의 ?l=es → 이 탭에서 고른 것 → 마지막으로 고른 것 → fr
   LP  = 그 언어의 화면 값(목소리 · 사전 · 인사말 · 예시 …). 서버 쪽 값은 engine/lang.py
   LX()= 화면에 박힌 글의 언어 이름을 바꿔 준다(프랑스어 → 스페인어 · DELF → DELE). 사용자 자료에는 쓰지 않는다
   h() 에 lang: 'fr' 라고 쓰면 app.js 가 지금 언어로 바꿔 넣는다('fr' = 배우는 언어로 쓴 글). */
'use strict';
const PROFILES = {
  fr: {
    ko: '프랑스어', name: 'Français', exam: 'DELF', tts: 'fr-FR', voice: /^fr/i, land: '파리 에펠탑',
    words: [], sub: 'Phrase par phrase', arc: 'PHRASE PAR PHRASE',
    levels: { A1: 'Découverte', A2: 'Survie', B1: 'Seuil', B2: 'Avancé', C1: 'Autonome · Maîtrise' },
    bare: (s) => String(s || '').replace(/^se\s+|^s['’]/i, ''),
    dicts: (w, e) => [
      [`https://forvo.com/word/${e(w.toLowerCase())}/#fr`, 'Forvo', 'Forvo: 원어민 발음 모음(새 창)'],
      [`https://fr.wiktionary.org/wiki/${e(w.toLowerCase())}`, 'Wiktionnaire', '위키낱말사전(프랑스어): 발음기호·뜻·활용'],
      [`https://dict.naver.com/frkodict/#/search?query=${e(w)}`, '네이버 불한', '네이버 프랑스어 사전(한국어 뜻)'],
      [`https://www.larousse.fr/dictionnaires/francais/${e(w.toLowerCase())}`, 'Larousse', 'Larousse 불불 사전']],
    hello: [['Bonne nuit !', '밤 인사'], ['Bonjour !', '아침·낮 인사'], ['Bon après-midi !', '오후 인사'], ['Bonsoir !', '저녁 인사']],
    cheer: { bravo: 'Bravo !', done: 'Bravo, c’est fini !', goal: 'Objectif atteint !', stamp: 'Nouveau tampon !' },
    say: { voice: 'Bonjour, je lis les phrases en français.', rate: 'Je parle à cette vitesse.', rep: 'Je répète cette phrase.', test: 'Bonjour ! Comment allez-vous aujourd’hui ?' },
    areas: { co: 'Compréhension de l’oral', ce: 'Compréhension des écrits', pe: 'Production écrite', po: 'Production orale' },
    conj: { data: 'conj-data.json', eng: 'Conj', ex: 'allons, fût, se lever', hold: '예: aller · prendre · se souvenir · soit',
      often: ['être', 'avoir', 'aller', 'faire', 'pouvoir', 'vouloir', 'devoir', 'prendre', 'venir', 'savoir', 'se souvenir', 'falloir'],
      credit: '동사 활용 자료: Verbiste(GPL)' },
    marks: { candy: 'bonbons', star: 'étoiles', heart: 'cœurs', flower: 'fleurs' },
    rfi: true, quick: 'mettre en œuvre', ask: ['depuis 와 pendant 은 어떻게 달라?', '접속법은 언제 써?', '프랑스어로 전화를 끊을 때 뭐라고 해?'],
  },
  es: {
    ko: '스페인어', name: 'Español', exam: 'DELE', tts: 'es-ES', voice: /^es/i, land: '바르셀로나 사그라다 파밀리아',
    words: [['프랑스어(프랑스)', '스페인어(스페인)'], ['프랑스 기사', '스페인어 기사'], ['프랑스어', '스페인어'], ['C1·C2(DALF)', 'C1·C2'], ['DELF', 'DELE'],
      ['masculin', 'masculino'], ['féminin', 'femenino'], ['singulier', 'singular'], ['pluriel', 'plural'], ['동사 7천여 개', '동사 9천여 개'], ['RFI · 내가', '내가'], ['RFI 처럼 ', ''], ['(RFI 등)', '']],
    sub: 'Frase a frase', arc: 'FRASE A FRASE',
    levels: { A1: 'Acceso', A2: 'Plataforma', B1: 'Umbral', B2: 'Avanzado', C1: 'Dominio · Maestría' },
    bare: (s) => String(s || '').replace(/([aeií]r)se$/i, '$1'),
    dicts: (w, e) => [
      [`https://forvo.com/word/${e(w.toLowerCase())}/#es`, 'Forvo', 'Forvo: 원어민 발음 모음 — 스페인·중남미(새 창)'],
      [`https://dle.rae.es/${e(w.toLowerCase())}`, 'RAE', '스페인 왕립학술원 사전(DLE): 뜻·활용 — 가장 권위 있는 서서 사전'],
      [`https://dict.naver.com/eskodict/#/search?query=${e(w)}`, '네이버 서한', '네이버 스페인어 사전(한국어 뜻)'],
      [`https://es.wiktionary.org/wiki/${e(w.toLowerCase())}`, 'Wikcionario', '위키낱말사전(스페인어): 발음기호·뜻'],
      [`https://www.wordreference.com/es/en/translation.asp?spen=${e(w.toLowerCase())}`, 'WordReference', '스페인어 → 영어 사전과 질문 게시판']],
    hello: [['¡Buenas noches!', '밤 인사'], ['¡Buenos días!', '아침 인사'], ['¡Buenas tardes!', '오후 인사'], ['¡Buenas noches!', '저녁 인사']],
    cheer: { bravo: '¡Bravo!', done: '¡Bravo, has terminado!', goal: '¡Objetivo cumplido!', stamp: '¡Sello nuevo!' },
    say: { voice: 'Hola, leo las frases en español.', rate: 'Hablo a esta velocidad.', rep: 'Repito esta frase.', test: '¡Hola! ¿Cómo está usted hoy?' },
    areas: { co: 'Comprensión auditiva', ce: 'Comprensión de lectura', pe: 'Expresión e interacción escritas', po: 'Expresión e interacción orales' },
    conj: { data: 'conj-data-es.json', eng: 'ConjES', ex: 'vamos, tuviera, dímelo, levantarse', hold: '예: ir · tener · acordarse · dijo',
      often: ['ser', 'estar', 'tener', 'haber', 'hacer', 'ir', 'poder', 'querer', 'decir', 'venir', 'levantarse', 'gustar'],
      credit: '동사 활용 자료: verbecc · Verbiste(GPL)' },
    marks: { candy: 'caramelos', star: 'estrellas', heart: 'corazones', flower: 'flores' },
    examNote: '실제 DELE는 영역마다 과제(tarea)가 여럿입니다. 여기서는 연습하기 좋게 줄인 문제로 잽니다.',
    rfi: false, quick: 'tener en cuenta', ask: ['por 와 para 는 어떻게 달라?', '접속법은 언제 써?', '스페인어로 전화를 끊을 때 뭐라고 해?'],
  },
  en: { ko: '영어', name: 'English', land: '뉴욕 자유의 여신상' },
  zh: { ko: '중국어', name: '中文', land: '베이징 천단' },
};
const LANG_ORDER = ['fr', 'es', 'en', 'zh'];
const READY = ['fr', 'es'];
const LC = (function () {
  const ok = (x) => (READY.includes(x) ? x : null);
  let v = null;
  try { v = ok(new URLSearchParams(location.search).get('l')) || ok(sessionStorage.getItem('hm.lang')) || ok(localStorage.getItem('hm.lang')); } catch (e) { v = null; }
  v = v || 'fr';
  try { sessionStorage.setItem('hm.lang', v); } catch (e) { /* 저장 못 해도 그대로 */ }
  return v;
})();
const LP = PROFILES[LC];
function LX(s) {
  if (!LP.words.length || typeof s !== 'string') return s;
  for (const [a, b] of LP.words) s = s.split(a).join(b);
  return s;
}
// 언어를 바꾼다: 자료 · 목소리 · 활용표까지 모두 달라지므로 화면을 새로 연다
function setLang(code) {
  if (!READY.includes(code) || code === LC) return;
  try { localStorage.setItem('hm.lang', code); sessionStorage.setItem('hm.lang', code); } catch (e) { /* 주소로 넘긴다 */ }
  location.href = location.pathname + '?l=' + code + '#/today';
  if (location.search === '?l=' + code) location.reload();
}
document.documentElement.dataset.lang = LC;
