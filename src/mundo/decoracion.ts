import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TipoDecor } from '../config/temas';
import { Azar } from '../nucleo/azar';

// Prototipos low-poly con colores por vértice: una sola malla instanciada por tipo.
export interface Proto {
  solido: THREE.BufferGeometry;
  brillo: THREE.BufferGeometry | null; // partes que no reciben luz (ventanas, neón)
  radio: number;
  flota?: boolean;
}

class Armador {
  partes: THREE.BufferGeometry[] = [];
  brillos: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  agregar(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
    sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, brillo = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    this.e.set(rx, ry, rz);
    this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(this.m);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (brillo ? this.brillos : this.partes).push(g);
  }
  caja(color: number, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, brillo = false) {
    this.agregar(GEO.caja, color, x, y, z, w, h, d, ry, 0, 0, brillo);
  }
  armar(radio: number, flota = false): Proto {
    return {
      solido: mergeGeometries(this.partes)!,
      brillo: this.brillos.length ? mergeGeometries(this.brillos)! : null,
      radio,
      flota,
    };
  }
}

const GEO = {
  caja: new THREE.BoxGeometry(1, 1, 1),
  cono4: new THREE.ConeGeometry(1, 1, 4),
  cono6: new THREE.ConeGeometry(1, 1, 6),
  cono8: new THREE.ConeGeometry(1, 1, 8),
  cil6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cil8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cilFino: new THREE.CylinderGeometry(0.75, 1, 1, 6),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dode: new THREE.DodecahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
};

const COLORES_CASA = [0xf2d6a2, 0xe8a0a0, 0xa8d8e8, 0xf4f0e6, 0xc8e6a0, 0xf6c28b];
const TECHOS = [0xb5483c, 0x6b4a3a, 0x3f5f8f, 0x8a3a5a];

function casa(v: number): Proto {
  const a = new Armador();
  const pared = COLORES_CASA[v % COLORES_CASA.length];
  const techo = TECHOS[v % TECHOS.length];
  const w = 6 + (v % 3);
  a.caja(pared, 0, 1.6, 0, w, 3.2, 5);
  a.agregar(GEO.cono4, techo, 0, 4.3, 0, w * 0.78, 2.4, 4.2, Math.PI / 4);
  a.caja(0x5a3a2a, 0, 0.9, 2.51, 1, 1.8, 0.05);
  a.caja(0x9fd3f2, -w / 4 - 0.3, 1.9, 2.51, 1.1, 0.9, 0.05);
  a.caja(0x9fd3f2, w / 4 + 0.3, 1.9, 2.51, 1.1, 0.9, 0.05);
  a.caja(0x8a8a8a, w / 3, 5, -1, 0.6, 1.4, 0.6);
  return a.armar(w * 0.7);
}

function edificio(v: number): Proto {
  const a = new Armador();
  const alto = 14 + v * 6;
  const base = [0x2a2440, 0x23304a, 0x33263a][v % 3];
  const luces = [0xffd27a, 0x3df2ff, 0xff3df0][v % 3];
  a.caja(base, 0, alto / 2, 0, 8, alto, 8);
  a.caja(0x15131f, 0, alto + 0.3, 0, 8.4, 0.6, 8.4);
  const r = new Azar(v * 31 + 7);
  for (let piso = 2; piso < alto - 1; piso += 2.2) {
    for (let col = -2.4; col <= 2.4; col += 2.4) {
      if (r.sig() < 0.35) continue;
      a.caja(luces, col, piso, 4.02, 1.2, 0.9, 0.05, 0, true);
      a.caja(luces, 4.02, piso, col, 0.05, 0.9, 1.2, 0, true);
      a.caja(luces, col, piso, -4.02, 1.2, 0.9, 0.05, 0, true);
      a.caja(luces, -4.02, piso, col, 0.05, 0.9, 1.2, 0, true);
    }
  }
  a.caja(0xff4040, 0, alto + 2, 0, 0.3, 3, 0.3, 0, true);
  return a.armar(6);
}

function arbol(v: number, selva = false): Proto {
  const a = new Armador();
  const verde = selva ? [0x1f6b2a, 0x2e8a3a][v % 2] : [0x3f9a3a, 0x58b04a][v % 2];
  const alto = selva ? 5 : 3;
  a.agregar(GEO.cil6, 0x6b4a2f, 0, alto / 2, 0, 0.35, alto, 0.35);
  a.agregar(GEO.ico, verde, 0, alto + 1.4, 0, 2.4, 2.1, 2.4);
  a.agregar(GEO.ico, verde + 0x101008, 0.8, alto + 2.4, 0.4, 1.4, 1.3, 1.4);
  return a.armar(2.5);
}

function pino(nieve: boolean): Proto {
  const a = new Armador();
  a.agregar(GEO.cil6, 0x5a3a24, 0, 1, 0, 0.3, 2, 0.3);
  const verde = 0x1f5f3a;
  for (let k = 0; k < 3; k++) {
    const y = 2.4 + k * 1.7;
    const r = 2.4 - k * 0.6;
    a.agregar(GEO.cono8, verde, 0, y, 0, r, 2.4, r);
    if (nieve) a.agregar(GEO.cono8, 0xf4f8ff, 0, y + 0.7, 0, r * 0.55, 1.1, r * 0.55);
  }
  return a.armar(2.4);
}

function palmera(): Proto {
  const a = new Armador();
  let x = 0;
  for (let k = 0; k < 4; k++) {
    a.agregar(GEO.cil6, 0x8a6a40, x, 1 + k * 1.8, 0, 0.32 - k * 0.04, 1.9, 0.32 - k * 0.04, 0, 0, -0.12);
    x += 0.22;
  }
  const cx = x;
  const cy = 7.6;
  for (let k = 0; k < 7; k++) {
    const ang = (k / 7) * Math.PI * 2;
    a.agregar(GEO.caja, 0x2f9a3a, cx + Math.cos(ang) * 1.6, cy - 0.4, Math.sin(ang) * 1.6, 3.4, 0.16, 0.9, -ang, 0, -0.35);
  }
  a.agregar(GEO.ico, 0x6b4a2a, cx, cy - 0.3, 0.3, 0.35, 0.35, 0.35);
  return a.armar(2.5);
}

function cactus(): Proto {
  const a = new Armador();
  const v = 0x3f8a4a;
  a.agregar(GEO.cil6, v, 0, 2, 0, 0.55, 4, 0.55);
  a.agregar(GEO.cil6, v, 1, 2.2, 0, 0.35, 1.6, 0.35);
  a.agregar(GEO.caja, v, 0.6, 1.5, 0, 0.9, 0.4, 0.4);
  a.agregar(GEO.cil6, v, -0.9, 2.8, 0, 0.3, 1.4, 0.3);
  a.agregar(GEO.caja, v, -0.5, 2.2, 0, 0.8, 0.35, 0.35);
  return a.armar(1.2);
}

function roca(color: number): Proto {
  const a = new Armador();
  a.agregar(GEO.dode, color, 0, 0.6, 0, 1.6, 1.1, 1.4);
  a.agregar(GEO.dode, color - 0x101010, 1.1, 0.4, 0.6, 0.8, 0.7, 0.8);
  return a.armar(1.8);
}

function rocaGrande(color: number): Proto {
  const a = new Armador();
  a.agregar(GEO.dode, color, 0, 4, 0, 4, 5, 3.6);
  a.agregar(GEO.dode, color - 0x0a0a0a, 0.6, 9, 0.3, 3.2, 4, 3);
  a.agregar(GEO.dode, color + 0x0a0805, -0.4, 13, 0, 2.2, 2.6, 2.2);
  return a.armar(4.5);
}

function arbusto(): Proto {
  const a = new Armador();
  a.agregar(GEO.ico, 0x3f8f3a, 0, 0.6, 0, 1.1, 0.9, 1.1);
  a.agregar(GEO.ico, 0x4fa044, 0.9, 0.5, 0.4, 0.8, 0.7, 0.8);
  a.agregar(GEO.ico, 0x36803a, -0.8, 0.5, -0.3, 0.7, 0.6, 0.7);
  return a.armar(1.5);
}

function farol(noche: boolean): Proto {
  const a = new Armador();
  a.caja(0x50545c, 0, 3, 0, 0.25, 6, 0.25);
  a.caja(0x50545c, -0.9, 6, 0, 2, 0.2, 0.25);
  a.caja(noche ? 0xffe6a0 : 0xfff6d8, -1.7, 5.8, 0, 0.7, 0.25, 0.5, 0, true);
  return a.armar(0.6);
}

function templo(): Proto {
  const a = new Armador();
  const piedra = [0x8a8a6a, 0x7a7a5c, 0x6a6a50, 0x5f5f48];
  for (let k = 0; k < 4; k++) a.caja(piedra[k], 0, 0.9 + k * 1.8, 0, 12 - k * 2.6, 1.8, 12 - k * 2.6);
  a.caja(0x4a5a3a, 0, 8.2, 0, 2.6, 1.6, 2.6);
  a.caja(0x2a2a20, 0, 8, 1.31, 1, 1.2, 0.05);
  a.caja(0x3a7a3a, 3, 2.5, 4.2, 2, 0.4, 1.6);
  return a.armar(6.5);
}

function columna(): Proto {
  const a = new Armador();
  a.agregar(GEO.cil8, 0x9a9a80, 0, 2.5, 0, 0.8, 5, 0.8);
  a.caja(0x8a8a70, 0, 5.2, 0, 2, 0.5, 2);
  a.agregar(GEO.cil8, 0x8a8a70, 2.2, 0.6, 0.5, 0.7, 2.4, 0.7, 0.3, 0, Math.PI / 2);
  return a.armar(2.6);
}

function torreNeon(v: number): Proto {
  const a = new Armador();
  const c = [0xff3df0, 0x3df2ff][v % 2];
  a.caja(0x1a1626, 0, 15, 0, 2.4, 30, 2.4);
  a.caja(c, 1.25, 15, 1.25, 0.2, 30, 0.2, 0, true);
  a.caja(c, -1.25, 15, 1.25, 0.2, 30, 0.2, 0, true);
  a.caja(c, 1.25, 15, -1.25, 0.2, 30, 0.2, 0, true);
  a.caja(c, -1.25, 15, -1.25, 0.2, 30, 0.2, 0, true);
  for (let y = 4; y < 30; y += 6) a.caja(c, 0, y, 0, 2.6, 0.3, 2.6, 0, true);
  return a.armar(2);
}

function asteroide(v: number): Proto {
  const a = new Armador();
  const col = [0x6a5a7a, 0x5a5060, 0x7a6a6a][v % 3];
  a.agregar(GEO.dode, col, 0, 0, 0, 3.2, 2.6, 3);
  a.agregar(GEO.dode, col - 0x101010, 2, 1, 1, 1.2, 1.1, 1.2);
  a.agregar(GEO.octa, 0x7cf7ff, -1.5, 1.6, 0.5, 0.6, 1.4, 0.6, 0, 0, 0, true);
  return a.armar(3.5, true);
}

function cristal(v: number): Proto {
  const a = new Armador();
  const c = [0x7cf7ff, 0xff4fd8, 0xb88cff][v % 3];
  a.agregar(GEO.dode, 0x2a2044, 0, 0.6, 0, 1.8, 1, 1.8);
  a.agregar(GEO.octa, c, 0, 3.4, 0, 0.9, 3, 0.9, 0, 0, 0, true);
  a.agregar(GEO.octa, c, 1, 2.2, 0.4, 0.5, 1.8, 0.5, 0, 0, 0.3, true);
  return a.armar(2, true);
}

function faro(): Proto {
  const a = new Armador();
  for (let k = 0; k < 6; k++) a.agregar(GEO.cil8, k % 2 ? 0xd94141 : 0xf4f4f4, 0, 1.5 + k * 3, 0, 2.2 - k * 0.2, 3, 2.2 - k * 0.2);
  a.agregar(GEO.cil8, 0xffe08a, 0, 19.5, 0, 1, 2, 1, 0, 0, 0, true);
  a.agregar(GEO.cono8, 0xd94141, 0, 21.2, 0, 1.4, 1.4, 1.4);
  return a.armar(2.5);
}

function sombrilla(v: number): Proto {
  const a = new Armador();
  a.caja(0xdddddd, 0, 1.2, 0, 0.12, 2.4, 0.12);
  a.agregar(GEO.cono8, [0xe8483b, 0x2f7de1, 0xf2c230][v % 3], 0, 2.5, 0, 1.8, 0.7, 1.8);
  a.caja([0xf4f4f4, 0x3ccf6e][v % 2], 1.6, 0.05, 0.4, 1, 0.1, 2);
  return a.armar(2);
}

function senal(espejo: boolean): Proto {
  const a = new Armador();
  const e = espejo ? -1 : 1; // las flechas apuntan hacia donde dobla la curva
  a.caja(0x50545c, -1.2, 0.8, 0, 0.15, 1.6, 0.15);
  a.caja(0x50545c, 1.2, 0.8, 0, 0.15, 1.6, 0.15);
  a.caja(0x1a1a1a, 0, 2, 0, 3, 1, 0.15);
  for (let k = -1; k <= 1; k++) {
    a.agregar(GEO.caja, 0xffd23f, k * 0.9 - 0.12 * e, 2.2, 0.09, 0.18, 0.55, 0.02, 0, 0, -0.6 * e, true);
    a.agregar(GEO.caja, 0xffd23f, k * 0.9 + 0.12 * e, 1.8, 0.09, 0.18, 0.55, 0.02, 0, 0, 0.6 * e, true);
  }
  return a.armar(1.6);
}

export type IdProto = TipoDecor | `${TipoDecor}${number}` | 'senal' | 'arbolSelva';

const cache = new Map<string, Proto>();
// Devuelve el prototipo; algunos tipos tienen variantes de color o tamaño.
export function proto(id: string, noche = false): Proto {
  const k = id + (noche ? 'n' : '');
  if (cache.has(k)) return cache.get(k)!;
  const v = Number(id.replace(/\D/g, '') || 0);
  const base = id.replace(/\d/g, '');
  let p: Proto;
  switch (base) {
    case 'casa': p = casa(v); break;
    case 'edificio': p = edificio(v); break;
    case 'arbol': p = arbol(v); break;
    case 'arbolSelva': p = arbol(v, true); break;
    case 'pino': p = pino(false); break;
    case 'pinoNieve': p = pino(true); break;
    case 'palmera': p = palmera(); break;
    case 'cactus': p = cactus(); break;
    case 'roca': p = roca(v === 1 ? 0xb07a50 : v === 2 ? 0x9aa4b0 : 0x8a8580); break;
    case 'rocaGrande': p = rocaGrande(v === 2 ? 0x8a96a6 : 0xb5703a); break;
    case 'arbusto': p = arbusto(); break;
    case 'farol': p = farol(noche); break;
    case 'templo': p = templo(); break;
    case 'columna': p = columna(); break;
    case 'torreNeon': p = torreNeon(v); break;
    case 'asteroide': p = asteroide(v); break;
    case 'cristal': p = cristal(v); break;
    case 'faro': p = faro(); break;
    case 'sombrilla': p = sombrilla(v); break;
    case 'senal': p = senal(v === 1); break;
    default: p = arbusto();
  }
  cache.set(k, p);
  return p;
}

// Variantes que se usan por tema.
export function variantes(tipo: TipoDecor, tema: string): string[] {
  switch (tipo) {
    case 'casa': return ['casa0', 'casa1', 'casa2', 'casa3'];
    case 'edificio': return ['edificio0', 'edificio1', 'edificio2'];
    case 'arbol': return tema === 'selva' ? ['arbolSelva0', 'arbolSelva1'] : ['arbol0', 'arbol1'];
    case 'roca': return [tema === 'desierto' ? 'roca1' : tema === 'montana' ? 'roca2' : 'roca0'];
    case 'rocaGrande': return [tema === 'montana' ? 'rocaGrande2' : 'rocaGrande0'];
    case 'torreNeon': return ['torreNeon0', 'torreNeon1'];
    case 'asteroide': return ['asteroide0', 'asteroide1', 'asteroide2'];
    case 'cristal': return ['cristal0', 'cristal1', 'cristal2'];
    case 'sombrilla': return ['sombrilla0', 'sombrilla1', 'sombrilla2'];
    default: return [tipo];
  }
}
