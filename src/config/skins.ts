import * as THREE from 'three';
import { texturaPixel } from '../nucleo/motor3d';

// Estilos de pintura. Cada cara de la carrocería recibe la textura de 16x16 (arriba = parte alta).
export interface DefSkin {
  id: string;
  nombre: string;
  precio: number;
  usaColor: boolean; // si respeta el color elegido
}

export const SKINS: DefSkin[] = [
  { id: 'liso', nombre: 'Liso', precio: 0, usaColor: true },
  { id: 'franjas', nombre: 'Franjas de carrera', precio: 0, usaColor: true },
  { id: 'damero', nombre: 'Rally damero', precio: 120, usaColor: true },
  { id: 'llamas', nombre: 'Llamas', precio: 200, usaColor: true },
  { id: 'taxi', nombre: 'Taxi', precio: 150, usaColor: false },
  { id: 'policia', nombre: 'Patrulla', precio: 250, usaColor: false },
  { id: 'camuflaje', nombre: 'Camuflaje', precio: 220, usaColor: true },
  { id: 'rayo', nombre: 'Rayo', precio: 300, usaColor: true },
  { id: 'atardecer', nombre: 'Atardecer retro', precio: 400, usaColor: false },
  { id: 'dorado', nombre: 'Dorado', precio: 900, usaColor: false },
];

export const skinPorId = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];

const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
function tono(c: number, f: number): number {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

const cache = new Map<string, THREE.CanvasTexture>();

export function texturaSkin(id: string, color: number, color2: number): THREE.CanvasTexture | null {
  if (id === 'liso') return null;
  const k = `${id}-${color}-${color2}`;
  if (cache.has(k)) return cache.get(k)!;
  const tex = texturaPixel(16, 16, (c) => {
    const px = (x: number, y: number, col: number, w = 1, h = 1) => {
      c.fillStyle = css(col);
      c.fillRect(x, y, w, h);
    };
    const contraste = Math.abs(color - color2) < 0x202020 ? 0xf2f2f2 : color2;
    px(0, 0, color, 16, 16);
    switch (id) {
      case 'franjas':
        px(4, 0, contraste, 3, 16);
        px(9, 0, contraste, 3, 16);
        break;
      case 'damero':
        for (let y = 10; y < 16; y += 2) for (let x = 0; x < 16; x += 2) px(x, y, ((x + y) / 2) % 2 ? 0x16161a : 0xf2f2f2, 2, 2);
        px(0, 9, 0x16161a, 16, 1);
        break;
      case 'llamas':
        for (let x = 0; x < 16; x++) {
          const alto = 4 + ((x * 7) % 5) + (x % 3 === 0 ? 2 : 0);
          for (let y = 0; y < alto; y++) px(x, 15 - y, y < alto * 0.45 ? 0xe8483b : y < alto * 0.8 ? 0xff8a1a : 0xffd23f);
        }
        break;
      case 'taxi':
        px(0, 0, 0xf2c230, 16, 16);
        for (let x = 0; x < 16; x++) {
          px(x, 7, x % 2 ? 0x16161a : 0xf2f2f2);
          px(x, 8, x % 2 ? 0xf2f2f2 : 0x16161a);
        }
        break;
      case 'policia':
        px(0, 0, 0xf2f2f2, 16, 8);
        px(0, 8, 0x16161a, 16, 8);
        px(0, 8, 0x2f7de1, 16, 2);
        break;
      case 'camuflaje': {
        let semilla = 7;
        const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
        for (let k2 = 0; k2 < 14; k2++) {
          const col = [tono(color, 0.6), tono(color, 1.35), 0x3a3a2a][k2 % 3];
          px(Math.floor(azar() * 14), Math.floor(azar() * 14), col, 2 + Math.floor(azar() * 3), 2 + Math.floor(azar() * 2));
        }
        break;
      }
      case 'rayo': {
        const zig = [[9, 0], [8, 2], [7, 4], [8, 6], [7, 8], [6, 10], [7, 12], [6, 14]];
        for (const [x, y] of zig) px(x, y, contraste, 3, 2);
        break;
      }
      case 'atardecer': {
        const franjas = [0x3a1a6a, 0x6a2bd8, 0xff3df0, 0xff5a7a, 0xff8a1a, 0xffd23f];
        franjas.forEach((col, i) => px(0, Math.round(i * 2.7), col, 16, 3));
        for (let y = 3; y < 16; y += 3) px(0, y, 0x1a0e2a, 16, 1);
        break;
      }
      case 'dorado':
        px(0, 0, 0xd4a017, 16, 16);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          if ((x * 5 + y * 3) % 11 === 0) px(x, y, 0xffe27a);
          else if ((x * 3 + y * 7) % 13 === 0) px(x, y, 0x9a7410);
        }
        break;
    }
  }, false);
  cache.set(k, tex);
  return tex;
}
