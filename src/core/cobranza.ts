// Cobranza de la cartera para Inicio: semanas esperado vs cobrado, saldo al cierre de cada semana, comparación con el mes
// anterior, y los textos de la portada (saludo y frase resumen). Funciones puras: el corte entra por parámetro (D2).

import type { Centavos, Cliente, FechaISO, Pago } from '../domain/types.ts';
import { lunesDeSemana, sumarDias } from '../domain/fechas.ts';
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

/** Saldo de un préstamo en una fecha: lo que faltaba pagar ese día. 0 si todavía no se había otorgado. */
function saldoEn({ cliente, pagos }: CobranzaCliente, fecha: FechaISO): Centavos {
  if (cliente.prestamo.fechaInicio > fecha) return 0;
  const pagado = pagos.filter((p) => p.fecha <= fecha).reduce((suma, p) => suma + p.monto, 0);
  return Math.max(0, cliente.prestamo.totalAPagar - pagado);
}

const saldoCartera = (clientes: readonly CobranzaCliente[], fecha: FechaISO): Centavos => clientes.reduce((suma, c) => suma + saldoEn(c, fecha), 0);

/** Las últimas `semanas` semanas lunes-domingo hasta el corte, la más vieja primero. La última llega solo hasta el corte. */
export function cobranzaSemanal(clientes: readonly CobranzaCliente[], corte: FechaISO, semanas = 8): SemanaCobranza[] {
  const lunes = lunesDeSemana(corte);
  return Array.from({ length: semanas }, (_, k) => {
    const inicio = sumarDias(lunes, -7 * (semanas - 1 - k));
    const fin = k === semanas - 1 ? corte : sumarDias(inicio, 6);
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
  saldo: Centavos;
  /** El saldo de la cartera el mismo día del mes anterior. */
  saldoMesAnterior: Centavos;
  /** (actual − anterior) / anterior; null si no había base. */
  variacionCobrado: number | null;
  variacionSaldo: number | null;
};

const variacion = (actual: number, anterior: number): number | null => (anterior === 0 ? null : (actual - anterior) / anterior);

export function comparacionMensual(clientes: readonly CobranzaCliente[], corte: FechaISO): ComparacionMensual {
  const anterior = mismoDiaMesAnterior(corte);
  const cobradoHasta = (hasta: FechaISO) =>
    clientes.reduce((suma, { pagos }) => suma + pagos.filter((p) => p.fecha.startsWith(hasta.slice(0, 7)) && p.fecha <= hasta).reduce((s, p) => s + p.monto, 0), 0);
  const cobradoMes = cobradoHasta(corte);
  const cobradoMesAnterior = cobradoHasta(anterior);
  const saldo = saldoCartera(clientes, corte);
  const saldoMesAnterior = saldoCartera(clientes, anterior);
  return { cobradoMes, cobradoMesAnterior, saldo, saldoMesAnterior, variacionCobrado: variacion(cobradoMes, cobradoMesAnterior), variacionSaldo: variacion(saldo, saldoMesAnterior) };
}

/** Saludo de la portada según la hora local (0 a 23). */
export function saludoPorHora(hora: number): string {
  if (hora >= 5 && hora < 12) return 'Buen día';
  if (hora >= 12 && hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** "5 comercios requieren atención hoy · 3 candidatos a renovar". */
export function fraseResumen(enRiesgo: number, candidatos: number): string {
  const atencion = enRiesgo === 0 ? 'Ningún comercio requiere atención hoy' : `${enRiesgo} ${enRiesgo === 1 ? 'comercio requiere' : 'comercios requieren'} atención hoy`;
  const renovar = candidatos === 0 ? 'Sin candidatos a renovar' : `${candidatos} ${candidatos === 1 ? 'candidato' : 'candidatos'} a renovar`;
  return `${atencion} · ${renovar}`;
}
