// Una sesión de Chrome headless sobre web/ y las mediciones que comparten las pruebas de navegador.
// Las funciones `sonda*` se serializan y corren DENTRO de la página: no pueden usar nada de este archivo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, serveDirectory, launchChrome, sleep } from './headless-chrome.mjs';

export { sleep };
export const WEB = fileURLToPath(new URL('../../', import.meta.url));
const chrome = findChrome();
/** Motivo para saltar las pruebas de navegador, o false si se pueden correr. */
export const skip = chrome.path ? false : chrome.reason;

const ESPERA_MS = 20_000;

/** ¿La página terminó de asentarse en la estación `i`? (sin transiciones en curso ni vista a medias) */
function sondaAsentada(i) {
  const quieta = document.querySelectorAll('main section')[i].classList.contains('visto')
    && document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity);
  const estado = window.Rastro.ver();
  if (estado.vista3D) {
    // En 3D no hay capas en el DOM: el recorrido llegó, el camión tiene textura y el lienzo ya entró.
    return quieta && Math.abs(estado.recorrido - i) < 0.01 && estado.sujeto.listo
      && getComputedStyle(document.getElementById('scene')).opacity === '1';
  }
  const escenas = [...document.querySelectorAll('.escena')];
  return quieta && escenas.every((e, k) => (k === i ? e.style.opacity === '1' : e.style.visibility === 'hidden'))
    && [...escenas[i].querySelectorAll('img')].every((img) => img.complete && img.naturalWidth > 0);
}

/** Mide la estación `indice`; `criticos` es lo que debe verse entero y sin nada encima. */
function sondaDiseno(indice, criticos) {
  const raiz = document.documentElement;
  const ancho = raiz.clientWidth, alto = window.innerHeight;
  const DECORADO = '.escenario, #scene, .shade, .luz-alba, .destello, .sr-only, .km';
  const seVe = (el) => {
    for (let n = el; n && n !== raiz; n = n.parentElement) {
      const e = getComputedStyle(n);
      if (e.display === 'none' || e.visibility === 'hidden' || Number(e.opacity) === 0) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const caja = (r) => ({ x: r.left, y: r.top, r: r.right, b: r.bottom });
  const nombre = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''} "${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  // La caja de un título ocupa todo el panel: lo que importa son las cajas de sus letras.
  const cajaDeTexto = (el) => {
    const rango = document.createRange();
    rango.selectNodeContents(el);
    return [...rango.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map(caja)
      .reduce((a, c) => ({ x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), r: Math.max(a.r, c.r), b: Math.max(a.b, c.b) }));
  };
  const seCruzan = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1;
  const elementos = [...document.body.querySelectorAll('*')].filter((el) => !el.closest(DECORADO) && !el.ownerSVGElement && seVe(el));

  // R1: nada sobresale a los lados.
  const fuera = elementos.filter((el) => { const r = el.getBoundingClientRect(); return r.right > ancho + 0.5 || r.left < -0.5; }).map(nombre);

  // R2: texto y botones críticos enteros y sin nada flotando encima.
  const flotantes = [...document.querySelectorAll('.brand, .nav ul a, .ajuste, .dock, .resumen, .log li, .insignia')]
    .filter(seVe).map((el) => ({ nombre: nombre(el), ...caja(el.getBoundingClientRect()) }));
  const tapados = [];
  for (const el of document.querySelectorAll(criticos)) {
    if (!seVe(el)) { tapados.push(`${nombre(el)} no se ve`); continue; }
    const c = el.matches('.btn') ? caja(el.getBoundingClientRect()) : cajaDeTexto(el);
    if (c.x < -0.5 || c.r > ancho + 0.5 || c.y < -0.5 || c.b > alto + 0.5) tapados.push(`${nombre(el)} se sale de la pantalla (y=${Math.round(c.y)}..${Math.round(c.b)} de ${alto})`);
    for (const f of flotantes) if (seCruzan(c, f)) tapados.push(`${nombre(el)} queda bajo ${f.nombre}`);
  }

  // R3: controles suficientemente grandes y sin pisarse.
  const tactil = matchMedia('(pointer: coarse)').matches;
  const minimo = tactil ? 44 : 24;
  const controles = [...document.querySelectorAll('a[href], button')].filter(seVe)
    .map((el) => ({ nombre: nombre(el), grupo: el.closest('.nav, .dock, section'), ...caja(el.getBoundingClientRect()) }));
  const pequenos = controles.filter((c) => c.r - c.x < minimo - 0.5 || c.b - c.y < minimo - 0.5).map((c) => `${c.nombre} ${Math.round(c.r - c.x)}x${Math.round(c.b - c.y)}`);
  const solapes = controles.flatMap((a, i) => controles.slice(i + 1).filter((b) => a.grupo === b.grupo && seCruzan(a, b)).map((b) => `${a.nombre} con ${b.nombre}`));

  // R4: nada ilegible.
  const tamano = (el) => parseFloat(getComputedStyle(el).fontSize);
  const diminutos = elementos.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && tamano(el) < 12).map(nombre);
  const cuerpo = tactil ? [...document.querySelectorAll('.panel p:not(.fallback)')].filter((p) => tamano(p) < 16).map(nombre) : [];

  // R6: el sujeto sigue en pantalla. En 3D es la caja proyectada del vehículo (o de la geocerca); en
  // fotos, el punto medido de cada imagen (la caja incluye zoom y parallax).
  const fraccionDentro = (c) => (c.x1 > c.x0 && c.y1 > c.y0
    ? Math.max(0, Math.min(c.x1, ancho) - Math.max(c.x0, 0)) * Math.max(0, Math.min(c.y1, alto) - Math.max(c.y0, 0)) / ((c.x1 - c.x0) * (c.y1 - c.y0))
    : 0);
  const estado = window.Rastro.ver();
  let camion = null, sujetoVisible, tapado = 0;
  if (estado.vista3D) {
    const s = estado.sujeto;
    camion = fraccionDentro(s);
    sujetoVisible = seVe(document.getElementById('scene')) && camion > 0;
    // La parte del sujeto que queda detrás del panel de texto de esta estación.
    const p = document.querySelectorAll('main section')[indice].querySelector('.panel').getBoundingClientRect();
    tapado = s.x1 > s.x0 && s.y1 > s.y0
      ? Math.max(0, Math.min(s.x1, p.right) - Math.max(s.x0, p.left)) * Math.max(0, Math.min(s.y1, p.bottom) - Math.max(s.y0, p.top)) / ((s.x1 - s.x0) * (s.y1 - s.y0))
      : 0;
  } else {
    const escena = document.querySelectorAll('.escena')[indice];
    const lienzo = escena.querySelector('.lienzo').getBoundingClientRect();
    const sujeto = window.Rastro.Encuadres.FOTOS[indice].sujeto;
    const sx = lienzo.left + sujeto[0] * lienzo.width, sy = lienzo.top + sujeto[1] * lienzo.height;
    sujetoVisible = sx >= 0 && sx <= ancho && sy >= 0 && sy <= alto;
    const recorte = escena.querySelector('.camion');
    if (recorte) {
      const c = recorte.getBoundingClientRect();
      camion = fraccionDentro({ x0: c.left, y0: c.top, x1: c.right, y1: c.bottom });
    }
  }

  return {
    ancho, scrollAncho: raiz.scrollWidth, bodyAncho: document.body.scrollWidth,
    fuera, tapados, pequenos, solapes, diminutos, cuerpo,
    vista3D: estado.vista3D, sujetoVisible, camion, tapado,
  };
}

export async function abrirSesion() {
  const navegador = await launchChrome(chrome.path);
  const { cdp } = navegador;
  const servidores = [];
  let problemas = [];
  cdp.on('Runtime.exceptionThrown', (p) => problemas.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
  cdp.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') problemas.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  async function servir(carpeta) {
    const servidor = await serveDirectory(carpeta);
    servidores.push(servidor);
    return servidor.origin;
  }
  const origenWeb = await servir(WEB);

  const evaluar = (expresion) => cdp.evaluate(expresion);
  async function esperar(expresion, que) {
    const limite = Date.now() + ESPERA_MS;
    while (!(await evaluar(expresion))) {
      if (Date.now() > limite) throw new Error(`no se cumplió a tiempo: ${que}`);
      await sleep(100);
    }
  }

  async function tamano(ancho, alto, movil) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: movil });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: movil, maxTouchPoints: movil ? 5 : 1 });
  }

  const en3D = () => evaluar('window.Rastro.ver().vista3D');

  async function irA(i) {
    await evaluar(`window.scrollTo({ top: document.querySelectorAll('main section')[${i}].offsetTop, behavior: 'instant' })`);
    await esperar(`(${sondaAsentada})(${i})`, `la estación ${i} queda quieta`);
    // La cámara 3D sigue llegando cuando el recorrido ya llegó; en fotos basta un cuadro para la insignia.
    await sleep(await en3D() ? 900 : 150);
  }

  async function abrir({ ancho, alto, movil = ancho < 1000, reducido = false, bloquear = [], origen = origenWeb }) {
    await tamano(ancho, alto, movil);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducido ? 'reduce' : 'no-preference' }] });
    await cdp.send('Network.setBlockedURLs', { urls: bloquear });
    await cdp.send('Page.navigate', { url: 'about:blank' });
    problemas = [];
    await cdp.send('Page.navigate', { url: origen + '/index.html' });
    await esperar(`location.href.startsWith('${origen}') && document.readyState === 'complete' && document.fonts.status === 'loaded' && !!window.Rastro`, 'la página carga');

    return {
      evaluar,
      esperar,
      irA,
      tamano: async (w, h, m) => { await tamano(w, h, m); await esperar(`innerWidth === ${w}`, `viewport ${w}x${h}`); await sleep(300); },
      irAlFinal: async () => {
        await evaluar(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
        await esperar(`window.Rastro.ver().vista3D ? window.Rastro.ver().recorrido > 2.99 : document.querySelectorAll('.escena')[3].style.opacity === '1'`, 'se llega al final');
        await sleep(600);
      },
      medir: (i, criticos = `main section:nth-of-type(${i + 1}) :is(h1, h2, .station, .panel p:not(.fallback), .row .btn)`) =>
        evaluar(`(${sondaDiseno})(${i}, ${JSON.stringify(criticos)})`),
      /** Clic real (mismo camino que un dedo o el ratón). */
      clic: async (x, y) => {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      },
      fotografiar: async (formato = 'png') => (await cdp.send('Page.captureScreenshot', { format: formato })).data,
      /** Guarda una captura si se definió CAPTURAS=<carpeta>, para mirarlas a ojo. */
      guardar: async (nombre) => {
        if (!process.env.CAPTURAS) return;
        mkdirSync(process.env.CAPTURAS, { recursive: true });
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
        writeFileSync(join(process.env.CAPTURAS, `${nombre}.jpg`), Buffer.from(data, 'base64'));
      },
      get problemas() { return problemas; },
    };
  }

  return {
    abrir,
    servir,
    cdp,
    cerrar: async () => {
      await navegador.close();
      await Promise.all(servidores.map((s) => s.close()));
    },
  };
}
