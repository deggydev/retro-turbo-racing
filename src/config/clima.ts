import type { Tema } from './temas';
import type { Azar } from '../nucleo/azar';

export type TipoClima = 'soleado' | 'nublado' | 'lluvia' | 'tormenta' | 'neblina';
export type EleccionClima = TipoClima | 'azar';

export const CLIMAS: TipoClima[] = ['soleado', 'nublado', 'lluvia', 'tormenta', 'neblina'];

export function nombreClima(c: EleccionClima, tema?: Tema): string {
  if (c === 'azar') return 'Cambiante';
  if (c === 'soleado') return tema?.noche ? 'Despejado' : 'Soleado';
  if (c === 'lluvia' && tema?.clima === 'nieve') return 'Nevada';
  if (c === 'tormenta' && tema?.clima === 'nieve') return 'Ventisca';
  if (c === 'tormenta' && tema?.clima === 'arena') return 'Tormenta de arena';
  return { nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta', neblina: 'Neblina' }[c];
}

export function avisoClima(c: TipoClima, tema: Tema): string {
  if (c === 'lluvia' || c === 'tormenta') return tema.clima ? 'Poca visibilidad y menos agarre' : 'Pista mojada: frena antes de las curvas';
  if (c === 'neblina') return 'Neblina: casi no se ve a lo lejos';
  if (c === 'nublado') return 'Cielo nublado';
  return '';
}

// Climas que tienen sentido en cada ambiente (con su probabilidad).
export function climasDe(tema: Tema): Partial<Record<TipoClima, number>> {
  if (tema.espacio) return { soleado: 1 };
  return tema.climas ?? { soleado: 3, nublado: 2, lluvia: 2, tormenta: 1, neblina: 1 };
}

export function sortearClima(tema: Tema, r: Azar): TipoClima {
  return r.ponderado(climasDe(tema) as Record<string, number>) as TipoClima;
}

function mezclar(a: number, b: number, t: number): number {
  const ca = [(a >> 16) & 255, (a >> 8) & 255, a & 255];
  const cb = [(b >> 16) & 255, (b >> 8) & 255, b & 255];
  const r = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return (r[0] << 16) | (r[1] << 8) | r[2];
}

// Devuelve una copia del ambiente con el clima aplicado (cielo, luz, niebla, agarre y lluvia).
export function aplicarClima(base: Tema, clima: TipoClima): Tema {
  const t: Tema = { ...base, obstaculos: { ...base.obstaculos }, climaActual: clima };
  const noche = !!base.noche;
  const k = noche ? 0.25 : 1; // de noche el cielo ya es oscuro
  t.nubes = noche || base.espacio ? 0 : 5;
  t.colorNube = 0xf4f6f8;
  if (!base.espacio && (clima === 'lluvia' || clima === 'tormenta' || clima === 'neblina')) t.estrellas = false;
  switch (clima) {
    case 'nublado':
      t.cielo = mezclar(base.cielo, 0x8a929c, 0.6 * k);
      t.niebla = mezclar(base.niebla, 0x9aa2ac, 0.6 * k);
      t.nieblaCerca *= 0.8;
      t.nieblaLejos *= 0.8;
      t.intSol *= 0.4;
      t.luzAmbiente = mezclar(base.luzAmbiente, 0xc8d0d8, 0.5);
      t.sol = undefined;
      t.nubes = noche ? 0 : 16;
      t.colorNube = 0xc4c9d0;
      break;
    case 'lluvia':
    case 'tormenta': {
      const fuerte = clima === 'tormenta';
      t.cielo = mezclar(base.cielo, fuerte ? 0x2e333a : 0x4a525c, (fuerte ? 0.85 : 0.7) * k);
      t.niebla = mezclar(base.niebla, fuerte ? 0x3a4048 : 0x5a626c, (fuerte ? 0.85 : 0.7) * (noche ? 0.4 : 1));
      t.nieblaCerca *= fuerte ? 0.35 : 0.5;
      t.nieblaLejos *= fuerte ? 0.5 : 0.62;
      t.intSol *= fuerte ? 0.15 : 0.25;
      t.intAmbiente *= fuerte ? 0.8 : 0.88;
      t.luzAmbiente = mezclar(base.luzAmbiente, 0xa8b4c4, 0.5);
      t.sol = undefined;
      t.nubes = noche ? 0 : 22;
      t.colorNube = fuerte ? 0x5a6068 : 0x7a8088;
      t.relampagos = fuerte;
      if (fuerte) t.viento = true;
      if (base.clima) {
        // en nieve o arena el clima fuerte se ve como más partículas
        t.intensidadParticulas = fuerte ? 3 : 2;
        t.agarre *= fuerte ? 0.9 : 0.95;
      } else {
        t.lluvia = fuerte ? 2 : 1;
        t.charcos = true;
        t.asfalto = mezclar(base.asfalto, 0x202226, 0.35);
        t.agarre *= fuerte ? 0.8 : 0.86;
        t.obstaculos.hielo = (t.obstaculos.hielo ?? 0) + (fuerte ? 3 : 2);
      }
      break;
    }
    case 'neblina':
      t.cielo = mezclar(base.cielo, noche ? 0x3a3550 : 0xd8dde2, 0.75);
      t.niebla = t.cielo;
      t.nieblaCerca *= 0.15;
      t.nieblaLejos *= 0.32;
      t.intSol *= 0.5;
      t.sol = undefined;
      t.nubes = 0;
      break;
    default:
      break;
  }
  return t;
}
