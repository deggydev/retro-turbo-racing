import * as THREE from 'three';
import type { DefVehiculo } from '../config/vehiculos';
import { fisicaDe } from '../config/vehiculos';
import { ModeloVehiculo, FILAS_ANIM } from './vehiculo3d';
import { motor } from '../nucleo/motor3d';

// Hoja de sprites: cada animación del auto 3D (fila) en 8 cuadros, renderizada en baja resolución
// con contorno oscuro, igual que una hoja de personaje de videojuego retro.
export const CELDA = { w: 96, h: 72 };
export const CUADROS = 8;

export function generarHoja(def: DefVehiculo, color: number, evo: number, skin = 'liso', calco = 'ninguna'): HTMLCanvasElement {
  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 2.6);
  sol.position.set(4, 8, -3);
  escena.add(sol);
  const f = fisicaDe(def.stats, def.tipo);
  const modelo = new ModeloVehiculo(def, color, evo, { W: f.ancho, L: f.largo }, skin, calco);
  const efectos = new THREE.Group();
  escena.add(modelo.raiz, efectos);
  const mitadW = 3.4;
  const mitadH = (mitadW * CELDA.h) / CELDA.w;
  const cam = new THREE.OrthographicCamera(-mitadW, mitadW, mitadH, -mitadH, 0.1, 100);
  cam.position.set(7, 6.2, -8.5);
  cam.lookAt(0.2, 0.9, 0);

  const hoja = document.createElement('canvas');
  hoja.width = CELDA.w * CUADROS;
  hoja.height = CELDA.h * FILAS_ANIM.length;
  const ctx = hoja.getContext('2d')!;
  FILAS_ANIM.forEach((fila, i) => {
    for (let k = 0; k < CUADROS; k++) {
      modelo.pose(fila.clave, k / (CUADROS - 1), efectos, k);
      const img = motor.capturar(escena, cam, CELDA.w, CELDA.h);
      retroizar(img);
      ctx.putImageData(img, k * CELDA.w, i * CELDA.h);
    }
  });
  return hoja;
}

// Bordes duros, colores reducidos y contorno de 1 píxel.
function retroizar(img: ImageData) {
  const { width: w, height: h, data: d } = img;
  const solido = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3];
    if (a < 70) {
      d[i * 4 + 3] = 0;
      continue;
    }
    if (a < 200) {
      d[i * 4 + 3] = 110; // sombra semitransparente
      continue;
    }
    d[i * 4 + 3] = 255;
    solido[i] = 1;
    for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, Math.round(d[i * 4 + c] / 24) * 24);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solido[i]) continue;
      const vecino = (x > 0 && solido[i - 1]) || (x < w - 1 && solido[i + 1]) || (y > 0 && solido[i - w]) || (y < h - 1 && solido[i + w]);
      if (vecino) {
        d[i * 4] = 20;
        d[i * 4 + 1] = 18;
        d[i * 4 + 2] = 26;
        d[i * 4 + 3] = 255;
      }
    }
  }
}

// Versión para descargar: fondo blanco, etiquetas a la izquierda y cuadros al doble de tamaño.
export function hojaEtiquetada(hoja: HTMLCanvasElement, titulo: string): HTMLCanvasElement {
  const esc = 2;
  const col = 170;
  const cab = 70;
  const cv = document.createElement('canvas');
  cv.width = col + CELDA.w * CUADROS * esc + 20;
  cv.height = cab + CELDA.h * FILAS_ANIM.length * esc + 20;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#f6f6f6';
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#14161a';
  c.font = '16px "Press Start 2P"';
  c.fillText(titulo, 20, 40);
  c.font = '18px VT323';
  c.fillStyle = '#555a66';
  c.fillText(`${FILAS_ANIM.length} animaciones x ${CUADROS} cuadros · celda ${CELDA.w}x${CELDA.h} px`, 20, 60);
  FILAS_ANIM.forEach((fila, i) => {
    const y = cab + i * CELDA.h * esc;
    c.fillStyle = '#d8d8d8';
    c.fillRect(0, y + CELDA.h * esc - 1, cv.width, 1);
    // etiqueta tipo insignia
    const ex = 14;
    const ey = y + CELDA.h * esc / 2 - 26;
    c.fillStyle = '#14161a';
    c.beginPath();
    c.moveTo(ex + 8, ey);
    c.lineTo(ex + 136, ey);
    c.lineTo(ex + 144, ey + 8);
    c.lineTo(ex + 144, ey + 44);
    c.lineTo(ex + 136, ey + 52);
    c.lineTo(ex + 8, ey + 52);
    c.lineTo(ex, ey + 44);
    c.lineTo(ex, ey + 8);
    c.closePath();
    c.fill();
    c.strokeStyle = '#e5484d';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.font = '10px "Press Start 2P"';
    c.fillText(fila.titulo, ex + 72, ey + 22);
    c.font = '18px VT323';
    c.fillText(`(${fila.sub})`, ex + 72, ey + 42);
    c.textAlign = 'left';
    c.drawImage(hoja, 0, i * CELDA.h, CELDA.w * CUADROS, CELDA.h, col, y, CELDA.w * CUADROS * esc, CELDA.h * esc);
  });
  return cv;
}
