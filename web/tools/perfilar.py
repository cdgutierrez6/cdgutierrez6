"""Convierte láminas "turnaround" de Gemini en los modelos 3D de la web.

Cada lámina trae cuatro vistas ortográficas sobre fondo verde:
    arriba-izquierda  lateral (frente hacia la izquierda)     arriba-derecha  frontal
    abajo-izquierda   planta  (frente hacia la izquierda)     abajo-derecha   trasera

Salida:
    <web>/assets/modelos/<nombre>.webp y <nombre>-m.webp   atlas con las vistas recortadas y la rueda
    <web>/js/perfiles.js                                   siluetas con las que js/modelos.js levanta
                                                           la carrocería (no se edita a mano)
    <web>/js/texturas-locales.js                           los atlas móviles incrustados, para que la
                                                           página también funcione abierta con doble clic

Uso:  python -I perfilar.py <carpeta_con_laminas> <carpeta_web>
La carpeta de láminas contiene <nombre>.jpg para cada entrada de MODELOS. Las láminas originales no
se guardan en el repo (pesan): se vuelven a descargar de Gemini si hay que regenerar.
"""
import base64
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

# radio de rueda como fracción del alto del vehículo; los centros se detectan en la vista lateral.
MODELOS = {
    "sedan": {"radio": 0.215},
    "suv": {"radio": 0.205},
    "pickup": {"radio": 0.19},
    "compacto": {"radio": 0.2},
    "tracto": {"radio": 0.15},
    # piso: altura mínima de la caja (las patas de apoyo tocan el suelo pero no son carrocería).
    "remolque": {"radio": 0.14, "piso": 0.3},
}
MUESTRAS_LARGO = 48
MUESTRAS_ALTO = 32
ANCHO_ATLAS = 1024
ESCALA_MOVIL = 0.6
MARGEN = 4


def mascara_verde(img):
    """Alfa 0..1 (1 = vehículo) y RGB sin el reflejo verde de los bordes."""
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    exceso = g - np.maximum(r, b)
    alfa = 1.0 - np.clip((exceso - 25.0) / 60.0, 0.0, 1.0)
    g_limpio = np.where(exceso > 0, np.minimum(g, np.maximum(r, b) + 6.0), g)
    limpio = np.stack([r, g_limpio, b], axis=-1).clip(0, 255).astype(np.uint8)
    return alfa, limpio


def tramos(perfil, minimo=2):
    """Intervalos [inicio, fin) donde el perfil (conteo de píxeles) supera el mínimo."""
    salida, inicio = [], None
    for i, hay in enumerate(perfil > minimo):
        if hay and inicio is None:
            inicio = i
        if not hay and inicio is not None:
            salida.append((inicio, i))
            inicio = None
    if inicio is not None:
        salida.append((inicio, len(perfil)))
    return salida


def separar_vistas(alfa):
    """Devuelve las cajas (x0, y0, x1, y1) de lateral, frente, planta y cola."""
    solido = alfa > 0.5
    alto, ancho = solido.shape

    def corte(perfil, largo):
        # El hueco más ancho en la franja central separa las dos columnas (o filas) de la lámina.
        huecos = tramos((perfil <= 2).astype(np.int32) * 10)
        centrales = [(a, b) for a, b in huecos if largo * 0.25 < (a + b) / 2 < largo * 0.8]
        if not centrales:
            raise SystemExit("no encuentro la separación entre las vistas")
        a, b = max(centrales, key=lambda t: t[1] - t[0])
        return (a + b) // 2

    x_corte = corte(solido.sum(0), ancho)
    y_corte = corte(solido.sum(1), alto)

    def caja(x0, y0, x1, y1):
        zona = solido[y0:y1, x0:x1]
        filas = tramos(zona.sum(1), 1)
        columnas = tramos(zona.sum(0), 1)
        return (x0 + columnas[0][0], y0 + filas[0][0], x0 + columnas[-1][1], y0 + filas[-1][1])

    return {
        "lateral": caja(0, 0, x_corte, y_corte),
        "frente": caja(x_corte, 0, ancho, y_corte),
        "planta": caja(0, y_corte, x_corte, alto),
        "cola": caja(x_corte, y_corte, ancho, alto),
    }


def mediana_ventana(valores, centro, medio):
    a, b = max(0, int(centro - medio)), min(len(valores), int(centro + medio) + 1)
    return float(np.median(valores[a:b]))


def perfil_lateral(solido):
    """Alturas (0 = suelo, 1 = techo) del borde superior e inferior, de adelante hacia atrás."""
    alto, ancho = solido.shape
    hay = solido.any(0)
    arriba = np.where(hay, 1.0 - solido.argmax(0) / alto, 0.0)
    abajo = np.where(hay, solido[::-1].argmax(0) / alto, 1.0)
    paso = ancho / MUESTRAS_LARGO
    centros = [i / (MUESTRAS_LARGO - 1) * (ancho - 1) for i in range(MUESTRAS_LARGO)]
    return ([mediana_ventana(arriba, c, paso / 2) for c in centros],
            [mediana_ventana(abajo, c, paso / 2) for c in centros], abajo)


def semiancho_por_filas(solido):
    """Semiancho (fracción del ancho de la vista) desde el suelo hasta el techo."""
    alto, ancho = solido.shape
    medidas = np.zeros(alto)
    for y in range(alto):
        xs = np.flatnonzero(solido[y])
        medidas[y] = (xs[-1] - xs[0] + 1) / 2 / ancho if len(xs) else 0.0
    paso = alto / MUESTRAS_ALTO
    return [mediana_ventana(medidas, (alto - 1) * (1 - j / (MUESTRAS_ALTO - 1)), paso / 2)
            for j in range(MUESTRAS_ALTO)]


def semiancho_por_columnas(solido):
    """Semiancho en planta (fracción del alto de la vista), de adelante hacia atrás."""
    alto, ancho = solido.shape
    medidas = np.zeros(ancho)
    for x in range(ancho):
        ys = np.flatnonzero(solido[:, x])
        medidas[x] = (ys[-1] - ys[0] + 1) / 2 / alto if len(ys) else 0.0
    paso = ancho / MUESTRAS_LARGO
    return [mediana_ventana(medidas, i / (MUESTRAS_LARGO - 1) * (ancho - 1), paso / 2)
            for i in range(MUESTRAS_LARGO)]


def centros_de_ruedas(abajo):
    """Las ruedas son lo único que toca el suelo: centro de cada tramo apoyado."""
    apoyo = tramos((np.asarray(abajo) < 0.025).astype(np.int32) * 10)
    ancho = len(abajo)
    centros = [(a + b) / 2 / ancho for a, b in apoyo if b - a > ancho * 0.03]
    if len(centros) < 2:
        raise SystemExit("solo detecté %d ruedas" % len(centros))
    return centros


def procesar(nombre, ajustes, origen, destino):
    img = Image.open(origen / f"{nombre}.jpg")
    alfa, rgb = mascara_verde(img)
    cajas = separar_vistas(alfa)

    recortes, solidos = {}, {}
    for vista, (x0, y0, x1, y1) in cajas.items():
        rgba = np.dstack([rgb[y0:y1, x0:x1], (alfa[y0:y1, x0:x1] * 255).astype(np.uint8)])
        recortes[vista] = Image.fromarray(rgba, "RGBA")
        solidos[vista] = alfa[y0:y1, x0:x1] > 0.5

    arriba, abajo, abajo_completo = perfil_lateral(solidos["lateral"])
    ruedas = centros_de_ruedas(abajo_completo)
    abajo = [max(a, ajustes.get("piso", 0.0)) for a in abajo]
    lat_h, lat_w = solidos["lateral"].shape
    radio_px = ajustes["radio"] * lat_h

    # La rueda sale de la vista lateral como textura circular; en la carrocería se tapa su hueco.
    cx, cy = ruedas[0] * lat_w, lat_h - radio_px
    lado = int(round(radio_px * 2))
    rueda = recortes["lateral"].crop((int(cx - radio_px), int(cy - radio_px),
                                      int(cx - radio_px) + lado, int(cy - radio_px) + lado))
    disco = Image.new("L", (lado * 4, lado * 4), 0)
    ImageDraw.Draw(disco).ellipse((2, 2, lado * 4 - 3, lado * 4 - 3), fill=255)
    rueda.putalpha(disco.resize((lado, lado), Image.LANCZOS))
    tapa = ImageDraw.Draw(recortes["lateral"])
    for u in ruedas:
        x, r = u * lat_w, radio_px * 1.06
        tapa.ellipse((x - r, cy - r, x + r, cy + r), fill=(7, 9, 13, 255))
    recortes["rueda"] = rueda

    frente_medio = semiancho_por_filas(solidos["frente"])
    banda = [frente_medio[j] for j in range(MUESTRAS_ALTO) if 0.2 <= j / (MUESTRAS_ALTO - 1) <= 0.45]
    cuerpo_frente = float(np.median(banda))  # semiancho sin espejos
    planta_medio = semiancho_por_columnas(solidos["planta"])
    centro = [planta_medio[i] for i in range(MUESTRAS_LARGO) if 0.45 <= i / (MUESTRAS_LARGO - 1) <= 0.75]
    cuerpo_planta = float(np.median(centro))

    fr_h, fr_w = solidos["frente"].shape
    co_h, co_w = solidos["cola"].shape
    pl_h, pl_w = solidos["planta"].shape

    atlas, rects = empaquetar(recortes)
    destino_modelos = destino / "assets" / "modelos"
    destino_modelos.mkdir(parents=True, exist_ok=True)
    atlas.save(destino_modelos / f"{nombre}.webp", quality=84, method=6)
    movil = atlas.resize((round(atlas.width * ESCALA_MOVIL), round(atlas.height * ESCALA_MOVIL)), Image.LANCZOS)
    movil.save(destino_modelos / f"{nombre}-m.webp", quality=80, method=6)

    redondear = lambda xs: [round(float(x), 3) for x in xs]
    return {
        "atlas": rects,
        "alto": round(lat_h / lat_w, 4),
        "anchoFrente": round(fr_w / fr_h, 4),
        "anchoCola": round(co_w / co_h, 4),
        "anchoPlanta": round(pl_h / pl_w, 4),
        "carroceria": round(cuerpo_frente * 2, 4),
        "arriba": redondear(arriba),
        "abajo": redondear(abajo),
        "frente": redondear([min(1.0, v / cuerpo_frente) for v in frente_medio]),
        "planta": redondear([min(1.0, v / cuerpo_planta) for v in planta_medio]),
        "ruedas": {"radio": ajustes["radio"], "u": redondear(ruedas)},
    }


def empaquetar(recortes):
    """Coloca las vistas en filas. Devuelve el atlas y el rectángulo (x, y, w, h) 0..1 de cada vista."""
    filas = [["lateral", "frente"], ["planta", "cola"], ["rueda"]]
    ancho = max(sum(recortes[v].width + MARGEN * 2 for v in fila) for fila in filas)
    alto = sum(max(recortes[v].height for v in fila) + MARGEN * 2 for fila in filas)
    lienzo = Image.new("RGBA", (ancho, alto), (0, 0, 0, 0))
    pixeles, y = {}, 0
    for fila in filas:
        x = 0
        for vista in fila:
            lienzo.paste(recortes[vista], (x + MARGEN, y + MARGEN))
            pixeles[vista] = (x + MARGEN, y + MARGEN, recortes[vista].width, recortes[vista].height)
            x += recortes[vista].width + MARGEN * 2
        y += max(recortes[v].height for v in fila) + MARGEN * 2
    rects = {v: [round(px / ancho, 5), round(py / alto, 5), round(pw / ancho, 5), round(ph / alto, 5)]
             for v, (px, py, pw, ph) in pixeles.items()}
    if ancho > ANCHO_ATLAS:
        escala = ANCHO_ATLAS / ancho
        lienzo = lienzo.resize((ANCHO_ATLAS, round(alto * escala)), Image.LANCZOS)
    return lienzo, rects


def incrustar(nombres, web):
    """Los atlas móviles como data URI: modelos.js solo carga este archivo si la página es file://."""
    datos = {n: "data:image/webp;base64," + base64.b64encode((web / "assets" / "modelos" / f"{n}-m.webp").read_bytes()).decode()
             for n in nombres}
    escribir(web / "js" / "texturas-locales.js", "texturas-locales.js", "Texturas", datos)


def escribir(ruta, archivo, nombre_global, datos):
    cuerpo = json.dumps(datos, separators=(",", ":"))
    ruta.write_text(
        f"/* {archivo}: GENERADO por tools/perfilar.py desde las láminas de Gemini. No editar a mano. */\n"
        "(function (global) {\n"
        "  var R = global.Rastro = global.Rastro || {};\n"
        f"  R.{nombre_global} = {cuerpo};\n"
        f"  if (typeof module === 'object' && module.exports) module.exports = R.{nombre_global};\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n",
        encoding="utf-8", newline="\n")


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    origen, web = Path(sys.argv[1]), Path(sys.argv[2])
    perfiles = {}
    for nombre, ajustes in MODELOS.items():
        if not (origen / f"{nombre}.jpg").exists():
            print(f"(falta {nombre}.jpg: se omite)")
            continue
        perfiles[nombre] = procesar(nombre, ajustes, origen, web)
        print(f"{nombre}: ruedas {perfiles[nombre]['ruedas']['u']}, alto/largo {perfiles[nombre]['alto']}")
    escribir(web / "js" / "perfiles.js", "perfiles.js", "Perfiles", perfiles)
    incrustar(perfiles, web)


if __name__ == "__main__":
    main()
