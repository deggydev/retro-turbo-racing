import * as THREE from 'three';
import type { Corredor } from './corredor';
import type { Trazado } from '../mundo/trazado';
import { suave } from '../nucleo/azar';

export type ModoCamara = 'tercera' | 'lejana' | 'cercana' | 'capo' | 'primera' | 'aerea' | 'cine' | 'espectador';
export const MODOS_CAMARA: { id: ModoCamara; nombre: string }[] = [
  { id: 'tercera', nombre: 'Persecución' },
  { id: 'lejana', nombre: 'Persecución lejana' },
  { id: 'cercana', nombre: 'Cámara cercana' },
  { id: 'capo', nombre: 'Cámara en el capó' },
  { id: 'primera', nombre: 'Cabina' },
  { id: 'aerea', nombre: 'Cámara aérea' },
  { id: 'cine', nombre: 'Cinematográfica' },
  { id: 'espectador', nombre: 'Espectador' },
];

// Cámaras intercambiables con suavizado, inclinación en curvas, sacudón y FOV dinámico.
export class Camaras {
  camara: THREE.PerspectiveCamera;
  modo: ModoCamara = 'tercera';
  private pos = new THREE.Vector3();
  private mira = new THREE.Vector3();
  private yawSuave = 0;
  private sacudon = 0;
  private fov = 70;
  private cinePunto = new THREE.Vector3();
  private cineS = -999;
  private orbita = 0;
  private primera = true;

  constructor(lejos: number) {
    this.camara = new THREE.PerspectiveCamera(70, 16 / 9, 0.3, lejos + 60);
  }

  cambiar(modo?: ModoCamara, conJugador = false) {
    const lista = MODOS_CAMARA.filter((m) => !conJugador || m.id !== 'espectador');
    const i = lista.findIndex((m) => m.id === this.modo);
    this.modo = modo ?? lista[(i + 1) % lista.length].id;
    this.primera = true;
    this.cineS = -999;
    return MODOS_CAMARA.find((m) => m.id === this.modo)!.nombre;
  }

  sacudir(fuerza: number) {
    this.sacudon = Math.min(1.2, this.sacudon + fuerza);
  }

  actualizar(dt: number, c: Corredor, tr: Trazado) {
    const cam = this.camara;
    // en derrape la cámara sigue la dirección de avance, no la trompa, y así no marea
    const yawMov = Math.abs(c.vF) > 8 ? Math.atan2(-c.vx, -c.vz) : c.yaw;
    const yawMeta = anguloMezcla(c.yaw, yawMov, 0.5);
    this.yawSuave = this.primera ? c.yaw : anguloSuave(this.yawSuave, yawMeta, 4.5, dt);
    const fx = -Math.sin(this.yawSuave);
    const fz = -Math.cos(this.yawSuave);
    const y = c.y + c.altura;
    const objetivo = new THREE.Vector3();
    const mirar = new THREE.Vector3(c.x - Math.sin(c.yaw) * 4, y + 1, c.z - Math.cos(c.yaw) * 4);
    let rapidez = 9;
    let fovBase = 70;
    switch (this.modo) {
      case 'tercera':
      case 'lejana':
      case 'cercana': {
        // la distancia se fija con el rumbo suavizado: el auto no se aleja ni se acerca a tirones
        const lejos = this.modo === 'lejana';
        const cerca = this.modo === 'cercana';
        const d = (lejos ? 13 : cerca ? 5.6 : 8.2) + Math.max(0, c.vF) * (lejos ? 0.05 : 0.03);
        const h = lejos ? 5.4 : cerca ? 2.1 : 3.1;
        objetivo.set(c.x - fx * d, y + h, c.z - fz * d);
        mirar.set(c.x + fx * (lejos ? 8 : 6), y + (cerca ? 1.1 : 1.4), c.z + fz * (lejos ? 8 : 6));
        rapidez = 30;
        fovBase = lejos ? 62 : 68;
        break;
      }
      case 'capo':
        objetivo.set(c.x - Math.sin(c.yaw) * 0.4, y + 1.75, c.z - Math.cos(c.yaw) * 0.4);
        mirar.set(c.x - Math.sin(c.yaw) * 20, y + 1.4, c.z - Math.cos(c.yaw) * 20);
        objetivo.x += Math.sin(c.yaw) * 1.2;
        objetivo.z += Math.cos(c.yaw) * 1.2;
        rapidez = 40;
        fovBase = 74;
        break;
      case 'primera':
        objetivo.set(c.x - Math.sin(c.yaw) * 0.6, y + 1.35, c.z - Math.cos(c.yaw) * 0.6);
        mirar.set(c.x - Math.sin(c.yaw) * 20, y + 1.1, c.z - Math.cos(c.yaw) * 20);
        rapidez = 40;
        fovBase = 78;
        break;
      case 'aerea':
        objetivo.set(c.x - fx * 16, y + 42, c.z - fz * 16);
        mirar.set(c.x, y, c.z);
        rapidez = 5;
        fovBase = 55;
        break;
      case 'cine': {
        // cámaras al costado de la pista: cuando el auto las pasa, salta a la siguiente
        if (this.cineS < -900 || ((c.s - this.cineS + tr.largo) % tr.largo) < tr.largo / 2 && ((c.s - this.cineS + tr.largo) % tr.largo) > 25) {
          this.cineS = (c.s + 70) % tr.largo;
          const lado = Math.random() < 0.5 ? -1 : 1;
          const p = tr.punto(this.cineS, lado * (tr.ancho / 2 + 7));
          this.cinePunto.set(p.x, p.y + 3 + Math.random() * 4, p.z);
          this.primera = true;
        }
        objetivo.copy(this.cinePunto);
        mirar.set(c.x, y + 0.8, c.z);
        rapidez = 100;
        fovBase = 45;
        break;
      }
      case 'espectador':
        this.orbita += dt * 0.35;
        objetivo.set(c.x + Math.cos(this.orbita) * 13, y + 5, c.z + Math.sin(this.orbita) * 13);
        mirar.set(c.x, y + 0.8, c.z);
        rapidez = 4;
        break;
    }
    if (this.primera) {
      this.pos.copy(objetivo);
      this.mira.copy(mirar);
      this.primera = false;
    } else {
      const k = 1 - Math.exp(-rapidez * dt);
      const yPrevio = this.pos.y;
      this.pos.lerp(objetivo, k);
      // la altura se suaviza aparte para que los saltos y lomas no sacudan la vista
      if (this.modo === 'tercera' || this.modo === 'lejana' || this.modo === 'cercana') this.pos.y = yPrevio + (objetivo.y - yPrevio) * (1 - Math.exp(-6 * dt));
      this.mira.lerp(mirar, Math.min(1, k * 1.5));
    }
    cam.position.copy(this.pos);
    if (this.sacudon > 0) {
      cam.position.x += (Math.random() - 0.5) * this.sacudon * 0.6;
      cam.position.y += (Math.random() - 0.5) * this.sacudon * 0.4;
      this.sacudon = Math.max(0, this.sacudon - dt * 2.5);
    }
    cam.lookAt(this.mira);
    if (this.modo !== 'aerea' && this.modo !== 'cine' && this.modo !== 'espectador') cam.rotateZ(-c.entrada.giro * 0.025 * Math.min(1, c.vF / 30));
    const turbo = c.usandoTurbo || c.impulsoT > 0 ? 14 : 0;
    this.fov = suave(this.fov, fovBase + turbo + Math.min(6, Math.max(0, c.vF - 40) * 0.2), 4, dt);
    if (Math.abs(cam.fov - this.fov) > 0.05) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }
}

function anguloMezcla(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function anguloSuave(a: number, b: number, rapidez: number, dt: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-rapidez * dt));
}
