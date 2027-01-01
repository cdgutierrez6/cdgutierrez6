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
  | 'pedestal';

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
