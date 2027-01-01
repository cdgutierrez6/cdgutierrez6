export interface Extra {
  readonly id: string;
  readonly nombre: string;
  readonly precio: number;
  readonly icono: string;
}

export const EXTRAS: readonly Extra[] = [
  { id: 'chocolates', nombre: 'Caja de chocolates', precio: 32000, icono: '🍫' },
  { id: 'peluche', nombre: 'Peluche', precio: 55000, icono: '🧸' },
  { id: 'globo', nombre: 'Globo metalizado', precio: 15000, icono: '🎈' },
  { id: 'vela', nombre: 'Vela aromática', precio: 28000, icono: '🕯️' },
  { id: 'florero', nombre: 'Florero de vidrio', precio: 35000, icono: '🏺' },
  { id: 'tarjeta', nombre: 'Tarjeta premium', precio: 9000, icono: '💌' },
];

export const extraPorId = (id: string): Extra | undefined => EXTRAS.find((e) => e.id === id);

export interface Plan {
  readonly id: string;
  readonly nombre: string;
  readonly precio: number;
  readonly detalle: string;
}

/** Suscripciones: el precio es por entrega. */
export const PLANES: readonly Plan[] = [
  { id: 'plan-semanal', nombre: 'Cada semana', precio: 69000, detalle: 'Flores frescas de temporada todos los viernes.' },
  { id: 'plan-quincenal', nombre: 'Cada quince días', precio: 79000, detalle: 'Dos entregas al mes para casa u oficina.' },
  { id: 'plan-mensual', nombre: 'Cada mes', precio: 89000, detalle: 'Un ramo especial el día que elijas.' },
];

export const planPorId = (id: string): Plan | undefined => PLANES.find((p) => p.id === id);
