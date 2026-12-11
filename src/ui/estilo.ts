import Phaser from 'phaser';
import { audio } from '../nucleo/audio';
import type { TeclasMenu } from './entrada';

export const ANCHO = 640;
export const ALTO = 360;
// la interfaz se dibuja al triple (1920x1080) para que el texto se vea nítido; las escenas siguen usando 640x360
export const ZOOM = 3;

export const C = {
  fondo: 0x14161a, panel: 0x1b1e25, panel2: 0x262a33, borde: 0x3a3f4b,
  acento: 0xffb020, rojo: 0xe5484d, verde: 0x3ccf6e, cian: 0x3df2ff, rosa: 0xff3df0,
  texto: '#f2f2f2', tenue: '#9aa0aa', oscuro: '#14161a', acentoT: '#ffb020', rojoT: '#e5484d', verdeT: '#3ccf6e', cianT: '#3df2ff',
};

export const hexT = (n: number) => '#' + n.toString(16).padStart(6, '0');

export interface OpTexto {
  tam?: number; color?: string; titulo?: boolean; mono?: boolean; ox?: number; oy?: number; ancho?: number; alinear?: 'left' | 'center' | 'right'; sombra?: boolean;
}
export function txt(sc: Phaser.Scene, x: number, y: number, s: string, op: OpTexto = {}): Phaser.GameObjects.Text {
  // tamaños pensados en la escala vieja (pixel); se convierten a las fuentes nuevas, más legibles
  const tam = op.tam ?? (op.titulo ? 8 : 16);
  const t = sc.add.text(x, y, s, {
    fontFamily: op.titulo ? 'Bungee' : op.mono ? '"Share Tech Mono"' : '"Chakra Petch"',
    fontSize: `${Math.round((op.titulo ? tam * 1.4 : tam * 0.8) * 2) / 2}px`,
    fontStyle: op.titulo || op.mono ? '' : '600',
    color: op.color ?? C.texto,
    align: op.alinear ?? 'left',
    wordWrap: op.ancho ? { width: op.ancho } : undefined,
    lineSpacing: op.titulo ? 3 : 1,
    resolution: ZOOM, // una letra por pixel real de pantalla
  });
  t.setOrigin(op.ox ?? 0, op.oy ?? 0);
  if (op.sombra) t.setShadow(2, 2, '#000000', 0, false, true);
  return t;
}

// Panel plano con esquinas recortadas (estilo arcade).
export function panel(sc: Phaser.Scene, x: number, y: number, w: number, h: number, color = C.panel, alfa = 0.94, borde = C.borde) {
  const g = sc.add.graphics();
  const k = 6;
  const pts = [x + k, y, x + w - k, y, x + w, y + k, x + w, y + h - k, x + w - k, y + h, x + k, y + h, x, y + h - k, x, y + k];
  g.fillStyle(color, alfa);
  g.fillPoints(toPts(pts), true);
  g.lineStyle(1, borde, 1);
  g.strokePoints(toPts(pts), true);
  return g;
}
function toPts(a: number[]) {
  const r: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < a.length; i += 2) r.push(new Phaser.Math.Vector2(a[i], a[i + 1]));
  return r;
}

export function barra(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, valor: number, color: number, segmentos = 0) {
  g.fillStyle(0x0c0d10, 0.9);
  g.fillRect(x, y, w, h);
  const v = Phaser.Math.Clamp(valor, 0, 1);
  if (segmentos > 0) {
    const sw = (w - 2) / segmentos;
    const llenos = Math.round(v * segmentos);
    for (let i = 0; i < segmentos; i++) {
      g.fillStyle(i < llenos ? color : 0x2a2d35, 1);
      g.fillRect(x + 1 + i * sw, y + 1, Math.max(1, sw - 1), h - 2);
    }
  } else {
    g.fillStyle(color, 1);
    g.fillRect(x + 1, y + 1, (w - 2) * v, h - 2);
  }
  g.lineStyle(1, C.borde, 1);
  g.strokeRect(x, y, w, h);
}

export function encabezado(sc: Phaser.Scene, titulo: string, sub?: string) {
  const g = sc.add.graphics();
  g.fillStyle(C.fondo, 0.92);
  g.fillRect(0, 0, ANCHO, 30);
  g.fillStyle(C.acento, 1);
  g.fillRect(0, 30, ANCHO, 2);
  txt(sc, 14, 11, titulo, { titulo: true, tam: 8, color: C.acentoT });
  if (sub) txt(sc, ANCHO - 14, 7, sub, { color: C.tenue, ox: 1 });
}

export function pie(sc: Phaser.Scene, texto: string, volver?: () => void) {
  const g = sc.add.graphics();
  g.fillStyle(C.fondo, 0.92);
  g.fillRect(0, ALTO - 20, ANCHO, 20);
  txt(sc, ANCHO / 2 + (volver ? 30 : 0), ALTO - 10, texto, { color: C.tenue, ox: 0.5, oy: 0.5, tam: 14 });
  if (volver) boton(sc, 4, ALTO - 18, 64, 16, 'VOLVER', volver, { icono: 'ic-volver', chico: true });
}

export interface Boton {
  fondo: Phaser.GameObjects.Graphics;
  texto: Phaser.GameObjects.Text;
  zona: Phaser.GameObjects.Zone;
  icono?: Phaser.GameObjects.Image;
  activo: boolean;
  setTexto(t: string): void;
  setActivo(a: boolean): void;
  setVisible(v: boolean): void;
}

// Botón plano para mouse o dedo.
export function boton(sc: Phaser.Scene, x: number, y: number, w: number, h: number, texto: string, accion: () => void, op: { icono?: string; principal?: boolean; chico?: boolean } = {}): Boton {
  const fondo = sc.add.graphics();
  const conIcono = !!op.icono && sc.textures.exists(op.icono);
  const t = txt(sc, x + w / 2 + (conIcono ? 7 : 0), y + h / 2, texto, { titulo: true, tam: op.chico ? 6 : 8, ox: 0.5, oy: 0.5 });
  const ic = conIcono ? sc.add.image(t.x - t.width / 2 - 9, y + h / 2, op.icono!).setScale(op.chico ? 0.7 / ZOOM : 1 / ZOOM) : undefined;
  const zona = sc.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
  let encima = false;
  const b: Boton = {
    fondo, texto: t, zona, icono: ic, activo: true,
    setTexto(s) {
      t.setText(s);
      ic?.setX(t.x - t.width / 2 - 9);
    },
    setActivo(a) {
      b.activo = a;
      dibujar();
    },
    setVisible(v) {
      fondo.setVisible(v);
      t.setVisible(v);
      ic?.setVisible(v);
      if (v) zona.setInteractive({ useHandCursor: true });
      else zona.disableInteractive();
    },
  };
  const dibujar = () => {
    const resalta = b.activo && (encima || op.principal);
    fondo.clear();
    fondo.fillStyle(!b.activo ? 0x22252c : resalta ? C.acento : C.panel2, 1);
    fondo.fillRect(x, y, w, h);
    fondo.lineStyle(1, resalta ? C.acento : C.borde, 1);
    fondo.strokeRect(x, y, w, h);
    t.setColor(!b.activo ? '#5a5f6a' : resalta ? C.oscuro : C.texto);
    ic?.setTint(!b.activo ? 0x5a5f6a : resalta ? 0x14161a : 0xffffff);
  };
  zona.on('pointerover', () => { encima = true; dibujar(); });
  zona.on('pointerout', () => { encima = false; dibujar(); });
  zona.on('pointerdown', () => {
    if (!b.activo) return audio.menuNegar();
    audio.menuAceptar();
    accion();
  });
  dibujar();
  return b;
}

export interface ItemLista {
  texto: string;
  sub?: string;
  icono?: string;
  bloqueado?: boolean;
  valor?: () => string;
  accion?: () => void;
  izq?: () => void;
  der?: () => void;
}

// Lista vertical navegable con teclado, gamepad, mouse o toque.
export class Lista {
  sel = 0;
  private filas: { fondo: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.Text; s?: Phaser.GameObjects.Text; v?: Phaser.GameObjects.Text; ic?: Phaser.GameObjects.Image; zona: Phaser.GameObjects.Zone }[] = [];
  alCambiar?: (i: number) => void;
  activa = true;

  constructor(private sc: Phaser.Scene, private x: number, private y: number, private w: number, public items: ItemLista[], private alto = 26, private sep = 4) {
    items.forEach((it, i) => {
      const yy = y + i * (alto + sep);
      const fondo = sc.add.graphics();
      const conIcono = !!it.icono && sc.textures.exists(it.icono);
      const t = txt(sc, x + (conIcono ? 30 : 10), yy + (it.sub ? 2 : alto / 2), it.texto, { titulo: true, tam: 8, oy: it.sub ? 0 : 0.5 });
      const s = it.sub ? txt(sc, x + (conIcono ? 30 : 10), yy + 15, it.sub, { tam: 12, color: C.tenue }) : undefined;
      const v = it.valor ? txt(sc, x + w - 10, yy + alto / 2, it.valor(), { tam: 16, ox: 1, oy: 0.5, color: C.acentoT }) : undefined;
      const ic = conIcono ? sc.add.image(x + 15, yy + alto / 2, it.icono!).setScale(1 / ZOOM) : undefined;
      const zona = sc.add.zone(x, yy, w, alto).setOrigin(0).setInteractive({ useHandCursor: true });
      zona.on('pointerover', () => this.marcar(i));
      zona.on('pointerdown', () => {
        this.marcar(i);
        this.aceptar();
      });
      this.filas.push({ fondo, t, s, v, ic, zona });
    });
    this.dibujar();
  }

  destruir() {
    for (const f of this.filas) [f.fondo, f.t, f.s, f.v, f.ic, f.zona].forEach((o) => o?.destroy());
    this.filas = [];
    this.activa = false;
  }

  marcar(i: number) {
    if (i === this.sel || !this.filas.length) return;
    this.sel = i;
    audio.menuMover();
    this.dibujar();
    this.alCambiar?.(i);
  }

  refrescar() {
    this.filas.forEach((f, i) => f.v?.setText(this.items[i].valor!()));
    this.dibujar();
  }

  private dibujar() {
    this.filas.forEach((f, i) => {
      const it = this.items[i];
      const yy = this.y + i * (this.alto + this.sep);
      const sel = i === this.sel;
      f.fondo.clear();
      f.fondo.fillStyle(sel ? C.acento : C.panel, sel ? 1 : 0.9);
      f.fondo.fillRect(this.x, yy, this.w, this.alto);
      f.fondo.lineStyle(1, sel ? C.acento : C.borde, 1);
      f.fondo.strokeRect(this.x, yy, this.w, this.alto);
      if (sel) {
        f.fondo.fillStyle(C.fondo, 1);
        f.fondo.fillTriangle(this.x - 8, yy + this.alto / 2 - 5, this.x - 8, yy + this.alto / 2 + 5, this.x - 3, yy + this.alto / 2);
      }
      const color = it.bloqueado ? '#5a5f6a' : sel ? C.oscuro : C.texto;
      f.t.setColor(color);
      f.s?.setColor(sel ? '#3a2a00' : C.tenue);
      f.v?.setColor(sel ? C.oscuro : C.acentoT);
      f.ic?.setTint(sel ? 0x14161a : it.bloqueado ? 0x5a5f6a : 0xffffff);
    });
  }

  aceptar() {
    const it = this.items[this.sel];
    if (it.bloqueado) {
      audio.menuNegar();
      return;
    }
    if (it.accion) {
      audio.menuAceptar();
      it.accion();
    } else if (it.der) {
      it.der();
      audio.menuMover();
      this.refrescar();
    }
  }

  manejar(m: TeclasMenu) {
    if (!this.activa) return;
    if (m.arriba) this.marcar((this.sel - 1 + this.items.length) % this.items.length);
    if (m.abajo) this.marcar((this.sel + 1) % this.items.length);
    const it = this.items[this.sel];
    if (m.izq && it.izq) {
      it.izq();
      audio.menuMover();
      this.refrescar();
    }
    if (m.der && it.der) {
      it.der();
      audio.menuMover();
      this.refrescar();
    }
    if (m.aceptar) this.aceptar();
  }
}

export function formatoTiempo(t: number): string {
  if (!t || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
