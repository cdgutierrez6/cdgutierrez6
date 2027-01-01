import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { sonido } from '../audio/sonido';
import { agregar, cambiarCantidad, sanear, unidades, type Linea } from '../domain/carrito';
import type { OcasionId } from '../domain/tipos';
import type { EscenaPrincipal } from '../three/escena';
import { guardar, leer } from './almacen';

const CLAVE_CARRITO = 'bruma-flora:carrito:v1';

export type FiltroOcasion = OcasionId | 'todas';

interface Tienda {
  readonly lineas: readonly Linea[];
  readonly unidades: number;
  readonly agregarAlCarrito: (linea: Linea, origen?: Element | null) => void;
  readonly cambiar: (ref: string, cantidad: number) => void;
  readonly vaciar: () => void;
  readonly carritoAbierto: boolean;
  readonly setCarritoAbierto: (abierto: boolean) => void;
  readonly productoAbierto: string | null;
  readonly verProducto: (id: string | null) => void;
  readonly pausado: boolean;
  readonly alternarMovimiento: () => void;
  readonly conSonido: boolean;
  readonly alternarSonido: () => void;
  readonly ocasion: OcasionId;
  readonly setOcasion: (id: OcasionId) => void;
  readonly filtro: FiltroOcasion;
  readonly setFiltro: (f: FiltroOcasion) => void;
  readonly aviso: string;
  readonly escena: React.RefObject<EscenaPrincipal | null>;
}

const Contexto = createContext<Tienda | null>(null);

export function useTienda(): Tienda {
  const t = useContext(Contexto);
  if (!t) throw new Error('useTienda debe usarse dentro de <ProveedorTienda>');
  return t;
}

/** Un pétalo vuela desde el botón hasta el carrito. */
function volarPetalo(origen: Element): void {
  const destino = document.querySelector('[data-carrito]');
  if (!destino) return;
  const a = origen.getBoundingClientRect();
  const b = destino.getBoundingClientRect();
  for (let i = 0; i < 7; i++) {
    const petalo = document.createElement('span');
    petalo.className = 'petalo-vuela';
    petalo.setAttribute('aria-hidden', 'true');
    // Dentro de un diálogo abierto quedaría oculto si se añadiera al body.
    (origen.closest('dialog') ?? document.body).appendChild(petalo);
    const x0 = a.left + a.width / 2;
    const y0 = a.top + a.height / 2;
    const desvio = (Math.random() - 0.5) * 180;
    petalo
      .animate(
        [
          { transform: `translate(${x0}px, ${y0}px) rotate(0deg) scale(1)`, opacity: 1 },
          { transform: `translate(${(x0 + b.left) / 2 + desvio}px, ${Math.min(y0, b.top) - 60 - Math.random() * 80}px) rotate(200deg) scale(1.3)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${b.left + b.width / 2}px, ${b.top + b.height / 2}px) rotate(420deg) scale(0.4)`, opacity: 0.2 },
        ],
        { duration: 750 + i * 70, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' },
      )
      .finished.finally(() => petalo.remove());
  }
}

export function ProveedorTienda({ children }: { children: ReactNode }) {
  const [lineas, setLineas] = useState<readonly Linea[]>(() => sanear(leer(CLAVE_CARRITO)));
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [productoAbierto, verProducto] = useState<string | null>(null);
  const [pausado, setPausado] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [conSonido, setConSonido] = useState(false);
  const [ocasion, setOcasion] = useState<OcasionId>('quince');
  const [filtro, setFiltro] = useState<FiltroOcasion>('todas');
  const [aviso, setAviso] = useState('');
  const escena = useRef<EscenaPrincipal | null>(null);
  const temporizadorAviso = useRef(0);

  useEffect(() => guardar(CLAVE_CARRITO, lineas), [lineas]);

  useEffect(() => {
    document.documentElement.classList.toggle('sin-movimiento', pausado);
    escena.current?.setPausado(pausado);
  }, [pausado]);

  const agregarAlCarrito = useCallback(
    (linea: Linea, origen?: Element | null) => {
      setLineas((actuales) => agregar(actuales, linea));
      if (origen && !pausado) volarPetalo(origen);
      sonido.celebrar();
      setAviso('Agregado a tu pedido 🌷');
      window.clearTimeout(temporizadorAviso.current);
      temporizadorAviso.current = window.setTimeout(() => setAviso(''), 2600);
    },
    [pausado],
  );

  const alternarSonido = useCallback(() => {
    if (conSonido) {
      sonido.silenciar();
      setConSonido(false);
    } else {
      void sonido.activar().then(setConSonido);
    }
  }, [conSonido]);

  const valor = useMemo<Tienda>(
    () => ({
      lineas,
      unidades: unidades(lineas),
      agregarAlCarrito,
      cambiar: (ref, cantidad) => setLineas((l) => cambiarCantidad(l, ref, cantidad)),
      vaciar: () => setLineas([]),
      carritoAbierto,
      setCarritoAbierto,
      productoAbierto,
      verProducto,
      pausado,
      alternarMovimiento: () => setPausado((p) => !p),
      conSonido,
      alternarSonido,
      ocasion,
      setOcasion,
      filtro,
      setFiltro,
      aviso,
      escena,
    }),
    [lineas, agregarAlCarrito, carritoAbierto, productoAbierto, pausado, conSonido, alternarSonido, ocasion, filtro, aviso],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
