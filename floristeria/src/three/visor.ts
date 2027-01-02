/** Visor de un solo arreglo: se gira con el dedo o el mouse. */
import { Group, PerspectiveCamera, Scene, type Mesh, type WebGLRenderer } from 'three';
import type { Arreglo3D } from '../domain/tipos';
import { crearArreglo, liberar } from './arreglos';
import { encuadrar, sombraDeContacto } from './encuadre';
import { crearRenderer, equipoModesto, iluminar, type Luces } from './estudio';
import { vestirConFotos } from './vestirFoto';

export interface OpcionesVisor {
  /** Flores, follaje y envoltura fotografiados en vez de dibujados. */
  readonly conFotos?: boolean;
  /** Ya hay una imagen en pantalla. */
  readonly alDibujar: () => void;
  /** El equipo le quitó la memoria gráfica: este visor queda inservible y hay que hacer otro. */
  readonly alPerder: () => void;
}

const rebote = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

export class Visor {
  private readonly renderer: WebGLRenderer;
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(28, 1, 0.1, 100);
  private readonly pivote = new Group();
  private readonly luces: Luces;
  private readonly observadores: Array<{ disconnect: () => void }> = [];
  private readonly abortar = new AbortController();

  private contenido: Group | null = null;
  private sombra: Mesh | null = null;
  private nuevas: Array<{ malla: Mesh; inicio: number }> = [];
  private spec: Arreglo3D | null = null;
  private giro = 0.35;
  private inercia = 0;
  private fase = 0;
  private arrastrando = false;
  private ultimoX = 0;
  private visible = true;
  private pausado = false;
  private cuadro = 0;
  private anterior = 0;
  private dibujado = false;
  private perdido = false;

  static crear(canvas: HTMLCanvasElement, opciones: OpcionesVisor): Visor | null {
    const renderer = crearRenderer(canvas, equipoModesto());
    return renderer ? new Visor(canvas, renderer, opciones) : null;
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    renderer: WebGLRenderer,
    private readonly opciones: OpcionesVisor,
  ) {
    this.renderer = renderer;
    this.luces = iluminar(this.escena, renderer);
    this.escena.add(this.pivote);

    const senal = { signal: this.abortar.signal };
    canvas.style.touchAction = 'pan-y'; // el desplazamiento vertical sigue siendo de la página
    canvas.addEventListener('pointerdown', (e) => {
      this.arrastrando = true;
      this.ultimoX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
      this.pedirCuadro();
    }, senal);
    canvas.addEventListener('pointermove', (e) => {
      if (!this.arrastrando) return;
      const delta = (e.clientX - this.ultimoX) * 0.011;
      this.ultimoX = e.clientX;
      this.giro += delta;
      this.inercia = delta;
      this.pedirCuadro();
    }, senal);
    for (const fin of ['pointerup', 'pointercancel'] as const) {
      canvas.addEventListener(fin, () => (this.arrastrando = false), senal);
    }
    canvas.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      this.giro += e.key === 'ArrowLeft' ? -0.3 : 0.3;
      this.pedirCuadro();
    }, senal);

    canvas.addEventListener('webglcontextlost', () => {
      this.perdido = true;
      this.opciones.alPerder();
    }, senal);

    const tamano = new ResizeObserver(() => this.ajustar());
    tamano.observe(canvas);
    const vista = new IntersectionObserver((entradas) => {
      // Si el navegador va atrasado entrega varias juntas: manda la última, no la primera.
      this.visible = entradas[entradas.length - 1]?.isIntersecting ?? false;
      this.pedirCuadro();
    });
    vista.observe(canvas);
    this.observadores.push(tamano, vista);
    this.ajustar();
  }

  mostrar(spec: Arreglo3D): void {
    const anteriores = new Set<string>();
    this.contenido?.traverse((o) => {
      if (o.userData.firma) anteriores.add(o.userData.firma as string);
    });
    if (this.contenido) {
      this.pivote.remove(this.contenido);
      liberar(this.contenido);
    }
    const { grupo, cabezas } = crearArreglo(spec);
    const ahora = performance.now();
    const vistas = new Map<string, number>();
    this.nuevas = [];
    for (const malla of cabezas) {
      // La firma identifica "la tercera rosa roja": solo brotan las flores que no estaban.
      const base = malla.geometry.uuid;
      const n = (vistas.get(base) ?? 0) + 1;
      vistas.set(base, n);
      malla.userData.firma = `${base}#${n}`;
      if (!this.pausado && !anteriores.has(malla.userData.firma as string)) {
        this.nuevas.push({ malla, inicio: ahora + this.nuevas.length * 45 });
        malla.scale.setScalar(0.001);
      }
    }
    // Una caja abierta se muestra de frente: si diera la vuelta, la tapa escondería el contenido.
    if (spec.formato === 'caja-frutal' && spec !== this.spec) this.giro = this.fase = 0;
    this.contenido = grupo;
    this.spec = spec;
    this.pivote.add(grupo);
    this.ajustar();
    if (this.opciones.conFotos) vestirConFotos(grupo, () => this.pedirCuadro());
  }

  setPausado(pausado: boolean): void {
    this.pausado = pausado;
    if (pausado) {
      for (const { malla } of this.nuevas) malla.scale.setScalar(malla.userData.escala as number);
      this.nuevas = [];
      this.inercia = 0;
    }
    this.pedirCuadro();
  }

  destruir(): void {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = -1;
    this.abortar.abort();
    this.observadores.forEach((o) => o.disconnect());
    if (this.contenido) liberar(this.contenido);
    if (this.sombra) liberar(this.sombra);
    this.luces.liberar();
    this.renderer.dispose();
    // Los celulares permiten pocos contextos gráficos: el de un lienzo retirado se devuelve ya.
    if (!this.canvas.isConnected) this.renderer.forceContextLoss();
  }

  private ajustar(): void {
    const { clientWidth: ancho, clientHeight: alto } = this.canvas;
    if (!ancho || !alto) return;
    this.renderer.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    if (this.contenido && this.spec) {
      this.pivote.rotation.y = 0;
      const escalas = this.nuevas.map(({ malla }) => malla.scale.x);
      this.nuevas.forEach(({ malla }) => malla.scale.setScalar(malla.userData.escala as number));
      const { caja } = encuadrar(this.camara, this.contenido, this.spec.formato, 1.14);
      this.nuevas.forEach(({ malla }, i) => malla.scale.setScalar(escalas[i]!));
      if (this.sombra) {
        this.escena.remove(this.sombra);
        liberar(this.sombra);
      }
      this.sombra = sombraDeContacto(caja);
      this.escena.add(this.sombra);
    }
    this.pedirCuadro();
  }

  private pedirCuadro(): void {
    if (this.cuadro === 0) this.cuadro = requestAnimationFrame(this.animar);
  }

  private readonly animar = (ahora: number): void => {
    this.cuadro = 0;
    if (this.perdido || !this.visible || !this.contenido) return;
    const dt = Math.min(0.05, (ahora - (this.anterior || ahora)) / 1000);
    this.anterior = ahora;

    const vaiven = this.spec?.formato === 'caja-frutal';
    if (!this.arrastrando) {
      this.giro += this.inercia + (this.pausado || vaiven ? 0 : dt * 0.28);
      this.inercia *= 0.92;
      if (vaiven && !this.pausado) this.fase += dt * 0.7;
    }
    this.pivote.rotation.y = this.giro + (vaiven ? Math.sin(this.fase) * 0.45 : 0);

    this.nuevas = this.nuevas.filter(({ malla, inicio }) => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / 520));
      malla.scale.setScalar(Math.max(0.001, rebote(t) * (malla.userData.escala as number)));
      return t < 1;
    });

    this.renderer.render(this.escena, this.camara);
    if (!this.dibujado && !this.renderer.getContext().isContextLost()) {
      this.dibujado = true;
      this.opciones.alDibujar();
    }
    const sigue = !this.pausado || this.arrastrando || Math.abs(this.inercia) > 0.001 || this.nuevas.length > 0;
    if (sigue) this.pedirCuadro();
  };
}
