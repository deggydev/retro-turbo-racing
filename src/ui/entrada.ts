import Phaser from 'phaser';
import { SIN_ENTRADA, type Entradas } from '../juego/corredor';
import { progreso } from '../nucleo/progreso';

export interface TeclasMenu {
  arriba: boolean; abajo: boolean; izq: boolean; der: boolean;
  aceptar: boolean; volver: boolean; pausa: boolean; camara: boolean; musica: boolean; extra: boolean;
}

type K = Phaser.Input.Keyboard.Key;

// Teclado + gamepad + controles táctiles, unificados.
export class Entrada {
  private k: Record<string, K>;
  private previo: boolean[] = [];
  private ejePrevio = { x: 0, y: 0 };
  tactil = { izq: false, der: false, acel: false, freno: false, turbo: false, derrape: false, poder: false };
  private giroSuave = 0;
  private ultimo = performance.now();

  constructor(private sc: Phaser.Scene) {
    this.k = sc.input.keyboard!.addKeys(
      'UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,SHIFT,F,E,C,P,ESC,M,ENTER,BACKSPACE,Q,R,X',
    ) as Record<string, K>;
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | null {
    const gp = this.sc.input.gamepad;
    if (!gp || !gp.total) return null;
    return gp.getPad(0) ?? null;
  }

  conducir(): Entradas {
    const k = this.k;
    const e = SIN_ENTRADA();
    const p = this.pad();
    const ahora = performance.now();
    const dt = Math.min(0.1, (ahora - this.ultimo) / 1000);
    this.ultimo = ahora;
    const sens = progreso.ajustes.sensibilidad ?? 5;
    const fuerza = 0.6 + 0.08 * sens;
    const izq = k.LEFT.isDown || k.A.isDown || this.tactil.izq;
    const der = k.RIGHT.isDown || k.D.isDown || this.tactil.der;
    // con teclas el volante gira de a pocos (no de golpe) y vuelve rápido al centro
    const meta = (der ? 1 : 0) - (izq ? 1 : 0);
    const vel = meta === 0 || Math.sign(meta) !== Math.sign(this.giroSuave) ? 9 : 2.2 + 0.45 * sens;
    const paso = vel * dt;
    this.giroSuave += Math.max(-paso, Math.min(paso, meta - this.giroSuave));
    e.giro = this.giroSuave * fuerza;
    e.acel = k.UP.isDown || k.W.isDown || this.tactil.acel ? 1 : 0;
    e.freno = k.DOWN.isDown || k.S.isDown || this.tactil.freno ? 1 : 0;
    e.derrape = k.SPACE.isDown || this.tactil.derrape;
    e.turbo = k.SHIFT.isDown || this.tactil.turbo;
    e.poder = Phaser.Input.Keyboard.JustDown(k.F) || this.tactil.poder;
    e.truco = Phaser.Input.Keyboard.JustDown(k.Q);
    this.tactil.poder = false;
    if (p) {
      const x = p.leftStick.x;
      if (Math.abs(x) > 0.15) e.giro = Math.sign(x) * Math.pow(Math.abs(x), 1.6) * fuerza; // curva suave en el centro del palito
      if (p.buttons[14]?.pressed) e.giro = -fuerza;
      if (p.buttons[15]?.pressed) e.giro = fuerza;
      const gatillo = p.buttons[7]?.value ?? 0;
      if (gatillo > 0.1 || p.buttons[0]?.pressed) e.acel = Math.max(gatillo, p.buttons[0]?.pressed ? 1 : 0);
      const freno = p.buttons[6]?.value ?? 0;
      if (freno > 0.1 || p.buttons[1]?.pressed) e.freno = 1;
      if (p.buttons[5]?.pressed) e.derrape = true;
      if (p.buttons[2]?.pressed) e.turbo = true;
      if (this.flanco(p, 3)) e.poder = true;
      if (this.flanco(p, 4)) e.truco = true;
    }
    return e;
  }

  private flanco(p: Phaser.Input.Gamepad.Gamepad, i: number): boolean {
    const ahora = !!p.buttons[i]?.pressed;
    const antes = !!this.previo[i];
    this.previo[i] = ahora;
    return ahora && !antes;
  }

  menu(): TeclasMenu {
    const k = this.k;
    const J = Phaser.Input.Keyboard.JustDown;
    const r: TeclasMenu = {
      arriba: J(k.UP) || J(k.W), abajo: J(k.DOWN) || J(k.S), izq: J(k.LEFT) || J(k.A), der: J(k.RIGHT) || J(k.D),
      aceptar: J(k.ENTER) || J(k.SPACE), volver: J(k.ESC) || J(k.BACKSPACE), pausa: J(k.P) || J(k.ESC),
      camara: J(k.C) || J(k.E), musica: J(k.M), extra: J(k.X),
    };
    const p = this.pad();
    if (p) {
      const x = p.leftStick.x;
      const y = p.leftStick.y;
      const ex = Math.abs(x) > 0.6 ? Math.sign(x) : 0;
      const ey = Math.abs(y) > 0.6 ? Math.sign(y) : 0;
      if (ey === -1 && this.ejePrevio.y !== -1) r.arriba = true;
      if (ey === 1 && this.ejePrevio.y !== 1) r.abajo = true;
      if (ex === -1 && this.ejePrevio.x !== -1) r.izq = true;
      if (ex === 1 && this.ejePrevio.x !== 1) r.der = true;
      this.ejePrevio = { x: ex, y: ey };
      if (this.flanco(p, 12)) r.arriba = true;
      if (this.flanco(p, 13)) r.abajo = true;
      if (this.flanco(p, 14)) r.izq = true;
      if (this.flanco(p, 15)) r.der = true;
      if (this.flanco(p, 0)) r.aceptar = true;
      if (this.flanco(p, 1)) r.volver = true;
      if (this.flanco(p, 9)) r.pausa = true;
      if (this.flanco(p, 8)) r.camara = true;
    }
    return r;
  }
}
