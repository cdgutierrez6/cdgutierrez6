import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Tira } from '../data/fotos';
import { cuadroArrastrado, enVuelta } from '../domain/giro';

/** Muestra una tira de vistas como un objeto que gira solo cuando la persona lo arrastra o usa las flechas. */
export function Giro({ tira: { url, cuadros }, etiqueta }: { tira: Tira; etiqueta: string }) {
  const [cuadro, setCuadro] = useState(0);
  const arrastre = useRef<{ x: number; cuadro: number } | null>(null);

  const alBajar = (e: PointerEvent<HTMLDivElement>) => {
    arrastre.current = { x: e.clientX, cuadro };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    if (arrastre.current) setCuadro(cuadroArrastrado(arrastre.current.cuadro, e.clientX - arrastre.current.x, cuadros));
  };
  const soltar = () => {
    arrastre.current = null;
  };
  const alTeclear = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    setCuadro((c) => enVuelta(c + (e.key === 'ArrowLeft' ? -1 : 1), cuadros));
  };

  return (
    <div
      className="giro" role="img" tabIndex={0} aria-label={`${etiqueta}. Arrastra o usa las flechas para girar.`}
      onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={alTeclear}
    >
      <div
        className="giro-cuadro"
        style={{ backgroundImage: `url("${url}")`, backgroundSize: `${cuadros * 100}% 100%`, backgroundPositionX: `${(cuadro / (cuadros - 1)) * 100}%` }}
      />
      <span className="pista-girar">↔ Arrastra para girar</span>
    </div>
  );
}
