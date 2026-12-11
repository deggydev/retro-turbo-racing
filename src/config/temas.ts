export type TipoDecor =
  | 'casa' | 'edificio' | 'arbol' | 'pino' | 'pinoNieve' | 'palmera' | 'cactus' | 'roca' | 'rocaGrande'
  | 'arbusto' | 'farol' | 'templo' | 'columna' | 'torreNeon' | 'asteroide' | 'cristal' | 'faro' | 'sombrilla';

export type TipoObstaculo =
  | 'cono' | 'barril' | 'caja' | 'roca' | 'aceite' | 'trampa' | 'bloque' | 'hielo' | 'rampa' | 'rampaLado';

import type { TipoClima } from './clima';

export type TipoTrafico = 'auto' | 'patrulla' | 'camion';

export interface Tema {
  id: string;
  cielo: number;
  niebla: number;
  nieblaCerca: number;
  nieblaLejos: number;
  exterior: number | null; // plano lejano (pasto, mar, arena); null = vacío del espacio
  suelo: number;
  suelo2: number;
  asfalto: number;
  linea: number;
  borde: [number, number];
  muro: number;
  neon?: number; // línea brillante sobre el muro
  agua: number;
  luzAmbiente: number;
  intAmbiente: number;
  luzSol: number;
  intSol: number;
  agarre: number;
  decor: Partial<Record<TipoDecor, number>>;
  obstaculos: Partial<Record<TipoObstaculo, number>>;
  trafico: Partial<Record<TipoTrafico, number>>;
  cantidadTrafico: number;
  estrellas?: boolean;
  sol?: number; // disco de sol o luna
  clima?: 'nieve' | 'arena';
  viento?: boolean;
  espacio?: boolean;
  noche?: boolean;
  climas?: Partial<Record<TipoClima, number>>; // climas posibles y su probabilidad
  // los pone aplicarClima:
  climaActual?: TipoClima;
  nubes?: number;
  colorNube?: number;
  lluvia?: number; // 1 lluvia, 2 tormenta
  relampagos?: boolean;
  charcos?: boolean;
  intensidadParticulas?: number;
}

export const TEMAS: Record<string, Tema> = {
  barrio: {
    id: 'barrio', cielo: 0x8fd3ff, niebla: 0x9fd8ff, nieblaCerca: 70, nieblaLejos: 360,
    exterior: 0x5aa04a, suelo: 0x5aa04a, suelo2: 0x4f9442, asfalto: 0x464950, linea: 0xf2f2f2,
    borde: [0xd94141, 0xf2f2f2], muro: 0xd0ccc4, agua: 0x2f7fc0,
    luzAmbiente: 0xdfefff, intAmbiente: 1.5, luzSol: 0xfff2d8, intSol: 2.6, agarre: 1,
    decor: { casa: 5, arbol: 4, palmera: 2, arbusto: 2, farol: 1 },
    climas: { soleado: 3, nublado: 2, lluvia: 2, tormenta: 1, neblina: 1 },
    obstaculos: { cono: 3, caja: 2, barril: 1, aceite: 1, rampa: 1, rampaLado: 1 },
    trafico: { auto: 4, patrulla: 2, camion: 1 }, cantidadTrafico: 6, sol: 0xfff6c8,
  },
  neon: {
    id: 'neon', cielo: 0x0b0820, niebla: 0x150c30, nieblaCerca: 40, nieblaLejos: 300,
    exterior: 0x15131f, suelo: 0x1a1726, suelo2: 0x15131f, asfalto: 0x25222e, linea: 0x3df2ff,
    borde: [0xff3df0, 0x25222e], muro: 0x2c2642, neon: 0xff3df0, agua: 0x1b2a6b,
    luzAmbiente: 0x8a7aff, intAmbiente: 1.1, luzSol: 0x9a8cff, intSol: 0.9, agarre: 1,
    decor: { edificio: 7, torreNeon: 2, farol: 2, palmera: 0.6 },
    climas: { soleado: 2, lluvia: 3, tormenta: 1, neblina: 1 },
    obstaculos: { cono: 2, barril: 2, bloque: 2, trampa: 1, aceite: 1, rampa: 1, rampaLado: 1 },
    trafico: { auto: 3, patrulla: 3 }, cantidadTrafico: 6, estrellas: true, sol: 0xe8e6ff, noche: true,
  },
  desierto: {
    id: 'desierto', cielo: 0xf0c27a, niebla: 0xe6b574, nieblaCerca: 40, nieblaLejos: 280,
    exterior: 0xe2c084, suelo: 0xe2c084, suelo2: 0xd6b274, asfalto: 0x5d5249, linea: 0xffe08a,
    borde: [0xc0502a, 0xf2e2c0], muro: 0xb5784a, agua: 0x3f8fb0,
    luzAmbiente: 0xffe6c0, intAmbiente: 1.4, luzSol: 0xfff0d0, intSol: 2.8, agarre: 0.93,
    decor: { cactus: 4, rocaGrande: 3, roca: 3, palmera: 0.8 },
    climas: { soleado: 4, nublado: 1, tormenta: 2 },
    obstaculos: { roca: 3, barril: 2, caja: 1, rampa: 2, rampaLado: 1 },
    trafico: { camion: 2, auto: 1 }, cantidadTrafico: 3, clima: 'arena', viento: true, sol: 0xfff2c0,
  },
  montana: {
    id: 'montana', cielo: 0xcfe3f2, niebla: 0xdce8f3, nieblaCerca: 30, nieblaLejos: 250,
    exterior: 0xf2f6fa, suelo: 0xf2f6fa, suelo2: 0xe3ebf3, asfalto: 0x5a6170, linea: 0xffffff,
    borde: [0x2f6fd0, 0xffffff], muro: 0x9fb3c8, agua: 0x6fb6e0,
    luzAmbiente: 0xe6f0ff, intAmbiente: 1.6, luzSol: 0xffffff, intSol: 2.2, agarre: 0.86,
    decor: { pinoNieve: 6, rocaGrande: 2, roca: 1 },
    climas: { soleado: 2, nublado: 2, lluvia: 2, tormenta: 1, neblina: 1 },
    obstaculos: { hielo: 4, roca: 2, cono: 1, barril: 1, rampa: 1 },
    trafico: { auto: 1 }, cantidadTrafico: 2, clima: 'nieve',
  },
  selva: {
    id: 'selva', cielo: 0x9ad6b0, niebla: 0x80c098, nieblaCerca: 30, nieblaLejos: 240,
    exterior: 0x2f7a35, suelo: 0x2f7a35, suelo2: 0x296d2f, asfalto: 0x6b5a45, linea: 0xe8d9a0,
    borde: [0xc9a227, 0x4a3b2a], muro: 0x8a7a5a, agua: 0x2f8f8a,
    luzAmbiente: 0xe0ffe8, intAmbiente: 1.4, luzSol: 0xfff6d8, intSol: 2.3, agarre: 0.95,
    decor: { arbol: 4, palmera: 3, templo: 2, columna: 2, arbusto: 3 },
    climas: { soleado: 1, nublado: 2, lluvia: 3, tormenta: 2, neblina: 2 },
    obstaculos: { caja: 2, roca: 2, trampa: 2, aceite: 1, rampa: 2, rampaLado: 1 },
    trafico: { camion: 1 }, cantidadTrafico: 2,
  },
  costa: {
    id: 'costa', cielo: 0xff9a5c, niebla: 0xff9070, nieblaCerca: 60, nieblaLejos: 380,
    exterior: 0x2a6fb0, suelo: 0xe9d39a, suelo2: 0xe0c98c, asfalto: 0x4a4650, linea: 0xfff1c0,
    borde: [0xff5a3c, 0xfff1c0], muro: 0xf2e6d0, agua: 0x2a6fb0,
    luzAmbiente: 0xffd0b0, intAmbiente: 1.4, luzSol: 0xffb070, intSol: 2.4, agarre: 1,
    decor: { palmera: 6, casa: 2, sombrilla: 2, roca: 1, faro: 0.15 },
    climas: { soleado: 4, nublado: 2, lluvia: 1, tormenta: 1, neblina: 1 },
    obstaculos: { cono: 2, aceite: 1, barril: 1, rampa: 2, rampaLado: 2, caja: 1 },
    trafico: { auto: 3, camion: 1, patrulla: 1 }, cantidadTrafico: 5, sol: 0xffd27a,
  },
  cosmos: {
    id: 'cosmos', cielo: 0x05030f, niebla: 0x0a0620, nieblaCerca: 80, nieblaLejos: 420,
    exterior: null, suelo: 0x1a1430, suelo2: 0x1a1430, asfalto: 0x1b1533, linea: 0x7cf7ff,
    borde: [0x7cf7ff, 0xff4fd8], muro: 0x2a2050, neon: 0x7cf7ff, agua: 0x000000,
    luzAmbiente: 0xb0a0ff, intAmbiente: 1.3, luzSol: 0xc8c0ff, intSol: 1.4, agarre: 1.05,
    decor: { asteroide: 4, cristal: 3, torreNeon: 1 },
    obstaculos: { bloque: 3, trampa: 2, rampa: 2, rampaLado: 1, barril: 1 },
    trafico: {}, cantidadTrafico: 0, estrellas: true, espacio: true, noche: true,
  },
};
