import Phaser from 'phaser';
import { EscenaMenu } from '../ui/base';
import { encabezado, pie, panel, txt, C, barra, boton, type Boton } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { VEHICULOS, PALETA, NOMBRES_STATS, statsConEvolucion, type Stats } from '../config/vehiculos';
import { SKINS } from '../config/skins';
import { CALCOS, calcoPorId } from '../mundo/marca';
import { FILAS_ANIM } from '../mundo/vehiculo3d';
import { vitrina, flujo } from '../estado';
import { progreso, vehiculoDesbloqueado, nivelActual, guardar } from '../nucleo/progreso';
import { audio } from '../nucleo/audio';

export default class Garaje extends EscenaMenu {
  private i = 0;
  private si = 0; // estilo que se está mirando
  private desde = 'Menu';
  private g!: Phaser.GameObjects.Graphics;
  private tNombre!: Phaser.GameObjects.Text;
  private tTipo!: Phaser.GameObjects.Text;
  private tDesc!: Phaser.GameObjects.Text;
  private tSkin!: Phaser.GameObjects.Text;
  private tCalco!: Phaser.GameObjects.Text;
  private tPrecio!: Phaser.GameObjects.Text;
  private tAviso!: Phaser.GameObjects.Text;
  private tAnim!: Phaser.GameObjects.Text;
  private tMonedas!: Phaser.GameObjects.Text;
  private bComprar!: Boton;
  private bPrincipal!: Boton;
  private anim = -1;
  private teclas!: Record<'V' | 'Q' | 'E' | 'B' | 'Z' | 'X', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Garaje');
  }
  init(d: { desde?: string }) {
    this.desde = d?.desde ?? 'Menu';
  }
  create() {
    this.base(-2.4);
    this.i = Math.max(0, VEHICULOS.findIndex((v) => v.id === progreso.vehiculoActual));
    this.si = Math.max(0, SKINS.findIndex((s) => s.id === progreso.vehiculos[VEHICULOS[this.i].id].skin));
    this.anim = -1;
    this.teclas = this.input.keyboard!.addKeys('V,Q,E,B,Z,X') as typeof this.teclas;
    encabezado(this, 'GARAJE', this.desde === 'carrera' ? flujo.circuito.nombre : `Nivel de piloto ${nivelActual()}`);
    this.tMonedas = txt(this, 200, 7, '', { color: C.acentoT });
    panel(this, 372, 40, 256, 300, C.fondo, 0.88);
    this.g = this.add.graphics();
    this.tNombre = txt(this, 384, 48, '', { titulo: true, tam: 12, color: C.acentoT });
    this.tTipo = txt(this, 384, 64, '', { color: C.cianT, tam: 15 });
    this.tDesc = txt(this, 384, 80, '', { ancho: 236, color: C.tenue, tam: 14 });
    (Object.keys(NOMBRES_STATS) as (keyof Stats)[]).forEach((k, j) => txt(this, 384, 98 + j * 14, NOMBRES_STATS[k], { tam: 14 }));
    txt(this, 384, 214, 'COLOR', { titulo: true, tam: 5, color: C.tenue });
    txt(this, 384, 242, 'ESTILO DE PINTURA', { titulo: true, tam: 5, color: C.tenue });
    boton(this, 384, 250, 22, 16, '<', () => this.cambiarSkin(-1));
    boton(this, 594, 250, 22, 16, '>', () => this.cambiarSkin(1));
    this.tSkin = txt(this, 500, 258, '', { tam: 16, ox: 0.5, oy: 0.5 });
    txt(this, 384, 272, 'CALCOMANÍAS', { titulo: true, tam: 5, color: C.tenue });
    boton(this, 384, 280, 22, 16, '<', () => this.cambiarCalco(-1));
    boton(this, 594, 280, 22, 16, '>', () => this.cambiarCalco(1));
    this.tCalco = txt(this, 500, 288, '', { tam: 16, ox: 0.5, oy: 0.5 });
    this.tPrecio = txt(this, 384, 299, '', { tam: 14, color: C.tenue });
    this.bComprar = boton(this, 384, 316, 232, 18, 'COMPRAR', () => this.comprar(), { principal: true });
    this.tAviso = txt(this, 186, 268, '', { ox: 0.5, oy: 1, tam: 16, color: C.rojoT, alinear: 'center', ancho: 300, sombra: true });
    this.tAnim = txt(this, 16, 44, '', { titulo: true, tam: 8, color: C.cianT });
    // paleta clicable
    PALETA.forEach((col, j) => {
      const z = this.add.zone(384 + j * 23, 222, 18, 14).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.ponerColor(col));
    });
    // flechas de vehículo
    const flecha = (x: number, d: number) => {
      const z = this.add.zone(x, 170, 44, 90).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.mover(d));
      txt(this, x, 170, d < 0 ? '<' : '>', { titulo: true, tam: 16, ox: 0.5, oy: 0.5, color: C.acentoT, sombra: true });
    };
    flecha(24, -1);
    flecha(346, 1);
    const correr = this.desde === 'carrera';
    this.bPrincipal = boton(this, 96, 302, 180, 26, correr ? 'CORRER' : 'ELEGIR', () => this.aceptar(), { icono: correr ? 'ic-bandera' : 'ic-check', principal: true });
    boton(this, 96, 278, 180, 18, 'VER ANIMACIONES', () => this.siguienteAnim(), { chico: true, icono: 'ic-grilla' });
    this.mostrar();
    pie(this, `← → auto · ↑↓ color · Q E pintura · Z X calcos · B comprar · ENTER ${correr ? 'correr' : 'elegir'}`, () => this.volver());
  }

  private mover(d: number) {
    this.i = (this.i + d + VEHICULOS.length) % VEHICULOS.length;
    this.si = Math.max(0, SKINS.findIndex((s) => s.id === progreso.vehiculos[VEHICULOS[this.i].id].skin));
    audio.menuMover();
    this.mostrar();
  }

  private cambiarSkin(d: number) {
    this.si = (this.si + d + SKINS.length) % SKINS.length;
    audio.menuMover();
    const v = VEHICULOS[this.i];
    const sk = SKINS[this.si];
    // si ya es tuyo, queda puesto de una vez
    if (progreso.skins.includes(sk.id) && vehiculoDesbloqueado(v.id)) progreso.vehiculos[v.id].skin = sk.id;
    this.mostrar();
  }

  private cambiarCalco(d: number) {
    const v = VEHICULOS[this.i];
    if (!vehiculoDesbloqueado(v.id)) return audio.menuNegar();
    const dv = progreso.vehiculos[v.id];
    const i = Math.max(0, CALCOS.findIndex((c) => c.id === dv.calco));
    dv.calco = CALCOS[(i + d + CALCOS.length) % CALCOS.length].id;
    audio.menuMover();
    this.mostrar();
  }

  private ponerColor(col: number) {
    const v = VEHICULOS[this.i];
    if (!vehiculoDesbloqueado(v.id)) return audio.menuNegar();
    progreso.vehiculos[v.id].color = col;
    audio.menuMover();
    this.mostrar();
  }

  private comprar() {
    const sk = SKINS[this.si];
    if (progreso.skins.includes(sk.id)) return;
    if (progreso.monedas < sk.precio) {
      audio.menuNegar();
      this.tAviso.setText(`Te faltan ${sk.precio - progreso.monedas} monedas. Júntalas en las carreras.`);
      return;
    }
    progreso.monedas -= sk.precio;
    progreso.skins.push(sk.id);
    const v = VEHICULOS[this.i];
    if (vehiculoDesbloqueado(v.id)) progreso.vehiculos[v.id].skin = sk.id;
    guardar();
    audio.evolucion();
    this.mostrar();
  }

  private siguienteAnim() {
    this.anim = this.anim + 1 >= FILAS_ANIM.length ? -1 : this.anim + 1;
    this.mostrar();
  }

  private mostrar() {
    const v = VEHICULOS[this.i];
    const dv = progreso.vehiculos[v.id];
    const sk = SKINS[this.si];
    const libre = vehiculoDesbloqueado(v.id);
    const tieneSkin = progreso.skins.includes(sk.id);
    vitrina().poner(v, libre ? dv.color : 0x202024, dv.evo, libre ? sk.id : 'liso', libre ? dv.calco : 'ninguna');
    this.tCalco.setText(calcoPorId(dv.calco).nombre);
    vitrina().animar(this.anim >= 0 ? FILAS_ANIM[this.anim].clave : null, true, 0.6);
    this.tMonedas.setText(`${progreso.monedas} monedas`);
    this.tNombre.setText(v.nombre.toUpperCase());
    this.tTipo.setText(`${v.tipo.toUpperCase()} · EVO ${dv.evo}/3 · ${dv.victorias} ${dv.victorias === 1 ? 'victoria' : 'victorias'}`);
    this.tDesc.setText(v.descripcion);
    const s = statsConEvolucion(v.stats, dv.evo);
    const claves = Object.keys(NOMBRES_STATS) as (keyof Stats)[];
    const g = this.g;
    g.clear();
    claves.forEach((k, j) => barra(g, 470, 101 + j * 14, 146, 8, s[k] / 11, k === 'peso' ? C.cian : C.acento, 11));
    PALETA.forEach((col, j) => {
      const x = 384 + j * 23;
      g.fillStyle(col, 1);
      g.fillRect(x, 222, 18, 14);
      if (col === dv.color) {
        g.lineStyle(2, 0xffffff, 1);
        g.strokeRect(x - 2, 220, 22, 18);
      }
    });
    for (let k = 0; k < 3; k++) {
      g.fillStyle(k < dv.evo ? C.acento : 0x2a2d35, 1);
      g.fillRect(564 + k * 18, 52, 12, 8);
    }
    this.tSkin.setText(sk.nombre);
    this.tSkin.setColor(tieneSkin ? C.texto : C.acentoT);
    this.tPrecio.setText(tieneSkin ? (dv.skin === sk.id ? 'Puesto' : 'Tuyo') : `Cuesta ${sk.precio} monedas${sk.usaColor ? '' : ' · trae su pintura'}`);
    this.bComprar.setVisible(!tieneSkin);
    this.bComprar.setTexto(`COMPRAR (${sk.precio})`);
    this.bComprar.setActivo(progreso.monedas >= sk.precio);
    let aviso = '';
    if (!libre) aviso = `Se desbloquea en el nivel ${v.nivelRequerido} de piloto`;
    else if (!tieneSkin) aviso = 'Estilo de muestra: cómpralo o elige otro';
    this.tAviso.setText(aviso);
    this.bPrincipal.setActivo(libre && tieneSkin);
    this.tAnim.setText(this.anim >= 0 ? `ANIMACIÓN: ${FILAS_ANIM[this.anim].titulo} (${FILAS_ANIM[this.anim].sub})` : '');
  }

  private aceptar() {
    const v = VEHICULOS[this.i];
    const sk = SKINS[this.si];
    if (!vehiculoDesbloqueado(v.id) || !progreso.skins.includes(sk.id)) {
      audio.menuNegar();
      return;
    }
    progreso.vehiculoActual = v.id;
    progreso.vehiculos[v.id].skin = sk.id;
    vitrina().animar(null);
    this.ir(this.desde === 'carrera' ? 'EscenaCarrera' : 'Menu');
  }

  private volver() {
    vitrina().animar(null);
    const vAct = VEHICULOS.find((x) => x.id === progreso.vehiculoActual)!;
    const d = progreso.vehiculos[vAct.id];
    vitrina().poner(vAct, d.color, d.evo, d.skin, d.calco);
    this.ir(this.desde === 'carrera' ? (flujo.modo === 'campeonato' ? 'Modos' : 'Circuitos') : 'Menu');
  }

  cuadro(_dt: number, m: TeclasMenu) {
    const v = VEHICULOS[this.i];
    const dv = progreso.vehiculos[v.id];
    const J = Phaser.Input.Keyboard.JustDown;
    if (m.izq) this.mover(-1);
    if (m.der) this.mover(1);
    if (m.arriba || m.abajo) {
      const j = PALETA.indexOf(dv.color);
      this.ponerColor(PALETA[(j + (m.abajo ? 1 : -1) + PALETA.length) % PALETA.length]);
    }
    // E y X ya los lee la entrada general (cámara y extra): aquí se usan esos avisos
    if (J(this.teclas.Q)) this.cambiarSkin(-1);
    if (m.camara) this.cambiarSkin(1);
    if (J(this.teclas.B)) this.comprar();
    if (J(this.teclas.Z)) this.cambiarCalco(-1);
    if (m.extra) this.cambiarCalco(1);
    if (J(this.teclas.V)) this.siguienteAnim();
    if (m.aceptar) {
      audio.menuAceptar();
      this.aceptar();
    }
    if (m.volver) this.volver();
  }
}
