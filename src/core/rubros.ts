// Subrubros (el antiguo "rubro", D33/D54) y orden de los comercios. Funciones puras.

import type { Rubro } from '../domain/types.ts';
import type { FilaCartera } from './cartera.ts';

export const RUBROS: readonly Rubro[] = ['ganaderia', 'lavadero', 'restaurante', 'salon'];

/** Valida el subrubro que llega por la URL. */
export function esRubro(texto: string | null | undefined): texto is Rubro {
  return RUBROS.some((r) => r === texto);
}

export type OrdenComercios = 'alfabetico' | 'mejor' | 'peor';

const CICLO: readonly OrdenComercios[] = ['alfabetico', 'mejor', 'peor'];
const ETIQUETAS_ORDEN: Record<OrdenComercios, string> = { alfabetico: 'Alfabético', mejor: 'Mejor a peor', peor: 'Peor a mejor' };

export const etiquetaOrden = (orden: OrdenComercios): string => ETIQUETAS_ORDEN[orden];

/** El botón de orden recorre alfabético, mejor a peor, peor a mejor y vuelve. */
export function siguienteOrden(orden: OrdenComercios): OrdenComercios {
  return CICLO[(CICLO.indexOf(orden) + 1) % CICLO.length]!;
}

/** El orden vive en la URL: cualquier valor desconocido cae en alfabético. */
export function ordenDesdeTexto(texto: string | null | undefined): OrdenComercios {
  return CICLO.find((o) => o === texto) ?? 'alfabetico';
}

export type TotalesCartera = { comercios: number; riesgo: number; atencion: number; ok: number };

/** Comercios y conteo por estado de toda la cartera. */
export function totalesCartera(filas: readonly FilaCartera[]): TotalesCartera {
  const totales: TotalesCartera = { comercios: filas.length, riesgo: 0, atencion: 0, ok: 0 };
  for (const fila of filas) totales[fila.estado]++;
  return totales;
}

/** Qué parte del total es `parte`, entre 0 y 1 (para las barras proporcionales). Sin total no hay barra. */
export function proporcion(parte: number, total: number): number {
  return total > 0 ? Math.min(1, Math.max(0, parte / total)) : 0;
}
