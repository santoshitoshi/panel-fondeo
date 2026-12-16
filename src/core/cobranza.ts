// Cobranza de la cartera para Inicio: semanas esperado vs cobrado, saldo al cierre de cada semana, comparación con el mes
// anterior, y los textos de la portada (saludo y frase resumen). Funciones puras: el corte entra por parámetro (D2).

import type { Centavos, Cliente, FechaISO, Pago } from '../domain/types.ts';
import { lunesDeSemana, sumarDias } from '../domain/fechas.ts';
import { formatearFechaLarga, formatearPorcentaje } from './formato.ts';
import { cantidadCuotas, montoDeCuota, vencimiento } from './prestamo.ts';

export type CobranzaCliente = { cliente: Cliente; pagos: readonly Pago[] };

export type SemanaCobranza = {
  /** Lunes. */
  inicio: FechaISO;
  /** Domingo; en la semana del corte, el día del corte. */
  fin: FechaISO;
  /** Cuotas que vencían en la semana. */
  esperado: Centavos;
  /** Pagos recibidos en la semana. */
  cobrado: Centavos;
  /** Lo que faltaba cobrar de toda la cartera al cierre de la semana. */
  saldoAlCierre: Centavos;
};

/** Lo mínimo para saber cuánto faltaba cobrar de un préstamo en una fecha. */
export type PrestamoConPagos = { prestamo: Cliente['prestamo']; pagos: readonly Pago[] };

/** Saldo de un préstamo en una fecha: lo que faltaba pagar ese día. 0 si todavía no se había otorgado. */
function saldoEn({ prestamo, pagos }: PrestamoConPagos, fecha: FechaISO): Centavos {
  if (prestamo.fechaInicio > fecha) return 0;
  const pagado = pagos.filter((p) => p.fecha <= fecha).reduce((suma, p) => suma + p.monto, 0);
  return Math.max(0, prestamo.totalAPagar - pagado);
}

const saldoTotal = (prestamos: readonly PrestamoConPagos[], fecha: FechaISO): Centavos => prestamos.reduce((suma, p) => suma + saldoEn(p, fecha), 0);
const saldoCartera = (clientes: readonly CobranzaCliente[], fecha: FechaISO): Centavos => saldoTotal(clientes.map((c) => ({ prestamo: c.cliente.prestamo, pagos: c.pagos })), fecha);

/** Domingo de cada una de las últimas `semanas` semanas (en la del corte, el corte), la más vieja primero. */
function cierresDeSemana(corte: FechaISO, semanas: number): FechaISO[] {
  const lunes = lunesDeSemana(corte);
  return Array.from({ length: semanas }, (_, k) => (k === semanas - 1 ? corte : sumarDias(lunes, 6 - 7 * (semanas - 1 - k))));
}

/** Saldo por cobrar de esos préstamos al cierre de cada semana. */
export const saldosSemanales = (prestamos: readonly PrestamoConPagos[], corte: FechaISO, semanas: number): Centavos[] =>
  cierresDeSemana(corte, semanas).map((fin) => saldoTotal(prestamos, fin));

/** Las últimas `semanas` semanas lunes-domingo hasta el corte, la más vieja primero. La última llega solo hasta el corte. */
export function cobranzaSemanal(clientes: readonly CobranzaCliente[], corte: FechaISO, semanas = 8): SemanaCobranza[] {
  const lunes = lunesDeSemana(corte);
  return cierresDeSemana(corte, semanas).map((fin, k) => {
    const inicio = sumarDias(lunes, -7 * (semanas - 1 - k));
    let esperado = 0;
    let cobrado = 0;
    for (const { cliente, pagos } of clientes) {
      for (let n = 1; n <= cantidadCuotas(cliente.prestamo); n++) {
        const vence = vencimiento(cliente.prestamo, n);
        if (vence >= inicio && vence <= fin) esperado += montoDeCuota(cliente.prestamo, n);
      }
      for (const p of pagos) if (p.fecha >= inicio && p.fecha <= fin) cobrado += p.monto;
    }
    return { inicio, fin, esperado, cobrado, saldoAlCierre: saldoCartera(clientes, fin) };
  });
}

/** El mismo día del mes anterior; si ese mes no tiene el día (31 de marzo), el último del mes. */
export function mismoDiaMesAnterior(fecha: FechaISO): FechaISO {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const anioAnterior = mes === 1 ? anio - 1 : anio;
  const mesAnterior = mes === 1 ? 12 : mes - 1;
  const ultimo = new Date(Date.UTC(anioAnterior, mesAnterior, 0)).getUTCDate();
  return `${anioAnterior}-${String(mesAnterior).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
}

export type ComparacionMensual = {
  cobradoMes: Centavos;
  /** Lo cobrado del 1 al mismo día del mes anterior: el mismo tramo, para que la comparación sea justa. */
  cobradoMesAnterior: Centavos;
  /** Cuotas que vencían del 1 al corte (la última de cada préstamo por el resto). */
  esperadoMes: Centavos;
  /** Lo mismo en el tramo del mes anterior. */
  esperadoMesAnterior: Centavos;
  /** Cobrado / esperado del tramo (puede pasar de 1 si se pagó atraso); null si no venció ninguna cuota. El número de lunes de cada mes no lo distorsiona. */
  porcentajeEsperado: number | null;
  porcentajeEsperadoAnterior: number | null;
  saldo: Centavos;
  /** El saldo de la cartera el mismo día del mes anterior. */
  saldoMesAnterior: Centavos;
  /** (actual − anterior) / anterior; null si no había base. */
  variacionSaldo: number | null;
};

const variacion = (actual: number, anterior: number): number | null => (anterior === 0 ? null : (actual - anterior) / anterior);
const razon = (cobrado: number, esperado: number): number | null => (esperado === 0 ? null : cobrado / esperado);

/** Cuotas con vencimiento del día 1 del mes de `hasta` a `hasta`, ambos incluidos. */
function esperadoHasta(clientes: readonly CobranzaCliente[], hasta: FechaISO): Centavos {
  const desde = `${hasta.slice(0, 7)}-01`;
  let esperado = 0;
  for (const { cliente } of clientes) {
    for (let n = 1; n <= cantidadCuotas(cliente.prestamo); n++) {
      const vence = vencimiento(cliente.prestamo, n);
      if (vence >= desde && vence <= hasta) esperado += montoDeCuota(cliente.prestamo, n);
    }
  }
  return esperado;
}

function cobradoHasta(clientes: readonly CobranzaCliente[], hasta: FechaISO): Centavos {
  const mes = hasta.slice(0, 7);
  return clientes.reduce((suma, { pagos }) => suma + pagos.filter((p) => p.fecha.startsWith(mes) && p.fecha <= hasta).reduce((s, p) => s + p.monto, 0), 0);
}

export function comparacionMensual(clientes: readonly CobranzaCliente[], corte: FechaISO): ComparacionMensual {
  const anterior = mismoDiaMesAnterior(corte);
  const cobradoMes = cobradoHasta(clientes, corte);
  const cobradoMesAnterior = cobradoHasta(clientes, anterior);
  const esperadoMes = esperadoHasta(clientes, corte);
  const esperadoMesAnterior = esperadoHasta(clientes, anterior);
  const saldo = saldoCartera(clientes, corte);
  const saldoMesAnterior = saldoCartera(clientes, anterior);
  return {
    cobradoMes, cobradoMesAnterior, esperadoMes, esperadoMesAnterior,
    porcentajeEsperado: razon(cobradoMes, esperadoMes), porcentajeEsperadoAnterior: razon(cobradoMesAnterior, esperadoMesAnterior),
    saldo, saldoMesAnterior, variacionSaldo: variacion(saldo, saldoMesAnterior),
  };
}

/** Opciones del selector del gráfico "Cobranza semanal" (en la URL: ?semanas=). */
export const SEMANAS_COBRANZA: readonly number[] = [4, 8, 12, 16];
export const SEMANAS_PREDETERMINADAS = 8;
/** Semanas de la mini línea de las KPI de Inicio. */
const SEMANAS_TENDENCIA = 8;

/** El valor de ?semanas=: una de las opciones, y si no (ausente, repetido, otro número o texto) 8. */
export function leerSemanas(valor: string | readonly string[] | undefined): number {
  const n = typeof valor === 'string' ? Number(valor) : NaN;
  return SEMANAS_COBRANZA.includes(n) ? n : SEMANAS_PREDETERMINADAS;
}

/** Cobrado / esperado de la semana; null si no vencía ninguna cuota. */
export const porcentajeCobranza = (s: Pick<SemanaCobranza, 'esperado' | 'cobrado'>): number | null => razon(s.cobrado, s.esperado);

/** Lo que muestran las KPI "Saldo por cobrar" y "Cobrado este mes": cada una con sus propios números. */
export function tendenciasDeKpi(semanas: readonly SemanaCobranza[], mensual: ComparacionMensual): {
  saldo: { tendencia: number[]; variacion: number | null };
  cobrado: { tendencia: number[]; porcentajeEsperado: number | null };
} {
  const ultimas = semanas.slice(-SEMANAS_TENDENCIA);
  return {
    saldo: { tendencia: ultimas.map((s) => s.saldoAlCierre), variacion: mensual.variacionSaldo },
    cobrado: { tendencia: ultimas.map((s) => s.cobrado), porcentajeEsperado: mensual.porcentajeEsperado },
  };
}

/** Pie de la KPI "Cobrado este mes". */
export const textoCumplimiento = (porcentaje: number | null): string => (porcentaje === null ? 'Sin cuotas vencidas este mes' : `${formatearPorcentaje(porcentaje)} de lo esperado`);

/** Saludo de la portada según la hora local (0 a 23). */
export function saludoPorHora(hora: number): string {
  if (hora >= 5 && hora < 12) return 'Buen día';
  if (hora >= 12 && hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** "hoy" en el último día cargado; en otra fecha (D83), "al 5 dic". */
export function momentoDeFecha(fecha: FechaISO, ultimo: FechaISO): string {
  if (fecha === ultimo) return 'hoy';
  const [dia, mes] = formatearFechaLarga(fecha).split(' ');
  return `al ${dia} ${mes}`;
}

export const tituloAcciones = (momento: string): string => (momento === 'hoy' ? 'Acciones de hoy' : `Acciones ${momento}`);
export const textoSinAcciones = (momento: string): string => (momento === 'hoy' ? 'Nada pendiente por hoy.' : `Nada pendiente ${momento}.`);

/** En lo que sale afuera (correo, PDF) va la fecha concreta: se puede leer otro día, y "hoy" ya no diría cuál (D123). */
export const tituloAccionesFechado = (fecha: FechaISO): string => `Acciones al ${formatearFechaLarga(fecha)}`;
export const textoSinAccionesFechado = (fecha: FechaISO): string => `Nada pendiente al ${formatearFechaLarga(fecha)}.`;

/** "5 comercios requieren atención hoy · 3 candidatos a renovar". `momento` es "hoy" o "al 5 dic" (`momentoDeFecha`). */
export function fraseResumen(enRiesgo: number, candidatos: number, momento = 'hoy'): string {
  const atencion = enRiesgo === 0 ? `Ningún comercio requiere atención ${momento}` : `${enRiesgo} ${enRiesgo === 1 ? 'comercio requiere' : 'comercios requieren'} atención ${momento}`;
  const renovar = candidatos === 0 ? 'Sin candidatos a renovar' : `${candidatos} ${candidatos === 1 ? 'candidato' : 'candidatos'} a renovar`;
  return `${atencion} · ${renovar}`;
}
