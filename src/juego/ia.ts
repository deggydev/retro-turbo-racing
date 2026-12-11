import type { Personalidad } from '../config/pilotos';
import type { Trazado } from '../mundo/trazado';
import { limitar, Azar } from '../nucleo/azar';
import type { Corredor } from './corredor';
import type { Objetos } from './objetos';

export interface ContextoIA {
  tr: Trazado;
  objetos: Objetos;
  corredores: Corredor[];
  lider: Corredor | null;
  jugador: Corredor | null;
}

// Piloto controlado por la computadora: sigue la pista por waypoints (muestras), anticipa curvas,
// elige carril según riesgo, adelanta, frena antes, usa poderes y se recupera sin teletransportarse.
export class PilotoIA {
  carril = 0;
  private cambioT = 0;
  private errorT = 0;
  private errorGiro = 0;
  private recuperarT = 0;
  private atascadoT = 0;
  private derrapeT = 0;
  private poderT = 0;
  private rng: Azar;

  constructor(public c: Corredor, public pers: Personalidad, public habilidad: number, semilla: number) {
    this.rng = new Azar(semilla);
    this.carril = c.lat;
  }

  private dS(a: number, b: number, L: number) {
    let d = a - b;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }

  pensar(dt: number, ctx: ContextoIA) {
    const c = this.c;
    const e = c.entrada;
    const tr = ctx.tr;
    const v = c.vF;
    e.poder = false;
    e.truco = false;
    if (c.destruidoT > 0) {
      e.acel = e.freno = e.giro = 0;
      e.derrape = e.turbo = false;
      return;
    }

    // ángulo entre el rumbo y la pista
    const ms = tr.muestras[c.idx];
    const fx = -Math.sin(c.yaw);
    const fz = -Math.cos(c.yaw);
    const angPista = Math.atan2(fz * ms.tx - fx * ms.tz, fx * ms.tx + fz * ms.tz);

    // recuperación: retrocede girando hasta alinearse con la pista
    if (this.recuperarT > 0) {
      this.recuperarT -= dt;
      e.acel = 0;
      e.freno = 1;
      e.giro = limitar(angPista * 2, -1, 1);
      e.turbo = e.derrape = false;
      return;
    }
    if (v < 2.5 && e.acel > 0) this.atascadoT += dt;
    else this.atascadoT = 0;
    if (this.atascadoT > 1.3 || Math.abs(angPista) > 2.2) {
      this.recuperarT = 1;
      this.atascadoT = 0;
      return;
    }

    // errores naturales
    if (this.errorT > 0) this.errorT -= dt;
    else if (this.rng.sig() < dt * this.pers.errores * 0.06 * (1.6 - this.habilidad)) {
      this.errorT = this.rng.rango(0.4, 0.9);
      this.errorGiro = this.rng.rango(-0.5, 0.5);
    }

    this.cambioT -= dt;
    if (this.cambioT <= 0) {
      this.cambioT = 0.25 + (1 - this.pers.cambioCarril) * 0.4;
      this.carril = this.elegirCarril(ctx);
    }

    // dirección: persecución de un punto adelantado sobre el carril elegido
    const mirada = 7 + Math.max(0, v) * 0.45;
    const p = tr.punto(c.s + mirada, this.carril);
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const ang = Math.atan2(fz * dx - fx * dz, fx * dx + fz * dz);
    e.giro = limitar(-ang * 2.4 + (this.errorT > 0 ? this.errorGiro : 0), -1, 1);

    // velocidad: anticipa la curva más cerrada y frena a tiempo
    const ca = tr.curvaturaAdelante(c.s + 3, 25 + Math.max(0, v) * 1.7);
    const f = c.fis;
    const margen = 1.3 - 0.3 * this.pers.riesgo - (this.errorT > 0 ? 0.15 : 0);
    const giroEf = f.giro * (this.pers.derrapes > 0.6 ? 1.15 : 1);
    const vCurva = (giroEf / (ca.max * margen + (0.32 * giroEf) / f.velMax)) * Math.min(1, 0.35 + 0.65 * ctx.tr.tema.agarre);
    const vPermitida = Math.sqrt(vCurva * vCurva + 2 * f.frenado * 0.6 * ca.distancia);
    let ajuste = 1;
    if (ctx.jugador && ctx.jugador !== c) {
      // alcance suave: los muy atrasados empujan un poco, los muy adelantados aflojan
      const d = ctx.jugador.progreso - c.progreso;
      ajuste = d > 150 ? 1.04 : d < -200 ? 0.97 : 1;
    }
    const vMeta = Math.min(f.velMax * this.pers.velocidad * this.habilidad * ajuste, vPermitida);
    if (v > vMeta + 1.5) {
      e.acel = 0;
      e.freno = limitar((v - vMeta) / 6, 0.3, 1);
    } else {
      e.acel = 1;
      e.freno = 0;
    }

    // derrape en curvas para cargar mini turbo
    if (this.derrapeT > 0) this.derrapeT -= dt;
    else if (this.pers.derrapes > 0.35 && ca.max > 0.014 && v > 24 && ca.distancia < 12 && this.rng.sig() < this.pers.derrapes)
      this.derrapeT = this.rng.rango(0.8, 1.6);
    e.derrape = this.derrapeT > 0 && Math.abs(e.giro) > 0.25;

    // turbo en rectas
    const recta = tr.curvaturaAdelante(c.s, 90).max < 0.007;
    e.turbo = recta && c.turbo > 0.6 && v > f.velMax * 0.55 && this.rng.sig() < 0.3 + this.pers.velocidad * 0.5;

    // dos ruedas para pasar entre obstáculos estrechos (de vez en cuando, por estilo)
    if (this.pers.riesgo > 0.6 && this.rng.sig() < dt * 0.05) e.truco = true;

    this.usarPoder(dt, ctx);
  }

  private elegirCarril(ctx: ContextoIA): number {
    const c = this.c;
    const tr = ctx.tr;
    const v = Math.max(5, c.vF);
    const L = tr.largo;
    const lim = tr.ancho / 2 - c.fis.ancho / 2 - 0.5;
    const cands = [-tr.carril, 0, tr.carril, this.carril].map((x) => limitar(x, -lim, lim));
    const obs = ctx.objetos.adelante(c.s, 30 + v * 1.3);
    const ca = tr.curvaturaAdelante(c.s, 70);
    const interior = ca.signo * tr.carril * Math.min(1, ca.max * 70);
    const cajas = c.poder ? [] : ctx.objetos.cajasAdelante(c.s, 70);
    let mejor = this.carril;
    let mejorCosto = Infinity;
    for (const cand of cands) {
      let costo = 0;
      for (const o of obs) {
        if (Math.abs(o.lat - cand) < o.ancho + c.fis.ancho / 2 + 0.9) costo += (60 / (o.s + 5)) * (o.v > 0 && o.v >= v ? 0.2 : 1);
      }
      for (const r of ctx.corredores) {
        if (r === c || r.eliminado) continue;
        const ds = this.dS(r.s, c.s, L);
        const cerca = Math.abs(r.lat - cand) < 2.4;
        if (ds > 0 && ds < 25 && cerca && r.vF < c.vF + 2) costo += (25 / (ds + 4)) * (1 - this.pers.agresividad * 0.5);
        if (Math.abs(ds) < 6 && cerca) costo -= this.pers.agresividad * 2.5;
        if (ds < 0 && ds > -15 && cerca) costo -= this.pers.defensa * 3;
      }
      for (const b of cajas) if (Math.abs(b.lat - cand) < 2) costo -= this.pers.oportunismo * 2.5;
      costo += Math.abs(cand - interior) * 0.05 * this.pers.riesgo;
      costo += Math.abs(cand - this.carril) * 0.12 * (1 - this.pers.cambioCarril);
      if (costo < mejorCosto) {
        mejorCosto = costo;
        mejor = cand;
      }
    }
    return mejor;
  }

  private usarPoder(dt: number, ctx: ContextoIA) {
    const c = this.c;
    if (!c.poder || c.ruleta > 0) return;
    this.poderT += dt;
    if (this.poderT < 0.6 + (1 - this.pers.oportunismo) * 1.5) return;
    const L = ctx.tr.largo;
    const cerca = (min: number, max: number) =>
      ctx.corredores.some((r) => r !== c && !r.eliminado && r.destruidoT <= 0 && (() => { const d = this.dS(r.s, c.s, L); return d > min && d < max; })());
    const recta = ctx.tr.curvaturaAdelante(c.s, 80).max < 0.008;
    let usar = false;
    switch (c.poder) {
      case 'turbo': case 'superturbo': usar = recta; break;
      case 'escudo': usar = this.pers.defensa > 0.6 || cerca(-20, 0); break;
      case 'pulso': usar = cerca(-30, 40); break;
      case 'onda': usar = cerca(-18, 18); break;
      case 'congelar': usar = cerca(5, 150); break;
      case 'aceite': usar = cerca(-35, -3); break;
      case 'iman': usar = true; break;
      case 'fantasma': usar = ctx.objetos.adelante(c.s, 35).some((o) => Math.abs(o.lat - c.lat) < 2.5); break;
      case 'reparar': usar = c.vida < c.vidaMax * 0.6; break;
    }
    if (usar || this.poderT > 12) {
      c.entrada.poder = true;
      this.poderT = 0;
    }
  }
}
