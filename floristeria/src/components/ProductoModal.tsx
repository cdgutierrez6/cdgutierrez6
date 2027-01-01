import { useEffect, useRef, useState } from 'react';
import { productoPorId } from '../data/catalogo';
import { EXTRAS } from '../data/extras';
import { pesos } from '../domain/dinero';
import { useTienda } from '../state/tienda';
import { altDe, imagenDe, tieneFoto, Visor3D } from './comunes';

export function ProductoModal() {
  const { productoAbierto, verProducto, agregarAlCarrito, setCarritoAbierto } = useTienda();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [extras, setExtras] = useState<readonly string[]>([]);
  const [en3d, setEn3d] = useState(false);
  const producto = productoAbierto ? productoPorId(productoAbierto) : undefined;

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (producto && !d.open) {
      setExtras([]);
      setEn3d(false);
      d.showModal();
    } else if (!producto && d.open) {
      d.close();
    }
  }, [producto]);

  // En una habitación de clínica no suelen permitir velas, y la fruta no va en florero.
  const complementos = producto?.coleccion ? EXTRAS.filter((e) => e.id !== 'vela' && e.id !== 'florero') : EXTRAS;

  const total = producto
    ? producto.precio + EXTRAS.filter((e) => extras.includes(e.id)).reduce((s, e) => s + e.precio, 0)
    : 0;

  const pedir = (origen: Element) => {
    if (!producto) return;
    agregarAlCarrito({ tipo: 'producto', ref: producto.id, cantidad: 1 }, origen);
    extras.forEach((ref) => agregarAlCarrito({ tipo: 'extra', ref, cantidad: 1 }));
  };

  return (
    <dialog ref={dialogo} className="modal" aria-labelledby="modal-titulo" onClose={() => verProducto(null)} onClick={(e) => e.target === e.currentTarget && verProducto(null)}>
      {producto && (
        <div className="modal-cuerpo">
          <button type="button" className="cerrar" onClick={() => verProducto(null)} aria-label="Cerrar">×</button>
          <div className="modal-vista">
            {tieneFoto(producto.id) && !en3d ? (
              <img src={imagenDe(producto)} alt={altDe(producto)} />
            ) : (
              <Visor3D key={producto.id} arreglo={producto.arreglo} respaldo={imagenDe(producto)} etiqueta={producto.nombre} />
            )}
            {tieneFoto(producto.id) && (
              <button type="button" className="boton chico alternar" onClick={() => setEn3d((v) => !v)}>
                {en3d ? 'Ver foto' : 'Girar en 3D'}
              </button>
            )}
          </div>
          <div className="modal-info">
            <h2 id="modal-titulo">{producto.nombre}</h2>
            <p>{producto.descripcion}</p>
            <ul className="incluye">{producto.incluye.map((i) => <li key={i}>{i}</li>)}</ul>
            {producto.coleccion === 'recuperacion' && (
              <p className="clinica">Si va para una clínica, confirma antes que la habitación permita flores y fruta.</p>
            )}
            <fieldset className="extras">
              <legend>Acompáñalo con</legend>
              {complementos.map((e) => (
                <label key={e.id} className={extras.includes(e.id) ? 'marcado' : ''}>
                  <input type="checkbox" checked={extras.includes(e.id)} onChange={() => setExtras((x) => (x.includes(e.id) ? x.filter((i) => i !== e.id) : [...x, e.id]))} />
                  <span><span aria-hidden="true">{e.icono}</span> {e.nombre}</span>
                  <small>{pesos(e.precio)}</small>
                </label>
              ))}
            </fieldset>
            <div className="fila">
              <strong className="precio-grande">{pesos(total)}</strong>
              <button type="button" className="boton primario" onClick={(e) => pedir(e.currentTarget)}>Agregar</button>
              <button type="button" className="boton fantasma oscuro" onClick={(e) => { pedir(e.currentTarget); verProducto(null); setCarritoAbierto(true); }}>Pedir ya</button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
