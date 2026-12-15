// Contratos de las fuentes de datos externas.
// La app SOLO depende de estas interfaces. Hoy se usan los mocks de ./mock;
// para producción se agrega una implementación real (Square, Clover, Stripe, Shopify, banco)
// que cumpla el mismo contrato, sin tocar el resto del código.

import type { AnalisisMensual } from '../core/analisisDemo.ts';
import type { Mes } from '../core/analisis.ts';
import type { InformeCliente } from '../core/informe.ts';
import type { Cliente, Deposito, FechaISO, Pago, RangoFechas, Venta } from '../domain/types.ts';

export interface ClientesProvider {
  listar(): Promise<Cliente[]>;
  obtener(id: string): Promise<Cliente | undefined>;
}

// Ventas de caja (POS) y web. En producción pueden ser dos APIs distintas
// combinadas detrás de este mismo contrato.
export interface VentasProvider {
  ventas(clienteId: string, rango: RangoFechas): Promise<Venta[]>;
}

export interface BancoProvider {
  depositos(clienteId: string, rango: RangoFechas): Promise<Deposito[]>;
}

// Cuotas del préstamo ya pagadas. Vienen del sistema de cobranza del prestamista, no del banco del cliente.
export interface PagosProvider {
  pagos(clienteId: string, rango: RangoFechas): Promise<Pago[]>;
}

// Redacta el análisis mensual de un comercio a partir de su informe ya armado (D62). Hoy: reglas de demostración.
// Fase 2: la API de Claude, siempre del lado del servidor (ver providers/claude/analisisClaude.ts).
export interface AnalisisProvider {
  analizarMes(informe: InformeCliente, mes: Mes): Promise<AnalisisMensual>;
}

export type Providers = {
  clientes: ClientesProvider;
  ventas: VentasProvider;
  banco: BancoProvider;
  pagos: PagosProvider;
  analisis: AnalisisProvider;
  // Último día con datos completos. La lógica de negocio la recibe por parámetro y
  // nunca usa Date.now() (D2). El mock devuelve una fecha fija; el real devolverá "ayer".
  fechaCorte(): FechaISO;
};
