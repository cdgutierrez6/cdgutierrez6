import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Armador } from './components/Armador';
import { Carrito } from './components/Carrito';
import { Encabezado } from './components/Encabezado';
import { Eventos } from './components/Eventos';
import { Ayuda, Pie, Suscripcion } from './components/Extras';
import { Frutas } from './components/Frutas';
import { Ocasiones } from './components/Ocasiones';
import { Cinta, Portada } from './components/Portada';
import { ProductoModal } from './components/ProductoModal';
import { Tienda } from './components/Tienda';
import { OCASIONES } from './data/ocasiones';
import { useTienda } from './state/tienda';

export function App() {
  const { escena, ocasion, setOcasion, pausado, aviso } = useTienda();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const inicio = useRef<HTMLElement>(null);
  const ocasiones = useRef<HTMLElement>(null);
  const eventos = useRef<HTMLElement>(null);
  const [lista, setLista] = useState(false);

  // La escena 3D llega después: el contenido ya se puede leer y usar.
  useEffect(() => {
    let vigente = true;
    void import('./three/escena').then(({ EscenaPrincipal }) => {
      if (!vigente || !lienzo.current || !inicio.current || !ocasiones.current || !eventos.current) return;
      escena.current = EscenaPrincipal.crear(lienzo.current, {
        secciones: { inicio: inicio.current, ocasiones: ocasiones.current, eventos: eventos.current },
        alElegirOcasion: setOcasion,
      });
      setLista(escena.current !== null);
    });
    return () => {
      vigente = false;
      escena.current?.destruir();
      escena.current = null;
    };
  }, [escena, setOcasion]);

  useEffect(() => {
    if (!lista) return;
    escena.current?.setPausado(pausado);
    escena.current?.setOcasion(ocasion);
  }, [lista, ocasion, pausado, escena]);

  return (
    <>
      <a className="saltar" href="#tienda">Saltar a la tienda</a>
      <div className="cielo" aria-hidden="true" style={{ '--bruma': OCASIONES.find((o) => o.id === ocasion)?.bruma } as CSSProperties} />
      <canvas ref={lienzo} className={`fondo ${lista ? 'listo' : ''}`} aria-hidden="true" />
      <Encabezado />
      <main>
        <Portada seccion={inicio} />
        <Cinta />
        <Ocasiones seccion={ocasiones} />
        <Tienda />
        <Frutas />
        <Armador />
        <Eventos seccion={eventos} />
        <Suscripcion />
        <Ayuda />
      </main>
      <Pie />
      <Carrito />
      <ProductoModal />
      <div className={`aviso ${aviso ? 'visible' : ''}`} role="status">{aviso}</div>
    </>
  );
}
