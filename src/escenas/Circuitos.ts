import Phaser from 'phaser';
import { EscenaMenu } from '../ui/base';
import { Lista, encabezado, pie, panel, txt, C, formatoTiempo, hexT, boton, type Boton } from '../ui/estilo';
import { climasDe, nombreClima, type EleccionClima } from '../config/clima';
import { audio } from '../nucleo/audio';
import type { TeclasMenu } from '../ui/entrada';
import { CIRCUITOS, circuitoDeSemilla, type DefCircuito } from '../config/circuitos';
import { TEMAS } from '../config/temas';
import { Trazado } from '../mundo/trazado';
import { flujo, descargar } from '../estado';
import { progreso, circuitoDesbloqueado } from '../nucleo/progreso';

const cache = new Map<string, Trazado>();
function trazado(def: DefCircuito) {
  if (!cache.has(def.id)) cache.set(def.id, new Trazado(def));
  return cache.get(def.id)!;
}

export default class Circuitos extends EscenaMenu {
  private lista!: Lista;
  private mapa!: Phaser.GameObjects.Graphics;
  private info!: Phaser.GameObjects.Text;
  private nombre!: Phaser.GameObjects.Text;
  private semilla = Math.floor(Math.random() * 99999);
  private bClima!: Boton;
  constructor() {
    super('Circuitos');
  }

  private defs(): DefCircuito[] {
    return [...CIRCUITOS, circuitoDeSemilla(this.semilla)];
  }

  create() {
    this.base(-30);
    this.usaVitrina = true;
    encabezado(this, 'CIRCUITO', flujo.modo === 'espectador' ? 'Modo espectador' : 'Elige dónde correr');
    panel(this, 12, 40, 220, 300, C.fondo, 0.85);
    const items = this.defs().map((d, i) => {
      const esSemilla = i === CIRCUITOS.length;
      const libre = esSemilla || circuitoDesbloqueado(d.id);
      return {
        texto: esSemilla ? 'POR SEMILLA' : d.nombre.toUpperCase(),
        sub: esSemilla ? '← → cambia · R al azar' : libre ? `Dificultad ${d.dificultad}/5` : 'Termina en el podio la anterior',
        icono: libre ? (esSemilla ? 'ic-dado' : progreso.circuitosPodio.includes(d.id) ? 'ic-check' : 'ic-bandera') : 'ic-candado',
        bloqueado: !libre,
        valor: esSemilla ? () => String(this.semilla) : undefined,
        izq: esSemilla ? () => { this.semilla = Math.max(1, this.semilla - 1); this.mostrar(); } : () => this.cambiarClima(-1),
        der: esSemilla ? () => { this.semilla++; this.mostrar(); } : () => this.cambiarClima(1),
        accion: () => this.elegir(),
      };
    });
    this.lista = new Lista(this, 20, 48, 204, items, 34, 3);
    this.lista.alCambiar = () => this.mostrar();
    panel(this, 244, 40, 384, 300, C.fondo, 0.85);
    this.mapa = this.add.graphics();
    this.nombre = txt(this, 256, 50, '', { titulo: true, tam: 12, color: C.acentoT });
    this.bClima = boton(this, 452, 46, 168, 18, '', () => this.cambiarClima(1));
    boton(this, 452, 314, 168, 20, 'CORRER', () => this.elegir(), { icono: 'ic-bandera', principal: true });
    this.info = txt(this, 452, 72, '', { tam: 15, ancho: 168 });
    this.mostrar();
    pie(this, '↑↓ circuito · ← → clima · ENTER correr · X exportar JSON', () => this.ir('Modos'));
  }

  private mostrar() {
    const def = this.defs()[this.lista.sel];
    const tr = trazado(def);
    const tema = TEMAS[def.tema];
    this.nombre.setText(def.nombre.toUpperCase());
    if (!this.opcionesClima(def).includes(flujo.clima)) flujo.clima = 'azar';
    this.bClima.setTexto(`CLIMA: ${nombreClima(flujo.clima, tema).toUpperCase()}`);
    const rec = progreso.records[def.id];
    this.info.setText([
      `Ambiente: ${def.tema}`,
      `Largo: ${Math.round(tr.largo)} m`,
      `Vueltas: ${flujo.modo === 'campeonato' ? def.vueltas : progreso.ajustes.vueltas}`,
      `Puentes: ${tr.puentes.length} · Túneles: ${tr.tuneles.length}`,
      `Desnivel: ${def.altura} m`,
      '',
      def.descripcion,
      '',
      def.condiciones,
      '',
      `Mejor vuelta: ${formatoTiempo(rec?.vuelta ?? 0)}`,
      `Mejor carrera: ${formatoTiempo(rec?.carrera ?? 0)}`,
    ].join('\n'));
    // minimapa
    const g = this.mapa;
    g.clear();
    const x0 = 256;
    const y0 = 72;
    const w = 186;
    const h = 256;
    g.fillStyle(tema.exterior ?? 0x05030f, 1);
    g.fillRect(x0, y0, w, h);
    const esc = Math.min(w / (tr.maxX - tr.minX + 40), h / (tr.maxZ - tr.minZ + 40));
    const cx = x0 + w / 2;
    const cy = y0 + h / 2;
    const mx = (tr.minX + tr.maxX) / 2;
    const mz = (tr.minZ + tr.maxZ) / 2;
    const pt = (i: number) => {
      const m = tr.muestras[i % tr.muestras.length];
      return new Phaser.Math.Vector2(cx + (m.x - mx) * esc, cy + (m.z - mz) * esc);
    };
    const linea = (grosor: number, color: number, filtro: (i: number) => boolean) => {
      g.lineStyle(grosor, color, 1);
      g.beginPath();
      let dentro = false;
      for (let i = 0; i <= tr.muestras.length; i += 2) {
        const ok = filtro(i % tr.muestras.length);
        const p = pt(i);
        if (ok && !dentro) g.moveTo(p.x, p.y);
        else if (ok) g.lineTo(p.x, p.y);
        dentro = ok;
      }
      g.strokePath();
    };
    linea(6, 0x0c0d10, () => true);
    linea(3, tema.asfalto === 0x25222e || tema.asfalto === 0x1b1533 ? 0x6a5aa8 : 0xd8d8d8, () => true);
    linea(3, tema.agua, (i) => tr.muestras[i].puente);
    linea(3, 0x8a7a5a, (i) => tr.muestras[i].tunel);
    const meta = pt(0);
    g.fillStyle(C.acento, 1);
    g.fillRect(meta.x - 3, meta.y - 3, 6, 6);
    void hexT;
  }

  private opcionesClima(def: DefCircuito): EleccionClima[] {
    return ['azar', ...(Object.keys(climasDe(TEMAS[def.tema])) as EleccionClima[])];
  }

  private cambiarClima(d: number) {
    const ops = this.opcionesClima(this.defs()[this.lista.sel]);
    flujo.clima = ops[(ops.indexOf(flujo.clima) + d + ops.length) % ops.length];
    audio.menuMover();
    this.mostrar();
  }

  private elegir() {
    const def = this.defs()[this.lista.sel];
    flujo.circuito = def;
    if (flujo.modo === 'espectador') this.ir('EscenaCarrera');
    else this.ir('Garaje', { desde: 'carrera' });
  }

  cuadro(_dt: number, m: TeclasMenu) {
    this.lista.manejar(m);
    if (m.volver) this.ir('Modos');
    if (m.extra) {
      const def = this.defs()[this.lista.sel];
      descargar(`circuito-${def.id}.json`, trazado(def).exportarJSON());
    }
    const r = this.input.keyboard!.addKey('R');
    if (Phaser.Input.Keyboard.JustDown(r) && this.lista.sel === CIRCUITOS.length) {
      this.semilla = Math.floor(Math.random() * 99999);
      this.lista.refrescar();
      this.mostrar();
    }
  }
}
