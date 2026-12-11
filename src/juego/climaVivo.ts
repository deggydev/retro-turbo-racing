import * as THREE from 'three';
import type { Tema } from '../config/temas';
import { aplicarClima, sortearClima, climasDe, nombreClima, type EleccionClima, type TipoClima } from '../config/clima';
import { Clima, Lluvia } from '../mundo/particulas';
import type { Azar } from '../nucleo/azar';
import { audio } from '../nucleo/audio';

const MAX_NUBES = 22;

interface Valores {
  cielo: THREE.Color; niebla: THREE.Color; cerca: number; lejos: number;
  amb: number; sol: number; agarre: number; lluvia: number; particulas: number;
  nubes: number; colorNube: THREE.Color; solVisible: number; estrellas: number;
}

function valoresDe(t: Tema): Valores {
  return {
    cielo: new THREE.Color(t.cielo), niebla: new THREE.Color(t.niebla), cerca: t.nieblaCerca, lejos: t.nieblaLejos,
    amb: t.intAmbiente, sol: t.intSol, agarre: t.agarre, lluvia: t.lluvia ?? 0, particulas: t.intensidadParticulas ?? 1,
    nubes: t.nubes ?? 0, colorNube: new THREE.Color(t.colorNube ?? 0xffffff), solVisible: t.sol ? 1 : 0, estrellas: t.estrellas ? 1 : 0,
  };
}

// El clima va cambiando durante la carrera, poco a poco y en toda la pista.
export class ClimaVivo {
  actual: TipoClima;
  dinamico: boolean;
  temaConstruccion: Tema; // con lo que se arma el mundo (pista seca, nubes listas)
  temaVivo: Tema; // el que lee la física (agarre) y los objetos
  private base: Tema;
  private v: Valores;
  private meta: Valores;
  private cambioT: number;
  private lluvia: Lluvia | null = null;
  private particulas: Clima | null = null;
  private escena: THREE.Scene | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private sol: THREE.DirectionalLight | null = null;
  private nubes: THREE.InstancedMesh | null = null;
  private totalNubes = 0;
  private disco: THREE.Object3D | null = null;
  private estrellas: THREE.Object3D | null = null;
  private multNiebla = 1;
  private rayoEspera = 4;
  private rayoT = 0;
  private blanco = new THREE.Color(0xdfe6ff);

  constructor(base: Tema, eleccion: EleccionClima, private rng: Azar, private aviso: (texto: string) => void) {
    this.base = base;
    this.dinamico = eleccion === 'azar' && Object.keys(climasDe(base)).length > 1;
    this.actual = eleccion === 'azar' ? sortearClima(base, rng) : eleccion;
    const inicial = aplicarClima(base, this.actual);
    this.temaConstruccion = {
      ...inicial,
      // si el clima va a cambiar, el mundo se arma listo para todo: pista seca y nubes disponibles
      asfalto: this.dinamico ? base.asfalto : inicial.asfalto,
      nieblaCerca: Math.max(inicial.nieblaCerca, base.nieblaCerca),
      nieblaLejos: Math.max(inicial.nieblaLejos, base.nieblaLejos),
      nubes: base.noche || base.espacio ? 0 : MAX_NUBES,
      colorNube: 0xffffff,
      sol: base.sol,
      estrellas: base.estrellas,
    };
    this.temaVivo = { ...inicial };
    this.v = valoresDe(inicial);
    this.meta = valoresDe(inicial);
    this.cambioT = rng.rango(15, 30);
  }

  conectar(escena: THREE.Scene) {
    this.escena = escena;
    const b = this.base;
    if (b.clima) {
      this.particulas = new Clima(b.clima, 3);
      escena.add(this.particulas.puntos);
    } else if (!b.espacio) {
      this.lluvia = new Lluvia(2, b.noche ? 0x8aa8ff : 0xa8bcd4);
      escena.add(this.lluvia.lineas);
    }
    escena.traverse((o) => {
      if ((o as THREE.HemisphereLight).isHemisphereLight) this.hemi = o as THREE.HemisphereLight;
      if ((o as THREE.DirectionalLight).isDirectionalLight) this.sol = o as THREE.DirectionalLight;
    });
    for (const o of escena.children) {
      if (o.name !== 'cielo') continue;
      if ((o as THREE.InstancedMesh).isInstancedMesh) {
        this.nubes = o as THREE.InstancedMesh;
        this.totalNubes = this.nubes.count;
      } else if ((o as THREE.Points).isPoints) this.estrellas = o;
      else if ((o as THREE.Mesh).geometry?.type === 'CircleGeometry') this.disco = o;
    }
    if (escena.fog instanceof THREE.Fog) this.multNiebla = escena.fog.far / this.temaConstruccion.nieblaLejos;
    this.aplicar(0);
  }

  get nombre() {
    return nombreClima(this.actual, this.base);
  }

  private frase(c: TipoClima): string {
    const b = this.base;
    switch (c) {
      case 'soleado': return b.noche ? 'SE DESPEJA EL CIELO' : 'SALE EL SOL';
      case 'nublado': return 'SE NUBLA EL CIELO';
      case 'lluvia': return b.clima === 'nieve' ? 'EMPIEZA A NEVAR' : b.clima === 'arena' ? 'SE LEVANTA EL VIENTO' : 'EMPIEZA A LLOVER: MENOS AGARRE';
      case 'tormenta': return b.clima === 'nieve' ? 'SE VIENE UNA VENTISCA' : b.clima === 'arena' ? 'TORMENTA DE ARENA' : 'SE VIENE LA TORMENTA';
      case 'neblina': return 'BAJA LA NEBLINA';
    }
  }

  private cambiarA(c: TipoClima) {
    this.actual = c;
    const t = aplicarClima(this.base, c);
    this.meta = valoresDe(t);
    this.temaVivo.relampagos = t.relampagos;
    this.temaVivo.climaActual = c;
    this.aviso(this.frase(c));
  }

  actualizar(dt: number, cam: THREE.Vector3, viento: number) {
    if (this.dinamico) {
      this.cambioT -= dt;
      if (this.cambioT <= 0) {
        this.cambioT = this.rng.rango(25, 45);
        const pesos = { ...climasDe(this.base) } as Record<string, number>;
        delete pesos[this.actual];
        // después de un rato de sol, lo más probable es que se nuble o llueva
        if (this.actual === 'soleado') {
          if (pesos.nublado) pesos.nublado += 2;
          if (pesos.lluvia) pesos.lluvia += 2;
        }
        if (Object.keys(pesos).length) this.cambiarA(this.rng.ponderado(pesos) as TipoClima);
      }
    }
    this.aplicar(dt);
    this.particulas?.actualizar(dt, cam, viento);
    this.lluvia?.actualizar(dt, cam, viento);
  }

  // Acerca los valores actuales a los del clima nuevo (unos 10-15 s para cambiar del todo).
  private aplicar(dt: number) {
    const k = dt === 0 ? 1 : 1 - Math.exp(-dt / 4);
    const v = this.v;
    const m = this.meta;
    v.cielo.lerp(m.cielo, k);
    v.niebla.lerp(m.niebla, k);
    v.colorNube.lerp(m.colorNube, k);
    for (const c of ['cerca', 'lejos', 'amb', 'sol', 'agarre', 'lluvia', 'particulas', 'nubes', 'solVisible', 'estrellas'] as const) v[c] += (m[c] - v[c]) * k;
    this.temaVivo.agarre = v.agarre;

    const esc = this.escena;
    if (!esc) return;
    // relámpagos solo con tormenta ya encima
    let flash = 0;
    if (this.temaVivo.relampagos && v.lluvia + v.particulas > 2.6) {
      this.rayoEspera -= dt;
      if (this.rayoEspera <= 0) {
        this.rayoEspera = 5 + this.rng.rango(0, 9);
        this.rayoT = 0.45;
        audio.ruidoCorto(1.6, 0.35, 260, 'lowpass', 0.25 + this.rng.rango(0, 0.5));
      }
    }
    if (this.rayoT > 0) {
      this.rayoT -= dt;
      const t = this.rayoT;
      flash = t > 0.3 || (t > 0.12 && t < 0.2) ? 1 : 0;
    }
    if (esc.background instanceof THREE.Color) esc.background.copy(v.cielo).lerp(this.blanco, flash * 0.8);
    if (esc.fog instanceof THREE.Fog) {
      esc.fog.color.copy(v.niebla).lerp(this.blanco, flash * 0.5);
      esc.fog.near = v.cerca * this.multNiebla;
      esc.fog.far = v.lejos * this.multNiebla;
    }
    if (this.hemi) this.hemi.intensity = v.amb * (1 + flash * 2.2);
    if (this.sol) this.sol.intensity = v.sol;
    if (this.nubes) {
      this.nubes.count = Math.round(this.totalNubes * Math.min(1, v.nubes / MAX_NUBES));
      (this.nubes.material as THREE.MeshBasicMaterial).color.copy(v.colorNube);
    }
    if (this.disco) this.disco.visible = v.solVisible > 0.5;
    if (this.estrellas) this.estrellas.visible = v.estrellas > 0.5;
    this.lluvia?.intensidad(v.lluvia / 2);
    this.particulas?.intensidad(v.particulas / 3);
  }

  liberar() {
    this.lluvia?.lineas.geometry.dispose();
    this.particulas?.puntos.geometry.dispose();
  }
}
