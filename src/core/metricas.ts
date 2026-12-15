// Métricas de ventas. Funciones puras: reciben las ventas de UN cliente y la fecha de corte (D2).
// Dinero en centavos enteros. Los cocientes (variación, cobertura) son razones, no dinero.

import { diaSemana, sumarDias } from '../domain/fechas.ts';
import type { Centavos, FechaISO, MedioPago, RangoFechas, Venta } from '../domain/types.ts';

/** Los `dias` días que terminan en `corte`, ambos extremos incluidos. */
export function ultimosDias(corte: FechaISO, dias: number): RangoFechas {
  return { desde: sumarDias(corte, -(dias - 1)), hasta: corte };
}

const enRango = (fecha: FechaISO, r: RangoFechas) => fecha >= r.desde && fecha <= r.hasta;

export function totalVentas(ventas: readonly Venta[], rango: RangoFechas): Centavos {
  let suma = 0;
  for (const venta of ventas) if (enRango(venta.fecha, rango)) suma += venta.monto;
  return suma;
}

export type VentasPorPeriodo = { d7: Centavos; d30: Centavos; d90: Centavos };

export function ventasPorPeriodo(ventas: readonly Venta[], corte: FechaISO): VentasPorPeriodo {
  return {
    d7: totalVentas(ventas, ultimosDias(corte, 7)),
    d30: totalVentas(ventas, ultimosDias(corte, 30)),
    d90: totalVentas(ventas, ultimosDias(corte, 90)),
  };
}

/**
 * Variación de los últimos 30 días contra los 30 previos: (actual - previo) / previo.
 * -0,4 significa que bajó 40%. Sin ventas previas no hay base: devuelve null.
 */
export function variacionVentas(ventas: readonly Venta[], corte: FechaISO): number | null {
  const actual = totalVentas(ventas, ultimosDias(corte, 30));
  const previo = totalVentas(ventas, ultimosDias(sumarDias(corte, -30), 30));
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

const ventasEnVentana = (ventas: readonly Venta[], corte: FechaISO, dias: number) => {
  const rango = ultimosDias(corte, dias);
  return ventas.filter((venta) => enRango(venta.fecha, rango));
};

/** Total / cantidad de ventas de la ventana, redondeado al centavo. Sin ventas: null. */
export function ticketPromedio(ventas: readonly Venta[], corte: FechaISO, dias: number): Centavos | null {
  const dentro = ventasEnVentana(ventas, corte, dias);
  if (dentro.length === 0) return null;
  return Math.round(dentro.reduce((suma, venta) => suma + venta.monto, 0) / dentro.length);
}

export type MezclaMedios = Record<MedioPago, number>;

/** Participación (0 a 1) de cada medio de pago sobre el total de la ventana. Sin ventas: null. */
export function mezclaMedios(ventas: readonly Venta[], corte: FechaISO, dias: number): MezclaMedios | null {
  const montos: MezclaMedios = { efectivo: 0, tarjeta: 0, online: 0, cripto: 0 };
  let suma = 0;
  for (const venta of ventasEnVentana(ventas, corte, dias)) {
    montos[venta.medio] += venta.monto;
    suma += venta.monto;
  }
  if (suma === 0) return null;
  return { efectivo: montos.efectivo / suma, tarjeta: montos.tarjeta / suma, online: montos.online / suma, cripto: montos.cripto / suma };
}

export type ProductoTop = { producto: string; monto: Centavos; /** Fracción (0 a 1) de las ventas de la ventana. */ participacion: number };

/**
 * El producto o servicio con más monto vendido en la ventana, no el de más ventas. Sin ventas: null.
 * El empate lo gana el primero por orden alfabético, para que el resultado no dependa del orden de entrada.
 */
export function productoMasVendido(ventas: readonly Venta[], corte: FechaISO, dias: number): ProductoTop | null {
  const montos = new Map<string, Centavos>();
  let suma = 0;
  for (const venta of ventasEnVentana(ventas, corte, dias)) {
    montos.set(venta.producto, (montos.get(venta.producto) ?? 0) + venta.monto);
    suma += venta.monto;
  }
  if (suma === 0) return null;
  const [producto, monto] = [...montos].sort(([pa, ma], [pb, mb]) => mb - ma || pa.localeCompare(pb, 'es'))[0]!;
  return { producto, monto, participacion: monto / suma };
}

/** dia: 0 = domingo ... 6 = sábado. promedio: venta de un día típico de ese día de la semana. */
export type DiaDeSemana = { dia: number; promedio: Centavos };

/**
 * Mejor y peor día de la semana por venta promedio. El promedio divide por las veces que ese día
 * aparece en la ventana, contando los días sin ventas (un salón cerrado los domingos promedia 0).
 * En empate gana el primero en orden lunes a domingo. Sin ventas: null.
 */
export function mejorPeorDia(
  ventas: readonly Venta[],
  corte: FechaISO,
  dias: number,
): { mejor: DiaDeSemana; peor: DiaDeSemana } | null {
  const dentro = ventasEnVentana(ventas, corte, dias);
  if (dentro.length === 0) return null;
  const montos = new Array<number>(7).fill(0);
  const apariciones = new Array<number>(7).fill(0);
  for (const venta of dentro) montos[diaSemana(venta.fecha)]! += venta.monto;
  const { desde } = ultimosDias(corte, dias);
  for (let i = 0; i < dias; i++) apariciones[diaSemana(sumarDias(desde, i))]! += 1;

  const lunesADomingo = [1, 2, 3, 4, 5, 6, 0];
  const promedios = lunesADomingo
    .filter((dia) => apariciones[dia]! > 0)
    .map((dia): DiaDeSemana => ({ dia, promedio: Math.round(montos[dia]! / apariciones[dia]!) }));
  let mejor = promedios[0]!;
  let peor = promedios[0]!;
  for (const candidato of promedios) {
    if (candidato.promedio > mejor.promedio) mejor = candidato;
    if (candidato.promedio < peor.promedio) peor = candidato;
  }
  return { mejor, peor };
}

const SEMANAS_COBERTURA = 4;

/** Ventas semanales promedio de las últimas 4 semanas (28 días). Sin redondear: es la base de la cobertura. */
export function ventasSemanalesPromedio(ventas: readonly Venta[], corte: FechaISO): number {
  return totalVentas(ventas, ultimosDias(corte, SEMANAS_COBERTURA * 7)) / SEMANAS_COBERTURA;
}

/**
 * Cobertura de cuota = ventas semanales promedio de las últimas 4 semanas / cuota semanal.
 * Es una razón: 3 significa que vende 3 veces la cuota. Las alertas (3x Atención, 1,5x Riesgo)
 * viven en core/alertas.ts, no acá.
 */
export function coberturaCuota(ventas: readonly Venta[], cuotaSemanal: Centavos, corte: FechaISO): number {
  if (cuotaSemanal <= 0) throw new RangeError(`cuotaSemanal debe ser positiva: ${cuotaSemanal}`);
  return ventasSemanalesPromedio(ventas, corte) / cuotaSemanal;
}

/** Centavos exactos de cada medio de pago en la ventana (la mezcla en monto, no en fracción). Sin ventas: null. */
export function montosPorMedio(ventas: readonly Venta[], corte: FechaISO, dias: number): Record<MedioPago, Centavos> | null {
  const montos: Record<MedioPago, Centavos> = { efectivo: 0, tarjeta: 0, online: 0, cripto: 0 };
  const dentro = ventasEnVentana(ventas, corte, dias);
  for (const venta of dentro) montos[venta.medio] += venta.monto;
  return dentro.length === 0 ? null : montos;
}
