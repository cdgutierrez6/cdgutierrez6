/* modelos.js: convierte las láminas de Gemini (perfiles.js + atlas) en vehículos 3D.
   La carrocería se levanta por secciones: en cada punto del largo, la altura sale de la vista lateral,
   el ancho de la vista frontal (según la altura) y de la planta (según el largo). Las texturas se
   proyectan desde las cuatro vistas según hacia dónde mira cada cara.
   La geometría es JavaScript puro (se prueba en Node); solo `crear` necesita THREE. */
(function (global) {
  'use strict';
  var R = global.Rastro = global.Rastro || {};

  /** Redondeo de la sección transversal: 2 = elipse, más alto = más cuadrada. */
  var CUADRATURA = 4;

  function interpolar(lista, t) {
    var x = Math.max(0, Math.min(1, t)) * (lista.length - 1);
    var i = Math.min(Math.floor(x), lista.length - 2);
    return lista[i] + (lista[i + 1] - lista[i]) * (x - i);
  }

  /** Medidas en unidades de mundo a partir del largo deseado. */
  function medidas(perfil, largo) {
    var alto = largo * perfil.alto;
    return {
      largo: largo,
      alto: alto,
      ancho: alto * perfil.anchoFrente * perfil.carroceria, // carrocería, sin espejos
      anchoFrente: alto * perfil.anchoFrente,
      anchoCola: alto * perfil.anchoCola,
      anchoPlanta: largo * perfil.anchoPlanta,
      radio: alto * perfil.ruedas.radio
    };
  }

  /** Posición de los ejes: u (0 = frente, 1 = cola) convertida a z local; el frente mira a -z. */
  function ejes(perfil, largo) {
    return perfil.ruedas.u.map(function (u) { return -largo / 2 + u * largo; });
  }

  /** Borde inferior de la carrocería en u: despeje del suelo y pasos de rueda. */
  function fondo(perfil, m, u) {
    var z = -m.largo / 2 + u * m.largo;
    var despeje = m.radio * 0.62;
    var y = Math.max(interpolar(perfil.abajo, u) * m.alto, despeje);
    var arco = m.radio * 1.16;
    ejes(perfil, m.largo).forEach(function (eje) {
      var d = z - eje;
      if (Math.abs(d) < arco) y = Math.max(y, m.radio + Math.sqrt(arco * arco - d * d));
    });
    return y;
  }

  /**
   * Malla cerrada de la carrocería. `cuadratura` mayor = sección más cuadrada (caja del remolque).
   * @returns {{posiciones: number[], indices: number[], medidas: object}}
   */
  function carroceria(perfil, largo, secciones, puntos, cuadratura) {
    var m = medidas(perfil, largo);
    var posiciones = [], indices = [];
    var k = 2 / (cuadratura || CUADRATURA);

    for (var i = 0; i < secciones; i++) {
      var u = i / (secciones - 1);
      var z = -largo / 2 + u * largo;
      var arriba = interpolar(perfil.arriba, u) * m.alto;
      var abajo = Math.min(fondo(perfil, m, u), arriba - 0.02);
      var medio = (arriba + abajo) / 2, mitad = (arriba - abajo) / 2;
      var tope = interpolar(perfil.planta, u);
      for (var j = 0; j < puntos; j++) {
        var a = j / puntos * Math.PI * 2;
        var c = Math.cos(a), s = Math.sin(a);
        var sx = Math.sign(c) * Math.pow(Math.abs(c), k);
        var sy = Math.sign(s) * Math.pow(Math.abs(s), k);
        var y = medio + mitad * sy;
        var semiancho = m.ancho / 2 * Math.min(tope, interpolar(perfil.frente, y / m.alto));
        posiciones.push(sx * semiancho, y, z);
      }
    }
    // Costados: dos triángulos por cuadro, con la cara hacia afuera.
    for (i = 0; i < secciones - 1; i++) {
      for (j = 0; j < puntos; j++) {
        var p = i * puntos + j, q = i * puntos + (j + 1) % puntos;
        indices.push(p, q, p + puntos, q, q + puntos, p + puntos);
      }
    }
    // Tapas delantera y trasera: abanico con vértices propios, para que el borde quede marcado y la
    // vista frontal o trasera no se mezcle con los costados.
    [0, secciones - 1].forEach(function (s0) {
      var inicio = s0 * puntos * 3, borde = posiciones.length / 3, cx = 0, cy = 0;
      var z = posiciones[inicio + 2];
      for (var n = 0; n < puntos; n++) {
        var x = posiciones[inicio + n * 3], y = posiciones[inicio + n * 3 + 1];
        posiciones.push(x, y, z);
        cx += x; cy += y;
      }
      var centro = posiciones.length / 3;
      posiciones.push(cx / puntos, cy / puntos, z);
      for (n = 0; n < puntos; n++) {
        var a1 = borde + n, a2 = borde + (n + 1) % puntos;
        if (s0 === 0) indices.push(centro, a2, a1); else indices.push(centro, a1, a2);
      }
    });
    return { posiciones: posiciones, indices: indices, medidas: m };
  }

  /**
   * Catálogo de la flota: partes de cada vehículo y medidas en unidades de mundo (1 u ≈ 1,5 m).
   * `alto` fija la escala; el largo y el ancho salen de las proporciones de la lámina.
   * `cola` y `cabeza` son la altura de las luces (fracción del alto).
   */
  var CATALOGO = {
    sedan: { partes: [{ modelo: 'sedan', alto: 1.02, cola: 0.62, cabeza: 0.45 }] },
    suv: { partes: [{ modelo: 'suv', alto: 1.14, cola: 0.62, cabeza: 0.48 }] },
    pickup: { partes: [{ modelo: 'pickup', alto: 1.2, cola: 0.6, cabeza: 0.5 }] },
    compacto: { partes: [{ modelo: 'compacto', alto: 1.04, cola: 0.63, cabeza: 0.48 }] },
    camion: {
      solape: 1.7, // la caja se monta sobre el quinto eje de la tractora
      partes: [
        { modelo: 'tracto', alto: 2.5, cabeza: 0.28 },
        { modelo: 'remolque', alto: 2.7, cola: 0.2, cuadratura: 14 }
      ]
    }
  };

  /** Reparte las partes a lo largo del eje z (frente hacia -z) y devuelve el largo total. */
  function disposicion(tipo, perfiles) {
    var def = CATALOGO[tipo];
    var largos = def.partes.map(function (p) { return p.alto / perfiles[p.modelo].alto; });
    var total = largos.reduce(function (a, b) { return a + b; }, 0) - (def.solape || 0) * (largos.length - 1);
    var frente = -total / 2;
    var partes = def.partes.map(function (p, i) {
      var z = frente + largos[i] / 2;
      frente += largos[i] - (def.solape || 0);
      return { def: p, largo: largos[i], z: z };
    });
    return { largo: total, partes: partes };
  }

  /**
   * Todas las ruedas de una parte en una sola malla (una llamada de dibujo). Cada vértice guarda el
   * centro de su rueda para que el shader las haga girar; `cara` distingue el rin de la banda.
   */
  function ruedas(zs, xRueda, radio, grosor, segmentos) {
    var p = [], uv = [], centro = [], cara = [], indices = [];
    zs.forEach(function (z) {
      [-1, 1].forEach(function (lado) {
        var cx = lado * xRueda;
        function vertice(x, a, r, u, v, esCara) {
          p.push(x, radio + r * Math.sin(a), z + r * Math.cos(a));
          uv.push(u, v);
          centro.push(cx, radio, z);
          cara.push(esCara);
          return p.length / 3 - 1;
        }
        var banda = p.length / 3, k, a;
        for (k = 0; k <= segmentos; k++) {
          a = k / segmentos * Math.PI * 2;
          vertice(cx - grosor / 2, a, radio, 0, 0, 0);
          vertice(cx + grosor / 2, a, radio, 0, 0, 0);
        }
        for (k = 0; k < segmentos; k++) {
          var b = banda + k * 2;
          indices.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
        }
        // El rin mira hacia afuera; su textura se voltea en el lado derecho para no verse al revés.
        var x = cx + lado * grosor / 2;
        var medio = vertice(x, 0, 0, 0.5, 0.5, 1), borde = p.length / 3;
        for (k = 0; k <= segmentos; k++) {
          a = k / segmentos * Math.PI * 2;
          vertice(x, a, radio, 0.5 - lado * Math.cos(a) / 2, 0.5 + Math.sin(a) / 2, 1);
        }
        for (k = 0; k < segmentos; k++) indices.push(medio, borde + k, borde + k + 1);
      });
    });
    return { posiciones: p, uv: uv, centro: centro, cara: cara, indices: indices };
  }

  // ---------- A partir de aquí se necesita THREE ----------

  var RUEDA_V = [
    'attribute vec3 centro; attribute float cara;',
    'uniform float giro;',
    'varying vec2 vUv; varying float vCara; varying vec3 vMundo;',
    'void main() {',
    '  vec3 d = position - centro;',
    '  float c = cos(giro), s = sin(giro);',
    '  vec3 p = centro + vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);',
    '  vUv = uv; vCara = cara;',
    '  vec4 mundo = modelMatrix * vec4(p, 1.0);',
    '  vMundo = mundo.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * mundo;',
    '}'
  ].join('\n');

  var RUEDA_F = [
    'uniform sampler2D atlas; uniform vec4 rect; uniform float amanecer;',
    'uniform vec3 nieblaColor; uniform vec2 niebla;',
    'varying vec2 vUv; varying float vCara; varying vec3 vMundo;',
    'void main() {',
    '  vec3 color = vec3(0.028, 0.036, 0.052);',
    '  if (vCara > 0.5) {',
    '    vec4 t = texture2D(atlas, vec2(rect.x + vUv.x * rect.z, 1.0 - rect.y - rect.w + vUv.y * rect.w));',
    '    if (t.a < 0.5) discard;',
    '    color = t.rgb * mix(vec3(0.62, 0.67, 0.82), vec3(0.95, 0.84, 0.76), amanecer);',
    '  }',
    '  float lejos = smoothstep(niebla.x, niebla.y, length(vMundo - cameraPosition));',
    '  gl_FragColor = vec4(mix(color, nieblaColor, lejos), 1.0);',
    '}'
  ].join('\n');

  var VERTICE = [
    'varying vec3 vLocal; varying vec3 vNormalLocal; varying vec3 vMundo; varying vec3 vNormalMundo;',
    'void main() {',
    '  vLocal = position; vNormalLocal = normal;',
    '  vec4 mundo = modelMatrix * vec4(position, 1.0);',
    '  vMundo = mundo.xyz;',
    '  vNormalMundo = normalize(mat3(modelMatrix) * normal);',
    '  gl_Position = projectionMatrix * viewMatrix * mundo;',
    '}'
  ].join('\n');

  var FRAGMENTO = [
    'uniform sampler2D atlas;',
    'uniform vec4 rLateral, rFrente, rPlanta, rCola;', // x, y, ancho, alto de cada vista en el atlas
    'uniform vec4 dim;',       // largo, alto, ancho de planta, ancho frontal
    'uniform float anchoCola, freno, marca, amanecer;',
    'uniform vec3 nieblaColor; uniform vec2 niebla;',
    'varying vec3 vLocal; varying vec3 vNormalLocal; varying vec3 vMundo; varying vec3 vNormalMundo;',
    'vec4 vista(vec4 r, vec2 uv) {',
    '  uv = clamp(uv, 0.002, 0.998);',
    '  return texture2D(atlas, vec2(r.x + uv.x * r.z, 1.0 - r.y - r.w + uv.y * r.w));',
    '}',
    // Las farolas están cada 24 u (z = 30 - 24k), a 6 u de altura y a ±11 u del eje.
    'float zFarola(float z) { return mod(z - 30.0 + 12.0, 24.0) - 12.0; }',
    'void main() {',
    '  vec3 n = normalize(vNormalLocal);',
    '  float u = vLocal.z / dim.x + 0.5;',
    '  float v = vLocal.y / dim.y;',
    '  vec4 lado = vista(rLateral, vec2(u, v));',
    '  vec4 frente = vista(rFrente, vec2(0.5 - vLocal.x / dim.w, v));',
    '  vec4 cola = vista(rCola, vec2(0.5 + vLocal.x / anchoCola, v));',
    '  vec4 planta = vista(rPlanta, vec2(u, 0.5 + vLocal.x / dim.z));',
    '  vec3 peso = pow(abs(n), vec3(4.0));',
    '  float wS = peso.x * lado.a + 0.0001;',
    '  float wF = step(n.z, 0.0) * peso.z * frente.a;',
    '  float wC = step(0.0, n.z) * peso.z * cola.a;',
    '  float wT = step(0.0, n.y) * peso.y * planta.a;',
    '  float suma = wS + wF + wC + wT;',
    '  vec3 base = (lado.rgb * wS + frente.rgb * wF + cola.rgb * wC + planta.rgb * wT) / suma;',
    '  base *= n.y < -0.6 ? 0.2 : 1.0;',
    // Pilotos traseros: rojo puro (la pintura naranja tiene bastante verde y no entra).
    '  float piloto = smoothstep(0.35, 0.6, cola.r) * (1.0 - smoothstep(0.16, 0.26, cola.g)) * (wC / suma);',
    // Noche: la foto de estudio se oscurece y la luz la ponen las farolas, que barren al avanzar.
    '  vec3 color = base * mix(vec3(0.6, 0.56, 0.68), vec3(0.95, 0.8, 0.74), amanecer);',
    '  vec3 m = normalize(vNormalMundo);',
    '  color *= 0.8 + 0.35 * max(dot(m, normalize(vec3(-0.35, 0.8, 0.45))), 0.0);',
    '  vec3 aFarola = vec3((vMundo.x > 0.0 ? 11.0 : -11.0) - vMundo.x, 6.0 - vMundo.y, -zFarola(vMundo.z));',
    '  color += base * vec3(1.0, 0.66, 0.34) * max(dot(m, normalize(aFarola)), 0.0) * 46.0 / dot(aFarola, aFarola);',
    // Reflejo: cielo con horizonte cálido y la línea de farolas sobre la pintura.
    '  vec3 mira = normalize(vMundo - cameraPosition);',
    '  vec3 r = reflect(mira, m);',
    '  float fresnel = pow(1.0 - clamp(dot(-mira, m), 0.0, 1.0), 3.0);',
    '  vec3 cielo = mix(vec3(0.42, 0.3, 0.3), vec3(0.04, 0.09, 0.2), smoothstep(-0.05, 0.45, r.y));',
    '  if (r.y > 0.03) {',
    '    vec3 p = vMundo + r * ((6.0 - vMundo.y) / r.y);',
    '    float dx = abs(p.x) - 11.0, dz = zFarola(p.z);',
    '    cielo += vec3(2.2, 1.5, 0.75) * exp(-dx * dx / 5.0 - dz * dz / 2.5);',
    '  }',
    '  color += cielo * (0.035 + 0.3 * fresnel);',
    '  color += vec3(1.0, 0.07, 0.1) * piloto * (0.75 + 1.6 * freno);',
    '  color = mix(color, vec3(1.0, 0.12, 0.14), freno * 0.28);',
    '  color += vec3(0.25, 0.85, 1.0) * marca * pow(1.0 - abs(dot(mira, m)), 6.0) * 0.45;',
    '  float lejos = smoothstep(niebla.x, niebla.y, length(vMundo - cameraPosition));',
    '  gl_FragColor = vec4(mix(color, nieblaColor, lejos), 1.0);',
    '}'
  ].join('\n');

  /**
   * Fábrica de vehículos. `ambiente` son uniforms compartidos (niebla y amanecer): al cambiarlos
   * una vez cambian en toda la flota.
   */
  function fabrica(T, opciones) {
    var perfiles = R.Perfiles, ligero = opciones.ligero, ambiente = opciones.ambiente;
    var geometrias = {}, rodamientos = {}, faroles = {}, atlas = {}, locales = null;
    var sufijo = ligero ? '-m.webp' : '.webp';

    function origen(nombre) {
      if (global.location.protocol !== 'file:') return Promise.resolve('assets/modelos/' + nombre + sufijo);
      // Abierta con doble clic, el navegador no deja subir a WebGL imágenes del disco: van incrustadas.
      locales = locales || new Promise(function (listo, fallo) {
        var script = document.createElement('script');
        script.src = 'js/texturas-locales.js';
        script.onload = listo;
        script.onerror = fallo;
        document.head.appendChild(script);
      });
      return locales.then(function () { return R.Texturas[nombre]; });
    }

    function textura(nombre) {
      if (!atlas[nombre]) {
        atlas[nombre] = origen(nombre).then(function (url) {
          return new Promise(function (listo, fallo) {
            new T.TextureLoader().load(url, function (t) {
              t.anisotropy = opciones.anisotropia;
              listo(t);
            }, undefined, fallo);
          });
        });
      }
      return atlas[nombre];
    }

    function geometria(parte) {
      var clave = parte.def.modelo;
      if (!geometrias[clave]) {
        var malla = carroceria(perfiles[clave], parte.largo, ligero ? 36 : 60, ligero ? 24 : 40, parte.def.cuadratura);
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(malla.posiciones, 3));
        g.setIndex(malla.indices);
        g.computeVertexNormals();
        geometrias[clave] = { geo: g, m: malla.medidas };
      }
      return geometrias[clave];
    }

    var sombraTex = (function () {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 6, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,.85)');
      gr.addColorStop(0.6, 'rgba(0,0,0,.6)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(c);
    })();
    var vec4 = function (r) { return new T.Vector4(r[0], r[1], r[2], r[3]); };

    function geometriaRuedas(parte, m) {
      var nombre = parte.def.modelo;
      if (!rodamientos[nombre]) {
        var pesado = nombre === 'tracto' || nombre === 'remolque';
        var r = ruedas(ejes(perfiles[nombre], parte.largo), m.ancho / 2 - m.radio * 0.3, m.radio,
          m.radio * (pesado ? 0.95 : 0.72), ligero ? 14 : 24);
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(r.posiciones, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(r.uv, 2));
        g.setAttribute('centro', new T.Float32BufferAttribute(r.centro, 3));
        g.setAttribute('cara', new T.Float32BufferAttribute(r.cara, 1));
        g.setIndex(r.indices);
        rodamientos[nombre] = g;
      }
      return rodamientos[nombre];
    }

    /** Pilotos y faros del vehículo completo como un solo grupo de puntos de luz. */
    var matLuces = new T.PointsMaterial({
      map: opciones.brillo, size: 1.5, vertexColors: true, transparent: true,
      blending: T.AdditiveBlending, depthWrite: false
    });
    function geometriaLuces(tipo, plan) {
      if (!faroles[tipo]) {
        var posiciones = [], colores = [];
        plan.partes.forEach(function (parte) {
          var m = geometria(parte).m, x = m.ancho * 0.34;
          [-x, x].forEach(function (px) {
            if (parte.def.cola) {
              posiciones.push(px, m.alto * parte.def.cola, parte.z + parte.largo / 2 + 0.06);
              colores.push(0.8, 0.12, 0.18);
            }
            if (parte.def.cabeza) {
              posiciones.push(px, m.alto * parte.def.cabeza, parte.z - parte.largo / 2 - 0.06);
              colores.push(1, 0.93, 0.78);
            }
          });
        });
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(posiciones, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(colores, 3));
        faroles[tipo] = g;
      }
      return faroles[tipo];
    }

    /** Devuelve el vehículo al instante; queda invisible hasta que llegan sus texturas. */
    function crear(tipo) {
      var plan = disposicion(tipo, perfiles);
      var grupo = new T.Group(), giros = [], materiales = [], cargas = [], anchoMax = 0, altoMax = 0;
      grupo.visible = false;
      plan.partes.forEach(function (parte) {
        var nombre = parte.def.modelo, perfil = perfiles[nombre], g = geometria(parte), m = g.m;
        var zona = new T.Group();
        zona.position.z = parte.z;
        grupo.add(zona);
        anchoMax = Math.max(anchoMax, m.ancho);
        altoMax = Math.max(altoMax, m.alto);

        var material = new T.ShaderMaterial({
          vertexShader: VERTICE, fragmentShader: FRAGMENTO, side: T.DoubleSide,
          uniforms: {
            atlas: { value: null },
            rLateral: { value: vec4(perfil.atlas.lateral) }, rFrente: { value: vec4(perfil.atlas.frente) },
            rPlanta: { value: vec4(perfil.atlas.planta) }, rCola: { value: vec4(perfil.atlas.cola) },
            dim: { value: new T.Vector4(parte.largo, m.alto, m.anchoPlanta, m.anchoFrente) },
            anchoCola: { value: m.anchoCola },
            freno: { value: 0 }, marca: { value: 0 },
            amanecer: ambiente.amanecer, nieblaColor: ambiente.nieblaColor, niebla: ambiente.niebla
          }
        });
        materiales.push(material);
        zona.add(new T.Mesh(g.geo, material));

        var rodado = new T.ShaderMaterial({
          vertexShader: RUEDA_V, fragmentShader: RUEDA_F, side: T.DoubleSide,
          uniforms: {
            atlas: material.uniforms.atlas, rect: { value: vec4(perfil.atlas.rueda) }, giro: { value: 0 },
            amanecer: ambiente.amanecer, nieblaColor: ambiente.nieblaColor, niebla: ambiente.niebla
          }
        });
        var malla = new T.Mesh(geometriaRuedas(parte, m), rodado);
        zona.add(malla);
        giros.push({ giro: rodado.uniforms.giro, radio: m.radio });

        cargas.push(textura(nombre).then(function (t) { material.uniforms.atlas.value = t; }));
      });
      grupo.add(new T.Points(geometriaLuces(tipo, plan), matLuces));

      var sombra = new T.Mesh(new T.PlaneGeometry(anchoMax * 1.75, plan.largo * 1.12),
        new T.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false }));
      sombra.rotation.x = -Math.PI / 2;
      sombra.position.y = 0.02;
      grupo.add(sombra);

      return {
        grupo: grupo, largo: plan.largo, ancho: anchoMax, alto: altoMax,
        listo: Promise.all(cargas).then(function () { grupo.visible = true; }),
        /** `distancia` recorrida desde el cuadro anterior; hace girar las ruedas. */
        rodar: function (distancia) {
          for (var i = 0; i < giros.length; i++) giros[i].giro.value -= distancia / giros[i].radio;
        },
        estado: function (frenando, marcado) {
          materiales.forEach(function (mt) {
            mt.uniforms.freno.value = frenando ? 1 : 0;
            mt.uniforms.marca.value = marcado ? 1 : 0;
          });
        }
      };
    }

    return { crear: crear };
  }

  R.Modelos = {
    CATALOGO: CATALOGO, interpolar: interpolar, medidas: medidas, ejes: ejes, fondo: fondo,
    carroceria: carroceria, ruedas: ruedas, disposicion: disposicion, fabrica: fabrica
  };
  if (typeof module === 'object' && module.exports) module.exports = R.Modelos;
})(typeof window !== 'undefined' ? window : globalThis);
