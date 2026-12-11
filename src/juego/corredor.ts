import { type DefVehiculo, fisicaDe, statsConEvolucion, type Fisica } from '../config/vehiculos';
import type { IdPoder } from '../config/poderes';
import { ModeloVehiculo, type EstadoVisual, VISUAL_QUIETO } from '../mundo/vehiculo3d';
import type { Trazado } from '../mundo/trazado';
import { limitar } from '../nucleo/azar';

export interface Entradas {
  acel: number; freno: number; giro: number;
  derrape: boolean; turbo: boolean; poder: boolean; truco: boolean;
}
export const SIN_ENTRADA = (): Entradas => ({ acel: 0, freno: 0, giro: 0, derrape: false, turbo: false, poder: false, truco: false });

export interface Modificadores { agarre: number; viento: number; maxMult: number }

export type EventoFisico =
  | { tipo: 'muro'; impacto: number }
  | { tipo: 'miniturbo'; nivel: number }
  | { tipo: 'aterrizaje'; fuerza: number };

export const RESPAWN = 2.4;

// Un vehículo en carrera: física arcade, estados y datos de clasificación.
export class Corredor {
  def: DefVehiculo;
  fis: Fisica;
  modelo: ModeloVehiculo;
  entrada = SIN_ENTRADA();
  // física
  x = 0; y = 0; z = 0; yaw = 0;
  vx = 0; vz = 0; vy = 0;
  altura = 0;
  enAire = false;
  vF = 0;
  vR = 0;
  acelLong = 0;
  lateral = 0;
  pendiente = 0;
  // turbo y derrape
  turbo: number;
  turboMax: number;
  usandoTurbo = false;
  impulsoT = 0;
  impulsoF = 0;
  cargaDerrape = 0;
  derrapando = false;
  // estados
  vida: number;
  vidaMax: number;
  destruidoT = 0;
  invulT = 0;
  escudoT = 0;
  fantasmaT = 0;
  congeladoT = 0;
  pulsoT = 0;
  imanT = 0;
  aceiteT = 0;
  dosRuedasT = 0;
  choqueT = 0;
  esquiveT = 0;
  trucoEspera = 0;
  poder: IdPoder | null = null;
  ruleta = 0; // animación de la caja de poder
  // carrera
  idx = 0;
  s = 0;
  lat = 0;
  vueltas = 0;
  sigCk = 0;
  ckTotal = 0;
  progreso = 0;
  terminado = false;
  tiempoFinal = 0;
  inicioVuelta = 0;
  mejorVuelta = 0;
  ultimaVuelta = 0;
  tiemposCk: number[] = [];
  eliminado = false;
  posicion = 1;
  monedas = 0;
  miniturbos = 0;
  danoRecibido = 0;
  puntos = 0;
  velMaxAlcanzada = 0;
  eventos: EventoFisico[] = [];

  constructor(public id: number, public nombre: string, def: DefVehiculo, public color: number, public evo: number, public esJugador: boolean, skin = 'liso', calco = 'ninguna') {
    this.def = def;
    this.fis = fisicaDe(statsConEvolucion(def.stats, evo), def.tipo);
    this.modelo = new ModeloVehiculo(def, color, evo, { W: this.fis.ancho, L: this.fis.largo }, skin, calco);
    this.vidaMax = this.vida = this.fis.vida;
    this.turboMax = this.fis.turbo;
    this.turbo = this.turboMax * 0.4;
  }

  colocar(tr: Trazado, s: number, lat: number) {
    const p = tr.punto(s, lat);
    this.x = p.x;
    this.z = p.z;
    this.y = p.y;
    this.yaw = p.yaw;
    this.vx = this.vz = this.vy = 0;
    this.idx = p.i;
    this.s = s;
    this.lat = lat;
  }

  get rapidez() {
    return Math.hypot(this.vx, this.vz);
  }

  paso(dt: number, tr: Trazado, m: Modificadores) {
    const f = this.fis;
    const e = this.entrada;
    for (const k of ['invulT', 'escudoT', 'fantasmaT', 'congeladoT', 'pulsoT', 'imanT', 'aceiteT', 'dosRuedasT', 'choqueT', 'esquiveT', 'impulsoT', 'trucoEspera'] as const)
      if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);

    let fx = -Math.sin(this.yaw);
    let fz = -Math.cos(this.yaw);
    let rx = Math.cos(this.yaw);
    let rz = -Math.sin(this.yaw);
    let vF = this.vx * fx + this.vz * fz;
    let vR = this.vx * rx + this.vz * rz;
    const destruido = this.destruidoT > 0;

    let maxV = f.velMax * m.maxMult;
    let acel = f.acel;
    if (this.impulsoT > 0) maxV *= 1 + this.impulsoF;
    if (this.pulsoT > 0) { maxV *= 0.6; acel *= 0.5; }
    if (this.congeladoT > 0) { maxV *= 0.75; acel *= 0.25; }
    if (this.dosRuedasT > 0) maxV *= 0.92;

    this.usandoTurbo = !destruido && e.turbo && this.turbo > 0 && vF > 5 && !this.enAire;
    if (this.usandoTurbo) {
      this.turbo = Math.max(0, this.turbo - dt);
      maxV *= 1.3;
    } else this.turbo = Math.min(this.turboMax, this.turbo + dt * 0.04);

    // truco: ir en dos ruedas
    if (e.truco && this.trucoEspera <= 0 && vF > 12 && !this.enAire && !destruido) {
      this.dosRuedasT = 1.6;
      this.trucoEspera = 3;
    }

    let empuje = 0;
    if (!this.enAire) {
      if (!destruido) {
        if (e.acel > 0 && vF < maxV) empuje += acel * e.acel * (1 - 0.55 * Math.max(0, vF) / maxV);
        if (this.usandoTurbo) empuje += 14;
        if (this.impulsoT > 0) empuje += 10 + 25 * this.impulsoF;
        if (e.freno > 0) empuje -= vF > 1 ? f.frenado * e.freno : acel * 0.6 * e.freno;
      } else empuje -= vF * 2;
      empuje -= vF * 0.05 + (e.acel > 0 || Math.abs(vF) < 0.5 ? 0 : Math.sign(vF) * 1.5);
      if (vF > maxV) empuje -= (vF - maxV) * 1.6;
    }
    const vPrevio = vF;
    vF = Math.max(-12, vF + empuje * dt);

    // dirección: menos giro a velocidad punta, más al derrapar
    const rapidez = Math.abs(vF);
    let tasa = f.giro * limitar(rapidez / 10, 0, 1) * (1 - 0.42 * limitar(rapidez / f.velMax, 0, 1));
    let agarre = f.agarre * m.agarre;
    const derrape = !destruido && e.derrape && rapidez > 14 && !this.enAire;
    if (derrape) {
      tasa *= 1.5;
      agarre *= 0.28;
    }
    if (this.aceiteT > 0) {
      agarre *= 0.12;
      tasa *= 0.4;
      this.yaw += Math.sin(this.aceiteT * 16) * 2.2 * dt;
    }
    if (this.enAire) {
      tasa *= 0.25;
      agarre = 0.3;
    }
    const giro = destruido ? 0 : e.giro;
    const tasaYaw = -giro * tasa * (vF >= 0 ? 1 : -1);
    this.yaw += tasaYaw * dt;
    vR *= Math.exp(-agarre * dt);
    vR += m.viento * dt;

    // derrape controlado: cargar y soltar da mini turbo
    if (derrape && Math.abs(vR) > 2.5 && Math.abs(giro) > 0.2) this.cargaDerrape += dt;
    if (!derrape && this.derrapando) {
      if (this.cargaDerrape > 0.7) {
        const nivel = this.cargaDerrape > 2.2 ? 3 : this.cargaDerrape > 1.4 ? 2 : 1;
        this.impulsoT = 0.5 + 0.35 * nivel;
        this.impulsoF = 0.07 * nivel;
        this.turbo = Math.min(this.turboMax, this.turbo + 0.25 * nivel);
        this.miniturbos++;
        this.eventos.push({ tipo: 'miniturbo', nivel });
      }
      this.cargaDerrape = 0;
    }
    this.derrapando = derrape;

    fx = -Math.sin(this.yaw);
    fz = -Math.cos(this.yaw);
    rx = Math.cos(this.yaw);
    rz = -Math.sin(this.yaw);
    this.vx = fx * vF + rx * vR;
    this.vz = fz * vF + rz * vR;
    this.vF = vF;
    this.vR = vR;
    this.acelLong = (vF - vPrevio) / Math.max(dt, 1e-4);
    this.lateral = -tasaYaw * vF;

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // contención: muros a los costados
    const p = tr.proyectar(this.x, this.z, this.idx);
    this.idx = p.i;
    this.s = p.s;
    this.lat = p.lat;
    this.pendiente = p.pendiente;
    const lim = tr.ancho / 2 + 1.1 - f.ancho / 2;
    if (Math.abs(p.lat) > lim) {
      const sg = Math.sign(p.lat);
      const exceso = Math.abs(p.lat) - lim;
      this.x -= p.rx * sg * exceso;
      this.z -= p.rz * sg * exceso;
      this.lat = sg * lim;
      const vn = this.vx * p.rx + this.vz * p.rz;
      if (vn * sg > 0) {
        this.vx -= p.rx * vn * 1.4;
        this.vz -= p.rz * vn * 1.4;
        const perdida = 1 - Math.min(0.3, Math.abs(vn) * 0.025);
        this.vx *= perdida;
        this.vz *= perdida;
        if (Math.abs(vn) > 3) this.eventos.push({ tipo: 'muro', impacto: Math.abs(vn) });
      }
      // el muro endereza el auto para que resbale a lo largo y no se quede trabado de frente
      const haciaAdelante = fx * p.tx + fz * p.tz >= 0 ? 1 : -1;
      const meta = Math.atan2(-p.tx * haciaAdelante, -p.tz * haciaAdelante);
      let dif = meta - this.yaw;
      dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      this.yaw += dif * Math.min(1, 5 * dt);
    }

    // altura: saltos con gravedad, si no pegado al asfalto
    if (this.enAire) {
      this.vy -= 28 * dt;
      this.altura += this.vy * dt;
      if (this.altura <= 0) {
        if (this.vy < -6) this.eventos.push({ tipo: 'aterrizaje', fuerza: -this.vy });
        this.altura = 0;
        this.vy = 0;
        this.enAire = false;
      }
    }
    this.y = p.y;
    this.velMaxAlcanzada = Math.max(this.velMaxAlcanzada, vF);
  }

  saltar(fuerza: number) {
    if (this.enAire) return;
    this.enAire = true;
    this.vy = fuerza;
    this.altura = 0.05;
  }

  danar(cantidad: number): boolean {
    if (this.invulT > 0 || this.destruidoT > 0 || this.fantasmaT > 0) return false;
    if (this.escudoT > 0) {
      this.escudoT = 0;
      this.invulT = 0.8;
      return false;
    }
    this.vida = Math.max(0, this.vida - cantidad);
    this.danoRecibido += cantidad;
    this.choqueT = 0.5;
    this.invulT = 0.6;
    if (this.vida <= 0) this.destruidoT = RESPAWN;
    return true;
  }

  visual(): EstadoVisual {
    const v = VISUAL_QUIETO();
    v.vel = this.vF;
    v.giro = this.destruidoT > 0 ? 0 : this.entrada.giro;
    v.acel = this.acelLong;
    v.lateral = this.lateral;
    v.frenando = this.entrada.freno > 0 && this.vF > 2;
    v.turbo = this.usandoTurbo ? 1 : this.impulsoT > 0 ? 0.5 + this.impulsoF * 4 : 0;
    v.dosRuedas = this.dosRuedasT > 0 ? Math.min(1, this.dosRuedasT * 4, (1.6 - this.dosRuedasT) * 5) : 0;
    v.altura = this.altura;
    v.dano = 1 - this.vida / this.vidaMax;
    v.destruido = this.destruidoT > 0 ? Math.min(1, (RESPAWN - this.destruidoT) / 1.1) + 0.001 : 0;
    v.esquive = this.esquiveT > 0 ? 1 - this.esquiveT / 0.4 : 0;
    v.choque = this.choqueT > 0 ? 1 - this.choqueT / 0.5 : 0;
    v.escudo = this.escudoT > 0;
    v.congelado = this.congeladoT > 0;
    v.fantasma = this.fantasmaT > 0;
    return v;
  }

  sincronizarModelo(dt: number) {
    const m = this.modelo;
    m.raiz.position.set(this.x, this.y, this.z);
    m.raiz.rotation.set(0, this.yaw, 0);
    m.raiz.rotateX(Math.atan(this.pendiente));
    m.actualizar(dt, this.visual());
  }
}
