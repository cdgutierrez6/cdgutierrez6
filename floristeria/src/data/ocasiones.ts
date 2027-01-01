import type { OcasionId } from '../domain/tipos';

export interface Ocasion {
  readonly id: OcasionId;
  readonly nombre: string;
  readonly frase: string;
  /** Color de la bruma y de la luz de la escena. */
  readonly bruma: string;
  readonly luz: string;
  /** Producto cuyo arreglo representa la ocasión en la escena 3D. */
  readonly muestra: string;
}

export const OCASIONES: readonly Ocasion[] = [
  { id: 'boda', nombre: 'Bodas', frase: 'El ramo, la ceremonia y cada mesa con un mismo lenguaje floral.', bruma: '#3a2a3a', luz: '#ffe3d6', muestra: 'ramo-novia-nube' },
  { id: 'quince', nombre: '15 años', frase: 'Corona, ramo y las quince rosas del vals.', bruma: '#46183a', luz: '#ff9ec4', muestra: 'quince-primaveras' },
  { id: 'cumple', nombre: 'Cumpleaños', frase: 'Color y alegría que llegan antes del pastel.', bruma: '#3b2413', luz: '#ffc56b', muestra: 'campo-de-sol' },
  { id: 'amor', nombre: 'Amor y aniversario', frase: 'Para decirlo sin tener que ensayarlo.', bruma: '#3c0d1c', luz: '#ff6f86', muestra: 'pasion-roja' },
  { id: 'madre', nombre: 'Día de la Madre', frase: 'Peonías y rosas suaves, como un abrazo largo.', bruma: '#3a1f35', luz: '#ffb3c7', muestra: 'jardin-pastel' },
  { id: 'nacimiento', nombre: 'Nacimiento', frase: 'Tonos suaves para dar la bienvenida.', bruma: '#1d2a40', luz: '#bfe0ff', muestra: 'bienvenida-bebe' },
  { id: 'grado', nombre: 'Grados', frase: 'Girasoles para quien siguió mirando hacia la luz.', bruma: '#33280f', luz: '#ffdf6e', muestra: 'orgullo-dorado' },
  { id: 'condolencias', nombre: 'Condolencias', frase: 'Presencia serena cuando faltan las palabras.', bruma: '#1c2429', luz: '#e8f1f5', muestra: 'lirios-de-paz' },
  { id: 'corporativo', nombre: 'Empresas', frase: 'Recepciones, lanzamientos y regalos para equipos.', bruma: '#13292a', luz: '#a9f0dd', muestra: 'recepcion-imponente' },
  { id: 'gracias', nombre: 'Porque sí', frase: 'El mejor motivo es que no haya ninguno.', bruma: '#2a1c3d', luz: '#d4b8ff', muestra: 'primavera-en-caja' },
];
