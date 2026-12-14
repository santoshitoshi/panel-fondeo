// Métricas de ventas. Funciones puras: reciben las ventas de UN cliente y la fecha de corte (D2).
// Dinero en centavos enteros. Los cocientes (variación, cobertura) son razones, no dinero.

import { sumarDias } from '../domain/fechas.ts';
import type { Centavos, FechaISO, RangoFechas, Venta } from '../domain/types.ts';

/** Los `dias` días que terminan en `corte`, ambos extremos incluidos. */
function ultimosDias(corte: FechaISO, dias: number): RangoFechas {
  return { desde: sumarDias(corte, -(dias - 1)), hasta: corte };
}

const enRango = (fecha: FechaISO, r: RangoFechas) => fecha >= r.desde && fecha <= r.hasta;

function total(ventas: readonly Venta[], rango: RangoFechas): Centavos {
  let suma = 0;
  for (const venta of ventas) if (enRango(venta.fecha, rango)) suma += venta.monto;
  return suma;
}

export type VentasPorPeriodo = { d7: Centavos; d30: Centavos; d90: Centavos };

export function ventasPorPeriodo(ventas: readonly Venta[], corte: FechaISO): VentasPorPeriodo {
  return {
    d7: total(ventas, ultimosDias(corte, 7)),
    d30: total(ventas, ultimosDias(corte, 30)),
    d90: total(ventas, ultimosDias(corte, 90)),
  };
}

/**
 * Variación de los últimos 30 días contra los 30 previos: (actual - previo) / previo.
 * -0,4 significa que bajó 40%. Sin ventas previas no hay base: devuelve null.
 */
export function variacionVentas(ventas: readonly Venta[], corte: FechaISO): number | null {
  const actual = total(ventas, ultimosDias(corte, 30));
  const previo = total(ventas, ultimosDias(sumarDias(corte, -30), 30));
  return previo === 0 ? null : (actual - previo) / previo;
}

export type PuntoDiario = { fecha: FechaISO; caja: Centavos; web: Centavos };

/** Un punto por día (los días sin ventas valen 0), del más viejo al corte. */
export function serieDiaria(ventas: readonly Venta[], corte: FechaISO, dias: number): PuntoDiario[] {
  const { desde } = ultimosDias(corte, dias);
  const serie: PuntoDiario[] = Array.from({ length: dias }, (_, i) => ({ fecha: sumarDias(desde, i), caja: 0, web: 0 }));
  const indice = new Map(serie.map((p) => [p.fecha, p]));
  for (const venta of ventas) {
    const punto = indice.get(venta.fecha);
    if (punto) punto[venta.canal] += venta.monto;
  }
  return serie;
}
