import { describe, expect, it } from 'vitest';
import { pasosDeslizados } from './carrusel';

describe('deslizar el carrusel', () => {
  it('a la izquierda trae el siguiente y a la derecha el anterior', () => {
    expect(pasosDeslizados(-80, 5, 400)).toBe(1);
    expect(pasosDeslizados(80, -5, 400)).toBe(-1);
  });

  it('un arrastre largo salta varios puestos', () => {
    expect(pasosDeslizados(-360, 0, 400)).toBe(3);
  });

  it('por muy largo que sea el gesto no salta más de tres puestos', () => {
    expect(pasosDeslizados(-1500, 0, 1920)).toBe(3);
    expect(pasosDeslizados(1500, 0, 1920)).toBe(-3);
  });

  it('no confunde un toque ni el desplazamiento vertical con un deslizamiento', () => {
    expect(pasosDeslizados(-20, 0, 400)).toBe(0);
    expect(pasosDeslizados(-60, 200, 400)).toBe(0);
  });
});
