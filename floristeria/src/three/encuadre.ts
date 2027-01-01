import { Box3, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import type { Formato } from '../domain/tipos';
import { texturaSuave } from './estudio';

const ELEVACION: Partial<Record<Formato, number>> = { tiara: 0.62, corona: 0.03, boutonniere: 0.06, centro: 0.4, caja: 0.48, canasta: 0.34, 'cesta-frutal': 0.5, 'caja-frutal': 0.78 };

export interface Encuadre {
  readonly centro: Vector3;
  readonly caja: Box3;
}

/** Coloca la cámara para que el arreglo completo quepa, sin importar la proporción del lienzo. */
export function encuadrar(camara: PerspectiveCamera, objeto: Object3D, formato: Formato, margen = 1.04): Encuadre {
  objeto.updateMatrixWorld(true);
  const caja = new Box3().setFromObject(objeto);
  const centro = caja.getCenter(new Vector3());
  const medida = caja.getSize(new Vector3());
  const tangente = Math.tan((camara.fov * Math.PI) / 360);
  const ancho = Math.max(medida.x, medida.z * 0.85);
  const distancia = Math.max(medida.y / 2 / tangente, ancho / 2 / (tangente * camara.aspect)) * margen + medida.z * 0.3;
  const e = ELEVACION[formato] ?? 0.24;
  camara.position.set(0, centro.y + Math.sin(e) * distancia, centro.z + Math.cos(e) * distancia);
  camara.lookAt(centro);
  camara.updateProjectionMatrix();
  return { centro, caja };
}

let texturaSombra: ReturnType<typeof texturaSuave> | null = null;

export function sombraDeContacto(caja: Box3): Mesh {
  texturaSombra ??= texturaSuave('rgba(30,10,30,0.42)', 'rgba(30,10,30,0)');
  const medida = caja.getSize(new Vector3());
  const radio = Math.max(medida.x, medida.z) * 0.85;
  const sombra = new Mesh(
    new PlaneGeometry(radio, radio * 0.62),
    new MeshBasicMaterial({ map: texturaSombra, transparent: true, depthWrite: false }),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.set(0, caja.min.y - 0.02, 0);
  return sombra;
}
