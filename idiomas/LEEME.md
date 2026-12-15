# Idiomas

Aquí están **todos los textos** de la aplicación y de los juegos, un archivo por idioma:

- `idiomas.json` → lista de idiomas disponibles (código y nombre que se ve en el selector).
- `es.json` → español, el idioma base (siempre completo).
- `en.json` → inglés.

## Cómo añadir un idioma (por ejemplo francés)
1. Copia `es.json` como `fr.json` y traduce **solo los valores** (lo que está a la derecha de los dos puntos). No cambies las claves.
2. Añade una línea a `idiomas.json`: `{ "code": "fr", "name": "Français" }`.
3. Ejecuta `actualizar.bat`. Te avisará si falta alguna clave, si sobra alguna o si has cambiado un marcador como `{n}`.
4. El selector de la pantalla principal mostrará el idioma nuevo. Si falta alguna clave, se usa el texto en español.

## Reglas al traducir
- Los marcadores entre llaves (`{n}`, `{suit}`, `{Who}`…) se dejan tal cual: se sustituyen al jugar. Puedes cambiarlos de sitio dentro de la frase.
- Las claves que terminan en `_html` contienen etiquetas (`<b>`, `<a href=...>`, `<br>`): conserva las etiquetas y traduce solo el texto.
- Plurales: `clave_one` (cuando n = 1) y `clave_other` (resto). Algunos idiomas necesitan más formas (`_few`, `_many`…).
- Los nombres de los palos de la baraja española (oros, copas, espadas, bastos) y el nombre «Juegos de Mami» no se traducen.

## Claves por secciones
`app.*` pantalla principal · `creditos.*` créditos · `game.<id>.title/desc` nombre y descripción de cada juego · `compartido.*` textos comunes · `tetris.*`, `parejas.*`, `puzzle.*`, `guinote.*`, `match3.*`, `pez.*`, `b10.*` (10Block) para cada juego.

## Para programadores
- `games/_shared/i18n.js` ofrece `I18N.t('clave', {n: 3})`, y en HTML `data-i18n="clave"`, `data-i18n-html="clave_html"` y `data-i18n-attr="aria-label:clave"`.
- El idioma se elige en la pantalla principal (se guarda en el dispositivo) o con `?lang=en` en la dirección. Por defecto se usa el del navegador.
- Un juego nuevo: añade sus claves a `es.json` y `en.json`, incluye `<script src="../_shared/i18n.js"></script>` y espera a `I18N.ready` antes de usar textos desde JavaScript.
