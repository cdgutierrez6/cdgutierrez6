import { leerTira } from '../domain/giro';

/** Fotos de producto en src/assets/fotos: el nombre del archivo es el id del producto. */
const fotos = import.meta.glob<string>('../assets/fotos/*.{webp,jpg,jpeg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const fotoDe = (id: string): string | undefined =>
  Object.entries(fotos).find(([ruta]) => ruta.split('/').pop()?.replace(/\.\w+$/, '') === id)?.[1];

/** Tiras con las vistas de cada producto en src/assets/giros, para girarlo. */
const giros = import.meta.glob<string>('../assets/giros/*.webp', { eager: true, query: '?url', import: 'default' });

export interface Tira {
  readonly url: string;
  readonly cuadros: number;
}

const tiras = new Map<string, Tira>();
for (const [ruta, url] of Object.entries(giros)) {
  const tira = leerTira(ruta);
  if (tira) tiras.set(tira.id, { url, cuadros: tira.cuadros });
}

export const giroDe = (id: string): Tira | undefined => tiras.get(id);

/** Imágenes de la escena 3D en src/assets/escena (rosa de portada y arcos). */
const deEscena = import.meta.glob<string>('../assets/escena/*.webp', { eager: true, query: '?url', import: 'default' });

export const escenaDe = (nombre: string): string | undefined => deEscena[`../assets/escena/${nombre}.webp`];

/** Piezas sueltas del armador: una foto por flor y color, y una por tipo de follaje. */
const dePiezas = import.meta.glob<string>('../assets/piezas/*.webp', { eager: true, query: '?url', import: 'default' });
const pieza = (nombre: string): string | undefined => dePiezas[`../assets/piezas/${nombre}.webp`];

export const florDe = (tipo: string, color: string): string | undefined => pieza(`${tipo}-${color.slice(1)}`);
export const follajeDe = (tipo: string): string | undefined => pieza(`follaje-${tipo}`);
export const texturaEnvolturaDe = (material: 'papel' | 'mimbre'): string | undefined => pieza(`textura-${material}`);
