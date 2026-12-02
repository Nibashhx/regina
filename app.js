(() => {
'use strict';
const $ = s => document.querySelector(s);
const SHOW = window.SHOW, PXI = window.UI98;
const sceneAt = id => (SHOW.scenes.find(s => s.id === id) || { at: 0 }).at;
const T_AUR = sceneAt('aurora'), T_MOON = sceneAt('moon'), T_ROSE = sceneAt('rose'), T_FIN = sceneAt('finale');
const LY = SHOW.lyric; LY.end = LY.end || 39.8;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- textos ---------- */
const I18N = {
  es: { ask: 'Eres Regina?', yes: 'Sí', no: 'No', back: 'Volver', nope: 'Entonces bye', replay: 'Ver otra vez', resume: 'Reanudar', paused: 'En pausa', restart: 'Volver a empezar',
        noaudio: 'No se pudo reproducir assets/full.mp3 — se muestra sin música', hint: 'Ahora explora: arrastra para girar · pellizca para acercar · dos dedos para mover' },
  en: { ask: 'Are you Regina?', yes: 'Yes', no: 'No', back: 'Back', nope: 'Then bye', replay: 'Watch again', resume: 'Resume', paused: 'Paused', restart: 'Start over',
        noaudio: 'Could not play assets/full.mp3 — playing without music', hint: 'Now explore: drag to rotate · pinch to zoom · two fingers to move' }
};
let lang = 'es';
try { lang = localStorage.getItem('lang') || 'es'; } catch (e) {}   // español por defecto en todos los dispositivos (el botón ES/EN lo cambia y se recuerda)

/* ---------- ventana Windows 98 (pixel art) ---------- */
let US = 3;
function setUnit() { US = innerWidth < 460 ? 3 : 4; document.documentElement.style.setProperty('--u', US + 'px'); }
function renderUI() {
  const L = I18N[lang], T = PXI.text, C = PXI.CREAM, K = PXI.INK, small = Math.max(2, US - 1);
  const maxQ = Math.min(innerWidth * .9, 150 * US) - 34 * US;
  T($('#langTx'), lang.toUpperCase(), small, K);
  T($('#askTitle'), 'REGINA.EXE', small, K); T($('#nopeTitle'), 'ERROR.EXE', small, K);
  ['#tb1', '#tb4'].forEach(s => PXI.icon($(s), 'min', small, K)); ['#tb2', '#tb5'].forEach(s => PXI.icon($(s), 'max', small, K)); ['#tb3', '#tb6'].forEach(s => PXI.icon($(s), 'close', small, K));
  PXI.heart($('#askIco'), US + 1, C);
  T($('#askText'), L.ask, US + 1, C, maxQ, 'center');
  T($('#yesTx'), L.yes, US + 1, K); T($('#noTx'), L.no, US + 1, K);
  T($('#nopeText'), L.nope, US, C, Math.min(innerWidth * .9, 150 * US) - 14 * US, 'center'); T($('#backTx'), L.back, US + 1, K);
  T($("#replayTx"), L.replay, Math.max(2, US - 1), K); T($('#endTitle'), 'REGINA.EXE', small, K); PXI.icon($('#endCloseIco'), 'close', small, K);
  T($('#endText'), SHOW.finale[lang], US, C, Math.min(innerWidth * .86, 130 * US) - 20 * US, 'center'); $('#hint').textContent = L.hint; document.documentElement.lang = lang;
  PXI.icon($('#pauseIco'), 'pause', Math.max(2, US - 1), K); PXI.icon($('#restartIco'), 'restart', Math.max(1, Math.round(small * 7 / 11)), K); const pw = Math.min(innerWidth * .56, 78 * US); T($('#resumeTx'), L.resume, small, K, pw, 'center'); T($('#restart2Tx'), L.restart, small, K, pw, 'center'); T($('#pausedTx'), L.paused, US, C, pw, 'center');
}

const screens = { ask: $('#ask'), nope: $('#nope'), show: $('#show') };
function go(name) {
  for (const k in screens) screens[k].classList.toggle('active', k === name);
  const w = name === 'ask' ? $('#win') : name === 'nope' ? $('#win2') : null;
  if (w) { w.classList.remove('closing'); w.style.animation = 'none'; void w.offsetWidth; w.style.animation = ''; }
  $('#lang').style.display = name === 'show' ? 'none' : '';
}
function applyLang() { renderUI(); }
PXI.wire($('#lang'), 'tick'); PXI.wire($('#yes'), 'yes'); PXI.wire($('#no'), 'no'); PXI.wire($('#back'), 'tick');
$('#lang').addEventListener('click', () => { lang = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('lang', lang); } catch (e) {} applyLang(); });
$('#no').addEventListener('click', () => setTimeout(() => go('nope'), 220));
$('#back').addEventListener('click', () => setTimeout(() => go('ask'), 160));
$('#yes').addEventListener('click', () => { $('#win').classList.add('closing'); setTimeout(() => start(0), 480); });

(function askStars() {
  const c = $('#bgstars'), x = c.getContext('2d'); let st = [];
  const fit = () => { c.width = Math.ceil(innerWidth / 3); c.height = Math.ceil(innerHeight / 3);
    st = Array.from({ length: 70 }, () => ({ x: Math.floor(Math.random() * c.width), y: Math.floor(Math.random() * c.height), p: Math.random() * 6, s: Math.random() < .2 ? 2 : 1 })); };
  fit(); addEventListener('resize', fit);
  (function f(t) { if (screens.ask.classList.contains('active') || screens.nope.classList.contains('active')) { x.clearRect(0, 0, c.width, c.height);
      for (const s of st) { x.fillStyle = `rgba(246,240,220,${.2 + .7 * Math.abs(Math.sin(t / 1100 + s.p))})`; x.fillRect(s.x, s.y, s.s, s.s); } }
    requestAnimationFrame(f); })(0);
})();

const nopeImg = $('#nopeImg');
nopeImg.onload = () => nopeImg.classList.add('ok'); nopeImg.onerror = () => nopeImg.classList.remove('ok');
if (nopeImg.complete && nopeImg.naturalWidth > 0) nopeImg.classList.add('ok');

/* ---------- capas: letra (2D) encima del mundo 3D ---------- */
const canvas = $('#c'), lyc = $('#lyc');
let dpr = 1;
function layout() { dpr = Math.min(devicePixelRatio || 1, innerWidth < 600 ? 1.5 : 2); Engine.setView(canvas, innerWidth, innerHeight, dpr); LyricFX.setView(lyc, innerWidth, innerHeight, dpr, LY); warmDone = false; }
let rz = 0; addEventListener('resize', () => { setUnit(); renderUI(); clearTimeout(rz); rz = setTimeout(() => { if (Engine.ready && innerWidth > 50 && innerHeight > 50) layout(); }, 200); });
function lycFix() { lyc.style.display = lycOn ? '' : 'none'; }

/* control manual SOLO al final del video */
const U = Engine.user, pts = new Map(); let pinch0 = 0, t = 0;
const free = () => t >= T_FIN && !paused;
const pdist = () => { const a = [...pts.values()]; return a.length < 2 ? 0 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
canvas.addEventListener('pointerdown', e => { if (!free()) return; canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); U.last = t; pinch0 = pdist(); U.drag = true; U.vy = 0; U.vp = 0; });
canvas.addEventListener('pointermove', e => {
  if (!free()) return; const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; U.last = t;
  if (pts.size === 1) { U.yaw -= dx * .0065; U.pitch = cl(U.pitch + dy * .005, -1.3, 1.3);
    const dtm = Math.max(.008, (e.timeStamp - (p.ts || e.timeStamp - 16)) / 1000); p.ts = e.timeStamp; U.vy = .5 * U.vy + .5 * (-dx * .0065 / dtm); U.vp = .5 * U.vp + .5 * (dy * .005 / dtm); }   // velocidad para la inercia
  else { const pd = pdist(); if (pinch0 > 0 && pd > 0) U.zoom = cl(U.zoom * pinch0 / pd, .3, 2.8); pinch0 = pd; U.px += dx * dpr * .5; U.py += dy * dpr * .5; }
  p.x = e.clientX; p.y = e.clientY;
});
const endPtr = e => { pts.delete(e.pointerId); pinch0 = pdist(); if (!pts.size) U.drag = false; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { if (!free()) return; e.preventDefault(); U.last = t; U.zoom = cl(U.zoom * Math.exp(e.deltaY * .001), .3, 2.8); }, { passive: false });

/* ---------- audio y reloj ----------
   Un solo audio, continuo y sin cortes: assets/full.mp3 empieza en su minuto 0:39 (con fade de entrada)
   y suena hasta el final (con fade de salida). El tiempo del video es  t = tiempo de la canción − 39 s. */
let full = $('#full'); const AU = SHOW.audio, OFF = AU.offset;
let fullOK = true, ended = false, ac = null, gainNode = null;
const noticeEl = $('#notice');
function notice(msg) { noticeEl.textContent = msg; noticeEl.classList.add('on'); setTimeout(() => noticeEl.classList.remove('on'), 4500); }
function audioError() { fullOK = false; notice(I18N[lang].noaudio); }
full.addEventListener('error', audioError);
let last = 0, running = false, hinted = false, lycOn = true, warmDone = false;
const qs = new URLSearchParams(location.search), FREEZE = qs.has('freeze'), NOSOUND = qs.has('t');   // ?t=88&freeze=1 → imagen fija sin sonido (para revisar una escena)

function setupAudio() {      // WebAudio para los fades (también funciona en iPhone, donde .volume no se puede cambiar)
  if (ac || !(window.AudioContext || window.webkitAudioContext)) return;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); gainNode = ac.createGain();
    ac.createMediaElementSource(full).connect(gainNode); gainNode.connect(ac.destination); }
  catch (e) { ac = null; }
}
function setVol(v) { if (ac) gainNode.gain.value = v; else full.volume = cl(v); }
const fadeVol = tt => cl(tt / AU.fadeIn) * cl((SHOW.end - tt) / AU.fadeOut);      // fade de entrada y de salida

/* Al volver de otra app o de la pantalla apagada, el celular puede dejar el audio mudo y vaciar los lienzos:
   los textos/animación se redibujan al volver, y el audio se rehace al pulsar «Reanudar» (hace falta un toque). */
let wasHidden = false, redraw = false;
function reviveAudio() {
  try { if (ac) ac.close(); } catch (e) {}
  ac = null; gainNode = null;
  const old = full, n = old.cloneNode(true); old.pause(); old.removeAttribute('src'); old.load(); old.replaceWith(n); full = n; fullOK = true;
  n.addEventListener('error', audioError); n.load();
}
function restoreVisuals() {
  setUnit(); renderUI(); Subs.reset();
  if (Engine.ready && innerWidth > 50 && innerHeight > 50) { layout(); Engine.refresh(); lycFix(); }
}
function onBack() { if (document.hidden || !redraw) return; redraw = false; setTimeout(restoreVisuals, 120); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { wasHidden = redraw = true; } else onBack(); });
addEventListener('pagehide', () => { wasHidden = redraw = true; });
addEventListener('pageshow', onBack); addEventListener('focus', onBack);
canvas.addEventListener('contextrestored', restoreVisuals); lyc.addEventListener('contextrestored', restoreVisuals);
// reproduce desde el segundo t del video (si el audio se rehízo, salta en cuanto cargue)
function playAt(at) {
  if (wasHidden) { wasHidden = false; reviveAudio(); }
  setupAudio(); if (ac && ac.state !== 'running') ac.resume();
  setVol(fadeVol(at));
  const el = full, seek = () => { try { el.currentTime = OFF + at; } catch (e) {} };
  if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true });
  el.play().catch(() => { notice(I18N[lang].noaudio); });
}

function start(from = 0) {
  $('#show').classList.add('instant');      // la pantalla de la letra aparece al instante: la única transición es la estrella
  go('show');
  if (!Engine.ready) Engine.build(SHOW.density || (innerWidth < 600 ? 1.3 : 1.8));
  Engine.configure({ tAur: T_AUR, tMoon: T_MOON, tRose: T_ROSE, tFin: T_FIN, tEnd: SHOW.end, roseSpeed: SHOW.roseSpeed || 1 });
  layout(); Engine.reset(); pts.clear(); if (qs.has('q')) Engine.setQuality(parseFloat(qs.get('q')));
  t = from; hinted = false; lycOn = true; ended = false; paused = false; $('#pauseOv').classList.remove('on'); lyc.style.display = '';
  $('#endwrap').classList.remove('on'); $('#hint').classList.remove('on'); canvas.classList.remove('free');
  $('#lang').style.display = from < LY.revealEnd ? '' : 'none';
  canvas.style.opacity = from >= LY.wipe ? 1 : 0;
  full.pause();
  if (!NOSOUND && fullOK) {
    playAt(from);
  }
  last = performance.now(); if (!running) { running = true; requestAnimationFrame(frame); }
}
$('#replay').onclick = () => start(0);
PXI.wire($('#replay'), 'tick'); PXI.wire($('#endClose'), 'tick'); $('#endClose').addEventListener('click', () => $('#endwrap').classList.remove('on'));
/* ---------- pausa ----------
   Botón de pausa arriba a la izquierda. Si cambias de ventana/aplicación o la pantalla se apaga, queda en pausa
   y aparece el botón «Reanudar». */
let paused = false;
function setPaused(p) {
  if (!running || p === paused) return; paused = p;
  $('#pauseOv').classList.toggle('on', p);
  if (p) { full.pause(); }
  else {
    last = performance.now();                                       // sin salto de tiempo al reanudar
    // al volver de otra app el navegador puede haber vaciado/redimensionado los lienzos: se rehacen (si no, todo quedaba en negro)
    if (Engine.ready && innerWidth > 50 && innerHeight > 50) { layout(); Engine.refresh(); warmDone = false; lycFix(); }
    if (!NOSOUND && !ended) playAt(t);
  }
}
PXI.wire($('#pauseBtn'), 'tick'); PXI.wire($('#resumeBtn'), 'tick'); PXI.wire($('#restartBtn'), 'tick'); PXI.wire($('#restart2'), 'tick');
$('#restartBtn').addEventListener('click', () => start(0)); $('#restart2').addEventListener('click', () => start(0));   // volver a empezar: reinicia video, audio y animación
$('#pauseBtn').addEventListener('click', () => setPaused(true));
$('#resumeBtn').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('blur', () => setPaused(true));
addEventListener('pagehide', () => setPaused(true));

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) { last = now; return; }                              // en pausa: el tiempo, el audio y la animación se detienen
  const rdt = Math.max(0, now - last), dt = Math.min(.1, rdt / 1000); last = now;
  if (!FREEZE) {
    t += dt;      // el reloj nunca se detiene: al acabar la canción la aurora sigue moviéndose y la luna sigue orbitando
    if (!ended) {
      if (!NOSOUND && fullOK) {
        // el reloj sigue al audio (sincronía)
        if (!full.paused && full.readyState > 2) { const ta = full.currentTime - OFF - (ac ? ac.outputLatency || 0 : 0), diff = ta - t;   // se descuenta el retraso de salida (p. ej. audífonos Bluetooth)
          if (Math.abs(diff) < 6) { if (Math.abs(diff) > .35) t = ta; else if (Math.abs(diff) > .06) t += diff * .015; } }   // margen muerto: el reloj del audio avanza a saltos y no debe sacudir la animación
        setVol(fadeVol(t));
      }
      if (t >= SHOW.end) { ended = true; full.pause(); $('#endwrap').classList.add('on'); const w = $('#endwin'); w.style.animation = 'none'; void w.offsetWidth; w.style.animation = ''; }
    }
  }

  // precalienta los glifos (sprites) poco a poco mientras suena la letra: así el 3D no se traba al crearlos de golpe
  if (!warmDone && Engine.ready) warmDone = Engine.warm(70);

  // fase 1: video de letra (capa 2D) → termina con un iris en forma de estrella que revela el 3D
  if (lycOn) { if (t >= LY.wipe) canvas.style.opacity = 1; if (!LyricFX.render(t, lang)) { lycOn = false; lyc.style.display = 'none'; $('#lang').style.display = Subs.has ? '' : 'none'; } }

  Subs.update(t, lang, t >= LY.revealEnd && !ended);      // subtítulos del resto de la canción

  // fase 2: mundo 3D (sin letra). La aurora empieza antes, escondida bajo la letra.
  if (t >= T_AUR - .5) { Engine.render(t, dt); Engine.adapt(Math.min(rdt, 100)); }

  // al final se puede explorar con el dedo
  if (!hinted && t >= T_FIN + 1) { hinted = true; canvas.classList.add('free'); $('#hint').classList.add('on'); setTimeout(() => $('#hint').classList.remove('on'), 8000); }
}

/* ---------- arranque ---------- */
setUnit(); applyLang();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (qs.has('t')) { start(parseFloat(qs.get('t')) || 0); }   // ?t=75 salta a un segundo (para pruebas)
})();
