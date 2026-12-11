import { CIRCUITOS, type DefCircuito } from './config/circuitos';
import { VEHICULOS } from './config/vehiculos';
import { NOMBRES_RIVALES } from './config/pilotos';
import type { Modo, Resultado } from './juego/carrera';
import { Escaparate } from './mundo/escaparate';
import { RESOLUCIONES, progreso } from './nucleo/progreso';
import { motor } from './nucleo/motor3d';
import { audio } from './nucleo/audio';
import type { EleccionClima } from './config/clima';

export interface Campeonato {
  ids: string[];
  indice: number;
  puntos: Record<string, number>;
  parrilla: { nombre: string; vehiculo: string; color: number }[];
}

// Lo que el jugador va eligiendo entre pantallas.
export const flujo = {
  modo: 'rapida' as Modo,
  circuito: CIRCUITOS[0] as DefCircuito,
  campeonato: null as Campeonato | null,
  ultimoResultado: null as Resultado | null,
  clima: 'azar' as EleccionClima,
};

let vitrinaUnica: Escaparate | null = null;
export function vitrina(): Escaparate {
  if (!vitrinaUnica) vitrinaUnica = new Escaparate();
  return vitrinaUnica;
}

export function nuevoCampeonato(rivales: number): Campeonato {
  const nombres = [...NOMBRES_RIVALES].sort(() => Math.random() - 0.5);
  const parrilla = Array.from({ length: Math.min(15, rivales) }, (_, k) => {
    const v = VEHICULOS[Math.floor(Math.random() * VEHICULOS.length)];
    return { nombre: nombres[k], vehiculo: v.id, color: v.color };
  });
  return { ids: CIRCUITOS.slice(0, 4).map((c) => c.id), indice: 0, puntos: {}, parrilla };
}

export function aplicarAjustes() {
  const a = progreso.ajustes;
  const r = RESOLUCIONES[a.resolucion] ?? RESOLUCIONES[1];
  motor.resolucion(r.w, r.h);
  // en resoluciones bajas se ven los pixeles a propósito; en las altas se suaviza
  const lienzo = document.getElementById('lienzo3d');
  if (lienzo) lienzo.style.imageRendering = r.w <= 426 ? 'pixelated' : 'auto';
  const crt = document.getElementById('crt');
  if (crt) crt.style.display = a.crt ? 'block' : 'none';
  audio.volMusica = a.musica / 10;
  audio.volEfectos = a.efectos / 10;
  audio.aplicarVolumen();
}

export function descargar(nombre: string, datos: string | HTMLCanvasElement) {
  const a = document.createElement('a');
  a.download = nombre;
  if (typeof datos === 'string') {
    a.href = URL.createObjectURL(new Blob([datos], { type: 'application/json' }));
  } else a.href = datos.toDataURL('image/png');
  a.click();
  setTimeout(() => {
    if (typeof datos === 'string') URL.revokeObjectURL(a.href);
  }, 2000);
}
