// Modelo de datos del informe para el prestamista (PLAN sección 5). Solo datos estructurados:
// ni texto formateado ni diseño. La UI y el PDF lo muestran con core/formato.ts.
// Es también el modelo de la pantalla de detalle de cliente (PLAN sección 2).

import type { Centavos, FechaISO, Prestamo, Rubro } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import { evaluarAlertas } from './alertas.ts';
import { construirCartera, estadoDe, type FilaCartera } from './cartera.ts';
import { conciliar, type Conciliacion } from './conciliacion.ts';
import type { DatosCliente } from './datos.ts';
import {
  coberturaCuota, mejorPeorDia, mezclaMedios, serieDiaria, ticketPromedio, variacionVentas, ventasPorPeriodo,
  type DiaDeSemana, type MezclaMedios, type PuntoDiario, type VentasPorPeriodo,
} from './metricas.ts';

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
  mejorPeorDia: { mejor: DiaDeSemana; peor: DiaDeSemana } | null;
  /** Ventas diarias por canal de los últimos 90 días, del más viejo al corte. */
  serie: PuntoDiario[];
  alertas: Alerta[];
  conciliacion: Conciliacion;
};

export type InformeCartera = {
  fechaCorte: FechaISO;
  cartera: FilaCartera[];
  /** Un informe por cliente, en el mismo orden que la cartera. */
  clientes: InformeCliente[];
};

export function informeCliente({ cliente, ventas, depositos, pagos, rango }: DatosCliente): InformeCliente {
  const corte = rango.hasta;
  const alertas = evaluarAlertas(cliente, ventas, depositos, rango, pagos);
  return {
    clienteId: cliente.id,
    nombre: cliente.nombre,
    rubro: cliente.rubro,
    prestamo: cliente.prestamo,
    fechaCorte: corte,
    estado: estadoDe(alertas),
    ventas: ventasPorPeriodo(ventas, corte),
    variacion30d: variacionVentas(ventas, corte),
    cobertura: coberturaCuota(ventas, cliente.prestamo.cuotaSemanal, corte),
    ticketPromedio: ticketPromedio(ventas, corte, DIAS_DETALLE),
    mezclaMedios: mezclaMedios(ventas, corte, DIAS_DETALLE),
    mejorPeorDia: mejorPeorDia(ventas, corte, DIAS_DETALLE),
    serie: serieDiaria(ventas, corte, DIAS_DETALLE),
    alertas,
    conciliacion: conciliar(ventas, depositos, rango, SEMANAS_CONCILIACION),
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
  };
}
