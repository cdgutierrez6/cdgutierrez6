import type { Franja } from '../config/negocio';

/** Momento actual visto desde la zona horaria del negocio (sirve para pedidos desde el exterior). */
export interface Momento {
  readonly fecha: string; // AAAA-MM-DD
  readonly hora: number;
  readonly minuto: number;
}

export interface ReglasEntrega {
  readonly horaCorte: number;
  readonly diasSinEntrega: readonly number[];
}

export function momentoEn(instante: Date, zonaHoraria: string): Momento {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes): string =>
    partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    fecha: `${valor('year')}-${valor('month')}-${valor('day')}`,
    hora: Number(valor('hour')),
    minuto: Number(valor('minute')),
  };
}

const aUtc = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

export function sumarDias(fecha: string, dias: number): string {
  const d = aUtc(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const diaSemana = (fecha: string): number => aUtc(fecha).getUTCDay();

function hayServicio(fecha: string, reglas: ReglasEntrega): boolean {
  return !reglas.diasSinEntrega.includes(diaSemana(fecha));
}

export function primeraFechaDisponible(ahora: Momento, reglas: ReglasEntrega): string {
  let fecha = ahora.hora < reglas.horaCorte ? ahora.fecha : sumarDias(ahora.fecha, 1);
  // Como máximo 7 intentos: si todos los días estuvieran bloqueados no hay bucle infinito.
  for (let i = 0; i < 7 && !hayServicio(fecha, reglas); i++) fecha = sumarDias(fecha, 1);
  return fecha;
}

export function fechaValida(fecha: string, ahora: Momento, reglas: ReglasEntrega): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(aUtc(fecha).getTime())) return false;
  return fecha >= primeraFechaDisponible(ahora, reglas) && hayServicio(fecha, reglas);
}

export function franjasDisponibles(
  fecha: string,
  ahora: Momento,
  franjas: readonly Franja[],
): readonly Franja[] {
  if (fecha !== ahora.fecha) return franjas;
  return franjas.filter((f) => ahora.hora < f.pedirAntesDe);
}

/** Minutos que faltan para cerrar los pedidos del mismo día; null si hoy ya no se puede. */
export function minutosParaCorte(ahora: Momento, reglas: ReglasEntrega): number | null {
  if (ahora.hora >= reglas.horaCorte || !hayServicio(ahora.fecha, reglas)) return null;
  return (reglas.horaCorte - ahora.hora) * 60 - ahora.minuto;
}

export function fechaLarga(fecha: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(aUtc(fecha));
}

/** Sin día de la semana: sirve para fechas que se repiten cada año. */
export function diaYMes(fecha: string): string {
  return new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(aUtc(fecha));
}
