import Phaser from 'phaser';
import { Entrada, type TeclasMenu } from './entrada';
import { vitrina } from '../estado';
import { motor } from '../nucleo/motor3d';
import { progreso, guardar } from '../nucleo/progreso';
import { audio } from '../nucleo/audio';
import { vehiculoPorId } from '../config/vehiculos';

// Escena de menú: tiene la vitrina 3D de fondo y lee teclado/gamepad una vez por cuadro.
export abstract class EscenaMenu extends Phaser.Scene {
  ent!: Entrada;
  usaVitrina = true;

  base(desplazamiento = 2.4) {
    this.ent = new Entrada(this);
    if (this.usaVitrina) {
      const v = vitrina();
      v.desplazamiento = desplazamiento;
      if (!v.modelo) {
        const d = vehiculoPorId(progreso.vehiculoActual);
        const dv = progreso.vehiculos[d.id];
        v.poner(d, dv.color, dv.evo, dv.skin, dv.calco);
      }
      motor.usar(v.escena, v.camara);
    }
  }

  update(_t: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    if (this.usaVitrina) vitrina().actualizar(dt);
    const m = this.ent.menu();
    if (m.musica) {
      audio.musicaActiva = !audio.musicaActiva;
      audio.aplicarVolumen();
    }
    this.cuadro(dt, m);
  }

  abstract cuadro(dt: number, m: TeclasMenu): void;

  ir(escena: string, datos?: object) {
    guardar();
    this.scene.start(escena, datos);
  }
}
