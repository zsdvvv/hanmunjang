/* 한 문장씩 — 나머지 화면: 기사 보기 · 가져오기 · 내 글 · 기억 노트 · 복습 · 통계 · 동사 활용 · 설정 */
'use strict';

const APP_ORIGIN = location.origin;
const levelName = (k) => (k === 'C1' ? 'C1·C2' : k);

// 연습용 예시 글(이 프로그램에서 직접 지은 글 — 실제 기사 아님)
const SAMPLES_FR = {
  A1: { title: 'Ma journée à Lyon', text: "Je m'appelle Léa. J'habite à Lyon avec ma famille. Le matin, je prends le bus pour aller au travail. Le soir, nous dînons ensemble à la maison. Le week-end, j'aime marcher au bord du Rhône." },
  A2: { title: 'Un week-end à Marseille', text: "Le mois dernier, je suis allée à Marseille pour la première fois. Il faisait très beau et la mer était calme. J'ai visité le Vieux-Port et j'ai mangé une bouillabaisse. Les gens étaient sympathiques, mais il y avait beaucoup de touristes. Je voudrais y retourner l'année prochaine." },
  B1: { title: 'Le télétravail, une nouvelle habitude', text: "Depuis quelques années, de plus en plus de Français choisissent de travailler à distance. Selon une enquête récente, un salarié sur trois télétravaille au moins un jour par semaine. Ce mode de travail permet de gagner du temps, puisqu'on évite les transports. Cependant, certains se sentent isolés et ont du mal à séparer vie privée et vie professionnelle. C'est pourquoi les entreprises cherchent un équilibre entre le bureau et la maison." },
  B2: { title: "Pollution de l'air : des progrès encore fragiles", text: "Bien que la qualité de l'air se soit légèrement améliorée dans les grandes villes, les experts restent prudents. D'après un rapport publié cette semaine, des dizaines de milliers de décès prématurés seraient encore liés chaque année aux particules fines. Les associations réclament donc des mesures plus ambitieuses, comme la limitation du trafic aux heures de pointe. Le gouvernement, quant à lui, affirme qu'il faut laisser aux ménages le temps de s'adapter. Reste à savoir si ce compromis suffira à convaincre les citoyens les plus inquiets." },
  C1: { title: 'Le numérique, promesse ou fracture ?', text: "Il serait illusoire de croire que la transition numérique se fera sans heurts. Si les outils d'intelligence artificielle promettent des gains de productivité considérables, encore faut-il que les salariés soient formés à s'en servir avec discernement. Nombre de spécialistes redoutent qu'une fracture ne se creuse entre ceux qui maîtrisent ces technologies et ceux qui les subissent. Loin d'être une fatalité, ce clivage pourrait néanmoins être atténué par une politique de formation ambitieuse, pour peu que les pouvoirs publics s'en saisissent." },
};
const SAMPLES_ES = {
  A1: { title: 'Mi día en Sevilla', text: "Me llamo Lucía. Vivo en Sevilla con mi familia. Por la mañana tomo el autobús para ir al trabajo. Por la noche cenamos juntos en casa. Los fines de semana me gusta pasear por el río." },
  A2: { title: 'Un fin de semana en Valencia', text: "El mes pasado fui a Valencia por primera vez. Hacía muy buen tiempo y el mar estaba tranquilo. Visité el mercado central y comí una paella. La gente era simpática, pero había muchos turistas. Me gustaría volver el año que viene." },
  B1: { title: 'El teletrabajo, una nueva costumbre', text: "Desde hace unos años, cada vez más personas eligen trabajar a distancia. Según una encuesta reciente, uno de cada tres empleados teletrabaja al menos un día a la semana. Esta forma de trabajar permite ahorrar tiempo, ya que se evitan los desplazamientos. Sin embargo, algunos se sienten solos y les cuesta separar la vida privada de la profesional. Por eso las empresas buscan un equilibrio entre la oficina y la casa." },
  B2: { title: 'Contaminación del aire: avances todavía frágiles', text: "Aunque la calidad del aire haya mejorado ligeramente en las grandes ciudades, los expertos se muestran prudentes. Según un informe publicado esta semana, decenas de miles de muertes prematuras seguirían relacionadas cada año con las partículas finas. Las asociaciones reclaman, por lo tanto, medidas más ambiciosas, como limitar el tráfico en las horas punta. El Gobierno, por su parte, afirma que hay que dar a los hogares tiempo para adaptarse. Queda por ver si este acuerdo bastará para convencer a los ciudadanos más preocupados." },
  C1: { title: 'Lo digital, ¿promesa o brecha?', text: "Sería ilusorio creer que la transición digital se hará sin sobresaltos. Si bien las herramientas de inteligencia artificial prometen aumentos considerables de la productividad, hace falta que los trabajadores estén formados para usarlas con criterio. No son pocos los especialistas que temen que se abra una brecha entre quienes dominan estas tecnologías y quienes las padecen. Lejos de ser inevitable, esa división podría atenuarse con una política de formación ambiciosa, siempre y cuando los poderes públicos la hagan suya." },
};
const SAMPLES = LC === 'es' ? SAMPLES_ES : SAMPLES_FR;   // 연습용 예시 글(이 프로그램이 지은 글)

// 즐겨찾기 막대에 끌어 두는 「가져오기」 단추(브라우저에서 보고 있는 글을 이 프로그램으로 보냄)
function bookmarkletCode() {
  const A = APP_ORIGIN;
  // v0.2: 본문과 함께 그 화면의 글 링크(같은 사이트, 제목 15자 이상)도 보낸다 → 받는 쪽에서 [추천 목록에 담기]
  const src = `(()=>{const A='${A}';const sel=String(getSelection()).trim();const bad='nav,header,footer,aside,form,script,style,noscript,button,figure,[aria-hidden=true]';let t='';if(sel.length>40){t=sel}else{const r=document.querySelector('article')||document.querySelector('main')||document.body;const o=[];r.querySelectorAll('h1,h2,h3,p,li,blockquote').forEach(e=>{if(e.closest(bad))return;const s=(e.innerText||'').replace(/\\s+/g,' ').trim();if(s.length>(e.tagName=='LI'?40:20)&&!o.includes(s))o.push(s)});t=o.join('\\n\\n')}const L=[];const seen={};const here=location.href.split('#')[0];(document.querySelector('main')||document.body).querySelectorAll('a[href]').forEach(a=>{if(L.length>=120||a.closest('nav,header,footer,aside'))return;let u;try{u=new URL(a.getAttribute('href'),location.href)}catch(e){return}u.hash='';if(u.host!==location.host||u.href===here||seen[u.href])return;const ln=(a.innerText||a.title||'').split('\\n').map(x=>x.replace(/\\s+/g,' ').trim()).filter(x=>x.length>=15);const tt=ln.sort((x,y)=>y.length-x.length)[0];if(!tt||tt.length>220)return;seen[u.href]=1;const c=a.closest('article,li,[class*=card],[class*=item]')||a.parentElement;const m=((c&&c.innerText)||'').slice(0,400).match(/\\b(A1|A2|B1|B2|C1|C2)\\b/);L.push({u:u.href,t:tt,lv:m?m[1]:''})});const m=document.querySelector('meta[property="og:title"]');const d={title:(m&&m.content)||document.title,url:location.href,site:location.hostname,text:t,selected:sel.length>40,links:L};const w=window.open(A+'/receive.html','hanmunjang');let n=0;const iv=setInterval(()=>{try{w.postMessage({hanmunjang:1,doc:d},A)}catch(e){}if(++n>60)clearInterval(iv)},250);addEventListener('message',e=>{if(e.origin===A&&e.data==='hanmunjang-ok')clearInterval(iv)})})()`;
  return 'javascript:' + encodeURIComponent(src);
}
function bookmarkletBtn() {
  const a = h('a', { class: 'bm', href: bookmarkletCode(), tip: '이 단추를 브라우저 즐겨찾기 막대로 끌어다 놓으세요. 기사를 보다가 누르면 본문(또는 고른 부분)이 이 프로그램으로 옵니다.', onclick: (e) => { e.preventDefault(); toast('누르지 말고, 즐겨찾기 막대(Ctrl+Shift+B로 보이기)로 끌어다 놓으세요.'); } }, ic('import'), '한 문장씩으로 가져오기');
  return a;
}

// ---------- 프랑스 기사 보기: 왼쪽 = 오늘의 추천 5편, 오른쪽 = 이전 학습 자료 ----------
PAGES.articles = async () => {
  const lv = S.settings.level || 'B1'; const L = LEVELS[lv];
  const page = h('div', { class: 'page' });
  page.append(h('h1', { class: 'pt' }, LX('프랑스 기사 보기')),
    h('p', { class: 'lead' }, LX(`지금 수준은 DELF ${levelName(lv)} · ${L.name}. ${L.desc}`)));
  const left = h('div', { class: 'art-main' });
  page.append(left);
  $('#main').replaceChildren(page);

  // 오늘의 추천
  const recHead = h('div', { class: 'rec-head' });
  const recList = h('ol', { class: 'rec' });
  const recFoot = h('div', { class: 'rec-foot small muted' });
  left.append(recHead, recList, recFoot);
  const load = async (refresh) => {
    recList.replaceChildren(...[0, 1, 2, 3, 4].map((k) => h('li', { class: 'rec-item skel' }, h('span', { class: 'no' }, String(k + 1)), h('div', {}, h('i'), h('i'), h('i')))));
    recFoot.replaceChildren(h('span', {}, refresh ? '새 글을 고르는 중입니다…' : `${levelName(lv)} 에 맞는 글을 고르는 중입니다… (처음엔 5~10초)`));
    let r;
    try { r = await api.post('/api/feeds', { level: lv, refresh: !!refresh }); }
    catch (e) { recList.replaceChildren(h('li', { class: 'empty' }, '추천을 불러오지 못했습니다: ' + e.message)); recFoot.replaceChildren(); return; }
    drawRec(r);
  };
  const drawRec = (r) => {
    const off = new Set(S.settings.feedOff || []);
    const srcChips = h('div', { class: 'chips src-chips' },
      ...r.sources.filter((s) => s.on).map((s) => h('button', { class: off.has(s.id) ? '' : 'on', tip: `${s.site} — ${s.about}. 눌러서 추천에 넣기/빼기`, onclick: async () => {
        const nx = new Set(S.settings.feedOff || []); nx.has(s.id) ? nx.delete(s.id) : nx.add(s.id);
        await saveSettings({ feedOff: [...nx] }); load(true);
      } }, s.name)),
      h('button', { class: off.has('saved') ? '' : 'on', tip: 'RFI 처럼 서버가 들어가지 않는 사이트에서 내가 즐겨찾기 단추로 담은 글 목록. 눌러서 넣기/빼기', onclick: async () => {
        const nx = new Set(S.settings.feedOff || []); nx.has('saved') ? nx.delete('saved') : nx.add('saved');
        await saveSettings({ feedOff: [...nx] }); load(true);
      } }, LX(`RFI · 내가 담은 글${r.saved ? ' ' + r.saved : ''}`)));
    recHead.replaceChildren(
      h('div', { class: 'row' },
        h('h2', { style: { margin: 0 } }, `오늘의 추천 · ${levelName(lv)}`),
        h('span', { class: 'small muted' }, `${+(r.date || '').slice(5, 7)}월 ${+(r.date || '').slice(8, 10)}일 · 하루 동안 그대로 둡니다`),
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn sm', tip: '오늘 본 글을 빼고 새로 5편을 고릅니다', onclick: (e) => { busy(e.currentTarget, true); load(true); } }, ic('refresh'), '다른 글 5편')),
      srcChips);
    if (!r.items.length) {
      recList.replaceChildren(h('li', { class: 'empty' }, '지금 고를 수 있는 글이 없습니다. 출처를 켜거나 [다른 글 5편]을 눌러 보세요.'));
    } else recList.replaceChildren(...r.items.map((it, k) => recItem(it, k, lv, (nr) => (nr ? drawRec(nr) : load(true)))));
    const errs = Object.entries(r.errors || {});
    recFoot.replaceChildren(
      h('span', {}, '수준: lingua.com 은 사이트가 붙인 수준, 뉴스는 문장 길이와 긴 낱말 비율로 매긴 수준입니다.'),
      errs.length ? h('div', { class: 'warn-line' }, '이번에 못 읽은 출처: ' + errs.map(([k, v]) => `${k} (${v.slice(0, 60)})`).join(' · ')) : null);
  };
  load(false);

  // RFI (내가 고른 사이트): 서버가 들어가지 않으므로 내 브라우저에서 열고 단추로 보냄
  if (!LP.rfi) {
    left.append(h('h2', {}, '다른 사이트의 글 가져오기'), h('div', { class: 'sheet' },
      h('div', { class: 'row' }, bookmarkletBtn(), h('span', { class: 'muted small grow' }, `← 즐겨찾기 막대로 끌어다 놓으세요. 보고 있던 ${LP.ko} 기사에서 누르면 본문이, 목록 화면에서 누르면 글 링크가 이 프로그램으로 옵니다.`)),
      h('div', { class: 'note' }, '자동으로 가져가는 것을 막아 둔 사이트(BBC Mundo · DW Español 등)는 추천에 넣지 않았습니다. 그런 곳의 글은 이 단추로 내가 직접 가져옵니다.')));
  } else {
  const rfi = (S.settings.rfi || {})[lv] || 'https://francaisfacile.rfi.fr/fr/exercices/';
  const urlIn = h('input', { class: 'in grow', value: rfi, placeholder: 'https://francaisfacile.rfi.fr/…', tip: `RFI 에서 ${levelName(lv)} 로 거른 화면의 주소를 붙여 두면 다음부터 바로 그 화면이 열립니다` });
  urlIn.addEventListener('change', () => { const v = urlIn.value.trim(); if (/^https?:\/\//.test(v)) { saveSettings({ rfi: { [lv]: v } }); toast(`${levelName(lv)} 주소를 기억했습니다.`); } });
  left.append(h('h2', {}, 'RFI Français facile 에서 고르기'), h('div', { class: 'sheet' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, 'RFI Français facile'), h('div', { class: 'muted small' }, LX('DELF 수준별 연습 기사·듣기 자료 (francaisfacile.rfi.fr)'))),
      h('a', { class: 'btn primary', href: rfi, target: '_blank', rel: 'noopener', tip: `RFI 연습 화면을 새 창으로 엽니다. 화면의 수준 거르기에서 ${levelName(lv)} 를 고르세요.` }, ic('external'), `RFI 에서 ${levelName(lv)} 글 고르기`)),
    h('ol', { class: 'steps' },
      h('li', {}, `위 단추로 RFI 를 열고 수준을 ${levelName(lv)} 로 거릅니다.`),
      h('li', {}, h('b', {}, '글 목록 화면'), '에서 즐겨찾기의 ', h('b', {}, '[한 문장씩으로 가져오기]'), ' → ', h('b', {}, '[추천 목록에 담기]'), ': 그 화면의 글들이 위 「오늘의 추천」에 하루 2편씩 섞여 나옵니다.'),
      h('li', {}, h('b', {}, '글 하나'), '를 연 화면에서 누르면 그 글이 바로 이 프로그램으로 옵니다(드래그해 고른 부분만 보낼 수도 있음).')),
    h('div', { class: 'row', style: { marginTop: '12px' } }, bookmarkletBtn(), h('span', { class: 'muted small' }, '← 즐겨찾기 막대로 끌어다 놓기(v0.2 에서 바뀌었으니 예전 단추는 지우고 다시) · 복사해 붙여 넣어도 됩니다: ', h('a', { href: '#/import' }, '문장 가져오기'))),
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('span', { class: 'small muted nw' }, `${levelName(lv)} 로 거른 RFI 주소`), urlIn),
    h('div', { class: 'note' }, 'RFI 는 robots.txt 로 자동 수집과 AI 도구(Claude 포함)의 접속을 막아 두었습니다. 그래서 이 프로그램이 RFI 에 들어가지 않고, ',
      h('b', {}, '내 브라우저에서 직접 본 화면'), '의 글이나 링크를 내가 단추로 보내는 방식으로만 씁니다. 가져온 것은 이 PC 에만 저장됩니다(개인 공부용).')));
  }

  // 예시 글
  const ex = h('div', { class: 'sheet' });
  const chips = h('div', { class: 'chips' });
  const exBody = h('div', { style: { marginTop: '12px' } });
  const showEx = (k) => {
    $$('button', chips).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    const s = SAMPLES[k];
    exBody.replaceChildren(h('b', { lang: 'fr' }, s.title), h('p', { lang: 'fr', style: { fontFamily: 'var(--fr)', fontSize: '16px', color: 'var(--ink2)', margin: '6px 0 12px' } }, s.text),
      h('button', { class: 'btn soft', tip: '이 예시 글을 내 글로 만들고 바로 번역합니다', onclick: async (e) => {
        busy(e.currentTarget, true);
        try { const r = await api.post('/api/docs', { title: s.title, text: s.text, level: k, source: { type: 'sample' }, auto: S.ai ? 'translate' : 'none' }); location.hash = '#/doc/' + r.id; }
        catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); }
      } }, '이 글로 시작'));
  };
  Object.keys(SAMPLES).forEach((k) => chips.append(h('button', { 'data-k': k, tip: `${levelName(k)} 수준의 예시 글 보기`, onclick: () => showEx(k) }, levelName(k))));
  ex.append(h('div', { class: 'muted small', style: { marginBottom: '8px' } }, '연습용 예시 글 — 이 프로그램이 지은 짧은 글입니다(실제 기사 아님).'), chips, exBody);
  showEx(lv);
  left.append(h('h2', {}, '먼저 써 보기'), ex);
};

function recItem(it, k, lv, reload) {
  const lvTip = it.levelBy === 'site' ? `${it.source} 가 붙인 수준` : it.levelBy === 'mine' ? '담을 때 정한 수준' : `문장 길이·긴 낱말 비율(LIX ${it.lix})로 매긴 수준`;
  const meta = h('div', { class: 'rec-meta' },
    h('span', { class: 'src' }, it.source),
    h('span', { class: 'chip lv' + (it.level === lv ? ' same' : ''), tip: lvTip }, levelName(it.level)),
    it.sentences ? h('span', {}, `${it.sentences}문장 · 약 ${it.minutes}분`) : null,
    it.levelBy === 'mine' ? h('span', {}, '내가 담은 글') : null);
  const start = async (e) => {
    busy(e.currentTarget, true);
    try {
      const r = await api.post('/api/feeds/open', { url: it.url, title: it.title, level: it.level, site: it.site });
      const auto = S.settings.autoAfterImport || 'translate'; if (auto !== 'none') localStorage.setItem('hm.view', auto);
      location.hash = '#/doc/' + r.id;
    } catch (er) { toast(er.message, 'err', 5000); busy(e.currentTarget, false); }
  };
  const acts = h('div', { class: 'row rec-acts' });
  if (it.doc) {
    const pct = it.doc.n ? Math.round((it.doc.done / it.doc.n) * 100) : 0;
    const at = it.doc.at ?? it.doc.pos ?? it.doc.next ?? 0;
    acts.append(h('a', { class: 'btn sm primary', href: `#/doc/${it.doc.id}/${at}`, tip: '공부하던 곳으로 갑니다' }, ic('arrow'), `이어서 · ${it.doc.atNo || at + 1}번 문장`), h('span', { class: 'small muted' }, `공부 중 ${pct}%`));
  } else if (it.direct) {
    acts.append(h('button', { class: 'btn sm primary', tip: `본문을 가져와 문장으로 나누고 ${(S.settings.autoAfterImport || 'translate') === 'analyze' ? '분석' : '번역'}을 시작합니다(설정의 「가져온 뒤」를 따름)`, onclick: start }, ic('import'), '공부 시작'));
  } else {
    acts.append(h('a', { class: 'btn sm primary', href: it.url, target: '_blank', rel: 'noopener', tip: '내 브라우저로 엽니다. 열린 쪽에서 즐겨찾기 [한 문장씩으로 가져오기]를 누르세요' }, ic('external'), `${/rfi\.fr$/.test(it.site) ? 'RFI' : it.site.replace(/^www\./, '')} 에서 열기`),
      h('span', { class: 'small muted' }, '→ 열린 쪽에서 즐겨찾기 단추'));
  }
  acts.append(h('span', { class: 'spacer' }),
    it.direct && !it.doc ? h('a', { class: 'btn sm ghost', href: it.url, target: '_blank', rel: 'noopener', tip: '원래 사이트에서 사진·영상과 함께 봅니다' }, ic('external'), '원문') : null,
    it.doc ? null : h('button', { class: 'btn sm ghost', tip: '이 글만 추천에서 빼고 그 자리를 다른 글로 채웁니다(나머지는 그대로)', onclick: async (e) => {
      busy(e.currentTarget, true);
      try { reload(await api.post('/api/feeds/dismiss', { url: it.url, level: lv })); } catch (er) { toast(er.message, 'err'); busy(e.currentTarget, false); }
    } }, ic('minus'), '제외'));
  return h('li', { class: 'rec-item' + (it.doc ? ' started' : '') },
    h('span', { class: 'no' }, String(k + 1)),
    h('div', { class: 'rec-body' }, meta,
      h('div', { class: 'rec-title', lang: 'fr' }, it.title),
      it.summary ? h('div', { class: 'rec-sum', lang: 'fr' }, it.summary) : null,
      acts));
}

// 오른쪽 칸의 「이전 학습 자료」(마지막으로 공부한 순). 상자 틀과 머리는 rail.js 가 그린다: box = 내용 칸, tabs = 머리의 전체/수준 단추 자리
function pastPanel(box, docs, lv, tabs) {
  const KEY = 'hm.pastScope';
  let scope = localStorage.getItem(KEY) || 'all';
  const list = h('div', { class: 'past-list' });
  tabs = tabs || h('div', { class: 'seg' });
  const draw = () => {
    const ds = docs.filter((d) => scope === 'all' || d.level === lv).sort((a, b) => String(b.last || '').localeCompare(String(a.last || '')));
    tabs.replaceChildren(
      h('button', { class: scope === 'all' ? 'on' : '', tip: '모든 수준의 글', onclick: () => { scope = 'all'; localStorage.setItem(KEY, scope); draw(); } }, `전체 ${docs.length}`),
      h('button', { class: scope === 'lv' ? 'on' : '', tip: `분석 기준이 ${levelName(lv)} 인 글만`, onclick: () => { scope = 'lv'; localStorage.setItem(KEY, scope); draw(); } }, `${levelName(lv)} ${docs.filter((d) => d.level === lv).length}`));
    if (!ds.length) { list.replaceChildren(h('div', { class: 'past-empty' }, docs.length ? '이 수준으로 공부한 글이 아직 없습니다.' : LX('아직 공부한 글이 없습니다. 「프랑스 기사 보기」의 추천에서 [공부 시작]을 누르면 여기에 쌓입니다.'))); return; }
    list.replaceChildren(...ds.slice(0, 30).map(pastItem));
  };
  box.replaceChildren(...[list,
    docs.length ? h('a', { class: 'past-all small', href: '#/library', tip: '글 목록 화면(찾기·지우기)' }, '내 글 모두 보기') : null].filter(Boolean));
  draw();
}
function pastItem(d) {
  const pct = d.n ? Math.round((d.done / d.n) * 100) : 0;
  const at = d.at ?? d.pos ?? d.next ?? 0;
  const tr = d.translated === d.n ? '번역' : d.translated ? `번역 ${d.translated}/${d.n}` : '';
  const an = d.analyzed === d.n ? '분석' : d.analyzed ? `분석 ${d.analyzed}/${d.n}` : '';
  const site = d.source?.site ? d.source.site.replace(/^www\./, '') : d.source?.type === 'sample' ? '예시 글' : '';
  return h('div', { class: 'past-item' + (pct === 100 ? ' fin' : '') },
    h('a', { class: 'pi-title', href: '#/doc/' + d.id, lang: 'fr', tip: d.title }, d.title),
    h('div', { class: 'pi-meta' }, h('span', { class: 'chip lv' }, levelName(d.level)), site ? h('span', {}, site) : null, h('span', { tip: '마지막으로 공부한 때' }, whenText(d.last))),
    h('div', { class: 'pi-prog', tip: `완료 ${d.done}/${d.n}문장${tr ? ' · ' + tr : ''}${an ? ' · ' + an : ''}` },
      h('span', { class: 'mini-bar' }, h('i', { style: { width: pct + '%' } })), h('span', {}, `${pct}%`),
      tr ? h('span', { class: 'chip' + (tr === '번역' ? ' ok' : '') }, tr) : null, an ? h('span', { class: 'chip' + (an === '분석' ? ' ok' : '') }, an) : null),
    pct === 100 ? null : h('a', { class: 'pi-go', href: `#/doc/${d.id}/${at}`, tip: '마지막으로 보던 문장(없으면 아직 체크 안 한 첫 문장)으로 갑니다' }, '이어서 · ', h('b', {}, `${d.atNo || at + 1}번`), ` / ${d.n}`, ic('arrow')));
}

function docItem(d) {
  const pct = d.n ? Math.round((d.done / d.n) * 100) : 0;
  const status = [d.translated === d.n ? h('span', { class: 'chip ok' }, '번역') : d.translated ? h('span', { class: 'chip' }, `번역 ${d.translated}/${d.n}`) : null,
    d.analyzed === d.n ? h('span', { class: 'chip ok' }, '분석') : d.analyzed ? h('span', { class: 'chip' }, `분석 ${d.analyzed}/${d.n}`) : null];
  return h('div', { class: 'item' },
    h('div', {}, h('div', { class: 'ttl', onclick: () => { location.hash = '#/doc/' + d.id; } }, d.title),
      h('div', { class: 'sub' }, h('span', { class: 'chip lv' }, levelName(d.level)), `${d.n}문장`, ...status, d.source?.site ? h('span', {}, d.source.site) : null, h('span', {}, (d.created || '').slice(0, 10)))),
    h('div', { class: 'row', tip: `완료 ${d.done}/${d.n}` }, h('span', { class: 'mini-bar' }, h('i', { style: { width: pct + '%' } })), h('span', { class: 'small muted' }, pct + '%')),
    h('div', { class: 'pv', lang: 'fr' }, d.preview));
}

// ---------- 문장 가져오기 ----------
PAGES.import = async () => {
  const lv = S.settings.level || 'B1';
  const page = h('div', { class: 'page' });
  page.append(h('h1', { class: 'pt' }, '문장 가져오기'), h('p', { class: 'lead' }, '글을 붙여 넣거나, 사진·화면 캡처·파일·주소로 가져오면 문장마다 나눠 번역·분석할 수 있습니다. 그림을 Ctrl+V 로 붙여 넣어도 됩니다.'));
  const ta = h('textarea', { class: 'in', rows: 10, lang: 'fr', placeholder: '여기에 프랑스어 글을 붙여 넣으세요 (Ctrl+V). 그림을 붙여 넣으면 글자를 읽어 여기에 채웁니다.' });
  const titleIn = h('input', { class: 'in grow', placeholder: '제목 (비우면 첫 문장)', tip: '글 목록에 보일 제목입니다. 비워 두면 첫 문장을 제목으로 씁니다' });
  const lvSel = h('select', { class: 'in', tip: '이 글을 분석할 때 기준으로 삼는 수준' }, Object.keys(LEVELS).map((k) => h('option', { value: k, selected: k === lv }, levelName(k))));
  const autoSel = h('select', { class: 'in', tip: '글을 만든 뒤 바로 할 일', onchange: (e) => saveSettings({ autoAfterImport: e.target.value }) },
    [['translate', '만든 뒤 바로 번역'], ['analyze', '만든 뒤 바로 분석'], ['none', '만들기만']].map(([v, t]) => h('option', { value: v, selected: v === (S.settings.autoAfterImport || 'translate') }, t)));
  const viewSel = h('select', { class: 'in', id: 'viewSel', tip: '문장만 보기: 메뉴·광고·사진 설명·쪽 번호처럼 딸려 온 줄을 자동으로 가려 둡니다(지우지 않으며 글에서 언제든 바꿀 수 있음). 원문 그대로: 붙여 넣은 모든 줄을 그대로 둡니다', onchange: (e) => saveSettings({ docView: e.target.value }) },
    [['clean', '자동 정리 · 문장만 보기'], ['raw', '원문 그대로 보기']].map(([v, t]) => h('option', { value: v, selected: v === (S.settings.docView || 'clean') }, t)));
  const srcInfo = { type: 'paste', url: '', site: '' };
  const shotBox = h('div');
  const msg = h('div');
  const fileIn = h('input', { type: 'file', accept: 'image/*,.txt,.md,.html,.htm', style: { display: 'none' }, onchange: (e) => { const f = e.target.files[0]; if (f) takeFile(f); e.target.value = ''; } });
  const camIn = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: { display: 'none' }, onchange: (e) => { const f = e.target.files[0]; if (f) takeFile(f); e.target.value = ''; } });

  const isPhone = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const src = h('div', { class: 'srcbtns' },
    h('button', { tip: isPhone ? '카메라로 책·종이를 찍습니다' : '이 PC 카메라로 책·종이를 찍습니다', onclick: () => (isPhone || !navigator.mediaDevices?.getUserMedia ? camIn.click() : openCamera()) }, h('b', {}, ic('camera'), '사진 찍기'), h('span', {}, isPhone ? '책·종이를 찍어 글자 읽기' : '카메라로 찍어 글자 읽기')),
    h('button', { tip: '화면(창·탭)을 골라 한 장 캡처한 뒤, 읽을 부분을 끌어서 고릅니다', onclick: screenCapture }, h('b', {}, ic('screen'), '화면 캡처'), h('span', {}, '창·탭을 찍고 부분 고르기')),
    h('button', { tip: '그림(PNG·JPG) 또는 글 파일(TXT·MD·HTML)을 불러옵니다. 끌어다 놓아도 됩니다', onclick: () => fileIn.click() }, h('b', {}, ic('file'), '파일 불러오기'), h('span', {}, '그림 · TXT · HTML')));
  const urlIn = h('input', { class: 'in grow', placeholder: 'https:// 기사 주소', type: 'url', tip: '프랑스어 기사 주소를 넣으면 본문만 골라 가져옵니다' });
  const urlBtn = h('button', { class: 'btn', tip: '그 쪽의 본문을 가져옵니다. 자동 수집을 막은 사이트(RFI 등)는 브라우저 단추를 쓰세요', onclick: async () => {
    const u = urlIn.value.trim(); if (!u) return urlIn.focus();
    busy(urlBtn, true); msg.replaceChildren();
    try {
      const r = await api.post('/api/import/url', { url: u });
      ta.value = r.text; if (!titleIn.value) titleIn.value = r.title || '';
      Object.assign(srcInfo, { type: 'url', url: r.url || u, site: new URL(r.url || u).hostname });
      toast('본문을 가져왔습니다. [글로 만들기]를 누르면 문장이 아닌 줄은 자동으로 가려 둡니다.');
    } catch (e) {
      msg.replaceChildren(h('div', { class: 'warnbox' }, e.message, e.blocked ? h('div', { style: { marginTop: '8px' } }, bookmarkletBtn(), h('span', { class: 'small muted', style: { marginLeft: '8px' } }, '← 즐겨찾기 막대로 끌어다 놓고, 그 사이트에서 누르세요')) : null));
    } finally { busy(urlBtn, false); }
  } }, ic('link'), '가져오기');
  urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') urlBtn.click(); });

  const make = h('button', { class: 'btn primary', tip: '문장마다 나눠 새 글로 만듭니다', onclick: async () => {
    const text = ta.value.trim(); if (!text) { toast('글이 비어 있습니다.', 'err'); return; }
    busy(make, true);
    try {
      const r = await api.post('/api/docs', { title: titleIn.value.trim(), text, level: lvSel.value, source: srcInfo, auto: S.ai ? autoSel.value : 'none', view: viewSel.value });
      if (autoSel.value === 'analyze') localStorage.setItem('hm.view', 'analyze'); else if (autoSel.value === 'translate') localStorage.setItem('hm.view', 'translate');
      location.hash = '#/doc/' + r.id;
    } catch (e) { toast(e.message, 'err'); busy(make, false); }
  } }, ic('plus'), '글로 만들기');

  const drop = h('div', { class: 'drop' }, src, h('div', { class: 'row', style: { marginBottom: '12px' } }, urlIn, urlBtn), msg, ta, shotBox,
    h('div', { class: 'row', style: { marginTop: '12px' } }, titleIn, lvSel, viewSel, autoSel, make));
  page.append(h('div', { class: 'sheet' }, drop, fileIn, camIn));
  page.append(h('div', { class: 'sheet' }, h('h2', { style: { marginTop: 0 } }, '브라우저에서 보던 글 바로 가져오기'),
    h('div', { class: 'row' }, bookmarkletBtn(), h('span', { class: 'muted small grow' }, '즐겨찾기 막대에 끌어다 놓고, 아무 사이트의 기사에서 누르면 본문이 옵니다. 글 일부를 드래그해 고른 뒤 누르면 그 부분만 옵니다.'))));
  $('#main').replaceChildren(page);

  // 끌어다 놓기 · 붙여넣기
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) takeFile(f); });
  const onPaste = (e) => {
    if (!location.hash.startsWith('#/import')) { document.removeEventListener('paste', onPaste); return; }
    const item = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
    if (item) { e.preventDefault(); takeFile(item.getAsFile()); }
  };
  document.addEventListener('paste', onPaste);

  async function takeFile(f) {
    if (f.type.startsWith('image/')) { const url = await fileToDataUrl(f); showShot(url, f.name || '붙여 넣은 그림'); return; }
    const txt = await f.text();
    if (/\.html?$/i.test(f.name) || /<html|<body|<p[ >]/i.test(txt.slice(0, 3000))) {
      const d = new DOMParser().parseFromString(txt, 'text/html');
      const root = d.querySelector('article') || d.querySelector('main') || d.body;
      const out = [...root.querySelectorAll('h1,h2,h3,p,li,blockquote')].filter((e) => !e.closest('nav,header,footer,aside,form')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 20);
      ta.value = out.join('\n\n'); if (!titleIn.value) titleIn.value = d.title || f.name;
    } else { ta.value = txt; if (!titleIn.value) titleIn.value = f.name.replace(/\.\w+$/, ''); }
    Object.assign(srcInfo, { type: 'paste', url: '', site: f.name });
    toast('파일을 불러왔습니다.');
  }

  // 그림 + 부분 고르기 + 글자 읽기
  function showShot(dataUrl, name) {
    const img = h('img', { src: dataUrl, alt: name, draggable: 'false' });
    const sel = h('div', { class: 'sel', style: { display: 'none' } });
    const wrap = h('div', { class: 'shot', tip: '읽을 부분을 마우스로 끌어서 고르세요(안 고르면 전체)' }, img, sel);
    let rect = null, start = null;
    wrap.addEventListener('mousedown', (e) => { const b = img.getBoundingClientRect(); start = [e.clientX - b.left, e.clientY - b.top]; rect = null; sel.style.display = 'none'; });
    window.addEventListener('mousemove', (e) => {
      if (!start) return; const b = img.getBoundingClientRect();
      const x = Math.max(0, Math.min(b.width, e.clientX - b.left)), y = Math.max(0, Math.min(b.height, e.clientY - b.top));
      rect = [Math.min(start[0], x), Math.min(start[1], y), Math.abs(x - start[0]), Math.abs(y - start[1])];
      Object.assign(sel.style, { display: 'block', left: rect[0] + 'px', top: rect[1] + 'px', width: rect[2] + 'px', height: rect[3] + 'px' });
    });
    window.addEventListener('mouseup', () => { start = null; if (rect && (rect[2] < 12 || rect[3] < 12)) { rect = null; sel.style.display = 'none'; } });
    const read = h('button', { class: 'btn primary', tip: '고른 부분(없으면 전체)의 프랑스어 글자를 AI가 읽어 위 칸에 넣습니다', onclick: async () => {
      busy(read, true);
      try {
        const url = await cropScale(img, rect);
        const r = await api.post('/api/ocr', { image: url });
        ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + r.text;
        Object.assign(srcInfo, { type: 'image', url: '', site: '' });
        toast('글자를 읽었습니다. 틀린 곳을 고친 뒤 [글로 만들기]를 누르세요.');
        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (e) { toast(e.message, 'err', 6000); } finally { busy(read, false); }
    } }, ic('sparkle'), '글자 읽기');
    shotBox.replaceChildren(h('div', { class: 'row', style: { marginTop: '12px' } }, h('b', {}, name), h('span', { class: 'muted small' }, '읽을 부분을 끌어서 고르세요(안 고르면 전체)'), h('span', { class: 'spacer' }), read,
      h('button', { class: 'btn ghost', tip: '그림 치우기', onclick: () => shotBox.replaceChildren() }, ic('close'))), wrap);
  }
  async function openCamera() {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch { toast('카메라를 켜지 못했습니다. 카메라가 없으면 [파일 불러오기]를 쓰세요.', 'err'); return; }
    const v = h('video', { class: 'cam', autoplay: true, playsinline: true }); v.srcObject = stream;
    const stop = () => stream.getTracks().forEach((t) => t.stop());
    const close = modal(h('div', {}, h('h2', { style: { marginTop: 0 } }, '사진 찍기'), v,
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('span', { class: 'muted small grow' }, '글자가 화면에 반듯하고 크게 들어오게 맞춘 뒤 찍으세요.'),
        h('button', { class: 'btn primary', onclick: () => { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); stop(); close(); showShot(c.toDataURL('image/jpeg', 0.92), '카메라 사진'); } }, ic('camera'), '찍기'))), { onClose: stop });
  }
  async function screenCapture() {
    if (!navigator.mediaDevices?.getDisplayMedia) { toast('이 브라우저는 화면 캡처를 지원하지 않습니다. Win+Shift+S 로 캡처한 뒤 Ctrl+V 로 붙여 넣으세요.', 'err', 6000); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); } catch { return; }
    const v = document.createElement('video'); v.srcObject = stream; v.muted = true; await v.play();
    await sleep(350);
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    stream.getTracks().forEach((t) => t.stop());
    showShot(c.toDataURL('image/png'), '화면 캡처');
    toast('읽을 부분을 끌어서 고른 뒤 [글자 읽기]를 누르세요.');
  }
};
function fileToDataUrl(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
async function cropScale(img, rect) {
  await img.decode().catch(() => {});
  const nw = img.naturalWidth, nh = img.naturalHeight, sx = nw / img.clientWidth, sy = nh / img.clientHeight;
  let [x, y, w, hh] = rect ? [rect[0] * sx, rect[1] * sy, rect[2] * sx, rect[3] * sy] : [0, 0, nw, nh];
  const max = 2000, k = Math.min(1, max / Math.max(w, hh));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, x, y, w, hh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}

// ---------- 내 글 ----------
PAGES.library = async () => {
  const page = h('div', { class: 'page' });
  let docs = []; try { docs = await api.get('/api/docs'); } catch (e) { toast(e.message, 'err'); }
  page.append(h('div', { class: 'row' }, h('h1', { class: 'pt grow' }, '내 글'), h('a', { class: 'btn primary', href: '#/import', tip: '글을 붙여 넣거나 사진 · 파일 · 주소로 새 글을 가져옵니다' }, ic('plus'), '새 글')));
  const q = h('input', { class: 'in grow', placeholder: '제목·내용 찾기', type: 'search', tip: '제목이나 첫 문장에 든 말로 글을 찾습니다' });
  let lvF = 'all';
  const chips = h('div', { class: 'chips' }, [['all', '전체'], ...Object.keys(LEVELS).map((k) => [k, levelName(k)])].map(([k, t]) => h('button', { class: k === 'all' ? 'on' : '', tip: k === 'all' ? '모든 수준의 글' : `분석 기준이 ${t} 인 글만`, onclick: (e) => { lvF = k; $$('button', chips).forEach((b) => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, t)));
  const list = h('div', { class: 'sheet list', style: { padding: '6px 0', marginTop: '12px' } });
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    const items = docs.filter((d) => (lvF === 'all' || d.level === lvF) && (!s || (d.title + ' ' + d.preview).toLowerCase().includes(s)));
    list.replaceChildren(...(items.length ? items.map(docItem) : [h('div', { class: 'empty' }, docs.length ? '맞는 글이 없습니다.' : LX('아직 글이 없습니다. [새 글]이나 [프랑스 기사 보기]에서 시작하세요.'))]));
  };
  q.addEventListener('input', draw);
  page.append(h('div', { class: 'row' }, q, chips), list);
  draw();
  $('#main').replaceChildren(page);
};

// ---------- 기억 노트 ---------- (v0.4 부터 notes.js)

// ---------- 복습 ----------
PAGES.review = async () => {
  const page = h('div', { class: 'page', style: { maxWidth: '760px' } });
  const [nb, wb, gn] = await Promise.all([api.get('/api/notebook'), api.get('/api/words'), api.get('/api/grammar')]);
  const today = todayStr();
  const isDue = (x) => (x.srs?.due || today) <= today;
  let srcSel = localStorage.getItem('hm.rv.src') || 'all', mode = localStorage.getItem('hm.rv.mode') || 'card';
  if (!['all', 'sentences', 'words', 'grammar'].includes(srcSel)) srcSel = 'all';
  page.append(h('h1', { class: 'pt' }, '복습'), h('p', { class: 'lead' }, '기억 노트의 문장 · 단어 · 문법을 간격 반복으로 다시 봅니다. 「다시」가 아닌 답을 고르면 그 항목의 복습 칸이 하나 찹니다(10칸).'));
  const opts = h('div', { class: 'sheet' });
  const area = h('div', { style: { marginTop: '14px' } });
  const SRC = { sentences: [nb, 'notebook'], words: [wb, 'words'], grammar: [gn, 'grammar'] };
  const ARR = { notebook: nb, words: wb, grammar: gn };
  const pool = () => Object.entries(SRC).filter(([k]) => srcSel === 'all' || srcSel === k).flatMap(([, [arr, kind]]) => arr.map((x) => ({ ...x, kind, _k: kind })));
  const drawOpts = () => {
    const p = pool(); const d = p.filter(isDue);
    opts.replaceChildren(
      h('div', { class: 'row' }, h('span', { class: 'muted small', style: { width: '56px' } }, '무엇을'),
        h('div', { class: 'seg' }, [['all', '모두', '문장 · 단어 · 문법 모두'], ['sentences', '문장', '기억한 문장만'], ['words', '단어', '기억한 단어만'], ['grammar', '문법', '기억한 문법만']].map(([k, t, tp]) => h('button', { class: srcSel === k ? 'on' : '', tip: tp, onclick: () => { srcSel = k; localStorage.setItem('hm.rv.src', k); drawOpts(); } }, t)))),
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'muted small', style: { width: '56px' } }, '어떻게'),
        h('div', { class: 'seg' }, [['card', '카드', LX('프랑스어를 보고 뜻 떠올리기')], ['dictation', '받아쓰기', '듣고 받아 적기(문장)'], ['cloze', '빈칸', '빠진 낱말 채우기(문장)']].map(([k, t, tp]) => h('button', { class: mode === k ? 'on' : '', tip: tp, onclick: () => { mode = k; localStorage.setItem('hm.rv.mode', k); drawOpts(); } }, t)))),
      h('div', { class: 'row', style: { marginTop: '14px' } }, h('span', { class: 'grow' }, h('b', {}, `오늘 볼 카드 ${d.length}개`), h('span', { class: 'muted' }, ` · 전체 ${p.length}개`)),
        h('button', { class: 'btn', tip: '날짜와 상관없이 전체에서 무작위 20개', disabled: !p.length, onclick: () => run(shuffle(p).slice(0, 20)) }, '미리 복습'),
        h('button', { class: 'btn primary', tip: '오늘 볼 카드를 섞어서 시작', disabled: !d.length, onclick: () => run(shuffle(d)) }, '시작')));
  };
  page.append(opts, area);
  drawOpts();
  $('#main').replaceChildren(page);

  function run(queue) {
    if (mode !== 'card') queue = queue.filter((x) => x.kind === 'notebook');
    if (!queue.length) { area.replaceChildren(h('div', { class: 'sheet empty' }, '받아쓰기·빈칸은 기억한 문장으로만 할 수 있습니다.')); return; }
    let k = 0, right = 0, filled = 0; const total = queue.length;
    const next = () => {
      if (k >= queue.length) {
        area.replaceChildren(h('div', { class: 'sheet empty' }, h('h2', {}, '오늘 복습 끝!'), `${total}장 중 ${right}장을 기억했습니다.`, filled ? ` 복습 칸 ${filled}개를 채웠습니다.` : '',
          h('div', { style: { marginTop: '12px' } }, h('a', { class: 'btn', href: '#/notebook', tip: '기억 노트에서 채운 칸을 봅니다' }, ic('bookmark'), '기억 노트 보기'))));
        refreshNav(); drawOpts(); loadToday(); return;
      }
      const x = queue[k];
      const head = h('div', { class: 'row muted small' }, `${k + 1} / ${queue.length}`, h('span', { class: 'spacer' }), { words: '단어', grammar: '문법' }[x.kind] || (x.title || '문장'));
      const marks = markRow(x, { readonly: true });
      let graded = false;
      const grade = async (g) => {
        if (graded) return; graded = true;
        let r = null;
        try {
          r = await api.post(`/api/${x.kind}/${x.id}/review`, { grade: g });
          Object.assign(x, r.item);
          const o = ARR[x.kind].find((y) => y.id === x.id); if (o) { o.srs = r.item.srs; o.marks = r.item.marks; }
        } catch (e) { toast(e.message, 'err'); }
        if (g === 0) queue.push(x); else right++;
        if (r && r.marked) {
          filled++; marks.paint((x.marks || []).length - 1);
          if (r.full || (r.fresh || []).length) afterMark(r, x);
          await sleep(650);
        }
        k++; next();
      };
      const grades = () => h('div', { class: 'grades' },
        [[0, '다시', '곧 다시'], [1, '어려움', '조금 뒤'], [2, '알맞음', '며칠 뒤'], [3, '쉬움', '한참 뒤']].map(([g, t, s]) => h('button', { class: 'g' + g, tip: `${t} (${g + 1} 키)${g ? ' · 복습 칸 한 칸' : ' · 칸은 그대로'}`, onclick: () => grade(g) }, t, h('small', {}, s))));
      const isG = x.kind === 'grammar';
      const front = x.kind === 'words' ? (x.surface && fold(x.surface) !== fold(x.lemma) ? x.surface : x.lemma) : isG ? (x.example || x.fr) : x.fr;
      const back = () => isG
        ? h('div', { class: 'rv-back' }, h('b', {}, x.ko || x.fr), x.ko ? h('div', { class: 'en', lang: 'fr' }, x.fr) : null, x.explain ? h('div', { class: 'en', style: { marginTop: '8px' } }, x.explain) : null)
        : h('div', { class: 'rv-back' }, x.ko || '(번역 없음)', x.en ? h('div', { class: 'en' }, x.en) : null, x.kind === 'words' && x.example ? h('div', { class: 'en', lang: 'fr', style: { marginTop: '8px', fontFamily: 'var(--fr)' } }, x.example) : null);
      if (mode === 'card') {
        const frontEl = isG && x.example ? h('div', { class: 'rv-front rv-g', lang: 'fr' }, ...hlNodes(x.example, x.span)) : h('div', { class: 'rv-front', lang: 'fr' }, front);
        const card = h('div', { class: 'sheet rv-card' }, head, frontEl,
          isG && x.example && x.span ? h('div', { class: 'muted small' }, '표시한 부분은 어떤 문법일까요?') : null,
          x.kind === 'words' ? h('div', {}, ...genderChips(x)) : null);
        const showBtn = h('button', { class: 'btn primary', style: { alignSelf: 'center' }, tip: '뜻 보기 (Space)', onclick: () => { showBtn.replaceWith(back(), grades()); } }, '뜻 보기');
        card.append(h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn', tip: '프랑스어 듣기', onclick: () => TTS.speak(front) }, ic('volume'), '듣기')), showBtn, marks);
        area.replaceChildren(card); TTS.speak(front);
      } else if (mode === 'dictation') {
        const inp = h('input', { class: 'in dict-in', lang: 'fr', placeholder: '들은 문장을 적고 Enter', autocomplete: 'off', spellcheck: 'false' });
        const res = h('div');
        const card = h('div', { class: 'sheet rv-card' }, head, h('div', { class: 'row', style: { justifyContent: 'center' } },
          h('button', { class: 'btn primary', tip: '문장 듣기', onclick: () => TTS.speak(x.fr) }, ic('play'), '듣기'), h('button', { class: 'btn', tip: '천천히 듣기(0.6배)', onclick: () => TTS.speak(x.fr, { rate: 0.6 }) }, '천천히')), inp, res, marks);
        inp.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' || res.childElementCount) return;
          const d = diffWords(x.fr, inp.value);
          res.replaceChildren(h('div', { class: 'diff', lang: 'fr' }, ...d.parts), h('div', { class: 'muted small', style: { marginTop: '6px' } }, `낱말 ${d.ok}/${d.total} 맞음 · 악센트·대소문자 차이는 맞은 것으로 셈`), back(), grades());
        });
        area.replaceChildren(card); setTimeout(() => { TTS.speak(x.fr); inp.focus(); }, 200);
      } else {
        const toks = tokens(x.fr); const cands = (x.words && x.words.length ? x.words : toks.map((t) => t.t).filter((t) => t.length > 3)).filter(Boolean);
        const target = cands.length ? cands[Math.floor(Math.random() * cands.length)] : toks[0]?.t;
        const at = fold(x.fr).indexOf(fold(target));
        const inp = h('input', { class: 'in', lang: 'fr', style: { fontFamily: 'var(--fr)', fontSize: '18px', width: Math.max(8, target.length + 3) + 'ch' }, autocomplete: 'off', spellcheck: 'false' });
        const res = h('div');
        const sentence = at >= 0 ? h('div', { class: 'rv-front', lang: 'fr', style: { fontSize: '22px' } }, x.fr.slice(0, at), inp, x.fr.slice(at + target.length)) : h('div', { class: 'rv-front' }, x.fr);
        const card = h('div', { class: 'sheet rv-card' }, head, sentence, h('div', { class: 'rv-back' }, x.ko || ''), res, marks);
        inp.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' || res.childElementCount) return;
          const ok = norm(inp.value) === norm(target);
          res.replaceChildren(h('div', { style: { fontSize: '18px', fontWeight: 700, color: ok ? 'var(--ok)' : 'var(--bad)' } }, ok ? '맞았습니다' : '정답: ', ok ? '' : h('span', { lang: 'fr' }, target)), grades());
          TTS.speak(x.fr);
        });
        area.replaceChildren(card); setTimeout(() => inp.focus(), 100);
      }
    };
    const keys = (e) => {
      if (!location.hash.startsWith('#/review')) { document.removeEventListener('keydown', keys); return; }
      if (e.target.closest('input, textarea')) return;
      if (e.key === ' ') { const b = $('.rv-card .btn.primary'); if (b) { e.preventDefault(); b.click(); } }
      if (['1', '2', '3', '4'].includes(e.key)) { const b = $$('.grades button')[+e.key - 1]; if (b) b.click(); }
    };
    document.addEventListener('keydown', keys);
    next();
  }
};
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' -]/g, '').replace(/\s+/g, ' ').trim();
function diffWords(want, got) {
  const A = want.split(/\s+/).filter(Boolean), B = got.split(/\s+/).filter(Boolean);
  const a = A.map(norm), b = B.map(norm);
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const parts = []; let i = 0, j = 0, ok = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { parts.push(h('span', { class: 'ok' }, A[i] + ' ')); ok++; i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { parts.push(h('span', { class: 'bad' }, B[j]), ' '); j++; }
    else { parts.push(h('span', { class: 'miss' }, A[i]), ' '); i++; }
  }
  return { parts, ok, total: n };
}
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- 통계 ----------
PAGES.stats = async () => {
  const st = await api.get('/api/stats');
  const page = h('div', { class: 'page' });
  const t = st.today || {};
  const checkedW = st.words.reduce((s, w) => s + (w.checked || 0), 0);
  const checkedG = Object.values(st.grammar).reduce((s, g) => s + (g.checked || 0), 0);
  page.append(h('h1', { class: 'pt' }, '통계'), h('p', { class: 'lead' }, '지금까지 공부한 양과 공부한 날, 단어별 확인 횟수입니다. ',
    h('a', { href: '#/map', tip: '수준별 문법 가운데 만난 것 · 못 만난 것' }, '학습 지도'), ' · ', h('a', { href: '#/stamps', tip: '받은 도장과 앞으로 받을 도장을 봅니다' }, '도장 보기')));
  page.append(h('div', { class: 'tiles' },
    [[st.streak + '일', '연속 공부'], [(t.check || 0) + '번', '오늘 확인(✓)'], [st.due + '장', '오늘 복습할 카드'], [st.notebook, '기억한 문장'], [st.wordbook, '기억한 단어'], [st.grammarNotes || 0, '기억한 문법'], [(st.full || 0) + '개', '복습 10칸 다 채움'], [checkedW, '단어 확인 합계'], [checkedG, '문법 확인 합계'], [`${st.done}/${st.sentences}`, '완료한 문장'], [st.docs, '읽은 글']]
      .map(([v, k]) => h('div', { class: 'tile' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k)))));

  // 공부한 날(최근 16주)
  const heat = h('div', { class: 'heat' });
  const d0 = new Date(); d0.setDate(d0.getDate() - (7 * 16 - 1) - ((d0.getDay() + 6) % 7));
  for (let k = 0; k < 7 * 17; k++) {
    const d = new Date(d0); d.setDate(d0.getDate() + k); if (d > new Date()) break;
    const key = d.toLocaleDateString('sv-SE'); const day = st.activity[key] || {}; const n = Object.values(day).reduce((a, b) => a + b, 0);
    const lvl = n === 0 ? '' : n < 5 ? 'l1' : n < 15 ? 'l2' : n < 40 ? 'l3' : 'l4';
    heat.append(h('i', { class: lvl, tip: `${key} · ${n ? Object.entries(day).map(([a, b]) => ({ import: '가져오기', translate: '번역', analyze: '분석', check: '확인', save: '저장', review: '복습', done: '완료', read: '읽기', quiz: '문제', recall: '다시 보기', speak: '말하기', test: '시험', feedback: 'AI 피드백' }[a] || a) + ' ' + b).join(', ') : '공부 안 함'}` }));
  }
  page.append(h('h2', {}, '공부한 날 (최근 16주)'), h('div', { class: 'sheet' }, heat));
  statsWords(page, st);
  $('#main').replaceChildren(page);
};

// ---------- 학습 지도(옛 문법 지도) ----------
PAGES.map = async () => {
  const st = await api.get('/api/stats');
  const page = h('div', { class: 'page' });
  const mine = S.settings.level || 'B1';
  page.append(h('h1', { class: 'pt' }, '학습 지도'), h('p', { class: 'lead' }, LX('DELF 수준별 문법과 단어 가운데, 내가 읽은 글에서 만난 것과 아직 못 만난 것을 봅니다.')));

  // 수준별로 만난 문법 · 단어
  const lvKeys0 = ['A1', 'A2', 'B1', 'B2', 'C1'];
  const strip = h('div', { class: 'lvmap' });
  for (const lv of lvKeys0) {
    const items = st.catalog.filter((g) => g.level === lv);
    const met = items.filter((g) => st.grammar[g.key]).length;
    const ws = st.words.filter((w) => w.level === lv || (lv === 'C1' && w.level === 'C2'));
    const wc = ws.filter((w) => w.checked).length;
    const pct = items.length ? Math.round((met / items.length) * 100) : 0;
    strip.append(h('a', { class: 'lvmap-c' + (lv === mine ? ' mine' : ''), href: 'javascript:void 0', tip: `${levelName(lv)} 문법 ${items.length}개 가운데 ${met}개를 글에서 만났습니다. 눌러서 아래 목록으로`, onclick: () => { const el = $(`.gmap .lvl[data-lv="${lv}"]`); if (el) { el.querySelector('.rows').style.display = ''; el.querySelector('.tg').textContent = '접기'; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
      h('b', {}, levelName(lv)), lv === mine ? h('span', { class: 'chip acc' }, '내 수준') : null,
      h('div', { class: 'lvmap-bar' }, h('i', { style: { width: pct + '%' } })),
      h('div', { class: 'lvmap-n' }, '만난 문법 ', h('b', {}, `${met} / ${items.length}`)),
      h('div', { class: 'lvmap-n' }, '분석에 나온 단어 ', h('b', {}, ws.length), ws.length ? ` · 확인 ${wc}` : '')));
  }
  page.append(h('div', { class: 'sheet' }, strip));

  // 문법 지도
  const gmap = h('div', { class: 'gmap' });
  const maxSeen = Math.max(1, ...Object.values(st.grammar).map((g) => g.seen));
  const lvKeys = ['A1', 'A2', 'B1', 'B2', 'C1'];
  for (const lv of lvKeys) {
    const items = st.catalog.filter((g) => g.level === lv);
    const met = items.filter((g) => st.grammar[g.key]).length;
    const mineLv = lv === (S.settings.level || 'B1');
    const rows = h('div', { class: 'rows', style: { display: mineLv ? '' : 'none' } });
    const tg = h('span', { class: 'muted small tg' }, mineLv ? '접기' : '펼치기');
    const hd = h('div', { class: 'hd', style: { cursor: 'pointer' }, tip: '눌러서 펼치기·접기', onclick: () => { const open = rows.style.display === 'none'; rows.style.display = open ? '' : 'none'; tg.textContent = open ? '접기' : '펼치기'; } },
      h('span', { class: 'chip acc' }, levelName(lv)), h('span', { class: 'muted small' }, `만난 문법 ${met}/${items.length}`), mineLv ? h('span', { class: 'chip' }, '내 수준') : null, h('span', { class: 'spacer' }), tg);
    for (const g of items) rows.append(gRow(g, st.grammar[g.key], maxSeen));
    gmap.append(h('div', { class: 'lvl', 'data-lv': lv }, hd, rows));
  }
  const others = Object.values(st.grammar).filter((g) => g.key.startsWith('autre'));
  if (others.length) { const box = h('div', { class: 'lvl' }, h('div', { class: 'hd' }, h('span', { class: 'chip' }, '그 밖의 문법'))); others.forEach((g) => box.append(gRow({ key: g.key, fr: g.fr, ko: g.ko || g.fr, level: g.level }, g, maxSeen))); gmap.append(box); }
  page.append(h('h2', {}, '수준별 문법'), h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: 'color-mix(in srgb, var(--acc) 30%, transparent)' } }), '분석에 나온 횟수'), h('span', {}, h('i', { style: { background: 'var(--ok)' } }), '내가 확인(✓)한 횟수'), h('span', {}, '줄을 누르면 내가 읽은 글 속 예문')),
    h('div', { class: 'sheet' }, gmap));
  $('#main').replaceChildren(page);
};

// 통계: 단어별 횟수
function statsWords(page, st) {
  let sortK = 'checked', dir = -1, onlyChecked = false;
  const q = h('input', { class: 'in grow', placeholder: '낱말·뜻 찾기', type: 'search', tip: '낱말이나 뜻에 든 말로 찾습니다' });
  const tbody = h('tbody');
  const cols = [['lemma', '낱말'], ['pos', '품사'], ['gender', '성'], ['ko', '뜻'], ['level', '수준'], ['seen', '나옴'], ['checked', '확인']];
  const thead = h('thead', {}, h('tr', {}, cols.map(([k, t]) => h('th', { tip: '눌러서 정렬', onclick: () => { if (sortK === k) dir = -dir; else { sortK = k; dir = (k === 'seen' || k === 'checked') ? -1 : 1; } drawW(); } }, t))));
  const drawW = () => {
    const s = q.value.trim().toLowerCase();
    let ws = st.words.filter((w) => (!onlyChecked || w.checked) && (!s || `${w.lemma} ${w.ko} ${w.en}`.toLowerCase().includes(s)));
    ws.sort((a, b) => { const x = a[sortK] ?? '', y = b[sortK] ?? ''; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir; });
    tbody.replaceChildren(...ws.slice(0, 400).map((w) => h('tr', {},
      h('td', {}, h('span', { class: 'frw', lang: 'fr', tip: '발음·활용 보기', onclick: () => openWord(w.lemma, w, { sentence: w.ex?.[0]?.fr }) }, w.lemma)),
      h('td', {}, POS_KO[w.pos] || w.pos || ''), h('td', {}, w.gender === 'm' ? h('span', { class: 'chip m' }, 'm.') : w.gender === 'f' ? h('span', { class: 'chip f' }, 'f.') : ''),
      h('td', {}, w.ko || ''), h('td', {}, w.level || ''), h('td', { class: 'n' }, w.seen), h('td', { class: 'n' }, w.checked ? h('b', {}, w.checked) : '0'))));
    if (!ws.length) tbody.append(h('tr', {}, h('td', { colspan: 7, class: 'muted', style: { textAlign: 'center', padding: '24px' } }, '아직 분석한 낱말이 없습니다. 글에서 [분석하기]를 눌러 보세요.')));
  };
  q.addEventListener('input', drawW);
  page.append(h('h2', {}, '단어별 횟수'), h('div', { class: 'sheet' }, h('div', { class: 'row', style: { marginBottom: '8px' } }, q,
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', onchange: (e) => { onlyChecked = e.target.checked; drawW(); } }), h('i'), '확인한 것만')),
    h('table', { class: 't' }, thead, tbody)));
  drawW();
}
function gRow(g, e, maxSeen) {
  const seen = e?.seen || 0, checked = e?.checked || 0;
  const row = h('div', { class: 'gm-row' + (seen ? '' : ' zero'), tip: seen ? '눌러서 예문 보기' : '아직 읽은 글에서 못 만난 문법' },
    h('div', { class: 'nm' }, g.ko, h('small', { lang: 'fr' }, g.fr)),
    h('div', { class: 'gm-bar' }, h('i', { class: 's', style: { width: (seen / maxSeen) * 100 + '%' } }), h('i', { class: 'c', style: { width: (checked / maxSeen) * 100 + '%' } })),
    h('div', { class: 'nums' }, `${checked} / ${seen}`));
  const wrap = h('div', {}, row);
  row.addEventListener('click', () => {
    const open = wrap.querySelector('.gm-ex'); if (open) { open.remove(); return; }
    if (!e?.ex?.length) return;
    wrap.append(h('div', { class: 'gm-ex' }, e.ex.map((x) => h('div', {}, h('div', { class: 'exs', lang: 'fr' }, x.fr), h('div', { class: 'muted small' }, x.explain || '', ' ', h('a', { href: `#/doc/${x.doc}` }, '글로 가기'))))));
  });
  return wrap;
}

// ---------- 동사 활용 ----------
PAGES.conj = async (arg) => {
  const page = h('div', { class: 'page conj-page' });
  page.append(h('h1', { class: 'pt' }, '동사 활용'), h('p', { class: 'lead' }, `원형이나 활용된 꼴(예: ${LP.conj.ex})을 넣으면 모든 법·시제의 활용을 보여 줍니다. 꼴을 누르면 소리가 납니다.`));
  const inp = h('input', { class: 'in grow', placeholder: LP.conj.hold, lang: 'fr', value: decodeURIComponent(arg || '') , autocomplete: 'off', tip: '원형이나 활용된 꼴을 넣고 Enter — 모든 법 · 시제의 활용을 보여 줍니다' });
  const sug = h('div', { class: 'chips', style: { marginTop: '8px' } });
  const out = h('div', { class: 'sheet', style: { marginTop: '14px' } }, h('div', { class: 'muted' }, '불러오는 중…'));
  page.append(h('div', { class: 'row' }, inp, h('button', { class: 'btn primary', tip: '넣은 동사의 활용표를 봅니다', onclick: () => go() }, ic('search'), '보기')), sug, out);
  $('#main').replaceChildren(page);
  await loadConj();
  const go = () => {
    const v = inp.value.trim(); if (!v) { out.replaceChildren(h('div', { class: 'muted' }, '자주 쓰는 동사: '), ...LP.conj.often.map((x) => h('button', { class: 'btn sm', style: { margin: '4px' }, tip: `${x} 의 활용표 보기`, onclick: () => { inp.value = x; go(); } }, x))); return; }
    history.replaceState(null, '', '#/conj/' + encodeURIComponent(v));
    if (CJ.has(v)) { out.replaceChildren(conjTable(v, '')); return; }
    const c = CJ.lemmatize(v);
    if (c.length) out.replaceChildren(conjPanel(c, v));
    else out.replaceChildren(h('div', { class: 'muted' }, '그런 동사를 찾지 못했습니다. 철자(악센트)를 확인해 주세요.'));
  };
  inp.addEventListener('input', () => { const s = CJ.suggest(inp.value, 10); sug.replaceChildren(...s.map((x) => h('button', { tip: `${x} 의 활용표 보기`, onclick: () => { inp.value = x; go(); } }, x))); });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  go();
};

// ---------- 설정 ----------
PAGES.settings = async () => {
  const s = S.settings;
  const page = h('div', { class: 'page' });
  page.append(h('h1', { class: 'pt' }, '설정'), h('p', { class: 'lead' }, '바꾸는 즉시 적용되고 저장됩니다.'));
  page.append(h('h2', {}, LX('DELF 수준')), h('div', { class: 'sheet' }, levelPicker(s.level, async (k) => { await saveSettings({ level: k }); PAGES.settings(); toast(`수준을 ${levelName(k)}(으)로 바꿨습니다.`); })));
  page.append(...motivSettings(() => PAGES.settings()));   // 하루 목표 · 분위기(today.js)
  page.append(...noteSettings(() => PAGES.settings()));    // 복습 칸 모양 · 하루 한 칸(notes.js)
  page.append(...speakSettings(() => PAGES.settings()));   // v0.6 말하기: 녹음 남기기 · 남겨 둘 날 · 따라 말하기 속도(speak.js)

  const voiceSel = h('select', { class: 'in', tip: '프랑스어 목소리. Edge 의 「Natural」 목소리가 가장 자연스럽습니다', onchange: (e) => { saveSettings({ voice: e.target.value }); TTS.speak(LP.say.voice); } });
  const fillVoices = () => { voiceSel.replaceChildren(h('option', { value: '' }, '자동(가장 좋은 목소리)'), ...TTS.voices.map((v) => h('option', { value: v.name, selected: v.name === s.voice }, `${v.name} (${v.lang})`))); };
  fillVoices(); setTimeout(fillVoices, 600);
  const rate = h('input', { type: 'range', min: 0.5, max: 1.3, step: 0.05, value: s.rate || 0.9, style: { width: '200px' }, tip: '읽기 빠르기',
    oninput: (e) => { rateV.textContent = (+e.target.value).toFixed(2) + '배'; }, onchange: (e) => { saveSettings({ rate: +e.target.value }); TTS.speak(LP.say.rate); } });
  const rateV = h('span', { class: 'muted small' }, (+(s.rate || 0.9)).toFixed(2) + '배');
  page.append(h('h2', {}, '보기 · 소리'), h('div', { class: 'sheet' },
    h('div', { class: 'row' }, h('label', { class: 'switch', tip: '한국어 번역 아래에 영어 번역도 보여 줍니다' }, h('input', { type: 'checkbox', checked: s.showEn, onchange: (e) => saveSettings({ showEn: e.target.checked }) }), h('i'), '번역에 영어도 함께 보기')),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('label', { class: 'switch', tip: '글 읽기 화면에서 분석한 낱말 아래에 색 밑줄을 긋습니다' }, h('input', { type: 'checkbox', checked: s.genderColors, onchange: (e) => saveSettings({ genderColors: e.target.checked }) }), h('i'), '분석한 낱말에 성별 색 밑줄(파랑 남성 · 장밋빛 여성 · 보라 동사)')),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('label', { class: 'switch', tip: '번역을 흐리게 가려 두고, 마우스를 올리면 보이게 합니다' }, h('input', { type: 'checkbox', checked: s.hideTrans, onchange: (e) => saveSettings({ hideTrans: e.target.checked }) }), h('i'), '번역 가리기(기억 훈련)를 기본으로')),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'nw' }, '새로 가져온 글은'),
      h('div', { class: 'seg', id: 'docViewSeg' }, [['clean', '자동 정리 · 문장만 보기', '메뉴·광고·사진 설명·쪽 번호처럼 딸려 온 줄을 자동으로 가려 둡니다. 지우지는 않습니다'], ['raw', '원문 그대로 보기', '가져온 모든 줄을 그대로 둡니다']]
        .map(([v, t, tip]) => h('button', { class: (s.docView || 'clean') === v ? 'on' : '', tip, onclick: async () => { await saveSettings({ docView: v }); PAGES.settings(); } }, t))),
      h('span', { class: 'muted small' }, '이미 있는 글은 그 글 화면에서 바꿉니다.')),
    h('div', { class: 'row', style: { marginTop: '14px' } }, h('span', { class: 'nw' }, '목소리'), voiceSel, h('button', { class: 'btn sm', tip: '지금 고른 목소리와 빠르기로 한 문장을 읽어 봅니다', onclick: () => TTS.speak(LP.say.test) }, ic('play'), '들어 보기')),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'nw' }, '빠르기'), rate, rateV),
    TTS.voices.length ? null : h('div', { class: 'note' }, LX('프랑스어 목소리가 안 보이면: Windows 설정 › 시간 및 언어 › 음성 › 음성 추가에서 「프랑스어(프랑스)」를 설치하거나, Edge 브라우저로 여세요(Natural 목소리 제공).'))));

  const modelSel = h('select', { class: 'in', tip: '번역·분석에 쓸 Claude 모델', onchange: (e) => saveSettings({ model: e.target.value }) },
    [['sonnet', 'Sonnet — 권장(정확·빠름의 균형)'], ['haiku', 'Haiku — 가장 빠름'], ['opus', 'Opus — 가장 꼼꼼(느림)']].map(([v, t]) => h('option', { value: v, selected: v === s.model }, t)));
  page.append(h('h2', {}, 'AI'), h('div', { class: 'sheet' },
    h('div', {}, S.ai ? h('span', { class: 'chip ok' }, '연결됨') : h('span', { class: 'chip', style: { color: 'var(--bad)' } }, '못 찾음'), ' 이 PC 의 Claude Code 로그인으로 번역·분석·글자 읽기를 합니다(API 키 없음). 지금 쓰는 Claude 계정의 사용 한도에서 씁니다.'),
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', {}, '모델'), modelSel),
    h('div', { class: 'note' }, '한 번 번역·분석한 결과는 글에 저장되어, 다시 열 때는 AI 를 부르지 않습니다.')));

  const rfiBox = h('div', { class: 'sheet' }, h('div', { class: 'muted small', style: { marginBottom: '8px' } }, LX('[프랑스 기사 보기]에서 수준별로 여는 RFI 주소입니다. RFI 에서 수준으로 거른 화면의 주소를 붙여 두세요.')));
  for (const k of Object.keys(LEVELS)) {
    const inp = h('input', { class: 'in grow', value: s.rfi?.[k] || '', tip: 'RFI 에서 이 수준으로 거른 화면의 주소', onchange: (e) => { if (/^https?:\/\//.test(e.target.value.trim())) saveSettings({ rfi: { [k]: e.target.value.trim() } }).then(() => toast(levelName(k) + ' 주소 저장')); } });
    rfiBox.append(h('div', { class: 'row', style: { marginTop: '6px' } }, h('b', { style: { width: '56px' } }, levelName(k)), inp));
  }
  if (LP.rfi) page.append(h('h2', {}, 'RFI 주소'), rfiBox);
  page.append(h('h2', {}, '오른쪽 칸 · 다시 볼 날'), h('div', { class: 'sheet' }, railPanel()));   // rail.js

  page.append(h('h2', {}, '자료'), h('div', { class: 'sheet' },
    h('div', { class: 'small' }, '공부 기록이 저장되는 곳: ', h('code', {}, S.dataDir)),
    h('div', { class: 'row', style: { marginTop: '10px' } },
      h('a', { class: 'btn', href: '#/backup', tip: '공부 기록 · 기억 노트 · 설정을 파일로 남기고, 그 파일로 다시 불러옵니다' }, ic('archive'), '백업 · 불러오기'),
      h('button', { class: 'btn danger', tip: '이 PC 의 「한 문장씩」 서버를 끕니다. 다시 쓰려면 실행.bat', onclick: async () => { if (!confirm('프로그램 서버를 끌까요? 다시 쓰려면 실행.bat 을 누르세요.')) return; try { await api.post('/api/shutdown'); } catch { /* 꺼짐 */ } $('#main').replaceChildren(h('div', { class: 'page empty' }, '꺼졌습니다. 이 창을 닫아도 됩니다.')); } }, ic('power'), '프로그램 끄기')),
    h('div', { class: 'muted small', style: { marginTop: '10px' } }, `한 문장씩 v${S.version} · ${LP.conj.credit} · 원어민 녹음: 위키낱말사전·Lingua Libre(CC) · 배경 그림: 위키미디어 공용의 자유 이용 사진을 바꾼 것`)));
  $('#main').replaceChildren(page);
};
