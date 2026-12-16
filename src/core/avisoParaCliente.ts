// Aviso de cobranza que RECIBE EL CLIENTE (D87). Lista blanca propia, igual de estricta que la del informe mensual (D63).
//
// Un aviso de cobranza tiene que decirle al comercio SU cuota atrasada: por eso este tipo (y solo este) lleva cuotas atrasadas, el
// monto atrasado y los días de atraso, que el informe mensual no tiene. Sigue sin existir acá el estado o riesgo, las alertas, la
// conciliación, la cobertura, la renovación, las notas internas ni los datos de otros comercios. `armarAvisoParaCliente` solo
// recibe campos ya elegidos y arma el resultado campo por campo, sin copiar el objeto de entrada.
// Tono: respetuoso en los tres pasos, sin amenazas ni presión, y siempre con una forma de contacto para acordar el pago.

import type { Centavos, FechaISO } from '../domain/types.ts';
import type { CasoCobranza, TipoAviso } from './cobranzaPreventiva.ts';
import { formatearCentavos, formatearFechaLarga } from './formato.ts';
import { CIERRE_CLIENTE, textoParaCliente, type InformeParaCliente } from './informeParaCliente.ts';

/** A dónde escribirle al prestamista para acordar el pago. Ficticio en la demostración (dominio `.example` y teléfono 555-01xx). */
export type ContactoDeCobranza = { telefono: string; correo: string };
export const CONTACTO_COBRANZA_DEMO: ContactoDeCobranza = { telefono: '+1 787-555-0199', correo: 'cobranza@fondeo.example' };

export type AvisoDeCobranzaParaCliente = {
  comercio: string;
  tipo: TipoAviso;
  alCorte: FechaISO;
  /** Recordatorio: la próxima cuota. Amable y firme: la cuota atrasada más vieja. */
  cuota: { fecha: FechaISO; monto: Centavos };
  /** Lo atrasado; null en un recordatorio. */
  atraso: { cuotas: number; monto: Centavos; dias: number } | null;
  diasParaVencer: number | null;
  saldo: Centavos;
  contacto: ContactoDeCobranza;
};

/** Los únicos campos que puede tener un aviso; un test los compara con lo que se arma. */
export const CAMPOS_DEL_AVISO = ['comercio', 'tipo', 'alCorte', 'cuota', 'atraso', 'diasParaVencer', 'saldo', 'contacto'] as const satisfies readonly (keyof AvisoDeCobranzaParaCliente)[];

/** Lo único que puede entrar a la función que arma el aviso. */
export type EntradaAviso = {
  nombre: string;
  paso: TipoAviso;
  alCorte: FechaISO;
  diasAtraso: number;
  cuotasAtrasadas: number;
  montoAtrasado: Centavos;
  cuota: { fecha: FechaISO; monto: Centavos };
  diasParaVencer: number | null;
  saldo: Centavos;
};

export function armarAvisoParaCliente(e: EntradaAviso, contacto: ContactoDeCobranza): AvisoDeCobranzaParaCliente {
  return {
    comercio: e.nombre,
    tipo: e.paso,
    alCorte: e.alCorte,
    cuota: { fecha: e.cuota.fecha, monto: e.cuota.monto },
    atraso: e.paso === 'recordatorio' ? null : { cuotas: e.cuotasAtrasadas, monto: e.montoAtrasado, dias: e.diasAtraso },
    diasParaVencer: e.diasParaVencer,
    saldo: e.saldo,
    contacto: { telefono: contacto.telefono, correo: contacto.correo },
  };
}

/** El aviso de un caso de cobranza. La tarea del analista (`avisoAnalista`) es interna y no entra: el cliente recibe solo su aviso. */
export function avisoParaClienteDe(caso: CasoCobranza, contacto: ContactoDeCobranza): AvisoDeCobranzaParaCliente {
  return armarAvisoParaCliente(caso, contacto);
}

/** La única línea del aviso, además del contacto y el cierre, que no dice nada de los datos. */
export const LINEA_DE_APOYO = 'Queremos ayudarte a ponerte al día.';

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

function lineasDelAviso(a: AvisoDeCobranzaParaCliente, conSaldo: boolean): string[] {
  const cuota = formatearCentavos(a.cuota.monto);
  const fecha = formatearFechaLarga(a.cuota.fecha);
  const saldo = conSaldo ? [`Saldo de tu préstamo al ${formatearFechaLarga(a.alCorte)}: ${formatearCentavos(a.saldo)}.`] : [];
  switch (a.tipo) {
    case 'recordatorio': {
      const cuando = a.diasParaVencer === null ? '' : a.diasParaVencer === 0 ? ' (hoy)' : ` (${a.diasParaVencer === 1 ? 'mañana' : `en ${a.diasParaVencer} días`})`;
      return [`Te recordamos que tu próxima cuota de ${cuota} vence el ${fecha}${cuando}.`, ...saldo];
    }
    case 'amable':
      return [`Notamos que la cuota de ${cuota} que vencía el ${fecha} todavía no aparece pagada. Si ya la pagaste, gracias y puedes ignorar este aviso.`, ...saldo];
    case 'firme': {
      const atraso = a.atraso;
      const resumen = atraso === null ? '' : ` Hoy suman ${plural(atraso.cuotas, 'cuota pendiente', 'cuotas pendientes')} por ${formatearCentavos(atraso.monto)}, ${atraso.dias} días después de esa fecha.`;
      return [`Tu cuota de ${cuota} del ${fecha} sigue pendiente.${resumen}`, LINEA_DE_APOYO, ...saldo];
    }
  }
}

export const lineaDeContacto = (c: ContactoDeCobranza): string =>
  `Para acordar el pago o buscar una alternativa que te acomode, escríbenos a ${c.correo} o llámanos al ${c.telefono}.`;

const ASUNTO: Record<TipoAviso, (comercio: string) => string> = {
  recordatorio: (c) => `Recordatorio de tu próxima cuota · ${c}`,
  amable: (c) => `Tu cuota está pendiente · ${c}`,
  firme: (c) => `Cuota pendiente: hablemos · ${c}`,
};

/** El mensaje de un aviso de cobranza solo. Solo usa campos del aviso. */
export function textoAvisoCobranza(a: AvisoDeCobranzaParaCliente): { asunto: string; cuerpo: string } {
  const lineas = [`Hola, este es un aviso sobre tu préstamo de ${a.comercio}.`, '', ...lineasDelAviso(a, true), '', lineaDeContacto(a.contacto), '', CIERRE_CLIENTE];
  return { asunto: ASUNTO[a.tipo](a.comercio), cuerpo: lineas.join('\n') };
}

/**
 * El único mensaje del día para un cliente (D87): el informe mensual, el aviso de cobranza o los dos juntos, con un solo saludo de
 * cierre. Con los dos, el aviso va como bloque debajo del informe (sin repetir el saldo que el informe ya dice) y el asunto es el del informe.
 */
export function textoMensajeDelDia(informe: InformeParaCliente | null, aviso: AvisoDeCobranzaParaCliente | null): { asunto: string; cuerpo: string } {
  if (informe === null && aviso === null) throw new RangeError('un mensaje necesita el informe, el aviso o los dos');
  if (aviso === null) return textoParaCliente(informe!);
  if (informe === null) return textoAvisoCobranza(aviso);
  const { asunto, cuerpo } = textoParaCliente(informe);
  const cierre = `\n\n${CIERRE_CLIENTE}`;
  const sinCierre = cuerpo.endsWith(cierre) ? cuerpo.slice(0, -cierre.length) : cuerpo;
  return {
    asunto: `${asunto} · incluye aviso de tu cuota`,
    cuerpo: [sinCierre, '', ...lineasDelAviso(aviso, informe.saldo === 0), '', lineaDeContacto(aviso.contacto), '', CIERRE_CLIENTE].join('\n'),
  };
}
