/* =====================================================================
   FASE 1 – Video de letra (tipografía cinética), adaptado del video de referencia:
   · dos colores que se alternan: granate oscuro y crema
   · pasar a crema = una estrella gigante crece y llena la pantalla; pasar a oscuro = corte seco
   · bloques de texto angostos que cambian de posición/alineación; las palabras aparecen una por una
   · estrellitas en el borde inferior, rayas verticales de película vieja y letras que "tiemblan"
   · al final, la estrella cubre todo y luego se ABRE como un iris para revelar el mundo 3D
   ===================================================================== */
window.LyricFX = (() => {
'use strict';
const DARK = '#4f0600', CREAM = '#fddfb6';
const FONT = `'Gloock','DM Serif Display','Abril Fatface',Georgia,'Times New Roman',serif`;
const POS = ['tl', 'mr', 'ml', 'mr', 'tl', 'mr', 'bl', 'tr', 'ml', 'mr', 'tl', 'mc', 'bl', 'mr', 'ml', 'tr', 'mc', 'bl', 'tl', 'mr', 'ml', 'br', 'tl', 'mc', 'ml'];
const CENTERS = [[.72, .3], [.3, .38], [.62, .62], [.24, .7], [.8, .52], [.5, .3]];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const easeOut = p => 1 - Math.pow(1 - clamp(p), 1.8);
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let cv, x, W = 0, H = 0, dpr = 1, S = null;     // S = SHOW.lyric
const cache = new Map();

function setView(canvas, w, h, d, lyric) {
  cv = canvas; dpr = d; W = w; H = h; cv.width = Math.ceil(w * d); cv.height = Math.ceil(h * d); x = cv.getContext('2d'); S = lyric; cache.clear();
}
const bgOf = i => (i % 2 === 0 ? DARK : CREAM), fgOf = i => (i % 2 === 0 ? CREAM : DARK);

/* estrella de 5 puntas con bordes ligeramente irregulares (como recortada a mano) */
function starPath(cx, cy, R, rot, seed) {
  x.beginPath();
  for (let i = 0; i < 10; i++) { const r = (i % 2 ? R * .40 : R) * (1 + .025 * Math.sin(i * 7.1 + seed)), a = rot + i * Math.PI / 5 - Math.PI / 2;
    i ? x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  x.closePath();
}
function coverR(cx, cy) { const d = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)); return d / .32 * 1.06; }

/* texto: se reparte en líneas angostas y cada palabra recuerda su posición */
function layout(i, lang) {
  const key = i + '|' + lang + '|' + W + 'x' + H, hit = cache.get(key); if (hit) return hit;
  const text = (S.scenes[i][lang] || S.scenes[i].es || ''), words = text.split(/\s+/).filter(Boolean);
  let fs = Math.min(W * .16, H * .095); let lines, bw, bh;
  for (let tries = 0; tries < 6; tries++) {
    x.font = `bold ${fs * dpr}px ${FONT}`; const cw = fs * 3.6 * dpr, sp = x.measureText(' ').width; lines = []; let cur = [], cwid = 0;
    for (const w of words) { const ww = x.measureText(w).width; if (cur.length && cwid + sp + ww > cw) { lines.push({ w: cur, width: cwid }); cur = []; cwid = 0; } cwid += (cur.length ? sp : 0) + ww; cur.push({ t: w, ww }); }
    if (cur.length) lines.push({ w: cur, width: cwid });
    bw = Math.max(...lines.map(l => l.width)); bh = lines.length * fs * dpr * 1.0;
    if (bh <= H * dpr * .78 && bw <= W * dpr * .9) break; fs *= .86;
  }
  const out = { lines, bw, bh, fs: fs * dpr, sp: x.measureText(' ').width, n: words.length }; cache.set(key, out); return out;
}

function drawText(i, t, lang) {
  const sc = S.scenes[i], L = layout(i, lang), pos = sc.pos || POS[i % POS.length], col = fgOf(i), mx = W * dpr * .07;
  const dur = (S.scenes[i + 1] ? S.scenes[i + 1].t : S.end) - sc.t, win = Math.min(dur * .42, L.n * .24), step = L.n > 1 ? win / L.n : 0;
  const V = pos[0], Hh = pos[1];
  let y0 = V === 't' ? H * dpr * .12 : V === 'b' ? H * dpr * .86 - L.bh : (H * dpr - L.bh) / 2 * .92;
  const fr = Math.floor(t * 12), rr = mulberry(fr * 977 + i * 31);
  x.font = `bold ${L.fs}px ${FONT}`; x.textBaseline = 'alphabetic'; x.fillStyle = col;
  let wi = 0;
  L.lines.forEach((ln, li) => {
    let x0 = Hh === 'l' ? mx : Hh === 'r' ? W * dpr - mx - ln.width : (W * dpr - ln.width) / 2, cx = x0;
    ln.w.forEach(w => {
      const age = t - (sc.t + (i === 0 ? Math.max(S.pop ? S.pop[2] : 0, (S.first || 0) - sc.t) : 0) + .12 + step * wi); wi++;   // en la primera escena las palabras empiezan después de la estrella inicial
      if (age > 0) { const a = clamp(age / .3); x.globalAlpha = .38 + .62 * a;                         // la palabra nueva entra tenue y se llena
        x.fillText(w.t, cx + (rr() - .5) * 1.6 * dpr, y0 + (li + .86) * L.fs + (rr() - .5) * 1.6 * dpr); }
      cx += w.ww + L.sp;
    });
  });
  x.globalAlpha = 1;
  // muescas de "tinta" y estrellitas del borde inferior
  const r2 = mulberry(i * 131 + 7); x.fillStyle = bgOf(i);
  for (let k = 0; k < 10; k++) { const px = mx + r2() * L.bw, py = y0 + r2() * L.bh; x.fillRect(px, py, (1 + r2() * 2) * dpr, (3 + r2() * 8) * dpr); }
  x.fillStyle = col;
  for (let k = 0; k < 6; k++) { const sx = r2() * W * dpr, sy = H * dpr * (.955 + r2() * .035), sr = (4 + r2() * 8) * dpr, tw = .35 + .45 * Math.abs(Math.sin(t * 1.3 + k * 2));
    x.globalAlpha = tw; starPath(sx, sy, sr, r2() * 1.2, k); x.fill(); }
  x.globalAlpha = 1;
}

function scratches(t, col) {
  const rr = mulberry(Math.floor(t * 12) * 53 + 5); x.fillStyle = col; x.globalAlpha = .35;
  for (let k = 0; k < 3; k++) { const sx = rr() * W * dpr, sy = rr() * H * dpr * .6, h = (.15 + rr() * .3) * H * dpr; x.fillRect(sx, sy, Math.max(1, dpr * .8), h); }
  x.globalAlpha = 1;
}

/* devuelve true mientras la capa de letra deba verse */
function render(t, lang) {
  if (!S || t >= S.revealEnd) return false;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
  const n = S.scenes.length; let i = 0; while (i + 1 < n && t >= S.scenes[i + 1].t) i++;
  const W2 = W * dpr, H2 = H * dpr;

  if (t < S.wipe) {                                           // ---- escenas de letra ----
    x.fillStyle = bgOf(i); x.fillRect(0, 0, W2, H2);
    // chispazo de estrella al inicio (como en el video)
    const pop = S.pop; let popOn = false;
    if (pop && t >= pop[0] && t < pop[2]) popOn = true;
    if (popOn) { x.fillStyle = CREAM; const p = easeOut((t - pop[0]) / (pop[1] - pop[0])), cx = W2 * .72, cy = H2 * .3; starPath(cx, cy, coverR(cx, cy) * p, -.3, 3); x.fill(); }
    else { drawText(i, t, lang); }
    // (entre frases el cambio de color es un corte seco: la estrella solo aparece al inicio y al final)
    scratches(t, fgOf(i));
  } else if (t < S.reveal) {                                  // ---- corte seco a crema (sin estrella: la única estrella del final es el iris que sigue) ----
    x.fillStyle = CREAM; x.fillRect(0, 0, W2, H2); scratches(t, DARK);
  } else {                                                    // ---- iris: un agujero en forma de estrella revela el mundo 3D ----
    x.fillStyle = CREAM; x.fillRect(0, 0, W2, H2);
    const p = clamp((t - S.reveal) / (S.revealEnd - S.reveal)), cx = W2 * .5, cy = H2 * .42;
    x.globalCompositeOperation = 'destination-out'; starPath(cx, cy, coverR(cx, cy) * p * 1.04, .15 + p * .6, 11); x.fill(); x.globalCompositeOperation = 'source-over';
  }
  return true;
}
return { setView, render };
})();
