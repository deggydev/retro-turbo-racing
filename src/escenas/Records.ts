import { EscenaMenu } from '../ui/base';
import { txt, C, panel, encabezado, pie, formatoTiempo, ZOOM } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { CIRCUITOS } from '../config/circuitos';
import { progreso, LOGROS, nivelActual } from '../nucleo/progreso';

export default class Records extends EscenaMenu {
  constructor() {
    super('Records');
  }
  create() {
    this.base(-40);
    encabezado(this, 'RÉCORDS Y LOGROS', `Nivel ${nivelActual()} · ${progreso.xp} XP · ${progreso.monedas} monedas`);
    panel(this, 12, 40, 300, 300, C.fondo, 0.9);
    txt(this, 22, 48, 'MEJORES TIEMPOS', { titulo: true, tam: 8, color: C.acentoT });
    txt(this, 22, 64, 'Circuito          Vuelta     Carrera', { tam: 15, color: C.tenue, mono: true });
    CIRCUITOS.forEach((c, i) => {
      const r = progreso.records[c.id];
      const fan = progreso.fantasmas[c.id] ? ' F' : '';
      txt(this, 22, 82 + i * 16, `${c.nombre.padEnd(17)} ${formatoTiempo(r?.vuelta ?? 0).padEnd(10)} ${formatoTiempo(r?.carrera ?? 0)}${fan}`, { tam: 15, mono: true });
    });
    const e = progreso.estad;
    txt(this, 22, 210, 'ESTADÍSTICAS', { titulo: true, tam: 8, color: C.acentoT });
    txt(this, 22, 226, [
      `Carreras: ${e.carreras} · Victorias: ${e.victorias} · Campeonatos: ${e.campeonatos}`,
      `Mini turbos: ${e.miniturbos} · Poderes usados: ${e.poderes}`,
      `Velocidad máxima: ${Math.round(e.velMax)} km/h`,
      `Supervivencia: ${e.supervivencia} vueltas`,
      'F = tienes fantasma guardado para contrarreloj',
    ].join('\n'), { tam: 14 });

    panel(this, 324, 40, 304, 300, C.fondo, 0.9);
    txt(this, 334, 48, `LOGROS ${progreso.logros.length}/${LOGROS.length}`, { titulo: true, tam: 8, color: C.acentoT });
    LOGROS.forEach((l, i) => {
      const ok = progreso.logros.includes(l.id);
      this.add.image(342, 72 + i * 22, ok ? 'ic-check' : 'ic-candado').setScale(1 / ZOOM).setTint(ok ? C.verde : 0x5a5f6a);
      txt(this, 356, 64 + i * 22, l.nombre, { tam: 15, color: ok ? C.texto : '#6a6f7a' });
      txt(this, 356, 75 + i * 22, l.desc, { tam: 12, color: C.tenue });
    });
    pie(this, 'ESC volver', () => this.ir('Menu'));
  }
  cuadro(_dt: number, m: TeclasMenu) {
    if (m.volver || m.aceptar) this.ir('Menu');
  }
}
