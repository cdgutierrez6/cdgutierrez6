/* mapa3d.js: la vista 3D. Autopista nocturna mojada por la que la cámara avanza con el scroll y sigue
   al vehículo elegido. Los vehículos son los de modelos.js; mientras llegan sus texturas se ven las
   cajas de la primera versión. Se construye la primera vez que se pide y comparte el renderer. */
(function () {
  'use strict';
  var R = window.Rastro = window.Rastro || {};

  var FENCE_Z = -232, FENCE_R = 14;
  var NOCHE = 0x0a1428, ALBA = 0x3a4672;
  var NIEBLA_CERCA = 60, NIEBLA_LEJOS = 300;
  var CARROS = ['sedan', 'suv', 'pickup', 'compacto'];
  var SEGUIMIENTO = 4.5; // rapidez con la que la cámara alcanza su objetivo
  var UNIDADES_POR_KMH = 0.17; // la misma conversión que usa flota.js para avanzar
  var ESPERA_TEXTURAS = 2500; // ms antes de enseñar las cajas o la escena sin el camión cargado

  var RUIDO = [
    'float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'float ruido(vec2 p) {',
    '  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + 1.0), f.x), f.y);',
    '}'
  ].join('\n');

  var CIELO_V = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var CIELO_F = [
    'uniform float amanecer, tiempo; varying vec3 vDir;', RUIDO,
    'void main() {',
    '  vec3 d = normalize(vDir);',
    '  float h = clamp(d.y, 0.0, 1.0);',
    '  vec3 horizonte = mix(vec3(0.27, 0.18, 0.2), vec3(1.0, 0.56, 0.38), amanecer);',
    '  vec3 medio = mix(vec3(0.05, 0.095, 0.22), vec3(0.42, 0.36, 0.56), amanecer);',
    '  vec3 cenit = mix(vec3(0.012, 0.028, 0.085), vec3(0.11, 0.16, 0.36), amanecer);',
    '  vec3 c = mix(horizonte, medio, smoothstep(0.0, 0.13, h));',
    '  c = mix(c, cenit, smoothstep(0.1, 0.55, h));',
    '  vec2 g = floor(vec2(atan(d.z, d.x) * 190.0, d.y * 280.0));',
    '  float estrella = step(0.9972, azar(g)) * smoothstep(0.1, 0.35, h) * (1.0 - amanecer);',
    '  c += estrella * (0.45 + 0.35 * sin(tiempo * 1.7 + azar(g + 3.0) * 40.0));',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  var VIA_V = 'varying vec3 vMundo; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vMundo = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  var VIA_F = [
    'uniform float amanecer; uniform vec3 nieblaColor; uniform vec2 niebla; varying vec3 vMundo;', RUIDO,
    'float zFarola(float z) { return mod(z - 30.0 + 12.0, 24.0) - 12.0; }',
    'void main() {',
    '  float x = vMundo.x, z = vMundo.z, ax = abs(x);',
    '  float enVia = step(ax, 9.4);',
    '  float grano = ruido(vMundo.xz * 7.0) * 0.5 + ruido(vMundo.xz * 1.9) * 0.5;',
    '  float charco = smoothstep(0.5, 0.76, ruido(vMundo.xz * vec2(0.21, 0.06)));',
    '  vec3 c = mix(vec3(0.016, 0.029, 0.055), vec3(0.028, 0.046, 0.082) + grano * 0.035, enVia);',
    '  float discontinua = step(abs(ax - 4.4), 0.09) * step(mod(z, 7.0), 3.2);',
    '  float central = step(abs(ax - 0.24), 0.07);',
    '  float borde = step(abs(ax - 8.7), 0.09);',
    '  vec3 marca = vec3(0.55, 0.64, 0.8) * discontinua + vec3(0.66, 0.46, 0.16) * central + vec3(0.18, 0.5, 0.64) * borde;',
    '  c = mix(c, marca * (0.62 + 0.25 * grano), max(discontinua, max(central, borde)));',
    // Charco de luz bajo cada farola.
    '  float dzL = zFarola(z), dxL = ax - 9.0;',
    '  c += vec3(1.0, 0.62, 0.25) * exp(-dzL * dzL / 30.0 - dxL * dxL / 28.0) * 0.14 * (0.55 + grano);',
    // Reflejo en mojado: el rayo reflejado busca la lámpara a 6 u; la rugosidad lo estira.
    '  vec3 mira = normalize(vMundo - cameraPosition);',
    '  vec3 r = reflect(mira, vec3(0.0, 1.0, 0.0));',
    '  r.x += (ruido(vMundo.xz * vec2(1.4, 0.5)) - 0.5) * 0.05 * (1.0 - charco);',
    '  if (r.y > 0.001) {',
    '    vec3 p = vMundo + r * ((6.0 - vMundo.y) / r.y);',
    '    float dx = abs(p.x) - 11.0, dz = zFarola(p.z);',
    '    float brillo = exp(-dx * dx / (1.2 + (1.0 - charco) * 2.6) - dz * dz / (16.0 + (1.0 - charco) * 34.0));',
    '    float fresnel = 0.1 + 0.9 * pow(1.0 - clamp(-mira.y, 0.0, 1.0), 4.0);',
    '    c += vec3(1.0, 0.66, 0.3) * brillo * fresnel * mix(0.9, 2.3, charco) * enVia;',
    '    c += mix(vec3(0.17, 0.12, 0.17), vec3(0.03, 0.07, 0.17), clamp(r.y * 3.0, 0.0, 1.0)) * fresnel * (0.3 + charco * 0.55) * enVia;',
    '  }',
    '  c = c * (1.0 + 0.5 * amanecer) + amanecer * vec3(0.06, 0.035, 0.04);',
    '  float lejos = smoothstep(niebla.x, niebla.y, length(vMundo - cameraPosition));',
    '  gl_FragColor = vec4(mix(c, nieblaColor, lejos), 1.0);',
    '}'
  ].join('\n');

  var EDIFICIO_V = [
    'varying vec3 vMundo; varying vec3 vCara; varying float vId;',
    'void main() {',
    '  vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0);',
    '  vMundo = p.xyz;',
    '  vCara = normalize(mat3(instanceMatrix) * normal);',
    '  vId = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11;',
    '  gl_Position = projectionMatrix * viewMatrix * p;',
    '}'
  ].join('\n');
  var EDIFICIO_F = [
    'uniform float amanecer; uniform vec3 nieblaColor; uniform vec2 niebla;',
    'varying vec3 vMundo; varying vec3 vCara; varying float vId;', RUIDO,
    'void main() {',
    '  vec3 base = mix(vec3(0.028, 0.048, 0.095), vec3(0.17, 0.14, 0.22), amanecer);',
    '  vec3 c = base * 1.7;',
    '  if (abs(vCara.y) < 0.5) {',
    '    float u = abs(vCara.x) > 0.5 ? vMundo.z : vMundo.x;',
    '    vec2 p = vec2(u / 1.05, vMundo.y / 0.95);',
    '    vec2 celda = floor(p), f = fract(p);',
    '    float vidrio = step(0.18, f.x) * step(f.x, 0.82) * step(0.24, f.y) * step(f.y, 0.76);',
    '    float pisoEncendido = step(0.88, azar(vec2(celda.y, floor(vId))));',
    '    float encendida = step(mix(0.76, 0.34, pisoEncendido), azar(celda + floor(vId)));',
    '    vec3 luz = mix(vec3(1.0, 0.75, 0.42), vec3(0.55, 0.82, 1.0), step(0.8, azar(celda.yx + vId)));',
    '    luz *= 0.4 + 0.6 * azar(celda * 1.3 + vId);',
    '    vec3 ventana = mix(vec3(0.05, 0.09, 0.17), luz, encendida * (1.0 - 0.55 * amanecer));',
    '    float detalle = 1.0 - smoothstep(75.0, 200.0, length(vMundo - cameraPosition));',
    '    c = mix(base + vec3(0.075, 0.058, 0.036), mix(base, ventana, vidrio), detalle);',
    '    c *= 0.65 + 0.35 * smoothstep(0.0, 10.0, vMundo.y);',
    '  }',
    '  float lejos = smoothstep(niebla.x, niebla.y, length(vMundo - cameraPosition));',
    '  gl_FragColor = vec4(mix(c, nieblaColor, lejos), 1.0);',
    '}'
  ].join('\n');

  R.Mapa3D = function (T, renderer, flota, opciones) {
    var ligero = opciones.ligero, reducido = opciones.reducido;
    var canvas = renderer.domElement;
    var scene = new T.Scene();
    scene.background = new T.Color(NOCHE);
    scene.fog = new T.Fog(NOCHE, NIEBLA_CERCA, NIEBLA_LEJOS);
    var camera = new T.PerspectiveCamera(52, 1, 0.3, 1600);

    // Uniforms que comparten carrocerías, vía y cielo.
    var comun = {
      amanecer: { value: 0 },
      tiempo: { value: 0 },
      nieblaColor: { value: new T.Color(NOCHE) },
      niebla: { value: new T.Vector2(NIEBLA_CERCA, NIEBLA_LEJOS) }
    };

    // Luces para las cajas provisionales (las carrocerías calculan la suya).
    var ambiente = new T.AmbientLight(0x8fa8d0, 0.75);
    scene.add(ambiente);
    var sol = new T.DirectionalLight(0xbcd4ff, 0.8);
    sol.position.set(-20, 40, 20);
    scene.add(sol);

    // Azar con semilla: la ciudad sale igual en cada visita.
    var semilla = 7;
    function rnd() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }

    // ---------- Texturas generadas ----------
    function texture(w, h, draw) {
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'));
      return new T.CanvasTexture(c);
    }
    var glowTex = texture(64, 64, function (g) {
      var r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.25, 'rgba(255,255,255,.55)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
    // Dos reflejos suaves (uno por piloto) que se pierden hacia atrás.
    var trailTex = texture(64, 128, function (g) {
      [17, 47].forEach(function (centro) {
        for (var dx = -9; dx <= 9; dx++) {
          var r = g.createLinearGradient(0, 0, 0, 128);
          r.addColorStop(0, 'rgba(255,255,255,' + 0.95 * Math.exp(-dx * dx / 16) + ')');
          r.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = r;
          g.fillRect(centro + dx, 0, 1, 128);
        }
      });
    });

    function glow(color, size, opacity) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: color, transparent: true, opacity: opacity == null ? 1 : opacity, blending: T.AdditiveBlending, depthWrite: false }));
      s.scale.set(size, size, 1);
      return s;
    }

    // ---------- Cielo y vía ----------
    var cielo = new T.Mesh(new T.SphereGeometry(900, 24, 16), new T.ShaderMaterial({
      vertexShader: CIELO_V, fragmentShader: CIELO_F, side: T.BackSide, depthWrite: false,
      uniforms: { amanecer: comun.amanecer, tiempo: comun.tiempo }
    }));
    cielo.renderOrder = -1;
    scene.add(cielo);

    var via = new T.Mesh(new T.PlaneGeometry(700, 1000), new T.ShaderMaterial({
      vertexShader: VIA_V, fragmentShader: VIA_F,
      uniforms: { amanecer: comun.amanecer, nieblaColor: comun.nieblaColor, niebla: comun.niebla }
    }));
    via.rotation.x = -Math.PI / 2;
    via.position.set(0, 0, -300);
    scene.add(via);

    // ---------- Ciudad ----------
    var dummy = new T.Object3D();
    var fachada = new T.ShaderMaterial({
      vertexShader: EDIFICIO_V, fragmentShader: EDIFICIO_F,
      uniforms: { amanecer: comun.amanecer, nieblaColor: comun.nieblaColor, niebla: comun.niebla }
    });
    var edificios = ligero ? 280 : 460;
    var city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), fachada, edificios);
    var balizas = [];
    for (var b = 0; b < edificios; b++) {
      var s = b % 2 ? 1 : -1;
      var w = 4 + rnd() * 7, d = 4 + rnd() * 8, h = 4 + Math.pow(rnd(), 2) * 34;
      var x = s * (19 + rnd() * 70);
      var z = 70 - rnd() * 660;
      // Claro alrededor de la geocerca para que se vea completa.
      if (Math.abs(z - FENCE_Z) < 46 && Math.abs(x) < 44) x = s * (44 + rnd() * 44);
      dummy.position.set(x, h / 2, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      city.setMatrixAt(b, dummy.matrix);
      if (h > 24) balizas.push(x, h + 0.5, z);
    }
    scene.add(city);
    dummy.scale.set(1, 1, 1);

    function nube(posiciones, material) {
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(posiciones, 3));
      var p = new T.Points(geo, material);
      scene.add(p);
      return p;
    }
    var matBalizas = new T.PointsMaterial({ map: glowTex, color: 0xff3b4e, size: 2.4, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    nube(balizas, matBalizas);

    // ---------- Farolas ----------
    var postes = [], lamparas = [];
    for (var lz = 30; lz > -560; lz -= 24) { postes.push([-11.8, lz], [11.8, lz]); }
    var poleMat = new T.MeshBasicMaterial({ color: 0x25395a });
    var mastiles = new T.InstancedMesh(new T.BoxGeometry(0.18, 6.4, 0.18), poleMat, postes.length);
    var brazos = new T.InstancedMesh(new T.BoxGeometry(1.2, 0.12, 0.16), poleMat, postes.length);
    var conoGeo = new T.ConeGeometry(2.8, 6, 20, 1, true);
    var conos = new T.InstancedMesh(conoGeo, new T.MeshBasicMaterial({ color: 0xffa63c, transparent: true, opacity: 0.045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), postes.length);
    postes.forEach(function (p, n) {
      var lado = p[0] < 0 ? -1 : 1;
      dummy.position.set(p[0], 3.2, p[1]); dummy.updateMatrix(); mastiles.setMatrixAt(n, dummy.matrix);
      dummy.position.set(p[0] - lado * 0.5, 6.35, p[1]); dummy.updateMatrix(); brazos.setMatrixAt(n, dummy.matrix);
      dummy.position.set(lado * 11, 3.1, p[1]); dummy.updateMatrix(); conos.setMatrixAt(n, dummy.matrix);
      lamparas.push(lado * 11, 6.2, p[1]);
    });
    scene.add(mastiles, brazos, conos);
    var matLamparas = new T.PointsMaterial({ map: glowTex, color: 0xffc06a, size: 4.2, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    nube(lamparas, matLamparas);

    // Polvo suspendido: refuerza la profundidad al moverse.
    var dustCount = ligero ? 450 : 1000;
    var dustPos = [];
    for (var q = 0; q < dustCount; q++) dustPos.push((rnd() - 0.5) * 120, 1 + rnd() * 40, 60 - rnd() * 520);
    nube(dustPos, new T.PointsMaterial({ map: glowTex, color: 0x9fc4ee, size: 0.3, transparent: true, opacity: 0.7, depthWrite: false }));

    // ---------- Geocerca ----------
    var fence = new T.Group();
    fence.position.set(0, 0, FENCE_Z);
    var wallMat = new T.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.11, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    var wall = new T.Mesh(new T.CylinderGeometry(FENCE_R, FENCE_R, 5, 72, 1, true), wallMat);
    wall.position.y = 2.5;
    fence.add(wall);
    [0.1, 5].forEach(function (y) {
      var ring = new T.Mesh(new T.TorusGeometry(FENCE_R, 0.09, 8, 128), new T.MeshBasicMaterial({ color: 0x4fd8ff }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      fence.add(ring);
    });
    var posts = new T.Group();
    for (var n = 0; n < 24; n++) {
      var a = n / 24 * Math.PI * 2;
      var post = new T.Mesh(new T.BoxGeometry(0.12, 5, 0.12), new T.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.55 }));
      post.position.set(Math.cos(a) * FENCE_R, 2.5, Math.sin(a) * FENCE_R);
      posts.add(post);
    }
    fence.add(posts);
    scene.add(fence);
    var destelloZona = 0;

    // ---------- Vehículos ----------
    var fabrica = R.Modelos.fabrica(T, {
      ligero: ligero, ambiente: comun, brillo: glowTex,
      anisotropia: Math.min(8, renderer.capabilities.getMaxAnisotropy())
    });
    var hitboxes = [];
    var wheelGeo = new T.CylinderGeometry(0.34, 0.34, 0.3, 12);
    var wheelMat = new T.MeshBasicMaterial({ color: 0x03070d });

    /** Vehículo de cajas de la primera versión, a la medida del modelo, mientras carga. */
    function cajas(v, modelo) {
      var g = new T.Group();
      var paint = new T.MeshLambertMaterial({ color: v.color, emissive: v.color, emissiveIntensity: 0.22 });
      var cuerpo = new T.Mesh(new T.BoxGeometry(modelo.ancho, modelo.alto * 0.62, modelo.largo), paint);
      cuerpo.position.y = modelo.alto * 0.55;
      g.add(cuerpo);
      [-1, 1].forEach(function (lado) {
        [-1, 1].forEach(function (eje) {
          var wheel = new T.Mesh(wheelGeo, wheelMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(lado * modelo.ancho * 0.45, 0.34, eje * modelo.largo * 0.32);
          g.add(wheel);
        });
        var head = glow(0xfff2cf, 1.1); head.position.set(lado * modelo.ancho * 0.35, 0.6, -modelo.largo / 2 - 0.1); g.add(head);
        var tail = glow(0xff3b4e, 0.9); tail.position.set(lado * modelo.ancho * 0.35, 0.6, modelo.largo / 2 + 0.1); g.add(tail);
      });
      return g;
    }

    function crearVehiculo(v) {
      var tipo = v.camion ? 'camion' : CARROS[(v.indice + Math.floor(v.indice / 4)) % CARROS.length];
      var g = new T.Group(), carroceria = new T.Group();
      var modelo = fabrica.crear(tipo);
      var provisional = cajas(v, modelo);
      provisional.visible = false;
      carroceria.add(modelo.grupo, provisional);
      g.add(carroceria);
      var espera = setTimeout(function () { provisional.visible = true; }, ESPERA_TEXTURAS);
      modelo.listo.then(function () {
        clearTimeout(espera);
        carroceria.remove(provisional);
      }, function (error) {
        clearTimeout(espera);
        provisional.visible = true;
        console.warn('Sin textura de ' + tipo + ', quedan las cajas:', error);
      });

      // Estela de luz sobre el asfalto mojado, hacia atrás del vehículo.
      var trail = new T.Mesh(new T.PlaneGeometry(modelo.ancho * 1.15, 1), new T.MeshBasicMaterial({ map: trailTex, color: v.sentido < 0 ? 0xff3648 : 0xffd089, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false }));
      trail.rotation.x = -Math.PI / 2;
      g.add(trail);
      var halo = glow(0x4fd8ff, modelo.largo * 1.5, 0.4);
      halo.position.y = 0.6;
      halo.visible = false;
      g.add(halo);
      var hit = new T.Mesh(new T.BoxGeometry(modelo.ancho + 1.2, modelo.alto + 1.6, modelo.largo + 1.5), new T.MeshBasicMaterial({ visible: false }));
      hit.position.y = modelo.alto / 2;
      hit.userData.v = v;
      hitboxes.push(hit);
      g.add(hit);

      if (v.sentido > 0) g.rotation.y = Math.PI;
      scene.add(g);
      return { v: v, group: g, carroceria: carroceria, modelo: modelo, halo: halo, trail: trail, zPrevio: v.z, cabeceo: 0 };
    }
    var vehiculos = flota.vehiculos.map(crearVehiculo);
    function de(v) { return vehiculos[v.indice]; }

    // La escena entra cuando el camión protagonista ya tiene su textura.
    function mostrar() { canvas.style.opacity = 1; }
    canvas.style.opacity = 0;
    de(flota.seleccionado).modelo.listo.then(mostrar, mostrar);
    setTimeout(mostrar, ESPERA_TEXTURAS);

    // Estelas de aire al acelerar: líneas que pasan junto al vehículo seguido.
    var AIRE = ligero ? 36 : 80;
    var aire = new Float32Array(AIRE * 6), rafagas = [];
    for (var f = 0; f < AIRE; f++) {
      rafagas.push({ x: (Math.random() - 0.5) * 15, y: 0.25 + Math.random() * 5.5, z: (Math.random() - 0.5) * 44 });
    }
    var aireGeo = new T.BufferGeometry();
    aireGeo.setAttribute('position', new T.BufferAttribute(aire, 3));
    var matAire = new T.LineBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    var viento = new T.LineSegments(aireGeo, matAire);
    viento.frustumCulled = false;
    scene.add(viento);
    function soplar(v, dt) {
      var meta = v.impulso > 0 && !reducido ? 0.55 : 0;
      matAire.opacity += (meta - matAire.opacity) * Math.min(1, dt * 5);
      viento.visible = matAire.opacity > 0.02;
      if (!viento.visible) return;
      var paso = dt * v.kmh * UNIDADES_POR_KMH * 2.2;
      rafagas.forEach(function (r, i) {
        r.z += paso;
        if (r.z > 22) r.z -= 44;
        var z = v.z - v.sentido * r.z, k = i * 6;
        aire[k] = aire[k + 3] = v.x + r.x;
        aire[k + 1] = aire[k + 4] = r.y;
        aire[k + 2] = z;
        aire[k + 5] = z - v.sentido * (1 + v.kmh * 0.022);
      });
      aireGeo.attributes.position.needsUpdate = true;
    }

    // Agua que levantan las ruedas traseras del vehículo seguido.
    var GOTAS = ligero ? 90 : 220;
    var gotas = new Float32Array(GOTAS * 3), vida = new Float32Array(GOTAS);
    var gotaGeo = new T.BufferGeometry();
    gotaGeo.setAttribute('position', new T.BufferAttribute(gotas, 3));
    var rocio = new T.Points(gotaGeo, new T.PointsMaterial({ map: glowTex, color: 0x9fc6f0, size: 1.1, transparent: true, opacity: 0.075, depthWrite: false }));
    rocio.frustumCulled = false;
    scene.add(rocio);
    function salpicar(m, dt) {
      if (!dt) return;
      var fuerza = Math.min(2, m.v.kmh / 60);
      var cola = m.modelo.largo * 0.36, medio = m.modelo.ancho * 0.45;
      for (var i = 0; i < GOTAS; i++) {
        vida[i] -= dt;
        var k = i * 3;
        if (vida[i] <= 0) {
          vida[i] = 0.25 + Math.random() * 0.5;
          gotas[k] = (i % 2 ? medio : -medio) + (Math.random() - 0.5) * 0.35;
          gotas[k + 1] = 0.1 + Math.random() * 0.2;
          gotas[k + 2] = cola + Math.random() * 0.4;
        } else {
          gotas[k] += (gotas[k] > 0 ? 0.5 : -0.5) * dt;
          gotas[k + 1] += (Math.random() * 1.8 - 0.3) * dt * fuerza;
          gotas[k + 2] += (4 + Math.random() * 5) * dt * fuerza;
        }
      }
      rocio.position.copy(m.group.position);
      rocio.rotation.y = m.group.rotation.y;
      rocio.visible = m.v.kmh > 12;
      gotaGeo.attributes.position.needsUpdate = true;
    }

    // Marcador sobre el vehículo seguido.
    var marker = new T.Group();
    var cone = new T.Mesh(new T.ConeGeometry(0.24, 0.46, 4), new T.MeshBasicMaterial({ color: 0x4fd8ff }));
    cone.rotation.x = Math.PI;
    marker.add(cone);
    marker.add(glow(0x4fd8ff, 1.2, 0.55));
    scene.add(marker);

    // ---------- Ondas ----------
    var waves = [];
    var waveGeo = new T.RingGeometry(0.93, 1, 72);
    function wave(v, color, max, life) {
      var m = new T.Mesh(waveGeo, new T.MeshBasicMaterial({ color: color, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(v.x, 0.12, v.z);
      scene.add(m);
      waves.push({ mesh: m, t: 0, max: max, life: life, v: v });
    }

    // ---------- Cámara según el scroll ----------
    function V(x, y, z) { return new T.Vector3(x, y, z); }
    var elapsed = 0;
    function lateral(x) { return Math.max(-10.6, Math.min(10.6, x)); } // entre las farolas
    /** Posición y punto de mira de cada estación. `angulo` 0 = justo detrás del vehículo. */
    function orbita(v, angulo, radio, altura, adelanteMira, alturaMira) {
      return [
        V(lateral(v.x + Math.sin(angulo) * radio), altura, v.z - v.sentido * Math.cos(angulo) * radio),
        V(v.x, alturaMira, v.z + v.sentido * adelanteMira)
      ];
    }
    // Hueco libre de texto en cada estación (lo calcula app.js) y tamaño del lienzo.
    var huecos = null, anchoLienzo = 1, altoLienzo = 1, anchoLibre = 1;
    /** El hueco en el punto `s` del recorrido, interpolado entre las dos estaciones vecinas. */
    function huecoEn(s) {
      var i = Math.max(0, Math.min(Math.floor(s), huecos.length - 1)), j = Math.min(i + 1, huecos.length - 1);
      var a = huecos[i], b = huecos[j], t = Math.max(0, Math.min(1, s - i));
      return { cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, ancho: a.ancho + (b.ancho - a.ancho) * t };
    }
    /** Corre la cámara para que su objetivo caiga en el centro del hueco. */
    function encuadrar(s) {
      var h = huecoEn(s);
      anchoLibre = h.ancho;
      camera.setViewOffset(anchoLienzo, altoLienzo, anchoLienzo / 2 - h.cx, altoLienzo / 2 - h.cy, anchoLienzo, altoLienzo);
    }
    var FOCAL_POR_ALTO = 0.5 / Math.tan(26 * Math.PI / 180); // del lente normal (52°)
    function distancia(m) {
      // Se aleja lo necesario (sin pasarse) para que el vehículo quepa en el hueco.
      var base = 5 + m.largo * 0.82;
      return Math.max(base, Math.min(base * 1.6, m.largo * altoLienzo * FOCAL_POR_ALTO / (0.9 * anchoLibre)));
    }
    var keys = [
      // Inicio: persecución desde atrás y a un lado, con vaivén.
      function (v, m) { return orbita(v, -0.6 + Math.sin(elapsed * 0.24) * 0.3, distancia(m), m.alto + 1.9, m.largo * 0.2, m.alto * 0.55); },
      // Señal: vuelta completa alrededor, se ve que es 3D. En vertical un camión de lado no cabe:
      // ahí la cámara se mece por detrás.
      function (v, m) {
        if (camera.aspect < 1) {
          return orbita(v, -0.55 + Math.sin(elapsed * 0.35) * 0.4, distancia(m) * 1.1, m.alto + 3.4, 0, m.alto * 0.5);
        }
        var giro = elapsed * 0.3 - 0.9;
        var subida = Math.abs(Math.sin(giro)) * m.largo * 0.2; // de lado hay menos espacio: se sube
        return orbita(v, giro, distancia(m), m.alto + 1.5 + subida, 0, m.alto * 0.5);
      },
      // Geocerca: la zona completa desde arriba (más lejos en vertical).
      function () {
        var k = camera.aspect < 1 ? 1.35 : 1;
        return [V(-30 * k, 30 * k, FENCE_Z + 44 * k), V(0, 0, FENCE_Z - 2)];
      },
      // Control: detrás y arriba, para ver la frenada y el arranque.
      function (v, m) { return orbita(v, -0.3, distancia(m) + 3, m.alto + 3.2, m.largo * 0.55, m.alto * 0.4); }
    ];
    var SIGUE = [1, 1, 0, 1]; // qué tomas persiguen a un vehículo en movimiento
    var camPos = V(0, 16, 52), camLook = V(0, 0, -24), sacudida = V(0, 0, 0);
    var pingT = 0, fov = 52, primero = true, salto = false;

    function actualizarVehiculo(m, dt, pausado, seleccionado) {
      var v = m.v;
      var avance = Math.abs(v.z - m.zPrevio);
      m.zPrevio = v.z;
      if (avance < 20) m.modelo.rodar(avance); // más es la vuelta a la vía, no recorrido
      var vivo = pausado || reducido ? 0 : 1;
      var cabeceo = v.freno > 0 ? -0.028 : v.impulso > 0 ? 0.02 : 0;
      m.cabeceo += (cabeceo - m.cabeceo) * Math.min(1, dt * 6);
      m.group.position.set(v.x, 0, v.z);
      m.group.rotation.y = (v.sentido > 0 ? Math.PI : 0) + v.sentido * (v.carril - v.x) * 0.045;
      m.carroceria.position.y = vivo * Math.sin(elapsed * 11 + v.indice * 1.7) * 0.012;
      m.carroceria.rotation.x = m.cabeceo * (v.camion ? 0.35 : 1);
      var tl = 1 + v.kmh * (v.impulso > 0 ? 0.12 : 0.05);
      m.trail.scale.set(1, tl, 1);
      m.trail.position.set(0, 0.05, m.modelo.largo / 2 + tl / 2);
      m.modelo.estado(v.freno > 0 && Math.sin(elapsed * 22) > -0.3, seleccionado);
      m.halo.visible = v.dentro;
    }

    function cuadro(estado) {
      var dt = estado.dt, move = estado.pausado ? 0 : dt;
      elapsed += move;
      comun.tiempo.value = elapsed;

      var sel = flota.seleccionado, elegido = de(sel);
      vehiculos.forEach(function (m) { actualizarVehiculo(m, dt, estado.pausado, m === elegido); });
      salpicar(elegido, move);
      soplar(sel, move);

      marker.position.set(sel.x, elegido.modelo.alto + 1.1 + Math.sin(elapsed * 3) * 0.18, sel.z);
      cone.rotation.y += move * 2;
      posts.rotation.y += move * 0.25;
      destelloZona = Math.max(0, destelloZona - move * 0.8);
      wallMat.opacity = 0.09 + 0.03 * Math.sin(elapsed * 2.4) + destelloZona * 0.3;
      matBalizas.opacity = Math.sin(elapsed * 3.4) > 0.2 ? 1 : 0.15;

      pingT += move;
      if (pingT > 0.85) { pingT = 0; wave(sel, 0x4fd8ff, 7, 1.5); }
      for (var k = waves.length - 1; k >= 0; k--) {
        var o = waves[k];
        o.t += move;
        var f = o.t / o.life;
        if (f >= 1) { scene.remove(o.mesh); o.mesh.material.dispose(); waves.splice(k, 1); continue; }
        var sc = 1 + f * o.max;
        o.mesh.position.set(o.v.x, 0.12, o.v.z); // la onda viaja con quien la emite
        o.mesh.scale.set(sc, sc, 1);
        o.mesh.material.opacity = 1 - f;
      }

      encuadrar(estado.s);
      var i0 = Math.min(Math.floor(estado.s), keys.length - 1), i1 = Math.min(i0 + 1, keys.length - 1);
      var t = estado.s - i0;
      t = t * t * (3 - 2 * t);
      var A = keys[i0](sel, elegido.modelo), B = keys[i1](sel, elegido.modelo);
      var wantPos = A[0].lerp(B[0], t), wantLook = A[1].lerp(B[1], t);
      // Adelanto que compensa el retraso de la cámara respecto a un objetivo que corre.
      var sigue = SIGUE[i0] + (SIGUE[i1] - SIGUE[i0]) * t;
      var adelanto = sel.sentido * sel.kmh * UNIDADES_POR_KMH / SEGUIMIENTO * sigue * (move ? 1 : 0);
      wantPos.z += adelanto;
      wantLook.z += adelanto;
      wantPos.x += estado.mx * 3.2;
      wantPos.y -= estado.my * 1.8;

      var ease = reducido || primero ? 1 : 1 - Math.exp(-dt * SEGUIMIENTO);
      if (salto) { // el vehículo seguido dio la vuelta a la vía: corte en vez de barrido
        ease = 1; salto = false;
        canvas.style.opacity = 0.2;
        setTimeout(function () { canvas.style.opacity = 1; }, 60);
      }
      primero = false;
      camPos.lerp(wantPos, ease);
      camLook.lerp(wantLook, ease);
      var temblor = sel.freno > 0 && move && !reducido ? Math.min(1, sel.freno) * 0.22 : 0;
      sacudida.set((Math.random() - 0.5) * temblor, (Math.random() - 0.5) * temblor, 0);
      camera.position.copy(camPos).add(sacudida);
      camera.lookAt(camLook);
      cielo.position.copy(camera.position);

      // Al acelerar se abre el lente; en la vuelta de Señal también, para que el camión quepa.
      var enSenal = elegido.modelo.largo > 8 ? Math.max(0, 1 - Math.abs(estado.s - 1)) : 0;
      var wantFov = sel.impulso > 0 && !reducido ? 68 : 52 + 8 * enSenal;
      if (Math.abs(wantFov - fov) > 0.05) {
        fov += (wantFov - fov) * Math.min(1, dt * 4);
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
    }

    /** Las 8 esquinas de una caja apoyada en el suelo y centrada en el origen. */
    function esquinas(ancho, alto, largo) {
      var puntos = [];
      for (var n = 0; n < 8; n++) puntos.push(V((n & 1 ? 0.5 : -0.5) * ancho, n & 2 ? alto : 0, (n & 4 ? 0.5 : -0.5) * largo));
      return puntos;
    }
    /** Rectángulo de pantalla que envuelve unos puntos del mundo; lo de detrás de la cámara no cuenta. */
    function rectangulo(puntos, W, H) {
      var r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      puntos.forEach(function (p) {
        p.applyMatrix4(camera.matrixWorldInverse);
        if (p.z > -camera.near) return;
        p.applyMatrix4(camera.projectionMatrix);
        var x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
        r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x);
        r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y);
      });
      return r;
    }

    var raycaster = new T.Raycaster();
    return {
      cuadro: cuadro,
      /** `libres` = hueco sin texto de cada estación: { cx, cy, ancho } en píxeles. */
      medir: function (W, H, libres) {
        anchoLienzo = W; altoLienzo = H; huecos = libres;
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
      },
      tocar: function (x, y) {
        raycaster.setFromCamera({ x: x / window.innerWidth * 2 - 1, y: -(y / window.innerHeight) * 2 + 1 }, camera);
        var found = raycaster.intersectObjects(hitboxes);
        return found.length ? found[0].object.userData.v : null;
      },
      /** Dónde cae en pantalla lo que la estación enseña (la zona en Geocerca, si no el vehículo).
          Lo leen las pruebas de navegador: dentro del lienzo no hay DOM que medir. */
      sujeto: function (estacion, v, W, H) {
        var m = de(v);
        var puntos = Math.round(estacion) === 2
          ? esquinas(FENCE_R * 2, 5, FENCE_R * 2).map(function (p) { return p.add(fence.position); })
          : esquinas(m.modelo.ancho, m.modelo.alto, m.modelo.largo).map(function (p) { return p.applyMatrix4(m.group.matrixWorld); });
        var r = rectangulo(puntos, W, H);
        r.listo = m.modelo.grupo.visible;
        return r;
      },
      /** Punto de pantalla justo encima del vehículo, para la insignia. */
      posicion: function (v, W, H) {
        var p = V(v.x, de(v).modelo.alto + 1.7, v.z).project(camera);
        return p.z > 1 ? null : { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
      },
      onda: function (v, nombre) {
        if (nombre === 'seleccion') wave(v, 0x4fd8ff, 9, 1.1);
        if (nombre === 'impulso') wave(v, 0xffb347, 10, 0.9);
        if (nombre === 'freno') { wave(v, 0xff5a5f, 16, 1.4); wave(v, 0xff5a5f, 10, 1); }
        if (nombre === 'entrada') destelloZona = 1;
      },
      saltar: function () { salto = true; },
      amanecer: function (si) {
        comun.amanecer.value = si ? 1 : 0;
        comun.nieblaColor.value.setHex(si ? ALBA : NOCHE);
        scene.background.setHex(si ? ALBA : NOCHE);
        scene.fog.color.setHex(si ? ALBA : NOCHE);
        ambiente.intensity = si ? 1.15 : 0.75;
        sol.color.setHex(si ? 0xffc08a : 0xbcd4ff);
        matLamparas.opacity = si ? 0.45 : 1;
        conos.visible = !si;
      }
    };
  };

  R.Mapa3D.dentroDeZona = function (v) {
    var dz = v.z - FENCE_Z;
    return v.carril * v.carril + dz * dz < FENCE_R * FENCE_R;
  };
})();
