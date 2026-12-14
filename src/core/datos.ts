// Entrada común de la lógica de negocio: todo lo que se sabe de UN cliente a la fecha de corte.
// Quien arma esto (la app) carga ventas y depósitos desde los providers; el núcleo no hace I/O.

import type { Cliente, Deposito, Pago, RangoFechas, Venta } from '../domain/types.ts';

export type DatosCliente = {
  cliente: Cliente;
  ventas: readonly Venta[];
  depositos: readonly Deposito[];
  /** Cuotas del préstamo pagadas desde su inicio (no solo dentro de `rango`): el saldo necesita todas (D28). */
  pagos: readonly Pago[];
  /**
   * Ventana de datos cargada: `hasta` es la fecha de corte (providers.fechaCorte(), D3) y `desde`
   * el primer día con datos. Necesita al menos 70 días para evaluar la caída de ventas (D21).
   */
  rango: RangoFechas;
};
