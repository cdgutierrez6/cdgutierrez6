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

export const giroDe = (id: string): string | undefined => giros[`../assets/giros/${id}.webp`];
