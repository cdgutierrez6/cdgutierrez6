import { useRef, type PointerEvent, type RefObject } from 'react';
import { CATALOGO } from '../data/catalogo';
import { OCASIONES } from '../data/ocasiones';
import { avanceDeArrastre, pasosDeslizados } from '../domain/carrusel';
import { useTienda } from '../state/tienda';

export function Ocasiones({ seccion }: { seccion: RefObject<HTMLElement | null> }) {
  const { ocasion, setOcasion, setFiltro, escena } = useTienda();
  const indice = OCASIONES.findIndex((o) => o.id === ocasion);
  const actual = OCASIONES[indice]!;
  const cantidad = CATALOGO.filter((p) => p.ocasiones.includes(ocasion)).length;
  const total = OCASIONES.length;
  const mover = (d: number) => setOcasion(OCASIONES[(((indice + d) % total) + total) % total]!.id);

  const gesto = useRef<{ puntero: number; x: number; y: number } | null>(null);
  const alPresionar = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('a, button')) return;
    gesto.current = { puntero: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alArrastrar = (e: PointerEvent<HTMLElement>) => {
    const g = gesto.current;
    if (g?.puntero !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > Math.abs(e.clientY - g.y)) escena.current?.arrastrarAnillo(avanceDeArrastre(dx, window.innerWidth));
  };
  const alSoltar = (e: PointerEvent<HTMLElement>) => {
    const g = gesto.current;
    if (g?.puntero !== e.pointerId) return;
    gesto.current = null;
    escena.current?.arrastrarAnillo(0);
    // Si el navegador cancela el gesto (porque la página se está desplazando), no se cambia nada.
    if (e.type === 'pointerup') {
      const pasos = pasosDeslizados(e.clientX - g.x, e.clientY - g.y, window.innerWidth);
      if (pasos) mover(pasos);
    }
  };

  return (
    <section
      id="ocasiones" className="ocasiones" ref={seccion} data-escena
      onPointerDown={alPresionar} onPointerMove={alArrastrar} onPointerUp={alSoltar} onPointerCancel={alSoltar}
    >
      <header className="titulo claro">
        <p className="sobre">Toda ocasión</p>
        <h2>¿Qué vamos a celebrar?</h2>
      </header>
      <div className="ocasiones-pie">
        <p className="pista-deslizar">↔ Desliza para ver más</p>
        <div className="ficha cristal" aria-live="polite" key={actual.id}>
          <button type="button" className="flecha" onClick={() => mover(-1)} aria-label="Ocasión anterior">‹</button>
          <div>
            <h3>{actual.nombre}</h3>
            <p>{actual.frase}</p>
            <a className="boton primario chico" href="#tienda" onClick={() => setFiltro(actual.id)}>
              Ver {cantidad} {cantidad === 1 ? 'arreglo' : 'arreglos'}
            </a>
          </div>
          <button type="button" className="flecha" onClick={() => mover(1)} aria-label="Ocasión siguiente">›</button>
        </div>
        <div className="chips" role="group" aria-label="Elegir ocasión">
          {OCASIONES.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === ocasion} onClick={() => setOcasion(o.id)}>
              {o.nombre}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
