// Fila de cartera, estado del cliente y orden (PLAN sección 1, D12). Funciones puras.

import type { Centavos, FechaISO, Rubro } from '../domain/types.ts';
import { evaluarAlertas, type Alerta, type Estado } from './alertas.ts';
import type { DatosCliente } from './datos.ts';
import { coberturaCuota, variacionVentas, ventasPorPeriodo } from './metricas.ts';
import { cobradoEnMes, cuotasVencidas, montoDeCuota, proximoPago, resumirPrestamo } from './prestamo.ts';
import { evaluarRenovacion } from './renovacion.ts';

export type FilaCartera = {
  clienteId: string;
  nombre: string;
  rubro: Rubro;
  ventas30d: Centavos;
  /** Contra los 30 días previos. null si no había ventas previas. */
  variacion30d: number | null;
  cobertura: number;
  estado: Estado;
  alertas: Alerta[];
  /** Capital del préstamo otorgado. */
  montoPrestamo: Centavos;
  /** Lo que falta cobrar del total a pagar (capital más cargo). */
  saldo: Centavos;
  /** Pagado / total a pagar, de 0 a 1. */
  fraccionPagada: number;
  /** Ya pagó el umbral de renovación y no tiene alertas: llamar para ofrecerle otro préstamo (D31). */
  candidatoRenovar: boolean;
  /** Primer vencimiento posterior al corte; null si ya no quedan cuotas (D29). */
  proximoPago: FechaISO | null;
  /** Monto de esa cuota (la última es por el resto); 0 si no quedan cuotas. */
  montoProximoPago: Centavos;
  /** Lo cobrado en el mes del corte, hasta el corte. */
  cobradoMes: Centavos;
  cuotasAtrasadas: number;
  /** El comercio cobra una parte de sus ventas en cripto (D84, D86): lo dice el chip "Acepta cripto" de la pantalla de sector. */
  aceptaCripto: boolean;
};

const GRAVEDAD: Record<Estado, number> = { ok: 0, atencion: 1, riesgo: 2 };

/** La peor severidad entre las alertas activas; sin alertas, ok (D12). */
export function estadoDe(alertas: readonly Alerta[]): Estado {
  return alertas.reduce<Estado>((peor, a) => (GRAVEDAD[a.severidad] > GRAVEDAD[peor] ? a.severidad : peor), 'ok');
}

export function filaCartera({ cliente, ventas, depositos, pagos, rango, transferencias = [] }: DatosCliente): FilaCartera {
  const alertas = evaluarAlertas(cliente, ventas, depositos, rango, pagos, transferencias);
  const prestamo = resumirPrestamo(cliente.prestamo, pagos, rango.hasta);
  const renovacion = evaluarRenovacion(cliente.prestamo, pagos, alertas, rango.hasta);
  return {
    clienteId: cliente.id,
    nombre: cliente.nombre,
    rubro: cliente.rubro,
    ventas30d: ventasPorPeriodo(ventas, rango.hasta).d30,
    variacion30d: variacionVentas(ventas, rango.hasta),
    cobertura: coberturaCuota(ventas, cliente.prestamo.cuotaSemanal, rango.hasta),
    estado: estadoDe(alertas),
    alertas,
    montoPrestamo: cliente.prestamo.montoOtorgado,
    saldo: prestamo.saldo,
    fraccionPagada: renovacion.fraccionPagada,
    candidatoRenovar: renovacion.candidato,
    proximoPago: proximoPago(cliente.prestamo, rango.hasta),
    montoProximoPago: montoDeCuota(cliente.prestamo, cuotasVencidas(cliente.prestamo, rango.hasta) + 1),
    cobradoMes: cobradoEnMes(pagos, rango.hasta),
    cuotasAtrasadas: prestamo.cuotasAtrasadas,
    aceptaCripto: ventas.some((v) => v.medio === 'cripto') || transferencias.length > 0,
  };
}

/** Riesgo primero, luego Atención, luego Estable; dentro de cada grupo, cobertura ascendente; desempate por id. */
export function ordenarCartera(filas: readonly FilaCartera[]): FilaCartera[] {
  return [...filas].sort(
    (a, b) =>
      GRAVEDAD[b.estado] - GRAVEDAD[a.estado] || a.cobertura - b.cobertura || a.clienteId.localeCompare(b.clienteId),
  );
}

export function construirCartera(clientes: readonly DatosCliente[]): FilaCartera[] {
  return ordenarCartera(clientes.map(filaCartera));
}
