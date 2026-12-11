import { gsap } from 'gsap';
import { EscenaMenu } from '../ui/base';
import { txt, C, ANCHO, ALTO } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { audio } from '../nucleo/audio';

export default class Titulo extends EscenaMenu {
  private listo = false;
  constructor() {
    super('Titulo');
  }
  create() {
    this.base(0);
    this.listo = false;
    const t1 = txt(this, ANCHO / 2, 70, 'RETRO TURBO', { titulo: true, tam: 32, color: C.acentoT, ox: 0.5, oy: 0.5, sombra: true });
    const t2 = txt(this, ANCHO / 2, 112, 'RACING 3D', { titulo: true, tam: 24, color: C.cianT, ox: 0.5, oy: 0.5, sombra: true });
    const firma = txt(this, ANCHO / 2, 30, 'DEGGY PRESENTA', { titulo: true, tam: 8, color: '#ff3df0', ox: 0.5, oy: 0.5, sombra: true });
    gsap.from(firma, { alpha: 0, duration: 1.2, delay: 0.9 });
    gsap.from(t1, { y: -80, duration: 0.8, ease: 'bounce.out' });
    gsap.from(t2, { y: -80, duration: 0.8, delay: 0.2, ease: 'bounce.out' });
    const p = txt(this, ANCHO / 2, ALTO - 60, 'PRESIONA ENTER O TOCA LA PANTALLA', { titulo: true, tam: 8, ox: 0.5 });
    gsap.to(p, { alpha: 0.15, duration: 0.5, yoyo: true, repeat: -1, ease: 'steps(1)' });
    txt(this, ANCHO / 2, ALTO - 24, 'Teclado · gamepad · táctil', { ox: 0.5, color: C.tenue, tam: 14 });
    this.input.once('pointerdown', () => this.empezar());
    this.time.delayedCall(250, () => (this.listo = true));
  }
  private empezar() {
    if (this.scene.isActive() === false) return;
    audio.iniciar();
    audio.menuAceptar();
    audio.musica(0);
    this.ir('Menu');
  }
  cuadro(_dt: number, m: TeclasMenu) {
    if (this.listo && (m.aceptar || m.pausa)) this.empezar();
  }
}
