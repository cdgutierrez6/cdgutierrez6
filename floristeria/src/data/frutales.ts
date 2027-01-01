/**
 * Línea de flores con frutas. Va en su propia sección y no se mezcla con los arreglos florales.
 * Precios de ejemplo en pesos colombianos.
 */
import type { Coleccion, Producto } from './catalogo';

export const COLECCIONES: ReadonlyArray<{ id: Coleccion; nombre: string; frase: string }> = [
  { id: 'recuperacion', nombre: '🌻 Pronta recuperación', frase: 'Fruta fresca y flores alegres para quien está en casa o en la clínica.' },
  { id: 'especial', nombre: '🎁 Regalos especiales', frase: 'Fresas con chocolate, cestas y cajas para celebrar sin motivo o con todos.' },
];

const MIMBRE = '#b9884f';
const MIEL = '#a8743a';

export const FRUTALES: readonly Producto[] = [
  {
    id: 'cesta-pronta-mejoria', nombre: 'Cesta Pronta Mejoría', precio: 229000, color: 'amarillo', coleccion: 'recuperacion', ocasiones: [],
    descripcion: 'Piña, mango, banano y fruta de mano con girasoles y margaritas.',
    incluye: ['Piña, mango y banano', 'Manzanas, naranjas y uvas', 'Girasoles y margaritas', 'Cesta con asa y tarjeta'],
    arreglo: {
      formato: 'cesta-frutal', follaje: ['eucalipto', 'helecho'], papel: MIMBRE, cinta: '#f2b62c', semilla: 101,
      flores: [{ tipo: 'girasol', color: '#ffbe1a', cantidad: 3 }, { tipo: 'margarita', color: '#fffaf0', cantidad: 4 }],
      frutas: [{ tipo: 'pina', cantidad: 1 }, { tipo: 'banano', cantidad: 1 }, { tipo: 'mango', cantidad: 2 }, { tipo: 'manzana', cantidad: 4 }, { tipo: 'naranja', cantidad: 3 }, { tipo: 'uvas-verdes', cantidad: 2 }],
    },
  },
  {
    id: 'cesta-vitalidad', nombre: 'Cesta Vitalidad', precio: 179000, color: 'mixto', coleccion: 'recuperacion', ocasiones: [],
    descripcion: 'Manzana verde, pera, mandarina, uvas y kiwi con rosas amarillas.',
    incluye: ['Manzanas verdes y peras', 'Mandarinas, uvas y kiwi', 'Rosas amarillas', 'Cesta con asa y tarjeta'],
    arreglo: {
      formato: 'cesta-frutal', follaje: ['eucalipto', 'paniculata'], papel: MIEL, cinta: '#7fae4a', semilla: 207,
      flores: [{ tipo: 'rosa', color: '#ffd23f', cantidad: 6 }, { tipo: 'margarita', color: '#fffaf0', cantidad: 4 }],
      frutas: [{ tipo: 'manzana-verde', cantidad: 4 }, { tipo: 'pera', cantidad: 3 }, { tipo: 'mandarina', cantidad: 5 }, { tipo: 'uvas', cantidad: 2 }, { tipo: 'kiwi', cantidad: 3 }],
    },
  },
  {
    id: 'caja-buen-animo', nombre: 'Caja Buen Ánimo', precio: 139000, color: 'mixto', coleccion: 'recuperacion', ocasiones: [],
    descripcion: 'Caja compacta para la mesa de la habitación, con fruta pequeña y margaritas.',
    incluye: ['Fresas, mandarinas y kiwi', 'Manzanas', 'Margaritas y rosas durazno', 'Caja de regalo y tarjeta'],
    arreglo: {
      formato: 'caja-frutal', follaje: ['eucalipto'], papel: '#f3e9dc', cinta: '#f08a5d', semilla: 309,
      flores: [{ tipo: 'margarita', color: '#fffaf0', cantidad: 5 }, { tipo: 'rosa', color: '#f8b49a', cantidad: 4 }],
      frutas: [{ tipo: 'manzana', cantidad: 2 }, { tipo: 'mandarina', cantidad: 3 }, { tipo: 'kiwi', cantidad: 3 }, { tipo: 'fresa', cantidad: 7 }],
    },
  },
  {
    id: 'fresas-y-rosas', nombre: 'Fresas y Rosas', precio: 165000, color: 'rojo', coleccion: 'especial', destacado: true, ocasiones: [],
    descripcion: 'Fresas bañadas en chocolate junto a un ramillete de rosas rojas.',
    incluye: ['Fresas con chocolate', 'Fresas frescas', 'Rosas rojas', 'Caja de regalo y tarjeta'],
    arreglo: {
      formato: 'caja-frutal', follaje: ['eucalipto', 'paniculata'], papel: '#1d1a1e', cinta: '#b80f2e', semilla: 412,
      flores: [{ tipo: 'rosa', color: '#b80f2e', cantidad: 7 }],
      frutas: [{ tipo: 'fresa-chocolate', cantidad: 16 }, { tipo: 'fresa', cantidad: 8 }],
    },
  },
  {
    id: 'cesta-celebracion', nombre: 'Cesta Celebración', precio: 219000, color: 'rosado', coleccion: 'especial', ocasiones: [],
    descripcion: 'Uvas, fresas con chocolate y fruta de mano con peonías y rosas rosadas.',
    incluye: ['Fresas con chocolate y uvas', 'Manzanas y peras', 'Peonías y rosas', 'Cesta con asa y tarjeta'],
    arreglo: {
      formato: 'cesta-frutal', follaje: ['eucalipto', 'paniculata'], papel: '#d9b98c', cinta: '#d9486f', semilla: 518,
      flores: [{ tipo: 'peonia', color: '#f6a9bd', cantidad: 3 }, { tipo: 'rosa', color: '#ef7f9f', cantidad: 6 }],
      frutas: [{ tipo: 'manzana', cantidad: 3 }, { tipo: 'pera', cantidad: 3 }, { tipo: 'uvas', cantidad: 3 }, { tipo: 'fresa-chocolate', cantidad: 8 }],
    },
  },
  {
    id: 'festin-tropical', nombre: 'Festín Tropical', precio: 259000, color: 'mixto', coleccion: 'especial', ocasiones: [],
    descripcion: 'La más grande: piña, mango, banano y kiwi con lirios y rosas coral.',
    incluye: ['Piña, mango y banano', 'Kiwi y naranjas', 'Lirios y rosas coral', 'Cesta con asa y tarjeta'],
    arreglo: {
      formato: 'cesta-frutal', follaje: ['helecho', 'eucalipto'], papel: '#8c5a34', cinta: '#1f8a76', semilla: 623,
      flores: [{ tipo: 'lirio', color: '#ffb07a', cantidad: 3 }, { tipo: 'rosa', color: '#f2786a', cantidad: 6 }],
      frutas: [{ tipo: 'pina', cantidad: 1 }, { tipo: 'banano', cantidad: 2 }, { tipo: 'mango', cantidad: 4 }, { tipo: 'kiwi', cantidad: 4 }, { tipo: 'naranja', cantidad: 3 }],
    },
  },
];
