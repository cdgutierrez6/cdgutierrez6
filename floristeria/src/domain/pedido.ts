import { detalleDe, subtotal, type Linea } from './carrito';
import { pesos } from './dinero';
import { fechaLarga } from './entrega';

export interface DatosEntrega {
  readonly comprador: string;
  readonly celular: string;
  readonly destinatario: string;
  readonly direccion: string;
  readonly zonaNombre: string;
  readonly zonaCosto: number;
  readonly recoge: boolean;
  readonly fecha: string;
  readonly franja: string;
  readonly mensaje: string;
  readonly anonimo: boolean;
  readonly pago: string;
}

export function mensajePedido(tienda: string, lineas: readonly Linea[], d: DatosEntrega): string {
  const items = lineas.flatMap((l) => {
    const det = detalleDe(l);
    if (!det) return [];
    const base = `• ${l.cantidad} × ${det.nombre} — ${pesos(det.precio * l.cantidad)}`;
    return l.tipo === 'ramo' ? [base, `   ${det.descripcion}`] : [base];
  });
  const total = subtotal(lineas) + d.zonaCosto;
  return [
    `Hola ${tienda}, quiero hacer este pedido:`,
    '',
    ...items,
    '',
    `Envío (${d.zonaNombre}): ${pesos(d.zonaCosto)}`,
    `TOTAL: ${pesos(total)}`,
    '',
    `Fecha: ${fechaLarga(d.fecha)} (${d.fecha})`,
    `Franja: ${d.franja}`,
    `Compra: ${d.comprador} · ${d.celular}`,
    d.recoge ? 'Recojo en la tienda' : `Recibe: ${d.destinatario}`,
    ...(d.recoge ? [] : [`Dirección: ${d.direccion}`]),
    ...(d.mensaje ? [`Mensaje de la tarjeta: "${d.mensaje}"`] : []),
    ...(d.anonimo ? ['Envío anónimo: no revelar quién envía.'] : []),
    `Medio de pago: ${d.pago}`,
  ].join('\n');
}

export function enlaceWhatsApp(numero: string, texto: string): string {
  const limpio = numero.replace(/\D/g, '');
  return `https://wa.me/${limpio}?text=${encodeURIComponent(texto)}`;
}

export type Errores = Partial<Record<'comprador' | 'celular' | 'destinatario' | 'direccion' | 'fecha' | 'franja' | 'consentimiento', string>>;

export function validarPedido(
  d: DatosEntrega,
  consentimiento: boolean,
  fechaOk: boolean,
): Errores {
  const errores: Errores = {};
  if (d.comprador.trim().length < 2) errores.comprador = 'Escribe tu nombre.';
  if (d.celular.replace(/\D/g, '').length < 10) errores.celular = 'Escribe un celular de al menos 10 dígitos.';
  if (!d.recoge && d.destinatario.trim().length < 2) errores.destinatario = '¿Quién recibe las flores?';
  if (!d.recoge && d.direccion.trim().length < 6) errores.direccion = 'Escribe la dirección completa.';
  if (!fechaOk) errores.fecha = 'Elige una fecha disponible.';
  if (!d.franja) errores.franja = 'Elige una franja horaria.';
  if (!consentimiento) errores.consentimiento = 'Necesitamos tu autorización para tratar los datos.';
  return errores;
}
