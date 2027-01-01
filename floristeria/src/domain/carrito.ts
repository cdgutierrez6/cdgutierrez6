import { productoPorId } from '../data/catalogo';
import { extraPorId, planPorId } from '../data/extras';
import { describirReceta, esReceta, precioReceta, type Receta } from './armador';

/** El carrito solo guarda referencias; el precio siempre se calcula desde el catálogo. */
export type Linea =
  | { readonly tipo: 'producto' | 'extra' | 'plan'; readonly ref: string; readonly cantidad: number }
  | { readonly tipo: 'ramo'; readonly ref: string; readonly receta: Receta; readonly cantidad: number };

export const MAX_UNIDADES = 20;

export interface Detalle {
  readonly nombre: string;
  readonly descripcion: string;
  readonly precio: number;
}

export function detalleDe(linea: Linea): Detalle | null {
  switch (linea.tipo) {
    case 'producto': {
      const p = productoPorId(linea.ref);
      return p ? { nombre: p.nombre, descripcion: p.incluye.join(', '), precio: p.precio } : null;
    }
    case 'extra': {
      const e = extraPorId(linea.ref);
      return e ? { nombre: e.nombre, descripcion: 'Complemento', precio: e.precio } : null;
    }
    case 'plan': {
      const p = planPorId(linea.ref);
      return p ? { nombre: `Suscripción: ${p.nombre.toLowerCase()}`, descripcion: 'Precio por entrega', precio: p.precio } : null;
    }
    case 'ramo':
      return { nombre: 'Tu ramo diseñado', descripcion: describirReceta(linea.receta), precio: precioReceta(linea.receta) };
  }
}

const limitar = (n: number): number => Math.min(MAX_UNIDADES, Math.max(0, Math.trunc(n)));

export function agregar(lineas: readonly Linea[], nueva: Linea): readonly Linea[] {
  if (!detalleDe(nueva)) return lineas;
  const existe = lineas.some((l) => l.tipo === nueva.tipo && l.ref === nueva.ref);
  if (!existe) return [...lineas, { ...nueva, cantidad: limitar(nueva.cantidad) }];
  return lineas.map((l) =>
    l.tipo === nueva.tipo && l.ref === nueva.ref ? { ...l, cantidad: limitar(l.cantidad + nueva.cantidad) } : l,
  );
}

export function cambiarCantidad(lineas: readonly Linea[], ref: string, cantidad: number): readonly Linea[] {
  return lineas
    .map((l) => (l.ref === ref ? { ...l, cantidad: limitar(cantidad) } : l))
    .filter((l) => l.cantidad > 0);
}

export const subtotal = (lineas: readonly Linea[]): number =>
  lineas.reduce((s, l) => s + (detalleDe(l)?.precio ?? 0) * l.cantidad, 0);

export const unidades = (lineas: readonly Linea[]): number => lineas.reduce((s, l) => s + l.cantidad, 0);

/** Descarta cualquier dato dañado o antiguo guardado en el navegador. */
export function sanear(valor: unknown): readonly Linea[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((l: unknown): l is Linea => {
    if (typeof l !== 'object' || l === null) return false;
    const x = l as Record<string, unknown>;
    if (typeof x.ref !== 'string' || typeof x.cantidad !== 'number' || !Number.isInteger(x.cantidad)) return false;
    if (x.cantidad < 1 || x.cantidad > MAX_UNIDADES) return false;
    if (x.tipo === 'ramo') return esReceta(x.receta);
    if (x.tipo !== 'producto' && x.tipo !== 'extra' && x.tipo !== 'plan') return false;
    return detalleDe(l as Linea) !== null;
  });
}
