export type TipoVehiculo =
  | 'deportivo' | 'clasico' | 'buggy' | 'kart' | 'futurista' | 'todoterreno' | 'compacto' | 'prototipo';

export interface Stats {
  acel: number; velMax: number; frenado: number; peso: number;
  agarre: number; manejo: number; resistencia: number; turbo: number;
}

export interface DefVehiculo {
  id: string;
  nombre: string;
  tipo: TipoVehiculo;
  descripcion: string;
  color: number;
  color2: number;
  stats: Stats; // escala 1 a 10
  nivelRequerido: number;
}

export const NOMBRES_STATS: Record<keyof Stats, string> = {
  acel: 'Aceleración', velMax: 'Vel. máxima', frenado: 'Frenado', peso: 'Peso',
  agarre: 'Agarre', manejo: 'Manejo', resistencia: 'Resistencia', turbo: 'Turbo',
};

export const VEHICULOS: DefVehiculo[] = [
  { id: 'pulga', nombre: 'Pulga', tipo: 'compacto', descripcion: 'Compacto ágil, acelera rapidito.', color: 0xf2c230, color2: 0x2b2b33,
    stats: { acel: 8, velMax: 4, frenado: 7, peso: 3, agarre: 7, manejo: 8, resistencia: 4, turbo: 5 }, nivelRequerido: 1 },
  { id: 'abuelo', nombre: 'Abuelo 59', tipo: 'clasico', descripcion: 'Clásico pesado que aguanta todo.', color: 0x3fb6a8, color2: 0xf4efe2,
    stats: { acel: 5, velMax: 6, frenado: 5, peso: 8, agarre: 5, manejo: 4, resistencia: 9, turbo: 4 }, nivelRequerido: 1 },
  { id: 'chispa', nombre: 'Chispa', tipo: 'kart', descripcion: 'Kart liviano: dobla como ninguno.', color: 0xe8483b, color2: 0xf2f2f2,
    stats: { acel: 9, velMax: 3, frenado: 7, peso: 2, agarre: 9, manejo: 9, resistencia: 3, turbo: 4 }, nivelRequerido: 1 },
  { id: 'polvorin', nombre: 'Polvorín', tipo: 'buggy', descripcion: 'Buggy todo terreno, rebota y sigue.', color: 0xf28c28, color2: 0x1d1d1d,
    stats: { acel: 7, velMax: 5, frenado: 5, peso: 5, agarre: 6, manejo: 7, resistencia: 6, turbo: 5 }, nivelRequerido: 2 },
  { id: 'relampago', nombre: 'Relámpago', tipo: 'deportivo', descripcion: 'Deportivo rápido y equilibrado.', color: 0x2f7de1, color2: 0xffffff,
    stats: { acel: 7, velMax: 8, frenado: 6, peso: 4, agarre: 6, manejo: 6, resistencia: 4, turbo: 5 }, nivelRequerido: 2 },
  { id: 'tanque', nombre: 'Tanque', tipo: 'todoterreno', descripcion: 'Camioneta: empuja a los demás.', color: 0x5a7a3a, color2: 0xe0d6b8,
    stats: { acel: 5, velMax: 5, frenado: 5, peso: 10, agarre: 5, manejo: 4, resistencia: 10, turbo: 3 }, nivelRequerido: 3 },
  { id: 'neonx', nombre: 'Neón X', tipo: 'futurista', descripcion: 'Futurista con turbo enorme.', color: 0x8e44ec, color2: 0x3df2ff,
    stats: { acel: 6, velMax: 8, frenado: 5, peso: 4, agarre: 5, manejo: 6, resistencia: 4, turbo: 8 }, nivelRequerido: 4 },
  { id: 'fenix', nombre: 'Fénix GT', tipo: 'prototipo', descripcion: 'Prototipo de competición, frágil pero veloz.', color: 0xd92b4a, color2: 0xffd23f,
    stats: { acel: 8, velMax: 9, frenado: 7, peso: 4, agarre: 7, manejo: 6, resistencia: 3, turbo: 4 }, nivelRequerido: 5 },
];

export const PALETA = [0xe8483b, 0xf28c28, 0xf2c230, 0x3ccf6e, 0x3fb6a8, 0x2f7de1, 0x8e44ec, 0xff3df0, 0xf2f2f2, 0x2b2b33];

export function vehiculoPorId(id: string): DefVehiculo {
  return VEHICULOS.find((v) => v.id === id) ?? VEHICULOS[0];
}

// Evolución: cada nivel suma un poquito a todo y agrega piezas visibles.
export function statsConEvolucion(s: Stats, evo: number): Stats {
  const b = (evo - 1) * 0.4;
  const r = { ...s };
  for (const k of Object.keys(r) as (keyof Stats)[]) if (k !== 'peso') r[k] = Math.min(11, r[k] + b);
  return r;
}

// Conversión de estadísticas (1-10) a valores físicos.
export interface Fisica {
  velMax: number; acel: number; frenado: number; masa: number; agarre: number;
  giro: number; vida: number; turbo: number; ancho: number; largo: number;
}
export function fisicaDe(s: Stats, tipo: TipoVehiculo): Fisica {
  const dims: Record<TipoVehiculo, [number, number]> = {
    deportivo: [2.0, 4.4], clasico: [2.0, 4.6], buggy: [2.1, 3.6], kart: [1.6, 2.6],
    futurista: [2.2, 4.6], todoterreno: [2.3, 4.6], compacto: [1.8, 3.4], prototipo: [2.2, 4.8],
  };
  return {
    velMax: 50 + s.velMax * 2.4,
    acel: 11 + s.acel * 1.7,
    frenado: 22 + s.frenado * 3,
    masa: 0.7 + s.peso * 0.09,
    agarre: 6 + s.agarre * 1.1,
    giro: 1.15 + s.manejo * 0.1,
    vida: 60 + s.resistencia * 12,
    turbo: 2 + s.turbo * 0.35,
    ancho: dims[tipo][0],
    largo: dims[tipo][1],
  };
}
