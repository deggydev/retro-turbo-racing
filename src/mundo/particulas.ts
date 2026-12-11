import * as THREE from 'three';
import { GEO_CAJA } from '../nucleo/motor3d';

// Partículas cúbicas en una sola malla instanciada (un solo dibujo para todas) con reciclaje.
export class Particulas {
  malla: THREE.InstancedMesh;
  private cap: number;
  private n = 0;
  private p: Float32Array; // x y z vx vy vz vida max tam crece grav
  private col: Float32Array;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private esc = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(cap = 900) {
    this.cap = cap;
    this.p = new Float32Array(cap * 11);
    this.col = new Float32Array(cap * 3);
    this.malla = new THREE.InstancedMesh(GEO_CAJA, new THREE.MeshBasicMaterial({ color: 0xffffff }), cap);
    this.malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.malla.setColorAt(0, new THREE.Color(1, 1, 1));
    this.malla.count = 0;
    this.malla.frustumCulled = false;
  }

  emitir(x: number, y: number, z: number, vx: number, vy: number, vz: number, vida: number, tam: number, color: number, crece = 0, grav = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    const b = i * 11;
    const p = this.p;
    p[b] = x; p[b + 1] = y; p[b + 2] = z;
    p[b + 3] = vx; p[b + 4] = vy; p[b + 5] = vz;
    p[b + 6] = vida; p[b + 7] = vida; p[b + 8] = tam; p[b + 9] = crece; p[b + 10] = grav;
    this.c.setHex(color);
    this.col[i * 3] = this.c.r;
    this.col[i * 3 + 1] = this.c.g;
    this.col[i * 3 + 2] = this.c.b;
  }

  humo(x: number, y: number, z: number, color = 0xd0d4d8, tam = 0.5) {
    this.emitir(x, y, z, (Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5, 0.7 + Math.random() * 0.4, tam, color, 1.6);
  }
  chispas(x: number, y: number, z: number, n = 8, color = 0xffd23f) {
    for (let k = 0; k < n; k++)
      this.emitir(x, y, z, (Math.random() - 0.5) * 12, Math.random() * 7, (Math.random() - 0.5) * 12, 0.35 + Math.random() * 0.3, 0.14, k % 3 ? color : 0xffffff, -0.2, 20);
  }
  explosion(x: number, y: number, z: number) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 8;
      this.emitir(x, y + 0.8, z, Math.cos(a) * r, 2 + Math.random() * 8, Math.sin(a) * r, 0.6 + Math.random() * 0.6, 0.5 + Math.random() * 0.5,
        k % 4 === 0 ? 0xffffff : k % 2 ? 0xffd23f : 0xff6a1a, 0.6, 6);
    }
    for (let k = 0; k < 14; k++) this.emitir(x, y + 1, z, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 1.5, 0.9, 0x3a3a40, 1.5);
  }
  pedazos(x: number, y: number, z: number, color: number, n = 10) {
    for (let k = 0; k < n; k++)
      this.emitir(x, y + 0.5, z, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.8 + Math.random() * 0.5, 0.25 + Math.random() * 0.25, color, -0.2, 22);
  }
  anillo(x: number, y: number, z: number, color: number, radio = 2) {
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      this.emitir(x, y + 0.6, z, Math.cos(a) * radio * 8, 0.5, Math.sin(a) * radio * 8, 0.5, 0.45, color, -0.3);
    }
  }

  actualizar(dt: number) {
    const p = this.p;
    let i = 0;
    while (i < this.n) {
      const b = i * 11;
      p[b + 6] -= dt;
      if (p[b + 6] <= 0) {
        // reciclar: la última ocupa su lugar
        const u = --this.n;
        if (u !== i) {
          p.copyWithin(b, u * 11, u * 11 + 11);
          this.col.copyWithin(i * 3, u * 3, u * 3 + 3);
        }
        continue;
      }
      p[b + 4] -= p[b + 10] * dt;
      p[b] += p[b + 3] * dt;
      p[b + 1] += p[b + 4] * dt;
      p[b + 2] += p[b + 5] * dt;
      const vida = p[b + 6] / p[b + 7];
      const tam = Math.max(0.02, p[b + 8] * (1 + p[b + 9] * (1 - vida)));
      this.e.set(p[b] * 2, p[b + 2] * 2, 0);
      this.q.setFromEuler(this.e);
      this.m.compose(this.v.set(p[b], p[b + 1], p[b + 2]), this.q, this.esc.set(tam, tam, tam));
      this.malla.setMatrixAt(i, this.m);
      this.c.setRGB(this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]);
      this.malla.setColorAt(i, this.c);
      i++;
    }
    this.malla.count = this.n;
    this.malla.instanceMatrix.needsUpdate = true;
    if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true;
  }

  limpiar() {
    this.n = 0;
    this.malla.count = 0;
  }
}

// Clima: nieve o arena alrededor de la cámara (puntos cuadrados, estilo retro).
export class Clima {
  puntos: THREE.Points;
  private pos: Float32Array;
  private tipo: 'nieve' | 'arena';
  private n: number;
  constructor(tipo: 'nieve' | 'arena', intensidad = 1) {
    this.tipo = tipo;
    this.n = Math.round(900 * intensidad);
    this.pos = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 120;
      this.pos[i * 3 + 1] = Math.random() * 40;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.puntos = new THREE.Points(g, new THREE.PointsMaterial({ color: tipo === 'nieve' ? 0xffffff : 0xe8c890, size: 2, sizeAttenuation: false }));
    this.puntos.frustumCulled = false;
  }
  // 0 = nada, 1 = todas las partículas
  intensidad(f: number) {
    const n = Math.round(this.n * Math.max(0, Math.min(1, f)));
    this.puntos.geometry.setDrawRange(0, n);
    this.puntos.visible = n > 0;
  }
  actualizar(dt: number, cam: THREE.Vector3, viento: number) {
    const p = this.pos;
    const vy = this.tipo === 'nieve' ? -6 : -1;
    const vx = this.tipo === 'nieve' ? 2 + viento * 0.3 : 18 + viento * 1.5;
    for (let i = 0; i < this.n; i++) {
      p[i * 3] += vx * dt;
      p[i * 3 + 1] += vy * dt;
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 40;
      if (p[i * 3] > 60) p[i * 3] -= 120;
    }
    this.puntos.position.set(cam.x, cam.y - 15, cam.z);
    this.puntos.geometry.attributes.position.needsUpdate = true;
  }
}

// Lluvia: rayitas que caen alrededor de la cámara; en tormenta caen más y en diagonal.
export class Lluvia {
  lineas: THREE.LineSegments;
  private pos: Float32Array;
  private n: number;
  private largo: number;
  constructor(intensidad: number, color = 0xa8bcd4) {
    this.n = intensidad >= 2 ? 1800 : 1100;
    this.largo = intensidad >= 2 ? 2.4 : 1.8;
    this.pos = new Float32Array(this.n * 6);
    for (let i = 0; i < this.n; i++) {
      const x = (Math.random() - 0.5) * 90;
      const y = Math.random() * 36;
      const z = (Math.random() - 0.5) * 90;
      this.pos.set([x, y, z, x, y + this.largo, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.lineas = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55, fog: false }));
    this.lineas.frustumCulled = false;
  }
  intensidad(f: number) {
    const n = Math.round(this.n * Math.max(0, Math.min(1, f)));
    this.lineas.geometry.setDrawRange(0, n * 2);
    this.lineas.visible = n > 20;
  }
  actualizar(dt: number, cam: THREE.Vector3, viento: number) {
    const p = this.pos;
    const vy = -55 * dt;
    const vx = (4 + viento * 1.2) * dt;
    const incl = (4 + viento * 1.2) / 55;
    for (let i = 0; i < this.n; i++) {
      const o = i * 6;
      let x = p[o] + vx;
      let y = p[o + 1] + vy;
      if (y < 0) y += 36;
      if (x > 45) x -= 90;
      p[o] = x;
      p[o + 1] = y;
      p[o + 3] = x - incl * this.largo;
      p[o + 4] = y + this.largo;
    }
    this.lineas.position.set(cam.x, cam.y - 14, cam.z);
    this.lineas.geometry.attributes.position.needsUpdate = true;
  }
}
