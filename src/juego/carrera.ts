import * as THREE from 'three';
import type { DefCircuito } from '../config/circuitos';
import { VEHICULOS, vehiculoPorId } from '../config/vehiculos';
import { PERSONALIDADES, NOMBRES_RIVALES } from '../config/pilotos';
import { sortearPoder, poderPorId, type IdPoder } from '../config/poderes';
import { Trazado, NUM_CHECKPOINTS } from '../mundo/trazado';
import { construirMundo, type Mundo } from '../mundo/construir';
import { Particulas } from '../mundo/particulas';
import { avisoClima, type EleccionClima } from '../config/clima';
import { ClimaVivo } from './climaVivo';
import { SKINS } from '../config/skins';
import { CALCOS } from '../mundo/marca';
import { ModeloVehiculo } from '../mundo/vehiculo3d';
import { Azar, modulo } from '../nucleo/azar';
import { audio } from '../nucleo/audio';
import type { Ajustes, Fantasma } from '../nucleo/progreso';
import { Corredor, RESPAWN, type Entradas } from './corredor';
import { PilotoIA } from './ia';
import { Objetos, type Contacto } from './objetos';
import { Camaras } from './camaras';

export type Modo = 'rapida' | 'campeonato' | 'contrarreloj' | 'eliminacion' | 'supervivencia' | 'practica' | 'espectador';

export const MODOS: { id: Modo; nombre: string; desc: string }[] = [
  { id: 'rapida', nombre: 'Carrera rápida', desc: 'Una carrera contra la computadora.' },
  { id: 'campeonato', nombre: 'Campeonato', desc: '4 circuitos seguidos. Suma puntos en cada carrera.' },
  { id: 'contrarreloj', nombre: 'Contrarreloj', desc: 'Solo contra el reloj y tu auto fantasma.' },
  { id: 'eliminacion', nombre: 'Eliminación', desc: 'Al final de cada vuelta sale el último.' },
  { id: 'supervivencia', nombre: 'Supervivencia', desc: 'Cada vuelta hay más obstáculos. Aguanta lo que puedas.' },
  { id: 'practica', nombre: 'Práctica libre', desc: 'Sin rivales ni tiempo. Para aprender la pista.' },
  { id: 'espectador', nombre: 'Espectador', desc: 'Mira correr a la computadora. Cambia de cámara.' },
];

export interface ConfigCarrera {
  modo: Modo;
  circuito: DefCircuito;
  vehiculo: string;
  color: number;
  evo: number;
  rivales: number;
  vueltas: number;
  ajustes: Ajustes;
  fantasma: Fantasma | null;
  parrilla?: { nombre: string; vehiculo: string; color: number }[]; // rivales fijos (campeonato)
  clima?: EleccionClima;
  skin?: string;
  calco?: string;
}

export interface FilaResultado {
  nombre: string; vehiculo: string; color: number; tiempo: number; mejorVuelta: number;
  terminado: boolean; eliminado: boolean; esJugador: boolean; progreso: number;
}

export interface Resultado {
  modo: Modo;
  posicion: number;
  total: number;
  gano: boolean;
  destruido: boolean;
  tiempo: number;
  mejorVuelta: number;
  vueltas: number;
  monedas: number;
  miniturbos: number;
  sinDano: boolean;
  velMax: number;
  recordVuelta: boolean;
  fantasmaNuevo: Fantasma | null;
  poderes: number;
  clasificacion: FilaResultado[];
}

interface Proyectil { s: number; lat: number; obj: THREE.Mesh; objetivo: Corredor; dueno: Corredor; vida: number }

export const PUNTOS_CAMPEONATO = [10, 8, 6, 5, 4, 3, 2, 1];

export class Carrera {
  cfg: ConfigCarrera;
  tr: Trazado;
  mundo: Mundo;
  escena: THREE.Scene;
  camaras: Camaras;
  particulas = new Particulas();
  objetos: Objetos;
  corredores: Corredor[] = [];
  jugador: Corredor | null = null;
  pilotos: PilotoIA[] = [];
  autopiloto: PilotoIA | null = null;
  seguido: Corredor;
  estado: 'cuenta' | 'carrera' | 'fin' = 'cuenta';
  cuenta = 3.99;
  t = 0;
  vueltas: number;
  mensajes: { texto: string; color: number; grande?: boolean }[] = [];
  resultado: Resultado | null = null;
  rpm = 0;
  marcha = 1;
  private finT = -1;
  private proyectiles: Proyectil[] = [];
  private eliminados = 0;
  private rng = new Azar(Date.now() & 0xffff);
  tiempo!: ClimaVivo;
  get climaActual() {
    return this.tiempo.actual;
  }
  private grabacion: number[] = [];
  private grabT = 0;
  private fantasma: ModeloVehiculo | null = null;
  private fantasmaNuevo: Fantasma | null = null;
  private recordVuelta = false;
  private ultimaCuenta = 4;
  private vueltasSuperv = 0;
  private poderesJugador = 0;

  constructor(cfg: ConfigCarrera) {
    this.cfg = cfg;
    this.tr = new Trazado(cfg.circuito);
    this.tiempo = new ClimaVivo(this.tr.tema, cfg.clima ?? 'azar', this.rng, (t) => this.msg(t, 0x9fd8ff, true));
    this.tr.tema = this.tiempo.temaConstruccion;
    this.mundo = construirMundo(this.tr, cfg.ajustes);
    this.escena = this.mundo.escena;
    this.camaras = new Camaras(this.mundo.lejos);
    const m = cfg.modo;
    this.vueltas = m === 'practica' || m === 'supervivencia' ? 999 : cfg.vueltas;
    const solo = m === 'contrarreloj' || m === 'practica' || m === 'supervivencia';
    this.objetos = new Objetos(this.tr, this.mundo.impulsos, {
      obstaculos: m !== 'contrarreloj',
      trafico: m !== 'contrarreloj' && m !== 'practica',
      recogibles: m !== 'contrarreloj',
      densidad: m === 'supervivencia' ? 1.3 : 1,
    });
    this.escena.add(this.objetos.grupo, this.particulas.malla);
    // a partir de aquí la física lee el tema vivo (el agarre cambia con la lluvia)
    this.tr.tema = this.tiempo.temaVivo;
    this.tiempo.conectar(this.escena);
    const aviso = avisoClima(this.climaActual, this.tr.tema);
    this.msg(`CLIMA: ${this.tiempo.nombre.toUpperCase()}${this.tiempo.dinamico ? ' (CAMBIANTE)' : ''}`, 0x9fd8ff);
    if (aviso) this.msg(aviso.toUpperCase(), 0x9fd8ff);

    // parrilla de salida
    let nRivales = solo ? 0 : m === 'espectador' ? Math.max(4, cfg.rivales) : m === 'eliminacion' ? Math.max(3, Math.min(cfg.rivales, 7)) : cfg.rivales;
    nRivales = Math.min(15, nRivales);
    const total = nRivales + (m === 'espectador' ? 0 : 1);
    const dif = cfg.circuito.dificultad;
    const nombres = [...NOMBRES_RIVALES].sort(() => this.rng.sig() - 0.5);
    for (let k = 0; k < total; k++) {
      const esJugador = m !== 'espectador' && k === total - 1;
      let c: Corredor;
      if (esJugador) {
        c = new Corredor(k, 'TÚ', vehiculoPorId(cfg.vehiculo), cfg.color, cfg.evo, true, cfg.skin ?? 'liso', cfg.calco ?? 'ninguna');
        this.jugador = c;
      } else {
        const fijo = cfg.parrilla?.[k];
        const def = fijo ? vehiculoPorId(fijo.vehiculo) : this.rng.elegir(VEHICULOS);
        const evo = 1 + (dif >= 3 ? 1 : 0) + (dif >= 5 ? 1 : 0);
        const color = fijo ? fijo.color : this.rng.elegir([def.color, 0xe8483b, 0x3ccf6e, 0xff3df0, 0x2f7de1, 0xf2c230]);
        const skin = this.rng.sig() < 0.55 ? this.rng.elegir(SKINS).id : 'liso';
        const calco = this.rng.elegir(CALCOS).id;
        c = new Corredor(k, fijo ? fijo.nombre : nombres[k % nombres.length], def, color, evo, false, skin, calco);
        const pers = PERSONALIDADES[k % PERSONALIDADES.length];
        const habilidad = Math.min(1, 0.86 + this.rng.rango(0, 0.1) + dif * 0.012);
        this.pilotos.push(new PilotoIA(c, pers, habilidad, k * 97 + 5));
      }
      const fila = Math.floor(k / 2);
      const lat = (k % 2 === 0 ? -0.5 : 0.5) * this.tr.carril + (fila % 2) * 0.6;
      c.colocar(this.tr, this.tr.largo - 12 - fila * 9, lat);
      for (const p of this.pilotos) if (p.c === c) p.carril = lat;
      this.corredores.push(c);
      this.escena.add(c.modelo.raiz);
      c.modelo.sombra.visible = cfg.ajustes.sombras;
    }
    this.seguido = this.jugador ?? this.corredores[0];
    if (m === 'espectador') this.camaras.cambiar('cine');
    if (this.jugador && m === 'contrarreloj' && cfg.fantasma) {
      this.fantasma = new ModeloVehiculo(this.jugador.def, 0x9fe3ff, cfg.evo, { W: this.jugador.fis.ancho, L: this.jugador.fis.largo });
      const mat = new THREE.MeshBasicMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.35, depthWrite: false });
      this.fantasma.raiz.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat; });
      this.fantasma.raiz.visible = false;
      this.escena.add(this.fantasma.raiz);
    }
    for (const c of this.corredores) c.sincronizarModelo(0);
  }

  private dS(a: number, b: number) {
    const L = this.tr.largo;
    let d = a - b;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }

  msg(texto: string, color = 0xffffff, grande = false) {
    this.mensajes.push({ texto, color, grande });
  }

  // ---------------- ciclo principal ----------------
  actualizar(dt: number, entrada: Entradas) {
    if (this.estado === 'cuenta') {
      this.cuenta -= dt;
      const n = Math.ceil(this.cuenta);
      if (n !== this.ultimaCuenta && n >= 1) {
        this.ultimaCuenta = n;
        audio.cuenta(false);
      }
      if (this.cuenta <= 0) {
        this.estado = 'carrera';
        audio.cuenta(true);
        this.msg('¡YA!', 0xffb020, true);
        for (const c of this.corredores) c.inicioVuelta = 0;
      }
    } else {
      this.t += dt;
      this.simular(dt, entrada);
    }
    // visuales
    const cam = this.camaras.camara.position;
    for (const c of this.corredores) {
      c.sincronizarModelo(dt);
      const d = cam.distanceTo(c.modelo.raiz.position);
      c.modelo.nivelDetalle(d < 70);
      c.modelo.raiz.visible = c.modelo.raiz.visible && !(c.eliminado && c.destruidoT <= 0) && d < this.mundo.lejos + 20;
    }
    this.camaras.actualizar(dt, this.seguido, this.tr);
    this.mundo.actualizar(dt, cam);
    this.objetos.actualizar(dt, this.corredores);
    this.particulas.actualizar(dt);
    const viento = this.objetos.enViento(this.seguido.s) ? 10 : this.tr.tema.relampagos ? 5 : 0;
    this.tiempo.actualizar(dt, cam, viento);
    this.sonidoMotor();
  }

  private simular(dt: number, entrada: Entradas) {
    const tr = this.tr;
    const ctxIA = { tr, objetos: this.objetos, corredores: this.corredores, lider: this.ranking()[0] ?? null, jugador: this.jugador };
    if (this.jugador) {
      if (this.jugador.terminado || this.jugador.eliminado) {
        if (!this.autopiloto) this.autopiloto = new PilotoIA(this.jugador, PERSONALIDADES[1], 0.9, 3);
        this.autopiloto.pensar(dt, ctxIA);
      } else Object.assign(this.jugador.entrada, entrada);
    }
    for (const p of this.pilotos) if (!p.c.eliminado) p.pensar(dt, ctxIA);

    for (const c of this.corredores) {
      if (c.eliminado && c.destruidoT <= 0) continue;
      // poderes
      if (c.ruleta > 0) c.ruleta = Math.max(0, c.ruleta - dt);
      if (c.entrada.poder && c.poder && c.ruleta <= 0) this.activarPoder(c);
      const sPrevio = c.s;
      const mods = this.objetos.modificadores(c);
      c.paso(dt, tr, { agarre: mods.agarre * tr.tema.agarre, viento: mods.viento, maxMult: 1 });
      // zonas de aceleración
      for (const im of this.mundo.impulsos) {
        if (Math.abs(this.dS(c.s, im.s)) < 4 && Math.abs(c.lat - im.lat) < tr.carril * 0.45 && c.impulsoT < 0.9 && c.altura < 0.5) {
          c.impulsoT = 1.2;
          c.impulsoF = Math.max(c.impulsoF, 0.25);
          if (c === this.jugador) {
            audio.turbo();
            this.msg('ZONA TURBO', 0xffb020);
          }
        }
      }
      this.eventosFisicos(c);
      this.contactos(c);
      if (c.destruidoT > 0) {
        c.destruidoT -= dt;
        if (c.destruidoT <= 0) this.reaparecer(c);
      }
      this.checkpoints(c, sPrevio);
      this.efectos(c, dt);
      if (c === this.jugador) {
        this.grabar(dt);
      }
    }
    this.colisionesEntreAutos();
    this.actualizarProyectiles(dt);
    this.reglasDelModo();
    this.reproducirFantasma();
  }

  private eventosFisicos(c: Corredor) {
    const jug = c === this.seguido;
    for (const e of c.eventos) {
      if (e.tipo === 'muro') {
        const lado = Math.sign(c.lat);
        const p = this.tr.punto(c.s, lado * (this.tr.ancho / 2 + 1));
        this.particulas.chispas(p.x, c.y + 0.6, p.z, 6);
        if (e.impacto > 11) this.golpear(c, (e.impacto - 9) * 0.8, 'muro');
        if (jug) {
          audio.golpeMuro();
          this.camaras.sacudir(Math.min(0.6, e.impacto * 0.03));
        }
      } else if (e.tipo === 'miniturbo') {
        if (c === this.jugador) {
          audio.miniTurbo(e.nivel);
          this.msg(['', 'MINI TURBO', 'SUPER MINI TURBO', 'ULTRA MINI TURBO'][e.nivel], [0, 0x3df2ff, 0xff8a1a, 0xff3df0][e.nivel]);
        }
      } else if (e.tipo === 'aterrizaje') {
        this.particulas.humo(c.x, c.y + 0.2, c.z, 0xc8b89a, 0.8);
        if (jug) {
          audio.aterrizaje();
          this.camaras.sacudir(0.25);
        }
      }
    }
    c.eventos.length = 0;
  }

  private golpear(c: Corredor, dano: number, causa: string) {
    const antes = c.destruidoT;
    const absorbido = c.escudoT > 0;
    if (c.danar(dano)) {
      if (c === this.seguido) this.camaras.sacudir(Math.min(1, 0.3 + dano * 0.03));
      if (antes <= 0 && c.destruidoT > 0) this.explotar(c);
    } else if (absorbido && c === this.jugador) {
      this.msg('ESCUDO', 0x3df2ff);
      this.particulas.anillo(c.x, c.y, c.z, 0x3df2ff, 1);
    }
    void causa;
  }

  private explotar(c: Corredor) {
    this.particulas.explosion(c.x, c.y, c.z);
    if (c === this.seguido || this.camaras.camara.position.distanceTo(c.modelo.raiz.position) < 60) audio.explosion();
    if (c === this.jugador) this.msg('¡DESTRUIDO!', 0xe5484d, true);
  }

  private reaparecer(c: Corredor) {
    if (c.eliminado) return;
    if (c === this.jugador && this.cfg.modo === 'supervivencia') {
      this.terminar();
      return;
    }
    c.colocar(this.tr, c.s, 0);
    c.vida = c.vidaMax * 0.5;
    c.invulT = 2;
    c.modelo.setColor(c.color);
  }

  private contactos(c: Corredor) {
    if (c.destruidoT > 0) return;
    const jug = c === this.jugador;
    for (const k of this.objetos.revisar(c) as Contacto[]) {
      switch (k.tipo) {
        case 'solido': {
          const f = 1 - k.freno;
          c.vx *= f;
          c.vz *= f;
          // empujón lateral para salir del obstáculo
          const lado = Math.sign(c.lat - k.obj.lat) || 1;
          const ms = this.tr.muestras[c.idx];
          c.x += ms.rx * lado * 0.6;
          c.z += ms.rz * lado * 0.6;
          this.golpear(c, k.dano, k.nombre);
          this.particulas.chispas(c.x - Math.sin(c.yaw) * 2, c.y + 0.7, c.z - Math.cos(c.yaw) * 2, 10);
          if (k.nombre === 'barril') this.particulas.pedazos(c.x, c.y, c.z, 0x2f6fd0, 8);
          if (jug || c === this.seguido) audio.choque(Math.min(1, k.dano / 14));
          if (jug) this.msg('¡CHOQUE!', 0xe5484d);
          break;
        }
        case 'cono':
          c.vx *= 0.94;
          c.vz *= 0.94;
          if (jug) audio.golpeMuro();
          break;
        case 'caja':
          c.vx *= 0.9;
          c.vz *= 0.9;
          c.monedas += 3;
          this.particulas.pedazos(c.x, c.y + 0.5, c.z, 0xb07a3a, 12);
          if (jug) {
            audio.choque(0.3);
            audio.moneda();
            this.msg('+3 MONEDAS', 0xffd23f);
          }
          break;
        case 'aceite':
          if (c.fantasmaT <= 0) {
            c.aceiteT = 1.1;
            if (jug) this.msg('¡ACEITE!', 0xb88cff);
          }
          break;
        case 'rampa':
          if (c.vF > 12) {
            c.saltar(5 + c.vF * 0.09);
            if (jug) {
              audio.salto();
              this.msg('¡SALTO!', 0x3ccf6e);
            }
          }
          break;
        case 'rampaLado':
          c.dosRuedasT = 1.5;
          if (jug) {
            audio.salto();
            this.msg('¡DOS RUEDAS!', 0x3ccf6e);
          }
          break;
        case 'esquive':
          c.esquiveT = 0.4;
          c.turbo = Math.min(c.turboMax, c.turbo + 0.2);
          if (jug) {
            audio.esquive();
            this.msg('¡ESQUIVE! +TURBO', 0x3df2ff);
          }
          break;
        case 'moneda':
          c.monedas++;
          if (jug) audio.moneda();
          break;
        case 'energia':
          c.turbo = Math.min(c.turboMax, c.turbo + 0.5);
          if (jug) audio.energia();
          break;
        case 'cajaPoder':
          if (!c.poder) {
            const pos = this.corredores.length > 1 ? (c.posicion - 1) / (this.corredores.length - 1) : 0.5;
            c.poder = sortearPoder(pos, this.rng.sig());
            c.ruleta = 1.1;
            if (jug) audio.cajaPoder();
          }
          break;
      }
    }
  }

  private activarPoder(c: Corredor) {
    const id = c.poder as IdPoder;
    c.poder = null;
    const jug = c === this.jugador;
    const def = poderPorId(id);
    const cerca = (radio: number) => this.corredores.filter((r) => r !== c && !r.eliminado && r.destruidoT <= 0 && Math.hypot(r.x - c.x, r.z - c.z) < radio);
    switch (id) {
      case 'turbo':
        c.impulsoT = 2;
        c.impulsoF = Math.max(c.impulsoF, 0.25);
        break;
      case 'superturbo':
        c.impulsoT = 3;
        c.impulsoF = 0.55;
        break;
      case 'escudo':
        c.escudoT = def.duracion;
        break;
      case 'pulso':
        this.particulas.anillo(c.x, c.y, c.z, def.color, 3);
        for (const r of cerca(45)) {
          if (r.escudoT > 0) { r.escudoT = 0; continue; }
          r.pulsoT = def.duracion;
          if (r === this.jugador) this.msg('¡PULSO EM!', def.color);
        }
        break;
      case 'fantasma':
        c.fantasmaT = def.duracion;
        break;
      case 'aceite':
        this.objetos.agregarAceite(c.s - 7, c.lat);
        break;
      case 'congelar': {
        let objetivo: Corredor | null = null;
        let mejor = Infinity;
        for (const r of this.corredores) {
          if (r === c || r.eliminado || r.destruidoT > 0) continue;
          const d = this.dS(r.s, c.s);
          if (d > 3 && d < 200 && d < mejor) {
            mejor = d;
            objetivo = r;
          }
        }
        if (objetivo) {
          const obj = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshBasicMaterial({ color: def.color }));
          this.escena.add(obj);
          this.proyectiles.push({ s: c.s + 2, lat: c.lat, obj, objetivo, dueno: c, vida: 4 });
        }
        break;
      }
      case 'iman':
        c.imanT = def.duracion;
        break;
      case 'onda':
        this.particulas.anillo(c.x, c.y, c.z, def.color, 2);
        for (const r of cerca(22)) {
          const ms = this.tr.muestras[r.idx];
          const lado = Math.sign(r.lat - c.lat) || 1;
          r.vx += ms.rx * lado * 12;
          r.vz += ms.rz * lado * 12;
          r.aceiteT = 0.5;
          this.golpear(r, 5, 'onda');
          if (r === this.jugador) this.msg('¡ONDA EXPANSIVA!', def.color);
        }
        break;
      case 'reparar':
        c.vida = Math.min(c.vidaMax, c.vida + c.vidaMax * 0.4);
        this.particulas.anillo(c.x, c.y, c.z, def.color, 0.6);
        break;
    }
    if (jug || this.camaras.camara.position.distanceTo(c.modelo.raiz.position) < 40) audio.poder(id);
    if (jug) {
      this.msg(def.nombre.toUpperCase(), def.color);
      this.poderesJugador++;
    }
  }

  private actualizarProyectiles(dt: number) {
    for (const p of [...this.proyectiles]) {
      p.vida -= dt;
      p.s += 95 * dt;
      p.lat += (p.objetivo.lat - p.lat) * Math.min(1, dt * 4);
      const pt = this.tr.punto(p.s, p.lat);
      p.obj.position.set(pt.x, pt.y + 1 + Math.sin(p.vida * 20) * 0.2, pt.z);
      p.obj.rotation.y += dt * 8;
      if (this.rng.sig() < 0.6) this.particulas.emitir(pt.x, pt.y + 1, pt.z, 0, 0.5, 0, 0.4, 0.25, 0xcff3ff, -0.5);
      const llego = Math.abs(this.dS(p.objetivo.s, p.s)) < 3;
      if (llego) {
        const o = p.objetivo;
        if (o.escudoT > 0) o.escudoT = 0;
        else {
          o.congeladoT = 3;
          if (o === this.jugador) this.msg('¡CONGELADO!', 0x9fe3ff);
        }
        this.particulas.anillo(o.x, o.y, o.z, 0x9fe3ff, 0.8);
      }
      if (llego || p.vida <= 0) {
        this.escena.remove(p.obj);
        p.obj.geometry.dispose();
        this.proyectiles.splice(this.proyectiles.indexOf(p), 1);
      }
    }
  }

  private checkpoints(c: Corredor, sPrevio: number) {
    const L = this.tr.largo;
    const K = NUM_CHECKPOINTS;
    if (c.sigCk < K - 1) {
      const ck = this.tr.checkpoints[c.sigCk];
      if (sPrevio < ck && c.s >= ck && c.s - sPrevio < 60) {
        c.sigCk++;
        c.ckTotal++;
        c.tiemposCk[c.ckTotal] = this.t;
      }
    } else if (sPrevio > L * 0.75 && c.s < L * 0.25) {
      // cruzó la meta habiendo validado todos los checkpoints en orden
      c.sigCk = 0;
      c.ckTotal++;
      c.tiemposCk[c.ckTotal] = this.t;
      c.vueltas++;
      const tv = this.t - c.inicioVuelta;
      c.ultimaVuelta = tv;
      if (!c.mejorVuelta || tv < c.mejorVuelta) c.mejorVuelta = tv;
      c.inicioVuelta = this.t;
      if (c === this.jugador) this.vueltaJugador(tv);
      if (c.vueltas >= this.vueltas && !c.terminado) {
        c.terminado = true;
        c.tiempoFinal = this.t;
      }
    }
    let sEf = c.s;
    if (c.sigCk === 0 && c.s > L * 0.5) sEf -= L;
    c.progreso = c.vueltas * L + sEf;
  }

  private vueltaJugador(tv: number) {
    const j = this.jugador!;
    const m = this.cfg.modo;
    if (m === 'contrarreloj') {
      const previo = this.fantasmaNuevo?.tiempo ?? this.cfg.fantasma?.tiempo ?? Infinity;
      if (tv < previo) {
        this.fantasmaNuevo = { tiempo: tv, muestras: this.grabacion.slice() };
        this.recordVuelta = this.cfg.fantasma !== null;
        this.msg(this.cfg.fantasma ? '¡LE GANASTE A TU FANTASMA!' : 'FANTASMA GUARDADO', 0x9fe3ff);
        this.cfg.fantasma = this.fantasmaNuevo;
      }
    }
    this.grabacion = [];
    this.grabT = 0;
    if (m === 'supervivencia') {
      this.vueltasSuperv++;
      for (let k = 0; k < 6; k++) {
        const s = this.rng.rango(0.1, 0.9) * this.tr.largo;
        if (Math.abs(this.dS(s, j.s)) > 120) this.objetos.fila(s, this.rng.ponderado(this.tr.tema.obstaculos as Record<string, number>) as never);
      }
      this.msg(`VUELTA ${this.vueltasSuperv}: MÁS OBSTÁCULOS`, 0xffb020);
      return;
    }
    if (j.vueltas < this.vueltas) {
      this.msg(j.vueltas === this.vueltas - 1 ? '¡VUELTA FINAL!' : `VUELTA ${j.vueltas + 1}/${this.vueltas}`, 0xffb020, j.vueltas === this.vueltas - 1);
    }
  }

  private colisionesEntreAutos() {
    const cs = this.corredores.filter((c) => !c.eliminado && c.destruidoT <= 0 && c.fantasmaT <= 0 && c.altura < 1.2);
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i];
        const b = cs[j];
        const ds = this.dS(a.s, b.s);
        if (Math.abs(ds) > 6) continue;
        const dl = a.lat - b.lat;
        const limS = ((a.fis.largo + b.fis.largo) / 2) * 0.88;
        const limL = ((a.fis.ancho + b.fis.ancho) / 2) * 0.95;
        if (Math.abs(ds) >= limS || Math.abs(dl) >= limL) continue;
        const ms = this.tr.muestras[a.idx];
        const penS = limS - Math.abs(ds);
        const penL = limL - Math.abs(dl);
        let nx: number, nz: number, pen: number;
        if (penL < penS) {
          const sg = Math.sign(dl) || 1;
          nx = ms.rx * sg;
          nz = ms.rz * sg;
          pen = penL;
        } else {
          const sg = Math.sign(ds) || 1;
          nx = ms.tx * sg;
          nz = ms.tz * sg;
          pen = penS;
        }
        const ma = a.fis.masa;
        const mb = b.fis.masa;
        a.x += nx * pen * (mb / (ma + mb));
        a.z += nz * pen * (mb / (ma + mb));
        b.x -= nx * pen * (ma / (ma + mb));
        b.z -= nz * pen * (ma / (ma + mb));
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel < 0) {
          const imp = (-(1 + 0.3) * rel) / (1 / ma + 1 / mb);
          a.vx += (nx * imp) / ma;
          a.vz += (nz * imp) / ma;
          b.vx -= (nx * imp) / mb;
          b.vz -= (nz * imp) / mb;
          if (-rel > 7) {
            this.golpear(a, (-rel - 6) * 0.6 * (mb / ma), 'auto');
            this.golpear(b, (-rel - 6) * 0.6 * (ma / mb), 'auto');
            this.particulas.chispas((a.x + b.x) / 2, a.y + 0.7, (a.z + b.z) / 2, 8);
            if (a === this.seguido || b === this.seguido) audio.choque(Math.min(1, -rel / 20));
          } else if (a === this.jugador || b === this.jugador) audio.golpeMuro();
        }
      }
    }
  }

  private efectos(c: Corredor, dt: number) {
    if (this.camaras.camara.position.distanceTo(c.modelo.raiz.position) > 120) return;
    const fx = -Math.sin(c.yaw);
    const fz = -Math.cos(c.yaw);
    const rx = Math.cos(c.yaw);
    const rz = -Math.sin(c.yaw);
    const atrasX = c.x - fx * c.fis.largo * 0.45;
    const atrasZ = c.z - fz * c.fis.largo * 0.45;
    const y = c.y + c.altura;
    if (c.derrapando && Math.random() < 0.7) {
      for (const sg of [-1, 1]) this.particulas.humo(atrasX + rx * sg * c.fis.ancho * 0.45, y + 0.2, atrasZ + rz * sg * c.fis.ancho * 0.45);
      if (c.cargaDerrape > 0.7) {
        const col = c.cargaDerrape > 2.2 ? 0xff3df0 : c.cargaDerrape > 1.4 ? 0xff8a1a : 0x3df2ff;
        this.particulas.chispas(atrasX, y + 0.2, atrasZ, 2, col);
      }
    }
    if ((c.usandoTurbo || c.impulsoT > 0) && Math.random() < 0.8) {
      this.particulas.emitir(atrasX, y + 0.4, atrasZ, -fx * 6 + (Math.random() - 0.5) * 2, 0.5, -fz * 6 + (Math.random() - 0.5) * 2, 0.25, 0.3, Math.random() < 0.5 ? 0x3f8fff : 0xffb020, -0.6);
    }
    if (c.vida < c.vidaMax * 0.3 && c.destruidoT <= 0 && Math.random() < dt * 12) this.particulas.humo(c.x + fx * 1.2, y + 1.2, c.z + fz * 1.2, 0x4a4a50, 0.6);
    if (c.destruidoT > 0 && Math.random() < dt * 20) {
      this.particulas.emitir(c.x + (Math.random() - 0.5), c.y + 1, c.z + (Math.random() - 0.5), 0, 3, 0, 0.5, 0.5, Math.random() < 0.5 ? 0xff7a1a : 0xffd23f, -0.5);
      this.particulas.humo(c.x, c.y + 1.6, c.z, 0x2a2a30, 0.8);
    }
    if (c.entrada.freno > 0 && c.vF > 25 && Math.random() < 0.4) this.particulas.humo(atrasX, y + 0.15, atrasZ, 0xe0e0e0, 0.3);
  }

  private grabar(dt: number) {
    if (this.cfg.modo !== 'contrarreloj' || !this.jugador) return;
    this.grabT += dt;
    while (this.grabT >= 0.1) {
      this.grabT -= 0.1;
      const j = this.jugador;
      this.grabacion.push(+j.x.toFixed(2), +(j.y + j.altura).toFixed(2), +j.z.toFixed(2), +j.yaw.toFixed(3));
    }
  }

  private reproducirFantasma() {
    if (!this.fantasma || !this.jugador) return;
    const datos = this.cfg.fantasma;
    if (!datos) return;
    const t = this.t - this.jugador.inicioVuelta;
    const n = datos.muestras.length / 4;
    const u = t / 0.1;
    const i = Math.floor(u);
    if (i >= n - 1 || this.jugador.terminado) {
      this.fantasma.raiz.visible = false;
      return;
    }
    const f = u - i;
    const m = datos.muestras;
    const a = i * 4;
    const b = a + 4;
    this.fantasma.raiz.visible = true;
    this.fantasma.raiz.position.set(m[a] + (m[b] - m[a]) * f, m[a + 1] + (m[b + 1] - m[a + 1]) * f, m[a + 2] + (m[b + 2] - m[a + 2]) * f);
    this.fantasma.raiz.rotation.y = m[a + 3];
  }

  private reglasDelModo() {
    const m = this.cfg.modo;
    const vivos = this.corredores.filter((c) => !c.eliminado);
    if (m === 'eliminacion') {
      const lider = this.ranking()[0];
      if (lider && lider.vueltas > this.eliminados && vivos.length > 1) {
        this.eliminados++;
        const ult = this.ranking().filter((c) => !c.eliminado).pop()!;
        ult.eliminado = true;
        ult.destruidoT = RESPAWN;
        ult.vida = 0;
        this.explotar(ult);
        this.msg(`ELIMINADO: ${ult.nombre}`, 0xe5484d, ult === this.jugador);
        if (ult === this.jugador || vivos.length - 1 <= 1) this.terminar();
      }
      return;
    }
    if (m === 'practica' || m === 'supervivencia') return;
    const jugadorListo = this.jugador ? this.jugador.terminado : this.corredores.every((c) => c.terminado);
    if (jugadorListo) {
      if (this.finT < 0) {
        this.finT = this.t;
        if (this.jugador) {
          const pos = this.jugador.posicion;
          this.msg(pos === 1 ? '¡GANASTE!' : `LLEGASTE ${pos}°`, pos === 1 ? 0xffb020 : 0xffffff, true);
          if (pos === 1) audio.victoria();
          else audio.derrota();
        }
      }
      const todos = this.corredores.every((c) => c.terminado || c.eliminado);
      if (todos || this.t - this.finT > 8) this.terminar();
    }
  }

  ranking(): Corredor[] {
    const r = [...this.corredores].sort((a, b) => {
      if (a.eliminado !== b.eliminado) return a.eliminado ? 1 : -1;
      if (a.terminado && b.terminado) return a.tiempoFinal - b.tiempoFinal;
      if (a.terminado !== b.terminado) return a.terminado ? -1 : 1;
      return b.progreso - a.progreso;
    });
    r.forEach((c, i) => (c.posicion = i + 1));
    return r;
  }

  // Diferencia con el líder: tiempo entre que el líder y el corredor pasaron el mismo checkpoint.
  diferencia(c: Corredor, lider: Corredor): number {
    if (c === lider) return 0;
    const tc = c.tiemposCk[c.ckTotal];
    const tl = lider.tiemposCk[c.ckTotal];
    if (tc === undefined || tl === undefined) return 0;
    return tc - tl;
  }

  terminar() {
    if (this.estado === 'fin') return;
    this.estado = 'fin';
    const rk = this.ranking();
    const j = this.jugador;
    const filas: FilaResultado[] = rk.map((c) => ({
      nombre: c.nombre, vehiculo: c.def.nombre, color: c.color, tiempo: c.terminado ? c.tiempoFinal : 0,
      mejorVuelta: c.mejorVuelta, terminado: c.terminado, eliminado: c.eliminado, esJugador: c.esJugador, progreso: c.progreso,
    }));
    const pos = j ? j.posicion : 0;
    const m = this.cfg.modo;
    let gano = pos === 1 && !!j?.terminado;
    if (m === 'eliminacion') gano = !!j && !j.eliminado;
    if (m === 'contrarreloj') gano = !!this.fantasmaNuevo;
    if (m === 'supervivencia') gano = this.vueltasSuperv >= 3;
    this.resultado = {
      modo: m, posicion: pos, total: this.corredores.length, gano, destruido: !!j && j.destruidoT > 0,
      tiempo: j?.terminado ? j.tiempoFinal : this.t, mejorVuelta: j?.mejorVuelta ?? 0,
      vueltas: m === 'supervivencia' ? this.vueltasSuperv : j?.vueltas ?? 0,
      monedas: j?.monedas ?? 0, miniturbos: j?.miniturbos ?? 0, sinDano: !!j && j.danoRecibido === 0,
      velMax: (j?.velMaxAlcanzada ?? 0) * 3.6, recordVuelta: this.recordVuelta, fantasmaNuevo: this.fantasmaNuevo, poderes: this.poderesJugador, clasificacion: filas,
    };
    audio.sirenaPoner(false);
  }

  private sonidoMotor() {
    const c = this.seguido;
    const v = Math.max(0, c.vF);
    const rel = v / c.fis.velMax;
    const marchas = 5;
    const m = Math.min(marchas - 1, Math.floor(rel * marchas));
    this.marcha = m + 1;
    this.rpm = v < 1 ? 0.15 : 0.25 + (rel * marchas - m) * 0.75;
    if (rel >= 1) this.rpm = 1;
    const carga = c.entrada.acel > 0 ? 1 : 0.2;
    audio.motorActualizar(this.rpm, carga, c.usandoTurbo || c.impulsoT > 0, c.derrapando ? Math.min(1, Math.abs(c.vR) / 8) : c.aceiteT > 0 ? 0.6 : 0);
    // sirena del patrullero más cercano
    let cerca = Infinity;
    for (const t of this.objetos.trafico) if (t.tipo === 'patrulla') cerca = Math.min(cerca, Math.abs(this.dS(t.s, c.s)));
    audio.sirenaPoner(cerca < 70 && this.estado !== 'fin', 0.05 * (1 - cerca / 70));
  }

  // Cambia el auto que sigue la cámara (modo espectador).
  seguir(delta: number) {
    const vivos = this.ranking().filter((c) => !c.eliminado);
    const i = vivos.indexOf(this.seguido);
    this.seguido = vivos[modulo(i + delta, vivos.length)];
  }

  liberar() {
    this.mundo.liberar();
    this.tiempo.liberar();
    audio.sirenaPoner(false);
  }
}
