/* 한 문장씩 v0.3 — 분위기(색). 화면 짜임과 따로이고, 설정에서 바로 바꿔 비교한다.
   <head> 에서 먼저 읽어, 지난번에 고른 분위기를 화면이 그려지기 전에 입힌다. 받기 화면(receive.html)도 같이 쓴다. */
'use strict';

// a·b = 바탕에 번지는 두 빛, acc = 단추·강조, g1→g2 = 진행 막대·고리의 색 흐름
const TONES = {
  aube: { name: '해돋이', desc: '살구빛 · 연보라', a: 26, b: 268, acc: 236, g1: 30, g2: 346 },
  mer: { name: '바다', desc: '하늘빛 · 민트', a: 200, b: 166, acc: 214, g1: 186, g2: 226 },
  foret: { name: '숲', desc: '연두 · 버터빛', a: 96, b: 50, acc: 160, g1: 78, g2: 162 },
  lavande: { name: '라벤더', desc: '연보라 · 분홍', a: 276, b: 334, acc: 264, g1: 318, g2: 258 },
  encre: { name: '먹', desc: '색을 거의 뺀 회색', a: 36, b: 226, acc: 226, g1: 222, g2: 232, flat: true },
};

function lookVars(look) {
  const t = TONES[look && look.tone] || TONES.aube;
  const raw = look && typeof look.strength === 'number' ? look.strength : 55;
  const s = Math.max(0, Math.min(100, raw)) / 100;
  const f = t.flat ? 0.3 : 1;
  const accS = Math.round((30 + 44 * s) * (t.flat ? 0.3 : 1));
  const gS = Math.round((50 + 42 * s) * (t.flat ? 0.22 : 1));
  const glow = (0.05 + 0.5 * s) * f;
  if (look && look.mode === 'dark') {
    return {
      '--bg': `hsl(${t.acc} ${Math.round(9 + 9 * s * f)}% 8.5%)`, '--paper': `hsl(${t.acc} ${Math.round(8 + 6 * s * f)}% 13.5%)`,
      '--side': `hsl(${t.acc} 12% 10.5% / .82)`,
      '--glow1': `hsl(${t.a} 70% 46% / ${(glow * 0.30).toFixed(3)})`, '--glow2': `hsl(${t.b} 70% 52% / ${(glow * 0.26).toFixed(3)})`,
      '--acc': `hsl(${t.acc} ${Math.min(92, accS + 24)}% 72%)`, '--acc-ink': `hsl(${t.acc} ${Math.min(95, accS + 30)}% 81%)`,
      '--acc-soft': `hsl(${t.acc} ${Math.min(95, accS + 20)}% 70% / .15)`, '--on-acc': '#12131a',
      '--w1': `hsl(${t.g1} ${gS}% 68%)`, '--w2': `hsl(${t.g2} ${gS}% 69%)`,
    };
  }
  return {
    '--bg': `hsl(${t.a} ${Math.round((8 + 22 * s) * f)}% 96.6%)`, '--paper': '#fff', '--side': `hsl(${t.a} ${Math.round(24 * f)}% 98.5% / .7)`,
    '--glow1': `hsl(${t.a} 96% 84% / ${glow.toFixed(3)})`, '--glow2': `hsl(${t.b} 92% 88% / ${glow.toFixed(3)})`,
    '--acc': `hsl(${t.acc} ${accS}% 53%)`, '--acc-ink': `hsl(${t.acc} ${accS}% 41%)`, '--acc-soft': `hsl(${t.acc} ${Math.min(95, accS + 14)}% 56% / .10)`,
    '--on-acc': '#fff',
    '--w1': `hsl(${t.g1} ${gS}% 64%)`, '--w2': `hsl(${t.g2} ${gS}% 62%)`,
  };
}

function applyLook(look) {
  const el = document.documentElement;
  el.dataset.theme = look && look.mode === 'dark' ? 'dark' : 'light';
  el.dataset.tone = look && TONES[look.tone] ? look.tone : 'aube';
  const vars = lookVars(look);
  for (const k of Object.keys(vars)) el.style.setProperty(k, vars[k]);
  // 언어 배경 그림(v0.7): web/land/<언어>.webp · 어두운 화면은 -d
  const lc = typeof LC === 'string' ? LC : 'fr'; const dark = look && look.mode === 'dark';
  const on = !(look && look.land === false); const s = look && typeof look.landS === 'number' ? Math.max(10, Math.min(100, look.landS)) : 55;
  el.style.setProperty('--land-img', on ? `url("land/${lc}${dark ? '-d' : ''}.webp")` : 'none');
  el.style.setProperty('--land-o', on ? (0.04 + (dark ? 0.26 : 0.32) * s / 100).toFixed(3) : '0');
}

// 지난번에 고른 분위기(서버 설정의 사본)를 먼저 입힌다. 진짜 값은 app.js 가 설정을 읽은 뒤 다시 입힌다.
(function () {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('hm.look') || 'null'); } catch (e) { saved = null; }
  if (!saved) { try { if (localStorage.getItem('theme') === 'dark') saved = { mode: 'dark' }; } catch (e) { /* 없음 */ } }
  applyLook(saved || {});
})();
