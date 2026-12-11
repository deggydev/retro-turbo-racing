import * as THREE from 'three';
import { Trazado, PASO } from './trazado';
import { proto, variantes } from './decoracion';
import { texturaPixel, hex, variar, matSolido, matBrillo } from '../nucleo/motor3d';
import { Azar } from '../nucleo/azar';
import { texturaMarca } from './marca';
import type { Ajustes } from '../nucleo/progreso';
import type { TipoDecor } from '../config/temas';

export interface Impulso { s: number; lat: number }

export interface Mundo {
  escena: THREE.Scene;
  impulsos: Impulso[];
  lejos: number;
  actualizar(dt: number, camara: THREE.Vector3): void;
  liberar(): void;
}

const DISTANCIAS = [0.6, 1, 1.5];

export function construirMundo(tr: Trazado, aj: Ajustes): Mundo {
  const tema = tr.tema;
  const escena = new THREE.Scene();
  const lejos = tema.nieblaLejos * DISTANCIAS[aj.distancia];
  escena.background = new THREE.Color(tema.cielo);
  if (aj.niebla) escena.fog = new THREE.Fog(tema.niebla, tema.nieblaCerca * DISTANCIAS[aj.distancia], lejos);

  escena.add(new THREE.HemisphereLight(tema.luzAmbiente, tema.exterior ?? 0x202040, tema.intAmbiente));
  const sol = new THREE.DirectionalLight(tema.luzSol, tema.intSol);
  sol.position.set(-0.5, 1, 0.35);
  escena.add(sol);

  const ms = tr.muestras;
  const N = ms.length;
  const medio = tr.ancho / 2;
  const liberables: { dispose(): void }[] = [];
  const texAnimadas: THREE.Texture[] = [];

  // ---------- texturas pixeladas ----------
  const texAsfalto = texturaPixel(32, 64, (c) => {
    c.fillStyle = hex(tema.asfalto);
    c.fillRect(0, 0, 32, 64);
    const r = new Azar(3);
    for (let i = 0; i < 180; i++) {
      c.fillStyle = variar(tema.asfalto, r.entero(-10, 10));
      c.fillRect(r.entero(0, 31), r.entero(0, 63), 1, 1);
    }
    c.fillStyle = hex(tema.linea);
    c.fillRect(10, 0, 1, 32);
    c.fillRect(21, 0, 1, 32);
    c.fillRect(1, 0, 1, 64);
    c.fillRect(30, 0, 1, 64);
  });
  const texSardinel = texturaPixel(2, 4, (c) => {
    c.fillStyle = hex(tema.borde[0]);
    c.fillRect(0, 0, 2, 2);
    c.fillStyle = hex(tema.borde[1]);
    c.fillRect(0, 2, 2, 2);
  });
  const texMuro = texturaPixel(16, 16, (c) => {
    c.fillStyle = hex(tema.muro);
    c.fillRect(0, 0, 16, 16);
    c.fillStyle = variar(tema.muro, -30);
    c.fillRect(0, 12, 16, 4);
    c.fillRect(7, 0, 1, 12);
    c.fillStyle = variar(tema.muro, 20);
    c.fillRect(0, 0, 16, 1);
  });
  const texSuelo = texturaPixel(32, 32, (c) => {
    const r = new Azar(9);
    for (let y = 0; y < 32; y += 4)
      for (let x = 0; x < 32; x += 4) {
        c.fillStyle = r.sig() < 0.5 ? hex(tema.suelo) : hex(tema.suelo2);
        c.fillRect(x, y, 4, 4);
      }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = variar(tema.suelo, r.entero(-18, 18));
      c.fillRect(r.entero(0, 31), r.entero(0, 31), 1, 1);
    }
  });
  const texAgua = texturaPixel(32, 32, (c) => {
    c.fillStyle = hex(tema.agua);
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = variar(tema.agua, 40);
    const r = new Azar(5);
    for (let i = 0; i < 14; i++) c.fillRect(r.entero(0, 28), r.entero(0, 31), r.entero(2, 5), 1);
  });
  const texMeta = texturaPixel(8, 2, (c) => {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 2; y++) {
        c.fillStyle = (x + y) % 2 ? '#111111' : '#f4f4f4';
        c.fillRect(x, y, 1, 1);
      }
  });
  const texImpulso = texturaPixel(16, 16, (c) => {
    c.fillStyle = '#1a1a22';
    c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#ffb020';
    for (let k = 0; k < 8; k++) {
      c.fillRect(k, 8 - k, 2, 2);
      c.fillRect(14 - k, 8 - k, 2, 2);
    }
  });
  texAnimadas.push(texAgua, texImpulso);
  liberables.push(texAsfalto, texSardinel, texMuro, texSuelo, texAgua, texMeta, texImpulso);

  // ---------- cinta genérica a lo largo de la pista ----------
  // borde(m, i) devuelve dos puntos [a, b]; v avanza con la distancia.
  function cinta(borde: (i: number) => [number, number, number, number, number, number], escalaV: number, filtro?: (i: number) => boolean) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let base = -1;
    for (let k = 0; k <= N; k++) {
      const i = k % N;
      const vale = !filtro || filtro(i);
      if (!vale) {
        base = -1;
        continue;
      }
      const [ax, ay, az, bx, by, bz] = borde(i);
      const v = (k === N ? tr.largo : ms[i].s) / escalaV;
      const n = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz);
      uv.push(0, v, 1, v);
      if (base >= 0) idx.push(base, base + 1, n, base + 1, n + 1, n);
      base = n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    liberables.push(g);
    return g;
  }

  const lado = (i: number, d: number, dy = 0): [number, number, number] => [ms[i].x + ms[i].rx * d, ms[i].y + dy, ms[i].z + ms[i].rz * d];

  // asfalto
  const pista = new THREE.Mesh(
    cinta((i) => [...lado(i, -medio, 0.02), ...lado(i, medio, 0.02)], 16),
    new THREE.MeshLambertMaterial({ map: texAsfalto }),
  );
  escena.add(pista);
  // sardineles
  const matSard = new THREE.MeshLambertMaterial({ map: texSardinel });
  escena.add(new THREE.Mesh(cinta((i) => [...lado(i, -medio - 1.2, 0.1), ...lado(i, -medio, 0.04)], 4), matSard));
  escena.add(new THREE.Mesh(cinta((i) => [...lado(i, medio, 0.04), ...lado(i, medio + 1.2, 0.1)], 4), matSard));
  // muros (bajan bajo la pista para tapar el canto)
  const matMuro = new THREE.MeshLambertMaterial({ map: texMuro, side: THREE.DoubleSide });
  const fueraTunel = (i: number) => !ms[i].tunel;
  escena.add(new THREE.Mesh(cinta((i) => [...lado(i, -medio - 1.2, -0.8), ...lado(i, -medio - 1.2, 1.2)], 8, fueraTunel), matMuro));
  escena.add(new THREE.Mesh(cinta((i) => [...lado(i, medio + 1.2, 1.2), ...lado(i, medio + 1.2, -0.8)], 8, fueraTunel), matMuro));
  if (tema.neon) {
    escena.add(new THREE.Mesh(cinta((i) => [...lado(i, -medio - 1.2, 1.2), ...lado(i, -medio - 1.2, 1.45)], 8, fueraTunel), new THREE.MeshBasicMaterial({ color: tema.neon, side: THREE.DoubleSide })));
    escena.add(new THREE.Mesh(cinta((i) => [...lado(i, medio + 1.2, 1.45), ...lado(i, medio + 1.2, 1.2)], 8, fueraTunel), new THREE.MeshBasicMaterial({ color: tema.neon, side: THREE.DoubleSide })));
  }
  // panza de la pista (se ve en puentes y en el espacio)
  escena.add(new THREE.Mesh(cinta((i) => [...lado(i, medio + 1.2, -0.8), ...lado(i, -medio - 1.2, -0.8)], 8), matSolido(tema.espacio ? 0x2a2050 : 0x4a4a52)));

  // ---------- terreno ----------
  if (tema.exterior !== null) {
    const matSuelo = new THREE.MeshLambertMaterial({ map: texSuelo });
    const terreno = (signo: number) => {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let k = 0; k <= N; k++) {
        const i = k % N;
        const m = ms[i];
        const yIn = m.puente ? 0 : m.y - 0.15;
        const a = lado(i, signo * (medio + 1.2));
        const b = lado(i, signo * (medio + 110));
        pos.push(a[0], yIn, a[2], b[0], 0, b[2]);
        uv.push(a[0] / 12, a[2] / 12, b[0] / 12, b[2] / 12);
        if (k > 0) {
          const n = k * 2;
          if (signo > 0) idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
          else idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      liberables.push(g);
      const mesh = new THREE.Mesh(g, matSuelo);
      mesh.material.side = THREE.DoubleSide;
      return mesh;
    };
    escena.add(terreno(1), terreno(-1));
    const esAgua = tema.id === 'costa';
    const exterior = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      esAgua ? new THREE.MeshLambertMaterial({ map: texAgua }) : matSolido(tema.exterior),
    );
    if (esAgua) {
      const t2 = texAgua.clone();
      t2.repeat.set(250, 250);
      t2.needsUpdate = true;
      (exterior.material as THREE.MeshLambertMaterial).map = t2;
      texAnimadas.push(t2);
      liberables.push(t2);
    }
    exterior.rotation.x = -Math.PI / 2;
    exterior.position.y = -0.25;
    escena.add(exterior);
  }

  // ---------- ríos bajo los puentes ----------
  for (const p of tr.puentes) {
    const sMedio = (p.desde + p.hasta) / 2;
    const c = tr.punto(sMedio, 0);
    const m = ms[c.i];
    const largoRio = 700;
    const anchoRio = (p.hasta - p.desde) * 0.75;
    const tex = texAgua.clone();
    tex.repeat.set(largoRio / 8, anchoRio / 8);
    tex.needsUpdate = true;
    texAnimadas.push(tex);
    liberables.push(tex);
    const rio = new THREE.Mesh(new THREE.PlaneGeometry(largoRio, anchoRio), new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2 }));
    rio.rotation.x = -Math.PI / 2;
    rio.rotation.z = Math.atan2(-m.rz, m.rx);
    rio.position.set(c.x, 0.12, c.z);
    escena.add(rio);
    // pilares
    const pilares: THREE.Matrix4[] = [];
    for (let s = p.desde; s <= p.hasta; s += 10) {
      for (const sg of [-1, 1]) {
        const q = tr.punto(s, sg * (medio + 0.6));
        const alto = q.y - 0.8;
        pilares.push(new THREE.Matrix4().compose(new THREE.Vector3(q.x, alto / 2, q.z), new THREE.Quaternion(), new THREE.Vector3(1.4, alto, 1.4)));
      }
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matSolido(0x8a8a92), pilares.length);
    pilares.forEach((mt, k) => inst.setMatrixAt(k, mt));
    escena.add(inst);
  }

  // ---------- túneles ----------
  for (const t of tr.tuneles) {
    const arco = (radio: number, alto: number, color: number) => {
      const pos: number[] = [];
      const idx: number[] = [];
      const lados = 7;
      let fila = 0;
      for (let s = t.desde; s <= t.hasta + 0.01; s += PASO) {
        const c = tr.punto(s, 0);
        const m = ms[c.i];
        for (let k = 0; k <= lados; k++) {
          const a = (k / lados) * Math.PI;
          const dx = Math.cos(a) * radio;
          const dy = Math.sin(a) * alto;
          pos.push(c.x + m.rx * dx, c.y - 0.8 + dy, c.z + m.rz * dx);
        }
        if (fila > 0) {
          const b0 = (fila - 1) * (lados + 1);
          const b1 = fila * (lados + 1);
          for (let k = 0; k < lados; k++) idx.push(b0 + k, b1 + k, b0 + k + 1, b0 + k + 1, b1 + k, b1 + k + 1);
        }
        fila++;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      liberables.push(g);
      return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true }));
    };
    escena.add(arco(medio + 1.4, 8.5, tema.espacio ? 0x2a2050 : 0x4a4448));
    escena.add(arco(medio + 9, 15, tema.espacio ? 0x15102a : tema.exterior === null ? 0x333333 : tema.id === 'montana' ? 0xe8eef6 : variarNum(tema.suelo, -25)));
    const luces: THREE.Matrix4[] = [];
    for (let s = t.desde + 4; s < t.hasta; s += 8) {
      const c = tr.punto(s, 0);
      luces.push(new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y + 7.4, c.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.yaw, 0)), new THREE.Vector3(4, 0.25, 0.8)));
    }
    const li = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matBrillo(tema.neon ?? 0xffe6a0), luces.length);
    luces.forEach((mt, k) => li.setMatrixAt(k, mt));
    escena.add(li);
  }

  // ---------- salida / meta ----------
  {
    const c = tr.punto(0, 0);
    const meta = new THREE.Mesh(new THREE.PlaneGeometry(tr.ancho, 3), new THREE.MeshLambertMaterial({ map: texMeta, polygonOffset: true, polygonOffsetFactor: -2 }));
    texMeta.repeat.set(tr.ancho / 2.5, 1);
    meta.rotation.x = -Math.PI / 2;
    meta.rotation.z = c.yaw;
    meta.position.set(c.x, c.y + 0.05, c.z);
    escena.add(meta);
    const portico = new THREE.Group();
    const poste = matSolido(0x30333a);
    for (const sg of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), poste);
      p.position.set(sg * (medio + 2), 4.5, 0);
      portico.add(p);
    }
    const viga = new THREE.Mesh(new THREE.BoxGeometry(tr.ancho + 5, 1.6, 0.8), matSolido(0x1a1a22));
    viga.position.y = 9;
    portico.add(viga);
    const franja = new THREE.Mesh(new THREE.BoxGeometry(tr.ancho + 4, 0.5, 0.9), matBrillo(0xffb020));
    franja.position.y = 9;
    portico.add(franja);
    // cartel DEGGY encima de la viga, por delante y por detrás
    const matCartel = new THREE.MeshBasicMaterial({ map: texturaMarca('cartel') });
    for (const atras of [false, true]) {
      const cartel = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), matCartel);
      cartel.position.set(0, 11.05, atras ? -0.06 : 0.06);
      if (atras) cartel.rotation.y = Math.PI;
      portico.add(cartel);
    }
    const marco = new THREE.Mesh(new THREE.BoxGeometry(10.3, 2.8, 0.1), matSolido(0x1a1a22));
    marco.position.y = 11.05;
    portico.add(marco);
    portico.position.set(c.x, c.y, c.z);
    portico.rotation.y = c.yaw;
    escena.add(portico);
  }

  // ---------- zonas de aceleración ----------
  const impulsos: Impulso[] = [];
  {
    const r = new Azar(tr.semilla + 77);
    let intentos = 0;
    while (impulsos.length < tr.def.impulsos && intentos++ < 200) {
      const s = r.rango(0.1, 0.92) * tr.largo;
      if (tr.curvaturaAdelante(s, 40).max > 0.012) continue;
      if (impulsos.some((i) => Math.abs(i.s - s) < 120)) continue;
      impulsos.push({ s, lat: (r.entero(0, 2) - 1) * tr.carril });
    }
    const matImp = new THREE.MeshBasicMaterial({ map: texImpulso, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const im of impulsos) {
      const c = tr.punto(im.s, im.lat);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(tr.carril * 0.8, 8), matImp);
      pl.rotation.x = -Math.PI / 2;
      pl.rotation.z = c.yaw;
      pl.position.set(c.x, c.y + 0.06, c.z);
      escena.add(pl);
    }
  }

  // ---------- marca DEGGY: grafitis en el piso y carteles en los muros ----------
  {
    const r = new Azar(tr.semilla + 555);
    const matGrafiti = new THREE.MeshLambertMaterial({ map: texturaMarca('grafiti'), transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    // estirado a lo largo (como las letras pintadas en las pistas) para que se lea desde el auto
    const geoGrafiti = new THREE.PlaneGeometry(tr.ancho * 0.8, tr.ancho * 1.1).rotateX(-Math.PI / 2);
    const libre = (s: number) => !impulsos.some((i) => Math.abs(i.s - s) < 25) && s > 25 && s < tr.largo - 30;
    const puestos: number[] = [];
    for (let k = 0; k < 40 && puestos.length < 5; k++) {
      const s = puestos.length === 0 ? 40 : r.rango(0.1, 0.92) * tr.largo;
      if (!libre(s) || puestos.some((p) => Math.abs(p - s) < 150)) continue;
      const i = tr.indice(s);
      const ms = tr.muestras;
      if (Math.abs(ms[(i + 3) % ms.length].y - ms[(i - 3 + ms.length) % ms.length].y) > 0.6) continue; // solo en partes planas
      puestos.push(s);
      const c = tr.punto(s, puestos.length === 1 ? 0 : r.elegir([-1, 0, 1]) * tr.carril * 0.4);
      const g = new THREE.Mesh(geoGrafiti, matGrafiti);
      g.position.set(c.x, c.y + 0.05, c.z);
      g.rotation.y = c.yaw;
      g.renderOrder = 1;
      escena.add(g);
    }
    liberables.push(geoGrafiti, matGrafiti);

    const matCartel = new THREE.MeshLambertMaterial({ map: texturaMarca('cartel') });
    const geoCartel = new THREE.PlaneGeometry(4.8, 1.2);
    let lado = 1;
    for (let s = 90; s < tr.largo - 40; s += r.rango(110, 170)) {
      if (tr.enTunel(s)) continue;
      lado = -lado;
      const c = tr.punto(s, lado * (medio + 1.15));
      const m = new THREE.Mesh(geoCartel, matCartel);
      m.position.set(c.x, c.y + 0.6, c.z);
      m.rotation.y = c.yaw + (lado > 0 ? -Math.PI / 2 : Math.PI / 2);
      escena.add(m);
    }
    liberables.push(geoCartel, matCartel);
  }

  // ---------- cielo ----------
  if (tema.estrellas) {
    const r = new Azar(11);
    const pos: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = r.rango(0, Math.PI * 2);
      const e = r.rango(tema.espacio ? -0.6 : 0.05, 1.2);
      const d = 900;
      pos.push(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const estrellas = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
    estrellas.name = 'cielo';
    escena.add(estrellas);
  }
  if (tema.sol) {
    const disco = new THREE.Mesh(new THREE.CircleGeometry(60, 10), new THREE.MeshBasicMaterial({ color: tema.sol, fog: false }));
    disco.position.set(600, tema.id === 'costa' ? 60 : 380, -700);
    disco.lookAt(0, 0, 0);
    disco.name = 'cielo';
    escena.add(disco);
  }
  if (tema.nubes) {
    // nubes de bloques: un solo InstancedMesh con base clara y panza más oscura
    const r = new Azar(tr.semilla + 77);
    const bloques: THREE.Matrix4[] = [];
    const colores: THREE.Color[] = [];
    const claro = new THREE.Color(tema.colorNube ?? 0xffffff);
    const oscuro = claro.clone().multiplyScalar(0.82);
    for (let k = 0; k < tema.nubes; k++) {
      const a = r.rango(0, Math.PI * 2);
      const d = r.rango(320, 700);
      const cx = Math.cos(a) * d;
      const cz = Math.sin(a) * d;
      const cy = r.rango(45, 120);
      const ancho = r.rango(50, 110);
      const partes = r.entero(3, 6);
      for (let j = 0; j < partes; j++) {
        const w = ancho * r.rango(0.35, 0.6);
        const h = r.rango(14, 26);
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(cx + (j / (partes - 1) - 0.5) * ancho, cy + r.rango(0, 12), cz + r.rango(-14, 14)),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
          new THREE.Vector3(w, h, r.rango(24, 40)),
        );
        bloques.push(m);
        colores.push(claro);
        const panza = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.55, 0)).multiply(new THREE.Matrix4().makeScale(1.1, 0.25, 1.05));
        bloques.push(panza);
        colores.push(oscuro);
      }
    }
    const nubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), bloques.length);
    bloques.forEach((m, i) => {
      nubes.setMatrixAt(i, m);
      nubes.setColorAt(i, colores[i]);
    });
    nubes.frustumCulled = false;
    nubes.name = 'cielo';
    escena.add(nubes);
    liberables.push(nubes.geometry, nubes.material as THREE.Material);
  }
  if (tema.espacio) {
    const colores = [0xff8a5c, 0x6a8cff, 0xc86aff];
    colores.forEach((col, k) => {
      const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(60 + k * 30, 1), new THREE.MeshLambertMaterial({ color: col, flatShading: true, fog: false }));
      pl.position.set(Math.cos(k * 2.2) * 800, 120 + k * 90, Math.sin(k * 2.2) * 800);
      pl.name = 'cielo';
      escena.add(pl);
    });
  }

  // ---------- decoración instanciada por sectores ----------
  const sectores: { obj: THREE.Object3D; centro: THREE.Vector3; radio: number }[] = [];
  {
    const r = new Azar(tr.semilla + 1234);
    const pesos = tema.decor as Record<string, number>;
    const LARGO_SECTOR = 250;
    const nSect = Math.max(1, Math.ceil(tr.largo / LARGO_SECTOR));
    // por sector: id de prototipo -> matrices
    const datos: Map<string, THREE.Matrix4[]>[] = Array.from({ length: nSect }, () => new Map());
    const meter = (sect: number, id: string, m: THREE.Matrix4) => {
      const mp = datos[sect];
      if (!mp.has(id)) mp.set(id, []);
      mp.get(id)!.push(m);
    };
    const libre = (x: number, z: number, radio: number, sCerca: number) => {
      // distancia a toda la pista (muestreo grueso) para no pisar otro tramo
      for (let i = 0; i < N; i += 3) {
        const dx = x - ms[i].x;
        const dz = z - ms[i].z;
        const lim = medio + 3 + radio;
        if (dx * dx + dz * dz < lim * lim) return false;
      }
      if (tr.tuneles.some((t) => tr.distanciaTramo(sCerca, t) < 30)) return false;
      if (tr.puentes.some((t) => tr.distanciaTramo(sCerca, t) < 10)) return false;
      return true;
    };
    for (let s = 0; s < tr.largo; s += 7) {
      for (const sg of [-1, 1]) {
        if (r.sig() > 0.55) continue;
        const tipo = r.ponderado(pesos) as TipoDecor;
        const vars = variantes(tipo, tema.id);
        const id = r.elegir(vars);
        const p = proto(id, !!tema.noche);
        const dist = medio + 4 + p.radio + r.rango(0, tipo === 'farol' ? 0 : 55);
        const c = tr.punto(s, sg * dist);
        if (!libre(c.x, c.z, p.radio, s)) continue;
        const t = (dist - medio - 1.2) / (110 - 1.2);
        const yBase = tema.exterior === null ? c.y - 4 : (tr.enPuente(s) ? 0 : c.y - 0.15) * (1 - t);
        const y = p.flota ? c.y + r.rango(-12, 22) : yBase;
        const esc = r.rango(0.85, 1.3);
        const rotY = tipo === 'farol' ? c.yaw + (sg > 0 ? Math.PI : 0) + Math.PI / 2 : tipo === 'casa' || tipo === 'templo' ? c.yaw + (sg > 0 ? -Math.PI / 2 : Math.PI / 2) : r.rango(0, Math.PI * 2);
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(c.x, y, c.z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(p.flota ? r.rango(0, 3) : 0, rotY, 0)),
          new THREE.Vector3(esc, esc, esc),
        );
        meter(Math.floor(s / LARGO_SECTOR) % nSect, id, m);
      }
    }
    // señales de curva por fuera de las curvas cerradas
    for (let s = 0; s < tr.largo; s += 14) {
      const i = tr.indice(s);
      const cv = ms[i].curv;
      if (Math.abs(cv) < 0.018) continue;
      const sg = -Math.sign(cv);
      const c = tr.punto(s, sg * (medio + 3.4));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y, c.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.yaw, 0)), new THREE.Vector3(1.4, 1.4, 1.4));
      meter(Math.floor(s / LARGO_SECTOR) % nSect, cv > 0 ? 'senal1' : 'senal', m);
    }
    const matDecor = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const matDecorBrillo = new THREE.MeshBasicMaterial({ vertexColors: true });
    liberables.push(matDecor, matDecorBrillo);
    datos.forEach((mp, k) => {
      const grupo = new THREE.Group();
      for (const [id, mats] of mp) {
        const p = proto(id, !!tema.noche);
        const a = new THREE.InstancedMesh(p.solido, matDecor, mats.length);
        mats.forEach((mt, j) => a.setMatrixAt(j, mt));
        a.computeBoundingSphere();
        grupo.add(a);
        if (p.brillo) {
          const b = new THREE.InstancedMesh(p.brillo, matDecorBrillo, mats.length);
          mats.forEach((mt, j) => b.setMatrixAt(j, mt));
          b.computeBoundingSphere();
          grupo.add(b);
        }
      }
      const c = tr.punto((k + 0.5) * LARGO_SECTOR, 0);
      escena.add(grupo);
      sectores.push({ obj: grupo, centro: new THREE.Vector3(c.x, c.y, c.z), radio: LARGO_SECTOR * 0.75 + 60 });
    });
  }

  const cielo = escena.children.filter((o) => o.name === 'cielo');
  // el cielo se diseña a ~1000 m; se encoge para caber dentro del alcance de la cámara
  // y se dibuja primero sin profundidad, así todo lo demás queda delante
  const fCielo = Math.min(1, (lejos * 0.8) / 1000);
  for (const o of cielo) {
    o.position.multiplyScalar(fCielo);
    o.scale.multiplyScalar(fCielo);
    o.userData.base = o.position.clone();
    o.renderOrder = -10;
    const mat = (o as THREE.Mesh).material as THREE.Material;
    mat.depthTest = false;
    mat.depthWrite = false;
  }
  let tiempo = 0;
  return {
    escena,
    impulsos,
    lejos,
    actualizar(dt, cam) {
      tiempo += dt;
      for (const t of texAnimadas) t.offset.y = -tiempo * (t === texImpulso ? 1.5 : 0.08);
      // nivel de detalle: los sectores lejanos no se dibujan
      for (const s of sectores) s.obj.visible = s.centro.distanceTo(cam) < lejos + s.radio;
      // el cielo acompaña a la cámara para que nunca se alcance
      for (const o of cielo) o.position.copy(cam).add(o.userData.base as THREE.Vector3);
    },
    liberar() {
      for (const l of liberables) l.dispose();
    },
  };
}

function variarNum(n: number, k: number): number {
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + k));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + k));
  const b = Math.max(0, Math.min(255, (n & 255) + k));
  return (r << 16) | (g << 8) | b;
}
