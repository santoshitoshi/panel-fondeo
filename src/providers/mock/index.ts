import type { RangoFechas } from '../../domain/types.ts';
import { redactarAnalisisDemo } from '../../core/analisisDemo.ts';
import { redactarResumenCarteraDemo } from '../../core/resumenCartera.ts';
import type { AnalisisProvider, BancoProvider, ClientesProvider, PagosProvider, Providers, VentasProvider } from '../interfaces.ts';
import { sumarDias } from '../../domain/fechas.ts';
import { almacenEnMemoria } from '../almacen.ts';
import { billeteraMock } from './billetera.ts';
import { CLIENTES, DATOS, DIAS, FECHA_FIN, PAGOS } from './datos.ts';
import { enviosSimulados } from './envios.ts';
import { redaccionDePlantilla } from '../../core/redaccionMensajes.ts';

const enRango = (fecha: string, r: RangoFechas) => fecha >= r.desde && fecha <= r.hasta;

export const clientesMock: ClientesProvider = {
  listar: async () => structuredClone(CLIENTES),
  obtener: async (id) => structuredClone(CLIENTES.find((c) => c.id === id)),
};

export const ventasMock: VentasProvider = {
  ventas: async (clienteId, rango) =>
    DATOS.ventas.filter((v) => v.clienteId === clienteId && enRango(v.fecha, rango)).map((v) => ({ ...v })),
};

export const bancoMock: BancoProvider = {
  depositos: async (clienteId, rango) =>
    DATOS.depositos.filter((d) => d.clienteId === clienteId && enRango(d.fecha, rango)).map((d) => ({ ...d })),
};

export const pagosMock: PagosProvider = {
  pagos: async (clienteId, rango) =>
    PAGOS.filter((p) => p.clienteId === clienteId && enRango(p.fecha, rango)).map((p) => ({ ...p })),
};

/** Análisis de demostración: reglas, sin IA ni red. */
export const analisisDemo: AnalisisProvider = {
  analizarMes: async (informe, mes) => redactarAnalisisDemo(informe, mes),
  resumirCartera: async (informe) => redactarResumenCarteraDemo(informe),
};

export const providersMock: Providers = {
  clientes: clientesMock,
  ventas: ventasMock,
  banco: bancoMock,
  pagos: pagosMock,
  billetera: billeteraMock,
  analisis: analisisDemo,
  envios: enviosSimulados,
  redaccion: redaccionDePlantilla,
  aprobados: almacenEnMemoria(),
  fechaCorte: () => FECHA_FIN,
  primerDia: () => sumarDias(FECHA_FIN, -(DIAS - 1)),
};
