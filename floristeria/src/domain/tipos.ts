export type TipoFlor =
  | 'rosa'
  | 'tulipan'
  | 'girasol'
  | 'margarita'
  | 'lirio'
  | 'peonia'
  | 'hortensia'
  | 'clavel';

export type TipoFollaje = 'eucalipto' | 'paniculata' | 'helecho';

export type Formato =
  | 'ramo'
  | 'florero'
  | 'caja'
  | 'canasta'
  | 'corona'
  | 'tiara'
  | 'novia'
  | 'boutonniere'
  | 'centro'
  | 'pedestal'
  | 'cesta-frutal'
  | 'caja-frutal';

export type TipoFruta =
  | 'manzana'
  | 'manzana-verde'
  | 'pera'
  | 'banano'
  | 'naranja'
  | 'mandarina'
  | 'uvas'
  | 'uvas-verdes'
  | 'fresa'
  | 'fresa-chocolate'
  | 'pina'
  | 'mango'
  | 'kiwi';

export interface GrupoFruta {
  readonly tipo: TipoFruta;
  readonly cantidad: number;
}

export interface GrupoFlor {
  readonly tipo: TipoFlor;
  readonly color: string;
  readonly cantidad: number;
}

/** Descripción de un arreglo. La usan el visor 3D, las imágenes del catálogo y el armador. */
export interface Arreglo3D {
  readonly formato: Formato;
  readonly flores: readonly GrupoFlor[];
  readonly follaje: readonly TipoFollaje[];
  readonly papel: string;
  readonly cinta: string;
  readonly semilla: number;
  /** Solo en las presentaciones frutales. */
  readonly frutas?: readonly GrupoFruta[];
}

export type OcasionId =
  | 'boda'
  | 'quince'
  | 'cumple'
  | 'amor'
  | 'madre'
  | 'nacimiento'
  | 'grado'
  | 'condolencias'
  | 'corporativo'
  | 'gracias';
