/* app.js: arranque y coordinación. Lee el scroll y el puntero, avanza la flota y reparte el estado
   a la vista activa (escena 3D, o fotos con efectos), al tablero, al registro y al sonido. */
(function () {
  'use strict';
  var R = window.Rastro;
  var raiz = document.documentElement;
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pequena = window.innerWidth < 760;
  var ligero = pequena || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  var ANCHO_INSIGNIA = 178;
  var SIN_FOTOS = [0, 0, 0, 0];

  function $(id) { return document.getElementById(id); }
  function poner(el, texto) { if (el.textContent !== texto) el.textContent = texto; }
  function vibrar(ms) { if (!reducido && navigator.vibrate) navigator.vibrate(ms); }

  raiz.classList.add('js');

  var flota = R.Flota.crear(pequena ? 24 : 34);
  flota.pausado = reducido;
  var escenas = R.Escenas(document.querySelector('.escenario'), { ligero: ligero, reducido: reducido });
  var sonido = R.Sonido();
  var lienzo = $('scene'), destello = document.querySelector('.destello');
  var renderer = null, efectos = null, mapa = null;
  var vistaMapa = false, llueve = !reducido, amanecer = false;
  var W = 0, H = 0, pesos = [1, 0, 0, 0];

  try {
    if (!window.THREE) throw new Error('three no cargó');
    renderer = new window.THREE.WebGLRenderer({ canvas: lienzo, antialias: !ligero, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ligero ? 1.25 : 1.75));
    renderer.setClearColor(0x000000, 0);
    efectos = R.Efectos(window.THREE, escenas, flota, { ligero: ligero, reducido: reducido });
    efectos.lluvia(llueve);
  } catch (error) {
    renderer = efectos = null;
    raiz.classList.add('no3d'); // las fotos, el video y el tablero siguen funcionando
    console.warn('Sin efectos 3D:', error);
  }

  // ---------- Registro y tablero ----------
  var lista = $('log'), aviso = $('aviso'), ultimaAlerta = -1e9;
  /** `silencioso` = no se anuncia a lectores de pantalla (reportes periódicos). */
  function anotar(texto, tipo, silencioso) {
    var li = document.createElement('li');
    li.textContent = new Date().toTimeString().slice(0, 8) + '  ' + texto;
    if (tipo) { li.className = tipo; ultimaAlerta = performance.now(); }
    lista.insertBefore(li, lista.firstChild);
    while (lista.children.length > 4) lista.removeChild(lista.lastChild);
    if (!silencioso) aviso.textContent = texto;
  }

  var rId = $('r-id'), rSpeed = $('r-speed'), rState = $('r-state'), pausa = $('pause');
  var COLOR_ESTADO = { Frenando: '#ff8e92', Acelerando: '#ffb347' };
  function tablero() {
    var v = flota.seleccionado, estado = flota.estado(v);
    poner(rId, v.id);
    poner(rSpeed, Math.round(v.kmh) + ' km/h');
    poner(rState, estado);
    rState.style.color = COLOR_ESTADO[estado] || '';
    poner(pausa, flota.pausado ? 'Reanudar' : 'Pausar');
  }

  // ---------- Acciones ----------
  function avisar(nombre, v) {
    if (vistaMapa) mapa.onda(v, nombre);
    else if (efectos) efectos.evento(nombre, v);
  }
  function seleccionar(v) {
    flota.seleccionar(v);
    anotar(v.id + ' en seguimiento');
    avisar('seleccion', v);
    sonido.efecto('seleccion');
    tablero();
  }
  var ACCIONES = {
    pause: function () { flota.alternarPausa(); },
    next: function () { seleccionar(flota.siguiente()); },
    brake: function () {
      var v = flota.frenar();
      anotar(v.id + ' frenada brusca', 'alert');
      avisar('freno', v);
      sonido.efecto('frenada');
      vibrar(70);
    },
    boost: function () {
      var v = flota.acelerar();
      anotar(v.id + ' supera el límite de velocidad', 'warn');
      avisar('impulso', v);
      sonido.efecto('acelera');
      vibrar(25);
    }
  };

  /** Lo que el texto de cada estación deja libre en pantalla: ahí encuadra la escena 3D su sujeto,
      para que ningún camión quede detrás de un título. Elige entre la derecha del panel, encima o
      debajo (en ese orden de preferencia: así no salta de lado entre estaciones). */
  function huecosLibres() {
    var arriba = W < 760 ? 104 : 72, abajo = document.querySelector('.dock').getBoundingClientRect().top;
    // Un vehículo visto en diagonal es casi el doble de ancho que de alto.
    function cabe(r) { return Math.max(0, Math.min(r[2] - r[0], (r[3] - r[1]) * 1.8)); }
    return secciones.map(function (seccion) {
      var panel = seccion.querySelector('.panel');
      var derecha = panel.offsetLeft + panel.offsetWidth, tope = panel.offsetTop - seccion.offsetTop;
      var mejor = [[derecha, arriba, W, abajo], [0, arriba, W, tope], [0, tope + panel.offsetHeight, W, abajo]]
        .reduce(function (a, b) { return cabe(b) > cabe(a) * 1.1 ? b : a; });
      return { cx: (mejor[0] + mejor[2]) / 2, cy: (mejor[1] + mejor[3]) / 2, ancho: Math.max(1, mejor[2] - mejor[0]) };
    });
  }

  function cambiarVista(aMapa) {
    if (aMapa && !mapa) {
      mapa = R.Mapa3D(window.THREE, renderer, flota, { ligero: ligero, reducido: reducido });
      mapa.medir(W, H, huecosLibres());
      mapa.amanecer(amanecer);
    }
    vistaMapa = aMapa;
    raiz.classList.toggle('vista-mapa', aMapa);
    if (aMapa) escenas.pausarVideo();
  }
  /** La escena 3D es la vista principal; si no se puede construir quedan las fotos. */
  function arrancar3D() {
    var boton = document.querySelector('[data-toggle="mapa"]');
    try {
      if (!renderer) throw new Error('sin WebGL');
      cambiarVista(true);
      boton.setAttribute('aria-pressed', 'true');
    } catch (error) {
      raiz.classList.remove('vista-mapa');
      boton.hidden = true;
      console.warn('Sin escena 3D:', error);
    }
  }
  // Cada ajuste devuelve si quedó activo, para pintar aria-pressed.
  var AJUSTES = {
    lluvia: function () { llueve = !llueve; if (efectos) efectos.lluvia(llueve); return llueve; },
    amanecer: function () {
      amanecer = !amanecer;
      raiz.classList.toggle('amanecer', amanecer);
      if (mapa) mapa.amanecer(amanecer);
      return amanecer;
    },
    sonido: function () { return sonido.alternar(); },
    mapa: function () {
      cambiarVista(!vistaMapa);
      anotar(vistaMapa ? 'Vista 3D' : 'Vista de cámara');
      return vistaMapa;
    }
  };

  document.addEventListener('click', function (e) {
    var accion = e.target.closest('[data-act]');
    if (accion) { ACCIONES[accion.getAttribute('data-act')](); tablero(); return; }
    var ajuste = e.target.closest('[data-toggle]');
    if (ajuste) { ajuste.setAttribute('aria-pressed', AJUSTES[ajuste.getAttribute('data-toggle')]() ? 'true' : 'false'); return; }
    if (e.target.closest('a, button, .panel, .dock, .nav, footer')) return;
    var v = null;
    if (vistaMapa) v = mapa.tocar(e.clientX, e.clientY);
    else if (efectos) { efectos.toque(e.clientX, e.clientY); v = efectos.tocar(e.clientX, e.clientY); }
    if (v) seleccionar(v);
  });
  lienzo.addEventListener('click', function () {}); // iOS solo emite "click" en elementos con escucha propia

  // ---------- Puntero y dedo, tarjetas inclinables ----------
  var objetivoX = 0, objetivoY = 0, mx = 0, my = 0;
  function apuntar(e) {
    objetivoX = e.clientX / window.innerWidth * 2 - 1;
    objetivoY = e.clientY / window.innerHeight * 2 - 1;
  }
  if (!reducido) {
    window.addEventListener('pointermove', apuntar, { passive: true });
    window.addEventListener('pointerdown', apuntar, { passive: true });
    document.querySelectorAll('.panel').forEach(function (p) {
      p.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = p.getBoundingClientRect();
        p.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 9 + 'deg');
        p.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 9 + 'deg');
      });
      p.addEventListener('pointerleave', function () {
        p.style.setProperty('--rx', '0deg');
        p.style.setProperty('--ry', '0deg');
      });
    });
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || !efectos) return;
    var sobre = e.target === lienzo && (vistaMapa ? mapa : efectos).tocar(e.clientX, e.clientY);
    lienzo.style.cursor = sobre ? 'pointer' : '';
  }, { passive: true });

  // ---------- Scroll ----------
  var secciones = Array.prototype.slice.call(document.querySelectorAll('main section'));
  var enlaces = Array.prototype.slice.call(document.querySelectorAll('.nav ul a'));
  var km = $('km'), activoPrevio = -1;
  /** Posición continua del recorrido: 0 = Inicio … 3 = Control. */
  function estacion() {
    var y = window.scrollY, ultima = secciones.length - 1;
    for (var i = 0; i < ultima; i++) {
      var a = secciones[i].offsetTop, b = secciones[i + 1].offsetTop;
      if (y < b) return i + Math.max(0, (y - a) / (b - a));
    }
    return ultima;
  }
  function progreso(s) {
    var doc = raiz.scrollHeight - window.innerHeight;
    km.style.height = (doc > 0 ? window.scrollY / doc * 100 : 0) + '%';
    var activo = Math.round(s);
    if (activo === activoPrevio) return;
    activoPrevio = activo;
    enlaces.forEach(function (l, n) { l.setAttribute('aria-current', n === activo ? 'true' : 'false'); });
  }
  if ('IntersectionObserver' in window) {
    var visor = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) { if (en.isIntersecting) en.target.classList.add('visto'); });
    }, { threshold: 0.3 });
    secciones.forEach(function (s) { visor.observe(s); });
  } else {
    secciones.forEach(function (s) { s.classList.add('visto'); });
  }

  // ---------- Insignia del vehículo seguido ----------
  var insignia = $('insignia'), iId = $('i-id'), iKmh = $('i-kmh');
  var INTOCABLES = Array.prototype.slice.call(document.querySelectorAll('.panel, .dock, .nav, .vivo'));
  /** La insignia nunca pisa el texto, los controles ni el registro: si no cabe, no se muestra. */
  function pisa(x, y) {
    var ancho = insignia.offsetWidth || ANCHO_INSIGNIA, alto = insignia.offsetHeight || 56;
    return INTOCABLES.some(function (el) {
      var r = el.getBoundingClientRect();
      return x < r.right && x + ancho > r.left && y < r.bottom && y + alto > r.top;
    });
  }
  function colocarInsignia() {
    var i = pesos.indexOf(Math.max.apply(null, pesos)), v = flota.seleccionado, p = null;
    if (vistaMapa) p = mapa.posicion(v, W, H);
    else if (pesos[i] > 0.6) {
      if (i === 1 || i === 3) {
        var a = R.Encuadres.FOTOS[i].antena;
        p = escenas.punto(i, a[0], a[1], i === 1);
      } else if (efectos) {
        p = efectos.posicion(i, v);
      }
    }
    // En pantallas anchas la columna izquierda es del texto: ahí la insignia no se muestra.
    var libre = W >= 760 ? Math.min(520, W * 0.42) : 0;
    var visible = !!p && p.x > libre && p.x < W && p.y > 0 && p.y < H;
    var x = 0, y = 0;
    if (visible) {
      x = Math.max(8, Math.min(p.x - 18, W - ANCHO_INSIGNIA - 8));
      y = Math.max(W < 760 ? 104 : 76, p.y - 80);
      visible = !pisa(x, y);
    }
    insignia.classList.toggle('visible', visible);
    if (!visible) return;
    poner(iId, v.id);
    poner(iKmh, Math.round(v.kmh) + ' km/h');
    insignia.classList.toggle('freno', v.freno > 0);
    insignia.classList.toggle('impulso', v.impulso > 0);
    insignia.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
  }

  // ---------- Vida propia: reportes periódicos y resumen ----------
  var relojReporte = 0, relojResumen = 1;
  var nLinea = $('n-linea'), nZona = $('n-zona'), nProm = $('n-prom');
  function vida(dt) {
    relojResumen += dt;
    if (relojResumen > 0.5) {
      relojResumen = 0;
      var enZona = 0, suma = 0;
      flota.vehiculos.forEach(function (v) { if (v.dentro) enZona++; suma += v.kmh; });
      poner(nLinea, String(flota.vehiculos.length));
      poner(nZona, String(enZona));
      poner(nProm, String(Math.round(suma / flota.vehiculos.length)));
    }
    if (flota.pausado) return;
    relojReporte += dt;
    if (relojReporte < 6.5) return;
    relojReporte = 0;
    if (performance.now() - ultimaAlerta < 5000) return; // no tapar un aviso reciente
    var v = flota.vehiculos[Math.floor(Math.random() * flota.vehiculos.length)];
    anotar(v.id + ' reporta ' + Math.round(v.kmh) + ' km/h', '', true);
  }

  function suceso(ev) {
    if (ev.tipo === 'vuelta') {
      if (vistaMapa && ev.v === flota.seleccionado) mapa.saltar();
      return;
    }
    anotar(ev.v.id + ' entró a la geocerca');
    if (vistaMapa || pesos[2] > 0.5) sonido.efecto('geocerca');
    avisar('entrada', ev.v);
  }

  // ---------- Bucle ----------
  var previo = performance.now(), reloj = 0, s = estacion();
  /** Lo que se está dibujando, para las pruebas de navegador (solo lectura). */
  R.ver = function () {
    return { recorrido: s, vista3D: vistaMapa, sujeto: vistaMapa ? mapa.sujeto(s, flota.seleccionado, W, H) : null };
  };
  function cuadro(ahora) {
    var dt = Math.max(0, Math.min((ahora - previo) / 1000, 0.05));
    previo = ahora;
    if (!flota.pausado) reloj += dt;
    var suave = Math.min(1, dt * 6);
    mx += (objetivoX - mx) * suave;
    my += (objetivoY - my) * suave;
    // El recorrido sigue al scroll con un poco de inercia.
    var meta = estacion();
    s = reducido ? meta : s + (meta - s) * (1 - Math.exp(-dt * 7));

    flota.avanzar(dt, vistaMapa ? R.Mapa3D.dentroDeZona : R.Encuadres.dentroDeZona).forEach(suceso);
    var v = flota.seleccionado;
    var estado = {
      s: s, dt: dt, t: reloj, mx: mx, my: my, pausado: flota.pausado,
      frenando: v.freno > 0, acelerando: v.impulso > 0, kmh: v.kmh, visible: !document.hidden
    };
    if (vistaMapa) {
      mapa.cuadro(estado);
      estado.pesos = pesos = SIN_FOTOS; // sobre el mapa queda solo el ambiente: lluvia, niebla y polvo
      efectos.actualizar(estado);
      renderer.autoClear = false;
      renderer.render(efectos.escena, efectos.camara);
      renderer.autoClear = true;
      var frenazo = Math.max(0, Math.min(1, v.freno));
      destello.style.opacity = reducido ? frenazo * 0.3 : frenazo * (0.5 + 0.3 * Math.sin(reloj * 20));
    } else {
      estado.pesos = pesos = escenas.actualizar(estado);
      if (efectos) { efectos.actualizar(estado); renderer.render(efectos.escena, efectos.camara); }
    }
    vida(dt);
    tablero();
    colocarInsignia();
    progreso(meta);
    sonido.actualizar({ lluvia: llueve, pausado: flota.pausado, kmh: v.kmh });
    requestAnimationFrame(cuadro);
  }

  function medir() {
    W = window.innerWidth; H = window.innerHeight;
    escenas.medir(W, H);
    if (!renderer) return;
    renderer.setSize(W, H, false);
    efectos.medir(W, H);
    if (mapa) mapa.medir(W, H, huecosLibres());
  }
  window.addEventListener('resize', medir);
  if (document.fonts) document.fonts.ready.then(medir); // con la tipografía puesta cambia el alto del texto
  document.addEventListener('visibilitychange', function () {
    sonido.suspender(document.hidden);
    if (document.hidden) escenas.pausarVideo();
  });

  document.querySelector('[data-toggle="lluvia"]').setAttribute('aria-pressed', llueve ? 'true' : 'false');
  medir();
  arrancar3D();
  anotar('Flota conectada: ' + flota.vehiculos.length + ' vehículos');
  requestAnimationFrame(cuadro);
})();
