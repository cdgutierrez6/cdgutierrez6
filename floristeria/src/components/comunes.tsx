import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CATALOGO, type Producto } from '../data/catalogo';
import { fotoDe, giroDe } from '../data/fotos';
import { Giro } from './Giro';
import { useTienda } from '../state/tienda';
import type { Arreglo3D } from '../domain/tipos';
import type { Visor } from '../three/visor';

// Renders generados + fotos. Una foto con el mismo nombre del producto reemplaza al render.
export const tieneFoto = (id: string): boolean => fotoDe(id) !== undefined;

export const imagenDe = (producto: Producto): string => fotoDe(producto.id) ?? `./img/render/${producto.id}.webp`;

export const altDe = (producto: Producto): string =>
  fotoDe(producto.id) ? `${producto.nombre}: imagen de referencia` : `${producto.nombre}: ilustración 3D de referencia`;

export const hayFotos = CATALOGO.some((p) => fotoDe(p.id));

/** Dirección de esta página, sin anclas: sale del navegador, así que no hay que cambiarla al publicar o estrenar dominio. */
export const direccionTienda = (): string => window.location.origin + window.location.pathname;

export function Titulo({ sobre, children, texto }: { sobre: string; children: ReactNode; texto?: string }) {
  return (
    <header className="titulo aparece">
      <p className="sobre">{sobre}</p>
      <h2>{children}</h2>
      {texto && <p className="bajada">{texto}</p>}
    </header>
  );
}

/** Pétalos decorativos que derivan sobre las secciones sin escena 3D. */
export function Deriva({ cantidad = 9 }: { cantidad?: number }) {
  return (
    <div className="deriva" aria-hidden="true">
      {Array.from({ length: cantidad }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37 + 11) % 100}%`,
            animationDelay: `${-((i * 7.3) % 22)}s`,
            animationDuration: `${17 + ((i * 5) % 13)}s`,
            scale: `${0.6 + ((i * 3) % 7) / 10}`,
          }}
        />
      ))}
    </div>
  );
}

/** Carga el visor 3D solo cuando hace falta; mientras tanto (o sin WebGL) muestra la imagen. */
export function Visor3D({ arreglo, respaldo, etiqueta, conFotos }: { arreglo: Arreglo3D; respaldo?: string; etiqueta: string; conFotos?: boolean }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const visor = useRef<Visor | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin-3d'>('cargando');
  const [cerca, setCerca] = useState(false);
  const { pausado } = useTienda();

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    const observador = new IntersectionObserver(
      ([e]) => e?.isIntersecting && setCerca(true),
      { rootMargin: '400px' },
    );
    observador.observe(canvas);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!cerca) return;
    let vigente = true;
    void import('../three/visor')
      .then(({ Visor }) => {
        if (!vigente || !lienzo.current) return;
        visor.current = Visor.crear(lienzo.current, conFotos);
        setEstado(visor.current ? 'listo' : 'sin-3d');
      })
      .catch(() => vigente && setEstado('sin-3d'));
    return () => {
      vigente = false;
      visor.current?.destruir();
      visor.current = null;
    };
  }, [cerca, conFotos]);

  useEffect(() => {
    if (estado !== 'listo') return;
    visor.current?.setPausado(pausado);
  }, [pausado, estado]);

  useEffect(() => {
    if (estado === 'listo') visor.current?.mostrar(arreglo);
  }, [arreglo, estado]);

  return (
    <div className="visor">
      {estado !== 'listo' && respaldo && <img src={respaldo} alt="" />}
      {estado === 'sin-3d' && !respaldo && <p className="sin-3d">Tu navegador no puede mostrar la vista 3D. Puedes armar y pedir tu ramo igualmente.</p>}
      <canvas ref={lienzo} tabIndex={0} role="img" aria-label={`${etiqueta}. Arrastra o usa las flechas para girar.`} />
      {estado === 'listo' && <span className="pista-girar">↔ Arrastra para girar</span>}
    </div>
  );
}

/** La foto del producto, con opción de girarlo en 3D; sin foto, directamente el 3D. */
export function VistaProducto({ producto }: { producto: Producto }) {
  const [en3d, setEn3d] = useState(false);
  const foto = tieneFoto(producto.id);
  const tira = giroDe(producto.id);
  return (
    <>
      {tira && !en3d ? (
        <Giro key={producto.id} tira={tira} etiqueta={altDe(producto)} />
      ) : foto && !en3d ? (
        <img className="foto-producto" src={imagenDe(producto)} alt={altDe(producto)} />
      ) : (
        <Visor3D key={producto.id} arreglo={producto.arreglo} respaldo={imagenDe(producto)} etiqueta={producto.nombre} />
      )}
      {(foto || tira) && (
        <button type="button" className="boton chico alternar" onClick={() => setEn3d((v) => !v)}>
          {en3d ? 'Ver foto' : 'Ver dibujo 3D'}
        </button>
      )}
    </>
  );
}
