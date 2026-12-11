import { EscenaMenu } from '../ui/base';
import { Lista, encabezado, pie, panel, C } from '../ui/estilo';
import type { TeclasMenu } from '../ui/entrada';
import { progreso, RESOLUCIONES, guardar } from '../nucleo/progreso';
import { aplicarAjustes } from '../estado';

export default class AjustesEscena extends EscenaMenu {
  private lista!: Lista;
  private confirmar = false;
  constructor() {
    super('AjustesEscena');
  }
  create() {
    this.base(-40);
    this.confirmar = false;
    encabezado(this, 'AJUSTES', 'Menos resolución = más rápido en equipos sencillos');
    panel(this, 120, 40, 400, 300, C.fondo, 0.9);
    const a = progreso.ajustes;
    const sn = (b: boolean) => (b ? 'SÍ' : 'NO');
    const ciclo = <T,>(lista: T[], actual: T, d: number) => lista[(lista.indexOf(actual) + d + lista.length) % lista.length];
    const cambio = (f: () => void) => () => {
      f();
      aplicarAjustes();
      guardar();
    };
    const distancias = ['CORTA', 'MEDIA', 'LARGA'];
    this.lista = new Lista(this, 134, 50, 372, [
      { texto: 'RESOLUCIÓN INTERNA', valor: () => RESOLUCIONES[a.resolucion].nombre, izq: cambio(() => (a.resolucion = Math.max(0, a.resolucion - 1))), der: cambio(() => (a.resolucion = Math.min(RESOLUCIONES.length - 1, a.resolucion + 1))) },
      { texto: 'EFECTO CRT', valor: () => sn(a.crt), izq: cambio(() => (a.crt = !a.crt)), der: cambio(() => (a.crt = !a.crt)) },
      { texto: 'SOMBRAS', valor: () => sn(a.sombras), izq: cambio(() => (a.sombras = !a.sombras)), der: cambio(() => (a.sombras = !a.sombras)) },
      { texto: 'NIEBLA', valor: () => sn(a.niebla), izq: cambio(() => (a.niebla = !a.niebla)), der: cambio(() => (a.niebla = !a.niebla)) },
      { texto: 'DISTANCIA DE DIBUJO', valor: () => distancias[a.distancia], izq: cambio(() => (a.distancia = Math.max(0, a.distancia - 1))), der: cambio(() => (a.distancia = Math.min(2, a.distancia + 1))) },
      { texto: 'RIVALES', valor: () => String(a.rivales), izq: cambio(() => (a.rivales = Math.max(0, a.rivales - 1))), der: cambio(() => (a.rivales = Math.min(15, a.rivales + 1))) },
      { texto: 'VUELTAS', valor: () => String(a.vueltas), izq: cambio(() => (a.vueltas = Math.max(1, a.vueltas - 1))), der: cambio(() => (a.vueltas = Math.min(9, a.vueltas + 1))) },
      { texto: 'MÚSICA', valor: () => '|'.repeat(a.musica) || '0', izq: cambio(() => (a.musica = Math.max(0, a.musica - 1))), der: cambio(() => (a.musica = Math.min(10, a.musica + 1))) },
      { texto: 'EFECTOS', valor: () => '|'.repeat(a.efectos) || '0', izq: cambio(() => (a.efectos = Math.max(0, a.efectos - 1))), der: cambio(() => (a.efectos = Math.min(10, a.efectos + 1))) },
      { texto: 'SENSIBILIDAD DIRECCIÓN', valor: () => '|'.repeat(a.sensibilidad) || '0', izq: cambio(() => (a.sensibilidad = Math.max(0, a.sensibilidad - 1))), der: cambio(() => (a.sensibilidad = Math.min(10, a.sensibilidad + 1))) },
      { texto: 'CONTROLES TÁCTILES', valor: () => ({ auto: 'AUTO', si: 'SÍ', no: 'NO' })[a.tactil], izq: cambio(() => (a.tactil = ciclo(['auto', 'si', 'no'] as const as unknown as ('auto' | 'si' | 'no')[], a.tactil, -1))), der: cambio(() => (a.tactil = ciclo(['auto', 'si', 'no'] as ('auto' | 'si' | 'no')[], a.tactil, 1))) },
      { texto: 'BORRAR PROGRESO', valor: () => (this.confirmar ? '¿SEGURO? ENTER' : ''), accion: () => this.borrar() },
      { texto: 'VOLVER', accion: () => this.ir('Menu') },
    ], 18, 3);
    pie(this, '↑↓ elegir · ← → cambiar · ESC volver', () => this.ir('Menu'));
  }
  private borrar() {
    if (!this.confirmar) {
      this.confirmar = true;
      this.lista.refrescar();
      return;
    }
    localStorage.removeItem('retroTurboRacing.v1');
    location.reload();
  }
  cuadro(_dt: number, m: TeclasMenu) {
    this.lista.manejar(m);
    if (m.volver) this.ir('Menu');
  }
}
