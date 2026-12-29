// Los botones hacen lo que dicen en la vista 3D (la principal), en la de fotos y cuando Three.js no carga.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { abrirSesion, sleep, skip, WEB } from './helpers/pagina.mjs';

const PLAZO = { skip, timeout: 120_000 };

let sesion;
before(async () => { if (!skip) sesion = await abrirSesion(); });
after(async () => { await sesion?.cerrar(); });

const leer = (pagina, id) => pagina.evaluar(`document.getElementById('${id}').textContent`);
const pulsar = (pagina, selector) => pagina.evaluar(`document.querySelector('${selector}').click()`);
const primerAviso = (pagina) => pagina.evaluar(`document.querySelector('#log li').textContent`);
const activado = (pagina, nombre) => pagina.evaluar(`document.querySelector('[data-toggle="${nombre}"]').getAttribute('aria-pressed') === 'true'`);
const vista3D = (pagina) => pagina.evaluar('window.Rastro.ver().vista3D');

/** Clic real en el centro de donde la escena 3D dice que está el vehículo seguido. */
async function tocarSeguido(pagina) {
  const punto = await pagina.evaluar(`(() => { const s = window.Rastro.ver().sujeto; return { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 }; })()`);
  await pagina.clic(punto.x, punto.y);
}

test('3D: frenar, acelerar, pausar, cambiar de vehículo y seguirlo al tocarlo', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 1366, alto: 657 });
  await pagina.irA(0);
  await pulsar(pagina, '.dock [data-act="brake"]');
  assert.equal(await leer(pagina, 'r-state'), 'Frenando');
  assert.match(await primerAviso(pagina), /RST-101 frenada brusca/);
  await pulsar(pagina, '.dock [data-act="boost"]');
  assert.equal(await leer(pagina, 'r-state'), 'Acelerando');
  await pulsar(pagina, '#pause');
  assert.equal(await leer(pagina, 'r-state'), 'En pausa');
  assert.equal(await leer(pagina, 'pause'), 'Reanudar');
  await sleep(900); // en pausa nada se cruza por delante: el clic cae en el vehículo seguido
  await tocarSeguido(pagina);
  assert.match(await primerAviso(pagina), /RST-101 en seguimiento/);
  await pulsar(pagina, '.dock [data-act="next"]');
  assert.equal(await leer(pagina, 'r-id'), 'RST-102');
  await sleep(1500); // la cámara viaja hasta el nuevo vehículo
  await tocarSeguido(pagina);
  assert.match(await primerAviso(pagina), /RST-102 en seguimiento/);
  await pulsar(pagina, '#pause');
  assert.equal(await leer(pagina, 'r-state'), 'En ruta');
  assert.deepEqual(pagina.problemas, []);
});

test('lluvia, amanecer y sonido se encienden y se apagan; el botón 3D pasa a las fotos y vuelve', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 390, alto: 844 });
  await pagina.irA(1);
  for (const nombre of ['lluvia', 'amanecer', 'sonido']) {
    const antes = await activado(pagina, nombre);
    await pulsar(pagina, `[data-toggle="${nombre}"]`);
    await sleep(700);
    assert.equal(await activado(pagina, nombre), !antes, nombre);
    await pulsar(pagina, `[data-toggle="${nombre}"]`);
    assert.equal(await activado(pagina, nombre), antes, nombre);
  }

  assert.equal(await vista3D(pagina), true);
  assert.equal(await activado(pagina, 'mapa'), true);
  await pulsar(pagina, '[data-toggle="mapa"]');
  assert.equal(await activado(pagina, 'mapa'), false);
  await pagina.irA(1);
  assert.equal(await pagina.evaluar(`getComputedStyle(document.querySelector('.escenario')).display !== 'none'`), true);
  // La foto representa al vehículo seguido: tocar el camión no debe saltar a otro.
  await pulsar(pagina, '.dock [data-act="next"]');
  const centro = await pagina.evaluar(`(() => { const r = document.querySelector('.camion').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await pagina.clic(centro.x, centro.y);
  assert.equal(await leer(pagina, 'r-id'), 'RST-102');
  assert.match(await primerAviso(pagina), /RST-102 en seguimiento/);
  await pulsar(pagina, '.dock [data-act="brake"]');
  assert.equal(await leer(pagina, 'r-state'), 'Frenando');

  await pulsar(pagina, '[data-toggle="mapa"]');
  assert.equal(await vista3D(pagina), true);
  await pagina.irA(1);
  assert.deepEqual(pagina.problemas, []);
});

test('sin Three.js quedan las fotos, el video y el tablero', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 1366, alto: 657, bloquear: ['*three.min.js*'] });
  await pagina.irA(3);
  assert.equal(await vista3D(pagina), false);
  assert.equal(await pagina.evaluar(`document.documentElement.classList.contains('no3d')`), true);
  assert.equal(await pagina.evaluar(`getComputedStyle(document.querySelector('.escenario')).display !== 'none'`), true);
  await pulsar(pagina, '.dock [data-act="brake"]');
  assert.equal(await leer(pagina, 'r-state'), 'Frenando');
  assert.deepEqual(pagina.problemas, []);
});

test('abierta con doble clic (file://) la escena 3D usa las texturas incrustadas', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 1366, alto: 657, origen: pathToFileURL(WEB).href.replace(/\/$/, '') });
  await pagina.irA(0); // solo se asienta cuando el camión ya tiene textura
  assert.equal(await pagina.evaluar('location.protocol'), 'file:');
  assert.equal(await vista3D(pagina), true);
  assert.deepEqual(pagina.problemas, []);
});
