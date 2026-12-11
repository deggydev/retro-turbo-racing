// Sonido procedural con Web Audio API: motor, derrape, golpes, poderes y música chiptune.
// La música se programa desde el ciclo principal del juego (no tiene reloj propio).

type Onda = OscillatorType;

class Audio {
  ctx: AudioContext | null = null;
  private maestro!: GainNode;
  private busMusica!: GainNode;
  private busEfectos!: GainNode;
  private ruido!: AudioBuffer;
  private motor: { o1: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
  private chirrido: { f: BiquadFilterNode; g: GainNode } | null = null;
  private sirena: { o: OscillatorNode; g: GainNode } | null = null;
  volMusica = 0.6;
  volEfectos = 0.8;
  musicaActiva = true;

  // música
  private tema = 0;
  private sonando = false;
  private paso = 0;
  private proximo = 0;
  private tempo = 138;

  iniciar() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const c = this.ctx;
    this.maestro = c.createGain();
    this.maestro.gain.value = 0.7;
    this.maestro.connect(c.destination);
    this.busMusica = c.createGain();
    this.busEfectos = c.createGain();
    this.busMusica.connect(this.maestro);
    this.busEfectos.connect(this.maestro);
    this.aplicarVolumen();
    const n = c.sampleRate;
    this.ruido = c.createBuffer(1, n, n);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  aplicarVolumen() {
    if (!this.ctx) return;
    this.busMusica.gain.value = this.musicaActiva ? this.volMusica * 0.35 : 0;
    this.busEfectos.gain.value = this.volEfectos;
  }

  // ---------- motor y derrape (continuos) ----------
  motorEncender() {
    if (!this.ctx || this.motor) return;
    const c = this.ctx;
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'square';
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 600;
    const g = c.createGain();
    g.gain.value = 0;
    o1.connect(f);
    o2.connect(f);
    f.connect(g);
    g.connect(this.busEfectos);
    o1.start();
    o2.start();
    this.motor = { o1, o2, f, g };
    const fuente = c.createBufferSource();
    fuente.buffer = this.ruido;
    fuente.loop = true;
    const bf = c.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 1900;
    bf.Q.value = 3;
    const bg = c.createGain();
    bg.gain.value = 0;
    fuente.connect(bf);
    bf.connect(bg);
    bg.connect(this.busEfectos);
    fuente.start();
    this.chirrido = { f: bf, g: bg };
  }

  motorActualizar(rpm: number, carga: number, turbo: boolean, derrape: number) {
    if (!this.ctx || !this.motor) return;
    const t = this.ctx.currentTime;
    const frec = 42 + rpm * 150 + (turbo ? 25 : 0);
    this.motor.o1.frequency.setTargetAtTime(frec, t, 0.04);
    this.motor.o2.frequency.setTargetAtTime(frec * 0.5, t, 0.04);
    this.motor.f.frequency.setTargetAtTime(400 + carga * 900 + rpm * 500, t, 0.05);
    this.motor.g.gain.setTargetAtTime(0.05 + carga * 0.05, t, 0.05);
    this.chirrido!.g.gain.setTargetAtTime(Math.min(0.16, derrape * 0.16), t, 0.05);
  }

  motorApagar() {
    if (!this.motor || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.motor.g.gain.setTargetAtTime(0, t, 0.05);
    this.chirrido!.g.gain.setTargetAtTime(0, t, 0.05);
    const m = this.motor;
    setTimeout(() => {
      m.o1.stop();
      m.o2.stop();
    }, 300);
    this.motor = null;
    this.chirrido = null;
    this.sirenaPoner(false);
  }

  sirenaPoner(activa: boolean, volumen = 0.05) {
    if (!this.ctx) return;
    if (activa && !this.sirena) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      const g = this.ctx.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(this.busEfectos);
      o.start();
      this.sirena = { o, g };
    }
    if (!this.sirena) return;
    const t = this.ctx.currentTime;
    this.sirena.g.gain.setTargetAtTime(activa ? volumen : 0, t, 0.1);
    if (activa) this.sirena.o.frequency.setValueAtTime(Math.sin(t * 6) > 0 ? 760 : 590, t);
  }

  // ---------- efectos sueltos ----------
  tono(frec: number, dur: number, tipo: Onda = 'square', vol = 0.15, frecFinal?: number, retraso = 0) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + retraso;
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(frec, t);
    if (frecFinal) o.frequency.exponentialRampToValueAtTime(frecFinal, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.busEfectos);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  ruidoCorto(dur: number, vol: number, corte: number, tipo: BiquadFilterType = 'lowpass', retraso = 0) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + retraso;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = corte;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.busEfectos);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
  }

  choque(fuerza = 1) {
    this.ruidoCorto(0.35 + fuerza * 0.2, 0.35 * fuerza + 0.15, 900);
    this.tono(110, 0.25, 'sawtooth', 0.2 * fuerza, 40);
  }
  golpeMuro() {
    this.ruidoCorto(0.15, 0.2, 2500, 'highpass');
  }
  turbo() {
    this.ruidoCorto(0.7, 0.3, 3000, 'bandpass');
    this.tono(200, 0.5, 'sawtooth', 0.08, 600);
  }
  miniTurbo(nivel: number) {
    this.tono(400 + nivel * 200, 0.12, 'square', 0.12, 900 + nivel * 300);
  }
  moneda() {
    this.tono(988, 0.07, 'square', 0.08);
    this.tono(1319, 0.12, 'square', 0.08, undefined, 0.07);
  }
  energia() {
    this.tono(660, 0.1, 'triangle', 0.12, 1320);
  }
  cajaPoder() {
    for (let i = 0; i < 4; i++) this.tono(500 + i * 180, 0.06, 'square', 0.08, undefined, i * 0.05);
  }
  salto() {
    this.tono(260, 0.3, 'triangle', 0.15, 620);
  }
  aterrizaje() {
    this.ruidoCorto(0.12, 0.25, 500);
  }
  explosion() {
    this.ruidoCorto(1.2, 0.6, 700);
    this.tono(80, 0.8, 'sawtooth', 0.25, 30);
  }
  esquive() {
    this.tono(700, 0.08, 'triangle', 0.1, 1100);
  }
  cuenta(final: boolean) {
    this.tono(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.18);
  }
  menuMover() {
    this.tono(520, 0.04, 'square', 0.06);
  }
  menuAceptar() {
    this.tono(660, 0.06, 'square', 0.08);
    this.tono(990, 0.1, 'square', 0.08, undefined, 0.06);
  }
  menuNegar() {
    this.tono(180, 0.15, 'square', 0.1);
  }
  poder(id: string) {
    const tonos: Record<string, [number, number, Onda]> = {
      turbo: [300, 900, 'sawtooth'], escudo: [500, 1000, 'sine'], pulso: [1200, 150, 'square'],
      fantasma: [800, 300, 'triangle'], aceite: [200, 80, 'square'], congelar: [1600, 900, 'triangle'],
      iman: [300, 600, 'square'], onda: [150, 50, 'sawtooth'], reparar: [400, 800, 'triangle'],
      superturbo: [200, 1600, 'sawtooth'],
    };
    const [a, b, o] = tonos[id] ?? [400, 800, 'square'];
    this.tono(a, 0.35, o, 0.14, b);
    if (id === 'onda' || id === 'pulso') this.ruidoCorto(0.4, 0.25, 1200);
  }
  victoria() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tono(f, 0.18, 'square', 0.12, undefined, i * 0.13));
  }
  derrota() {
    [392, 330, 262, 196].forEach((f, i) => this.tono(f, 0.3, 'square', 0.12, undefined, i * 0.22));
  }
  evolucion() {
    for (let i = 0; i < 10; i++) this.tono(300 + i * 90, 0.1, 'square', 0.08, undefined, i * 0.06);
    this.tono(1200, 0.6, 'triangle', 0.12, 1800, 0.65);
  }

  // ---------- música ----------
  musica(tema: number) {
    this.tema = tema;
    this.tempo = 128 + (tema % 4) * 8;
    if (!this.sonando && this.ctx) {
      this.sonando = true;
      this.paso = 0;
      this.proximo = this.ctx.currentTime + 0.1;
    }
  }
  detenerMusica() {
    this.sonando = false;
  }

  // Llamado en cada cuadro por el ciclo principal.
  actualizar() {
    if (!this.ctx || !this.sonando) return;
    const c = this.ctx;
    const dur = 60 / this.tempo / 4; // semicorchea
    while (this.proximo < c.currentTime + 0.15) {
      this.notaMusica(this.paso, this.proximo, dur);
      this.paso = (this.paso + 1) % 256;
      this.proximo += dur;
    }
  }

  private notaMusica(paso: number, t: number, dur: number) {
    const escalas = [
      [0, 3, 7, 10], [0, 4, 7, 11], [0, 3, 7, 12], [0, 5, 7, 10],
    ];
    const progresiones = [
      [0, 8, 3, 10], [0, 5, 7, 3], [0, 10, 8, 7], [0, 3, 5, 7],
    ];
    const base = 45 + (this.tema * 2) % 7; // nota MIDI de la tónica
    const prog = progresiones[this.tema % progresiones.length];
    const acorde = prog[Math.floor(paso / 16) % 4];
    const esc = escalas[this.tema % escalas.length];
    const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
    const p16 = paso % 16;
    // bajo
    if (p16 % 2 === 0) this.notaProg(midi(base + acorde + (p16 % 4 === 2 ? 12 : 0) - 12), t, dur * 1.8, 'square', 0.16);
    // arpegio
    const arp = esc[p16 % 4] + acorde + 12 + (Math.floor(paso / 64) % 2) * 12;
    if (paso % 128 >= 32) this.notaProg(midi(base + arp), t, dur * 0.9, 'square', 0.06);
    // melodía cada negra en la segunda mitad
    if (paso % 128 >= 64 && p16 % 4 === 0) {
      const m = esc[(Math.floor(paso / 4) * 3) % 4] + acorde + 24;
      this.notaProg(midi(base + m), t, dur * 3, 'triangle', 0.1);
    }
    // batería
    if (p16 % 8 === 0) this.bombo(t);
    if (p16 % 8 === 4) this.caja(t);
    if (p16 % 2 === 1) this.platillo(t);
  }

  private notaProg(frec: number, t: number, dur: number, tipo: Onda, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.value = frec;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.busMusica);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private bombo(t: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g);
    g.connect(this.busMusica);
    o.start(t);
    o.stop(t + 0.16);
  }
  private caja(t: number) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1500;
    const g = c.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    s.connect(f);
    f.connect(g);
    g.connect(this.busMusica);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.13);
  }
  private platillo(t: number) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    s.connect(f);
    f.connect(g);
    g.connect(this.busMusica);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.05);
  }
}

export const audio = new Audio();
