import { describe, expect, it } from 'vitest';
import { CUADROS_GIRO, cuadroArrastrado, enVuelta } from './giro';

describe('giro por cuadros', () => {
  it('da la vuelta en los dos sentidos', () => {
    expect(enVuelta(CUADROS_GIRO)).toBe(0);
    expect(enVuelta(-1)).toBe(CUADROS_GIRO - 1);
  });

  it('arrastrar a la izquierda avanza y a la derecha retrocede', () => {
    expect(cuadroArrastrado(0, -80)).toBe(2);
    expect(cuadroArrastrado(0, 40)).toBe(CUADROS_GIRO - 1);
    expect(cuadroArrastrado(3, 5)).toBe(3);
  });
});
