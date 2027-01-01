import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CUADROS_GIRO, cuadroArrastrado, enVuelta } from '../domain/giro';
import { useTienda } from '../state/tienda';

const MS_POR_CUADRO = 320;

/** Muestra una tira de vistas como un objeto que gira: solo, arrastrando o con las flechas. */
export function Giro({ tira, etiqueta }: { tira: string; etiqueta: string }) {
  const [cuadro, setCuadro] = useState(0);
  const [tocado, setTocado] = useState(false);
  const arrastre = useRef<{ x: number; cuadro: number } | null>(null);
  const { pausado } = useTienda();

  useEffect(() => {
    if (pausado || tocado) return;
    const reloj = window.setInterval(() => setCuadro((c) => enVuelta(c + 1)), MS_POR_CUADRO);
    return () => window.clearInterval(reloj);
  }, [pausado, tocado]);

  const alBajar = (e: PointerEvent<HTMLDivElement>) => {
    arrastre.current = { x: e.clientX, cuadro };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTocado(true);
  };
  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    if (arrastre.current) setCuadro(cuadroArrastrado(arrastre.current.cuadro, e.clientX - arrastre.current.x));
  };
  const soltar = () => {
    arrastre.current = null;
  };
  const alTeclear = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    setTocado(true);
    setCuadro((c) => enVuelta(c + (e.key === 'ArrowLeft' ? -1 : 1)));
  };

  return (
    <div
      className="giro" role="img" tabIndex={0} aria-label={`${etiqueta}. Arrastra o usa las flechas para girar.`}
      onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={alTeclear}
    >
      <div
        className="giro-cuadro"
        style={{ backgroundImage: `url("${tira}")`, backgroundSize: `${CUADROS_GIRO * 100}% 100%`, backgroundPositionX: `${(cuadro / (CUADROS_GIRO - 1)) * 100}%` }}
      />
      <span className="pista-girar">↔ Arrastra para girar</span>
    </div>
  );
}
