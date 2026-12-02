/* =====================================================================
   SUBTÍTULOS en pixel art (parte inferior) para el RESTO de la canción, a partir de la escena 3D.
   ► PEGA AQUÍ la continuación de la letra: UNA línea cantada por renglón, en el mismo orden.
     - LETRA2_EN = inglés · LETRA2_ES = español (si dejas una vacía, se usa la otra).
     - Los tiempos ya están puestos en SUB_TIMES: el renglón 1 usa el primer tiempo, el 2 el segundo, etc.
     - Si pegas formato LRC ( [01:16.25] texto ), se usa el tiempo de cada renglón y SUB_TIMES se ignora.
     - Un renglón con solo "-" deja ese momento sin texto.
   ===================================================================== */
const LETRA2_EN = `
`;
const LETRA2_ES = `
`;

// segundo de la CANCIÓN en que empieza cada renglón  (al lado: renglón y nº aproximado de palabras, para guiarte)
const SUB_TIMES = [
  76.25,  /*  1 ·  4 */ 78.54,  /*  2 ·  6 */ 82.82,  /*  3 · 10 */ 86.97,  /*  4 ·  6 */ 89.68,  /*  5 · 11 */ 92.70,  /*  6 ·  4 */
  95.34,  /*  7 · 11 */ 97.20,  /*  8 · 11 */ 100.67, /*  9 ·  9 */ 105.26, /* 10 ·  7 */ 108.07, /* 11 · 11 */ 110.77, /* 12 ·  4 */
  112.93, /* 13 · 11 */ 115.90, /* 14 ·  8 */ 118.43, /* 15 ·  9 */ 120.60, /* 16 ·  9 */ 123.12, /* 17 ·  9 */ 125.23, /* 18 · 10 */
  127.94, /* 19 · 10 */ 130.34, /* 20 ·  8 */ 132.51, /* 21 ·  5 */ 135.16, /* 22 · 10 */ 136.98, /* 23 ·  7 */ 139.06, /* 24 · 10 */
  141.79, /* 25 ·  9 */ 143.68, /* 26 · 12 */ 146.05, /* 27 ·  5 */ 148.18, /* 28 ·  8 */ 150.14, /* 29 ·  4 */ 152.22, /* 30 ·  6 */
  156.62, /* 31 · 10 */ 160.78, /* 32 ·  6 */ 162.98, /* 33 · 11 */ 166.24, /* 34 ·  4 */ 168.46, /* 35 · 11 */ 171.15, /* 36 · 11 */
  174.84, /* 37 ·  9 */ 179.20, /* 38 ·  7 */ 183.16, /* 39 · 11 */ 184.91, /* 40 ·  4 */ 186.67, /* 41 · 11 */ 191.53, /* 42 ·  8 */
  195.78, /* 43 · 12 */ 200.41, /* 44 · 12 */ 205.14, /* 45 · 12 */ 208.02, /* 46 ·  6 */ 212.01, /* 47 · 10 */ 216.46, /* 48 ·  6 */
  218.76, /* 49 · 11 */ 221.45, /* 50 ·  4 */ 224.21, /* 51 · 11 */ 226.27, /* 52 · 11 */ 230.02, /* 53 ·  9 */ 235.09, /* 54 ·  7 */
  237.43, /* 55 · 11 */ 240.22, /* 56 ·  4 */ 242.47, /* 57 · 11 */ 248.19, /* 58 ·  8 */ 254.00, /* 59 ·  5 */ 257.02  /* 60 ·  4 */
];
const SUB_HOLD = 6;      // segundos máximos que un renglón se queda en pantalla si el siguiente tarda

window.Subs = (() => {
  'use strict';
  function parse(src) {
    const out = []; let k = 0;
    src.split('\n').map(s => s.trim()).filter(Boolean).forEach(line => {
      const m = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
      if (m) out.push({ s: +m[1] * 60 + +m[2], text: m[3] });
      else { if (k < SUB_TIMES.length) out.push({ s: SUB_TIMES[k], text: line }); k++; }
    });
    // pasa a tiempo del video (t = canción − AUDIO_OFFSET), con el mismo adelanto y desfase que la primera parte
    let shift = LYRIC_SHIFT; try { shift += parseFloat(localStorage.getItem('regina.shift') || '0') || 0; } catch (e) {}
    return out.map(o => ({ t: o.s - AUDIO_OFFSET - LYRIC_LEAD + shift, text: o.text === '-' ? '' : o.text })).sort((a, b) => a.t - b.t);
  }
  const list = { en: parse(LETRA2_EN), es: parse(LETRA2_ES) };
  const has = list.en.length + list.es.length > 0;
  let el = null, shown = null;
  function update(t, lang, visible) {
    if (!el) el = document.getElementById('subs');
    const L = list[lang] && list[lang].length ? list[lang] : (list.es.length ? list.es : list.en);
    let text = '';
    if (visible && L.length) { let i = -1; while (i + 1 < L.length && t >= L[i + 1].t) i++; if (i >= 0 && t - L[i].t < SUB_HOLD) text = L[i].text; }
    const u = innerWidth < 460 ? 2 : 3, key = text + '|' + u + '|' + innerWidth;
    if (key === shown) return; shown = key;
    el.textContent = '';
    if (text) window.UI98.text(el, text, u, window.UI98.CREAM, innerWidth * .92, 'center');
  }
  return { update, has };
})();
