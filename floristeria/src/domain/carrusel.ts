/** Gesto de deslizar el carrusel de ocasiones, con dedo o mouse. */

/** Menos que esto es un toque o un temblor del dedo, no un deslizamiento. */
const RECORRIDO_MINIMO = 40;

/** Tope por gesto: lo que se ve correr al arrastrar es lo mismo que salta al soltar. */
const PASOS_MAXIMOS = 3;

const pixelesPorPaso = (ancho: number): number => Math.min(260, Math.max(90, ancho * 0.3));

/** Cuántos puestos (con fracción) se ha movido el carrusel; positivo hacia la derecha. */
export const avanceDeArrastre = (dx: number, ancho: number): number =>
  Math.min(PASOS_MAXIMOS, Math.max(-PASOS_MAXIMOS, dx / pixelesPorPaso(ancho)));

/**
 * Puestos que hay que saltar al soltar. Arrastrar a la izquierda trae el siguiente (positivo).
 * Un gesto más vertical que horizontal es desplazamiento de la página y no cuenta.
 */
export function pasosDeslizados(dx: number, dy: number, ancho: number): number {
  if (Math.abs(dx) < RECORRIDO_MINIMO || Math.abs(dx) <= Math.abs(dy)) return 0;
  return -Math.sign(dx) * Math.max(1, Math.round(Math.abs(avanceDeArrastre(dx, ancho))));
}
