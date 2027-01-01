import type { TipoFlor, TipoFollaje } from '../domain/tipos';

export interface OpcionFlor {
  readonly tipo: TipoFlor;
  readonly nombre: string;
  readonly precio: number; // por tallo
  readonly colores: readonly string[];
}

export const FLORES_ARMADOR: readonly OpcionFlor[] = [
  { tipo: 'rosa', nombre: 'Rosa', precio: 7000, colores: ['#b80f2e', '#ef7f9f', '#fbf4ec', '#f08a5d', '#ffd23f', '#a678d6'] },
  { tipo: 'girasol', nombre: 'Girasol', precio: 9000, colores: ['#ffbe1a', '#ff8a1e'] },
  { tipo: 'tulipan', nombre: 'Tulipán', precio: 9500, colores: ['#f58ab0', '#9d6fd1', '#e8343f', '#fff3d6'] },
  { tipo: 'lirio', nombre: 'Lirio', precio: 12000, colores: ['#fdf8ee', '#f7a1c0', '#ff9f45'] },
  { tipo: 'peonia', nombre: 'Peonía', precio: 16000, colores: ['#f6a9bd', '#fff1e8', '#d8466f'] },
  { tipo: 'hortensia', nombre: 'Hortensia', precio: 14000, colores: ['#9cc3f0', '#b9a2e8', '#f3b4cf', '#eef4e4'] },
  { tipo: 'clavel', nombre: 'Clavel', precio: 3500, colores: ['#e8486b', '#fff0f3', '#ffb08a'] },
  { tipo: 'margarita', nombre: 'Margarita', precio: 4000, colores: ['#fffaf0', '#ffb6d0', '#ffe27a'] },
];

export const FOLLAJES: readonly { tipo: TipoFollaje; nombre: string; precio: number }[] = [
  { tipo: 'eucalipto', nombre: 'Eucalipto', precio: 6000 },
  { tipo: 'paniculata', nombre: 'Paniculata', precio: 7000 },
  { tipo: 'helecho', nombre: 'Helecho', precio: 4000 },
];

export const PRESENTACIONES = [
  { formato: 'ramo', nombre: 'Ramo en papel', precio: 15000 },
  { formato: 'florero', nombre: 'En florero', precio: 38000 },
  { formato: 'caja', nombre: 'Caja de regalo', precio: 32000 },
  { formato: 'canasta', nombre: 'Canasta', precio: 30000 },
] as const;

export const PAPELES = ['#f3e9dc', '#c9a27a', '#1d1a1e', '#f2c6cf', '#a9b9a0', '#2d2438'] as const;
export const CINTAS = ['#d9b56c', '#b80f2e', '#c9486c', '#6d4f96', '#37503f', '#fff6ef'] as const;

export const MAX_TALLOS = 36;
