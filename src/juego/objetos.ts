import * as THREE from 'three';
import type { Trazado } from '../mundo/trazado';
import type { Impulso } from '../mundo/construir';
import type { TipoObstaculo, TipoTrafico } from '../config/temas';
import { Azar, modulo } from '../nucleo/azar';
import { caja, matSolido, matBrillo } from '../nucleo/motor3d';
import type { Corredor } from './corredor';

export interface Obstaculo {
  tipo: TipoObstaculo;
  s: number; lat: number; latBase: number;
  ancho: number; largo: number; // mitades
  obj: THREE.Object3D;
  activo: boolean;
  t: number;
  respawn: number;
  vuelo: { vx: number; vy: number; vz: number; y: number } | null;
  caida: number; // rocas: altura restante (-1 = esperando)
  sombra?: THREE.Mesh;
  ultimo: Map<number, number>;
  esquivado: number;
}

export interface Trafico {
  tipo: TipoTrafico;
  s: number; lat: number; latMeta: number; v: number; vBase: number;
  ancho: number; largo: number;
  obj: THREE.Group;
  luces: THREE.Mesh[];
  golpeT: number;
  giro: number;
  cambioT: number;
  ultimo: Map<number, number>;
  esquivado: number;
}

interface Recogible { x: number; y: number; z: number; ox: number; oy: number; oz: number; s: number; lat: number; activo: boolean; respawn: number; atraido: Corredor | null }

export interface Viento { desde: number; hasta: number; fuerza: number }

export type Contacto =
  | { tipo: 'solido'; dano: number; freno: number; obj: Obstaculo | Trafico; nombre: string }
  | { tipo: 'cono' | 'aceite' | 'rampa' | 'rampaLado' | 'caja'; obj: Obstaculo }
  | { tipo: 'esquive' }
  | { tipo: 'moneda' | 'energia' | 'cajaPoder' };

const GEO = {
  cono: new THREE.ConeGeometry(0.45, 1, 6),
  banda: new THREE.CylinderGeometry(0.3, 0.36, 0.18, 6),
  barril: new THREE.CylinderGeometry(0.55, 0.55, 1.2, 8),
  roca: new THREE.DodecahedronGeometry(1.5, 0),
  aceite: new THREE.CircleGeometry(2.2, 10).rotateX(-Math.PI / 2),
  sombra: new THREE.CircleGeometry(1.6, 10).rotateX(-Math.PI / 2),
  moneda: new THREE.CylinderGeometry(0.55, 0.55, 0.14, 8).rotateZ(Math.PI / 2),
  energia: new THREE.OctahedronGeometry(0.5, 0),
  cajaPoder: new THREE.BoxGeometry(1.5, 1.5, 1.5),
  rueda: new THREE.CylinderGeometry(0.42, 0.42, 0.35, 8).rotateZ(Math.PI / 2),
};

function rampa(ancho: number, largo: number, alto: number): THREE.BufferGeometry {
  const w = ancho / 2;
  const l = largo / 2;
  const v = [
    // pendiente
    -w, 0, l, w, 0, l, w, alto, -l, -w, 0, l, w, alto, -l, -w, alto, -l,
    // cara frontal
    -w, 0, -l, -w, alto, -l, w, alto, -l, -w, 0, -l, w, alto, -l, w, 0, -l,
    // costados
    -w, 0, l, -w, alto, -l, -w, 0, -l, w, 0, l, w, 0, -l, w, alto, -l,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.addGroup(0, 6, 0);
  g.addGroup(6, 12, 1);
  g.computeVertexNormals();
  return g;
}
const GEO_RAMPA = rampa(1, 5, 1.2);
const MAT_RAMPA = [matSolido(0xffc21a), matSolido(0x1a1a1a)];

function modeloTrafico(tipo: TipoTrafico, color: number): { g: THREE.Group; luces: THREE.Mesh[]; ancho: number; largo: number } {
  const g = new THREE.Group();
  const negro = matSolido(0x18181c);
  const vidrio = matSolido(0x1f2a3d);
  const luces: THREE.Mesh[] = [];
  const ruedas = (zs: number[], x: number, r = 0.42) => {
    for (const z of zs) for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(GEO.rueda, negro);
      w.scale.setScalar(r / 0.42);
      w.position.set(sx * x, r, z);
      g.add(w);
    }
  };
  if (tipo === 'camion') {
    const c = matSolido(color);
    g.add(caja(2.4, 1.8, 2.2, c, 0, 1.5, -2.7));
    g.add(caja(2.2, 0.7, 0.1, vidrio, 0, 2, -3.82));
    g.add(caja(2.6, 2.8, 5.4, matSolido(0xe6e6e6), 0, 2.1, 1.2));
    g.add(caja(2.62, 0.3, 5.42, c, 0, 1.0, 1.2));
    ruedas([-2.6, 0.4, 2.8], 1.2, 0.5);
    g.add(caja(0.4, 0.2, 0.06, matBrillo(0x7a1414), -0.9, 1, 3.92), caja(0.4, 0.2, 0.06, matBrillo(0x7a1414), 0.9, 1, 3.92));
    return { g, luces, ancho: 1.35, largo: 3.95 };
  }
  const policia = tipo === 'patrulla';
  const cuerpo = matSolido(policia ? 0xf4f4f4 : color);
  g.add(caja(2, 0.6, 4.3, cuerpo, 0, 0.65, 0));
  g.add(caja(2.04, 0.2, 4.34, negro, 0, 0.42, 0));
  g.add(caja(1.7, 0.55, 2, vidrio, 0, 1.22, 0.2));
  g.add(caja(1.6, 0.1, 1.8, cuerpo, 0, 1.52, 0.2));
  if (policia) {
    g.add(caja(2.02, 0.35, 1.6, negro, 0, 0.75, 0.2));
    const rojo = caja(0.7, 0.2, 0.35, matBrillo(0xff2a2a), -0.4, 1.68, 0.2);
    const azul = caja(0.7, 0.2, 0.35, matBrillo(0x2a5cff), 0.4, 1.68, 0.2);
    g.add(rojo, azul);
    luces.push(rojo, azul);
  }
  g.add(caja(0.4, 0.15, 0.06, matBrillo(0x7a1414), -0.7, 0.7, 2.17), caja(0.4, 0.15, 0.06, matBrillo(0x7a1414), 0.7, 0.7, 2.17));
  ruedas([-1.35, 1.35], 0.95);
  return { g, luces, ancho: 1.05, largo: 2.2 };
}

export class Objetos {
  grupo = new THREE.Group();
  obstaculos: Obstaculo[] = [];
  trafico: Trafico[] = [];
  vientos: Viento[] = [];
  private monedas: Recogible[] = [];
  private energia: Recogible[] = [];
  private cajas: Recogible[] = [];
  private mMonedas!: THREE.InstancedMesh;
  private mEnergia!: THREE.InstancedMesh;
  private mCajas!: THREE.InstancedMesh;
  private matCaja = new THREE.MeshLambertMaterial({ color: 0xff3df0, emissive: 0x401040, flatShading: true });
  private tiempo = 0;
  private rng: Azar;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();

  constructor(private tr: Trazado, private impulsos: Impulso[], op: { obstaculos: boolean; trafico: boolean; recogibles: boolean; densidad: number }) {
    this.rng = new Azar(tr.semilla + 4242);
    const L = tr.largo;
    const r = this.rng;
    const libreDeReserva = (s: number) =>
      s > 70 && s < L - 50 &&
      !this.impulsos.some((i) => Math.abs(i.s - s) < 22) &&
      ![0.2, 0.45, 0.68, 0.88].some((f) => Math.abs(f * L - s) < 26);

    if (op.recogibles) {
      for (const f of [0.2, 0.45, 0.68, 0.88]) for (let k = -1; k <= 1; k++) this.cajas.push(this.recogible(f * L, k * tr.carril, 1.2));
      for (let k = 0; k < 14; k++) {
        const s = r.rango(0.05, 0.95) * L;
        const lat = (r.entero(0, 2) - 1) * tr.carril;
        for (let j = 0; j < 5; j++) this.monedas.push(this.recogible(s + j * 4, lat, 0.9));
      }
      for (let k = 0; k < 8; k++) {
        const s = r.rango(0.05, 0.95) * L;
        for (let j = 0; j < 3; j++) this.energia.push(this.recogible(s + j * 5, (j - 1) * tr.carril * 0.8, 1));
      }
    }
    this.mMonedas = this.instanciada(GEO.moneda, new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x6a4a00, flatShading: true }), this.monedas.length);
    this.mEnergia = this.instanciada(GEO.energia, matBrillo(0x3df2ff), this.energia.length);
    this.mCajas = this.instanciada(GEO.cajaPoder, this.matCaja, this.cajas.length);

    if (op.obstaculos) {
      const pesos = tr.tema.obstaculos as Record<string, number>;
      let s = 90;
      while (s < L - 60) {
        s += r.rango(55, 95) / op.densidad;
        if (!libreDeReserva(s)) continue;
        this.fila(s, r.ponderado(pesos) as TipoObstaculo);
      }
    }
    if (tr.tema.viento) {
      for (let k = 0; k < 3; k++) {
        const d = (0.25 + k * 0.25) * L;
        this.vientos.push({ desde: d, hasta: d + 70, fuerza: (k % 2 ? 1 : -1) * r.rango(6, 9) });
      }
    }
    if (op.trafico) {
      const n = tr.tema.cantidadTrafico;
      for (let k = 0; k < n; k++) {
        const tipo = r.ponderado(tr.tema.trafico as Record<string, number>) as TipoTrafico;
        const col = r.elegir([0x4a90d9, 0xe0e0e0, 0x3fae5a, 0xc9a227, 0x8a5cc2, 0xd9534f]);
        const md = modeloTrafico(tipo, col);
        const lat = (r.entero(0, 2) - 1) * tr.carril;
        const v = tipo === 'camion' ? r.rango(13, 17) : r.rango(16, 23);
        const t: Trafico = {
          tipo, s: ((k + 0.5) / n) * L, lat, latMeta: lat, v, vBase: v, ancho: md.ancho, largo: md.largo,
          obj: md.g, luces: md.luces, golpeT: 0, giro: 0, cambioT: r.rango(3, 8), ultimo: new Map(), esquivado: -10,
        };
        this.grupo.add(md.g);
        this.trafico.push(t);
      }
    }
  }

  private recogible(s: number, lat: number, alto: number): Recogible {
    const p = this.tr.punto(s, lat);
    return { x: p.x, y: p.y + alto, z: p.z, ox: p.x, oy: p.y + alto, oz: p.z, s, lat, activo: true, respawn: 0, atraido: null };
  }

  private instanciada(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.count = n;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    this.grupo.add(m);
    return m;
  }

  // Una fila deja siempre al menos un carril libre.
  fila(s: number, tipo: TipoObstaculo) {
    const r = this.rng;
    const carriles = [-1, 0, 1].sort(() => r.sig() - 0.5);
    const doble = ['cono', 'barril', 'caja', 'aceite'].includes(tipo) && r.sig() < 0.4;
    if (tipo === 'roca' && this.tr.enTunel(s)) tipo = 'barril';
    const usados = doble ? carriles.slice(0, 2) : carriles.slice(0, 1);
    for (const c of usados) this.crear(tipo, s + r.rango(-3, 3), c * this.tr.carril + r.rango(-1, 1));
  }

  crear(tipo: TipoObstaculo, s: number, lat: number): Obstaculo {
    const tr = this.tr;
    let obj: THREE.Object3D;
    let ancho = 0.6;
    let largo = 0.6;
    switch (tipo) {
      case 'cono': {
        const g = new THREE.Group();
        const c = new THREE.Mesh(GEO.cono, matSolido(0xff7a1a));
        c.position.y = 0.5;
        const b = new THREE.Mesh(GEO.banda, matSolido(0xf4f4f4));
        b.position.y = 0.45;
        g.add(c, b, caja(0.9, 0.08, 0.9, matSolido(0xff7a1a), 0, 0.04, 0));
        obj = g;
        ancho = largo = 0.5;
        break;
      }
      case 'barril': {
        const g = new THREE.Group();
        const b = new THREE.Mesh(GEO.barril, matSolido(0x2f6fd0));
        b.position.y = 0.6;
        g.add(b, caja(1.14, 0.12, 1.14, matSolido(0xf4f4f4), 0, 0.35, 0), caja(1.14, 0.12, 1.14, matSolido(0xf4f4f4), 0, 0.85, 0));
        obj = g;
        ancho = largo = 0.6;
        break;
      }
      case 'caja': {
        const g = new THREE.Group();
        g.add(caja(1.4, 1.4, 1.4, matSolido(0xb07a3a), 0, 0.7, 0));
        g.add(caja(1.45, 0.18, 1.45, matSolido(0x6b4a24), 0, 0.2, 0), caja(1.45, 0.18, 1.45, matSolido(0x6b4a24), 0, 1.2, 0));
        obj = g;
        ancho = largo = 0.75;
        break;
      }
      case 'roca': {
        const m = new THREE.Mesh(GEO.roca, matSolido(tr.tema.id === 'montana' ? 0x8a96a6 : 0xa86a3a));
        m.position.y = 1.1;
        obj = new THREE.Group().add(m);
        ancho = largo = 1.4;
        break;
      }
      case 'aceite': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(GEO.aceite, new THREE.MeshBasicMaterial({ color: tr.tema.id === 'selva' ? 0x4a3a20 : 0x14101c, polygonOffset: true, polygonOffsetFactor: -3 }));
        m.position.y = 0.05;
        g.add(m, caja(0.8, 0.02, 0.3, matBrillo(0x6a5a8a), 0.5, 0.07, -0.4));
        obj = g;
        ancho = largo = 2;
        break;
      }
      case 'trampa': {
        const g = new THREE.Group();
        g.add(caja(tr.carril * 0.85, 0.1, 2, matSolido(0x30333a), 0, 0.05, 0));
        const pist = new THREE.Group();
        for (let k = 0; k < 4; k++) pist.add(caja((tr.carril * 0.8) / 4, 1.2, 1.4, matSolido(k % 2 ? 0x1a1a1a : 0xffc21a), (k - 1.5) * ((tr.carril * 0.8) / 4), 0, 0));
        pist.name = 'piston';
        g.add(pist);
        obj = g;
        ancho = tr.carril * 0.42;
        largo = 0.8;
        break;
      }
      case 'bloque': {
        const g = new THREE.Group();
        g.add(caja(tr.carril * 0.75, 1.6, 1.6, matSolido(0x5c4ae0), 0, 0.8, 0));
        g.add(caja(tr.carril * 0.77, 0.15, 1.62, matBrillo(tr.tema.neon ?? 0xffd23f), 0, 1.5, 0));
        obj = g;
        ancho = tr.carril * 0.38;
        largo = 0.85;
        break;
      }
      case 'hielo': {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(tr.carril * 0.95, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tr.tema.charcos ? 0x4a6a8e : 0xbfe8ff, transparent: true, opacity: tr.tema.charcos ? 0.7 : 0.75, polygonOffset: true, polygonOffsetFactor: -3 }));
        m.position.y = 0.05;
        obj = new THREE.Group().add(m);
        ancho = tr.carril * 0.47;
        largo = 7;
        break;
      }
      case 'rampa': {
        const m = new THREE.Mesh(GEO_RAMPA, MAT_RAMPA);
        m.scale.x = tr.carril * 0.85;
        obj = new THREE.Group().add(m);
        ancho = tr.carril * 0.42;
        largo = 2.5;
        break;
      }
      case 'rampaLado': {
        const m = new THREE.Mesh(GEO_RAMPA, MAT_RAMPA);
        m.scale.set(1.3, 0.6, 0.7);
        obj = new THREE.Group().add(m);
        ancho = 0.65;
        largo = 1.8;
        break;
      }
    }
    const p = tr.punto(s, lat);
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.y = p.yaw;
    this.grupo.add(obj);
    const o: Obstaculo = {
      tipo, s: modulo(s, tr.largo), lat, latBase: lat, ancho, largo, obj, activo: true, t: this.rng.rango(0, 6),
      respawn: 0, vuelo: null, caida: tipo === 'roca' ? -1 : 0, ultimo: new Map(), esquivado: -10,
    };
    if (tipo === 'roca') {
      obj.visible = false;
      o.activo = false;
      o.sombra = new THREE.Mesh(GEO.sombra, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
      o.sombra.position.set(p.x, p.y + 0.08, p.z);
      o.sombra.visible = false;
      this.grupo.add(o.sombra);
    }
    this.obstaculos.push(o);
    return o;
  }

  agregarAceite(s: number, lat: number) {
    const o = this.crear('aceite', s, lat);
    o.respawn = -20; // se borra solo
    return o;
  }

  quitar(o: Obstaculo) {
    this.grupo.remove(o.obj);
    if (o.sombra) this.grupo.remove(o.sombra);
    this.obstaculos.splice(this.obstaculos.indexOf(o), 1);
  }

  private dS(a: number, b: number) {
    const L = this.tr.largo;
    let d = a - b;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }

  // ---------- ciclo ----------
  actualizar(dt: number, corredores: Corredor[]) {
    this.tiempo += dt;
    const t = this.tiempo;
    const tr = this.tr;
    for (const o of [...this.obstaculos]) {
      o.t += dt;
      if (o.respawn < 0) {
        // aceite de poder: dura 20 s
        o.respawn += dt;
        if (o.respawn >= 0) this.quitar(o);
        continue;
      }
      if (o.vuelo) {
        o.vuelo.vy -= 22 * dt;
        o.obj.position.x += o.vuelo.vx * dt;
        o.obj.position.z += o.vuelo.vz * dt;
        o.obj.position.y += o.vuelo.vy * dt;
        o.obj.rotation.x += dt * 8;
        o.obj.rotation.z += dt * 5;
        if (o.obj.position.y < o.vuelo.y - 3) {
          o.vuelo = null;
          o.obj.visible = false;
          o.respawn = 10;
        }
        continue;
      }
      if (!o.activo && o.respawn > 0 && o.tipo !== 'roca') {
        o.respawn -= dt;
        if (o.respawn <= 0) {
          const p = tr.punto(o.s, o.lat);
          o.obj.position.set(p.x, p.y, p.z);
          o.obj.rotation.set(0, p.yaw, 0);
          o.obj.visible = true;
          o.activo = true;
        }
      }
      if (o.tipo === 'trampa') {
        const fase = Math.sin(o.t * 1.6);
        const pist = o.obj.getObjectByName('piston')!;
        pist.position.y = fase > 0 ? Math.min(0.6, fase * 2) : -0.7;
      }
      if (o.tipo === 'bloque') {
        o.lat = o.latBase + Math.sin(o.t * 0.9) * tr.carril * 0.9;
        o.lat = Math.max(-tr.carril, Math.min(tr.carril, o.lat));
        const p = tr.punto(o.s, o.lat);
        o.obj.position.set(p.x, p.y, p.z);
      }
      if (o.tipo === 'roca') {
        if (o.caida === -1) {
          // espera a que alguien se acerque para soltarse (con aviso: la sombra)
          if (corredores.some((c) => { const d = this.dS(o.s, c.s); return d > 25 && d < 75; })) {
            o.caida = 28;
            o.obj.visible = true;
            o.sombra!.visible = true;
          }
        } else if (o.caida > 0) {
          o.caida = Math.max(0, o.caida - dt * 26);
          const p = tr.punto(o.s, o.lat);
          o.obj.position.set(p.x, p.y + o.caida, p.z);
          o.sombra!.scale.setScalar(1 - o.caida / 40);
          if (o.caida === 0) {
            o.activo = true;
            o.respawn = 30;
            o.sombra!.visible = false;
          }
        } else if (o.respawn > 0) {
          o.respawn -= dt;
          if (o.respawn <= 0) {
            o.activo = false;
            o.obj.visible = false;
            o.caida = -1;
          }
        }
      }
    }

    // tráfico
    for (const v of this.trafico) {
      if (v.golpeT > 0) {
        v.golpeT -= dt;
        v.giro += dt * 6 * Math.max(0, v.golpeT);
        v.v = Math.max(4, v.v - dt * 10);
      } else {
        v.v += (v.vBase - v.v) * dt;
        v.giro *= 0.9;
        v.cambioT -= dt;
        if (v.cambioT <= 0) {
          v.cambioT = this.rng.rango(4, 9);
          const op = [-1, 0, 1].map((k) => k * tr.carril).filter((l) => Math.abs(l - v.latMeta) > 1);
          const libre = op.filter((l) => !this.trafico.some((o) => o !== v && Math.abs(o.lat - l) < 2 && Math.abs(this.dS(o.s, v.s)) < 20));
          if (libre.length) v.latMeta = this.rng.elegir(libre);
        }
      }
      v.s = modulo(v.s + v.v * dt, tr.largo);
      v.lat += Math.sign(v.latMeta - v.lat) * Math.min(Math.abs(v.latMeta - v.lat), 2.2 * dt);
      const p = tr.punto(v.s, v.lat);
      v.obj.position.set(p.x, p.y, p.z);
      v.obj.rotation.y = p.yaw + v.giro;
      if (v.luces.length) {
        const on = Math.floor(t * 6) % 2 === 0;
        v.luces[0].visible = on;
        v.luces[1].visible = !on;
      }
    }

    // recogibles: giran, reaparecen y el imán los atrae
    const giro = new THREE.Euler();
    const pos = new THREE.Vector3();
    const esc = new THREE.Vector3();
    const listas: [Recogible[], THREE.InstancedMesh, number][] = [[this.monedas, this.mMonedas, 4], [this.energia, this.mEnergia, 6], [this.cajas, this.mCajas, 4]];
    for (const [lista, malla, reaparece] of listas) {
      lista.forEach((r, i) => {
        if (!r.activo) {
          r.respawn -= dt;
          if (r.respawn <= 0) {
            r.activo = true;
            r.x = r.ox;
            r.y = r.oy;
            r.z = r.oz;
          }
        }
        if (r.atraido && r.activo) {
          const c = r.atraido;
          r.x += (c.x - r.x) * Math.min(1, dt * 6);
          r.y += (c.y + 1 - r.y) * Math.min(1, dt * 6);
          r.z += (c.z - r.z) * Math.min(1, dt * 6);
        }
        giro.set(malla === this.mCajas ? t : 0, t * 3 + i, 0);
        this.q.setFromEuler(giro);
        const s = r.activo ? 1 : 0.0001;
        this.m.compose(pos.set(r.x, r.y + Math.sin(t * 3 + i) * 0.15, r.z), this.q, esc.set(s, s, s));
        malla.setMatrixAt(i, this.m);
      });
      malla.instanceMatrix.needsUpdate = true;
      void reaparece;
    }
    this.matCaja.color.setHSL((t * 0.3) % 1, 0.9, 0.55);
  }

  // Superficie bajo el corredor: hielo y viento.
  modificadores(c: Corredor): { agarre: number; viento: number } {
    let agarre = 1;
    for (const o of this.obstaculos) {
      if (o.tipo !== 'hielo') continue;
      if (Math.abs(this.dS(c.s, o.s)) < o.largo && Math.abs(c.lat - o.lat) < o.ancho) agarre = 0.3;
    }
    let viento = 0;
    for (const v of this.vientos) {
      if (c.s >= v.desde && c.s <= v.hasta) viento = v.fuerza * (0.6 + 0.4 * Math.sin(this.tiempo * 2.3));
    }
    return { agarre, viento };
  }

  enViento(s: number) {
    return this.vientos.some((v) => s >= v.desde && s <= v.hasta);
  }

  // Contactos de un corredor con obstáculos, tráfico y recogibles.
  revisar(c: Corredor): Contacto[] {
    const res: Contacto[] = [];
    const t = this.tiempo;
    const anchoC = (c.fis.ancho / 2) * (c.dosRuedasT > 0 ? 0.45 : 0.9);
    const largoC = c.fis.largo * 0.42;
    for (const o of this.obstaculos) {
      if (!o.activo || o.vuelo) continue;
      const ds = this.dS(c.s, o.s);
      if (Math.abs(ds) > 12) continue;
      const dl = Math.abs(c.lat - o.lat);
      const toca = Math.abs(ds) < o.largo + largoC && dl < o.ancho + anchoC;
      const ultimo = o.ultimo.get(c.id) ?? -10;
      if (!toca) {
        // esquive: lo pasó raspando
        if (c.esJugador && ds > 0 && ds < 4 && dl < o.ancho + anchoC + 1.4 && t - o.esquivado > 3 && t - ultimo > 2 &&
          ['cono', 'barril', 'caja', 'roca', 'trampa', 'bloque'].includes(o.tipo)) {
          o.esquivado = t;
          res.push({ tipo: 'esquive' });
        }
        continue;
      }
      if (t - ultimo < 1.2) continue;
      if (c.altura > 1.1 && o.tipo !== 'bloque') continue;
      if (c.fantasmaT > 0 && o.tipo !== 'rampa' && o.tipo !== 'rampaLado' && o.tipo !== 'hielo') continue;
      switch (o.tipo) {
        case 'cono':
        case 'barril':
        case 'caja':
          o.ultimo.set(c.id, t);
          o.activo = false;
          o.vuelo = { vx: c.vx * 0.7 + (Math.random() - 0.5) * 6, vy: 6 + Math.random() * 3, vz: c.vz * 0.7, y: o.obj.position.y };
          if (o.tipo === 'caja') {
            o.vuelo = null;
            o.obj.visible = false;
            o.respawn = 12;
          }
          res.push(o.tipo === 'barril' ? { tipo: 'solido', dano: 8, freno: 0.15, obj: o, nombre: 'barril' } : { tipo: o.tipo, obj: o });
          break;
        case 'roca':
          o.ultimo.set(c.id, t);
          res.push({ tipo: 'solido', dano: 16, freno: 0.45, obj: o, nombre: 'roca' });
          break;
        case 'bloque':
          o.ultimo.set(c.id, t);
          res.push({ tipo: 'solido', dano: 14, freno: 0.45, obj: o, nombre: 'bloque' });
          break;
        case 'trampa': {
          const pist = o.obj.getObjectByName('piston')!;
          if (pist.position.y > 0) {
            o.ultimo.set(c.id, t);
            res.push({ tipo: 'solido', dano: 12, freno: 0.5, obj: o, nombre: 'trampa' });
          }
          break;
        }
        case 'aceite':
        case 'rampa':
        case 'rampaLado':
          o.ultimo.set(c.id, t);
          res.push({ tipo: o.tipo, obj: o });
          break;
        case 'hielo':
          break;
      }
    }
    for (const v of this.trafico) {
      const ds = this.dS(c.s, v.s);
      if (Math.abs(ds) > 12) continue;
      const dl = Math.abs(c.lat - v.lat);
      const toca = Math.abs(ds) < v.largo + largoC && dl < v.ancho + anchoC;
      const ultimo = v.ultimo.get(c.id) ?? -10;
      if (!toca) {
        if (c.esJugador && ds > 0 && ds < 5 && dl < v.ancho + anchoC + 1.2 && t - v.esquivado > 3 && t - ultimo > 2) {
          v.esquivado = t;
          res.push({ tipo: 'esquive' });
        }
        continue;
      }
      if (t - ultimo < 1.2 || c.fantasmaT > 0 || c.altura > 1.6) continue;
      v.ultimo.set(c.id, t);
      v.golpeT = 1.2;
      v.v = Math.max(v.v, c.vF * 0.6);
      res.push({ tipo: 'solido', dano: 10, freno: 0.35, obj: v, nombre: v.tipo });
    }
    const revisarLista = (lista: Recogible[], tipo: 'moneda' | 'energia' | 'cajaPoder', radio: number, reaparece: number) => {
      for (const r of lista) {
        if (!r.activo) continue;
        const dx = r.x - c.x;
        const dz = r.z - c.z;
        const d2 = dx * dx + dz * dz;
        if (c.imanT > 0 && tipo !== 'cajaPoder' && d2 < 900) r.atraido = c;
        if (d2 < radio * radio && Math.abs(r.y - c.y - c.altura) < 3) {
          r.activo = false;
          r.respawn = reaparece;
          r.atraido = null;
          res.push({ tipo });
        }
      }
    };
    revisarLista(this.monedas, 'moneda', 1.9, 15);
    revisarLista(this.energia, 'energia', 1.9, 12);
    revisarLista(this.cajas, 'cajaPoder', 2.2, 4);
    return res;
  }

  // Obstáculos y tráfico cercanos por delante (para la IA).
  adelante(s: number, distancia: number): { s: number; lat: number; ancho: number; v: number }[] {
    const r: { s: number; lat: number; ancho: number; v: number }[] = [];
    for (const o of this.obstaculos) {
      if (!o.activo || o.tipo === 'rampa' || o.tipo === 'rampaLado' || o.tipo === 'hielo') continue;
      const d = this.dS(o.s, s);
      if (d > 0 && d < distancia) r.push({ s: d, lat: o.lat, ancho: o.ancho, v: 0 });
    }
    for (const v of this.trafico) {
      const d = this.dS(v.s, s);
      if (d > -3 && d < distancia) r.push({ s: d, lat: v.lat, ancho: v.ancho, v: v.v });
    }
    return r;
  }

  // Posiciones de las cajas de poder (para que la IA las busque).
  cajasAdelante(s: number, distancia: number): { s: number; lat: number }[] {
    return this.cajas.filter((c) => c.activo && this.dS(c.s, s) > 0 && this.dS(c.s, s) < distancia).map((c) => ({ s: this.dS(c.s, s), lat: c.lat }));
  }
}
