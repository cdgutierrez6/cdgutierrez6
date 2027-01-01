import { useState } from 'react';
import type { Coleccion } from '../data/catalogo';
import { COLECCIONES, FRUTALES } from '../data/frutales';
import { pesos } from '../domain/dinero';
import { useTienda } from '../state/tienda';
import { Deriva, imagenDe, Titulo, Visor3D } from './comunes';

/** Flores con frutas: se elige una cesta o caja y se arma en 3D al frente. */
export function Frutas() {
  const { agregarAlCarrito, verProducto } = useTienda();
  const [coleccion, setColeccion] = useState<Coleccion>('recuperacion');
  const [elegidos, setElegidos] = useState<Partial<Record<Coleccion, string>>>({});

  const lista = FRUTALES.filter((p) => p.coleccion === coleccion);
  const producto = lista.find((p) => p.id === elegidos[coleccion]) ?? lista[0]!;

  return (
    <section id="frutas" className="seccion clara frutal">
      <Deriva cantidad={8} />
      <div className="contenedor">
        <Titulo sobre="Flores con frutas" texto={COLECCIONES.find((c) => c.id === coleccion)!.frase}>
          Para sanar y para sorprender
        </Titulo>

        <div className="pestanas" role="group" aria-label="Tipo de regalo">
          {COLECCIONES.map((c) => (
            <button key={c.id} type="button" aria-pressed={coleccion === c.id} onClick={() => setColeccion(c.id)}>
              {c.nombre}
            </button>
          ))}
        </div>

        <div className="armador">
          <div className="escaparate">
            <Visor3D arreglo={producto.arreglo} respaldo={imagenDe(producto)} etiqueta={producto.nombre} />
            <div className="resumen cristal">
              <div>
                <small>{producto.nombre}</small>
                <strong>{pesos(producto.precio)}</strong>
              </div>
              <button type="button" className="boton primario" onClick={(e) => agregarAlCarrito({ tipo: 'producto', ref: producto.id, cantidad: 1 }, e.currentTarget)}>
                Agregar
              </button>
            </div>
          </div>

          <div>
            <ul className="canastas" key={coleccion}>
              {lista.map((p) => (
                <li key={p.id} className={p.id === producto.id ? 'activa' : ''}>
                  <button type="button" className="elegir" aria-pressed={p.id === producto.id} onClick={() => setElegidos((e) => ({ ...e, [coleccion]: p.id }))}>
                    <img src={imagenDe(p)} alt="" width="720" height="900" loading="lazy" />
                    <span>
                      <strong>{p.nombre}</strong>
                      <small>{p.descripcion}</small>
                      <b>{pesos(p.precio)}</b>
                    </span>
                  </button>
                  <button type="button" className="enlace" onClick={() => verProducto(p.id)} aria-label={`Ver detalle y complementos de ${p.nombre}`}>
                    Ver detalle y complementos
                  </button>
                </li>
              ))}
            </ul>
            {coleccion === 'recuperacion' && (
              <p className="clinica">
                <strong>Antes de enviar a una clínica:</strong> confirma que la habitación permita flores y fruta. En
                UCI, oncología y trasplantes muchas veces no. Si el paciente tiene dieta especial, pregunta primero.
              </p>
            )}
            <p className="nota">Las imágenes son ilustraciones 3D de referencia. La fruta y la flor pueden cambiar según la temporada.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
