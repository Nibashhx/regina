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
const LINE_STARTS = [];

// ► SINCRONIZACIÓN POR COMPASES (medida del audio): la canción lleva un compás cada 2.31 s y el primero cae en t = 0.70 s.
//   La letra ocupa 16 compases (canción 0:39.7 → 1:16.7). LINE_BARS = cuántos compases ocupa cada línea (suma 16).
//   Esto se usa mientras LINE_STARTS esté vacío. Si todo va un poco adelantado/atrasado, mueve LYRIC_SHIFT (segundos).
const BAR_START = 0.70, BAR = 2.31, LYRIC_SHIFT = 0;
const LINE_BARS = [1, 1, 1, 1, 1, 1, 1, 1,   1, 1, 1, 2, 1, 1, 1];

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
      const s = manual[i], e = i + 1 < rows.length ? manual[i + 1] : Math.min(38, Math.max(LYRIC_TO, s + 2)), cl = r.ce.reduce((a, c) => a + c.length, 0); let a = s;
      r.ce.forEach((c, j) => { sc.push({ t: sc.length ? +a.toFixed(2) : 0, en: c, es: r.cs[j] || c }); a += (e - s) * c.length / cl; });
    });
    return sc;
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

/* ---- ESCENAS 3D: se reparten en todo lo que queda de canción ---- */
const _A = 28, _R = END - _A;

window.SHOW = {
  end: END,
  audio: { src: 'assets/full.mp3', offset: AUDIO_OFFSET, fadeIn: FADE_IN, fadeOut: FADE_OUT },
  scenes: [
    { id: "lyrics", at: 0 },
    { id: "aurora", at: _A },                                    // la aurora empieza a formarse bajo la letra, así aparece completa
    { id: "moon",   at: +(_A + .20 * _R).toFixed(1) },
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
    pop: [0, 0.4, 0.6],          // ÚNICA estrella al empezar (tras pulsar "Sí"): crece, cubre y corta a la primera frase
    wipe: 38.0,                   // fin de la letra: corte seco a crema (sin estrella)
    reveal: 38.6,                 // ÚNICA estrella del final: se abre como iris y aparece el mundo 3D
    revealEnd: 40.4,              // el iris termina de abrirse
    scenes: _lyricScenes
  }
};
