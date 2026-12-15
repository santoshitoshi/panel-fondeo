// Resumen mensual del comercio para el Informe IA (D62). Función pura: arma los datos del mes en centavos y
// estados; el texto lo redacta un `AnalisisProvider` (demo con reglas hoy, la API de Claude en la fase 2).
//
// Solo se listan los meses con datos desde el día 1: el primer mes de la ventana suele empezar a mitad y
// compararlo daría un resultado engañoso. El mes del corte queda "parcial" y se compara con los mismos días
// del mes anterior, para no decir que "bajó" solo porque el mes no terminó.

import type { Centavos, FechaISO, MedioPago } from '../domain/types.ts';
import { diasEntre, sumarDias } from '../domain/fechas.ts';
import { evaluarAlertas, type Alerta, type Estado } from './alertas.ts';
import { estadoDe } from './cartera.ts';
import type { DatosCliente } from './datos.ts';
import { montosPorMedio, productoMasVendido, totalVentas, type ProductoTop } from './metricas.ts';
import { resumirPrestamo } from './prestamo.ts';

/** 'YYYY-MM'. */
export type Mes = string;

/** Días de historia que pide la alerta de caída de ventas (D21); con menos no se evalúan las alertas del mes. */
const DIAS_PARA_ALERTAS = 70;

export type ResumenMes = {
  mes: Mes;
  desde: FechaISO;
  /** Último día cubierto: fin de mes, o el corte si el mes no terminó. */
  hasta: FechaISO;
  dias: number;
  parcial: boolean;
  total: Centavos;
  caja: Centavos;
  web: Centavos;
  montosMedios: Record<MedioPago, Centavos>;
  productoTop: ProductoTop | null;
  /** Los mismos días del mes anterior (o el mes entero si es más corto). null si no hay un mes anterior con datos completos. */
  previo: { mes: Mes; total: Centavos; dias: number } | null;
  /** (total - previo) / previo. null sin mes anterior o con ventas previas en cero. */
  variacion: number | null;
  /** Cuotas pagadas durante el mes. */
  pagos: { cantidad: number; monto: Centavos };
  cuotasAtrasadasAlCierre: number;
  saldadoAlCierre: boolean;
  /** Alertas que había al cerrar el mes. null si faltaba historia para evaluarlas. */
  alertas: Alerta[] | null;
  estado: Estado | null;
};

const mesDe = (fecha: FechaISO): Mes => fecha.slice(0, 7);
const primerDia = (mes: Mes): FechaISO => `${mes}-01`;

function mesSiguiente(mes: Mes): Mes {
  const [anio, m] = mes.split('-').map(Number) as [number, number];
  return m === 12 ? `${anio + 1}-01` : `${anio}-${String(m + 1).padStart(2, '0')}`;
}

const ultimoDia = (mes: Mes): FechaISO => sumarDias(primerDia(mesSiguiente(mes)), -1);

function mesAnterior(mes: Mes): Mes {
  return mesDe(sumarDias(primerDia(mes), -1));
}

export function resumenesMensuales({ cliente, ventas, depositos, pagos, rango, transferencias = [] }: DatosCliente): ResumenMes[] {
  const corte = rango.hasta;
  const inicial = primerDia(mesDe(rango.desde)) < rango.desde ? mesSiguiente(mesDe(rango.desde)) : mesDe(rango.desde);
  const resumenes: ResumenMes[] = [];
  for (let mes = inicial; primerDia(mes) <= corte; mes = mesSiguiente(mes)) {
    const desde = primerDia(mes);
    const hasta = ultimoDia(mes) < corte ? ultimoDia(mes) : corte;
    const dias = diasEntre(desde, hasta) + 1;
    const tramo = { desde, hasta };
    const anterior = mesAnterior(mes);
    // El mes anterior solo sirve de base si sus datos están completos desde el día 1.
    const hayBase = primerDia(anterior) >= rango.desde;
    const diasBase = Math.min(dias, diasEntre(primerDia(anterior), ultimoDia(anterior)) + 1);
    const previoTotal = hayBase ? totalVentas(ventas, { desde: primerDia(anterior), hasta: sumarDias(primerDia(anterior), diasBase - 1) }) : null;

    const caja = totalVentas(ventas.filter((v) => v.canal === 'caja'), tramo);
    const total = totalVentas(ventas, tramo);
    const delMes = pagos.filter((p) => p.fecha >= desde && p.fecha <= hasta);
    const cierre = resumirPrestamo(cliente.prestamo, pagos, hasta);
    const alertas = diasEntre(rango.desde, hasta) + 1 >= DIAS_PARA_ALERTAS
      ? evaluarAlertas(cliente, ventas, depositos, { desde: rango.desde, hasta }, pagos, transferencias)
      : null;

    resumenes.push({
      mes, desde, hasta, dias,
      parcial: hasta < ultimoDia(mes),
      total, caja, web: total - caja,
      montosMedios: montosPorMedio(ventas, hasta, dias) ?? { efectivo: 0, tarjeta: 0, online: 0, cripto: 0 },
      productoTop: productoMasVendido(ventas, hasta, dias),
      previo: previoTotal === null ? null : { mes: anterior, total: previoTotal, dias: diasBase },
      variacion: previoTotal === null || previoTotal === 0 ? null : (total - previoTotal) / previoTotal,
      pagos: { cantidad: delMes.length, monto: delMes.reduce((s, p) => s + p.monto, 0) },
      cuotasAtrasadasAlCierre: cierre.cuotasAtrasadas,
      saldadoAlCierre: cierre.saldado,
      alertas,
      estado: alertas === null ? null : estadoDe(alertas),
    });
  }
  return resumenes;
}

/** Los meses analizables, del más nuevo al más viejo (el orden del selector). */
export function mesesDisponibles(meses: readonly ResumenMes[]): Mes[] {
  return meses.map((m) => m.mes).reverse();
}
