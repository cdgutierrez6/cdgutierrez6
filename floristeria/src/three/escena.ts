/**
 * Escena de fondo. La cámara desciende entre la bruma por tres estaciones:
 * la rosa de portada, el carrusel de ocasiones y el arco de eventos.
 */
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Fog,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { productoPorId, type Producto } from '../data/catalogo';
import type { TipoEvento } from '../data/eventos';
import { escenaDe, fotoDe } from '../data/fotos';
import { OCASIONES } from '../data/ocasiones';
import type { OcasionId, TipoFlor } from '../domain/tipos';
import { aligerar, crearArreglo, liberar } from './arreglos';
import { crearEntorno, crearRenderer, equipoModesto, iluminar, MATERIAL, texturaSuave, type Luces } from './estudio';
import { arcoFoto, laminaFoto, rosaFoto, type ArcoFoto, type RosaFoto } from './laminas';
import { azar, cabeza, coloresPetalo, follaje, petalo, petalosRosa, type PetaloRosa } from './flores';

export interface Secciones {
  readonly inicio: HTMLElement;
  readonly ocasiones: HTMLElement;
  readonly eventos: HTMLElement;
}

interface Opciones {
  readonly secciones: Secciones;
  readonly alElegirOcasion: (id: OcasionId) => void;
}

const ALTURA_ESTACION = 16;
const ARRIBA = new Vector3(0, 1, 0);
const COLORES_ROSA = ['#ef6f97', '#c31432', '#ff8f6b', '#fff3e8', '#b58ae0'] as const;
const PALETA_PETALOS = ['#ef7f9f', '#f9b4c4', '#ffd9c9', '#c31432', '#fff3e8'];

const suave = (t: number): number => t * t * (3 - 2 * t);
const salida = (t: number): number => 1 - (1 - t) ** 3;
const entre = (v: number): number => Math.min(1, Math.max(0, v));

interface Petalo {
  readonly pos: Vector3;
  readonly vel: Vector3;
  readonly giro: Vector3;
  readonly ritmo: Vector3;
  caida: number;
  fase: number;
  escala: number;
}

interface FlorArco {
  readonly malla: Object3D;
  readonly orden: number;
  readonly escala: number;
}

export class EscenaPrincipal {
  private readonly renderer: WebGLRenderer;
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(35, 1, 0.1, 80);
  private readonly luces: Luces;
  private readonly ligero = equipoModesto();
  private readonly abortar = new AbortController();
  private readonly rand = azar(2027);
  private readonly rayo = new Raycaster();

  private readonly rosa = new Group();
  private readonly rosaInclinada = new Group();
  private readonly rosaGiro = new Group();
  private petalosHeroe: Array<{ malla: Mesh; dato: PetaloRosa; orden: number }> = [];
  private apertura = 0;
  private colorRosa = 0;
  private readonly flotantes: Group[] = [];
  private tallo: Mesh | null = null;
  private foto: RosaFoto | null = null;
  private fotoArco: ArcoFoto | null = null;

  private readonly anillo = new Group();
  private itemsAnillo: Array<{ grupo: Group; id: OcasionId }> = [];
  private pendientes: number[] = OCASIONES.map((_, i) => i);
  private seleccion = 0;
  private anguloAnillo = 0;
  /** Puestos que el dedo o el mouse están corriendo el carrusel en este momento. */
  private arrastre = 0;
  private readonly presion = new Vector2();

  private readonly arco = new Group();
  private readonly arcoCentro = new Group();
  private floresArco: FlorArco[] = [];
  private nivelArco = 0.35;
  private nivelVisible = 0;
  private tipoEvento: TipoEvento | null = null;
  private readonly extrasArco = new Map<string, Group>();

  private readonly lluviaMalla: InstancedMesh;
  private readonly petalos: Petalo[] = [];
  private readonly brumas: Sprite[] = [];
  private readonly polen: Points;

  private readonly puntero = new Vector2(0, 0);
  private punteroActivo = false;
  private progreso = 0;
  private hero = 0;
  /** Cuánto se ha ido la sección de ocasiones por arriba, en pantallas. */
  private salidaOcasiones = 0;
  private visible = true;
  private pausado = false;
  private cuadro = 0;
  private anterior = 0;
  private tiempo = 0;
  private entrada = 0;
  private ancho = true;
  private readonly objetivoLuz = new Color('#ff9ec4');
  private readonly objetivoBruma = new Color('#2a1230');

  static crear(canvas: HTMLCanvasElement, opciones: Opciones): EscenaPrincipal | null {
    const renderer = crearRenderer(canvas, equipoModesto());
    return renderer ? new EscenaPrincipal(canvas, renderer, opciones) : null;
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    renderer: WebGLRenderer,
    private readonly opciones: Opciones,
  ) {
    this.renderer = renderer;
    this.luces = iluminar(this.escena, renderer);
    this.escena.fog = new Fog(this.objetivoBruma.clone(), 11, 27);

    this.crearHeroe();
    this.crearArco();
    this.lluviaMalla = this.crearLluvia();
    this.polen = this.crearPolen();
    this.crearBruma();
    this.anillo.position.set(0, -ALTURA_ESTACION, 0);
    this.escena.add(this.rosa, this.anillo, this.arco, this.lluviaMalla, this.polen);

    this.escuchar();
    this.ajustar();
    this.pedirCuadro();
  }

  // ───────────────────────── API ─────────────────────────

  setPausado(pausado: boolean): void {
    this.pausado = pausado;
    if (pausado) {
      this.apertura = 1;
      this.entrada = 1;
    }
    this.pedirCuadro();
  }

  setOcasion(id: OcasionId): void {
    const i = OCASIONES.findIndex((o) => o.id === id);
    if (i < 0) return;
    this.seleccion = i;
    const ocasion = OCASIONES[i]!;
    this.objetivoLuz.set(ocasion.luz);
    this.objetivoBruma.set(ocasion.bruma);
    this.pedirCuadro();
  }

  arrastrarAnillo(puestos: number): void {
    this.arrastre = puestos;
    this.pedirCuadro();
  }

  setEvento(tipo: TipoEvento, elegidos: readonly string[]): void {
    if (tipo !== this.tipoEvento) this.vestirArco(tipo);
    this.nivelArco = Math.min(1, 0.4 + elegidos.length * 0.12);
    const marcados = new Set(elegidos);
    this.mostrarExtra('centros', marcados.has('centros'), () => this.centrosDeMesa(tipo));
    this.mostrarExtra('petalos', marcados.has('petalos'), () => this.caminoDePetalos());
    const ramo = marcados.has('ramo-novia') || marcados.has('ramo-lanzar') || marcados.has('ramo-quince');
    this.mostrarExtra('ramo', ramo, () => this.ramoCentral(tipo));
    this.pedirCuadro();
  }

  /** Lluvia de pétalos desde el centro de la vista. */
  lluvia(cantidad = this.ligero ? 45 : 110): void {
    const centro = this.centroVista();
    for (let i = 0; i < Math.min(cantidad, this.petalos.length); i++) {
      const p = this.petalos[i]!;
      p.pos.set(centro.x + (this.rand() - 0.5) * 2, centro.y + (this.rand() - 0.5), this.rand() * 2);
      p.vel.set(this.rand() - 0.5, this.rand() * 0.9 - 0.25, this.rand() - 0.5).normalize().multiplyScalar(3 + this.rand() * 6);
    }
    this.pedirCuadro();
  }

  destruir(): void {
    cancelAnimationFrame(this.cuadro);
    this.cuadro = -1;
    this.abortar.abort();
    liberar(this.escena);
    this.brumas.forEach((b) => b.material.dispose());
    this.polen.geometry.dispose();
    this.luces.liberar();
    this.renderer.dispose();
  }

  // ───────────────────────── Construcción ─────────────────────────

  private crearHeroe(): void {
    this.rosaInclinada.rotation.x = 0.98;
    this.rosaInclinada.add(this.rosaGiro);
    this.rosa.add(this.rosaInclinada);
    const hoja = escenaDe('rosa');
    if (hoja) {
      // Con foto no hay tallo ni pétalos dibujados: la foto ya trae el cáliz.
      this.foto = rosaFoto(hoja, 1.9, () => this.pedirCuadro());
      this.rosa.add(this.foto.grupo);
    } else {
      this.pintarRosa();
    }

    if (!this.foto) this.crearTallo();

    // Flores lejanas: dan profundidad y se desenfocan con la bruma.
    const lejanas: Array<[TipoFlor, string, number, number, number]> = [
      ['rosa', '#f9b4c4', -8.6, 4.5, -7], ['peonia', '#ef7f9f', 6.6, -2.8, -7], ['margarita', '#fff3e8', -1.1, -3.3, -4],
      ['rosa', '#c31432', 7.2, 3.4, -9], ['clavel', '#ffd9c9', 0.4, 4.2, -8], ['hortensia', '#b58ae0', -10.2, -3.4, -8],
    ];
    for (const [tipo, color, x, y, z] of lejanas) {
      const g = new Group();
      const flor = new Mesh(cabeza(tipo, color), MATERIAL.flor);
      flor.rotation.x = 1 + this.rand() * 0.5;
      g.add(flor);
      g.position.set(x, y, z);
      g.userData.base = y;
      g.userData.x = x;
      g.scale.setScalar(1.1);
      this.flotantes.push(g);
      this.escena.add(g);
    }
  }

  private crearTallo(): void {
    const tallo = new Mesh(
      new TubeGeometry(
        new CatmullRomCurve3([new Vector3(0, -0.05, 0), new Vector3(0.05, -0.7, -0.05), new Vector3(-0.08, -1.9, 0.1)]),
        24, 0.045, 8,
      ),
      new MeshStandardMaterial({ color: '#3f6a37', roughness: 0.55 }),
    );
    this.tallo = tallo;
    this.rosaInclinada.add(tallo);
    // Las hojas salen a los lados y atrás para no tapar la flor.
    for (const [i, a] of [0.1, 3.05, 3.9, 4.7, 5.5].entries()) {
      const rama = new Mesh(follaje(i % 2 ? 'eucalipto' : 'helecho', i), MATERIAL.hoja);
      rama.position.set(0, -0.45, 0);
      rama.quaternion.setFromUnitVectors(ARRIBA, new Vector3(Math.cos(a), -0.05, Math.sin(a)).normalize());
      rama.scale.setScalar(1.05);
      this.rosaInclinada.add(rama);
    }
  }

  private pintarRosa(): void {
    for (const { malla } of this.petalosHeroe) malla.geometry.dispose();
    this.rosaGiro.clear();
    this.petalosHeroe = [];
    const color = COLORES_ROSA[this.colorRosa]!;
    const datos = petalosRosa(3);
    const [segU, segV] = this.ligero ? [10, 12] : [16, 20];
    datos.forEach((dato, i) => {
      const { base, extremo } = coloresPetalo(color, dato.luz);
      const malla = new Mesh(petalo(dato.forma, base, extremo, i * 1.7, segU, segV), MATERIAL.flor);
      const pivote = new Group();
      pivote.rotation.y = dato.azimut;
      pivote.add(malla);
      this.rosaGiro.add(pivote);
      // Al florecer abren primero los pétalos exteriores.
      this.petalosHeroe.push({ malla, dato, orden: (1 - i / datos.length) * 0.55 });
    });
  }

  private crearArco(): void {
    this.arco.position.set(0, -ALTURA_ESTACION * 2, 0);
    const puntos = [new Vector3(-2.15, -2.9, 0), new Vector3(-2.18, -1.1, 0), new Vector3(-2.15, 0.5, 0)];
    for (let i = 1; i < 12; i++) {
      const a = Math.PI - (i / 12) * Math.PI;
      puntos.push(new Vector3(Math.cos(a) * 2.15, 0.5 + Math.sin(a) * 2.15, 0));
    }
    puntos.push(new Vector3(2.15, 0.5, 0), new Vector3(2.18, -1.1, 0), new Vector3(2.15, -2.9, 0));
    const curva = new CatmullRomCurve3(puntos);
    this.arco.userData.curva = curva;
    const marco = new Mesh(new TubeGeometry(curva, 120, 0.055, 8), MATERIAL.oro);
    marco.userData.marco = true;
    this.arco.add(marco, this.arcoCentro);
    this.vestirArco('boda');
  }

  private vestirArco(tipo: TipoEvento): void {
    this.tipoEvento = tipo;
    for (const { malla } of this.floresArco) this.arco.remove(malla);
    this.floresArco = [];
    for (const g of this.extrasArco.values()) {
      this.arco.remove(g);
      liberar(g);
    }
    this.extrasArco.clear();
    this.nivelVisible = 0;

    const paletas: Record<TipoEvento, Array<[TipoFlor, string]>> = {
      boda: [['rosa', '#fff3e8'], ['peonia', '#fbe3d8'], ['rosa', '#f6c1b4'], ['hortensia', '#eef4e4'], ['clavel', '#fff0f3']],
      quince: [['rosa', '#ef7f9f'], ['peonia', '#f6a9bd'], ['rosa', '#f9b4c4'], ['hortensia', '#b9a2e8'], ['clavel', '#fff0f3']],
      otro: [['rosa', '#f08a5d'], ['girasol', '#ffbe1a'], ['rosa', '#fbf4ec'], ['hortensia', '#9cc3f0'], ['clavel', '#e8486b']],
    };
    const curva = this.arco.userData.curva as CatmullRomCurve3;
    const rand = azar(tipo.length * 31);
    if (this.fotoArco) {
      this.arco.remove(this.fotoArco.grupo);
      liberar(this.fotoArco.grupo);
    }
    const imagenArco = escenaDe(`arco-${tipo}`);
    this.fotoArco = imagenArco ? arcoFoto(imagenArco, 6.1, () => this.pedirCuadro()) : null;
    if (this.fotoArco) {
      this.fotoArco.grupo.position.y = 0.05;
      this.fotoArco.vestir(this.nivelVisible);
      this.arco.add(this.fotoArco.grupo);
    }
    // El marco dorado se ve detrás de las flores que faltan; con foto se ciñe a sus columnas.
    for (const hijo of this.arco.children) if (hijo.userData.marco) hijo.scale.x = this.fotoArco ? 0.82 : 1;
    const total = this.fotoArco ? 0 : this.ligero ? 52 : 86;
    for (let i = 0; i < total; i++) {
      const u = (i + 0.5) / total;
      const punto = curva.getPointAt(u);
      const afuera = new Vector3(punto.x, Math.max(0, punto.y - 0.5), 0).normalize();
      const [tipoFlor, color] = paletas[tipo][Math.floor(rand() * paletas[tipo].length)]!;
      const grupo = new Group();
      const flor = new Mesh(cabeza(tipoFlor, color), MATERIAL.flor);
      flor.quaternion.setFromUnitVectors(ARRIBA, new Vector3(afuera.x * 0.5 + rand() * 0.4 - 0.2, afuera.y * 0.5 + rand() * 0.3, 1).normalize());
      flor.rotateY(rand() * 6);
      grupo.add(flor);
      if (i % 2 === 0) {
        const rama = new Mesh(follaje(i % 4 ? 'eucalipto' : 'helecho', i), MATERIAL.hoja);
        rama.quaternion.setFromUnitVectors(ARRIBA, new Vector3(afuera.x + rand() - 0.5, afuera.y + rand() - 0.5, -0.2).normalize());
        grupo.add(rama);
      }
      const jitter = (): number => (rand() - 0.5) * 0.42;
      grupo.position.set(punto.x + jitter(), punto.y + jitter(), 0.12 + rand() * 0.2);
      this.arco.add(grupo);
      this.floresArco.push({ malla: grupo, orden: rand(), escala: 0.5 + rand() * 0.28 });
    }
    this.floresArco.sort((a, b) => a.orden - b.orden);

    liberar(this.arcoCentro);
    this.arcoCentro.clear();
    this.arcoCentro.position.set(0, 0.35, 0);
    if (tipo === 'boda') {
      for (const lado of [-1, 1]) {
        const argolla = new Mesh(new TorusGeometry(0.56, 0.075, 20, 60), MATERIAL.oro);
        argolla.position.x = lado * 0.36;
        argolla.rotation.y = lado * 0.5;
        this.arcoCentro.add(argolla);
      }
    } else {
      const muestra = productoPorId(tipo === 'quince' ? 'corona-quinceanera' : 'primavera-en-caja')!;
      this.arcoCentro.add(this.figura(muestra, tipo === 'quince' ? 1.7 : 1.9, 12, tipo === 'quince' ? 0.82 : 0.6));
    }
  }

  /** La foto del producto; sin foto, su dibujo 3D a la escala dada. */
  private figura(producto: Producto, alto: number, tallos: number, escala: number): Group {
    const imagen = fotoDe(producto.id);
    if (imagen) return laminaFoto(imagen, alto, () => this.pedirCuadro());
    const { grupo } = crearArreglo(aligerar(producto.arreglo, tallos));
    grupo.scale.setScalar(escala);
    return grupo;
  }

  private mostrarExtra(clave: string, ver: boolean, crear: () => Group): void {
    const actual = this.extrasArco.get(clave);
    if (ver && !actual) {
      const grupo = crear();
      grupo.userData.nace = this.pausado ? -10 : this.tiempo;
      this.extrasArco.set(clave, grupo);
      this.arco.add(grupo);
    } else if (!ver && actual) {
      this.arco.remove(actual);
      liberar(actual);
      this.extrasArco.delete(clave);
    }
  }

  private centrosDeMesa(tipo: TipoEvento): Group {
    const grupo = new Group();
    const muestra = productoPorId('centro-de-mesa-luz')!;
    const color = tipo === 'quince' ? '#ef7f9f' : tipo === 'boda' ? '#fff3e8' : '#f08a5d';
    const dibujo: Producto = { ...muestra, arreglo: { ...muestra.arreglo, flores: [{ tipo: 'rosa', color, cantidad: 7 }] } };
    for (const lado of [-1, 1]) {
      const centro = this.figura(dibujo, 1.05, 7, 0.5);
      centro.position.set(lado * 1.35, -2.2, 1.2);
      const mesa = new Mesh(new CylinderGeometry(0.62, 0.62, 0.07, 32), new MeshStandardMaterial({ color: '#f1e6dd', roughness: 0.7 }));
      mesa.position.set(lado * 1.35, -2.7, 1.2);
      const pata = new Mesh(new CylinderGeometry(0.06, 0.3, 0.6, 16), MATERIAL.oro);
      pata.position.set(lado * 1.35, -3.02, 1.2);
      grupo.add(centro, mesa, pata);
    }
    return grupo;
  }

  private caminoDePetalos(): Group {
    const grupo = new Group();
    const geo = petalo({ largo: 0.24, ancho: 0.2, copa: 0.5 }, new Color('#f6c1b4'), new Color('#fff3e8'), 0, 3, 3);
    const malla = new InstancedMesh(geo, MATERIAL.flor, 130);
    const o = new Object3D();
    for (let i = 0; i < 130; i++) {
      const z = this.rand() * 4.4 - 0.4;
      o.position.set((this.rand() - 0.5) * (1.1 + z * 0.25), -3.05 + this.rand() * 0.04, z);
      o.rotation.set(Math.PI / 2 + (this.rand() - 0.5) * 0.5, 0, this.rand() * 6);
      o.updateMatrix();
      malla.setMatrixAt(i, o.matrix);
    }
    grupo.add(malla);
    return grupo;
  }

  private ramoCentral(tipo: TipoEvento): Group {
    const grupo = new Group();
    const muestra = productoPorId(tipo === 'quince' ? 'quince-primaveras' : 'ramo-novia-nube')!;
    const ramo = this.figura(muestra, 2, 10, 0.62);
    ramo.position.set(0, -1.55, 0.7);
    grupo.add(ramo);
    return grupo;
  }

  private crearItemAnillo(i: number): void {
    const ocasion = OCASIONES[i]!;
    const producto = productoPorId(ocasion.muestra)!;
    // Solo la foto de frente: las tiras de giro gastan demasiada memoria gráfica para un celular.
    const imagen = fotoDe(producto.id);
    const grupo = imagen ? laminaFoto(imagen, 2.5, () => this.pedirCuadro()) : crearArreglo(aligerar(producto.arreglo, this.ligero ? 7 : 10)).grupo;
    const caja = new Box3().setFromObject(grupo);
    const medida = caja.getSize(new Vector3());
    const escala = Math.min(2.5 / medida.y, 2.4 / Math.max(medida.x, 0.1));
    grupo.scale.setScalar(escala);
    grupo.position.copy(caja.getCenter(new Vector3())).multiplyScalar(-escala);

    const item = new Group();
    const halo = new Mesh(
      new PlaneGeometry(2.6, 2.6),
      new MeshBasicMaterial({
        map: texturaSuave(), color: ocasion.luz, transparent: true, opacity: 0.42,
        blending: AdditiveBlending, depthWrite: false,
      }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = (-medida.y * escala) / 2 - 0.05;
    item.add(grupo, halo);
    item.userData.ocasion = ocasion.id;
    const a = (i / OCASIONES.length) * Math.PI * 2;
    item.position.set(Math.sin(a) * 4.3, 0, Math.cos(a) * 4.3);
    item.rotation.y = a;
    this.anillo.add(item);
    this.itemsAnillo.push({ grupo: item, id: ocasion.id });
  }

  private crearLluvia(): InstancedMesh {
    const cantidad = this.ligero ? 80 : 190;
    const geo = petalo({ largo: 0.22, ancho: 0.19, copa: 0.8, curva: 0.25 }, new Color('#d9d9d9'), new Color('#ffffff'), 0, 3, 4);
    const material = new MeshStandardMaterial({ vertexColors: true, side: 2, roughness: 0.6 });
    const malla = new InstancedMesh(geo, material, cantidad);
    malla.frustumCulled = false;
    const color = new Color();
    for (let i = 0; i < cantidad; i++) {
      this.petalos.push({
        pos: new Vector3((this.rand() - 0.5) * 20, (this.rand() - 0.5) * 12, this.rand() * 9 - 4.5),
        vel: new Vector3(),
        giro: new Vector3(this.rand() * 6, this.rand() * 6, this.rand() * 6),
        ritmo: new Vector3(this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5).multiplyScalar(2.2),
        caida: 0.25 + this.rand() * 0.55,
        fase: this.rand() * 6,
        escala: 0.6 + this.rand() * 0.8,
      });
      malla.setColorAt(i, color.set(PALETA_PETALOS[i % PALETA_PETALOS.length]!));
    }
    return malla;
  }

  private crearPolen(): Points {
    const cantidad = this.ligero ? 140 : 340;
    const posiciones = new Float32Array(cantidad * 3);
    for (let i = 0; i < cantidad; i++) {
      posiciones.set([(this.rand() - 0.5) * 22, 7 - this.rand() * (ALTURA_ESTACION * 2 + 14), this.rand() * 10 - 6], i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(posiciones, 3));
    return new Points(geo, new PointsMaterial({
      map: texturaSuave(), color: '#ffe2a8', size: 0.13, transparent: true, opacity: 0.75,
      blending: AdditiveBlending, depthWrite: false,
    }));
  }

  private crearBruma(): void {
    const textura = texturaSuave('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
    for (let i = 0; i < (this.ligero ? 12 : 21); i++) {
      const s = new Sprite(new SpriteMaterial({ map: textura, transparent: true, opacity: 0.07, depthWrite: false, color: '#ffc4dc' }));
      const estacion = i % 3;
      s.position.set((this.rand() - 0.5) * 22, -estacion * ALTURA_ESTACION - 2 - this.rand() * 3.5, this.rand() * 6 - 6);
      const escala = 7 + this.rand() * 7;
      s.scale.set(escala, escala * 0.45, 1);
      s.userData.velocidad = 0.1 + this.rand() * 0.28;
      this.brumas.push(s);
      this.escena.add(s);
    }
  }

  // ───────────────────────── Interacción ─────────────────────────

  private escuchar(): void {
    const senal = { signal: this.abortar.signal };
    const mover = (e: PointerEvent): void => {
      this.puntero.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      this.punteroActivo = true;
      if (!this.pausado) this.pedirCuadro();
    };
    window.addEventListener('pointermove', mover, { ...senal, passive: true });
    // Si el celular quita y devuelve la memoria gráfica, se rehacen los reflejos y se redibuja.
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.escena.environment = crearEntorno(this.renderer);
      this.pedirCuadro();
    }, senal);
    window.addEventListener('pointerdown', mover, { ...senal, passive: true });
    window.addEventListener('pointerdown', (e) => this.presion.set(e.clientX, e.clientY), { ...senal, passive: true });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') this.punteroActivo = false;
    }, senal);
    window.addEventListener('click', (e) => this.tocar(e), senal);
    window.addEventListener('scroll', () => this.pedirCuadro(), { ...senal, passive: true });
    window.addEventListener('resize', () => this.ajustar(), senal);
    document.addEventListener('visibilitychange', () => this.pedirCuadro(), senal);
  }

  private tocar(e: MouseEvent): void {
    // Al terminar de arrastrar el navegador también dispara un clic: no es un toque.
    if (Math.hypot(e.clientX - this.presion.x, e.clientY - this.presion.y) > 8) return;
    const destino = e.target as Element | null;
    if (!destino?.closest('[data-escena]') || destino.closest('a,button,input,select,textarea,label,form')) return;
    this.rayo.setFromCamera(
      new Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1),
      this.camara,
    );
    if (this.progreso < 0.5) {
      if (this.rayo.intersectObject(this.rosa, true).length > 0) {
        this.colorRosa = (this.colorRosa + 1) % COLORES_ROSA.length;
        if (!this.foto) this.pintarRosa();
        this.apertura = this.pausado ? 1 : 0.08;
        this.lluvia(this.ligero ? 30 : 70);
      }
    } else if (this.progreso < 1.5) {
      const golpe = this.rayo.intersectObjects(this.anillo.children, true)[0];
      let objeto: Object3D | null = golpe?.object ?? null;
      while (objeto && !objeto.userData.ocasion) objeto = objeto.parent;
      if (objeto) this.opciones.alElegirOcasion(objeto.userData.ocasion as OcasionId);
    } else {
      this.lluvia(this.ligero ? 30 : 60);
    }
  }

  // ───────────────────────── Bucle ─────────────────────────

  private ajustar(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    this.ancho = w / h > 1.05;
    this.pedirCuadro();
  }

  private leerScroll(): void {
    const { inicio, ocasiones, eventos } = this.opciones.secciones;
    const alto = window.innerHeight;
    const a = inicio.getBoundingClientRect();
    const b = ocasiones.getBoundingClientRect();
    const c = eventos.getBoundingClientRect();
    this.visible = [a, b, c].some((r) => r.bottom > 0 && r.top < alto);
    this.hero = entre(-a.top / Math.max(1, a.height));
    this.progreso = c.top < alto ? 1 + entre(1 - c.top / alto) : entre(1 - b.top / alto);
    this.salidaOcasiones = c.top < alto ? 0 : entre(-b.top / alto);
  }

  private centroVista(): Vector3 {
    return new Vector3(0, -this.progreso * ALTURA_ESTACION, 0);
  }

  /** Posición y objetivo de cámara para un progreso 0…2. */
  private camaraPara(p: number): { pos: Vector3; mira: Vector3 } {
    const estrecho = this.ancho ? 1 : Math.min(1.6, 0.92 / this.camara.aspect);
    const estaciones = [
      { pos: new Vector3(0, 0.2, 9.4 - this.hero * 2.2), mira: new Vector3(0, -this.hero * 0.5, 0) },
      {
        pos: new Vector3(0, -ALTURA_ESTACION + 2.3, this.ancho ? 14 : 4.3 + 8.2 * estrecho),
        mira: new Vector3(0, -ALTURA_ESTACION + (this.ancho ? -0.75 : -1.1), 2),
      },
      {
        pos: new Vector3(0, -ALTURA_ESTACION * 2 + 1.2, this.ancho ? 15.2 : 10.5 * estrecho),
        mira: new Vector3(0, -ALTURA_ESTACION * 2 + (this.ancho ? 1.15 : -0.9), 0),
      },
    ];
    const i = Math.min(1, Math.floor(p));
    const t = suave(entre(p - i));
    const a = estaciones[i]!;
    const b = estaciones[i + 1]!;
    return { pos: a.pos.lerp(b.pos, t), mira: a.mira.lerp(b.mira, t) };
  }

  private pedirCuadro(): void {
    if (this.cuadro === 0) this.cuadro = requestAnimationFrame(this.animar);
  }

  private readonly animar = (ahora: number): void => {
    this.cuadro = 0;
    this.leerScroll();
    if (!this.visible || document.hidden) return;

    const dt = this.pausado ? 0 : Math.min(0.05, (ahora - (this.anterior || ahora)) / 1000);
    this.anterior = ahora;
    this.tiempo += dt;
    const t = this.tiempo;
    const k = (velocidad: number): number => (this.pausado ? 1 : 1 - Math.exp(-dt * velocidad));

    // Cámara: entrada cinematográfica, recorrido por scroll y parallax con el puntero.
    this.entrada = Math.min(1, this.entrada + dt / 2.6);
    const { pos, mira } = this.camaraPara(this.progreso);
    const llegada = 1 - salida(this.entrada);
    pos.z += llegada * 7;
    pos.y += llegada * 1.8;
    if (!this.pausado) {
      pos.x += this.puntero.x * 0.55 + Math.sin(t * 0.21) * 0.12;
      pos.y += this.puntero.y * 0.3 + Math.cos(t * 0.17) * 0.08;
    }
    // El carrusel sube junto con su sección, como si fuera parte de la página.
    const subida = this.salidaOcasiones * 2 * (pos.z - 4.3) * Math.tan(MathUtils.degToRad(this.camara.fov / 2));
    pos.y -= subida;
    mira.y -= subida;
    this.camara.position.copy(pos);
    this.camara.lookAt(mira);

    this.animarHeroe(dt, t);
    if (this.pendientes.length && (this.progreso > 0.02 || t > 1.4 || this.pausado)) {
      // Se construyen de a uno por cuadro para no trabar el desplazamiento.
      do this.crearItemAnillo(this.pendientes.shift()!);
      while (this.pausado && this.pendientes.length);
    }
    this.animarAnillo(dt, t, k(3.5));
    this.animarArco(t, k(2.2));
    this.animarAmbiente(dt, t, k(1.8));

    this.renderer.render(this.escena, this.camara);
    const completando = this.pendientes.length > 0 && this.pausado;
    if (!this.pausado || completando) this.pedirCuadro();
  };

  private animarHeroe(dt: number, t: number): void {
    const escala = this.ancho ? 2.55 : 1.62;
    this.rosa.position.set(this.ancho ? 2.35 : 0, this.ancho ? -0.15 : 1.25, 0);
    this.rosa.scale.setScalar(escala);
    this.rosaGiro.rotation.y = t * 0.09 + this.hero * 2.4 + this.puntero.x * 0.35;
    this.rosaInclinada.rotation.z = Math.sin(t * 0.5) * 0.035 - this.puntero.x * 0.08;
    this.apertura = Math.min(1.6, this.apertura + dt * 0.55);
    if (this.foto) {
      this.foto.mostrar(this.colorRosa, this.pausado ? 1 : this.apertura / 1.3);
      // Se mueve solo con lo que hace la persona: el desplazamiento y el puntero.
      this.foto.grupo.rotation.z = -this.puntero.x * 0.1 + this.hero * 0.5;
      // En celular se achica y sube para no tapar el título.
      this.foto.grupo.scale.setScalar((this.ancho ? 1 : 0.7) * (1 + this.hero * 0.25));
      this.foto.grupo.position.y = this.ancho ? 0 : 0.22;
    }
    this.petalosHeroe.forEach(({ malla, dato, orden }, i) => {
      const a = salida(entre(this.pausado ? 1 : this.apertura * 1.15 - orden));
      const inclinacion = MathUtils.lerp(-0.2, dato.inclinacion, a) + Math.sin(t * 0.9 + i * 0.7) * 0.014;
      malla.position.set(0, dato.altura, -MathUtils.lerp(0.02 + dato.radio * 0.25, dato.radio, a));
      malla.rotation.x = -inclinacion;
    });
    // En pantallas angostas el texto ocupa la mitad inferior: se despeja esa zona.
    if (this.tallo) this.tallo.visible = this.ancho;
    for (const [i, f] of this.flotantes.entries()) {
      f.visible = this.ancho || (f.userData.base as number) > 3;
      f.position.x = (f.userData.x as number) * (this.ancho ? 1 : 0.26);
      f.position.y = (f.userData.base as number) + Math.sin(t * 0.55 + i * 1.7) * 0.35;
      f.rotation.y = t * 0.14 * (i % 2 ? 1 : -1) + i;
    }
  }

  private animarAnillo(dt: number, t: number, k: number): void {
    const paso = (Math.PI * 2) / OCASIONES.length;
    let diferencia = (this.arrastre - this.seleccion) * paso - this.anguloAnillo;
    diferencia = Math.atan2(Math.sin(diferencia), Math.cos(diferencia));
    this.anguloAnillo += diferencia * k;
    this.anillo.rotation.y = this.anguloAnillo;
    const elegida = OCASIONES[this.seleccion]!.id;
    const base = this.ancho ? 1 : 0.86;
    for (const { grupo, id } of this.itemsAnillo) {
      const activa = id === elegida;
      const objetivo = base * (activa ? 1.28 : 0.78);
      const actual = grupo.scale.x;
      grupo.scale.setScalar(actual + (objetivo - actual) * k);
      grupo.position.y += ((activa ? 0.25 + Math.sin(t * 1.4) * 0.08 : 0) - grupo.position.y) * k;
      const modelo = grupo.children[0]!;
      // Una foto es plana: mira siempre a la cámara y no se mueve sola.
      if (modelo.userData.foto) {
        modelo.rotation.y = -this.anillo.rotation.y - grupo.rotation.y;
      } else if (activa) modelo.rotation.y += dt * 0.5;
      else modelo.rotation.y *= 1 - k;
    }
  }

  private animarArco(t: number, k: number): void {
    this.arco.position.x = this.ancho ? -3.1 : 0;
    this.nivelVisible += (this.nivelArco - this.nivelVisible) * k;
    this.fotoArco?.vestir(this.nivelVisible);
    const visibles = this.floresArco.length * this.nivelVisible;
    this.floresArco.forEach(({ malla, escala }, i) => {
      const a = entre((visibles - i) / 6);
      malla.visible = a > 0.01;
      malla.scale.setScalar(Math.max(0.001, escala * salida(a)));
      malla.rotation.z = Math.sin(t * 0.8 + i) * 0.035;
    });
    // Una foto es plana y no se mueve sola; las argollas dibujadas sí se mecen.
    const plano = this.arcoCentro.children.some((h) => h.userData.foto);
    this.arcoCentro.rotation.y = plano ? 0 : Math.sin(t * 0.45) * 0.6;
    this.arcoCentro.position.y = 0.35 + (plano ? 0 : Math.sin(t * 0.9) * 0.12);
    for (const grupo of this.extrasArco.values()) {
      const a = salida(entre((t - (grupo.userData.nace as number)) * 1.6 + (this.pausado ? 1 : 0)));
      grupo.scale.setScalar(0.6 + a * 0.4);
      grupo.position.y = (1 - a) * -0.8;
    }
  }

  private animarAmbiente(dt: number, t: number, k: number): void {
    (this.escena.fog as Fog).color.lerp(this.objetivoBruma, k);
    this.luces.contra.color.lerp(this.objetivoLuz, k);

    const centroY = -this.progreso * ALTURA_ESTACION;
    const cursor = new Vector3(this.puntero.x, this.puntero.y, 0.5).unproject(this.camara).sub(this.camara.position);
    const alPlano = this.camara.position.clone().addScaledVector(cursor, -(this.camara.position.z - 1.5) / (cursor.z || -1));
    const o = new Object3D();
    const empuje = new Vector3();
    this.petalos.forEach((p, i) => {
      if (this.punteroActivo) {
        empuje.copy(p.pos).sub(alPlano);
        const d = Math.hypot(empuje.x, empuje.y);
        if (d < 1.5 && d > 0.01) {
          p.vel.x += (empuje.x / d) * (1.5 - d) * dt * 14;
          p.vel.y += (empuje.y / d) * (1.5 - d) * dt * 14;
        }
      }
      p.vel.multiplyScalar(Math.exp(-dt * 1.7));
      p.pos.addScaledVector(p.vel, dt);
      p.pos.y -= p.caida * dt;
      p.pos.x += Math.sin(t * 0.7 + p.fase) * dt * 0.35;
      p.giro.addScaledVector(p.ritmo, dt);
      // La nube de pétalos acompaña a la cámara entre estaciones.
      if (p.pos.y < centroY - 6.5) p.pos.y += 13;
      if (p.pos.y > centroY + 6.5) p.pos.y -= 13;
      if (Math.abs(p.pos.x) > 11) p.pos.x *= -0.95;
      o.position.copy(p.pos);
      o.rotation.set(p.giro.x, p.giro.y, p.giro.z);
      o.scale.setScalar(p.escala);
      o.updateMatrix();
      this.lluviaMalla.setMatrixAt(i, o.matrix);
    });
    this.lluviaMalla.instanceMatrix.needsUpdate = true;

    for (const b of this.brumas) {
      b.position.x += (b.userData.velocidad as number) * dt;
      if (b.position.x > 14) b.position.x = -14;
      b.material.color.lerp(this.objetivoLuz, k);
    }
    this.polen.position.y = Math.sin(t * 0.25) * 0.5;
    this.polen.rotation.y = Math.sin(t * 0.07) * 0.12;
    (this.polen.material as PointsMaterial).opacity = 0.55 + Math.sin(t * 1.7) * 0.25;
  }
}
