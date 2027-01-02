/** Render, luces y materiales comunes a todas las escenas. */
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function equipoModesto(): boolean {
  const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return (
    window.matchMedia('(max-width: 760px)').matches ||
    (navigator.hardwareConcurrency ?? 8) <= 4 ||
    memoria <= 4
  );
}

export function crearRenderer(canvas: HTMLCanvasElement, ligero: boolean): WebGLRenderer | null {
  try {
    const renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: ligero ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, ligero ? 1.5 : 2));
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.02;
    return renderer;
  } catch {
    return null; // Sin WebGL la tienda sigue funcionando con las imágenes.
  }
}

export interface Luces {
  readonly principal: DirectionalLight;
  readonly contra: DirectionalLight;
  readonly ambiente: HemisphereLight;
  readonly liberar: () => void;
}

/** Reflejos del estudio. Viven solo en la memoria gráfica: si se pierde, hay que rehacerlos. */
export function crearEntorno(renderer: WebGLRenderer) {
  const pmrem = new PMREMGenerator(renderer);
  const entorno = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return entorno;
}

export function iluminar(escena: Scene, renderer: WebGLRenderer): Luces {
  const entorno = crearEntorno(renderer);
  escena.environment = entorno;
  escena.environmentIntensity = 0.42;

  const ambiente = new HemisphereLight('#fff6ef', '#3a2540', 0.62);
  const principal = new DirectionalLight('#fff0e4', 1.85);
  principal.position.set(3, 6, 5);
  const contra = new DirectionalLight('#ffb1cf', 1.5);
  contra.position.set(-5, 2, -4);
  escena.add(ambiente, principal, contra);
  return { ambiente, principal, contra, liberar: () => entorno.dispose() };
}

const opciones = { vertexColors: true, side: DoubleSide, metalness: 0 } as const;

export const MATERIAL = {
  /** Pétalos con un leve brillo aterciopelado. */
  flor: new MeshPhysicalMaterial({
    ...opciones,
    roughness: 0.62,
    sheen: 0.45,
    sheenRoughness: 0.45,
    sheenColor: new Color('#ffe9f0'),
  }),
  hoja: new MeshStandardMaterial({ ...opciones, roughness: 0.55 }),
  /** Piel de fruta: brillo húmedo. */
  fruta: new MeshPhysicalMaterial({ ...opciones, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  vidrio: new MeshPhysicalMaterial({
    color: '#dff1f2',
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    side: DoubleSide,
    depthWrite: false,
  }),
  agua: new MeshStandardMaterial({ color: '#9ecfd0', roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
  oro: new MeshStandardMaterial({ color: '#d9b56c', roughness: 0.28, metalness: 0.9 }),
} as const;

export function liso(color: string, roughness = 0.75, metalness = 0): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });
}

/** Textura circular difuminada: sombra de contacto, bruma y polen. */
export function texturaSuave(interior = 'rgba(255,255,255,1)', exterior = 'rgba(255,255,255,0)'): CanvasTexture {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 128;
  const g = lienzo.getContext('2d');
  if (g) {
    const degradado = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    degradado.addColorStop(0, interior);
    degradado.addColorStop(1, exterior);
    g.fillStyle = degradado;
    g.fillRect(0, 0, 128, 128);
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  return textura;
}
