import Phaser from 'phaser';
import { EscenaMenu } from '../ui/base';
import { txt, C, panel, encabezado, pie, boton } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { VEHICULOS } from '../config/vehiculos';
import { FILAS_ANIM } from '../mundo/vehiculo3d';
import { generarHoja, hojaEtiquetada, CELDA, CUADROS } from '../mundo/hoja';
import { progreso } from '../nucleo/progreso';
import { descargar } from '../estado';
import { audio } from '../nucleo/audio';

const hojas = new Map<string, HTMLCanvasElement>();

// La hoja de sprites del vehículo: filas = estados, 8 cuadros por fila (como la hoja de un personaje).
export default class Hoja extends EscenaMenu {
  private vi = 0;
  private fila = 0;
  private evo = 1;
  private grande!: Phaser.GameObjects.Sprite;
  private tira: Phaser.GameObjects.Image[] = [];
  private filas: Phaser.GameObjects.Text[] = [];
  private tNombre!: Phaser.GameObjects.Text;
  private marco!: Phaser.GameObjects.Graphics;
  private clave = '';

  constructor() {
    super('Hoja');
  }
  create() {
    this.usaVitrina = true;
    this.base(-40);
    this.vi = Math.max(0, VEHICULOS.findIndex((v) => v.id === progreso.vehiculoActual));
    this.evo = progreso.vehiculos[VEHICULOS[this.vi].id].evo;
    this.tira = [];
    this.filas = [];
    encabezado(this, 'HOJA DE ANIMACIONES', '12 estados x 8 cuadros, renderizados del modelo 3D');
    panel(this, 10, 40, 150, 300, C.fondo, 0.92);
    FILAS_ANIM.forEach((f, i) => {
      const t = txt(this, 20, 48 + i * 24, `${f.titulo}\n(${f.sub})`, { titulo: false, tam: 13 });
      t.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.elegirFila(i));
      this.filas.push(t);
    });
    panel(this, 170, 40, 460, 300, 0x2a2d35, 0.95);
    this.marco = this.add.graphics();
    this.tNombre = txt(this, 182, 48, '', { titulo: true, tam: 8, color: C.acentoT });
    this.grande = this.add.sprite(400, 150, '__DEFAULT').setScale(2.4);
    this.cargar();
    pie(this, '↑↓ animación · ← → vehículo · Z evolución · X descargar PNG', () => this.ir('Menu'));
    boton(this, 182, 316, 70, 18, '< AUTO', () => this.cambiarVehiculo(-1));
    boton(this, 258, 316, 70, 18, 'AUTO >', () => this.cambiarVehiculo(1));
    boton(this, 334, 316, 110, 18, 'EVOLUCIÓN', () => this.cambiarEvo());
    boton(this, 450, 316, 168, 18, 'DESCARGAR PNG', () => this.descargarPng(), { icono: 'ic-descargar', principal: true });
  }

  private cargar() {
    const v = VEHICULOS[this.vi];
    const { color, skin, calco } = progreso.vehiculos[v.id];
    this.clave = `hoja-${v.id}-${this.evo}-${color}-${skin}-${calco}`;
    if (!this.textures.exists(this.clave)) {
      if (!hojas.has(this.clave)) hojas.set(this.clave, generarHoja(v, color, this.evo, skin, calco));
      const tex = this.textures.addCanvas(this.clave, hojas.get(this.clave)!)!;
      FILAS_ANIM.forEach((f, i) => {
        for (let k = 0; k < CUADROS; k++) tex.add(`${f.clave}-${k}`, 0, k * CELDA.w, i * CELDA.h, CELDA.w, CELDA.h);
        this.anims.create({
          key: `${this.clave}-${f.clave}`,
          frames: Array.from({ length: CUADROS }, (_, k) => ({ key: this.clave, frame: `${f.clave}-${k}` })),
          frameRate: f.fps,
          repeat: -1,
          repeatDelay: f.bucle ? 0 : 400,
        });
      });
    }
    this.tNombre.setText(`${v.nombre.toUpperCase()} · EVOLUCIÓN ${this.evo}`);
    this.elegirFila(this.fila);
  }

  private elegirFila(i: number) {
    this.fila = i;
    const f = FILAS_ANIM[i];
    this.grande.play(`${this.clave}-${f.clave}`);
    this.tira.forEach((t) => t.destroy());
    this.tira = [];
    const esc = 0.58;
    for (let k = 0; k < CUADROS; k++) {
      this.tira.push(this.add.image(186 + k * (CELDA.w * esc + 1), 268, this.clave, `${f.clave}-${k}`).setOrigin(0).setScale(esc));
    }
    this.filas.forEach((t, j) => t.setColor(j === i ? C.acentoT : C.texto));
    this.marco.clear();
    this.marco.fillStyle(C.acento, 1);
    this.marco.fillRect(12, 46 + i * 24, 3, 22);
    this.marco.lineStyle(1, C.borde, 1);
    this.marco.strokeRect(184, 266, CUADROS * (CELDA.w * 0.58 + 1) + 2, CELDA.h * 0.58 + 4);
  }

  private cambiarVehiculo(d: number) {
    this.vi = (this.vi + d + VEHICULOS.length) % VEHICULOS.length;
    this.evo = progreso.vehiculos[VEHICULOS[this.vi].id].evo;
    audio.menuMover();
    this.cargar();
  }

  private cambiarEvo() {
    this.evo = (this.evo % 3) + 1;
    audio.menuMover();
    this.cargar();
  }

  private descargarPng() {
    const v = VEHICULOS[this.vi];
    descargar(`hoja-${v.id}-evo${this.evo}.png`, hojaEtiquetada(hojas.get(this.clave)!, `${v.nombre} · Evolución ${this.evo}`));
    audio.menuAceptar();
  }

  cuadro(_dt: number, m: TeclasMenu) {
    if (m.arriba) this.elegirFila((this.fila - 1 + FILAS_ANIM.length) % FILAS_ANIM.length);
    if (m.abajo) this.elegirFila((this.fila + 1) % FILAS_ANIM.length);
    if (m.izq || m.der) this.cambiarVehiculo(m.der ? 1 : -1);
    if (Phaser.Input.Keyboard.JustDown(this.input.keyboard!.addKey('Z'))) this.cambiarEvo();
    if (m.extra) this.descargarPng();
    if (m.volver) this.ir('Menu');
  }
}
