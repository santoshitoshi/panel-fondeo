// Subrubros (el antiguo "rubro", D33/D54) y orden de los comercios. Funciones puras.

import type { Rubro } from '../domain/types.ts';
import type { FilaCartera } from './cartera.ts';

/** Los 4 originales y, después, los de cada sector nuevo (D86) en el orden en que se muestran como chips. */
export const RUBROS: readonly Rubro[] = [
  'ganaderia', 'lavadero', 'restaurante', 'salon',
  'colmado', 'minimercado', 'ferreteria', 'ropa', 'libreria',
  'farmacia', 'clinica', 'consultorio', 'laboratorio', 'optica',
  'hotel', 'parador', 'tours', 'autos',
];

/** Valida el subrubro que llega por la URL. */
export function esRubro(texto: string | null | undefined): texto is Rubro {
  return RUBROS.some((r) => r === texto);
}

export type OrdenComercios = 'alfabetico' | 'mejor' | 'peor';

/** Los órdenes, en el orden en que se muestran en el control segmentado. */
export const ORDENES: readonly OrdenComercios[] = ['alfabetico', 'mejor', 'peor'];
const ETIQUETAS_ORDEN: Record<OrdenComercios, string> = { alfabetico: 'Alfabético', mejor: 'Mejor a peor', peor: 'Peor a mejor' };

export const etiquetaOrden = (orden: OrdenComercios): string => ETIQUETAS_ORDEN[orden];


/** El orden vive en la URL: cualquier valor desconocido cae en alfabético. */
export function ordenDesdeTexto(texto: string | null | undefined): OrdenComercios {
  return ORDENES.find((o) => o === texto) ?? 'alfabetico';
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
