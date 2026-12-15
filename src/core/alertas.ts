// Motor de reglas de alertas (PLAN sección 3). Función pura. Cada alerta lleva evidencia
// estructurada en centavos; el texto para mostrar se arma aparte en core/formato.ts (D14).

import type { Centavos, Cliente, Deposito, Pago, RangoFechas, TransferenciaCripto, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { conciliar, semanaMarcada, type SemanaConciliada } from './conciliacion.ts';
import { coberturaCuota, totalVentas, ultimosDias, ventasSemanalesPromedio } from './metricas.ts';
import { resumirPrestamo } from './prestamo.ts';

export type Severidad = 'atencion' | 'riesgo';

/** Estado de un cliente: la peor severidad de sus alertas, o ok si no tiene (D12). */
export type Estado = 'ok' | Severidad;

export type AlertaCaidaVentas = {
  tipo: 'caida_ventas';
  severidad: 'riesgo'; // D11
  evidencia: {
    ultimos14d: Centavos;
    /** Promedio de 14 días de los 56 días anteriores a los últimos 14. */
    promedioPrevio14d: Centavos;
    /** (ultimos14d - promedio) / promedio. -0,38 significa que bajó 38%. */
    variacion: number;
  };
};

export type AlertaCoberturaBaja = {
  tipo: 'cobertura_baja';
  severidad: Severidad;
  evidencia: { cobertura: number; ventasSemanales: Centavos; cuotaSemanal: Centavos };
};

export type AlertaConciliacion = {
  tipo: 'conciliacion';
  severidad: 'riesgo';
  /** Solo las semanas marcadas (faltante > 5% en el total o en algún origen), de la más vieja a la más nueva. */
  evidencia: { semanas: SemanaConciliada[] };
};

export type AlertaPagosAtrasados = {
  tipo: 'pagos_atrasados';
  /** 1 cuota atrasada es Atención; 2 o más, Riesgo (D30). */
  severidad: Severidad;
  evidencia: { cuotasAtrasadas: number; cuotaSemanal: Centavos; montoAtrasado: Centavos };
};

export type Alerta = AlertaCaidaVentas | AlertaCoberturaBaja | AlertaConciliacion | AlertaPagosAtrasados;

const DIAS_RECIENTES = 14;
const DIAS_PREVIOS = 56;
/** Días de historia que pide la caída de ventas: los 14 recientes y los 56 previos. */
export const DIAS_PARA_CAIDA = DIAS_RECIENTES + DIAS_PREVIOS;
const UMBRAL_CAIDA_PCT = 75; // ultimos14d < 75% del promedio previo
const COBERTURA_ATENCION = 3;
const COBERTURA_RIESGO = 1.5;
const SEMANAS_CONCILIACION = 4; // D8
const CUOTAS_ATRASADAS_RIESGO = 2; // D30

function caidaDeVentas(ventas: readonly Venta[], rango: RangoFechas): AlertaCaidaVentas | null {
  const corte = rango.hasta;
  const recientes = ultimosDias(corte, DIAS_RECIENTES);
  const previo = ultimosDias(sumarDias(corte, -DIAS_RECIENTES), DIAS_PREVIOS);
  // Sin los 70 días completos de datos no hay con qué comparar: mejor no alertar que alertar mal.
  if (rango.desde > previo.desde) return null;

  const ultimos14d = totalVentas(ventas, recientes);
  const totalPrevio = totalVentas(ventas, previo);
  if (totalPrevio === 0) return null;

  // ultimos14d < 75% * totalPrevio / 4, en enteros para que el borde sea exacto.
  const cuartos = DIAS_PREVIOS / DIAS_RECIENTES;
  if (ultimos14d * cuartos * 100 >= totalPrevio * UMBRAL_CAIDA_PCT) return null;

  const promedio = totalPrevio / cuartos;
  return {
    tipo: 'caida_ventas',
    severidad: 'riesgo',
    evidencia: { ultimos14d, promedioPrevio14d: Math.round(promedio), variacion: (ultimos14d - promedio) / promedio },
  };
}

/** Estado que corresponde a una cobertura: bajo 3x Atención, bajo 1,5x Riesgo; 3x y 1,5x exactos caen arriba. */
export function estadoCobertura(cobertura: number): Estado {
  if (cobertura >= COBERTURA_ATENCION) return 'ok';
  return cobertura < COBERTURA_RIESGO ? 'riesgo' : 'atencion';
}

function coberturaBaja(ventas: readonly Venta[], cuotaSemanal: Centavos, corte: string): AlertaCoberturaBaja | null {
  const cobertura = coberturaCuota(ventas, cuotaSemanal, corte);
  const estado = estadoCobertura(cobertura);
  if (estado === 'ok') return null;
  return {
    tipo: 'cobertura_baja',
    severidad: estado,
    evidencia: { cobertura, ventasSemanales: Math.round(ventasSemanalesPromedio(ventas, corte)), cuotaSemanal },
  };
}

function diferenciaConciliacion(
  ventas: readonly Venta[],
  depositos: readonly Deposito[],
  rango: RangoFechas,
  transferencias: readonly TransferenciaCripto[],
): AlertaConciliacion | null {
  const { semanas } = conciliar(ventas, depositos, rango, SEMANAS_CONCILIACION, transferencias);
  const marcadas = semanas.filter(semanaMarcada);
  return marcadas.length === 0 ? null : { tipo: 'conciliacion', severidad: 'riesgo', evidencia: { semanas: marcadas } };
}

function pagosAtrasados(cliente: Cliente, pagos: readonly Pago[], corte: string): AlertaPagosAtrasados | null {
  const { cuotasAtrasadas, cuotaSemanal, saldo } = resumirPrestamo(cliente.prestamo, pagos, corte);
  if (cuotasAtrasadas === 0) return null;
  return {
    tipo: 'pagos_atrasados',
    severidad: cuotasAtrasadas >= CUOTAS_ATRASADAS_RIESGO ? 'riesgo' : 'atencion',
    // La última cuota es por el resto: lo atrasado nunca supera lo que falta pagar.
    evidencia: { cuotasAtrasadas, cuotaSemanal, montoAtrasado: Math.min(saldo, cuotasAtrasadas * cuotaSemanal) },
  };
}

/**
 * Alertas activas de un cliente. `rango` es la ventana de datos cargada: `hasta` es la fecha de
 * corte (D2) y `desde` el primer día con datos. `pagos` es el historial del préstamo desde su inicio.
 * Orden: caída, cobertura, conciliación, pagos atrasados.
 */
export function evaluarAlertas(
  cliente: Cliente,
  ventas: readonly Venta[],
  depositos: readonly Deposito[],
  rango: RangoFechas,
  pagos: readonly Pago[],
  transferencias: readonly TransferenciaCripto[] = [],
): Alerta[] {
  const saldado = resumirPrestamo(cliente.prestamo, pagos, rango.hasta).saldado;
  const candidatas = [
    caidaDeVentas(ventas, rango),
    // Con saldo cero no hay cuota que cubrir (D35).
    saldado ? null : coberturaBaja(ventas, cliente.prestamo.cuotaSemanal, rango.hasta),
    diferenciaConciliacion(ventas, depositos, rango, transferencias),
    pagosAtrasados(cliente, pagos, rango.hasta),
  ];
  return candidatas.filter((a): a is Alerta => a !== null);
}
