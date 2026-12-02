# Regina

Experiencia para celular: una ventana estilo Windows 98 pregunta «¿Eres Regina?». Con **Sí** empieza un video de letra
(tipografía cinética) con la canción y luego un paseo 3D por una aurora, una luna y una rosa hechas de glifos.

La rosa es una adaptación a JavaScript de [rosa-generativa-python](https://github.com/shecodesmx/rosa-generativa-python) (MIT).

## Estructura
- `index.html`, `app.js` – pantallas, audio y reloj
- `engine.js` – motor 3D de glifos (aurora, luna, rosa, cámara)
- `lyricfx.js` – video de letra
- `ui98.js`, `style.css` – ventana Windows 98 en pixel art
- `lyrics.js` – **letra, tiempos y duración** (aquí se edita casi todo)
- `sync.html` – herramienta para marcar el inicio de cada línea de la letra con la canción
- `assets/full.mp3` – canción (empieza en 0:39) · `assets/no.gif` – GIF del botón «No»

## Probar en el computador
```powershell
powershell -NoProfile -File serve.ps1
```
y abrir <http://localhost:8123>.

## Probar en el celular (misma Wi-Fi)
Doble clic en `iniciar-red-local.bat`: muestra la direccion (http://IP:8123) para abrir en el celular. Si Windows pregunta por el firewall, pulsa Permitir.
