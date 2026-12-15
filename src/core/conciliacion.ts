// Conciliación de ventas contra depósitos del banco. Función pura, dinero en centavos enteros.
// Reglas (las mismas que simulan los mocks, ver PLAN sección 4):
//   - tarjeta/online: se liquidan al día siguiente, netas de 3% de comisión.
//   - cripto (simulado): no pasa por el banco. Se concilia aparte, por semana, contra las transferencias recibidas en la
//     billetera del comercio (misma semana lunes-domingo, sin comisión ni demora).
//   - efectivo: se deposita cada lunes todo lo vendido de lunes a domingo de la semana anterior.
// Decisiones: D6 (solo períodos cerrados, lo demás es "pendiente"), D7 (semanas incompletas al inicio
// de los datos se ignoran), D8 y D9 (faltante > 5%, por origen y en total), D10 (una redondeada por semana).

import { lunesDeSemana, sumarDias } from '../domain/fechas.ts';
import type { Centavos, Deposito, FechaISO, RangoFechas, TransferenciaCripto, Venta } from '../domain/types.ts';

export const COMISION_TARJETA_PCT = 3;
export const UMBRAL_FALTANTE = 0.05;
/** Diferencias menores a $1.00 son redondeo de comisión y se consideran iguales (D39). */
export const TOLERANCIA_CENTAVOS = 100;

export type Comparacion = {
  esperado: Centavos;
  depositado: Centavos;
  /** esperado - depositado. Positivo = faltó dinero; negativo = se depositó de más. */
  diferencia: Centavos;
  /** diferencia / esperado. null si no había nada esperado. */
  faltante: number | null;
  /** Faltante estrictamente mayor a 5%. Un sobrante nunca se marca. */
  marcada: boolean;
};

export type SemanaConciliada = {
  /** Lunes de la semana lunes-domingo conciliada. */
  lunes: FechaISO;
  efectivo: Comparacion;
  tarjetas: Comparacion;
  /** Ventas en cripto contra transferencias recibidas en la billetera. Aparte del banco: no entra en `total`. */
  cripto: Comparacion;
  /** Solo banco: efectivo y tarjetas. */
  total: Comparacion;
};

/** Lo vendido que todavía no tuvo oportunidad de depositarse. No es una diferencia (D6). */
export type Pendiente = { efectivo: Centavos; tarjetas: Centavos };

export type Conciliacion = {
  /** Últimas semanas cerradas, de la más vieja a la más nueva. */
  semanas: SemanaConciliada[];
  pendiente: Pendiente;
};

const enRango = (fecha: FechaISO, r: RangoFechas) => fecha >= r.desde && fecha <= r.hasta;
const sumar = (xs: readonly { monto: Centavos }[]) => xs.reduce((s, x) => s + x.monto, 0);
const netoDeComision = (bruto: Centavos): Centavos => Math.round((bruto * (100 - COMISION_TARJETA_PCT)) / 100);

function comparar(esperado: Centavos, depositado: Centavos): Comparacion {
  const bruta = esperado - depositado;
  const diferencia = Math.abs(bruta) < TOLERANCIA_CENTAVOS ? 0 : bruta;
  const faltante = esperado === 0 ? null : diferencia / esperado;
  return { esperado, depositado, diferencia, faltante, marcada: faltante !== null && faltante > UMBRAL_FALTANTE };
}

function conciliarSemana(
  ventas: readonly Venta[],
  depositos: readonly Deposito[],
  transferencias: readonly TransferenciaCripto[],
  lunes: FechaISO,
): SemanaConciliada {
  const semana = { desde: lunes, hasta: sumarDias(lunes, 6) };
  const delasemana = ventas.filter((venta) => enRango(venta.fecha, semana));
  const efectivoEsperado = sumar(delasemana.filter((venta) => venta.medio === 'efectivo'));
  const tarjetasEsperado = netoDeComision(sumar(delasemana.filter((venta) => venta.medio === 'tarjeta' || venta.medio === 'online')));
  const criptoEsperado = sumar(delasemana.filter((venta) => venta.medio === 'cripto'));
  const criptoRecibido = sumar(transferencias.filter((t) => enRango(t.fecha, semana)));

  // El efectivo se deposita el lunes siguiente; las tarjetas del lunes al domingo se liquidan de martes a lunes.
  const lunesSiguiente = sumarDias(lunes, 7);
  const efectivoDepositado = sumar(
    depositos.filter((d) => d.origen === 'efectivo' && d.fecha === lunesSiguiente),
  );
  const ventanaLiquidacion = { desde: sumarDias(lunes, 1), hasta: lunesSiguiente };
  const tarjetasDepositado = sumar(
    depositos.filter((d) => d.origen === 'liquidacion_tarjetas' && enRango(d.fecha, ventanaLiquidacion)),
  );

  return {
    lunes,
    efectivo: comparar(efectivoEsperado, efectivoDepositado),
    tarjetas: comparar(tarjetasEsperado, tarjetasDepositado),
    cripto: comparar(criptoEsperado, criptoRecibido),
    total: comparar(efectivoEsperado + tarjetasEsperado, efectivoDepositado + tarjetasDepositado),
  };
}

/**
 * Concilia las últimas `semanas` semanas cerradas. `rango` es la ventana de datos cargada:
 * `hasta` es la fecha de corte y `desde` el primer día con datos. Una semana está cerrada cuando
 * ya pasó el lunes en que se deposita su efectivo; la que incluye el corte nunca lo está.
 */
export function conciliar(
  ventas: readonly Venta[],
  depositos: readonly Deposito[],
  rango: RangoFechas,
  semanas = 4,
  transferencias: readonly TransferenciaCripto[] = [],
): Conciliacion {
  const ultimoLunesCerrado = sumarDias(lunesDeSemana(rango.hasta), -7);
  const resultado: SemanaConciliada[] = [];
  for (let i = 0; i < semanas; i++) {
    const lunes = sumarDias(ultimoLunesCerrado, -7 * i);
    if (lunes < rango.desde) break; // semana incompleta al inicio de los datos (D7)
    resultado.unshift(conciliarSemana(ventas, depositos, transferencias, lunes));
  }

  const semanaAbierta = { desde: lunesDeSemana(rango.hasta), hasta: rango.hasta };
  const pendiente: Pendiente = {
    efectivo: sumar(ventas.filter((v) => v.medio === 'efectivo' && enRango(v.fecha, semanaAbierta))),
    tarjetas: netoDeComision(sumar(ventas.filter((v) => (v.medio === 'tarjeta' || v.medio === 'online') && v.fecha === rango.hasta))),
  };
  return { semanas: resultado, pendiente };
}

/** La semana tiene un faltante mayor al umbral en el total o en algún origen (D9). */
export const semanaMarcada = (s: SemanaConciliada): boolean => s.total.marcada || s.efectivo.marcada || s.tarjetas.marcada || s.cripto.marcada;

/** Esperado y depositado difieren, ya aplicada la tolerancia de redondeo: faltante o sobrante. Si no, la celda está conciliada. */
export const hayDiferencia = (c: Comparacion): boolean => c.diferencia !== 0;

/** El comercio cobra en cripto: alguna semana tiene ventas cripto o transferencias recibidas. Si no, la columna Cripto no se muestra. */
export const usaCripto = (c: Conciliacion): boolean => c.semanas.some((s) => s.cripto.esperado !== 0 || s.cripto.depositado !== 0);
