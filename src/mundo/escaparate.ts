import * as THREE from 'three';
import type { DefVehiculo } from '../config/vehiculos';
import { fisicaDe } from '../config/vehiculos';
import { ModeloVehiculo, VISUAL_QUIETO, type EstadoAnim } from './vehiculo3d';
import { matBrillo, matSolido } from '../nucleo/motor3d';

// Vitrina 3D para menús y garaje: piso de grilla retro, plataforma giratoria y el vehículo.
export class Escaparate {
  escena = new THREE.Scene();
  camara = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 400);
  modelo: ModeloVehiculo | null = null;
  efectos = new THREE.Group();
  angulo = 0.6;
  girar = true;
  private plataforma = new THREE.Group();
  private tiempo = 0;
  private enfoque = new THREE.Vector3(0, 0.9, 0);
  desplazamiento = 0; // mueve el auto a un costado para dejar sitio a la interfaz

  constructor() {
    this.escena.background = new THREE.Color(0x120e22);
    this.escena.fog = new THREE.Fog(0x120e22, 20, 90);
    this.escena.add(new THREE.HemisphereLight(0xd8d0ff, 0x30204a, 1.5));
    const sol = new THREE.DirectionalLight(0xffffff, 2.4);
    sol.position.set(-4, 8, 5);
    this.escena.add(sol);
    const grilla = new THREE.GridHelper(240, 60, 0xff3df0, 0x5a2a8a);
    grilla.position.y = -0.02;
    this.escena.add(grilla);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.3, 12), matSolido(0x231c38));
    base.position.y = -0.15;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.08, 4, 24).rotateX(Math.PI / 2), matBrillo(0x3df2ff));
    aro.position.y = 0.02;
    this.plataforma.add(base, aro);
    this.escena.add(this.plataforma);
    this.plataforma.add(this.efectos); // los efectos giran con la plataforma
    // sol retro al fondo
    const sol2 = new THREE.Mesh(new THREE.CircleGeometry(18, 12), new THREE.MeshBasicMaterial({ color: 0xffb020, fog: false }));
    sol2.position.set(0, 14, -120);
    this.escena.add(sol2);
    for (let k = 0; k < 4; k++) {
      const franja = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.2 + k * 0.5), new THREE.MeshBasicMaterial({ color: 0x120e22, fog: false }));
      franja.position.set(0, 8 + k * 3.2, -119);
      this.escena.add(franja);
    }
  }

  poner(def: DefVehiculo, color: number, evo: number, skin = 'liso', calco = 'ninguna') {
    if (this.modelo) this.plataforma.remove(this.modelo.raiz);
    const f = fisicaDe(def.stats, def.tipo);
    this.modelo = new ModeloVehiculo(def, color, evo, { W: f.ancho, L: f.largo }, skin, calco);
    this.plataforma.add(this.modelo.raiz);
    this.modelo.pose('reposo', 0, this.efectos, 0);
    this.efectos.clear();
  }

  actualizar(dt: number) {
    this.tiempo += dt;
    if (this.girar) this.angulo += dt * 0.45;
    this.plataforma.rotation.y = this.angulo;
    this.plataforma.position.x = this.desplazamiento;
    this.enfoque.set(this.desplazamiento * 0.55, 0.9, 0);
    this.camara.position.set(this.desplazamiento * 0.55, 3.4, 10.5);
    this.camara.lookAt(this.enfoque);
    if (this.modelo && this.animacion) {
      const a = this.animacion;
      a.t += dt * a.velocidad;
      const cuadro = Math.floor(a.t * 8) % 8;
      const t = a.bucle ? cuadro / 7 : Math.min(1, a.t);
      this.modelo.pose(a.estado, t, this.efectos, a.bucle ? cuadro : Math.min(7, Math.floor(a.t * 8)));
    } else if (this.modelo) {
      const v = VISUAL_QUIETO();
      this.modelo.actualizar(dt, v);
    }
  }

  animacion: { estado: EstadoAnim; t: number; velocidad: number; bucle: boolean } | null = null;
  animar(estado: EstadoAnim | null, bucle = true, velocidad = 1) {
    this.animacion = estado ? { estado, t: 0, velocidad, bucle } : null;
    if (!estado) this.efectos.clear();
  }
}
