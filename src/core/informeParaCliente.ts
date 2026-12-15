// Informe mensual que RECIBE EL CLIENTE (el comercio), distinto del informe para el prestamista (D63).
//
// Separación de datos: el cliente solo ve una lista blanca de campos (ventas del mes y su variación, medios de pago,
// producto top, pagos realizados, saldo, próxima cuota y fecha estimada de saldo). El estado o riesgo, las alertas, la
// conciliación, la cobertura, la renovación, las notas internas y los datos de otros comercios no existen en este tipo.
//
// La garantía es doble: `armarInformeParaCliente` solo recibe `EntradaInformeCliente` (campos ya elegidos) y arma el
// resultado campo por campo, sin copiar nada de más. `informeParaClienteDe` es el único que ve el informe completo, y
// solo para escoger esos campos.

import type { Centavos, FechaISO, MedioPago } from '../domain/types.ts';
import type { Mes, ResumenMes } from './analisis.ts';
import { formatearCentavos, formatearFechaLarga, formatearVariacion, nombreMes } from './formato.ts';
import type { InformeCliente } from './informe.ts';
import type { ResumenPrestamo } from './prestamo.ts';

export type InformeParaCliente = {
  comercio: string;
  mes: Mes;
  /** "noviembre 2026". */
  etiquetaMes: string;
  /** El mes no terminó: las cifras son "en lo que va". */
  parcial: boolean;
  /** Fecha hasta la que llegan el saldo y la próxima cuota. */
  alCorte: FechaISO;
  ventas: { total: Centavos; variacion: number | null };
  mediosDePago: Record<MedioPago, Centavos>;
  productoTop: { producto: string; monto: Centavos } | null;
  pagosRealizados: { cantidad: number; monto: Centavos };
  saldo: Centavos;
  proximaCuota: { fecha: FechaISO; monto: Centavos } | null;
  fechaEstimadaSaldo: FechaISO | null;
};

/** Los únicos campos que puede tener un `InformeParaCliente`; un test los compara con lo que se arma. */
export const CAMPOS_DEL_INFORME_PARA_CLIENTE = [
  'comercio', 'mes', 'etiquetaMes', 'parcial', 'alCorte', 'ventas', 'mediosDePago', 'productoTop', 'pagosRealizados', 'saldo', 'proximaCuota', 'fechaEstimadaSaldo',
] as const satisfies readonly (keyof InformeParaCliente)[];

/** Lo único que puede entrar a la función que arma el informe del cliente. */
export type EntradaInformeCliente = {
  comercio: string;
  mes: Pick<ResumenMes, 'mes' | 'parcial' | 'total' | 'variacion' | 'montosMedios' | 'productoTop' | 'pagos'>;
  prestamo: Pick<ResumenPrestamo, 'saldo' | 'cuotaSemanal' | 'proximoPago' | 'fechaSaldo' | 'saldado'>;
  fechaCorte: FechaISO;
};

export function armarInformeParaCliente({ comercio, mes, prestamo, fechaCorte }: EntradaInformeCliente): InformeParaCliente {
  return {
    comercio,
    mes: mes.mes,
    etiquetaMes: nombreMes(mes.mes),
    parcial: mes.parcial,
    alCorte: fechaCorte,
    ventas: { total: mes.total, variacion: mes.variacion },
    mediosDePago: { efectivo: mes.montosMedios.efectivo, tarjeta: mes.montosMedios.tarjeta, online: mes.montosMedios.online, cripto: mes.montosMedios.cripto },
    productoTop: mes.productoTop === null ? null : { producto: mes.productoTop.producto, monto: mes.productoTop.monto },
    pagosRealizados: { cantidad: mes.pagos.cantidad, monto: mes.pagos.monto },
    saldo: prestamo.saldo,
    // La última cuota no pasa de lo que falta.
    proximaCuota: prestamo.saldado || prestamo.proximoPago === null ? null : { fecha: prestamo.proximoPago, monto: Math.min(prestamo.cuotaSemanal, prestamo.saldo) },
    fechaEstimadaSaldo: prestamo.fechaSaldo,
  };
}

/** Elige del informe completo solo lo permitido. Es el único paso que toca el `InformeCliente`. */
export function informeParaClienteDe(informe: InformeCliente, mes: Mes): InformeParaCliente {
  const m = informe.meses.find((x) => x.mes === mes);
  if (m === undefined) throw new RangeError(`no hay datos completos de ${mes} para ${informe.clienteId}`);
  return armarInformeParaCliente({
    comercio: informe.nombre,
    mes: m,
    prestamo: informe.estadoPrestamo,
    fechaCorte: informe.fechaCorte,
  });
}

/** El mes que se informa en el envío: el último completo; si no hay ninguno, el último. */
export function mesParaEnviar(meses: readonly Pick<ResumenMes, 'mes' | 'parcial'>[]): Mes | null {
  return (meses.filter((m) => !m.parcial).at(-1) ?? meses.at(-1))?.mes ?? null;
}

/** Cierre de todo mensaje al cliente (el informe mensual y los avisos de cobranza). */
export const CIERRE_CLIENTE = 'Gracias por confiar en nosotros.';

const MEDIOS: [MedioPago, string][] = [['efectivo', 'efectivo'], ['tarjeta', 'tarjeta'], ['online', 'pago en línea'], ['cripto', 'cripto (USDC/USDT)']];

/** El mensaje que recibe el cliente (email o WhatsApp). Solo usa campos del informe del cliente. */
export function textoParaCliente(i: InformeParaCliente): { asunto: string; cuerpo: string } {
  const cuando = i.parcial ? `en lo que va de ${i.etiquetaMes}` : `en ${i.etiquetaMes}`;
  const variacion = i.ventas.variacion === null ? '' : ` (${formatearVariacion(i.ventas.variacion)} frente al mes anterior)`;
  const medios = MEDIOS.filter(([medio]) => medio !== 'cripto' || i.mediosDePago.cripto > 0).map(([medio, nombre]) => `${nombre} ${formatearCentavos(i.mediosDePago[medio])}`).join(' · ');
  const pagos = i.pagosRealizados.cantidad === 0
    ? 'No registramos pagos de cuotas este mes.'
    : `Pagos realizados: ${i.pagosRealizados.cantidad === 1 ? '1 cuota' : `${i.pagosRealizados.cantidad} cuotas`} por ${formatearCentavos(i.pagosRealizados.monto)}.`;
  const prestamo = i.saldo === 0
    ? [`Tu préstamo está saldado. ¡Gracias!`]
    : [
      `Saldo de tu préstamo al ${formatearFechaLarga(i.alCorte)}: ${formatearCentavos(i.saldo)}.`,
      ...(i.proximaCuota === null ? [] : [`Próxima cuota: ${formatearCentavos(i.proximaCuota.monto)} el ${formatearFechaLarga(i.proximaCuota.fecha)}.`]),
      ...(i.fechaEstimadaSaldo === null ? [] : [`Fecha estimada de saldo: ${formatearFechaLarga(i.fechaEstimadaSaldo)}.`]),
    ];
  const lineas = [
    `Hola, este es el resumen de ${i.etiquetaMes} para ${i.comercio}.`,
    '',
    `Ventas ${cuando}: ${formatearCentavos(i.ventas.total)}${variacion}.`,
    `Medios de pago: ${medios}.`,
    ...(i.productoTop === null ? [] : [`Lo más vendido: ${i.productoTop.producto}, ${formatearCentavos(i.productoTop.monto)}.`]),
    '',
    pagos,
    ...prestamo,
    '',
    CIERRE_CLIENTE,
  ];
  return { asunto: `Tu resumen de ${i.etiquetaMes} · ${i.comercio}`, cuerpo: lineas.join('\n') };
}
