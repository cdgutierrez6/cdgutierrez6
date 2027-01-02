/**
 * Viste con fotos un arreglo ya armado: la composición (cuántas flores, dónde y de qué color) es
 * la misma del dibujo 3D; solo cambia lo que se ve de cada flor, de cada rama y de la envoltura.
 */
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Sprite,
  SpriteMaterial,
  type Group,
  type Object3D,
  type Texture,
} from 'three';
import { florDe, follajeDe, texturaEnvolturaDe } from '../data/fotos';
import type { TipoFlor, TipoFollaje } from '../domain/tipos';
import { texturaDe } from './laminas';

/** Lo que `arreglos.ts` anota en cada pieza para que aquí se sepa qué foto le toca. */
export interface DatosDePieza {
  flor?: { readonly tipo: TipoFlor; readonly color: string };
  follaje?: TipoFollaje;
  envoltura?: { readonly material: 'papel' | 'mimbre'; readonly color: string };
}

// Los materiales y la geometría de las fotos se comparten entre arreglos: `liberar` no los toca.
const compartido = <T extends { userData: Record<string, unknown> }>(recurso: T): T => {
  recurso.userData.compartida = true;
  return recurso;
};
const OCULTO = compartido(new MeshBasicMaterial({ visible: false }));
/** Plano de 1×1 apoyado en su borde de abajo, como una rama que sale de su base. */
const PLANO = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
compartido(PLANO);

const sprites = new Map<Texture, SpriteMaterial>();
const planos = new Map<Texture, MeshBasicMaterial>();

const deCache = <T>(cache: Map<Texture, T>, textura: Texture, crear: () => T): T => {
  let material = cache.get(textura);
  if (!material) cache.set(textura, (material = crear()));
  return material;
};

const proporcion = (textura: Texture): number => {
  const { width, height } = textura.image as HTMLImageElement;
  return width / height;
};

function medidas(malla: Mesh) {
  if (!malla.geometry.boundingBox) malla.geometry.computeBoundingBox();
  return malla.geometry.boundingBox!;
}

/** La cabeza floral pasa a ser una foto que siempre mira a quien la ve. */
function vestirFlor(malla: Mesh, textura: Texture): void {
  const caja = medidas(malla);
  const ancho = Math.max(caja.max.x - caja.min.x, caja.max.z - caja.min.z) * 1.08;
  const sprite = new Sprite(
    deCache(sprites, textura, () => compartido(new SpriteMaterial({ map: textura, alphaTest: 0.35, toneMapped: false }))),
  );
  sprite.scale.set(ancho, ancho / proporcion(textura), 1);
  sprite.position.y = (caja.max.y + caja.min.y) / 2;
  malla.material = OCULTO;
  malla.add(sprite);
}

/** La rama pasa a ser dos planos cruzados: así no desaparece al mirarla de canto. */
function vestirRama(malla: Mesh, textura: Texture): void {
  const alto = medidas(malla).max.y * 1.1;
  const material = deCache(planos, textura, () =>
    compartido(new MeshBasicMaterial({ map: textura, alphaTest: 0.35, side: DoubleSide, toneMapped: false })),
  );
  for (const giro of [0, Math.PI / 2]) {
    const plano = new Mesh(PLANO, material);
    plano.scale.set(alto * proporcion(textura), alto, 1);
    plano.rotation.y = giro;
    malla.add(plano);
  }
  malla.material = OCULTO;
}

/** El papel y el mimbre reciben el grano de una foto, teñido con el color elegido. */
function vestirEnvoltura(malla: Mesh, base: Texture, envoltura: NonNullable<DatosDePieza['envoltura']>): void {
  const textura = base.clone();
  textura.wrapS = textura.wrapT = RepeatWrapping;
  if (envoltura.material === 'mimbre') textura.repeat.set(5, 2);
  textura.needsUpdate = true;
  const anterior = malla.material as MeshStandardMaterial;
  const material = anterior.clone();
  material.map = textura;
  material.color.set(envoltura.color);
  material.userData = {};
  anterior.map?.dispose();
  anterior.dispose();
  malla.material = material;
}

function fotoPara(pieza: Object3D): [string, (malla: Mesh, textura: Texture) => void] | null {
  const { flor, follaje, envoltura } = pieza.userData as DatosDePieza;
  if (flor) {
    const url = florDe(flor.tipo, flor.color);
    return url ? [url, vestirFlor] : null;
  }
  if (follaje) {
    const url = follajeDe(follaje);
    return url ? [url, vestirRama] : null;
  }
  if (envoltura) {
    const url = texturaEnvolturaDe(envoltura.material);
    return url ? [url, (malla, textura) => vestirEnvoltura(malla, textura, envoltura)] : null;
  }
  return null;
}

/** Cada pieza sigue dibujada hasta que su foto carga; si no hay foto, se queda así. */
export function vestirConFotos(grupo: Group, alCargar: () => void): void {
  const piezas: Mesh[] = [];
  grupo.traverse((o) => {
    if (o instanceof Mesh) piezas.push(o);
  });
  for (const malla of piezas) {
    const foto = fotoPara(malla);
    if (!foto) continue;
    const [url, vestir] = foto;
    void texturaDe(url).then((textura) => {
      vestir(malla, textura);
      alCargar();
    });
  }
}
