import Phaser from 'phaser';
import { gsap } from 'gsap';
import { Carrera, type ConfigCarrera, type Modo } from '../juego/carrera';
import { PODERES } from '../config/poderes';
import { circuitoPorId, CIRCUITOS } from '../config/circuitos';
import { vehiculoPorId } from '../config/vehiculos';
import { Entrada } from '../ui/entrada';
import { txt, C, ANCHO, ALTO, barra, panel, Lista, formatoTiempo, hexT, boton } from '../ui/estilo';
import type { EleccionClima } from '../config/clima';
import { motor } from '../nucleo/motor3d';
import { audio } from '../nucleo/audio';
import { progreso, guardar } from '../nucleo/progreso';
import { flujo } from '../estado';

export default class EscenaCarrera extends Phaser.Scene {
  carrera!: Carrera;
  private ent!: Entrada;
  private g!: Phaser.GameObjects.Graphics;
  private gMapa!: Phaser.GameObjects.Graphics;
  private t: Record<string, Phaser.GameObjects.Text> = {};
  private filas: Phaser.GameObjects.Text[] = [];
  private icono!: Phaser.GameObjects.Image;
  private cuentaMostrada = 0;
  private pausa: Phaser.GameObjects.Container | null = null;
  private listaPausa: Lista | null = null;
  private finProgramado = false;
  private mapa = { x: 528, y: 8, w: 104, h: 104, esc: 1, mx: 0, mz: 0 };
  private mensajesY = 0;
  private tactil = false;

  constructor() {
    super('EscenaCarrera');
  }

  init(datos: Record<string, string>) {
    // atajo de pruebas por URL
    if (datos?.circuito) flujo.circuito = circuitoPorId(datos.circuito);
    if (datos?.modo) flujo.modo = datos.modo as Modo;
    if (datos?.vehiculo) progreso.vehiculoActual = datos.vehiculo;
    if (datos?.clima) flujo.clima = datos.clima as EleccionClima;
  }

  create() {
    this.finProgramado = false;
    this.pausa = null;
    this.cuentaMostrada = 0;
    this.mensajesY = 0;
    this.t = {};
    this.filas = [];
    const a = progreso.ajustes;
    const v = vehiculoPorId(progreso.vehiculoActual);
    const dv = progreso.vehiculos[v.id];
    const campeonato = flujo.modo === 'campeonato' ? flujo.campeonato : null;
    const cfg: ConfigCarrera = {
      modo: flujo.modo,
      circuito: flujo.circuito,
      vehiculo: v.id,
      color: dv.color,
      evo: dv.evo,
      rivales: campeonato ? campeonato.parrilla.length : a.rivales,
      vueltas: campeonato ? flujo.circuito.vueltas : a.vueltas,
      ajustes: a,
      fantasma: flujo.modo === 'contrarreloj' ? progreso.fantasmas[flujo.circuito.id] ?? null : null,
      parrilla: campeonato?.parrilla,
      clima: flujo.clima,
      skin: dv.skin,
      calco: dv.calco,
    };
    this.carrera = new Carrera(cfg);
    motor.usar(this.carrera.escena, this.carrera.camaras.camara);
    this.ent = new Entrada(this);
    audio.iniciar();
    audio.motorEncender();
    audio.musica(Math.max(0, CIRCUITOS.findIndex((c) => c.id === flujo.circuito.id)) + 1);
    this.crearHud();
    this.tactil = a.tactil === 'si' || (a.tactil === 'auto' && this.sys.game.device.input.touch);
    if (this.tactil && this.carrera.jugador) this.crearTactil();
    this.events.once('shutdown', () => {
      audio.motorApagar();
      this.carrera.liberar();
    });
  }

  // ---------------- HUD ----------------
  private crearHud() {
    this.gMapa = this.add.graphics();
    this.g = this.add.graphics();
    const T = (k: string, x: number, y: number, op: Parameters<typeof txt>[4]) => (this.t[k] = txt(this, x, y, '', op));
    T('posLbl', 10, 8, { titulo: true, tam: 6, color: C.tenue });
    T('pos', 10, 18, { titulo: true, tam: 14, color: C.acentoT, sombra: true });
    T('vuelta', 10, 46, { titulo: true, tam: 7, sombra: true });
    T('tiempo', 10, 58, { tam: 18, sombra: true });
    T('record', 10, 73, { tam: 14, color: C.tenue, sombra: true });
    T('clima', 528, 114, { tam: 13, color: C.tenue, sombra: true });
    T('vel', 16, 296, { titulo: true, tam: 20, sombra: true });
    T('kmh', 92, 318, { titulo: true, tam: 6, color: C.tenue });
    T('marcha', 136, 300, { titulo: true, tam: 8, color: C.cianT });
    T('turbo', 230, 322, { titulo: true, tam: 8, color: C.tenue });
    T('vida', 470, 322, { titulo: true, tam: 8, color: C.tenue });
    T('aviso', ANCHO / 2, 40, { titulo: true, tam: 8, ox: 0.5, color: C.acentoT, sombra: true });
    T('cuenta', ANCHO / 2, ALTO / 2 - 30, { titulo: true, tam: 40, ox: 0.5, oy: 0.5, color: C.acentoT, sombra: true });
    T('info', ANCHO / 2, ALTO - 2, { tam: 12, ox: 0.5, oy: 1, color: C.tenue, sombra: true });
    for (let k = 0; k < 9; k++) this.filas.push(txt(this, 10, 90 + k * 13, '', { tam: 14, sombra: true, mono: true }));
    this.icono = this.add.image(596, 302, 'pw-turbo').setScale(1.6).setVisible(false);
    // minimapa fijo
    const tr = this.carrera.tr;
    const mp = this.mapa;
    mp.esc = Math.min((mp.w - 10) / (tr.maxX - tr.minX), (mp.h - 10) / (tr.maxZ - tr.minZ));
    mp.mx = (tr.minX + tr.maxX) / 2;
    mp.mz = (tr.minZ + tr.maxZ) / 2;
    const gm = this.gMapa;
    gm.fillStyle(0x0c0d10, 0.6);
    gm.fillRect(mp.x, mp.y, mp.w, mp.h);
    gm.lineStyle(1, C.borde, 1);
    gm.strokeRect(mp.x, mp.y, mp.w, mp.h);
    gm.lineStyle(3, 0xd8d8d8, 0.9);
    gm.beginPath();
    tr.muestras.forEach((m, i) => {
      if (i % 3) return;
      const p = this.aMapa(m.x, m.z);
      if (i === 0) gm.moveTo(p.x, p.y);
      else gm.lineTo(p.x, p.y);
    });
    gm.closePath();
    gm.strokePath();
    const meta = this.aMapa(tr.muestras[0].x, tr.muestras[0].z);
    gm.fillStyle(C.acento, 1);
    gm.fillRect(meta.x - 2, meta.y - 2, 4, 4);
    this.t.cuenta.setText('');
    boton(this, ANCHO - 50, 128, 46, 16, 'PAUSA', () => this.abrirPausa(), { chico: true });
  }

  private aMapa(x: number, z: number) {
    const mp = this.mapa;
    return { x: mp.x + mp.w / 2 + (x - mp.mx) * mp.esc, y: mp.y + mp.h / 2 + (z - mp.mz) * mp.esc };
  }

  private actualizarHud() {
    const ca = this.carrera;
    const c = ca.seguido;
    const g = this.g;
    g.clear();
    const rk = ca.ranking();
    const lider = rk[0];
    const total = rk.length;
    const modo = ca.cfg.modo;
    const conRivales = total > 1;
    this.t.posLbl.setText(conRivales ? 'POSICIÓN' : modo === 'supervivencia' ? 'SUPERVIVENCIA' : modo.toUpperCase());
    this.t.pos.setText(conRivales ? `${c.posicion}/${total}` : modo === 'supervivencia' ? `${c.vueltas}` : '');
    const vueltas = ca.vueltas >= 999 ? `VUELTA ${c.vueltas + 1}` : `VUELTA ${Math.min(c.vueltas + 1, ca.vueltas)}/${ca.vueltas}`;
    this.t.vuelta.setText(vueltas);
    this.t.tiempo.setText(formatoTiempo(ca.t));
    const rec = progreso.records[ca.cfg.circuito.id]?.vuelta;
    this.t.record.setText(`Vuelta ${formatoTiempo(ca.t - c.inicioVuelta)}  Mejor ${formatoTiempo(c.mejorVuelta || rec || 0)}`);

    // ranking en vivo
    let lista = rk;
    if (rk.length > 9) {
      const i = rk.indexOf(c);
      const desde = Math.max(3, Math.min(rk.length - 6, i - 2));
      lista = [...rk.slice(0, 3), ...rk.slice(desde, desde + 6)];
    }
    this.filas.forEach((f, k) => {
      const r = lista[k];
      if (!r || !conRivales) return f.setText('');
      const dif = ca.diferencia(r, lider);
      const etiqueta = r.eliminado ? 'FUERA' : r.terminado ? formatoTiempo(r.tiempoFinal) : r === lider ? 'LÍDER' : dif > 0 ? `+${dif.toFixed(1)}` : '';
      f.setText(`${String(r.posicion).padStart(2, ' ')} ${r.nombre.padEnd(11, ' ').slice(0, 11)} ${etiqueta}`);
      f.setColor(r === c ? C.acentoT : r.eliminado ? '#5a5f6a' : C.texto);
    });
    if (conRivales) {
      g.fillStyle(0x0c0d10, 0.45);
      g.fillRect(6, 88, 150, Math.min(9, lista.length) * 13 + 4);
    }

    // minimapa
    for (const r of ca.corredores) {
      if (r.eliminado) continue;
      const p = this.aMapa(r.x, r.z);
      const yo = r === c;
      g.fillStyle(yo ? 0x000000 : r.color, 1);
      g.fillRect(p.x - (yo ? 3 : 2), p.y - (yo ? 3 : 2), yo ? 6 : 4, yo ? 6 : 4);
      if (yo) {
        g.fillStyle(C.acento, 1);
        g.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
    }

    // velocímetro y tacómetro
    const kmh = Math.max(0, Math.round(c.vF * 3.6));
    this.t.vel.setText(String(kmh).padStart(3, '0'));
    this.t.kmh.setText('KM/H');
    this.t.marcha.setText(`M${ca.marcha}`);
    const seg = 16;
    for (let k = 0; k < seg; k++) {
      const on = k / seg < ca.rpm;
      g.fillStyle(on ? (k >= 13 ? C.rojo : k >= 10 ? C.acento : C.cian) : 0x2a2d35, 1);
      g.fillRect(16 + k * 8, 288 - Math.floor(k * 0.6), 6, 6 + Math.floor(k * 0.6));
    }
    // turbo y carga de derrape
    this.t.turbo.setText(c.usandoTurbo ? 'TURBO ACTIVO' : 'TURBO');
    barra(g, 230, 334, 180, 10, c.turbo / c.turboMax, c.usandoTurbo ? C.rosa : C.acento, 18);
    if (c.cargaDerrape > 0) {
      const col = c.cargaDerrape > 2.2 ? C.rosa : c.cargaDerrape > 1.4 ? 0xff8a1a : c.cargaDerrape > 0.7 ? C.cian : 0x6a6e76;
      barra(g, 230, 312, 180, 5, Math.min(1, c.cargaDerrape / 2.4), col);
    }
    // resistencia
    this.t.vida.setText(c.escudoT > 0 ? 'ESCUDO' : 'RESISTENCIA');
    const vida = c.vida / c.vidaMax;
    barra(g, 470, 334, 110, 10, vida, vida < 0.3 ? C.rojo : C.verde, 12);
    // poder
    g.fillStyle(0x0c0d10, 0.7);
    g.fillRect(576, 282, 40, 40);
    g.lineStyle(2, c.poder ? C.acento : C.borde, 1);
    g.strokeRect(576, 282, 40, 40);
    if (c.ruleta > 0) {
      this.icono.setTexture('pw-' + PODERES[Math.floor(ca.t * 14) % PODERES.length].id).setVisible(true);
    } else if (c.poder) {
      this.icono.setTexture('pw-' + c.poder).setVisible(true);
    } else this.icono.setVisible(false);

    this.t.clima.setText(ca.tiempo.nombre);

    // avisos
    let aviso = '';
    if (ca.objetos.enViento(c.s)) aviso = 'RÁFAGA DE VIENTO';
    if (c.aceiteT > 0) aviso = 'SIN AGARRE';
    if (c.congeladoT > 0) aviso = 'CONGELADO';
    if (c.pulsoT > 0) aviso = 'PULSO EM: MOTOR LENTO';
    if (c.vida < c.vidaMax * 0.25 && c.destruidoT <= 0) aviso = 'DAÑO CRÍTICO';
    if (modo === 'espectador') aviso = `SIGUIENDO A ${c.nombre.toUpperCase()}`;
    this.t.aviso.setText(aviso);
    this.t.info.setText(modo === 'espectador' ? '← → cambiar de auto · E cámara · ESC salir' : this.tactil ? '' : 'E cámara · P pausa · F poder · Q dos ruedas · ESPACIO derrape · SHIFT turbo');

    // cuenta regresiva
    if (ca.estado === 'cuenta') {
      const n = Math.ceil(ca.cuenta);
      if (n !== this.cuentaMostrada && n >= 1 && n <= 3) {
        this.cuentaMostrada = n;
        this.t.cuenta.setText(String(n)).setScale(2.2).setAlpha(1);
        gsap.to(this.t.cuenta, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
      }
    } else if (this.cuentaMostrada > 0) {
      this.cuentaMostrada = 0;
      gsap.to(this.t.cuenta, { alpha: 0, duration: 0.3, onComplete: () => this.t.cuenta.setText('') });
    }

    // mensajes emergentes
    this.mensajesY = Math.max(0, this.mensajesY - 0.5);
    for (const m of ca.mensajes.splice(0)) {
      const y = 120 + this.mensajesY;
      this.mensajesY += m.grande ? 28 : 16;
      const tt = txt(this, ANCHO / 2, y, m.texto, { titulo: true, tam: m.grande ? 16 : 8, ox: 0.5, oy: 0.5, color: hexT(m.color), sombra: true });
      gsap.from(tt, { scale: 0.3, duration: 0.25, ease: 'back.out(2)' });
      gsap.to(tt, { alpha: 0, y: y - 16, delay: m.grande ? 1.6 : 1, duration: 0.4, onComplete: () => tt.destroy() });
    }
  }

  // ---------------- controles táctiles ----------------
  private crearTactil() {
    const t = this.ent.tactil;
    const boton = (x: number, y: number, r: number, texto: string, clave: keyof typeof t) => {
      const gr = this.add.graphics();
      gr.fillStyle(0x0c0d10, 0.45);
      gr.fillCircle(x, y, r);
      gr.lineStyle(2, C.acento, 0.8);
      gr.strokeCircle(x, y, r);
      txt(this, x, y, texto, { titulo: true, tam: 8, ox: 0.5, oy: 0.5 });
      const z = this.add.zone(x, y, r * 2, r * 2).setInteractive();
      z.on('pointerdown', () => (t[clave] = true));
      z.on('pointerup', () => clave !== 'poder' && (t[clave] = false));
      z.on('pointerout', () => clave !== 'poder' && (t[clave] = false));
    };
    boton(40, 250, 24, '<', 'izq');
    boton(100, 250, 24, '>', 'der');
    boton(590, 230, 28, 'ACEL', 'acel');
    boton(530, 260, 20, 'FRENO', 'freno');
    boton(480, 220, 18, 'TURBO', 'turbo');
    boton(540, 196, 18, 'DERR', 'derrape');
    boton(596, 170, 18, 'PODER', 'poder');
  }

  // ---------------- pausa ----------------
  private abrirPausa() {
    if (this.pausa) return;
    audio.motorApagar();
    const c = this.add.container(0, 0);
    const fondo = this.add.graphics();
    fondo.fillStyle(0x0b0c0f, 0.7);
    fondo.fillRect(0, 0, ANCHO, ALTO);
    c.add(fondo);
    c.add(panel(this, 200, 90, 240, 190, C.panel, 0.98));
    c.add(txt(this, ANCHO / 2, 106, 'PAUSA', { titulo: true, tam: 12, ox: 0.5, color: C.acentoT }));
    this.listaPausa = new Lista(this, 220, 132, 200, [
      { texto: 'CONTINUAR', icono: 'ic-jugar', accion: () => this.cerrarPausa() },
      { texto: 'REINICIAR', icono: 'ic-reiniciar', accion: () => this.scene.restart() },
      { texto: 'CAMBIAR CÁMARA', icono: 'ic-camara', accion: () => this.carrera.msg(this.carrera.camaras.cambiar(undefined, !!this.carrera.jugador), C.cian) },
      { texto: 'SALIR AL MENÚ', icono: 'ic-casa', accion: () => { guardar(); this.scene.start('Menu'); } },
    ], 28, 6);
    this.pausa = c;
  }

  private cerrarPausa() {
    if (!this.pausa) return;
    this.pausa.destroy();
    this.pausa = null;
    this.listaPausa?.destruir();
    this.listaPausa = null;
    audio.motorEncender();
  }

  update(_t: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    const m = this.ent.menu();
    if (m.musica) {
      audio.musicaActiva = !audio.musicaActiva;
      audio.aplicarVolumen();
    }
    if (this.pausa) {
      this.listaPausa?.manejar(m);
      if (m.volver && this.pausa) this.cerrarPausa();
      return;
    }
    if (m.pausa && this.carrera.estado !== 'fin') {
      if (this.carrera.cfg.modo === 'espectador' && m.volver) {
        this.scene.start('Menu');
        return;
      }
      this.abrirPausa();
      return;
    }
    if (m.camara) this.carrera.msg(this.carrera.camaras.cambiar(undefined, !!this.carrera.jugador), C.cian);
    if (this.carrera.cfg.modo === 'espectador') {
      if (m.izq) this.carrera.seguir(-1);
      if (m.der) this.carrera.seguir(1);
    }
    const entrada = this.ent.conducir();
    const pasos = Math.ceil(dt / (1 / 60));
    for (let k = 0; k < pasos; k++) this.carrera.actualizar(dt / pasos, entrada);
    this.actualizarHud();
    if (this.carrera.estado === 'fin' && !this.finProgramado) {
      this.finProgramado = true;
      flujo.ultimoResultado = this.carrera.resultado;
      this.time.delayedCall(1800, () => this.scene.start('Resultados'));
    }
  }
}
