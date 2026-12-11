// Generador pseudoaleatorio con semilla (mulberry32): mismo número, mismo circuito.
export class Azar {
  private s: number;
  constructor(semilla: number) {
    this.s = semilla >>> 0 || 1;
  }
  sig(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  rango(a: number, b: number): number {
    return a + (b - a) * this.sig();
  }
  entero(a: number, b: number): number {
    return Math.floor(this.rango(a, b + 1));
  }
  elegir<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.sig() * lista.length)];
  }
  ponderado(pesos: Record<string, number>): string {
    let total = 0;
    for (const k in pesos) total += pesos[k];
    let r = this.sig() * total;
    for (const k in pesos) {
      r -= pesos[k];
      if (r <= 0) return k;
    }
    return Object.keys(pesos)[0];
  }
}

export function semillaDeTexto(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const limitar = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;
export const suave = (actual: number, meta: number, rapidez: number, dt: number) =>
  actual + (meta - actual) * (1 - Math.exp(-rapidez * dt));
export const modulo = (a: number, n: number) => ((a % n) + n) % n;
