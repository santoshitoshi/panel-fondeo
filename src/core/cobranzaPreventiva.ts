// Cobranza preventiva (D87): recordatorio antes del vencimiento y seguimiento escalonado de cuotas atrasadas. Lógica pura.
//
// Escalones por días de atraso de la cuota vencida MÁS VIEJA sin pagar (configurables, `ConfigCobranza`):
//   recordatorio  faltan exactamente `diasAntes` días para la próxima cuota (y no hay atraso)
//   amable        desde `diasAmable` días de atraso
//   firme         desde `diasFirme`: más directo, siempre respetuoso y sin amenazas
//   aviso al analista desde `diasAnalista`: NO es un paso aparte. Se SUMA al firme (el cliente sigue recibiéndolo): es una tarea interna
//   (`avisoAnalista`) que aparece en la actividad y en el resumen diario.
// Los montos y fechas salen de `prestamo.ts` y de la alerta de pagos atrasados (D30): no se recalcula nada.

import type { Centavos, FechaISO } from '../domain/types.ts';
import { diasEntre } from '../domain/fechas.ts';
import type { ConfigCobranza } from './agentes.ts';
import type { ItemBandeja } from './bandeja.ts';
import type { CanalEnvio } from './envios.ts';
import { formatearCentavos, formatearFechaLarga } from './formato.ts';
import type { InformeCartera, InformeCliente } from './informe.ts';
import { cuotasVencidas, montoDeCuota, vencimiento } from './prestamo.ts';

/** Los pasos que le llegan al cliente. */
export type PasoCobranza = 'recordatorio' | 'amable' | 'firme';
export type TipoAviso = PasoCobranza;

export type CasoCobranza = {
  clienteId: string;
  nombre: string;
  paso: PasoCobranza;
  alCorte: FechaISO;
  /** Días desde el vencimiento de la cuota atrasada más vieja; 0 en un recordatorio. */
  diasAtraso: number;
  cuotasAtrasadas: number;
  montoAtrasado: Centavos;
  /** Recordatorio: la próxima cuota. Atraso: la cuota vencida más vieja sin pagar. */
  cuota: { fecha: FechaISO; monto: Centavos };
  /** Días que faltan para la cuota; null si ya venció. */
  diasParaVencer: number | null;
  saldo: Centavos;
  /** Además del aviso al cliente, hay una tarea interna para el analista (atraso desde `diasAnalista`). */
  avisoAnalista: boolean;
};

export const esAvisoAlAnalista = (c: CasoCobranza): boolean => c.avisoAnalista;

export function evaluarCobranza(c: InformeCliente, config: ConfigCobranza): CasoCobranza | null {
  const e = c.estadoPrestamo;
  if (e.saldado) return null;
  const base = { clienteId: c.clienteId, nombre: c.nombre, alCorte: c.fechaCorte, saldo: e.saldo };

  if (e.cuotasAtrasadas > 0) {
    const vence = vencimiento(c.prestamo, e.cuotasPagadas + 1);
    const diasAtraso = diasEntre(vence, c.fechaCorte);
    const paso: PasoCobranza | null = diasAtraso >= config.diasFirme ? 'firme' : diasAtraso >= config.diasAmable ? 'amable' : null;
    // El monto atrasado es el de la alerta de pagos atrasados (D30): una sola cuenta.
    const alerta = c.alertas.find((a) => a.tipo === 'pagos_atrasados');
    if (paso === null || alerta === undefined || alerta.tipo !== 'pagos_atrasados') return null;
    return {
      ...base, paso, diasAtraso, cuotasAtrasadas: e.cuotasAtrasadas, montoAtrasado: alerta.evidencia.montoAtrasado,
      cuota: { fecha: vence, monto: montoDeCuota(c.prestamo, e.cuotasPagadas + 1) }, diasParaVencer: null, avisoAnalista: diasAtraso >= config.diasAnalista,
    };
  }

  if (e.proximoPago === null) return null;
  const faltan = diasEntre(c.fechaCorte, e.proximoPago);
  const numero = cuotasVencidas(c.prestamo, c.fechaCorte) + 1;
  // Si ya pagó por adelantado esa cuota no hay nada que recordar.
  if (faltan !== config.diasAntes || e.cuotasPagadas >= numero) return null;
  return {
    ...base, paso: 'recordatorio', diasAtraso: 0, cuotasAtrasadas: 0, montoAtrasado: 0,
    cuota: { fecha: e.proximoPago, monto: montoDeCuota(c.prestamo, numero) }, diasParaVencer: faltan, avisoAnalista: false,
  };
}

const RANGO: Record<PasoCobranza, number> = { firme: 0, amable: 1, recordatorio: 2 };

/** Todos los casos del día, lo más grave primero y, a igual paso, más días de atraso primero. */
export function casosDeCobranza(informe: InformeCartera, config: ConfigCobranza): CasoCobranza[] {
  return informe.clientes
    .flatMap((c) => evaluarCobranza(c, config) ?? [])
    .sort((a, b) => Number(b.avisoAnalista) - Number(a.avisoAnalista) || RANGO[a.paso] - RANGO[b.paso] || b.diasAtraso - a.diasAtraso || a.nombre.localeCompare(b.nombre, 'es'));
}

/** El aviso al analista: lo que ya se hizo y lo que toca. Solo interno, nunca llega al cliente. */
export function textoTareaAnalista(c: CasoCobranza): string {
  const cuotas = `${c.cuotasAtrasadas} ${c.cuotasAtrasadas === 1 ? 'cuota atrasada' : 'cuotas atrasadas'}`;
  return `${c.nombre}: ${cuotas} (${formatearCentavos(c.montoAtrasado)}), ${c.diasAtraso} días desde la cuota del ${formatearFechaLarga(c.cuota.fecha)}. Ya recibió el aviso firme: toca contacto directo para acordar un plan de pago.`;
}

/** El monto y los días de un aviso ya guardado, para destacarlos (D107). null si el texto no es el de `textoTareaAnalista`. */
export function leerTareaAnalista(texto: string): { monto: string; dias: number } | null {
  const m = /\((\$[\d,.]+)\), (\d+) días desde la cuota/.exec(texto);
  return m === null ? null : { monto: m[1]!, dias: Number(m[2]) };
}

const RESUMEN_ITEM: Record<TipoAviso, (c: CasoCobranza) => string> = {
  recordatorio: (c) => `Recordatorio de cuota: ${formatearCentavos(c.cuota.monto)} el ${formatearFechaLarga(c.cuota.fecha)}`,
  amable: (c) => `Recordatorio amable: ${c.cuotasAtrasadas === 1 ? '1 cuota atrasada' : `${c.cuotasAtrasadas} cuotas atrasadas`} (${formatearCentavos(c.montoAtrasado)})`,
  firme: (c) => `Aviso firme: ${c.cuotasAtrasadas === 1 ? '1 cuota atrasada' : `${c.cuotasAtrasadas} cuotas atrasadas`} (${formatearCentavos(c.montoAtrasado)}), ${c.diasAtraso} días`,
};

/** Los casos que le llegan al cliente, como filas de la bandeja. `canales` es el canal elegido por cada comercio; sin él, email. */
export function itemsDeCobranza(casos: readonly CasoCobranza[], canales: Readonly<Record<string, CanalEnvio>>): ItemBandeja[] {
  return casos.map((c): ItemBandeja => ({
    id: `cobranza:${c.clienteId}:${c.alCorte}`, agente: 'cobranza', clienteId: c.clienteId, fecha: c.alCorte, canal: canales[c.clienteId] ?? 'email',
    partes: [c.paso], mes: null, titulo: c.nombre, resumen: RESUMEN_ITEM[c.paso](c), estado: 'pendiente',
  }));
}
