#!/usr/bin/env python3
"""Actualiza la lista de juegos y la lista de archivos para uso sin conexión.

Uso:  python build.py      (o doble clic en actualizar.bat en Windows)

Busca cada carpeta  games/<nombre>/game.json  y genera:
  - games.json   -> lo que muestra la pantalla de inicio
  - precache.js  -> lista de archivos que se guardan en el dispositivo
Ejecútalo cada vez que añadas, quites o cambies un juego.
"""
import fnmatch, hashlib, json, os, re, sys
from urllib.parse import quote

ROOT = os.path.dirname(os.path.abspath(__file__))
GAMES_DIR = os.path.join(ROOT, "games")
SHELL = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "games.json",
         "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
         "icons/apple-touch-icon.png", "icons/favicon-32.png",
         "videos/index.html", "videos/videos.css", "videos/videos.js", "videos/canales.json",
         "audios/rne.html", "audios/rne.js", "audios/spotify.html", "audios/spotify.js", "audios/common.js",
         "audios/audios.css", "audios/spotify.json"]
DEFAULT_EXCLUDE = ["*.md", "LICENSE*", "game.json", ".DS_Store", "Thumbs.db"]


def rel(p):
    return os.path.relpath(p, ROOT).replace(os.sep, "/")


def comprobar_idiomas():
    """Añade los idiomas al precache y avisa de traducciones incompletas."""
    ddir = os.path.join(ROOT, "idiomas")
    if not os.path.isdir(ddir):
        return []
    extra = ["idiomas/idiomas.json"]
    try:
        langs = json.load(open(os.path.join(ddir, "idiomas.json"), encoding="utf-8"))
    except Exception as e:
        print("  ! idiomas/idiomas.json:", e); return extra
    data = {}
    for l in langs:
        c = l["code"]; fp = os.path.join(ddir, c + ".json")
        try:
            data[c] = json.load(open(fp, encoding="utf-8")); extra.append(f"idiomas/{c}.json")
        except Exception as e:
            print(f"  ! idiomas/{c}.json no se puede leer: {e}")
    ref = data.get("es", {}); ph = lambda t: sorted(x.lower() for x in re.findall(r"\{\w+\}", t))
    for c, d in data.items():
        if c == "es":
            continue
        falta = sorted(set(ref) - set(d)); sobra = sorted(set(d) - set(ref))
        mal = [k for k in ref if k in d and ph(ref[k]) != ph(d[k])]
        if falta: print(f"  ! {c}: faltan {len(falta)} claves (se usará español): " + ", ".join(falta[:6]) + (" ..." if len(falta) > 6 else ""))
        if sobra: print(f"  ! {c}: {len(sobra)} claves que no existen en es.json: " + ", ".join(sobra[:6]))
        if mal: print(f"  ! {c}: marcadores {{...}} distintos al español en: " + ", ".join(mal[:6]))
    # claves usadas en el código pero no definidas
    usadas = set()
    for dp, dn, fns in os.walk(ROOT):
        dn[:] = [d for d in dn if d not in (".git", "originales", "idiomas", "node_modules")]
        for fn in fns:
            if fn.endswith((".js", ".html")) and fn not in ("sw.js", "precache.js", "i18n.js"):
                txt = open(os.path.join(dp, fn), encoding="utf-8", errors="ignore").read()
                usadas |= set(re.findall(r"data-i18n(?:-html)?=\"([\w.\-]+)\"", txt))
                usadas |= set(re.findall(r"\b(?:t|tt)\(\s*['\"]([\w.\-]+)['\"]", txt))
                for a in re.findall(r"data-i18n-attr=\"([^\"]+)\"", txt):
                    usadas |= {p.split(":")[1] for p in a.split(";") if ":" in p}
    usadas = {k for k in usadas if not k.endswith(".")}   # prefijos construidos en el código
    base = lambda k: re.sub(r"_(one|other|zero|two|few|many)$", "", k)
    definidas = {base(k) for k in ref} | set(ref)
    sin = sorted(k for k in usadas if k not in definidas)
    if sin: print(f"  ! {len(sin)} claves usadas en el código y no definidas en es.json: " + ", ".join(sin[:8]))
    return extra


def leer_feeds(path):
    """Lee la lista de feeds. Acepta JSON normal o el formato de RNE_Programas_RSS: objetos separados por comas, sin corchetes."""
    txt = open(path, encoding="utf-8-sig").read()
    try:
        return json.loads(txt)
    except ValueError:
        return json.loads("[" + txt.strip().rstrip(",") + "]")


def compactar_rne():
    """audios/rne_feeds.json (lista completa de programas de RNE) -> audios/rne.json (compacto: [título, rss, descripción])."""
    raw_p = next((p for p in (os.path.join(ROOT, "audios", n) for n in ("rne_feeds.json", "feeds.json")) if os.path.isfile(p)), None)
    if not raw_p:
        print("  (RNE: falta audios/rne_feeds.json; copia ahí el archivo feeds.json de codeberg.org/pamplina/RNE_Programas_RSS)")
        return []
    try:
        data = leer_feeds(raw_p)
    except Exception as e:
        print("  ! la lista de RNE no se puede leer:", e); return []
    if isinstance(data, dict):
        lst = next((data[k] for k in ("feeds", "programas", "items", "data") if isinstance(data.get(k), list)), None)
        data = lst if lst is not None else list(data.values())
    first = lambda d, ks: next((str(d[k]).strip() for k in ks if d.get(k)), "")
    out, seen = [], set()
    for x in data:
        if isinstance(x, list) and len(x) >= 2:
            x = {"title": x[0], "rss": next((v for v in x if isinstance(v, str) and ".rss" in v), ""), "description": x[2] if len(x) > 2 else ""}
        if not isinstance(x, dict):
            continue
        d = {str(k).lower(): v for k, v in x.items()}
        title = first(d, ("título", "titulo", "title", "nombre", "name"))
        rss = first(d, ("rss", "feed", "feed_url", "rss_url", "url_rss", "xml", "audios_rss", "url"))
        if not rss:
            rss = next((v for v in d.values() if isinstance(v, str) and (".rss" in v or "audios.rss" in v)), "")
        desc = re.sub(r"\s+", " ", first(d, ("descripción", "descripcion", "description", "desc"))).strip()
        if title and rss and rss not in seen:
            seen.add(rss); out.append([title, rss, desc[:160]])
    key = lambda r: re.sub(r"[^a-z0-9 ]", "", __import__("unicodedata").normalize("NFD", r[0].lower()).encode("ascii", "ignore").decode())
    out.sort(key=key)
    with open(os.path.join(ROOT, "audios", "rne.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  RNE: {len(out)} programas -> audios/rne.json")
    if not out:
        print("  ! no se ha reconocido ningún programa en rne_feeds.json (¿formato distinto?)")
    return ["audios/rne.json"] if out else []


def main():
    games, files = [], list(SHELL) + comprobar_idiomas() + compactar_rne()
    if not os.path.isdir(GAMES_DIR):
        sys.exit("No existe la carpeta games/")
    cdir = os.path.join(GAMES_DIR, "_shared", "cartas")   # barajas (tileset) compartidas por Guiñote y Brisca
    if os.path.isdir(cdir):
        bar = sorted(fn for fn in os.listdir(cdir) if fn.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".avif")))
        with open(os.path.join(cdir, "cartas.json"), "w", encoding="utf-8") as f:
            json.dump({"barajas": bar}, f, ensure_ascii=False, indent=1)
    for name in sorted(os.listdir(GAMES_DIR)):
        gdir = os.path.join(GAMES_DIR, name)
        cfg_path = os.path.join(gdir, "game.json")
        if name.startswith("_"):      # carpetas compartidas (p. ej. _shared): se guardan sin ser juegos
            for dp, _, fns in os.walk(gdir):
                files += [rel(os.path.join(dp, fn)) for fn in fns if not fn.endswith(".txt")]
            continue
        if not os.path.isdir(gdir) or not os.path.isfile(cfg_path):
            if os.path.isdir(gdir):
                print(f"  (se ignora games/{name}: falta game.json)")
            continue
        with open(cfg_path, encoding="utf-8") as f:
            cfg = json.load(f)
        external = cfg.get("url")
        entry = cfg.get("entry", "index.html")
        if not external and not os.path.isfile(os.path.join(gdir, entry)):
            print(f"  ! games/{name}: no existe {entry}, se ignora")
            continue
        fdir = os.path.join(gdir, "fotos")          # si el juego tiene carpeta fotos/, genera fotos.json
        if os.path.isdir(fdir) and not external:
            imgs = sorted("fotos/" + fn for fn in os.listdir(fdir)
                          if fn.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif")))
            with open(os.path.join(gdir, "fotos.json"), "w", encoding="utf-8") as f:
                json.dump({"fotos": imgs}, f, ensure_ascii=False, indent=1)
        excl = DEFAULT_EXCLUDE + cfg.get("exclude", [])
        for dp, _, fns in ([] if external else os.walk(gdir)):
            for fn in fns:
                full = os.path.join(dp, fn)
                inner = os.path.relpath(full, gdir).replace(os.sep, "/")
                if any(fnmatch.fnmatch(inner, e) or fnmatch.fnmatch(fn, e) for e in excl):
                    continue
                files.append(rel(full))
        icon = cfg.get("icon")
        games.append({
            "id": cfg.get("id", name),
            "title": cfg.get("title", name),
            "description": cfg.get("description", ""),
            "emoji": cfg.get("emoji", "🎮"),
            "color": cfg.get("color", "#6366f1"),
            "icon": f"games/{name}/{icon}" if icon else None,
            "path": external or f"games/{name}/{entry}",
            "external": bool(external),
            "added": cfg.get("added", ""),
            "tags": cfg.get("tags", []),
            "order": cfg.get("order", 100),
        })
    try:
        es = json.load(open(os.path.join(ROOT, "idiomas", "es.json"), encoding="utf-8"))
    except Exception:
        es = {}
    for g in games:                                  # etiquetas: avisa si falta alguna o su traducción
        if not g["tags"]:
            print(f"  ! {g['id']}: sin etiquetas (campo \"tags\" en su game.json)")
        for tg in g["tags"]:
            if "tag." + tg not in es:
                print(f"  ! {g['id']}: la etiqueta «{tg}» no tiene traducción (clave tag.{tg} en idiomas/es.json y en.json)")
    games.sort(key=lambda g: (g["order"], g["title"].lower()))
    for g in games:
        g.pop("order")

    with open(os.path.join(ROOT, "games.json"), "w", encoding="utf-8") as f:
        json.dump(games, f, ensure_ascii=False, indent=2)

    files = sorted(set(files))
    h = hashlib.sha1()
    for p in files:
        h.update(p.encode())
        fp = os.path.join(ROOT, p) if p != "./" else None
        if fp and os.path.isfile(fp):
            with open(fp, "rb") as f:
                h.update(f.read())
        elif fp:
            print(f"  ! falta el archivo {p}")
    version = h.hexdigest()[:10]
    urls = [quote(p, safe="/.") if p != "./" else "./" for p in files]
    with open(os.path.join(ROOT, "precache.js"), "w", encoding="utf-8") as f:
        f.write("self.PRECACHE = " + json.dumps({"version": version, "files": urls}, indent=1) + ";\n")
    print(f"OK: {len(games)} juego(s), {len(files)} archivos, versión {version}")
    for g in games:
        print(f"  - {g['title']}  ({g['path']})")


if __name__ == "__main__":
    main()
