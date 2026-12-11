import Phaser from 'phaser';
import { PODERES } from '../config/poderes';
import { ZOOM } from './estilo';

// Íconos de interfaz (trazos de Lucide) cargados como SVG.
const LUCIDE: Record<string, string> = {
  jugar: '<polygon points="6 3 20 12 6 21 6 3"/>',
  auto: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  grilla: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  ajustes: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  trofeo: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  bandera: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  candado: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  reloj: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  ojo: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  calavera: '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/>',
  copa: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10"/><path d="M17 4v8a5 5 0 0 1-10 0V4"/>',
  tiempo: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  ruta: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  descargar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  dado: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M16 16h.01"/><path d="M12 12h.01"/>',
  volver: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  chispa: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
  reiniciar: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  casa: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  camara: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
};

export function cargarIconos(sc: Phaser.Scene) {
  for (const [k, inner] of Object.entries(LUCIDE)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    sc.load.svg('ic-' + k, 'data:image/svg+xml;base64,' + btoa(svg), { width: 16 * ZOOM, height: 16 * ZOOM }); // al tamaño real de pantalla
  }
}

// Íconos de poderes en pixel art (8x8, se dibujan al doble).
const PIXELES: Record<string, string[]> = {
  turbo: ['...##...', '..####..', '.##..##.', '##.##.##', '..####..', '.##..##.', '##....##', '........'],
  escudo: ['.######.', '##....##', '##.##.##', '##.##.##', '.##..##.', '.##..##.', '..####..', '...##...'],
  pulso: ['########', '#......#', '#.####.#', '#.#..#.#', '#.#..#.#', '#.####.#', '#......#', '########'],
  fantasma: ['..####..', '.######.', '##.##.##', '########', '########', '########', '##.##.##', '#..#..#.'],
  aceite: ['...#....', '..###...', '.#####..', '.#####..', '#######.', '#######.', '.#####..', '..###...'],
  congelar: ['#..#..#.', '.#.#.#..', '..###...', '#######.', '..###...', '.#.#.#..', '#..#..#.', '........'],
  iman: ['##....##', '##....##', '##....##', '##....##', '##....##', '.##..##.', '..####..', '........'],
  onda: ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#.#..#.#', '#..##..#', '.#....#.', '..####..'],
  reparar: ['...##...', '...##...', '...##...', '########', '########', '...##...', '...##...', '...##...'],
  superturbo: ['#..#..#.', '##.##.##', '########', '.##.##.#', '#..#..#.', '##.##.##', '########', '.##.##.#'],
};

export function crearIconosPoder(sc: Phaser.Scene) {
  for (const p of PODERES) {
    const g = sc.make.graphics({ x: 0, y: 0 }, false);
    const filas = PIXELES[p.id];
    g.fillStyle(0x0c0d10, 1);
    g.fillRect(0, 0, 20, 20);
    g.fillStyle(p.color === 0x3a3340 ? 0x8a7aa8 : p.color, 1);
    filas.forEach((f, y) => [...f].forEach((ch, x) => ch === '#' && g.fillRect(2 + x * 2, 2 + y * 2, 2, 2)));
    g.generateTexture('pw-' + p.id, 20, 20);
    g.destroy();
  }
  // cuadradito blanco para partículas de interfaz
  const g = sc.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 1);
  g.fillRect(0, 0, 4, 4);
  g.generateTexture('px', 4, 4);
  g.destroy();
}
