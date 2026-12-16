// Modelo de datos del informe para el prestamista (PLAN sección 5). Solo datos estructurados:
// ni texto formateado ni diseño. La UI y el PDF lo muestran con core/formato.ts.
// Es también el modelo de la pantalla de detalle de cliente (PLAN sección 2).

import { diasEntre } from '../domain/fechas.ts';
import type { Centavos, FechaISO, MedioPago, Pago, Prestamo, Rubro } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import { DIAS_PARA_CAIDA, evaluarAlertas } from './alertas.ts';
import { construirCartera, estadoDe, type FilaCartera } from './cartera.ts';
import { cobranzaSemanal, comparacionMensual, SEMANAS_COBRANZA, type ComparacionMensual, type SemanaCobranza } from './cobranza.ts';
import { conciliar, type Conciliacion } from './conciliacion.ts';
import type { DatosCliente } from './datos.ts';
import {
  coberturaCuota, mejorPeorDia, mezclaMedios, montosPorMedio, productoMasVendido, serieDiaria, ticketPromedio, variacionVentas, ventasPorPeriodo,
  type DiaDeSemana, type MezclaMedios, type ProductoTop, type PuntoDiario, type VentasPorPeriodo,
} from './metricas.ts';
import { pagosHastaCorte, resumirPrestamo, type ResumenPrestamo } from './prestamo.ts';
import { proyectar, type Proyeccion } from './proyeccion.ts';
import { temporadaDeSector } from './estacionalidad.ts';
import { sectorDeRubro } from './sectores.ts';
import { PERIODOS, type DetallePeriodo, type Periodo } from './periodo.ts';
import { resumenesMensuales, type ResumenMes } from './analisis.ts';
import { evaluarRenovacion, type Renovacion } from './renovacion.ts';

/** Ventana del gráfico y de las métricas de mezcla, ticket y día de la semana (D19). */
const DIAS_DETALLE = 90;
const SEMANAS_CONCILIACION = 4;

export type InformeCliente = {
  clienteId: string;
  nombre: string;
  rubro: Rubro;
  prestamo: Prestamo;
  fechaCorte: FechaISO;
  estado: Estado;
  ventas: VentasPorPeriodo;
  variacion30d: number | null;
  cobertura: number;
  ticketPromedio: Centavos | null;
  mezclaMedios: MezclaMedios | null;
  /** Centavos de cada medio de pago en 90 días; suman `ventas.d90` (D46). */
  montosMedios: Record<MedioPago, Centavos> | null;
  mejorPeorDia: { mejor: DiaDeSemana; peor: DiaDeSemana } | null;
  /** Ventas diarias por canal de los últimos 90 días, del más viejo al corte. */
  serie: PuntoDiario[];
  alertas: Alerta[];
  /** Días con datos hasta la fecha elegida (D83) y si alcanzan para evaluar la caída de ventas; si no, la pantalla lo avisa en vez de mostrar "sin alertas". */
  diasDeHistoria: number;
  historiaParaCaida: boolean;
  conciliacion: Conciliacion;
  /** Cuotas, saldo, próximo pago y fecha de saldo (D29). `prestamo` es el contrato; esto es cómo va. */
  estadoPrestamo: ResumenPrestamo;
  /** Pagos del préstamo hasta el corte, del más viejo al más nuevo (D37). */
  pagos: Pago[];
  /** Cuándo puede volver a aplicar y si es candidato a renovar (D31). */
  renovacion: Renovacion;
  /** null si los datos no cubren 4 semanas completas (D32). */
  proyeccion: Proyeccion | null;
  /** Producto o servicio con más monto vendido en 90 días (D33). */
  productoTop: ProductoTop | null;
  /** Medios de pago y producto más vendido en 30, 60 y 90 días, para el selector de período (D49). */
  porPeriodo: Record<Periodo, DetallePeriodo>;
  /** Un resumen por mes con datos completos, del más viejo al más nuevo (D62). */
  meses: ResumenMes[];
};

export type InformeCartera = {
  fechaCorte: FechaISO;
  cartera: FilaCartera[];
  /** Un informe por cliente, en el mismo orden que la cartera. */
  clientes: InformeCliente[];
  /** Cobranza de la cartera para Inicio: las últimas 16 semanas (Inicio muestra 4, 8, 12 o 16) y la comparación con el mes anterior. */
  cobranza: { semanas: SemanaCobranza[]; mensual: ComparacionMensual };
};

export function informeCliente(datos: DatosCliente): InformeCliente {
  const { cliente, ventas, depositos, pagos, rango, transferencias = [] } = datos;
  const corte = rango.hasta;
  const alertas = evaluarAlertas(cliente, ventas, depositos, rango, pagos, transferencias);
  return {
    clienteId: cliente.id,
    nombre: cliente.nombre,
    rubro: cliente.rubro,
    prestamo: cliente.prestamo,
    fechaCorte: corte,
    estado: estadoDe(alertas),
    diasDeHistoria: diasEntre(rango.desde, corte) + 1,
    historiaParaCaida: diasEntre(rango.desde, corte) + 1 >= DIAS_PARA_CAIDA,
    ventas: ventasPorPeriodo(ventas, corte),
    variacion30d: variacionVentas(ventas, corte),
    cobertura: coberturaCuota(ventas, cliente.prestamo.cuotaSemanal, corte),
    ticketPromedio: ticketPromedio(ventas, corte, DIAS_DETALLE),
    mezclaMedios: mezclaMedios(ventas, corte, DIAS_DETALLE),
    montosMedios: montosPorMedio(ventas, corte, DIAS_DETALLE),
    mejorPeorDia: mejorPeorDia(ventas, corte, DIAS_DETALLE),
    serie: serieDiaria(ventas, corte, DIAS_DETALLE),
    alertas,
    conciliacion: conciliar(ventas, depositos, rango, SEMANAS_CONCILIACION, transferencias),
    estadoPrestamo: resumirPrestamo(cliente.prestamo, pagos, corte),
    pagos: pagosHastaCorte(pagos, corte),
    renovacion: evaluarRenovacion(cliente.prestamo, pagos, alertas, corte),
    proyeccion: proyectar(ventas, cliente.prestamo.cuotaSemanal, rango, temporadaDeSector(sectorDeRubro(cliente.rubro))),
    productoTop: productoMasVendido(ventas, corte, DIAS_DETALLE),
    porPeriodo: Object.fromEntries(PERIODOS.map((dias) => [dias, {
      mezclaMedios: mezclaMedios(ventas, corte, dias),
      montosMedios: montosPorMedio(ventas, corte, dias),
      productoTop: productoMasVendido(ventas, corte, dias),
    }])) as Record<Periodo, DetallePeriodo>,
    meses: resumenesMensuales(datos),
  };
}

/** Todos los clientes deben compartir la fecha de corte: un informe con fechas mezcladas no se puede leer. */
export function informeCartera(clientes: readonly DatosCliente[], fechaCorte: FechaISO): InformeCartera {
  const distinto = clientes.find((d) => d.rango.hasta !== fechaCorte);
  if (distinto) {
    throw new RangeError(`${distinto.cliente.id} tiene fecha de corte ${distinto.rango.hasta}, se esperaba ${fechaCorte}`);
  }
  const cartera = construirCartera(clientes);
  const porId = new Map(clientes.map((d) => [d.cliente.id, d]));
  return {
    fechaCorte,
    cartera,
    clientes: cartera.map((fila) => informeCliente(porId.get(fila.clienteId)!)),
    cobranza: { semanas: cobranzaSemanal(clientes, fechaCorte, Math.max(...SEMANAS_COBRANZA)), mensual: comparacionMensual(clientes, fechaCorte) },
  };
}
