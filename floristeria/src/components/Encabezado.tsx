import { useEffect, useState } from 'react';
import { NEGOCIO } from '../config/negocio';
import { useTienda } from '../state/tienda';

const ENLACES = [
  ['#ocasiones', 'Ocasiones'],
  ['#tienda', 'Tienda'],
  ['#frutas', 'Flores y frutas'],
  ['#armador', 'Arma tu ramo'],
  ['#eventos', 'Bodas y 15'],
] as const;

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        {[0, 72, 144, 216, 288].map((g) => (
          <ellipse key={g} cx="16" cy="8.4" rx="5.2" ry="7.4" fill="currentColor" opacity="0.72" transform={`rotate(${g} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="3.6" fill="#d9b56c" />
      </svg>
      <span>{NEGOCIO.nombre}</span>
    </span>
  );
}

export function Encabezado() {
  const { unidades, setCarritoAbierto, pausado, alternarMovimiento, conSonido, alternarSonido } = useTienda();
  const [solido, setSolido] = useState(false);

  useEffect(() => {
    const mirar = () => setSolido(window.scrollY > 40);
    mirar();
    window.addEventListener('scroll', mirar, { passive: true });
    return () => window.removeEventListener('scroll', mirar);
  }, []);

  return (
    <header className={`encabezado ${solido ? 'solido' : ''}`}>
      <a href="#inicio" className="marca" aria-label={`${NEGOCIO.nombre}, inicio`}>
        <Logo />
      </a>
      <nav aria-label="Secciones">
        {ENLACES.map(([href, texto]) => (
          <a key={href} href={href}>{texto}</a>
        ))}
      </nav>
      <div className="controles">
        <button type="button" className="icono" onClick={alternarMovimiento} aria-pressed={pausado} title={pausado ? 'Reanudar movimiento' : 'Pausar movimiento'}>
          <span aria-hidden="true">{pausado ? '▶' : '❚❚'}</span>
          <span className="oculto">{pausado ? 'Reanudar movimiento' : 'Pausar movimiento'}</span>
        </button>
        <button type="button" className="icono" onClick={alternarSonido} aria-pressed={conSonido} title={conSonido ? 'Silenciar' : 'Activar sonido'}>
          <span aria-hidden="true">{conSonido ? '🔊' : '🔈'}</span>
          <span className="oculto">{conSonido ? 'Silenciar' : 'Activar sonido'}</span>
        </button>
        <button type="button" className="boton carrito-boton" data-carrito onClick={() => setCarritoAbierto(true)}>
          <span aria-hidden="true">🛍</span>
          <span className="texto-carrito">Pedido</span>
          <span className="cuenta" key={unidades}>{unidades}</span>
        </button>
      </div>
    </header>
  );
}
