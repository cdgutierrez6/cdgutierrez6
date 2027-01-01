/** Ambiente sonoro generado en el navegador: brisa y campanillas. Solo suena si la persona lo activa. */
const NOTAS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

export class Sonido {
  private ctx: AudioContext | null = null;
  private salida: GainNode | null = null;
  private temporizador = 0;

  async activar(): Promise<boolean> {
    try {
      if (!this.ctx) this.preparar();
      await this.ctx!.resume();
      this.salida!.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.4);
      window.clearInterval(this.temporizador);
      this.temporizador = window.setInterval(() => {
        if (Math.random() < 0.65) this.campana(NOTAS[Math.floor(Math.random() * NOTAS.length)]!, 0.035);
      }, 1300);
      this.campana(783.99, 0.05);
      return true;
    } catch {
      return false;
    }
  }

  silenciar(): void {
    window.clearInterval(this.temporizador);
    if (this.ctx && this.salida) this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
  }

  /** Arpegio breve al agregar algo al carrito. */
  celebrar(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.salida || this.salida.gain.value < 0.2) return;
    [0, 2, 4].forEach((n, i) => this.campana(NOTAS[n]!, 0.06, i * 0.09));
  }

  private preparar(): void {
    const ctx = new AudioContext();
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(ctx.destination);

    const ruido = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const datos = ruido.getChannelData(0);
    let previo = 0;
    for (let i = 0; i < datos.length; i++) {
      previo = (previo + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      datos[i] = previo * 2.2;
    }
    const brisa = ctx.createBufferSource();
    brisa.buffer = ruido;
    brisa.loop = true;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 520;
    const volumen = ctx.createGain();
    volumen.gain.value = 0.09;
    brisa.connect(filtro).connect(volumen).connect(salida);
    brisa.start();

    this.ctx = ctx;
    this.salida = salida;
  }

  private campana(frecuencia: number, volumen: number, retraso = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.salida) return;
    const inicio = ctx.currentTime + retraso;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frecuencia;
    env.gain.setValueAtTime(0, inicio);
    env.gain.linearRampToValueAtTime(volumen, inicio + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, inicio + 2.2);
    osc.connect(env).connect(this.salida);
    osc.start(inicio);
    osc.stop(inicio + 2.3);
  }
}

export const sonido = new Sonido();
