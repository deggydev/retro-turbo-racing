export type IdPoder =
  | 'turbo' | 'escudo' | 'pulso' | 'fantasma' | 'aceite' | 'congelar' | 'iman' | 'onda' | 'reparar' | 'superturbo';

export interface DefPoder {
  id: IdPoder;
  nombre: string;
  efecto: string;
  color: number;
  duracion: number;
  peso: number; // probabilidad base
  sesgo: number; // >0 favorece a los rezagados, <0 a los punteros
}

export const PODERES: DefPoder[] = [
  { id: 'turbo', nombre: 'Turbo', efecto: 'Más velocidad por un rato', color: 0xff8a1a, duracion: 2, peso: 10, sesgo: 0.4 },
  { id: 'escudo', nombre: 'Escudo', efecto: 'Te protege de un golpe', color: 0x3df2ff, duracion: 10, peso: 9, sesgo: -0.5 },
  { id: 'pulso', nombre: 'Pulso EM', efecto: 'Frena a los rivales cercanos', color: 0x5c7cff, duracion: 2.5, peso: 6, sesgo: 0.6 },
  { id: 'fantasma', nombre: 'Fantasma', efecto: 'Atraviesa autos y obstáculos', color: 0xd8d8ff, duracion: 4, peso: 6, sesgo: 0.2 },
  { id: 'aceite', nombre: 'Trampa de aceite', efecto: 'Deja una mancha atrás', color: 0x3a3340, duracion: 0, peso: 9, sesgo: -0.7 },
  { id: 'congelar', nombre: 'Congelación', efecto: 'Congela al rival de adelante', color: 0x9fe3ff, duracion: 3, peso: 6, sesgo: 0.5 },
  { id: 'iman', nombre: 'Imán', efecto: 'Atrae monedas y energía', color: 0xe8483b, duracion: 7, peso: 7, sesgo: 0 },
  { id: 'onda', nombre: 'Onda expansiva', efecto: 'Empuja a los que están cerca', color: 0xffd23f, duracion: 0, peso: 6, sesgo: 0.3 },
  { id: 'reparar', nombre: 'Reparación', efecto: 'Recupera resistencia', color: 0x3ccf6e, duracion: 0, peso: 6, sesgo: 0.2 },
  { id: 'superturbo', nombre: 'Superturbo', efecto: 'Aceleración brutal y corta', color: 0xff3df0, duracion: 3, peso: 3, sesgo: 1.4 },
];

export const poderPorId = (id: IdPoder) => PODERES.find((p) => p.id === id)!;

// Probabilidades según la posición: 0 = puntero, 1 = último. El sesgo es moderado.
export function sortearPoder(posicionNormal: number, r: number): IdPoder {
  const pesos = PODERES.map((p) => Math.max(0.5, p.peso * (1 + p.sesgo * (posicionNormal - 0.4))));
  const total = pesos.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let i = 0; i < PODERES.length; i++) {
    x -= pesos[i];
    if (x <= 0) return PODERES[i].id;
  }
  return 'turbo';
}
