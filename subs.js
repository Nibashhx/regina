/* =====================================================================
   SUBTÍTULOS en pixel art (parte inferior) para el RESTO de la canción, a partir de la escena 3D.
   ► PEGA AQUÍ la continuación de la letra: UNA línea cantada por renglón, en el mismo orden.
     - LETRA2_EN = inglés · LETRA2_ES = español (si dejas una vacía, se usa la otra).
     - Los tiempos ya están puestos en SUB_TIMES: el renglón 1 usa el primer tiempo, el 2 el segundo, etc.
     - Si pegas formato LRC ( [01:16.25] texto ), se usa el tiempo de cada renglón y SUB_TIMES se ignora.
     - Un renglón con solo "-" deja ese momento sin texto.
   ===================================================================== */
const LETRA2_EN = `
They might say hi (hi)
And I might say hey (hey)
But you shouldn't worry about what they say (why?)
'Cause they got nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)
Nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you), yeah

Hands down, there will never be another one (nope)
I've been around and I've never seen another one (never)
Because your style, I 'aint really got nothin' on (nothin')
And you wild when you 'aint got nothin' on (haha)
Baby, you the whole package
Plus you pay your taxes
And you keep it real, while them others stay plastic
You're my Wonder Woman, call me Mr. Fantastic
Stop, now think about it

I've been to London (yeah), I've been to Paris (yeah)
Even way out there in Tokyo (Tokyo)
Back home down in Georgia (yeah), to New Orleans (yeah)
But you always steal the show (steal the show)
And just like that, girl, you got me froze (you got me froze)
Like a Nintendo 64 (64)
If you never knew, well, now you know (know), know (know), know

Beautiful girls all over the world (all the world)
I could be chasin', but my time would be wasted (haha)
They got nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)
Nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)

They might say hi (hi)
And I might say hey (hey)
But you shouldn't worry about what they say (why?)
'Cause they got nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)
Nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you), yeah

Everywhere I go, I'm always hearin' your name (name)
And no matter where I'm at
Girl, you make me wanna sing (sing)
Whether a bus or a plane (plane), or a car, or a train (train)
No other girl's on my brain
And you the one to blame (blame)

Beautiful girls all over the world (all the world)
I could be chasin', but my time would be wasted (haha, why?)
They got nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)
Nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)

They might say hi (hi)
And I might say hey (hello)
But you shouldn't worry about what they say (why?)
'Cause they got nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you)
Nothin' on you, baby
(Na—na—na—nothin' on you, baby, na—nothin' on you), yeah
`;
const LETRA2_ES = `
`;

// segundo de la CANCIÓN en que empieza cada renglón de la letra pegada (por bloques; los intermedios dentro de un bloque son estimados)
const SUB_TIMES = [
  97.20, 98.90, 100.67, 105.26, 108.07, 110.77, 112.93,
  115.90, 118.43, 120.60, 123.12, 125.23, 126.60, 127.94, 130.34, 132.51,
  135.16, 136.98, 139.06, 141.79, 143.68, 146.05, 148.18,
  152.22, 156.62, 160.78, 162.98, 166.24, 168.46,
  171.15, 172.90, 174.84, 179.20, 183.16, 184.91, 186.67,
  191.53, 195.78, 198.10, 200.41, 202.80, 205.14,
  208.02, 212.01, 216.46, 218.76, 221.45, 224.21,
  226.27, 228.10, 230.02, 235.09, 237.43, 240.22, 242.47
];
// renglones que se repiten en otro momento de la canción y no están pegados dos veces: [número de renglón, segundo]
// (el coro entre 1:17 y 1:37 es el mismo de los renglones 24–29)
const SUB_REPEAT = [[24, 78.54], [25, 82.82], [26, 86.97], [27, 89.68], [28, 92.70], [29, 95.34]];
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
    const plain = out.length && !/^\s*\[\d/m.test(src), lines = src.split('\n').map(s => s.trim()).filter(Boolean);
    if (plain) SUB_REPEAT.forEach(([n, s]) => { if (lines[n - 1]) out.push({ s, text: lines[n - 1] }); });
    // pasa a tiempo del video (t = canción − AUDIO_OFFSET), con el mismo adelanto y desfase que la primera parte
    let shift = LYRIC_SHIFT; try { shift += parseFloat(localStorage.getItem('regina.shift') || '0') || 0; } catch (e) {}
    // tiempos marcados con sync.html (modo «Subtítulos») en este navegador: tienen prioridad
    try { const a = JSON.parse(localStorage.getItem('regina.subStarts') || 'null'), ln = src.split('\n').map(s => s.trim()).filter(Boolean);
      if (Array.isArray(a) && a.length === ln.length && a.length) { const first = a[0] + AUDIO_OFFSET; return out.filter(o => o.s < first - 1 && ln.includes(o.text)).map(o => ({ t: o.s - AUDIO_OFFSET - LYRIC_LEAD + shift, text: o.text })).concat(ln.map((x, i) => ({ t: a[i] - LYRIC_LEAD + shift, text: x === '-' ? '' : x }))).sort((p, q) => p.t - q.t); } } catch (e) {}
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
  return { update, has, reset() { shown = null; }, lines: LETRA2_EN.split('\n').map(s => s.trim()).filter(Boolean) };
})();
