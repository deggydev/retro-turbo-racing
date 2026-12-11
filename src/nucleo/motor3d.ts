import * as THREE from 'three';

// Un solo renderizador WebGL para todo el juego. Phaser dibuja la interfaz en un canvas 2D encima.
export class Motor3D {
  renderer: THREE.WebGLRenderer;
  escena: THREE.Scene | null = null;
  camara: THREE.Camera | null = null;
  w = 426;
  h = 240;
  private objetivo: THREE.WebGLRenderTarget | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x14161a, 1);
  }

  resolucion(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
  }

  usar(escena: THREE.Scene | null, camara: THREE.Camera | null) {
    this.escena = escena;
    this.camara = camara;
  }

  render() {
    if (this.escena && this.camara) this.renderer.render(this.escena, this.camara);
    else this.renderer.clear();
  }

  // Renderiza a una textura pequeña y devuelve los píxeles (para la hoja de sprites).
  capturar(escena: THREE.Scene, camara: THREE.Camera, w: number, h: number): ImageData {
    if (!this.objetivo || this.objetivo.width !== w || this.objetivo.height !== h) {
      this.objetivo?.dispose();
      this.objetivo = new THREE.WebGLRenderTarget(w, h, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    }
    const fondo = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setRenderTarget(this.objetivo);
    this.renderer.clear();
    this.renderer.render(escena, camara);
    const px = new Uint8Array(w * h * 4);
    this.renderer.readRenderTargetPixels(this.objetivo, 0, 0, w, h, px);
    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(0x14161a, fondo);
    // WebGL lee de abajo hacia arriba: se voltea
    const img = new ImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return img;
  }
}

export let motor: Motor3D;
export function crearMotor(canvas: HTMLCanvasElement) {
  motor = new Motor3D(canvas);
  return motor;
}

// Texturas pixeladas hechas en un canvas.
export function texturaPixel(w: number, h: number, dibujar: (c: CanvasRenderingContext2D) => void, repetir = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  dibujar(c);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

export function variar(n: number, k: number): string {
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + k));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + k));
  const b = Math.max(0, Math.min(255, (n & 255) + k));
  return `rgb(${r},${g},${b})`;
}

// Materiales y geometrías compartidas.
const mats = new Map<string, THREE.Material>();
export function matSolido(color: number): THREE.MeshLambertMaterial {
  const k = 'l' + color;
  if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  return mats.get(k) as THREE.MeshLambertMaterial;
}
export function matBrillo(color: number): THREE.MeshBasicMaterial {
  const k = 'b' + color;
  if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color }));
  return mats.get(k) as THREE.MeshBasicMaterial;
}
export const GEO_CAJA = new THREE.BoxGeometry(1, 1, 1);
export function caja(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(GEO_CAJA, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
}
