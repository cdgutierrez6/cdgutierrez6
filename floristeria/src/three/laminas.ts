/** Fotos dentro de la escena 3D: figuras planas, la rosa de portada y el arco de eventos. */
import { Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Texture } from 'three';

// Cada imagen se carga una sola vez: marcar y desmarcar opciones no acumula memoria gráfica.
const texturas = new Map<string, Promise<Texture>>();

export const texturaDe = (url: string): Promise<Texture> => {
  let textura = texturas.get(url);
  if (!textura) {
    textura = new TextureLoader().loadAsync(url).then((t) => {
      t.colorSpace = SRGBColorSpace;
      return t;
    });
    texturas.set(url, textura);
  }
  return textura;
};

const material = (): MeshBasicMaterial =>
  new MeshBasicMaterial({ transparent: true, alphaTest: 0.02, opacity: 0, toneMapped: false, depthWrite: false });

const medidas = (textura: Texture): { width: number; height: number } => textura.image as HTMLImageElement;

/** Una foto recortada como figura plana de `alto` unidades. No se ve hasta que carga. */
export function laminaFoto(url: string, alto: number, alCargar: () => void): Group {
  const mat = material();
  const plano = new Mesh(new PlaneGeometry(alto, alto), mat);
  void texturaDe(url).then((textura) => {
    mat.map = textura;
    mat.opacity = 1;
    mat.needsUpdate = true;
    plano.scale.x = medidas(textura).width / medidas(textura).height;
    alCargar();
  });
  const grupo = new Group();
  grupo.userData.foto = true;
  grupo.add(plano);
  return grupo;
}

// La hoja de la rosa: una columna por color (mismo orden que COLORES_ROSA) y una fila por momento de apertura.
const COLORES_HOJA = 5;
const ETAPAS_HOJA = 4;

export interface RosaFoto {
  readonly grupo: Group;
  /** `apertura` va de 0 (capullo) a 1 (abierta); entre dos momentos se funden las dos fotos. */
  readonly mostrar: (color: number, apertura: number) => void;
}

export function rosaFoto(url: string, lado: number, alCargar: () => void): RosaFoto {
  const capas = [material(), material()];
  const grupo = new Group();
  capas.forEach((mat, i) => {
    const plano = new Mesh(new PlaneGeometry(lado, lado), mat);
    plano.renderOrder = i;
    grupo.add(plano);
  });
  let pedido: [number, number] = [0, 0];
  let lista = false;

  const mostrar = (color: number, apertura: number): void => {
    pedido = [color, apertura];
    if (!lista) return;
    const avance = Math.min(1, Math.max(0, apertura)) * (ETAPAS_HOJA - 1);
    const desde = Math.floor(avance);
    const mezcla = avance - desde;
    capas.forEach((mat, i) => {
      const etapa = Math.min(ETAPAS_HOJA - 1, desde + i);
      mat.map!.offset.set((color % COLORES_HOJA) / COLORES_HOJA, 1 - (etapa + 1) / ETAPAS_HOJA);
      // La foto de abajo queda entera hasta que la siguiente la cubre: así no se transparenta el fondo.
      mat.opacity = i === 0 ? 1 - Math.max(0, mezcla - 0.5) * 2 : Math.min(1, mezcla * 1.5);
    });
  };

  void texturaDe(url).then((base) => {
    for (const mat of capas) {
      const textura = base.clone();
      // Sin mipmaps: a distancia mezclarían el borde de una celda con la vecina.
      textura.generateMipmaps = false;
      textura.minFilter = LinearFilter;
      textura.repeat.set(1 / COLORES_HOJA, 1 / ETAPAS_HOJA);
      textura.needsUpdate = true;
      mat.map = textura;
      mat.needsUpdate = true;
    }
    lista = true;
    mostrar(...pedido);
    alCargar();
  });
  return { grupo, mostrar };
}

export interface ArcoFoto {
  readonly grupo: Group;
  /** De 0 a 1: cuánta parte de las flores se ve plena; el resto queda tenue. */
  readonly vestir: (nivel: number) => void;
}

const MANCHONES = `
float azarCelda(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float manchones(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azarCelda(i), azarCelda(i + vec2(1.0, 0.0)), f.x), mix(azarCelda(i + vec2(0.0, 1.0)), azarCelda(i + 1.0), f.x), f.y);
}`;

export function arcoFoto(url: string, alto: number, alCargar: () => void): ArcoFoto {
  const nivel = { value: 0 };
  const grupo = laminaFoto(url, alto, alCargar);
  const mat = (grupo.children[0] as Mesh).material as MeshBasicMaterial;
  mat.depthWrite = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNivel = nivel;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNivel;${MANCHONES}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.a *= mix(1.0, 0.28, smoothstep(-0.15, 0.15, manchones(vMapUv * vec2(9.0, 11.0)) - uNivel * 1.3 + 0.15));\n#endif');
  };
  return { grupo, vestir: (n) => void (nivel.value = n) };
}
