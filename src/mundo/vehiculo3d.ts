import * as THREE from 'three';
import { texturaSkin } from '../config/skins';
import { materialMarcaAuto, materialEmblema, materialCalco, piezasDe } from './marca';
import type { DefVehiculo, TipoVehiculo } from '../config/vehiculos';
import { caja, matSolido, matBrillo, GEO_CAJA } from '../nucleo/motor3d';
import { suave, limitar } from '../nucleo/azar';

// Estados de animación: los mismos de la hoja de sprites (filas).
export type EstadoAnim =
  | 'reposo' | 'avanza' | 'inclinado' | 'nitro' | 'freno' | 'derrape'
  | 'dosRuedas' | 'salto' | 'esquive' | 'choque' | 'destruido' | 'evolucion';

export const FILAS_ANIM: { clave: EstadoAnim; titulo: string; sub: string; fps: number; bucle: boolean }[] = [
  { clave: 'reposo', titulo: 'IDLE', sub: 'Reposo', fps: 8, bucle: true },
  { clave: 'avanza', titulo: 'DRIVE', sub: 'Avanza', fps: 12, bucle: true },
  { clave: 'inclinado', titulo: 'TILT', sub: 'Inclinado', fps: 10, bucle: false },
  { clave: 'nitro', titulo: 'NITRO', sub: 'Turbo', fps: 14, bucle: true },
  { clave: 'freno', titulo: 'BRAKE', sub: 'Frena', fps: 12, bucle: false },
  { clave: 'derrape', titulo: 'DRIFT', sub: 'De costado', fps: 10, bucle: false },
  { clave: 'dosRuedas', titulo: '2 WHEELS', sub: 'Dos ruedas', fps: 10, bucle: false },
  { clave: 'salto', titulo: 'JUMP', sub: 'Salto', fps: 10, bucle: false },
  { clave: 'esquive', titulo: 'DODGE', sub: 'Esquiva', fps: 14, bucle: false },
  { clave: 'choque', titulo: 'CRASH', sub: 'Choque', fps: 12, bucle: false },
  { clave: 'destruido', titulo: 'DESTROYED', sub: 'Destruido', fps: 8, bucle: false },
  { clave: 'evolucion', titulo: 'EVOLVE', sub: 'Evolución', fps: 10, bucle: true },
];

export interface EstadoVisual {
  vel: number;
  giro: number; // -1 izquierda, 1 derecha
  acel: number; // aceleración longitudinal (m/s²)
  lateral: number; // aceleración lateral (+ girando a la derecha)
  frenando: boolean;
  turbo: number; // 0 a 1.5
  dosRuedas: number; // 0 a 1
  altura: number;
  dano: number; // 0 a 1
  destruido: number; // 0 = no; 0..1 progreso de la explosión
  esquive: number; // 0 = no; 0..1 progreso
  choque: number; // 0 = no; 0..1 progreso
  escudo: boolean;
  congelado: boolean;
  fantasma: boolean;
}

export const VISUAL_QUIETO = (): EstadoVisual => ({
  vel: 0, giro: 0, acel: 0, lateral: 0, frenando: false, turbo: 0, dosRuedas: 0, altura: 0,
  dano: 0, destruido: 0, esquive: 0, choque: 0, escudo: false, congelado: false, fantasma: false,
});

interface Rueda { giro: THREE.Group; eje: THREE.Group; del: boolean; radio: number }
interface Pieza { obj: THREE.Object3D; p: THREE.Vector3; r: THREE.Euler; dir: THREE.Vector3 }

const geoRuedas = new Map<string, THREE.CylinderGeometry>();
function geoRueda(r: number, a: number) {
  const k = r + ':' + a;
  if (!geoRuedas.has(k)) geoRuedas.set(k, new THREE.CylinderGeometry(r, r, a, 8));
  return geoRuedas.get(k)!;
}
const GEO_LLAMA = new THREE.ConeGeometry(0.22, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const GEO_ESCUDO = new THREE.IcosahedronGeometry(1, 1);
const MAT_ESCUDO = new THREE.MeshBasicMaterial({ color: 0x3df2ff, wireframe: true, transparent: true, opacity: 0.7 });
const MAT_HIELO = new THREE.MeshBasicMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.45 });
const MAT_SOMBRA = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
const GEO_PLANO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class ModeloVehiculo {
  raiz = new THREE.Group(); // en el suelo: posición, rumbo y pendiente
  vuelo = new THREE.Group(); // altura del salto
  pivote = new THREE.Group(); // giro sobre las ruedas izquierdas (dos ruedas)
  interno = new THREE.Group();
  carroceria = new THREE.Group(); // se mueve sobre la suspensión
  ruedas: Rueda[] = [];
  lucesFreno: THREE.Mesh[] = [];
  llamas: THREE.Group[] = [];
  extras: THREE.Group[] = [];
  detalle: THREE.Object3D[] = [];
  piezas: Pieza[] = [];
  matCuerpo: THREE.MeshLambertMaterial;
  sombra: THREE.Mesh;
  escudo: THREE.Mesh;
  hielo: THREE.Mesh;
  W: number;
  L: number;
  tipo: TipoVehiculo;
  def: DefVehiculo;
  color: number;
  private cofre!: THREE.Mesh;
  private yTecho = 1.4;
  private yChasis = 0.6;
  private tiempo = 0;

  skin = 'liso';
  calco = 'ninguna';
  private capoGrupo = new THREE.Group(); // dentro del capó, con la escala compensada (unidades en metros)
  private calcos = new THREE.Group();
  private ancla = { lado: 1, ladoY: 0.6, ladoAlto: 0.4, techo: null as null | { y: number; w: number; l: number; z: number }, capo: { w: 1, l: 1 } };
  private tinte: number; // color base del material (blanco si la skin trae su propia pintura)

  constructor(def: DefVehiculo, color: number, public evo = 1, dims?: { W: number; L: number }, skin = 'liso', calco = 'ninguna') {
    this.def = def;
    this.tipo = def.tipo;
    this.color = color;
    this.W = dims?.W ?? 2;
    this.L = dims?.L ?? 4.4;
    this.matCuerpo = new THREE.MeshLambertMaterial({ color, flatShading: true });
    this.tinte = color;
    this.ponerSkin(skin);
    this.raiz.add(this.vuelo);
    this.vuelo.add(this.pivote);
    this.pivote.position.x = -this.W / 2;
    this.pivote.add(this.interno);
    this.interno.position.x = this.W / 2;
    this.interno.add(this.carroceria);
    this.sombra = new THREE.Mesh(GEO_PLANO, MAT_SOMBRA);
    this.sombra.scale.set(this.W * 1.25, 1, this.L * 1.12);
    this.sombra.position.y = 0.05;
    this.sombra.renderOrder = -1;
    this.raiz.add(this.sombra);
    this.escudo = new THREE.Mesh(GEO_ESCUDO, MAT_ESCUDO);
    this.escudo.scale.set(this.W * 0.9, 1.4, this.L * 0.65);
    this.escudo.position.y = 0.9;
    this.escudo.visible = false;
    this.vuelo.add(this.escudo);
    this.hielo = caja(this.W + 0.5, 1.9, this.L + 0.5, MAT_HIELO, 0, 0.9, 0);
    this.hielo.visible = false;
    this.vuelo.add(this.hielo);
    this.construir();
    this.ponerCalcos(calco);
  }

  // Calcomanías: llamas en el capó, alas, rayos, número o estrellas.
  ponerCalcos(id: string) {
    this.calco = id;
    for (const o of [...this.calcos.children]) this.calcos.remove(o);
    for (const o of [...this.capoGrupo.children]) if (o.userData.calco) this.capoGrupo.remove(o);
    const pz = piezasDe(id);
    const a = this.ancla;
    const L = this.L;
    if (pz.capo) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(a.capo.w * 0.96, a.capo.l * 0.96).rotateX(-Math.PI / 2), materialCalco(pz.capo));
      m.position.y = 0.007;
      m.userData.calco = true;
      this.capoGrupo.add(m);
    }
    if (pz.techo && a.techo) {
      const t = a.techo;
      const cuadrado = pz.techo === 'numero' || pz.techo === 'estrella';
      const w = cuadrado ? Math.min(t.w, t.l) * 0.85 : t.w;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, cuadrado ? w : Math.min(t.l, t.w / 2)).rotateX(-Math.PI / 2), materialCalco(pz.techo));
      m.position.set(0, t.y, t.z);
      this.calcos.add(m);
    }
    // a los costados: la imagen se voltea en el lado izquierdo para que mire igual hacia adelante
    const lados = (pieza: Parameters<typeof materialCalco>[0], z: number, largo: number, alto: number, y: number) => {
      for (const sx of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto), materialCalco(pieza));
        m.position.set(sx * a.lado, y, z);
        m.rotation.y = sx * Math.PI / 2;
        if (sx < 0) m.scale.x = -1;
        this.calcos.add(m);
      }
    };
    const h = a.ladoAlto;
    if (pz.ladoAtras) lados(pz.ladoAtras, L * 0.37, pz.ladoAtras === 'ala' ? L * 0.26 : h * 0.9, pz.ladoAtras === 'ala' ? L * 0.13 : h * 0.9, a.ladoY);
    if (pz.ladoFrente) lados(pz.ladoFrente, -L * 0.3, h * 0.95, h * 0.95, a.ladoY);
    if (pz.ladoLargo) lados(pz.ladoLargo, 0, L * 0.92, L * 0.92 / 8, a.ladoY - h * 0.42);
  }

  setColor(c: number) {
    this.color = c;
    this.ponerSkin(this.skin);
  }

  ponerSkin(id: string) {
    this.skin = id;
    const tex = texturaSkin(id, this.color, this.def.color2);
    this.matCuerpo.map = tex;
    this.tinte = tex ? 0xffffff : this.color;
    this.matCuerpo.color.setHex(this.tinte);
    this.matCuerpo.needsUpdate = true;
  }

  // ---------- modelado ----------
  private construir() {
    const W = this.W;
    const L = this.L;
    const cuerpo = this.matCuerpo;
    const c2 = matSolido(this.def.color2);
    const negro = matSolido(0x18181c);
    const vidrio = matSolido(0x1f2a3d);
    const cromo = matSolido(0xc8ccd4);
    const cb = this.carroceria;
    const t = this.tipo;

    const P = {
      deportivo: { y: 0.62, h: 0.45, cab: [0.8, 0.42, 0.34, 0.08], r: 0.42, a: 0.38, ejes: [-0.32, 0.32] },
      clasico: { y: 0.72, h: 0.55, cab: [0.82, 0.55, 0.42, 0.05], r: 0.45, a: 0.36, ejes: [-0.31, 0.31] },
      buggy: { y: 0.8, h: 0.4, cab: [0, 0, 0, 0], r: 0.6, a: 0.5, ejes: [-0.33, 0.33] },
      kart: { y: 0.32, h: 0.16, cab: [0, 0, 0, 0], r: 0.32, a: 0.34, ejes: [-0.36, 0.36] },
      futurista: { y: 0.58, h: 0.42, cab: [0.5, 0.36, 0.34, 0.02], r: 0.42, a: 0.36, ejes: [-0.32, 0.32] },
      todoterreno: { y: 1.05, h: 0.7, cab: [0.9, 0.72, 0.46, 0.04], r: 0.62, a: 0.5, ejes: [-0.31, 0.31] },
      compacto: { y: 0.66, h: 0.55, cab: [0.86, 0.62, 0.5, 0.1], r: 0.38, a: 0.34, ejes: [-0.32, 0.3] },
      prototipo: { y: 0.5, h: 0.35, cab: [0.45, 0.38, 0.3, 0.05], r: 0.44, a: 0.42, ejes: [-0.34, 0.33] },
    }[t];
    this.yChasis = P.y;
    const arriba = P.y + P.h / 2;
    this.yTecho = arriba + P.cab[1];

    // chasis
    if (t === 'kart') {
      cb.add(caja(W * 0.7, P.h, L, negro, 0, P.y, 0));
      cb.add(caja(0.5, 0.4, L * 0.5, cuerpo, -W * 0.38, P.y + 0.2, 0.05));
      cb.add(caja(0.5, 0.4, L * 0.5, cuerpo, W * 0.38, P.y + 0.2, 0.05));
      cb.add(caja(W * 0.6, 0.3, 0.5, cuerpo, 0, P.y + 0.1, -L / 2 + 0.2));
      cb.add(caja(0.7, 0.7, 0.5, negro, 0, P.y + 0.45, 0.35));
      cb.add(caja(0.55, 0.6, 0.45, c2, 0, P.y + 0.7, 0.05)); // piloto
      const casco = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), c2);
      casco.position.set(0, P.y + 1.2, 0.05);
      cb.add(casco);
      cb.add(caja(0.5, 0.12, 0.25, vidrio, 0, P.y + 1.22, -0.22));
      cb.add(caja(0.5, 0.06, 0.06, negro, 0, P.y + 0.75, -0.45)); // volante
      cb.add(caja(W * 0.9, 0.2, 0.3, negro, 0, P.y + 0.1, L / 2 + 0.05));
      this.cofre = caja(W * 0.5, 0.12, L * 0.25, cuerpo, 0, P.y + 0.3, -L * 0.3);
      this.yTecho = P.y + 1.4;
    } else if (t === 'buggy') {
      cb.add(caja(W * 0.8, P.h, L * 0.72, cuerpo, 0, P.y, 0));
      cb.add(caja(W * 0.6, 0.3, L * 0.25, cuerpo, 0, P.y + 0.1, -L * 0.42));
      cb.add(caja(1.1, 0.6, 1, matSolido(0x6a6e76), 0, P.y + 0.45, L * 0.34)); // motor a la vista
      cb.add(caja(0.14, 0.9, 0.14, cromo, -0.3, P.y + 0.9, L * 0.45));
      cb.add(caja(0.14, 0.9, 0.14, cromo, 0.3, P.y + 0.9, L * 0.45));
      // jaula antivuelco
      const tubo = matSolido(0x2b2b33);
      for (const sx of [-1, 1]) {
        cb.add(caja(0.12, 1.3, 0.12, tubo, sx * W * 0.36, P.y + 0.85, -0.35));
        cb.add(caja(0.12, 1.3, 0.12, tubo, sx * W * 0.36, P.y + 0.85, 0.65));
        cb.add(caja(0.12, 0.12, 1.1, tubo, sx * W * 0.36, P.y + 1.5, 0.15));
      }
      cb.add(caja(W * 0.74, 0.12, 0.12, tubo, 0, P.y + 1.5, -0.35));
      cb.add(caja(W * 0.74, 0.12, 0.12, tubo, 0, P.y + 1.5, 0.65));
      cb.add(caja(0.6, 0.7, 0.5, negro, 0, P.y + 0.5, 0.2));
      this.cofre = caja(W * 0.6, 0.1, L * 0.22, cuerpo, 0, P.y + 0.3, -L * 0.3);
      this.yTecho = P.y + 1.55;
    } else {
      cb.add(caja(W, P.h, L, cuerpo, 0, P.y, 0));
      cb.add(caja(W + 0.04, 0.2, L + 0.04, negro, 0, P.y - P.h / 2 + 0.1, 0));
      this.cofre = caja(W * 0.92, 0.1, L * 0.28, cuerpo, 0, arriba + 0.04, -L * 0.33);
      const [cw, ch, cl, cz] = P.cab;
      cb.add(caja(W * cw, ch, L * cl, vidrio, 0, arriba + ch / 2, L * cz));
      const techo = caja(W * cw * 0.94, 0.1, L * cl * 0.78, cuerpo, 0, arriba + ch + 0.04, L * cz + 0.05);
      cb.add(techo);
      this.piezas.push({ obj: techo, p: techo.position.clone(), r: techo.rotation.clone(), dir: new THREE.Vector3(0.2, 1.4, 0.3) });
      cb.add(caja(W * 0.92, 0.1, L * 0.18, cuerpo, 0, arriba + 0.04, L * 0.4));
      if (t === 'clasico') {
        for (const sx of [-1, 1]) for (const z of P.ejes) cb.add(caja(0.25, 0.4, 1.3, cuerpo, sx * (W / 2 + 0.05), P.y + 0.15, z * L));
        cb.add(caja(W + 0.2, 0.18, 0.2, cromo, 0, P.y - 0.15, -L / 2 - 0.05));
        cb.add(caja(W + 0.2, 0.18, 0.2, cromo, 0, P.y - 0.15, L / 2 + 0.05));
      }
      if (t === 'deportivo') {
        for (const sx of [-1, 1]) cb.add(caja(0.06, 0.25, 0.8, negro, sx * (W / 2 + 0.01), P.y + 0.05, 0.3));
        cb.add(caja(W * 0.9, 0.06, 0.3, negro, 0, arriba + 0.1, L / 2 - 0.15));
      }
      if (t === 'futurista') {
        const brillo = matBrillo(this.def.color2);
        for (const sx of [-1, 1]) {
          cb.add(caja(0.06, 0.08, L * 0.9, brillo, sx * (W / 2 + 0.02), P.y, 0));
          for (const z of P.ejes) cb.add(caja(0.3, 0.45, 1.2, cuerpo, sx * (W / 2 + 0.05), P.y + 0.1, z * L));
        }
        cb.add(caja(W * 0.6, 0.06, 0.1, brillo, 0, P.y + 0.1, -L / 2 - 0.02));
      }
      if (t === 'todoterreno') {
        cb.add(caja(W * 0.8, 0.1, L * 0.4, negro, 0, this.yTecho + 0.15, 0.1));
        cb.add(caja(W + 0.1, 0.5, 0.15, negro, 0, P.y - 0.1, -L / 2 - 0.15));
        const rep = new THREE.Mesh(geoRueda(0.45, 0.3), negro);
        rep.rotation.x = Math.PI / 2;
        rep.position.set(0, P.y + 0.2, L / 2 + 0.2);
        cb.add(rep);
      }
      if (t === 'prototipo') {
        for (const sx of [-1, 1]) cb.add(caja(0.5, 0.35, L * 0.55, cuerpo, sx * (W / 2 - 0.1), P.y + 0.05, 0.25));
        cb.add(caja(W + 0.4, 0.08, 0.55, c2, 0, P.y - 0.05, -L / 2 - 0.1));
        const ala = caja(W + 0.2, 0.1, 0.6, c2, 0, this.yTecho + 0.35, L / 2 - 0.2);
        cb.add(ala, caja(0.1, 0.6, 0.4, negro, -0.5, this.yTecho, L / 2 - 0.2), caja(0.1, 0.6, 0.4, negro, 0.5, this.yTecho, L / 2 - 0.2));
        this.piezas.push({ obj: ala, p: ala.position.clone(), r: ala.rotation.clone(), dir: new THREE.Vector3(-0.3, 1.2, 1.5) });
      }
    }
    cb.add(this.cofre);
    // emblema DG sobre el capó; el grupo compensa la escala del capó y así todo va en metros
    {
      const e = this.cofre.scale;
      this.capoGrupo.scale.set(1 / e.x, 1 / e.y, 1 / e.z);
      this.capoGrupo.position.y = 0.5;
      this.cofre.add(this.capoGrupo);
      this.ancla.capo = { w: e.x, l: e.z };
      const tam = Math.min(0.5, W * 0.3);
      const emb = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam).rotateX(-Math.PI / 2), materialEmblema());
      emb.position.set(0, 0.014, -e.z * 0.22);
      this.capoGrupo.add(emb);
      this.detalle.push(emb);
    }
    cb.add(this.calcos);
    this.detalle.push(this.calcos);
    this.piezas.push({ obj: this.cofre, p: this.cofre.position.clone(), r: this.cofre.rotation.clone(), dir: new THREE.Vector3(0.3, 1.6, -1.2) });

    // calcomanía DEGGY a los costados
    {
      const lado = t === 'kart' ? W * 0.38 + 0.26 : t === 'buggy' ? W * 0.4 : W / 2;
      const alto = t === 'kart' ? 0.32 : P.h * 0.62;
      const largo = t === 'kart' ? L * 0.42 : L * 0.46;
      const y = t === 'kart' ? P.y + 0.2 : P.y + (t === 'clasico' ? 0.05 : 0);
      const geo = new THREE.PlaneGeometry(largo, Math.min(alto, largo / 3.2));
      const guardafangos = t === 'clasico' || t === 'deportivo' ? 0.22 : 0;
      this.ancla.lado = lado + 0.03 + guardafangos;
      this.ancla.ladoY = y;
      this.ancla.ladoAlto = t === 'kart' ? 0.3 : P.h * 0.7;
      if (t !== 'kart' && t !== 'buggy') {
        const [cw, ch, cl, cz] = P.cab;
        this.ancla.techo = { y: arriba + ch + 0.1, w: W * cw * 0.9, l: L * cl * 0.74, z: L * cz + 0.05 };
      }
      for (const sx of [-1, 1]) {
        const d = new THREE.Mesh(geo, materialMarcaAuto());
        d.position.set(sx * (lado + 0.02), y, L * 0.04);
        d.rotation.y = sx * Math.PI / 2;
        cb.add(d);
        this.detalle.push(d);
      }
    }

    // luces y escapes
    const yLuz = t === 'kart' ? P.y + 0.15 : P.y + 0.1;
    for (const sx of [-1, 1]) {
      const faro = caja(0.36, 0.14, 0.06, matBrillo(0xfff4c0), sx * (W / 2 - 0.32), yLuz, -L / 2 - 0.02);
      const lf = caja(0.36, 0.14, 0.06, matSolido(0x7a1414), sx * (W / 2 - 0.32), yLuz, L / 2 + 0.02);
      cb.add(faro, lf);
      this.lucesFreno.push(lf);
      this.detalle.push(faro);
      const esc = caja(0.16, 0.16, 0.22, matSolido(0x8c9096), sx * 0.42, P.y - P.h / 2 + 0.12, L / 2 + 0.08);
      cb.add(esc);
      const llama = new THREE.Group();
      const fuera = new THREE.Mesh(GEO_LLAMA, matBrillo(0x3f8fff));
      const dentro = new THREE.Mesh(GEO_LLAMA, matBrillo(0xffffff));
      dentro.scale.set(0.5, 0.5, 0.6);
      llama.add(fuera, dentro);
      llama.position.copy(esc.position).add(new THREE.Vector3(0, 0, 0.1));
      llama.visible = false;
      cb.add(llama);
      this.llamas.push(llama);
    }

    // ruedas (cuelgan del interno: la carrocería se mueve sobre ellas)
    const abiertas = t === 'kart' || t === 'buggy';
    for (const z of P.ejes) {
      for (const sx of [-1, 1]) {
        const eje = new THREE.Group();
        eje.position.set(sx * (W / 2 - P.a / 2 + (abiertas ? 0.35 : 0.08)), P.r, z * L);
        const giro = new THREE.Group();
        eje.add(giro);
        const llanta = new THREE.Mesh(geoRueda(P.r, P.a), matSolido(0x16161a));
        llanta.rotation.z = Math.PI / 2;
        giro.add(llanta);
        const aro = caja(0.05, P.r * 1.2, 0.2, matSolido(t === 'clasico' ? 0xf4f4f4 : 0xa0a4ac), sx * (P.a / 2 + 0.01), 0, 0);
        giro.add(aro);
        this.detalle.push(aro);
        this.interno.add(eje);
        this.ruedas.push({ giro, eje, del: z < 0, radio: P.r });
        if (z > 0 && sx > 0) this.piezas.push({ obj: eje, p: eje.position.clone(), r: eje.rotation.clone(), dir: new THREE.Vector3(1.6, 0.8, 0.6) });
      }
    }

    // ---------- piezas de evolución ----------
    const extra = (...mallas: THREE.Mesh[]) => {
      for (const m of mallas) {
        const g = new THREE.Group();
        g.position.copy(m.position);
        m.position.set(0, 0, 0);
        g.add(m);
        cb.add(g);
        this.extras.push(g);
        this.detalle.push(g);
      }
    };
    const evo = this.evo;
    if (evo >= 2) {
      if (t !== 'kart' && t !== 'buggy') {
        extra(caja(0.22, 0.03, L * 0.98, c2, -0.25, arriba + 0.02, 0), caja(0.22, 0.03, L * 0.98, c2, 0.25, arriba + 0.02, 0));
        extra(caja(0.22, 0.03, L * 0.3, c2, -0.25, this.yTecho + 0.1, 0.1), caja(0.22, 0.03, L * 0.3, c2, 0.25, this.yTecho + 0.1, 0.1));
        extra(caja(0.28, 0.16, 0.12, cuerpo, -W / 2 - 0.12, arriba + 0.25, -L * 0.12), caja(0.28, 0.16, 0.12, cuerpo, W / 2 + 0.12, arriba + 0.25, -L * 0.12));
      }
      if (t !== 'prototipo') {
        extra(caja(W * 0.95, 0.08, 0.45, c2, 0, this.yTecho + 0.05, L / 2 - 0.25));
        extra(caja(0.08, 0.4, 0.3, negro, -W * 0.3, this.yTecho - 0.15, L / 2 - 0.25), caja(0.08, 0.4, 0.3, negro, W * 0.3, this.yTecho - 0.15, L / 2 - 0.25));
      }
      const neon = new THREE.Mesh(GEO_PLANO, new THREE.MeshBasicMaterial({ color: this.def.color2, transparent: true, opacity: 0.55, depthWrite: false }));
      neon.scale.set(W + 0.7, 1, L + 0.4);
      neon.position.y = 0.1;
      extra(neon);
    }
    if (evo >= 3) {
      for (const sx of [-1, 1]) {
        const tubo = new THREE.Mesh(geoRueda(0.12, L * 0.45), cromo);
        tubo.rotation.x = Math.PI / 2;
        tubo.position.set(sx * (W / 2 + 0.14), P.y - 0.1, L * 0.05);
        extra(tubo);
        extra(caja(0.08, 0.5, 0.7, c2, sx * (W / 2 - 0.15), this.yTecho - 0.05, L / 2 - 0.45));
      }
      extra(caja(0.6, 0.22, 0.7, negro, 0, arriba + 0.15, -L * 0.3));
      extra(caja(W * 0.7, 0.1, 0.14, negro, 0, this.yTecho + 0.14, -0.2));
      for (let k = -1.5; k <= 1.5; k++) extra(caja(0.18, 0.12, 0.06, matBrillo(0xfff4c0), k * 0.32, this.yTecho + 0.2, -0.28));
      extra(caja(0.06, 0.18, L * 0.35, matBrillo(0xff8a1a), -W / 2 - 0.02, P.y + 0.08, -L * 0.15), caja(0.06, 0.18, L * 0.35, matBrillo(0xff8a1a), W / 2 + 0.02, P.y + 0.08, -L * 0.15));
    }
  }

  // Cerca o lejos de la cámara: de lejos no se dibujan los detalles.
  nivelDetalle(cerca: boolean) {
    for (const d of this.detalle) d.visible = cerca;
  }

  // ---------- animación en juego ----------
  actualizar(dt: number, ev: EstadoVisual) {
    this.tiempo += dt;
    const k = 12;
    for (const r of this.ruedas) {
      r.giro.rotation.x -= (ev.vel * dt) / r.radio;
      if (r.del) r.eje.rotation.y = suave(r.eje.rotation.y, -ev.giro * 0.45, k, dt);
    }
    const cb = this.carroceria;
    cb.rotation.x = suave(cb.rotation.x, limitar(ev.acel * 0.005, -0.08, 0.07), 8, dt);
    let roll = limitar(ev.lateral * 0.006, -0.1, 0.1);
    if (ev.esquive > 0) roll += Math.sin(ev.esquive * Math.PI * 2) * 0.12;
    cb.rotation.z = suave(cb.rotation.z, roll, 8, dt);
    cb.position.y = Math.sin(this.tiempo * 28) * 0.025 * Math.min(1, ev.vel / 25) + (ev.vel < 1 && ev.destruido === 0 ? Math.sin(this.tiempo * 40) * 0.012 : 0);
    cb.position.x = ev.choque > 0 ? (Math.random() - 0.5) * 0.3 * (1 - ev.choque) : 0;
    this.pivote.rotation.z = suave(this.pivote.rotation.z, ev.dosRuedas * 0.55, 10, dt);
    this.vuelo.position.y = ev.altura;
    this.vuelo.rotation.x = suave(this.vuelo.rotation.x, ev.altura > 0.15 ? 0.1 : 0, 6, dt);
    const s = 1 - Math.min(0.5, ev.altura * 0.08);
    this.sombra.scale.set(this.W * 1.25 * s, 1, this.L * 1.12 * s);
    this.aplicarComun(ev, Math.random());
  }

  private aplicarComun(ev: EstadoVisual, azar: number) {
    const freno = ev.frenando ? matBrillo(0xff2a2a) : matSolido(0x7a1414);
    for (const l of this.lucesFreno) l.material = freno;
    for (const l of this.llamas) {
      l.visible = ev.turbo > 0.05 && ev.destruido === 0;
      l.scale.set(1 + ev.turbo * 0.3, 1 + ev.turbo * 0.3, 0.6 + ev.turbo * 1.1 + azar * 0.4);
    }
    this.escudo.visible = ev.escudo;
    this.hielo.visible = ev.congelado;
    this.escudo.rotation.y = this.tiempo * 2;
    // daño: el capó se levanta; destruido: las piezas salen volando
    const d = ev.destruido;
    for (const p of this.piezas) {
      p.obj.position.copy(p.p);
      p.obj.rotation.copy(p.r);
      if (d > 0) {
        p.obj.position.addScaledVector(p.dir, d * 2.2);
        p.obj.position.y += Math.sin(Math.min(1, d) * Math.PI) * 1.5;
        p.obj.rotation.x += d * 4 * p.dir.z;
        p.obj.rotation.z += d * 3 * p.dir.x;
      }
    }
    if (d === 0 && ev.dano > 0) this.cofre.rotation.x = -ev.dano * 0.3;
    const quemado = Math.min(1, d * 1.5);
    this.matCuerpo.color.setHex(this.tinte).lerp(new THREE.Color(0x15120f), quemado);
    this.raiz.visible = !(ev.fantasma && Math.floor(this.tiempo * 14) % 2 === 0);
  }

  // ---------- poses para la hoja de sprites y el garaje ----------
  // t va de 0 a 1 a lo largo de los 8 cuadros. Los efectos (humo, chispas) se agregan a "efectos".
  pose(estado: EstadoAnim, t: number, efectos: THREE.Group, cuadro: number) {
    efectos.clear();
    const ev = VISUAL_QUIETO();
    this.raiz.position.set(0, 0, 0);
    this.raiz.rotation.set(0, 0, 0);
    this.vuelo.position.set(0, 0, 0);
    this.vuelo.rotation.set(0, 0, 0);
    this.pivote.rotation.set(0, 0, 0);
    this.carroceria.position.set(0, 0, 0);
    this.carroceria.rotation.set(0, 0, 0);
    for (const r of this.ruedas) {
      r.giro.rotation.x = 0;
      r.eje.rotation.y = 0;
    }
    for (const e of this.extras) e.scale.set(1, 1, 1);
    this.sombra.scale.set(this.W * 1.25, 1, this.L * 1.12);
    const W = this.W;
    const L = this.L;
    const pi = Math.PI;
    const giroRuedas = (a: number) => this.ruedas.forEach((r) => (r.giro.rotation.x = -a));
    const cubo = (x: number, y: number, z: number, tam: number, color: number) => {
      const m = new THREE.Mesh(GEO_CAJA, matBrillo(color));
      m.scale.setScalar(tam);
      m.position.set(x, y, z);
      m.rotation.set(x * 3, z * 2, y);
      efectos.add(m);
    };
    const humo = (x: number, y: number, z: number, tam: number, gris = 0xbfc3c8) => cubo(x, y, z, tam, gris);

    switch (estado) {
      case 'reposo': {
        this.carroceria.position.y = [0, 0.03, 0, -0.03][cuadro % 4];
        for (const sx of [-1, 1]) {
          const k = (cuadro + (sx > 0 ? 4 : 0)) % 8;
          humo(sx * 0.42, 0.4 + k * 0.08, L / 2 + 0.4 + k * 0.15, 0.15 + k * 0.05, k > 5 ? 0x8a8e94 : 0xbfc3c8);
        }
        break;
      }
      case 'avanza': {
        ev.vel = 20;
        giroRuedas(t * 2 * pi);
        this.carroceria.position.y = Math.sin(t * 2 * pi) * 0.04;
        for (let k = 0; k < 3; k++) cubo((k - 1) * 1.4, 0.2, L / 2 + 0.8 + ((cuadro + k * 3) % 8) * 0.4, 0.12, 0x9aa0a8);
        break;
      }
      case 'inclinado': {
        this.raiz.rotation.y = t * 0.35;
        this.carroceria.rotation.z = -t * 0.1;
        this.ruedas.forEach((r) => r.del && (r.eje.rotation.y = t * 0.45));
        break;
      }
      case 'nitro': {
        ev.turbo = 1 + (cuadro % 2) * 0.3;
        giroRuedas(t * 4 * pi);
        this.carroceria.rotation.x = 0.05;
        for (let k = 0; k < 4; k++) cubo((k % 2 ? 1 : -1) * (W / 2 + 0.6 + k * 0.2), 0.5 + k * 0.3, -L / 2 + ((cuadro * 0.7 + k) % 4) * 1.4, 0.1, 0xffffff);
        break;
      }
      case 'freno': {
        ev.frenando = true;
        this.carroceria.rotation.x = -0.07 * t;
        for (const sx of [-1, 1]) {
          const largo = t * 3;
          const m = new THREE.Mesh(GEO_CAJA, matBrillo(0x202024));
          m.scale.set(0.35, 0.02, largo + 0.01);
          m.position.set(sx * (W / 2 - 0.2), 0.03, L * 0.32 + largo / 2);
          efectos.add(m);
          if (cuadro >= 4) humo(sx * (W / 2 - 0.2), 0.3, L * 0.32 + 0.5, 0.2 + (cuadro - 4) * 0.08);
        }
        break;
      }
      case 'derrape': {
        this.raiz.rotation.y = t * 0.9;
        this.carroceria.rotation.z = -t * 0.08;
        this.ruedas.forEach((r) => r.del && (r.eje.rotation.y = -t * 0.4));
        const v = new THREE.Vector3();
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            v.set(sx * (W / 2), 0.3 + k * 0.25, L * 0.32 + 0.5 + k * 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), t * 0.9);
            humo(v.x, v.y, v.z, (0.2 + k * 0.15) * (0.3 + t), k === 2 ? 0x9ea2a8 : 0xd0d4d8);
          }
        }
        break;
      }
      case 'dosRuedas': {
        this.pivote.rotation.z = t * 0.6;
        giroRuedas(t * 2 * pi);
        break;
      }
      case 'salto': {
        const h = Math.sin(t * pi);
        this.vuelo.position.y = h * 2;
        this.vuelo.rotation.x = 0.25 * (0.5 - t);
        const s = 1 - h * 0.4;
        this.sombra.scale.set(this.W * 1.25 * s, 1, this.L * 1.12 * s);
        if (cuadro === 0 || cuadro === 7) for (let k = 0; k < 4; k++) humo((k - 1.5) * 0.8, 0.15, L / 2, 0.25, 0xc8b89a);
        break;
      }
      case 'esquive': {
        this.raiz.position.x = ((1 - Math.cos(t * 2 * pi)) / 2) * 1.4;
        this.raiz.rotation.y = -Math.sin(t * 2 * pi) * 0.3;
        this.carroceria.rotation.z = Math.sin(t * 2 * pi) * 0.1;
        for (let k = 0; k < 3; k++) cubo(-W / 2 - 0.4 - k * 0.3, 0.6 + k * 0.25, 0, 0.1, 0xffffff);
        break;
      }
      case 'choque': {
        const sacudon = [0, 0.3, -0.25, 0.18, -0.12, 0.08, -0.04, 0][cuadro];
        this.carroceria.position.x = sacudon;
        this.raiz.rotation.y = sacudon * 0.2;
        ev.dano = Math.min(1, t * 2);
        ev.frenando = true;
        if (cuadro < 5) for (let k = 0; k < 6; k++) {
          const a = (k / 6) * pi + cuadro * 0.3;
          cubo(Math.cos(a) * (0.6 + cuadro * 0.25), 0.6 + Math.sin(a) * 0.8, -L / 2 - 0.3 - cuadro * 0.15, 0.12, k % 2 ? 0xffd23f : 0xffffff);
        }
        if (cuadro >= 2) humo(0, arribaDe(this) + 0.2 + (cuadro - 2) * 0.15, -L * 0.3, 0.25 + (cuadro - 2) * 0.06, 0x7a7e84);
        break;
      }
      case 'destruido': {
        ev.destruido = cuadro < 1 ? 0 : t;
        ev.dano = 1;
        if (cuadro === 0) this.carroceria.position.x = 0.2;
        if (cuadro === 1 || cuadro === 2) {
          for (let k = 0; k < 10; k++) {
            const a = k * 2.4;
            const r = (cuadro === 1 ? 0.8 : 1.6) + (k % 3) * 0.3;
            cubo(Math.cos(a) * r, 0.8 + Math.sin(k) * 0.6, Math.sin(a) * r, cuadro === 1 ? 0.7 : 0.5, k % 3 === 0 ? 0xffffff : k % 2 ? 0xffd23f : 0xff7a1a);
          }
        }
        if (cuadro >= 2) {
          for (let k = 0; k < 4; k++) cubo((k - 1.5) * 0.4, arribaDe(this) + 0.2 + ((cuadro + k) % 3) * 0.2, -0.2 + (k % 2) * 0.6, 0.3, k % 2 ? 0xff7a1a : 0xffd23f);
          for (let k = 0; k < 3; k++) humo(0.3 * k - 0.3, arribaDe(this) + 1 + (cuadro - 2) * 0.35 + k * 0.4, 0, 0.35 + k * 0.12, 0x3a3a40);
        }
        break;
      }
      case 'evolucion': {
        for (const e of this.extras) e.scale.setScalar(Math.max(0.001, Math.min(1, t * 1.3)));
        this.carroceria.position.y = Math.sin(t * pi) * 0.3;
        const anillo = new THREE.Mesh(new THREE.RingGeometry(1.6 + ((cuadro * 0.45) % 2.4), 1.9 + ((cuadro * 0.45) % 2.4), 16).rotateX(-pi / 2), matBrillo(this.def.color2));
        anillo.position.y = 0.1;
        efectos.add(anillo);
        for (let k = 0; k < 6; k++) {
          const a = k * 1.05 + cuadro * 0.4;
          cubo(Math.cos(a) * (W + 0.4), 0.5 + ((k * 0.7 + cuadro * 0.3) % 2.2), Math.sin(a) * (L * 0.6), 0.14, k % 2 ? 0xffffff : this.def.color2);
        }
        break;
      }
    }
    this.aplicarComun(ev, 0.5);
    this.raiz.visible = true;
  }
}

function arribaDe(m: ModeloVehiculo) {
  return (m as unknown as { yTecho: number }).yTecho;
}
