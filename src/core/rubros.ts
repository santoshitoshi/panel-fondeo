// Navegación por rubro (D33): resumen de cada rubro y orden de sus comercios. Funciones puras.

import type { Rubro } from '../domain/types.ts';
import { ordenarCartera, type FilaCartera } from './cartera.ts';
import { etiquetaRubro } from './formato.ts';

export const RUBROS: readonly Rubro[] = ['ganaderia', 'lavadero', 'restaurante', 'salon'];

/** Valida el rubro que llega por la URL. */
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

export type ResumenRubro = { rubro: Rubro; comercios: number; riesgo: number; atencion: number; ok: number };

/** Un resumen por cada rubro que tiene comercios, ordenados alfabéticamente por su nombre. */
export function resumirRubros(filas: readonly FilaCartera[]): ResumenRubro[] {
  const porRubro = new Map<Rubro, ResumenRubro>();
  for (const fila of filas) {
    const resumen = porRubro.get(fila.rubro) ?? { rubro: fila.rubro, comercios: 0, riesgo: 0, atencion: 0, ok: 0 };
    resumen.comercios++;
    resumen[fila.estado]++;
    porRubro.set(fila.rubro, resumen);
  }
  return [...porRubro.values()].sort((a, b) => etiquetaRubro(a.rubro).localeCompare(etiquetaRubro(b.rubro), 'es'));
}

/**
 * Los comercios de un rubro. Peor a mejor es el orden de la cartera (D12: estado y luego cobertura
 * ascendente); mejor a peor es exactamente el inverso. Alfabético ignora los acentos y desempata por id.
 */
export function comerciosDeRubro(filas: readonly FilaCartera[], rubro: Rubro, orden: OrdenComercios): FilaCartera[] {
  const del = filas.filter((f) => f.rubro === rubro);
  switch (orden) {
    case 'peor':
      return ordenarCartera(del);
    case 'mejor':
      return ordenarCartera(del).reverse();
    case 'alfabetico':
      return del.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.clienteId.localeCompare(b.clienteId));
  }
}

export type TotalesCartera = { comercios: number; riesgo: number; atencion: number; ok: number };

/** Comercios y conteo por estado de toda la cartera. */
export function totalesCartera(filas: readonly FilaCartera[]): TotalesCartera {
  const totales: TotalesCartera = { comercios: filas.length, riesgo: 0, atencion: 0, ok: 0 };
  for (const fila of filas) totales[fila.estado]++;
  return totales;
}
