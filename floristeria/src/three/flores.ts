/**
 * Flores procedurales: cada pétalo es una malla deformada con color por vértice.
 * No se descargan modelos ni texturas, y cada cabeza floral se dibuja en una sola llamada.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TipoFlor, TipoFollaje } from '../domain/tipos';

export const AUREO = Math.PI * (3 - Math.sqrt(5));
const ARRIBA = new Vector3(0, 1, 0);

/** Generador pseudoaleatorio con semilla: el mismo arreglo se ve siempre igual. */
export function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ajusta tono, saturación y luz en sRGB, que es como lo percibe el ojo. */
export function matiz(color: string | Color, dl: number, ds = 0, dh = 0): Color {
  const hsl = { h: 0, s: 0, l: 0 };
  new Color(color).getHSL(hsl, SRGBColorSpace);
  return new Color().setHSL(
    (hsl.h + dh + 1) % 1,
    Math.min(1, Math.max(0, hsl.s + ds)),
    Math.min(1, Math.max(0, hsl.l + dl)),
    SRGBColorSpace,
  );
}

export function pintar(geo: BufferGeometry, color: Color): BufferGeometry {
  const n = geo.getAttribute('position').count;
  const datos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(datos, i * 3);
  geo.setAttribute('color', new BufferAttribute(datos, 3));
  geo.deleteAttribute('uv');
  return geo;
}

export function unir(partes: BufferGeometry[]): BufferGeometry {
  const unida = mergeGeometries(partes, false);
  partes.forEach((p) => p.dispose());
  if (!unida) throw new Error('No se pudieron unir las geometrías');
  unida.computeBoundingSphere();
  return unida;
}

export interface FormaPetalo {
  readonly largo: number;
  readonly ancho: number;
  readonly copa?: number; // bordes hacia dentro
  readonly curva?: number; // punta hacia fuera
  readonly panza?: number; // abombado
  readonly rizo?: number;
  readonly punta?: 'redonda' | 'aguda' | 'sierra';
}

/** Pétalo con la base en el origen, apuntando a +Y y con la cara interior hacia +Z. */
export function petalo(
  f: FormaPetalo,
  base: Color,
  extremo: Color,
  fase = 0,
  segU = 6,
  segV = 8,
): BufferGeometry {
  const { largo, ancho, copa = 0.5, curva = 0, panza = 0, rizo = 0, punta = 'redonda' } = f;
  const geo = new PlaneGeometry(1, 1, segU, segV);
  const pos = geo.getAttribute('position');
  const colores = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2; // -1 … 1
    const v = pos.getY(i) + 0.5; // 0 … 1
    let perfil: number;
    let y = v * largo;
    if (punta === 'aguda') {
      perfil = Math.max(0, Math.sin(Math.PI * Math.min(1, v * 0.88 + 0.12))) ** 0.8;
    } else {
      const subida = 0.22 + 0.78 * Math.sin(Math.min(1, v / 0.7) * Math.PI * 0.5);
      const cierre = Math.sqrt(1 - 0.72 * (Math.max(0, v - 0.7) / 0.3) ** 2);
      perfil = subida * cierre;
      y -= largo * 0.17 * u * u * v * v;
      if (punta === 'sierra') y += Math.abs(Math.sin(u * 9 + fase)) * 0.09 * largo * v ** 6;
    }
    const x = u * 0.5 * ancho * perfil;
    let z = copa * u * u * ancho * 0.5 * Math.min(1, v * 2.2);
    z -= panza * Math.sin(Math.PI * v) * largo * 0.2;
    z -= curva * v ** 3 * largo;
    z += rizo * Math.sin(u * 8 + fase + v * 4) * v * v * 0.045;
    pos.setXYZ(i, x, y, z);

    c.lerpColors(base, extremo, Math.min(1, v * 1.15) ** 0.9);
    // Nervadura central muy suave para que el pétalo no se vea plástico.
    const nervio = 1 - 0.09 * (1 - Math.min(1, Math.abs(u) * 3)) * (1 - v);
    c.multiplyScalar(nervio * (1 + 0.05 * u * u * v)).toArray(colores, i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(colores, 3));
  geo.deleteAttribute('uv');
  geo.computeVertexNormals();
  return geo;
}

/** Inclina el pétalo hacia fuera y lo gira alrededor del eje de la flor. */
function colocar(geo: BufferGeometry, inclinacion: number, radio: number, altura: number, azimut: number): BufferGeometry {
  geo.rotateX(-inclinacion);
  geo.translate(0, altura, -radio);
  geo.rotateY(azimut);
  return geo;
}

interface Capa extends FormaPetalo {
  readonly cantidad: number;
  readonly inclinacion: number;
  readonly radio: number;
  readonly altura: number;
  readonly luz: number;
}

export interface PetaloRosa {
  readonly forma: FormaPetalo;
  readonly inclinacion: number;
  readonly radio: number;
  readonly altura: number;
  readonly azimut: number;
  readonly luz: number;
}

const CAPAS_ROSA: readonly Capa[] = [
  { cantidad: 4, inclinacion: -0.17, radio: 0.035, altura: 0.06, largo: 0.36, ancho: 0.26, copa: 1.05, curva: -0.06, panza: 0.25, luz: -0.17 },
  { cantidad: 5, inclinacion: 0.0, radio: 0.07, altura: 0.045, largo: 0.43, ancho: 0.34, copa: 0.9, curva: 0, panza: 0.4, luz: -0.11 },
  { cantidad: 6, inclinacion: 0.25, radio: 0.11, altura: 0.025, largo: 0.49, ancho: 0.43, copa: 0.75, curva: 0.09, panza: 0.45, luz: -0.06 },
  { cantidad: 7, inclinacion: 0.57, radio: 0.145, altura: 0.01, largo: 0.52, ancho: 0.52, copa: 0.55, curva: 0.2, panza: 0.4, luz: -0.01 },
  { cantidad: 7, inclinacion: 0.98, radio: 0.165, altura: -0.01, largo: 0.54, ancho: 0.6, copa: 0.42, curva: 0.33, panza: 0.3, luz: 0.03 },
];

export function petalosRosa(semilla: number): PetaloRosa[] {
  const rand = azar(semilla);
  let indice = 0;
  return CAPAS_ROSA.flatMap((capa) =>
    Array.from({ length: capa.cantidad }, (_, i) => {
      const p: PetaloRosa = {
        forma: capa,
        // Cada pétalo abre y sale un poco más que el anterior: se solapan sin atravesarse.
        inclinacion: capa.inclinacion + (i / capa.cantidad) * 0.2 + (rand() - 0.5) * 0.03,
        radio: capa.radio + i * 0.007,
        altura: capa.altura + (rand() - 0.5) * 0.02,
        azimut: indice * AUREO + (rand() - 0.5) * 0.08,
        luz: capa.luz + (rand() - 0.5) * 0.04,
      };
      indice += 1;
      return p;
    }),
  );
}

const CREMA = new Color('#dcc88f');

export function coloresPetalo(color: string, luz: number): { base: Color; extremo: Color } {
  const hsl = { h: 0, s: 0, l: 0 };
  new Color(color).getHSL(hsl, SRGBColorSpace);
  const extremo = matiz(color, luz + 0.04);
  // Las flores claras tienen el corazón crema; oscurecerlas las vería grises.
  const base = hsl.l > 0.86 ? new Color(color).lerp(CREMA, Math.min(0.85, 0.5 - luz * 2.2)) : matiz(color, luz - 0.17, 0.12);
  return { base, extremo };
}

const VERDE = new Color('#46703f');
const VERDE_OSCURO = new Color('#33562f');

function sepalos(partes: BufferGeometry[], altura: number): void {
  for (let i = 0; i < 5; i++) {
    const s = petalo({ largo: 0.34, ancho: 0.11, copa: 0.5, curva: 0.4, punta: 'aguda' }, VERDE_OSCURO, VERDE, i, 3, 5);
    partes.push(colocar(s, 2.05, 0.05, altura, (i / 5) * Math.PI * 2));
  }
  const caliz = new CylinderGeometry(0.085, 0.03, 0.13, 8);
  caliz.translate(0, altura - 0.05, 0);
  partes.push(pintar(caliz, VERDE_OSCURO));
}

function anillo(
  partes: BufferGeometry[],
  color: string,
  rand: () => number,
  capa: Capa,
  desfase = 0,
  segmentos: readonly [number, number] = [6, 8],
): void {
  for (let i = 0; i < capa.cantidad; i++) {
    const { base, extremo } = coloresPetalo(color, capa.luz + (rand() - 0.5) * 0.07);
    const geo = petalo(capa, base, extremo, rand() * 6, ...segmentos);
    partes.push(
      colocar(
        geo,
        capa.inclinacion + (rand() - 0.5) * 0.18,
        capa.radio + (i % 2) * 0.016,
        capa.altura,
        (i / capa.cantidad) * Math.PI * 2 + desfase + (rand() - 0.5) * 0.15,
      ),
    );
  }
}

function bolita(radio: number, color: Color, x: number, y: number, z: number, aplastar = 1): BufferGeometry {
  const s = new SphereGeometry(radio, 7, 5);
  s.scale(1, aplastar, 1);
  s.translate(x, y, z);
  return pintar(s, color);
}

function discoSemillas(partes: BufferGeometry[], radio: number, cantidad: number, dentro: Color, fuera: Color): void {
  const disco = new SphereGeometry(radio, 20, 12);
  disco.scale(1, 0.36, 1);
  disco.translate(0, 0.03, 0);
  partes.push(pintar(disco, dentro));
  const c = new Color();
  for (let i = 0; i < cantidad; i++) {
    const r = radio * 0.95 * Math.sqrt((i + 0.5) / cantidad);
    const a = i * AUREO;
    const y = 0.03 + radio * 0.36 * Math.sqrt(Math.max(0, 1 - (r / radio) ** 2));
    c.lerpColors(dentro, fuera, r / radio);
    partes.push(bolita(radio * 0.085, c, Math.cos(a) * r, y, Math.sin(a) * r));
  }
}

const CONSTRUCTORES: Readonly<Record<TipoFlor, (color: string, rand: () => number) => BufferGeometry[]>> = {
  rosa: (color, rand) => {
    const partes: BufferGeometry[] = [];
    for (const p of petalosRosa(3)) {
      const { base, extremo } = coloresPetalo(color, p.luz);
      partes.push(colocar(petalo(p.forma, base, extremo, rand() * 6, 8, 10), p.inclinacion, p.radio, p.altura, p.azimut));
    }
    partes.push(bolita(0.05, coloresPetalo(color, -0.14).base, 0, 0.12, 0, 1.7));
    sepalos(partes, 0);
    return partes;
  },
  tulipan: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { cantidad: 3, largo: 0.66, ancho: 0.46, copa: 0.7, curva: -0.07, panza: 1.05, punta: 'aguda' as const };
    anillo(partes, color, rand, { ...base, inclinacion: 0.02, radio: 0.07, altura: -0.05, luz: -0.05 }, 0, [8, 10]);
    anillo(partes, color, rand, { ...base, inclinacion: 0.12, radio: 0.125, altura: -0.08, luz: 0.03 }, Math.PI / 3, [8, 10]);
    partes.push(bolita(0.09, matiz(color, -0.2), 0, -0.04, 0));
    return partes;
  },
  girasol: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { cantidad: 19, ancho: 0.15, copa: 0.55, curva: 0.08, punta: 'aguda' as const };
    anillo(partes, color, rand, { ...base, largo: 0.46, inclinacion: 1.45, radio: 0.22, altura: 0, luz: 0 }, 0, [4, 6]);
    anillo(partes, color, rand, { ...base, largo: 0.4, inclinacion: 1.22, radio: 0.2, altura: 0.02, luz: 0.05 }, 0.16, [4, 6]);
    discoSemillas(partes, 0.25, 90, new Color('#2e1a0e'), new Color('#9a6a22'));
    sepalos(partes, -0.02);
    return partes;
  },
  margarita: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { ancho: 0.115, copa: 0.5, curva: 0.06 };
    anillo(partes, color, rand, { ...base, cantidad: 18, largo: 0.38, inclinacion: 1.46, radio: 0.08, altura: 0, luz: 0 }, 0, [3, 6]);
    anillo(partes, color, rand, { ...base, cantidad: 13, largo: 0.3, inclinacion: 1.2, radio: 0.07, altura: 0.015, luz: 0.03 }, 0.2, [3, 6]);
    discoSemillas(partes, 0.11, 30, new Color('#e79a00'), new Color('#ffd535'));
    sepalos(partes, -0.02);
    return partes;
  },
  lirio: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { cantidad: 3, largo: 0.78, copa: 0.8, curva: 0.55, panza: 0.15, punta: 'aguda' as const };
    anillo(partes, color, rand, { ...base, ancho: 0.34, inclinacion: 0.62, radio: 0.04, altura: 0, luz: 0 }, 0, [8, 12]);
    anillo(partes, color, rand, { ...base, ancho: 0.25, inclinacion: 0.75, radio: 0.05, altura: -0.02, luz: 0.03 }, Math.PI / 3, [8, 12]);
    const polen = new Color('#b5561c');
    const filamento = new Color('#d9e3a8');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const fin = new Vector3(Math.cos(a) * 0.2, 0.5 + rand() * 0.08, Math.sin(a) * 0.2);
      const curva = new CatmullRomCurve3([new Vector3(), new Vector3(fin.x * 0.25, 0.28, fin.z * 0.25), fin]);
      partes.push(pintar(new TubeGeometry(curva, 8, 0.009, 4), filamento));
      partes.push(bolita(0.028, polen, fin.x, fin.y, fin.z, 1.8));
    }
    sepalos(partes, -0.04);
    return partes;
  },
  peonia: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { punta: 'sierra' as const, rizo: 1, panza: 0.35 };
    anillo(partes, color, rand, { ...base, cantidad: 9, largo: 0.34, ancho: 0.3, copa: 1.1, inclinacion: 0.08, radio: 0.04, altura: 0.08, luz: -0.07 });
    anillo(partes, color, rand, { ...base, cantidad: 11, largo: 0.42, ancho: 0.4, copa: 0.9, inclinacion: 0.4, radio: 0.08, altura: 0.04, luz: -0.03 }, 0.3);
    anillo(partes, color, rand, { ...base, cantidad: 11, largo: 0.5, ancho: 0.5, copa: 0.7, inclinacion: 0.76, radio: 0.1, altura: 0.01, luz: 0.02 }, 0.1);
    anillo(partes, color, rand, { ...base, cantidad: 10, largo: 0.54, ancho: 0.6, copa: 0.6, inclinacion: 1.2, radio: 0.11, altura: -0.02, luz: 0.05 }, 0.45);
    partes.push(bolita(0.08, matiz(color, -0.14), 0, 0.14, 0));
    sepalos(partes, -0.02);
    return partes;
  },
  clavel: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const base = { punta: 'sierra' as const, rizo: 2, copa: 0.35, curva: 0.1 };
    anillo(partes, color, rand, { ...base, cantidad: 10, largo: 0.34, ancho: 0.24, inclinacion: 0.14, radio: 0.03, altura: 0.06, luz: -0.05 });
    anillo(partes, color, rand, { ...base, cantidad: 13, largo: 0.38, ancho: 0.28, inclinacion: 0.55, radio: 0.05, altura: 0.03, luz: 0 }, 0.25);
    anillo(partes, color, rand, { ...base, cantidad: 14, largo: 0.4, ancho: 0.3, inclinacion: 1.08, radio: 0.06, altura: 0, luz: 0.04 }, 0.1);
    sepalos(partes, -0.02);
    return partes;
  },
  hortensia: (color, rand) => {
    const partes: BufferGeometry[] = [];
    const florecillas = 62;
    const q = new Quaternion();
    const giro = new Quaternion();
    for (let i = 0; i < florecillas; i++) {
      const y = 1 - (i / (florecillas - 1)) * 1.45; // casi toda la esfera
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * AUREO;
      const normal = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
      q.setFromUnitVectors(ARRIBA, normal);
      q.multiply(giro.setFromAxisAngle(ARRIBA, rand() * Math.PI));
      const tono = coloresPetalo(color, (rand() - 0.45) * 0.14);
      const flor: BufferGeometry[] = [];
      for (let k = 0; k < 4; k++) {
        flor.push(colocar(petalo({ largo: 0.115, ancho: 0.11, copa: 0.4 }, tono.base, tono.extremo, k, 2, 3), 1.25, 0.008, 0, (k * Math.PI) / 2));
      }
      flor.push(bolita(0.018, matiz(color, 0.18), 0, 0.012, 0));
      for (const g of flor) {
        g.applyQuaternion(q);
        g.translate(normal.x * 0.34, normal.y * 0.3 + 0.08, normal.z * 0.34);
        partes.push(g);
      }
    }
    partes.push(bolita(0.26, matiz(color, -0.28), 0, 0.06, 0, 0.85));
    return partes;
  },
};

const cache = new Map<string, BufferGeometry>();

/** Cabeza floral compartida entre todos los arreglos: no se debe liberar. */
export function cabeza(tipo: TipoFlor, color: string): BufferGeometry {
  const clave = `${tipo}:${color}`;
  let geo = cache.get(clave);
  if (!geo) {
    geo = unir(CONSTRUCTORES[tipo](color, azar(tipo.length * 97)));
    geo.userData.compartida = true;
    cache.set(clave, geo);
  }
  return geo;
}

/** Radio aproximado de cada cabeza, usado para repartirlas sin que se atraviesen. */
export const TAMANO: Readonly<Record<TipoFlor, number>> = {
  rosa: 0.5,
  tulipan: 0.36,
  girasol: 0.62,
  margarita: 0.4,
  lirio: 0.6,
  peonia: 0.58,
  hortensia: 0.5,
  clavel: 0.4,
};

function ramaConHojas(
  rand: () => number,
  hoja: FormaPetalo,
  color: string,
  cantidad: number,
  alto: number,
): BufferGeometry {
  const curva = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3((rand() - 0.5) * 0.25, alto * 0.5, (rand() - 0.5) * 0.15),
    new Vector3((rand() - 0.5) * 0.5, alto, (rand() - 0.5) * 0.25),
  ]);
  const partes = [pintar(new TubeGeometry(curva, 12, 0.013, 4), matiz(color, -0.12))];
  for (let i = 0; i < cantidad; i++) {
    const t = 0.18 + (i / cantidad) * 0.82;
    const p = curva.getPoint(t);
    const tono = matiz(color, (rand() - 0.5) * 0.1);
    const g = petalo(hoja, matiz(tono, -0.08), tono, i, 4, 5);
    const escala = 1.15 - t * 0.5;
    g.scale(escala, escala, escala);
    g.rotateZ((i % 2 ? -1 : 1) * (0.8 + rand() * 0.35));
    g.rotateY((rand() - 0.5) * 1.6);
    g.translate(p.x, p.y, p.z);
    partes.push(g);
  }
  return unir(partes);
}

function nubeDePaniculata(rand: () => number): BufferGeometry {
  const partes: BufferGeometry[] = [];
  const tallo = new Color('#6f8a5c');
  const blanco = new Color('#fffdf6');
  for (let i = 0; i < 30; i++) {
    const fin = new Vector3((rand() - 0.5) * 0.62, 0.35 + rand() * 0.42, (rand() - 0.5) * 0.62);
    if (i % 2 === 0) {
      const largo = fin.length();
      const t = new CylinderGeometry(0.004, 0.006, largo, 3);
      t.translate(0, largo / 2, 0);
      t.applyQuaternion(new Quaternion().setFromUnitVectors(ARRIBA, fin.clone().normalize()));
      partes.push(pintar(t, tallo));
    }
    partes.push(bolita(0.026 + rand() * 0.016, blanco, fin.x, fin.y, fin.z));
  }
  return unir(partes);
}

const VARIANTES = 3;

export function follaje(tipo: TipoFollaje, variante: number): BufferGeometry {
  const clave = `${tipo}:${variante % VARIANTES}`;
  let geo = cache.get(clave);
  if (!geo) {
    const rand = azar(1000 + (variante % VARIANTES) * 13 + tipo.length);
    geo =
      tipo === 'eucalipto'
        ? ramaConHojas(rand, { largo: 0.2, ancho: 0.2, copa: 0.3 }, '#7d9c8a', 13, 1.15)
        : tipo === 'helecho'
          ? ramaConHojas(rand, { largo: 0.3, ancho: 0.08, copa: 0.5, curva: 0.2, punta: 'aguda' }, '#3f6e43', 18, 1.2)
          : nubeDePaniculata(rand);
    geo.userData.compartida = true;
    cache.set(clave, geo);
  }
  return geo;
}
