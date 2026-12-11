import * as THREE from 'three';

// La marca DEGGY: calcomanía de los autos, grafiti en la pista, carteles en los muros y en la meta.
export const MARCA = 'DEGGY';

type Variante = 'auto' | 'grafiti' | 'cartel' | 'emblema';
const cache = new Map<string, THREE.CanvasTexture>();

// Letras con franjas planas tipo atardecer ochentero (sin degradados) y contorno grueso.
function letrasRetro(c: CanvasRenderingContext2D, texto: string, x: number, y: number, tam: number, franjas: string[], borde: string, sombra: string) {
  c.font = `${tam}px Bungee`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = tam * 0.22;
  c.strokeStyle = sombra;
  c.strokeText(texto, x + tam * 0.08, y + tam * 0.1);
  c.fillStyle = sombra;
  c.fillText(texto, x + tam * 0.08, y + tam * 0.1);
  c.strokeStyle = borde;
  c.strokeText(texto, x, y);
  // cada franja se pinta recortada a la forma de las letras
  const capa = document.createElement('canvas');
  capa.width = c.canvas.width;
  capa.height = c.canvas.height;
  const k = capa.getContext('2d')!;
  k.font = c.font;
  k.textAlign = 'center';
  k.textBaseline = 'middle';
  k.fillStyle = '#ffffff';
  k.fillText(texto, x, y);
  k.globalCompositeOperation = 'source-atop';
  const alto = tam * 0.8;
  const arriba = y - alto / 2;
  franjas.forEach((col, i) => {
    k.fillStyle = col;
    k.fillRect(0, arriba + (i * alto) / franjas.length, capa.width, alto / franjas.length + 1);
  });
  // líneas finas horizontales: el toque cromado retro
  k.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 1; i < franjas.length; i++) k.fillRect(0, arriba + (i * alto) / franjas.length - 1, capa.width, 1);
  c.drawImage(capa, 0, 0);
}

function crear(variante: Variante): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d')!;
  const atardecer = ['#ffe14a', '#ffb020', '#ff7a2a', '#ff3d7a', '#d63dff'];
  if (variante === 'auto') {
    cv.width = 256;
    cv.height = 64;
    // calcomanía de carrera: franjas de velocidad + nombre
    c.fillStyle = '#16161a';
    for (let i = 0; i < 3; i++) c.fillRect(6 + i * 12, 16 + i * 2, 6, 32 - i * 4);
    letrasRetro(c, MARCA, 146, 33, 42, ['#ffffff', '#ffffff', '#ffd23f'], '#16161a', 'rgba(0,0,0,0.55)');
  } else if (variante === 'emblema') {
    // insignia DG del capó: rombo negro con borde de neón
    cv.width = 128;
    cv.height = 128;
    c.beginPath();
    c.moveTo(64, 4);
    c.lineTo(124, 64);
    c.lineTo(64, 124);
    c.lineTo(4, 64);
    c.closePath();
    c.fillStyle = '#14121e';
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = '#3df2ff';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = '#ff3df0';
    c.stroke();
    letrasRetro(c, 'DG', 64, 66, 46, atardecer, '#0b0a12', 'rgba(0,0,0,0.6)');
  } else if (variante === 'cartel') {
    cv.width = 512;
    cv.height = 128;
    c.fillStyle = '#14121e';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#ff3df0';
    c.fillRect(0, 0, 512, 6);
    c.fillRect(0, 122, 512, 6);
    c.fillStyle = '#3df2ff';
    c.fillRect(0, 10, 512, 2);
    c.fillRect(0, 116, 512, 2);
    letrasRetro(c, MARCA, 256, 60, 78, atardecer, '#0b0a12', '#2a1640');
    c.font = '16px Bungee';
    c.fillStyle = '#3df2ff';
    c.textAlign = 'center';
    c.fillText('RETRO TURBO RACING', 256, 106);
  } else {
    cv.width = 512;
    cv.height = 256;
    // grafiti con spray: manchas sueltas, letras gruesas y chorreado
    let semilla = 99;
    const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
    c.fillStyle = 'rgba(255,61,240,0.35)';
    for (let i = 0; i < 900; i++) {
      const a = azar() * Math.PI * 2;
      const d = 90 + azar() * 160;
      c.fillRect(256 + Math.cos(a) * d * 1.6 * azar(), 128 + Math.sin(a) * d * 0.55 * azar(), 2, 2);
    }
    letrasRetro(c, MARCA, 256, 120, 118, ['#3df2ff', '#3df2ff', '#ff3df0', '#ffd23f'], '#ffffff', 'rgba(20,10,40,0.85)');
    c.fillStyle = '#ff3df0';
    for (let i = 0; i < 9; i++) {
      const x = 80 + azar() * 350;
      c.fillRect(x, 160, 4, 20 + azar() * 50);
      c.beginPath();
      c.arc(x + 2, 180 + azar() * 40, 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function texturaMarca(v: Variante): THREE.CanvasTexture {
  if (!cache.has(v)) cache.set(v, crear(v));
  return cache.get(v)!;
}

let matEmblema: THREE.MeshLambertMaterial | null = null;
export function materialEmblema() {
  matEmblema ??= new THREE.MeshLambertMaterial({ map: texturaMarca('emblema'), transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
  return matEmblema;
}

let matAuto: THREE.MeshLambertMaterial | null = null;
export function materialMarcaAuto() {
  matAuto ??= new THREE.MeshLambertMaterial({ map: texturaMarca('auto'), transparent: true, alphaTest: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
  return matAuto;
}

// ---------- calcomanías (stickers) para personalizar los autos ----------
export const CALCOS = [
  { id: 'ninguna', nombre: 'Sin calcomanías' },
  { id: 'llamas', nombre: 'Llamas en el capó' },
  { id: 'alas', nombre: 'Alas' },
  { id: 'fuegoAlas', nombre: 'Llamas y alas' },
  { id: 'rayos', nombre: 'Rayos' },
  { id: 'numero', nombre: 'Número de carrera' },
  { id: 'estrellas', nombre: 'Estrellas' },
];
export const calcoPorId = (id: string) => CALCOS.find((c) => c.id === id) ?? CALCOS[0];

type Pieza = 'llamas' | 'alas' | 'ala' | 'rayo' | 'numero' | 'estrella';

function pintarPieza(p: Pieza): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d')!;
  const contorno = (cb: () => void, borde: string, ancho: number, relleno: string) => {
    c.beginPath();
    cb();
    c.lineJoin = 'round';
    c.lineWidth = ancho;
    c.strokeStyle = borde;
    c.stroke();
    c.fillStyle = relleno;
    c.fill();
  };
  if (p === 'llamas') {
    // llamas tipo hot rod: nacen arriba (frente del capó) y las lenguas van hacia atrás
    cv.width = 256;
    cv.height = 256;
    const lenguas = [0.55, 0.85, 0.65, 1, 0.7, 0.9, 0.6];
    const capa = (escala: number, color: string, borde: string, ancho: number) =>
      contorno(() => {
        c.moveTo(8, 0);
        lenguas.forEach((l, i) => {
          const x0 = 8 + (i * 240) / lenguas.length;
          const x1 = 8 + ((i + 1) * 240) / lenguas.length;
          const punta = 30 + l * 210 * escala;
          c.quadraticCurveTo(x0 + (x1 - x0) * 0.1, punta * 0.7, x0 + (x1 - x0) * 0.35, punta);
          c.quadraticCurveTo(x0 + (x1 - x0) * 0.75, punta * 0.55, x1, 28 * escala);
        });
        c.lineTo(248, 0);
        c.closePath();
      }, borde, ancho, color);
    capa(1, '#e8483b', '#14121e', 8);
    capa(0.72, '#ff8a1a', '#ff8a1a', 1);
    capa(0.42, '#ffd23f', '#ffd23f', 1);
  } else if (p === 'alas') {
    // par de alas abiertas para el techo
    cv.width = 256;
    cv.height = 128;
    for (const lado of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const largo = 110 - k * 16;
        const y = 34 + k * 14;
        contorno(() => {
          c.moveTo(128 + lado * 14, y);
          c.lineTo(128 + lado * (14 + largo), y - 18 + k * 3);
          c.lineTo(128 + lado * (14 + largo * 0.8), y + 10);
          c.lineTo(128 + lado * 14, y + 12);
          c.closePath();
        }, '#14121e', 5, k % 2 ? '#f2f2f2' : '#ffd23f');
      }
    }
    contorno(() => c.arc(128, 62, 20, 0, Math.PI * 2), '#14121e', 5, '#3df2ff');
  } else if (p === 'ala') {
    // una sola ala para el costado: la base va adelante (derecha de la imagen)
    cv.width = 256;
    cv.height = 128;
    for (let k = 0; k < 5; k++) {
      const largo = 200 - k * 30;
      const y = 22 + k * 18;
      contorno(() => {
        c.moveTo(248, y + 6);
        c.lineTo(248 - largo, y - 6 + k * 2);
        c.lineTo(248 - largo * 0.85, y + 14);
        c.lineTo(248, y + 18);
        c.closePath();
      }, '#14121e', 5, k % 2 ? '#f2f2f2' : '#ffd23f');
    }
  } else if (p === 'rayo') {
    cv.width = 512;
    cv.height = 64;
    contorno(() => {
      const pts = [[0, 30], [110, 22], [100, 34], [230, 18], [215, 36], [360, 14], [345, 34], [512, 26], [512, 40], [330, 46], [345, 30], [200, 50], [212, 34], [90, 48], [100, 36], [0, 42]];
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    }, '#14121e', 6, '#ffd23f');
  } else if (p === 'numero') {
    cv.width = 128;
    cv.height = 128;
    contorno(() => c.arc(64, 64, 56, 0, Math.PI * 2), '#e8483b', 10, '#f2f2f2');
    c.font = '58px Bungee';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#14121e';
    c.fillText('27', 64, 68);
  } else {
    cv.width = 128;
    cv.height = 128;
    contorno(() => {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 24 : 58;
        const x = 64 + Math.cos(a) * r;
        const y = 66 + Math.sin(a) * r;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
    }, '#14121e', 7, '#ffd23f');
  }
  return cv;
}

const matsCalco = new Map<Pieza, THREE.MeshLambertMaterial>();
export function materialCalco(p: Pieza): THREE.MeshLambertMaterial {
  if (!matsCalco.has(p)) {
    const t = new THREE.CanvasTexture(pintarPieza(p));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    matsCalco.set(p, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
  }
  return matsCalco.get(p)!;
}

// Qué va en cada lugar del auto según el paquete elegido.
export function piezasDe(id: string): { capo?: Pieza; techo?: Pieza; ladoAtras?: Pieza; ladoFrente?: Pieza; ladoLargo?: Pieza } {
  switch (id) {
    case 'llamas': return { capo: 'llamas' };
    case 'alas': return { techo: 'alas', ladoAtras: 'ala' };
    case 'fuegoAlas': return { capo: 'llamas', techo: 'alas', ladoAtras: 'ala' };
    case 'rayos': return { ladoLargo: 'rayo' };
    case 'numero': return { techo: 'numero', ladoFrente: 'numero' };
    case 'estrellas': return { techo: 'estrella', ladoAtras: 'estrella' };
    default: return {};
  }
}
