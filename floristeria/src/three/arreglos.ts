/** Convierte la descripción de un arreglo en una composición 3D. */
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  BoxGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Arreglo3D, TipoFlor, TipoFruta } from '../domain/tipos';
import { liso, MATERIAL } from './estudio';
import { AUREO, azar, cabeza, follaje, matiz, pintar, TAMANO, unir } from './flores';
import { apilar, BULTO, fruta, type Sitio } from './frutas';

const ARRIBA = new Vector3(0, 1, 0);
const TALLO = new Color('#4c7a3f');

interface Flor {
  readonly tipo: TipoFlor;
  readonly color: string;
}

export interface Arreglo {
  readonly grupo: Group;
  /** Cabezas florales, para animar su aparición. */
  readonly cabezas: readonly Mesh[];
}

function listar(spec: Arreglo3D, rand: () => number): Flor[] {
  const flores = spec.flores.flatMap((g) =>
    Array.from({ length: g.cantidad }, () => ({ tipo: g.tipo, color: g.color })),
  );
  for (let i = flores.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [flores[i], flores[j]] = [flores[j]!, flores[i]!];
  }
  return flores;
}

function ponerCabeza(flor: Flor, posicion: Vector3, normal: Vector3, escala: number, giro: number): Mesh {
  const malla = new Mesh(cabeza(flor.tipo, flor.color), MATERIAL.flor);
  malla.position.copy(posicion);
  malla.quaternion
    .setFromUnitVectors(ARRIBA, normal.clone().normalize())
    .multiply(new Quaternion().setFromAxisAngle(ARRIBA, giro));
  malla.scale.setScalar(escala);
  malla.userData.escala = escala;
  malla.userData.flor = flor;
  return malla;
}

interface Cupula {
  readonly mallas: Mesh[];
  readonly radio: number;
}

/** Reparte las cabezas en una cúpula con espiral áurea. */
function cupula(flores: Flor[], rand: () => number, baseY: number, bombeo: number): Cupula {
  const n = flores.length;
  const radio = Math.max(0.35, Math.sqrt(flores.reduce((s, f) => s + TAMANO[f.tipo] ** 2, 0)) * 0.72);
  const mallas = flores.map((flor, i) => {
    const r = n === 1 ? 0 : radio * Math.sqrt((i + 0.35) / n);
    const a = i * AUREO;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = baseY + radio * bombeo * (1 - (r / radio) ** 2) + (rand() - 0.5) * 0.14;
    const normal = new Vector3(x * 1.15, radio * 1.05, z * 1.15 + radio * 0.18);
    return ponerCabeza(flor, new Vector3(x, y, z), normal, 0.94 + rand() * 0.14, rand() * Math.PI * 2);
  });
  return { mallas, radio };
}

function tallos(mallas: Mesh[], cuello: Vector3): Mesh {
  // Con el ramo vacío no hay tallos que unir (unir una lista vacía revienta la página).
  if (mallas.length === 0) return new Mesh(new BufferGeometry(), MATERIAL.hoja);
  const partes = mallas.map((m) => {
    const fin = m.position.clone().addScaledVector(new Vector3(0, 1, 0).applyQuaternion(m.quaternion), -0.08);
    const medio = new Vector3(fin.x * 0.22, cuello.y + (fin.y - cuello.y) * 0.62, fin.z * 0.22);
    return pintar(new TubeGeometry(new CatmullRomCurve3([cuello, medio, fin]), 10, 0.024, 5), TALLO);
  });
  return new Mesh(unir(partes), MATERIAL.hoja);
}

function cabos(rand: () => number, desde: number, hasta: number, apertura: number): Mesh {
  const partes = Array.from({ length: 11 }, (_, i) => {
    const a = i * AUREO;
    const r = apertura * Math.sqrt((i + 0.5) / 11);
    const curva = new CatmullRomCurve3([
      new Vector3(Math.cos(a) * 0.04, desde, Math.sin(a) * 0.04),
      new Vector3(Math.cos(a) * r, hasta + rand() * 0.14, Math.sin(a) * r),
    ]);
    return pintar(new TubeGeometry(curva, 2, 0.026, 5), matiz(TALLO, (rand() - 0.5) * 0.1));
  });
  return new Mesh(unir(partes), MATERIAL.hoja);
}

/** Corona de ramas alrededor de la cúpula. */
function follajeAlrededor(grupo: Group, spec: Arreglo3D, radio: number, baseY: number, cantidad: number): void {
  const ramas = spec.follaje.filter((t) => t !== 'paniculata');
  const conNube = spec.follaje.includes('paniculata');
  for (let i = 0; i < cantidad; i++) {
    const a = (i / cantidad) * Math.PI * 2 + 0.4;
    const tipo = ramas[i % Math.max(1, ramas.length)];
    if (tipo) {
      const rama = new Mesh(follaje(tipo, i), MATERIAL.hoja);
      rama.userData.follaje = tipo;
      rama.position.set(Math.cos(a) * radio * 0.42, baseY - 0.38, Math.sin(a) * radio * 0.42);
      rama.quaternion.setFromUnitVectors(ARRIBA, new Vector3(Math.cos(a), 0.55 + (i % 2) * 0.3, Math.sin(a)).normalize());
      rama.scale.setScalar(Math.min(1.15, 0.55 + radio * 0.42));
      grupo.add(rama);
    }
    if (conNube && i % 2 === 0) {
      const nube = new Mesh(follaje('paniculata', i), MATERIAL.flor);
      nube.userData.follaje = 'paniculata';
      const dir = new Vector3(Math.cos(a + 0.4), 0.9, Math.sin(a + 0.4)).normalize();
      nube.position.set(Math.cos(a + 0.4) * radio * 0.62, baseY - 0.22, Math.sin(a + 0.4) * radio * 0.62);
      nube.quaternion.setFromUnitVectors(ARRIBA, dir);
      grupo.add(nube);
    }
  }
}

/** Anota de qué es una envoltura, para poder ponerle el grano de una foto. */
function envuelta(malla: Mesh, material: 'papel' | 'mimbre', color: string): Mesh {
  malla.userData.envoltura = { material, color };
  return malla;
}

/** Papel del ramo: cono abierto con el borde ondulado y más bajo al frente. */
function papel(color: string, yCuello: number, yBoca: number, boca: number, fase: number, escala: number): Mesh {
  const seg = 56;
  const alto = 14;
  const posiciones: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= alto; j++) {
    const t = j / alto;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const pliegue = 1 + 0.07 * Math.sin(a * 7 + fase) * t;
      const frente = Math.max(0, Math.cos(a - Math.PI / 2)); // +Z
      const borde = 0.22 * Math.abs(Math.sin(a * 2.5 + fase)) - 0.55 * frente ** 2;
      const r = (0.17 + (boca - 0.17) * t ** 0.82) * pliegue * escala;
      const y = yCuello - 0.34 * (1 - t) * (1 - t) + (yBoca + borde - yCuello) * t;
      posiciones.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push((i / seg) * 3, t * 1.5);
    }
  }
  for (let j = 0; j < alto; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i;
      const b = a + seg + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setIndex(indices);
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return envuelta(new Mesh(geo, liso(color, 0.86)), 'papel', color);
}

/** Listón plano que sigue una curva, con un leve giro para que brille como satín. */
function liston(curva: CatmullRomCurve3, ancho: number, material: Material): Mesh {
  const pasos = 28;
  const posiciones: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const p = curva.getPoint(t);
    const giro = Math.sin(t * Math.PI * 2.4) * 0.7;
    const lado = new Vector3(Math.cos(giro), 0, Math.sin(giro)).multiplyScalar((ancho / 2) * (1 - t * 0.15));
    posiciones.push(p.x - lado.x, p.y, p.z - lado.z, p.x + lado.x, p.y, p.z + lado.z);
    if (i < pasos) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new Mesh(geo, material);
}

function cinta(color: string, y: number, radio: number, largo: number): Group {
  const g = new Group();
  const material = liso(color, 0.35, 0.12);
  const banda = new Mesh(new CylinderGeometry(radio, radio * 0.96, 0.16, 28, 1, true), material);
  banda.position.y = y;
  g.add(banda);
  for (const lado of [-1, 1]) {
    const lazo = new Mesh(new TorusGeometry(0.16, 0.04, 8, 28), material);
    lazo.scale.set(1.15, 0.62, 0.5);
    lazo.position.set(lado * 0.17, y + 0.02, radio + 0.04);
    lazo.rotation.z = lado * 0.4;
    g.add(lazo);
    const cola = new CatmullRomCurve3([
      new Vector3(lado * 0.02, y, radio + 0.05),
      new Vector3(lado * 0.16, y - largo * 0.45, radio + 0.16),
      new Vector3(lado * 0.28, y - largo, radio + 0.06),
    ]);
    g.add(liston(cola, 0.1, material));
  }
  const nudo = new Mesh(new SphereGeometry(0.07, 12, 10), material);
  nudo.position.set(0, y, radio + 0.05);
  g.add(nudo);
  return g;
}

function torno(puntos: ReadonlyArray<readonly [number, number]>, material: Material, segmentos = 48): Mesh {
  return new Mesh(new LatheGeometry(puntos.map(([x, y]) => new Vector2(x, y)), segmentos), material);
}

function tejido(color: string): MeshStandardMaterial {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const g = lienzo.getContext('2d');
  if (g) {
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 64);
    for (let fila = 0; fila < 4; fila++) {
      for (let col = 0; col < 4; col++) {
        g.fillStyle = (fila + col) % 2 ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.16)';
        g.fillRect(col * 16 + 1, fila * 16 + 1, 14, 14);
      }
    }
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.wrapS = textura.wrapT = RepeatWrapping;
  textura.repeat.set(12, 4);
  return new MeshStandardMaterial({ map: textura, roughness: 0.9, side: DoubleSide });
}

function palo(a: Vector3, b: Vector3, radio: number, material: Material): Mesh {
  const dir = b.clone().sub(a);
  const m = new Mesh(new CylinderGeometry(radio, radio, dir.length(), 8), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(ARRIBA, dir.normalize());
  return m;
}

function listarFrutas(spec: Arreglo3D): TipoFruta[] {
  return (spec.frutas ?? []).flatMap((g) => Array.from({ length: g.cantidad }, () => g.tipo));
}

function ponerFruta(tipo: TipoFruta, posicion: Vector3, giro: number, inclinacion = 0, escala = 1, ladeo = inclinacion * 0.6): Mesh {
  const malla = new Mesh(fruta(tipo), MATERIAL.fruta);
  malla.position.copy(posicion);
  malla.rotation.set(inclinacion, giro, ladeo, 'YXZ');
  malla.scale.setScalar(escala);
  malla.userData.escala = escala;
  return malla;
}

const esFresa = (tipo: TipoFruta): boolean => tipo === 'fresa' || tipo === 'fresa-chocolate';

/** Las fresas van recostadas, con la punta (y el chocolate) hacia arriba y al frente. */
function ponerFresa(tipo: TipoFruta, posicion: Vector3, rand: () => number): Mesh {
  return ponerFruta(tipo, posicion, (rand() - 0.5) * 0.9, -2.1 + (rand() - 0.5) * 0.4, 1.28 + rand() * 0.1, (rand() - 0.5) * 0.7);
}

/** Ramillete compacto que acompaña a las frutas. */
function ramillete(grupo: Group, spec: Arreglo3D, flores: Flor[], rand: () => number, centro: Vector3, escala: number): Mesh[] {
  const ramo = new Group();
  const { mallas, radio } = cupula(flores, rand, 0, 0.6);
  ramo.add(...mallas);
  follajeAlrededor(ramo, spec, radio, 0.04, 7);
  ramo.position.copy(centro);
  ramo.scale.setScalar(escala); // acompaña a la fruta sin taparla
  grupo.add(ramo);
  return mallas;
}

/** Paja de relleno que asoma en el fondo de cestas y cajas. */
function paja(rand: () => number, ancho: number, fondo: number, y: number): Mesh {
  const color = new Color('#d9b878');
  const partes = Array.from({ length: 150 }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 0.94;
    const inicio = new Vector3(Math.cos(a) * d * ancho, y + rand() * 0.06, Math.sin(a) * d * fondo);
    const giro = rand() * Math.PI * 2;
    const fin = inicio.clone().add(new Vector3(Math.cos(giro) * 0.2, rand() * 0.1, Math.sin(giro) * 0.2));
    const medio = inicio.clone().lerp(fin, 0.5).add(new Vector3((rand() - 0.5) * 0.1, 0.07, (rand() - 0.5) * 0.1));
    return pintar(new TubeGeometry(new CatmullRomCurve3([inicio, medio, fin]), 5, 0.009, 3), matiz(color, (rand() - 0.5) * 0.18));
  });
  return new Mesh(unir(partes), MATERIAL.hoja);
}

type Constructor = (grupo: Group, spec: Arreglo3D, flores: Flor[], rand: () => number) => Mesh[];

function enRecipiente(
  grupo: Group,
  spec: Arreglo3D,
  flores: Flor[],
  rand: () => number,
  baseY: number,
  bombeo: number,
): Cupula {
  const c = cupula(flores, rand, baseY, bombeo);
  if (c.mallas.length > 0) grupo.add(...c.mallas);
  follajeAlrededor(grupo, spec, c.radio, baseY, Math.min(14, 7 + Math.floor(flores.length / 3)));
  return c;
}

const CONSTRUIR: Readonly<Record<Arreglo3D['formato'], Constructor>> = {
  ramo: (grupo, spec, flores, rand) => {
    const { mallas, radio } = enRecipiente(grupo, spec, flores, rand, 0.72, 0.55);
    grupo.add(tallos(mallas, new Vector3(0, -0.62, 0)), cabos(rand, -0.6, -1.5, 0.34));
    const boca = radio * 0.98 + 0.2;
    grupo.add(
      papel(spec.papel, -0.62, 0.55, boca, 0.4, 1),
      papel(`#${matiz(spec.papel, 0.1).getHexString()}`, -0.62, 0.68, boca * 0.9, 2.3, 0.97),
      cinta(spec.cinta, -0.6, 0.22, 0.85),
    );
    return mallas;
  },
  florero: (grupo, spec, flores, rand) => {
    const { mallas } = enRecipiente(grupo, spec, flores, rand, 1.08, 0.55);
    grupo.add(tallos(mallas, new Vector3(0, 0.25, 0)), cabos(rand, 0.28, -0.95, 0.36));
    const perfil: Array<[number, number]> = [
      [0.01, -1.1], [0.44, -1.09], [0.62, -0.8], [0.6, -0.4], [0.4, 0.05], [0.33, 0.28], [0.42, 0.48],
    ];
    grupo.add(torno(perfil, MATERIAL.vidrio), torno([[0.01, -1.06], [0.42, -1.04], [0.57, -0.8], [0.55, -0.4], [0.01, -0.4]], MATERIAL.agua));
    const lazo = cinta(spec.cinta, 0.24, 0.36, 0.55);
    grupo.add(lazo);
    return mallas;
  },
  caja: (grupo, spec, flores, rand) => {
    const { mallas, radio } = enRecipiente(grupo, spec, flores, rand, 0.28, 0.32);
    const r = radio * 0.93 + 0.16;
    const material = liso(spec.papel, 0.55);
    const cuerpo = new Mesh(new CylinderGeometry(r, r, 0.95, 48, 1, true), material);
    cuerpo.position.y = -0.32;
    const fondo = new Mesh(new CylinderGeometry(r, r, 0.05, 48), material);
    fondo.position.y = -0.8;
    const borde = new Mesh(new TorusGeometry(r, 0.035, 8, 60), MATERIAL.oro);
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.15;
    const tapa = new Mesh(new CylinderGeometry(r * 1.03, r * 1.03, 0.14, 48), material);
    tapa.position.set(r * 0.95, -0.35, -r * 0.75);
    tapa.rotation.set(0.25, 0, 1.25);
    for (const parte of [cuerpo, fondo, tapa]) envuelta(parte, 'papel', spec.papel);
    grupo.add(cuerpo, fondo, borde, tapa, cinta(spec.cinta, -0.35, r + 0.005, 0.4));
    return mallas;
  },
  canasta: (grupo, spec, flores, rand) => {
    const { mallas, radio } = enRecipiente(grupo, spec, flores, rand, 0.25, 0.4);
    const r = radio * 0.92 + 0.16;
    grupo.add(envuelta(torno([[0.01, -0.85], [r * 0.72, -0.84], [r * 0.9, -0.4], [r, 0.12]], tejido(spec.papel)), 'mimbre', spec.papel));
    const material = liso(`#${matiz(spec.papel, -0.08).getHexString()}`, 0.9);
    const borde = new Mesh(new TorusGeometry(r, 0.07, 10, 60), material);
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.12;
    const asa = new Mesh(new TorusGeometry(r, 0.055, 10, 48, Math.PI), material);
    asa.position.set(0, 0.12, -r * 0.1);
    asa.scale.y = 1.55;
    const tinte = `#${matiz(spec.papel, -0.08).getHexString()}`;
    for (const parte of [borde, asa]) envuelta(parte, 'mimbre', tinte);
    grupo.add(borde, asa, cinta(spec.cinta, 0.02, r * 0.97, 0.5));
    return mallas;
  },
  'cesta-frutal': (grupo, spec, flores, rand) => {
    const R = 1.42;
    const FONDO = 0.72; // la cesta es ovalada
    const cesta = new Group();
    const borde = liso(`#${matiz(spec.papel, -0.08).getHexString()}`, 0.9);
    const aro = new Mesh(new TorusGeometry(R, 0.085, 10, 72), borde);
    aro.rotation.x = Math.PI / 2;
    const asa = new Mesh(new TorusGeometry(R, 0.07, 10, 60, Math.PI), borde);
    asa.scale.set(1, 1.38, 1);
    cesta.add(
      torno([[0.01, -0.72], [R * 0.72, -0.71], [R * 0.9, -0.42], [R, 0]], tejido(spec.papel), 64),
      aro,
    );
    cesta.scale.z = FONDO;
    asa.position.z = -0.08;
    grupo.add(cesta, asa, paja(rand, R * 0.96, R * FONDO * 0.96, -0.12));

    const flor = ramillete(grupo, spec, flores, rand, new Vector3(-0.72, 0.5, -0.5), 0.58);
    const ocupados: Sitio[] = [{ x: -0.72, y: 0.3, z: -0.5, r: 0.38 }];

    const lista = listarFrutas(spec);
    const piezas: Mesh[] = [];
    let sueltas = lista;
    if (lista.includes('pina')) {
      const pina = ponerFruta('pina', new Vector3(0.48, 0.48, -0.44), 0.4, -0.06, 1.08);
      pina.rotation.z = -0.16;
      ocupados.push({ x: 0.48, y: 0.32, z: -0.44, r: 0.38 });
      piezas.push(pina);
      sueltas = sueltas.filter((t) => t !== 'pina');
    }
    const grandes = sueltas.filter((t) => t !== 'banano').sort((a, b) => BULTO[b] - BULTO[a]);
    const radios = grandes.map((t) => BULTO[t] * (esFresa(t) ? 1.15 : 1));
    const sitios = apilar(radios, { cx: 0.05, cz: 0.18, ancho: R * 0.98, fondo: R * FONDO * 0.84, suelo: -0.08 }, ocupados, rand);
    sitios.forEach((p, i) => {
      const tipo = grandes[i]!;
      const posicion = new Vector3(p.x, p.y, p.z);
      if (esFresa(tipo)) {
        piezas.push(ponerFresa(tipo, posicion, rand));
        return;
      }
      const acostada = tipo === 'uvas' || tipo === 'uvas-verdes' ? 0.75 : (rand() - 0.5) * 0.5;
      piezas.push(ponerFruta(tipo, posicion, rand() * Math.PI * 2, acostada, 0.96 + rand() * 0.08));
    });
    // Las manos de banano se apoyan encima de lo que ya hay.
    sueltas.filter((t) => t === 'banano').forEach((_, i) => {
      const x = 0.4 - i * 0.75;
      const z = 0.3 - i * 0.16;
      const apoyo = Math.max(0.1, ...sitios.filter((p) => Math.hypot(p.x - x, p.z - z) < 0.45).map((p) => p.y));
      piezas.push(ponerFruta('banano', new Vector3(x, apoyo + 0.2, z), -0.3 + i * 0.85, 0.22, 1.05));
    });

    const lazo = cinta(spec.cinta, -0.22, 0.2, 0.42);
    lazo.children[0]!.visible = false; // solo el moño, sin la banda redonda
    lazo.position.z = R * FONDO - 0.24;
    grupo.add(...piezas, lazo);
    return [...flor, ...piezas];
  },
  'caja-frutal': (grupo, spec, flores, rand) => {
    const ANCHO = 1.35;
    const FONDO = 0.92;
    const material = liso(spec.papel, 0.55);
    const tabla = (w: number, h: number, d: number, x: number, y: number, z: number, m: Material = material) => {
      const t = new Mesh(new BoxGeometry(w, h, d), m);
      t.position.set(x, y, z);
      grupo.add(t);
    };
    tabla(ANCHO * 2, 0.06, FONDO * 2, 0, -0.42, 0);
    for (const lado of [-1, 1]) {
      tabla(0.07, 0.46, FONDO * 2, lado * ANCHO, -0.2, 0);
      tabla(ANCHO * 2 + 0.07, 0.46, 0.07, 0, -0.2, lado * FONDO);
      tabla(ANCHO * 2 + 0.09, 0.03, 0.09, 0, 0.04, lado * FONDO, MATERIAL.oro);
      tabla(0.09, 0.03, FONDO * 2, lado * ANCHO, 0.04, 0, MATERIAL.oro);
    }
    const tapa = new Group();
    const plano = new Mesh(new BoxGeometry(ANCHO * 2 + 0.16, FONDO * 1.7, 0.08), material);
    plano.position.y = FONDO * 0.85;
    tapa.add(plano);
    tapa.position.set(0, -0.4, -FONDO - 0.14);
    tapa.rotation.x = -0.34;
    grupo.add(tapa, paja(rand, ANCHO * 0.96, FONDO * 0.94, -0.36));

    const flor = ramillete(grupo, spec, flores, rand, new Vector3(-0.86, -0.08, -0.22), 0.52);
    // Las grandes primero; las del mismo tamaño, mezcladas.
    const lista = listarFrutas(spec)
      .map((tipo) => ({ tipo, azar: rand() }))
      .sort((a, b) => BULTO[b.tipo] - BULTO[a.tipo] || a.azar - b.azar)
      .map((f) => f.tipo);
    const radios = lista.map((t) => BULTO[t] * 1.18);
    const sitios = apilar(radios, { cx: 0.38, cz: 0.04, ancho: ANCHO * 0.75, fondo: FONDO * 0.96, suelo: -0.24 }, [], rand);
    const piezas = sitios.map((p, i) => {
      const tipo = lista[i]!;
      const posicion = new Vector3(p.x, p.y, p.z);
      if (esFresa(tipo)) return ponerFresa(tipo, posicion, rand);
      return ponerFruta(tipo, posicion, rand() * Math.PI * 2, (rand() - 0.5) * 0.4, 1.14 + rand() * 0.08);
    });
    const lazo = cinta(spec.cinta, -0.2, 0.2, 0.4);
    lazo.children[0]!.visible = false;
    lazo.position.z = FONDO - 0.18;
    grupo.add(...piezas, lazo);
    return [...flor, ...piezas];
  },
  centro: (grupo, spec, flores, rand) => {
    const { mallas, radio } = enRecipiente(grupo, spec, flores, rand, 0.12, 0.5);
    const r = radio * 0.8 + 0.1;
    grupo.add(torno([[0.01, -0.62], [r * 0.5, -0.6], [r * 0.38, -0.46], [r * 0.9, -0.22], [r, 0]], liso(spec.papel, 0.35)));
    const cera = liso('#fbf1dc', 0.6);
    const llama = new MeshBasicMaterial({ color: '#ffc46b' });
    for (const [x, alto] of [[-1, 0.95], [1, 0.72]] as const) {
      const px = x * (radio + 0.72);
      const vela = new Mesh(new CylinderGeometry(0.13, 0.13, alto, 20), cera);
      vela.position.set(px, -0.62 + alto / 2, 0.25);
      const fuego = new Mesh(new SphereGeometry(0.05, 10, 10), llama);
      fuego.scale.y = 2;
      fuego.position.set(px, -0.52 + alto, 0.25);
      const plato = new Mesh(new CylinderGeometry(0.22, 0.2, 0.05, 24), MATERIAL.oro);
      plato.position.set(px, -0.62, 0.25);
      grupo.add(vela, fuego, plato);
    }
    return mallas;
  },
  pedestal: (grupo, spec, flores, rand) => {
    const { mallas, radio } = enRecipiente(grupo, spec, flores, rand, 0.65, 0.8);
    grupo.add(tallos(mallas, new Vector3(0, -0.15, 0)));
    const piedra = liso(spec.papel, 0.8);
    grupo.add(
      torno([[0.01, -0.35], [0.4, -0.3], [radio * 0.55, 0], [radio * 0.62, 0.05]], MATERIAL.oro),
      torno([[0.01, -2.75], [0.78, -2.72], [0.78, -2.55], [0.36, -2.42], [0.28, -0.62], [0.52, -0.46], [0.52, -0.35], [0.01, -0.35]], piedra),
    );
    return mallas;
  },
  novia: (grupo, spec, flores, rand) => {
    const { mallas } = enRecipiente(grupo, spec, flores, rand, 0.55, 0.75);
    grupo.add(tallos(mallas, new Vector3(0, -0.35, 0)), cabos(rand, -0.9, -1.35, 0.2));
    const saten = liso(spec.cinta, 0.28, 0.15);
    const mango = new Mesh(new CylinderGeometry(0.2, 0.17, 0.75, 24), saten);
    mango.position.y = -0.62;
    grupo.add(mango);
    for (let i = -2; i <= 2; i++) {
      const curva = new CatmullRomCurve3([
        new Vector3(i * 0.07, -0.3, 0.2),
        new Vector3(i * 0.28 + 0.06, -1.2, 0.42),
        new Vector3(i * 0.22 - 0.08, -1.85 - Math.abs(i) * 0.1, 0.3),
        new Vector3(i * 0.4, -2.35 + Math.abs(i) * 0.12, 0.42),
      ]);
      grupo.add(liston(curva, 0.085, saten));
    }
    grupo.add(cinta(spec.cinta, -0.34, 0.22, 0.9));
    return mallas;
  },
  boutonniere: (grupo, spec, flores, rand) => {
    const flor = flores[0] ?? { tipo: 'rosa' as const, color: '#fff4ec' };
    const malla = ponerCabeza(flor, new Vector3(0, 0.35, 0.12), new Vector3(0, 0.6, 1), 1.35, rand() * 6);
    grupo.add(malla);
    spec.follaje.forEach((tipo, i) => {
      for (const lado of [-1, 1]) {
        const rama = new Mesh(follaje(tipo, i + lado + 1), MATERIAL.hoja);
        rama.position.set(0, -0.25, -0.12 - i * 0.05);
        rama.rotation.z = lado * (0.45 + i * 0.35);
        rama.scale.setScalar(tipo === 'paniculata' ? 1.1 : 0.95);
        grupo.add(rama);
      }
    });
    grupo.add(cabos(rand, -0.35, -1.25, 0.06));
    const envoltura = new Mesh(new CylinderGeometry(0.11, 0.09, 0.5, 20), liso(spec.cinta, 0.35, 0.1));
    envoltura.position.y = -0.55;
    const alfiler = palo(new Vector3(-0.42, -0.5, 0.16), new Vector3(0.4, -0.72, 0.16), 0.014, MATERIAL.oro);
    const perla = new Mesh(new SphereGeometry(0.06, 14, 12), liso('#fdf6ee', 0.15, 0.4));
    perla.position.set(-0.42, -0.5, 0.16);
    grupo.add(envoltura, alfiler, perla);
    return [malla];
  },
  corona: (grupo, spec, flores, rand) => {
    const R = 1.42;
    const mallas = flores.map((flor, i) => {
      const a = (i / flores.length) * Math.PI * 2;
      const r = R + (i % 2 ? 0.17 : -0.17) + (rand() - 0.5) * 0.08;
      const pos = new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.2 + rand() * 0.1);
      const normal = new Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 1);
      return ponerCabeza(flor, pos, normal, 0.86 + rand() * 0.12, rand() * 6);
    });
    grupo.add(...mallas);
    const tipo = spec.follaje[0] ?? 'helecho';
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const rama = new Mesh(follaje(tipo, i), MATERIAL.hoja);
      rama.position.set(Math.cos(a) * R, Math.sin(a) * R, -0.05);
      const tangente = new Vector3(-Math.sin(a), Math.cos(a), 0);
      const afuera = new Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar((i % 2 ? 1 : -1) * 0.7);
      rama.quaternion.setFromUnitVectors(ARRIBA, tangente.add(afuera).normalize());
      rama.scale.setScalar(0.62);
      grupo.add(rama);
    }
    grupo.add(new Mesh(new TorusGeometry(R, 0.17, 10, 72), liso('#2f4a2c', 0.9)));
    const madera = liso('#a77f55', 0.6);
    const cima = new Vector3(0, R + 0.25, -0.35);
    grupo.add(
      palo(cima, new Vector3(-1.25, -R - 1.25, 0.05), 0.05, madera),
      palo(cima, new Vector3(1.25, -R - 1.25, 0.05), 0.05, madera),
      palo(cima, new Vector3(0, -R - 1.1, -1.2), 0.05, madera),
    );
    const banda = liso(spec.cinta, 0.35, 0.1);
    for (const lado of [-1, 1]) {
      const curva = new CatmullRomCurve3([
        new Vector3(0, -R + 0.1, 0.62),
        new Vector3(lado * 0.4, -R - 0.45, 0.6),
        new Vector3(lado * 0.52, -R - 1.15, 0.45),
      ]);
      grupo.add(liston(curva, 0.26, banda));
    }
    const mono = cinta(spec.cinta, -R + 0.08, 0.5, 0.01);
    mono.children[0]!.visible = false;
    mono.position.z = 0.1;
    grupo.add(mono);
    return mallas;
  },
  tiara: (grupo, spec, flores, rand) => {
    const R = 1.15;
    const mallas = flores.map((flor, i) => {
      const a = (i / flores.length) * Math.PI * 2;
      const pos = new Vector3(Math.cos(a) * R, (rand() - 0.5) * 0.14, Math.sin(a) * R);
      const normal = new Vector3(Math.cos(a), 0.95, Math.sin(a));
      return ponerCabeza(flor, pos, normal, 0.52 + rand() * 0.2, rand() * 6);
    });
    grupo.add(...mallas);
    const hojas = spec.follaje.filter((t) => t !== 'paniculata');
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const tipo = i % 3 === 0 && spec.follaje.includes('paniculata') ? 'paniculata' : (hojas[0] ?? 'eucalipto');
      const rama = new Mesh(follaje(tipo, i), MATERIAL.hoja);
      rama.position.set(Math.cos(a) * R, -0.06, Math.sin(a) * R);
      const tangente = new Vector3(-Math.sin(a), 0.18 + (i % 2) * 0.22, Math.cos(a));
      rama.quaternion.setFromUnitVectors(ARRIBA, tangente.normalize());
      rama.scale.setScalar(0.45);
      grupo.add(rama);
    }
    const aro = new Mesh(new TorusGeometry(R, 0.04, 8, 72), MATERIAL.oro);
    aro.rotation.x = Math.PI / 2;
    grupo.add(aro);
    const saten = liso(spec.cinta, 0.3, 0.1);
    for (const lado of [-1, 1]) {
      const curva = new CatmullRomCurve3([
        new Vector3(lado * 0.08, 0, -R),
        new Vector3(lado * 0.35, -0.75, -R - 0.2),
        new Vector3(lado * 0.28, -1.5, -R),
      ]);
      grupo.add(liston(curva, 0.12, saten));
    }
    return mallas;
  },
};

export function crearArreglo(spec: Arreglo3D): Arreglo {
  const rand = azar(spec.semilla);
  const grupo = new Group();
  const cabezas = CONSTRUIR[spec.formato](grupo, spec, listar(spec, rand), rand);
  return { grupo, cabezas };
}

/** Versión con menos flores para escenas con muchos arreglos a la vez. */
export function aligerar(spec: Arreglo3D, maximo: number): Arreglo3D {
  const total = spec.flores.reduce((s, g) => s + g.cantidad, 0);
  if (total <= maximo) return spec;
  return {
    ...spec,
    flores: spec.flores.map((g) => ({ ...g, cantidad: Math.max(1, Math.round((g.cantidad * maximo) / total)) })),
  };
}

/** Libera solo lo propio del arreglo; las cabezas y ramas en caché se conservan. */
export function liberar(objeto: Object3D): void {
  const compartidos = new Set<Material>(Object.values(MATERIAL));
  objeto.traverse((hijo) => {
    if (!(hijo instanceof Mesh)) return;
    if (!hijo.geometry.userData.compartida) hijo.geometry.dispose();
    const materiales: Material[] = Array.isArray(hijo.material) ? hijo.material : [hijo.material];
    for (const m of materiales) {
      if (compartidos.has(m) || m.userData.compartida) continue;
      if (m instanceof MeshStandardMaterial) m.map?.dispose();
      m.dispose();
    }
  });
}
