// Chrome headless por CDP, sin dependencias: solo APIs de Node (http, child_process, WebSocket global).
// Lo usan los tests que necesitan un navegador de verdad (tests/*.browser.test.mjs).
// Si no hay Chrome (o Node es demasiado viejo), `findChrome()` devuelve `{ path: null, reason }` y esos
// tests se saltan (usar `reason` en el skip) en lugar de fallar: la suite sin navegador sigue siendo la
// fuente de verdad minima.

import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, normalize, resolve, sep } from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Devuelve `{ path, reason }`: `path` es null si no hay Chrome utilizable y `reason` dice por que (para `skip`). */
export function findChrome() {
  if (process.env.SKIP_BROWSER_TESTS) return { path: null, reason: 'SKIP_BROWSER_TESTS esta definida' };
  if (typeof WebSocket !== 'function') return { path: null, reason: 'este Node no trae WebSocket global (hace falta Node 22+)' };
  const path = [process.env.CHROME_PATH, ...CHROME_CANDIDATES].find((candidate) => candidate && existsSync(candidate));
  return path ? { path, reason: '' } : { path: null, reason: 'no se encontro Chrome (define CHROME_PATH)' };
}

/** Sirve una carpeta por HTTP en un puerto libre. Los tests no dependen de ningun servidor externo. */
export function serveDirectory(directory) {
  const base = resolve(directory);
  const server = http.createServer((request, response) => {
    // Una URL mal formada (p. ej. "/%") no debe tumbar el proceso de pruebas: se responde 400.
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch { response.writeHead(400).end(); return; }
    const file = normalize(join(base, pathname === '/' ? '/index.html' : pathname));
    const isInside = file.startsWith(base + sep);
    if (!isInside || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(isInside ? 404 : 403).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': MIME_TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(readFileSync(file));
  });
  return new Promise((ready) => {
    server.listen(0, '127.0.0.1', () => {
      ready({ origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => server.close(done)) });
    });
  });
}

/** Cliente minimo del Chrome DevTools Protocol sobre un WebSocket. */
class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.lastId = 0;
    this.pending = new Map();
    this.handlers = new Map();
    socket.addEventListener('message', (event) => this.#dispatch(JSON.parse(event.data)));
  }

  #dispatch(message) {
    if (message.id && this.pending.has(message.id)) {
      const { resolve: succeed, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message} ${message.error.data ?? ''}`.trim()));
      else succeed(message.result);
    } else if (message.method) {
      for (const handler of this.handlers.get(message.method) ?? []) handler(message.params);
    }
  }

  send(method, params = {}) {
    const id = ++this.lastId;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  on(method, handler) {
    this.handlers.set(method, [...(this.handlers.get(method) ?? []), handler]);
  }

  once(method) {
    return new Promise((done) => {
      const handler = (params) => {
        this.handlers.set(method, this.handlers.get(method).filter((candidate) => candidate !== handler));
        done(params);
      };
      this.on(method, handler);
    });
  }

  /** Evalua una expresion en la pagina y devuelve su valor (serializable). */
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) {
      throw new Error(`evaluate: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
    }
    return result.result.value;
  }
}

async function readDevToolsPort(profileDirectory, timeoutMs) {
  const portFile = join(profileDirectory, 'DevToolsActivePort');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
      if (port > 0) return port;
    }
    await sleep(100);
  }
  throw new Error('Chrome no publico su puerto de depuracion a tiempo');
}

/** Lanza un Chrome headless con un perfil temporal propio y devuelve su cliente CDP. */
export async function launchChrome(chromePath) {
  const profileDirectory = mkdtempSync(join(tmpdir(), 'rastro-chrome-'));
  const process_ = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDirectory}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--hide-scrollbars',
    '--mute-audio',
    '--force-device-scale-factor=1',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore' });

  const exited = new Promise((done) => process_.once('exit', done));
  const close = async () => {
    process_.kill();
    await Promise.race([exited, sleep(5000)]);
    // Solo se borra el perfil que ESTE helper creo (mkdtemp bajo tmpdir con su prefijo): nunca una ruta ajena.
    const owned = resolve(profileDirectory);
    if (!owned.startsWith(resolve(tmpdir()) + sep) || !basename(owned).startsWith('rastro-chrome-')) throw new Error('perfil fuera de tmpdir: no se borra');
    // En Windows los procesos hijos sueltan los archivos del perfil un instante despues: se reintenta.
    try { rmSync(profileDirectory, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 }); } catch { /* perfil temporal: no vale la pena fallar por esto */ }
  };

  try {
    const port = await readDevToolsPort(profileDirectory, 20000);
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = targets.find((target) => target.type === 'page');
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((open, fail) => { socket.addEventListener('open', open); socket.addEventListener('error', fail); });
    return { cdp: new CdpClient(socket), close: async () => { try { socket.close(); } catch { /* ya cerrado */ } await close(); } };
  } catch (error) {
    await close();
    throw error;
  }
}
