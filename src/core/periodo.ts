// Período del detalle (D49): 30, 60 o 90 días. Vive en la URL (?periodo=30) y cambia el gráfico, los medios de
// pago y el producto más vendido a la vez. Funciones puras sobre el InformeCliente.

import type { Centavos, MedioPago } from '../domain/types.ts';
import type { InformeCliente } from './informe.ts';
import type { MezclaMedios, ProductoTop, PuntoDiario } from './metricas.ts';

export const PERIODOS = [30, 60, 90] as const;
export type Periodo = (typeof PERIODOS)[number];
export const PERIODO_POR_DEFECTO: Periodo = 90;

/** Lo que cambia con el período; el resto del detalle no depende de él. */
export type DetallePeriodo = {
  mezclaMedios: MezclaMedios | null;
  montosMedios: Record<MedioPago, Centavos> | null;
  productoTop: ProductoTop | null;
};

export type VistaPeriodo = DetallePeriodo & { periodo: Periodo; serie: PuntoDiario[] };

/** Cualquier valor desconocido cae en 90, igual que el orden de un rubro cae en alfabético. */
export function periodoDesdeTexto(texto: string | null | undefined): Periodo {
  return PERIODOS.find((p) => String(p) === texto) ?? PERIODO_POR_DEFECTO;
}

export function vistaDelPeriodo(c: InformeCliente, periodo: Periodo): VistaPeriodo {
  return { periodo, serie: c.serie.slice(-periodo), ...c.porPeriodo[periodo] };
}
