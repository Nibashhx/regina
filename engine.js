/* =====================================================================
   Motor 3D de glifos.  Un solo mundo con tres piezas que usan la MISMA estructura
   (palabras/símbolos rotados, vuelo de formación, ondas de brillo, destellos, glow):
     · ROSA   – port fiel de "rosa-generativa-python" (shecodesmx, MIT), ahora con profundidad real
     · LUNA   – esfera de glifos iluminada (fase creciente que cambia al girar la cámara)
     · AURORA – cortinas de glifos que ondulan en el cielo
   Cámara en perspectiva, paseo automático por keyframes y control manual (orbitar/zoom/mover).
   Optimización: atlas de sprites, culling, orden por cubetas, tangentes escalonadas,
   calidad adaptativa por FPS.
   ===================================================================== */
(() => {
'use strict';

/* ---------- constantes del repo (sin cambios) ---------- */
const VW = 1000, VH = 800, HEAD_X = 500, HEAD_Y = 265, UNIT = 175, STEM_BASE_Y = 715, STEM_BOW = 34, STEM_SWAY = 5;
const TILT_CLOSED = .45, TILT_OPEN = .85;
const WORDS = ['love', 'bloom()', 'import love', 'dream()', 'grow()', 'while True:', 'hope', 'life', 'beautiful', 'create()'];
const SYMBOLS = ['*', '+', '.', '♥'];
const STEM_SYMBOLS = ['|', '(', ')'];
const TOKENS = [...WORDS, ...SYMBOLS, ...STEM_SYMBOLS], NTOK = TOKENS.length;
const WORD_IDS = WORDS.map((_, i) => i);
const LONG_IDS = WORD_IDS.filter(i => TOKENS[i].length > 8);
const SHORT_IDS = WORD_IDS.filter(i => TOKENS[i].length <= 8);
const SYM_IDS = SYMBOLS.map((_, i) => WORDS.length + i);
const STEM_IDS = STEM_SYMBOLS.map((_, i) => WORDS.length + SYMBOLS.length + i);
const SINGLE = TOKENS.map(t => t.length === 1);
const FONT = '"DejaVu Sans Mono",Consolas,Menlo,"Courier New",monospace';

const C_OUTER = [225, 25, 55], C_MIDDLE = [255, 60, 150], C_INNER = [255, 170, 205], C_CENTER = [255, 205, 100],
      C_GREEN = [30, 200, 120], C_SPARK = [255, 232, 240];
const T_STEM = [.8, 4.8], T_LEAF = [3.5, 8.0], T_SEPAL = [5.0, 7.0], T_OUTER = [6.5, 11.0], T_INNER = [9.5, 14.5], T_CENTER = [13.0, 16.0];
const OPEN_START = 16.5, OPEN_DUR = 7.0;
const SIZES = [8, 9, 10, 11, 13, 15, 17, 19], NSZ = 8;
// paleta: 0-4 rosa (repo) · 5-8 aurora · 9 luna
const PALETTE_BASE = [C_OUTER, C_MIDDLE, C_INNER, C_CENTER, C_GREEN, [80, 255, 170], [40, 225, 205], [130, 165, 255], [195, 120, 255], [238, 232, 205], [85, 110, 235], [220, 55, 160], [35, 190, 200], [255, 145, 85], [250, 200, 135]];
const NPAL = PALETTE_BASE.length, PAL_OUTER = 0, PAL_MIDDLE = 1, PAL_INNER = 2, PAL_CENTER = 3, PAL_GREEN = 4, PAL_MOON = 9;
const NLV = 8, ANG_STEP = 15, ANG_ZERO = 6, NA = 13;
const A0C = [.70, .60, .48, .36, .26, 1.75], A0O = [1.30, 1.05, .80, .55, .30, 2.45];
const CCL = [-1.30, -1.15, -.95, -.75, -.55, -.25], COP = [.50, .40, .25, .10, 0, .45];
const LLEN = [1, .86, .70, .54, .40, .46], LW = [.66, .54, .44, .35, .27, .13];
const LR0 = [.30, .24, .18, .13, .08, .16], LR0C = [.20, .16, .12, .09, .06, .12];
const LZ0 = [0, 0, 0, 0, 0, -.08], LDELAY = [0, 1.5, 3, 4.5, 6, 0];
const LCOUNT = [5, 5, 4, 4, 3, 5], LPHASE = [0, .63, .30, 1.05, .50, .31];
const LGRID = [[15, 10], [12, 9], [10, 8], [8, 7], [7, 5], [6, 4]], LEDGE = [26, 24, 20, 16, 12, 8];
const LPAL = [PAL_OUTER, PAL_MIDDLE, PAL_MIDDLE, PAL_INNER, PAL_INNER, PAL_GREEN];
const TOTAL_OPEN = OPEN_DUR + 6.0;
const LEAVES = [[.20, -1, .95, .30], [.30, 1, .95, .26], [.43, -1, .80, .40], [.52, 1, .78, .36]];
const LEAF_AZ = [.25, -.25, .5, -.5];          // leve giro de cada hoja alrededor del tallo (para verse bien en 3D)
const STEM = 0, LEAF = 1, PETAL = 2, CENTER = 3, MOON = 4, AUR = 5;
const GOLDEN = Math.PI * (3 - Math.sqrt(5)), DEG = 180 / Math.PI, PI = Math.PI;

/* ---------- mundo (la rosa nace en el origen: base del tallo = (0,0,0), cabeza ≈ y 450) ---------- */
const RS = 5200, CEN_Y = 500;                                  // esfera celeste: el "fondo flotante en 360°"
const sph = (phi, th, R) => [R * Math.cos(th) * Math.sin(phi), CEN_Y + R * Math.sin(th), R * Math.cos(th) * Math.cos(phi)];
// Cada pieza tiene un ESCENARIO (donde se genera y se muestra de cerca) y un FONDO (donde se queda flotando)
const AF = [0, 1050, -2800], AUR_HW = 700;                     // aurora: escenario en -z (ancho ±700: cabe entera en cuadro)
const BF = { cx: 0, cy: 1000, cz: -300, cr: 1900, span: .85, m0: 21, m1: 28, s0: 44, s1: 50, expl: 58, explDur: 3.4, explDelay: 1.1, K: 135, heartR: 52 };   // aurora inicial (arco de radio cr) → mariposa (m0..m1) → esfera (s0..s1) → explosión (expl); tiempos locales de la aurora
const SP = 1.3;                                                   // velocidad base del paseo 3D (+30 %)
const MOON_W = .075;                                            // velocidad a la que la luna orbita la flor (rad/s)
const AUR_R = 4300, AUR_TH0 = 0, AUR_TH1 = .46;              // aurora al fondo: ANILLO de 360° alrededor de la rosa (la rosa es el centro)
const MF = [2600, 1000, 0], MRF = 440;                         // luna: escenario en +x
const MOON_PHI = 2.3, MOON_TH = .55, MRB = 900;                // luna al fondo: sobre la banda de la aurora (no se cruzan)
const MB = sph(MOON_PHI, MOON_TH, RS);
let L_FG = [-.95, .30, -.09]; const L_BG = [-.82, -.16, -.54]; // luz de la luna (fase creciente) vista desde cada posición

const clip = (x, a, b) => x < a ? a : x > b ? b : x;
const sm = x => { x = clip(x, 0, 1); return x * x * (3 - 2 * x); };
const smr = x => { x = clip(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeRamp(base) {
  const r = [];
  for (let i = 0; i < NLV; i++) { const t = i / (NLV - 1);
    if (t <= .72) { const k = .16 + .84 * (t / .72); r.push(base.map(c => Math.floor(c * k))); }
    else { const m = (t - .72) / .28 * .75; r.push(base.map((c, j) => Math.floor(c + (C_SPARK[j] - c) * m))); } }
  return r;
}
const RAMPS = PALETTE_BASE.map(makeRamp);
const RGBS = []; RAMPS.forEach(r => r.forEach(c => RGBS.push(`rgb(${c[0]},${c[1]},${c[2]})`)));

/* ---------- estado ---------- */
const FOV = 45 * PI / 180, TANH = Math.tan(FOV / 2);
const cfg = { tAur: 40, tMoon: 70, tRose: 100, tFin: 155, tEnd: 185, roseSpeed: .7 };
let cvs, ctx, CW = 0, CH = 0, dpr = 1, F = 1, REF = 1, baseD = 1250, hw = 0, hh = 0;
let gsmall, gsx, gtiny, gtx, gmix, gmx, glowFrame = 0;
let W = null;                         // datos de partículas
let frameNo = 0, quality = 1, glowEvery = 2, emaMs = 16, lowT = 0, highT = 0, capFrac = 1, eff = 1, maxDraw = 7500;   // eff = fracción de partículas activas (calidad × tope de glifos por cuadro)
let sparkles = [], sparkAcc = 0, srand = mulberry(99);
const cam = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1 };

/* ---------- atlas de sprites ---------- */
const PAGE = 1024, MAXP = 8, CLS = [.5, .8, 1.25, 2], NC = 4, NKEYS = NTOK * NSZ * NPAL * NLV * NC;   // 4 escalas de sprite: se dibuja siempre a ±25 % de su tamaño (nítido)
const lookup = new Int32Array(NKEYS).fill(-1);
let pages = [], apx = 1, apy = 1, arow = 0, atlasFull = false, warmList = null, warmIdx = 0;
const sp = { page: [], x: [], y: [], w: [], h: [] };
const mctx = document.createElement('canvas').getContext('2d');
function newPage() { const c = document.createElement('canvas'); c.width = c.height = PAGE; pages.push({ c, x: c.getContext('2d') }); apx = 1; apy = 1; arow = 0; }
function resetAtlas() { pages = []; sp.page.length = sp.x.length = sp.y.length = sp.w.length = sp.h.length = 0; lookup.fill(-1); atlasFull = false; warmIdx = 0; newPage(); }
// Los sprites se guardan SIN rotar; el ángulo se aplica al dibujar (rotación continua: más suave y 13 veces menos sprites que crear)
function makeGlyph(key) {
  let r = key; const cls = r % NC; r = (r - cls) / NC; const lv = r % NLV; r = (r - lv) / NLV;
  const pal = r % NPAL; r = (r - pal) / NPAL; const sz = r % NSZ, tok = (r - sz) / NSZ;
  const text = TOKENS[tok], px = Math.max(4, SIZES[sz] * REF * CLS[cls]);
  mctx.font = `${px}px ${FONT}`; const bw = Math.ceil(mctx.measureText(text).width) + 4, bh = Math.ceil(px * 1.3) + 2;
  if (apx + bw + 1 > PAGE) { apx = 1; apy += arow + 1; arow = 0; }
  if (apy + bh + 1 > PAGE) { if (pages.length >= MAXP) { atlasFull = true; return -1; } newPage(); }
  const pg = pages[pages.length - 1], x0 = apx, y0 = apy; apx += bw + 1; arow = Math.max(arow, bh);
  const g = pg.x; g.font = `${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = RGBS[pal * NLV + lv]; g.fillText(text, x0 + bw / 2, y0 + bh / 2);
  const idx = sp.page.length; sp.page.push(pages.length - 1); sp.x.push(x0); sp.y.push(y0); sp.w.push(bw); sp.h.push(bh); lookup[key] = idx; return idx;
}
// Precalentamiento: crea los sprites habituales (escalas 0.8 y 1.25, todos los niveles) en ratos libres, p. ej. mientras suena la letra
function warm(n) {
  if (!W) return true;
  if (!warmList) { const seen = new Set(); warmList = [];
    for (let i = 0; i < W.N * 2; i++) { const k_ = i % W.N, p_ = i < W.N ? W.pal0[k_] : (W.palB[k_] || W.pal0[k_]), c = (W.tok[k_] * NSZ + W.size[k_]) * NPAL + p_; if (seen.has(c)) continue; seen.add(c); for (let cl = 1; cl <= 2; cl++) for (let lv = 0; lv < NLV; lv++) warmList.push((c * NLV + lv) * NC + cl); } }
  for (let k = 0; k < n && warmIdx < warmList.length && !atlasFull; k++, warmIdx++) { const key = warmList[warmIdx]; if (lookup[key] < 0) makeGlyph(key); }
  return warmIdx >= warmList.length || atlasFull;
}

/* ---------- MARIPOSA de DOS ALAS (de frente, simétrica; el dibujo del ala sale de la imagen de referencia: contorno azul, celdas fucsia y turquesa,
   bordes dorados, motas naranjas y antenas rizadas). Se traza el ala izquierda en píxeles de la referencia y se refleja para la derecha. */
const BFLY = { s: 2.0, cx: 0, cy: 0, ax: 0, ay: 0, tilt: 0, lift: -34 };
const BFREF = { s: 2.0, ax: 155, ay: 195, tilt: 23 * Math.PI / 180 };   // referencia: tórax en (ax, ay), cuerpo inclinado 23°
const PTS = s => s.split(' ').map(p => p.split(',').map(Number));
const WING_OUT = [
  PTS('15,22 32,13 58,23 90,45 118,73 138,103 149,135 153,180 128,174 85,169 48,166 32,140 20,100 12,55'),   // ala superior
  PTS('149,186 112,175 62,171 26,175 8,186 3,206 14,226 40,241 70,239 100,226 126,210 143,196')];            // ala inferior
const WING_CELLS = [  // [polígono, color de relleno]
  [PTS('48,66 68,61 96,77 124,103 140,132 144,156 122,128 98,118 68,116 56,100'), 11],
  [PTS('45,118 80,121 112,130 128,146 142,164 104,161 66,159 50,142'), 11],
  [PTS('30,186 58,178 108,180 146,187 112,189 84,200 56,215 38,205'), 12]];
const BF_SPOTS = [[30, 30], [52, 36], [27, 50], [26, 72], [20, 196], [30, 221], [50, 231]];
// antena derecha en unidades del mundo (la izquierda es su reflejo): sube, se abre y se riza
const ANTENNA = PTS('6,68 22,125 46,178 76,218 102,234 118,224 116,210 104,208 101,217');
function pathPicker(polys, closed) {   // elige un punto uniforme sobre el conjunto de líneas
  const seg = []; let tot = 0;
  polys.forEach(p => { for (let i = 0; i < p.length - (closed ? 0 : 1); i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); tot += l; seg.push([a, b, tot]); } });
  return r => { const d = r * tot; let k = 0; while (k < seg.length - 1 && seg[k][2] < d) k++; const [a, b] = seg[k], f = Math.random(); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
}
function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; }
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }
function pickIn(p) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let k = 0; k < 40; k++) { const x = x0 + Math.random() * (x1 - x0), y = y0 + Math.random() * (y1 - y0); if (inside(p, x, y)) return [x, y]; } return p[0]; }
const outPick = pathPicker(WING_OUT, true), cellPick = pathPicker(WING_CELLS.map(c => c[0]), true), antPick = pathPicker([ANTENNA], false);
const byArea = polys => { const a = polys.map(polyArea), t = a.reduce((x, y) => x + y, 0); return () => { let d = Math.random() * t, k = 0; while (k < a.length - 1 && d > a[k]) d -= a[k++]; return k; }; };
const outArea = byArea(WING_OUT), cellArea = byArea(WING_CELLS.map(c => c[0]));
// devuelve [x, y, paleta, esAla]: x = a un lado u otro del cuerpo (eje vertical), y = arriba
function butterflyPoint(antenna) {
  const j = () => (Math.random() - .5), side = Math.random() < .5 ? -1 : 1;
  if (antenna) {   // antenas finas y cortas con una bolita pequeña en la punta
    const tip = Math.random() < .12; let p = tip ? ANTENNA[ANTENNA.length - 1] : antPick(Math.random()); const rr = tip ? 7 : 1.1;
    return [side * (p[0] * .62 + j() * rr), 52 + (p[1] - 68) * 1.05 + j() * rr + BFLY.lift, 14, 0, 10 + j() * rr];
  }
  const r = Math.random(); let p, pal;
  if (r < .07) {   // cuerpo pequeño con VOLUMEN: cabeza redonda, tórax ovalado y abdomen fino que se estrecha, con anillos
    const q = Math.random(), a = Math.random() * 6.2832; let y, rad, col = 11;
    if (q < .2) { const v = Math.random() * 2 - 1; y = 48 + v * 11; rad = 11 * Math.sqrt(1 - v * v); }
    else if (q < .5) { const v = Math.random() * 2 - 1; y = 21 + v * 18; rad = 10.5 * Math.sqrt(1 - v * v) + 1; }
    else { const v = Math.random(); y = 3 - v * 68; const ring = Math.abs(Math.sin(v * 6 * Math.PI)); rad = (9 * Math.pow(1 - v, .6) + 1) * (.72 + .28 * ring); if (ring < .25) col = 14; }
    return [Math.cos(a) * rad, y + BFLY.lift, col, 0, Math.sin(a) * rad];
  }
  if (r < .34) { p = outPick(Math.random()); p = [p[0] + j() * 1.4, p[1] + j() * 1.4]; pal = 10; }
  else if (r < .57) { p = cellPick(Math.random()); p = [p[0] + j() * 1.2, p[1] + j() * 1.2]; pal = 14; }
  else if (r < .77) { const k = cellArea(); p = pickIn(WING_CELLS[k][0]); pal = WING_CELLS[k][1]; }
  else if (r < .83) { const s = BF_SPOTS[Math.floor(Math.random() * BF_SPOTS.length)], a = Math.random() * 6.2832, f = Math.sqrt(Math.random()) * 4.2; p = [s[0] + Math.cos(a) * f, s[1] + Math.sin(a) * f * .8]; pal = 13; }
  else { const k = outArea(); p = pickIn(WING_OUT[k]); for (let n = 0; n < 6 && WING_CELLS.some(c => inside(c[0], p[0], p[1])); n++) p = pickIn(WING_OUT[k]); pal = 10; }
  const dx = (p[0] - BFREF.ax) * BFREF.s, dy = -(p[1] - BFREF.ay) * BFREF.s, c = Math.cos(BFREF.tilt), sn = Math.sin(BFREF.tilt);
  const x = dx * c - dy * sn, y = dx * sn + dy * c;          // endereza el ala respecto al cuerpo
  return [side * Math.max(18, -x), y + BFLY.lift, pal, 1, (Math.random() - .5) * 8];    // misma ala a los dos lados
}

/* ---------- construcción de partículas ---------- */
function build(density) {
  const R = mulberry(20260625);
  const rand = () => R(), uni = (a, b) => a + (b - a) * R(), choice = a => a[(R() * a.length) | 0];
  const normal = (m, s) => m + s * Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
  const sd = Math.sqrt(density), rows = [];
  const pickPetal = size => { const r = rand();
    if (size >= 5 && r < .40) return choice(WORD_IDS); if (size >= 3 && r < .38) return choice(SHORT_IDS);
    if (size >= 2 && r < .20) return choice(SHORT_IDS); return choice([...SYM_IDS, ...SYM_IDS.slice(0, 3)]); };
  const pickSmall = size => (size >= 3 && rand() < .35 && SHORT_IDS.length) ? choice(SHORT_IDS) : choice(SYM_IDS);
  const pickStem = size => { const r = rand(); if (size >= 1 && r < .08) return TOKENS.indexOf('grow()'); if (r < .62) return choice(STEM_IDS); return choice(SYM_IDS.slice(0, 3)); };
  // fila: [kind, grp, U, V, tok, size, pal, lvl0, tl]
  // --- ROSA (idéntica a World.build del repo) ---
  const n = Math.max(40, Math.floor(330 * density));
  for (let i = 0; i < n; i++) { const h = (i + rand()) / n, edge = rand() < .45;
    const v = edge ? (rand() < .5 ? -1 : 1) * uni(.85, 1) : uni(-.8, .8), size = choice([0, 1, 1, 2]);
    rows.push([STEM, 0, h, v, pickStem(size), size, PAL_GREEN, (edge ? 4.2 : 2.6) + rand() * .9 + .5 * h, T_STEM[0] + (T_STEM[1] - T_STEM[0]) * (.92 * h + .08 * rand())]); }
  for (let li = 0; li < LEAVES.length; li++) {
    const nu = Math.max(4, Math.floor(11 * sd)), nv = Math.max(3, Math.floor(7 * sd)), frac = li / LEAVES.length;
    const leafTl = u => T_LEAF[0] + (T_LEAF[1] - T_LEAF[0]) * Math.min(1, .75 * frac + .13 * u + .12 * rand());
    for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) { const u = .06 + .94 * ((iu + rand()) / nu), v = -.88 + 1.76 * ((iv + rand()) / nv), size = choice([1, 2, 2, 3]);
      rows.push([LEAF, li, u, v, pickSmall(size), size, PAL_GREEN, 2.0 + 1.6 * u + rand() * .9, leafTl(u)]); }
    const ne = Math.max(5, Math.floor(12 * sd));
    for (const sgn of [-1, 1]) for (let j = 0; j < ne; j++) { const u = .10 + .88 * ((j + rand()) / ne), size = choice([2, 2, 3]);
      rows.push([LEAF, li, u, sgn * .98, pickSmall(size), size, PAL_GREEN, 4.2 + rand() * .9, leafTl(u)]); }
    const nvein = Math.max(5, Math.floor(9 * sd));
    for (let j = 0; j < nvein; j++) { const u = .06 + .90 * ((j + rand()) / nvein), size = choice([1, 2]);
      rows.push([LEAF, li, u, uni(-.06, .06), pickSmall(size), size, PAL_GREEN, 4.6 + rand() * .7, leafTl(u)]); }
  }
  const glLayer = [], glPhi = [], glPh = [], glWo = [];
  const outerGroups = LCOUNT[0] + LCOUNT[1], innerGroups = LCOUNT[2] + LCOUNT[3] + LCOUNT[4]; let outerRank = 0, innerRank = 0;
  const OPTS = { 0: [3, 4, 4, 5, 5, 6], 1: [3, 4, 4, 5, 5], 2: [2, 3, 3, 4, 4], 3: [2, 2, 3, 3, 4], 4: [1, 2, 2, 3], 5: [2, 3, 3] };
  for (let kk = 0; kk < 6; kk++) {
    const nPet = LCOUNT[kk], gu = Math.max(3, Math.round(LGRID[kk][0] * sd)), gv = Math.max(2, Math.round(LGRID[kk][1] * sd)), ne = Math.max(3, Math.floor(Math.floor(LEDGE[kk] * sd) / 2));
    for (let i = 0; i < nPet; i++) {
      const g = glLayer.length; glLayer.push(kk); glPhi.push(LPHASE[kk] + 2 * PI * i / nPet + uni(-.12, .12)); glPh.push(uni(0, 2 * PI)); glWo.push(kk * .28 + rand() * .25);
      let rank; if (kk <= 1) { rank = outerRank / outerGroups; outerRank++; } else if (kk <= 4) { rank = innerRank / innerGroups; innerRank++; } else rank = i / nPet;
      const launch = (u, edge) => { let ws, we, f;
        if (kk === 5) { [ws, we] = T_SEPAL; f = .7 * rank + .3 * rand(); }
        else if (kk <= 1) { [ws, we] = T_OUTER; f = edge ? .5 * rank + .12 * rand() : .38 + .62 * (.7 * rank + .3 * rand()); }
        else { [ws, we] = T_INNER; f = .75 * rank + .15 * u + .10 * rand(); }
        return ws + (we - ws) * Math.min(f, 1); };
      const baseSize = edge => Math.min(choice(OPTS[kk]) + (edge ? 1 : 0), NSZ - 1), palFor = () => (kk < 5 && rand() < .10) ? PAL_INNER : LPAL[kk];
      for (let iu = 0; iu < gu; iu++) for (let iv = 0; iv < gv; iv++) { const u = .06 + .94 * ((iu + rand()) / gu), v = -.93 + 1.86 * ((iv + rand()) / gv);
        let size = baseSize(false); const tok = kk < 5 ? pickPetal(size) : pickSmall(size); if (LONG_IDS.includes(tok)) size = Math.min(size, 3);
        rows.push([PETAL, g, u, v, tok, size, palFor(), (.8 + 3.4 * Math.pow(u, 1.3) + rand() * .7) * (kk >= 3 ? .85 : 1), launch(u, false)]); }
      for (const sgn of [-1, 1]) for (let j = 0; j < ne; j++) { const u = .12 + .86 * ((j + rand()) / ne); let size = baseSize(true);
        const tok = kk < 5 ? pickPetal(size) : pickSmall(size); if (LONG_IDS.includes(tok)) size = Math.min(size, 3);
        rows.push([PETAL, g, u, sgn * .99, tok, size, palFor(), 3.4 + 1.4 * u + rand() * .6, launch(u, true)]); }
    }
  }
  const nC = Math.max(30, Math.floor(100 * density));
  for (let i = 0; i < nC; i++) { const size = choice([1, 2, 2, 3]), r = rand(), pal = r < .70 ? PAL_CENTER : r < .90 ? PAL_INNER : PAL_MIDDLE;
    rows.push([CENTER, 0, i, 0, pickSmall(size), size, pal, 3.4 + rand() * 1.6, T_CENTER[0] + (T_CENTER[1] - T_CENTER[0]) * (.85 * i / nC + .15 * rand())]); }
  const nR = rows.length;
  // --- LUNA: esfera (espiral áurea), glifos de la misma familia ---
  // mares y cráteres precalculados (textura fija sobre la esfera); 28 % de los puntos forman una capa interior (relleno)
  const nM = Math.floor(12500 * density);
  const rv = () => { const a = uni(0, 6.2832), y = uni(-1, 1), r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };
  const craters = Array.from({ length: 80 }, () => [...rv(), uni(.035, .2)]), maria = Array.from({ length: 6 }, () => [...rv(), uni(.35, .65)]);
  for (let i = 0; i < nM; i++) {
    const lat = Math.asin(1 - 2 * (i + .5) / nM), lon = (i * GOLDEN) % (2 * PI), cl = Math.cos(lat), px = cl * Math.cos(lon), py = Math.sin(lat), pz = cl * Math.sin(lon);
    let tex = .85 + rand() * .3, rim = false;
    for (const m of maria) { const d = Math.acos(clip(px * m[0] + py * m[1] + pz * m[2], -1, 1)); if (d < m[3]) tex *= 1 - .5 * sm(1 - d / m[3]); }
    for (const c of craters) { const d = Math.acos(clip(px * c[0] + py * c[1] + pz * c[2], -1, 1)); if (d < c[3] * 1.15) { if (d < c[3] * .8) tex *= .8; else { tex += .65; rim = true; } } }
    const size = rim ? choice([2, 3, 3]) : choice([1, 2, 2, 3]), inner = rand() < .28;
    const tok = rim ? choice([SYM_IDS[0], SYM_IDS[1]]) : tex < .55 ? SYM_IDS[2] : (size >= 3 && rand() < .25 ? choice(SHORT_IDS) : choice(SYM_IDS.slice(0, 3)));
    const row = [MOON, 0, lon, lat, tok, size, PAL_MOON, .85 + rand() * .45, .5 + 9 * ((lat + PI / 2) / PI * .8 + .2 * rand())];
    row[9] = clip(tex, .25, 1.7); row[10] = inner ? .9 : 1; rows.push(row); }
  const nM_end = rows.length;
  // --- AURORA: cortinas verticales de glifos ---
  const nA = Math.floor(16500 * Math.min(density, 1.5)), RIBS = 5, cols = 220, perRib = Math.floor(nA / RIBS), per = Math.max(2, Math.floor(perRib / cols));
  const aurPal = [5, 6, 7, 8, 5];
  for (let r = 0; r < RIBS; r++) for (let c = 0; c < cols; c++) for (let j = 0; j < per; j++) {
    const u = (c + rand()) / cols, v = Math.pow(rand(), 1.7), size = choice([0, 1, 1, 2, 2]);
    const tok = size >= 2 && rand() < .3 ? choice(SHORT_IDS) : choice(SYM_IDS);
    rows.push([AUR, r, u, v, tok, size, aurPal[r], .9 + 3.6 * Math.pow(1 - v, 1.5) + rand() * .6, .5 + 10 * (u * .7 + .3 * rand())]); }

  // --- CORAZÓN rojo (poco denso) que aparece un momento en el centro de la esfera ---
  for (let k = 0; k < 380; k++) rows.push([AUR, 10, rand(), rand(), choice(SYM_IDS), choice([1, 1, 2]), choice([PAL_OUTER, PAL_OUTER, PAL_MIDDLE]), 2.4 + rand() * .8, .5]);
  const N = rows.length, w = { N, nR, nM0: nR, nM1: nM_end, nA0: nM_end, nCenter: nC };
  const f32 = () => new Float32Array(N);
  w.kind = new Uint8Array(N); w.grp = new Int16Array(N); w.tok = new Uint8Array(N); w.size = new Uint8Array(N); w.pal = new Uint8Array(N);
  for (const k of ['U', 'V', 'lvl0', 'tl', 'dur', 'appear', 'sx', 'sy', 'sz', 'amp', 'w1', 'w2', 'p1', 'p2', 'swirl', 'twW', 'twPh', 'rot', 'gs', 'rk', 'mt', 'sh',
    'WP', 'BX', 'BY', 'BZ', 'SX', 'SY', 'SZ', 'CL', 'SL', 'CU', 'SU', 'X', 'Y', 'Z', 'TX', 'TY', 'TZ', 'PX', 'PY', 'PZ', 'LV']) w[k] = f32();
  w.aux = new Uint8Array(N); w.tinit = new Uint8Array(N); w.seen = new Uint8Array(N); w.palB = new Uint8Array(N); w.wing = new Uint8Array(N); w.pal0 = new Uint8Array(N);
  rows.forEach((r, i) => { w.kind[i] = r[0]; w.grp[i] = r[1]; w.U[i] = r[2]; w.V[i] = r[3]; w.tok[i] = r[4]; w.size[i] = r[5]; w.pal[i] = r[6]; w.lvl0[i] = r[7]; w.tl[i] = r[8]; w.mt[i] = r[9] === undefined ? 1 : r[9]; w.sh[i] = r[10] === undefined ? 1 : r[10]; });
  for (let i = 0; i < N; i++) {
    const k = w.kind[i], ent = i < nR ? 0 : i < nM_end ? 1 : 2; if (k === PETAL) { const uu = clip(w.U[i], 1e-4, 1); w.WP[i] = 1.2 * Math.pow(Math.sin(PI * uu), .45) * (.55 + .45 * uu); }
    w.dur[i] = uni(1.5, 2.8); w.appear[i] = w.tl[i] - 1.1; if (rand() < .07 && k !== STEM) w.appear[i] = Math.min(w.appear[i], uni(.2, 3.0));
    if (ent === 1) { w.CL[i] = Math.cos(w.V[i]); w.SL[i] = Math.sin(w.V[i]); w.CU[i] = Math.cos(w.U[i]); w.SU[i] = Math.sin(w.U[i]); }
    if (ent === 0) {
      if (k === STEM) { w.sx[i] = normal(0, 150); w.sy[i] = -uni(95, 155); w.sz[i] = uni(-150, 150); w.rot[i] = uni(-6, 6); }
      else { w.sx[i] = uni(-470, 470); w.sy[i] = uni(-55, 685); w.sz[i] = uni(-300, 300); w.rot[i] = uni(-18, 18); }
      w.gs[i] = 1; w.amp[i] = uni(6, 26);
    } else if (ent === 1) { w.sx[i] = MF[0] + uni(-1800, 1800); w.sy[i] = MF[1] + uni(-1200, 1200); w.sz[i] = MF[2] + uni(-1500, 1500); w.rot[i] = uni(-18, 18); w.gs[i] = 1.2; w.amp[i] = uni(20, 90); }
    else { w.sx[i] = uni(-2200, 2200); w.sy[i] = uni(-300, 1900); w.sz[i] = uni(-4200, -1500); w.rot[i] = uni(-8, 8); w.gs[i] = 2.2; w.amp[i] = uni(30, 130); }
    if (ent === 2) w.WP[i] = rand() - .5;
    if (ent === 2) { const gx = normal(0, 1), gy = normal(0, 1), gz = normal(0, 1), gl = Math.hypot(gx, gy, gz) || 1, rs = 330 * (.8 + .2 * rand()); w.SX[i] = gx / gl * rs; w.SY[i] = gy / gl * rs; w.SZ[i] = gz / gl * rs; }   // esfera final
    w.w1[i] = uni(.25, .9); w.w2[i] = uni(.25, .9); w.p1[i] = uni(0, 6.2832); w.p2[i] = uni(0, 6.2832);
    w.swirl[i] = uni(-.35, .35); w.twW[i] = uni(1.2, 3.5); w.twPh[i] = uni(0, 6.2832); w.rk[i] = rand(); w.aux[i] = rand() < .5 ? 1 : 0;
    if (ent === 2 && w.grp[i] < 10) { const ant = i % 60 === 0, q = butterflyPoint(ant); w.BX[i] = q[0]; w.BY[i] = q[1]; w.BZ[i] = q[4]; w.palB[i] = q[2]; w.wing[i] = q[3]; if (ant) w.rk[i] = rand() * .55; }
  }
  w.pal0.set(w.pal);
  w.glLayer = glLayer; w.glPhi = glPhi; w.glPh = glPh; w.glWo = glWo; w.G = glLayer.length; w.coreGroup = glLayer.indexOf(4);
  // candidatos a destello
  w.cand = []; for (let i = 0; i < N; i++) if (w.kind[i] === PETAL || w.kind[i] === MOON || w.kind[i] === AUR) w.cand.push(i);
  // polvo de la rosa (130) y estrellas del cielo
  w.du = []; const dpal = [PAL_INNER, PAL_CENTER, PAL_MIDDLE, PAL_INNER], dw = [.35, .3, .2, .15];
  for (let i = 0; i < 130; i++) { const orbit = i >= 65; let r = rand(), ci = 0, a = 0; for (; ci < 3; ci++) { a += dw[ci]; if (r < a) break; }
    w.du.push({ orbit, x: uni(-520, 520), y: uni(0, 800), z: uni(-400, 400), vy: uni(5, 16), amp: uni(8, 30), w: uni(.2, .7), ph: uni(0, 6.2832), tw: uni(.8, 2.6),
      th: uni(0, 6.2832), om: uni(.05, .16) * (rand() < .5 ? -1 : 1), r: uni(250, 390), rad: choice([1, 1, 1, 2, 2, 3]), appear: orbit ? uni(8, 20) : uni(0, 5), pal: dpal[ci] }); }
  w.stars = []; for (let i = 0; i < 600; i++) { const a = uni(0, 2 * PI), y = uni(-.25, 1), r = Math.sqrt(1 - y * y);
    w.stars.push({ x: r * Math.cos(a), y, z: r * Math.sin(a), tw: uni(.5, 2.5), ph: uni(0, 6.28), s: choice([1, 1, 1, 2]), c: choice([[200, 215, 255], [255, 235, 245], [255, 240, 205]]) }); }
  // buffers de render
  w.bIdx = new Int32Array(N); w.bX = new Float32Array(N); w.bY = new Float32Array(N); w.bS = new Float32Array(N); w.bKey = new Int32Array(N); w.bA = new Float32Array(N);
  w.bBk = new Int32Array(N); w.bCz = new Float32Array(N); w.order = new Int32Array(N); w.cnt = new Int32Array(4098);
  W = w; maxDraw = innerWidth < 600 ? 11000 : 19000; quality = 1; return w;
}

/* ---------- geometría ---------- */
const pt = { x: 0, y: 0 };
function stemPoint(h, T, tau) { const topY = HEAD_Y + .12 * Math.cos(tau) * UNIT; pt.y = STEM_BASE_Y + (topY - STEM_BASE_Y) * h;
  pt.x = HEAD_X + STEM_BOW * Math.sin(PI * h) + STEM_SWAY * h * h * Math.sin(.7 * T + 1.2 * h); }
const pe = { x: 0, y: 0, z: 0 };
function petalEval(u, v, a0, c, L, Wd, r0, z0, phi, ok, ph, T, ov, ct, st, cxo, cy, wp) {
  if (Math.abs(c) < 1e-3) c = 1e-3;
  const a = a0 + c * u, s = L / c * (Math.cos(a0) - Math.cos(a)); let z = L / c * (Math.sin(a) - Math.sin(a0)) + z0;
  const uu = clip(u, 1e-4, 1), w = Wd * (wp >= 0 ? wp : 1.2 * Math.pow(Math.sin(PI * uu), .45) * (.55 + .45 * uu)), R = s + r0, ang = phi + clip(v * w / Math.max(R, .14), -1.3, 1.3);
  z += .10 * ok * u * v * v + .03 * ov * u * u * Math.sin(4 * v + 6 * u - 1.7 * T + ph);
  const Xw = R * Math.cos(ang), Yw = R * Math.sin(ang);
  pe.x = cxo + Xw * UNIT; pe.y = (STEM_BASE_Y - cy) + (z * ct - Yw * st) * UNIT; pe.z = (Yw * ct + z * st) * UNIT;
}

const G6 = 8; const a0g = new Float64Array(G6 * 8), cgA = new Float64Array(G6 * 8), Lg = new Float64Array(G6 * 8), phig = new Float64Array(G6 * 8), okg = new Float64Array(G6 * 8), r0g = new Float64Array(G6 * 8);
const openL = new Float64Array(6), LB = new Float64Array(8);
let roseOv = 0, roseBloom = 0;

function computeRose(w, T) {
  const ov = sm((T - OPEN_START) / TOTAL_OPEN), bloom = sm((T - OPEN_START - TOTAL_OPEN * .55) / (TOTAL_OPEN * .45 + .01));
  roseOv = ov; roseBloom = bloom;
  const tau = TILT_CLOSED + (TILT_OPEN - TILT_CLOSED) * ov, ct = Math.cos(tau), st = Math.sin(tau), cxo = STEM_SWAY * Math.sin(.7 * T + 1.2), cy = HEAD_Y;
  for (let l = 0; l < 6; l++) openL[l] = sm((T - OPEN_START - LDELAY[l]) / OPEN_DUR);
  for (let g = 0; g < w.G; g++) { const l = w.glLayer[g], ok = openL[l]; okg[g] = ok;
    a0g[g] = A0C[l] * (1 - ok) + A0O[l] * ok + .03 * ov * Math.sin(1.1 * T + w.glPh[g]); cgA[g] = CCL[l] * (1 - ok) + COP[l] * ok;
    Lg[g] = LLEN[l] * (1 + .05 * ok); phig[g] = w.glPhi[g] + .02 * ov * Math.sin(.7 * T + 1.7 * w.glPh[g]); r0g[g] = LR0C[l] * (1 - ok) + LR0[l] * ok; }
  for (let l = 0; l < 4; l++) { stemPoint(LEAVES[l][0], T, tau); LB[l * 2] = pt.x; LB[l * 2 + 1] = pt.y; }
  const waveStem = ((T * .22) % 1.5) - .25, waveGate = sm((T - OPEN_START - 2) / 4), cfac = .25 + .75 * sm((T - OPEN_START) / 6);
  // centro (espiral áurea)
  const gi = w.coreGroup; let cc = cgA[gi]; if (Math.abs(cc) <= 1e-3) cc = 1e-3; const a0c = a0g[gi], Lc = Lg[gi];
  const aTip = a0c + cc * .92, s4 = Lc / cc * (Math.cos(a0c) - Math.cos(aTip)), z4 = Lc / cc * (Math.sin(aTip) - Math.sin(a0c)), rcen = .85 * (s4 + r0g[gi]) + .02;
  const { kind, grp, U, V, X, Y, Z, TX, TY, TZ, LV, tinit, aux } = w; const f3 = frameNo % 3;
  for (let i = 0; i < w.nR; i++) {
    if (T < w.appear[i] || w.rk[i] > eff) { LV[i] = 0; w.seen[i] = 0; continue; } if (w.seen[i] && ((i + frameNo) & 1)) continue; w.seen[i] = 1;
    const k = kind[i], upd = (i + f3) % 3 === 0 || !tinit[i]; let bump = 0;
    if (k === STEM) {
      const h = U[i]; stemPoint(h, T, tau); const R = 5 + (1 - h) * 3.5, vv = V[i];
      X[i] = pt.x - 500 + vv * R; Y[i] = STEM_BASE_Y - pt.y; Z[i] = (aux[i] ? 1 : -1) * Math.sqrt(Math.max(0, 1 - vv * vv)) * R;
      if (upd) { stemPoint(clip(h - .01, 0, 1), T, tau); const x1 = pt.x, y1 = pt.y; stemPoint(clip(h + .01, 0, 1), T, tau); TX[i] = pt.x - x1; TY[i] = -(pt.y - y1); TZ[i] = 0; tinit[i] = 1; }
      bump = .45 * Math.exp(-Math.pow((h - waveStem) / .07, 2)) * ov;
    } else if (k === LEAF) {
      const lid = grp[i], lv = LEAVES[lid], hb = lv[0], side = lv[1], L = lv[2], lift = lv[3] + .05 * Math.sin(.9 * T + hb * 7), u = U[i], v = V[i], omu = 1 - u, az = LEAF_AZ[lid];
      let px = 2 * omu * u * (.5 * L) + u * u * L, py = 2 * omu * u * (.34 * L) + u * u * (.16 * L), tx = 2 * omu * (.5 * L) + 2 * u * (.5 * L); const ty = 2 * omu * (.34 * L) + 2 * u * (-.18 * L);
      const nrm = Math.hypot(tx, ty) || 1, wl = .20 * L * Math.pow(Math.sin(PI * Math.pow(clip(u, 1e-4, 1), .85)), .7);
      px = (px + (-ty / nrm) * v * wl) * side; py = py + (tx / nrm) * v * wl; tx *= side;
      const rot = side * lift, cr = Math.cos(rot), sr = Math.sin(rot), sxl = (px * cr - py * sr) * UNIT, syl = (px * sr + py * cr) * UNIT, caz = Math.cos(az), saz = Math.sin(az);
      X[i] = LB[lid * 2] - 500 + sxl * caz; Z[i] = sxl * saz; Y[i] = STEM_BASE_Y - LB[lid * 2 + 1] + syl;
      const tl = tx * cr - ty * sr; TX[i] = tl * caz; TZ[i] = tl * saz; TY[i] = tx * sr + ty * cr; tinit[i] = 1;
      bump = .6 * Math.exp(-Math.pow((u - (((T * .30 + hb * .5) % 1.7) - .3)) / .12, 2)) * ov;
    } else if (k === PETAL) {
      const g = grp[i], l = w.glLayer[g], u = U[i], v = V[i];
      petalEval(u, v, a0g[g], cgA[g], Lg[g], LW[l], r0g[g], LZ0[l], phig[g], okg[g], w.glPh[g], T, ov, ct, st, cxo, cy, w.WP[i]);
      X[i] = pe.x; Y[i] = pe.y; Z[i] = pe.z;
      if (upd) { const x0 = pe.x, y0 = pe.y, z0 = pe.z, du = u > .95 ? -.04 : .04, sg = Math.sign(du);
        petalEval(u + du, v, a0g[g], cgA[g], Lg[g], LW[l], r0g[g], LZ0[l], phig[g], okg[g], w.glPh[g], T, ov, ct, st, cxo, cy, -1);
        TX[i] = (pe.x - x0) * sg; TY[i] = (pe.y - y0) * sg; TZ[i] = (pe.z - z0) * sg; tinit[i] = 1; }
      bump = Math.exp(-Math.pow((u - (((T * .33 + w.glWo[g]) % 1.8) - .4)) / .10, 2)) * waveGate;
    } else { // CENTER
      const kk = U[i], rf = Math.sqrt((kk + .5) / w.nCenter), r = rcen * rf, zz = z4 + .05 * (1 - rf * rf), th = kk * GOLDEN + .10 * T;
      let Xw = r * Math.cos(th), Yw = r * Math.sin(th);
      const ax = cxo + Xw * UNIT, ay = (STEM_BASE_Y - cy) + (zz * ct - Yw * st) * UNIT, az2 = (Yw * ct + zz * st) * UNIT + 3;
      Xw = r * Math.cos(th + .15); Yw = r * Math.sin(th + .15);
      X[i] = ax; Y[i] = ay; Z[i] = az2; TX[i] = cxo + Xw * UNIT - ax; TY[i] = (STEM_BASE_Y - cy) + (zz * ct - Yw * st) * UNIT - ay; TZ[i] = 0; tinit[i] = 1;
    }
    finish(w, i, T, bloom, bump, k === CENTER ? cfac : 1);
  }
}

// vuelo de formación + brillo (idéntico al del repo)
function finish(w, i, T, bloom, bump, mul) {
  const e = smr((T - w.tl[i]) / w.dur[i]), a = w.amp[i], fade = clip((T - w.appear[i]) / .9, 0, 1);
  if (e >= 1) {   // ya llegó a su sitio: sin vuelo, solo el brillo (mucho más barato)
    w.PX[i] = w.X[i]; w.PY[i] = w.Y[i]; w.PZ[i] = w.Z[i];
    w.LV[i] = (w.lvl0[i] + .5 * Math.sin(w.twW[i] * T + w.twPh[i]) + .5 * bloom + .3 * bloom * Math.sin(.9 * T) + 2.4 * bump) * fade * mul; return;
  }
  const wx = w.sx[i] + a * Math.sin(w.w1[i] * T + w.p1[i]), wy = w.sy[i] + a * Math.cos(w.w2[i] * T + w.p2[i]), wz = w.sz[i] + a * Math.sin(w.w1[i] * T * .7 + w.p2[i]);
  const chx = w.X[i] - wx, chy = w.Y[i] - wy, sw = w.swirl[i] * Math.sin(PI * e);
  w.PX[i] = wx + chx * e - chy * sw; w.PY[i] = wy + chy * e + chx * sw; w.PZ[i] = wz + (w.Z[i] - wz) * e;
  w.LV[i] = (w.lvl0[i] + .5 * Math.sin(w.twW[i] * T + w.twPh[i]) + .5 * bloom + .3 * bloom * Math.sin(.9 * T) + 1.8 * Math.sin(PI * e) + 2.4 * bump) * fade * mul;
}

let prevM = [0, 0, 0];
function computeMoon(w, T, t) {
  const bloom = sm((T - 9) / 6), spin = .05 * T, gate = sm((T - 8) / 4), wpb = (T * .2) % 1.6 - .3, cSp = Math.cos(spin), sSp = Math.sin(spin);
  const mpar = (t - cfg.tRose) > 6 ? 3 : 1;   // solo en el fondo (se acompaña la órbita) se recalcula 1 de cada 4 cuadros
  // la luna ORBITA la flor: su azimut avanza con el tiempo (y sube y baja un poco, órbita inclinada) y su luz se recalcula para ver siempre una fase
  const phiM = MOON_PHI + MOON_W * Math.max(0, t - cfg.tRose), thM = MOON_TH + .14 * Math.sin(phiM - MOON_PHI), MBt = sph(phiM, thM, RS);
  const mdx = MBt[0] - prevM[0], mdy = MBt[1] - prevM[1], mdz = MBt[2] - prevM[2]; prevM = MBt;
  const dnx = Math.sin(phiM) * Math.cos(thM), dny = Math.sin(thM), dnz = Math.cos(phiM) * Math.cos(thM), sn = Math.hypot(dnz, dnx) || 1;     // dirección centro→luna
  let blx = .3 * -dnx + .95 * (dnz / sn), bly = .3 * -dny, blz = .3 * -dnz + .95 * (-dnx / sn); const bln = Math.hypot(blx, bly, blz) || 1; blx /= bln; bly /= bln; blz /= bln;
  for (let i = w.nM0; i < w.nM1; i++) {
    if (T < w.appear[i] || w.rk[i] > eff) { w.LV[i] = 0; w.seen[i] = 0; continue; } if (w.seen[i] && ((i + frameNo) & mpar)) { if (mpar === 3 && t >= cfg.tRose) { w.PX[i] += mdx; w.PY[i] += mdy; w.PZ[i] += mdz; } continue; } w.seen[i] = 1;
    const lon = w.U[i] + spin, cl = w.CL[i], nx = cl * (w.CU[i] * cSp - w.SU[i] * sSp), ny = w.SL[i], nz = cl * (w.SU[i] * cSp + w.CU[i] * sSp);   // senos/cosenos precalculados (la luna es lo más caro del paseo)
    // escenario → fondo del cielo (a partir de que empieza la rosa), con barrido de abajo hacia arriba
    const b = sm(clip((t - cfg.tRose - 1.1 * (.5 + .5 * ny)) / 3, 0, 1)), R = (MRF + (MRB - MRF) * b) * w.sh[i];
    w.X[i] = MF[0] + (MBt[0] - MF[0]) * b + R * nx; w.Y[i] = MF[1] + (MBt[1] - MF[1]) * b + R * ny; w.Z[i] = MF[2] + (MBt[2] - MF[2]) * b + R * nz;
    w.TX[i] = -nz; w.TY[i] = 0; w.TZ[i] = nx; w.tinit[i] = 1; w.gs[i] = 1.2 + 1.2 * (MRB / MRF - 1) * b;
    const lx = L_FG[0] + (blx - L_FG[0]) * b, ly = L_FG[1] + (bly - L_FG[1]) * b, lz = L_FG[2] + (blz - L_FG[2]) * b;
    const nl = Math.max(0, nx * lx + ny * ly + nz * lz), lit = Math.sqrt(nl) * Math.sqrt(Math.sqrt(nl)) * w.mt[i];     // ≈ nl^.75 (sin Math.pow)     // sombra (fase) × textura de mares/cráteres
    const bump = Math.exp(-Math.pow(((lon / (2 * PI)) % 1 - wpb) / .09, 2)) * gate * (.4 + lit);
    finish(w, i, T, bloom, bump, 1);
    w.LV[i] += 4.4 * lit * clip((T - w.appear[i]) / 1.5, 0, 1);
    if (T - w.appear[i] > 1 && w.LV[i] < 1.05) w.LV[i] = 1.05;      // el lado oscuro ya no parpadea
    if (lit === 0 && w.aux[i] && nx * (cam.x - w.X[i]) + ny * (cam.y - w.Y[i]) + nz * (cam.z - w.Z[i]) < 0) w.LV[i] = 0;   // cara oculta y oscura: se dibuja la mitad (selección fija, sin parpadeo)
  }
}

// aurora: cortinas CURVAS en varias capas (5). Cada capa ondula de forma distinta (base, altura, profundidad) y tiene rayos verticales;
// el mismo trazo sirve para el escenario inicial (un arco) y para el anillo de 360° del fondo (ring: más gruesa, con volumen y menos ondulada: sin aspecto de hebras).
let ax = 0, ay = 0, az = 0;
function aurPt(R0, phi, u, v, r, T, ring, dz) {
  const A = ring ? .6 : 1;
  const bY = 380 + r * (ring ? 190 : 140) + A * (280 * Math.sin(2 * phi + r * 1.9 + .35 * T) + 160 * Math.sin(5 * phi - r * 2.3 - .6 * T) + 70 * Math.sin(11 * phi + r + .9 * T));
  const rays = .5 + .5 * Math.sin(u * 6.2832 * 29 + r * 4 + .8 * T);
  const hgt = (640 + 150 * (r % 3)) * (ring ? 1.55 : 1) * (.55 + .45 * (.5 + .5 * Math.sin(3 * phi + r * 2.1 - .5 * T))) * (ring ? .8 + .35 * rays : .6 + .55 * rays);
  const Rr = R0 + (r - 2) * 330 + A * (240 * Math.sin(3 * phi + .6 * T + r) + 110 * Math.sin(8 * phi - T)) + dz;
  ax = Rr * Math.sin(phi); az = Rr * Math.cos(phi); ay = bY + (ring ? v * (2 - v) : v) * hgt;
}
function offView(x, y, z) {   // ¿queda claramente fuera del encuadre? (con margen amplio)
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, cz = dx * cam.fx + dy * cam.fy + dz * cam.fz; if (cz < -200) return true;
  return Math.abs(dx * cam.rx + dy * cam.ry + dz * cam.rz) > cz * (hw / F) * 1.35 + 450 || Math.abs(dx * cam.ux + dy * cam.uy + dz * cam.uz) > cz * (hh / F) * 1.35 + 450;
}
function computeAur(w, T, t) {
  const bloom = sm((T - 10) / 6), gate = sm((T - 6) / 4), TWO = 2 * PI, caz = Math.atan2(cam.fx, cam.fz);   // caz: hacia dónde mira la cámara
  // 1) AURORA en cortinas curvas → 2) se va convirtiendo en MARIPOSA (la cámara le da una vuelta) → 3) se recoge en una ESFERA pequeña que pierde densidad → 4) se EXPANDE en espiral y queda el ANILLO
  const mB = sm((T - BF.m0) / (BF.m1 - BF.m0)), mS = sm((T - BF.s0) / (BF.s1 - BF.s0)), spin = T > BF.s0 ? .03 * (T - BF.s0) * (T - BF.s0) : 0;
  const kS = 1 - .8 * sm((T - BF.s1) / (BF.expl - BF.s1));                       // la esfera se hace cada vez más pequeña
  const fAmp = .95 * (1 - mS), fPh = T * 4.6, cs = Math.cos(spin), ss = Math.sin(spin), puls = (1 + .07 * Math.sin(T * 3)) * kS;
  const ex = clip((T - BF.expl) / BF.explDur, 0, 1), mix = ex, settled = T > BF.expl + BF.explDur + .4;
  const tp = T * .85;                // el anillo se mueve un 15 % más lento
  const thrB = (.62 - .36 * mB + .04 * mS) * (1 - .8 * sm((T - BF.s0 - 1) / 8));     // cortinas con menos partículas, mariposa ligera y delicada, esfera cada vez más rala
  const th_ = BFLY.tilt * (1 - mS), tc = Math.cos(th_), ts = Math.sin(th_), bOx = (BFLY.ax - BFLY.cx) * BFLY.s * (1 - mS), bOy = -(BFLY.ay - BFLY.cy) * BFLY.s * (1 - mS);
  const hv = sm((T - 49.5) / 2) * (1 - sm((T - 56.5) / 1.8)), thrH = thrB * (1 - .6 * hv);    // mientras está el corazón, la esfera se aclara para dejarlo ver
  const thr = T >= BF.expl ? thrH + (1 - thrH) * sm(ex) : thrH;             // al expandirse van apareciendo poco a poco (sin saltos)
  const par = settled ? 1 : (T < BF.m0 ? 1 : 0);   // mariposa, esfera y expansión en cada cuadro: sin temblor en las formas
  const arot = .038 * Math.max(0, T - BF.expl);                    // el anillo gira despacio alrededor del mundo: la aurora siempre está en movimiento
  const flash = T >= BF.expl ? Math.exp(-(T - BF.expl) * 1.0) : 0;
  for (let i = w.nA0; i < w.N; i++) {
    if (w.grp[i] >= 10) {   // corazón rojo: sus partículas llegan flotando desde la esfera, forman el corazón, late y se abre suavemente al expandirse
      if (T < 48.5 || T > BF.expl + 1.4 || w.rk[i] > eff) { w.LV[i] = 0; w.seen[i] = 0; continue; }
      const d = w.p1[i] * .159155, kIn = smr(clip((T - 48.8 - d * 1.8) / 3, 0, 1)), kOut = smr(clip((T - 56.6 - d * .6) / 2.2, 0, 1)), vis = sm(clip((T - 48.8 - d * 1.8) / 1.6, 0, 1)) * (1 - kOut);
      if (vis < .01) { w.LV[i] = 0; continue; }
      const a = w.U[i] * TWO, hh = w.V[i] < .5 ? 1 : Math.sqrt((w.V[i] - .5) * 2), hs = Math.sin(a), hx = 16 * hs * hs * hs * hh, hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * hh;
      const sc = Math.min(BF.heartR, 300 * kS * .55) / 17 * (1 + .05 * Math.sin(T * 5)) * (1 - .75 * kOut);      // nunca más grande que la esfera; al final se recoge hacia el centro
      const hyr = hy < -4 ? -4 + (hy + 4) * .68 : hy, tx = BF.cx + hx * sc * .9, ty = BF.cy + hyr * sc + 4, tz = BF.cz - hx * sc * .53;   // punta inferior redondeada
      const turn = (1 - kIn) * 2.2, ct0 = Math.cos(turn), st0 = Math.sin(turn), ox = w.SX[i] * kS * .8, oz = w.SZ[i] * kS * .8;   // origen: la superficie de la esfera, entrando en remolino
      const X0 = BF.cx + ox * ct0 - oz * st0, Z0 = BF.cz + ox * st0 + oz * ct0, Y0 = BF.cy + w.SY[i] * kS * .8;
      w.X[i] = w.PX[i] = X0 + (tx - X0) * kIn; w.Y[i] = w.PY[i] = Y0 + (ty - Y0) * kIn; w.Z[i] = w.PZ[i] = Z0 + (tz - Z0) * kIn;
      w.TX[i] = 0; w.TY[i] = 1; w.TZ[i] = 0; w.tinit[i] = 1; w.gs[i] = 1.5; w.seen[i] = 1;
      w.LV[i] = .9 + vis * (2.6 + .7 * Math.sin(w.twW[i] * T + w.twPh[i])); continue;
    }
    if (T < w.appear[i] || w.rk[i] > eff || w.rk[i] > thr) { w.LV[i] = 0; w.seen[i] = 0; continue; }
    const u = w.U[i], v = w.V[i], r = w.grp[i];
    if (settled) {   // ya está en el anillo de fondo (360°): solo se calcula lo que queda frente a la cámara
      const d = Math.abs((((u * TWO + arot - caz) + PI) % TWO + TWO) % TWO - PI); if (d > 2.3) { w.LV[i] = 0; w.seen[i] = 0; continue; }
    }
    if (settled && w.seen[i] && ((i + frameNo) & 7) && offView(w.PX[i], w.PY[i], w.PZ[i])) continue;   // fuera de pantalla: no hace falta recalcularla en cada cuadro
    if (w.seen[i] && ((i + frameNo) & par)) continue; w.seen[i] = 1;
    let X, Y, Z;
    if (mB < 1) { aurPt(BF.cr, PI + (u - .5) * BF.span, u, v, r, T, false, 0); X = ax; Y = ay; Z = az; }       // cortinas curvas (escenario inicial)
    const rnd = (i * .618034) % 1, wB = clip((mB - .1 - .7 * rnd) * 5, 0, 1) * (1 - clip((mS - .15 - .6 * rnd) * 5, 0, 1)); w.pal[i] = wB > .5 ? w.palB[i] : w.pal0[i];      // cada partícula toma los colores de mariposa a su propio ritmo (sin salto)
    if (mB > 0) {   // mariposa (según la referencia): las alas aletean alrededor del eje inclinado del cuerpo → esfera
      const bx0 = w.BX[i], bx = bx0 + (w.SX[i] * puls - bx0) * mS, by = w.BY[i] + (w.SY[i] * puls - w.BY[i]) * mS, bz = w.BZ[i] + (w.SZ[i] * puls - w.BZ[i]) * mS;
      const ab = Math.abs(bx0), fa = w.wing[i] ? (1 - mS) * .38 + .66 * fAmp * (Math.sin(fPh - .0024 * ab) + .2 * Math.sin(2 * fPh - .0048 * ab)) / 1.15 : 0, cf = Math.cos(fa), sf = Math.sin(fa);   // cuerpo y antenas no aletean
      let x0 = bx * cf, z0 = Math.abs(bx) * sf * (1 - mS) + bz;
      const xf = x0 * tc + by * ts + bOx, yf = -x0 * ts + by * tc + bOy; x0 = xf;      // vuelve del eje del cuerpo a la figura inclinada
      if (spin) { const xr = x0 * cs + z0 * ss; z0 = -x0 * ss + z0 * cs; x0 = xr; }
      const bX = BF.cx + x0, bY = BF.cy + yf, bZ = BF.cz + z0;
      if (mB < 1) { X += (bX - X) * mB; Y += (bY - Y) * mB; Z += (bZ - Z) * mB; } else { X = bX; Y = bY; Z = bZ; }
    }
    let patch = mB < 1 ? 1 - (1 - Math.pow(Math.sin(PI * u), .7)) * (1 - mB) : 1;   // los bordes del arco se desvanecen (sin cortes rectos)
    const m = mix > 0 ? smr(clip((T - BF.expl - w.p1[i] * .159155 * BF.explDelay) / (BF.explDur - BF.explDelay), 0, 1)) : 0, tw = 3.2 * (1 - m) * m * (1 - .3 * m), ct = Math.cos(tw), st = Math.sin(tw);   // cada partícula sale con su propio retraso (frente de onda) y se frena suavemente al llegar
    if (mix > 0) {   // expansión en espiral hacia el anillo de aurora alrededor del mundo
      const phi = u * TWO + arot; aurPt(AUR_R, phi, u, v, r, tp, true, w.WP[i] * 560);
      let ex0 = X - BF.cx, ez0 = Z - BF.cz, tx = ax - BF.cx, tz = az - BF.cz;
      X = BF.cx + (ex0 + (tx - ex0) * m) * ct - (ez0 + (tz - ez0) * m) * st;       // giro alrededor del eje vertical que se deshace al llegar
      Z = BF.cz + (ex0 + (tx - ex0) * m) * st + (ez0 + (tz - ez0) * m) * ct;
      Y += (ay - Y) * m;
      patch = 1 - m * .5 * (.5 - .5 * Math.sin(2 * phi + .4 * tp + r * 1.3));      // zonas más densas y más ralas que se desplazan: la aurora no es uniforme
    }
    w.X[i] = X; w.Y[i] = Y; w.Z[i] = Z; w.TX[i] = 0; w.TY[i] = 1; w.TZ[i] = 0; w.tinit[i] = 1; w.gs[i] = 2.2 - 1.35 * mB * (1 - mS) * (1 - m) + 4.3 * m;
    const bump = Math.exp(-Math.pow((u - (((tp * .12 + r * .2) % 1.4) - .2)) / .08, 2)) * gate * (1 - v) + flash * (1 - m * .6);   // destello al expandirse
    finish(w, i, T, bloom * .8, bump, (.75 + .25 * Math.sin(T * .9 + u * 12 + r)) * patch);
    if (wB > 0 && w.LV[i] > 0) w.LV[i] += (2.9 + 1.7 * rnd + .5 * Math.sin(w.twW[i] * T + w.twPh[i]) - w.LV[i]) * wB;   // niveles medios: colores puros, sin quemarse a blanco
    if (thr < .999 && thr - w.rk[i] < .04) w.LV[i] *= .45 + .55 * (thr - w.rk[i]) * 25;      // los que van a desaparecer se atenúan antes (sin parpadeo)
    if (settled && w.LV[i] > .55 && w.LV[i] < 1) w.LV[i] = 1;      // el titileo ya no cruza el umbral de dibujo
  }
}

/* ---------- cámara ---------- */
function setView(canvas, Wcss, Hcss, d) {
  cvs = canvas; dpr = d; CW = Math.ceil(Wcss * dpr); CH = Math.ceil(Hcss * dpr); cvs.width = CW; cvs.height = CH;
  ctx = cvs.getContext("2d", { alpha: false }); ctx.imageSmoothingQuality = "high"; hw = CW / 2; hh = CH / 2; F = hh / TANH;
  const asp = CW / CH, dv = 900 / (2 * TANH), dw = 720 / (2 * TANH * asp); baseD = Math.max(dv, dw); REF = F / baseD;
  if (!gsmall) { gsmall = document.createElement('canvas'); gtiny = document.createElement('canvas'); }
  gsmall.width = Math.max(2, Math.ceil(CW / 5)); gsmall.height = Math.max(2, Math.ceil(CH / 5));
  if (!gmix) gmix = document.createElement('canvas'); gmix.width = gsmall.width; gmix.height = gsmall.height; gmx = gmix.getContext('2d'); gmx.imageSmoothingQuality = 'high'; glowFrame = 0;
  gtiny.width = Math.max(2, Math.ceil(CW / 16)); gtiny.height = Math.max(2, Math.ceil(CH / 16)); gsx = gsmall.getContext('2d'); gtx = gtiny.getContext('2d');
  resetAtlas(); buildTour();
}
function buildTour() {
  const sA = cfg.tAur, sM = cfg.tMoon, sR = cfg.tRose, sF = cfg.tFin, sE = cfg.tEnd, dA = sM - sA, dM = sR - sM, dR = sF - sR, dF = Math.max(10, sE - sF);
  // yaw que deja la cámara cerca del centro mirando hacia el escenario de la luna (+x)
  const fd = Math.max(1.25, 2900 / baseD);   // distancia del plano final: la rosa ocupa ~30 % de la altura en cualquier pantalla
  // final: la cámara mira un poco hacia arriba, centra la luna sobre la rosa y luego da la vuelta completa mostrando la aurora en 360°
  const ym = MOON_PHI + MOON_W * (sF + .42 * dF - sR) + PI; let y0 = ym - 2.2; /* la luna orbita la flor: la cámara la centra en el instante que le toca */ while (y0 < 5.0) { y0 += 2 * PI; } const ymm = y0 + 2.2, ky = (y0 - .6) / 5.0;   // ky: reparte la vuelta de la rosa para que termine justo donde empieza el giro final
  const YM = -Math.asin(Math.min(.98, MF[0] / (1.75 * baseD))), AY = AF[1], AZ = AF[2];
  { const thn = Math.atan2(Math.cos(YM), Math.sin(YM)); L_FG = [Math.cos(thn + 1.0) * .95, .30, Math.sin(thn + 1.0) * .95]; }   // luz lateral respecto a la cámara: se ve una fase y cambia al rodearla
  // [t, tx, ty, tz, yaw, pitch, distancia en múltiplos de baseD]
  tour = [
    // 1) AURORA: cortinas curvas (de frente) → se convierten en mariposa y la cámara le da una vuelta completa → esfera que pierde densidad → explosión y anillo
    [sA - 8, 0, 1000, -1900, .15, -.04, 2.4], [sA + 10.8, 0, 1000, -1900, 0, -.03, 2.25], [sA + 14.5, 0, 1000, -1900, -.2, 0, 2.1],
    [sA + 17, 0, 1000, -1000, -.1, .02, 2.0], [sA + 21.5, BF.cx, BF.cy, BF.cz, 0, .03, 1.25],
    [sA + 24.6, BF.cx, BF.cy, BF.cz, 1.57, .12, 1.2], [sA + 27.7, BF.cx, BF.cy, BF.cz, 3.14, .0, 1.15], [sA + 30.7, BF.cx, BF.cy, BF.cz, 4.71, .1, 1.2], [sA + 33.8, BF.cx, BF.cy, BF.cz, 6.28, .04, 1.25],
    [sA + 38.5, BF.cx, BF.cy, BF.cz, 6.6, .05, 1.0], [sA + 43.8, BF.cx, BF.cy, BF.cz, 7.0, .02, .8], [sA + 44.8, BF.cx, BF.cy, BF.cz, 7.0, 0, .8], [sA + 46.6, BF.cx, BF.cy, BF.cz, 6.6, -.04, 1.7],
    [sA + 48.0, 0, 1050, -1500, 6.0, -.08, 1.9], [sA + 49.4, 0, 1050, -2500, 4.6, -.10, 2.1],
    // 2) LUNA: la aurora se va al fondo; la cámara gira alrededor de la luna con acercamientos y alejamientos (fases)
    [sM, MF[0], MF[1], MF[2], YM - 1.4, .06, 2.2], [sM + .3 * dM, MF[0], MF[1], MF[2], YM - .5, -.02, 1.5], [sM + .6 * dM, MF[0], MF[1], MF[2], YM + .4, .10, 1.95],
    [sM + .85 * dM, MF[0], MF[1], MF[2], YM + 1.4, .05, 1.55],
    // 3) ROSA: en el centro; empieza LEJOS (se ve nacer entera) y se acerca dando una vuelta completa a su alrededor
    [sR, 0, 330, 0, 0, .04, 1.95], [sR + .2 * dR, 0, 300, 0, .31 * ky, -.06, 1.6], [sR + .42 * dR, 0, 430, 0, .86 * ky, .25, .85],
    [sR + .62 * dR, 0, 400, 0, 2.93 * ky, .35, 1.15], [sR + .80 * dR, 0, 330, 0, 5.0 * ky, .12, 1.65],
    // 4) FINAL: la cámara se aleja y da una vuelta de 360° mostrando rosa, luna y aurora flotando en el espacio
    [sF, 0, 700, 0, y0, -.20, fd], [sF + .42 * dF, 0, 700, 0, ymm, -.34, fd], [sF + .72 * dF, 0, 700, 0, ymm + 2.7, -.22, fd], [sE, 0, 700, 0, ymm + 5.5, -.20, fd], [sE + 60, 0, 700, 0, ymm + 5.5, -.20, fd]
  ].sort((a, b) => a[0] - b[0]);
  tour.forEach(k => { if (k[0] >= sM - .01) k[4] += 2 * PI; });   // la vuelta completa de la mariposa deja la cámara en ~2π: de la luna en adelante se suma una vuelta para que no haya giro hacia atrás
}
let tour = [];
const ch6 = [0, 0, 0, 0, 0, 0];
function evalTour(t) {
  let i = 0; while (i < tour.length - 2 && t >= tour[i + 1][0]) i++;
  const a = tour[i], b = tour[i + 1], p0 = tour[Math.max(0, i - 1)], p3 = tour[Math.min(tour.length - 1, i + 2)], dt = b[0] - a[0], s = clip((t - a[0]) / dt, 0, 1);
  const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  for (let c = 1; c <= 6; c++) {
    const m1 = (b[c] - p0[c]) / Math.max(1e-3, b[0] - p0[0]) * dt * (a === p0 ? 0 : 1), m2 = (p3[c] - a[c]) / Math.max(1e-3, p3[0] - a[0]) * dt * (b === p3 ? 0 : 1);
    ch6[c - 1] = h00 * a[c] + h10 * m1 + h01 * b[c] + h11 * m2;
  }
}
const user = { yaw: 0, pitch: 0, zoom: 1, px: 0, py: 0, last: -99, vy: 0, vp: 0, drag: false };
function camAt(t) {
  evalTour(t);
  // respiración de cámara: oscilaciones suaves que hacen el recorrido más vivo
  const sw = 1 + .04 * Math.sin(t * .55), yaw = ch6[3] + user.yaw + .07 * Math.sin(t * .4) + .035 * Math.sin(t * 1.08 + 1), pitch = clip(ch6[4] + user.pitch + .035 * Math.sin(t * .61 + 2), -1.35, 1.35), dist = clip(ch6[5] * baseD * user.zoom * sw, 160, 3600);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
  const dx = sy * cp, dy = sp, dz = cy * cp, rx = cy, ry = 0, rz = -sy;
  const fx = -dx, fy = -dy, fz = -dz, ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  const pan = dist / F, tx = ch6[0] - rx * user.px * pan + ux * user.py * pan, ty = ch6[1] + uy * user.py * pan, tz = ch6[2] - rz * user.px * pan + uz * user.py * pan;
  cam.x = tx + dist * dx; cam.y = ty + dist * dy; cam.z = tz + dist * dz;
  { const rr = Math.hypot(cam.x, cam.z); if (rr > 3400) { cam.x *= 3400 / rr; cam.z *= 3400 / rr; } } /* la cámara no sale del anillo de aurora */ cam.rx = rx; cam.ry = ry; cam.rz = rz; cam.ux = ux; cam.uy = uy; cam.uz = uz; cam.fx = fx; cam.fy = fy; cam.fz = fz;
}

/* ---------- render ---------- */
function applyGlow(strength) {
  if (strength <= .02 || glowEvery <= 0) return;
  if (glowFrame++ % glowEvery === 0) {
    gsx.imageSmoothingQuality = 'high'; gtx.imageSmoothingQuality = 'high';
    gsx.globalCompositeOperation = 'copy'; gsx.drawImage(cvs, 0, 0, gsmall.width, gsmall.height);
    gtx.globalCompositeOperation = 'copy'; gtx.drawImage(gsmall, 0, 0, gtiny.width, gtiny.height);
    gmx.globalCompositeOperation = 'copy'; gmx.globalAlpha = .40; gmx.drawImage(gsmall, 0, 0);
    gmx.globalCompositeOperation = 'lighter'; gmx.globalAlpha = .60; gmx.drawImage(gtiny, 0, 0, gmix.width, gmix.height); gmx.drawImage(gtiny, 0, 0, gmix.width, gmix.height);
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = Math.min(1, strength); ctx.drawImage(gmix, 0, 0, CW, CH); ctx.restore();
}

function project(x, y, z, out) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, cz = dx * cam.fx + dy * cam.fy + dz * cam.fz; if (cz < 60) return false;
  const inv = F / cz; out.x = hw + (dx * cam.rx + dy * cam.ry + dz * cam.rz) * inv; out.y = hh - (dx * cam.ux + dy * cam.uy + dz * cam.uz) * inv; out.inv = inv; out.cz = cz; return true;
}
const po = { x: 0, y: 0, inv: 0, cz: 0 };

function render(t, dt) {
  frameNo++; const w = W; if (!w || CW < 2 || CH < 2) return; eff += (quality * capFrac - eff) * .04;   // cambia muy despacio: las partículas no entran y salen de golpe (sin parpadeo)
  if (atlasFull) resetAtlas();
  // velocidades: aurora 1.3×, luna 1.56× (+20 %), rosa 1.365× (+5 %)
  const Tr = (t - cfg.tRose) * cfg.roseSpeed * SP * 1.05, Tm = (t - cfg.tMoon) * SP * 1.2 * 1.4 * 1.2, Ta = (t - cfg.tAur) * SP;
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CW, CH);
  camAt(t);
  if (Ta >= 0) computeAur(w, Ta, t); if (Tm >= 0) computeMoon(w, Tm, t); if (Tr >= 0) computeRose(w, Tr);
  const ov = Tr >= 0 ? roseOv : .7, bloom = Tr >= 0 ? roseBloom : .5;

  // cielo de estrellas (sin paralaje: infinito)
  for (const s of w.stars) { const cz = s.x * cam.fx + s.y * cam.fy + s.z * cam.fz; if (cz < .05) continue;
    const sx = hw + (s.x * cam.rx + s.y * cam.ry + s.z * cam.rz) * F / cz, sy = hh - (s.x * cam.ux + s.y * cam.uy + s.z * cam.uz) * F / cz;
    if (sx < 0 || sx > CW || sy < 0 || sy > CH) continue; const a = .25 + .55 * (.5 + .5 * Math.sin(s.tw * t + s.ph));
    const q = (a * 100 + .5) | 0, col = (s.cache || (s.cache = []))[q] || (s.cache[q] = `rgba(${s.c[0]},${s.c[1]},${s.c[2]},${q / 100})`); ctx.fillStyle = col; const z = s.s * dpr; ctx.fillRect(sx, sy, z, z); }   // textos de color reutilizados (menos basura en memoria = menos tirones)

  // polvo de la rosa
  if (Tr >= 0) for (const d of w.du) {
    let x, y, z; if (d.orbit) { const th = d.th + d.om * Tr; x = d.r * Math.cos(th); z = d.r * Math.sin(th); y = 410 + 12 * Math.sin(.8 * Tr + d.ph); }
    else { x = d.x + d.amp * Math.sin(d.w * Tr + d.ph); y = ((d.y - d.vy * Tr) % 800 + 800) % 800; z = d.z; }
    const tw = .5 + .5 * Math.sin(d.tw * Tr + d.ph), vis = clip((Tr - d.appear) / 2, 0, 1); let kk = (.20 + .60 * tw) * vis; kk *= d.orbit ? (.4 + .6 * ov) : .8;
    const lv = Math.min(NLV - 1, Math.floor(kk * 7)); if (kk < .12 || !project(x, y, z, po)) continue;
    ctx.fillStyle = RGBS[d.pal * NLV + lv]; const r = Math.max(1, d.rad * po.inv * .9); ctx.fillRect(po.x - r / 2, po.y - r / 2, r, r);
  }

  // proyección + culling + calidad
  const qf = eff, ref = REF, fx = cam.fx, fy = cam.fy, fz = cam.fz, rx = cam.rx, ry = cam.ry, rz = cam.rz, ux = cam.ux, uy = cam.uy, uz = cam.uz, cx0 = cam.x, cy0 = cam.y, cz0 = cam.z;
  const { PX, PY, PZ, LV, TX, TY, TZ, rk, gs, kind, tok, size, pal, rot, bIdx, bX, bY, bS, bKey, bA, bBk, bCz, order, cnt } = w;
  let n = 0, minZ = 1e9, maxZ = 0;
  const ranges = [Tr >= 0 ? [0, w.nR] : null, Tm >= 0 ? [w.nM0, w.nM1] : null, Ta >= 0 ? [w.nA0, w.N] : null];
  for (const rg of ranges) { if (!rg) continue;
    for (let i = rg[0]; i < rg[1]; i++) {
      let lv = LV[i]; if (lv < .9 || rk[i] > qf) continue; if (qf < .999 && qf - rk[i] < .05) lv = .9 + (lv - .9) * (qf - rk[i]) * 20;
      const dx = PX[i] - cx0, dy = PY[i] - cy0, dz = PZ[i] - cz0, cz = dx * fx + dy * fy + dz * fz; if (cz < 60) continue;
      const inv = F / cz, sx = hw + (dx * rx + dy * ry + dz * rz) * inv, sy = hh - (dx * ux + dy * uy + dz * uz) * inv;
      const g = gs[i], pxs = SIZES[size[i]] * g * inv; if (sx < -pxs * 2 || sx > CW + pxs * 2 || sy < -pxs * 2 || sy > CH + pxs * 2) continue;
      if (cz > 3200) lv = Math.max(.9, lv * Math.max(.62, 1 - (cz - 3200) / 12000));
      const li = lv >= NLV ? NLV - 1 : lv | 0, s = inv / ref * g; let key, ang = 9;
      if (pxs < 3.2) key = -1 - (pal[i] * NLV + li);               // punto (sin glifo)
      else {
        if (!SINGLE[tok[i]]) { const tcx = TX[i] * rx + TY[i] * ry + TZ[i] * rz, tcy = TX[i] * ux + TY[i] * uy + TZ[i] * uz;
          ang = Math.atan2(tcy, tcx) + rot[i] * .017453; ang = ((ang + 1.5708) % PI + PI) % PI - 1.5708; }   // rotación CONTINUA (antes saltaba de 15° en 15°)
        const cls = s < .65 ? 0 : s < 1.0 ? 1 : s < 1.6 ? 2 : 3;
        key = (((tok[i] * NSZ + size[i]) * NPAL + pal[i]) * NLV + li) * NC + cls; }
      bIdx[n] = i; bX[n] = sx; bY[n] = sy; bS[n] = key < 0 ? pxs * .6 : s; bKey[n] = key; bA[n] = ang; bCz[n] = cz; n++;
      if (cz < minZ) minZ = cz; if (cz > maxZ) maxZ = cz;
    } }
  // orden por cubetas (lejos → cerca)
  const NB = 4096; cnt.fill(0);   // cubetas de profundidad FIJAS (no dependen del mínimo/máximo del cuadro): el orden de dibujo no cambia de un cuadro a otro (evita parpadeo)
  for (let j = 0; j < n; j++) { const b = Math.min(NB - 1, (bCz[j] * .3) | 0); bBk[j] = b; cnt[b + 1]++; }
  for (let b = 1; b <= NB; b++) cnt[b] += cnt[b - 1];
  for (let j = 0; j < n; j++) order[cnt[bBk[j]]++] = j;
  let budget = innerWidth < 600 ? 24 : 48, rotated = false;      // pocos sprites nuevos por cuadro (el resto ya está precalentado): sin tirones
  for (let o = n - 1; o >= 0; o--) { const j = order[o], key = bKey[j], sx = bX[j], sy = bY[j];
    if (key < 0) { if (rotated) { ctx.setTransform(1, 0, 0, 1, 0, 0); rotated = false; } ctx.fillStyle = RGBS[-key - 1]; const r = Math.max(1, bS[j]); ctx.fillRect(sx - r / 2, sy - r / 2, r, r); continue; }
    let si = lookup[key]; if (si < 0 && budget > 0) { budget--; si = makeGlyph(key); }
    if (si < 0) { if (rotated) { ctx.setTransform(1, 0, 0, 1, 0, 0); rotated = false; } ctx.fillStyle = RGBS[((key - key % NC) / NC) % (NPAL * NLV)]; const r = Math.max(1, bS[j] * 3); ctx.fillRect(sx - r / 2, sy - r / 2, r, r); continue; }   // si el sprite aún no existe se dibuja un punto: así nada desaparece
    const cls = key % NC, ratio = bS[j] / CLS[cls], bw = sp.w[si], bh = sp.h[si], dw = bw * ratio, dh = bh * ratio, a = bA[j], pgc = pages[sp.page[si]].c;
    if (a === 9 || (a < .045 && a > -.045)) { if (rotated) { ctx.setTransform(1, 0, 0, 1, 0, 0); rotated = false; } ctx.drawImage(pgc, sp.x[si], sp.y[si], bw, bh, sx - dw / 2, sy - dh / 2, dw, dh); }
    else { const ca = Math.cos(a), sa = Math.sin(a); ctx.setTransform(ca, -sa, sa, ca, sx, sy); rotated = true; ctx.drawImage(pgc, sp.x[si], sp.y[si], bw, bh, -dw / 2, -dh / 2, dw, dh); } }
  if (rotated) ctx.setTransform(1, 0, 0, 1, 0, 0);

  // destellos
  sparkAcc += dt * (2 + 6 * ov) * (qf > .6 ? 1 : .5);
  while (sparkAcc >= 1) { sparkAcc -= 1; for (let a = 0; a < 6; a++) { const i = w.cand[(srand() * w.cand.length) | 0];
    if (LV[i] > 3.2) { sparkles.push([PX[i], PY[i], PZ[i], 0, .7 + srand() * .7, 4 + srand() * 5]); break; } } }
  ctx.lineWidth = Math.max(1, dpr);
  for (let k = sparkles.length - 1; k >= 0; k--) { const s = sparkles[k]; s[3] += dt; if (s[3] >= s[4]) { sparkles[k] = sparkles[sparkles.length - 1]; sparkles.pop(); continue; }
    if (!project(s[0], s[1], s[2], po)) continue; const sn = Math.sin(PI * s[3] / s[4]), c = C_SPARK.map(v => Math.floor(v * sn)), ln = s[5] * (.35 + sn) * po.inv * 1.4, d = ln * .55;
    ctx.strokeStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.beginPath(); ctx.moveTo(po.x - ln, po.y); ctx.lineTo(po.x + ln, po.y); ctx.moveTo(po.x, po.y - ln); ctx.lineTo(po.x, po.y + ln); ctx.stroke();
    ctx.strokeStyle = `rgb(${c[0] >> 1},${c[1] >> 1},${c[2] >> 1})`; ctx.beginPath(); ctx.moveTo(po.x - d, po.y - d); ctx.lineTo(po.x + d, po.y + d); ctx.moveTo(po.x - d, po.y + d); ctx.lineTo(po.x + d, po.y - d); ctx.stroke(); }

  applyGlow(1.0 * (.55 + .45 * ov) * (.85 + .15 * bloom));

  // control manual: vuelve poco a poco al paseo automático
  if (t < cfg.tFin && t - user.last > 3.5) { const k = 1 - Math.exp(-dt * .9); user.yaw -= user.yaw * k; user.pitch -= user.pitch * k; user.px -= user.px * k; user.py -= user.py * k; user.zoom += (1 - user.zoom) * k; }
  if (t >= cfg.tFin && !user.drag) { user.yaw += user.vy * dt; user.pitch = clip(user.pitch + user.vp * dt, -1.3, 1.3); const kk = Math.exp(-dt * 1.5); user.vy *= kk; user.vp *= kk; }   // inercia al soltar: la exploración se siente fluida
  { const f = Math.max(.05, eff), target = clip(maxDraw * f / Math.max(1, n) / Math.max(.05, quality), .12, 1); if (target < capFrac - .08) capFrac += (target - capFrac) * .05; else if (target > capFrac + .2) capFrac += (target - capFrac) * .004; }   // tope de glifos por cuadro (con zona muerta: no oscila)
  return n;
}

/* calidad adaptativa: baja la densidad dibujada si el FPS cae, y la sube si sobra margen */
let lockQ = false;
function setQuality(q) { quality = q; lockQ = true; glowEvery = 2; }
function adapt(ms) {
  if (lockQ || !(ms > 0)) return;
  emaMs += (ms - emaMs) * .08;
  if (emaMs > 26) { lowT += ms; highT = 0; } else if (emaMs < 17.5) { highT += ms; lowT = 0; } else { lowT = highT = 0; }
  if (lowT > 900) { lowT = 0; quality = Math.max(.45, quality - .1); glowEvery = quality < .7 ? 3 : 2; }
  // la calidad no vuelve a subir durante la reproducción (subir y bajar hacía parpadear partículas)
}

function configure(c) { Object.assign(cfg, c); if (CW) buildTour(); }
function reset() { if (!lockQ) quality = 1; capFrac = 1; eff = 1; sparkles = []; sparkAcc = 0; srand = mulberry(99); if (W) { W.tinit.fill(0); W.seen.fill(0); } user.yaw = user.pitch = user.px = user.py = 0; user.zoom = 1; }
window.Engine = { get atlasFull() { return atlasFull; }, get atlasPages() { return pages.length; }, refresh() { if (W) { resetAtlas(); glowFrame = 0; } }, build, setView, configure, render, adapt, reset, setQuality, warm, user, get cam() { return cam; }, get tour() { return tour; }, get ready() { return !!W; }, get quality() { return quality; }, get count() { return W ? W.N : 0 }, get baseD() { return baseD; } };
})();
