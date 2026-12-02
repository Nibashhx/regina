/* =====================================================================
   Interfaz estilo Windows 98 en pixel art (color crema/blanco):
   - fuente de píxeles 5x7 propia (sin descargas, funciona sin internet)
   - sonidos sintetizados (WebAudio) al presionar / soltar / confirmar
   - ráfaga de píxeles al hacer clic
   ===================================================================== */
window.UI98 = (() => {
'use strict';
const CREAM = '#f6f0dc', INK = '#2a2418';

const F = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.', C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.', E: '#####|#....|#....|####.|#....|#....|#####', F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.###.', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#', I: '.###.|..#..|..#..|..#..|..#..|..#..|.###.',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..', K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#', O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....', Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..', W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '####.|....#|....#|.###.|....#|....#|####.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|....#|.###.',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..', '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..', '.': '.....|.....|.....|.....|.....|.##..|.##..',
  ',': '.....|.....|.....|.....|.##..|..#..|.#...', ':': '.....|.##..|.##..|.....|.##..|.##..|.....', '-': '.....|.....|.....|#####|.....|.....|.....',
  '_': '.....|.....|.....|.....|.....|.....|#####', '/': '....#|....#|...#.|..#..|.#...|#....|#....', '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '(': '..#..|.#...|#....|#....|#....|.#...|..#..', ')': '..#..|...#.|....#|....#|....#|...#.|..#..',
  'O_': '.###.|#...#|#...#|#...#|#...#|#...#|.###.'
};
const ROWS = {}; for (const k in F) ROWS[k] = F[k].split('|');
ROWS["'"] = '..#..|..#..|.#...|.....|.....|.....|.....'.split('|'); ROWS['"'] = '.#.#.|.#.#.|.....|.....|.....|.....|.....'.split('|'); ROWS[';'] = '.....|.##..|.##..|.....|.##..|..#..|.#...'.split('|'); ROWS['¡'] = '..#..|.....|..#..|..#..|..#..|..#..|..#..'.split('|');
ROWS['¿'] = ROWS['?'].slice().reverse();
const ACC = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U' };

function layout(str, scale, maxW) {
  const words = str.replace(/[—–]/g, '-').replace(/…/g, '...').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toUpperCase().split(' '), adv = 6, lines = []; let cur = '';
  const w = s => s.length * adv * scale;
  for (const word of words) { const t = cur ? cur + ' ' + word : word; if (maxW && w(t) > maxW && cur) { lines.push(cur); cur = word; } else cur = t; }
  lines.push(cur); return lines;
}
/* dibuja texto pixelado dentro de un elemento */
function text(el, str, scale = 3, color = CREAM, maxW = 0, align = 'left') {
  const lines = layout(str, scale, maxW), adv = 6, lh = 11;
  const cols = Math.max(...lines.map(l => l.length * adv)) - 1;
  const c = document.createElement('canvas'); c.width = Math.max(1, cols) * scale; c.height = (lines.length * lh - 2) * scale; c.className = 'pxc';
  const x = c.getContext('2d'); x.fillStyle = color;
  lines.forEach((ln, li) => {
    const off = align === 'center' ? Math.floor((cols - (ln.length * adv - 1)) / 2) : 0;
    [...ln].forEach((ch, i) => {
      const base = ACC[ch] || (ch === 'Ñ' ? 'N' : ch === 'Ü' ? 'U' : ch), rows = ROWS[base] || (ch === ' ' ? null : ROWS['?']); if (!rows) return;
      const ox = (off + i * adv) * scale, oy = li * lh * scale;
      rows.forEach((r, y) => { for (let k = 0; k < 5; k++) if (r[k] === '#') x.fillRect(ox + k * scale, oy + (y + 2) * scale, scale, scale); });
      if (ACC[ch]) { x.fillRect(ox + 3 * scale, oy, scale, scale); x.fillRect(ox + 2 * scale, oy + scale, scale, scale); }
      if (ch === 'Ñ') x.fillRect(ox + scale, oy, 3 * scale, scale);
      if (ch === 'Ü') { x.fillRect(ox + scale, oy, scale, scale); x.fillRect(ox + 3 * scale, oy, scale, scale); }
    });
  });
  el.textContent = ''; el.appendChild(c); el.setAttribute('aria-label', str); return c;
}
/* icono pixel art (corazón) */
/* iconos de la barra de título (minimizar, maximizar, cerrar) en pixel art, centrados en una rejilla de 7x7 */
const ICONS = {
  min: [".......", ".......", ".......", ".......", ".......", ".#####.", ".#####."],
  max: [".......", ".#####.", ".#####.", ".#...#.", ".#...#.", ".#...#.", ".#####."],
  close: [".......", ".##.##.", "..###..", "...#...", "..###..", ".##.##.", "......."],
  pause: [".......", ".##.##.", ".##.##.", ".##.##.", ".##.##.", ".##.##.", "......."],
  play: ["#......", "###....", "#####..", "#######", "#####..", "###....", "#......"]
};
/* flecha circular de «volver a empezar»: arco abierto arriba a la derecha con punta de flecha */
ICONS.restart = (() => { const n = 11, cx = 5, cy = 6, g = [];
  for (let y = 0; y < n; y++) { const row = []; for (let x = 0; x < n; x++) { const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx) * 180 / Math.PI; row.push(Math.abs(d - 4) < .62 && !(a > -80 && a < -15) ? '#' : '.'); } g.push(row); }
  [[6, 0], [6, 1], [7, 1], [6, 2], [7, 2], [8, 2], [6, 3], [7, 3], [6, 4]].forEach(([x, y]) => { g[y][x] = '#'; });
  return g.map(r => r.join('')); })();
function icon(el, name, scale = 2, color = INK) {
  const rows = ICONS[name], n = rows.length, c = document.createElement("canvas"); c.width = n * scale; c.height = n * scale; c.className = "pxc"; const x = c.getContext("2d"); x.fillStyle = color;
  rows.forEach((r, y) => { for (let i = 0; i < n; i++) if (r[i] === "#") x.fillRect(i * scale, y * scale, scale, scale); });
  el.textContent = ""; el.appendChild(c); el.setAttribute("aria-label", name);
}
function heart(el, scale = 3, color = CREAM) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], c = document.createElement('canvas');
  c.width = 7 * scale; c.height = 6 * scale; c.className = 'pxc'; const x = c.getContext('2d'); x.fillStyle = color;
  rows.forEach((r, y) => { for (let i = 0; i < 7; i++) if (r[i] === '#') x.fillRect(i * scale, y * scale, scale, scale); });
  el.textContent = ''; el.appendChild(c);
}

/* ---------- sonido (WebAudio) ---------- */
let ac = null, master = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .35; master.connect(ac.destination); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume(); return ac;
}
function tone(freq, dur, type = 'square', vol = .5, delay = 0, slide = 0) {
  const a = audio(); if (!a) return; const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .004); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .02);
}
const sfx = {
  down() { tone(420, .05, 'square', .45, 0, -120); },            // al presionar
  up() { tone(760, .06, 'square', .35); },                       // al soltar
  yes() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .12, 'square', .4, i * .075)); tone(1568, .35, 'triangle', .25, .3); },
  no() { tone(330, .12, 'square', .4); tone(247, .2, 'square', .4, .1); },
  tick() { tone(1200, .025, 'square', .25); }
};

/* ráfaga de píxeles al hacer clic */
function burst(x, y, n = 10) {
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'); d.className = 'pxburst'; const a = (i / n) * 6.283 + Math.random() * .4, r = 26 + Math.random() * 30;
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.setProperty('--dx', Math.cos(a) * r + 'px'); d.style.setProperty('--dy', Math.sin(a) * r + 'px');
    document.body.appendChild(d); setTimeout(() => d.remove(), 520);
  }
}
/* hace que un botón se hunda, suene y suelte píxeles */
function wire(btn, kind) {
  btn.addEventListener('pointerdown', () => { btn.classList.add('down'); sfx.down(); });
  const rel = () => btn.classList.remove('down');
  btn.addEventListener('pointerup', rel); btn.addEventListener('pointerleave', rel); btn.addEventListener('pointercancel', rel);
  btn.addEventListener('click', e => { sfx.up(); const r = btn.getBoundingClientRect(); burst(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); if (kind && sfx[kind]) setTimeout(sfx[kind], 60); });
}
return { text, heart, icon, sfx, burst, wire, audio, CREAM, INK };
})();
