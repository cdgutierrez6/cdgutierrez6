import { useState } from 'react';
import { NEGOCIO } from '../config/negocio';
import { PLANES } from '../data/extras';
import { enlaceRecordatorio } from '../domain/cotizacion';
import { pesos } from '../domain/dinero';
import { useTienda } from '../state/tienda';
import { Deriva, direccionTienda, Titulo } from './comunes';
import { Logo } from './Encabezado';

export function Suscripcion() {
  const { agregarAlCarrito } = useTienda();
  return (
    <section id="suscripcion" className="seccion clara">
      <Deriva cantidad={7} />
      <div className="contenedor">
        <Titulo sobre="Suscripción" texto="Flores frescas que llegan solas. Puedes pausar o cancelar cuando quieras.">
          Que nunca falten flores
        </Titulo>
        <div className="planes">
          {PLANES.map((p) => (
            <article key={p.id} className="plan">
              <h3>{p.nombre}</h3>
              <p>{p.detalle}</p>
              <strong>{pesos(p.precio)} <small>por entrega</small></strong>
              <button type="button" className="boton primario" onClick={(e) => agregarAlCarrito({ tipo: 'plan', ref: p.id, cantidad: 1 }, e.currentTarget)}>
                Suscribirme
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const CUIDADOS = [
  ['✂️', 'Corta en diagonal', 'Quita un par de centímetros del tallo cada dos días para que tomen agua.'],
  ['💧', 'Agua limpia', 'Cámbiala a diario y retira las hojas que queden sumergidas.'],
  ['🌤️', 'Lejos del sol fuerte', 'Un lugar fresco y sin corrientes. Si llegó con fruta, disfrútala pronto: al madurar acorta la vida de las flores.'],
] as const;

const PREGUNTAS = [
  ['¿Puedo pedir desde otro país?', `Sí. Las fechas se calculan con la hora de Colombia y entregamos en ${NEGOCIO.ciudad} y sus alrededores.`],
  ['¿Hasta qué hora puedo pedir para hoy?', `Hasta las ${NEGOCIO.horaCorte}:00 (hora de Colombia), según la franja disponible.`],
  ['¿Cómo pago?', `Aceptamos ${NEGOCIO.pagos.join(', ').toLowerCase()}. Coordinas el pago por WhatsApp; esta página no pide datos de tarjetas.`],
  ['¿Las flores serán iguales a la imagen?', 'El estilo y los colores sí; las variedades pueden cambiar según la temporada. Si algo cambia, te avisamos antes.'],
  ['¿Puedo enviar a una clínica u hospital?', 'Sí, si la habitación lo permite: en UCI, oncología y trasplantes muchas veces no dejan entrar flores ni fruta. Pregunta antes y escribe en la dirección el nombre del paciente, el piso y la habitación.'],
  ['¿Puedo enviar sin decir quién soy?', 'Sí, marca “envío anónimo” al hacer el pedido.'],
] as const;

export function Ayuda() {
  const [quien, setQuien] = useState('');
  const [fecha, setFecha] = useState('');
  return (
    <section id="ayuda" className="seccion clara suave">
      <div className="contenedor">
        <Titulo sobre="Después de la entrega">Que duren más</Titulo>
        <div className="cuidados">
          {CUIDADOS.map(([icono, titulo, texto]) => (
            <article key={titulo}>
              <span aria-hidden="true">{icono}</span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </div>

        <div className="dos-columnas">
          <div>
            <h3>Preguntas frecuentes</h3>
            {PREGUNTAS.map(([p, r]) => (
              <details key={p}>
                <summary>{p}</summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
          <div className="recordatorio">
            <h3>No olvides una fecha especial</h3>
            <p>Crea un recordatorio anual en tu calendario, dos días antes, para pedir a tiempo.</p>
            <label>¿Para quién?<input value={quien} onChange={(e) => setQuien(e.target.value)} placeholder="Mamá, mi pareja…" maxLength={40} /></label>
            <label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
            {quien.trim() && fecha ? (
              <a className="boton primario" href={enlaceRecordatorio(quien.trim(), fecha, { nombre: NEGOCIO.nombre, url: direccionTienda() })} target="_blank" rel="noopener noreferrer">
                📅 Crear recordatorio
              </a>
            ) : (
              <button type="button" className="boton primario" disabled>📅 Crear recordatorio</button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Pie() {
  return (
    <footer className="pie">
      <div className="contenedor">
        <Logo />
        <p>{NEGOCIO.lema} · {NEGOCIO.ciudad}, Colombia</p>
        {NEGOCIO.modoDemo && <p className="demo">Versión de demostración · precios y datos de ejemplo</p>}
        <nav aria-label="Pie de página">
          <a href="#tienda">Tienda</a>
          <a href="#frutas">Flores y frutas</a>
          <a href="#armador">Arma tu ramo</a>
          <a href="#eventos">Bodas y 15 años</a>
          <a href="#ayuda">Ayuda</a>
        </nav>
        <p className="legal">
          Tratamiento de datos (Ley 1581 de 2012): los datos del pedido se usan solo para prepararlo y entregarlo, y
          se envían directamente por WhatsApp; esta página no los almacena en servidores. Puedes pedir su consulta,
          corrección o eliminación por el mismo canal.
        </p>
      </div>
    </footer>
  );
}
