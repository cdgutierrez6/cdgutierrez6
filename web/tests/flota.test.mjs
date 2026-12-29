// Modelo de la flota y geometría de las fotos, sin navegador.  Ejecutar:  npm test  (desde web/)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Flota = require('../js/flota.js');
const Enc = require('../js/encuadres.js');

const DT = 0.05;

/** Avanza `segundos` de simulación y junta los eventos. */
function simular(flota, segundos, estaDentro) {
  const eventos = [];
  for (let t = 0; t < segundos; t += DT) eventos.push(...flota.avanzar(DT, estaDentro));
  return eventos;
}

test('la flota es repetible, sin ids duplicados, y empieza siguiendo al camión naranja', () => {
  const foto = (f) => f.vehiculos.map((v) => [v.id, v.z, v.crucero]);
  const flota = Flota.crear(34);
  assert.deepEqual(foto(flota), foto(Flota.crear(34)));
  assert.equal(new Set(flota.vehiculos.map((v) => v.id)).size, 34);
  assert.equal(flota.seleccionado.id, 'RST-101');
  assert.equal(flota.seleccionado.camion, true);
});

test('frenar detiene al vehículo seguido y después recupera su velocidad', () => {
  const flota = Flota.crear(8);
  const v = flota.frenar();
  assert.equal(flota.estado(v), 'Frenando');
  simular(flota, 2);
  assert.ok(v.kmh < 10, `va a ${v.kmh} km/h tras 2 s de frenada`);
  simular(flota, 7);
  assert.equal(flota.estado(v), 'En ruta');
  assert.ok(Math.abs(v.kmh - v.crucero) < 1);
});

test('acelerar supera el crucero y cancela la frenada', () => {
  const flota = Flota.crear(8);
  const v = flota.frenar();
  flota.acelerar();
  assert.equal(v.freno, 0);
  simular(flota, 2);
  assert.ok(v.kmh > v.crucero * 1.8);
});

test('en pausa nada se mueve; frenar o acelerar reanudan', () => {
  const flota = Flota.crear(8);
  flota.alternarPausa();
  const antes = flota.vehiculos.map((v) => v.z);
  simular(flota, 3);
  assert.deepEqual(flota.vehiculos.map((v) => v.z), antes);
  assert.equal(flota.estado(flota.seleccionado), 'En pausa');
  flota.frenar();
  assert.equal(flota.pausado, false);
});

test('la vía es circular: nadie se sale de ella y cada vuelta se avisa', () => {
  const flota = Flota.crear(34);
  const eventos = simular(flota, 60);
  assert.ok(eventos.some((e) => e.tipo === 'vuelta'));
  for (const v of flota.vehiculos) assert.ok(v.z >= Flota.Z_MIN && v.z <= Flota.Z_MAX, `${v.id} en z=${v.z}`);
});

test('la geocerca deja un silencio entre avisos de entrada', () => {
  const flota = Flota.crear(34);
  const enFranja = (v) => v.z < -200 && v.z > -240;
  const avisos = [];
  for (let paso = 0; paso < 1200; paso++) {
    if (flota.avanzar(DT, enFranja).some((e) => e.tipo === 'entrada')) avisos.push(paso * DT);
  }
  assert.ok(avisos.length > 3, 'en un minuto entran varios vehículos');
  for (let i = 1; i < avisos.length; i++) assert.ok(avisos[i] - avisos[i - 1] > 2.3, `avisos muy juntos en ${avisos[i]} s`);
});

test('"siguiente" recorre toda la flota y vuelve al primero', () => {
  const flota = Flota.crear(5);
  const ids = Array.from({ length: 5 }, () => flota.siguiente().id);
  assert.deepEqual(ids, ['RST-102', 'RST-103', 'RST-104', 'RST-105', 'RST-101']);
});

test('nadie atraviesa al de adelante en su carril, ni frenando en seco; solo los carros adelantan', () => {
  const flota = Flota.crear(34);
  let semilla = 1;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const carril = new Map(flota.vehiculos.map((v) => [v, v.carril]));
  let adelantamientos = 0;
  for (let paso = 0; paso < 1800; paso++) { // 90 s con frenadas y arranques al azar
    if (paso % 60 === 0) {
      flota.seleccionar(flota.vehiculos[Math.floor(azar() * 34)]);
      if (azar() < 0.5) flota.frenar(); else flota.acelerar();
    }
    flota.avanzar(DT);
    for (const v of flota.vehiculos) {
      if (v.carril !== carril.get(v)) {
        assert.equal(v.camion, false, `el camión ${v.id} cambió de carril`);
        adelantamientos++;
        carril.set(v, v.carril);
      }
      for (const o of flota.vehiculos) {
        if (o !== v && o.carril === v.carril) assert.ok(Flota.hueco(v, o) > -0.01, `${v.id} pisa a ${o.id} en el paso ${paso}`);
      }
    }
  }
  assert.ok(adelantamientos > 0, 'en 90 s alguien adelanta');
});

test('cada carril de la flota existe sobre la foto de la autopista', () => {
  // Si se agrega un carril en flota.js sin medirlo en la foto, los marcadores salen en NaN.
  for (const v of Flota.crear(34).vehiculos) {
    const p = Enc.enAutopista(v);
    assert.ok(Number.isFinite(p.u) && Number.isFinite(p.v), `${v.id} (carril ${v.carril}) sin posición en la foto`);
  }
});

test('en la autopista, lo que se acerca baja en la foto y se ve más grande', () => {
  const lejos = Enc.enAutopista({ carril: 2.3, z: -400 });
  const cerca = Enc.enAutopista({ carril: 2.3, z: 30 });
  assert.ok(cerca.v > lejos.v && cerca.cercania > lejos.cercania);
});

test('la geocerca contiene el centro del patio y no los extremos de la vía', () => {
  const medio = (Flota.Z_MIN + Flota.Z_MAX) / 2;
  assert.equal(Enc.dentroDeZona({ carril: 2.3, z: medio }), true);
  assert.equal(Enc.dentroDeZona({ carril: 2.3, z: Flota.Z_MIN }), false);
  assert.equal(Enc.dentroDeZona({ carril: 2.3, z: Flota.Z_MAX }), false);
});
