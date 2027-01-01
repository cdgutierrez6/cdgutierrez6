import { useEffect, useState, type RefObject } from 'react';
import { NEGOCIO } from '../config/negocio';
import { minutosParaCorte, momentoEn } from '../domain/entrega';
import { useTienda } from '../state/tienda';

function useCuentaRegresiva(): string {
  const calcular = () => {
    const minutos = minutosParaCorte(momentoEn(new Date(), NEGOCIO.zonaHoraria), NEGOCIO);
    if (minutos === null) return 'Pide hoy y programa tu entrega desde mañana';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return `Entrega hoy en ${NEGOCIO.ciudad}: pide en ${h ? `${h} h ` : ''}${m} min`;
  };
  const [texto, setTexto] = useState(calcular);
  useEffect(() => {
    const id = window.setInterval(() => setTexto(calcular()), 20000);
    return () => window.clearInterval(id);
  }, []);
  return texto;
}

export function Portada({ seccion }: { seccion: RefObject<HTMLElement | null> }) {
  const { escena } = useTienda();
  const cuenta = useCuentaRegresiva();

  return (
    <section id="inicio" className="portada" ref={seccion} data-escena>
      <div className="telon" aria-hidden="true" />
      <div className="portada-texto">
        <p className="chip"><span className="pulso" aria-hidden="true" />{cuenta}</p>
        <h1>
          <span className="linea"><span>Flores que</span></span>
          <span className="linea"><span>dicen lo que</span></span>
          <span className="linea"><span><em>tú sientes</em></span></span>
        </h1>
        <p className="bajada">
          {NEGOCIO.lema} en {NEGOCIO.ciudad}. Ramos, cajas y arreglos para bodas, quince años,
          cumpleaños y cada momento que merece flores.
        </p>
        <div className="acciones">
          <a className="boton primario" href="#tienda">Comprar flores</a>
          <a className="boton fantasma" href="#armador">Diseña tu ramo en 3D</a>
        </div>
        <div className="atajos">
          <button type="button" className="enlace" onClick={() => escena.current?.lluvia()}>
            ✿ Soltar una lluvia de pétalos
          </button>
          <a className="enlace" href="#frutas">🍓 Nuevo: flores con frutas</a>
        </div>
        {NEGOCIO.modoDemo && <p className="demo">Versión de demostración · precios y datos de ejemplo</p>}
      </div>
      <p className="pista" aria-hidden="true">Toca la rosa para cambiar su color</p>
      <a className="bajar" href="#ocasiones" aria-label="Ver ocasiones"><span aria-hidden="true">↓</span></a>
    </section>
  );
}

export function Cinta() {
  const frases = ['Bodas', 'Quince años', 'Cumpleaños', 'Aniversarios', 'Nacimientos', 'Grados', 'Condolencias', 'Eventos de empresa', 'Flores con frutas', 'Pronta recuperación', 'Porque sí'];
  return (
    <div className="cinta" aria-hidden="true">
      <div>
        {[...frases, ...frases].map((f, i) => (
          <span key={i}>{f} <b>✿</b></span>
        ))}
      </div>
    </div>
  );
}
