import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { NEGOCIO } from '../config/negocio';
import { productoPorId } from '../data/catalogo';
import { EXTRAS } from '../data/extras';
import { detalleDe, subtotal } from '../domain/carrito';
import { pesos } from '../domain/dinero';
import { fechaLarga, fechaValida, franjasDisponibles, momentoEn, primeraFechaDisponible } from '../domain/entrega';
import { enlaceWhatsApp, mensajePedido, validarPedido, type DatosEntrega, type Errores } from '../domain/pedido';
import { useTienda } from '../state/tienda';

type Paso = 'carrito' | 'entrega' | 'enviar';

const VACIO = {
  comprador: '', celular: '', destinatario: '', direccion: '', zona: NEGOCIO.zonas[0]!.id,
  fecha: '', franja: '', mensaje: '', anonimo: false, pago: NEGOCIO.pagos[0] as string,
};

export function Carrito() {
  const { lineas, carritoAbierto, setCarritoAbierto, cambiar, vaciar, agregarAlCarrito } = useTienda();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [paso, setPaso] = useState<Paso>('carrito');
  const [form, setForm] = useState(VACIO);
  const [consentimiento, setConsentimiento] = useState(false);
  const [errores, setErrores] = useState<Errores>({});
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (carritoAbierto && !d.open) d.showModal();
    else if (!carritoAbierto && d.open) d.close();
  }, [carritoAbierto]);

  useEffect(() => {
    if (!lineas.length) setPaso('carrito');
  }, [lineas.length]);

  const ahora = momentoEn(new Date(), NEGOCIO.zonaHoraria);
  const minima = primeraFechaDisponible(ahora, NEGOCIO);
  const fecha = form.fecha || minima;
  const franjas = franjasDisponibles(fecha, ahora, NEGOCIO.franjas);
  const franja = franjas.find((f) => f.id === form.franja) ?? franjas[0];
  const zona = NEGOCIO.zonas.find((z) => z.id === form.zona) ?? NEGOCIO.zonas[0]!;
  const total = subtotal(lineas) + zona.costo;
  const paraClinica = lineas.some((l) => l.tipo === 'producto' && productoPorId(l.ref)?.coleccion === 'recuperacion');

  const datos: DatosEntrega = {
    comprador: form.comprador, celular: form.celular, destinatario: form.destinatario, direccion: form.direccion,
    zonaNombre: zona.nombre, zonaCosto: zona.costo, recoge: zona.id === 'tienda', fecha,
    franja: franja?.nombre ?? '', mensaje: form.mensaje.trim(), anonimo: form.anonimo, pago: form.pago,
  };
  const texto = useMemo(
    () => (paso === 'enviar' ? mensajePedido(NEGOCIO.nombre, lineas, datos) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paso, lineas, form],
  );

  const campo = <K extends keyof typeof VACIO>(k: K, v: (typeof VACIO)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrores((e) => ({ ...e, [k]: undefined }));
  };

  const revisar = (e: FormEvent) => {
    e.preventDefault();
    const nuevos = validarPedido(datos, consentimiento, fechaValida(fecha, ahora, NEGOCIO));
    setErrores(nuevos);
    if (Object.keys(nuevos).length === 0) {
      setCopiado(false);
      setPaso('enviar');
    } else {
      requestAnimationFrame(() => dialogo.current?.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center' }));
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      const area = dialogo.current?.querySelector<HTMLTextAreaElement>('#texto-pedido');
      area?.select();
    }
  };

  const error = (k: keyof Errores) => errores[k] && <em className="error" role="alert">{errores[k]}</em>;
  const marca = (k: keyof Errores) => ({ 'aria-invalid': Boolean(errores[k]) });

  return (
    <dialog ref={dialogo} className="cajon" aria-labelledby="cajon-titulo" onClose={() => setCarritoAbierto(false)} onClick={(e) => e.target === e.currentTarget && setCarritoAbierto(false)}>
      <div className="cajon-cuerpo">
        <header>
          <h2 id="cajon-titulo">{paso === 'carrito' ? 'Tu pedido' : paso === 'entrega' ? 'Datos de entrega' : 'Enviar pedido'}</h2>
          <button type="button" className="cerrar" onClick={() => setCarritoAbierto(false)} aria-label="Cerrar">×</button>
        </header>
        <ol className="pasos" aria-hidden="true">
          {(['carrito', 'entrega', 'enviar'] as const).map((p, i) => <li key={p} className={p === paso ? 'actual' : ''}>{i + 1}</li>)}
        </ol>

        {paso === 'carrito' && (
          lineas.length === 0 ? (
            <div className="vacio">
              <p>Todavía no has elegido flores.</p>
              <a className="boton primario" href="#tienda" onClick={() => setCarritoAbierto(false)}>Ver la tienda</a>
            </div>
          ) : (
            <>
              <ul className="lineas">
                {lineas.map((l) => {
                  const d = detalleDe(l)!;
                  return (
                    <li key={`${l.tipo}-${l.ref}`}>
                      <div>
                        <strong>{d.nombre}</strong>
                        <small>{d.descripcion}</small>
                        <span>{pesos(d.precio * l.cantidad)}</span>
                      </div>
                      <div className="contador">
                        <button type="button" aria-label={`Quitar uno de ${d.nombre}`} onClick={() => cambiar(l.ref, l.cantidad - 1)}>−</button>
                        <output>{l.cantidad}</output>
                        <button type="button" aria-label={`Agregar otro ${d.nombre}`} onClick={() => cambiar(l.ref, l.cantidad + 1)}>+</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="sugeridos">
                <span>¿Algo más?</span>
                {EXTRAS.filter((e) => !lineas.some((l) => l.ref === e.id)).map((e) => (
                  <button key={e.id} type="button" onClick={() => agregarAlCarrito({ tipo: 'extra', ref: e.id, cantidad: 1 })}>
                    {e.icono} {e.nombre} · {pesos(e.precio)}
                  </button>
                ))}
              </div>
              <div className="total"><span>Subtotal</span><strong>{pesos(subtotal(lineas))}</strong></div>
              <button type="button" className="boton primario ancho" onClick={() => setPaso('entrega')}>Continuar</button>
              <button type="button" className="enlace oscuro" onClick={vaciar}>Vaciar pedido</button>
            </>
          )
        )}

        {paso === 'entrega' && (
          <form onSubmit={revisar} noValidate className="campos">
            <label className="ancho">Zona de entrega
              <select value={form.zona} onChange={(e) => campo('zona', e.target.value)}>
                {NEGOCIO.zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre} · {z.costo ? pesos(z.costo) : 'gratis'}</option>)}
              </select>
            </label>
            <label>Fecha
              <input type="date" min={minima} value={fecha} onChange={(e) => campo('fecha', e.target.value)} {...marca('fecha')} />
              {error('fecha')}
            </label>
            <label>Franja
              <select value={franja?.id ?? ''} onChange={(e) => campo('franja', e.target.value)} {...marca('franja')}>
                {franjas.length === 0 && <option value="">Sin franjas hoy</option>}
                {franjas.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </select>
              {error('franja')}
            </label>
            <label>Tu nombre
              <input value={form.comprador} autoComplete="name" maxLength={60} onChange={(e) => campo('comprador', e.target.value)} {...marca('comprador')} />
              {error('comprador')}
            </label>
            <label>Tu celular
              <input type="tel" inputMode="tel" value={form.celular} autoComplete="tel" maxLength={20} onChange={(e) => campo('celular', e.target.value)} {...marca('celular')} />
              {error('celular')}
            </label>
            {zona.id !== 'tienda' && (
              <>
                <label className="ancho">¿Quién recibe?
                  <input value={form.destinatario} maxLength={60} onChange={(e) => campo('destinatario', e.target.value)} {...marca('destinatario')} />
                  {error('destinatario')}
                </label>
                <label className="ancho">Dirección y referencias
                  <input value={form.direccion} autoComplete="street-address" maxLength={160} onChange={(e) => campo('direccion', e.target.value)} {...marca('direccion')} />
                  {error('direccion')}
                </label>
                {paraClinica && (
                  <p className="clinica ancho">¿Va para una clínica? Escribe nombre del paciente, piso y habitación, y confirma que permitan flores y fruta.</p>
                )}
              </>
            )}
            <label className="ancho">Mensaje de la tarjeta
              <textarea rows={3} maxLength={220} value={form.mensaje} onChange={(e) => campo('mensaje', e.target.value)} placeholder="Escribe lo que quieres decir…" />
            </label>
            <div className="tarjeta-mensaje ancho" aria-hidden="true">
              <p>{form.mensaje || 'Tu mensaje aparecerá aquí'}</p>
              <span>— {form.anonimo ? 'Con cariño' : form.comprador || 'Tu nombre'}</span>
            </div>
            <label className="casilla ancho"><input type="checkbox" checked={form.anonimo} onChange={(e) => campo('anonimo', e.target.checked)} /> Envío anónimo</label>
            <label className="ancho">Medio de pago
              <select value={form.pago} onChange={(e) => campo('pago', e.target.value)}>
                {NEGOCIO.pagos.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="casilla ancho">
              <input type="checkbox" checked={consentimiento} onChange={(e) => { setConsentimiento(e.target.checked); setErrores((x) => ({ ...x, consentimiento: undefined })); }} {...marca('consentimiento')} />
              Autorizo el uso de estos datos para preparar y entregar mi pedido.
              {error('consentimiento')}
            </label>
            <div className="total ancho"><span>Total con envío</span><strong>{pesos(total)}</strong></div>
            <button type="button" className="boton fantasma oscuro" onClick={() => setPaso('carrito')}>Volver</button>
            <button type="submit" className="boton primario">Revisar pedido</button>
          </form>
        )}

        {paso === 'enviar' && (
          <div className="enviar">
            <p>Entrega el <strong>{fechaLarga(fecha)}</strong>. Envía el mensaje y te confirmamos disponibilidad y pago.</p>
            <textarea id="texto-pedido" readOnly rows={14} value={texto} aria-label="Texto del pedido" />
            <a className="boton primario ancho" href={enlaceWhatsApp(NEGOCIO.whatsapp, texto)} target="_blank" rel="noopener noreferrer">
              Enviar por WhatsApp
            </a>
            <button type="button" className="boton fantasma oscuro ancho" onClick={() => void copiar()}>{copiado ? '✓ Copiado' : 'Copiar pedido'}</button>
            {NEGOCIO.modoDemo && !NEGOCIO.whatsapp && <p className="nota">Demostración: aún no hay número de la floristería, así que WhatsApp te deja elegir el contacto.</p>}
            <button type="button" className="enlace oscuro" onClick={() => setPaso('entrega')}>Corregir datos</button>
          </div>
        )}
      </div>
    </dialog>
  );
}
