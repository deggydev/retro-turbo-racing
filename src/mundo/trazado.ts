import * as THREE from 'three';
import { Azar, modulo } from '../nucleo/azar';
import type { DefCircuito } from '../config/circuitos';
import { TEMAS, type Tema } from '../config/temas';

// Muestra de la línea central cada PASO metros.
export interface Muestra {
  x: number; y: number; z: number;
  tx: number; tz: number; // dirección (plano XZ)
  rx: number; rz: number; // derecha
  s: number;
  curv: number; // curvatura con signo (+ derecha)
  puente: boolean;
  tunel: boolean;
}

export interface Proyeccion {
  i: number; s: number; lat: number; y: number; pendiente: number;
  tx: number; tz: number; rx: number; rz: number;
}

export interface Tramo { desde: number; hasta: number }

export const PASO = 2;
export const NUM_CHECKPOINTS = 8;

// Datos puros del circuito: los usan la física, la IA, el ranking y el minimapa.
export class Trazado {
  def: DefCircuito;
  tema: Tema;
  semilla: number;
  control: THREE.Vector3[] = [];
  muestras: Muestra[] = [];
  largo = 0;
  ancho: number;
  carril: number;
  puentes: Tramo[] = [];
  tuneles: Tramo[] = [];
  checkpoints: number[] = [];
  minX = 0; maxX = 0; minZ = 0; maxZ = 0;

  constructor(def: DefCircuito) {
    this.def = def;
    this.tema = TEMAS[def.tema] ?? TEMAS.barrio;
    this.semilla = def.semilla;
    this.ancho = def.ancho;
    this.carril = def.ancho / 3;
    this.generar();
  }

  private generar() {
    const def = this.def;
    for (let intento = 0; intento < 40; intento++) {
      const rng = new Azar(this.semilla + intento * 7919);
      const n = def.puntos;
      let alturas: number[] = [];
      for (let k = 0; k < n; k++) alturas.push(rng.rango(0, def.altura));
      for (let p = 0; p < 2; p++) alturas = alturas.map((_, k) => (alturas[(k - 1 + n) % n] + 2 * alturas[k] + alturas[(k + 1) % n]) / 4);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2 + rng.rango(-0.35, 0.35) * (Math.PI / n);
        let rad = def.radio * (1 + rng.rango(-def.variacion, def.variacion));
        if (rng.sig() < 0.22) rad *= 0.64; // entrante: curvas consecutivas
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, alturas[k], Math.sin(ang) * rad * 0.78));
      }
      const curva = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
      const largo = curva.getLength();
      const N = Math.round(largo / PASO);
      const sp = curva.getSpacedPoints(N);
      const muestras: Muestra[] = [];
      for (let i = 0; i < N; i++) {
        const a = sp[(i - 1 + N) % N];
        const b = sp[(i + 1) % N];
        let tx = b.x - a.x;
        let tz = b.z - a.z;
        const l = Math.hypot(tx, tz) || 1;
        tx /= l;
        tz /= l;
        muestras.push({ x: sp[i].x, y: sp[i].y, z: sp[i].z, tx, tz, rx: -tz, rz: tx, s: (i * largo) / N, curv: 0, puente: false, tunel: false });
      }
      if (this.seCruza(muestras)) continue;
      this.control = pts;
      this.muestras = muestras;
      this.largo = largo;
      this.semilla = this.semilla + intento * 7919;
      break;
    }
    if (!this.muestras.length) throw new Error('No se pudo generar el circuito');
    const N = this.muestras.length;
    const ms = this.muestras;
    // curvatura
    for (let i = 0; i < N; i++) {
      const a = ms[(i - 2 + N) % N];
      const b = ms[(i + 2) % N];
      const cruz = a.tx * b.tz - a.tz * b.tx;
      const punto = a.tx * b.tx + a.tz * b.tz;
      ms[i].curv = Math.atan2(cruz, punto) / (4 * PASO);
    }
    // la meta va en la recta más larga: se mira la parrilla de atrás (~90 m) y la salida (~40 m)
    let inicio = 0;
    let menor = Infinity;
    const atras = Math.round(90 / PASO);
    const adelante = Math.round(40 / PASO);
    for (let i = 0; i < N; i++) {
      let suma = 0;
      for (let k = -atras; k <= adelante; k++) suma += Math.abs(ms[(i + k + N) % N].curv);
      if (suma < menor) {
        menor = suma;
        inicio = i;
      }
    }
    const rotadas = [...ms.slice(inicio), ...ms.slice(0, inicio)];
    rotadas.forEach((m, i) => (m.s = (i * this.largo) / N));
    ms.splice(0, N, ...rotadas);
    // altura mínima; en el espacio la pista flota
    let minY = Infinity;
    for (const m of ms) minY = Math.min(minY, m.y);
    const base = this.tema.espacio ? 20 : 0.5;
    for (const m of ms) m.y += base - minY;

    const rng = new Azar(this.semilla ^ 0x5bd1e995);
    for (let k = 0; k < this.def.puentes; k++) {
      const t = this.buscarTramo(rng, rng.rango(50, 80));
      if (t) this.puentes.push(t);
    }
    for (let k = 0; k < this.def.tuneles; k++) {
      const t = this.buscarTramo(rng, rng.rango(70, 110));
      if (t) this.tuneles.push(t);
    }
    // puentes: la pista sube suave hasta quedar por encima del río
    for (const p of this.puentes) {
      const alto = this.tema.espacio ? 0 : 10;
      for (const m of ms) {
        const d = this.distanciaTramo(m.s, p);
        const w = d <= 0 ? 1 : d < 45 ? 0.5 + 0.5 * Math.cos((d / 45) * Math.PI) : 0;
        if (w > 0) m.y += w * Math.max(0, alto - m.y);
        if (d <= 0) m.puente = true;
      }
    }
    for (const t of this.tuneles) for (const m of ms) if (this.distanciaTramo(m.s, t) <= 0) m.tunel = true;
    // suavizado final de alturas para que no haya escalones
    for (let p = 0; p < 3; p++) {
      const ys = ms.map((m) => m.y);
      for (let i = 0; i < N; i++) ms[i].y = (ys[(i - 1 + N) % N] + 2 * ys[i] + ys[(i + 1) % N]) / 4;
    }
    for (let k = 1; k <= NUM_CHECKPOINTS; k++) this.checkpoints.push((k * this.largo) / NUM_CHECKPOINTS);
    this.minX = Math.min(...ms.map((m) => m.x));
    this.maxX = Math.max(...ms.map((m) => m.x));
    this.minZ = Math.min(...ms.map((m) => m.z));
    this.maxZ = Math.max(...ms.map((m) => m.z));
  }

  private seCruza(ms: Muestra[]): boolean {
    const N = ms.length;
    const salto = Math.ceil((this.ancho * 3) / PASO);
    const lim = this.ancho * 1.8;
    for (let i = 0; i < N; i += 3) {
      for (let j = i + salto; j < N; j += 3) {
        if (N - (j - i) < salto) continue;
        const dx = ms[i].x - ms[j].x;
        const dz = ms[i].z - ms[j].z;
        if (dx * dx + dz * dz < lim * lim) return true;
      }
    }
    return false;
  }

  private buscarTramo(rng: Azar, largo: number): Tramo | null {
    const usados = [...this.puentes, ...this.tuneles];
    for (let k = 0; k < 40; k++) {
      const desde = rng.rango(0.12, 0.82) * this.largo;
      const t = { desde, hasta: desde + largo };
      if (usados.some((u) => t.desde < u.hasta + 90 && t.hasta > u.desde - 90)) continue;
      return t;
    }
    return null;
  }

  // distancia (en s) fuera del tramo; <= 0 si está dentro
  distanciaTramo(s: number, t: Tramo): number {
    if (s >= t.desde && s <= t.hasta) return 0;
    const a = Math.min(Math.abs(s - t.desde), Math.abs(s + this.largo - t.desde), Math.abs(s - this.largo - t.desde));
    const b = Math.min(Math.abs(s - t.hasta), Math.abs(s + this.largo - t.hasta), Math.abs(s - this.largo - t.hasta));
    return Math.min(a, b);
  }

  indice(s: number): number {
    return Math.floor(modulo(s, this.largo) / (this.largo / this.muestras.length)) % this.muestras.length;
  }

  // Proyección local sobre la línea central, partiendo de la última muestra conocida.
  proyectar(x: number, z: number, pista: number, ventana = 14): Proyeccion {
    const ms = this.muestras;
    const N = ms.length;
    let mejor = pista;
    let md = Infinity;
    for (let k = -ventana; k <= ventana; k++) {
      const i = (pista + k + N) % N;
      const dx = x - ms[i].x;
      const dz = z - ms[i].z;
      const d = dx * dx + dz * dz;
      if (d < md) {
        md = d;
        mejor = i;
      }
    }
    return this.armarProyeccion(x, z, mejor);
  }

  proyectarGlobal(x: number, z: number): Proyeccion {
    const ms = this.muestras;
    let mejor = 0;
    let md = Infinity;
    for (let i = 0; i < ms.length; i++) {
      const dx = x - ms[i].x;
      const dz = z - ms[i].z;
      const d = dx * dx + dz * dz;
      if (d < md) {
        md = d;
        mejor = i;
      }
    }
    return this.armarProyeccion(x, z, mejor);
  }

  private armarProyeccion(x: number, z: number, i: number): Proyeccion {
    const ms = this.muestras;
    const N = ms.length;
    const a = ms[i];
    const dx = x - a.x;
    const dz = z - a.z;
    const avance = dx * a.tx + dz * a.tz;
    const lat = dx * a.rx + dz * a.rz;
    const b = ms[(i + (avance >= 0 ? 1 : -1) + N) % N];
    const f = Math.min(1, Math.abs(avance) / PASO);
    const y = a.y + (b.y - a.y) * f;
    const sig = ms[(i + 1) % N];
    return {
      i, s: modulo(a.s + avance, this.largo), lat, y, pendiente: (sig.y - a.y) / PASO,
      tx: a.tx, tz: a.tz, rx: a.rx, rz: a.rz,
    };
  }

  // Punto del mundo para (s, lateral).
  punto(s: number, lat: number): { x: number; y: number; z: number; yaw: number; i: number } {
    const N = this.muestras.length;
    const u = (modulo(s, this.largo) / this.largo) * N;
    const i = Math.floor(u) % N;
    const f = u - Math.floor(u);
    const a = this.muestras[i];
    const b = this.muestras[(i + 1) % N];
    const rx = a.rx + (b.rx - a.rx) * f;
    const rz = a.rz + (b.rz - a.rz) * f;
    const tx = a.tx + (b.tx - a.tx) * f;
    const tz = a.tz + (b.tz - a.tz) * f;
    return {
      x: a.x + (b.x - a.x) * f + rx * lat,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f + rz * lat,
      yaw: Math.atan2(-tx, -tz),
      i,
    };
  }

  // Curvatura máxima en los próximos metros (anticipación de curvas de la IA).
  curvaturaAdelante(s: number, distancia: number): { max: number; signo: number; distancia: number } {
    const N = this.muestras.length;
    const i0 = this.indice(s);
    const pasos = Math.ceil(distancia / PASO);
    let max = 0;
    let signo = 0;
    let dist = 0;
    for (let k = 0; k < pasos; k += 2) {
      const c = this.muestras[(i0 + k) % N].curv;
      if (Math.abs(c) > max) {
        max = Math.abs(c);
        signo = Math.sign(c);
        dist = k * PASO;
      }
    }
    return { max, signo, distancia: dist };
  }

  enTunel(s: number) {
    return this.tuneles.some((t) => this.distanciaTramo(s, t) <= 0);
  }
  enPuente(s: number) {
    return this.puentes.some((t) => this.distanciaTramo(s, t) <= 0);
  }

  exportarJSON(): string {
    return JSON.stringify(
      {
        formato: 'retro-turbo-racing/circuito', version: 1,
        definicion: this.def, semillaUsada: this.semilla, largo: Math.round(this.largo),
        puntosControl: this.control.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]),
        puentes: this.puentes, tuneles: this.tuneles, checkpoints: this.checkpoints.map((c) => Math.round(c)),
      },
      null,
      2,
    );
  }
}
