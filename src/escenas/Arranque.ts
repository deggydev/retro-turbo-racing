import Phaser from 'phaser';
import { cargarIconos, crearIconosPoder } from '../ui/iconos';

export default class Arranque extends Phaser.Scene {
  constructor() {
    super('Arranque');
  }
  preload() {
    cargarIconos(this);
  }
  create() {
    crearIconosPoder(this);
    // atajo para pruebas: ?ir=Carrera&circuito=neon
    const p = new URLSearchParams(location.search);
    const ir = p.get('ir');
    this.scene.start(ir ?? 'Titulo', ir ? Object.fromEntries(p.entries()) : undefined);
  }
}
