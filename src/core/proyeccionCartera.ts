// Cobranza esperada de la cartera a 30, 60 y 90 días, con banda (D68). Función pura; el corte entra por parámetro (D2).
//
// Método: lo que hay que cobrar en el horizonte ("esperado") es, por préstamo, lo que vence hasta esa fecha menos lo ya
// pagado, o sea las cuotas atrasadas más las que vencen, sin pasar del saldo. Se multiplica por la tasa de cobranza de las
// últimas semanas (cobrado / esperado de cada semana): la central pondera 4-3-2-1 las 4 más recientes con cuotas por vencer,
// y la banda va de la peor a la mejor tasa de las últimas 8. Ninguna tasa pasa de 100%. Es una estimación: no modela
// estacionalidad ni feriados, y la UI la rotula así.

import type { Centavos, FechaISO } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { porcentajeCobranza, type CobranzaCliente, type SemanaCobranza } from './cobranza.ts';
import { cantidadCuotas, montoDeCuota, vencimiento } from './prestamo.ts';

export const HORIZONTES_CARTERA = [30, 60, 90] as const;
export type HorizonteCartera = (typeof HORIZONTES_CARTERA)[number];

const PESOS: readonly number[] = [4, 3, 2, 1];
const SEMANAS_BANDA = 8;

export type ProyeccionCobranza = {
  dias: number;
  hasta: FechaISO;
  /** Lo que hay que cobrar hasta `hasta`: cuotas atrasadas más las que vencen. */
  esperado: Centavos;
  /** Tasa de cobranza (0 a 1) que se aplica. */
  tasa: { central: number; bajo: number; alto: number };
  /** Cobranza estimada en el horizonte. */
  cobranza: { central: Centavos; bajo: Centavos; alto: Centavos };
};

/** Lo que falta cobrar de un préstamo hasta `fecha`: lo que vence hasta ahí menos lo pagado al corte. */
function porCobrarHasta({ cliente, pagos }: CobranzaCliente, corte: FechaISO, fecha: FechaISO): Centavos {
  let vencido = 0;
  for (let n = 1; n <= cantidadCuotas(cliente.prestamo); n++) if (vencimiento(cliente.prestamo, n) <= fecha) vencido += montoDeCuota(cliente.prestamo, n);
  const pagado = pagos.filter((p) => p.fecha <= corte).reduce((suma, p) => suma + p.monto, 0);
  return Math.max(0, vencido - pagado);
}

const entre0y1 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * `semanas` va de la más vieja a la más nueva. null si ninguna semana reciente tenía cuotas por vencer (no hay con qué estimar la tasa).
 */
export function proyectarCobranza(clientes: readonly CobranzaCliente[], semanas: readonly SemanaCobranza[], corte: FechaISO, dias: number): ProyeccionCobranza | null {
  if (!Number.isInteger(dias) || dias < 1) throw new RangeError(`el horizonte debe ser un entero positivo de días: ${dias}`);
  const tasas = semanas.map(porcentajeCobranza).filter((t): t is number => t !== null).map(entre0y1);
  const recientes = tasas.slice(-SEMANAS_BANDA);
  if (recientes.length === 0) return null;

  const ultimas = [...recientes].reverse().slice(0, PESOS.length); // de la más reciente a la más vieja
  const pesoTotal = ultimas.reduce((suma, _, i) => suma + PESOS[i]!, 0);
  const central = ultimas.reduce((suma, t, i) => suma + PESOS[i]! * t, 0) / pesoTotal;
  const tasa = { central, bajo: Math.min(...recientes), alto: Math.max(...recientes) };

  const hasta = sumarDias(corte, dias);
  const esperado = clientes.reduce((suma, c) => suma + porCobrarHasta(c, corte, hasta), 0);
  const aMonto = (t: number): Centavos => Math.round(esperado * t);
  return { dias, hasta, esperado, tasa, cobranza: { central: aMonto(tasa.central), bajo: aMonto(tasa.bajo), alto: aMonto(tasa.alto) } };
}
