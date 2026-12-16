/* 한 문장씩 v0.3 — 공부를 이어 가게 돕는 화면: 분위기(색) · 오늘 · 도장 · 축하
   숫자는 모두 실제 기록(끝낸 문장·확인한 단어·복습)에서 온다. 꾸민 점수는 없다.
   색 분위기(TONES · lookVars · applyLook)는 look.js 에 있다. */
'use strict';

const SVGNS = 'http://www.w3.org/2000/svg';
const escXml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 고리(오늘 목표) ----------
function ringSvg(pct, sw = 8) {
  const r = 50 - sw / 2 - 1; const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct || 0));
  const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'ringsvg');
  s.innerHTML = `<circle class="trk" cx="50" cy="50" r="${r}" stroke-width="${sw}"/>`
    + `<circle class="val" cx="50" cy="50" r="${r}" stroke="url(#gw)" stroke-width="${sw}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${c.toFixed(2)}" style="opacity:${p > 0 ? 1 : 0}"/>`;
  requestAnimationFrame(() => requestAnimationFrame(() => { const v = s.querySelector('.val'); if (v) v.style.strokeDashoffset = (c * (1 - p)).toFixed(2); }));
  return s;
}
function countUp(el, to, ms = 650) {
  to = Number(to) || 0;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || to <= 0) { el.textContent = String(to); return; }
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms); el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---------- 오늘 상태 · 옆 메뉴의 작은 고리 ----------
async function loadToday() {
  try {
    S.today = await api.get('/api/today'); S.due = S.today.due; S.streak = S.today.streak;
    freshStamps(S.today.stamps && S.today.stamps.fresh);
  } catch { /* 앞의 값 그대로 */ }
  paintSide();
  return S.today;
}
// 방금 받은 도장(예: 분석으로 문법 10가지를 만남)은 어느 화면에서든 한 번 알린다
function freshStamps(fresh) {
  if (!fresh || !fresh.length) return;
  const top = fresh[fresh.length - 1];
  celebrate(fresh.length > 1
    ? { fr: LC === 'es' ? '¡Sellos nuevos!' : 'Nouveaux tampons !', title: `도장 ${fresh.length}개를 받았습니다`, sub: fresh.map((c) => c.name).join(' · '), stamp: top, ms: 4200 }
    : { fr: LP.cheer.stamp, title: top.name, sub: '새 도장을 받았습니다', stamp: top });
}
function paintSide(pulse) {
  const t = S.today; const box = $('#sideToday'); if (!box || !t) return;
  const hit = t.doneToday >= t.goal;
  box.classList.toggle('hit', hit);
  box.replaceChildren(h('span', { class: 'mini-ring' }, ringSvg(t.doneToday / t.goal, 13)),
    h('span', { class: 'st-txt' }, h('b', {}, `오늘 ${t.doneToday} / ${t.goal}`), h('small', {}, t.streak ? `연속 ${t.streak}일` : '오늘 시작해 보세요')));
  box.dataset.tip = hit ? `오늘 목표 ${t.goal}문장을 채웠습니다. 눌러서 오늘 화면으로` : `오늘 끝낸 문장 ${t.doneToday}개 · 목표 ${t.goal}개. 눌러서 오늘 화면으로`;
  if (pulse) { box.classList.remove('pulse'); void box.offsetWidth; box.classList.add('pulse'); }
  const b = $('#nav a[href="#/review"]');
  if (b) { b.querySelector('.badge')?.remove(); if (t.due) b.append(h('span', { class: 'badge', tip: '오늘 복습할 카드 수' }, t.due)); }
}

// ---------- 도장(프랑스 우체국 소인 모양) ----------
const STAMP_UNIT = { sent: '문장', streak: '일 연속', text: '편 완독', word: '단어', gram: '문법', review: '복습', memo: '기억', quiz: '문제', full: '10칸 채움' };
const STAMP_GROUP = { sent: '끝낸 문장', streak: '연속 공부', text: '끝까지 읽은 글', word: '확인한 단어', gram: '글에서 만난 문법', review: '복습 카드', memo: '기억한 문장·단어·문법', full: '복습 10칸을 다 채운 것', quiz: '이해 문제' };
let stampSeq = 0;
function stampEl(c, animate) {
  const earned = !!c.date; const id = 'stp' + (stampSeq++);
  let hsh = 0; for (const ch of c.key) hsh = (hsh * 31 + ch.charCodeAt(0)) % 997;
  const rot = earned ? (hsh % 15) - 7 : 0;
  const pct = earned ? 1 : Math.max(0, Math.min(1, (c.have || 0) / c.need));
  const num = c.need >= 1000 ? String(c.need).replace(/(\d)(\d{3})$/, '$1 $2') : String(c.need);
  const fs = num.length <= 2 ? 27 : num.length === 3 ? 23 : 17;
  const date = earned ? `${c.date.slice(8, 10)}.${c.date.slice(5, 7)}.${c.date.slice(2, 4)}` : '';
  const R = 2 * Math.PI * 56;
  const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 120 120');
  s.setAttribute('class', `stamp g-${c.group} ${earned ? 'earned' : 'locked'}${animate ? ' thunk' : ''}`);
  s.style.setProperty('--rot', rot + 'deg');
  s.innerHTML = `<defs><path id="${id}a" d="M 15 60 A 45 45 0 0 1 105 60"/><path id="${id}b" d="M 12.5 60 A 47.5 47.5 0 0 0 107.5 60"/></defs>
<g class="body"><circle class="o o1" cx="60" cy="60" r="56"/><circle class="o o2" cx="60" cy="60" r="36.5"/>
${earned || pct <= 0 ? '' : `<circle class="prog" cx="60" cy="60" r="56" stroke-dasharray="${R.toFixed(1)}" stroke-dashoffset="${(R * (1 - pct)).toFixed(1)}" transform="rotate(-90 60 60)"/>`}
<text class="arc"><textPath href="#${id}a" startOffset="50%" text-anchor="middle">${LP.arc}</textPath></text>
<text class="arc"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${escXml(String(c.fr || '').toUpperCase())}</textPath></text>
<text class="n" x="60" y="${earned ? 61 : 65}" text-anchor="middle" font-size="${fs}">${num}</text>
<text class="u" x="60" y="${earned ? 72 : 77}" text-anchor="middle">${escXml(STAMP_UNIT[c.group] || '')}</text>
${earned ? `<text class="d" x="60" y="83.5" text-anchor="middle">${date}</text>` : ''}</g>`;
  return s;
}
function stampTile(c, animate) {
  const earned = !!c.date; const have = c.have || 0;
  const left = Math.max(0, c.need - have);
  const when = earned ? `${+c.date.slice(5, 7)}월 ${+c.date.slice(8, 10)}일` : '';
  const tip = earned ? `${c.name} — ${when}에 받음`
    : c.group === 'streak' ? `${c.name} — 지금까지 가장 길게 ${have}일 · ${c.need}일을 이으면 찍힙니다`
      : `${c.name} — 지금 ${have}${c.unit} · ${c.need}${c.unit}에서 찍힙니다`;
  return h('div', { class: 'stp' + (earned ? '' : ' no'), tip }, stampEl(c, animate),
    h('div', { class: 'sn' }, c.name), h('div', { class: 'sd' }, earned ? when : `앞으로 ${left}${c.unit}`));
}

// ---------- 축하(목표 달성 · 글 완독 · 새 도장) ----------
const celeQ = []; let celeOn = false;
function celebrate(o) {
  if (S.settings.celebrate === false) { toast([o.title, o.sub].filter(Boolean).join(' — '), '', 4200); return; }
  celeQ.push(o); if (!celeOn) nextCele();
}
function nextCele() {
  const o = celeQ.shift(); if (!o) { celeOn = false; return; }
  celeOn = true;
  const card = h('div', { class: 'card', tip: '눌러서 닫기' }, o.stamp ? h('div', { class: 'cstamp' }, stampEl(o.stamp, true)) : null,
    h('div', { class: 'kk', lang: 'fr' }, o.fr || LP.cheer.bravo), h('div', { class: 'ct' }, o.title), o.sub ? h('div', { class: 'cs' }, o.sub) : null);
  const wrap = h('div', { id: 'cele' }, card);
  document.body.append(wrap);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) confetti(o.big ? 150 : 80);
  let closed = false;
  const close = () => { if (closed) return; closed = true; wrap.classList.add('out'); setTimeout(() => { wrap.remove(); nextCele(); }, 300); };
  card.addEventListener('click', close);
  setTimeout(close, o.ms || 3000);
}
function confetti(n = 90) {
  $('#confetti')?.remove();
  const cv = h('canvas', { id: 'confetti' }); document.body.append(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
  const cs = getComputedStyle(document.documentElement);
  const cols = ['--w1', '--w2', '--acc', '--f', '--ok'].map((k) => cs.getPropertyValue(k).trim()).filter(Boolean);
  const ps = Array.from({ length: n }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.22, y: H * 0.46, vx: (Math.random() - 0.5) * 17 * dpr, vy: (-7 - Math.random() * 13) * dpr,
    w: (5 + Math.random() * 6) * dpr, hh: (7 + Math.random() * 9) * dpr, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.42,
    c: cols[Math.floor(Math.random() * cols.length)] || '#888', dot: Math.random() < 0.28,
  }));
  const ctx = cv.getContext('2d'); const t0 = performance.now();
  const step = (t) => {
    const k = (t - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.42 * dpr; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - k / 2.3); ctx.fillStyle = p.c;
      if (p.dot) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.29); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.hh / 2, p.w, p.hh);
      ctx.restore();
    }
    if (k < 2.4 && cv.isConnected) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

// 문장을 체크한 직후: 옆 고리 갱신 · 목표 달성 · 글 완독 · 새 도장
function afterDone(r, checked, allDone) {
  if (!r || r.doneToday === undefined) return;
  S.today = Object.assign(S.today || { streak: S.streak, due: S.due }, { doneToday: r.doneToday, goal: r.goal });
  if (checked && !S.today.streak) S.today.streak = 1;
  paintSide(checked);
  if (!checked) { if (!allDone) $('.finish')?.remove(); return; }
  if (allDone) paintFinish();
  const goalHit = r.doneToday === r.goal; const fresh = r.fresh || [];
  if (!(allDone || goalHit || fresh.length)) return;
  const extra = [];
  if (allDone && goalHit) extra.push(`오늘 목표 ${r.goal}문장도 채웠습니다`);
  fresh.forEach((c) => extra.push(`새 도장 「${c.name}」`));
  if (allDone) celebrate({ fr: LP.cheer.done, title: '글을 끝까지 읽었습니다', sub: extra.join(' · '), stamp: fresh[0], big: true, ms: 3600 });
  else if (goalHit) celebrate({ fr: LP.cheer.goal, title: `오늘 목표 ${r.goal}문장을 채웠습니다`, sub: extra.join(' · ') || '내일도 한 문장씩.', stamp: fresh[0], big: true, ms: 3400 });
  else celebrate({ fr: LP.cheer.stamp, title: fresh[0].name, sub: fresh.length > 1 ? `도장 ${fresh.length}개를 새로 받았습니다` : '새 도장을 받았습니다', stamp: fresh[0] });
}
function finishCard(doc) {
  const ss = doc.sentences;
  const words = ss.reduce((a, s) => a + ((s.an?.words || []).filter((w) => w.checked).length), 0);
  const gram = ss.reduce((a, s) => a + ((s.an?.grammar || []).filter((g) => g.checked).length), 0);
  const kept = ss.filter((s) => S.notebookFr.has(s.fr)).length;
  return h('div', { class: 'finish' },
    h('div', { class: 'fk', lang: 'fr' }, LP.cheer.done), h('div', { class: 'ft' }, '이 글을 끝까지 읽었습니다'),
    h('div', { class: 'fs' }, h('span', {}, h('b', {}, ss.length), ' 문장'), words ? h('span', {}, h('b', {}, words), ' 확인한 단어') : null, gram ? h('span', {}, h('b', {}, gram), ' 확인한 문법') : null, kept ? h('span', {}, h('b', {}, kept), ' 기억한 문장') : null),
    h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '16px' } },
      h('a', { class: 'btn primary', href: '#/articles', tip: '오늘의 추천 5편에서 다음 글을 고릅니다' }, ic('arrow'), '다음 글 고르기'),
      kept ? h('a', { class: 'btn', href: '#/review', tip: '기억한 문장을 복습 카드로 봅니다' }, ic('review'), '기억한 문장 복습') : null,
      h('a', { class: 'btn ghost', href: '#/today', tip: '오늘 목표와 이번 주 흐름을 봅니다' }, '오늘 화면')));
}
function paintFinish() {
  if ($('.finish') || !S.doc) return;
  const list = $('.sents'); if (list) { list.after(finishCard(S.doc)); $('.done-hint')?.remove(); }
}

// ---------- 오늘 ----------
function todayMsg(t) {
  const d = t.doneToday, g = t.goal, a = t.today || {};
  if (t.allDone) return `오늘 할 일을 모두 마쳤습니다. 끝낸 문장 ${d}개.`;
  if (d >= g) return `오늘 목표를 채웠습니다. 끝낸 문장 ${d}개.`;
  if (d > 0) return `오늘 ${d}문장을 끝냈습니다. 목표까지 ${g - d}문장 남았습니다.`;
  if (t.studiedToday) {
    const n = (a.analyze || 0) + (a.translate || 0);
    return `${n ? `오늘 ${n}문장을 번역·분석했습니다. ` : '오늘 공부를 시작했습니다. '}다 본 문장의 왼쪽 네모를 체크하면 목표에 쌓입니다.`;
  }
  if (t.streak > 0) return `어제까지 ${t.streak}일을 이어 왔습니다. 오늘 한 문장만 끝내도 이어집니다.`;
  if (t.totals.docs > 0) return '다시 시작하기 좋은 날입니다. 한 문장부터.';
  return '첫 글을 골라 한 문장만 끝내 보세요.';
}
PAGES.today = async () => {
  const main = $('#main');
  const t = await loadToday();
  if (!t) { main.replaceChildren(h('div', { class: 'page empty' }, '오늘 화면을 불러오지 못했습니다. 실행.bat 으로 다시 켜 주세요.')); return; }
  const lv = t.level; const page = h('div', { class: 'page today' });
  const hr = new Date().getHours();
  const hello = LP.hello[hr < 5 ? 0 : hr < 12 ? 1 : hr < 18 ? 2 : 3];
  const now = new Date();
  const hit = t.doneToday >= t.goal;

  // 인사 + 오늘 목표 고리
  const num = h('div', { class: 'num' }, '0');
  const ring = h('div', { class: 'ring' + (hit ? ' hit' : ''), tip: `오늘 끝낸 문장 ${t.doneToday}개 · 목표 ${t.goal}개 (문장 왼쪽 네모를 체크한 수)` },
    ringSvg(t.doneToday / t.goal, 8), h('div', { class: 'mid' }, num, h('div', { class: 'of' }, `/ ${t.goal} 문장`)));
  countUp(num, t.doneToday);
  const goalMenu = h('div', { class: 'seg goal-menu', hidden: true }, [5, 10, 15, 20, 30].map((n) => h('button', { class: n === t.goal ? 'on' : '', tip: `하루에 ${n}문장 끝내기`, onclick: async () => { await saveSettings({ goal: n }); toast(`오늘 목표를 ${n}문장으로 바꿨습니다.`); PAGES.today(); } }, String(n))));
  const goalBtn = h('button', { class: 'goal-btn', tip: '하루 목표(끝낼 문장 수)를 바꿉니다', onclick: () => { goalMenu.hidden = !goalMenu.hidden; } }, `하루 목표 ${t.goal}문장`, ic('settings'));
  page.append(h('div', { class: 'td-top' },
    h('div', {}, h('div', { class: 'td-hello', lang: 'fr', tip: hello[1] + LX(' (프랑스어)') }, hello[0]),
      h('h1', { class: 'td-date' }, `${now.getMonth() + 1}월 ${now.getDate()}일 ${t.dow}요일`), h('p', { class: 'td-msg' }, todayMsg(t))),
    h('div', { class: 'ring-col' }, ring, goalBtn, goalMenu)));

  // 지금 할 것 하나
  const hero = h('div', { class: 'hero' });
  if (t.resume) {
    const r = t.resume; const pct = Math.round((r.done / r.n) * 100);
    hero.append(h('div', { class: 'hero-k' }, r.done ? '이어서 읽기' : '읽던 글'),
      h('div', { class: 'hero-t', lang: 'fr' }, r.title),
      h('div', { class: 'hero-m' }, h('span', { class: 'chip lv' }, levelName(r.level)), r.site ? h('span', {}, r.site.replace(/^www\./, '')) : null,
        h('span', {}, `${r.done} / ${r.n} 문장 끝냄`), h('span', { tip: '마지막으로 공부한 때' }, whenText(r.last))),
      h('div', { class: 'hero-bar', tip: `완료 ${pct}%` }, h('i', { style: { width: pct + '%' } })),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary xl', href: `#/doc/${r.id}/${r.at}`, tip: '마지막으로 보던 문장(없으면 아직 체크 안 한 첫 문장)으로 갑니다' }, (r.no || r.at + 1) > 1 ? `${r.no || r.at + 1}번 문장부터 이어서` : (r.done ? '이어서 읽기' : '읽기 시작'), ic('arrow')),
        h('a', { class: 'btn ghost', href: '#/articles', tip: '오늘의 추천 5편과 이전 학습 자료' }, '다른 글 고르기')));
  } else if (t.due > 0) {
    hero.append(h('div', { class: 'hero-k' }, '복습할 시간'), h('div', { class: 'hero-t' }, `오늘 볼 카드 ${t.due}장`),
      h('div', { class: 'hero-m' }, h('span', {}, '기억한 문장과 단어를 잊기 전에 다시 봅니다')),
      h('div', { class: 'row', style: { marginTop: '18px' } }, h('a', { class: 'btn primary xl', href: '#/review', tip: '카드 · 받아쓰기 · 빈칸으로 복습' }, '복습 시작', ic('arrow')),
        h('a', { class: 'btn ghost', href: '#/articles', tip: '오늘의 추천 5편' }, '새 글 고르기')));
  } else {
    const ttl = h('div', { class: 'hero-t' }, t.totals.docs ? '새 글을 시작해 볼까요' : '첫 글을 골라 보세요');
    const sub = h('div', { class: 'hero-m' }, h('span', {}, LX(`DELF ${levelName(lv)} 에 맞춘 오늘의 추천 5편이 준비되어 있습니다`)));
    hero.append(h('div', { class: 'hero-k' }, '새 글 시작'), ttl, sub,
      h('div', { class: 'row', style: { marginTop: '18px' } }, h('a', { class: 'btn primary xl', href: '#/articles', tip: '수준에 맞는 추천 글 5편을 봅니다' }, '오늘의 추천 보기', ic('arrow')),
        h('a', { class: 'btn ghost', href: '#/import', tip: '붙여넣기 · 사진 · 화면 캡처 · 파일 · 주소' }, '내 글 가져오기')));
  }
  page.append(hero);

  // 오늘 할 일 + 이번 주
  const todo = h('div', { class: 'panel' }, h('h2', {}, '오늘 할 일'));
  for (const x of t.todo) {
    const pct = Math.round((Math.min(x.have, x.need) / x.need) * 100);
    todo.append(h('a', { class: 'todo-row' + (x.ok ? ' ok' : ''), href: x.href, tip: x.ok ? '마쳤습니다' : { sentences: '읽던 글로 가서 다 본 문장을 체크합니다', review: '복습 화면으로 갑니다', save: '글을 읽다가 문장 · 단어 · 문법 오른쪽의 책갈피(기억하기)를 누릅니다' }[x.key] },
      h('span', { class: 'tk' }, x.ok ? ic('check') : null), h('span', { class: 'lb' }, x.label), h('span', { class: 'ct' }, `${x.have} / ${x.need}`),
      h('span', { class: 'tb' }, h('i', { style: { width: pct + '%' } }))));
  }
  const week = h('div', { class: 'week' });
  for (const w of t.week) {
    const ratio = Math.min(1, w.done / t.goal);
    const md = `${+w.date.slice(5, 7)}월 ${+w.date.slice(8, 10)}일(${w.dow})`;
    const tip = w.future ? md : `${md} · 끝낸 문장 ${w.done}개${w.hit ? ' · 목표 달성' : ''}${w.n && !w.done ? ' · 공부는 했지만 체크한 문장 없음' : ''}${!w.n ? ' · 쉰 날' : ''}`;
    week.append(h('div', { class: 'wd' + (w.today ? ' today' : '') + (w.future ? ' future' : '') + (w.hit ? ' hit' : '') + (w.n && !w.done ? ' act' : ''), tip },
      h('span', { class: 'col' }, h('i', { style: { height: (w.done ? Math.max(12, ratio * 100) : 0) + '%' } })), h('span', { class: 'dl' }, w.dow)));
  }
  const weekBox = h('div', { class: 'panel' }, h('h2', {}, '이번 주'), week,
    h('div', { class: 'week-foot' },
      t.streak ? h('span', { tip: '하루에 하나라도 공부하면 이어집니다' }, h('b', {}, t.streak), '일 연속')
        : h('span', { class: 'muted', tip: '하루에 하나라도 공부하면 이어집니다' }, '오늘 한 문장이면 1일째가 됩니다'),
      t.best > t.streak ? h('span', { class: 'muted small', tip: '지금까지 가장 길게 이어진 날 수' }, `가장 길게 ${t.best}일`) : null));
  page.append(h('div', { class: 'td-cols' }, todo, weekBox));
  page.append(delfTodayCard());   // v0.6 DELF 준비: 영역별 점수 · 강화할 것(delf.js)

  // 수준까지: 실제로 쌓인 것
  const T = t.totals; const nextOf = (g) => t.stamps.next.find((c) => c.group === g);
  const meter = (value, unit, label, pct, note, tip) => { const v = h('span', {}, '0'); countUp(v, value); return h('div', { class: 'meter', tip }, h('div', { class: 'mv' }, v, h('small', {}, unit)), h('div', { class: 'ml' }, label), h('div', { class: 'mb' }, h('i', { style: { width: Math.round(Math.min(1, pct) * 100) + '%' } })), h('div', { class: 'mn' }, note)); };
  const nw = nextOf('word'), nt = nextOf('text');
  page.append(h('div', { class: 'panel path' },
    h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, LX(`DELF ${levelName(lv)} 를 향해`)), h('span', { class: 'spacer' }), h('a', { class: 'small', href: '#/map', tip: '수준별 문법 가운데 글에서 만난 것 · 아직 못 만난 것' }, '학습 지도'), h('a', { class: 'small', href: '#/stats', tip: '공부한 날과 단어별 확인 횟수' }, '통계')),
    h('div', { class: 'meters' },
      meter(T.grammarMet, `/ ${T.grammarTotal}가지`, `${levelName(lv)} 문법 가운데 글에서 만난 것`, T.grammarTotal ? T.grammarMet / T.grammarTotal : 0, T.grammarTotal - T.grammarMet > 0 ? `아직 못 만난 문법 ${T.grammarTotal - T.grammarMet}가지` : '모두 만났습니다', `분석에 한 번이라도 나온 ${levelName(lv)} 문법 수 (문법 목록 ${T.grammarTotal}가지 중)`),
      meter(T.checkedWords, '개', '확인(✓)한 단어', nw ? T.checkedWords / nw.need : 1, nw ? `다음 도장 ${nw.need}개까지 ${nw.need - T.checkedWords}개` : '단어 도장을 모두 받았습니다', '분석에서 ✓ 체크한 서로 다른 단어 수'),
      meter(T.finished, '편', '끝까지 읽은 글', nt ? T.finished / nt.need : 1, nt ? `다음 도장 ${nt.need}편까지 ${nt.need - T.finished}편` : '글 도장을 모두 받았습니다', '모든 문장을 체크한 글 수'))));

  // 도장
  const st = t.stamps; const shown = st.earned.slice(0, 4); const nx = st.next.slice(0, Math.max(1, 5 - shown.length));
  page.append(h('div', { class: 'panel' },
    h('div', { class: 'row' }, h('h2', { style: { margin: 0 } }, '도장'), h('span', { class: 'muted small' }, `받은 도장 ${st.earned.length} / ${st.total}개`), h('span', { class: 'spacer' }),
      h('a', { class: 'small', href: '#/stamps', tip: '받은 도장과 앞으로 받을 도장을 모두 봅니다' }, '모두 보기')),
    h('div', { class: 'stamp-row' }, ...shown.map((c) => stampTile(c)), ...nx.map((c) => stampTile(c))),
    st.earned.length ? null : h('div', { class: 'muted small', style: { marginTop: '10px' } }, '기록이 쌓이면 저절로 찍힙니다. 가장 가까운 도장부터 보입니다.')));

  main.replaceChildren(page);
  // 읽던 글이 없으면 추천 첫 글 제목을 살짝 보여 준다(추천은 하루 동안 기억되어 있음)
  if (!t.resume && !t.due) {
    api.post('/api/feeds', { level: lv }).then((r) => {
      const it = (r.items || []).find((x) => !x.doc); const sub = $('.hero .hero-m'); if (!it || !sub || !location.hash.startsWith('#/today')) return;
      sub.replaceChildren(h('span', {}, '오늘의 추천 · '), h('span', { lang: 'fr', style: { fontFamily: 'var(--fr)', color: 'var(--ink2)' } }, `${it.source} — ${it.title}`));
    }).catch(() => {});
  }
};

// ---------- 도장 모음 ----------
PAGES.stamps = async () => {
  const t = await loadToday();
  const page = h('div', { class: 'page' });
  if (!t) { $('#main').replaceChildren(h('div', { class: 'page empty' }, '불러오지 못했습니다.')); return; }
  const st = t.stamps;
  page.append(h('h1', { class: 'pt' }, '도장'), h('p', { class: 'lead' }, `받은 도장 ${st.earned.length} / ${st.total}개. 끝낸 문장·연속 공부·확인한 단어 같은 실제 기록이 쌓이면 저절로 찍힙니다.`));
  for (const g of Object.keys(STAMP_GROUP)) {
    const cards = st.all.filter((c) => c.group === g); if (!cards.length) continue;
    const have = cards[0].have ?? 0;
    page.append(h('h2', {}, STAMP_GROUP[g], h('span', { class: 'muted small', style: { marginLeft: '10px', fontWeight: 500 } }, g === 'streak' ? `가장 길게 ${have}일` : `지금 ${have}`)),
      h('div', { class: 'sheet stamp-grid' }, ...cards.map((c) => stampTile(c))));
  }
  $('#main').replaceChildren(page);
};

// 배경 그림(언어마다 다른 상징): 켜고 끄기 · 진하기. 움직이는 대로 바로 보인다
function landRow(look) {
  const on = look.land !== false; const s0 = typeof look.landS === 'number' ? look.landS : 55;
  const v = h('span', { class: 'muted small', style: { width: '3em' } }, String(s0));
  return h('div', { class: 'row', style: { marginTop: '14px' } },
    h('label', { class: 'switch', tip: `배우는 언어를 나타내는 그림(지금: ${LP.land})을 화면 바탕에 옅게 둡니다` }, h('input', { type: 'checkbox', id: 'landOn', checked: on, onchange: (e) => saveSettings({ look: { land: e.target.checked } }) }), h('i'), '언어 배경 그림'),
    h('span', { class: 'muted small' }, '옅게'),
    h('input', { type: 'range', id: 'landS', min: 10, max: 100, step: 5, value: s0, style: { width: '180px' }, tip: '배경 그림의 진하기. 글이 잘 읽히는 만큼만 올리세요',
      oninput: (e) => { v.textContent = e.target.value; applyLook(Object.assign({}, S.settings.look || look, { landS: +e.target.value })); }, onchange: (e) => saveSettings({ look: { landS: +e.target.value } }) }),
    h('span', { class: 'muted small' }, '진하게'), v);
}

// ---------- 설정: 오늘 목표 · 분위기 ----------
function motivSettings(rerender) {
  const s = S.settings; const look = Object.assign({ tone: 'aube', strength: 55, mode: 'light' }, s.look || {});
  const out = [];
  // 하루 목표
  const custom = h('input', { class: 'in', type: 'number', min: 1, max: 200, value: s.goal || 10, style: { width: '84px' }, tip: '직접 넣기(1~200문장)', onchange: async (e) => { const n = Math.max(1, Math.min(200, parseInt(e.target.value, 10) || 10)); await saveSettings({ goal: n }); loadToday(); rerender(); } });
  out.push(h('h2', {}, '하루 목표'), h('div', { class: 'sheet' },
    h('div', { class: 'row' }, h('div', { class: 'seg' }, [5, 10, 15, 20, 30].map((n) => h('button', { class: n === (s.goal || 10) ? 'on' : '', tip: `하루에 ${n}문장 끝내기`, onclick: async () => { await saveSettings({ goal: n }); loadToday(); rerender(); } }, `${n}문장`))), custom),
    h('div', { class: 'note' }, '글을 읽다가 다 본 문장의 왼쪽 네모(또는 X 키)를 체크하면 「끝낸 문장」으로 셉니다. 무리하지 않는 숫자가 오래갑니다.')));
  // 분위기
  const tones = h('div', { class: 'tones' });
  const paint = (lk) => applyLook(lk);
  for (const [k, t] of Object.entries(TONES)) {
    const v = lookVars({ tone: k, strength: look.strength, mode: look.mode });
    const pv = h('span', { class: 'pv', style: { background: `radial-gradient(120% 130% at 0% 0%, ${v['--glow1']}, transparent 62%), radial-gradient(120% 130% at 100% 0%, ${v['--glow2']}, transparent 62%), ${v['--bg']}` } },
      h('i', { style: { background: `linear-gradient(90deg, ${v['--w1']}, ${v['--w2']})` } }), h('b', { style: { background: v['--acc'] } }));
    tones.append(h('button', { class: 'tone' + (k === look.tone ? ' on' : ''), tip: `${t.name} — ${t.desc}. 올려 두면 미리 보기, 누르면 정함`,
      onmouseenter: () => paint(Object.assign({}, look, { tone: k })), onmouseleave: () => paint(S.settings.look || look),
      onclick: async () => { await saveSettings({ look: { tone: k } }); rerender(); } }, pv, h('span', { class: 'nm' }, t.name, h('small', {}, t.desc))));
  }
  const sv = h('span', { class: 'muted small', style: { width: '3em' } }, String(look.strength));
  const strength = h('input', { type: 'range', min: 0, max: 100, step: 5, value: look.strength, style: { width: '220px' }, tip: '색 강도 — 왼쪽은 거의 무채색, 오른쪽은 또렷하게. 움직이는 대로 바로 보입니다',
    oninput: (e) => { sv.textContent = e.target.value; paint(Object.assign({}, S.settings.look || look, { strength: +e.target.value })); }, onchange: (e) => saveSettings({ look: { strength: +e.target.value } }).then(rerender) });
  const mode = h('div', { class: 'seg' }, [['light', '밝게'], ['dark', '어둡게']].map(([k, n]) => h('button', { class: k === look.mode ? 'on' : '', tip: k === 'dark' ? '어두운 바탕(밤에 눈이 편함)' : '밝은 바탕', onclick: async () => { await saveSettings({ look: { mode: k } }); rerender(); } }, n)));
  out.push(h('h2', {}, '분위기'), h('div', { class: 'sheet' }, tones,
    h('div', { class: 'row', style: { marginTop: '16px' } }, h('span', { class: 'nw' }, '색 강도'), h('span', { class: 'muted small' }, '은은하게'), strength, h('span', { class: 'muted small' }, '또렷하게'), sv, h('span', { class: 'spacer' }), mode),
    landRow(look),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      h('label', { class: 'switch', tip: '목표를 채우거나 글을 끝까지 읽거나 새 도장을 받았을 때 색종이와 축하 카드를 보여 줍니다. 끄면 아래쪽 알림 한 줄만' }, h('input', { type: 'checkbox', checked: s.celebrate !== false, onchange: (e) => saveSettings({ celebrate: e.target.checked }) }), h('i'), '축하 효과'),
      h('button', { class: 'btn sm', tip: '축하 효과가 어떻게 보이는지 한 번 띄워 봅니다(기록에는 남지 않음)', onclick: () => celebrate({ fr: LP.cheer.goal, title: `오늘 목표 ${s.goal || 10}문장을 채웠습니다`, sub: '미리 보기입니다', stamp: { key: 's10', group: 'sent', need: 10, name: '문장 10개 끝냄', fr: LC === 'es' ? 'Diez frases' : 'Dix phrases', date: todayStr() }, big: true }) }, ic('sparkle'), '미리 보기'))));
  return out;
}
