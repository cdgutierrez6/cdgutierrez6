import { describe, expect, it } from 'vitest';
import { cuadroArrastrado, enVuelta, leerTira } from './giro';

describe('giro por cuadros', () => {
  it('da la vuelta en los dos sentidos', () => {
    expect(enVuelta(8, 8)).toBe(0);
    expect(enVuelta(-1, 16)).toBe(15);
  });

  it('arrastrar a la izquierda avanza y a la derecha retrocede', () => {
    expect(cuadroArrastrado(0, -80, 8)).toBe(2);
    expect(cuadroArrastrado(0, 40, 8)).toBe(7);
    expect(cuadroArrastrado(3, 5, 8)).toBe(3);
  });

  it('el mismo arrastre da el mismo ángulo con 8 o con 16 cuadros', () => {
    expect(cuadroArrastrado(0, -80, 16) / 16).toBe(cuadroArrastrado(0, -80, 8) / 8);
  });

  it('lee del nombre del archivo el producto y sus cuadros', () => {
    expect(leerTira('../assets/giros/cesta-vitalidad.16.webp')).toEqual({ id: 'cesta-vitalidad', cuadros: 16 });
    expect(leerTira('../assets/giros/sin-cuadros.webp')).toBeUndefined();
  });
});
