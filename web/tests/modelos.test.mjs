// Geometría de los vehículos 3D y coherencia de lo que genera tools/perfilar.py, sin navegador.
// Ejecutar:  npm test  (desde web/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Modelos = require('../js/modelos.js');
const Perfiles = require('../js/perfiles.js');
const Texturas = require('../js/texturas-locales.js');
const Flota = require('../js/flota.js');
const WEB = fileURLToPath(new URL('../', import.meta.url));

const PARTES = [...new Set(Object.values(Modelos.CATALOGO).flatMap((t) => t.partes.map((p) => p.modelo)))];
const VISTAS = ['lateral', 'frente', 'planta', 'cola', 'rueda'];

test('cada parte del catálogo tiene su perfil, sus ejes y su atlas en los dos tamaños', () => {
  for (const nombre of PARTES) {
    const perfil = Perfiles[nombre];
    assert.ok(perfil, `${nombre} sin perfil`);
    for (const vista of VISTAS) {
      const [x, y, w, h] = perfil.atlas[vista];
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.0001 && y + h <= 1.0001, `${nombre}: la vista ${vista} se sale del atlas`);
    }
    assert.ok(perfil.ruedas.u.length >= 2 && perfil.ruedas.u.every((u) => u > 0 && u < 1), `${nombre}: ejes ${perfil.ruedas.u}`);
    for (const sufijo of ['.webp', '-m.webp']) assert.ok(existsSync(`${WEB}assets/modelos/${nombre}${sufijo}`), nombre + sufijo);
  }
});

test('las texturas incrustadas para file:// son las de assets/modelos (regenerar con tools/perfilar.py)', () => {
  assert.deepEqual(Object.keys(Texturas).sort(), [...PARTES].sort());
  for (const [nombre, url] of Object.entries(Texturas)) {
    const archivo = 'data:image/webp;base64,' + readFileSync(`${WEB}assets/modelos/${nombre}-m.webp`).toString('base64');
    assert.ok(url === archivo, `${nombre}: la copia incrustada no es la de ${nombre}-m.webp`);
  }
});

test('interpolar recorre la lista y no se sale por los extremos', () => {
  assert.equal(Modelos.interpolar([0, 10, 20], 0.25), 5);
  assert.equal(Modelos.interpolar([0, 10, 20], -1), 0);
  assert.equal(Modelos.interpolar([0, 10, 20], 2), 20);
});

test('las carrocerías caben en sus medidas y miran hacia afuera', () => {
  for (const tipo of Object.keys(Modelos.CATALOGO)) {
    for (const parte of Modelos.disposicion(tipo, Perfiles).partes) {
      const perfil = Perfiles[parte.def.modelo];
      const { posiciones: p, indices, medidas: m } = Modelos.carroceria(perfil, parte.largo, 36, 24, parte.def.cuadratura);
      const total = p.length / 3;
      assert.ok(p.every(Number.isFinite), `${tipo}: hay coordenadas no numéricas`);
      assert.ok(indices.every((i) => Number.isInteger(i) && i >= 0 && i < total), `${tipo}: índices fuera de rango`);
      for (let v = 0; v < total; v++) {
        assert.ok(Math.abs(p[v * 3]) <= m.ancho / 2 + 1e-6 && p[v * 3 + 1] >= 0 && p[v * 3 + 1] <= m.alto + 1e-6
          && Math.abs(p[v * 3 + 2]) <= m.largo / 2 + 1e-6, `${tipo}/${parte.def.modelo}: vértice ${v} fuera de las medidas`);
      }
      // El shader ilumina y elige la vista según la normal: si una cara queda al revés, se pinta mal.
      let lados = 0, haciaAfuera = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => p.slice(indices[t + k] * 3, indices[t + k] * 3 + 3));
        const ab = b.map((x, k) => x - a[k]), ac = c.map((x, k) => x - a[k]);
        const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
        const largoN = Math.hypot(...n);
        if (largoN < 1e-9) continue;
        if (a[2] === b[2] && b[2] === c[2]) { // tapa delantera o trasera
          assert.ok(Math.sign(n[2]) === Math.sign(a[2]), `${tipo}/${parte.def.modelo}: tapa al revés`);
          continue;
        }
        if (Math.hypot(n[0], n[1]) < 0.5 * largoN) continue; // escalones: la normal mira sobre todo a lo largo
        const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, u = (a[2] + b[2] + c[2]) / 3 / m.largo + 0.5;
        const arriba = Modelos.interpolar(perfil.arriba, u) * m.alto;
        const medio = (arriba + Math.min(Modelos.fondo(perfil, m, u), arriba - 0.02)) / 2;
        lados++;
        if (n[0] * cx + n[1] * (cy - medio) > 0) haciaAfuera++;
      }
      assert.ok(haciaAfuera / lados > 0.97, `${tipo}/${parte.def.modelo}: solo ${Math.round(100 * haciaAfuera / lados)} % de los costados mira afuera`);
    }
  }
});

test('el camión monta el remolque sobre el quinto eje y queda centrado', () => {
  const { largo, partes: [tracto, remolque] } = Modelos.disposicion('camion', Perfiles);
  assert.ok(Math.abs(tracto.largo + remolque.largo - Modelos.CATALOGO.camion.solape - largo) < 1e-9);
  assert.ok(Math.abs(tracto.z - tracto.largo / 2 + largo / 2) < 1e-9, 'la trompa de la tractora es el frente');
  assert.ok(Math.abs(remolque.z + remolque.largo / 2 - largo / 2) < 1e-9, 'la cola del remolque es el final');
});

test('el espacio que flota.js reserva en la vía cubre a cada modelo', () => {
  const flota = Flota.crear(34);
  const reserva = (camion) => flota.vehiculos.find((v) => v.camion === camion).largo;
  for (const tipo of Object.keys(Modelos.CATALOGO)) {
    const { largo } = Modelos.disposicion(tipo, Perfiles);
    assert.ok(largo <= reserva(tipo === 'camion'), `${tipo} mide ${largo.toFixed(2)} y la vía reserva ${reserva(tipo === 'camion')}`);
  }
});

test('las ruedas están a los dos lados y cada vértice gira sobre el centro de la suya', () => {
  const r = Modelos.ruedas([-1, 1.5], 0.8, 0.3, 0.2, 14);
  const total = r.posiciones.length / 3;
  assert.equal(r.uv.length, total * 2);
  assert.equal(r.centro.length, total * 3);
  assert.equal(r.cara.length, total);
  assert.ok(r.indices.every((i) => i < total));
  for (let v = 0; v < total; v++) {
    const [x, y, z] = r.posiciones.slice(v * 3, v * 3 + 3), [cx, cy, cz] = r.centro.slice(v * 3, v * 3 + 3);
    assert.ok(Math.hypot(y - cy, z - cz) <= 0.3 + 1e-9 && Math.abs(x - cx) <= 0.1 + 1e-9, `vértice ${v} fuera de su rueda`);
    assert.ok(Math.abs(Math.abs(cx) - 0.8) < 1e-9 && cy === 0.3 && (cz === -1 || cz === 1.5));
  }
});
