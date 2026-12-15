// Calendario y estado del préstamo (D29). Funciones puras: la fecha de corte entra por parámetro (D2).
//
// Reglas: una cuota por semana, el mismo día de la semana que `fechaInicio`; la primera vence 7 días
// después. Cantidad de cuotas = ceil(totalAPagar / cuotaSemanal); la última es por el resto.
// Los pagos se cuentan por monto, no por fecha: así un pago parcial o adelantado no rompe nada.

import type { Centavos, FechaISO, Pago, Prestamo } from '../domain/types.ts';
import { diasEntre, sumarDias } from '../domain/fechas.ts';

export const DIAS_ENTRE_CUOTAS = 7;

export function cantidadCuotas(prestamo: Prestamo): number {
  if (!(prestamo.cuotaSemanal > 0)) throw new RangeError(`la cuota semanal debe ser positiva: ${prestamo.cuotaSemanal}`);
  return Math.ceil(prestamo.totalAPagar / prestamo.cuotaSemanal);
}

/** Fecha de la cuota n, contando desde 1. */
export function vencimiento(prestamo: Prestamo, n: number): FechaISO {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`la cuota debe ser un entero desde 1: ${n}`);
  return sumarDias(prestamo.fechaInicio, DIAS_ENTRE_CUOTAS * n);
}

/** Cuotas con vencimiento hasta el corte, el día del corte incluido. */
export function cuotasVencidas(prestamo: Prestamo, corte: FechaISO): number {
  const dias = diasEntre(prestamo.fechaInicio, corte);
  if (dias < 0) return 0;
  return Math.min(cantidadCuotas(prestamo), Math.floor(dias / DIAS_ENTRE_CUOTAS));
}

/** El primer vencimiento posterior al corte. null si ya no quedan cuotas. */
export function proximoPago(prestamo: Prestamo, corte: FechaISO): FechaISO | null {
  const siguiente = cuotasVencidas(prestamo, corte) + 1;
  return siguiente > cantidadCuotas(prestamo) ? null : vencimiento(prestamo, siguiente);
}

export type ResumenPrestamo = {
  montoOtorgado: Centavos;
  totalAPagar: Centavos;
  cuotaSemanal: Centavos;
  /** Fecha en que se otorgó el préstamo. */
  fechaOtorgado: FechaISO;
  pagado: Centavos;
  saldo: Centavos;
  cuotasTotales: number;
  cuotasPagadas: number;
  cuotasAtrasadas: number;
  proximoPago: FechaISO | null;
  saldado: boolean;
  /**
   * Saldado: la fecha del pago que lo cerró. Si no: el vencimiento de la última cuota más 7 días por cada
   * cuota atrasada, suponiendo que de ahora en más paga puntual. null solo si no hay nada que pagar.
   */
  fechaSaldo: FechaISO | null;
};

/** Pagos hasta el corte, del más viejo al más nuevo. Los posteriores no cuentan: los datos de ese día no están completos. */
export function pagosHastaCorte(pagos: readonly Pago[], corte: FechaISO): Pago[] {
  return pagos
    .filter((p) => p.fecha <= corte)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
}

export function resumirPrestamo(prestamo: Prestamo, pagos: readonly Pago[], corte: FechaISO): ResumenPrestamo {
  const hechos = pagosHastaCorte(pagos, corte);
  const pagado = hechos.reduce((suma, p) => suma + p.monto, 0);
  const saldado = pagado >= prestamo.totalAPagar;
  const cuotasTotales = cantidadCuotas(prestamo);
  const cuotasPagadas = saldado ? cuotasTotales : Math.floor(pagado / prestamo.cuotaSemanal);
  const cuotasAtrasadas = Math.max(0, cuotasVencidas(prestamo, corte) - cuotasPagadas);

  let fechaSaldo: FechaISO | null;
  if (saldado) {
    let acumulado = 0;
    fechaSaldo = hechos.find((p) => (acumulado += p.monto) >= prestamo.totalAPagar)?.fecha ?? null;
  } else {
    fechaSaldo = sumarDias(vencimiento(prestamo, cuotasTotales), DIAS_ENTRE_CUOTAS * cuotasAtrasadas);
  }

  return {
    montoOtorgado: prestamo.montoOtorgado,
    totalAPagar: prestamo.totalAPagar,
    cuotaSemanal: prestamo.cuotaSemanal,
    fechaOtorgado: prestamo.fechaInicio,
    pagado,
    saldo: Math.max(0, prestamo.totalAPagar - pagado),
    cuotasTotales,
    cuotasPagadas,
    cuotasAtrasadas,
    proximoPago: proximoPago(prestamo, corte),
    saldado,
    fechaSaldo,
  };
}

/** Monto de la cuota n (desde 1): la cuota semanal, y la última es por el resto. 0 si ya no hay cuota. */
export function montoDeCuota(prestamo: Prestamo, n: number): Centavos {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`la cuota debe ser un entero desde 1: ${n}`);
  return Math.max(0, Math.min(prestamo.cuotaSemanal, prestamo.totalAPagar - prestamo.cuotaSemanal * (n - 1)));
}

/** Lo cobrado en el mes calendario del corte, hasta el corte (los pagos posteriores no cuentan). */
export function cobradoEnMes(pagos: readonly Pago[], corte: FechaISO): Centavos {
  const mes = corte.slice(0, 7);
  return pagos.filter((p) => p.fecha <= corte && p.fecha.startsWith(mes)).reduce((suma, p) => suma + p.monto, 0);
}
