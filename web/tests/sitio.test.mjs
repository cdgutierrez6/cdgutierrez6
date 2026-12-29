// Coherencia del sitio estático: lo que el HTML pide existe, las escenas coinciden con el código y
// los medios siguen comprimidos.  Ejecutar:  npm test  (desde web/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WEB = fileURLToPath(new URL('../', import.meta.url));
const Enc = createRequire(import.meta.url)('../js/encuadres.js');
const html = readFileSync(WEB + 'index.html', 'utf8');
const coincidencias = (patron) => [...html.matchAll(patron)].map((m) => m[1]);

const MB = 1024 * 1024;
const PRESUPUESTO_TOTAL = 5 * MB;
const PRESUPUESTO_VIDEO = 1.5 * MB;
const PRESUPUESTO_VIDEO_MOVIL = 0.6 * MB;

test('cada archivo local que pide la página existe', () => {
  const rutas = coincidencias(/(?:src|href|srcset|data-src|data-src-m)="((?:assets|css|js)\/[^"]+)"/g);
  assert.ok(rutas.length > 20, 'no se leyeron las rutas del HTML');
  assert.deepEqual(rutas.filter((ruta) => !existsSync(WEB + ruta)), []);
});

test('las capas de fotos y las secciones son las de encuadres.js, en el mismo orden', () => {
  const claves = Enc.FOTOS.map((f) => f.clave);
  assert.deepEqual(coincidencias(/data-escena="([^"]+)"/g), claves);
  assert.deepEqual(coincidencias(/<section id="([^"]+)"/g), claves);
});

const archivosDe = (carpeta) => readdirSync(carpeta, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? archivosDe(`${carpeta}${e.name}/`) : [`${carpeta}${e.name}`]));

test('los medios van comprimidos y el celular descarga la versión liviana', () => {
  const peso = (ruta) => statSync(ruta).size;
  const archivos = archivosDe(WEB + 'assets/'); // incluye assets/modelos
  assert.ok(archivos.reduce((suma, ruta) => suma + peso(ruta), 0) <= PRESUPUESTO_TOTAL);
  assert.ok(peso(WEB + 'assets/06-vuelo.mp4') <= PRESUPUESTO_VIDEO);
  assert.ok(peso(WEB + 'assets/06-vuelo-m.mp4') <= PRESUPUESTO_VIDEO_MOVIL);
  const livianos = archivos.filter((ruta) => /-m\.\w+$/.test(ruta));
  assert.ok(livianos.length > 10, 'no se encontraron las versiones móviles');
  for (const liviano of livianos) {
    const original = liviano.replace(/-m(\.\w+)$/, '$1');
    assert.ok(peso(liviano) < peso(original), `${liviano} no es más liviano que ${original}`);
  }
});
