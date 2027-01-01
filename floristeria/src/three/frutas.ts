/**
 * Frutas procedurales, con color por vértice, y la forma de apilarlas sin que se atraviesen.
 * Cada tipo se construye una vez y se comparte entre todos los arreglos.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  LatheGeometry,
  Quaternion,
  SphereGeometry,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { TipoFruta } from '../domain/tipos';
import { AUREO, azar, matiz, petalo, pintar, unir } from './flores';

const ARRIBA = new Vector3(0, 1, 0);
const TALLO = new Color('#6b5234');
const HOJA = new Color('#4f8a3c');

/** Colorea cada vértice según su posición. */
function colorear(geo: BufferGeometry, tono: (p: Vector3) => Color): BufferGeometry {
  const pos = geo.getAttribute('position');
  const datos = new Float32Array(pos.count * 3);
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) tono(p.fromBufferAttribute(pos, i)).toArray(datos, i * 3);
  geo.setAttribute('color', new BufferAttribute(datos, 3));
  geo.deleteAttribute('uv');
  return geo;
}

const torneado = (perfil: ReadonlyArray<readonly [number, number]>, lados = 22): BufferGeometry =>
  new LatheGeometry(perfil.map(([x, y]) => new Vector2(x, y)), lados);

function cabito(y: number, largo = 0.1): BufferGeometry {
  const t = new CylinderGeometry(0.012, 0.016, largo, 5);
  t.translate(0.01, y + largo / 2, 0);
  return pintar(t, TALLO);
}

function hojita(y: number, giro: number, escala = 1): BufferGeometry {
  const g = petalo({ largo: 0.2, ancho: 0.11, copa: 0.5, curva: 0.25, punta: 'aguda' }, matiz(HOJA, -0.08), HOJA, 1, 4, 5);
  g.scale(escala, escala, escala);
  g.rotateZ(-1.15);
  g.rotateY(giro);
  g.translate(0, y, 0);
  return g;
}

function esfera(radio: number, x: number, y: number, z: number, color: Color, detalle = 12): BufferGeometry {
  const g = new SphereGeometry(radio, detalle, Math.max(6, detalle - 3));
  g.translate(x, y, z);
  return pintar(g, color);
}

function manzana(piel: string, brillo: string): BufferGeometry {
  const base = new Color(piel);
  const claro = new Color(brillo);
  const cuerpo = torneado([
    [0.01, -0.2], [0.09, -0.235], [0.2, -0.17], [0.265, -0.02], [0.255, 0.11], [0.18, 0.21], [0.08, 0.215], [0.01, 0.17],
  ]);
  const c = new Color();
  colorear(cuerpo, (p) => {
    const mezcla = Math.max(0, Math.sin(Math.atan2(p.z, p.x) * 2 + p.y * 5)) * 0.55;
    return c.lerpColors(base, claro, mezcla);
  });
  return unir([cuerpo, cabito(0.17), hojita(0.22, 0.8, 0.8)]);
}

function pera(): BufferGeometry {
  const base = new Color('#c7c24a');
  const rubor = new Color('#d98a3d');
  const c = new Color();
  const cuerpo = torneado([
    [0.01, -0.25], [0.15, -0.235], [0.235, -0.12], [0.215, 0.02], [0.13, 0.12], [0.1, 0.22], [0.075, 0.28], [0.01, 0.3],
  ]);
  colorear(cuerpo, (p) => c.lerpColors(base, rubor, Math.max(0, p.x * 2.2) * Math.max(0, 0.6 - p.y)));
  return unir([cuerpo, cabito(0.29, 0.11)]);
}

function citrico(radio: number, color: string): BufferGeometry {
  const g = new SphereGeometry(radio, 24, 18);
  const pos = g.getAttribute('position');
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    // Poros de la cáscara.
    p.multiplyScalar(1 + Math.sin(p.x * 95) * Math.sin(p.y * 95) * Math.sin(p.z * 95) * 0.025);
    pos.setXYZ(i, p.x, p.y * 0.94, p.z);
  }
  g.computeVertexNormals();
  const base = new Color(color);
  const c = new Color();
  colorear(g, (v) => c.copy(base).offsetHSL(0, 0, v.y * 0.09));
  return unir([g, esfera(0.028, 0, radio * 0.93, 0, new Color('#5b7a2c'), 8), hojita(radio * 0.94, 2.2, 0.7)]);
}

/** Tubo que se adelgaza en las puntas. */
function unBanano(curva: CatmullRomCurve3): BufferGeometry {
  const tramos = 22;
  const lados = 9;
  const radio = 0.105;
  const g = new TubeGeometry(curva, tramos, radio, lados);
  const pos = g.getAttribute('position');
  const colores = new Float32Array(pos.count * 3);
  const amarillo = new Color('#f4cf3a');
  const punta = new Color('#6e5a1e');
  const verde = new Color('#b8bd3d');
  const p = new Vector3();
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (lados + 1)) / tramos;
    const centro = curva.getPointAt(t);
    const grosor = Math.max(0.16, Math.sin(Math.PI * (0.06 + t * 0.9)) ** 0.55);
    p.fromBufferAttribute(pos, i).sub(centro).multiplyScalar(grosor).add(centro);
    pos.setXYZ(i, p.x, p.y, p.z);
    c.copy(amarillo);
    if (t < 0.16) c.lerp(verde, 1 - t / 0.16);
    if (t > 0.92) c.lerp(punta, (t - 0.92) / 0.08);
    c.toArray(colores, i * 3);
  }
  g.setAttribute('color', new BufferAttribute(colores, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Mano de tres bananos unidos por la corona. */
function banano(): BufferGeometry {
  const partes = [-1, 0, 1].map((i) =>
    unBanano(
      new CatmullRomCurve3([
        new Vector3(-0.46, 0.08, 0),
        new Vector3(-0.22, -0.07 - Math.abs(i) * 0.015, i * 0.14),
        new Vector3(0.14, -0.05, i * 0.22),
        new Vector3(0.44, 0.17 + i * 0.02, i * 0.25),
      ]),
    ),
  );
  partes.push(esfera(0.07, -0.47, 0.085, 0, new Color('#7d7a2c'), 8));
  return unir(partes);
}

function uvas(color: string): BufferGeometry {
  const rand = azar(color.length * 31 + color.charCodeAt(1));
  const base = new Color(color);
  const partes: BufferGeometry[] = [cabito(0.24, 0.12), hojita(0.27, 0.3, 1.5)];
  const pisos = [1, 5, 8, 9, 7, 5, 3, 1];
  pisos.forEach((cuantas, piso) => {
    const y = 0.24 - piso * 0.078;
    const r = cuantas === 1 ? 0 : 0.035 + cuantas * 0.017;
    for (let i = 0; i < cuantas; i++) {
      const a = (i / cuantas) * Math.PI * 2 + piso * 0.9;
      partes.push(esfera(0.062 + rand() * 0.008, Math.cos(a) * r, y + rand() * 0.02, Math.sin(a) * r, matiz(base, (rand() - 0.5) * 0.1), 10));
    }
  });
  return unir(partes);
}

function fresa(conChocolate: boolean): BufferGeometry {
  const cuerpo = torneado(
    [[0.01, -0.19], [0.06, -0.165], [0.12, -0.07], [0.15, 0.03], [0.135, 0.1], [0.075, 0.135], [0.01, 0.13]],
    20,
  );
  const rojo = new Color('#d0172f');
  const cacao = new Color('#3f2114');
  const c = new Color();
  colorear(cuerpo, (p) => {
    const banado = conChocolate && p.y < 0.05 + Math.sin(Math.atan2(p.z, p.x) * 3) * 0.018;
    return banado ? cacao : c.copy(rojo).offsetHSL(0, 0, p.y * 0.12);
  });
  const partes: BufferGeometry[] = [cuerpo, cabito(0.13, 0.07)];
  for (let i = 0; i < 6; i++) {
    const g = petalo({ largo: 0.12, ancho: 0.06, copa: 0.3, curva: 0.2, punta: 'aguda' }, matiz(HOJA, -0.1), HOJA, i, 3, 4);
    g.rotateZ(-1.4);
    g.rotateY((i / 6) * Math.PI * 2);
    g.translate(0, 0.132, 0);
    partes.push(g);
  }
  if (!conChocolate) {
    const semilla = new Color('#f0d06a');
    for (let i = 0; i < 38; i++) {
      const y = 0.09 - (i / 38) * 0.25;
      const radio = y > 0.03 ? 0.148 - (y - 0.03) * 0.55 : 0.15 - (0.03 - y) ** 1.25 * 0.72;
      const a = i * AUREO;
      partes.push(esfera(0.0085, Math.cos(a) * radio, y, Math.sin(a) * radio, semilla, 5));
    }
  } else {
    // Hilos de chocolate blanco.
    for (let k = 0; k < 3; k++) {
      const y = -0.04 - k * 0.04;
      const r = 0.148 - (0.03 - y) ** 1.25 * 0.72;
      const puntos = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return new Vector3(Math.cos(a) * r, y + Math.sin(a * 2 + k) * 0.016, Math.sin(a) * r);
      });
      partes.push(pintar(new TubeGeometry(new CatmullRomCurve3(puntos), 36, 0.006, 4), new Color('#fbf0dc')));
    }
  }
  return unir(partes);
}

function pina(): BufferGeometry {
  const silueta = [[0.01, -0.46], [0.19, -0.45], [0.29, -0.32], [0.32, -0.05], [0.29, 0.22], [0.19, 0.38], [0.06, 0.43], [0.01, 0.43]] as const;
  // Muchas filas: con pocas, los rombos de la cáscara no alcanzan a dibujarse.
  const cuerpo = new LatheGeometry(new SplineCurve(silueta.map(([x, y]) => new Vector2(x, y))).getPoints(46), 60);
  const ambar = new Color('#d89a25');
  const surco = new Color('#7a5a1c');
  const c = new Color();
  // Rombos de la cáscara: dos familias de espirales cruzadas.
  const rombo = (p: Vector3): number => {
    const a = Math.atan2(p.z, p.x);
    return Math.abs(Math.sin(a * 4 + p.y * 13)) * Math.abs(Math.sin(a * 4 - p.y * 13));
  };
  const pos = cuerpo.getAttribute('position');
  const p = new Vector3();
  const relieve: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const valor = rombo(p);
    relieve.push(valor);
    const k = 1 + valor * 0.13;
    pos.setXYZ(i, p.x * k, p.y, p.z * k);
  }
  cuerpo.computeVertexNormals();
  let n = 0;
  colorear(cuerpo, () => c.lerpColors(surco, ambar, Math.min(1, relieve[n++]! * 2.4)));

  const partes: BufferGeometry[] = [cuerpo];
  const penacho = new Color('#3f7a3a');
  const q = new Quaternion();
  for (let i = 0; i < 17; i++) {
    const t = i / 17;
    const hoja = petalo({ largo: 0.48 - t * 0.14, ancho: 0.12, copa: 0.9, curva: 0.22, punta: 'aguda' }, matiz(penacho, -0.1), matiz(penacho, 0.08 * t), i, 4, 6);
    const a = i * AUREO;
    const abertura = 0.9 - t * 0.75;
    hoja.rotateY(Math.PI / 2 - a);
    q.setFromUnitVectors(ARRIBA, new Vector3(Math.cos(a) * abertura, 1, Math.sin(a) * abertura).normalize());
    hoja.applyQuaternion(q);
    hoja.translate(Math.cos(a) * 0.04, 0.4 + t * 0.06, Math.sin(a) * 0.04);
    partes.push(hoja);
  }
  return unir(partes);
}

function mango(): BufferGeometry {
  const g = new SphereGeometry(0.24, 24, 18);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setXYZ(i, x * 1.3 + y * y * 0.4, y * 0.92 - x * x * 0.25, pos.getZ(i) * 0.8);
  }
  g.computeVertexNormals();
  const amarillo = new Color('#f2b62c');
  const rojo = new Color('#c4432b');
  const verde = new Color('#8f9a35');
  const c = new Color();
  colorear(g, (p) => {
    c.lerpColors(amarillo, rojo, Math.min(1, Math.max(0, p.y * 3.2 + 0.25)));
    return c.lerp(verde, Math.max(0, -p.x * 2.2 - 0.25));
  });
  return unir([g, cabito(0.16, 0.08)]);
}

/** Medio kiwi con la cara cortada hacia arriba. */
function kiwi(): BufferGeometry {
  const piel = new SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  piel.scale(1, 1.25, 1);
  pintar(piel, new Color('#8a6a3c'));
  const disco = (radio: number, y: number, color: string) => {
    const d = new CylinderGeometry(radio, radio, 0.012, 24);
    d.translate(0, y, 0);
    return pintar(d, new Color(color));
  };
  const partes = [piel, disco(0.168, 0, '#6f9c2c'), disco(0.13, 0.006, '#9cc63c'), disco(0.045, 0.012, '#eef0c8')];
  const semilla = new Color('#1d1a12');
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    partes.push(esfera(0.01, Math.cos(a) * 0.072, 0.014, Math.sin(a) * 0.072, semilla, 5));
  }
  return unir(partes);
}

const CONSTRUIR: Readonly<Record<TipoFruta, () => BufferGeometry>> = {
  manzana: () => manzana('#b3121f', '#e8a13a'),
  'manzana-verde': () => manzana('#86b32d', '#cbd653'),
  pera,
  banano,
  naranja: () => citrico(0.245, '#f28a12'),
  mandarina: () => citrico(0.18, '#f7760e'),
  uvas: () => uvas('#5b2c6f'),
  'uvas-verdes': () => uvas('#a6c24a'),
  fresa: () => fresa(false),
  'fresa-chocolate': () => fresa(true),
  pina,
  mango,
  kiwi,
};

const cache = new Map<TipoFruta, BufferGeometry>();

/** Geometría compartida: no se debe liberar. */
export function fruta(tipo: TipoFruta): BufferGeometry {
  let geo = cache.get(tipo);
  if (!geo) {
    geo = CONSTRUIR[tipo]();
    geo.userData.compartida = true;
    cache.set(tipo, geo);
  }
  return geo;
}

/** Espacio que ocupa cada una al apilarlas. */
export const BULTO: Readonly<Record<TipoFruta, number>> = {
  manzana: 0.245,
  'manzana-verde': 0.245,
  pera: 0.23,
  banano: 0.34,
  naranja: 0.24,
  mandarina: 0.18,
  uvas: 0.22,
  'uvas-verdes': 0.22,
  fresa: 0.15,
  'fresa-chocolate': 0.15,
  pina: 0.36,
  mango: 0.25,
  kiwi: 0.17,
};

export interface Sitio {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
}

interface Zona {
  readonly cx: number;
  readonly cz: number;
  readonly ancho: number; // semieje en x
  readonly fondo: number; // semieje en z
  readonly suelo: number;
}

/**
 * Deja caer cada pieza en el punto más bajo de la zona, apoyándose en las que ya están.
 * `ocupados` son esferas que hay que respetar; se agregan las nuevas.
 */
export function apilar(radios: readonly number[], zona: Zona, ocupados: Sitio[], rand: () => number): Sitio[] {
  return radios.map((r) => {
    let mejor: Sitio | null = null;
    let puntaje = Infinity;
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand());
      const x = zona.cx + Math.cos(a) * d * Math.max(0, zona.ancho - r * 0.8);
      const z = zona.cz + Math.sin(a) * d * Math.max(0, zona.fondo - r * 0.8);
      let y = zona.suelo + r;
      for (const o of ocupados) {
        const plano = Math.hypot(x - o.x, z - o.z);
        const junto = (r + o.r) * 0.92;
        if (plano < junto) y = Math.max(y, o.y + Math.sqrt(junto ** 2 - plano ** 2) * 0.85);
      }
      // Lo más bajo primero; a igual altura, hacia el frente.
      const valor = y - (z - zona.cz) * 0.12;
      if (valor < puntaje) {
        puntaje = valor;
        mejor = { x, y, z, r };
      }
    }
    ocupados.push(mejor!);
    return mejor!;
  });
}
