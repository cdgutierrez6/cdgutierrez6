/**
 * Giro por cuadros: cada tira de src/assets/giros trae una vuelta completa.
 * El archivo se llama `<id>.<cuadros>.webp` (lo genera scripts/recortar.py).
 */
const PIXELES_POR_VUELTA = 320;

/** Deja cualquier entero (también negativo) dentro de una vuelta de `total` cuadros. */
export const enVuelta = (cuadro: number, total: number): number => ((cuadro % total) + total) % total;

/** Cuadro que queda al arrastrar `dx` píxeles desde `inicial`. Más cuadros, pasos más finos. */
export const cuadroArrastrado = (inicial: number, dx: number, total: number): number =>
  enVuelta(inicial - Math.round(dx / (PIXELES_POR_VUELTA / total)), total);

/** Lee id y cantidad de cuadros del nombre de una tira. */
export const leerTira = (ruta: string): { id: string; cuadros: number } | undefined => {
  const partes = /([^/]+)\.(\d+)\.webp$/.exec(ruta);
  return partes ? { id: partes[1]!, cuadros: Number(partes[2]) } : undefined;
};
