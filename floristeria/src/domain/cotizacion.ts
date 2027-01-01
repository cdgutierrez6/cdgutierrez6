import { ITEMS_EVENTO, type TipoEvento } from '../data/eventos';
import { pesos } from './dinero';
import { diaYMes, fechaLarga } from './entrega';

export type Seleccion = Readonly<Record<string, number>>;

export function rangoCotizacion(evento: TipoEvento, seleccion: Seleccion): { minimo: number; maximo: number; items: number } {
  return ITEMS_EVENTO[evento].reduce(
    (total, item) => {
      const cantidad = Math.min(item.limite, Math.max(0, seleccion[item.id] ?? 0));
      return {
        minimo: total.minimo + item.minimo * cantidad,
        maximo: total.maximo + item.maximo * cantidad,
        items: total.items + (cantidad > 0 ? 1 : 0),
      };
    },
    { minimo: 0, maximo: 0, items: 0 },
  );
}

const NOMBRES: Readonly<Record<TipoEvento, string>> = { boda: 'boda', quince: 'fiesta de 15 años', otro: 'evento' };

/** En el cotizador el nombre escrito es el del cliente, no el del festejado: el recordatorio nombra el evento. */
export const motivoEvento = (evento: TipoEvento): string => `mi ${NOMBRES[evento]}`;

export interface DatosCotizacion {
  readonly nombre: string;
  readonly fecha: string;
  readonly estilo: string;
  readonly notas: string;
}

export function mensajeCotizacion(
  tienda: string,
  evento: TipoEvento,
  seleccion: Seleccion,
  d: DatosCotizacion,
): string {
  const { minimo, maximo } = rangoCotizacion(evento, seleccion);
  const items = ITEMS_EVENTO[evento]
    .filter((i) => (seleccion[i.id] ?? 0) > 0)
    .map((i) => `• ${i.nombre}${i.limite > 1 ? ` × ${seleccion[i.id]}` : ''}`);
  return [
    `Hola ${tienda}, quiero cotizar mi ${NOMBRES[evento]}.`,
    ...(d.nombre ? [`Nombre: ${d.nombre}`] : []),
    ...(d.fecha ? [`Fecha: ${fechaLarga(d.fecha)} (${d.fecha})`] : []),
    `Estilo: ${d.estilo}`,
    '',
    ...items,
    '',
    `Estimado que vi en la página: ${pesos(minimo)} a ${pesos(maximo)}`,
    ...(d.notas ? ['', `Notas: ${d.notas}`] : []),
  ].join('\n');
}

export interface TiendaRecordatorio {
  readonly nombre: string;
  /** Dirección pública de la página: el recordatorio lleva al cliente de vuelta a ella. */
  readonly url: string;
}

/** Enlace de Google Calendar con un recordatorio anual, dos días antes de la fecha especial. */
export function enlaceRecordatorio(nombre: string, fecha: string, tienda: TiendaRecordatorio): string {
  const dia = diaYMes(fecha);
  const inicio = new Date(`${fecha}T00:00:00Z`);
  inicio.setUTCDate(inicio.getUTCDate() - 2);
  const fin = new Date(inicio);
  fin.setUTCDate(fin.getUTCDate() + 1);
  const compacta = (d: Date): string => d.toISOString().slice(0, 10).replaceAll('-', '');
  const parametros = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Flores para ${nombre} · ${dia}`,
    details: [
      `El ${dia} es la fecha especial de ${nombre}: es buen momento para pedir las flores.`,
      '',
      `Pídelas en ${tienda.nombre}: ${tienda.url}`,
    ].join('\n'),
    dates: `${compacta(inicio)}/${compacta(fin)}`,
    recur: 'RRULE:FREQ=YEARLY',
  });
  return `https://calendar.google.com/calendar/render?${parametros.toString()}`;
}
