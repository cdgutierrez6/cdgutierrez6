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

/** Cuántas veces se rehace la vista 3D antes de quedarse con la imagen de respaldo. */
const MAX_INTENTOS = 3;
const ESPERA_DIBUJO_MS = 3500;

interface Visor3DProps {
  arreglo: Arreglo3D;
  /** Imagen que se ve mientras no haya dibujo en 3D. */
  respaldo?: string;
  /** Igual que `respaldo`, para cuando no basta una sola imagen. */
  reserva?: ReactNode;
  etiqueta: string;
  conFotos?: boolean;
}

/**
 * Carga el visor 3D solo cuando hace falta. Regla: el recuadro nunca queda vacío. Hasta que el 3D
 * confirma que dibujó se ve el respaldo, y si no dibuja o el equipo lo apaga, se vuelve a crear.
 */
export function Visor3D({ arreglo, respaldo, reserva, etiqueta, conFotos }: Visor3DProps) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  // En estado y no en una referencia: cada visor nuevo tiene que volver a recibir el arreglo.
  const [visor, setVisor] = useState<Visor | null>(null);
  const [sin3d, setSin3d] = useState(false);
  const [dibujado, setDibujado] = useState(false);
  const [intento, setIntento] = useState(0);
  /** Reintentos seguidos sin lograr dibujar; un dibujo exitoso los devuelve a cero. */
  const gastados = useRef(0);
  const [cerca, setCerca] = useState(false);
  const { pausado } = useTienda();

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    const observador = new IntersectionObserver(
      (entradas) => entradas.some((e) => e.isIntersecting) && setCerca(true),
      { rootMargin: '400px' },
    );
    observador.observe(canvas);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!cerca) return;
    let vigente = true;
    let creado: Visor | null = null;
    setVisor(null);
    setSin3d(false);
    setDibujado(false);
    void import('../three/visor')
      .then(({ Visor }) => {
        if (!vigente || !lienzo.current) return;
        creado = Visor.crear(lienzo.current, {
          conFotos,
          alDibujar: () => {
            if (!vigente) return;
            gastados.current = 0;
            setDibujado(true);
          },
          alPerder: () => vigente && setDibujado(false),
        });
        setVisor(creado);
        setSin3d(!creado);
      })
      .catch(() => vigente && setSin3d(true));
    return () => {
      vigente = false;
      creado?.destruir();
    };
  }, [cerca, conFotos, intento]);

  // Vigilante: si el recuadro está a la vista y sigue sin dibujo, se empieza de nuevo.
  useEffect(() => {
    if (!cerca || dibujado) return;
    const reloj = window.setInterval(() => {
      const caja = lienzo.current?.getBoundingClientRect();
      const aLaVista = !document.hidden && caja && caja.bottom > 0 && caja.top < window.innerHeight;
      if (!aLaVista || gastados.current >= MAX_INTENTOS) return;
      gastados.current += 1;
      setIntento((n) => n + 1);
    }, ESPERA_DIBUJO_MS);
    return () => window.clearInterval(reloj);
  }, [cerca, dibujado]);

  // Al volver a la pestaña, un recuadro sin dibujo vuelve a tener todos sus reintentos.
  useEffect(() => {
    const alVolver = () => {
      if (!document.hidden) gastados.current = 0;
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);

  useEffect(() => {
    visor?.setPausado(pausado);
  }, [visor, pausado]);

  useEffect(() => {
    visor?.mostrar(arreglo);
  }, [visor, arreglo]);

  return (
    <div className="visor">
      {!dibujado && (reserva ?? (respaldo && <img src={respaldo} alt="" />))}
      {sin3d && !respaldo && !reserva && <p className="sin-3d">Tu navegador no puede mostrar la vista 3D. Puedes armar y pedir tu ramo igualmente.</p>}
      <canvas key={intento} ref={lienzo} style={{ opacity: dibujado ? 1 : 0 }} tabIndex={0} role="img" aria-label={`${etiqueta}. Arrastra o usa las flechas para girar.`} />
      {dibujado && <span className="pista-girar">↔ Arrastra para girar</span>}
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
