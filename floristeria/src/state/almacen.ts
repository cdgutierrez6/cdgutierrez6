/** localStorage puede no existir o lanzar errores (modo privado, marcos aislados). */
export function leer(clave: string): unknown {
  try {
    const dato = window.localStorage.getItem(clave);
    return dato ? (JSON.parse(dato) as unknown) : null;
  } catch {
    return null;
  }
}

export function guardar(clave: string, valor: unknown): void {
  try {
    window.localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento el carrito vive solo durante la visita.
  }
}
