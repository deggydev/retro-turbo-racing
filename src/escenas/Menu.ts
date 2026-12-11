import { gsap } from 'gsap';
import { EscenaMenu } from '../ui/base';
import { txt, C, ANCHO, ALTO, Lista, barra, pie } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { progreso, nivelActual, xpDeNivel } from '../nucleo/progreso';
import { vehiculoPorId } from '../config/vehiculos';
import { audio } from '../nucleo/audio';

export default class Menu extends EscenaMenu {
  private lista!: Lista;
  constructor() {
    super('Menu');
  }
  create() {
    this.base(2.6);
    audio.musica(0);
    txt(this, 24, 22, 'RETRO TURBO', { titulo: true, tam: 16, color: C.acentoT, sombra: true });
    txt(this, 24, 44, 'RACING 3D', { titulo: true, tam: 12, color: C.cianT, sombra: true });
    txt(this, 24, 64, 'UN JUEGO DE DEGGY', { titulo: true, tam: 5, color: '#ff3df0' });
    this.lista = new Lista(this, 24, 82, 210, [
      { texto: 'JUGAR', sub: 'Elige modo y circuito', icono: 'ic-jugar', accion: () => this.ir('Modos') },
      { texto: 'GARAJE', sub: 'Vehículos, colores y evolución', icono: 'ic-auto', accion: () => this.ir('Garaje', { desde: 'Menu' }) },
      { texto: 'RÉCORDS Y LOGROS', sub: 'Tus mejores tiempos', icono: 'ic-trofeo', accion: () => this.ir('Records') },
      { texto: 'HOJA DE ANIMACIONES', sub: 'Sprites de cada estado', icono: 'ic-grilla', accion: () => this.ir('Hoja') },
      { texto: 'AJUSTES', sub: 'Gráficos, sonido y controles', icono: 'ic-ajustes', accion: () => this.ir('AjustesEscena') },
    ], 32, 6);
    gsap.from(this.children.list.filter((o) => 'alpha' in o && 'x' in o), { x: '-=40', alpha: 0, duration: 0.35, stagger: 0.01, ease: 'power2.out' });

    const g = this.add.graphics();
    const nv = nivelActual();
    const base = xpDeNivel(nv);
    const sig = xpDeNivel(nv + 1);
    txt(this, 24, 290, `NIVEL ${nv}`, { titulo: true, tam: 8 });
    barra(g, 24, 304, 210, 8, (progreso.xp - base) / (sig - base), C.cian, 20);
    txt(this, 24, 314, `${progreso.xp} XP · ${progreso.monedas} monedas`, { color: C.tenue, tam: 14 });
    const v = vehiculoPorId(progreso.vehiculoActual);
    txt(this, ANCHO - 24, 260, v.nombre.toUpperCase(), { titulo: true, tam: 12, ox: 1, sombra: true });
    txt(this, ANCHO - 24, 278, `Nivel de evolución ${progreso.vehiculos[v.id].evo}`, { ox: 1, color: C.acentoT });
    pie(this, '↑↓ elegir · ENTER aceptar · M música');
    void ALTO;
  }
  cuadro(_dt: number, m: TeclasMenu) {
    this.lista.manejar(m);
  }
}
