import { useEffect, useState, type RefObject } from 'react';
import { NEGOCIO } from '../config/negocio';
import { ITEMS_EVENTO, type TipoEvento } from '../data/eventos';
import { enlaceRecordatorio, mensajeCotizacion, motivoEvento, rangoCotizacion, type Seleccion } from '../domain/cotizacion';
import { pesos } from '../domain/dinero';
import { momentoEn } from '../domain/entrega';
import { enlaceWhatsApp } from '../domain/pedido';
import { useTienda } from '../state/tienda';
import { direccionTienda } from './comunes';

const TIPOS: ReadonlyArray<[TipoEvento, string]> = [['boda', 'Boda'], ['quince', '15 años'], ['otro', 'Otro evento']];
const ESTILOS = ['Romántico', 'Clásico', 'Campestre', 'Moderno', 'Tropical'];

export function Eventos({ seccion }: { seccion: RefObject<HTMLElement | null> }) {
  const { escena, pausado } = useTienda();
  const [tipo, setTipo] = useState<TipoEvento>('boda');
  const [seleccion, setSeleccion] = useState<Seleccion>({});
  const [nombre, setNombre] = useState('');
  const [fecha, setFecha] = useState('');
  const [estilo, setEstilo] = useState(ESTILOS[0]!);
  const [notas, setNotas] = useState('');
  const rango = rangoCotizacion(tipo, seleccion);
  const hoy = momentoEn(new Date(), NEGOCIO.zonaHoraria).fecha;

  useEffect(() => {
    const elegidos = Object.entries(seleccion).filter(([, n]) => n > 0).map(([id]) => id);
    escena.current?.setEvento(tipo, elegidos);
  }, [tipo, seleccion, escena, pausado]);

  const poner = (id: string, n: number) => setSeleccion((s) => ({ ...s, [id]: n }));
  const mensaje = mensajeCotizacion(NEGOCIO.nombre, tipo, seleccion, { nombre, fecha, estilo, notas });

  return (
    <section id="eventos" className="eventos" ref={seccion} data-escena>
      <div className="eventos-rejilla">
        <div className="eventos-escenario">
          <header className="titulo claro">
            <p className="sobre">Bodas y quinceañeras</p>
            <h2>Construye tu arco</h2>
            <p className="bajada">Cada cosa que marques aparece en la escena.</p>
          </header>
        </div>

        <div className="cotizador cristal">
          <div className="pestanas" role="group" aria-label="Tipo de evento">
            {TIPOS.map(([id, texto]) => (
              <button key={id} type="button" aria-pressed={tipo === id} onClick={() => { setTipo(id); setSeleccion({}); }}>{texto}</button>
            ))}
          </div>
          <ul className="lista-evento">
            {ITEMS_EVENTO[tipo].map((item) => {
              const n = seleccion[item.id] ?? 0;
              return (
                <li key={item.id} className={n ? 'activa' : ''}>
                  <label>
                    <input type="checkbox" checked={n > 0} onChange={(e) => poner(item.id, e.target.checked ? item.sugerido : 0)} />
                    <span>{item.nombre}<small>{pesos(item.minimo)} – {pesos(item.maximo)}{item.limite > 1 ? ' c/u' : ''}</small></span>
                  </label>
                  {n > 0 && item.limite > 1 && (
                    <div className="contador">
                      <button type="button" aria-label={`Menos ${item.nombre}`} onClick={() => poner(item.id, n - 1)}>−</button>
                      <output>{n}</output>
                      <button type="button" aria-label={`Más ${item.nombre}`} disabled={n >= item.limite} onClick={() => poner(item.id, n + 1)}>+</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="campos">
            <label>Tu nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={60} /></label>
            <label>Fecha<input type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
            <label>Estilo
              <select value={estilo} onChange={(e) => setEstilo(e.target.value)}>
                {ESTILOS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="ancho">Notas<textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Lugar, colores, número de invitados…" maxLength={400} /></label>
          </div>

          <div className="estimado" aria-live="polite">
            <small>Estimado orientativo</small>
            <strong>{rango.items ? `${pesos(rango.minimo)} – ${pesos(rango.maximo)}` : 'Marca lo que necesitas'}</strong>
          </div>
          {rango.items > 0 ? (
            <a className="boton primario ancho" href={enlaceWhatsApp(NEGOCIO.whatsapp, mensaje)} target="_blank" rel="noopener noreferrer">
              Pedir cotización por WhatsApp
            </a>
          ) : (
            <button type="button" className="boton primario ancho" disabled>Pedir cotización por WhatsApp</button>
          )}
          {fecha && (
            <a className="enlace" href={enlaceRecordatorio(motivoEvento(tipo), fecha, { nombre: NEGOCIO.nombre, url: direccionTienda() })} target="_blank" rel="noopener noreferrer">
              📅 Guardar recordatorio en Google Calendar
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
