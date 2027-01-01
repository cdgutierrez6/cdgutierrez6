"""Quita el fondo azul plano de las fotos de arte/ y escribe WebP con transparencia.

Uso: python scripts/recortar.py   (requiere Pillow y numpy)
El nombre de cada archivo es el id del producto en src/data/catalogo.ts.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent
LADO_MAXIMO = 900
# Hojas de vistas: arte/giros trae 4x2 (8 vistas) y arte/giros16 trae 4x4 (16 vistas).
HOJAS = {'giros': (4, 2), 'giros16': (4, 4)}
# Lado máximo de cada cuadro: así 16 en fila no pasan de 8192 px, el tope de muchos celulares.
CUADRO_MAXIMO = 512
# Hasta FONDO de distancia al azul puro es fondo; desde OPACO es flor. Entre ambos se suaviza.
FONDO, OPACO = 100, 190


def sin_fondo(imagen: Image.Image, sombras: bool = False) -> Image.Image:
    rgb = np.asarray(imagen.convert('RGB'), dtype=np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    otros = np.maximum(r, g)
    # Distancia al azul puro, no "cuánto azul hay": así las flores azules pálidas no se borran.
    distancia = np.sqrt(r ** 2 + g ** 2 + (255 - b) ** 2)
    alfa = np.clip((distancia - FONDO) / (OPACO - FONDO), 0, 1)
    if sombras:
        # La sombra sobre el fondo sale azul oscura: también es fondo.
        alfa = np.where((b > 40) & (b > 1.8 * otros + 12), 0, alfa)
    # Quita el reflejo azul, solo en la franja pegada al fondo.
    borde = np.asarray(Image.fromarray(((alfa < 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) > 0
    b = np.where(borde, np.minimum(b, otros), b)
    return Image.fromarray(np.dstack([r, g, b, alfa * 255]).astype(np.uint8), 'RGBA')


def ajustada(imagen: Image.Image) -> Image.Image:
    return imagen.crop(imagen.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox())


def guardar_giro(origen: Path, columnas: int, filas: int) -> None:
    """Hoja de vistas -> tira horizontal `<id>.<cuadros>.webp` de cuadros iguales, apoyados abajo."""
    hoja = Image.open(origen)
    ancho, alto = hoja.width // columnas, hoja.height // filas
    vistas = [
        ajustada(sin_fondo(hoja.crop((c * ancho, f * alto, (c + 1) * ancho, (f + 1) * alto))))
        for f in range(filas)
        for c in range(columnas)
    ]
    destino = RAIZ / 'src' / 'assets' / 'giros' / f'{origen.stem}.{len(vistas)}.webp'
    for vista in vistas:
        vista.thumbnail((CUADRO_MAXIMO, CUADRO_MAXIMO), Image.LANCZOS)
    lienzo = (max(v.width for v in vistas), max(v.height for v in vistas))
    tira = Image.new('RGBA', (lienzo[0] * len(vistas), lienzo[1]))
    for i, vista in enumerate(vistas):
        tira.paste(vista, (i * lienzo[0] + (lienzo[0] - vista.width) // 2, lienzo[1] - vista.height))
    tira.save(destino, 'WEBP', quality=86)
    # La foto fija es la vista de frente de la misma hoja: así ficha, tarjeta y giro muestran el mismo ramo.
    vistas[0].save(RAIZ / 'src' / 'assets' / 'fotos' / f'{origen.stem}.webp', 'WEBP', quality=88)
    print(destino.name, tira.size, destino.stat().st_size // 1024, 'KB')


def recortar(origen: Path, destino: Path) -> None:
    salida = ajustada(sin_fondo(Image.open(origen)))
    salida.thumbnail((LADO_MAXIMO, LADO_MAXIMO), Image.LANCZOS)
    salida.save(destino, 'WEBP', quality=88)
    print(destino.name, salida.size, destino.stat().st_size // 1024, 'KB')


for foto in sorted((RAIZ / 'arte').glob('*.[jp][pn]g')):
    recortar(foto, RAIZ / 'src' / 'assets' / 'fotos' / f'{foto.stem}.webp')

for carpeta, (columnas, filas) in HOJAS.items():
    for hoja in sorted((RAIZ / 'arte' / carpeta).glob('*.[jp][pn]g')):
        guardar_giro(hoja, columnas, filas)

# Imágenes de la escena 3D. La hoja de la rosa (colores x momentos de apertura) se deja sin
# recortar por celda: así todas las celdas siguen alineadas. Los arcos se ajustan a su contorno.
(RAIZ / 'src' / 'assets' / 'escena').mkdir(exist_ok=True)
for imagen in sorted((RAIZ / 'arte' / 'escena').glob('*.[jp][pn]g')):
    salida = sin_fondo(Image.open(imagen), sombras=True)
    if imagen.stem.startswith('arco-'):
        salida = ajustada(salida)
        salida.thumbnail((1280, 1280), Image.LANCZOS)
    salida.save(RAIZ / 'src' / 'assets' / 'escena' / f'{imagen.stem}.webp', 'WEBP', quality=88)
    print(imagen.stem, salida.size)
