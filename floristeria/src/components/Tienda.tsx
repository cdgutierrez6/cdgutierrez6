import { useMemo, useState, type PointerEvent } from 'react';
import { ARREGLOS, type ColorFiltro, type Producto } from '../data/catalogo';
import { OCASIONES } from '../data/ocasiones';
import { pesos } from '../domain/dinero';
import { useTienda, type FiltroOcasion } from '../state/tienda';
import { altDe, Deriva, hayFotos, imagenDe, Titulo } from './comunes';

const COLORES: ReadonlyArray<[ColorFiltro, string, string]> = [
  ['rojo', 'Rojo', '#b80f2e'], ['rosado', 'Rosado', '#ef7f9f'], ['blanco', 'Blanco', '#fbf4ec'],
  ['amarillo', 'Amarillo', '#ffbe1a'], ['lila', 'Lila', '#9d6fd1'], ['mixto', 'Mixto', 'conic-gradient(#ef7f9f,#ffbe1a,#9cc3f0,#9d6fd1,#ef7f9f)'],
];

const PRECIOS = [
  [0, 'Cualquier precio'], [100000, 'Hasta $100.000'], [160000, 'Hasta $160.000'], [220000, 'Hasta $220.000'],
] as const;

type Orden = 'recomendados' | 'menor' | 'mayor';

function inclinar(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -8}deg`);
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
  e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
  e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
}

const enderezar = (e: PointerEvent<HTMLElement>) => {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
};

function Tarjeta({ producto, orden }: { producto: Producto; orden: number }) {
  const { agregarAlCarrito, verProducto } = useTienda();
  return (
    <article className="tarjeta" onPointerMove={inclinar} onPointerLeave={enderezar} style={{ animationDelay: `${Math.min(orden, 8) * 55}ms` }}>
      {producto.destacado && <span className="sello">Destacado</span>}
      <button type="button" className="foto" onClick={() => verProducto(producto.id)} aria-label={`Ver ${producto.nombre} en 3D`}>
        <img src={imagenDe(producto)} alt={altDe(producto)} width="720" height="900" loading="lazy" />
        <span className="ver">Girar en 3D</span>
      </button>
      <div className="tarjeta-info">
        <h3>{producto.nombre}</h3>
        <p>{producto.descripcion}</p>
        <div className="fila">
          <strong>{pesos(producto.precio)}</strong>
          <button
            type="button"
            className="boton primario chico"
            onClick={(e) => agregarAlCarrito({ tipo: 'producto', ref: producto.id, cantidad: 1 }, e.currentTarget)}
          >
            Agregar
          </button>
        </div>
      </div>
    </article>
  );
}

export function Tienda() {
  const { filtro, setFiltro } = useTienda();
  const [color, setColor] = useState<ColorFiltro | null>(null);
  const [tope, setTope] = useState(0);
  const [orden, setOrden] = useState<Orden>('recomendados');
  const [busqueda, setBusqueda] = useState('');

  const resultados = useMemo(() => {
    const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const q = normalizar(busqueda.trim());
    const lista = ARREGLOS.filter(
      (p) =>
        (filtro === 'todas' || p.ocasiones.includes(filtro)) &&
        (!color || p.color === color) &&
        (!tope || p.precio <= tope) &&
        (!q || normalizar(`${p.nombre} ${p.descripcion} ${p.incluye.join(' ')}`).includes(q)),
    );
    if (orden === 'menor') return lista.sort((a, b) => a.precio - b.precio);
    if (orden === 'mayor') return lista.sort((a, b) => b.precio - a.precio);
    return lista.sort((a, b) => Number(b.destacado ?? false) - Number(a.destacado ?? false));
  }, [filtro, color, tope, orden, busqueda]);

  const limpiar = () => {
    setFiltro('todas');
    setColor(null);
    setTope(0);
    setBusqueda('');
  };

  return (
    <section id="tienda" className="seccion clara">
      <Deriva />
      <div className="contenedor">
        <Titulo sobre="La tienda" texto="Elige, gira cada arreglo en 3D y pide para hoy o para la fecha que quieras.">
          Arreglos listos para enviar
        </Titulo>

        <div className="filtros">
          <input type="search" placeholder="Buscar: girasoles, caja, novia…" aria-label="Buscar arreglos" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <select aria-label="Ocasión" value={filtro} onChange={(e) => setFiltro(e.target.value as FiltroOcasion)}>
            <option value="todas">Todas las ocasiones</option>
            {OCASIONES.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>
          <select aria-label="Precio máximo" value={tope} onChange={(e) => setTope(Number(e.target.value))}>
            {PRECIOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <select aria-label="Ordenar" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
            <option value="recomendados">Recomendados</option>
            <option value="menor">Menor precio</option>
            <option value="mayor">Mayor precio</option>
          </select>
          <div className="muestras" role="group" aria-label="Color">
            {COLORES.map(([id, nombre, fondo]) => (
              <button key={id} type="button" className="muestra" style={{ background: fondo }} aria-pressed={color === id} aria-label={nombre} title={nombre} onClick={() => setColor(color === id ? null : id)} />
            ))}
          </div>
        </div>

        <p className="conteo" aria-live="polite">{resultados.length} arreglos</p>
        {resultados.length === 0 ? (
          <div className="vacio">
            <p>No hay arreglos con esa combinación.</p>
            <button type="button" className="boton primario" onClick={limpiar}>Quitar filtros</button>
            <a className="boton fantasma oscuro" href="#armador">Diseñarlo yo</a>
          </div>
        ) : (
          <div className="rejilla" key={`${filtro}-${color}-${tope}-${orden}`}>
            {resultados.map((p, i) => <Tarjeta key={p.id} producto={p} orden={i} />)}
          </div>
        )}
        <p className="nota">
          {hayFotos ? 'Imágenes ilustrativas.' : 'Las imágenes son ilustraciones 3D de referencia.'} El arreglo real puede variar según la flor de temporada.
        </p>
      </div>
    </section>
  );
}
