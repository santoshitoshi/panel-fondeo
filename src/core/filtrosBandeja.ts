// Filtros por agente de la bandeja de aprobación (D89). Lógica pura.
// Un mensaje combinado cuenta en cada agente que lo forma, así que la suma de los filtros puede pasar a "Todos".

import type { AgenteId } from './agentes.ts';

export const FILTROS_BANDEJA = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'informe_cliente', etiqueta: 'Informe mensual' },
  { id: 'cobranza', etiqueta: 'Cobranza' },
  { id: 'informe_prestamista', etiqueta: 'Prestamista' },
] as const satisfies readonly { id: 'todos' | AgenteId; etiqueta: string }[];

export type FiltroBandeja = (typeof FILTROS_BANDEJA)[number]['id'];

/** Cuántas filas se ven antes de "Ver todas". */
export const FILAS_VISIBLES = 8;

type ConAgentes = { agentes: readonly AgenteId[] };

export function filtrarFilas<F extends ConAgentes>(filas: readonly F[], filtro: FiltroBandeja): F[] {
  return filas.filter((f) => filtro === 'todos' || f.agentes.includes(filtro));
}

export function conteoPorFiltro(filas: readonly ConAgentes[]): Record<FiltroBandeja, number> {
  return Object.fromEntries(FILTROS_BANDEJA.map(({ id }) => [id, filtrarFilas(filas, id).length])) as Record<FiltroBandeja, number>;
}

export function recortarFilas<T>(filas: readonly T[], expandida: boolean): { visibles: T[]; ocultas: number } {
  const visibles = expandida ? [...filas] : filas.slice(0, FILAS_VISIBLES);
  return { visibles, ocultas: filas.length - visibles.length };
}

export function textoAprobarFiltradas(filtro: FiltroBandeja, cantidad: number): string {
  if (filtro === 'todos') return `Aprobar todos (${cantidad})`;
  return `Aprobar ${cantidad} de ${FILTROS_BANDEJA.find((f) => f.id === filtro)!.etiqueta}`;
}
