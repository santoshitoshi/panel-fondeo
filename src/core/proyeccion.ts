// Proyección de ventas y de cobertura de cuota (D32). Función pura. Es una estimación, no una promesa:
// no modela estacionalidad ni feriados, y la UI la rotula como tal.
//
// Método: se toman las últimas semanas de 7 días que terminan en el corte (la semana 0 es la más reciente,
// la misma ventana móvil que usa la cobertura, D19). La proyección central es el promedio ponderado de las
// últimas 4 con pesos 4-3-2-1: lo reciente pesa más, así una caída de hace dos semanas se nota. No se
// extrapola tendencia: con datos diarios ruidosos daría resultados absurdos. La banda va de la peor a la
// mejor semana de las últimas 8 (o de las que haya, mínimo 4). El horizonte es de 4 semanas, todas iguales.

import type { Centavos, FechaISO, RangoFechas, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { estadoCobertura, type Estado } from './alertas.ts';
import { totalVentas } from './metricas.ts';

export const SEMANAS_PROYECCION = 4;
/** Del más reciente al más viejo. */
export const PESOS_SEMANAS: readonly number[] = [4, 3, 2, 1];
export const SEMANAS_BANDA = 8;

export type SemanaVendida = { hasta: FechaISO; total: Centavos };

export type Proyeccion = {
  /** Cuántas semanas hacia adelante rige la estimación (todas con el mismo valor). */
  semanasProyectadas: number;
  /** Ventas por semana de las últimas semanas, de la más vieja a la más nueva. */
  historial: SemanaVendida[];
  /** Ventas semanales estimadas. `bajo` y `alto` son la peor y la mejor semana del historial. */
  ventasSemanales: { central: Centavos; bajo: Centavos; alto: Centavos };
  /** Ventas semanales estimadas / cuota semanal. */
  cobertura: { central: number; bajo: number; alto: number };
  /** Estado que tendría la cobertura estimada (mismos cortes que la alerta, D21). */
  estadoCentral: Estado;
  estadoBajo: Estado;
};

/** null si los datos no cubren las 4 semanas completas que pesan en la proyección. */
export function proyectar(ventas: readonly Venta[], cuotaSemanal: Centavos, rango: RangoFechas): Proyeccion | null {
  if (!(cuotaSemanal > 0)) throw new RangeError(`la cuota semanal debe ser positiva: ${cuotaSemanal}`);

  const recientesPrimero: SemanaVendida[] = [];
  for (let i = 0; i < SEMANAS_BANDA; i++) {
    const hasta = sumarDias(rango.hasta, -7 * i);
    const desde = sumarDias(hasta, -6);
    if (desde < rango.desde) break; // semana incompleta: antes de que empiecen los datos
    recientesPrimero.push({ hasta, total: totalVentas(ventas, { desde, hasta }) });
  }
  if (recientesPrimero.length < PESOS_SEMANAS.length) return null;

  const pesoTotal = PESOS_SEMANAS.reduce((s, p) => s + p, 0);
  const ponderado = PESOS_SEMANAS.reduce((s, peso, i) => s + peso * recientesPrimero[i]!.total, 0);
  // Redondeo del medio hacia arriba en enteros: sin float no hay centavos que bailen.
  const central = Math.floor((2 * ponderado + pesoTotal) / (2 * pesoTotal));
  const totales = recientesPrimero.map((s) => s.total);
  const bajo = Math.min(...totales);
  const alto = Math.max(...totales);

  const cobertura = { central: central / cuotaSemanal, bajo: bajo / cuotaSemanal, alto: alto / cuotaSemanal };
  return {
    semanasProyectadas: SEMANAS_PROYECCION,
    historial: [...recientesPrimero].reverse(),
    ventasSemanales: { central, bajo, alto },
    cobertura,
    estadoCentral: estadoCobertura(cobertura.central),
    estadoBajo: estadoCobertura(cobertura.bajo),
  };
}

/** Dónde cae `central` entre `bajo` y `alto`, de 0 a 1, para marcarlo en una barra. Sin rango, al medio. */
export function posicionEnRango(bajo: Centavos, central: Centavos, alto: Centavos): number {
  if (alto <= bajo) return 0.5;
  return Math.min(1, Math.max(0, (central - bajo) / (alto - bajo)));
}
