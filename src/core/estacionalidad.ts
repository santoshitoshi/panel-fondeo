// Temporada por sector (D134). Funciones puras. Cuánto vende cada mes frente a la temporada alta, en porcentaje entero.
// Los niveles salen de los datos simulados, no de una historia real: hoy solo Turismo tiene temporada.

import type { FechaISO, Sector } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';

export type Temporada = {
  /** Lo que la pantalla y el PDF dicen junto a una proyección. */
  nota: string;
  /** De enero a diciembre; 100 es la temporada alta. */
  porMes: readonly number[];
};

const TEMPORADAS: Partial<Record<Sector, Temporada>> = {
  turismo: { nota: 'Incluye temporada alta dic–abr', porMes: [100, 100, 100, 100, 55, 40, 40, 40, 40, 40, 55, 100] },
};

export const temporadaDeSector = (sector: Sector): Temporada | null => TEMPORADAS[sector] ?? null;

export const factorEstacional = (temporada: Temporada | null, fecha: FechaISO): number =>
  temporada === null ? 100 : temporada.porMes[Number(fecha.slice(5, 7)) - 1]!;

/** Suma de los factores de los `dias` días que siguen a `desde`. */
export function sumaDeFactores(temporada: Temporada | null, desde: FechaISO, dias: number): number {
  let suma = 0;
  for (let i = 1; i <= dias; i++) suma += factorEstacional(temporada, sumarDias(desde, i));
  return suma;
}
