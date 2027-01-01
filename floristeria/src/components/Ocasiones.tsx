import type { RefObject } from 'react';
import { CATALOGO } from '../data/catalogo';
import { OCASIONES } from '../data/ocasiones';
import { useTienda } from '../state/tienda';

export function Ocasiones({ seccion }: { seccion: RefObject<HTMLElement | null> }) {
  const { ocasion, setOcasion, setFiltro } = useTienda();
  const indice = OCASIONES.findIndex((o) => o.id === ocasion);
  const actual = OCASIONES[indice]!;
  const cantidad = CATALOGO.filter((p) => p.ocasiones.includes(ocasion)).length;
  const mover = (d: number) => setOcasion(OCASIONES[(indice + d + OCASIONES.length) % OCASIONES.length]!.id);

  return (
    <section id="ocasiones" className="ocasiones" ref={seccion} data-escena>
      <header className="titulo claro">
        <p className="sobre">Toda ocasión</p>
        <h2>¿Qué vamos a celebrar?</h2>
      </header>
      <div className="ocasiones-pie">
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
