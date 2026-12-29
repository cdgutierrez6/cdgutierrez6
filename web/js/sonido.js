/* sonido.js: ambiente sintetizado con WebAudio, sin archivos. Empieza apagado (y el navegador
   además exige un gesto del usuario), así que el contexto se crea en el primer clic. */
(function () {
  'use strict';
  var R = window.Rastro = window.Rastro || {};

  R.Sonido = function () {
    var ctx = null, maestro, ruido, lluvia, rodadura, motorA, motorB, motorVol;
    var encendido = false;

    function bufferDeRuido() {
      var b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }

    function cadena(tipo, frecuencia, q, volumen) {
      var fuente = ctx.createBufferSource();
      fuente.buffer = ruido; fuente.loop = true;
      var filtro = ctx.createBiquadFilter();
      filtro.type = tipo; filtro.frequency.value = frecuencia; filtro.Q.value = q;
      var vol = ctx.createGain();
      vol.gain.value = volumen;
      fuente.connect(filtro); filtro.connect(vol); vol.connect(maestro);
      fuente.start();
      return { filtro: filtro, vol: vol };
    }

    function oscilador(tipo, destino) {
      var o = ctx.createOscillator();
      o.type = tipo; o.frequency.value = 60; o.connect(destino); o.start();
      return o;
    }

    function montar() {
      var Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return false;
      ctx = new Contexto();
      maestro = ctx.createGain(); maestro.gain.value = 0.7; maestro.connect(ctx.destination);
      ruido = bufferDeRuido();
      lluvia = cadena('highpass', 1500, 0.4, 0);
      rodadura = cadena('lowpass', 380, 0.7, 0);
      var filtroMotor = ctx.createBiquadFilter();
      filtroMotor.type = 'lowpass'; filtroMotor.frequency.value = 240;
      motorVol = ctx.createGain(); motorVol.gain.value = 0;
      filtroMotor.connect(motorVol); motorVol.connect(maestro);
      motorA = oscilador('sawtooth', filtroMotor);
      motorB = oscilador('square', filtroMotor);
      return true;
    }

    function hacia(param, valor) { param.setTargetAtTime(valor, ctx.currentTime, 0.08); }

    function golpeDeRuido(desde, hasta, duracion, volumen, q) {
      var t = ctx.currentTime;
      var c = cadena('bandpass', desde, q, 0);
      c.filtro.frequency.setValueAtTime(desde, t);
      c.filtro.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
      c.vol.gain.setValueAtTime(0.0001, t);
      c.vol.gain.exponentialRampToValueAtTime(volumen, t + 0.04);
      c.vol.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
      setTimeout(function () { c.vol.disconnect(); }, (duracion + 0.1) * 1000);
    }

    function tono(desde, hasta, duracion, volumen, retraso) {
      var t = ctx.currentTime + (retraso || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(desde, t);
      o.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volumen, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
      o.connect(g); g.connect(maestro);
      o.start(t); o.stop(t + duracion + 0.05);
    }

    var EFECTOS = {
      frenada: function () { golpeDeRuido(2600, 700, 1.1, 0.5, 9); tono(420, 180, 0.9, 0.08); },
      acelera: function () { golpeDeRuido(300, 2800, 1.3, 0.28, 2); tono(90, 260, 1.2, 0.07); },
      seleccion: function () { tono(880, 1320, 0.16, 0.12); },
      geocerca: function () { tono(660, 660, 0.14, 0.09); tono(990, 990, 0.2, 0.09, 0.14); }
    };

    return {
      encendido: function () { return encendido; },
      alternar: function () {
        if (!ctx && !montar()) return false;
        encendido = !encendido;
        if (encendido) ctx.resume(); else ctx.suspend();
        return encendido;
      },
      actualizar: function (estado) {
        if (!encendido) return;
        hacia(lluvia.vol.gain, estado.lluvia ? 0.07 : 0);
        hacia(rodadura.vol.gain, estado.pausado ? 0 : Math.min(0.16, estado.kmh / 800));
        var f = 38 + estado.kmh * 0.55;
        hacia(motorA.frequency, f);
        hacia(motorB.frequency, f * 1.5);
        hacia(motorVol.gain, estado.pausado ? 0 : 0.06);
      },
      efecto: function (nombre) { if (encendido && EFECTOS[nombre]) EFECTOS[nombre](); },
      /** Calla todo cuando la pestaña se oculta, sin perder el estado del botón. */
      suspender: function (oculto) { if (ctx && encendido) { if (oculto) ctx.suspend(); else ctx.resume(); } }
    };
  };
})();
