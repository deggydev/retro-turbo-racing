export interface Personalidad {
  nombre: string;
  agresividad: number; // busca contacto y bloquea
  riesgo: number; // toma curvas más rápido
  derrapes: number; // usa derrape en curvas para ganar turbo
  velocidad: number; // factor de velocidad punta
  defensa: number; // tapa el carril del que viene atrás
  oportunismo: number; // aprovecha poderes y huecos
  errores: number; // probabilidad de equivocarse
  cambioCarril: number;
}

export const PERSONALIDADES: Personalidad[] = [
  { nombre: 'Agresivo', agresividad: 0.9, riesgo: 0.8, derrapes: 0.4, velocidad: 0.97, defensa: 0.3, oportunismo: 0.6, errores: 0.35, cambioCarril: 0.8 },
  { nombre: 'Conservador', agresividad: 0.1, riesgo: 0.2, derrapes: 0.2, velocidad: 0.93, defensa: 0.4, oportunismo: 0.2, errores: 0.1, cambioCarril: 0.3 },
  { nombre: 'Derrapero', agresividad: 0.4, riesgo: 0.6, derrapes: 1, velocidad: 0.95, defensa: 0.3, oportunismo: 0.4, errores: 0.25, cambioCarril: 0.5 },
  { nombre: 'Velocista', agresividad: 0.3, riesgo: 0.7, derrapes: 0.2, velocidad: 1, defensa: 0.2, oportunismo: 0.3, errores: 0.3, cambioCarril: 0.4 },
  { nombre: 'Defensivo', agresividad: 0.3, riesgo: 0.4, derrapes: 0.3, velocidad: 0.95, defensa: 1, oportunismo: 0.3, errores: 0.15, cambioCarril: 0.6 },
  { nombre: 'Oportunista', agresividad: 0.5, riesgo: 0.6, derrapes: 0.4, velocidad: 0.96, defensa: 0.3, oportunismo: 1, errores: 0.25, cambioCarril: 0.7 },
  { nombre: 'Equilibrado', agresividad: 0.4, riesgo: 0.5, derrapes: 0.5, velocidad: 0.96, defensa: 0.5, oportunismo: 0.5, errores: 0.2, cambioCarril: 0.5 },
];

export const NOMBRES_RIVALES = [
  'Turbo Tito', 'La Flaca', 'Chamo Veloz', 'Doña Rueda', 'El Profe', 'Rayo Rojas', 'Mecha', 'Tuerca',
  'Nitro Nina', 'Pistón', 'Caramelo', 'Bólido', 'Sombra', 'Cometa', 'Colocho',
];
