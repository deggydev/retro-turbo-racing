import { EscenaMenu } from '../ui/base';
import { Lista, encabezado, pie, panel, txt, C } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { MODOS } from '../juego/carrera';
import { flujo, nuevoCampeonato } from '../estado';
import { progreso } from '../nucleo/progreso';
import { circuitoPorId } from '../config/circuitos';

const ICONOS: Record<string, string> = {
  rapida: 'ic-bandera', campeonato: 'ic-copa', contrarreloj: 'ic-reloj', eliminacion: 'ic-calavera',
  supervivencia: 'ic-tiempo', practica: 'ic-ruta', espectador: 'ic-ojo',
};

export default class Modos extends EscenaMenu {
  private lista!: Lista;
  constructor() {
    super('Modos');
  }
  create() {
    this.base(3);
    encabezado(this, 'MODO DE JUEGO', 'Elige cómo quieres correr');
    panel(this, 16, 42, 300, 298, C.fondo, 0.7);
    this.lista = new Lista(this, 26, 52, 280, MODOS.map((m) => ({
      texto: m.nombre.toUpperCase(), sub: m.desc, icono: ICONOS[m.id],
      accion: () => {
        flujo.modo = m.id;
        if (m.id === 'campeonato') {
          flujo.campeonato = nuevoCampeonato(progreso.ajustes.rivales);
          flujo.circuito = circuitoPorId(flujo.campeonato.ids[0]);
          this.ir('Garaje', { desde: 'carrera' });
        } else {
          flujo.campeonato = null;
          this.ir('Circuitos');
        }
      },
    })), 36, 4);
    txt(this, 26, 330, `Rivales: ${progreso.ajustes.rivales} · Vueltas: ${progreso.ajustes.vueltas} (cámbialo en Ajustes)`, { tam: 14, color: C.tenue, oy: 1 });
    pie(this, '↑↓ elegir · ENTER aceptar · ESC volver', () => this.ir('Menu'));
  }
  cuadro(_dt: number, m: TeclasMenu) {
    this.lista.manejar(m);
    if (m.volver) this.ir('Menu');
  }
}
