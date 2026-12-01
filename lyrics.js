/* =====================================================================
   CONFIGURACIÓN DEL VIDEO  (edita este archivo)

   AUDIO (continuo, sin cortes): assets/full.mp3 (canción completa) empieza en su minuto 0:39 con un fade de entrada
   y suena hasta el final con un fade de salida. El tiempo del video es  t = (tiempo de la canción) − 39 s.

   FASE 1  (t = 0 → 38 s, o sea canción 0:39 → 1:17): video de letra con tipografía cinética.
   FASE 2  (desde ahí): paseo 3D automático sin letra: aurora → luna → rosa → final.

   ► LETRA: pega el texto en LETRA_EN y LETRA_ES (una línea de la canción por línea; una línea EN BLANCO separa las estrofas).
     La app reparte cada línea en frases cortas y las sincroniza sola (por longitud del texto).
     Las dos versiones deben tener el mismo número de líneas. Los textos que hay ahora son de EJEMPLO (inventados).
     Si alguna frase sale adelantada o atrasada, usa AJUSTE_LINEAS (más abajo).
   ===================================================================== */

// ► Pega aquí la letra (EN) y su traducción (ES): una línea por verso, línea en blanco entre estrofas.
const LETRA_EN = `
I know you feel where I'm comin' from (from)
Regardless of the things in my past that I've done (done)
Most of it really was for the hell of the fun (the fun)
On a carousel, so around I spun (spun)
With no direction, just tryna get some (some)
Tryna chase skirts livin' in the summer Sun (Sun)
And so I lost more than I had ever won (won)
And honestly, I ended up with none (none)

It's so much nonsense, it's on my conscience
I'm thinkin': Maybe I should get it out
And I don't wanna sound redundant
But I was wonderin', if there was somethin' that you wanna know (that you wanna know)
But never mind that, we should let it go (we should let it go)
'Cause we don't wanna be a TV episode (TV episode)
And all the bad thoughts, just let 'em go (go), go (go), go
`;
const LETRA_ES = `
Sé que sientes de dónde vengo (dónde)
Independientemente de las cosas en mi pasado que hice (hice)
La mayor parte fue realmente por la diversión (la diversión)
En un carrusel, así que giré (giré)
Sin dirección, solo intentaba conseguir algo (algo)
Intentando perseguir faldas, viviendo en el Sol de verano (Sol)
Y entonces, perdí más de lo que nunca había ganado (ganado)
Y honestamente, terminé sin nadie (nadie)
Son tantas tonterías, está en mi conciencia
Estoy pensando: Tal vez debería sacarlo
Y no quiero sonar redundante
Pero me preguntaba si hay algo que quieras saber (que quieras saber)
Pero no importa eso, deberíamos dejarlo ir (deberíamos dejarlo ir)
Porque no queremos ser un episodio de televisión (episodio de televisión)
Y todos los malos pensamientos, déjalos ir (ir), ir (ir), ir
`;

// Ajuste fino opcional: segundos que se suman al inicio de cada línea (la 1ª línea es la posición 0). Ej.: { 3: 0.4, 7: -0.3 }
const AJUSTE_LINEAS = {};

// ► TIEMPOS EXACTOS: abre sync.html (http://localhost:8123/sync.html), marca el inicio de cada línea mientras suena la canción,
//   pulsa "Copiar" y pega aquí el resultado (reemplaza la línea de abajo). Mientras esté vacío se usa el reparto automático.
const LINE_STARTS = [3.51, 5.49, 7.93, 10.12, 12.67, 14.72, 16.93, 19.64, 21.13, 24.09, 26.00, 28.69, 30.86, 33.06, 35.33];   // inicio real de cada línea (de una base pública de letras sincronizadas; t = tiempo de canción − 39)

// ► SINCRONIZACIÓN POR COMPASES (medida del audio): la canción lleva un compás cada 2.31 s y el primero cae en t = 0.70 s.
//   La letra ocupa 16 compases (canción 0:39.7 → 1:16.7). LINE_BARS = cuántos compases ocupa cada línea (suma 16).
//   Esto se usa mientras LINE_STARTS esté vacío. Si todo va un poco adelantado/atrasado, mueve LYRIC_SHIFT (segundos).
const BAR_START = 0.70, BAR = 2.31, LYRIC_SHIFT = 0;
const LINE_BARS = [1, 1, 1, 1, 1, 1, 1, 1,   1, 1, 1, 2, 1, 1, 1];

// ► ATAQUES DE LA VOZ medidos del audio (segundos del video). Cada frase se ancla al ataque real de la voz más cercano
//   en lugar de repartirse por longitud: así las frases caen justo cuando se canta.  LYRIC_LEAD = cuánto antes aparece el texto.
const LYRIC_LEAD = 0.10;
const MIN_FRASE = 1.6, MAX_PALABRAS = 9;    // una frase se queda al menos 1.6 s en pantalla (si junta como máximo 9 palabras)
const ONSETS = [0.20, 0.74, 1.34, 1.90, 2.19, 2.48, 2.73, 3.10, 3.24, 3.67, 3.99, 4.28, 4.46, 4.65, 4.92, 5.14, 5.40, 5.64, 6.09, 6.22, 6.29, 6.53, 6.69, 6.80, 7.10, 7.71, 7.92, 8.00, 8.24, 8.37, 8.53, 8.67, 8.79, 9.00, 9.11, 9.26, 9.40, 9.53, 9.69, 10.03, 10.28, 10.42, 10.52, 10.89, 11.16, 11.27, 11.42, 11.70, 11.98, 12.07, 12.33, 12.53, 12.89, 13.00, 13.20, 13.72, 14.06, 14.27, 14.44, 14.67, 14.87, 15.15, 15.23, 15.45, 15.74, 15.91, 16.02, 16.16, 16.34, 16.45, 16.58, 16.73, 16.98, 17.20, 17.48, 17.63, 17.78, 18.08, 18.22, 18.65, 18.92, 19.46, 19.81, 20.21, 20.65, 20.82, 20.93, 21.06, 21.26, 21.77, 22.12, 22.35, 22.49, 22.92, 23.27, 23.39, 23.53, 24.07, 24.68, 24.75, 25.00, 25.23, 25.60, 25.84, 26.19, 26.41, 26.75, 27.07, 27.47, 27.54, 27.76, 27.89, 28.12, 28.21, 28.69, 28.99, 29.07, 29.32, 29.61, 29.84, 30.17, 30.41, 30.53, 30.81, 31.00, 31.20, 31.37, 31.60, 31.71, 31.99, 32.15, 32.50, 32.79, 33.12, 33.33, 33.64, 34.18, 34.39, 34.46, 34.84, 35.12, 35.25, 35.45, 35.61, 35.96, 36.28, 36.77, 37.15, 37.73, 38.29, 38.82, 38.89, 39.40, 39.87];

/* ---- AUDIO ---- */
const SONG_FULL = 262.9;          // duración de assets/full.mp3 (segundos)
const AUDIO_OFFSET = 39.0;        // la canción entra en su minuto 0:39
const FADE_IN = 1.5;              // fade de entrada
const FADE_OUT = 5;               // fade de salida al terminar la canción
const END = +(SONG_FULL - AUDIO_OFFSET).toFixed(1);   // duración total del video

/* ---- LETRA → FRASES SINCRONIZADAS (no hace falta tocar) ---- */
const LYRIC_FROM = 0, LYRIC_TO = 37.6;     // la letra ocupa de t=0 a t≈38 (canción 0:39 → 1:17)
function _parse(s) { const out = []; let gap = false; s.split('\n').forEach(l => { l = l.trim(); if (!l) { if (out.length) gap = true; return; } out.push({ text: l, gap }); gap = false; }); return out; }
function _chunks(words, k) { const out = []; const per = words.length / k; for (let i = 0; i < k; i++) out.push(words.slice(Math.round(i * per), Math.round((i + 1) * per)).join(' ')); return out; }
function _plan(en, es) {
  const rows = en.map((e, i) => {
    const w = e.text.split(/\s+/), k = Math.max(1, Math.ceil(w.length / 5)), ce = _chunks(w, k), cs = _chunks((es[i] ? es[i].text : e.text).split(/\s+/), k);
    return { gap: e.gap, ce, cs, w: e.text.length + (e.gap ? 14 : 0) };
  });
  // ► Si hay tiempos marcados con sync.html (en LINE_STARTS, o guardados en este navegador), se usan esos y se ignora el reparto automático.
  const manual = (LINE_STARTS.length === rows.length) ? LINE_STARTS : (() => { try { const a = JSON.parse(localStorage.getItem('regina.lineStarts') || 'null'); return Array.isArray(a) && a.length === rows.length ? a : null; } catch (e) { return null; } })() || (LINE_BARS.length === rows.length ? LINE_BARS.map((b, i, arr) => +(BAR_START + LYRIC_SHIFT + arr.slice(0, i).reduce((x, y) => x + y, 0) * BAR).toFixed(2)) : null);
  if (manual) {
    const sc = [];
    rows.forEach((r, i) => {
      const s = manual[i], e = i + 1 < rows.length ? manual[i + 1] : Math.min(38, Math.max(LYRIC_TO, s + 2));
      // ataques de voz dentro de esta línea: cada frase se ancla a uno, según cuántas palabras lleva antes (alineación con el audio real)
      const ons = ONSETS.filter(o => o >= s - .12 && o < e - .12), wc = r.ce.map(c => c.split(/\s+/).length), W = wc.reduce((x, y) => x + y, 0), K = ons.length;
      let wi = 0, prev = sc.length ? sc[sc.length - 1].t : -1;
      r.ce.forEach((c, j) => {
        let tt;
        if (j === 0) tt = (K && ons[0] - s < .45) ? ons[0] : s;
        else if (K >= 3) tt = ons[Math.min(K - 1, Math.max(1, Math.round(wi * K / W)))];
        else tt = s + (e - s) * wi / W;
        tt = Math.max(prev + .25, tt - LYRIC_LEAD); prev = tt; wi += wc[j];
        sc.push({ t: sc.length ? +tt.toFixed(2) : 0, en: c, es: r.cs[j] || c });
      });
    });
    // las frases que durarían muy poco se juntan con la siguiente: la letra se queda más tiempo en pantalla (MIN_FRASE = segundos mínimos, MAX_PALABRAS = tope por pantalla)
    const out = [], nw = s => s.split(/\s+/).length;
    sc.forEach((s, i) => {
      const p = out[out.length - 1], pStart = out.length === 1 && LINE_STARTS.length ? LINE_STARTS[0] : p ? p.t : 0;
      if (p && s.t - pStart < MIN_FRASE && nw(p.en) + nw(s.en) <= MAX_PALABRAS) { p.en += ' ' + s.en; p.es += ' ' + s.es; } else out.push(s);
    });
    return out;
  }
  const total = rows.reduce((a, r) => a + r.w, 0), span = LYRIC_TO - LYRIC_FROM; let acc = 0; const scenes = [];
  rows.forEach((r, i) => {
    const start = LYRIC_FROM + span * acc / total + (AJUSTE_LINEAS[i] || 0), len = span * (r.w - (r.gap ? 14 : 0)) / total, cl = r.ce.reduce((a, c) => a + c.length, 0);
    let off = r.gap ? span * 14 / total : 0, a = start + off;
    r.ce.forEach((c, j) => { scenes.push({ t: scenes.length ? +a.toFixed(2) : 0, en: c, es: r.cs[j] || c }); a += (len + 0) * c.length / cl; });
    acc += r.w;
  });
  return scenes;
}
const _lyricScenes = _plan(_parse(LETRA_EN), _parse(LETRA_ES));

// ► AJUSTES MANUALES opcionales (los genera sync.html):
//   SCENE_STARTS = un tiempo por frase (modo "frases" de sync.html; tiene prioridad sobre todo lo demás).
//   Desfase global: sync.html lo guarda en este navegador (regina.shift); pásalo a LYRIC_SHIFT cuando lo des por bueno.
const SCENE_STARTS = [];
(function () {
  let o = SCENE_STARTS.length === _lyricScenes.length ? SCENE_STARTS : null, sh = 0;
  try { if (!o) { const a = JSON.parse(localStorage.getItem('regina.sceneStarts') || 'null'); if (Array.isArray(a) && a.length === _lyricScenes.length) o = a; }
        sh = parseFloat(localStorage.getItem('regina.shift') || '0') || 0; } catch (e) {}
  _lyricScenes.forEach((s, i) => { if (o) s.t = i ? o[i] : 0; if (sh && i) s.t = +(s.t + sh).toFixed(2); });
})();

/* ---- ESCENAS 3D: se reparten en todo lo que queda de canción ---- */
const _A = 28, _R = END - _A;

window.SHOW = {
  end: END,
  audio: { src: 'assets/full.mp3', offset: AUDIO_OFFSET, fadeIn: FADE_IN, fadeOut: FADE_OUT },
  scenes: [
    { id: "lyrics", at: 0 },
    { id: "aurora", at: _A },                                    // la aurora empieza a formarse bajo la letra, así aparece completa
    { id: "moon",   at: +(_A + .255 * _R).toFixed(1) },
    { id: "rose",   at: +(_A + .42 * _R).toFixed(1) },
    { id: "finale", at: +(_A + .80 * _R).toFixed(1) }
  ],
  roseSpeed: 0.5,                 // 1 = velocidad original del repo (la rosa tarda ~30 s en abrir); menor = más lenta
  density: null,                  // null = automático (celular 1.3 / pantalla grande 1.8). Más alto = más contenido y más carga
  finale: {                       // frase final: es la del propio repo de la rosa; borra el texto si no la quieres
    es: "Hay cosas que también se pueden programar con el corazón.",
    en: "Some things can also be programmed with the heart."
  },
  lyric: {
    end: 38.0,                    // fin de la última frase
    first: LINE_STARTS.length ? LINE_STARTS[0] - LYRIC_LEAD : 0,   // la primera frase aparece cuando entra la voz
    pop: [0, 0.4, 0.6],          // ÚNICA estrella al empezar (tras pulsar "Sí"): crece, cubre y corta a la primera frase
    wipe: 38.0,                   // fin de la letra: corte seco a crema (sin estrella)
    reveal: 38.6,                 // ÚNICA estrella del final: se abre como iris y aparece el mundo 3D
    revealEnd: 40.4,              // el iris termina de abrirse
    scenes: _lyricScenes
  }
};
