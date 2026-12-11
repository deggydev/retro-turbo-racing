export interface DefCircuito {
  id: string;
  nombre: string;
  tema: string;
  semilla: number;
  puntos: number; // puntos de control de la curva Catmull-Rom
  radio: number;
  variacion: number;
  altura: number; // desnivel máximo (pendientes)
  ancho: number; // ancho de pista (3 carriles)
  vueltas: number;
  dificultad: number; // 1 a 5
  puentes: number;
  tuneles: number;
  impulsos: number; // zonas de aceleración
  condiciones: string;
  descripcion: string;
}

export const CIRCUITOS: DefCircuito[] = [
  {
    id: 'barrio', nombre: 'Barrio Sol', tema: 'barrio', semilla: 101, puntos: 10, radio: 250, variacion: 0.22,
    altura: 6, ancho: 20, vueltas: 3, dificultad: 1, puentes: 1, tuneles: 0, impulsos: 3,
    condiciones: 'Agarre normal. Patrulleros en la pista.',
    descripcion: 'Casas, árboles y un río con puente. Ideal para aprender.',
  },
  {
    id: 'neon', nombre: 'Neon City', tema: 'neon', semilla: 207, puntos: 12, radio: 290, variacion: 0.32,
    altura: 10, ancho: 20, vueltas: 3, dificultad: 2, puentes: 1, tuneles: 1, impulsos: 4,
    condiciones: 'Noche cerrada. Bloques móviles y patrullas.',
    descripcion: 'Ciudad nocturna con edificios iluminados y torres de neón.',
  },
  {
    id: 'costa', nombre: 'Sunset Coast', tema: 'costa', semilla: 631, puntos: 10, radio: 340, variacion: 0.26,
    altura: 8, ancho: 21, vueltas: 3, dificultad: 2, puentes: 1, tuneles: 0, impulsos: 4,
    condiciones: 'Rectas largas. Rampas para ir en dos ruedas.',
    descripcion: 'Carretera junto al mar durante el atardecer.',
  },
  {
    id: 'desierto', nombre: 'Desert Storm', tema: 'desierto', semilla: 313, puntos: 11, radio: 320, variacion: 0.3,
    altura: 14, ancho: 21, vueltas: 3, dificultad: 3, puentes: 0, tuneles: 1, impulsos: 3,
    condiciones: 'Tormentas de arena, ráfagas de viento y rocas que caen.',
    descripcion: 'Desierto con cañones de roca y poca visibilidad.',
  },
  {
    id: 'selva', nombre: 'Jungle Ruins', tema: 'selva', semilla: 521, puntos: 12, radio: 280, variacion: 0.36,
    altura: 12, ancho: 19, vueltas: 3, dificultad: 3, puentes: 2, tuneles: 1, impulsos: 3,
    condiciones: 'Pista de tierra, trampas mecánicas y puentes.',
    descripcion: 'Vegetación espesa, templos antiguos y ríos.',
  },
  {
    id: 'montana', nombre: 'Frozen Mountain', tema: 'montana', semilla: 419, puntos: 13, radio: 290, variacion: 0.38,
    altura: 24, ancho: 19, vueltas: 3, dificultad: 4, puentes: 1, tuneles: 2, impulsos: 3,
    condiciones: 'Hielo resbaladizo, pendientes fuertes y túneles.',
    descripcion: 'Montañas nevadas con poco agarre.',
  },
  {
    id: 'cosmos', nombre: 'Cosmic Highway', tema: 'cosmos', semilla: 743, puntos: 14, radio: 320, variacion: 0.42,
    altura: 28, ancho: 19, vueltas: 3, dificultad: 5, puentes: 0, tuneles: 2, impulsos: 6,
    condiciones: 'Pista flotante con desniveles extremos.',
    descripcion: 'Autopista futurista en el espacio.',
  },
];

export function circuitoPorId(id: string): DefCircuito {
  return CIRCUITOS.find((c) => c.id === id) ?? CIRCUITOS[0];
}

// Circuito nuevo a partir de una semilla: tema y forma salen de la misma semilla.
export function circuitoDeSemilla(semilla: number, tema?: string): DefCircuito {
  const temas = ['barrio', 'neon', 'costa', 'desierto', 'selva', 'montana', 'cosmos'];
  const r = (n: number) => ((Math.sin(semilla * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  const t = tema ?? temas[Math.floor(r(1) * temas.length)];
  return {
    id: `semilla-${semilla}`, nombre: `Semilla ${semilla}`, tema: t, semilla,
    puntos: 9 + Math.floor(r(2) * 6), radio: 250 + Math.floor(r(3) * 110), variacion: 0.2 + r(4) * 0.25,
    altura: 4 + Math.floor(r(5) * 22), ancho: 19 + Math.floor(r(6) * 3), vueltas: 3,
    dificultad: 1 + Math.floor(r(7) * 5), puentes: Math.floor(r(8) * 3), tuneles: Math.floor(r(9) * 3),
    impulsos: 3 + Math.floor(r(10) * 3), condiciones: 'Generado por semilla.',
    descripcion: 'Circuito procedural reproducible.',
  };
}
