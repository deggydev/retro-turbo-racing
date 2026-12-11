import { VEHICULOS } from '../config/vehiculos';

export interface Ajustes {
  resolucion: number; // índice en RESOLUCIONES
  crt: boolean;
  sombras: boolean;
  niebla: boolean;
  distancia: number; // 0 corta, 1 media, 2 larga
  rivales: number; // 0 a 15
  vueltas: number;
  musica: number; // 0 a 10
  efectos: number; // 0 a 10
  tactil: 'auto' | 'si' | 'no';
  sensibilidad: number; // 0 a 10, dirección
  version?: number;
}

export const RESOLUCIONES = [
  { nombre: '320x180', w: 320, h: 180 },
  { nombre: '426x240', w: 426, h: 240 },
  { nombre: '640x360', w: 640, h: 360 },
  { nombre: '854x480', w: 854, h: 480 },
  { nombre: '1280x720', w: 1280, h: 720 },
];

export interface DatosVehiculo { evo: number; victorias: number; color: number; skin: string; calco: string }
export interface RecordCircuito { vuelta?: number; carrera?: number }
export interface Fantasma { tiempo: number; muestras: number[] } // x, y, z, yaw cada 0.1 s

export interface Datos {
  version: 1;
  monedas: number;
  xp: number;
  vehiculoActual: string;
  skins: string[]; // estilos comprados (sirven para todos los vehículos)
  vehiculos: Record<string, DatosVehiculo>;
  circuitosPodio: string[];
  circuitosCorridos: string[];
  records: Record<string, RecordCircuito>;
  fantasmas: Record<string, Fantasma>;
  logros: string[];
  estad: { carreras: number; victorias: number; miniturbos: number; poderes: number; velMax: number; supervivencia: number; campeonatos: number };
  ajustes: Ajustes;
}

export const LOGROS = [
  { id: 'primera', nombre: 'Primera victoria', desc: 'Gana una carrera.' },
  { id: 'podio5', nombre: 'Siempre en el podio', desc: 'Termina 5 carreras entre los 3 primeros.' },
  { id: 'derrapero', nombre: 'Rey del derrape', desc: 'Consigue 50 mini turbos derrapando.' },
  { id: 'monedas', nombre: 'Alcancía llena', desc: 'Junta 1000 monedas en total.' },
  { id: 'intocable', nombre: 'Intocable', desc: 'Gana sin perder resistencia.' },
  { id: 'fantasma', nombre: 'Más rápido que tu sombra', desc: 'Mejora tu vuelta en contrarreloj.' },
  { id: 'campeon', nombre: 'Campeón', desc: 'Gana un campeonato.' },
  { id: 'evolucion', nombre: 'Evolución máxima', desc: 'Lleva un vehículo a nivel 3.' },
  { id: 'trotamundos', nombre: 'Trotamundos', desc: 'Corre en todos los circuitos.' },
  { id: 'velocidad', nombre: 'Velocidad luz', desc: 'Supera los 300 km/h.' },
  { id: 'superviviente', nombre: 'Superviviente', desc: 'Aguanta 5 vueltas en supervivencia.' },
  { id: 'poderoso', nombre: 'Poderoso', desc: 'Usa 100 poderes.' },
];

const CLAVE = 'retroTurboRacing.v1';

function nuevo(): Datos {
  const vehiculos: Record<string, DatosVehiculo> = {};
  for (const v of VEHICULOS) vehiculos[v.id] = { evo: 1, victorias: 0, color: v.color, skin: 'liso', calco: 'llamas' };
  return {
    version: 1, monedas: 0, xp: 0, vehiculoActual: VEHICULOS[0].id, vehiculos, skins: ['liso', 'franjas'],
    circuitosPodio: [], circuitosCorridos: [], records: {}, fantasmas: {}, logros: [],
    estad: { carreras: 0, victorias: 0, miniturbos: 0, poderes: 0, velMax: 0, supervivencia: 0, campeonatos: 0 },
    ajustes: { resolucion: 3, crt: true, sombras: true, niebla: true, distancia: 1, rivales: 7, vueltas: 3, musica: 6, efectos: 8, tactil: 'auto', sensibilidad: 5, version: 2 },
  };
}

function cargar(): Datos {
  try {
    const t = localStorage.getItem(CLAVE);
    if (!t) return nuevo();
    const d = JSON.parse(t) as Datos;
    const base = nuevo();
    // completa campos que falten si la versión guardada es más vieja
    const aj = { ...base.ajustes, ...d.ajustes };
    // ajustes viejos: subir la resolución para que se vea menos pixelado
    if (!aj.version || aj.version < 2) {
      aj.resolucion = 3;
      aj.version = 2;
    }
    return { ...base, ...d, ajustes: aj, estad: { ...base.estad, ...d.estad }, vehiculos: Object.fromEntries(Object.entries(base.vehiculos).map(([k, v]) => [k, { ...v, ...d.vehiculos?.[k] }])), skins: d.skins ?? base.skins };
  } catch {
    return nuevo();
  }
}

export const progreso: Datos = cargar();

export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(progreso));
  } catch {
    // sin espacio: se pierde el fantasma más viejo
    const ids = Object.keys(progreso.fantasmas);
    if (ids.length) {
      delete progreso.fantasmas[ids[0]];
      guardar();
    }
  }
}

export const nivelDeXp = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 120));
export const xpDeNivel = (n: number) => (n - 1) * (n - 1) * 120;
export const nivelActual = () => nivelDeXp(progreso.xp);

export const vehiculoDesbloqueado = (id: string) =>
  nivelActual() >= (VEHICULOS.find((v) => v.id === id)?.nivelRequerido ?? 99);

// Todos los circuitos están abiertos; el podio solo deja una medalla.
export function circuitoDesbloqueado(_id: string): boolean {
  return true;
}

export function darLogro(id: string): boolean {
  if (progreso.logros.includes(id)) return false;
  progreso.logros.push(id);
  return true;
}
