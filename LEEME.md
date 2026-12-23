# Juegos de Mami (PWA)

Pantalla de inicio con todos los juegos, instalable en tablet o móvil, a pantalla completa y con funcionamiento sin conexión.

## Cómo probarlo en el ordenador
Una PWA necesita servirse por web (no vale abrir el archivo con doble clic):

    cd games_mami
    python -m http.server 8000
    # abrir http://localhost:8000

## Cómo instalarlo en la tablet o el móvil
1. Sube **toda esta carpeta** a un hosting con HTTPS (GitHub Pages, Netlify, Cloudflare Pages… son gratuitos; en Netlify basta con arrastrar la carpeta).
2. Abre la dirección en la tablet.
   - **Android (Chrome):** botón «⬇️ Instalar» de la pantalla de inicio, o menú ⋮ → *Instalar aplicación*.
   - **iPad/iPhone (Safari):** Compartir → *Añadir a pantalla de inicio*.
3. Abre el icono: se ve a pantalla completa y sin bordes. Tras la primera carga funciona sin internet.

Dentro de un juego, el botón redondo con la casita (arrastrable) abre el menú: seguir, empezar de nuevo, pantalla completa o volver al inicio.

## Publicar en GitHub Pages
Los pasos están al final de este archivo. Resumen: subir esta carpeta a un repositorio público y activar *Settings → Pages → Deploy from a branch → main / (root)*.
El archivo `.nojekyll` es imprescindible (sin él GitHub ignora la carpeta `games/_shared`).

## Añadir un juego nuevo
1. Crea una carpeta en `games/`, por ejemplo `games/mi-juego/`, y copia dentro el juego (debe tener un `index.html`).
   - Usa **rutas relativas** (`img/a.png`, no `/img/a.png`) y no dependas de internet (fuentes, librerías…).
   - Para pantallas táctiles, usa eventos `touch`/`pointer` (el arrastrar y soltar HTML5 no funciona bien en móviles).
2. Crea `games/mi-juego/game.json`:

       {
         "title": "Mi juego",
         "description": "Frase corta",
         "icon": "img/icono.png",
         "emoji": "🎲",
         "color": "#16a34a",
         "order": 3,
         "exclude": ["README.md", "capturas/*"]
       }

   (`icon`, `order`, `added` y `exclude` son opcionales; `entry` por defecto es `index.html`.)
   `added` es la fecha de alta (`"AAAA-MM-DD"`): durante 30 días el juego sale en «Novedades» y con la etiqueta NUEVO.
   `order` ya no determina el orden de la pantalla principal: los juegos salen **por orden alfabético** del título en el idioma elegido.
3. Ejecuta `python build.py` (o doble clic en `actualizar.bat` en Windows).
   Esto actualiza `games.json` y la lista de archivos para uso sin conexión.
4. Vuelve a subir la carpeta. Los dispositivos se actualizan solos la próxima vez que se abra la app con internet.

### Aspecto común y pantalla completa
Todos los juegos comparten `games/_shared/theme.css` (fondo, tipografía, paneles y botones). Al crear un juego nuevo:
- Enlaza el tema en su `index.html`: `<link rel="stylesheet" href="../_shared/theme.css">`.
- Haz que ocupe toda la ventana sin barras de desplazamiento (`html, body { overflow: hidden; height: 100% }`) y que se adapte a vertical y horizontal (`@media (min-aspect-ratio: 13/10)` para horizontal).
- Mira `games/tetris/` como ejemplo de juego propio adaptado a pantallas táctiles.

### Juegos de una web que solo tienes en internet
Si no tienes sus archivos, guarda la página completa («Guardar como…» en el navegador) y copia la carpeta a `games/<nombre>/` (ejemplo: `originales/10block` → `games/10block`, donde se ha limpiado, traducido y adaptado al tema).
También se puede enlazar una web con `"url": "https://..."` en `game.json`, pero entonces **necesita internet** y no se guarda para uso sin conexión.

### Juegos hechos con Vue/React/Vite
Hay que compilarlos primero (`npm run build`) con la opción `base: "./"` y copiar el contenido de `dist/` a `games/<nombre>/`.
Ejemplo: `originales/yulegeyu-master` → `games/pez-tras-pez` (traducido al español y sin rastreadores).

## Estructura
    index.html, app.css, app.js   pantalla de inicio y reproductor
    manifest.webmanifest, sw.js   instalación y modo sin conexión
    build.py, actualizar.bat      regenera games.json y precache.js
    games/<juego>/                cada juego + su game.json
    games/_shared/theme.css       tema visual común
    icons/                        iconos de la app

## Pasos para publicar y actualizar en GitHub
1. Crea un repositorio **público y vacío** en github.com (sin README, sin licencia, sin .gitignore).
2. En esta carpeta: `git add -A`, `git commit -m "Juegos de Mami"`, `git branch -M main`,
   `git remote add origin https://github.com/TU_USUARIO/TU_REPO.git`, `git push -u origin main`.
3. En GitHub: Settings → Pages → Source «Deploy from a branch» → Branch `main`, carpeta `/ (root)` → Save.
4. Tras 1-2 minutos la app estará en `https://TU_USUARIO.github.io/TU_REPO/`. Ábrela en la tablet e instálala.
5. Para actualizar: cambia lo que quieras, ejecuta `actualizar.bat`, y `git add -A`, `git commit -m "..."`, `git push`.

## Créditos y licencias

La pantalla **♥ Créditos** (botón en la cabecera de la pantalla principal) lista los autores originales, sus repositorios y sus licencias. Si añades un juego de otra persona, añade también su tarjeta en el bloque `<section id="credits">` de `index.html` (autor, enlace al repositorio y licencia), y vuelve a ejecutar `actualizar.bat`.

## Puzzle deslizante: tus propias fotos

Copia las fotos en `games/puzzle/fotos/` (jpg, png o webp; mejor cuadradas o casi, de unos 1000×1000 px y menos de 300 KB para que la app pese poco) y ejecuta `actualizar.bat`. El modo «Aleatoria de internet» usa picsum.photos y necesita conexión; sin ella se usa una de tus fotos.


## Idiomas

Todos los textos están en la carpeta `idiomas/` (un archivo por idioma: español e inglés). Para traducir o añadir un idioma, mira `idiomas/LEEME.md`. Al crear un juego nuevo, pon sus textos allí y añade sus claves `game.<id>.title` y `game.<id>.desc`.

## Etiquetas y búsqueda
Cada juego lleva en su `game.json` una lista `"tags"`, por ejemplo `"tags": ["cartas", "estrategia", "maquina"]`. La pestaña **🔎 Buscar** muestra la nube de etiquetas (más grandes las que tienen más juegos), un cuadro de búsqueda por nombre/descripción/etiqueta, y los resultados; las etiquetas elegidas se combinan (el juego debe tener todas).
- Etiquetas disponibles: cartas, tablero, logica, palabras, numeros, memoria, reflejos, puzles, estrategia, tranquilo, clasico, musica, fotos, maquina.
- Para **crear una etiqueta nueva**: úsala en un `game.json` y añade su traducción en `idiomas/es.json` y `en.json` con la clave `tag.<id>` (p. ej. `"tag.dados": "Dados"`). `build.py` avisa si a un juego le faltan etiquetas o si una etiqueta no tiene traducción.
- Al **añadir un juego nuevo**: ponle sus etiquetas en el `game.json`.

## Pantalla principal: pestañas
Cuatro pestañas arriba (las tres primeras con el número de juegos):
- **⭐ Favoritos:** es la que se ve al arrancar. Si todavía no hay ningún favorito, se arranca en «Todos».
- **Todos:** todos los juegos por orden alfabético (según el idioma elegido). Cada tarjeta tiene una estrella (☆/★) para añadirla o quitarla de favoritos.
- **🆕 Nuevos:** los juegos con `added` de los últimos 30 días (cambia `NEW_DAYS` en `app.js`), el más reciente primero.
- **🔎 Buscar:** nube de etiquetas y buscador (ver arriba).
Los favoritos se guardan en el propio dispositivo (cada tablet o móvil tiene los suyos).

## Simon dice y Conecta 4 / tres en raya
Juegos propios (`games/simon`, `games/conecta4`). Simon: secuencias que crecen, velocidad «Pausado/Normal», tres intentos, botón «Ver otra vez», sonidos generados con Web Audio. Conecta 4 y tres en raya: contra la máquina (fácil/normal), elegir quién empieza, deshacer, marcador de ganadas/empates/perdidas guardado en el dispositivo.

## Silenciar el sonido
La barra superior de cualquier juego tiene un botón 🔊/🔇 que silencia o activa el sonido de todos los juegos (se recuerda en el dispositivo). Funciona con `games/_shared/mute.js`, que debe ser **el primer script** del `<head>` de cada juego: `<script src="../_shared/mute.js"></script>`. Al añadir un juego nuevo, ponlo también.

## Crucigrama
`games/crucigrama/` (juego propio). Las palabras y sus pistas están en `palabras.js` (lista `window.CRUCI_WORDS`, pares `["PALABRA","pista"]`, de 4 o 5 letras, sin tildes y con Ñ). Para añadir palabras basta con añadir pares a esa lista. El generador coloca palabras cruzadas al azar en cada partida; los niveles (palabras, tamaño máximo y letras ya puestas) están en la constante `LV` de `crucigrama.js`. Las pistas están solo en español.

## Mahjong (ffalt/mah)
`games/mahjong/` es la compilación de producción de https://github.com/ffalt/mah (MIT, aplicación Angular). No se modifica el código: solo `index.html` incluye un pequeño script para que siga el idioma de la pantalla principal. Para actualizarlo: `npm install && npx ng build --configuration production --aot --base-href "./"` en el proyecto original y copiar el contenido de `dist/` sobre `games/mahjong/` (conservando `game.json` y el script de idioma de `index.html`). Ocupa unos 12 MB.

## Juegos de Thijs van As y Wordle
- Rompeladrillos (BrickIt) y Rebota y sube (BounceIt) usan el código original, escalado a la pantalla con `games/_shared/scalefit.js`; los textos que dibujan en el canvas se traducen con `lang.js` de cada juego (si cambias un texto en `idiomas/*.json`, ese `lang.js` lo recoge solo).
- Inunda, Buscaminas y La serpiente están reescritos con el aspecto común (`games/_shared/simple.css`).
- Wordle usa `games/wordle/palabras.js` (listas de palabras de 5 letras sin tildes, generadas a partir de las listas de los repositorios citados en Créditos).

## Klondike, Spider y Bubble shooter (2026-12-18)
- `games/klondike`, `games/spider`, `games/bubbleshooter`: reescritos con código propio a partir de la idea y reglas de Akuli/html-games (MIT, licencia en `games/_shared/LICENSE-akuli-html-games.txt`).
- Las cartas francesas son compartidas: `games/_shared/frcards.css/js`; la maquetación de los solitarios en `games/_shared/cardgame.css`.
- Manejo táctil: se toca una carta y luego el destino (sin arrastrar). Klondike: 1 o 3 cartas; Spider: 1, 2 o 4 palos.
- Legibilidad: los textos de las ventanas de fin de partida/ayuda están centralizados al final de `games/_shared/theme.css` (≥18 px); etiquetas ≥13 px.

## Damas, Reversi, Ajedrez, Nonogramas, Mastermind, Pac-Man, Invasores y Rana (2026-12-21)
- Origen de las ideas: `originales/html-css-javascript-games-main` (Talha Bin Yousaf, MIT; licencia en `games/_shared/LICENSE-talha-html-css-js-games.txt`). Todos son reescrituras propias con el aspecto común.
- Carpetas: `games/damas` (damas españolas: captura obligatoria y mayoritaria, dama voladora), `reversi`, `ajedrez` (reglas completas y comprobadas con perft; niveles 2/3/4 jugadas de profundidad), `nonogramas` (dibujos generados con solución lógica única), `mastermind`, `pacman`, `invasores`, `rana`.
- Compartido: `_shared/board8.css` (tablero 8x8), `_shared/arcade.css` y `_shared/input.js` (cruceta, deslizar el dedo y teclado).


## Sección «Vídeos»

La pestaña **📺 Vídeos** de la pantalla de inicio muestra los canales y listas de YouTube que hay en `videos/canales.json`.
Para añadir, quitar o corregir uno, edita ese archivo (cada entrada lleva `nombre`, `tipo` y `id`):

- `"tipo": "canal"` → `id` es el identificador del canal (empieza por `UC` y tiene 24 caracteres).
- `"tipo": "playlist"` → `id` es lo que aparece detrás de `list=` en la dirección de la lista (puede tener cualquier longitud).

Después ejecuta `actualizar.bat` (o `python3 build.py`) y sube los cambios. Los vídeos necesitan internet; el botón rojo
**«Ver en la app de YouTube»** abre el vídeo elegido en la app de YouTube del dispositivo.

## Sección «Audios»

La pestaña **🎧 Audios** reúne dos cosas, ambas dentro de la carpeta `audios/`:

- **Programas de RNE:** copia el archivo `feeds.json` de `codeberg.org/pamplina/RNE_Programas_RSS` a `audios/rne_feeds.json` y ejecuta `actualizar.bat`
  (genera `audios/rne.json`, que es el que usa la app). La app deja buscar un programa por nombre, elegir cualquier episodio y escucharlo
  con botones grandes (atrás/adelante 15 s); recuerda por dónde ibas en cada episodio.
- **Spotify:** edita `audios/spotify.json` y pega en `url` los enlaces de Spotify (podcast, episodio, lista…). Después, `actualizar.bat`.

Los audios necesitan internet.

### Actualización automática de la lista de RNE

`.github/workflows/actualizar-rne.yml` descarga cada lunes `feeds.json` de Codeberg, ejecuta `build.py` y sube el resultado.
Se puede lanzar a mano desde la pestaña **Actions** de GitHub. Como esos cambios los sube GitHub, haz **`git pull`** antes de tu siguiente `git push`.
