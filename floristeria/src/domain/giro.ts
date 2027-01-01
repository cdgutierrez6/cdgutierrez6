/** Vistas por vuelta en las tiras de src/assets/giros (las genera scripts/recortar.py). */
export const CUADROS_GIRO = 8;

const PIXELES_POR_CUADRO = 40;

/** Deja cualquier entero (también negativo) dentro de la vuelta. */
export const enVuelta = (cuadro: number): number => ((cuadro % CUADROS_GIRO) + CUADROS_GIRO) % CUADROS_GIRO;

/** Cuadro que queda al arrastrar `dx` píxeles desde `inicial`. */
export const cuadroArrastrado = (inicial: number, dx: number): number => enVuelta(inicial - Math.round(dx / PIXELES_POR_CUADRO));
