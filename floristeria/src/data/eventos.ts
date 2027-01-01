export type TipoEvento = 'boda' | 'quince' | 'otro';

export interface ItemEvento {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  /** Cantidad con la que inicia al marcarlo. */
  readonly sugerido: number;
  readonly limite: number;
}

const item = (id: string, nombre: string, minimo: number, maximo: number, sugerido = 1, limite = 1): ItemEvento =>
  ({ id, nombre, minimo, maximo, sugerido, limite });

/** Rangos de ejemplo en pesos colombianos; la cotización final la confirma la floristería. */
export const ITEMS_EVENTO: Readonly<Record<TipoEvento, readonly ItemEvento[]>> = {
  boda: [
    item('ramo-novia', 'Ramo de novia', 220000, 380000),
    item('ramo-lanzar', 'Ramo para lanzar', 90000, 140000),
    item('boutonniere', 'Boutonnières', 25000, 35000, 4, 30),
    item('corsage', 'Corsages de cortejo', 30000, 45000, 4, 30),
    item('centros', 'Centros de mesa', 80000, 160000, 10, 60),
    item('arco', 'Arco floral de ceremonia', 650000, 1400000),
    item('ceremonia', 'Decoración de iglesia o altar', 500000, 1200000),
    item('petalos', 'Camino de pétalos', 120000, 200000),
  ],
  quince: [
    item('ramo-quince', 'Ramo de quinceañera', 150000, 260000),
    item('corona', 'Corona floral', 70000, 110000),
    item('vals', 'Quince rosas para el vals', 120000, 180000),
    item('arco-quince', 'Arco de flores y globos', 450000, 900000),
    item('mesa-principal', 'Mesa principal', 200000, 420000),
    item('centros', 'Centros de mesa', 80000, 140000, 8, 60),
    item('chambelanes', 'Boutonnières de chambelanes', 25000, 35000, 6, 20),
  ],
  otro: [
    item('escenario', 'Decoración de escenario', 300000, 900000),
    item('centros', 'Centros de mesa', 80000, 160000, 6, 60),
    item('entrada', 'Arreglos de entrada', 180000, 320000, 2, 6),
    item('obsequios', 'Ramos de obsequio', 60000, 110000, 5, 100),
  ],
};
