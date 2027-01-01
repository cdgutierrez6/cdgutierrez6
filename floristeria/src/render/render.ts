/** Genera las imágenes del catálogo a partir de la misma geometría del visor. */
import { PerspectiveCamera, Scene } from 'three';
import { CATALOGO, productoPorId } from '../data/catalogo';
import { crearArreglo, liberar } from '../three/arreglos';
import { encuadrar, sombraDeContacto } from '../three/encuadre';
import { crearRenderer, iluminar } from '../three/estudio';

const canvas = document.getElementById('lienzo') as HTMLCanvasElement;
const renderer = crearRenderer(canvas, false);
if (!renderer) throw new Error('Este navegador no tiene WebGL');
renderer.setPixelRatio(1);
renderer.setSize(720, 900);
const escena = new Scene();
iluminar(escena, renderer);
const camara = new PerspectiveCamera(28, 720 / 900, 0.1, 100);

const api = {
  ids: CATALOGO.map((p) => p.id),
  render(id: string): string {
    const producto = productoPorId(id);
    if (!producto) throw new Error(`Producto desconocido: ${id}`);
    const { grupo } = crearArreglo(producto.arreglo);
    grupo.rotation.y = 0.18;
    escena.add(grupo);
    const { caja } = encuadrar(camara, grupo, producto.arreglo.formato, 1.02);
    const sombra = sombraDeContacto(caja);
    escena.add(sombra);
    renderer.render(escena, camara);
    const datos = canvas.toDataURL('image/webp', 0.86);
    escena.remove(grupo, sombra);
    liberar(grupo);
    liberar(sombra);
    return datos;
  },
};

declare global {
  interface Window {
    catalogo: typeof api;
  }
}
window.catalogo = api;
