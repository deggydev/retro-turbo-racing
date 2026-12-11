import Phaser from 'phaser';
import { gsap } from 'gsap';
import '@fontsource/bungee';
import '@fontsource/chakra-petch/400.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/share-tech-mono';
import { crearMotor, motor } from './nucleo/motor3d';
import { audio } from './nucleo/audio';
import { aplicarAjustes } from './estado';
import { ANCHO, ALTO, ZOOM } from './ui/estilo';
import Arranque from './escenas/Arranque';
import Titulo from './escenas/Titulo';
import Menu from './escenas/Menu';
import Modos from './escenas/Modos';
import Circuitos from './escenas/Circuitos';
import Garaje from './escenas/Garaje';
import EscenaCarrera from './escenas/EscenaCarrera';
import Resultados from './escenas/Resultados';
import Records from './escenas/Records';
import AjustesEscena from './escenas/AjustesEscena';
import Hoja from './escenas/Hoja';

async function iniciar() {
  try {
    await Promise.all([
      document.fonts.load('12px Bungee', 'AÁÉÍÓÚÑ¡¿'),
      document.fonts.load('600 12px "Chakra Petch"', 'aáéíóúñ¡¿'),
      document.fonts.load('12px "Share Tech Mono"', 'aáéíóúñ'),
    ]);
  } catch {
    // sin fuentes igual arranca
  }

  // Líneas de televisor (efecto CRT) con una imagen de 1x3 px, sin degradados.
  const cv = document.createElement('canvas');
  cv.width = 1;
  cv.height = 3;
  const c = cv.getContext('2d')!;
  c.fillStyle = 'rgba(0,0,0,0.9)';
  c.fillRect(0, 2, 1, 1);
  document.getElementById('crt')!.style.backgroundImage = `url(${cv.toDataURL()})`;

  crearMotor(document.getElementById('lienzo3d') as HTMLCanvasElement);
  aplicarAjustes();

  const juego = new Phaser.Game({
    type: Phaser.CANVAS, // la interfaz 2D va en canvas: el único contexto WebGL es el de Three.js
    parent: 'ui',
    width: ANCHO * ZOOM,
    height: ALTO * ZOOM,
    transparent: true,
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
    input: { gamepad: true, activePointers: 4 },
    scene: [Arranque, Titulo, Menu, Modos, Circuitos, Garaje, EscenaCarrera, Resultados, Records, AjustesEscena, Hoja],
  });

  // cada escena trabaja en 640x360 y la cámara la agranda al tamaño real del lienzo
  juego.events.once(Phaser.Core.Events.READY, () => {
    for (const s of juego.scene.scenes) {
      s.events.on(Phaser.Scenes.Events.CREATE, () => s.cameras.main.setZoom(ZOOM).centerOn(ANCHO / 2, ALTO / 2));
    }
  });

  // Un solo ciclo: Phaser marca el paso; GSAP, la música y Three.js se actualizan dentro de él.
  gsap.ticker.remove(gsap.updateRoot);
  juego.events.on('step', (tiempo: number) => {
    gsap.updateRoot(tiempo / 1000);
    audio.actualizar();
  });
  juego.events.on('postrender', () => motor.render());

  const desbloquear = () => audio.iniciar();
  window.addEventListener('pointerdown', desbloquear);
  window.addEventListener('keydown', desbloquear);
  document.getElementById('cargando')?.remove();
  (window as unknown as { juego: Phaser.Game }).juego = juego;
}

iniciar();
