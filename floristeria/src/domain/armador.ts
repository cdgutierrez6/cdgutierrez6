import { CINTAS, FLORES_ARMADOR, FOLLAJES, MAX_TALLOS, PAPELES, PRESENTACIONES } from '../data/armador';
import type { Arreglo3D, GrupoFlor, TipoFollaje } from './tipos';

export type PresentacionArmador = (typeof PRESENTACIONES)[number]['formato'];

export interface Receta {
  readonly flores: readonly GrupoFlor[];
  readonly follaje: readonly TipoFollaje[];
  readonly formato: PresentacionArmador;
  readonly papel: string;
  readonly cinta: string;
}

export const RECETA_INICIAL: Receta = {
  flores: [
    { tipo: 'rosa', color: '#ef7f9f', cantidad: 6 },
    { tipo: 'peonia', color: '#fff1e8', cantidad: 2 },
  ],
  follaje: ['eucalipto'],
  formato: 'ramo',
  papel: PAPELES[0],
  cinta: CINTAS[2],
};

export const totalTallos = (receta: Receta): number =>
  receta.flores.reduce((suma, g) => suma + g.cantidad, 0);

export function precioReceta(receta: Receta): number {
  const flores = receta.flores.reduce(
    (suma, g) => suma + (FLORES_ARMADOR.find((f) => f.tipo === g.tipo)?.precio ?? 0) * g.cantidad,
    0,
  );
  const follaje = receta.follaje.reduce(
    (suma, t) => suma + (FOLLAJES.find((f) => f.tipo === t)?.precio ?? 0),
    0,
  );
  const presentacion = PRESENTACIONES.find((p) => p.formato === receta.formato)?.precio ?? 0;
  return flores + follaje + presentacion;
}

export function describirReceta(receta: Receta): string {
  const flores = receta.flores
    .filter((g) => g.cantidad > 0)
    .map((g) => `${g.cantidad} ${FLORES_ARMADOR.find((f) => f.tipo === g.tipo)?.nombre.toLowerCase() ?? g.tipo} (${nombreColor(g.color)})`);
  const follaje = receta.follaje.map((t) => FOLLAJES.find((f) => f.tipo === t)?.nombre.toLowerCase() ?? t);
  const presentacion = PRESENTACIONES.find((p) => p.formato === receta.formato)?.nombre.toLowerCase() ?? '';
  return [...flores, ...follaje, presentacion].join(', ');
}

export const aArreglo = (receta: Receta): Arreglo3D => ({ ...receta, semilla: 7 });

/** Devuelve la receta con la cantidad de una flor cambiada, respetando el máximo de tallos. */
export function ajustarFlor(receta: Receta, tipo: GrupoFlor['tipo'], delta: number, color: string): Receta {
  const actual = receta.flores.find((g) => g.tipo === tipo);
  const libres = MAX_TALLOS - totalTallos(receta);
  const cantidad = Math.max(0, (actual?.cantidad ?? 0) + Math.min(delta, libres));
  if (!actual && cantidad === 0) return receta;
  const grupo: GrupoFlor = { tipo, color: actual?.color ?? color, cantidad };
  const flores = actual
    ? receta.flores.map((g) => (g.tipo === tipo ? grupo : g))
    : [...receta.flores, grupo];
  return { ...receta, flores: flores.filter((g) => g.cantidad > 0) };
}

const COLORES: Readonly<Record<string, string>> = {
  '#b80f2e': 'rojo', '#ef7f9f': 'rosado', '#fbf4ec': 'blanco', '#f08a5d': 'coral', '#ffd23f': 'amarillo',
  '#a678d6': 'lila', '#ffbe1a': 'amarillo', '#ff8a1e': 'naranja', '#f58ab0': 'rosado', '#9d6fd1': 'lila',
  '#e8343f': 'rojo', '#fff3d6': 'crema', '#fdf8ee': 'blanco', '#f7a1c0': 'rosado', '#ff9f45': 'naranja',
  '#f6a9bd': 'rosado', '#fff1e8': 'marfil', '#d8466f': 'fucsia', '#9cc3f0': 'azul', '#b9a2e8': 'lila',
  '#f3b4cf': 'rosado', '#eef4e4': 'verde claro', '#e8486b': 'fucsia', '#fff0f3': 'blanco rosado',
  '#ffb08a': 'durazno', '#fffaf0': 'blanco', '#ffb6d0': 'rosado', '#ffe27a': 'amarillo',
};

export const nombreColor = (hex: string): string => COLORES[hex] ?? 'color especial';

/** Valida una receta leída del almacenamiento del navegador. */
export function esReceta(valor: unknown): valor is Receta {
  if (typeof valor !== 'object' || valor === null) return false;
  const r = valor as Partial<Receta>;
  return (
    Array.isArray(r.flores) &&
    r.flores.every(
      (g) =>
        FLORES_ARMADOR.some((f) => f.tipo === g?.tipo && f.colores.includes(g.color)) &&
        Number.isInteger(g.cantidad) && g.cantidad > 0,
    ) &&
    r.flores.reduce((s, g) => s + g.cantidad, 0) <= MAX_TALLOS &&
    Array.isArray(r.follaje) && r.follaje.every((t) => FOLLAJES.some((f) => f.tipo === t)) &&
    PRESENTACIONES.some((p) => p.formato === r.formato) &&
    (PAPELES as readonly string[]).includes(r.papel ?? '') &&
    (CINTAS as readonly string[]).includes(r.cinta ?? '')
  );
}
