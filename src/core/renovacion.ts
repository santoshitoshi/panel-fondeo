// Elegibilidad para volver a aplicar y candidato a renovar (D31). Funciones puras.
//
// Puede volver a aplicar cuando pagó al menos 70% del total a pagar. Es candidato a renovar si además
// el comercio no tiene ninguna alerta activa (estado Estable, D12): llamar para ofrecerle un préstamo.
// Si puede aplicar pero tiene alertas, se muestra "no recomendado" con los tipos de alerta como motivo.

import type { Centavos, FechaISO, Pago, Prestamo } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Alerta } from './alertas.ts';
import { DIAS_ENTRE_CUOTAS, pagosHastaCorte, resumirPrestamo, vencimiento } from './prestamo.ts';

export const UMBRAL_RENOVACION_PCT = 70;

export type Renovacion = {
  umbralPct: number;
  /** El umbral en centavos, redondeado hacia arriba para no regalar un centavo. */
  montoUmbral: Centavos;
  /** Pagado / total a pagar, de 0 a 1. */
  fraccionPagada: number;
  /**
   * Cuándo cruzó (o cruzará) el umbral: la fecha del pago que lo cruzó, o el vencimiento de la cuota que
   * lo cruzará más 7 días por cada cuota atrasada. null si no hay préstamo.
   */
  fechaElegible: FechaISO | null;
  /** Ya pagó el umbral: puede volver a aplicar hoy. */
  yaElegible: boolean;
  /** Puede aplicar y no tiene alertas: llamar para ofrecer un préstamo. */
  candidato: boolean;
  /** Tipos de alerta que lo hacen "no recomendado". Vacío si todavía no puede aplicar. */
  motivos: Alerta['tipo'][];
};

export function evaluarRenovacion(
  prestamo: Prestamo,
  pagos: readonly Pago[],
  alertas: readonly Alerta[],
  corte: FechaISO,
): Renovacion {
  const { totalAPagar, cuotaSemanal } = prestamo;
  if (totalAPagar <= 0) {
    return { umbralPct: UMBRAL_RENOVACION_PCT, montoUmbral: 0, fraccionPagada: 0, fechaElegible: null, yaElegible: false, candidato: false, motivos: [] };
  }
  // En enteros: totalAPagar * 70 es exacto, así el redondeo hacia arriba no depende del float.
  const montoUmbral = Math.ceil((totalAPagar * UMBRAL_RENOVACION_PCT) / 100);
  const resumen = resumirPrestamo(prestamo, pagos, corte);

  let acumulado = 0;
  const cruce = pagosHastaCorte(pagos, corte).find((p) => (acumulado += p.monto) >= montoUmbral);
  const yaElegible = cruce !== undefined;
  const fechaElegible = cruce
    ? cruce.fecha
    : sumarDias(vencimiento(prestamo, Math.ceil(montoUmbral / cuotaSemanal)), DIAS_ENTRE_CUOTAS * resumen.cuotasAtrasadas);

  const candidato = yaElegible && alertas.length === 0;
  return {
    umbralPct: UMBRAL_RENOVACION_PCT,
    montoUmbral,
    fraccionPagada: Math.min(1, resumen.pagado / totalAPagar),
    fechaElegible,
    yaElegible,
    candidato,
    motivos: yaElegible ? alertas.map((a) => a.tipo) : [],
  };
}
