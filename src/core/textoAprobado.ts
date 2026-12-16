// El texto de un mensaje que alguien vio y puede aprobar (D121). Lógica pura: sus líneas, la clave con la que se guarda y la lectura de lo guardado.

import type { PedidoMensaje } from './pedidoMensaje.ts';

/** De dónde sale cada línea (D128): `datos`, un hecho armado por el código; `ia`, redactada por Claude; `fijo`, texto de la plantilla. */
export type OrigenDeLinea = 'datos' | 'ia' | 'fijo';
export type LineaDeMensaje = { texto: string; origen: OrigenDeLinea };

/**
 * `origenLineas`: el origen de cada línea del cuerpo, en orden.
 * `conIA`: parte del cuerpo la redactó un modelo; entonces no sale sin que alguien haya podido verlo y aprobarlo (D126).
 */
export type TextoMensaje = { asunto: string; cuerpo: string; origenLineas?: OrigenDeLinea[] | undefined; conIA?: true };

export function textoDeLineas(asunto: string, lineas: readonly LineaDeMensaje[]): TextoMensaje {
  return {
    asunto,
    cuerpo: lineas.map((l) => l.texto).join('\n'),
    origenLineas: lineas.map((l) => l.origen),
    ...(lineas.some((l) => l.origen === 'ia') ? { conIA: true as const } : {}),
  };
}

/** Las líneas de un texto con su origen. Sin origen guardado, todas cuentan como fijas y no se resalta nada. */
export const lineasDe = ({ cuerpo, origenLineas }: Pick<TextoMensaje, 'cuerpo' | 'origenLineas'>): LineaDeMensaje[] => {
  const lineas = cuerpo.split('\n');
  const vale = origenLineas?.length === lineas.length;
  return lineas.map((texto, i) => ({ texto, origen: vale ? origenLineas[i]! : 'fijo' }));
};

/** En una plantilla todo lo que no está vacío ni es fijo sale de los datos. */
export const lineasDePlantilla = (cuerpo: string, fijas: readonly string[]): LineaDeMensaje[] =>
  cuerpo.split('\n').map((texto) => ({ texto, origen: texto === '' || fijas.includes(texto) ? 'fijo' : 'datos' }));

/** El mismo mensaje (comercio, fecha, canal, partes y mes) tiene siempre la misma clave, venga de la bandeja o de la Central. */
export const claveDeMensaje = ({ clienteId, fecha, canal, partes, mes }: Omit<PedidoMensaje, 'origenes'>): string =>
  JSON.stringify([clienteId, fecha, canal, [...partes].sort(), mes]);

const ORIGENES: readonly unknown[] = ['datos', 'ia', 'fijo'] satisfies OrigenDeLinea[];

export function leerTextoMensaje(crudo: unknown): TextoMensaje | null {
  if (typeof crudo !== 'object' || crudo === null) return null;
  const { asunto, cuerpo, origenLineas, conIA } = crudo as Record<string, unknown>;
  if (typeof asunto !== 'string' || typeof cuerpo !== 'string') return null;
  const conOrigen = Array.isArray(origenLineas) && origenLineas.every((o) => ORIGENES.includes(o));
  return { asunto, cuerpo, ...(conOrigen ? { origenLineas: origenLineas as OrigenDeLinea[] } : {}), ...(conIA === true ? { conIA } : {}) };
}
