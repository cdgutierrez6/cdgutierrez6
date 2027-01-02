/**
 * Datos del negocio. Este es el primer archivo que debes editar.
 */
export interface Zona {
  readonly id: string;
  readonly nombre: string;
  readonly costo: number;
}

export interface Franja {
  readonly id: string;
  readonly nombre: string;
  /** Para entrega el mismo día, la franja solo se ofrece si se pide antes de esta hora. */
  readonly pedirAntesDe: number;
}

export const NEGOCIO = {
  nombre: 'Bruma Flora',
  lema: 'Floristería de autor',
  ciudad: 'Manizales',
  /** Número con indicativo y sin signos, p. ej. '573001234567'. Vacío: el cliente elige el contacto en WhatsApp. */
  whatsapp: '' as string,
  instagram: '' as string,
  zonaHoraria: 'America/Bogota',
  /** Hora límite (0-23) para pedir con entrega el mismo día. */
  horaCorte: 15,
  /** Días sin entrega: 0 = domingo … 6 = sábado. */
  diasSinEntrega: [] as readonly number[],
  /** Muestra el aviso de que precios y datos son de ejemplo. Ponlo en false al publicar. */
  modoDemo: false,
  zonas: [
    { id: 'centro', nombre: 'Manizales · Centro y Cable', costo: 8000 },
    { id: 'barrios', nombre: 'Manizales · otros barrios', costo: 12000 },
    { id: 'villamaria', nombre: 'Villamaría', costo: 15000 },
    { id: 'tienda', nombre: 'Recoger en la tienda', costo: 0 },
  ] satisfies readonly Zona[],
  franjas: [
    { id: 'manana', nombre: 'Mañana (9 a. m. – 12 m.)', pedirAntesDe: 9 },
    { id: 'tarde', nombre: 'Tarde (1 p. m. – 5 p. m.)', pedirAntesDe: 13 },
    { id: 'noche', nombre: 'Noche (5 p. m. – 8 p. m.)', pedirAntesDe: 15 },
  ] satisfies readonly Franja[],
  pagos: [
    'Nequi',
    'Daviplata',
    'Transferencia bancaria',
    'Efectivo contra entrega',
    'Link de pago con tarjeta',
  ],
} as const;
