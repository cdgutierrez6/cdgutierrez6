import type { Arreglo3D, OcasionId } from '../domain/tipos';
import { FRUTALES } from './frutales';

export interface Producto {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly incluye: readonly string[];
  readonly precio: number;
  readonly ocasiones: readonly OcasionId[];
  readonly color: ColorFiltro;
  readonly destacado?: boolean;
  /** Solo en la línea de flores con frutas, que tiene sección propia. */
  readonly coleccion?: Coleccion;
  readonly arreglo: Arreglo3D;
}

export type Coleccion = 'recuperacion' | 'especial';

export type ColorFiltro = 'rojo' | 'rosado' | 'blanco' | 'amarillo' | 'lila' | 'mixto';

const KRAFT = '#c9a27a';
const NEGRO = '#1d1a1e';
const MARFIL = '#f3e9dc';
const ROSA_PAPEL = '#f2c6cf';
const SALVIA = '#a9b9a0';

/** Precios de ejemplo en pesos colombianos. Ajusta nombres, precios y composición. */
export const ARREGLOS: readonly Producto[] = [
  {
    id: 'amanecer-rosado', nombre: 'Amanecer Rosado', precio: 115000, color: 'rosado', destacado: true,
    descripcion: 'Doce rosas rosadas con eucalipto, envueltas en papel marfil.',
    incluye: ['12 rosas', 'Eucalipto', 'Papel y cinta', 'Tarjeta con tu mensaje'],
    ocasiones: ['cumple', 'amor', 'gracias', 'madre'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'rosa', color: '#ef7f9f', cantidad: 12 }], follaje: ['eucalipto'], papel: MARFIL, cinta: '#c9486c', semilla: 11 },
  },
  {
    id: 'pasion-roja', nombre: 'Pasión Roja', precio: 179000, color: 'rojo', destacado: true,
    descripcion: 'Veinticuatro rosas rojas en papel negro. El clásico que no falla.',
    incluye: ['24 rosas', 'Paniculata', 'Papel y cinta', 'Tarjeta con tu mensaje'],
    ocasiones: ['amor'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'rosa', color: '#b80f2e', cantidad: 24 }], follaje: ['paniculata', 'eucalipto'], papel: NEGRO, cinta: '#b80f2e', semilla: 24 },
  },
  {
    id: 'campo-de-sol', nombre: 'Campo de Sol', precio: 98000, color: 'amarillo',
    descripcion: 'Girasoles y margaritas con aire campestre.',
    incluye: ['5 girasoles', '7 margaritas', 'Follaje', 'Papel kraft'],
    ocasiones: ['cumple', 'gracias', 'grado'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'girasol', color: '#ffbe1a', cantidad: 5 }, { tipo: 'margarita', color: '#fffaf0', cantidad: 7 }], follaje: ['helecho'], papel: KRAFT, cinta: '#7a5230', semilla: 5 },
  },
  {
    id: 'primavera-en-caja', nombre: 'Primavera en Caja', precio: 165000, color: 'mixto', destacado: true,
    descripcion: 'Caja redonda con rosas, claveles y hortensia en tonos lila y coral.',
    incluye: ['Rosas, claveles y hortensias', 'Caja de regalo', 'Tarjeta con tu mensaje'],
    ocasiones: ['gracias', 'cumple', 'madre'],
    arreglo: { formato: 'caja', flores: [{ tipo: 'rosa', color: '#f2786a', cantidad: 6 }, { tipo: 'hortensia', color: '#a98ad8', cantidad: 3 }, { tipo: 'clavel', color: '#f7b0c4', cantidad: 7 }], follaje: ['eucalipto'], papel: '#2d2438', cinta: '#d9b56c', semilla: 31 },
  },
  {
    id: 'susurro-blanco', nombre: 'Susurro Blanco', precio: 145000, color: 'blanco',
    descripcion: 'Rosas blancas y paniculata en florero de vidrio.',
    incluye: ['14 rosas blancas', 'Paniculata', 'Florero de vidrio'],
    ocasiones: ['boda', 'condolencias', 'gracias'],
    arreglo: { formato: 'florero', flores: [{ tipo: 'rosa', color: '#fbf4ec', cantidad: 14 }], follaje: ['paniculata', 'eucalipto'], papel: MARFIL, cinta: '#d9b56c', semilla: 8 },
  },
  {
    id: 'jardin-pastel', nombre: 'Jardín Pastel', precio: 189000, color: 'rosado', destacado: true,
    descripcion: 'Peonías, rosas y claveles en una nube de tonos suaves.',
    incluye: ['Peonías y rosas', 'Claveles', 'Papel y cinta', 'Tarjeta'],
    ocasiones: ['madre', 'amor', 'cumple'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'peonia', color: '#f6a9bd', cantidad: 5 }, { tipo: 'rosa', color: '#fbd3c4', cantidad: 6 }, { tipo: 'clavel', color: '#fff0f3', cantidad: 5 }], follaje: ['eucalipto', 'paniculata'], papel: ROSA_PAPEL, cinta: '#b9607a', semilla: 17 },
  },
  {
    id: 'tulipanes-del-valle', nombre: 'Tulipanes del Valle', precio: 175000, color: 'lila',
    descripcion: 'Quince tulipanes en lila y rosado, sujetos a temporada.',
    incluye: ['15 tulipanes', 'Papel salvia', 'Cinta', 'Tarjeta'],
    ocasiones: ['amor', 'cumple', 'gracias'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'tulipan', color: '#9d6fd1', cantidad: 8 }, { tipo: 'tulipan', color: '#f58ab0', cantidad: 7 }], follaje: ['helecho'], papel: SALVIA, cinta: '#6d4f96', semilla: 44 },
  },
  {
    id: 'lirios-de-paz', nombre: 'Lirios de Paz', precio: 160000, color: 'blanco',
    descripcion: 'Lirios y rosas blancas en florero, sobrio y sereno.',
    incluye: ['Lirios blancos', 'Rosas blancas', 'Florero', 'Tarjeta de condolencia'],
    ocasiones: ['condolencias'],
    arreglo: { formato: 'florero', flores: [{ tipo: 'lirio', color: '#fdf8ee', cantidad: 7 }, { tipo: 'rosa', color: '#f4efe6', cantidad: 5 }], follaje: ['helecho', 'eucalipto'], papel: MARFIL, cinta: '#8a9a9e', semilla: 52 },
  },
  {
    id: 'corona-serena', nombre: 'Corona Serena', precio: 320000, color: 'blanco',
    descripcion: 'Corona fúnebre con rosas, lirios y claveles sobre atril.',
    incluye: ['Corona floral grande', 'Atril', 'Cinta con dedicatoria'],
    ocasiones: ['condolencias'],
    arreglo: { formato: 'corona', flores: [{ tipo: 'rosa', color: '#fbf6ee', cantidad: 14 }, { tipo: 'lirio', color: '#fffaf2', cantidad: 5 }, { tipo: 'clavel', color: '#eef2e6', cantidad: 12 }], follaje: ['helecho'], papel: MARFIL, cinta: '#5b3f74', semilla: 63 },
  },
  {
    id: 'quince-primaveras', nombre: 'Quince Primaveras', precio: 169000, color: 'rosado', destacado: true,
    descripcion: 'Quince rosas en degradé rosado para la quinceañera.',
    incluye: ['15 rosas', 'Paniculata', 'Cinta satinada', 'Tarjeta'],
    ocasiones: ['quince', 'cumple'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'rosa', color: '#f45d94', cantidad: 5 }, { tipo: 'rosa', color: '#f99bbd', cantidad: 5 }, { tipo: 'rosa', color: '#ffd1e0', cantidad: 5 }], follaje: ['paniculata', 'eucalipto'], papel: '#fde4ec', cinta: '#d9b56c', semilla: 15 },
  },
  {
    id: 'corona-quinceanera', nombre: 'Corona de Quinceañera', precio: 75000, color: 'rosado',
    descripcion: 'Corona de flores naturales para el vals.',
    incluye: ['Corona a la medida', 'Rosas mini y paniculata', 'Cintas posteriores'],
    ocasiones: ['quince', 'boda'],
    arreglo: { formato: 'tiara', flores: [{ tipo: 'rosa', color: '#f78bb0', cantidad: 9 }, { tipo: 'margarita', color: '#fff6f8', cantidad: 8 }], follaje: ['paniculata', 'eucalipto'], papel: MARFIL, cinta: '#f3b7cc', semilla: 16 },
  },
  {
    id: 'ramo-novia-nube', nombre: 'Ramo de Novia Nube', precio: 240000, color: 'blanco', destacado: true,
    descripcion: 'Peonías y rosas marfil con mango en satín y cintas largas.',
    incluye: ['Ramo de novia', 'Mango en satín', 'Caja de transporte', 'Prueba de color'],
    ocasiones: ['boda'],
    arreglo: { formato: 'novia', flores: [{ tipo: 'peonia', color: '#fff1e8', cantidad: 5 }, { tipo: 'rosa', color: '#fbe3d8', cantidad: 9 }], follaje: ['eucalipto', 'paniculata'], papel: MARFIL, cinta: '#f1e2d0', semilla: 71 },
  },
  {
    id: 'boutonniere-clasico', nombre: 'Boutonnière Clásico', precio: 28000, color: 'blanco',
    descripcion: 'El detalle de solapa para el novio, padrinos o chambelanes.',
    incluye: ['1 boutonnière', 'Alfiler de sujeción'],
    ocasiones: ['boda', 'quince', 'grado'],
    arreglo: { formato: 'boutonniere', flores: [{ tipo: 'rosa', color: '#fff4ec', cantidad: 1 }], follaje: ['eucalipto', 'paniculata'], papel: MARFIL, cinta: '#37503f', semilla: 2 },
  },
  {
    id: 'centro-de-mesa-luz', nombre: 'Centro de Mesa Luz', precio: 95000, color: 'rosado',
    descripcion: 'Arreglo bajo con velas para que los invitados se miren a los ojos.',
    incluye: ['Arreglo bajo', 'Base cerámica', '2 velas'],
    ocasiones: ['boda', 'quince', 'corporativo'],
    arreglo: { formato: 'centro', flores: [{ tipo: 'rosa', color: '#f6c1b4', cantidad: 5 }, { tipo: 'clavel', color: '#fff3ee', cantidad: 4 }, { tipo: 'peonia', color: '#f29bb0', cantidad: 2 }], follaje: ['eucalipto'], papel: '#d8cfc4', cinta: '#d9b56c', semilla: 88 },
  },
  {
    id: 'bienvenida-bebe', nombre: 'Bienvenida Bebé', precio: 135000, color: 'mixto',
    descripcion: 'Canasta con hortensia azul, margaritas y rosas suaves.',
    incluye: ['Canasta tejida', 'Flores pastel', 'Tarjeta de bienvenida'],
    ocasiones: ['nacimiento'],
    arreglo: { formato: 'canasta', flores: [{ tipo: 'hortensia', color: '#9cc3f0', cantidad: 3 }, { tipo: 'margarita', color: '#ffffff', cantidad: 6 }, { tipo: 'rosa', color: '#ffd9e2', cantidad: 6 }], follaje: ['paniculata', 'eucalipto'], papel: KRAFT, cinta: '#9cc3f0', semilla: 91 },
  },
  {
    id: 'orgullo-dorado', nombre: 'Orgullo Dorado', precio: 125000, color: 'amarillo',
    descripcion: 'Girasoles y rosas blancas para celebrar un logro.',
    incluye: ['4 girasoles', '6 rosas', 'Papel negro', 'Tarjeta'],
    ocasiones: ['grado', 'corporativo'],
    arreglo: { formato: 'ramo', flores: [{ tipo: 'girasol', color: '#ffb900', cantidad: 4 }, { tipo: 'rosa', color: '#fffaf0', cantidad: 6 }], follaje: ['eucalipto'], papel: NEGRO, cinta: '#d9b56c', semilla: 27 },
  },
  {
    id: 'recepcion-imponente', nombre: 'Recepción Imponente', precio: 280000, color: 'mixto',
    descripcion: 'Arreglo de gran formato sobre pedestal para recepciones y eventos.',
    incluye: ['Arreglo de gran formato', 'Pedestal en préstamo', 'Montaje'],
    ocasiones: ['corporativo', 'boda'],
    arreglo: { formato: 'pedestal', flores: [{ tipo: 'lirio', color: '#fff8ea', cantidad: 6 }, { tipo: 'rosa', color: '#f08a5d', cantidad: 8 }, { tipo: 'hortensia', color: '#dfeccb', cantidad: 3 }], follaje: ['helecho', 'eucalipto'], papel: '#e9e4dc', cinta: '#1f4b47', semilla: 99 },
  },
  {
    id: 'arrullo-lila', nombre: 'Arrullo Lila', precio: 132000, color: 'lila',
    descripcion: 'Hortensias y rosas lila en florero, fresco y luminoso.',
    incluye: ['Hortensias y rosas', 'Florero de vidrio', 'Tarjeta'],
    ocasiones: ['gracias', 'madre', 'nacimiento'],
    arreglo: { formato: 'florero', flores: [{ tipo: 'hortensia', color: '#b9a2e8', cantidad: 4 }, { tipo: 'rosa', color: '#d8b8ee', cantidad: 7 }], follaje: ['eucalipto'], papel: MARFIL, cinta: '#7d62b3', semilla: 36 },
  },
];

export const CATALOGO: readonly Producto[] = [...ARREGLOS, ...FRUTALES];

export const productoPorId = (id: string): Producto | undefined => CATALOGO.find((p) => p.id === id);
