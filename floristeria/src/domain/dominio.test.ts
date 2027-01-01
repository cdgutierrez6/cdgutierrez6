import { describe, expect, it } from 'vitest';
import { ARREGLOS, CATALOGO, productoPorId } from '../data/catalogo';
import { COLECCIONES, FRUTALES } from '../data/frutales';
import { MAX_TALLOS } from '../data/armador';
import { OCASIONES } from '../data/ocasiones';
import { ajustarFlor, precioReceta, RECETA_INICIAL, totalTallos } from './armador';
import { agregar, cambiarCantidad, MAX_UNIDADES, sanear, subtotal, type Linea } from './carrito';
import { enlaceRecordatorio, motivoEvento, rangoCotizacion } from './cotizacion';
import { fechaValida, franjasDisponibles, minutosParaCorte, momentoEn, primeraFechaDisponible } from './entrega';
import { enlaceWhatsApp, mensajePedido, validarPedido, type DatosEntrega } from './pedido';

const reglas = { horaCorte: 15, diasSinEntrega: [] as number[] };
const linea: Linea = { tipo: 'producto', ref: 'pasion-roja', cantidad: 1 };

describe('fechas de entrega', () => {
  it('usa la hora de Colombia aunque el cliente esté en otro país', () => {
    const momento = momentoEn(new Date('2027-01-02T03:30:00Z'), 'America/Bogota');
    expect(momento).toEqual({ fecha: '2027-01-01', hora: 22, minuto: 30 });
  });

  it('permite el mismo día antes del corte y pasa al siguiente después', () => {
    expect(primeraFechaDisponible({ fecha: '2027-03-10', hora: 14, minuto: 59 }, reglas)).toBe('2027-03-10');
    expect(primeraFechaDisponible({ fecha: '2027-03-10', hora: 15, minuto: 0 }, reglas)).toBe('2027-03-11');
  });

  it('salta los días sin servicio', () => {
    const sinDomingo = { horaCorte: 15, diasSinEntrega: [0] };
    expect(primeraFechaDisponible({ fecha: '2027-03-13', hora: 18, minuto: 0 }, sinDomingo)).toBe('2027-03-15');
    expect(fechaValida('2027-03-14', { fecha: '2027-03-10', hora: 8, minuto: 0 }, sinDomingo)).toBe(false);
  });

  it('rechaza fechas pasadas o mal escritas', () => {
    const ahora = { fecha: '2027-03-10', hora: 8, minuto: 0 };
    expect(fechaValida('2027-03-09', ahora, reglas)).toBe(false);
    expect(fechaValida('mañana', ahora, reglas)).toBe(false);
  });

  it('filtra las franjas que ya no alcanzan hoy', () => {
    const franjas = [
      { id: 'manana', nombre: 'Mañana', pedirAntesDe: 9 },
      { id: 'noche', nombre: 'Noche', pedirAntesDe: 15 },
    ];
    const ahora = { fecha: '2027-03-10', hora: 10, minuto: 0 };
    expect(franjasDisponibles('2027-03-10', ahora, franjas).map((f) => f.id)).toEqual(['noche']);
    expect(franjasDisponibles('2027-03-11', ahora, franjas)).toHaveLength(2);
  });

  it('cuenta los minutos hasta el corte', () => {
    expect(minutosParaCorte({ fecha: '2027-03-10', hora: 13, minuto: 45 }, reglas)).toBe(75);
    expect(minutosParaCorte({ fecha: '2027-03-10', hora: 16, minuto: 0 }, reglas)).toBeNull();
  });
});

describe('carrito', () => {
  it('suma cantidades y calcula el precio desde el catálogo', () => {
    const carrito = agregar(agregar([], linea), linea);
    expect(carrito).toHaveLength(1);
    expect(subtotal(carrito)).toBe(2 * (productoPorId('pasion-roja')?.precio ?? 0));
  });

  it('limita las unidades y elimina al llegar a cero', () => {
    const carrito = agregar([], { ...linea, cantidad: 999 });
    expect(carrito[0]?.cantidad).toBe(MAX_UNIDADES);
    expect(cambiarCantidad(carrito, 'pasion-roja', 0)).toEqual([]);
  });

  it('descarta datos manipulados en el navegador', () => {
    const sucio = [
      linea,
      { tipo: 'producto', ref: 'no-existe', cantidad: 1 },
      { tipo: 'producto', ref: 'pasion-roja', cantidad: -3 },
      { tipo: 'ramo', ref: 'r1', cantidad: 1, receta: { flores: 'x' } },
      null,
    ];
    expect(sanear(sucio)).toEqual([linea]);
    expect(sanear('roto')).toEqual([]);
  });
});

describe('armador', () => {
  it('no deja pasar del máximo de tallos', () => {
    const receta = ajustarFlor(RECETA_INICIAL, 'rosa', 500, '#b80f2e');
    expect(totalTallos(receta)).toBe(MAX_TALLOS);
  });

  it('actualiza el precio al agregar flores', () => {
    const receta = ajustarFlor(RECETA_INICIAL, 'girasol', 2, '#ffbe1a');
    expect(precioReceta(receta) - precioReceta(RECETA_INICIAL)).toBe(18000);
  });
});

describe('pedido', () => {
  const datos: DatosEntrega = {
    comprador: 'Ana', celular: '300 000 0000', destinatario: 'Luz', direccion: 'Calle 1 # 2-3',
    zonaNombre: 'Centro', zonaCosto: 8000, recoge: false, fecha: '2027-03-11', franja: 'Tarde',
    mensaje: 'Te quiero & te abrazo', anonimo: false, pago: 'Nequi',
  };

  it('arma el mensaje con total y tarjeta', () => {
    const texto = mensajePedido('Bruma Flora', [linea], datos);
    expect(texto).toContain('1 × Pasión Roja');
    expect(texto).toContain('Te quiero & te abrazo');
    expect(texto).toMatch(/TOTAL: \$\s?227\.000/);
  });

  it('codifica el texto para que no rompa el enlace', () => {
    const url = enlaceWhatsApp('+57 300-000-0000', 'a&b=c #1');
    expect(url).toBe('https://wa.me/573000000000?text=a%26b%3Dc%20%231');
    expect(enlaceWhatsApp('', 'hola')).toBe('https://wa.me/?text=hola');
  });

  it('exige los datos de entrega y la autorización', () => {
    expect(validarPedido(datos, true, true)).toEqual({});
    const errores = validarPedido({ ...datos, celular: '12', direccion: '' }, false, false);
    expect(Object.keys(errores).sort()).toEqual(['celular', 'consentimiento', 'direccion', 'fecha']);
  });

  it('no pide dirección si el cliente recoge', () => {
    expect(validarPedido({ ...datos, recoge: true, destinatario: '', direccion: '' }, true, true)).toEqual({});
  });
});

describe('eventos y recordatorios', () => {
  const TIENDA = { nombre: 'Mi Tienda', url: 'https://ejemplo.test/' };

  it('calcula el rango respetando límites', () => {
    const r = rangoCotizacion('boda', { 'ramo-novia': 5, centros: 10 });
    expect(r).toEqual({ minimo: 220000 + 800000, maximo: 380000 + 1600000, items: 2 });
  });

  it('crea el recordatorio anual dos días antes', () => {
    const url = enlaceRecordatorio('mamá', '2027-03-01', TIENDA);
    expect(url).toContain('dates=20270227%2F20270228');
    expect(url).toContain('FREQ%3DYEARLY');
  });

  it('en eventos nombra la celebración, también al cambiar de año', () => {
    const parametros = new URL(enlaceRecordatorio(motivoEvento('boda'), '2027-01-01', TIENDA)).searchParams;
    expect(parametros.get('dates')).toBe('20261230/20261231');
    expect(parametros.get('details')).toContain('la fecha especial de mi boda');
  });

  it('el recordatorio dice para quién, la fecha y lleva de vuelta a la tienda', () => {
    const parametros = new URL(enlaceRecordatorio('mamá', '2027-03-01', TIENDA)).searchParams;
    expect(parametros.get('text')).toBe('Flores para mamá · 1 de marzo');
    expect(parametros.get('details')).toContain('Pídelas en Mi Tienda: https://ejemplo.test/');
  });
});

describe('integridad del catálogo', () => {
  it('no repite identificadores', () => {
    expect(new Set(CATALOGO.map((p) => p.id)).size).toBe(CATALOGO.length);
  });

  it('cada ocasión tiene productos y una muestra válida', () => {
    for (const ocasion of OCASIONES) {
      expect(CATALOGO.some((p) => p.ocasiones.includes(ocasion.id)), ocasion.id).toBe(true);
      expect(productoPorId(ocasion.muestra), ocasion.muestra).toBeDefined();
    }
  });
});

describe('flores con frutas', () => {
  it('va aparte de la tienda de flores y no cuenta en las ocasiones', () => {
    expect(ARREGLOS.some((p) => p.coleccion || p.arreglo.frutas)).toBe(false);
    expect(FRUTALES.every((p) => p.coleccion && p.ocasiones.length === 0)).toBe(true);
  });

  it('cada colección tiene productos con fruta, que se pueden pedir', () => {
    for (const { id } of COLECCIONES) {
      const lista = FRUTALES.filter((p) => p.coleccion === id);
      expect(lista.length, id).toBeGreaterThan(0);
      for (const p of lista) {
        expect(p.arreglo.frutas?.length, p.id).toBeGreaterThan(0);
        expect(subtotal(agregar([], { tipo: 'producto', ref: p.id, cantidad: 1 })), p.id).toBe(p.precio);
      }
    }
  });
});
