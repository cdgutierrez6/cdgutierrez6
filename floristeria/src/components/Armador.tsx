import { useMemo, useState } from 'react';
import { CINTAS, FLORES_ARMADOR, FOLLAJES, MAX_TALLOS, PAPELES, PRESENTACIONES } from '../data/armador';
import { aArreglo, ajustarFlor, nombreColor, precioReceta, RECETA_INICIAL, totalTallos, type Receta } from '../domain/armador';
import { florDe } from '../data/fotos';
import { pesos } from '../domain/dinero';
import { useTienda } from '../state/tienda';
import { Deriva, Titulo, Visor3D } from './comunes';

const alAzar = <T,>(lista: readonly T[]): T => lista[Math.floor(Math.random() * lista.length)]!;

/** Lo que se ve si el celular no puede dibujar el ramo en 3D: las mismas flores, en foto. */
function RamoPlano({ receta }: { receta: Receta }) {
  const flores = receta.flores.flatMap((g) => {
    const url = florDe(g.tipo, g.color);
    return url ? Array.from({ length: g.cantidad }, () => url) : [];
  });
  return (
    <div className="ramo-plano" aria-hidden="true">
      {flores.length === 0 && <p>Agrega flores para ver tu ramo.</p>}
      {flores.map((url, i) => <img key={i} src={url} alt="" />)}
    </div>
  );
}

function sorpresa(): Receta {
  const opciones = [...FLORES_ARMADOR].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
  return {
    flores: opciones.map((f) => ({ tipo: f.tipo, color: alAzar(f.colores), cantidad: 3 + Math.floor(Math.random() * 5) })),
    follaje: [alAzar(FOLLAJES).tipo],
    formato: alAzar(PRESENTACIONES).formato,
    papel: alAzar(PAPELES),
    cinta: alAzar(CINTAS),
  };
}

export function Armador() {
  const { agregarAlCarrito } = useTienda();
  const [receta, setReceta] = useState<Receta>(RECETA_INICIAL);
  const [colores, setColores] = useState<Record<string, string>>({});
  const arreglo = useMemo(() => aArreglo(receta), [receta]);
  const tallos = totalTallos(receta);
  const precio = precioReceta(receta);

  const colorDe = (tipo: string, porDefecto: string) =>
    receta.flores.find((g) => g.tipo === tipo)?.color ?? colores[tipo] ?? porDefecto;

  const pintar = (tipo: string, color: string) => {
    setColores((c) => ({ ...c, [tipo]: color }));
    setReceta((r) => ({ ...r, flores: r.flores.map((g) => (g.tipo === tipo ? { ...g, color } : g)) }));
  };

  const agregar = (origen: Element) =>
    agregarAlCarrito({ tipo: 'ramo', ref: `ramo-${Date.now().toString(36)}`, receta, cantidad: 1 }, origen);

  return (
    <section id="armador" className="seccion noche">
      <Deriva cantidad={12} />
      <div className="contenedor">
        <Titulo sobre="Solo aquí" texto="Agrega tallos, cambia colores y mira tu ramo crecer. El precio se actualiza al instante.">
          Arma tu ramo en 3D
        </Titulo>
        <div className="armador">
          <div className="escaparate">
            <Visor3D arreglo={arreglo} etiqueta="Vista previa de tu ramo" conFotos reserva={<RamoPlano receta={receta} />} />
            <div className="resumen cristal">
              <div>
                <small>{tallos} de {MAX_TALLOS} tallos</small>
                <strong>{pesos(precio)}</strong>
              </div>
              <button type="button" className="boton primario" disabled={tallos === 0} onClick={(e) => agregar(e.currentTarget)}>
                Agregar mi ramo
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="fila entre">
              <h3>1. Flores</h3>
              <span>
                <button type="button" className="enlace" onClick={() => setReceta(sorpresa())}>🎲 Sorpréndeme</button>
                <button type="button" className="enlace" onClick={() => setReceta((r) => ({ ...r, flores: [] }))}>Vaciar</button>
              </span>
            </div>
            <ul className="lista-flores">
              {FLORES_ARMADOR.map((f) => {
                const cantidad = receta.flores.find((g) => g.tipo === f.tipo)?.cantidad ?? 0;
                const color = colorDe(f.tipo, f.colores[0]!);
                return (
                  <li key={f.tipo} className={cantidad ? 'activa' : ''}>
                    <div className="nombre">
                      <strong>{f.nombre}</strong>
                      <small>{pesos(f.precio)} por tallo</small>
                    </div>
                    <div className="muestras">
                      {f.colores.map((c) => (
                        <button key={c} type="button" className="muestra chica" style={{ background: c }} aria-pressed={c === color} aria-label={`${f.nombre} ${nombreColor(c)}`} onClick={() => pintar(f.tipo, c)} />
                      ))}
                    </div>
                    <div className="contador">
                      <button type="button" aria-label={`Quitar ${f.nombre}`} disabled={!cantidad} onClick={() => setReceta((r) => ajustarFlor(r, f.tipo, -1, color))}>−</button>
                      <output aria-label={`Cantidad de ${f.nombre}`}>{cantidad}</output>
                      <button type="button" aria-label={`Agregar ${f.nombre}`} disabled={tallos >= MAX_TALLOS} onClick={() => setReceta((r) => ajustarFlor(r, f.tipo, 1, color))}>+</button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <h3>2. Follaje</h3>
            <div className="opciones">
              {FOLLAJES.map((f) => {
                const activo = receta.follaje.includes(f.tipo);
                return (
                  <button key={f.tipo} type="button" aria-pressed={activo} onClick={() => setReceta((r) => ({ ...r, follaje: activo ? r.follaje.filter((t) => t !== f.tipo) : [...r.follaje, f.tipo] }))}>
                    {f.nombre} <small>+{pesos(f.precio)}</small>
                  </button>
                );
              })}
            </div>

            <h3>3. Presentación</h3>
            <div className="opciones">
              {PRESENTACIONES.map((p) => (
                <button key={p.formato} type="button" aria-pressed={receta.formato === p.formato} onClick={() => setReceta((r) => ({ ...r, formato: p.formato }))}>
                  {p.nombre} <small>+{pesos(p.precio)}</small>
                </button>
              ))}
            </div>
            <div className="colores-envoltura">
              <div>
                <span>Papel</span>
                <div className="muestras">
                  {PAPELES.map((c, i) => <button key={c} type="button" className="muestra chica" style={{ background: c }} aria-pressed={receta.papel === c} aria-label={`Papel ${i + 1}`} onClick={() => setReceta((r) => ({ ...r, papel: c }))} />)}
                </div>
              </div>
              <div>
                <span>Cinta</span>
                <div className="muestras">
                  {CINTAS.map((c, i) => <button key={c} type="button" className="muestra chica" style={{ background: c }} aria-pressed={receta.cinta === c} aria-label={`Cinta ${i + 1}`} onClick={() => setReceta((r) => ({ ...r, cinta: c }))} />)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
