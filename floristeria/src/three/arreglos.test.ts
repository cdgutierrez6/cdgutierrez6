import { describe, expect, it } from 'vitest';
import { crearArreglo } from './arreglos';

describe('ramo vacío', () => {
  // La canasta no entra aquí: su textura necesita un lienzo del navegador.
  it.each(['ramo', 'florero', 'caja'] as const)('arma la presentación "%s" sin flores', (formato) => {
    const vacio = { formato, flores: [], follaje: ['eucalipto' as const], papel: '#ffffff', cinta: '#c9486c', semilla: 7 };
    expect(() => crearArreglo(vacio)).not.toThrow();
  });
});
